import YTDlpWrap from "yt-dlp-wrap";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { getSetting } from "./settings";

const YT_DLP_PATH = process.env.YT_DLP_PATH || "yt-dlp";
const CACHE_TTL_MS = 10 * 60 * 1000;

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface Transcript {
  segments: TranscriptSegment[];
  text: string;
  kind: "captions" | "auto_cc" | "asr" | "none";
  is_generated: boolean;
  language?: string | null;
}

const cache = new Map<string, { data: Transcript; ts: number }>();

function cached(key: string): Transcript | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

interface Json3Event {
  tStartMs?: number;
  dDurationMs?: number;
  aAppend?: number;
  segs?: { utf8: string }[];
}

function parseJson3(raw: string): TranscriptSegment[] {
  const data = JSON.parse(raw);
  const events: Json3Event[] = data?.events ?? [];
  const segments: TranscriptSegment[] = [];
  let cursorMs = 0;

  events.forEach((ev, i) => {
    if (!ev.segs) return;
    const text = ev.segs
      .map((s) => s.utf8 ?? "")
      .join("")
      .replace(/\s+/g, " ")
      .trim();
    if (!text) return;

    if (ev.tStartMs != null) cursorMs = ev.tStartMs;
    const start = cursorMs / 1000;
    const next = events[i + 1];
    const end =
      next?.tStartMs != null
        ? next.tStartMs / 1000
        : start + (ev.dDurationMs ?? 4000) / 1000;
    cursorMs += ev.dDurationMs ?? (next?.tStartMs != null ? 0 : 4000);

    segments.push({ start, end, text });
  });

  return segments;
}

function langRank(filename: string): number {
  if (/\bkm\b/.test(filename)) return 0;
  if (/\ben\b/.test(filename)) return 1;
  return 2;
}

async function fetchYtCaptions(videoId: string): Promise<Transcript | null> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sroub-subs-"));
  try {
    const wrap = new YTDlpWrap(YT_DLP_PATH);
    await wrap.execPromise([
      `https://www.youtube.com/watch?v=${videoId}`,
      "--skip-download",
      "--write-subs",
      "--write-auto-subs",
      "--sub-langs",
      "km.*,en.*",
      "--sub-format",
      "json3",
      "--no-playlist",
      "--no-warnings",
      "--ignore-errors",
      "-o",
      path.join(tmp, "%(id)s"),
    ]);

    const files = fs
      .readdirSync(tmp)
      .filter((f) => f.endsWith(".json3"))
      .sort((a, b) => {
        const aManual = a.includes(".asr.") ? 1 : 0;
        const bManual = b.includes(".asr.") ? 1 : 0;
        return aManual - bManual || langRank(a) - langRank(b);
      });

    if (files.length === 0) return null;

    const file = files[0];
    const segments = parseJson3(fs.readFileSync(path.join(tmp, file), "utf8"));
    if (segments.length === 0) return null;

    const isGenerated = file.includes(".asr.");
    return {
      segments,
      text: segments.map((s) => s.text).join(" "),
      kind: isGenerated ? "auto_cc" : "captions",
      is_generated: isGenerated,
      language: file.match(/\.([a-z]{2})(?:-[A-Za-z]+)?\.asr?\.json3$/)?.[1] ?? null,
    };
  } catch {
    return null;
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
}

async function speechlabAsr(videoId: string): Promise<Transcript | null> {
  const base = (await getSetting("SPEECHLAB_URL") || "").trim();
  if (!base) return null;

  try {
    const res = await fetch(`${base.replace(/\/+$/, "")}/api/youtube/transcript`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: `https://www.youtube.com/watch?v=${videoId}`,
        timestamps: true,
      }),
      signal: AbortSignal.timeout(300_000),
    });
    if (!res.ok) return null;
    const data = await res.json();

    const segments: TranscriptSegment[] = Array.isArray(data?.segments)
      ? data.segments
          .map((s: any) => ({
            start: Number(s?.start ?? 0),
            end: Number(s?.end ?? 0),
            text: String(s?.text ?? "").trim(),
          }))
          .filter((s: TranscriptSegment) => s.text)
      : [];

    if (segments.length === 0) return null;
    return {
      segments,
      text: segments.map((s) => s.text).join(" "),
      kind: data?.kind === "asr" ? "asr" : "auto_cc",
      is_generated: true,
      language: data?.language ?? data?.language_name ?? null,
    };
  } catch {
    return null;
  }
}

export async function getTranscript(
  videoId: string,
  forceAsr = false
): Promise<Transcript> {
  if (!forceAsr) {
    const key = `${videoId}:captions`;
    const hit = cached(key);
    if (hit) return hit;

    const captions = await fetchYtCaptions(videoId);
    if (captions) {
      cache.set(key, { data: captions, ts: Date.now() });
      return captions;
    }
  }

  const key = `${videoId}:asr`;
  const hit = cached(key);
  if (hit) return hit;

  const asr = await speechlabAsr(videoId);
  if (asr) {
    cache.set(key, { data: asr, ts: Date.now() });
    return asr;
  }

  return {
    segments: [],
    text: "",
    kind: "none",
    is_generated: false,
    language: null,
  };
}