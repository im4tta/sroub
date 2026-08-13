import { prisma } from "@/lib/prisma";

export type LibraryFilter = "all" | "video" | "audio";

export async function getLibraryData(filter: LibraryFilter) {
  const where =
    filter === "all"
      ? { status: "DOWNLOADED" as const }
      : {
          status: "DOWNLOADED" as const,
          OR: [
            { mediaType: filter === "audio" ? ("AUDIO_ONLY" as const) : ("VIDEO_AUDIO" as const) },
            {
              mediaType: null,
              source: {
                mediaType: filter === "audio" ? ("AUDIO_ONLY" as const) : ("VIDEO_AUDIO" as const),
              },
            },
          ],
        };

  return Promise.all([
    prisma.video.findMany({
      where,
      include: { source: { select: { name: true, id: true, mediaType: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.source.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
}
