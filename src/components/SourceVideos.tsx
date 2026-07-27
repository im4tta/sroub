"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DownloadProgress } from "@/lib/progress";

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
}

const STATUS_COLORS: Record<string, string> = {
  DOWNLOADED: "border-green-700 text-green-500",
  PENDING: "border-gray-600 text-gray-400",
  DOWNLOADING: "border-accent text-accent",
  FAILED: "border-red-700 text-red-500",
  SKIPPED: "border-gray-700 text-gray-600",
};

function fmtDate(d: Date | string | null): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString();
}

export default function SourceVideos({
  sourceId,
  videos,
}: {
  sourceId: string;
  videos: Video[];
}) {
  const router = useRouter();
  const [progress, setProgress] = useState<Map<string, DownloadProgress>>(new Map());
  const [filter, setFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState(false);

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

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === pending.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(pending.map((v) => v.id)));
    }
  }

  async function downloadSelected() {
    if (selected.size === 0) return;
    setDownloading(true);
    await fetch(`/api/sources/${sourceId}/download-selected`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoIds: Array.from(selected) }),
    });
    setSelected(new Set());
    setDownloading(false);
    router.refresh();
  }

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-medium">Videos ({videos.length})</h2>
        <div className="flex gap-2">
          {pending.length > 0 && (
            <>
              <button
                onClick={downloadSelected}
                disabled={selected.size === 0 || downloading}
                className="btn-primary text-sm"
              >
                {downloading ? "Downloading…" : `Download selected (${selected.size})`}
              </button>
              {pending.length > 0 && (
                <button onClick={toggleAll} className="btn-secondary text-sm">
                  {selected.size === pending.length ? "Deselect all" : `Select all (${pending.length})`}
                </button>
              )}
            </>
          )}
          <select
            className="input w-auto text-xs"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All</option>
            <option value="DOWNLOADED">Downloaded</option>
            <option value="PENDING">Pending</option>
            <option value="DOWNLOADING">Downloading</option>
            <option value="FAILED">Failed</option>
            <option value="SKIPPED">Skipped</option>
          </select>
        </div>
      </div>

      {pending.length > 0 && filter === "all" && (
        <div className="mb-4 p-3 bg-accent/10 border border-accent/30 rounded-lg text-sm">
          <span className="font-medium">{pending.length}</span> new video{pending.length > 1 ? "s" : ""} waiting for review.
          Select videos above and click "Download selected".
        </div>
      )}

      <div className="flex flex-col divide-y divide-base-border">
        {filtered.map((v) => {
          const p = progress.get(v.id);

          return (
            <div key={v.id} className="py-2 flex items-center gap-3 text-sm group">
              {v.status === "PENDING" && (
                <input
                  type="checkbox"
                  checked={selected.has(v.id)}
                  onChange={() => toggleSelect(v.id)}
                  className="shrink-0 accent-accent"
                />
              )}
              {v.thumbnailUrl && (
                <img
                  src={v.thumbnailUrl}
                  alt=""
                  className="w-20 h-12 object-cover rounded shrink-0 bg-base-bg"
                  loading="lazy"
                />
              )}
              {v.status === "DOWNLOADED" ? (
                <Link href={`/videos/${v.id}`} className="flex-1 min-w-0 hover:text-accent">
                  <div className="truncate">{v.title}</div>
                </Link>
              ) : (
                <div className="flex-1 min-w-0">
                  <div className="truncate">{v.title}</div>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex gap-3 text-xs text-gray-500 mt-1">
                  {v.durationSecs && <span>{Math.floor(v.durationSecs / 60)}m {v.durationSecs % 60}s</span>}
                  {v.publishedAt && <span>{fmtDate(v.publishedAt)}</span>}
                  {v.fileSizeBytes && <span>{(v.fileSizeBytes / 1024 / 1024).toFixed(0)} MB</span>}
                  {v.telegramFileId && <span className="text-blue-400">☁️ Telegram</span>}
                  {p && (
                    <span className="text-accent">
                      {p.stage === "compressing" ? "Compressing…" : p.stage === "uploading" ? "Uploading…" : `${p.percent.toFixed(1)}%`}
                    </span>
                  )}
                </div>
                {p && p.stage === "downloading" && (
                  <div className="w-full h-1.5 bg-base-bg rounded-full mt-1 overflow-hidden">
                    <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${Math.min(p.percent, 100)}%` }} />
                  </div>
                )}
              </div>
              <span className={`badge shrink-0 ${STATUS_COLORS[v.status] || ""}`}>
                {v.status.toLowerCase()}
              </span>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-sm text-gray-500 py-2">No videos match this filter.</p>
        )}
      </div>
    </div>
  );
}
