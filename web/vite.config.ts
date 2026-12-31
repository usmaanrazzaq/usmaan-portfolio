import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { responseStoreAdapter } from "@vinext/cloudflare/cache/response-store-adapter";

// ASSETS may omit Content-Length. Record sizes at build time so even a
// two-byte playback probe can stop reading after the first chunk.
const videoDir = join(import.meta.dirname, "public/video");
const videoSizes = Object.fromEntries(
  readdirSync(videoDir, { withFileTypes: true })
    .filter((file) => file.isFile() && !file.name.startsWith("."))
    .map(({ name }) => [`/video/${encodeURIComponent(name)}`, statSync(join(videoDir, name)).size]),
);

export default defineConfig({
  define: { __VIDEO_SIZES__: JSON.stringify(videoSizes) },
  plugins: [
    vinext({
      cache: responseStoreAdapter({ mode: "self-contained" }),
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
      // Workers runtime types redeclare globals such as Element and Response,
      // which breaks type-checking (and so `next build`) for the browser code.
      // Binding types are still written to .cloudflare/types.
      types: { includeRuntime: false },
    }),
  ],
});
