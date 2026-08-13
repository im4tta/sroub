import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { sendToTelegram } from "@/lib/telegram";

type RouteContext = { params: Promise<{ id: string }> };

const pushingLock = new Set<string>();

export async function POST(_req: NextRequest, { params }: RouteContext) {
  const { id } = await params;

  if (pushingLock.has(id)) {
    return NextResponse.json({ ok: true, already: true });
  }

  const video = await prisma.video.findUnique({
    where: { id },
    include: { source: true },
  });

  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });
  if (video.status !== "DOWNLOADED")
    return NextResponse.json({ error: "Video is not downloaded yet" }, { status: 400 });
  if (!video.filePath)
    return NextResponse.json({ error: "No local file for this video" }, { status: 400 });
  if (video.telegramFileId) {
    return NextResponse.json({ ok: true, already: true });
  }

  const settings = await getSettings();
  if (!settings.TELEGRAM_BOT_TOKEN || !settings.TELEGRAM_CHAT_ID) {
    return NextResponse.json({ error: "Telegram is not configured (token / chat ID)" }, { status: 400 });
  }

  pushingLock.add(id);
  try {
    await sendToTelegram(
      {
        id: video.id,
        title: video.title,
        filePath: video.filePath,
        sourceName: video.source.name,
        sourceUrl: video.source.url,
        mediaType: (video.mediaType ?? video.source.mediaType) as "AUDIO_ONLY" | "VIDEO_AUDIO",
      },
      settings
    );
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 500 });
  } finally {
    pushingLock.delete(id);
  }
}