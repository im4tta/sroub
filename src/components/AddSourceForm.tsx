"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Link2,
  ClipboardPaste,
  ClipboardList,
  X,
  Loader2,
  Plus,
  Zap,
  Rss,
  Trash2,
  Clock,
} from "lucide-react";
import { timeAgo } from "@/lib/format";

const RECENT_KEY = "sroub:recent-links";

interface RecentEntry {
  url: string;
  name: string;
  type: string;
  ts: number;
}

function loadRecent(): RecentEntry[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveRecent(entry: RecentEntry) {
  const next = [entry, ...loadRecent().filter((r) => r.url !== entry.url)].slice(0, 20);
  localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  return next;
}

type SourceType =
  | "CHANNEL"
  | "PLAYLIST"
  | "SPOTIFY_PLAYLIST"
  | "SPOTIFY_ALBUM"
  | "SPOTIFY_TRACK"
  | "SPOTIFY_ARTIST"
  | "APPLE_MUSIC_ALBUM"
  | "APPLE_MUSIC_TRACK"
  | "APPLE_MUSIC_ARTIST";

const TYPE_OPTIONS: { value: SourceType; label: string }[] = [
  { value: "CHANNEL", label: "Channel" },
  { value: "PLAYLIST", label: "Playlist" },
  { value: "SPOTIFY_PLAYLIST", label: "Spotify playlist" },
  { value: "SPOTIFY_ALBUM", label: "Spotify album" },
  { value: "SPOTIFY_TRACK", label: "Spotify track" },
  { value: "SPOTIFY_ARTIST", label: "Spotify artist" },
  { value: "APPLE_MUSIC_ALBUM", label: "Apple Music album" },
  { value: "APPLE_MUSIC_TRACK", label: "Apple Music track" },
  { value: "APPLE_MUSIC_ARTIST", label: "Apple Music artist" },
];

function isMusicType(t: string): boolean {
  return t.startsWith("SPOTIFY") || t.startsWith("APPLE_MUSIC");
}

export default function AddSourceForm() {
  const router = useRouter();
  const urlRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<SourceType>("CHANNEL");
  const [mediaType, setMediaType] = useState<"VIDEO_AUDIO" | "AUDIO_ONLY">("VIDEO_AUDIO");
  const [autoDownload, setAutoDownload] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [showRecent, setShowRecent] = useState(false);

  useEffect(() => {
    setRecent(loadRecent());
  }, []);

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
    setError(null);
    try {
      const res = await fetch("/api/sources/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: inputUrl }),
      });
      if (res.ok) {
        const data = await res.json();
        setName(data.name);
        if (isMusicType(data.type || "")) {
          setType(data.type);
          setMediaType("AUDIO_ONLY");
        } else if (data.entries?.length > 1) {
          setType("PLAYLIST");
        }
        setRecent(saveRecent({ url: inputUrl, name: data.name, type: data.type || "CHANNEL", ts: Date.now() }));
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

  function useEntry(e: RecentEntry) {
    setUrl(e.url);
    setName(e.name);
    if (isMusicType(e.type)) {
      setType(e.type as SourceType);
      setMediaType("AUDIO_ONLY");
    } else if (e.type === "PLAYLIST") {
      setType("PLAYLIST");
    } else {
      setType("CHANNEL");
    }
    setShowRecent(false);
    setError(null);
  }

  function clearHistory() {
    localStorage.removeItem(RECENT_KEY);
    setRecent([]);
    setShowRecent(false);
  }

  const isMusic = isMusicType(type);

  return (
    <form onSubmit={handleSubmit} className="card flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-accent-soft border border-accent/20 flex items-center justify-center text-accent">
          <Rss size={16} />
        </div>
        <div>
          <h2 className="section-title">Add a source</h2>
          <p className="text-xs text-gray-500 mt-0.5">YouTube, Spotify or Apple Music — paste a link, name is auto-filled.</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="label">Name</label>
          <input
            className="input"
            placeholder="e.g. Some Cool Channel"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="label">Channel, playlist or music URL</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-600"
              />
              <input
                ref={urlRef}
                className="input pl-10"
                placeholder="https://…"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={() => resolveUrl(url)}
                required
              />
            </div>
            <button
              type="button"
              onClick={handlePaste}
              className="btn-secondary shrink-0 px-3"
              title="Paste from clipboard"
            >
              {resolving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <ClipboardPaste size={16} />
              )}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="btn-secondary shrink-0 px-3"
              title="Clear"
            >
              <X size={16} />
            </button>
          </div>
          {resolving && (
            <p className="text-xs text-gray-500 mt-2 inline-flex items-center gap-1.5">
              <Loader2 size={11} className="animate-spin" /> Fetching info…
            </p>
          )}
          {recent.length > 0 && (
            <div className="relative mt-2">
              <button
                type="button"
                onClick={() => setShowRecent((s) => !s)}
                className="text-xs text-gray-500 hover:text-accent inline-flex items-center gap-1.5 transition-colors"
              >
                <ClipboardList size={12} />
                Recent links ({recent.length})
                <span className="text-gray-700">— clipboard history</span>
              </button>
              {showRecent && (
                <div className="absolute z-20 mt-2 w-full max-w-lg left-0 card p-2 animate-fade-up">
                  {recent.slice(0, 6).map((e) => (
                    <button
                      key={e.url}
                      type="button"
                      onClick={() => useEntry(e)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-base-raised transition-colors group"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-gray-200 truncate group-hover:text-accent transition-colors">
                          {e.name}
                        </div>
                        <div className="text-[11px] text-gray-600 truncate font-mono">{e.url}</div>
                      </div>
                      <span className="text-[10px] text-gray-600 inline-flex items-center gap-1 shrink-0">
                        <Clock size={9} /> {timeAgo(e.ts)}
                      </span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={clearHistory}
                    className="w-full flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] text-gray-600 hover:text-err transition-colors mt-1 border-t border-base-border"
                  >
                    <Trash2 size={11} /> Clear history
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="label">Type</label>
          <div className="flex flex-wrap gap-1.5">
            {TYPE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  setType(o.value);
                  if (isMusicType(o.value)) setMediaType("AUDIO_ONLY");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all duration-150 ${
                  type === o.value
                    ? "bg-accent-soft border-accent/40 text-accent"
                    : "bg-base-raised border-base-border text-gray-400 hover:text-white hover:border-base-border2"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex md:justify-between items-start md:items-end gap-6 flex-wrap">
          <div>
            <label className="label">Media</label>
            <select
              className="input w-auto disabled:opacity-50"
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as any)}
              disabled={isMusic}
              title={isMusic ? "Music sources are always audio (mp3)" : undefined}
            >
              <option value="VIDEO_AUDIO">Video + audio</option>
              <option value="AUDIO_ONLY">Audio only (mp3)</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setAutoDownload(!autoDownload)}
            className="flex items-center gap-3 cursor-pointer group"
            title="Skip review and download new items immediately"
          >
            <div
              className={`w-10 h-6 rounded-full transition-colors relative ${
                autoDownload ? "bg-accent" : "bg-base-border2"
              }`}
            >
              <div
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all duration-200 ${
                  autoDownload ? "left-[18px]" : "left-0.5"
                }`}
              />
            </div>
            <div className="text-left">
              <div className="text-sm text-gray-300 flex items-center gap-1.5">
                <Zap size={13} className="text-accent" /> Auto-download
              </div>
              <div className="text-[11px] text-gray-600">Skip the review step</div>
            </div>
          </button>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-400 bg-err-soft border border-err/20 rounded-lg px-3.5 py-2.5">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="btn-primary self-start">
        {loading ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
        {loading ? "Adding…" : "Add source"}
      </button>
    </form>
  );
}