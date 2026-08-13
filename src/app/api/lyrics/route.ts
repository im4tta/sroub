import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { fetchAppleMusicLyrics, fetchLrclibLyrics } from "@/lib/lyrics";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const videoId = searchParams.get("videoId");
  if (!videoId) return NextResponse.json({ error: "Missing videoId" }, { status: 400 });

  const video = await prisma.video.findUnique({
    where: { id: videoId },
    include: { source: { select: { name: true, type: true } } },
  });
  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });

  if (video.lyrics) {
    return NextResponse.json({ lyrics: video.lyrics, synced: video.lyricsSynced });
  }

  try {
    const isAppleMusic = video.source.type.startsWith("APPLE_MUSIC");
    const mediaUserToken = await getSetting("APPLE_MUSIC_MEDIA_USER_TOKEN");

    let found: { lyrics: string; synced: boolean } | null = null;
    let message = "No lyrics found";

    if (isAppleMusic) {
      if (mediaUserToken) {
        found = await fetchAppleMusicLyrics(video.source.name, video.title, mediaUserToken);
        if (!found) message = "No lyrics found on Apple Music";
      } else {
        message = "Set an Apple Music Media-User-Token in Settings for Apple Music lyrics";
      }
    }

    if (found && !found.synced) {
      const syncedFallback = await fetchLrclibLyrics(video.source.name, video.title);
      if (syncedFallback?.synced) found = syncedFallback;
    }

    if (!found) {
      found = await fetchLrclibLyrics(video.source.name, video.title);
      if (found) message = "";
    }

    if (!found) {
      return NextResponse.json({ lyrics: null, synced: false, message });
    }

    await prisma.video.update({
      where: { id: video.id },
      data: { lyrics: found.lyrics, lyricsSynced: found.synced },
    });

    let lyricsPath = video.lyricsPath;
    if (!lyricsPath && video.filePath) {
      try {
        const lrcPath = video.filePath.replace(/\.[^/.]+$/, ".lrc");
        fs.writeFileSync(lrcPath, found.lyrics, "utf8");
        lyricsPath = lrcPath;
        await prisma.video.update({
          where: { id: video.id },
          data: { lyricsPath },
        });
      } catch {}
    }

    return NextResponse.json({ lyrics: found.lyrics, synced: found.synced });
  } catch (err) {
    return NextResponse.json(
      { error: `Lyrics lookup failed: ${err instanceof Error ? err.message : String(err)}` },
      { status: 502 }
    );
  }
}