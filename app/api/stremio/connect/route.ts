import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { allow } from "@/lib/server/rateLimit";
import { StremioError, authKey, finishLink, startLink, unlink } from "@/lib/sync/stremio/client";
import { vaultConfigured, vaultProblem } from "@/lib/sync/nuvio/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function who() {
  if (!dbConfigured()) return { err: json({ error: "accounts not configured" }, 503) };
  const u = await currentUser().catch(() => null);
  return u ? { u } : { err: json({ error: "sign in required" }, 401) };
}

/** Status only. Never returns the key. Always 200 so the panel can show why it is not ready. */
export async function GET() {
  if (!dbConfigured()) return json({ available: false, connected: false, reason: "Accounts are not set up on this site (database missing)." });
  const u = await currentUser().catch(() => null);
  const problem = vaultProblem();
  if (!u) return json({ available: !problem, connected: false, reason: problem ?? "Sign in to FlowState first, then connect Stremio." });
  const connected = vaultConfigured() ? Boolean(await authKey(u.id).catch(() => null)) : false;
  return json({ available: !problem, connected, reason: problem });
}

/** Body: { action: "start" } returns a link to approve; { action: "check" } stores the key once approved. */
export async function POST(req: Request) {
  const w = await who(); if (w.err) return w.err;
  if (!vaultConfigured()) return json({ error: vaultProblem() }, 503);
  const action = ((await req.json().catch(() => null)) as { action?: unknown } | null)?.action;
  if (action !== "start" && action !== "check") return json({ error: "bad request" }, 400);
  if (!allow(`stremio-${action}:${w.u!.id}`, action === "start" ? 10 : 150, 10 * 60_000)) return json({ error: "too many attempts" }, 429);
  try {
    return json(action === "start" ? await startLink(w.u!.id) : { connected: await finishLink(w.u!.id) });
  } catch (e) {
    return e instanceof StremioError ? json({ error: e.message }, e.status) : json({ error: "Stremio link failed" }, 502);
  }
}

export async function DELETE() {
  const w = await who(); if (w.err) return w.err;
  await unlink(w.u!.id);
  return json({ connected: false });
}
