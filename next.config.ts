import type { NextConfig } from "next";

// cacheComponents is off: every page depends on the signed-in persona (cookie),
// so pages render per request. Revisit if parts of the catalog become public.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The mock catalog reads catalog/*.json at runtime; include it in serverless bundles.
  outputFileTracingIncludes: { "/**": ["./catalog/**/*.json"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
