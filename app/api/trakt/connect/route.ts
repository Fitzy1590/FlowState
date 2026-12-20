import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { currentUser } from "@/lib/server/auth";
import { redirectUri, traktConfigured } from "@/lib/server/trakt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  if (!traktConfigured()) return NextResponse.json({ error: "trakt not configured" }, { status: 503 });
  if (!(await currentUser().catch(() => null))) return NextResponse.redirect(`${origin}/?trakt=signin`);
  const state = randomBytes(16).toString("base64url");
  const url = new URL("https://trakt.tv/oauth/authorize");
  url.search = new URLSearchParams({ response_type: "code", client_id: process.env.TRAKT_CLIENT_ID!, redirect_uri: redirectUri(origin), state }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("fs_trakt_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/trakt", maxAge: 600 });
  return res;
}
