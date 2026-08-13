import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { sendToTelegram } from "@/lib/telegram";

type RouteContext = { params: Promise<{ id: string }> };

const pushingLock = new Set<string>();

export async function POST(_req: NextRequest, { params }: RouteContext) {
  const { id: sourceId } = await params;
  const source = await prisma.source.findUnique({ where: { id: sourceId } });
  if (!source) return NextResponse.json({ error: "Source not found" }, { status: 404 });

  const settings = await getSettings();
  if (!settings.TELEGRAM_BOT_TOKEN || !settings.TELEGRAM_CHAT_ID) {
    return NextResponse.json({ error: "Telegram is not configured (token / chat ID)" }, { status: 400 });
  }

  const unpushed = await prisma.video.findMany({
    where: {
      sourceId,
      status: "DOWNLOADED",
      telegramFileId: null,
      filePath: { not: null },
    },
    orderBy: { updatedAt: "asc" },
  });

  const results: { videoId: string; title: string; ok: boolean; error?: string }[] = [];

  for (const video of unpushed) {
    if (pushingLock.has(video.id)) {
      results.push({ videoId: video.id, title: video.title, ok: true });
      continue;
    }
    pushingLock.add(video.id);
    try {
      await sendToTelegram(
        {
          id: video.id,
          title: video.title,
          filePath: video.filePath!,
          sourceName: source.name,
          sourceUrl: source.url,
          mediaType: (video.mediaType ?? source.mediaType) as "AUDIO_ONLY" | "VIDEO_AUDIO",
        },
        settings
      );
      results.push({ videoId: video.id, title: video.title, ok: true });
    } catch (err: any) {
      results.push({ videoId: video.id, title: video.title, ok: false, error: String(err?.message ?? err) });
    } finally {
      pushingLock.delete(video.id);
    }
  }

  return NextResponse.json({ results, total: unpushed.length });
}