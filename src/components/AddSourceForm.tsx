"use client";

import { useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";

export default function AddSourceForm() {
  const router = useRouter();
  const urlRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<"CHANNEL" | "PLAYLIST">("CHANNEL");
  const [mediaType, setMediaType] = useState<"VIDEO_AUDIO" | "AUDIO_ONLY">("VIDEO_AUDIO");
  const [autoDownload, setAutoDownload] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, url, type, mediaType, autoDownload }),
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

  const resolveUrl = useCallback(async (inputUrl: string) => {
    if (!inputUrl || name) return;
    setResolving(true);
    try {
      const res = await fetch("/api/sources/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: inputUrl }),
      });
      if (res.ok) {
        const data = await res.json();
        setName(data.name);
        if (data.entries?.length > 1) setType("PLAYLIST");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Could not resolve URL");
      }
    } catch {
    } finally {
      setResolving(false);
    }
  }, [name]);

  function handlePaste() {
    navigator.clipboard.readText().then((text) => {
      setUrl(text);
      resolveUrl(text);
    }).catch(() => {
      urlRef.current?.focus();
      document.execCommand("paste");
    });
  }

  function handleClear() {
    setName("");
    setUrl("");
    setError(null);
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
          <div className="flex gap-2 mt-1">
            <input
              ref={urlRef}
              className="input flex-1"
              placeholder="https://www.youtube.com/@channel"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onBlur={() => resolveUrl(url)}
              required
            />
            <button type="button" onClick={handlePaste} className="btn-secondary text-sm shrink-0" title="Paste">
              📋
            </button>
            <button type="button" onClick={handleClear} className="btn-secondary text-sm shrink-0" title="Clear">
              ✕
            </button>
          </div>
          {resolving && (
            <p className="text-xs text-gray-500 mt-1">Fetching info…</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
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
        <div className="flex items-end pb-1">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={autoDownload}
              onChange={(e) => setAutoDownload(e.target.checked)}
              className="accent-accent"
            />
            <span>Auto-download</span>
          </label>
        </div>
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <button type="submit" disabled={loading} className="btn-primary self-start">
        {loading ? "Adding…" : "Add source"}
      </button>
    </form>
  );
}
