import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { corsOrigins, env, isProd } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { generalLimiter } from "./middleware/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { buildOpenApiDocument } from "./openapi.js";
import { authRouter } from "./routes/auth.routes.js";
import { usersRouter } from "./routes/users.routes.js";
import { communitiesRouter } from "./routes/communities.routes.js";
import { postsRouter } from "./routes/posts.routes.js";
import { commentsRouter } from "./routes/comments.routes.js";
import { reportsRouter } from "./routes/reports.routes.js";
import { moderationRouter } from "./routes/moderation.routes.js";
import { checkinsRouter } from "./routes/checkins.routes.js";
import { journalsRouter } from "./routes/journals.routes.js";
import { pointsRouter } from "./routes/points.routes.js";
import { membershipsRouter } from "./routes/memberships.routes.js";
import { specialistsRouter } from "./routes/specialists.routes.js";
import { appointmentsRouter } from "./routes/appointments.routes.js";
import { workshopsRouter } from "./routes/workshops.routes.js";
import { notificationsRouter } from "./routes/notifications.routes.js";
import { surveysRouter } from "./routes/surveys.routes.js";
import { adminRouter } from "./routes/admin.routes.js";
import { contentRouter } from "./routes/content.routes.js";
import { uploadsRouter } from "./routes/uploads.routes.js";
import { threadsRouter } from "./routes/threads.routes.js";
import { guardianRouter } from "./routes/guardian.routes.js";

export function createApp() {
  const app = express();

  /**
   * Trust exactly one proxy hop by default (nginx, a PaaS load balancer, or
   * Railway/Render's edge).
   *
   * Behind Cloudflare there are TWO hops: Cloudflare edge → origin. Trusting
   * only one makes `req.ip` resolve to Cloudflare's own address, so every
   * visitor shares a single rate-limit bucket and one person tripping the
   * login limit would lock out everyone. Audit logs would also record
   * Cloudflare's IP instead of the member's.
   *
   * Set TRUST_PROXY_HOPS=2 when the API sits behind Cloudflare (see
   * docs/DEPLOYMENT.md). Never use `true` — that trusts any client-supplied
   * X-Forwarded-For header and lets anyone spoof their IP.
   */
  app.set("trust proxy", env.TRUST_PROXY_HOPS);

  app.use(
    helmet({
      contentSecurityPolicy: isProd ? undefined : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  /**
   * Private Network Access preflight.
   *
   * Chromium blocks a page from reaching a more-private address (a browser tab
   * calling an API on localhost or a LAN IP) unless the response opts in with
   * this header. Without it, cross-origin browser calls fail as an opaque
   * "Failed to fetch" even though curl succeeds.
   *
   * Registered before `cors` because that middleware answers preflight
   * requests itself and would never fall through to a later handler.
   */
  app.use((req, res, next) => {
    if (req.headers["access-control-request-private-network"] === "true") {
      res.setHeader("Access-Control-Allow-Private-Network", "true");
    }
    next();
  });

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser clients (mobile app, server-to-server) with no Origin
        if (!origin) return callback(null, true);
        if (corsOrigins.includes(origin)) return callback(null, true);
        // Expo dev clients / tunnels
        if (!isProd && /^https?:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
      methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "X-Client"],
    }),
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(cookieParser());

  /**
   * Never let an intermediary cache an API response.
   *
   * The website is hosted separately and proxies /api/* through its own CDN.
   * Vercel caches external rewrites by default and honours upstream caching
   * headers, so without this a response for one member — an authenticated
   * `GET /api/users/me`, a journal, a notification list — could be served to a
   * different member from cache. Every response is per-user or public content
   * that is cheap to regenerate, so caching here buys nothing.
   *
   * `Vary: Authorization` is belt-and-braces for anything that ignores no-store.
   */
  app.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Vary", "Authorization");
    next();
  });

  app.use(pinoHttp({ logger, autoLogging: isProd ? { ignore: (req) => req.url === "/health" } : false }));

  /**
   * Health check.
   *
   * Served at both `/health` and `/api/health`. The bare path is what the
   * Render blueprint checks; the /api form exists because the website proxies
   * everything under /api/* to this service, so a monitor pointed at the
   * website's own hostname can reach it too. Neither path touches the
   * database: a liveness probe should not fail because Postgres is briefly
   * unavailable, which would cause the platform to kill a working process.
   */
  const health = (_req: express.Request, res: express.Response) => {
    res.json({ status: "ok", service: "auracare-api", time: new Date().toISOString() });
  };
  app.get("/health", health);
  app.get("/api/health", health);

  /**
   * API documentation is development-only.
   *
   * A public Swagger UI hands an attacker a complete, explorable map of every
   * endpoint, parameter and response shape. Set ENABLE_API_DOCS=true to expose
   * it deliberately (for example on an internal host behind access control).
   */
  if (!isProd || env.ENABLE_API_DOCS) {
    const openApiDocument = buildOpenApiDocument();
    app.get("/api/openapi.json", (_req, res) => res.json(openApiDocument));
    app.use(
      "/api/docs",
      swaggerUi.serve,
      swaggerUi.setup(openApiDocument, {
        customSiteTitle: "AuraCare API",
        swaggerOptions: { persistAuthorization: true },
      }),
    );
  }

  app.use("/api", generalLimiter);

  app.use("/api/auth", authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/communities", communitiesRouter);
  app.use("/api/posts", postsRouter);
  app.use("/api/comments", commentsRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/moderation", moderationRouter);
  app.use("/api/checkins", checkinsRouter);
  app.use("/api/journals", journalsRouter);
  app.use("/api/points", pointsRouter);
  app.use("/api/memberships", membershipsRouter);
  app.use("/api/specialists", specialistsRouter);
  app.use("/api/appointments", appointmentsRouter);
  app.use("/api/workshops", workshopsRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/surveys", surveysRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/content", contentRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/threads", threadsRouter);
  app.use("/api/guardian", guardianRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
