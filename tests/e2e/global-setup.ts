import "dotenv/config";

import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Client } from "pg";

import { hashPassword } from "../../src/lib/security/password";

import { E2E_ADMIN_EMAIL, E2E_ADMIN_FILE, E2E_MODEL_FILE, E2E_STATE_DIR } from "./paths";

/**
 * Prepares the test database:
 * - clears checkout (and test-login) rate-limit counters so repeated local runs
 *   aren't blocked by the store's own abuse protection; the limits are unchanged;
 * - creates a throwaway admin with a random password (removed in teardown);
 * - exports a reference GLB used to test the admin model upload.
 */
export default async function globalSetup() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return;
  mkdirSync(E2E_STATE_DIR, { recursive: true });

  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(`DELETE FROM "RateLimit" WHERE "key" LIKE 'checkout:%' OR "key" LIKE 'login-%' OR "key" LIKE 'admin-model-upload:%'`);
    const password = randomBytes(18).toString("base64url");
    await client.query(
      `INSERT INTO "User" ("id", "email", "name", "passwordHash", "role", "emailVerifiedAt", "updatedAt")
       VALUES ($1, $2, 'E2E Admin', $3, 'ADMIN', now(), now())
       ON CONFLICT ("email") DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash", "role" = 'ADMIN', "isActive" = true, "updatedAt" = now()`,
      [randomUUID(), E2E_ADMIN_EMAIL, await hashPassword(password)],
    );
    writeFileSync(E2E_ADMIN_FILE, JSON.stringify({ email: E2E_ADMIN_EMAIL, password }));
  } finally {
    await client.end();
  }

  execFileSync(
    process.execPath,
    [path.resolve("node_modules/tsx/dist/cli.mjs"), "scripts/3d/export-reference-bonnet.ts", "--meshopt", "--out", E2E_MODEL_FILE],
    { stdio: "ignore" },
  );
}
