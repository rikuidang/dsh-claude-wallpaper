#!/usr/bin/env node
/**
 * 把上游 `dsh-plugin-wallpaper-engine@<ver>` 及其组件子包**冻结**进 `vendor/`。
 *
 * 为什么需要这一步（而不是让 pnpm 装 `dependencies`）：融合版把壁纸引擎的客户端
 * 与宿主产物当成自己的构建输入 —— 安装期去改**别人已安装的包**（旧版 postinstall 的
 * 做法）既会被 pnpm 默认拦掉（不跑 postinstall），又会污染共享的 node_modules。
 * 所以改成构建期一次性冻结：`vendor/` 随包发布，`cordis.patch.yml` 用**相对行名**
 * 指向它，运行期不再碰任何别处。
 *
 * 冻结时做的三件事（都不改上游语义，只改「怎么找到彼此」）：
 *   ① 剪掉在我们的发行版里无意义的文档与截图（README*、plugin-detail*、assets/readme/）；
 *   ② 把主包对三个组件子包的**裸包名 import** 改成相对路径 —— 子包不再被安装成
 *      独立包，裸名无处可解；宿主 import 与客户端 `require(包名)` 的解析面不同，
 *      后者仍然按包名走（子包各自保留 package.json 与 name，客户端模块表按名登记）；
 *   ③ 重写引擎自己的 `cordis.patch.yml` 行名，喂它 `apply()` 里的子包启动自检。
 *
 * 用法：
 *   node scripts/vendor-upstream.mjs            # 默认版本取 script 里的 PINNED
 *   node scripts/vendor-upstream.mjs 1.5.2      # 指定版本
 *   node scripts/vendor-upstream.mjs --verify   # 只校验 vendor/ 已与 PINNED 一致
 *
 * 许可证：上游是 MIT。`vendor/` 内保留原始 `LICENSE` 与 package.json 全部字段；
 * 项目级署名见 docs/THIRD_PARTY_NOTICES.md 与《关于》页的致谢名单（逐字保留）。
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VENDOR = join(ROOT, 'vendor');

/** 上游版本（与 package.json 里的说明、docs/THIRD_PARTY_NOTICES.md 保持一致）。 */
const PINNED = '1.5.2';

/** 主包 + 本发行版真正要用的组件子包。顺序即 patch 行顺序。 */
const PACKAGES = [
  'dsh-plugin-wallpaper-engine',
  'dsh-plugin-wallpaper-engine-about-notice',
  'dsh-plugin-wallpaper-engine-mascot-avatar',
  'dsh-plugin-wallpaper-engine-media-bridge',
  'dsh-plugin-wallpaper-engine-glass',
];

/** 主包内对本发行版无意义的文档与截图（省 1M+）。 */
const PRUNE_IN_MAIN = [
  'README.md',
  'README.en.md',
  'README.beginner.md',
  'plugin-detail.en.md',
  'plugin-detail.zh.md',
  'assets/readme',
];

/** 主包对子包的裸包名 import → 相对路径（构建期冻结的一块，见头注 ②）。 */
// ⚠️ 这两个点数是承重的：改写点在 `lib/index.js` 里，`../` 只到引擎包根，
//    必须 `../../` 才能落到 `vendor/`（子包的共同父目录）。
const REWRITES = [
  [
    "from 'dsh-plugin-wallpaper-engine-about-notice'",
    "from '../../dsh-plugin-wallpaper-engine-about-notice/lib/index.js'",
  ],
  [
    "from 'dsh-plugin-wallpaper-engine-mascot-avatar'",
    "from '../../dsh-plugin-wallpaper-engine-mascot-avatar/lib/index.js'",
  ],
  [
    "from 'dsh-plugin-wallpaper-engine-media-bridge'",
    "from '../../dsh-plugin-wallpaper-engine-media-bridge/lib/index.js'",
  ],
];

/**
 * 冻结版 `vendor/dsh-plugin-wallpaper-engine/cordis.patch.yml`。
 *
 * 引擎 `apply()` 会读本文件取得「本发行版声明了哪些子包行」再逐个解析（§0b 自检）；
 * 解析不到会**大声抛错**，所以这份文件必须与 `vendor/` 的真实内容一致。
 * 它不是装载的来源 —— 行集的唯一真源是仓库根的 `cordis.patch.yml`。
 */
