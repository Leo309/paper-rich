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
    // Production cut-over (only with Hao's go-ahead): add
    //   domains: ["paperrich.app", "www.paperrich.app", "realreturns.skynexdigital.com"],
    // after removing the Vercel DNS records for them. src/proxy.ts redirects the aliases to the apex.
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
