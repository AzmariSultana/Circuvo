const createNextIntlPlugin = require('next-intl/plugin');

const withNextIntl = createNextIntlPlugin(
  './i18n/request.ts'
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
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
