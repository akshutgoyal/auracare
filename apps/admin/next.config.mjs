/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@auracare/config", "@auracare/shared-types", "@auracare/validation", "@auracare/ui"],
  /**
   * `/` has no page of its own — only `/login` and `/admin/*` exist — so
   * visiting the bare domain returned a 404. Redirect it to the sign-in screen.
   *
   * Once signed in, the login page sends the user on to `/admin`, so this does
   * not strand an authenticated visitor.
   *
   * `permanent: false` on purpose: a 308 is cached by browsers indefinitely,
   * and this destination may move once the panel gains a proper landing page.
   */
  async redirects() {
    return [{ source: "/", destination: "/login", permanent: false }];
  },
};
export default nextConfig;
