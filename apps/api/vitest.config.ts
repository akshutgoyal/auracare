/// <reference types="vitest" />
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    /**
     * Force email delivery off during tests.
     *
     * Real credentials leak into the run: `apps/api/.env` is a symlink to the
     * repository root `.env`, and Prisma Client loads it when the database
     * package is imported — after `setup.ts` has already run. A developer with
     * a live Resend key therefore caused the auth tests to send genuine email
     * and fail on the provider's sandbox restriction instead of exercising the
     * log-only path.
     *
     * `DISABLE_EMAIL_DELIVERY` is absent from `.env`, so nothing re-injects
     * over it and the behaviour is deterministic.
     */
    env: {
      DISABLE_EMAIL_DELIVERY: "true",
    },
    environment: "node",
    globals: false,
    include: ["test/**/*.test.ts"],
    setupFiles: ["test/setup.ts"],
    pool: "forks",
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
