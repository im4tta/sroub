"use client";

import { useState, useMemo } from "react";
import { formatBytes, formatDuration, formatDate } from "@/lib/format";
import { Search, Film, Music2, SlidersHorizontal } from "lucide-react";
import VideoCard from "./VideoCard";
import type { CardVideo } from "./VideoCard";
import type { PlayerTrack } from "@/components/PlayerProvider";

interface Video extends CardVideo {
  source: { name: string; id: string; mediaType: string };
}

export default function VideoLibrary({
  media = "all",
  videos,
  sources,
}: {
  media?: "all" | "video" | "audio";
  videos: Video[];
  sources: { id: string; name: string }[];
}) {
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");

  const isAudio = media === "audio";
  const Icon = isAudio ? Music2 : Film;

  const filtered = useMemo(() => {
    return videos.filter((v) => {
      const itemAudio = (v.mediaType ?? v.source.mediaType) === "AUDIO_ONLY";
      if (media !== "all" && itemAudio !== isAudio) return false;
      if (sourceFilter !== "all" && v.source.id !== sourceFilter) return false;
      if (search && !v.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [videos, search, sourceFilter, media, isAudio]);

  const audioQueue: PlayerTrack[] = useMemo(
    () =>
      filtered
        .filter((video) => (video.mediaType ?? video.source.mediaType) === "AUDIO_ONLY")
        .map((video) => ({
          videoId: video.id,
          title: video.title,
          artworkUrl: video.thumbnailUrl,
        })),
    [filtered]
  );

  return (
    <div className="flex flex-col gap-8 animate-fade-up">
      <header>
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-accent mb-2">
          {isAudio ? "Audio" : "Video"} library
        </p>
        <h1 className="page-title flex items-center gap-3">
          {isAudio ? "Audio" : "Videos"}
          <span className="text-gray-600 text-lg font-normal">({filtered.length})</span>
        </h1>
        <p className="page-sub">
          {isAudio
            ? `mp3 files pulled from your sources — ${videos.length} archived.`
            : `Stream or download ${videos.length} archived ${videos.length === 1 ? "file" : "files"} anytime.`}
        </p>
      </header>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-600" />
          <input
            className="input pl-10"
            placeholder="Search by title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="relative">
          <SlidersHorizontal
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none"
          />
          <select
            className="input pl-9 sm:w-56"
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
      </div>

      {filtered.length === 0 ? (
        <div className="card border-dashed flex flex-col items-center justify-center py-16 text-center">
          <div className="w-12 h-12 rounded-2xl bg-base-raised border border-base-border flex items-center justify-center mb-3">
            <Icon size={20} className="text-gray-600" />
          </div>
          <p className="text-sm text-gray-400">
            {videos.length === 0
              ? isAudio
                ? "No audio archived yet. Add a Spotify source or switch a source to audio-only."
                : "No archived videos yet. Add a source and let Sroub soak them up."
              : "No items match your filters."}
          </p>
        </div>
      ) : (
        <div
          className={`grid gap-4 ${
            isAudio
              ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          }`}
        >
          {filtered.map((v) => (
            <VideoCard
              key={v.id}
              video={v}
              queue={(v.mediaType ?? v.source.mediaType) === "AUDIO_ONLY" ? audioQueue : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
