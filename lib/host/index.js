// packages/contracts/src/package.ts
var PACKAGE_NAME = "dsh-claude-wallpaper";

// packages/host/src/index.ts
import { registerRoutes } from "./routes.js";
import { registerSettings } from "./settings.js";
import { createUsage } from "./usage.js";
import { registerWidgetUsage } from "./widget-usage.js";
import { Config } from "./settings.js";
import { ensureWallpaperFused } from "./fuse.js";
import { createRequire } from "node:module";
import { dirname } from "node:path";
var name = PACKAGE_NAME;

/**
 * 设置页融合的自愈：壁纸引擎的客户端产物是**别人的包**，任何一次依赖重装都会
 * 把它还原成上游原版，融合当场失效。这里在每次宿主启动时幂等补齐一次。
 *
 * 失败不影响插件自身（融合只是设置页的呈现方式，壁纸功能本身不依赖它）。
 */
function ensureFusion(ctx) {
  try {
    const requireFromHere = createRequire(import.meta.url);
    const engineDir = dirname(requireFromHere.resolve("dsh-plugin-wallpaper-engine/package.json"));
    const result = ensureWallpaperFused(engineDir);
    const log = ctx.logger?.("dsh-claude-wallpaper");
    if (result.state === "fused") {
      log?.info?.("wallpaper settings fused into the theme page");
    } else if (result.state === "anchor-missing" || result.state === "error") {
      log?.warn?.(
        `wallpaper settings fusion skipped (${result.state}); wallpaper keeps its own settings entry`,
      );
    }
    return result;
  } catch {
    // 壁纸引擎没装：融合无从谈起，且这是合法状态
    return { state: "missing" };
  }
}

function apply(ctx, config) {
  ensureFusion(ctx);
  const usage = createUsage(ctx);
  ctx.effect?.(() => () => {
    usage.dispose();
  });
  if (typeof ctx.inject === "function") ctx.inject(["webServer"], (scope) => {
    registerRoutes(ctx, scope, config, usage);
  });
  else registerRoutes(ctx, ctx, config, usage);
  registerSettings(ctx);
  registerWidgetUsage(ctx, usage);
}
export {
  Config,
  apply,
  name
};
