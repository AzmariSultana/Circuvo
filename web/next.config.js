/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: process.env.BACKEND_PROXY_URL
          ? `${process.env.BACKEND_PROXY_URL}/:path*`
          : "https://circuvo-api-guq7.onrender.com/api/v1/:path*",
      },
    ];
  },
};

module.exports = nextConfig;
