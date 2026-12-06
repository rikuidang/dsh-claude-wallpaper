# 收录到插件市场 / Listing in the plugin market

插件市场读的是一份精选目录，不是 npm 搜索。收录方式：向上游仓库提一个 YAML 文件。

The market reads a curated catalog, not an npm search. Listing means submitting one YAML file.

## 上游 / Upstream

- 目录仓库 / Catalog repository: https://github.com/awesome-dsh-plugin/awesome-dsh-plugin
- 目录站点 / Site: https://awesome-dsh-plugin.com
- 目录 npm 镜像 / npm mirror: `dsh-plugin-catalog`（市场实际拉取的就是它）

## 状态 / Status

已提交 PR：https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/21372

## 步骤 / Steps

1. Fork `awesome-dsh-plugin/awesome-dsh-plugin`
2. 新建文件 `data/plugins/rikuidang__dsh-claude-wallpaper.yml`，内容用本仓库的 [`market-entry.yml`](market-entry.yml)
3. 提 PR（一个文件就够；README 由 CI 重新生成，不要手改）
4. 合并后等下一版目录发布（`dsh-plugin-catalog` 有新版本时市场才会刷新）

文件名必须等于 `url` 推出的 slug：`owner__repo.yml`。

## 自动校验会查什么 / What CI checks

- 文件名与 `url` 的 slug 一致
- `url` 形如 `https://github.com/owner/repo`
- `category` 在允许集合内（本项目用 `theme`）
- `description.en` 存在、非空、单行
- `icon` / `tarball` 若出现，必须托管在 GitHub 且类型正确（位图 / `.tgz`）

本地自查（跑的就是 CI 那套）：

```bash
git clone https://github.com/awesome-dsh-plugin/awesome-dsh-plugin
cd awesome-dsh-plugin
npm ci && node scripts/generate-readme.mjs
```

## 为什么带 tarball 字段 / Why the tarball field

本插件的安装脚本会对壁纸引擎产物打补丁，直接从源码安装会遇到 `link:` 不装依赖的问题；
`tarball` 指向 GitHub Release 的预构建包，正是目录给这类插件留的口子。

## 另一条路：自定义索引 / Alternative: custom index

`dsh-plugin-catalog` 里还有 `index.json`（市场索引格式 1），dsh 0.2.1+ 支持在
「插件 → 发现 → 索引源」里自己加地址。所以即使不进主目录，也能让别人手动添加
你自己的索引源。
