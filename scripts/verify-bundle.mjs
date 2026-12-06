/**
 * scripts/verify-bundle.mjs — 用最小 React/DOM 桩对 `lib/client.js` 的工厂求值。
 *
 * 目的：确保嵌入合并层之后产物仍是**可求值的**（语法对 != 能跑），并且
 *   · 注册的 id 是本包的包名；
 *   · 工厂返回的导出面里有 `apply`；
 *   · 合并层确实被声明进了工厂作用域（`installClaudeWallpaperMerge` 可见）。
 *
 * 用法：`node scripts/verify-bundle.mjs`
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const check = (ok, label, detail = '') => {
  if (ok) console.log(`  ok   ${label}`);
  else { failures.push(`${label}: ${detail}`); console.log(`  FAIL ${label}: ${detail}`); }
};

const source = readFileSync(join(ROOT, 'lib', 'client.js'), 'utf8');

// ── 桩：React / DOM ─────────────────────────────────────────────────────────
class FakeComponent {
  constructor(props) { this.props = props; }
  render() { return null; }
}
class FakeElement {}
const shells = ['HTMLElement', 'Element', 'Node', 'Event', 'EventTarget', 'CSSStyleSheet',
  'HTMLCanvasElement', 'HTMLVideoElement', 'HTMLImageElement', 'Image', 'MutationObserver'];

function makeStub(name) {
  if (name === 'react') {
    const React = {
      Component: FakeComponent,
      PureComponent: FakeComponent,
      createElement: () => null,
      Fragment: 'Fragment',
      useEffect: () => {},
      useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
      useRef: (v) => ({ current: v }),
      useMemo: (f) => f(),
      useCallback: (f) => f,
      useContext: () => ({}),
      createContext: () => ({ Provider: null, Consumer: null }),
      memo: (c) => c,
      forwardRef: (c) => c,
    };
    return React;
  }
  if (name === 'react-dom' || name === 'react-dom/client') {
    return { createRoot: () => ({ render: () => {}, unmount: () => {} }), createPortal: (x) => x };
  }
  // 其余一律给一个「什么属性都能读」的对象；但**不能当类基类**（所以浏览器类走 shells）。
  return new Proxy({}, { get: () => () => null });
}

// ── 捕获 __ModuleLoader__.load ──────────────────────────────────────────────
let registration = null;
const window = {
  __ModuleLoader__: {
    load: (entry) => { registration = entry; },
  },
  addEventListener: () => {},
  removeEventListener: () => {},
};
const document = {
  createElement: () => new FakeElement(),
  createTextNode: () => ({}),
  head: { appendChild: () => {} },
  body: { appendChild: () => {}, setAttribute: () => {}, removeAttribute: () => {} },
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  removeEventListener: () => {},
};

const context = {
  window,
  document,
  globalThis: null,
  console,
  fetch: async () => ({ ok: false, json: async () => ({}) }),
  localStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
    key: () => null,
    get length() { return 0; },
  },
  sessionStorage: {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
    key: () => null,
    get length() { return 0; },
  },
  location: { href: 'http://127.0.0.1/', origin: 'http://127.0.0.1', protocol: 'http:', host: '127.0.0.1' },
  navigator: { userAgent: 'node', language: 'zh-CN', languages: ['zh-CN'] },
  performance: { now: () => Date.now() },
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  requestAnimationFrame: (f) => setTimeout(f, 0),
  cancelAnimationFrame: clearTimeout,
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
  MutationObserver: class { observe() {} disconnect() {} },
  CustomEvent: class { constructor(t) { this.type = t; } },
  URL,
  URLSearchParams,
  Promise,
  Math,
  Date,
  JSON,
};
for (const name of shells) context[name] = class {};
context.globalThis = context;
vm.createContext(context);

// ── 求值 ────────────────────────────────────────────────────────────────────
try {
  vm.runInContext(source, context, { filename: 'client.js' });
} catch (error) {
  check(false, 'client bundle evaluates', `${error.name}: ${error.message}`);
}
check(registration !== null, 'module registers itself');

if (registration !== null) {
  check(registration.id === 'dsh-claude-wallpaper', 'registration id is the package name', String(registration.id));

  const require = (name) => makeStub(name);
  let exportsObj = null;
  try {
    exportsObj = registration.factory(require);
  } catch (error) {
    check(false, 'factory runs', `${error.name}: ${error.message}`);
  }
  check(exportsObj !== null && typeof exportsObj === 'object', 'factory returns an exports object');
  if (exportsObj) {
    check(typeof exportsObj.apply === 'function', 'exports.apply is a function');
  }
}

// 配色修复必须在同一作用域里可见（嵌入成功的硬证据）
check(
  source.includes('function installClaudeWallpaperTone('),
  'tone fix declared inside the factory scope',
);
check(
  source.includes('__dscwTone=installClaudeWallpaperTone()'),
  'tone fix wired into apply()',
);
check(
  source.includes('typeof __dscwTone==="function"&&(__dscwTone(),__dscwTone=null);'),
  'tone fix torn down with the theme',
);
// 回退后的硬约束：tone 块内不许再有观察者或 DOM 探测。
// 嵌入时标记行会被剥掉，所以用「函数起点 → 工厂 return」作为块边界。
const toneStart = source.indexOf('function installClaudeWallpaperTone(');
const toneEnd = source.lastIndexOf('    return module.exports');
const toneBody = toneStart >= 0 && toneEnd > toneStart ? source.slice(toneStart, toneEnd) : '';
check(toneBody.length > 0, 'tone body located', `start=${toneStart} end=${toneEnd}`);
check(!toneBody.includes('MutationObserver'), 'tone fix adds no observer');
check(!toneBody.includes('querySelector'), 'tone fix does no DOM probing');
check(!toneBody.includes('fetch('), 'tone fix makes no network calls');
check(
  !source.includes('data-dsh-claude-wpe-tabs'),
  'no injected tab row (merge layer removed)',
);
check(
  !source.includes('data-shortcut-modal'),
  'no settings-panel DOM probing (merge layer removed)',
);

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed:`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log('\nbundle is sound');
