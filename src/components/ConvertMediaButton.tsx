"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Music2,
  Film,
  Loader2,
  CircleAlert,
  ChevronDown,
  MonitorPlay,
  AudioLines,
  HardDrive,
} from "lucide-react";
import { formatBytes } from "@/lib/format";
import type { DownloadProgress } from "@/lib/progress";

interface FormatInfo {
  id: string;
  height: number | null;
  ext: string;
  size: number | null;
  note: string;
  hasVideo: boolean;
  hasAudio: boolean;
}

export default function ConvertMediaButton({
  videoId,
  isAudio,
}: {
  videoId: string;
  isAudio: boolean;
}) {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "converting" | "error">("idle");
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formats, setFormats] = useState<FormatInfo[] | null>(null);
  const [fetchingFormats, setFetchingFormats] = useState(false);
  const [formatsError, setFormatsError] = useState<string | null>(null);

  useEffect(() => {
    if (state !== "converting") return;
    const poll = async () => {
      try {
        const res = await fetch("/api/progress");
        const data: DownloadProgress[] = await res.json();
        setProgress(data.find((p) => p.videoId === videoId) ?? null);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, [state, videoId]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  async function openMenu() {
    setOpen((o) => !o);
    if (open || formats !== null || fetchingFormats) return;
    if (isAudio) return; // audio target always converts to best mp3
    setFetchingFormats(true);
    setFormatsError(null);
    try {
      const res = await fetch(`/api/videos/${videoId}/formats`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to list formats");
      setFormats(body.formats ?? []);
    } catch (err: any) {
      setFormatsError(String(err?.message ?? err));
    } finally {
      setFetchingFormats(false);
    }
  }

  async function convert(formatId?: string) {
    setOpen(false);
    setState("converting");
    setError(null);
    try {
      const res = await fetch(`/api/videos/${videoId}/redownload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaType: isAudio ? "VIDEO_AUDIO" : "AUDIO_ONLY",
          ...(formatId ? { formatId } : {}),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState("error");
        setError(body.error || "Conversion failed");
      } else {
        setState("idle");
        router.refresh();
      }
    } catch {
      setState("error");
      setError("Request failed");
    }
  }

  const targetVideo = !isAudio;
  const Icon = isAudio ? Film : Music2;
  const label = isAudio ? "Download video" : "Download audio";

  return (
    <div className="flex flex-col gap-1.5" ref={menuRef}>
      <div className="relative">
        <button
          onClick={openMenu}
          disabled={state === "converting"}
          className="btn-secondary text-xs h-9 w-fit"
          title={isAudio ? "Download this item as video" : "Download this item as audio (mp3)"}
        >
          {state === "converting" ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Icon size={14} className="text-accent" />
          )}
          {state === "converting"
            ? `${progress?.stage === "compressing" ? "Converting…" : `${(progress?.percent ?? 0).toFixed(0)}%`}`
            : label}
          {state !== "converting" && <ChevronDown size={12} className="text-gray-500" />}
        </button>

        {open && (
          <div className="absolute z-30 mt-2 w-80 card p-1.5 animate-fade-up max-h-[420px] overflow-y-auto">
            {targetVideo ? (
              <>
                {fetchingFormats && (
                  <div className="flex items-center gap-2 px-3 py-3 text-xs text-gray-500">
                    <Loader2 size={13} className="animate-spin text-accent" /> Fetching available sizes…
                  </div>
                )}
                {formatsError && (
                  <div className="px-3 py-3 text-xs text-red-400">{formatsError}</div>
                )}
                {formats && (
                  <>
                    <p className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider text-gray-600">
                      Download as video — pick a size
                    </p>
                    <button
                      onClick={() => convert()}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-base-raised transition-colors"
                    >
                      <MonitorPlay size={13} className="text-accent shrink-0" />
                      <span className="flex-1 min-w-0">
                        <span className="block text-xs font-medium text-gray-200">Best quality</span>
                        <span className="block text-[10px] text-gray-600">video + audio (auto merge)</span>
                      </span>
                    </button>
                    <div className="my-1 border-t border-base-border" />
                    {formats.filter((f) => f.hasVideo).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => convert(f.id)}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-base-raised transition-colors"
                        title={`${f.note || `${f.height}p`} · ${f.ext} · ${f.size ? formatBytes(f.size) : "size unknown"}`}
                      >
                        <MonitorPlay size={13} className="text-gray-500 shrink-0" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs text-gray-200 truncate">
                            {f.height ? `${f.height}p` : (f.note || f.id)}
                            <span className="text-gray-600 ml-1.5">· {f.ext}</span>
                          </span>
                        </span>
                        <span className="text-[11px] text-gray-500 tabular-nums shrink-0">
                          {f.size ? formatBytes(f.size) : "—"}
                        </span>
                      </button>
                    ))}
                    {formats.filter((f) => f.hasVideo).length === 0 && (
                      <div className="flex items-center gap-2 px-3 py-3 text-xs text-gray-500">
                        <HardDrive size={13} /> No video formats listed
                      </div>
                    )}
                  </>
                )}
              </>
            ) : (
              <button
                onClick={() => convert()}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left hover:bg-base-raised transition-colors"
              >
                <AudioLines size={13} className="text-accent shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-medium text-gray-200">Best audio (mp3)</span>
                  <span className="block text-[10px] text-gray-600">extract from the video file</span>
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {state === "converting" && progress && (
        <span className="text-[11px] text-gray-500 tabular-nums">
          {progress.speed ? `${progress.speed} · ` : ""}ETA {progress.eta || "…"}
        </span>
      )}
      {state === "error" && (
        <span className="inline-flex items-center gap-1.5 text-xs text-red-400">
          <CircleAlert size={13} /> {error}
        </span>
      )}
    </div>
  );
}