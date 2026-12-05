import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Locally the connection strings come from .env.local; on Vercel they're env vars.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Migrations use the direct (unpooled) connection: they must not go through the pooler.
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) throw new Error("DATABASE_URL_UNPOOLED is not set (see docs/SPEC.md section 10)");

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
