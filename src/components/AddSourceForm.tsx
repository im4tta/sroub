"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AddSourceForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<"CHANNEL" | "PLAYLIST">("CHANNEL");
  const [mediaType, setMediaType] = useState<"VIDEO_AUDIO" | "AUDIO_ONLY">("VIDEO_AUDIO");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url, type, mediaType }),
    });

    setLoading(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ? JSON.stringify(body.error) : "Failed to add source");
      return;
    }

    setName("");
    setUrl("");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="card flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-xs text-gray-400">Name</label>
          <input
            className="input mt-1"
            placeholder="e.g. Some Cool Channel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="text-xs text-gray-400">Channel or Playlist URL</label>
          <input
            className="input mt-1"
            placeholder="https://www.youtube.com/@channel"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-xs text-gray-400">Type</label>
          <select
            className="input mt-1"
            value={type}
            onChange={(e) => setType(e.target.value as any)}
          >
            <option value="CHANNEL">Channel</option>
            <option value="PLAYLIST">Playlist</option>
          </select>
        </div>
        <div>
          <label className="text-xs text-gray-400">Media</label>
          <select
            className="input mt-1"
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as any)}
          >
            <option value="VIDEO_AUDIO">Video + audio</option>
            <option value="AUDIO_ONLY">Audio only (mp3)</option>
          </select>
        </div>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <button type="submit" disabled={loading} className="btn-primary self-start">
        {loading ? "Adding…" : "Add source"}
      </button>
    </form>
  );
}
