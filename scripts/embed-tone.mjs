/**
 * scripts/embed-tone.mjs — 把 `lib/client.wallpaper-tone.js` 粘进 Claude Style 的主
 * client bundle 工厂作用域（一个 npm 包只导出一条 `dsh.client`，所以必须同作用域）。
 *
 * 幂等：先剥离上一次嵌入的块，再重新嵌入。
 * 用法：`node scripts/embed-tone.mjs [--strip]`
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT = join(ROOT, 'lib', 'client.js');
const SOURCE = join(ROOT, 'lib', 'client.wallpaper-tone.js');

const MARK_BEGIN = '/* ==== dsh-claude-wallpaper: wallpaper tone (start) ==== */';
const MARK_END = '/* ==== dsh-claude-wallpaper: wallpaper tone (end) ==== */';
const DECL_RE = /let __dscwTone\s*=\s*null;/;
const RETURN_AT = '    return module.exports';

const APPLY_ANCHOR = 'e.effect(()=>R,`${Be}: Claude Code desktop theme`);';
const APPLY_HOOK = '\n    try{__dscwTone=installClaudeWallpaperTone();}catch(__e){console.error("[dsh-claude-wallpaper] wallpaper tone failed:",__e);}';
const TEARDOWN_ANCHOR = 'function R(){if(v)return;v=!0,';
const TEARDOWN_HOOK = 'typeof __dscwTone==="function"&&(__dscwTone(),__dscwTone=null);';

const source = readFileSync(SOURCE, 'utf8');
const body = source.slice(
  source.indexOf(MARK_BEGIN) + MARK_BEGIN.length,
  source.lastIndexOf(MARK_END),
).trim();

function strip(input) {
  let out = input;
  let stripped = false;

  const match = DECL_RE.exec(out);
  if (match !== null) {
    const ret = out.indexOf(RETURN_AT, match.index);
    if (ret >= 0) {
      out = out.slice(0, match.index) + out.slice(ret);
      stripped = true;
    }
  }
  const hookRe = /\n?\s*try\{__dscwTone=installClaudeWallpaperTone\(\);\}catch\(__e\)\{console\.error\("\[dsh-claude-wallpaper\] wallpaper tone failed:",__e\);\}/;
  if (hookRe.test(out)) { out = out.replace(hookRe, ''); stripped = true; }
  const tear = 'typeof __dscwTone==="function"&&(__dscwTone(),__dscwTone=null);';
  if (out.includes(tear)) { out = out.split(tear).join(''); stripped = true; }
  return { text: out, stripped };
}

let client = readFileSync(CLIENT, 'utf8');
const first = strip(client);
const wasEmbedded = first.stripped;
client = first.text;

if (process.argv.includes('--strip')) {
  writeFileSync(CLIENT, client, 'utf8');
  console.log(`[embed-tone] stripped (was embedded: ${wasEmbedded})`);
  process.exit(0);
}

if (!client.includes(APPLY_ANCHOR)) throw new Error('[embed-tone] apply anchor not found');
client = client.replace(APPLY_ANCHOR, `${APPLY_ANCHOR}${APPLY_HOOK}`);

if (!client.includes(TEARDOWN_ANCHOR)) throw new Error('[embed-tone] teardown anchor not found');
client = client.replace(TEARDOWN_ANCHOR, `function R(){if(v)return;v=!0,${TEARDOWN_HOOK}`);

const insertAt = client.lastIndexOf(RETURN_AT);
if (insertAt < 0) throw new Error('[embed-tone] factory return not found');
client = `${client.slice(0, insertAt)}let __dscwTone = null;\n${body}\n\n${client.slice(insertAt)}`;

writeFileSync(CLIENT, client, 'utf8');
console.log(`[embed-tone] embedded ${body.length} bytes (replaced: ${wasEmbedded})`);
