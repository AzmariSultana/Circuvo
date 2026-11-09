const createNextIntlPlugin = require('next-intl/plugin');

const withNextIntl = createNextIntlPlugin(
  './i18n/request.ts'
);

const isDev = process.env.NODE_ENV !== "production";
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1").origin;
const wsOrigin = apiOrigin.replace(/^http/, "ws");

// Content-Security-Policy: only our own code, the API, Google Maps/Places,
// Cloudinary images and Cloudflare Turnstile may load. Blocks injected
// third-party scripts, data exfiltration to unknown hosts, and clickjacking.
// 'unsafe-inline' scripts are needed by Next's inline bootstrap; dev also
// needs 'unsafe-eval' for fast refresh.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} https://maps.googleapis.com https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://*.googleapis.com https://*.gstatic.com https://*.googleusercontent.com https://*.google.com",
  `connect-src 'self' ${apiOrigin} ${wsOrigin} https://maps.googleapis.com https://places.googleapis.com https://*.googleapis.com ${isDev ? "ws://localhost:* http://localhost:*" : ""}`,
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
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
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      {
        source: "/waste-analysis",
        destination: "/vision-ai",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || process.env.BACKEND_PROXY_URL || "http://localhost:4000/api/v1";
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
