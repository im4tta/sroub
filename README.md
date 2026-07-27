# ស្រូប · Sroub

**Sroub** (ស្រូប, "to soak up / absorb") is a self-hosted YouTube channel & playlist
archiver with a web UI for browsing, watching, and managing your downloaded content.

Point it at channels or playlists, review new videos, and let it quietly pull them
down — or use Telegram as storage to save disk space.

## Features

- **Source management** — add channels/playlists by URL; auto-fetches name on paste
- **Review before download** — new videos are listed for approval; select which ones to download
- **Auto-download mode** — per-source toggle to skip review and download immediately
- **Video library** — browse downloaded videos by source, search by title, filter by source
- **In-browser player** — stream videos directly in the web UI with seeking support
- **Download progress** — live progress bar, speed, and ETA for active downloads
- **Telegram notifications** — get new downloads pushed to a Telegram channel/bot
- **Telegram storage** — upload to Telegram and delete local files; videos are still playable via proxy
- **Video compression** — large files are automatically compressed via ffmpeg before Telegram upload
- **Per-source rules** — shorts on/off, livestreams on/off, cutoff date, title regex filter
- **Audio-only mode** — download as mp3 instead of video
- **Background scheduler** — each source checks for new uploads on its own interval
- **Single Docker container** — SQLite database, zero external dependencies

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS · Prisma + SQLite ·
`yt-dlp-wrap` · `node-cron` · ffmpeg

## Quick start

### Docker (recommended)

```bash
docker compose up -d --build
```

Open http://localhost:8945

### Local development

```bash
npm install
cp .env.example .env
npx prisma db push
npm run dev
```

You'll need `yt-dlp` and `ffmpeg` on your `PATH`.

## Usage

### Adding a source

1. Go to **Sources** → paste a YouTube channel or playlist URL
2. The name is auto-fetched; adjust the type (channel/playlist) and media (video/audio)
3. Leave **Auto-download** off to review videos before downloading
4. Click **Add source**

### Reviewing & downloading

1. After adding a source, click **Check now**
2. New videos appear under the source marked **pending**
3. Select the videos you want and click **Download selected**
4. Live progress shows in the dashboard and source detail page

### Watching videos

Go to **Videos** — thumbnails, titles, source, and duration are shown. Click any
video to stream it in the built-in player. If Telegram storage is enabled, the
video is proxied from Telegram's servers.

## Telegram setup

### Notifications

1. Create a bot via [@BotFather](https://t.me/botfather) and get the token
2. Get your chat ID (use [@userinfobot](https://t.me/userinfobot) or forward a message to your bot and check `getUpdates`)
3. Go to **Settings** → enter the bot token and chat ID → click **Test Telegram**

### Storage mode

Enable **Use Telegram as storage** in Settings. Videos are uploaded to Telegram
after download and deleted locally. They remain playable in the web UI via
Telegram's CDN (files ≤50MB are uploaded directly; larger files are compressed
with ffmpeg first).

## How syncing works

1. On a schedule (per-source interval, checked every 5 minutes), Sroub runs
   `yt-dlp --flat-playlist --dump-single-json` — a cheap metadata-only call.
2. New video IDs are diffed against the database and inserted as `PENDING`
   (or `SKIPPED` if they fail a source's rules).
3. If **auto-download** is on, pending videos are downloaded one at a time
   with `yt-dlp`, written to `DOWNLOADS_ROOT/<source-folder>/`, and marked
   `DOWNLOADED`.
4. If Telegram is configured, the downloaded file is sent to your chat.
   With storage mode enabled, the local file is deleted and only the Telegram
   file ID is kept.

## Configuration

All settings are in the **Settings** page (or via environment variables):

| Setting | Env var | Default | Description |
|---|---|---|---|
| Downloads root | `DOWNLOADS_ROOT` | `/downloads` | Where media files are stored |
| Filename template | — | `%(title)s [%(id)s].%(ext)s` | yt-dlp output template |
| Cookies file | `COOKIES_FILE_PATH` | — | Path to cookies.txt for private/age-restricted content |
| Bot token | `TELEGRAM_BOT_TOKEN` | — | Telegram bot token |
| Chat ID | `TELEGRAM_CHAT_ID` | — | Telegram chat/channel ID |
| Telegram storage | `TELEGRAM_STORAGE` | `false` | Delete local file after Telegram upload |
| yt-dlp path | `YT_DLP_PATH` | `yt-dlp` | Custom yt-dlp binary path |

## API routes

| Route | Description |
|---|---|
| `GET /api/progress` | All active download progress |
| `GET /api/videos` | List videos (with `?sourceId=` and `?status=` filters) |
| `POST /api/videos/[id]/download` | Start download for a single video |
| `GET /api/videos/[id]/stream` | Stream a video file (local or Telegram proxy) |
| `GET /api/videos/[id]/progress` | Download progress for a single video |
| `POST /api/sources` | Create a new source |
| `GET /api/sources` | List all sources |
| `POST /api/sources/resolve` | Fetch channel/playlist info from a URL |
| `POST /api/sources/[id]/sync` | Trigger a check for new videos |
| `POST /api/sources/[id]/download-selected` | Batch download selected videos |
| `GET /api/settings` | Get all settings |
| `PATCH /api/settings` | Update settings |
| `POST /api/settings/test-telegram` | Send a test Telegram message |

## License

MIT — see [LICENSE](LICENSE).

Built by [Neural Collective](https://tmeta.me) · [@im4tta](https://github.com/im4tta)
