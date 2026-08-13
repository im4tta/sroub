import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: RouteContext) {
  const { id } = await params;
  const video = await prisma.video.findUnique({ where: { id }, select: { id: true } });
  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });

  await prisma.video.update({ where: { id }, data: { lastPlayedAt: new Date() } });
  return NextResponse.json({ ok: true });
}