import "dotenv/config";

import { rmSync } from "node:fs";

import { Client } from "pg";

import { E2E_ADMIN_EMAIL, E2E_ADMIN_FILE } from "./paths";

/** Removes the throwaway admin (its sessions cascade) and its activity entries. */
export default async function globalTeardown() {
  rmSync(E2E_ADMIN_FILE, { force: true });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return;
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(`DELETE FROM "AdminActivityLog" WHERE "userId" IN (SELECT "id" FROM "User" WHERE "email" = $1)`, [E2E_ADMIN_EMAIL]);
    await client.query(`DELETE FROM "User" WHERE "email" = $1`, [E2E_ADMIN_EMAIL]);
  } finally {
    await client.end();
  }
}
