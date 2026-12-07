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
    /*
     * The largest image on the site is a 1280px-wide hero rendered in a column
     * about 480px wide, so Next's default 2048/3840 variants are pure waste:
     * they inflate the build's optimiser work and can never be selected. The
     * widening steps keep a 2x variant for retina without the pointless tail.
     */
    deviceSizes: [360, 420, 640, 768, 828, 1024, 1280, 1600],
    imageSizes: [160, 256, 384, 480, 640, 900],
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
