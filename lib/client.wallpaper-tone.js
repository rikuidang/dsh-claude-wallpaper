/**
 * lib/client.wallpaper-tone.js —— 壁纸模式下的正文配色归一。
 *
 * ══ 这个文件解决什么 ══════════════════════════════════════════════════════════
 *   壁纸引擎（dsh-plugin-wallpaper-engine）有一套「全局 UI 配色」功能：把宿主的
 *   颜色令牌改写成它自己的 accent / uiColor* 值。它的取值链是
 *
 *       uiColorLink → 空 ⇒ 回落到 accent（当前预设 #67DCE7 青）
 *
 *   于是在壁纸模式下，一批**正文级**的文字被染成青色（实测 rgb(117,230,245)）：
 *     · 思考流标签「思考 · …」「工具调用 · …」（读 --dsw-alias-label-deep-diving）
 *     · 输入框空态提示「输入 / 以使用命令」（读 --dsw-alias-label-caption 链条）
 *     · 「已编辑文件」卡片里的文件路径（读 --dsw-alias-link）
 *
 *   合并后的产物已经把那套功能的门（data-we-ui-color）整个拔掉了（见
 *   scripts/fuse-wallpaper.mjs / lib/host/fuse.js）。本文件是**第二层保险**：
 *   用带 !important 的赋值把关键令牌钉成字面色值，即使引擎产物被还原、
 *   或浏览器还拿着旧 bundle，配色也不会回潮。
 *
 * ══ 三条硬规则（都是踩过坑换来的）══════════════════════════════════════════
 *   ① **值写字面量，不引用别的变量**。
 *      第一版写成 `--x: var(--dsw-alias-label-primary) !important`：一旦被引用的
 *      变量在该作用域解析不出来，整条声明在计算期就失效 ⇒ 等于没写。写死 #ffffff。
 *
 *   ② **同时覆盖 html 与 body**。
 *      宿主把 data-dsh-claude-wallpaper 挂在 body 上，但重建主题的那一瞬可能在 html
 *      侧先行；用 :is(html, body) 两头都兜住，避免"某段时间失效"。
 *
 *   ③ **子标签页签复用壁纸引擎自己的 .we-tabs 类**（见文末），不另造一套配色，
 *      否则又要跟着主题改一次。
 *
 * 纪律：本文件被 scripts/embed-tone.mjs 粘进 Claude Style 的工厂作用域；
 * 唯一副作用是往 <head> 追加一个 <style>，卸载时移除。
 * 运行期**零观察者、零 DOM 查询、零网络请求**。
 */

