const LOOKUP = "https://itunes.apple.com/lookup";

export interface AppleMusicEntry {
  id: string;
  title: string;
  url: string;
  duration?: number;
  thumbnail?: string;
  release_date?: string;
}

export function isAppleMusicUrl(url: string): boolean {
  return /music\.apple\.com\/[a-z]{2}\/(album|song|playlist|artist)\//i.test(url);
}

export function appleMusicTypeFromUrl(
  url: string
): "APPLE_MUSIC_ALBUM" | "APPLE_MUSIC_TRACK" | "APPLE_MUSIC_ARTIST" | null {
  const clean = url.split("?")[0];
  if (/music\.apple\.com\/[a-z]{2}\/artist\//i.test(clean)) return "APPLE_MUSIC_ARTIST";
  if (/music\.apple\.com\/[a-z]{2}\/album\//i.test(clean)) {
    return /\?i=\d+/.test(url) ? "APPLE_MUSIC_TRACK" : "APPLE_MUSIC_ALBUM";
  }
  if (/music\.apple\.com\/[a-z]{2}\/song\//i.test(clean)) {
    return "APPLE_MUSIC_TRACK";
  }
  return null;
}

function extractId(url: string): number {
  const clean = url.split("?")[0];
  const seg = clean.split("/").pop();
  const trackParam = url.match(/[?&]i=(\d+)/);
  const id = trackParam ? trackParam[1] : seg;
  const num = Number(id);
  if (!Number.isInteger(num)) throw new Error("Could not find an Apple Music ID in the URL");
  return num;
}

function countryCode(url: string): string {
  const m = url.match(/music\.apple\.com\/([a-z]{2})\//i);
  return (m?.[1] || "us").toLowerCase();
}

async function lookup(id: number, country: string, extra = ""): Promise<any[]> {
  const res = await fetch(`${LOOKUP}?id=${id}&entity=song&country=${country}${extra}`, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });
  if (!res.ok) throw new Error(`iTunes lookup failed (${res.status})`);
  const json = await res.json();
  if (!json.results?.length) throw new Error("Apple Music item not found (may be geo-restricted)");
  return json.results;
}

function artwork(url: string | undefined, size = 1200): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/100x100bb\.jpg$/, `/${size}x${size}bb.jpg`);
}

function toEntry(r: any, fallbackArt?: string): AppleMusicEntry {
  return {
    id: String(r.trackId || r.collectionId),
    title: `${r.artistName || "Unknown Artist"} - ${r.trackName || r.collectionName}`,
    url: r.trackViewUrl || r.collectionViewUrl,
    duration: r.trackTimeMillis ? Math.round(r.trackTimeMillis / 1000) : undefined,
    thumbnail: artwork(r.artworkUrl100, 1200) || fallbackArt,
    release_date: r.releaseDate,
  };
}

export async function resolveAppleMusicSource(
  url: string
): Promise<{ name: string; type: string; entries: AppleMusicEntry[] }> {
  const type = appleMusicTypeFromUrl(url);
  if (!type) throw new Error("Unsupported Apple Music URL");
  const country = countryCode(url);
  const id = extractId(url);

  if (type === "APPLE_MUSIC_ARTIST") {
    const results = await lookup(id, country, "&limit=200");
    const artist = results.find((r: any) => r.wrapperType === "artist") || results[0];
    const tracks = results.filter((r: any) => r.wrapperType === "track" && r.trackId);
    const art = artwork(artist?.artworkUrl100, 1200);
    return {
      name: artist?.artistName || "Apple Music artist",
      type,
      entries: tracks.map((t: any) => toEntry(t, art)),
    };
  }

  const results = await lookup(id, country);

  if (type === "APPLE_MUSIC_TRACK") {
    const track = results.find((r: any) => r.wrapperType === "track") || results[0];
    const entry = toEntry(track);
    return { name: entry.title, type, entries: [entry] };
  }

  const collection = results.find((r: any) => r.wrapperType === "collection") || results[0];
  const tracks = results.filter((r: any) => r.wrapperType === "track" && r.trackId);
  const thumbnail = artwork(collection.artworkUrl100, 1200);

  return {
    name: collection.collectionName || "Apple Music album",
    type,
    entries: tracks.map((t: any) => toEntry(t, thumbnail)),
  };
}