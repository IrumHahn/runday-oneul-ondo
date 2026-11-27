import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  htmlLimitedBots: /.*/,
  outputFileTracingIncludes: {
    "/api/support": ["./brand.md"],
    "/**": ["./brand.md"],
    "/magazine-image/*": ["./assets/fonts/Pretendard-*.otf", "./assets/fonts/InstrumentSerif-Italic.ttf", "./photos/*.jpg"],
  },
  experimental: { serverActions: { bodySizeLimit: "4.25mb" } },
  async headers() {
    return [{
      source: "/admin/:path*",
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }, {
      source: "/checkout/:path*",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    }];
  },
  turbopack: { root: process.cwd() },
};

export default config;
