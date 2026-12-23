import { NextResponse, type NextRequest } from "next/server";
import { crossSite } from "@/lib/server/origin";

/** Cross-site protection for every state-changing API route (cookie is SameSite=Lax; this is defence in depth). */
export function middleware(req: NextRequest) {
  return crossSite(req.method, req.headers) ? NextResponse.json({ error: "bad origin" }, { status: 403 }) : NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
