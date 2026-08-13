"use client";

import { useEffect, useState } from "react";
import type { DownloadProgress } from "@/lib/progress";
import { formatBytes, formatElapsed, mediaTypeLabel } from "@/lib/format";
import {
  Download,
  Loader2,
  ChevronDown,
  Film,
  Music2,
  HardDrive,
  Wifi,
  Hourglass,
  Clock,
  FolderOpen,
  CircleDot,
  CheckCircle2,
} from "lucide-react";

function stageLabel(stage: string, percent: number): string {
  if (stage === "done") return "Completed";
  if (stage === "downloading") return `${percent.toFixed(1)}%`;
  if (stage === "compressing") return "Compressing…";
  return "Uploading…";
}

export default function ActiveDownloads() {
  const [items, setItems] = useState<DownloadProgress[]>([]);
  const [now, setNow] = useState(Date.now());
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch("/api/progress");
        const data: DownloadProgress[] = await res.json();
        setItems(data);
      } catch {}
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="card p-0 overflow-hidden">
      <h2 className="section-title flex items-center gap-2 px-5 py-4 border-b border-base-border mb-0">
        <Download size={15} className="text-accent" />
        Active downloads
        <span className="badge-blue">{items.length}</span>
      </h2>
      <div className="flex flex-col divide-y divide-base-border">
        {items.map((p) => {
          const done = p.stage === "done";
          const downloading = p.stage === "downloading";
          const isOpen = expanded === p.videoId;
          const isAudio = p.mediaType === "AUDIO_ONLY";
          const elapsed = p.startedAt ? formatElapsed(now - p.startedAt) : "—";

          return (
            <div key={p.videoId} className="px-5 py-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setExpanded(isOpen ? null : p.videoId)}
                  className="flex-1 min-w-0 text-left group"
                >
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="truncate font-medium text-gray-200 group-hover:text-accent transition-colors">
                      {p.videoTitle}
                    </span>
                    <span
                      className={`shrink-0 tabular-nums flex items-center gap-1.5 ${
                        done ? "text-ok" : "text-accent"
                      }`}
                    >
                      {p.stage === "uploading" || p.stage === "compressing" ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : done ? (
                        <CheckCircle2 size={13} />
                      ) : null}
                      {stageLabel(p.stage, p.percent)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-500 mt-1">
                    <span
                      className={`inline-flex items-center gap-1 ${
                        isAudio ? "text-info" : "text-warn"
                      }`}
                    >
                      {isAudio ? <Music2 size={10} /> : <Film size={10} />}
                      {mediaTypeLabel(p.mediaType)}
                      {isAudio && <span className="text-gray-600">· mp3</span>}
                    </span>
                    {p.sourceName && (
                      <span className="inline-flex items-center gap-1 truncate max-w-[50%]">
                        <FolderOpen size={10} /> {p.sourceName}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock size={10} /> {elapsed}
                    </span>
                  </div>
                </button>
                <ChevronDown
                  size={16}
                  className={`shrink-0 text-gray-600 transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-accent" : ""
                  }`}
                />
              </div>

              <div className="w-full h-2 bg-base-bg rounded-full overflow-hidden relative mt-3">
                <div
                  className={`h-full rounded-full transition-all duration-500 relative overflow-hidden ${
                    done
                      ? "bg-ok"
                      : downloading
                        ? "bg-gradient-to-r from-accent/70 to-accent"
                        : p.stage === "compressing"
                          ? "bg-gradient-to-r from-warn/70 to-warn"
                          : "bg-gradient-to-r from-info/70 to-info"
                  }`}
                  style={{ width: `${Math.min(p.percent, 100)}%` }}
                />
                {downloading && (
                  <div className="absolute inset-y-0 w-1/3 bg-white/20 blur-sm animate-shimmer" />
                )}
              </div>

              {isOpen && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-3 mt-4 pt-4 border-t border-base-border animate-fade-up">
                  {[
                    { icon: FolderOpen, label: "Source", value: p.sourceName || "—" },
                    { icon: CircleDot, label: "Stage", value: p.stage, cap: true },
                    { icon: HardDrive, label: "Downloaded", value: formatBytes(p.downloadedBytes) || "0 MB" },
                    { icon: HardDrive, label: "Total size", value: formatBytes(p.totalBytes) || "—" },
                    { icon: Wifi, label: "Speed", value: p.speed || "—" },
                    { icon: Hourglass, label: "ETA", value: p.eta || "—" },
                    { icon: Clock, label: "Elapsed", value: elapsed },
                    {
                      icon: Clock,
                      label: "Started",
                      value: p.startedAt ? new Date(p.startedAt).toLocaleTimeString() : "—",
                    },
                  ].map((row) => (
                    <div key={row.label} className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-gray-600">
                        <row.icon size={10} />
                        {row.label}
                      </div>
                      <div className={`text-xs text-gray-200 mt-0.5 truncate ${row.cap ? "capitalize" : ""}`}>
                        {row.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}