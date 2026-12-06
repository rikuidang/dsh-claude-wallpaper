/**
 * scripts/fuse-wallpaper.mjs — 把壁纸引擎的设置页**并进** Claude Style 的设置页。
 *
 * ══ 做的是什么 ═══════════════════════════════════════════════════════════════
 *   两边各改一处，改完就是**一个产物**：
 *
 *   ① 壁纸引擎 `lib/client.js`
 *        原：ctx.slots.register({ name: "settings.section", id: "wallpaper-engine", … },
 *                               () => React.createElement(WallpaperPickerSection))
 *        改：把 `WallpaperPickerSection` 挂到 `globalThis.__DSH_WALLPAPER_SECTION__`，
 *            **不再注册 settings.section** ⇒ 设置导航里不再有第二格。
 *
 *   ② Claude Style `lib/client.settings.js`
 *        原：ua = [ns(), qo(), Zo(), jo(), os(), rs()]   （六个模块页签）
 *        改：数组尾部追加 `wallpaper` 模块，页签「壁纸」，渲染那个全局组件。
 *
 *   于是设置里只有**一个**入口：Claude Style，里面第七个页签是「壁纸」。
 *   壁纸页的 DOM 与交互**完全由壁纸引擎自己的组件渲染**（零复制）。
 *
 * ══ 两个必须守住的坑（都踩过）══════════════════════════════════════════════════
 *   ① **pnpm 硬链接**：`~/.dsh/profiles/desktop/node_modules/...` 与 pnpm store 是
 *      同一 inode。直接写会**写穿存储副本**，把整个 profile 的该包都改坏。
 *      ⇒ 写入前先 `unlink` 再建新文件，断掉硬链接。
 *
 *   ② **还原必须用原文，不能用正则**：上一版把 RegExp 对象传给 `split/join`，
 *      还原时把原文替换成了正则的字符串形式，直接写坏了包。
 *      ⇒ 首次修改前把原文备份到 `lib/.fuse-backup/`，还原＝从备份拷回。
 *
 * ══ 幂等 ═════════════════════════════════════════════════════════════════════
 *   靠标记注释判定。已改过就跳过；`--revert` 从备份恢复。
 *
 * 用法：
 *   node scripts/fuse-wallpaper.mjs            # 应用
 *   node scripts/fuse-wallpaper.mjs --revert   # 从备份还原
 *   node scripts/fuse-wallpaper.mjs --check    # 只报告状态
 */

