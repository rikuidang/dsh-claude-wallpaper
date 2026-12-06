# dsh-claude-wallpaper

**English** | [简体中文](README.md)

A single DeepSeek Harness plugin that merges the [Claude Style](#upstream-projects) theme with the [Wallpaper Engine](#upstream-projects) background stack: one entry in Settings, the Claude Code look on the surface, Wallpaper Engine wallpapers behind it.

---

## Upstream projects

This is not a from-scratch project — it is the result of merging two MIT-licensed open source plugins. All credit for the theme and the wallpaper renderer belongs to their authors.

| Upstream | Repository | Merged baseline |
|---|---|---|
| Claude Style | https://github.com/Nwflower/dsh-claude-style | `dsh-claude-style@0.22.6` |
| Wallpaper Engine | https://github.com/elysia395/dsh-wallpaper-engine | `dsh-plugin-wallpaper-engine@1.5.2` |

Both MIT licences and copyright notices remain in force. See [LICENSE](LICENSE) and [docs/THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md).

## Why merge

Installing both plugins side by side works, but causes three problems:

1. **Two entries in Settings** — "Claude Style" and "Wallpaper Engine" sit next to each other, and nobody knows which one owns what.
2. **Colour clash** — the wallpaper engine ships a "global UI colour" feature that rewrites the host's colour tokens with its own accent. Body-level text (thinking stream, composer hint, file paths) ends up tinted with the accent colour — measured `rgb(117,230,245)`, a cyan — instead of following the theme.
3. **Duplicate controls** — background opacity, sidebar and corner radius each exist twice.

This build fixes all three at once.

## What changed

### Settings UI

- The wallpaper engine **no longer registers its own settings section**. Its settings render inside the Claude Style settings page, as the "壁纸 / Wallpaper" tab.
- Inside that tab the engine's own "appearance" sub-tab is gone; **theme mode, theme presets, liquid glass and corner radius** are folded directly under the "library" tab.
- The "typography" and "Beta lab" sub-tabs are removed (the former depends on the fonts subpackage, which is not installed; the latter is experimental inner-corner glass).
- The "extensions" tab is removed (the avatar / effects / parallax modules used to live there).

### Colours

The wallpaper engine **can no longer change any text colour**:

- The `data-we-ui-color` gate is never attached, so its five rules (link, file path, composer text, caret, business colour) never match;
- the two rules that assigned `--dsw-alias-label-*` directly (light-mode boost, sidebar fallback) have been emptied;
- in wallpaper mode the Claude Style label ramp is pinned to white, so the thinking stream no longer samples colour from the wallpaper.

### About page

- credits are rewritten as upstream attribution plus maintainer credit;
- the repository link and star button point at this repository.

### Kept intact

- **Theme**: Claude Code look, brand presets, palettes, typography, composer, session panel, motion, usage and cost, session search / compact / rewind
- **Wallpaper**: Scene / Web / Video / Image; library, rotation, Steam Workshop download; liquid glass; realtime scene rendering (WebWallGL)

## Installation

### Requirements

| Dependency | Version |
|---|---|
| DeepSeek Harness | `>= 0.2.2-rc.3` |
| Node.js | `>= 22.12.0` |

Wallpapers additionally require a local [Wallpaper Engine](https://www.wallpaperengine.io/) installation (Steam) — the plugin discovers wallpapers from the Steam library folders. The plugin installs fine without it; there just won't be any wallpaper sources.

### Option 1 — install from a release (recommended)

1. Open [Releases](https://github.com/rikuidang/dsh-claude-wallpaper/releases) and download `dsh-claude-wallpaper-<version>.tgz`.
2. Install that package from the DSH plugin manager ("install from file"), or follow Option 2.
3. **Wait for the install script to finish.** `postinstall` re-applies the patches to the wallpaper engine's bundle (fusing, colour removal, about page, tab pruning). The log should show:

   ```
   engine: fused / fontcolor: fused / labelblocks: fused(2)
   about-repo: fused(1) / expose-mode: fused
   no-typo-tab: fused / no-beta-tab: fused / no-app-tab: fused / no-ext-tab: fused
   join-group: removed / credits: updated / merge: applied
   ```

   Any `anchor missing` line means the pinned upstream text changed and the scripts in `scripts/` need updating.
4. **Restart DSH**, then reload the UI.

### Option 2 — install from npm

Published on npm (`latest` = `0.26.1`, MIT):

```bash
cd ~/.dsh/profiles/desktop
pnpm add dsh-claude-wallpaper@0.26.1
```

Same as above: make sure `postinstall` ran (the twelve patch lines in the log),
then restart DSH.

### Option 3 — install manually

```bash
cd ~/.dsh/profiles/desktop
pnpm add file:/path/to/dsh-claude-wallpaper-<version>.tgz
```

Then confirm two things:

```bash
# 1. the dependency is in the profile
python -c "import json;print(json.load(open('package.json'))['dependencies'].get('dsh-claude-wallpaper'))"

# 2. the patches ran
cd node_modules/dsh-claude-wallpaper
npm run fuse && npm run about && npm run merge-library
```

Restart DSH afterwards.

### Option 4 — from source

```bash
git clone https://github.com/rikuidang/dsh-claude-wallpaper.git
cd dsh-claude-wallpaper
pnpm pack
# install the produced tgz as in Option 1
```

Do **not** install the source directory with `pnpm link`: the `link:` protocol does not install the linked package's dependencies, and every wallpaper engine row fails with `ERR_MODULE_NOT_FOUND`.

### Post-install checklist

Open **Settings → Claude Style** and confirm:

- [ ] The left navigation has **only** "Claude Style" — no separate "Wallpaper Engine" entry
- [ ] Tabs are: general / appearance / conversation / input / motion / wallpaper
- [ ] The appearance tab shows **background opacity** (marked experimental)
- [ ] The wallpaper tab's tabs are: library / playback / system / about — **no** appearance, no extensions
- [ ] The library tab shows **theme mode** (light / dark / glass) and **liquid glass & corners**
- [ ] Theme presets list eight factory presets, not empty slots
- [ ] Thinking stream, composer hint and file paths are white, not cyan

## Data and configuration

| What | Where |
|---|---|
| Wallpaper engine settings, cache, thumbnails, glass presets | `~/.dsh-wallpaper-engine/` |
| Claude Style settings | `~/.dsh/dsh-claude-style/` |
| Installed plugin | `~/.dsh/profiles/desktop/node_modules/dsh-claude-wallpaper/` |

The two data directories are independent. Deleting `~/.dsh-wallpaper-engine/` resets wallpaper settings — including custom presets and uploaded wallpapers.

> Empty preset slots come from **tombstone files** (`dsh-we/glass-preset-tombstone@1`) left in the user `glass-presets/` directory; they permanently shadow the factory presets of the same id. Delete the tombstones to restore them.

## Repository layout

```
lib/                     runtime (host half + browser half)
  host/                  routes, settings, fusion self-healing (fuse.js)
  client.js              browser entry (Claude Style core)
  client.settings.js     settings page (includes the wallpaper tab injection)
  client.wallpaper-tone.js  colour normalisation in wallpaper mode (pure CSS)
scripts/
  fuse-wallpaper.mjs     artifact patches: section fusion / colour removal / about repo / tab pruning
  engine-about.mjs       about page: rewrite credits
  engine-library-merge.mjs  fold the appearance panel into the library tab
  verify-bundle.mjs      evaluates the produced bundle
  capture-dsh.ps1        screenshot the DSH window (self-verification)
  click-dsh.ps1          click inside the window, then screenshot
  release.mjs            publish a GitHub release through the API
docs/                    changelog and third-party notices
```

## Development

```bash
npm run fuse            # re-apply every artifact patch
npm run about           # about-page surgery
npm run merge-library   # fold the appearance panel into the library tab
npm run verify          # validate the produced bundle
npm run release -- v0.0.0 "title" notes.md assets.tgz
```

The artifact patches are **build-time text rewrites**: at runtime there are no observers, no DOM queries and no network calls — the files on disk are rewritten, so the browser receives the finished static code.

`postinstall` re-applies all of them, so upgrading dependencies does not revert the result.

## Known limitations

- Patch anchors are pinned to specific upstream text. When the wallpaper engine changes that code, `postinstall` reports `anchor missing` and skips — the anchors in `scripts/` then need updating.
- The engine's theme presets and colour controls still live in the library tab. Keeping only theme mode and the thinking indicator would need row-level filtering, but the rendered row object only carries `{rank, node}` — the pref name is not reachable from the renderer.
- Liquid glass appearance is decided by the wallpaper engine; Claude Style does not override it.

## Licence

MIT — see [LICENSE](LICENSE).

Both upstream projects are MIT as well: Claude Style © Nwflower, Wallpaper Engine © elysia395 and its contributors. Modifications in this repository are released under the same licence.
