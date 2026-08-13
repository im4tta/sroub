import { prisma } from "@/lib/prisma";
import Link from "next/link";
import AddSourceForm from "@/components/AddSourceForm";
import { sourceTypeLabel } from "@/lib/format";
import { Rss, MonitorPlay, ListMusic, PauseCircle, CircleAlert, ChevronRight } from "lucide-react";

export const dynamic = "force-dynamic";

function TypeIcon({ type }: { type: string }) {
  const common = "w-10 h-10 rounded-xl border flex items-center justify-center shrink-0";
  if (type.startsWith("SPOTIFY")) {
    return (
      <div className={`${common} border-ok/20 bg-ok-soft text-ok`}>
        <ListMusic size={18} />
      </div>
    );
  }
  if (type === "CHANNEL") {
return (
    <div className={`${common} border-info/20 bg-info-soft text-info`}>
      <MonitorPlay size={18} />
    </div>
  );
  }
  return (
    <div className={`${common} border-accent/20 bg-accent-soft text-accent`}>
      <Rss size={18} />
    </div>
  );
}

export default async function SourcesPage() {
  const sources = await prisma.source.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { videos: true } } },
  });

  return (
    <div className="flex flex-col gap-8 animate-fade-up">
      <header>
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-accent mb-2">Feeds</p>
        <h1 className="page-title">Sources</h1>
        <p className="page-sub">
          Add a YouTube channel, playlist or Spotify link — Sroub checks each source on its own schedule.
        </p>
      </header>

      <AddSourceForm />

      <section>
        <h2 className="section-title mb-4">
          Your sources
          <span className="text-gray-600 text-xs font-normal ml-2">({sources.length})</span>
        </h2>

        {sources.length === 0 ? (
          <div className="card border-dashed flex flex-col items-center justify-center py-14 text-center">
            <div className="w-12 h-12 rounded-2xl bg-base-raised border border-base-border flex items-center justify-center mb-3">
              <Rss size={20} className="text-gray-600" />
            </div>
            <p className="text-sm text-gray-400">No sources yet.</p>
            <p className="text-xs text-gray-600 mt-1">
              Paste a link above to start your first archive.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {sources.map((s) => (
              <Link
                key={s.id}
                href={`/sources/${s.id}`}
                className="card card-hover group flex items-center gap-4 py-4"
              >
                <TypeIcon type={s.type} />
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-gray-100 truncate group-hover:text-accent transition-colors">
                    {s.name}
                  </div>
                  <div className="text-xs text-gray-600 truncate mt-0.5">{s.url}</div>
                </div>
                <div className="hidden md:flex items-center gap-2 shrink-0">
                  <span className="badge-gray">{sourceTypeLabel(s.type)}</span>
                  <span className="badge-gray">
                    {s._count.videos}{" "}
                    {s._count.videos === 1
                      ? s.mediaType === "AUDIO_ONLY"
                        ? "music"
                        : "video"
                      : s.mediaType === "AUDIO_ONLY"
                        ? "musics"
                        : "videos"}
                  </span>
                  {!s.enabled && (
                    <span className="badge-amber flex items-center gap-1">
                      <PauseCircle size={11} /> paused
                    </span>
                  )}
                  {s.lastError && (
                    <span className="badge-red flex items-center gap-1" title={s.lastError}>
                      <CircleAlert size={11} /> error
                    </span>
                  )}
                </div>
                <ChevronRight
                  size={16}
                  className="text-gray-700 group-hover:text-accent transition-colors shrink-0"
                />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}