/**
 * scripts/scan-bare-imports.mjs —— 构建期自检：列出某个插件目录树里所有**裸说明符**
 * （非相对、非绝对、非 node: 内置）的静态 import / export-from / 动态 import / require。
 *
 * 用途：vendor 进本包的上游包不允许依赖宿主 node_modules 的层级布局，
 * 跨包说明符必须在融合期改写成相对路径。这个脚本就是"到底要改哪几行"的真源。
 *
 * 用法：node scripts/scan-bare-imports.mjs <dir> [<dir>...]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { builtinModules } from 'node:module';

const BUILTINS = new Set([
  ...builtinModules,
  ...builtinModules.map((m) => `node:${m}`),
]);

const SKIP_DIRS = new Set(['node_modules', 'assets', 'test', 'tests', '.git']);
const EXT = /\.(js|mjs|cjs)$/;

/** 收集目录下可扫描的源文件。 */
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(full, out);
    } else if (EXT.test(name)) {
      out.push(full);
    }
  }
  return out;
}

const PATTERNS = [
  // import ... from 'x' / import 'x'
  /(?<![\w$.])import\s+(?:[^'"()]*?\s+from\s+)?['"]([^'"\n]+)['"]/g,
  // export ... from 'x'
  /(?<![\w$.])export\s+[^'"()]*?\s+from\s+['"]([^'"\n]+)['"]/g,
  // import('x')
  /(?<![\w$.])import\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  // require('x')
  /(?<![\w$.])require\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
];

function isBare(spec) {
  if (!spec) return false;
  if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('#')) return false;
  if (/^[a-zA-Z]:[\\/]/.test(spec)) return false;
  if (spec.startsWith('file:') || spec.startsWith('data:') || spec.startsWith('http')) return false;
  if (BUILTINS.has(spec)) return false;
  return true;
}

/** 把每个文件按物理行号切开，便于报告 import 行号。 */
function lineStarts(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) if (text[i] === '\n') starts.push(i + 1);
  return starts;
}

function lineOf(starts, index) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= index) lo = mid; else hi = mid - 1;
  }
  return lo + 1;
}

const roots = process.argv.slice(2);
if (roots.length === 0) {
  console.error('usage: node scripts/scan-bare-imports.mjs <dir> [<dir>...]');
  process.exit(2);
}

const rows = [];
for (const root of roots) {
  for (const file of walk(root)) {
    const text = readFileSync(file, 'utf8');
    const starts = lineStarts(text);
    for (const re of PATTERNS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        if (isBare(m[1])) rows.push({ file, line: lineOf(starts, m.index), spec: m[1] });
      }
    }
  }
}

const bySpec = new Map();
for (const row of rows) {
  if (!bySpec.has(row.spec)) bySpec.set(row.spec, []);
  bySpec.get(row.spec).push(row);
}

console.log(`共 ${rows.length} 处裸说明符，分属 ${bySpec.size} 个包：`);
for (const [spec, list] of [...bySpec.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`\n  ${spec}  (${list.length})`);
  for (const r of list) console.log(`    ${r.file}:${r.line}`);
}
