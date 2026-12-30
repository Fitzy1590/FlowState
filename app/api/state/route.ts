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
  const body = (await req.json().catch(() => null)) as { base?: unknown } | null;
  const state = sanitizeState(body);
  if (!state) return NextResponse.json({ error: "bad state" }, { status: 400 });
  // `base` is the stamp the client last saw. A copy saved by another device since then is never overwritten. Old tabs send none.
  const base = typeof body?.base === "number" && Number.isFinite(body.base) ? body.base : null;
  const r = await (await db()).query(
    "INSERT INTO user_state (user_id, state, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (user_id) DO UPDATE SET state = EXCLUDED.state, updated_at = now() WHERE $3::bigint IS NULL OR (user_state.state->>'updatedAt')::bigint = $3::bigint",
    [u.id, JSON.stringify(state), base],
  );
  if (!r.rowCount) return NextResponse.json({ error: "newer copy on server" }, { status: 409 });
  return NextResponse.json({ ok: true });
}
