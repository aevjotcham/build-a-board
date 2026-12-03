import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  }
  return drizzle(neon(url), { schema });
}

export type DB = ReturnType<typeof createDb>;

let instance: DB | undefined;

/**
 * Lazily created so `next build` (and pure-logic tests) work without a
 * database. The connection is only required when a query actually runs.
 */
export function getDb(): DB {
  instance ??= createDb();
  return instance;
}
