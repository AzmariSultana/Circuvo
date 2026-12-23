const createNextIntlPlugin = require('next-intl/plugin');

const withNextIntl = createNextIntlPlugin(
  './i18n/request.ts'
);

const isDev = process.env.NODE_ENV !== "production";
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1").origin;
const wsOrigin = apiOrigin.replace(/^http/, "ws");

// Content-Security-Policy: only our own code, the API, OpenFreeMap tiles,
// Cloudinary images and Cloudflare Turnstile may load. Blocks injected
// third-party scripts, data exfiltration to unknown hosts, and clickjacking.
// 'unsafe-inline' scripts are needed by Next's inline bootstrap; dev also
// needs 'unsafe-eval' for fast refresh.
const osrmOrigin = process.env.NEXT_PUBLIC_OSRM_URL ? new URL(process.env.NEXT_PUBLIC_OSRM_URL).origin : "";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://tiles.openfreemap.org https://*.googleusercontent.com",
  // Maps: free OpenFreeMap tiles (+ optional self-hosted OSRM). No Google.
  `connect-src 'self' ${apiOrigin} ${wsOrigin} https://tiles.openfreemap.org ${osrmOrigin} ${isDev ? "ws://localhost:* http://localhost:*" : ""}`,
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${apiOrigin}`,
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp.replace(/\s+/g, " ") },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Camera for waste photos, location for pickup address / live tracking; nothing else.
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=(), usb=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // Set by `next upgrade --agent=security` (Next.js 16.4.3 -> 16.4.6 security update).
    agentUpgrade: "security",
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Staff portals are reached only by direct link: never indexed, cached, snippeted, or leaked via Referer.
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/admin",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/government/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/government",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/manifest.json",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
    ];
  },
  async redirects() {
    // Consolidated household and admin routes keep old bookmarks working.
    const moved = [
      ["/manifest.webmanifest", "/manifest.json"],
      ["/waste-analysis", "/dashboard/sell"],
      ["/vision-ai", "/dashboard/sell"],
      ["/dashboard/analyze", "/dashboard/sell"],
      ["/dashboard/pickups/new", "/dashboard/sell"],
      ["/dashboard/active-pickups", "/dashboard/pickups"],
      ["/dashboard/payments", "/dashboard/money"],
      ["/dashboard/rewards", "/dashboard/money"],
      ["/referrals", "/dashboard/referrals"],
      ["/for-businesses", "/for-dealers"],
      ["/dashboard/collectors", "/dashboard"],
      ["/dashboard/complaints", "/dashboard/pickups"],
      ["/collector/collection-history", "/collector/payment-history?tab=collections"],
      ["/admin/collectors", "/admin/people"],
      ["/admin/payments", "/admin/money"],
      ["/admin/complaints", "/admin/inbox"],
      ["/admin/waste-analysis", "/admin/inbox?queue=wasteReviews"],
      ["/admin/market-prices", "/admin/settings?tab=prices"],
      ["/admin/government-accounts", "/admin/settings?tab=government"],
      ["/admin/feedback", "/admin/settings?tab=feedback"],
      ["/government/sustainability", "/government/categories"],
    ];
    return moved.map(([source, destination]) => ({ source, destination, permanent: true }));
  },
  async rewrites() {
    // Prefer BACKEND_PROXY_URL so Vercel can rewrite same-origin /api/v1/* calls
    // (when NEXT_PUBLIC_API_URL points at the frontend origin) without looping.
    const rawApiUrl = process.env.BACKEND_PROXY_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";
    const cleanedApiUrl = rawApiUrl.replace(/\/+$/, "");
    const destination = cleanedApiUrl.endsWith("/api/v1")
      ? `${cleanedApiUrl}/:path*`
      : `${cleanedApiUrl}/api/v1/:path*`;

    return [
      {
        source: "/api/v1/:path*",
        destination,
      },
    ];
  },
};

module.exports = withNextIntl(nextConfig);
