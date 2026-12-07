// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { fileURLToPath } from "node:url";

import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// On Vercel (VERCEL=1 during its builds) build with nitro's vercel preset and write the
// Build Output API folder to .vercel/output here: this folder is the repo root and the Vercel
// project's root directory (unlike the main repo, where the site sits in website/).
// Everywhere else (Lovable, local) the default cloudflare target is kept.
const vercelOutputDir = fileURLToPath(new URL("./.vercel/output", import.meta.url));

const options: Parameters<typeof defineConfig>[0] = {
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    // File-based routes live in src/pages (one file per robot screen) instead of src/routes.
    router: { routesDirectory: "pages" },
  },
};
if (process.env["VERCEL"] === "1") {
  options.nitro = { preset: "vercel", output: { dir: vercelOutputDir } };
}

export default defineConfig(options);
