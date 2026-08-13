import { prisma } from "@/lib/prisma";
import Link from "next/link";
import ActiveDownloads from "@/components/ActiveDownloads";
import LiveStats from "@/components/LiveStats";
import VideoCard from "@/components/VideoCard";
import type { PlayerTrack } from "@/components/PlayerProvider";
import { getAllProgress } from "@/lib/progress";
import { ArrowRight, Film, History } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [
    sourceCount,
    downloadedCount,
    pendingCount,
    failedCount,
    recentVideos,
    recentlyPlayed,
  ] = await Promise.all([
    prisma.source.count(),
    prisma.video.count({ where: { status: "DOWNLOADED" } }),
    prisma.video.count({ where: { status: { in: ["PENDING", "DOWNLOADING"] } } }),
    prisma.video.count({ where: { status: "FAILED" } }),
    prisma.video.findMany({
      where: { status: "DOWNLOADED" },
      orderBy: { updatedAt: "desc" },
      take: 8,
      include: { source: { select: { name: true, id: true, mediaType: true } } },
    }),
    prisma.video.findMany({
      where: { status: "DOWNLOADED", lastPlayedAt: { not: null } },
      orderBy: { lastPlayedAt: "desc" },
      take: 8,
      include: { source: { select: { name: true, id: true, mediaType: true } } },
    }),
  ]);

  const hasLiveProgress = getAllProgress().length > 0;
  const recentlyPlayedQueue: PlayerTrack[] = recentlyPlayed
    .filter((video) => (video.mediaType ?? video.source.mediaType) === "AUDIO_ONLY")
    .map((video) => ({
      videoId: video.id,
      title: video.title,
      artworkUrl: video.thumbnailUrl,
    }));
  const recentDownloadsQueue: PlayerTrack[] = recentVideos
    .filter((video) => (video.mediaType ?? video.source.mediaType) === "AUDIO_ONLY")
    .map((video) => ({
      videoId: video.id,
      title: video.title,
      artworkUrl: video.thumbnailUrl,
    }));

  return (
    <div className="flex flex-col gap-8 animate-fade-up">
      <header>
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-accent mb-2">Archive</p>
        <h1 className="page-title">Dashboard</h1>
        <p className="page-sub">ស្រូបយកវីដេអូ — quietly soaking up new content from your sources.</p>
      </header>

      <LiveStats
        initial={{ sources: sourceCount, downloaded: downloadedCount, pending: pendingCount, failed: failedCount }}
      />

      {hasLiveProgress && <ActiveDownloads />}

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title flex items-center gap-2">
            <History size={15} className="text-accent" />
            Recently played
            {recentlyPlayed.length > 0 && (
              <span className="text-gray-600 text-xs font-normal">({recentlyPlayed.length})</span>
            )}
          </h2>
          <Link
            href="/videos"
            className="text-xs text-accent hover:text-accent-hover inline-flex items-center gap-1 transition-colors"
          >
            View all <ArrowRight size={13} />
          </Link>
        </div>

        {recentlyPlayed.length === 0 ? (
          <div className="card border-dashed flex flex-col items-center justify-center py-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-base-raised border border-base-border flex items-center justify-center mb-3">
              <History size={20} className="text-gray-600" />
            </div>
            <p className="text-sm text-gray-400">Nothing played yet.</p>
            <p className="text-xs text-gray-600 mt-1">
              Open a song and hit play — it will show up here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {recentlyPlayed.map((v) => (
              <VideoCard
                key={v.id}
                video={v}
                queue={(v.mediaType ?? v.source.mediaType) === "AUDIO_ONLY" ? recentlyPlayedQueue : undefined}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title flex items-center gap-2">
            <Film size={15} className="text-accent" />
            Recently downloaded
            {recentVideos.length > 0 && (
              <span className="text-gray-600 text-xs font-normal">({recentVideos.length})</span>
            )}
          </h2>
          <Link
            href="/videos"
            className="text-xs text-accent hover:text-accent-hover inline-flex items-center gap-1 transition-colors"
          >
            View all <ArrowRight size={13} />
          </Link>
        </div>

        {recentVideos.length === 0 ? (
          <div className="card border-dashed flex flex-col items-center justify-center py-14 text-center">
            <div className="w-12 h-12 rounded-2xl bg-base-raised border border-base-border flex items-center justify-center mb-3">
              <Film size={20} className="text-gray-600" />
            </div>
            <p className="text-sm text-gray-400">Nothing downloaded yet.</p>
            <p className="text-xs text-gray-600 mt-1">
              Add a source and Sroub will quietly archive everything for you.
            </p>
            <Link href="/sources" className="btn-primary mt-5">
              Add a source
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {recentVideos.map((v) => (
              <VideoCard
                key={v.id}
                video={v}
                queue={(v.mediaType ?? v.source.mediaType) === "AUDIO_ONLY" ? recentDownloadsQueue : undefined}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
