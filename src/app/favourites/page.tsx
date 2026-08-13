import Link from "next/link";
import { prisma } from "@/lib/prisma";
import VideoCard from "@/components/VideoCard";
import type { PlayerTrack } from "@/components/PlayerProvider";
import { ArrowLeft, Heart } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function FavouritesPage() {
  const videos = await prisma.video.findMany({
    where: { isFavorite: true },
    include: { source: { select: { name: true, mediaType: true } } },
    orderBy: { updatedAt: "desc" },
  });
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
          Your collection
        </p>
        <h1 className="page-title flex items-center gap-3">
          <Heart size={22} className="text-err fill-err" />
          Favourites
          <span className="text-gray-600 text-lg font-normal">({videos.length})</span>
        </h1>
        <p className="page-sub">
          Everything you saved with the heart — tapped on any card in the library.
        </p>
      </header>

      {videos.length === 0 ? (
        <div className="card border-dashed flex flex-col items-center justify-center py-16 text-center">
          <div className="w-12 h-12 rounded-2xl bg-base-raised border border-base-border flex items-center justify-center mb-3">
            <Heart size={20} className="text-gray-600" />
          </div>
          <p className="text-sm text-gray-400">
            No favourites yet. Open the library and tap the heart on any track.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {videos.map((v) => (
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
