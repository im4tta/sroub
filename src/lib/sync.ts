import path from "node:path";
import fs from "node:fs";
import slugify from "slugify";
import { prisma } from "./prisma";
import { getSettings } from "./settings";
import { sendToTelegram } from "./telegram";
import { setProgress, clearProgress, markDone } from "./progress";
import {
  listSourceEntries,
  downloadVideo,
  parseUploadDate,
  isShortLike,
} from "./ytdlp";
import { resolveSpotifySource } from "./spotify";
import { resolveAppleMusicSource } from "./applemusic";
import { saveArtwork } from "./artwork";
import type { Source } from "@prisma/client";

function isMusicSource(src: Source): boolean {
  return src.type.startsWith("SPOTIFY") || src.type.startsWith("APPLE_MUSIC");
}

export async function syncSource(source: Source) {
  const settings = await getSettings();
  const cookiesFile = settings.COOKIES_FILE_PATH || undefined;

  try {
    const isSpotify = source.type.startsWith("SPOTIFY");
    const isAppleMusic = source.type.startsWith("APPLE_MUSIC");
    const entries = isSpotify
      ? (await resolveSpotifySource(source.url)).entries
      : isAppleMusic
        ? (await resolveAppleMusicSource(source.url)).entries
        : await listSourceEntries(source.url, cookiesFile);
    const titleRegex = source.titleFilterRegex
      ? new RegExp(source.titleFilterRegex, "i")
      : null;

    for (const entry of entries) {
      const existing = await prisma.video.findUnique({
        where: { sourceId_youtubeId: { sourceId: source.id, youtubeId: entry.id } },
      });
      if (existing) continue;

      const downloadedElsewhere = await prisma.video.findFirst({
        where: { youtubeId: entry.id, status: "DOWNLOADED", NOT: { sourceId: source.id } },
      });

      const isMusic = isSpotify || isAppleMusic;
      const publishedAt = isMusic
        ? (entry as any).release_date
          ? new Date((entry as any).release_date)
          : undefined
        : parseUploadDate((entry as any).upload_date);
      const isShort = isMusic ? false : isShortLike(entry);
      const isLive = isMusic ? false : (entry as any).live_status === "is_live" || (entry as any).live_status === "was_live";

      let status: "PENDING" | "SKIPPED" = "PENDING";
      if (downloadedElsewhere) status = "SKIPPED";
      if (isMusic) {
        if (titleRegex && !titleRegex.test(entry.title)) status = "SKIPPED";
      } else {
        if (!source.downloadShorts && isShort) status = "SKIPPED";
        if (!source.downloadLive && isLive) status = "SKIPPED";
        if (source.cutoffDate && publishedAt && publishedAt < source.cutoffDate) status = "SKIPPED";
        if (titleRegex && !titleRegex.test(entry.title)) status = "SKIPPED";
      }

      await prisma.video.create({
        data: {
          sourceId: source.id,
          youtubeId: entry.id,
          title: entry.title,
          durationSecs: entry.duration ?? null,
          publishedAt: publishedAt ?? null,
          thumbnailUrl: entry.thumbnail ?? null,
          isShort,
          isLive,
          status,
          mediaType: source.mediaType,
        },
      });
    }

    await prisma.source.update({
      where: { id: source.id },
      data: { lastCheckedAt: new Date(), lastError: null },
    });
  } catch (err: any) {
    await prisma.source.update({
      where: { id: source.id },
      data: { lastCheckedAt: new Date(), lastError: String(err?.message ?? err) },
    });
    throw err;
  }

  if (source.autoDownload) {
    await downloadPendingForSource(source.id);
  }
}

export async function downloadPendingForSource(sourceId: string) {
  const source = await prisma.source.findUniqueOrThrow({ where: { id: sourceId } });
  const settings = await getSettings();
  const pending = await prisma.video.findMany({
    where: { sourceId, status: "PENDING" },
    orderBy: { publishedAt: "asc" },
  });

  const outputDir = path.join(
    settings.DOWNLOADS_ROOT,
    source.outputFolder || slugify(source.name, { lower: true, strict: true })
  );
  const filenameTemplate =
    source.filenameTemplate || settings.DEFAULT_FILENAME_TEMPLATE;

  for (const video of pending) {
    await downloadSingleVideo(video.id, source, settings, outputDir, filenameTemplate);
  }
}

