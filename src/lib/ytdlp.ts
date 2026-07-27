import YTDlpWrap from "yt-dlp-wrap";
import path from "node:path";
import fs from "node:fs";

const YT_DLP_PATH = process.env.YT_DLP_PATH || "yt-dlp";

let wrapInstance: YTDlpWrap | null = null;
function ytdlp(): YTDlpWrap {
  if (!wrapInstance) wrapInstance = new YTDlpWrap(YT_DLP_PATH);
  return wrapInstance;
}

export interface FlatEntry {
  id: string;
  title: string;
  url: string;
  duration?: number;
  upload_date?: string; // YYYYMMDD
  live_status?: string; // "is_live" | "was_live" | "not_live" | ...
  thumbnail?: string;
  webpage_url?: string;
}

/**
 * Lists videos in a channel/playlist without downloading (--flat-playlist -J).
 * This mirrors Pinchflat's "cheap metadata check" approach so we don't
 * re-download full metadata for videos we already have.
 */
export async function listSourceEntries(
  sourceUrl: string,
  cookiesFile?: string
): Promise<FlatEntry[]> {
  const args = [
    sourceUrl,
    "--flat-playlist",
    "--dump-single-json",
    "--no-warnings",
    "--ignore-errors",
  ];
  if (cookiesFile && fs.existsSync(cookiesFile)) {
    args.push("--cookies", cookiesFile);
  }

  const raw = await ytdlp().execPromise(args);
  const parsed = JSON.parse(raw);
  const entries = parsed.entries ?? [parsed];

  return entries
    .filter((e: any) => e && e.id)
    .map((e: any) => ({
      id: e.id,
      title: e.title ?? e.id,
      url: e.url ?? e.webpage_url ?? `https://www.youtube.com/watch?v=${e.id}`,
      duration: e.duration,
      upload_date: e.upload_date,
      live_status: e.live_status,
      thumbnail: e.thumbnail,
      webpage_url: e.webpage_url,
    }));
}

export interface DownloadOptions {
  videoUrl: string;
  outputDir: string;
  filenameTemplate: string;
  audioOnly: boolean;
  cookiesFile?: string;
  onProgress?: (line: string) => void;
}

export interface DownloadResult {
  filePath: string;
  fileSizeBytes: number;
}

/**
 * Downloads a single video with yt-dlp, resolving the final file path via
 * --print after_move:filepath so we know exactly what was written to disk.
 */
export async function downloadVideo(opts: DownloadOptions): Promise<DownloadResult> {
  fs.mkdirSync(opts.outputDir, { recursive: true });

  const outputTemplate = path.join(opts.outputDir, opts.filenameTemplate);
  const args = [
    opts.videoUrl,
    "-o",
    outputTemplate,
    "--no-warnings",
    "--no-playlist",
    "--print",
    "after_move:filepath",
    "--restrict-filenames",
    "--merge-output-format",
    "mp4",
  ];

  if (opts.audioOnly) {
    args.push("-x", "--audio-format", "mp3");
  } else {
    args.push("-f", "bv*+ba/b");
  }

  if (opts.cookiesFile && fs.existsSync(opts.cookiesFile)) {
    args.push("--cookies", opts.cookiesFile);
  }

  let lastPrintedPath = "";
  await new Promise<void>((resolve, reject) => {
    const proc = ytdlp().exec(args);
    proc.on("progress", (p) => {
      if (opts.onProgress) opts.onProgress(JSON.stringify(p));
    });
    proc.ytDlpProcess?.stdout?.on("data", (chunk: Buffer) => {
      const text = chunk.toString().trim();
      if (text) lastPrintedPath = text.split("\n").pop() || lastPrintedPath;
    });
    proc.on("error", reject);
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`yt-dlp exited with code ${code ?? "unknown"}`));
    });
  });

  const filePath = lastPrintedPath || outputTemplate;
  const stat = fs.existsSync(filePath) ? fs.statSync(filePath) : null;

  return {
    filePath,
    fileSizeBytes: stat?.size ?? 0,
  };
}

export function parseUploadDate(uploadDate?: string): Date | undefined {
  if (!uploadDate || uploadDate.length !== 8) return undefined;
  const y = uploadDate.slice(0, 4);
  const m = uploadDate.slice(4, 6);
  const d = uploadDate.slice(6, 8);
  return new Date(`${y}-${m}-${d}T00:00:00Z`);
}

export function isShortLike(entry: FlatEntry): boolean {
  // yt-dlp's flat-playlist doesn't reliably flag Shorts, so we use the
  // common heuristic: duration <= 60s. Good enough for filtering rules.
  return typeof entry.duration === "number" && entry.duration > 0 && entry.duration <= 60;
}
