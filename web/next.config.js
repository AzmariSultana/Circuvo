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
    return [
      {
        source: "/api/v1/:path*",
        destination: process.env.BACKEND_PROXY_URL
          ? `${process.env.BACKEND_PROXY_URL}/:path*`
          : "http://localhost:4000/api/v1/:path*",
      },
    ];
  },
};

module.exports = withNextIntl(nextConfig);
