import { parseEnv } from "@neon/env";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import neonConfig from "@/neon";
import * as schema from "./schema";

// One pooled Postgres connection pool per server instance (node-postgres, as Neon
// recommends on Vercel Fluid compute), and one Drizzle client on top of it. Both are
// created on first use, so `next build` doesn't need DATABASE_URL.
// Server only: never import this from a client component.
let pool: Pool | undefined;
let db: NodePgDatabase<typeof schema> | undefined;

export function getPool(): Pool {
  if (!pool) {
    const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
    pool = new Pool({ connectionString: postgres.databaseUrl, max: 5 });
    // Lets Vercel close idle clients before it suspends the function.
    attachDatabasePool(pool);
  }
  return pool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  db ??= drizzle({ client: getPool(), schema });
  return db;
}

type Query = (sql: string) => Promise<unknown>;

// True if the database answers a trivial query. Logs only the error type.
export async function databaseIsUp(query: Query = (sql) => getPool().query(sql)) {
  try {
    await query("select 1");
    return true;
  } catch (error) {
    const type = error instanceof Error ? error.name : "UnknownError";
    console.error(`[db] health check failed: ${type}`);
    return false;
  }
}
