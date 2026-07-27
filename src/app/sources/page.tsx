import { prisma } from "@/lib/prisma";
import Link from "next/link";
import AddSourceForm from "@/components/AddSourceForm";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const sources = await prisma.source.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { videos: true } } },
  });

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold">Sources</h1>
        <p className="text-gray-500 text-sm mt-1">
          Add a YouTube channel or playlist URL. Sroub will check it on its own schedule.
        </p>
      </div>

      <AddSourceForm />

      <div className="flex flex-col gap-3">
        {sources.length === 0 && (
          <p className="text-sm text-gray-500">No sources yet.</p>
        )}
        {sources.map((s) => (
          <Link
            key={s.id}
            href={`/sources/${s.id}`}
            className="card flex items-center justify-between hover:border-accent"
          >
            <div>
              <div className="font-medium">{s.name}</div>
              <div className="text-xs text-gray-500 mt-1">{s.url}</div>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="badge border-base-border text-gray-400">
                {s.type === "CHANNEL" ? "Channel" : "Playlist"}
              </span>
              <span className="badge border-base-border text-gray-400">
                {s._count.videos} videos
              </span>
              {!s.enabled && (
                <span className="badge border-yellow-700 text-yellow-500">paused</span>
              )}
              {s.lastError && (
                <span className="badge border-red-700 text-red-500">error</span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
