import Link from "next/link";
import { prisma } from "@/lib/prisma";
import VideoCard from "@/components/VideoCard";
import type { PlayerTrack } from "@/components/PlayerProvider";
import { ArrowLeft, ListPlus } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PlaylistPage() {
  const items = await prisma.quickPlaylistItem.findMany({
    include: { video: { include: { source: { select: { name: true, mediaType: true } } } } },
    orderBy: { addedAt: "desc" },
  });
  const videos = items.map((i) => i.video);
  const audioQueue: PlayerTrack[] = videos
    .filter((video) => (video.mediaType ?? video.source.mediaType) === "AUDIO_ONLY")
    .map((video) => ({
      videoId: video.id,
      title: video.title,
      artworkUrl: video.thumbnailUrl,
    }));

  return (
    <div className="flex flex-col gap-8 animate-fade-up">
      <Link
        href="/videos"
        className="inline-flex items-center gap-2 text-xs text-gray-500 hover:text-accent transition-colors w-fit"
      >
        <ArrowLeft size={14} />
        Back to library
      </Link>
      <header>
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-accent mb-2">
          Quick playlist
        </p>
        <h1 className="page-title flex items-center gap-3">
          <ListPlus size={22} className="text-accent" />
          My Playlist
          <span className="text-gray-600 text-lg font-normal">({videos.length})</span>
        </h1>
        <p className="page-sub">
          A scratch list for tracks you want to queue — tap the + on any card to add.
        </p>
      </header>

      {videos.length === 0 ? (
        <div className="card border-dashed flex flex-col items-center justify-center py-16 text-center">
          <div className="w-12 h-12 rounded-2xl bg-base-raised border border-base-border flex items-center justify-center mb-3">
            <ListPlus size={20} className="text-gray-600" />
          </div>
          <p className="text-sm text-gray-400">
            Playlist is empty. Use the + button on any library card to queue tracks here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {videos.map((v) => (
            <VideoCard
              key={v.id}
              video={v}
              queue={(v.mediaType ?? v.source.mediaType) === "AUDIO_ONLY" ? audioQueue : undefined}
              removeFromPlaylist
            />
          ))}
        </div>
      )}
    </div>
  );
}
