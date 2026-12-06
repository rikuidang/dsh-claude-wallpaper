import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const home = process.env.USERPROFILE || process.env.HOME || '';
const P = join(home, '.dsh', 'profiles', 'desktop', 'node_modules',
  'dsh-plugin-wallpaper-engine', 'lib', 'client.js');
let s = readFileSync(P, 'utf8');
const before = s;
s = s.replace('/* dsh:no-appearance-tab */', '{ id: "appearance", get label() { return weT("外观"); } },');
if (s !== before) {
  const tmp = P + '.restore.tmp';
  writeFileSync(tmp, s, 'utf8');
  try { unlinkSync(P); } catch {}
  renameSync(tmp, P);
  console.log('appearance tab restored');
} else console.log('nothing to restore');
