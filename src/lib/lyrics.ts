/**
 * Apple Music lyrics fetching.
 *
 * 1. Find the catalog track via the iTunes Lookup/Search API (same one used
 *    for artwork).
 * 2. Discover Apple's anonymous web-player JWT (iss: AMPWebPlay) from public
 *    music.apple.com assets — the same trick public tools use.
 * 3. Fetch the TTML lyrics endpoint (line-level, includes begin timestamps)
 *    and convert to LRC-style text.
 */

interface ItunesTrack {
  trackId: number;
  trackName: string;
  artistName: string;
  country: string;
  collectionName?: string;
}

let cachedToken: { token: string; exp: number } | null = null;

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((-b64.length % 4 + 4) % 4);
    const raw = Buffer.from(padded, "base64").toString("utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function discoverToken(): Promise<string> {
  if (cachedToken && cachedToken.exp - 120 > Math.floor(Date.now() / 1000)) {
    return cachedToken.token;
  }

  const ua =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36";

  const html = await fetch("https://music.apple.com/", {
    headers: { "User-Agent": ua },
  }).then((r) => r.text());

  const jwtRe = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
  const candidates: { token: string; exp: number }[] = [];

  const scan = (text: string) => {
    for (const m of text.match(jwtRe) ?? []) {
      const payload = decodeJwtPayload(m);
      if (!payload || payload.iss !== "AMPWebPlay" || typeof payload.exp !== "number") continue;
      candidates.push({ token: m, exp: payload.exp });
    }
  };

  scan(html);

  const scriptRe = /(?:src|data-src)=["']([^"']+\.js(?:\?[^"']*)?)["']/g;
  let m: RegExpExecArray | null;
  let scanned = 0;
  while ((m = scriptRe.exec(html)) !== null && scanned < 8) {
    try {
      const scriptUrl = new URL(m[1], "https://music.apple.com").href;
      const text = await fetch(scriptUrl, { headers: { "User-Agent": ua } }).then((r) => r.text());
      scan(text);
    } catch {}
    scanned++;
  }

  if (candidates.length === 0) throw new Error("Could not find Apple Music web token");

  const best = candidates.sort((a, b) => b.exp - a.exp)[0];
  cachedToken = best;
  return best.token;
}

export async function searchItunesTracks(
  term: string,
  country = "kh"
): Promise<ItunesTrack[]> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=8&country=${country}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: ItunesTrack[] };
    return data.results ?? [];
  } catch {
    return [];
  }
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Picks the best iTunes match — exact/contained title wins over typos. */
export function pickBestMatch(
  results: ItunesTrack[],
  title: string,
  artist: string
): ItunesTrack | null {
  const want = normalize(cleanTitle(title, artist));
  const wantArtist = normalize(cleanArtist(artist));
  if (!want) return null;

  let best: ItunesTrack | null = null;
  let bestScore = -1;

  for (const r of results) {
    let score = 0;
    const rt = normalize(r.trackName);
    if (rt === want) score += 100;
    else if (rt.includes(want) || want.includes(rt)) score += 60;
    else {
      const a = want.split(" ");
      const overlap = a.filter((w) => w.length > 2 && rt.includes(w)).length;
      score += overlap * 10;
    }
    const ra = normalize(r.artistName);
    if (ra.includes(wantArtist) || wantArtist.includes(ra)) score += 20;
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return bestScore > 0 ? best : null;
}

/**
 * Cleans an artist label like "ព្រាប សុវត្ថិ / Preap Sovath" down to the
 * primary (Khmer) name used in iTunes search results.
 */
export function cleanArtist(sourceName: string): string {
  return sourceName
    .split("/")[0]
    .replace(/^-\s*/, "")
    .trim();
}

/**
 * Removes a leading "<artist> - " prefix from the title (i.e. "ព្រាប សុវត្ថិ - នឹកគេទៀងពេល"
 * -> "នឹកគេទៀងពេល").
 */
export function cleanTitle(title: string, artist?: string): string {
  let t = title.trim();
  if (artist) {
    const prefix = new RegExp("^" + artist.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[-–—]\\s*");
    t = t.replace(prefix, "");
  }
  t = t.replace(/\s*\(Official (?:Video|Audio|Music Video|Lyric Video)\)\s*$/i, "").trim();
  return t;
}

function ttmlToText(ttml: string): { synced: boolean; text: string } {
  const pRe = /<p([^>]*)>(.*?)<\/p>/gs;

  const lines: string[] = [];
  let synced = false;
  let m: RegExpExecArray | null;

  const stripTags = (html: string) =>
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .trim();

  const toSecs = (t: string): number => {
    const parts = t.split(":");
    return parts.length === 3
      ? parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2])
      : parts.length === 2
        ? parseFloat(parts[0]) * 60 + parseFloat(parts[1])
        : parseFloat(t);
  };

  while ((m = pRe.exec(ttml)) !== null) {
    const attrs = m[1];
    const content = m[2];
    let begin = /(?:^|\s)begin\s*=\s*"([^"]+)"/.exec(attrs)?.[1] ?? null;
    if (!begin) {
      const span = /<span[^>]*\bbegin\s*=\s*"([^"]+)"/.exec(content);
      if (span) begin = span[1];
    }
    const text = stripTags(content);
    if (!text) continue;
    if (begin) {
      const secs = toSecs(begin);
      const mm = Math.floor(secs / 60);
      const ss = secs - mm * 60;
      lines.push(`[${String(mm).padStart(2, "0")}:${ss.toFixed(2).padStart(5, "0")}]${text}`);
      synced = true;
    } else {
      lines.push(text);
    }
  }

  return { synced, text: lines.join("\n") };
}

