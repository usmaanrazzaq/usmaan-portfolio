import { bindings, defineConfig, defineWorker } from "cf/config";
import { createWorkersResponseStoreSelfContainedConfig } from "@vinext/cloudflare/cache/config";

const cache = await createWorkersResponseStoreSelfContainedConfig({
  worker: "usmaan-portfolio",
  bucket: "usmaan-portfolio-response-store-cache-bodies",
});

export default defineConfig({
  worker: defineWorker({
    ...cache,
    name: "usmaan-portfolio",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-31",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      // Videos skip the Worker and are served straight from static assets.
      // src/proxy.ts ignores /video/ too, so no redirect is lost.
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*", "!/video/*"],
    },
    env: {
      ...cache.env,
      ASSETS: bindings.assets(),
    },
  }),
});
