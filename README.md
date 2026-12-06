# Claude Style × 壁纸引擎（合并版）

一个插件、一个开关、一条 patch：Claude Style 的主题能力 + 壁纸引擎的**整套背景体系**。

## 为什么是"依赖"而不是"重写"

上一版我重写了一个简化背景（只有图层 + 六个路由），把壁纸选择器、壁纸库、轮播、液态玻璃、
创意工坊都当"非背景"裁掉了 —— 这是错的。这些恰恰是背景体系的主体：没有选择器就换不了壁纸，
没有壁纸库就看不到列表，没有液态玻璃背景就只是一块生硬的图。

所以这一版**一行代码都不重写**：把壁纸引擎原样作为 `dependencies` 装进来，只在我们的 patch 里
插入背景相关的行。Claude Style 的 `lib/` 与原版 0.22.6 逐字节一致（已用 md5 对账）。

## 插入的行

| 行 id | 包 | 提供什么 |
|---|---|---|
| `ui-skin-claude-wallpaper` | `dsh-claude-wallpaper` | Claude Style 本体：主题、品牌、输入框、会话、统计、侧栏、动效、Sodium |
| `wallpaper-engine` | `dsh-plugin-wallpaper-engine` | Steam 库发现、壁纸扫描、清单与设置、场景渲染页、媒体路由 |
| `wallpaper-engine-media-bridge` | `…-media-bridge` | 壁纸域宿主路由 + 浏览器半边：`/inventory`、`/media`、`/preview`、`/scene-*`、上传、URL 导入、属性面板、遮挡轮播 |
| `wallpaper-engine-glass` | `…-glass` | 液态玻璃：玻璃层、预设、颜色/保真度/分组策略 |

## 有意不插入的行

这些不是"背景"，所以不带：

- `wallpaper-engine-fx` — 点击与拖尾特效
- `wallpaper-engine-parallax` — 3D 视差
- `wallpaper-engine-pet-link` — 桌宠联动
- `wallpaper-engine-mascot-avatar` — 吉祥物与会话头像
- `wallpaper-engine-about-notice` — 关于页与更新公告
- `wallpaper-engine-fonts` — 字体系统

`/inventory` 的 `components` 实测为 `{'about-notice': 'missing', 'mascot-avatar': 'missing', 'media-bridge': 'started'}` —— 正是这组取舍。

## 功能面

**背景**
- 换壁纸：右侧栏「壁纸库」页签（`dsh-plugin-wallpaper-engine/library`），或设置页的壁纸选择器
- 壁纸类型：Scene（WebWallGL 实时渲染）/ Web / Video / Image，含幻灯片项目
- 壁纸库：搜索、分页、下钻、批量操作、隐藏/恢复、删除自己下载的、素材目录
- 创意工坊：搜索、标签筛选、DepotDownloader 下载、扫码登录
- 轮播：轮播组、间隔、随机/顺序、过场（cut / wipe / fade）
- 效果：滤镜、取景、明暗、模糊、暗化遮罩、壁纸不透明度
- 播放：帧率上限、倍速、音量、三种暂停策略、启动暂停

**液态玻璃**
- 主题模式 `glass`，7 个内置预设 + 自定义
- 8 个分组的独立策略（侧栏 / 对话 / 设置窗 / 思考态 / 浮层 / 文件预览 / 悬停卡）
- 配色、透明度、模糊、保真度、釉光、圆角、边框

**Claude Style**
主题、品牌与品牌预设、调色板、输入框改造、模型选择器、权限、统计与费用、会话面板、
会话搜索/压缩/回滚、侧栏与导航、动效、Sodium 渲染引擎。

## 路由

| 前缀 | 说明 |
|---|---|
| `/wallpaper-engine/inventory` | 壁纸清单（52 张实测）+ playlists + folders + components |
| `/wallpaper-engine/settings` | 设置读写（含全部玻璃参数） |
| `/wallpaper-engine/glass-presets` | 玻璃预设清单 / 导入导出 |
| `/wallpaper-engine/workshop/*` | 创意工坊搜索 / 工具状态 / 下载任务 |
| `/wallpaper-engine/media` `/preview` `/scene-*` | 媒体、预览、场景载荷与实时渲染页 |
| `/dsh-claude-wallpaper/*` | Claude Style 原有路由族（不变的 19 条） |

## 数据

- 壁纸引擎：`~/.dsh-wallpaper-engine/`（设置、缓存、缩略图、字体集、玻璃预设）
- Claude Style：`~/.dsh/dsh-claude-wallpaper/`

两者各自独立，互不覆盖。

## 验证记录

安装结果 `application: applied`，无警告。实测：

```
/wallpaper-engine/inventory            200   total 52, portable 5
/wallpaper-engine/settings             200   themeMode=glass, glassFidelity=20
/wallpaper-engine/glass-presets        200   7 个内置预设
/wallpaper-engine/media-origin         200   port 59240
/wallpaper-engine/workshop/search      502   路由正常（Steam 网络不通）
settings.section                       claude-style(22) + wallpaper-engine(500) 同时激活
sidebar.right.pane.tab                 dsh-plugin-wallpaper-engine/library 激活
```

## 注意

1. **必须用 tarball 安装**。`link:` 协议不会安装被链接包的依赖，四条壁纸行会
   `ERR_MODULE_NOT_FOUND`。本包已打成 `dsh-claude-wallpaper-0.23.0.tgz` 并按其安装。
2. 创意工坊需要外网；当前环境 Steam 连不上，UI 会显示网络失败而不是崩溃。
3. 壁纸引擎的 2MB 客户端 bundle 与玻璃的 380KB 由宿主按行加载，与 Claude Style 的
   1.5MB 互不干扰（四个独立工厂注册在同一宿主的模块表里）。

## 第三方

- `webwallgl`（MIT）— Scene 壁纸渲染引擎
- `dsh-plugin-wallpaper-engine` 及其子包（MIT）— 壁纸引擎原版
- Sodium 等见 `docs/NOTICE.md`、`docs/THIRD_PARTY_NOTICES.md`
