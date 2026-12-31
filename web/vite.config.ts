import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";
import { responseStoreAdapter } from "@vinext/cloudflare/cache/response-store-adapter";

export default defineConfig({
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
