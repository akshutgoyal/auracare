/**
 * When `API_PROXY_TARGET` is set (production on Render), requests to /api/*
 * are proxied to the API service. The browser then talks to a single origin,
 * which keeps the refresh cookie first-party on SameSite=Lax and avoids the
 * cross-site cookie problems of separate *.onrender.com hosts.
 *
 * In development the variable is unset, so requests go straight to the local
 * API and Next.js does no proxying.
 */
const proxyTarget = process.env.API_PROXY_TARGET;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@auracare/config", "@auracare/shared-types", "@auracare/validation"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  async rewrites() {
    if (!proxyTarget) return [];
    return [
      {
        source: "/api/:path*",
        destination: `${proxyTarget}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
