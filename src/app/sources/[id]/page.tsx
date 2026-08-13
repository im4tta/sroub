import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import SourceActions from "@/components/SourceActions";
import SourceVideos from "@/components/SourceVideos";
import SourceSchedule from "@/components/SourceSchedule";
import { sourceTypeLabel } from "@/lib/format";
import {
  Rss,
  MonitorPlay,
  ListMusic,
  CheckCircle2,
  Hourglass,
  AlertTriangle,
  MinusCircle,
  Layers,
  Clock,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";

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

  const count = (status: string) =>
    source.videos.filter((v) => v.status === status).length;

  const stats = [
    { label: "Total", value: source.videos.length, icon: Layers, tone: "text-gray-300 border-base-border2 bg-base-raised" },
    { label: "Downloaded", value: count("DOWNLOADED"), icon: CheckCircle2, tone: "text-ok border-ok/20 bg-ok-soft" },
    { label: "Pending", value: count("PENDING"), icon: Hourglass, tone: "text-info border-info/20 bg-info-soft" },
    { label: "Failed", value: count("FAILED"), icon: AlertTriangle, tone: "text-err border-err/20 bg-err-soft" },
    { label: "Skipped", value: count("SKIPPED"), icon: MinusCircle, tone: "text-gray-500 border-base-border2 bg-base-raised" },
  ];

  const TypeIcon = source.type.startsWith("SPOTIFY")
    ? ListMusic
    : source.type === "CHANNEL"
      ? MonitorPlay
      : Rss;

  return (
    <div className="flex flex-col gap-8 animate-fade-up">
      <Link
        href="/sources"
        className="inline-flex items-center gap-2 text-xs text-gray-500 hover:text-accent transition-colors w-fit"
        title="Back to sources"
      >
        <ArrowLeft size={14} />
        Back to sources
      </Link>
      <header className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-accent-soft border border-accent/20 flex items-center justify-center text-accent shrink-0">
            <TypeIcon size={22} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="page-title truncate">{source.name}</h1>
              <span className="badge-gray">{sourceTypeLabel(source.type)}</span>
              {!source.enabled && <span className="badge-amber">paused</span>}
            </div>
            <p className="text-xs text-gray-600 break-all mt-2">{source.url}</p>
            <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                <Clock size={12} />
                {source.lastCheckedAt
                  ? `Last checked ${new Date(source.lastCheckedAt).toLocaleString()}`
                  : "Never checked"}
              </span>
              {source.checkIntervalMins > 0 && (
                <SourceSchedule sourceId={source.id} intervalMins={source.checkIntervalMins} />
              )}
              {source.mediaType === "AUDIO_ONLY" && <span className="badge-blue">mp3</span>}
            </div>
            {source.lastError && (
              <p className="text-xs text-red-400 mt-2 bg-err-soft border border-err/20 rounded-lg px-3 py-2 break-all">
                {source.lastError}
              </p>
            )}
          </div>
        </div>
        <SourceActions sourceId={source.id} enabled={source.enabled} />
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="card py-4 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${s.tone}`}>
              <s.icon size={16} />
            </div>
            <div>
              <div className="text-xl font-semibold tabular-nums">{s.value}</div>
              <div className="text-[11px] text-gray-500 mt-0.5">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <SourceVideos sourceId={source.id} mediaType={source.mediaType} videos={source.videos} />
    </div>
  );
}