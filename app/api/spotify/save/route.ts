import { NextResponse } from "next/server";
import { currentUser, limited, recordAttempt } from "@/lib/server/auth";
import { accessToken, linkScope, sameOrigin } from "@/lib/server/spotifyAuth";
import { saveToSpotify } from "@/lib/server/spotifySave";

export const runtime = "nodejs";

// Save an album, or follow an artist, on the user's Spotify account.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "Sign in to FlowState first." }, { status: 401 });
  const title = ((await req.json().catch(() => null)) as { title?: unknown } | null)?.title;
  if (typeof title !== "string" || !title.trim() || title.length > 200) return NextResponse.json({ error: "bad title" }, { status: 400 });
  const k = `spsave:${u.id}`;
  if (await limited(k, 30, 10)) return NextResponse.json({ error: "Too many saves. Wait a few minutes." }, { status: 429 });
  await recordAttempt(k);
  const token = await accessToken(u.id).catch(() => null);
  if (!token) return NextResponse.json({ error: "Spotify link expired. Connect again.", reconnect: true }, { status: 409 });
  const r = await saveToSpotify(token, await linkScope(u.id), title.trim());
  return NextResponse.json(r.body, { status: r.status });
}
