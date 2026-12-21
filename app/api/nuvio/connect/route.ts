import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { allow, ip } from "@/lib/server/rateLimit";
import { NUVIO_BASE, headers, parseSession } from "@/lib/sync/nuvio/contract";
import { deleteLink, loadLink, saveLink } from "@/lib/sync/nuvio/client";
import { vaultConfigured, vaultProblem } from "@/lib/sync/nuvio/vault";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

async function who() {
  if (!dbConfigured()) return { err: no("accounts not configured", 503) };
  const u = await currentUser().catch(() => null);
  return u ? { u } : { err: no("sign in required", 401) };
}

/** Status only. Never returns tokens. Always 200 so the panel can show why it is not ready. */
export async function GET() {
  const json = (body: object) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  if (!dbConfigured()) return json({ available: false, connected: false, reason: "Accounts are not set up on this site (database missing)." });
  const u = await currentUser().catch(() => null);
  const problem = vaultProblem();
  if (!u) return json({ available: !problem, connected: false, reason: problem ?? "Sign in to FlowState first, then connect Nuvio." });
  const link = vaultConfigured() ? await loadLink(u.id).catch(() => null) : null;
  return json({ available: !problem, connected: Boolean(link), reason: problem });
}

/** Test connection, then store encrypted. Body: { session } (pasted JSON) or { access, refresh }. */
export async function POST(req: Request) {
  const w = await who(); if (w.err) return w.err;
  if (!vaultConfigured()) return no("Nuvio sync not configured (NUVIO_TOKEN_KEY missing)", 503);
  if (!allow(`nuvio-connect:${w.u!.id}:${ip(req)}`, 10, 10 * 60_000)) return no("too many attempts", 429);
  const b = (await req.json().catch(() => null)) as { session?: unknown; access?: unknown; refresh?: unknown } | null;
  const t = parseSession(b?.session ?? b?.access, b?.refresh);
  if (!t) return no("Could not read tokens. Paste the full session text, or both tokens.", 400);
  const res = await fetch(`${NUVIO_BASE}/auth/v1/user`, { headers: headers(t.access), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res) return no("Could not reach Nuvio", 502);
  if (!res.ok) return no("Nuvio rejected these tokens. They may have expired: sign in on nuvio.tv and copy again.", 401);
  await saveLink(w.u!.id, t);
  return NextResponse.json({ connected: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE() {
  const w = await who(); if (w.err) return w.err;
  await deleteLink(w.u!.id);
  return NextResponse.json({ connected: false }, { headers: { "Cache-Control": "no-store" } });
}
