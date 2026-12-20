import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { removeLink, sameOrigin } from "@/lib/server/spotifyAuth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  await removeLink(u.id);
  return NextResponse.json({ ok: true });
}
