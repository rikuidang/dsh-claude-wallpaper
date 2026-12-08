/**
 * scripts/verify-fusion.mjs — 融合产物的静态与行为验证。
 *
 * 断言：
 *   ① 壁纸引擎产物：不再注册 settings.section，改为暴露 __DSH_WALLPAPER_SECTION__
 *   ② Claude Style 设置产物：页签表多出第七个模块，id 是 wallpaper
 *   ③ 两个产物都能被 --check 解析（语法合法）
 *   ④ 融合后「壁纸」模块的 rows() 在组件缺席时返回空数组（不崩）
 *   ⑤ 组件在场时返回一行，且 node 是 React 元素
 *   ⑥ 无运行期观察者 / 无 DOM 查询（与上一版 DOM 注入方案的硬分界）
 *
 * 用法：`node scripts/verify-fusion.mjs`
 */

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const check = (ok, label, detail = '') => {
  if (ok) console.log(`  ok   ${label}`);
  else { failures.push(`${label}: ${detail}`); console.log(`  FAIL ${label}: ${detail}`); }
};

const ENGINE = join(ROOT, 'vendor', 'dsh-plugin-wallpaper-engine', 'lib', 'client.js');
const THEME = join(ROOT, 'lib', 'client.settings.js');

check(existsSync(ENGINE), 'engine client bundle present', ENGINE);
check(existsSync(THEME), 'theme settings chunk present', THEME);

const engineSource = readFileSync(ENGINE, 'utf8');
const themeSource = readFileSync(THEME, 'utf8');

// ① 引擎侧
check(
  engineSource.includes('globalThis.__DSH_WALLPAPER_SECTION__ = WallpaperPickerSection'),
  'engine exposes its section component',
);
check(
  !engineSource.includes('setAttribute("data-we-ui-color"'),
  'engine no longer attaches the ui-colour gate (no font recolouring)',
);
check(
  engineSource.includes('dsh:wallpaper-no-font-color'),
  'font-colour removal marker present',
);
check(
  !/id:\s*"wallpaper-engine"[^}]*order:\s*500/.test(engineSource),
  'engine no longer registers a standalone settings section',
);

// ② 主题侧
check(themeSource.includes('id:"wallpaper"'), 'theme gained a wallpaper tab module');
check(
  /ua=\[ns\(\),qo\(\),Zo\(\),jo\(\),os\(\),rs\(\),/.test(themeSource),
  'wallpaper module appended as the 7th tab',
);

// ③ 语法（node --check 由 shell 层做；这里做轻量 eval 检查）
try {
  new vm.Script(engineSource);
  check(true, 'engine bundle parses');
} catch (error) {
  check(false, 'engine bundle parses', error.message);
}
try {
  new vm.Script(themeSource);
  check(true, 'theme chunk parses');
} catch (error) {
  check(false, 'theme chunk parses', error.message);
}

// ④⑤ 行为：把融合进去的「壁纸」模块单独抽出来求值
// 产物形态：
//   ua=[ns(),…,{
//     id:"wallpaper", label:()=>"壁纸",
//     groups:()=>[{ id:"wallpaper-pane", label:()=>"", rows:()=>{…} }],
//   }];
//   ua=ua.filter(m=>!__dscwHide.has(m.id)),Hc=Ut();
//
// ⚠️ 收尾锚点必须是**行首缩进的** `    }];`：产物的 rows() 里自带
//    `return [{rank:0,node:L.createElement(Section)}];`，裸 `}];` 会先撞上它，
//    切出来的片段恰好缺掉 groups。用它后面紧跟的 `ua=ua.filter` 再证一次。
const closeAt = themeSource.search(/\r?\n    \}\]\;ua=/);
const moduleMatch = closeAt > 0 ? themeSource.slice(0, closeAt) : '';
check(closeAt > 0, 'wallpaper module body extracted', closeAt > 0 ? '' : 'anchor `\n    }];ua=` missing');

if (moduleMatch.length > 0) {
  // 只在**我们追加的那一项**里取 groups（产物里别处也有 groups:()=>[）
  const wallStart = themeSource.indexOf('id:"wallpaper"');
  const wallBody = wallStart >= 0 ? themeSource.slice(wallStart, closeAt) : '';
  check(wallBody.length > 0, 'wallpaper module slice located', `start=${wallStart}`);
  // 切片止于模块对象的 `    }` 之前，因此 wallBody 尾字是 groups 数组的 `],`
  const groupsMatch = wallBody.match(/groups:\(\)=>\[([\s\S]*)\],\s*$/);
  check(Boolean(groupsMatch), 'groups() body located', groupsMatch ? '' : 'groups:()=>[ … ] not found at the end');
  if (groupsMatch) {
    const fakeReact = { createElement: (type) => ({ $$typeof: 'react.element', type }) };
    const context = { L: fakeReact, console };
    context.globalThis = context;
    vm.createContext(context);

    const factory = `(function(){ const groups = () => [${groupsMatch[1]}]; return groups; })()`;
    try {
      const groups = vm.runInContext(factory, context);
      const list = groups();
      check(Array.isArray(list) && list.length === 1, 'one group declared', `len=${list && list.length}`);

      const group = list[0];
      check(group.id === 'wallpaper-pane', 'group id is wallpaper-pane', String(group.id));

      // 组件缺席 ⇒ 空数组，不崩
      const withoutSection = group.rows({});
      check(
        Array.isArray(withoutSection) && withoutSection.length === 0,
        'rows() is empty when the section component is absent',
      );

      // 组件在场 ⇒ 一行，node 是 React 元素
      context.__DSH_WALLPAPER_SECTION__ = function WallpaperPickerSection() { return null; };
      const withSection = group.rows({});
      check(Array.isArray(withSection) && withSection.length === 1, 'rows() yields one row with the component');
      if (withSection.length === 1) {
        check(typeof withSection[0].rank === 'number', 'row has a numeric rank');
        check(
          withSection[0].node && withSection[0].node.$$typeof === 'react.element',
          'row node is a React element',
        );
      }
    } catch (error) {
      check(false, 'wallpaper module evaluates', error.message);
    }
  }
}

// ⑥ 与上一版方案的硬分界
check(!themeSource.includes('data-dsh-claude-wpe-tabs'), 'no injected tab row markup');
check(!themeSource.includes('data-shortcut-modal'), 'no settings-panel DOM probing');
check(
  !/new MutationObserver\([^)]*\)[\s\S]{0,80}dsh-claude-wpe/.test(themeSource),
  'no observer driving the fusion',
);

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('\nfusion verified');
