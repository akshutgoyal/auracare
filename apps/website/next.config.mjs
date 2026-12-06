/**
 * The `/api/*` proxy to the API.
 *
 * On Vercel this is declared in `vercel.json`, because that file is what the
 * platform reads for routing — Next.js rewrites are not reliable for proxying
 * to an absolute external origin there.
 *
 * The rewrite below is the equivalent for self-hosting behind a Node server,
 * where it is what keeps the refresh cookie first-party.
 *
 * Keep the target in one place: `vercel.json` cannot read environment
 * variables, so its destination is literal and must be edited when the API
 * hostname changes.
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
