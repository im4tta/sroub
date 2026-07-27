import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncSource } from "@/lib/sync";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const source = await prisma.source.findUnique({ where: { id } });
  if (!source) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Fire and forget — downloads can take a while, UI polls for status.
  syncSource(source).catch((err) => console.error("[sync]", err));

  return NextResponse.json({ ok: true, started: true });
}
