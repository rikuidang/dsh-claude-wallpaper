/**
 * lib/host/fuse.js —— 设置页融合的**运行时自愈**。
 *
 * ══ 为什么需要它 ═════════════════════════════════════════════════════════════
 *   融合要改两处：
 *     ① 我们的 `lib/client.settings.js` —— 自己的文件，随 tarball 发布，改一次就够。
 *     ② `dsh-plugin-wallpaper-engine/lib/client.js` —— **别人的包**。
 *        它是 pnpm 装的依赖，任何一次 `pnpm install` / 插件重装都会把它还原成
 *        上游原版，融合当场失效。
 *
 *   所以 ② 必须在**每次宿主启动时补齐**：幂等、失败不致命、结论写日志。
 *   这与"运行期 DOM 注入"完全不同 —— 这里改的是**磁盘上的产物**，浏览器拿到的
 *   已经是融合后的静态代码，运行时零观察者、零查询。
 *
 * ══ 两个必须守住的坑（都踩过，代价是写坏了包）════════════════════════════════
 *   ① **pnpm 硬链接**：`<profile>/node_modules/<pkg>` 与 pnpm store 是同一 inode。
 *      直接 `writeFileSync` 会**写穿存储副本**，连带把所有引用该 inode 的地方改坏。
 *      ⇒ 必须 `unlink` 后重建（本文件用 tmp + rename 落位）。
 *
 *   ② **还原/重放必须基于原文**：绝不能拿正则对象去 `split/join`（那会把原文
 *      替换成正则的字符串形式）。⇒ 这里只做"锚点存在 ⇒ 替换一次"的单向操作，
 *      锚点不在就当作已融合/已变更，直接放弃，绝不猜。
 */

