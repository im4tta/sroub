import { prisma } from "@/lib/prisma";
import VideoLibrary from "@/components/VideoLibrary";

export const dynamic = "force-dynamic";

export default async function VideosPage() {
  const videos = await prisma.video.findMany({
    where: { status: "DOWNLOADED" },
    include: { source: { select: { name: true, id: true } } },
    orderBy: { updatedAt: "desc" },
  });

  const sources = await prisma.source.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return <VideoLibrary videos={videos} sources={sources} />;
}
