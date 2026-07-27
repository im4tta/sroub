import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import SourceActions from "@/components/SourceActions";
import SourceVideos from "@/components/SourceVideos";

export const dynamic = "force-dynamic";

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

  const stats = [
    { label: "Total", value: source.videos.length },
    { label: "Downloaded", value: source.videos.filter((v) => v.status === "DOWNLOADED").length },
    { label: "Pending", value: source.videos.filter((v) => v.status === "PENDING").length },
    { label: "Failed", value: source.videos.filter((v) => v.status === "FAILED").length },
    { label: "Skipped", value: source.videos.filter((v) => v.status === "SKIPPED").length },
  ];

  return (
    <div className="flex flex-col gap-6">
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

      <div className="grid grid-cols-5 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="card text-center">
            <div className="text-lg font-semibold">{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      <SourceVideos sourceId={source.id} videos={source.videos} />
    </div>
  );
}
