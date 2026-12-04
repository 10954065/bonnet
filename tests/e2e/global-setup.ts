import "dotenv/config";

import { Client } from "pg";

/**
 * Clears checkout rate-limit counters so repeated local runs aren't blocked by
 * the store's own abuse protection (12 checkouts per 10 minutes per address).
 * The limit itself is unchanged; only counters in the test database are reset.
 */
export default async function globalSetup() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return;
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(`DELETE FROM "RateLimit" WHERE "key" LIKE 'checkout:%'`);
  } finally {
    await client.end();
  }
}
