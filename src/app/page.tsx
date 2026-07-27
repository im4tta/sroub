import { prisma } from "@/lib/prisma";
import Link from "next/link";
import ActiveDownloads from "@/components/ActiveDownloads";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [sourceCount, downloadedCount, pendingCount, failedCount, downloadingCount, recentVideos] =
    await Promise.all([
      prisma.source.count(),
      prisma.video.count({ where: { status: "DOWNLOADED" } }),
      prisma.video.count({ where: { status: { in: ["PENDING", "DOWNLOADING"] } } }),
      prisma.video.count({ where: { status: "FAILED" } }),
      prisma.video.count({ where: { status: "DOWNLOADING" } }),
      prisma.video.findMany({
        where: { status: "DOWNLOADED" },
        orderBy: { updatedAt: "desc" },
        take: 8,
        include: { source: { select: { name: true, id: true } } },
      }),
    ]);

  const stats = [
    { label: "Sources", value: sourceCount, href: "/sources" },
    { label: "Downloaded", value: downloadedCount, href: "/videos" },
    { label: "In queue", value: pendingCount, href: "/videos" },
    { label: "Failed", value: failedCount, href: "/videos" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">
          ស្រូបយកវីដេអូ — quietly soaking up new content from your sources.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="card hover:border-accent transition-colors">
            <div className="text-2xl font-semibold">{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </Link>
        ))}
      </div>

      {downloadingCount > 0 && <ActiveDownloads />}

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-medium">
            Recently downloaded
            {recentVideos.length > 0 && (
              <span className="text-gray-500 text-xs ml-2 font-normal">
                ({recentVideos.length})
              </span>
            )}
          </h2>
          <Link href="/videos" className="text-xs text-accent hover:underline">
            View all →
          </Link>
        </div>
        {recentVideos.length === 0 ? (
          <p className="text-sm text-gray-500">
            Nothing downloaded yet. Add a source to get started.
          </p>
        ) : (
          <div className="flex flex-col divide-y divide-base-border">
            {recentVideos.map((v) => (
              <Link
                key={v.id}
                href={`/videos/${v.id}`}
                className="py-3 flex justify-between text-sm hover:text-accent transition-colors"
              >
                <span className="truncate">{v.title}</span>
                <span className="text-gray-500 shrink-0 ml-4">{v.source.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
