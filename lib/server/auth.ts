import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "./db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
export const COOKIE = "fs_session";
const SESSION_DAYS = 30;

export const validEmail = (e: unknown): e is string => typeof e === "string" && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export const validPassword = (p: unknown): p is string => typeof p === "string" && p.length >= 10 && p.length <= 200;

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, saltHex, keyHex] = stored.split("$");
  if (alg !== "scrypt" || !saltHex || !keyHex) return false;
  const want = Buffer.from(keyHex, "hex");
  const got = await scrypt(pw, Buffer.from(saltHex, "hex"), want.length);
  return got.length === want.length && timingSafeEqual(got, want);
}

// Only a hash of the session id is stored, so a database leak does not yield usable cookies.
const sid = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const pool = await db();
  await pool.query("DELETE FROM sessions WHERE exp < now()");
  await pool.query("INSERT INTO sessions (id, user_id, exp) VALUES ($1, $2, now() + ($3 || ' days')::interval)", [sid(token), userId, String(SESSION_DAYS)]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400 });
}

export async function currentUser(): Promise<{ id: string; email: string } | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const pool = await db();
  const r = await pool.query("SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1 AND s.exp > now()", [sid(token)]);
  return r.rows[0] ?? null;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await db()).query("DELETE FROM sessions WHERE id = $1", [sid(token)]);
  jar.delete(COOKIE);
}

/** Best-effort client address behind Vercel's proxy. */
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

/** True when `key` already has `max` recorded attempts inside the window. Attempts live in Postgres so all instances agree. */
export async function limited(key: string, max: number, windowMinutes: number): Promise<boolean> {
  const pool = await db();
  const r = await pool.query("SELECT count(*)::int AS n FROM auth_attempts WHERE key = $1 AND ts > now() - ($2 || ' minutes')::interval", [key, String(windowMinutes)]);
  return (r.rows[0]?.n ?? 0) >= max;
}

export async function recordAttempt(key: string): Promise<void> {
  const pool = await db();
  await pool.query("INSERT INTO auth_attempts (key) VALUES ($1)", [key]);
  await pool.query("DELETE FROM auth_attempts WHERE ts < now() - interval '1 day'");
}
