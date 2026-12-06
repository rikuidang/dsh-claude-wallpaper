/**
 * scripts/engine-about.mjs —— 「关于」页的两处外科手术。
 *
 * ══ 改什么 ═══════════════════════════════════════════════════════════════════
 *   ① 删掉「加入交流群」整节（两张 QQ / 抖音二维码卡片）。上游把它作为
 *      `renderAboutTab` 返回值里的第 ③ 个 section 写死，没有开关，只能整块摘掉。
 *   ② 把「贡献者致谢」的名单换成本仓库的归属说明（上游逐个列了十几位贡献者，
 *      合并版换了作者与仓库，那份名单不再适用；MIT 要求的项目级署名保留）。
 *
 * ══ 怎么删（关键）══════════════════════════════════════════════════════════════
 *   产物是 `React.createElement(...)` 的嵌套调用，没有可用的 CSS 选择器或开关。
 *   所以按**括号配对**切：从 "💬 加入交流群" 往前找到包住它的
 *   `React.createElement("div", { className: "we-picker__section" },`，再从那里
 *   向后数括号直到闭合，整段替换成一句注释。
 *   ⚠️ 不能用正则 `[\s\S]*?` 硬吃到下一个 section —— 中间有嵌套对象与字符串，
 *   提前截断会留下半个表达式，产物直接语法错误（这类文件里字符串里还带括号）。
 *
 * 幂等：靠 MARK 注释判定。
 * 用法：`node scripts/engine-about.mjs [--check]`
 */

import { readFileSync, writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const home = process.env.USERPROFILE || process.env.HOME || '';
const ENGINE = join(home, '.dsh', 'profiles', 'desktop', 'node_modules',
  'dsh-plugin-wallpaper-engine', 'lib', 'client.js');

const MARK_JOIN = 'dsh:drop-join-group';
const MARK_CREDITS = 'dsh:credits';

const CREDITS_NEW = `const credits = [ /* ${MARK_CREDITS} */
      weT("🌱 本项目由两个 MIT 开源项目合并而来：dsh-claude-style（Claude Code 风格主题）与 dsh-wallpaper-engine（壁纸引擎）。感谢它们各自的原作者与贡献者。"),
      weT("🚀 合并、配色归一与后续维护：rikuidang"),
    ];`;

/** 从 open 处的 `(` 起，返回与之配对的 `)` 的下标（跳过字符串与模板串）。 */
function matchParen(text, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < text.length; i += 1) {
    const ch = text[i];
    if (quote !== null) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** 从 open 处的 `[` 起，返回与之配对的 `]`。 */
function matchBracket(text, open) {
  return matchParen(text.replace(/[\[\]]/g, (m) => (m === '[' ? '(' : ')')), open);
}

function removeJoinGroup(text) {
  const anchor = text.lastIndexOf('weT("💬 加入交流群")');
  if (anchor < 0) return { text, changed: false, reason: 'anchor missing' };

  const callStart = text.lastIndexOf('React.createElement("div", { className: "we-picker__section" },', anchor);
  if (callStart < 0) return { text, changed: false, reason: 'section start missing' };

  const openParen = text.indexOf('(', callStart);
  const closeParen = matchParen(text, openParen);
  if (closeParen < 0) return { text, changed: false, reason: 'unbalanced parens' };

  const replacement = `/* ${MARK_JOIN} —— 交流群整节已移除 */null`;
  return {
    text: `${text.slice(0, callStart)}${replacement}${text.slice(closeParen + 1)}`,
    changed: true,
  };
}

function replaceCredits(text) {
  const start = text.indexOf('const credits = [');
  if (start < 0) return { text, changed: false, reason: 'credits missing' };
  const open = text.indexOf('[', start);
  const close = matchBracket(text, open);
  if (close < 0) return { text, changed: false, reason: 'unbalanced credits' };
  return { text: `${text.slice(0, start)}${CREDITS_NEW}${text.slice(close + 1)}`, changed: true };
}

function writeBreakingLink(path, payload) {
  const tmp = `${path}.dsh-about.tmp`;
  writeFileSync(tmp, payload, 'utf8');
  try { unlinkSync(path); } catch { /* 目标可能已不存在 */ }
  renameSync(tmp, path);
}

if (!existsSync(ENGINE)) {
  console.error(`[about] engine bundle not found: ${ENGINE}`);
  process.exit(1);
}

let text = readFileSync(ENGINE, 'utf8');
const report = [];

if (text.includes(MARK_JOIN)) report.push(['join-group', 'already']);
else {
  const r = removeJoinGroup(text);
  if (!r.changed) { console.error(`[about] join-group: ${r.reason}`); process.exit(1); }
  text = r.text;
  report.push(['join-group', 'removed']);
}

if (text.includes(MARK_CREDITS)) report.push(['credits', 'already']);
else {
  const r = replaceCredits(text);
  if (!r.changed) { console.error(`[about] credits: ${r.reason}`); process.exit(1); }
  text = r.text;
  report.push(['credits', 'updated']);
}

if (!process.argv.includes('--check')) writeBreakingLink(ENGINE, text);
for (const [name, state] of report) console.log(`  ${name}: ${state}`);