const VENDOR_PATCH = `# dsh-plugin-wallpaper-engine —— 本发行版内置的 vendor 副本
#
# ⚠️ 这不是上游原文件。本文件属于 \`dsh-claude-wallpaper\` 构建期冻结进来的 vendor 树，
#    只为满足引擎 \`apply()\` 里的**子包启动自检**（§0b）：那一段会读本文件取得「本发行版
#    声明了哪些子包行」，再逐个解析一遍，解析不到就大声抛错。
#
# 与原文件的差异（全部因为「融合发行版」这个事实）：
#   ① 行 \`name\` 改成**相对本文件所在目录**的路径。上游用裸包名，靠 profile 的
#      node_modules 解析；本发行版把子包平铺在 \`<包根>/vendor/\` 下，不安装成独立包，
#      所以裸名无处可解。DSH 解析 patch 时会把相对行名锚定在 patch 文件旁
#      （\`anchorInsertedPluginNames\`），这套写法与宿主同源。
#   ② 只保留本发行版真正随包发出的子包行（about-notice / mascot-avatar /
#      media-bridge / glass）。上游另外几条（fx / parallax / fonts / pet-link）
#      不在本发行版的范围内，删掉以免自检对不存在的包判红。
#   ③ \`id\` 与上游逐字一致（\`wallpaper-engine-glass\` 等被设置页与客户端按 id 引用）。
#
# 行集的**唯一真源**是 \`dsh-claude-wallpaper/cordis.patch.yml\`；本文件不参与装载。

- insert:
    - id: wallpaper-engine
      name: '../../dsh-plugin-wallpaper-engine/lib/index.js'
    - id: wallpaper-engine-about-notice
      name: '../../dsh-plugin-wallpaper-engine-about-notice/lib/index.js'
    - id: wallpaper-engine-mascot-avatar
      name: '../../dsh-plugin-wallpaper-engine-mascot-avatar/lib/index.js'
    - id: wallpaper-engine-media-bridge
      name: '../../dsh-plugin-wallpaper-engine-media-bridge/lib/index.js'
    - id: wallpaper-engine-glass
      name: '../../dsh-plugin-wallpaper-engine-glass/lib/index.js'
`;

function log(...args) {
  console.log('[vendor]', ...args);
}

function fail(message) {
  console.error(`[vendor] ${message}`);
  process.exit(1);
}

/** 下载并解开一个 npm tarball 到 `vendor/<name>/`。 */
async function fetchPackage(name, version) {
  const url = `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`;
  log(`fetch ${name}@${version}`);
  const response = await fetch(url);
  if (!response.ok) fail(`${name}@${version}: HTTP ${response.status} for ${url}`);
  const bytes = new Uint8Array(await response.arrayBuffer());

  const target = join(VENDOR, name);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });

  // tar 由 Node 自己解（`node:zlib` + 手写 USTAR 解析），不依赖系统 tar。
  await extractTarGz(bytes, target);
  const manifest = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8'));
  if (manifest.version !== version) fail(`${name}: extracted ${manifest.version}, expected ${version}`);
  return manifest;
}

/**
 * 解 USTAR（npm 的 tar 形态：单层 `package/` 前缀 + 512 字节对齐 + gzip）。
 * 只受理普通文件与目录，符号链接忽略（npm 包里没有承重的链接）。
 */
async function extractTarGz(bytes, target) {
  const { gunzipSync } = await import('node:zlib');
  const tar = gunzipSync(bytes);
  let offset = 0;
  let pendingLongName = null;

  const text = (start, length) => {
    const slice = tar.subarray(start, start + length);
    const end = slice.indexOf(0);
    return slice.subarray(0, end < 0 ? slice.length : end).toString('utf8');
  };
  const octal = (start, length) => {
    const raw = text(start, length).trim();
    return raw === '' ? 0 : parseInt(raw, 8);
  };

  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) break;

    const name = text(offset, 100);
    const prefix = text(offset + 345, 155);
    const size = octal(offset + 124, 12);
    const mode = octal(offset + 100, 8);
    const type = String.fromCharCode(header[156] || 48);
    const body = tar.subarray(offset + 512, offset + 512 + size);
    offset += 512 + Math.ceil(size / 512) * 512;

    if (type === 'L') {
      // GNU long name：内容就是下一个条目的完整路径
      pendingLongName = body.subarray(0, body.indexOf(0) < 0 ? body.length : body.indexOf(0)).toString('utf8');
      continue;
    }

    const full = (pendingLongName ?? (prefix ? `${prefix}/${name}` : name)).replace(/^package\//, '');
    pendingLongName = null;
    if (full === '' || full === 'package') continue;
    if (full.split('/').includes('..')) fail(`refusing traversal entry: ${full}`);

    const isDir = type === '5' || full.endsWith('/');
    const destination = join(target, full);
    if (!destination.startsWith(target)) fail(`refusing escaping entry: ${full}`);

    if (isDir) {
      mkdirSync(destination, { recursive: true });
      continue;
    }
    if (type !== '0' && type !== '\0' && type !== '' && type !== ' ' && type !== 'x' && type !== 'g') {
      // 符号链接 / 硬链接 / 设备节点：npm 包里不应出现，直接跳过而不是猜
      log(`skip ${full} (tar type ${type})`);
      continue;
    }
    mkdirSync(dirname(destination), { recursive: true });
    // 保留可执行位（构建脚本、.sh）
    writeFileSync(destination, body, { mode: mode & 0o777 ? mode & 0o777 : 0o644 });
  }
}

