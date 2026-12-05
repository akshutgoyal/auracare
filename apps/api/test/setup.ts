import { beforeAll, afterAll } from "vitest";
import { execSync } from "node:child_process";
import path from "node:path";

/**
 * Test setup: point the API at the dedicated test database, apply migrations,
 * and reset state before the suite runs.
 *
 * DATABASE_URL here is the auracare_test database created by docker-compose,
 * never the development database.
 */
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://auracare:auracare_dev_pw@localhost:5433/auracare_test?schema=public";

process.env.DATABASE_URL = TEST_DATABASE_URL;
// The schema declares a required `directUrl` for migrations. The test database
// has no pooler in front of it, so both point at the same server.
process.env.DIRECT_URL = TEST_DATABASE_URL;
process.env.NODE_ENV = "development"; // keep error details visible in tests
process.env.JWT_ACCESS_SECRET = "test-access-secret-that-is-long-enough-32";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-that-is-long-enough-32";
process.env.JOURNAL_ENCRYPTION_KEY =
  "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
process.env.AUDIT_HMAC_KEY = "test-audit-hmac-key";

/**
 * Never talk to a real Cloudinary account during tests.
 *
 * Without this, a developer with working credentials in their shell makes the
 * upload tests depend on the network and — worse — push test images into a
 * live account. The tests assert the "not configured" behaviour, so the
 * variables are cleared rather than replaced.
 */
delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;

/**
 * Never send real email during tests.
 *
 * Enforced by `DISABLE_EMAIL_DELIVERY` in vitest.config.ts rather than by
 * deleting the key here: Prisma Client loads `apps/api/.env` when the database
 * package is imported, which re-populates these variables afterwards. A delete
 * at this point looks correct but does not hold.
 */
delete process.env.SMTP_HOST;

beforeAll(async () => {
  const dbRoot = path.resolve(__dirname, "../../../packages/database");
  execSync("npx prisma migrate deploy --schema=prisma/schema.prisma", {
    cwd: dbRoot,
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: "pipe",
  });
}, 120000);
