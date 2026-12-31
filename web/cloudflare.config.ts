import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "usmaan-portfolio",
    workersDev: false,
    previewUrls: true,
    entrypoint: "./worker.ts",
    compatibilityDate: "2026-12-31",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      // /video/ goes through the Worker too: worker.ts adds the byte ranges
      // Safari needs, which static assets do not support.
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
