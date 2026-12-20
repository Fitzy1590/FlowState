import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { db, dbConfigured } from "@/lib/server/db";
import { clientIp, createSession, hashPassword, limited, recordAttempt, validEmail, validPassword } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!dbConfigured()) return NextResponse.json({ error: "accounts not configured" }, { status: 503 });
  const b = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  if (!validEmail(b?.email) || !validPassword(b?.password)) return NextResponse.json({ error: "Enter a valid email and a password of at least 10 characters." }, { status: 400 });
  const email = b.email.trim().toLowerCase();
  try {
    const k = `register-ip:${clientIp(req)}`; // 5 sign-ups per hour per address
    if (await limited(k, 5, 60)) return NextResponse.json({ error: "Too many sign-ups from this network. Try again later." }, { status: 429 });
    await recordAttempt(k);
    const id = randomUUID();
    await (await db()).query("INSERT INTO users (id, email, pw_hash) VALUES ($1, $2, $3)", [id, email, await hashPassword(b.password)]);
    await createSession(id);
    return NextResponse.json({ email });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return NextResponse.json({ error: "That email already has an account." }, { status: 409 });
    return NextResponse.json({ error: "Could not create account." }, { status: 500 });
  }
}
