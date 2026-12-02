import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No cacheComponents: production runs on Cloudflare Workers via vinext, where it is only
  // experimental and would require a KV cache for nothing (the app has no "use cache" data).
  // Every page is rendered per request instead; the work is tiny.
  // Always put <title> and meta tags in <head>, never streamed into <body>. Streaming only
  // helps when metadata is slow (ours takes milliseconds), and vinext caches the first render
  // of the /home-prices pages for every visitor: a browser's streamed copy would then reach
  // Bing, AI crawlers and link previews, which read only the <head>.
  htmlLimitedBots: /.*/,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Pages from the previous version of the site, kept alive for old links and search results.
  async redirects() {
    return [
      { source: "/calculator", destination: "/", permanent: true },
      { source: "/privacy-policy", destination: "/privacy", permanent: true },
      { source: "/terms-of-use", destination: "/terms", permanent: true },
    ];
  },
};

export default nextConfig;
