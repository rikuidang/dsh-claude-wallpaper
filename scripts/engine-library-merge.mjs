/**
 * scripts/engine-library-merge.mjs —— 把壁纸的「外观」面板并到「壁纸库」页签下面。
 *
 * ══ 目标（用户口径）════════════════════════════════════════════════════════════
 *   「壁纸库」里要能直接看到：主题模式、思考态动图、液态玻璃与圆角；
 *   「外观」这个页签整个不要。
 *
 * ══ 为什么能做到 ══════════════════════════════════════════════════════════════
 *   `renderAppearanceTab` 就定义在**壁纸面板组件内部**，和 `renderActiveTab` 同一个
 *   作用域。之前的失败是把它暴露到工厂末尾（那里看不见它）。这里不跨作用域：
 *     · 把外观分支的实参对象**原样搬进**一个闭包工厂 `__DSH_APPCTX__`；
 *     · 在页签内容拼装处，`activeTab === "library"` 时额外渲染
 *       `renderAppearanceTab(__DSH_APPCTX__())`。
 *   闭包捕获的是组件局部变量（setSetting / sel / fontSetCtx …），与原来那一路完全同源。
 *
 * ══ 安全性 ═══════════════════════════════════════════════════════════════════
 *   · 实参对象用**括号配对**整体搬移，不靠正则猜边界；
 *   · 额外内容包在 try/catch 里：拿不到 ctx 就渲染 null，不会连累壁纸库本身；
 *   · 幂等：靠 MARK 注释。
 *
 * 用法：`node scripts/engine-library-merge.mjs`
 */

import { readFileSync, writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const home = process.env.USERPROFILE || process.env.HOME || '';
const ENGINE = join(home, '.dsh', 'profiles', 'desktop', 'node_modules',
  'dsh-plugin-wallpaper-engine', 'lib', 'client.js');

const MARK = 'dsh:merge-appearance-into-library';

/** 跳过字符串与模板串的括号配对。 */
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
    else if (ch === ')') { depth -= 1; if (depth === 0) return i; }
  }
  return -1;
}

if (!existsSync(ENGINE)) { console.error('[merge] engine bundle missing'); process.exit(1); }
let text = readFileSync(ENGINE, 'utf8');

if (text.includes(MARK)) { console.log('  merge: already'); process.exit(0); }

// ── ① 把外观分支的实参搬进闭包工厂 ─────────────────────────────────────────
const BRANCH = 'if (activeTab === "appearance") return renderAppearanceTab(';
const at = text.indexOf(BRANCH);
if (at < 0) { console.error('[merge] appearance branch missing'); process.exit(1); }

const openParen = text.indexOf('(', at + BRANCH.length - 1);
const closeParen = matchParen(text, openParen);
if (closeParen < 0) { console.error('[merge] unbalanced appearance args'); process.exit(1); }

const args = text.slice(openParen + 1, closeParen);
const branchReplacement =
  `globalThis.__DSH_APPCTX__ = () => (${args});` +
  `if (activeTab === "appearance") return renderAppearanceTab(globalThis.__DSH_APPCTX__());`;
text = text.slice(0, at) + branchReplacement + text.slice(closeParen + 1);

// ── ② 页签内容拼装处：壁纸库额外渲染外观面板 ───────────────────────────────
const CONTENT = 'renderActiveTab(),';
const contentAt = text.indexOf(CONTENT);
if (contentAt < 0) { console.error('[merge] tab content anchor missing'); process.exit(1); }

const EXTRA = `renderActiveTab(),/* ${MARK} */activeTab === "library" && (() => {
                  try {
                    const f = globalThis.__DSH_APPCTX__;
                    return typeof f === "function" ? renderAppearanceTab(f()) : null;
                  } catch (e) { return null; }
                })(),`;
text = text.slice(0, contentAt) + EXTRA + text.slice(contentAt + CONTENT.length);

const tmp = `${ENGINE}.merge.tmp`;
writeFileSync(tmp, text, 'utf8');
try { unlinkSync(ENGINE); } catch { /* 可能已不存在 */ }
renameSync(tmp, ENGINE);
console.log('  merge: applied');