import { readFileSync, writeFileSync, existsSync, unlinkSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const BACKUP_DIR = join(ROOT, 'lib', '.fuse-backup');

/* ── 定位壁纸引擎 ─────────────────────────────────────────────────────────── */
function resolveEngineDir() {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const candidates = [
    join(home, '.dsh', 'profiles', 'desktop', 'node_modules', 'dsh-plugin-wallpaper-engine'),
  ];
  try { candidates.push(dirname(require.resolve('dsh-plugin-wallpaper-engine/package.json'))); } catch { /* 未安装 */ }
  for (const dir of candidates) {
    if (existsSync(join(dir, 'lib', 'client.js'))) return dir;
  }
  throw new Error('[fuse] dsh-plugin-wallpaper-engine not found; install it first');
}

const ENGINE_CLIENT = join(resolveEngineDir(), 'lib', 'client.js');
const THEME_SETTINGS = join(ROOT, 'lib', 'client.settings.js');

/* ══ ① 引擎侧：注册 → 全局暴露 ═════════════════════════════════════════════
   缩进是 Tab，用正则匹配空白。 */
const ENGINE_RE = /ctx\.slots\.inject\(\s*"settings\.section"\s*,\s*\(\)\s*=>\s*ctx\.slots\.register\(\s*\{\s*name:\s*"settings\.section"\s*,\s*id:\s*"wallpaper-engine"[\s\S]{0,220}?\)\s*,\s*\)\s*;/;
const ENGINE_MARK = 'dsh:wallpaper-fused';
const ENGINE_FUSED = `/* ${ENGINE_MARK} — 设置分区改由 Claude Style 承载，这里只暴露组件 */
    globalThis.__DSH_WALLPAPER_SECTION__ = WallpaperPickerSection;`;

/* ══ ①b 引擎侧：剥掉「全局 UI 配色」这套改字色的功能 ═══════════════════════
   壁纸引擎在主包 apply 时**无条件**挂 `data-we-ui-color` 到 body：

       document.body.setAttribute("data-we-ui-color", "on");
       s.setProperty("--we-ui-link", uiColor("uiColorLink"));   // 空 ⇒ 回落 accent
       ...

   而样式表里 5 条规则全部挂在这个门上：

       body[data-we-ui-color] { --dsw-alias-link: var(--we-ui-link) … }
       body[data-ds-dark-theme][data-we-ui-color] { … }
       body[data-we-ui-color] [data-composer-seat] { … }
       body[data-we-ui-color] [data-presented-file] { … }
       body[data-we-ui-color] :is(textarea, input, [contenteditable="true"] …) { … }

   后果（实测，当前预设 factory-author 的 accent = #67DCE7 青，uiColorLink 为空 ⇒ 回落 accent）：
       · 「已完成，用时 …」「执行 N 次思考」  → rgb(117,230,245) 青
       · 输入框空态提示「输入 / 以使用命令」  → rgb(45,232,235) 青
       · 「已编辑文件」卡片里的文件路径      → 青
   这些本该是正文级的白字。

   用户口径：**不要壁纸引擎任何修改字体颜色的功能**。
   所以直接把这道门拔掉 —— 门没了，上面 5 条规则一条都不匹配，壁纸引擎从此不参与
   任何字色/光标色的决定，全部回归 Claude Style 自己的调色板。
   （那几行 setProperty 留着无害：变量没有消费方了。） */
const FONTCOLOR_RE = /document\.body\.setAttribute\(\s*"data-we-ui-color"\s*,\s*"on"\s*\)\s*;/;
const FONTCOLOR_MARK = 'dsh:wallpaper-no-font-color';
const FONTCOLOR_FUSED = `/* ${FONTCOLOR_MARK} — 不挂 data-we-ui-color：壁纸引擎不再改任何字色 */`;

/* ══ ①c 引擎侧：清空剩下两处字阶改写 ════════════════════════════════════════
   除了上面那道门，壁纸引擎还有两条规则直接重写 `--dsw-alias-label-*`：

     · 浅色模式的「文字对比度提亮」：把整条灰阶压成近黑（rgb(0,0,0) …）
     · 左栏深色标记空窗期的兜底：把灰阶局部换成浅色（#f9fafb …）

   两者都只改字色，且都只在**特定主题窗口**里生效。用户口径是「不要壁纸引擎
   任何修改字体颜色的功能」⇒ 把这两条规则的**声明体清空**（选择器保留，
   空规则在 CSS 里合法且无副作用），字阶完全交回 Claude Style 的调色板。

   只清空「**赋值**了 --dsw-alias-label-primary」的规则 —— 判定必须带冒号
   （`--dsw-alias-label-primary\s*:`）。少了冒号会把**引用**它的规则也算进来
   （`color: var(--dsw-alias-label-primary)` 之类），实测会误伤 9 条布局/玻璃规则。
   加上冒号后恰好命中那两条纯字色规则。 */
const LABELBLOCK_RE = /\{[^{}]*--dsw-alias-label-primary\s*:[^{}]*\}/g;

/* ══ ①d 引擎侧：「关于」页换成本仓库 ═══════════════════════════════════════
   上游把仓库地址硬编码在产物里（关于页的 Star 按钮与可复制的地址行都读它）。
   合并版换了作者与仓库 ⇒ 统一替换。 */
const REPO_MARK = 'dsh:about-repo';
const REPO_FROM = 'https://github.com/elysia395/dsh-wallpaper-engine';
const REPO_TO = 'https://github.com/rikuidang/dsh-claude-wallpaper';

/* ══ ①e 引擎侧：去掉「扩展」页签 ═══════════════════════════════════════════
   用户口径：扩展那一页不要。从 PICKER_TABS 里摘掉该表项即可，
   渲染分支 `if (activeTab === "extensions")` 因永远不会命中而自然失效。 */
/* ══ ①f 引擎侧：暴露「主题模式」面板 ═══════════════════════════════════════
   用户口径：主题与配色只要「主题模式」（思考动态图 Claude Style 自己有）。
   renderAppearanceTab 用 themePart 分片，'mode' 就是那一段。
   注入放在工厂末尾 —— 那里能看见 renderAppearanceTab / setSetting / setTransient / selection；
   任一符号不在作用域就 catch 掉，全局保持 undefined，Claude Style 那边渲染空行（不炸）。 */
const MODE_MARK = 'dsh:expose-mode-panel';
const MODE_HOOK = `;/* ${MODE_MARK} */try{globalThis.__DSH_WPE_MODE_PANEL__=()=>renderAppearanceTab({setSetting,setTransient,sel:selection,themePart:"mode",appearanceSubTab:"theme",tabbedAppearance:true});}catch(e){}`;

/* 「外观」子页签：主题模式搬进 Claude Style 外观页后，这一格不再需要。
   连带 字体与排版 / Beta 实验室 一起消失（它们只属于这一格）。 */
/* 外观页里只要「主题与配色」「液态玻璃与圆角」两格 —— 字体与排版 / Beta 实验室摘掉。
   （字体那页的数据源本来就是未安装的 fonts 子包，Beta 是实验性内圆角玻璃。） */
const NOTYPO_MARK = 'dsh:no-typography-tab';
const NOTYPO_ANCHOR = '{ id: "typography", label: isSidebar ? weT("字体排版") : weT("字体与排版") },';
const NOBETA_MARK = 'dsh:no-beta-tab';
const NOBETA_ANCHOR = '{ id: "beta", label: isSidebar ? "Beta" : weT("Beta 实验室"), isBeta: true, locked: locks.betaLocked, lockReason: locks.betaReason },';

const NOAPPTAB_MARK = 'dsh:no-appearance-tab';
const NOAPPTAB_ANCHOR = '{ id: "appearance", get label() { return weT("外观"); } },';

const EXTTAB_MARK = 'dsh:no-extensions-tab';
const EXTTAB_ANCHOR = '{ id: "extensions", get label() { return weT("扩展"); } },';
const LABELBLOCK_MARK = 'dsh:no-font-color-block';
const RETURN_AT_ENGINE = /\n\t\treturn module\.exports;/;
const LABELBLOCK_FUSED = `{ /* ${LABELBLOCK_MARK} */ }`;

/* ══ ② 主题侧：追加第七个页签 ══════════════════════════════════════════════
   ⚠️ React 绑定名是 `L`（var L=C(require("react"))）；`Y` 只是 Yr/Hr 里的局部变量，
   在 ua 所在作用域不可见。用 `Y` 会在渲染时抛 ReferenceError。 */
const THEME_RE = 'ua=[ns(),qo(),Zo(),jo(),os(),rs()]';
const THEME_MARK = 'id:"wallpaper"';

/* ══ ②b 主题侧：按用户选择去重 ═════════════════════════════════════════════
   用户口径（原话）：重复的功能只保留一个，由他来选。选择结果：

     · 主题与配色  → 保留壁纸引擎的   ⇒ 移除 Claude Style 的 appearance 组
     · 背景层参数  → 保留壁纸引擎的   ⇒ 同上（不透明度/薄纱/暗化都在该组）
     · 侧栏外观    → 保留壁纸引擎的   ⇒ 移除 sidebar 组
     · 圆角        → 保留壁纸引擎的   ⇒ 同在 appearance 组

   实现方式：**渲染期过滤**，不改任何一方的数据与取值逻辑 ——
   只在这一份产物里加一张隐藏表，模块页签与分组渲染各跳过命中项。
   这样两边的设置值仍然各自保存，只是界面上不再重复暴露。 */
const DEDUPE_MARK = 'dsh:dedupe';
const DEDUPE_HIDDEN = '["sidebar"]';

const DEDUPE_HIDE_ROWS = '["palette","paletteCards","brand","brandLockup","sidebarBrand"]';

const DEDUPE_ANCHOR_ZA = 'za="claude-style",';
const DEDUPE_ZA_REPLACED = `za="claude-style",__dscwHide=new Set(${DEDUPE_HIDDEN}),__dscwHideRows=new Set(${DEDUPE_HIDE_ROWS}),/* ${DEDUPE_MARK} */`;

/* 行级过滤：实验性的「背景不透明度」「页面缩放」要保留，只藏颜色类控件。
   行对象带 pref（普通行）或 mark（特殊行），两者取其一比对。 */

const DEDUPE_ANCHOR_GROUPS = 'for(let r of e.groups(t)){';
const DEDUPE_GROUPS_REPLACED = 'for(let r of e.groups(t)){if(__dscwHide.has(r.id))continue;';

const DEDUPE_ANCHOR_TABS = ',Hc=Ut();';
const DEDUPE_TABS_REPLACED = ';ua=ua.filter(m=>!__dscwHide.has(m.id)),Hc=Ut();';
const THEME_FUSED = `ua=[ns(),qo(),Zo(),jo(),os(),rs(),{
      id:"wallpaper",
      label:()=>"壁纸",
      groups:()=>[{
        id:"wallpaper-pane",
        label:()=>"",
        rows:()=>{
          const Section=globalThis.__DSH_WALLPAPER_SECTION__;
          if(typeof Section!=="function")return[];
          return [{rank:0,node:L.createElement(Section)}];
        },
      }],
    }]`;

/* ── 安全的写入：先断硬链接再写 ──────────────────────────────────────────── */
function writeBreakingLink(path, text) {
  writeFileSync(`${path}.tmp-fuse`, text, 'utf8');
  try { unlinkSync(path); } catch { /* 文件可能已不在 */ }
  // 用 rename 落位（同一目录，原子）
  const { renameSync } = require('node:fs');
  renameSync(`${path}.tmp-fuse`, path);
}

/** 首次改动前备份原文；已有备份则不覆盖。 */
function backupOnce(path) {
  if (!existsSync(BACKUP_DIR)) mkdirSync(BACKUP_DIR, { recursive: true });
  const target = join(BACKUP_DIR, `${basename(path)}.${basename(dirname(path))}.orig`);
  if (!existsSync(target)) copyFileSync(path, target);
  return target;
}

function backupPathFor(path) {
  return join(BACKUP_DIR, `${basename(path)}.${basename(dirname(path))}.orig`);
}

/* ── 应用 / 还原 ────────────────────────────────────────────────────────── */
const mode = process.argv.includes('--revert') ? 'revert'
  : process.argv.includes('--check') ? 'check' : 'apply';

const targets = [
  { name: 'engine', path: ENGINE_CLIENT, matcher: ENGINE_RE, replacement: ENGINE_FUSED, mark: ENGINE_MARK },
  { name: 'fontcolor', path: ENGINE_CLIENT, matcher: FONTCOLOR_RE, replacement: FONTCOLOR_FUSED, mark: FONTCOLOR_MARK },
  { name: 'labelblocks', path: ENGINE_CLIENT, matcher: LABELBLOCK_RE, replacement: LABELBLOCK_FUSED, mark: LABELBLOCK_MARK, global: true },
  { name: 'about-repo', path: ENGINE_CLIENT, matcher: REPO_FROM, replacement: REPO_TO, mark: REPO_MARK, global: true },
  { name: 'expose-mode', path: ENGINE_CLIENT, matcher: RETURN_AT_ENGINE, replacement: `${MODE_HOOK}\n\t\treturn module.exports;`, mark: MODE_MARK },
  { name: 'no-typo-tab', path: ENGINE_CLIENT, matcher: NOTYPO_ANCHOR, replacement: `/* ${NOTYPO_MARK} */`, mark: NOTYPO_MARK },
  { name: 'no-beta-tab', path: ENGINE_CLIENT, matcher: NOBETA_ANCHOR, replacement: `/* ${NOBETA_MARK} */`, mark: NOBETA_MARK },
  { name: 'no-app-tab', path: ENGINE_CLIENT, matcher: NOAPPTAB_ANCHOR, replacement: `/* ${NOAPPTAB_MARK} */`, mark: NOAPPTAB_MARK },
  { name: 'no-ext-tab', path: ENGINE_CLIENT, matcher: EXTTAB_ANCHOR, replacement: `/* ${EXTTAB_MARK} */`, mark: EXTTAB_MARK },
  { name: 'theme', path: THEME_SETTINGS, matcher: THEME_RE, replacement: THEME_FUSED, mark: THEME_MARK },
  { name: 'dedupe-za', path: THEME_SETTINGS, matcher: DEDUPE_ANCHOR_ZA, replacement: DEDUPE_ZA_REPLACED, mark: DEDUPE_MARK },
  { name: 'dedupe-groups', path: THEME_SETTINGS, matcher: DEDUPE_ANCHOR_GROUPS, replacement: DEDUPE_GROUPS_REPLACED, mark: DEDUPE_GROUPS_REPLACED },
  { name: 'dedupe-tabs', path: THEME_SETTINGS, matcher: DEDUPE_ANCHOR_TABS, replacement: DEDUPE_TABS_REPLACED, mark: DEDUPE_TABS_REPLACED },
];

const report = [];
for (const t of targets) {
  const text = readFileSync(t.path, 'utf8');
  const fused = text.includes(t.mark);

  if (mode === 'check') { report.push([t.name, fused ? 'fused' : 'clean']); continue; }

  if (mode === 'revert') {
    if (!fused) { report.push([t.name, 'already-clean']); continue; }
    const backup = backupPathFor(t.path);
    if (!existsSync(backup)) {
      console.error(`[fuse] no backup for ${t.name} (${backup}); reinstall the package instead`);
      process.exit(1);
    }
    writeBreakingLink(t.path, readFileSync(backup, 'utf8'));
    report.push([t.name, 'reverted']);
    continue;
  }

  // apply
  if (fused) { report.push([t.name, 'already-fused']); continue; }

  if (t.global === true) {
    // 全局替换：命中所有匹配（清空两处字阶改写块）
    const hits = text.match(t.matcher);
    if (hits === null) { report.push([t.name, 'no-target']); continue; }
    backupOnce(t.path);
    writeBreakingLink(t.path, text.replace(t.matcher, t.replacement));
    report.push([t.name, `fused(${hits.length})`]);
    continue;
  }

  const match = typeof t.matcher === 'string'
    ? (text.includes(t.matcher) ? t.matcher : null)
    : t.matcher.exec(text);
  if (match === null) {
    console.error(`[fuse] anchor not found in ${t.path}`);
    process.exit(1);
  }
  backupOnce(t.path);
  const hit = typeof t.matcher === 'string' ? t.matcher : match[0];
  writeBreakingLink(t.path, text.replace(hit, t.replacement));
  report.push([t.name, 'fused']);
}

for (const [name, state] of report) console.log(`  ${name}: ${state}`);

if (mode === 'check') {
  const allFused = report.every(([, s]) => s === 'fused');
  console.log(allFused ? 'fused' : 'not fused');
  process.exit(allFused ? 0 : 1);
}
