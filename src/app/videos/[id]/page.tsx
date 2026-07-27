import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import VideoPlayer from "@/components/VideoPlayer";
import Link from "next/link";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

function formatDate(d: Date | null): string {
  if (!d) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  const mb = bytes / 1024 / 1024;
  if (mb > 1000) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

export default async function VideoPage({ params }: PageProps) {
  const { id } = await params;
  const video = await prisma.video.findUnique({
    where: { id },
    include: { source: { select: { name: true, id: true } } },
  });

  if (!video || video.status !== "DOWNLOADED") notFound();

  return (
    <div className="flex flex-col gap-6">
      <Link href="/videos" className="text-sm text-accent hover:underline">
        ← Back to videos
      </Link>

      <VideoPlayer videoId={video.id} />

      <div>
        <h1 className="text-xl font-semibold">{video.title}</h1>
        <div className="flex gap-4 mt-2 text-sm text-gray-500">
          <Link href={`/sources/${video.source.id}`} className="hover:underline">
            {video.source.name}
          </Link>
          <span>{formatDate(video.publishedAt)}</span>
          <span>{formatSize(video.fileSizeBytes)}</span>
          {video.durationSecs && (
            <span>{Math.floor(video.durationSecs / 60)}m {video.durationSecs % 60}s</span>
          )}
        </div>
      </div>
    </div>
  );
}
