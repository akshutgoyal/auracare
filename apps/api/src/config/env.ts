import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  ADMIN_ORIGIN: z.string().default("http://localhost:3001"),
  /**
   * Additional allowed browser origins, comma-separated. Used for local
   * tooling such as the Flutter web preview. Never needed in production.
   */
  EXTRA_CORS_ORIGINS: z.string().optional(),
  API_BASE_URL: z.string().default("http://localhost:4000"),
  /**
   * How many specialist sessions a member gets free before any fee applies.
   *
   * Configurable rather than hardcoded because it is a commercial decision, not a
   * technical one. Set to 0 to require payment on the first session.
   */
  FREE_SESSIONS_PER_MEMBER: z.coerce.number().int().min(0).max(50).default(3),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  JOURNAL_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "JOURNAL_ENCRYPTION_KEY must be 64 hex characters (32 bytes)"),
  AUDIT_HMAC_KEY: z.string().min(16, "AUDIT_HMAC_KEY is required"),
  /**
   * Cookie `domain`. Empty means the cookie is bound to the API's own
   * hostname, which is what hosted platforms need: `onrender.com` and similar
   * are on the public suffix list, so a cookie scoped to the apex is rejected
   * by browsers.
   */
  COOKIE_DOMAIN: z.string().optional(),
  /**
   * SameSite policy for the refresh cookie.
   *
   * `lax` — the website and API share a registrable domain (recommended).
   * `none` — they are on different sites (e.g. separate *.onrender.com hosts).
   *          Requires `secure`, which production already sets.
   */
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  /**
   * Number of trusted reverse-proxy hops in front of the API.
   *
   * 1 — a single nginx or PaaS load balancer.
   * 2 — Cloudflare in front of that (the common production setup for this
   *     project, since the domain is proxied through Cloudflare).
   *
   * Getting this wrong breaks per-IP rate limiting: too low and every visitor
   * shares Cloudflare's IP; too high and X-Forwarded-For can be spoofed.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(1).max(5).default(1),
  /**
   * Serve /api/docs and /api/openapi.json in production. Off by default: the
   * docs are a complete map of the API surface and should not be public.
   */
  ENABLE_API_DOCS: z
    .string()
    .optional()
    .transform((v) => v === "true"),

  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().default("AuraCare <no-reply@auracare.app>"),

  /**
   * Resend (HTTPS API).
   *
   * Preferred over SMTP: Render's Free plan blocks outbound SMTP on ports
   * 25/465/587, so an SMTP transport cannot work on the deployment target.
   */
  RESEND_API_KEY: z.string().optional(),
  /**
   * Hard switch that forces email to log-only even when a provider is configured.
   *
   * Needed because ambient credentials leak into the test run: Prisma Client
   * loads `apps/api/.env` (a symlink to the repository root `.env`) when the
   * database package is imported, so a developer with a live Resend key caused
   * the suite to send real messages. Deleting the variable in test setup does
   * not hold, because that import happens afterwards.
   *
   * This flag is absent from `.env`, so nothing overwrites it.
   */
  DISABLE_EMAIL_DELIVERY: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  /**
   * Verified sending address.
   *
   * Resend's shared `onboarding@resend.dev` sender only delivers to the email
   * address that owns the Resend account and rejects everything else with a
   * 403. Reaching real members therefore requires a verified domain.
   */
  EMAIL_FROM: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  • ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}

export const env = loadEnv();
export const isProd = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";

/**
 * Origins permitted to make browser requests.
 *
 * Normalised because the value is compared exactly against the `Origin` header,
 * and browsers never send a trailing slash. A single pasted
 * "https://example.vercel.app/" therefore rejects every request from that site
 * — and because the CORS rejection surfaces as an error, the symptom is a 500
 * rather than anything that points at the configuration. Trailing slashes and
 * surrounding quotes are stripped so neither can silently break the allowlist.
 */
export const corsOrigins = [
  env.WEB_ORIGIN,
  env.ADMIN_ORIGIN,
  ...(env.EXTRA_CORS_ORIGINS?.split(",") ?? []),
]
  .map((origin) => origin?.trim().replace(/^["']|["']$/g, "").replace(/\/+$/, ""))
  .filter(Boolean) as string[];

export const pricingConfig = {
  label: "Pricing to be announced",
  paymentsEnabled: false,
} as const;

export const specialistConfig = {
  bookingsEnabled: false,
  note: "Bookings are disabled until credential-verified specialists are onboarded.",
} as const;