export async function downloadSingleVideo(
  videoId: string,
  source?: Source,
  settings?: Record<string, string>,
  outputDir?: string,
  filenameTemplate?: string
) {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { source: true },
  });
  if (video.status !== "PENDING" && video.status !== "FAILED") return;

  const src = source || video.source;
  const s = settings || await getSettings();

  const outDir = outputDir || path.join(
    s.DOWNLOADS_ROOT,
    src.outputFolder || slugify(src.name, { lower: true, strict: true })
  );
  const isMusicSrc = src.type.startsWith("SPOTIFY") || src.type.startsWith("APPLE_MUSIC");
  const tmpl = isMusicSrc
    ? `${video.title} [%(id)s].%(ext)s`
    : filenameTemplate || src.filenameTemplate || s.DEFAULT_FILENAME_TEMPLATE;

  await prisma.video.update({
    where: { id: video.id },
    data: { status: "DOWNLOADING" },
  });

  setProgress(video.id, {
    videoId: video.id, videoTitle: video.title, sourceName: src.name, sourceId: src.id,
    mediaType: isAudioOnly(src) ? "AUDIO_ONLY" : "VIDEO_AUDIO", percent: 0, speed: "", eta: "",
    downloadedBytes: 0, totalBytes: 0, stage: "downloading", startedAt: Date.now(),
  });

  try {
    const isSpotify = src.type.startsWith("SPOTIFY");
    const isAppleMusic = src.type.startsWith("APPLE_MUSIC");
    const isMusic = isSpotify || isAppleMusic;
    const audioOnly = isAudioOnly(src);
    const videoUrl = isMusic
      ? `ytsearch1:"${video.title}"`
      : `https://www.youtube.com/watch?v=${video.youtubeId}`;

    const result = await downloadVideo({
      videoUrl,
      outputDir: outDir,
      filenameTemplate: tmpl,
      audioOnly,
      cookiesFile: s.COOKIES_FILE_PATH || undefined,
      restrictFilenames: !isMusicSrc,
      onProgress: (line) => {
        try {
          const p = JSON.parse(line);
          const percent = parseFloat((p._percent_str || "0%").replace("%", "").trim());
          setProgress(video.id, {
            videoId: video.id, videoTitle: video.title, sourceName: src.name, sourceId: src.id,
            mediaType: audioOnly ? "AUDIO_ONLY" : "VIDEO_AUDIO",
            percent: isNaN(percent) ? 0 : percent,
            speed: (p._speed_str || "").trim(),
            eta: (p._eta_str || "").trim(),
            downloadedBytes: p.downloaded_bytes || 0,
            totalBytes: p.total_bytes || p.total_bytes_estimate || 0,
            stage: "downloading",
            startedAt: 0,
          });
        } catch {}
      },
    });

    const artworkPath = isMusicSrc
      ? await saveArtwork(video.thumbnailUrl, outDir, path.parse(result.filePath).name)
      : null;

    await prisma.video.update({
      where: { id: video.id },
      data: {
        status: "DOWNLOADED",
        filePath: result.filePath,
        fileSizeBytes: result.fileSizeBytes,
        artworkPath: artworkPath ?? video.artworkPath,
        errorMessage: null,
      },
    });

    sendToTelegram(
      {
        id: video.id,
        title: video.title,
        filePath: result.filePath,
        sourceName: src.name,
        sourceUrl: src.url,
        mediaType: audioOnly ? "AUDIO_ONLY" : "VIDEO_AUDIO",
      },
      s
    );
  } catch (err: any) {
    clearProgress(video.id);
    await prisma.video.update({
      where: { id: video.id },
      data: { status: "FAILED", errorMessage: String(err?.message ?? err) },
    });
  }
}

function isAudioOnly(src: Source): boolean {
  return src.type.startsWith("SPOTIFY") || src.type.startsWith("APPLE_MUSIC") || src.mediaType === "AUDIO_ONLY";
}

