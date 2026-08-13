import { getSettings } from "./settings";

const API = "https://api.spotify.com/v1";
const EMBED_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36";

interface SpotifyTrack {
  id: string;
  name: string;
  artists: { name: string }[];
  duration_ms: number;
  album?: { name: string; release_date?: string; images?: { url: string }[] };
}

export interface SpotifyEntry {
  id: string;
  title: string;
  url: string;
  duration?: number;
  thumbnail?: string;
  release_date?: string;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string | null> {
  const settings = await getSettings();
  const clientId = settings.SPOTIFY_CLIENT_ID;
  const clientSecret = settings.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.value;
  }

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body: "grant_type=client_credentials",
  });
  const json = await res.json();
  if (!res.ok || !json.access_token) return null;
  cachedToken = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return cachedToken.value;
}

async function fetchJson(path: string): Promise<any> {
  const token = await getAccessToken();
  if (!token) throw new Error("NotAuthenticated");
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`SpotifyError:${res.status}`);
  return res.json();
}

function parseTrack(t: SpotifyTrack): SpotifyEntry {
  const artist = t.artists?.map((a) => a.name).join(", ") || "Unknown Artist";
  return {
    id: t.id,
    title: `${artist} - ${t.name}`,
    url: `https://open.spotify.com/track/${t.id}`,
    duration: t.duration_ms ? Math.round(t.duration_ms / 1000) : undefined,
    thumbnail: t.album?.images?.[0]?.url,
    release_date: t.album?.release_date,
  };
}

function extractSpotifyId(url: string, kind: "playlist" | "album" | "track" | "artist"): string {
  const clean = url.replace(/\/intl-[a-z]+\//, "/");
  const match = clean.match(new RegExp(`${kind}/([A-Za-z0-9]+)`));
  if (match) return match[1];
  const uri = url.match(new RegExp(`spotify:${kind}:([A-Za-z0-9]+)`));
  if (uri) return uri[1];
  throw new Error(`Not a valid Spotify ${kind} URL`);
}

export function isSpotifyUrl(url: string): boolean {
  return /open\.spotify\.com|^spotify:/.test(url);
}

export function spotifyTypeFromUrl(url: string): "SPOTIFY_PLAYLIST" | "SPOTIFY_ALBUM" | "SPOTIFY_TRACK" | "SPOTIFY_ARTIST" | null {
  if (/open\.spotify\.com\/playlist|spotify:playlist/.test(url)) return "SPOTIFY_PLAYLIST";
  if (/open\.spotify\.com\/album|spotify:album/.test(url)) return "SPOTIFY_ALBUM";
  if (/open\.spotify\.com\/track|spotify:track/.test(url)) return "SPOTIFY_TRACK";
  if (/open\.spotify\.com\/artist|spotify:artist/.test(url)) return "SPOTIFY_ARTIST";
  return null;
}

interface EmbedEntity {
  type?: string;
  name?: string;
  title?: string;
  id?: string;
  artists?: { name: string }[];
  duration?: number;
  releaseDate?: { isoString?: string };
  visualIdentity?: { image?: { url: string }[] };
  coverArt?: { images?: { url: string }[] } | string;
  trackList?: {
    uri?: string;
    title?: string;
    subtitle?: string;
    duration?: number;
  }[];
}

async function fetchEmbedEntity(kind: "playlist" | "album" | "track" | "artist", id: string): Promise<EmbedEntity> {
  const res = await fetch(`https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`, {
    headers: { "User-Agent": EMBED_UA },
  });
  if (!res.ok) throw new Error(`Spotify embed page failed (${res.status})`);
  const html = await res.text();
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s);
  if (!m) throw new Error("Could not parse Spotify embed data");
  const parsed = JSON.parse(m[1]);
  const entity: EmbedEntity | undefined = parsed?.props?.pageProps?.state?.data?.entity;
  if (!entity || !entity.id) throw new Error("Spotify resource not found (it may be private or deleted)");
  return entity;
}

function embedImage(entity: EmbedEntity): string | undefined {
  const img = entity.visualIdentity?.image || (typeof entity.coverArt === "object" ? entity.coverArt?.images : undefined);
  if (Array.isArray(img) && img.length > 0) return img[0].url;
  if (typeof entity.coverArt === "string") return entity.coverArt;
  return undefined;
}

async function resolveSpotifyEmbed(
  url: string
): Promise<{ name: string; type: string; entries: SpotifyEntry[] }> {
  const type = spotifyTypeFromUrl(url)!;

  if (type === "SPOTIFY_TRACK") {
    const id = extractSpotifyId(url, "track");
    const e = await fetchEmbedEntity("track", id);
    const artist = e.artists?.map((a) => a.name).join(", ") || "Unknown Artist";
    const entry: SpotifyEntry = {
      id,
      title: `${artist} - ${e.name || e.title || id}`,
      url: `https://open.spotify.com/track/${id}`,
      duration: e.duration ? Math.round(e.duration / 1000) : undefined,
      thumbnail: embedImage(e),
      release_date: e.releaseDate?.isoString?.slice(0, 10),
    };
    return { name: entry.title, type, entries: [entry] };
  }

  const kind = type === "SPOTIFY_PLAYLIST" ? "playlist" : type === "SPOTIFY_ALBUM" ? "album" : "artist";
  const id = extractSpotifyId(url, kind);
  const e = await fetchEmbedEntity(kind, id);
  const thumbnail = embedImage(e);

  const entries: SpotifyEntry[] = (e.trackList ?? [])
    .filter((t) => t?.uri)
    .map((t) => {
      const trackId = t.uri!.split(":").pop()!;
      return {
        id: trackId,
        title: `${t.subtitle ? t.subtitle + " - " : ""}${t.title}`,
        url: `https://open.spotify.com/track/${trackId}`,
        duration: t.duration ? Math.round(t.duration / 1000) : undefined,
        thumbnail,
      };
    });

  return { name: e.name || e.title || "Spotify source", type, entries };
}

export async function resolveSpotifySource(
  url: string
): Promise<{ name: string; type: string; entries: SpotifyEntry[] }> {
  const type = spotifyTypeFromUrl(url);
  if (!type) throw new Error("Unsupported Spotify URL");

  if (type === "SPOTIFY_ARTIST") {
    return resolveSpotifyEmbed(url);
  }

  try {
    if (type === "SPOTIFY_TRACK") {
      const id = extractSpotifyId(url, "track");
      const track = await fetchJson(`/tracks/${id}`);
      const entry = parseTrack(track);
      return { name: entry.title, type, entries: [entry] };
    }

    if (type === "SPOTIFY_PLAYLIST") {
      const id = extractSpotifyId(url, "playlist");
      const data = await fetchJson(`/playlists/${id}?fields=name,tracks(items(track(id,name,artists,duration_ms,album(name,release_date,images))))`);
      const entries = (data.tracks?.items ?? [])
        .map((i: any) => i.track)
        .filter((t: any) => t && t.id)
        .map(parseTrack);
      return { name: data.name || "Spotify playlist", type, entries };
    }

    const id = extractSpotifyId(url, "album");
    const data = await fetchJson(`/albums/${id}?fields=name,tracks(items(id,name,artists,duration_ms,album(name,release_date,images)))`);
    const entries = (data.tracks?.items ?? []).filter((t: any) => t?.id).map(parseTrack);
    return { name: data.name || "Spotify album", type, entries };
  } catch (err: any) {
    if (String(err?.message).startsWith("NotAuthenticated") || String(err?.message).includes("SpotifyError:403")) {
      return resolveSpotifyEmbed(url);
    }
    throw err;
  }
}