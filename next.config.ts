import type { NextConfig } from "next";
import { RESERVED } from "./src/lib/gym-host";

// Only when TRIAL_DOMAIN is set: <gym-name>.<TRIAL_DOMAIN> opens that gym's free-trial page. Production leaves it empty (links are app.phaseline.in/gym/t/<gym-name>).
const trialHost = process.env.TRIAL_DOMAIN?.replace(/:\d+$/, "").replace(/\./g, "\\.");

const nextConfig: NextConfig = {
  cacheComponents: false,
  partialPrefetching: false,
  poweredByHeader: false,
  serverExternalPackages: ["web-push", "pg"],
  async rewrites() {
    if (!trialHost) return [];
    return { beforeFiles: [{ source: "/", has: [{ type: "host" as const, value: `(?!(?:${RESERVED.join("|")})\\.)(?<slug>[a-z0-9][a-z0-9-]*)\\.${trialHost}` }], destination: "/gym/t/:slug" }], afterFiles: [], fallback: [] };
  },
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // Only the directives that cannot break a page: no plug-ins, no re-pointing of relative links, no framing. A script-src needs nonces and a test against the real Razorpay checkout first.
      { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\" \"https://api.razorpay.com\")" },
    ];
    return [
      { source: "/:path*", headers: common },
      // the service worker must always be fetched fresh so updates reach phones
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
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
