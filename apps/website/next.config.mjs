/**
 * The `/api/*` proxy to the API is configured in `vercel.json`, not here.
 *
 * Host platforms read `vercel.json` themselves; Next.js rewrites do not
 * reliably proxy to an absolute external origin under `next start`, and mixing
 * both sources of routing truth makes it ambiguous which one is active.
 *
 * `API_PROXY_TARGET` is therefore unused on Vercel. It remains supported for
 * self-hosting behind a Node server, where the rewrite below is what keeps the
 * refresh cookie first-party.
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
