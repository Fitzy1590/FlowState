import { NextResponse } from "next/server";
import { db, dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { sanitizeState } from "@/lib/cloudState";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!dbConfigured()) return NextResponse.json({ error: "accounts not configured" }, { status: 503 });
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const r = await (await db()).query("SELECT state FROM user_state WHERE user_id = $1", [u.id]);
  return NextResponse.json({ state: r.rows[0]?.state ?? null }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request) {
  if (!dbConfigured()) return NextResponse.json({ error: "accounts not configured" }, { status: 503 });
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const state = sanitizeState(await req.json().catch(() => null));
  if (!state) return NextResponse.json({ error: "bad state" }, { status: 400 });
  await (await db()).query(
    "INSERT INTO user_state (user_id, state, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (user_id) DO UPDATE SET state = EXCLUDED.state, updated_at = now()",
    [u.id, JSON.stringify(state)],
  );
  return NextResponse.json({ ok: true });
}
