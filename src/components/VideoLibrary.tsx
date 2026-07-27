"use client";

import { useState, useMemo } from "react";
import Link from "next/link";

interface Video {
  id: string;
  title: string;
  youtubeId: string;
  thumbnailUrl: string | null;
  publishedAt: Date | string | null;
  durationSecs: number | null;
  fileSizeBytes: number | null;
  source: { name: string; id: string };
}

function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  const mb = bytes / 1024 / 1024;
  if (mb > 1000) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

function formatDuration(secs: number | null): string {
  if (!secs) return "";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatDate(d: Date | string | null): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function VideoLibrary({
  videos,
  sources,
}: {
  videos: Video[];
  sources: { id: string; name: string }[];
}) {
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      if (sourceFilter !== "all" && v.source.id !== sourceFilter) return false;
      if (search && !v.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [videos, search, sourceFilter]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Videos</h1>
        <p className="text-gray-500 text-sm mt-1">{videos.length} downloaded videos</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          className="input w-full sm:max-w-md"
          placeholder="Search by title…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="input w-full sm:w-auto"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="all">All sources</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-gray-500">
          {videos.length === 0
            ? "No downloaded videos yet. Add a source and wait for the scheduler to run."
            : "No videos match your filters."}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((v) => (
            <Link
              key={v.id}
              href={`/videos/${v.id}`}
              className="card flex flex-col gap-2 hover:border-accent transition-colors group"
            >
              {v.thumbnailUrl && (
                <div className="relative aspect-video -mx-5 -mt-5 mb-2 overflow-hidden rounded-t-xl bg-base-surface">
                  <img
                    src={v.thumbnailUrl}
                    alt=""
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                  {v.durationSecs && (
                    <span className="absolute bottom-1 right-1 bg-black/80 text-xs px-1.5 py-0.5 rounded">
                      {formatDuration(v.durationSecs)}
                    </span>
                  )}
                </div>
              )}
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-sm font-medium truncate">{v.title}</span>
                <span className="text-xs text-gray-500 truncate">{v.source.name}</span>
                <div className="flex gap-3 text-xs text-gray-500">
                  <span>{formatSize(v.fileSizeBytes)}</span>
                  <span>{formatDate(v.publishedAt)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
