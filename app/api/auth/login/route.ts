import { NextResponse } from "next/server";
import { db, dbConfigured } from "@/lib/server/db";
import { clientIp, createSession, limited, recordAttempt, validEmail, verifyPassword } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!dbConfigured()) return NextResponse.json({ error: "accounts not configured" }, { status: 503 });
  const b = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  if (!validEmail(b?.email) || typeof b?.password !== "string") return NextResponse.json({ error: "Wrong email or password." }, { status: 401 });
  const email = b.email.trim().toLowerCase();
  try {
    // 8 failures per 15 minutes per address+email, and 30 per address, then 429.
    const kEmail = `login:${clientIp(req)}:${email}`, kIp = `login-ip:${clientIp(req)}`;
    if ((await limited(kEmail, 8, 15)) || (await limited(kIp, 30, 15))) return NextResponse.json({ error: "Too many attempts. Try again in 15 minutes." }, { status: 429 });
    const r = await (await db()).query("SELECT id, pw_hash FROM users WHERE email = $1", [email]);
    const row = r.rows[0] as { id: string; pw_hash: string } | undefined;
    // Same message and a real hash comparison either way, so the response does not reveal which emails exist.
    const ok = row ? await verifyPassword(b.password, row.pw_hash) : (await verifyPassword(b.password, "scrypt$00$00"), false);
    if (!ok || !row) { await recordAttempt(kEmail); await recordAttempt(kIp); }
    if (!ok || !row) return NextResponse.json({ error: "Wrong email or password." }, { status: 401 });
    await createSession(row.id);
    return NextResponse.json({ email });
  } catch {
    return NextResponse.json({ error: "Could not sign in." }, { status: 500 });
  }
}
