import { NextRequest, NextResponse } from "next/server";
import YTDlpWrap from "yt-dlp-wrap";
import fs from "node:fs";
import { isSpotifyUrl, resolveSpotifySource, spotifyTypeFromUrl } from "@/lib/spotify";
import {
  isAppleMusicUrl,
  resolveAppleMusicSource,
  appleMusicTypeFromUrl,
} from "@/lib/applemusic";

const YT_DLP_PATH = process.env.YT_DLP_PATH || "yt-dlp";

export async function POST(req: NextRequest) {
  const { url, cookiesFile } = await req.json();
  if (!url) return NextResponse.json({ error: "Missing url" }, { status: 400 });

  try {
    if (isAppleMusicUrl(url)) {
      const { name, type, entries } = await resolveAppleMusicSource(url);
      return NextResponse.json({ name, type: type || appleMusicTypeFromUrl(url), entries });
    }

    if (isSpotifyUrl(url)) {
      const { name, type, entries } = await resolveSpotifySource(url);
      return NextResponse.json({ name, type: type || spotifyTypeFromUrl(url), entries });
    }

    const ytdlp = new YTDlpWrap(YT_DLP_PATH);
    const args = [
      url,
      "--flat-playlist",
      "--dump-single-json",
      "--no-warnings",
      "--ignore-errors",
    ];
    if (cookiesFile && fs.existsSync(cookiesFile)) {
      args.push("--cookies", cookiesFile);
    }

    const raw = await ytdlp.execPromise(args);
    const parsed = JSON.parse(raw);

    const name = parsed.title || parsed.uploader || parsed.webpage_url || url;
    const entries = (parsed.entries || [parsed])
      .filter((e: any) => e && e.id)
      .map((e: any) => ({
        id: e.id,
        title: e.title ?? e.id,
        url: e.url ?? e.webpage_url ?? `https://www.youtube.com/watch?v=${e.id}`,
        duration: e.duration,
        upload_date: e.upload_date,
        live_status: e.live_status,
        thumbnail: e.thumbnail,
        webpage_url: e.webpage_url,
      }));

    return NextResponse.json({ name, entries });
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 400 });
  }
}
