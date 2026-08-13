import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await prisma.quickPlaylistItem.findMany({
    include: { video: { include: { source: { select: { name: true, mediaType: true } } } } },
    orderBy: { addedAt: "desc" },
  });
  return NextResponse.json(items.map((i) => i.video));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const videoId = typeof body.videoId === "string" ? body.videoId : "";
  if (!videoId) return NextResponse.json({ error: "Missing videoId" }, { status: 400 });

  const video = await prisma.video.findUnique({ where: { id: videoId }, select: { id: true } });
  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });

  await prisma.quickPlaylistItem.upsert({
    where: { videoId },
    create: { videoId },
    update: { addedAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const videoId = searchParams.get("videoId") || "";
  if (!videoId) return NextResponse.json({ error: "Missing videoId" }, { status: 400 });

  await prisma.quickPlaylistItem.deleteMany({ where: { videoId } });
  return NextResponse.json({ ok: true });
}