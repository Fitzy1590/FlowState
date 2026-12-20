import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!dbConfigured()) return NextResponse.json({ enabled: false, email: null });
  const u = await currentUser().catch(() => null);
  return NextResponse.json({ enabled: true, email: u?.email ?? null }, { headers: { "Cache-Control": "no-store" } });
}
