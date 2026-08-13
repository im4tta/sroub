"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Music, Quote, CircleAlert, FileText, FileType, FileDown } from "lucide-react";
import {
  type LyricLine,
  parseLyrics,
  toLrc,
  toSrt,
  toTxt,
  toMd,
  activeIndexFor,
  downloadText,
} from "@/lib/lrc";

export default function LyricsPanel({ videoId }: { videoId: string }) {
  const [state, setState] = useState<"loading" | "ok" | "empty" | "error">("loading");
  const [raw, setRaw] = useState("");
  const [synced, setSynced] = useState(false);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(-1);
  const [collapsed, setCollapsed] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/lyrics?videoId=${encodeURIComponent(videoId)}`);
        const data = await res.json();
        if (cancelled) return;
        if (data.lyrics) {
          setRaw(data.lyrics);
          setSynced(!!data.synced);
          setState("ok");
        } else {
          setError(data.message || data.error || "No lyrics found");
          setState("empty");
        }
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [videoId]);

  const lines = useMemo(() => (state === "ok" ? parseLyrics(raw) : []), [state, raw]);

  useEffect(() => {
    if (!synced) return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { time?: number };
      const t = detail?.time;
      if (typeof t !== "number") return;
      setCurrent(activeIndexFor(lines, t));
    };
    window.addEventListener("sroub-time", handler);
    return () => window.removeEventListener("sroub-time", handler);
  }, [synced, lines]);

  useEffect(() => {
    if (current < 0 || !synced) return;
    const box = scrollRef.current;
    const el = lineRefs.current[current];
    if (!box || !el) return;
    const target = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
    box.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }, [current, synced]);

  if (state === "loading") {
    return (
      <section className="card p-5 flex items-center gap-2 text-sm text-gray-500">
        <Loader2 size={14} className="animate-spin text-accent" /> Fetching lyrics from Apple
        Music…
      </section>
    );
  }

  if (state === "empty") {
    return (
      <section className="card p-5 flex items-center gap-2 text-sm text-gray-500">
        <Quote size={14} className="text-gray-600" /> {error}
      </section>
    );
  }

  if (state === "error") {
    return (
      <section className="card p-5 flex items-center gap-2 text-sm text-red-400">
        <CircleAlert size={14} /> Could not load lyrics.
      </section>
    );
  }

  return (
    <section className="card p-5">
      <div className="w-full flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-2 flex-1 min-w-0 text-left"
          title={collapsed ? "Expand lyrics" : "Collapse lyrics"}
        >
          <Music size={15} className="text-accent shrink-0" />
          <h2 className="section-title mb-0 flex-1">Lyrics</h2>
          {synced ? (
            <span className="badge-blue">synced</span>
          ) : (
            <span className="badge-gold">plain</span>
          )}
        </button>
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => downloadText(`lyrics-${videoId}.srt`, toSrt(lines) || "No timestamps available for SRT export.")}
            className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-base-raised transition-colors"
            title="Export as .srt (timed)"
          >
            <FileType size={13} />
          </button>
          <button
            type="button"
            onClick={() => downloadText(`lyrics-${videoId}.lrc`, toLrc(lines))}
            className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-base-raised transition-colors"
            title="Export as .lrc (timed)"
          >
            <FileText size={13} />
          </button>
          <button
            type="button"
            onClick={() => downloadText(`lyrics-${videoId}.txt`, toTxt(lines))}
            className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-base-raised transition-colors"
            title="Export as .txt (with timestamps)"
          >
            <FileDown size={13} />
          </button>
          <button
            type="button"
            onClick={() => downloadText(`lyrics-${videoId}.md`, toMd(lines))}
            className="p-1.5 rounded text-gray-500 hover:text-white hover:bg-base-raised transition-colors"
            title="Export as .md"
          >
            <FileDown size={13} />
          </button>
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="text-gray-600 text-sm hover:text-white transition-colors"
          title={collapsed ? "Expand lyrics" : "Collapse lyrics"}
        >
          {collapsed ? "▸" : "▾"}
        </button>
      </div>

      {!collapsed && (
        <div
          ref={scrollRef}
          className="mt-4 max-h-80 overflow-y-auto pr-2 pl-1 py-2 space-y-2 text-[15px] leading-relaxed scrollbar-thin"
        >
          {lines.length === 0 && (
            <p className="text-sm text-gray-500">No lyrics found on Apple Music.</p>
          )}
          {lines.map((l, i) => (
            <div
              key={i}
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              className={`transition-colors duration-200 rounded-md px-1 ${
                synced && i === current ? "text-accent font-semibold" : "text-gray-400"
              }`}
            >
              {l.text}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}