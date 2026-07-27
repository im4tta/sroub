import path from "node:path";
import slugify from "slugify";
import { prisma } from "./prisma";
import { getSettings } from "./settings";
import { sendToTelegram } from "./telegram";
import { setProgress, clearProgress } from "./progress";
import {
  listSourceEntries,
  downloadVideo,
  parseUploadDate,
  isShortLike,
} from "./ytdlp";
import type { Source } from "@prisma/client";

export async function syncSource(source: Source) {
  const settings = await getSettings();
  const cookiesFile = settings.COOKIES_FILE_PATH || undefined;

  try {
    const entries = await listSourceEntries(source.url, cookiesFile);
    const titleRegex = source.titleFilterRegex
      ? new RegExp(source.titleFilterRegex, "i")
      : null;

    for (const entry of entries) {
      const existing = await prisma.video.findUnique({
        where: { sourceId_youtubeId: { sourceId: source.id, youtubeId: entry.id } },
      });
      if (existing) continue;

      const publishedAt = parseUploadDate(entry.upload_date);
      const isShort = isShortLike(entry);
      const isLive = entry.live_status === "is_live" || entry.live_status === "was_live";

      let status: "PENDING" | "SKIPPED" = "PENDING";
      if (!source.downloadShorts && isShort) status = "SKIPPED";
      if (!source.downloadLive && isLive) status = "SKIPPED";
      if (source.cutoffDate && publishedAt && publishedAt < source.cutoffDate) status = "SKIPPED";
      if (titleRegex && !titleRegex.test(entry.title)) status = "SKIPPED";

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
  if (video.status !== "PENDING") return;

  const src = source || video.source;
  const s = settings || await getSettings();

  const outDir = outputDir || path.join(
    s.DOWNLOADS_ROOT,
    src.outputFolder || slugify(src.name, { lower: true, strict: true })
  );
  const tmpl = filenameTemplate || src.filenameTemplate || s.DEFAULT_FILENAME_TEMPLATE;

  await prisma.video.update({
    where: { id: video.id },
    data: { status: "DOWNLOADING" },
  });

  setProgress(video.id, {
    videoId: video.id, videoTitle: video.title, sourceName: src.name, sourceId: src.id,
    percent: 0, speed: "", eta: "", downloadedBytes: 0, totalBytes: 0, stage: "downloading",
  });

  try {
    const result = await downloadVideo({
      videoUrl: `https://www.youtube.com/watch?v=${video.youtubeId}`,
      outputDir: outDir,
      filenameTemplate: tmpl,
      audioOnly: src.mediaType === "AUDIO_ONLY",
      cookiesFile: s.COOKIES_FILE_PATH || undefined,
      onProgress: (line) => {
        try {
          const p = JSON.parse(line);
          const percent = parseFloat((p._percent_str || "0%").replace("%", "").trim());
          setProgress(video.id, {
            videoId: video.id, videoTitle: video.title, sourceName: src.name, sourceId: src.id,
            percent: isNaN(percent) ? 0 : percent,
            speed: (p._speed_str || "").trim(),
            eta: (p._eta_str || "").trim(),
            downloadedBytes: p.downloaded_bytes || 0,
            totalBytes: p.total_bytes || p.total_bytes_estimate || 0,
            stage: "downloading",
          });
        } catch {}
      },
    });

    clearProgress(video.id);

    await prisma.video.update({
      where: { id: video.id },
      data: {
        status: "DOWNLOADED",
        filePath: result.filePath,
        fileSizeBytes: result.fileSizeBytes,
        errorMessage: null,
      },
    });

    sendToTelegram(
      { id: video.id, title: video.title, filePath: result.filePath, sourceName: src.name },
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
