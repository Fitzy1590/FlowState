import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { destroySession } from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST() {
  if (dbConfigured()) await destroySession().catch(() => undefined);
  return NextResponse.json({ ok: true });
}
