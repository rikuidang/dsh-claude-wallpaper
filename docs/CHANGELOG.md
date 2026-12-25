# 更新日志 / Changelog

本文件只记录**本仓库**的版本。/ Only versions of this repository are recorded here.

## [0.3.0-rc.5] - 2026-12-25

**版本号改为与 DSH 版本一致。** 从这一版起，本包的版本号就是它所适配的 DSH 版本
（当前 `0.3.0-rc.5`），不再用独立的 0.27.x 序列。

同时把等待行改成**纯透明**：0.27.4 用的「52% 画布色 + 背景模糊」在浅色壁纸上仍是一块
灰板，观感不好；现在壁纸开启时这行完全透明，也不再做模糊。

- `lib/client.js`：壁纸开启（`[data-we-wallpaper]`）时等待行 `background: transparent`，
  `:after` 同步 `background-color: transparent`，不加 `backdrop-filter`
- 未开壁纸时的行为完全不变

## [0.27.4] - 2026-12-25

**修掉开壁纸时「正在准备工具调用」那行变成一整块不透明黑板的问题。**

主题包为了把等待行钉在输入框上方，给它刷了一层底色（`--dsh-claude-canvas`），
用来盖住滚到它下面的内容。开了壁纸之后 body 和对话区都已经改成透明 + 液态玻璃，
只有这一行还在刷**不透明**画布色，深色主题下就是一块纯黑矩形，`:after` 又把它往下拉高了一截。

- `lib/client.js`：壁纸开启（`[data-we-wallpaper]`）时等待行改用
  `color-mix(in srgb, var(--dsh-claude-canvas) 52%, transparent)` + `backdrop-filter: blur(14px) saturate(1.6)`，
  不再有不透明底；`:after` 同步加模糊，继承来的底色因此也是半透明的
- 未开壁纸时的行为完全不变

## [0.27.3] - 2026-12-24

**适配 DSH 0.3.0-rc.5。** DSH 0.3 起在启动前对每个插件行做 `engines.dsh` 兼容性检查，
对不上就在加载前把该行禁用。上游壁纸引擎包（vendored 1.5.2）只声明了 `^0.2.0-rc.1`，
于是 `wallpaper-engine` 整行被禁用，依赖它的 media-bridge / glass 一起卡在 pending ——
设置里的 Claude Style 还在，壁纸和液态玻璃却没了。

- `vendor/dsh-plugin-wallpaper-engine/package.json` 的 `engines.dsh` 放宽为
  `^0.2.0-rc.1 || ^0.3.0-rc.5`（0.3.0-rc.5 下实测启动与界面正常）
- `scripts/vendor-upstream.mjs` 在冻结后自动写入这个范围，重跑 vendor 不会丢
- 根包补上顶层 `engines.dsh`：`^0.2.2-rc.3 || ^0.3.0-rc.5`；`dsh.engines.dsh` 同步
- 无需改动运行时代码；其余行为不变

## [0.27.2] - 2026-12-08

`package.json` 的 `files` 现在包含 `scripts/`（排除 `*.ps1` 与本机发布辅助脚本）。
0.27.0 里 `scripts` 字段仍声明了 `fuse` / `verify` / `vendor` 等命令，但 `scripts/` 没随包发出，
装到 profile 后这些命令会指向不存在的文件。构建脚本一并发布，审计者也能看到
`vendor/` 是怎么从 npm 重建出来的。

## [0.27.0] - 2026-12-08

**不再在安装期改动别的包的文件。** 上游壁纸引擎代码改为**构建期冻结**进 `vendor/`，
随 tarball 发布；`postinstall` 与对 `node_modules` 里其他插件的定位/覆写全部移除。

- `vendor/` 内置 5 个上游包（主包 + media-bridge / glass / about-notice / mascot-avatar），
  各自保留 `package.json`、`name` 与完整 MIT `LICENSE`
- `cordis.patch.yml` 改用**相对行名** `./vendor/<pkg>/lib/index.js`：DSH 解析 patch 时会把
  相对行名锚定在 patch 文件旁（`anchorInsertedPluginNames`），因此不依赖 profile 的
  `node_modules` 布局，也不要求上游包被单独安装
- 删除 `scripts.postinstall`、`lib/host/fuse.js`、宿主启动期的融合自愈
- `dependencies` 只剩 `webwallgl` 与 `x11`（上游真正的运行期依赖）；三个上游包条目移除，
  避免同一 packageName 从两个 Loader 源解析
- 引擎子包启动自检照旧生效：`vendor/` 内自带一份行名相对的 `cordis.patch.yml` 供它解析
- 构建脚本入 git、出 tarball：`scripts/vendor-upstream.mjs` 可从 npm 全量重建 `vendor/`
- 新增 `docs/THIRD_PARTY_NOTICES.md`：五个包逐个列明、MIT 全文一份、上游致谢逐字保留
- 新增 `contributors` 字段，标注两个上游项目与各自作者

## [0.26.0] - 2026-12-06

- 壁纸引擎的「外观」面板并入「壁纸库」页签；「外观」页签移除
- 「字体与排版」「Beta 实验室」两个子页签移除
- 通过组件内部的闭包工厂 `__DSH_APPCTX__` 复用原渲染器，不再跨作用域

## [0.25.0] - 2026-12-06

- 壁纸页移除「扩展」页签
- 壁纸引擎不再改写任何文字颜色（拔 `data-we-ui-color` 门 + 清空两处字阶块）
- Claude Style「外观」页签恢复（背景不透明度、页面缩放）

## [0.24.0] - 2026-12-06

- 关于页：贡献者致谢改为上游归属 + 维护者署名
- 关于页仓库链接与 Star 按钮指向本仓库
- 产物补丁改为 `postinstall` 链自动重放

## [0.23.0] - 2026-12-06

首个合并版本：

- 插件更名 `dsh-claude-wallpaper`（注册 id、DOM 属性、设置分块 owner、宿主常量同步）
- 壁纸引擎的设置并入 Claude Style 设置页，导航里只剩一个入口
- 壁纸体系完整保留：Scene / Web / Video / Image、壁纸库、轮播、创意工坊、液态玻璃
