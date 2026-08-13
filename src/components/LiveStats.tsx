"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Rss, CheckCircle2, Hourglass, AlertTriangle } from "lucide-react";

interface Stats {
  sources: number;
  downloaded: number;
  pending: number;
  failed: number;
}

const cards = [
  { label: "Sources", href: "/sources", icon: Rss, tone: "text-accent bg-accent-soft border-accent/20", key: "sources" as const },
  { label: "Downloaded", href: "/videos", icon: CheckCircle2, tone: "text-ok bg-ok-soft border-ok/20", key: "downloaded" as const },
  { label: "In queue", href: "/videos", icon: Hourglass, tone: "text-info bg-info-soft border-info/20", key: "pending" as const },
  { label: "Failed", href: "/videos", icon: AlertTriangle, tone: "text-err bg-err-soft border-err/20", key: "failed" as const },
];

export default function LiveStats({ initial }: { initial: Stats }) {
  const [stats, setStats] = useState<Stats>(initial);
  const [prev, setPrev] = useState<Stats>(initial);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch("/api/stats", { cache: "no-store" });
        if (!res.ok) return;
        const data: Stats = await res.json();
        if (cancelled) return;
        setPrev(stats);
        setStats(data);
      } catch {}
    };

    poll();
    const id = setInterval(poll, 4000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((s) => {
        const val = stats[s.key];
        const changed = prev[s.key] !== val;
        return (
          <Link key={s.label} href={s.href} className="card card-hover group">
            <div className="flex items-start justify-between">
              <div>
                <div key={`${s.key}-${val}`} className={`stat-value text-white ${changed ? "animate-fade-up" : ""}`}>
                  {val}
                </div>
                <div className="text-xs text-gray-500 mt-1.5">{s.label}</div>
              </div>
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${s.tone}`}>
                <s.icon size={18} />
              </div>
            </div>
            <div className="mt-4 h-0.5 w-full bg-base-bg rounded-full overflow-hidden">
              <div className="h-full w-0 group-hover:w-full bg-accent/60 rounded-full transition-all duration-500" />
            </div>
          </Link>
        );
      })}
    </div>
  );
}
