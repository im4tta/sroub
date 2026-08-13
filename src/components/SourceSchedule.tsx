"use client";

import { useState } from "react";
import { Clock, Loader2, Check } from "lucide-react";

const PRESETS: { label: string; mins: number }[] = [
  { label: "15 min", mins: 15 },
  { label: "30 min", mins: 30 },
  { label: "1 hour", mins: 60 },
  { label: "2 hours", mins: 120 },
  { label: "6 hours", mins: 360 },
  { label: "12 hours", mins: 720 },
  { label: "24 hours", mins: 1440 },
  { label: "3 days", mins: 4320 },
  { label: "7 days", mins: 10080 },
];

export default function SourceSchedule({ sourceId, intervalMins }: { sourceId: string; intervalMins: number }) {
  const [mins, setMins] = useState(intervalMins);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");

  async function save(next: number) {
    if (!Number.isFinite(next) || next < 5) return;
    setSaving("saving");
    setMins(next);
    try {
      const res = await fetch(`/api/sources/${sourceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkIntervalMins: Math.round(next) }),
      });
      if (res.ok) {
        setSaving("saved");
        setTimeout(() => setSaving("idle"), 1500);
      } else {
        setSaving("idle");
      }
    } catch {
      setSaving("idle");
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5" title="Auto-check interval (scheduler checks every 5 minutes)">
      <Clock size={12} />
      <span className="text-gray-500">Auto-check every</span>
      <select
        value={PRESETS.some((p) => p.mins === mins) ? String(mins) : "custom"}
        onChange={(e) => {
          const preset = PRESETS.find((p) => p.mins === Number(e.target.value));
          if (preset) save(preset.mins);
        }}
        className="input !py-0.5 !px-2 text-xs h-6 w-auto"
      >
        {PRESETS.map((p) => (
          <option key={p.mins} value={p.mins}>
            {p.label}
          </option>
        ))}
        <option value="custom" disabled>
          custom…
        </option>
      </select>
      <input
        type="number"
        min={5}
        max={10080}
        value={mins}
        onChange={(e) => setMins(Number(e.target.value))}
        onBlur={(e) => save(Number(e.target.value))}
        onKeyDown={(e) => e.key === "Enter" && save(Number((e.target as HTMLInputElement).value))}
        className="input !py-0.5 !px-2 text-xs h-6 w-16 tabular-nums"
        title="Custom interval in minutes (5–10080)"
      />
      <span className="text-gray-600">min</span>
      {saving === "saving" && <Loader2 size={11} className="animate-spin text-accent" />}
      {saving === "saved" && <Check size={11} className="text-ok" />}
    </span>
  );
}