export async function redownloadVideo(
  videoId: string,
  targetMedia: "AUDIO_ONLY" | "VIDEO_AUDIO",
  opts?: { formatId?: string }
) {
  const video = await prisma.video.findUniqueOrThrow({
    where: { id: videoId },
    include: { source: true },
  });
  if (video.status !== "DOWNLOADED") {
    throw new Error("Only downloaded items can be converted");
  }
  if ((video.mediaType ?? video.source.mediaType) === targetMedia) {
    throw new Error("Item is already this media type");
  }

  const src = video.source;
  const s = await getSettings();
  const outDir = path.join(
    s.DOWNLOADS_ROOT,
    src.outputFolder || slugify(src.name, { lower: true, strict: true })
  );
  const isMusicSrc = src.type.startsWith("SPOTIFY") || src.type.startsWith("APPLE_MUSIC");
  const tmpl = isMusicSrc
    ? `${video.title} [%(id)s].%(ext)s`
    : src.filenameTemplate || s.DEFAULT_FILENAME_TEMPLATE;

  await prisma.video.update({ where: { id: video.id }, data: { status: "DOWNLOADING" } });

  setProgress(video.id, {
    videoId: video.id, videoTitle: video.title, sourceName: src.name, sourceId: src.id,
    mediaType: targetMedia, percent: 0, speed: "", eta: "",
    downloadedBytes: 0, totalBytes: 0, stage: "downloading", startedAt: Date.now(),
  });

  let succeeded = false;
  try {
    const isSpotify = src.type.startsWith("SPOTIFY");
    const isAppleMusic = src.type.startsWith("APPLE_MUSIC");
    const isMusic = isSpotify || isAppleMusic;
    const videoUrl = isMusic
      ? `ytsearch1:"${video.title}"`
      : `https://www.youtube.com/watch?v=${video.youtubeId}`;

    const result = await downloadVideo({
      videoUrl,
      outputDir: outDir,
      filenameTemplate: tmpl,
      audioOnly: targetMedia === "AUDIO_ONLY",
      formatSelector: opts?.formatId,
      cookiesFile: s.COOKIES_FILE_PATH || undefined,
      restrictFilenames: !isMusicSrc,
      onProgress: (line) => {
        try {
          const p = JSON.parse(line);
          const percent = parseFloat((p._percent_str || "0%").replace("%", "").trim());
          setProgress(video.id, {
            videoId: video.id, videoTitle: video.title, sourceName: src.name, sourceId: src.id,
            mediaType: targetMedia,
            percent: isNaN(percent) ? 0 : percent,
            speed: (p._speed_str || "").trim(),
            eta: (p._eta_str || "").trim(),
            downloadedBytes: p.downloaded_bytes || 0,
            totalBytes: p.total_bytes || p.total_bytes_estimate || 0,
            stage: "downloading",
            startedAt: 0,
          });
        } catch {}
      },
    });
    succeeded = true;

    if (result.filePath !== video.filePath && video.filePath) {
      try { fs.unlinkSync(video.filePath); } catch {}
    }

    const artworkPath = isMusicSrc
      ? await saveArtwork(video.thumbnailUrl, outDir, path.parse(result.filePath).name)
      : null;

    await prisma.video.update({
      where: { id: video.id },
      data: {
        status: "DOWNLOADED",
        mediaType: targetMedia,
        filePath: result.filePath,
        fileSizeBytes: result.fileSizeBytes,
        artworkPath: artworkPath ?? video.artworkPath,
        telegramFileId: null,
        errorMessage: null,
      },
    });
  } catch (err: any) {
    await prisma.video.update({
      where: { id: video.id },
      data: { status: "DOWNLOADED", errorMessage: String(err?.message ?? err) },
    });
    throw err;
  } finally {
    if (succeeded) {
      markDone(video.id, {
        videoId: video.id, videoTitle: video.title, sourceName: src.name, sourceId: src.id,
        mediaType: targetMedia, percent: 100, speed: "", eta: "",
        downloadedBytes: 0, totalBytes: 0, stage: "done", startedAt: 0,
      });
    } else {
      clearProgress(video.id);
    }
  }
}

export async function syncAllDueSources() {
  const now = new Date();
  const sources = await prisma.source.findMany({ where: { enabled: true } });

  for (const source of sources) {
    const dueAt = source.lastCheckedAt
      ? new Date(source.lastCheckedAt.getTime() + source.checkIntervalMins * 60_000)
      : now;
    if (dueAt <= now) {
      try {
        await syncSource(source);
      } catch {
        // error already recorded on the source row; keep looping
      }
    }
  }
}
