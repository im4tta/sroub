"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Pause, Play, Trash2, Loader2 } from "lucide-react";

export default function SourceActions({
  sourceId,
  enabled,
}: {
  sourceId: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSync() {
    setSyncing(true);
    try {
      await fetch(`/api/sources/${sourceId}/sync`, { method: "POST" });
    } catch {}
    setSyncing(false);
    router.refresh();
  }

  async function handleToggle() {
    setBusy(true);
    await fetch(`/api/sources/${sourceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !enabled }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Remove this source? Downloaded files on disk are kept.")) return;
    await fetch(`/api/sources/${sourceId}`, { method: "DELETE" });
    router.push("/sources");
  }

  return (
    <div className="flex gap-2 shrink-0">
      <button onClick={handleSync} disabled={syncing} className="btn-secondary" title="Check for new content">
        {syncing ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
        <span className="hidden sm:inline">{syncing ? "Checking…" : "Check now"}</span>
      </button>
      <button
        onClick={handleToggle}
        disabled={busy}
        className={enabled ? "btn-secondary" : "btn-secondary text-ok"}
        title={enabled ? "Pause this source" : "Resume this source"}
      >
        {enabled ? <Pause size={15} /> : <Play size={15} />}
        <span className="hidden sm:inline">{enabled ? "Pause" : "Resume"}</span>
      </button>
      <button onClick={handleDelete} className="btn-danger" title="Delete source">
        <Trash2 size={15} />
        <span className="hidden sm:inline">Delete</span>
      </button>
    </div>
  );
}