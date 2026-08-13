export function sourceTypeLabel(type: string): string {
  switch (type) {
    case "CHANNEL":
      return "Channel";
    case "PLAYLIST":
      return "Playlist";
    case "SPOTIFY_PLAYLIST":
      return "Spotify playlist";
    case "SPOTIFY_ALBUM":
      return "Spotify album";
    case "SPOTIFY_TRACK":
      return "Spotify track";
    case "SPOTIFY_ARTIST":
      return "Spotify artist";
    case "APPLE_MUSIC_ALBUM":
      return "Apple Music album";
    case "APPLE_MUSIC_TRACK":
      return "Apple Music track";
    case "APPLE_MUSIC_ARTIST":
      return "Apple Music artist";
    default:
      return type;
  }
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case "DOWNLOADED":
      return "badge-green";
    case "PENDING":
      return "badge-amber";
    case "DOWNLOADING":
      return "badge-blue";
    case "FAILED":
      return "badge-red";
    case "SKIPPED":
      return "badge-gray";
    default:
      return "badge-gray";
  }
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return "";
  const mb = bytes / 1024 / 1024;
  if (mb > 1000) return `${(mb / 1024).toFixed(1)} GB`;
  return `${mb.toFixed(0)} MB`;
}

export function formatDuration(secs: number | null | undefined): string {
  if (!secs) return "";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function timeAgo(d: Date | string | number | null | undefined): string {
  if (!d) return "never";
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(d).toLocaleDateString();
}

export function mediaTypeLabel(type: string | null | undefined): string {
  return type === "AUDIO_ONLY" ? "Audio" : "Video";
}

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}