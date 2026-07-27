import { prisma } from "@/lib/prisma";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [sourceCount, downloadedCount, pendingCount, failedCount, recentVideos] =
    await Promise.all([
      prisma.source.count(),
      prisma.video.count({ where: { status: "DOWNLOADED" } }),
      prisma.video.count({ where: { status: { in: ["PENDING", "DOWNLOADING"] } } }),
      prisma.video.count({ where: { status: "FAILED" } }),
      prisma.video.findMany({
        where: { status: "DOWNLOADED" },
        orderBy: { updatedAt: "desc" },
        take: 8,
        include: { source: { select: { name: true } } },
      }),
    ]);

  const stats = [
    { label: "Sources", value: sourceCount },
    { label: "Downloaded", value: downloadedCount },
    { label: "In queue", value: pendingCount },
    { label: "Failed", value: failedCount },
  ];

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">
          ស្រូបយកវីដេអូ — quietly soaking up new content from your sources.
        </p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <div className="text-2xl font-semibold">{s.value}</div>
            <div className="text-xs text-gray-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-medium">Recently downloaded</h2>
          <Link href="/sources" className="text-xs text-accent hover:underline">
            Manage sources →
          </Link>
        </div>
        {recentVideos.length === 0 ? (
          <p className="text-sm text-gray-500">
            Nothing downloaded yet. Add a source to get started.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-base-border">
            {recentVideos.map((v) => (
              <li key={v.id} className="py-3 flex justify-between text-sm">
                <span className="truncate">{v.title}</span>
                <span className="text-gray-500 shrink-0 ml-4">{v.source.name}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
