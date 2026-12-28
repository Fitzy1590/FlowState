import { Pool } from "pg";

// Prisma Postgres via the Vercel integration. Vercel added DATABASE_URL_POOLED, DATABASE_URL, POSTGRES_URL and
// PRISMA_DATABASE_URL; Prisma's docs show `pg` working with the pooled string, so prefer it. SSL is mandatory.
const url = () => process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

export const dbConfigured = () => Boolean(url());

let pool: Pool | null = null;
let ready: Promise<void> | null = null;

export async function db(): Promise<Pool> {
  const connectionString = url();
  if (!connectionString) throw new Error("no database configured");
  pool ??= new Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000 });
  // Without a listener, a dropped idle connection is an uncaught exception that kills the instance.
  if (!pool.listenerCount("error")) pool.on("error", (e) => console.error("db pool", e.message));
  // Idempotent schema: no separate migration step to run.
  ready ??= pool
    .query(`
      CREATE TABLE IF NOT EXISTS users (
        id text PRIMARY KEY, email text UNIQUE NOT NULL, pw_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS sessions (
        id text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, exp timestamptz NOT NULL);
      CREATE TABLE IF NOT EXISTS user_state (
        user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, state jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS auth_attempts (key text NOT NULL, ts timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS nuvio_links (
        user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, enc text NOT NULL, iv text NOT NULL, tag text NOT NULL,
        cursor bigint NOT NULL DEFAULT 0, origin text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS stremio_links (
        user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, enc text, iv text, tag text, code text, updated_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS rt_cache (key text PRIMARY KEY, ok boolean NOT NULL, exp timestamptz NOT NULL);
      CREATE TABLE IF NOT EXISTS score_cache (key text PRIMARY KEY, v jsonb NOT NULL, exp timestamptz NOT NULL);
      CREATE INDEX IF NOT EXISTS auth_attempts_key_ts ON auth_attempts (key, ts);`)
    .then(() => undefined)
    .catch((e) => { ready = null; throw e; });
  await ready;
  return pool;
}
