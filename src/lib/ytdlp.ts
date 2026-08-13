import YTDlpWrap from "yt-dlp-wrap";
import path from "node:path";
import fs from "node:fs";

const YT_DLP_PATH = process.env.YT_DLP_PATH || "yt-dlp";
const FFMPEG_LOCATION =
  process.env.FFMPEG_LOCATION ||
  "C:\\Users\\cnoca\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-9.0-full_build\\bin";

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

export interface FormatInfo {
  id: string;
  height: number | null;
  ext: string;
  size: number | null; // bytes (filesize or filesize_approx)
  note: string; // e.g. "1080p", "Audio only", "2160p60"
  hasVideo: boolean;
  hasAudio: boolean;
}

/**
 * Lists downloadable formats + sizes for a video URL (--dump-single-json).
 * Used by the "Download as…" quality picker.
 */
export async function listFormats(videoUrl: string, cookiesFile?: string): Promise<FormatInfo[]> {
  const args = [
    videoUrl,
    "--dump-single-json",
    "--skip-download",
    "--no-playlist",
    "--no-warnings",
    "--no-progress",
  ];
  if (cookiesFile && fs.existsSync(cookiesFile)) {
    args.push("--cookies", cookiesFile);
  }

  const raw = await ytdlp().execPromise(args);
  const parsed = JSON.parse(raw);
  const formats: any[] = parsed.formats ?? [];
  if (parsed.format_id && !formats.length) formats.push(parsed);

  return formats
    .filter((f: any) => f.format_id && (f.url || f.manifest_url))
    .map((f: any) => ({
      id: String(f.format_id),
      height: f.height ?? null,
      ext: f.ext || "",
      size: f.filesize ?? f.filesize_approx ?? null,
      note: f.format_note || (f.height ? `${f.height}p` : f.acodec && !f.vcodec ? "Audio only" : ""),
      hasVideo: !!f.vcodec && f.vcodec !== "none",
      hasAudio: !!f.acodec && f.acodec !== "none",
    }))
    .sort((a, b) => (b.height ?? -1) - (a.height ?? -1));
}

export interface DownloadOptions {
  videoUrl: string;
  outputDir: string;
  filenameTemplate: string;
  audioOnly: boolean;
  formatSelector?: string;
  restrictFilenames?: boolean;
  cookiesFile?: string;
  onProgress?: (line: string) => void;
}

export interface DownloadResult {
  filePath: string;
  fileSizeBytes: number;
}

function parseSize(s: string): number {
  const m = s.match(/^([\d.]+)\s*([KMG]?)(i?B)?$/i);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  const mult =
    m[2].toUpperCase() === "K" ? 1024 : m[2].toUpperCase() === "M" ? 1048576 : m[2].toUpperCase() === "G" ? 1073741824 : 1;
  return Math.round(n * mult);
}

/**
 * Downloads a single video with yt-dlp, resolving the final file path via
 * --print after_move:filepath so we know exactly what was written to disk.
 * Progress is parsed directly from both stdout and stderr ("[download] …% of …"
 * lines) — yt-dlp-wrap's own events don't fire reliably for this shape.
 */
export async function downloadVideo(opts: DownloadOptions): Promise<DownloadResult> {
  fs.mkdirSync(opts.outputDir, { recursive: true });

  const outputTemplate = path.join(opts.outputDir, opts.filenameTemplate);
  const pathFile = path.join(
    process.env.TMPDIR || "C:\\Users\\cnoca\\AppData\\Local\\Temp",
    `sroub-final-path-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`
  );
  const args = [
    opts.videoUrl,
    "-o",
    outputTemplate,
    "--newline",
    "--no-warnings",
    "--no-playlist",
    "--print-to-file",
    "after_move:filepath",
    pathFile,
    "--merge-output-format",
    "mp4",
    "--ffmpeg-location",
    FFMPEG_LOCATION,
  ];

  if (opts.restrictFilenames !== false) args.push("--restrict-filenames");

  if (opts.audioOnly) {
    if (opts.formatSelector) args.push("-f", opts.formatSelector);
    args.push("-x", "--audio-format", "mp3");
  } else if (opts.formatSelector) {
    args.push("-f", opts.formatSelector);
  } else {
    args.push("-f", "bv*+ba/b");
  }

  if (opts.cookiesFile && fs.existsSync(opts.cookiesFile)) {
    args.push("--cookies", opts.cookiesFile);
  }

  const emitProgress = (p: Record<string, unknown>) => {
    if (opts.onProgress) opts.onProgress(JSON.stringify(p));
  };

  const progressRegex =
    /\[download\]\s+([\d.]+)%\s+of\s+([\d.]+\s?\w+)(?:\s+at\s+([\d.]+\s?\w+\/s))?(?:\s+ETA\s+([\d:]+))?/i;

  const parseLine = (line: string) => {
    if (!line.startsWith("[download]")) return;
    const m = line.match(progressRegex);
    if (!m) return;
    const pct = parseFloat(m[1]);
    const total = parseSize(m[2]);
    emitProgress({
      _percent_str: `${pct}%`,
      _speed_str: m[3] ?? "",
      _eta_str: m[4] ?? "",
      downloaded_bytes: total ? Math.round((total * pct) / 100) : 0,
      total_bytes: total,
    });
  };

  let lastPrintedPath = "";
  try {
    await new Promise<void>((resolve, reject) => {
      const proc = ytdlp().exec(args);
      proc.ytDlpProcess?.stdout?.on("data", (chunk: Buffer) => {
        chunk.toString().split(/\r|\n/g).forEach(parseLine);
      });
      proc.ytDlpProcess?.stderr?.on("data", (chunk: Buffer) => {
        chunk.toString().split(/\r|\n/g).forEach(parseLine);
      });
      proc.on("error", reject);
      proc.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`yt-dlp exited with code ${code ?? "unknown"}`));
      });
    });

    try {
      lastPrintedPath = fs.readFileSync(pathFile, "utf8").trim();
    } catch {}
  } finally {
    try {
      fs.unlinkSync(pathFile);
    } catch {}
  }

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
