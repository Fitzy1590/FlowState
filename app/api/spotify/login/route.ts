import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { SCOPES, newVerifier, pkceChallenge, redirectUri, spotifyConfigured } from "@/lib/server/spotifyAuth";
import { randomBytes } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!dbConfigured() || !spotifyConfigured()) return NextResponse.redirect(new URL("/profile?spotify=unconfigured", req.url));
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.redirect(new URL("/profile?spotify=signin", req.url));
  const verifier = newVerifier();
  const state = randomBytes(16).toString("base64url");
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    response_type: "code", client_id: process.env.SPOTIFY_CLIENT_ID!, scope: SCOPES, redirect_uri: redirectUri(req),
    code_challenge_method: "S256", code_challenge: pkceChallenge(verifier), state,
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("fs_sp", `${state}.${verifier}`, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/spotify", maxAge: 600 });
  return res;
}
