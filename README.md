# ស្រូប · Sraob

**Sraob** (ស្រូប, "to soak up / absorb") is a self-hosted YouTube channel & playlist
archiver — a JS/Next.js take on the ideas behind [Pinchflat](https://github.com/kieraneglin/pinchflat).
Point it at channels or playlists, set rules, and it quietly checks for new
uploads and pulls them down with `yt-dlp` so you can watch them in Plex,
Jellyfin, Kodi, or plain old VLC.

> Alternate name considered: **ទាញ (Teanh)** — literally "to pull," the everyday
> Khmer word used for "download" (ទាញយក). Swap it in if you like it better;
> it's just a rename of the repo/package name.

## Features (v1)

- Add sources by channel or playlist URL
- Per-source rules: Shorts on/off, livestreams on/off, cutoff date, title regex filter
- Video-only or audio-only (mp3) downloads
- Background scheduler — each source is re-checked on its own interval
- SQLite (via Prisma) tracks every video and its download status
- Dashboard with library stats and recent downloads
- Manual "check now" per source
- Single Docker container, matching Pinchflat's self-contained philosophy

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind · Prisma + SQLite ·
`yt-dlp-wrap` · `node-cron`

## Local development

```bash
npm install
cp .env.example .env
# edit .env: set DATABASE_URL to a local path, DOWNLOADS_ROOT to a local folder
npx prisma db push
npm run dev
```

You'll also need `yt-dlp` and `ffmpeg` installed and on your `PATH` locally
(the Docker image installs both automatically).

## Docker (recommended for actual use)

```bash
docker compose up -d --build
```

This mounts `./config` (holds the SQLite DB) and `./downloads` (holds media)
on the host, and exposes the UI on port `8945`.

## How syncing works

1. On a schedule (checked every 5 minutes, per-source interval configurable),
   Sraob runs `yt-dlp --flat-playlist --dump-single-json` against a source —
   a cheap metadata-only call, same trick Pinchflat uses to avoid hammering
   YouTube.
2. New video IDs are diffed against the database and inserted as `PENDING`
   (or `SKIPPED` if they fail a source's rules — Shorts, livestreams, cutoff
   date, title filter).
3. Pending videos are downloaded one at a time with `yt-dlp`, written to
   `DOWNLOADS_ROOT/<source-folder>/`, and marked `DOWNLOADED` with the
   resolved file path and size.

## Roadmap ideas

- RSS/podcast feed endpoints for audio-only sources
- SponsorBlock integration
- Apprise/webhook notifications
- Concurrent download workers (configurable concurrency)
- Basic auth for the web UI
- Custom lifecycle scripts after download/delete

## License

MIT — see [LICENSE](LICENSE). Concept and feature ideas inspired by
[Pinchflat](https://github.com/kieraneglin/pinchflat) (also MIT-licensed);
this is an independent JS implementation, not a fork.

---

Built by [Neural Collective](https://tmeta.me) · [@im4tta](https://github.com/im4tta)
