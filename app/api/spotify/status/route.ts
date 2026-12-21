import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { hasLink, redirectUri, spotifyConfigured } from "@/lib/server/spotifyAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const enabled = dbConfigured() && spotifyConfigured();
  const u = enabled ? await currentUser().catch(() => null) : null;
  const connected = u ? await hasLink(u.id).catch(() => false) : false;
  return NextResponse.json({ enabled, signedIn: Boolean(u), connected, redirectUri: redirectUri(req) }, { headers: { "Cache-Control": "no-store" } });
}
