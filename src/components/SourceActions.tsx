"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SourceActions({
  sourceId,
  enabled,
}: {
  sourceId: string;
  enabled: boolean;
}) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);

  async function handleSync() {
    setSyncing(true);
    await fetch(`/api/sources/${sourceId}/sync`, { method: "POST" });
    setTimeout(() => {
      setSyncing(false);
      router.refresh();
    }, 1500);
  }

  async function handleToggle() {
    await fetch(`/api/sources/${sourceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !enabled }),
    });
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm("Remove this source? Downloaded files on disk are kept.")) return;
    await fetch(`/api/sources/${sourceId}`, { method: "DELETE" });
    router.push("/sources");
  }

  return (
    <div className="flex gap-2 shrink-0">
      <button onClick={handleSync} disabled={syncing} className="btn-secondary text-sm">
        {syncing ? "Checking…" : "Check now"}
      </button>
      <button onClick={handleToggle} className="btn-secondary text-sm">
        {enabled ? "Pause" : "Resume"}
      </button>
      <button onClick={handleDelete} className="btn-secondary text-sm text-red-500">
        Delete
      </button>
    </div>
  );
}
