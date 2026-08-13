"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Loader2, CheckCircle2, CircleAlert } from "lucide-react";

export default function PushTelegramButton({
  videoId,
  alreadyPushed,
}: {
  videoId: string;
  alreadyPushed: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "pushing" | "done" | "error">(
    alreadyPushed ? "done" : "idle"
  );
  const [error, setError] = useState<string | null>(null);

  if (alreadyPushed) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-ok">
        <CheckCircle2 size={13} /> Pushed to Telegram
      </span>
    );
  }

  async function push() {
    setState("pushing");
    setError(null);
    try {
      const res = await fetch(`/api/videos/${videoId}/push-telegram`, { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState("error");
        setError(body.error || "Push failed");
      } else {
        setState("done");
        router.refresh();
      }
    } catch {
      setState("error");
      setError("Request failed");
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button onClick={push} disabled={state === "pushing"} className="btn-secondary text-xs h-9 text-info hover:border-info/50 w-fit">
        {state === "pushing" ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <Send size={14} />
        )}
        {state === "pushing" ? "Pushing…" : "Push to Telegram"}
      </button>
      {state === "done" && (
        <span className="inline-flex items-center gap-1.5 text-xs text-ok">
          <CheckCircle2 size={13} /> Pushed
        </span>
      )}
      {state === "error" && (
        <span className="inline-flex items-center gap-1.5 text-xs text-red-400">
          <CircleAlert size={13} /> {error}
        </span>
      )}
    </div>
  );
}