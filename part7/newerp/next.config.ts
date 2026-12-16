import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import path from "path";
import { fileURLToPath } from "url";

const withNextIntl = createNextIntlPlugin("./i18n.ts");
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const BACKEND_API_URL = (process.env.BACKEND_INTERNAL_URL || "http://localhost:5000/api/v1").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
  experimental: {
    staleTimes: {
      dynamic: 45,
      static: 180,
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${BACKEND_API_URL}/:path*`,
      },
    ];
  },
};

export default withNextIntl(nextConfig);