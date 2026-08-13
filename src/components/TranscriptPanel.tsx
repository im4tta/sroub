"use client";

import { useEffect, useRef, useState } from "react";
import {
  Captions,
  Copy,
  Check,
  Loader2,
  RefreshCw,
  AudioLines,
  CircleAlert,
  Subtitles,
  SkipBack,
  SkipForward,
} from "lucide-react";
import type { Transcript } from "@/lib/transcript";

const KIND_META: Record<string, { badge: string; label: string }> = {
  captions: { badge: "badge-green", label: "Captions" },
  auto_cc: { badge: "badge-amber", label: "Auto-CC" },
  asr: { badge: "badge-blue", label: "ASR · SpeechLab" },
};

function fmtTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function activeIndexFor(segments: { start: number }[], time: number): number {
  let lo = 0;
  let hi = segments.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (segments[mid].start <= time) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

export default function TranscriptPanel({ videoId }: { videoId: string }) {
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fetchingAsr, setFetchingAsr] = useState(false);
  const [subtitleMode, setSubtitleMode] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);

  async function fetchTranscript(forceAsr = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/videos/${videoId}/transcript${forceAsr ? "?force_asr=1" : ""}`);
      const body = await res.json();
      if (!res.ok) {
        setError(body.error || "Failed to fetch transcript");
      } else {
        setTranscript(body);
      }
    } catch {
      setError("Request failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchTranscript();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  useEffect(() => {
    if (!transcript || transcript.segments.length === 0) return;
    const handler = (e: Event) => {
      const time = Number((e as CustomEvent).detail?.time);
      if (!Number.isFinite(time)) return;
      setActiveIndex(activeIndexFor(transcript.segments, time));
    };
    window.addEventListener("sroub-time", handler);
    return () => window.removeEventListener("sroub-time", handler);
  }, [transcript]);

  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-seg="${activeIndex}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeIndex]);

  function seekTo(start: number) {
    window.dispatchEvent(new CustomEvent("sroub-seek", { detail: start }));
  }

  async function copyAll() {
    if (!transcript) return;
    try {
      await navigator.clipboard.writeText(transcript.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  async function transcribeWithAsr() {
    setFetchingAsr(true);
    await fetchTranscript(true);
    setFetchingAsr(false);
  }

  const kind = transcript?.kind && KIND_META[transcript.kind];
  const active = transcript && activeIndex >= 0 ? transcript.segments[activeIndex] : null;
  const canSubtitles = !!transcript && transcript.segments.length > 0;

  return (
    <section className="card p-0 overflow-hidden">
      <div className="px-5 py-4 border-b border-base-border flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title flex items-center gap-2">
          <Captions size={15} className="text-accent" />
          Transcript
          {kind && (
            <span className={`badge ${kind.badge} text-[10px]`}>{kind.label}</span>
          )}
        </h2>
        <div className="flex items-center gap-2">
          {canSubtitles && !loading && (
            <button
              onClick={() => setSubtitleMode((s) => !s)}
              className={`text-xs h-8 px-3 rounded-lg border transition-colors inline-flex items-center gap-1.5 ${
                subtitleMode
                  ? "bg-accent-soft border-accent/40 text-accent"
                  : "btn-secondary"
              }`}
              title="Auto-flow with playback, like subtitles"
            >
              <Subtitles size={13} />
              Subtitles
            </button>
          )}
          {transcript && transcript.text && !loading && (
            <button onClick={copyAll} className="btn-secondary text-xs h-8">
              {copied ? <Check size={13} className="text-ok" /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy text"}
            </button>
          )}
          {!loading && transcript?.kind === "none" && (
            <button onClick={transcribeWithAsr} disabled={fetchingAsr} className="btn-secondary text-xs h-8 text-info hover:border-info/50">
              {fetchingAsr ? <Loader2 size={13} className="animate-spin" /> : <AudioLines size={13} />}
              {fetchingAsr ? "Transcribing…" : "Transcribe with ASR"}
            </button>
          )}
          {!loading && error && (
            <button onClick={() => fetchTranscript()} className="btn-secondary text-xs h-8" title="Retry">
              <RefreshCw size={13} />
            </button>
          )}
        </div>
      </div>

      {subtitleMode && active && (
        <div className="px-5 py-4 border-b border-base-border bg-base-raised/60 flex items-center gap-3">
          <button
            onClick={() => seekTo(Math.max(0, (activeIndex - 1 >= 0 ? transcript!.segments[activeIndex - 1].start : 0)))}
            className="btn-secondary px-2.5 h-8 shrink-0"
            title="Previous line"
          >
            <SkipBack size={14} />
          </button>
          <p className="flex-1 text-center text-base sm:text-lg text-gray-100 leading-snug select-none">
            {active.text}
          </p>
          <button
            onClick={() => seekTo(activeIndex + 1 < transcript!.segments.length ? transcript!.segments[activeIndex + 1].start : active.start)}
            className="btn-secondary px-2.5 h-8 shrink-0"
            title="Next line"
          >
            <SkipForward size={14} />
          </button>
        </div>
      )}

      <div className="max-h-[420px] overflow-y-auto" ref={listRef}>
        {loading && (
          <div className="px-5 py-10 flex items-center justify-center gap-2.5 text-sm text-gray-500">
            <Loader2 size={15} className="animate-spin text-accent" />
            Fetching transcript…
          </div>
        )}

        {!loading && error && (
          <div className="px-5 py-10 flex flex-col items-center gap-2.5 text-center">
            <CircleAlert size={18} className="text-red-400" />
            <p className="text-sm text-red-400">{error}</p>
            <p className="text-xs text-gray-600 max-w-md">
              No captions were found and SpeechLab isn't reachable. Start the SpeechLab backend
              (speechlab-main) and set its URL in Settings to enable Whisper ASR fallback.
            </p>
          </div>
        )}

        {!loading && !error && transcript && transcript.segments.length > 0 && (
          <div className="flex flex-col divide-y divide-base-border">
            {transcript.segments.map((s, i) => (
              <button
                key={i}
                data-seg={i}
                onClick={() => seekTo(s.start)}
                className={`flex gap-4 px-5 py-2.5 text-left transition-colors group ${
                  activeIndex === i
                    ? "bg-accent-soft/40 ring-1 ring-inset ring-accent/20"
                    : "hover:bg-base-raised/40"
                }`}
                title="Jump to this moment"
              >
                <span
                  className={`text-[11px] font-medium tabular-nums w-10 shrink-0 pt-0.5 ${
                    activeIndex === i ? "text-accent" : "text-accent/80 group-hover:text-accent"
                  }`}
                >
                  {fmtTime(s.start)}
                </span>
                <span className={`text-sm ${activeIndex === i ? "text-white font-medium" : "text-gray-300"}`}>
                  {s.text}
                </span>
              </button>
            ))}
          </div>
        )}

        {!loading && !error && transcript && transcript.segments.length === 0 && (
          <div className="px-5 py-10 flex flex-col items-center gap-2.5 text-center">
            <Captions size={18} className="text-gray-600" />
            <p className="text-sm text-gray-400">No transcript available for this video.</p>
            <p className="text-xs text-gray-600 max-w-md">
              Try the ASR button above (requires the SpeechLab backend), or add captions to the
              video on YouTube.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}