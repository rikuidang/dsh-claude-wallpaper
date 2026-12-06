# dsh-claude-wallpaper

[English](README.en.md) | **简体中文**

把 [Claude Style](#上游项目) 主题与 [壁纸引擎](#上游项目) 的背景体系合并成的**一个** DeepSeek Harness 插件：设置里只有一个入口，界面是 Claude Code 的观感，背后是 Wallpaper Engine 的壁纸。

---

## 上游项目

本项目不是从零写的，它是两个 MIT 开源项目合并后的产物。所有主题能力、壁纸渲染能力的著作权归各自作者。

| 上游 | 仓库 | 合并基线 |
|---|---|---|
| Claude Style | https://github.com/Nwflower/dsh-claude-style | `dsh-claude-style@0.22.6` |
| 壁纸引擎 | https://github.com/elysia395/dsh-wallpaper-engine | `dsh-plugin-wallpaper-engine@1.5.2` |

两者的 MIT 许可与版权声明继续有效，详见 [LICENSE](LICENSE) 与 [docs/THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md)。

## 为什么要合并

两个插件单独装能一起用，但会有三个问题：

1. **设置里两个入口** —「Claude Style」和「壁纸引擎」并列，用户不知道哪个管什么。
2. **配色互相打架** — 壁纸引擎有一套「全局 UI 配色」，会把宿主的颜色令牌改写成它自己的 accent。结果是思考流、输入框提示、文件路径这些**正文级文字**被染成强调色（实测 `rgb(117,230,245)` 青），和主题不协调。
3. **同功能两套控件** — 背景不透明度、侧栏、圆角各有两个滑杆。

合并版把这三件事一次性解决。

## 改了什么

### 设置界面

- 壁纸引擎**不再注册独立的设置分区**。它的设置渲染在 Claude Style 设置页的「壁纸」页签里。
- 「壁纸」页签内，壁纸引擎原来的「外观」子页签被移除；**主题模式、主题预设、液态玻璃与圆角**直接并入「壁纸库」页签下方。
- 「字体与排版」与「Beta 实验室」两个子页签移除（前者依赖未安装的 fonts 子包，后者是实验性内圆角玻璃）。
- 「扩展」页签移除（头像 / 特效 / 视差三个模块所在页）。

### 配色

壁纸引擎**不再具备任何修改文字颜色的能力**：

- 不再挂 `data-we-ui-color` 门 —— 该门下的 5 条规则（链接 / 文件路径 / 输入框文字 / 光标 / 业务色）全部失效；
- 清空两处直接改写 `--dsw-alias-label-*` 的规则（浅色提亮、左栏空窗兜底）；
- 壁纸模式下 Claude Style 的字阶统一提白，思考流正文不再随壁纸取样变色。

### 关于页

- 贡献者致谢改为上游项目归属 + 维护者署名；
- 仓库链接与 Star 按钮指向本项目。

### 保留的功能

- **主题**：Claude Code 观感、品牌预设、调色板、字体、输入框、会话面板、动效、统计与费用、会话搜索/压缩/回滚
- **壁纸**：Scene / Web / Video / Image 四类；壁纸库、轮播、Steam 创意工坊下载；液态玻璃；场景实时渲染（WebWallGL）

## 安装

### 前置条件

| 依赖 | 版本 |
|---|---|
| DeepSeek Harness | `>= 0.2.2-rc.3` |
| Node.js | `>= 22.12.0` |

壁纸功能需要本机安装 [Wallpaper Engine](https://www.wallpaperengine.io/)（Steam），插件会从 Steam 库目录自动发现壁纸。没有 Wallpaper Engine 也能装，只是没有可选的壁纸源。

### 方式一：从 Release 安装（推荐）

1. 打开 [Releases](https://github.com/rikuidang/dsh-claude-wallpaper/releases)，下载最新版本的 `dsh-claude-wallpaper-<version>.tgz`。
2. 在 DSH 里安装这个包（插件管理器的「从文件安装」，或按下节手动执行）。
3. **等安装脚本跑完**。`postinstall` 会把壁纸引擎产物里的补丁重新打上（融合、去字色、关于页、页签），日志里应能看到：

   ```
   engine: fused / fontcolor: fused / labelblocks: fused(2)
   about-repo: fused(1) / expose-mode: fused
   no-typo-tab: fused / no-beta-tab: fused / no-app-tab: fused / no-ext-tab: fused
   join-group: removed / credits: updated / merge: applied
   ```

   任何一项报 `anchor missing` 说明依赖版本变了，锚点对不上，需要在仓库里更新脚本。
4. **重启 DSH**，然后刷新界面。

### 方式二：从 npm 安装

包已发布到 npm（`latest` = `0.26.1`，MIT）：

```bash
cd ~/.dsh/profiles/desktop
pnpm add dsh-claude-wallpaper@0.26.1
```

装了之后同样要确认 `postinstall` 跑过（日志会出现那 12 行补丁输出），然后重启 DSH。

### 方式三：手动安装

```bash
cd ~/.dsh/profiles/desktop
pnpm add file:/path/to/dsh-claude-wallpaper-<version>.tgz
```

装完后确认两件事：

```bash
# 1. 依赖在 profile 里
python -c "import json;print(json.load(open('package.json'))['dependencies'].get('dsh-claude-wallpaper'))"

# 2. 补丁已经打上（跑 postinstall）
cd node_modules/dsh-claude-wallpaper
npm run fuse && npm run about && npm run merge-library
```

然后重启 DSH。

### 方式四：从源码

```bash
git clone https://github.com/rikuidang/dsh-claude-wallpaper.git
cd dsh-claude-wallpaper
pnpm pack
# 用打出来的 tgz 按「方式一」安装
```

源码目录里**不能**直接用 `pnpm link` 装：`link:` 协议不会安装被链接包的依赖，壁纸引擎的行会全部 `ERR_MODULE_NOT_FOUND`。

### 安装后自检

打开 **设置 → Claude Style**，确认：

- [ ] 左侧导航里**只有**「Claude Style」，没有独立的「壁纸引擎」
- [ ] 页签为：通用 / 外观 / 对话 / 输入 / 动效 / 壁纸
- [ ] 「外观」页里能看到 **背景不透明度**（标着「实验性」）
- [ ] 「壁纸」页签的页签为：壁纸库 / 播放 / 系统 / 关于（**没有**外观、扩展）
- [ ] 「壁纸库」页里能看到 **主题模式**（浅色 / 深色 / 玻璃）与 **液态玻璃与圆角**
- [ ] 「主题预设」有 8 套出厂预设，不是「空预设位」
- [ ] 思考流正文、输入框提示、文件路径都是白字，没有青色

## 数据与配置

| 内容 | 位置 |
|---|---|
| 壁纸引擎设置、缓存、缩略图、玻璃预设 | `~/.dsh-wallpaper-engine/` |
| Claude Style 设置 | `~/.dsh/dsh-claude-style/` |
| 插件安装位置 | `~/.dsh/profiles/desktop/node_modules/dsh-claude-wallpaper/` |

两者互不覆盖。想重置壁纸设置，删掉 `~/.dsh-wallpaper-engine/` 即可（会同时清掉自定义预设与上传的壁纸）。

> 玻璃预设出现过「空预设位」，原因是用户层 `glass-presets/` 里残留了**墓碑文件**（`dsh-we/glass-preset-tombstone@1`），把同名出厂预设永久遮住。删掉那些墓碑即可恢复。

## 仓库结构

```
lib/                     插件运行时（宿主半边 + 浏览器半边）
  host/                  宿主：路由、设置、融合自愈（fuse.js）
  client.js              浏览器入口（Claude Style 主体）
  client.settings.js     设置页（含壁纸页签注入）
  client.wallpaper-tone.js  壁纸模式下的配色归一（纯 CSS）
scripts/
  fuse-wallpaper.mjs     产物补丁：设置分区融合 / 去字色 / 关于页仓库 / 页签裁剪
  engine-about.mjs       关于页：删交流群、换贡献者
  engine-library-merge.mjs  把外观面板并进壁纸库页签
  verify-bundle.mjs      产物可求值性校验
  capture-dsh.ps1        截取 DSH 窗口（自验用）
  click-dsh.ps1          窗口内点击后截图（自验用）
  release.mjs            用 GitHub API 发 Release
docs/                    变更记录与第三方声明
```

## 开发

```bash
npm run fuse            # 重放全部产物补丁
npm run about           # 关于页手术
npm run merge-library   # 外观面板并入壁纸库
npm run verify          # 产物校验
npm run release -- v0.0.0 "标题" notes.md assets.tgz
```

产物补丁是**构建期文本改写**，运行期零观察者、零 DOM 查询、零网络请求 —— 改的是磁盘上的产物文件，浏览器拿到的就是改好的静态代码。

`postinstall` 会自动重放这些补丁，所以升级依赖后不会回潮。

## 已知限制

- 补丁锚点绑定上游产物的具体文本。壁纸引擎升级到改了那段代码的版本时，`postinstall` 会报 `anchor missing` 并跳过，需要在 `scripts/` 里更新锚点。
- 壁纸引擎的「主题与配色」里有主题预设、配色等还留在壁纸库里；只保留主题模式与思考态动图需要行级过滤，而设置行的渲染对象只有 `{rank, node}`，拿不到 pref 名，暂未实现。
- 液态玻璃的观感由壁纸引擎决定，Claude Style 不覆盖它。

## 许可

MIT，见 [LICENSE](LICENSE)。

上游项目同样为 MIT：Claude Style © Nwflower，壁纸引擎 © elysia395 及其贡献者。本项目对二者的修改同样以 MIT 发布。
