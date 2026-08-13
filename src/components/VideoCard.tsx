"use client";

import { useState } from "react";
import Link from "next/link";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";
import { usePlayer, type PlayerTrack } from "@/components/PlayerProvider";
import { Check, Disc3, Film, Heart, ListPlus, Play, X } from "lucide-react";

export interface CardVideo {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  publishedAt: Date | string | null;
  durationSecs: number | null;
  fileSizeBytes: number | null;
  mediaType: string | null;
  isFavorite: boolean;
  source: { name: string; mediaType: string };
}

export default function VideoCard({
  video,
  queue,
  removeFromPlaylist = false,
}: {
  video: CardVideo;
  queue?: PlayerTrack[];
  removeFromPlaylist?: boolean;
}) {
  const player = usePlayer();
  const itemAudio = (video.mediaType ?? video.source.mediaType) === "AUDIO_ONLY";
  const [fav, setFav] = useState(video.isFavorite);
  const [playlisted, setPlaylisted] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState<"fav" | "play" | null>(null);

  if (removed) return null;

  const track: PlayerTrack = {
    videoId: video.id,
    title: video.title,
    artworkUrl: video.thumbnailUrl,
  };
  const detailHref = itemAudio ? `/audio/${video.id}` : `/video/${video.id}`;
  const playQueue = queue && queue.length > 0 ? queue : [track];
  const queueIndex = Math.max(
    0,
    playQueue.findIndex((item) => item.videoId === video.id)
  );

  const startAudio = () => {
    if (itemAudio) player.playQueue(playQueue, queueIndex, true);
  };

  const playFromButton = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    startAudio();
  };

  const toggleFav = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setBusy("fav");
    try {
      const res = await fetch(`/api/videos/${video.id}/favorite`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorite: !fav }),
      });
      if (res.ok) setFav((current) => !current);
    } finally {
      setBusy(null);
    }
  };

  const addToPlaylist = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setBusy("play");
    try {
      const res = await fetch("/api/playlist/quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: video.id }),
      });
      if (res.ok) {
        setPlaylisted(true);
        setTimeout(() => setPlaylisted(false), 1600);
      }
    } finally {
      setBusy(null);
    }
  };

  const removeFromQuick = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setBusy("play");
    try {
      const res = await fetch(`/api/playlist/quick?videoId=${video.id}`, { method: "DELETE" });
      if (res.ok) setRemoved(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className={`card card-hover p-0 overflow-hidden group flex flex-col ${
        itemAudio ? "" : "aspect-video"
      }`}
    >
      <div
        className={`relative overflow-hidden bg-base-bg ${
          itemAudio ? "aspect-square" : "aspect-video"
        }`}
      >
        <Link
          href={detailHref}
          onClick={itemAudio ? startAudio : undefined}
          className="block w-full h-full"
          aria-label={`Open ${video.title}`}
        >
          {video.thumbnailUrl ? (
            <img
              src={video.thumbnailUrl}
              alt=""
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-base-raised to-base-bg flex items-center justify-center">
              {itemAudio ? (
                <Disc3 size={28} className="text-gray-700 animate-spin-slow" />
              ) : (
                <Film size={24} className="text-gray-700" />
              )}
            </div>
          )}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center pointer-events-none">
            <div className="w-12 h-12 rounded-full bg-accent text-black flex items-center justify-center opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 shadow-glow">
              <Play size={20} className="ml-0.5" fill="currentColor" />
            </div>
          </div>
        </Link>

        {itemAudio && (
          <button
            type="button"
            onClick={playFromButton}
            className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-accent text-black flex items-center justify-center opacity-0 scale-75 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto focus-visible:opacity-100 focus-visible:scale-100 focus-visible:pointer-events-auto transition-all duration-300 shadow-glow"
            title="Play now"
            aria-label={`Play ${video.title}`}
          >
            <Play size={20} className="ml-0.5" fill="currentColor" />
          </button>
        )}

        <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5">
          {removeFromPlaylist ? (
            <button
              type="button"
              onClick={removeFromQuick}
              disabled={busy === "play"}
              className="w-8 h-8 rounded-lg bg-black/60 backdrop-blur flex items-center justify-center text-gray-300 hover:text-white hover:bg-black/80 transition-colors"
              title="Remove from playlist"
              aria-label="Remove from playlist"
            >
              <X size={14} />
            </button>
          ) : (
            <button
              type="button"
              onClick={addToPlaylist}
              disabled={busy === "play"}
              className={`w-8 h-8 rounded-lg backdrop-blur flex items-center justify-center transition-colors ${
                playlisted
                  ? "bg-ok/90 text-black"
                  : "bg-black/60 text-gray-300 hover:text-white hover:bg-black/80"
              }`}
              title="Add to quick playlist"
              aria-label="Add to quick playlist"
            >
              {playlisted ? <Check size={14} /> : <ListPlus size={14} />}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFav}
            disabled={busy === "fav"}
            className={`w-8 h-8 rounded-lg backdrop-blur flex items-center justify-center transition-colors ${
              fav
                ? "bg-err/90 text-white"
                : "bg-black/60 text-gray-300 hover:text-white hover:bg-black/80"
            }`}
            title={fav ? "Remove from favourites" : "Save to favourites"}
            aria-label="Save to favourites"
          >
            <Heart size={14} className={fav ? "fill-current" : ""} />
          </button>
        </div>
        {video.durationSecs != null && (
          <span className="absolute bottom-2 right-2 bg-black/80 text-[11px] font-medium px-1.5 py-0.5 rounded-md backdrop-blur">
            {formatDuration(video.durationSecs)}
          </span>
        )}
        {itemAudio && (
          <span className="absolute top-2 left-2 badge-blue text-[10px] px-1.5 py-0.5">mp3</span>
        )}
      </div>
      <Link
        href={detailHref}
        onClick={itemAudio ? startAudio : undefined}
        className="p-4 flex flex-col gap-1.5 flex-1"
      >
        <span className="text-sm font-medium truncate group-hover:text-accent transition-colors">
          {video.title}
        </span>
        <div className="flex items-center justify-between text-xs text-gray-500 mt-auto pt-1">
          <span className="truncate">{video.source.name}</span>
          <span className="flex gap-3 shrink-0 ml-3">
            {formatBytes(video.fileSizeBytes) && <span>{formatBytes(video.fileSizeBytes)}</span>}
            {formatDate(video.publishedAt) && <span>{formatDate(video.publishedAt)}</span>}
          </span>
        </div>
      </Link>
    </div>
  );
}