import { readFileSync, writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/** 融合标记：写在被改文件里的注释，用于幂等判定。 */
export const FUSE_MARK = 'dsh:wallpaper-fused';

/** 引擎侧：`settings.section` 注册 → 全局暴露组件。缩进是 Tab，用正则吞空白。 */
const ENGINE_RE = /ctx\.slots\.inject\(\s*"settings\.section"\s*,\s*\(\)\s*=>\s*ctx\.slots\.register\(\s*\{\s*name:\s*"settings\.section"\s*,\s*id:\s*"wallpaper-engine"[\s\S]{0,220}?\)\s*,\s*\)\s*;/;

const ENGINE_FUSED = `/* ${FUSE_MARK} — 设置分区改由 Claude Style 承载，这里只暴露组件 */
    globalThis.__DSH_WALLPAPER_SECTION__ = WallpaperPickerSection;`;

/* ══ 第二处：拔掉「全局 UI 配色」这道门 ═════════════════════════════════════
   引擎无条件挂 `data-we-ui-color`，而 5 条改字色的 CSS 规则全挂在这个门上
   （链接 / 文件路径 / 输入框文字 / 光标 / 业务色）。预设 accent 为空链接色时的回落
   会把正文级的白字染成强调色（实测青色）。

   用户口径：不要壁纸引擎任何修改字体颜色的功能 ⇒ 不挂这道门，
   5 条规则一条都不匹配，字色全部回归 Claude Style 调色板。 */
const FONTCOLOR_MARK = 'dsh:wallpaper-no-font-color';
const FONTCOLOR_RE = /document\.body\.setAttribute\(\s*"data-we-ui-color"\s*,\s*"on"\s*\)\s*;/;
const FONTCOLOR_FUSED = `/* ${FONTCOLOR_MARK} — 不挂 data-we-ui-color：壁纸引擎不再改任何字色 */`;

/** 另外两处**直接赋值**字阶的规则（浅色提亮 / 左栏空窗兜底）。清空声明体。
 *  ⚠️ 匹配必须带冒号（赋值），否则会把 `color: var(--dsw-alias-label-primary)`
 *  这类**引用**也算进来 —— 实测会误伤 9 条布局/玻璃规则。 */
/* 关于页的仓库地址（上游硬编码）换成本仓库 */
const REPO_MARK = 'dsh:about-repo';
const REPO_FROM = 'https://github.com/elysia395/dsh-wallpaper-engine';
const REPO_TO = 'https://github.com/rikuidang/dsh-claude-wallpaper';

/* 去掉「扩展」页签 */
const EXTTAB_MARK = 'dsh:no-extensions-tab';
const EXTTAB_ANCHOR = '{ id: "extensions", get label() { return weT("扩展"); } },';

const LABELBLOCK_MARK = 'dsh:no-font-color-block';
const LABELBLOCK_RE = /\{[^{}]*--dsw-alias-label-primary\s*:[^{}]*\}/g;
const LABELBLOCK_FUSED = `{ /* ${LABELBLOCK_MARK} */ }`;

/**
 * 断硬链接写入：先写同目录临时文件，再 unlink 目标、rename 落位。
 * 这样写的是**新 inode**，pnpm store 里的原件不受影响。
 */
export function writeBreakingLink(path, text) {
  const tmp = `${path}.dsh-fuse.tmp`;
  writeFileSync(tmp, text, 'utf8');
  try { unlinkSync(path); } catch { /* 目标可能已不存在 */ }
  renameSync(tmp, path);
}

/**
 * 确保壁纸引擎的客户端产物已融合。
 *
 * @param {string} engineDir 壁纸引擎包的根目录（含 `lib/client.js`）
 * @returns {{ state: 'fused'|'already'|'anchor-missing'|'missing'|'error', detail?: string }}
 *   `anchor-missing` 表示上游改了那段注册的写法 —— 此时**什么都不做**，
 *   由 `verify:fusion` 报红让人接手，绝不盲改。
 */
export function ensureWallpaperFused(engineDir) {
  const path = join(engineDir, 'lib', 'client.js');
  if (!existsSync(path)) return { state: 'missing', detail: path };

  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    return { state: 'error', detail: String(error && error.message ? error.message : error) };
  }

  const before = text;
  let touched = false;

  // ① 设置分区：注册 → 全局暴露
  if (!text.includes(FUSE_MARK)) {
    const match = ENGINE_RE.exec(text);
    if (match === null) return { state: 'anchor-missing', detail: `${path} (settings.section)` };
    text = text.replace(match[0], ENGINE_FUSED);
    touched = true;
  }

  // ② 字色：拔掉 data-we-ui-color 这道门
  if (!text.includes(FONTCOLOR_MARK)) {
    const match = FONTCOLOR_RE.exec(text);
    if (match === null) return { state: 'anchor-missing', detail: `${path} (data-we-ui-color)` };
    text = text.replace(match[0], FONTCOLOR_FUSED);
    touched = true;
  }

  // ④ 关于页：仓库地址换成本仓库
  if (!text.includes(REPO_MARK)) {
    if (!text.includes(REPO_FROM)) return { state: 'anchor-missing', detail: `${path} (about repo)` };
    text = text.split(REPO_FROM).join(REPO_TO);
    touched = true;
  }

  // ⑤ 去掉「扩展」页签
  if (!text.includes(EXTTAB_MARK)) {
    if (!text.includes(EXTTAB_ANCHOR)) return { state: 'anchor-missing', detail: `${path} (extensions tab)` };
    text = text.replace(EXTTAB_ANCHOR, `/* ${EXTTAB_MARK} */`);
    touched = true;
  }

  // ③ 字色：清空另外两处直接赋值字阶的规则
  if (!text.includes(LABELBLOCK_MARK)) {
    const hits = text.match(LABELBLOCK_RE);
    if (hits === null) return { state: 'anchor-missing', detail: `${path} (label blocks)` };
    text = text.replace(LABELBLOCK_RE, LABELBLOCK_FUSED);
    touched = true;
  }

  if (!touched) return { state: 'already' };
  if (text === before) return { state: 'already' };

  try {
    writeBreakingLink(path, text);
    return { state: 'fused' };
  } catch (error) {
    return { state: 'error', detail: String(error && error.message ? error.message : error) };
  }
}