/* ==== dsh-claude-wallpaper: wallpaper tone (start) ==== */
function installClaudeWallpaperTone() {
  const STYLE_ID = 'dsh-claude-wpe-tone';

  const CSS = `
    /* ══ 1. 字阶：壁纸 + 深色 ⇒ 整条字阶提白 ═══════════════════════════════
       Claude Style 的深色阶是给纯色画布调的（secondary/beb6b8、tertiary/9c9395、
       caption/776f71）。叠在壁纸上时后三档明显发灰，实测 caption 只有 3.7:1。 */
    html:is([data-dsh-claude-wallpaper]) body[data-we-wallpaper][data-ds-dark-theme],
    body[data-dsh-claude-wallpaper][data-we-wallpaper][data-ds-dark-theme] {
      --dsw-alias-label-primary: #ffffff !important;
      --dsw-alias-label-primary-bluish: #ffffff !important;
      --dsw-alias-label-primary-dimmed: #f0f0f0 !important;
      --dsw-alias-label-secondary: rgba(255, 255, 255, 0.92) !important;
      --dsw-alias-label-tertiary: rgba(255, 255, 255, 0.84) !important;
      --dsw-alias-label-caption: rgba(255, 255, 255, 0.78) !important;
      --dsw-alias-label-dimmed: rgba(255, 255, 255, 0.88) !important;
    }
    /* 宿主重建主题时会先摘掉 body 上的深色标记，那段空窗用 html 侧信号补一档 */
    html[data-theme="dark"] body[data-dsh-claude-wallpaper][data-we-wallpaper]:not([data-ds-dark-theme]),
    html[data-ds-theme-source="dark"] body[data-dsh-claude-wallpaper][data-we-wallpaper]:not([data-ds-dark-theme]) {
      --dsw-alias-label-primary: #ffffff !important;
      --dsw-alias-label-primary-bluish: #ffffff !important;
      --dsw-alias-label-secondary: rgba(255, 255, 255, 0.92) !important;
      --dsw-alias-label-tertiary: rgba(255, 255, 255, 0.84) !important;
      --dsw-alias-label-caption: rgba(255, 255, 255, 0.78) !important;
    }

    /* ══ 2. 思考流（deep diving）══════════════════════════════════════════════
       dsh-client-ui-chat 的 .<hash>_running 读 --dsw-alias-label-deep-diving，
       壁纸引擎把它赋成 var(--we-ui-deep-diving, #4f8cff) 且预设里该项为空
       ⇒ 回落 accent（青）。这里钉成白。
       不挂 [data-we-wallpaper]：该属性由引擎异步挂/摘，绑它会在切换瞬间失效。 */
    :is(html, body)[data-dsh-claude-wallpaper] {
      --dsw-alias-label-deep-diving: #ffffff !important;
      --dsw-alias-label-deep-diving-shimmer: #ffffff !important;
      --dsw-alias-label-shimmer: #ffffff !important;
      --we-ui-deep-diving: #ffffff !important;
    }

    /* ══ 3. 链接 / 文件图标：归到正文色 ══════════════════════════════════════
       宿主里读 --dsw-alias-link 的不只是超链接，还有文件路径与输入框提示。
       正文里的真超链接读的是 --dsh-claude-link（下面单独给浅蓝），不受影响。 */
    :is(html, body)[data-dsh-claude-wallpaper][data-we-wallpaper] {
      --dsw-alias-link: #ffffff !important;
      --we-ui-link: #ffffff !important;
      --we-ui-file-icon: #ffffff !important;
    }
    /* 文件图标/路径子树（引擎那条选择器元数更高，同点多写一条压住） */
    :is(html, body)[data-dsh-claude-wallpaper][data-we-wallpaper] [data-presented-file] {
      --dsw-alias-link: var(--dsw-alias-label-primary, #ffffff) !important;
    }
    /* 正文里的 Markdown 链接保持可辨识的浅蓝 */
    :is(html, body)[data-dsh-claude-wallpaper][data-we-wallpaper][data-ds-dark-theme] {
      --dsh-claude-link: #a8c7ff !important;
    }

    /* ══ 4. 输入框空态提示 ═══════════════════════════════════════════════════
       宿主挂在输入元素的 ::after 上，类名是构建期哈希 ⇒ 用结构选择器
       （[contenteditable] 是稳定语义），不绑哈希。 */
    body[data-dsh-claude-wallpaper] [contenteditable] p:last-child::after,
    body[data-dsh-claude-wallpaper] [contenteditable]:empty::before {
      color: var(--dsw-alias-label-primary, #ffffff) !important;
    }

    /* ══ 5. 主题模式三段标签（浅色 / 深色 / 玻璃）══════════════════════════
       原规则用 --we-pmx-ink*，那套在玻璃主题下由壁纸画面取样 ⇒ 标签跟着壁纸变色。 */
    body[data-dsh-claude-wallpaper] .we-theme-pill .dtp-label-btn {
      color: var(--dsw-alias-label-secondary) !important;
    }
    body[data-dsh-claude-wallpaper] .we-theme-pill .dtp-label-btn.on {
      color: var(--dsw-alias-label-primary) !important;
    }
    body[data-dsh-claude-wallpaper][data-ds-dark-theme] .we-theme-pill .dtp-label-btn {
      color: rgba(255, 255, 255, 0.62) !important;
    }
    body[data-dsh-claude-wallpaper][data-ds-dark-theme] .we-theme-pill .dtp-label-btn.on {
      color: #ffffff !important;
    }
    body[data-dsh-claude-wallpaper][data-we-wallpaper]:not([data-ds-dark-theme]) .we-theme-pill .dtp-label-btn {
      color: rgba(20, 20, 19, 0.60) !important;
    }
    body[data-dsh-claude-wallpaper][data-we-wallpaper]:not([data-ds-dark-theme]) .we-theme-pill .dtp-label-btn.on {
      color: #141413 !important;
    }
    /* 选中指示条：引擎用 --we-accent（壁纸取样）⇒ 固定品牌色，浅壁纸里也看得见 */
    body[data-dsh-claude-wallpaper] .we-theme-pill .dtp-label-btn::after {
      background: var(--dsw-alias-brand-primary, #d97757) !important;
      box-shadow: none !important;
    }

    /* 没有仓库地址时不显示设置页右上角的 GitHub 按钮（避免留一个死链） */
    body[data-dsh-claude-wallpaper] .dsh-claude-settings-repo[href=""],
    body[data-dsh-claude-wallpaper] .dsh-claude-settings-repo:not([href]) { display: none !important; }
  `;

  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.setAttribute('data-plugin', 'dsh-claude-wallpaper');
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  return function disposeTone() {
    styleEl.remove();
  };
}
/* ==== dsh-claude-wallpaper: wallpaper tone (end) ==== */
