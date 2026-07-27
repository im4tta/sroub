"use client";

import { useEffect, useState } from "react";
import type { DownloadProgress } from "@/lib/progress";

export default function ActiveDownloads() {
  const [items, setItems] = useState<DownloadProgress[]>([]);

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

  if (items.length === 0) return null;

  return (
    <div className="card">
      <h2 className="font-medium mb-4">Active downloads</h2>
      <div className="flex flex-col gap-4">
        {items.map((p) => (
          <div key={p.videoId}>
            <div className="flex justify-between text-sm mb-1">
              <span className="truncate">{p.videoTitle}</span>
              <span className="text-accent shrink-0 ml-4">
                {p.stage === "downloading"
                  ? `${p.percent.toFixed(1)}%`
                  : p.stage === "compressing"
                    ? "Compressing…"
                    : "Uploading…"}
              </span>
            </div>
            <div className="w-full h-2 bg-base-bg rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-500"
                style={{ width: `${Math.min(p.percent, 100)}%` }}
              />
            </div>
            <div className="flex gap-3 text-xs text-gray-500 mt-1">
              {p.speed && <span>{p.speed}</span>}
              {p.eta && <span>ETA {p.eta}</span>}
              <span className="capitalize">{p.stage}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