function prune(engineDir) {
  for (const relative of PRUNE_IN_MAIN) {
    const target = join(engineDir, relative);
    if (!existsSync(target)) continue;
    rmSync(target, { recursive: true, force: true });
    log(`prune ${relative}`);
  }
}

function rewriteImports(engineDir) {
  const entry = join(engineDir, 'lib', 'index.js');
  let source = readFileSync(entry, 'utf8');
  for (const [from, to] of REWRITES) {
    if (source.includes(to)) continue;
    if (!source.includes(from)) fail(`import rewrite anchor missing in lib/index.js: ${from}`);
    source = source.split(from).join(to);
  }
  writeFileSync(entry, source, 'utf8');
  log('rewrote 3 cross-package imports to relative paths');
}

/**
 * 上游把 `engines.dsh` 钉死在 `^0.2.0-rc.1`。DSH 0.3 在加载前按
 * `semver.satisfies(version, range, { includePrerelease: true })` 做检查，
 * 对不上就把整行禁用（`dsh: disabling profile plugin row "wallpaper-engine"`），
 * 壁纸与液态玻璃一起消失。这里把范围放宽到已实测的 0.2 与 0.3：
 * 上游 1.5.2 的代码在 0.3.0-rc.5 下运行正常，只是声明没跟上。
 */
const DSH_RANGE = '^0.2.0-rc.1 || ^0.3.0-rc.5';

function widenEnginesRange(engineDir) {
  const file = join(engineDir, 'package.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  manifest.engines = { ...manifest.engines, dsh: DSH_RANGE };
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  log(`engines.dsh -> ${DSH_RANGE}`);
}

/**
 * 子包 tarball 里**没有 LICENSE 文件**（只有主包带），但它们同样是 MIT 覆盖的代码。
 * 冻结时把主包那份 MIT 原文复制进每个子包目录 —— 许可要求「随副本附带版权声明与
 * 许可全文」，这条是硬要求，不是补丁。
 */
function propagateLicence() {
  const source = join(VENDOR, 'dsh-plugin-wallpaper-engine', 'LICENSE');
  if (!existsSync(source)) fail('vendor/dsh-plugin-wallpaper-engine/LICENSE is missing');
  const text = readFileSync(source, 'utf8');
  for (const name of PACKAGES) {
    const target = join(VENDOR, name, 'LICENSE');
    writeFileSync(target, text, 'utf8');
  }
  log(`propagated LICENSE to ${PACKAGES.length} vendored packages`);
}

function writeVendorPatch(engineDir) {
  writeFileSync(join(engineDir, 'cordis.patch.yml'), VENDOR_PATCH, 'utf8');
  log('wrote vendored cordis.patch.yml');
}

/** 冻结后自检：引擎的启动断言必须能在 `vendor/` 内部解析通过。 */
async function selfCheck() {
  const engineDir = join(VENDOR, 'dsh-plugin-wallpaper-engine');
  const { subpackageRows, assertSubpackagesResolvable } = await import(
    new URL(`file://${engineDir.replace(/\\/g, '/')}/lib/subpackage-boot.js`).href
  );
  const { createRequire } = await import('node:module');
  const manifest = JSON.parse(readFileSync(join(engineDir, 'package.json'), 'utf8'));
  const rows = subpackageRows(readFileSync(join(engineDir, 'cordis.patch.yml'), 'utf8'), manifest.name);
  const requireFromEngine = createRequire(join(engineDir, 'lib', 'index.js'));
  assertSubpackagesResolvable(rows, (name) => {
    try {
      return requireFromEngine.resolve(name);
    } catch {
      return null;
    }
  });
  log(`self-check passed (${rows.length} subpackage rows)`);
}

async function main() {
  const args = process.argv.slice(2);
  const verifyOnly = args.includes('--verify');
  const requested = args.find((arg) => /^\d+\.\d+\.\d+/.test(arg)) ?? PINNED;

  if (verifyOnly) {
    for (const name of PACKAGES) {
      const manifest = join(VENDOR, name, 'package.json');
      if (!existsSync(manifest)) fail(`missing ${name}; run node scripts/vendor-upstream.mjs`);
      const version = JSON.parse(readFileSync(manifest, 'utf8')).version;
      if (version !== requested) fail(`${name}: vendored ${version}, expected ${requested}`);
      if (!existsSync(join(VENDOR, name, 'LICENSE'))) fail(`${name}: LICENSE is missing`);
    }
    await selfCheck();
    log(`vendor/ matches ${requested}`);
    return;
  }

  mkdirSync(VENDOR, { recursive: true });
  for (const name of PACKAGES) await fetchPackage(name, requested);

  const engineDir = join(VENDOR, 'dsh-plugin-wallpaper-engine');
  prune(engineDir);
  rewriteImports(engineDir);
  widenEnginesRange(engineDir);
  propagateLicence();
  writeVendorPatch(engineDir);
  await selfCheck();
  log(`done — vendor/ frozen at ${requested}`);
}

await main();
