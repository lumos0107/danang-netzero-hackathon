import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// The browser only talks to this web server. /api/* is forwarded to the FastAPI service,
// so the Vietmap key (added by the API proxy) never reaches the browser.
const apiUrl = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
