import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { listFormats } from "@/lib/ytdlp";
import { getSettings } from "@/lib/settings";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const video = await prisma.video.findUnique({
    where: { id },
    include: { source: true },
  });
  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });

  const src = video.source;
  const isMusic =
    src.type.startsWith("SPOTIFY") || src.type.startsWith("APPLE_MUSIC");
  const videoUrl = isMusic
    ? `ytsearch1:"${video.title}"`
    : `https://www.youtube.com/watch?v=${video.youtubeId}`;

  try {
    const settings = await getSettings();
    const formats = await listFormats(videoUrl, settings.COOKIES_FILE_PATH || undefined);
    return NextResponse.json({ formats });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 400 });
  }
}