/**
 * Fetches lyrics for a catalog track id. Returns LRC-style text (with
 * timestamps when Apple has them) or plain text, or null when unavailable.
 *
 * Uses the word-timed "/syllable-lyrics" resource first (the same one the
 * Apple Music app drives its karaoke view from), falling back to the
 * line-timed "/lyrics" resource.
 *
 * Requires a subscriber Media-User-Token — Apple returns 404 for anonymous
 * requests to the lyrics resource.
 */
export async function fetchLyricsForTrack(
  trackId: number,
  storefront: string,
  mediaUserToken: string
): Promise<{ lyrics: string; synced: boolean } | null> {
  const token = await discoverToken();
  const cc = storefront.toLowerCase().slice(0, 2) || "us";
  const base = `https://amp-api.music.apple.com/v1/catalog/${cc}/songs/${trackId}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Media-User-Token": mediaUserToken,
    Origin: "https://music.apple.com",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    Accept: "application/json",
    Referer: "https://music.apple.com/",
  };

  const fetchTtml = async (path: string): Promise<string | null> => {
    let res = await fetch(`${base}${path}`, { headers });
    if (res.status === 401) {
      cachedToken = null;
      const fresh = await discoverToken();
      res = await fetch(`${base}${path}`, { headers: { ...headers, Authorization: `Bearer ${fresh}` } });
    }
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data?: { attributes?: { ttml?: string } }[];
    };
    return data.data?.[0]?.attributes?.ttml ?? null;
  };

  let ttml = await fetchTtml("/syllable-lyrics");
  if (!ttml) ttml = await fetchTtml("/lyrics");
  if (!ttml) return null;

  const parsed = ttmlToText(ttml);
  return { lyrics: parsed.text, synced: parsed.synced };
}

/**
 * Free public fallback: LRCLIB (https://lrclib.net) — no auth, synced LRC
 * when the community has contributed it.
 */
export async function fetchLrclibLyrics(
  sourceName: string,
  videoTitle: string
): Promise<{ lyrics: string; synced: boolean } | null> {
  const artist = cleanArtist(sourceName);
  const title = cleanTitle(videoTitle, artist);
  if (!title) return null;

  const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(title)}`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Sroub/2.0 (media archiver)" } });
    if (!res.ok) return null;
    const data = (await res.json()) as { syncedLyrics?: string; plainLyrics?: string };
    const synced = data.syncedLyrics?.trim();
    if (synced) return { lyrics: synced, synced: true };
    const plain = data.plainLyrics?.trim();
    if (plain) return { lyrics: plain, synced: false };
    return null;
  } catch {
    return null;
  }
}

/**
 * Full pipeline: given the source (artist) name and video title, resolve the
 * iTunes track and fetch lyrics. The lyrics resource is only served from the
 * account's home storefront (e.g. kh for Cambodia) — the US storefront
 * returns 404 even for tracks that have lyrics, so the lookup always uses
 * the home storefront.
 */
export async function fetchAppleMusicLyrics(
  sourceName: string,
  videoTitle: string,
  mediaUserToken: string
): Promise<{ lyrics: string; synced: boolean } | null> {
  const artist = cleanArtist(sourceName);
  const title = cleanTitle(videoTitle, artist);
  if (!title) return null;

  let results = await searchItunesTracks(`${artist} ${title}`, "kh");
  if (results.length === 0) {
    results = await searchItunesTracks(`${artist} ${title}`);
  }
  const track = pickBestMatch(results, title, artist);
  if (!track) return null;

  return fetchLyricsForTrack(track.trackId, "kh", mediaUserToken);
}