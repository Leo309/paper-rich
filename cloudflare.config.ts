import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "paper-rich",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-25",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    // Free-plan logs, with query strings stripped: the URL holds the user's inputs.
    observability: { enabled: true, redactQueryString: true },
    // Custom domains paperrich.app and www.paperrich.app were attached in the dashboard on
    // 2026-11-25 (Worker -> Domains). They are not listed here: a deploy with no `domains`
    // leaves dashboard domains alone. src/proxy.ts redirects www to the apex.
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
