# 第三方声明 / Third-Party Notices

本仓库把两个 MIT 开源项目合并成一个插件：**dsh-claude-style**（Claude Code 风格主题）与
**dsh-wallpaper-engine**（壁纸引擎）。二者的版权与许可继续有效，本文档是它们的署名落点。

This repository merges two MIT-licensed projects — **dsh-claude-style** (Claude Code theme) and
**dsh-wallpaper-engine** (wallpaper engine) — into a single plugin. Their copyright and licence
remain in force; this document is where that attribution lives.

发布形态 / Distribution shape：融合后的包**自带**全部上游代码（`vendor/`），不依赖上游包被单独
安装，也**不在安装期改写任何别的包的文件**。
The merged package **ships** all upstream code (`vendor/`) and never rewrites another package's
files at install time.

---

## 1. Claude Style

| | |
|---|---|
| 仓库 / Repository | https://github.com/Nwflower/dsh-claude-style |
| 版权 / Copyright | © Nwflower |
| 许可 / Licence | MIT |
| 合并基线 / Merged baseline | `dsh-claude-style@0.22.6` |
| 落地位置 / Where | `lib/client.js`、`lib/client.settings.js`、`lib/assets/`、`skin.json`、`locale/` |

主题、调色板、会话面板、输入框、动效、统计与费用等界面能力来自该项目。
Theme, palettes, session panel, composer, motion, usage and cost features originate here.

## 2. 壁纸引擎 / Wallpaper Engine

| | |
|---|---|
| 仓库 / Repository | https://github.com/elysia395/dsh-wallpaper-engine |
| 版权 / Copyright | © elysia395 及其贡献者 / and contributors |
| 许可 / Licence | MIT |
| 合并基线 / Merged baseline | `dsh-plugin-wallpaper-engine@1.5.2` |
| 落地位置 / Where | `vendor/dsh-plugin-wallpaper-engine/`（及其四个组件子包） |

壁纸发现与扫描、场景渲染页、壁纸库 / 轮播 / 创意工坊、液态玻璃来自该项目。
Wallpaper discovery and scanning, the scene renderer page, library / rotation / Workshop,
and liquid glass originate here.

随包冻结的五个包 / The five vendored packages:

| 包 / Package | 版本 / Version | 作用 / Role |
|---|---|---|
| `dsh-plugin-wallpaper-engine` | 1.5.2 | 主包：扫描 / 清单 / 媒体出站 / 设置页 |
| `dsh-plugin-wallpaper-engine-media-bridge` | 1.5.2 | 系统媒体集成与上传 / 导入路由 |
| `dsh-plugin-wallpaper-engine-glass` | 1.5.2 | 液态玻璃预设与圆角 |
| `dsh-plugin-wallpaper-engine-about-notice` | 1.5.2 | 《关于》页的星标数与二维码路由 |
| `dsh-plugin-wallpaper-engine-mascot-avatar` | 1.5.2 | 吉祥物与会话头像 |

每个目录内都保留了完整的 `LICENSE`（MIT，`Copyright (c) 2026 elysia395`）与
`package.json`。上游 tarball 只在主包附带 `LICENSE`，四个子包没有 —— 冻结脚本把主包那份
原文复制进每个子包目录，以满足「随副本附带版权声明与许可全文」的要求。

Every vendored directory keeps the full `LICENSE` (MIT, `Copyright (c) 2026 elysia395`) and its
`package.json`. The upstream tarballs ship `LICENSE` only in the main package; the freeze script
copies that text into each sub-package so the notice travels with every copy.

### MIT 许可全文 / Full MIT licence text

```
MIT License

Copyright (c) 2026 elysia395

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### 关于页致谢 / In-app credits

《关于》页的贡献者名单**逐字保留上游原文**（16 个名字），其后另起一行说明本发行版由两个
项目合并而来，并署名合并与维护者。上游名单不删、不改、不合并。
The About page keeps the upstream contributor list **verbatim** (16 names), followed by separate
lines stating that this distribution merges the two projects and naming the merger/maintainer.
The upstream list is never deleted, edited, or folded into another line.

### 上游依赖 / Upstream runtime dependencies

场景壁纸的实时渲染依赖 **WebWallGL**（MIT，npm 包 `webwallgl ^3.1.1`），Linux 遮挡检测
使用 **x11**（MIT，npm 包 `x11 ^4.3.1`）。二者作为本包自己的 `dependencies` 正常安装。

Scene wallpapers are rendered with **WebWallGL** (MIT, npm `webwallgl ^3.1.1`); Linux occlusion
detection uses **x11** (MIT, npm `x11 ^4.3.1`). Both are declared as this package's own
dependencies and installed normally.

---

## 3. 本仓库的修改 / Changes in this repository

本仓库对上述产物的修改（设置分区融合、去字色、页签裁剪、关于页改写、构建期冻结进
`vendor/`）同样以 MIT 发布，版权归 © rikuidang。

Modifications made here (settings-section fusion, colour removal, tab pruning, About-page
rewrite, build-time freezing into `vendor/`) are released under the same MIT licence,
© rikuidang.

### 构建期还是安装期 / Build time, not install time

所有对上游产物的改动都发生在**构建期**，作用对象是本仓库 `vendor/` 里的副本：

All changes to upstream artifacts happen at **build time**, against the copies under `vendor/`:

1. `node scripts/vendor-upstream.mjs` 从 npm 拉取五个上游 tarball，解到 `vendor/`；
2. `node scripts/fuse-wallpaper.mjs`、`engine-about.mjs`、`engine-library-merge.mjs`、
   `embed-tone.mjs` 在 `vendor/` 内的副本上做融合、致谢追加、库合并与配色钉子；
3. `node scripts/verify-fusion.mjs` 与 `verify-bundle.mjs` 校验产物形态。

产物（含已融合的 `vendor/`）随 tarball 一起发布，因此**没有 `postinstall`**：安装本包不会
执行脚本、不会写 `node_modules` 里的其他包、也不会以任何方式定位或改动别人的文件。
The artifacts (including the fused `vendor/` tree) ship inside the tarball, so there is
**no `postinstall`**: installing this package runs no scripts, writes nothing into other
packages under `node_modules`, and never reaches for another package's files.
