"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Cpu,
  GripVertical,
  HardDrive,
  MemoryStick,
  MonitorDown,
  Server,
  Timer,
  Minimize2,
  Radio,
} from "lucide-react";
import { formatBytes, formatElapsed } from "@/lib/format";
import type { DownloadProgress } from "@/lib/progress";

const OPEN_KEY = "sroub:monitor-open";
const POS_KEY = "sroub:monitor-pos";

interface SystemStats {
  cpu: number;
  ram: { used: number; total: number; pct: number };
  disk: { used: number; total: number };
  uptimeSecs: number;
  hostname: string;
  node: string;
}

function barColor(pct: number): string {
  if (pct >= 90) return "bg-red-500";
  if (pct >= 75) return "bg-amber-500";
  return "bg-accent";
}

function Row({
  icon,
  label,
  pct,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  pct?: number;
  value: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="shrink-0 text-gray-600">{icon}</span>
      <span className="w-8 shrink-0 text-[10px] font-medium text-gray-400">{label}</span>
      {pct != null ? (
        <span className="h-1 flex-1 rounded-full overflow-hidden bg-base-raised ring-1 ring-inset ring-base-border">
          <span
            className={`block h-full rounded-full transition-all duration-500 ${barColor(pct)}`}
            style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
          />
        </span>
      ) : (
        <span className="flex-1" />
      )}
      <span
        className={`shrink-0 text-[10px] tabular-nums ${
          pct != null && pct >= 75 ? "text-amber-500" : "text-gray-500"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default function LiveMonitor() {
  const [open, setOpen] = useState(true);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [downloads, setDownloads] = useState<DownloadProgress[]>([]);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const dragState = useRef<{ dx: number; dy: number } | null>(null);

  useEffect(() => {
    try {
      const savedOpen = localStorage.getItem(OPEN_KEY);
      if (savedOpen !== null) setOpen(savedOpen === "1");
      const savedPos = localStorage.getItem(POS_KEY);
      if (savedPos) setPos(JSON.parse(savedPos));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, open ? "1" : "0");
    } catch {}
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const [sRes, dRes] = await Promise.all([
          fetch("/api/system"),
          fetch("/api/progress"),
        ]);
        if (cancelled) return;
        if (sRes.ok) setStats(await sRes.json());
        if (dRes.ok) setDownloads(await dRes.json());
      } catch {}
    };

    poll();
    const id = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [open]);

  const persistPos = (p: { x: number; y: number }) => {
    setPos(p);
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(p));
    } catch {}
  };

  const onPointerDown = (e: React.PointerEvent) => {
    dragState.current = { dx: e.clientX - (pos?.x ?? 16), dy: e.clientY - (pos?.y ?? 16) };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragState.current) return;
    persistPos({
      x: e.clientX - dragState.current.dx,
      y: e.clientY - dragState.current.dy,
    });
  };
  const onPointerUp = () => {
    dragState.current = null;
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-40 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-base-surface/95 backdrop-blur-xl border border-base-border shadow-2xl text-gray-300 hover:text-white transition-colors"
        title="Open live monitor"
      >
        <Activity size={13} className="text-accent" />
        <span className="text-[11px] font-medium">Live</span>
      </button>
    );
  }

  const memValue = stats ? `${formatBytes(stats.ram.used)}/${formatBytes(stats.ram.total)}` : "—";
  const diskValue = stats ? `${formatBytes(stats.disk.used)}/${formatBytes(stats.disk.total)}` : "—";
  const uptime = stats ? formatElapsed(stats.uptimeSecs * 1000) : "—";
  const downloading = downloads.filter((d) => d.stage === "downloading");
  const uploading = downloads.filter((d) => d.stage === "uploading" || d.stage === "compressing");
  const completed = downloads.filter((d) => d.stage === "done");

  return (
    <div
      className="fixed z-40 w-56 rounded-xl bg-base-surface/95 backdrop-blur-xl border border-base-border shadow-2xl overflow-hidden"
      style={{ left: pos?.x ?? 16, top: pos?.y ?? 16 }}
    >
      <div
        className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-base-border cursor-grab active:cursor-grabbing select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        title="Drag to move"
      >
        <GripVertical size={11} className="text-gray-600" />
        <Activity size={12} className="text-accent" />
        <span className="text-[11px] font-semibold text-gray-200">Live monitor</span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ml-auto p-0.5 rounded transition-colors text-gray-500 hover:text-white hover:bg-base-raised"
          title="Minimize"
          aria-label="Minimize live monitor"
        >
          <Minimize2 size={11} />
        </button>
      </div>

      <div className="p-2 space-y-1.5">
        {stats ? (
          <>
            <Row icon={<Cpu size={11} />} label="CPU" pct={stats.cpu} value={`${stats.cpu.toFixed(0)}%`} />
            <Row icon={<MemoryStick size={11} />} label="RAM" pct={stats.ram.pct} value={memValue} />
            <Row
              icon={<HardDrive size={11} />}
              label="Disk"
              pct={stats.disk.total ? (stats.disk.used / stats.disk.total) * 100 : 0}
              value={diskValue}
            />
            <Row icon={<Timer size={11} />} label="Uptime" value={uptime} />
            <Row icon={<Server size={11} />} label="Node" value={stats.node.replace("v", "v")} />
          </>
        ) : (
          <div className="text-[11px] text-center py-2 text-gray-600">Loading system stats…</div>
        )}

        <div className="pt-1.5 border-t border-base-border space-y-1.5">
          <p className="text-[9px] uppercase tracking-wider text-gray-600 inline-flex items-center gap-1">
            <MonitorDown size={10} className="text-accent" /> Downloads
          </p>
          {downloading.length === 0 && uploading.length === 0 && completed.length === 0 && (
            <p className="text-[10px] text-gray-600">No active transfers</p>
          )}
          {completed.map((d) => (
            <div key={d.videoId} className="flex items-center gap-1.5 text-[10px] text-ok">
              <span className="truncate flex-1">{d.videoTitle}</span>
              <span className="shrink-0">✓ completed</span>
            </div>
          ))}
          {downloading.map((d) => (
            <div key={d.videoId} className="space-y-0.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] text-gray-300 truncate flex-1">{d.videoTitle}</span>
                <span className="text-[9px] text-gray-500 tabular-nums shrink-0">
                  {(d.percent ?? 0).toFixed(0)}%
                </span>
              </div>
              <div className="h-[3px] rounded-full overflow-hidden bg-base-raised ring-1 ring-inset ring-base-border">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, d.percent ?? 0))}%` }}
                />
              </div>
              <div className="text-[9px] text-gray-600 tabular-nums flex justify-between">
                <span>
                  {d.speed} · ETA {d.eta || "…"}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <Radio size={8} className="text-accent/70" />
                  {d.stage}
                </span>
              </div>
            </div>
          ))}
          {uploading.map((d) => (
            <div key={d.videoId} className="flex items-center gap-1.5 text-[10px] text-gray-400">
              <span className="truncate flex-1">{d.videoTitle}</span>
              <span className="text-info shrink-0">{d.stage === "compressing" ? "compressing…" : "uploading…"}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
