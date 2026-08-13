import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { redownloadVideo } from "@/lib/sync";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const mediaType = body.mediaType;
  const formatId = typeof body.formatId === "string" && body.formatId.trim() ? body.formatId.trim() : undefined;

  if (mediaType !== "AUDIO_ONLY" && mediaType !== "VIDEO_AUDIO") {
    return NextResponse.json({ error: "Invalid mediaType" }, { status: 400 });
  }

  const video = await prisma.video.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });

  try {
    await redownloadVideo(id, mediaType, formatId ? { formatId } : undefined);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 400 });
  }
}