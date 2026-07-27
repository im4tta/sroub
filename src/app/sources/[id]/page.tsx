import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import SourceActions from "@/components/SourceActions";

export const dynamic = "force-dynamic";

const STATUS_COLORS: Record<string, string> = {
  DOWNLOADED: "border-green-700 text-green-500",
  PENDING: "border-gray-600 text-gray-400",
  DOWNLOADING: "border-accent text-accent",
  FAILED: "border-red-700 text-red-500",
  SKIPPED: "border-gray-700 text-gray-600",
};

export default async function SourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const source = await prisma.source.findUnique({
    where: { id },
    include: { videos: { orderBy: { publishedAt: "desc" } } },
  });
  if (!source) notFound();

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{source.name}</h1>
          <p className="text-gray-500 text-sm mt-1 break-all">{source.url}</p>
          {source.lastCheckedAt && (
            <p className="text-xs text-gray-600 mt-1">
              Last checked {new Date(source.lastCheckedAt).toLocaleString()}
            </p>
          )}
          {source.lastError && (
            <p className="text-xs text-red-500 mt-1">{source.lastError}</p>
          )}
        </div>
        <SourceActions sourceId={source.id} enabled={source.enabled} />
      </div>

      <div className="card">
        <h2 className="font-medium mb-4">Videos ({source.videos.length})</h2>
        <ul className="flex flex-col divide-y divide-base-border">
          {source.videos.map((v) => (
            <li key={v.id} className="py-3 flex items-center justify-between text-sm gap-4">
              <span className="truncate flex-1">{v.title}</span>
              <span
                className={`badge shrink-0 ${STATUS_COLORS[v.status] || ""}`}
              >
                {v.status.toLowerCase()}
              </span>
            </li>
          ))}
          {source.videos.length === 0 && (
            <p className="text-sm text-gray-500 py-2">
              No videos found yet — run a manual check or wait for the schedule.
            </p>
          )}
        </ul>
      </div>
    </div>
  );
}
