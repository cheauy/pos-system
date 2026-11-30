import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const config: NextConfig = {
  output: "standalone",
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/ads/:path*", has: [{ type: "host", value: "temp-mailbox.app" }],
      destination: "https://temp-mailbox-two.vercel.app/ads/:path*", permanent: false }];
  },
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }, { source: "/:path((?!ads/|tg(?:/|$)).*)", headers: [
      { key: "X-Frame-Options", value: "DENY" },
    ] }, { source: "/:path((?!ads/).*)", has: [{ type: "host", value: "temp-mailbox-two.vercel.app" }], headers: [
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }, { source: "/tg", headers: [
      { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://t.me" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }, { source: "/tg/:path*", headers: [
      { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://t.me" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }, { source: "/ads/:path*", headers: [
      { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://temp-mailbox.app; sandbox allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" },
      { key: "Referrer-Policy", value: "strict-origin" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ] }];
  },
};

export default config;
