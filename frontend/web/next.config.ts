import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// The browser only talks to this web server. /api/* is forwarded to the FastAPI service,
// so the Vietmap key (added by the API proxy) never reaches the browser.
const apiUrl = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

const turbopack: NextConfig["turbopack"] = {
  rules: {
    "*.css": {
      loaders: ["@tailwindcss/turbopack"],
      as: "*.css",
    },
  },
};

// P0-48: `npm run build:pages` sets PAGES_EXPORT=1 for the static GitHub Pages copy. There is no API
// there: /api reads come from demo/snapshot.json (src/lib/demo.ts) and actions are refused.
const pagesExport = process.env.PAGES_EXPORT === "1";
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = pagesExport
  ? {
      output: "export",
      distDir: process.env.PAGES_DIST_DIR ?? ".next-pages",
      basePath,
      trailingSlash: true,
      images: { unoptimized: true },
      env: { NEXT_PUBLIC_STATIC_DEMO: "1", NEXT_PUBLIC_BASE_PATH: basePath },
      turbopack,
    }
  : {
      output: "standalone",
      turbopack,
      async rewrites() {
        return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
      },
    };

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
