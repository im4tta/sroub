"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { statusBadgeClass, formatBytes, formatDuration } from "@/lib/format";
import type { DownloadProgress } from "@/lib/progress";
import {
  Download,
  RotateCcw,
  CheckSquare,
  Square,
  Cloud,
  Loader2,
  Wifi,
  Gauge,
  Hourglass,
  Music,
  Film,
  Send,
  CircleAlert,
} from "lucide-react";

interface Video {
  id: string;
  title: string;
  status: string;
  youtubeId: string;
  thumbnailUrl: string | null;
  publishedAt: Date | string | null;
  durationSecs: number | null;
  fileSizeBytes: number | null;
  sourceId: string;
  telegramFileId?: string | null;
  filePath?: string | null;
  errorMessage?: string | null;
}

const STATUS_META: Record<string, { dot: string; label: string }> = {
  DOWNLOADED: { dot: "bg-ok", label: "Downloaded" },
  PENDING: { dot: "bg-warn", label: "Pending" },
  DOWNLOADING: { dot: "bg-info animate-pulse-soft", label: "Downloading" },
  FAILED: { dot: "bg-err", label: "Failed" },
  SKIPPED: { dot: "bg-gray-600", label: "Skipped" },
};

export default function SourceVideos({
  sourceId,
  mediaType,
  videos,
}: {
  sourceId: string;
  mediaType: "VIDEO_AUDIO" | "AUDIO_ONLY";
  videos: Video[];
}) {
  const router = useRouter();
  const [progress, setProgress] = useState<Map<string, DownloadProgress>>(new Map());
  const [filter, setFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState(false);
  const [pushing, setPushing] = useState<Set<string>>(new Set());
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch("/api/progress");
        const data: DownloadProgress[] = await res.json();
        const map = new Map<string, DownloadProgress>();
        for (const p of data) {
          if (p.sourceId === sourceId) map.set(p.videoId, p);
        }
        setProgress(map);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, [sourceId]);

  const filtered = filter === "all" ? videos : videos.filter((v) => v.status === filter);
  const pending = videos.filter((v) => v.status === "PENDING");
  const failed = videos.filter((v) => v.status === "FAILED");
  const selectable = [...pending, ...failed];

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === selectable.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(selectable.map((v) => v.id)));
    }
  }

  async function runDownload(ids: string[]) {
    if (ids.length === 0) return;
    setDownloading(true);
    await fetch(`/api/sources/${sourceId}/download-selected`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoIds: ids }),
    });
    setSelected(new Set());
    setDownloading(false);
    router.refresh();
  }

  async function pushToTelegram(videoIds: string[]) {
    if (videoIds.length === 0) return;
    setPushError(null);
    setPushing((prev) => new Set([...prev, ...videoIds]));
    const res = await fetch(
      videoIds.length === 1
        ? `/api/videos/${videoIds[0]}/push-telegram`
        : `/api/sources/${sourceId}/push-telegram`,
      { method: "POST" }
    );
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setPushError(body.error || "Push failed");
    } else if (body.results) {
      const failed = body.results.filter((r: any) => !r.ok);
      if (failed.length > 0) setPushError(`${failed.length} of ${body.results.length} failed`);
    }
    setPushing((prev) => {
      const next = new Set(prev);
      videoIds.forEach((id) => next.delete(id));
      return next;
    });
    router.refresh();
  }

  const unpushed = videos.filter((v) => v.status === "DOWNLOADED" && !v.telegramFileId && v.filePath);
  const isPushing = pushing.size > 0;

  const isAudio = mediaType === "AUDIO_ONLY";
  const label = isAudio ? "Audio" : "Videos";
  const noun = isAudio ? "music" : "video";

  return (
    <section className="card p-0 overflow-hidden">
      <div className="px-5 py-4 border-b border-base-border flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title flex items-center gap-2">
          {isAudio ? <Music size={15} className="text-accent" /> : <Film size={15} className="text-accent" />}
          {label}
          <span className="text-gray-600 text-xs font-normal">({videos.length})</span>
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {unpushed.length > 0 && (
            <button
              onClick={() => pushToTelegram(unpushed.map((v) => v.id))}
              disabled={isPushing}
              className="btn-secondary text-xs h-9 text-info hover:border-info/50"
              title={`Send ${unpushed.length} downloaded ${label.toLowerCase()} file(s) to Telegram`}
            >
              {isPushing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Push to Telegram ({unpushed.length})
            </button>
          )}
          {(pending.length > 0 || failed.length > 0) && (
            <>
              <button
                onClick={() => runDownload(Array.from(selected))}
                disabled={selected.size === 0 || downloading}
                className="btn-primary text-xs h-9"
              >
                {downloading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                Download ({selected.size})
              </button>
              {selectable.length > 0 && (
                <button onClick={toggleAll} className="btn-secondary text-xs h-9">
                  {selected.size === selectable.length ? (
                    <CheckSquare size={14} />
                  ) : (
                    <Square size={14} />
                  )}
                  {selected.size === selectable.length ? "Deselect" : `Select all (${selectable.length})`}
                </button>
              )}
              {failed.length > 0 && (
                <button
                  onClick={() => runDownload(failed.map((v) => v.id))}
                  disabled={downloading}
                  className="btn-secondary text-xs h-9 text-err hover:border-err/50"
                >
                  <RotateCcw size={14} />
                  Retry ({failed.length})
                </button>
              )}
            </>
          )}
          <select
            className="input w-auto text-xs h-9 py-0"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="DOWNLOADED">Downloaded</option>
            <option value="PENDING">Pending</option>
            <option value="DOWNLOADING">Downloading</option>
            <option value="FAILED">Failed</option>
            <option value="SKIPPED">Skipped</option>
          </select>
        </div>
      </div>

      {pushError && (
        <div className="mx-5 mt-4 px-4 py-3 bg-err-soft border border-err/20 rounded-xl text-xs text-red-400 flex items-center gap-2.5">
          <CircleAlert size={14} className="shrink-0" />
          {pushError}
        </div>
      )}

      {pending.length > 0 && filter === "all" && (
        <div className="mx-5 mt-4 px-4 py-3 bg-warn-soft border border-warn/20 rounded-xl text-xs text-warn flex items-center gap-2.5">
          <Hourglass size={14} className="shrink-0" />
          <span>
            <strong>{pending.length}</strong> new {pending.length === 1 ? noun : `${noun}s`} waiting.
            Select and download, or enable auto-download.
          </span>
        </div>
      )}

      <div className="flex flex-col divide-y divide-base-border">
        {filtered.map((v) => {
          const p = progress.get(v.id);
          const meta = STATUS_META[v.status] || STATUS_META.SKIPPED;
          const stage = p?.stage;

          return (
            <div
              key={v.id}
              className="py-3.5 px-5 flex items-center gap-4 text-sm hover:bg-base-raised/40 transition-colors"
            >
              {(v.status === "PENDING" || v.status === "FAILED") && (
                <input
                  type="checkbox"
                  checked={selected.has(v.id)}
                  onChange={() => toggleSelect(v.id)}
                  className="shrink-0 w-4 h-4 accent-accent cursor-pointer"
                />
              )}
              {v.thumbnailUrl ? (
                <img
                  src={v.thumbnailUrl}
                  alt=""
                  className="w-24 h-14 object-cover rounded-lg shrink-0 bg-base-bg border border-base-border"
                  loading="lazy"
                />
              ) : (
                <div className="w-24 h-14 rounded-lg shrink-0 bg-gradient-to-br from-base-raised to-base-bg border border-base-border flex items-center justify-center">
                  <Music size={16} className="text-gray-700" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                {v.status === "DOWNLOADED" ? (
                  <Link
                    href={`/${isAudio ? "audio" : "video"}/${v.id}`}
                    className="font-medium truncate hover:text-accent transition-colors block"
                  >
                    {v.title}
                  </Link>
                ) : (
                  <div className="font-medium truncate">{v.title}</div>
                )}
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500 mt-1">
                  {v.durationSecs != null && <span>{formatDuration(v.durationSecs)}</span>}
                  {v.fileSizeBytes != null && <span>{formatBytes(v.fileSizeBytes)}</span>}
                  {v.telegramFileId && (
                    <span className="inline-flex items-center gap-1 text-info">
                      <Cloud size={11} /> Telegram
                    </span>
                  )}
                  {stage && (
                    <span className="inline-flex items-center gap-1 text-accent">
                      {stage === "downloading" ? (
                        <>
                          <Gauge size={11} /> {p?.percent.toFixed(1)}%
                        </>
                      ) : stage === "compressing" ? (
                        "Compressing…"
                      ) : (
                        "Uploading…"
                      )}
                    </span>
                  )}
                  {v.status === "DOWNLOADING" && !stage && (
                    <span className="inline-flex items-center gap-1 text-info animate-pulse-soft">
                      <Loader2 size={11} className="animate-spin" /> starting…
                    </span>
                  )}
                </div>
                {stage === "downloading" && (
                  <div className="w-full h-1.5 bg-base-bg rounded-full mt-2 overflow-hidden relative">
                    <div
                      className="h-full bg-gradient-to-r from-accent/70 to-accent rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(p!.percent, 100)}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4 shrink-0">
                {v.status === "DOWNLOADED" && !v.telegramFileId && v.filePath && (
                  <button
                    onClick={() => pushToTelegram([v.id])}
                    disabled={pushing.has(v.id) || isPushing}
                    className="p-2 rounded-lg text-info hover:bg-info-soft border border-transparent hover:border-info/30 transition-all"
                    title="Push to Telegram"
                  >
                    {pushing.has(v.id) ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                  </button>
                )}
                {stage === "downloading" && p && (
                  <div className="hidden lg:flex flex-col items-end text-[11px] text-gray-500">
                    {p.speed && (
                      <span className="inline-flex items-center gap-1">
                        <Wifi size={10} /> {p.speed}
                      </span>
                    )}
                    {p.eta && <span>ETA {p.eta}</span>}
                  </div>
                )}
                <span
                  className={`badge ${statusBadgeClass(v.status)}`}
                  title={v.status === "FAILED" ? v.errorMessage || undefined : undefined}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                  {meta.label}
                </span>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-sm text-gray-500 py-10 text-center">
            No {label.toLowerCase()} match this filter.
          </p>
        )}
      </div>
    </section>
  );
}
