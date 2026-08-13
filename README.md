# ស្រូប · Sroub

**Sroub** (ស្រូប, "to soak up / absorb") is a self-hosted media archiver for
**YouTube**, **Spotify** and **Apple Music**. Point it at channels, playlists,
albums, artists or tracks and it quietly pulls everything down for you — as
video or mp3 audio — then streams it back through a slick dark web UI, with
optional Telegram delivery.

> **v2.0** — Apple Music artists, hi-res cover art, live system & download
> monitor, per-source check intervals, richer Telegram pushes, and the
> **Cover Press** tag/art editor.

> Think of it as a personal VCR for the internet. You add a source, Sroub soaks
> up everything new from it, forever.

![Sroub audio library with live lyrics and the global now-playing player](src/screenshot.png)

---

## Features

### Sources & sync
- **YouTube channels, playlists & individual videos** — paste a URL, name is auto-fetched
- **Spotify playlists, albums, artists & tracks** — metadata resolved via the Spotify embed API (no Premium needed)
- **Apple Music albums, tracks & artists** — tracklist + hi-res artwork via the public iTunes Lookup API (no subscription needed); audio is matched on YouTube like Spotify
- **Cover art** — music downloads save a local hi-res cover (`1200×1200`) next to the file and show it in the player
- **Auto-download mode** — per-source toggle to skip review and grab new items immediately
- **Review before download** — new items are listed as *pending*; select, or "select all", then download
- **Retry failed** — one-click retry of anything that failed
- **Per-source rules** — shorts on/off, livestreams on/off, cutoff date, title regex filter
- **Per-source check interval** — set each source's auto-check time (15 min → 7 days, or a custom minute value) right on its page
- **Background scheduler** — each source re-checks on its own interval (`node-cron`)

### Media
- **Video or audio** — sources can be `VIDEO_AUDIO` or `AUDIO_ONLY` (mp3 via yt-dlp + ffmpeg); **convert any downloaded item to the other format** with one click
- **Pick a size** — the *Download as video* menu lists every available resolution with its file size (480p · 360p · … · best quality); pick one to re-download at that quality
- **Separate video and audio routes** — browse `/video` and `/audio`, with media-specific detail routes at `/video/[id]` and `/audio/[id]`
- **In-browser player** — stream video (with seeking) or play audio, straight from the UI
- **Global now playing** — audio continues across navigation in a floating player with live lyrics, media-session controls and a persistent next-up queue
- **Recently played** — playback history is recorded and shown latest-first on the dashboard
- **Picture-in-Picture** — keep supported video or audio playback in a floating browser window
- **Transcripts** — per-video transcript panel (YouTube captions / auto-CC), click a line to jump the player, copy full text; **Subtitles mode** auto-flows the current line with playback like subtitles, highlighting and scrolling the list; optional Whisper ASR fallback via the SpeechLab backend
- **Live progress** — percent, speed, ETA, elapsed time and full download details
- **Live monitor** — floating, draggable panel (minimizable to a chip) visible on **every page**: live CPU / RAM / disk / uptime + every active download in real time, like SpeechLab's system monitor

### Cover Press (art & tags)
- **Batch MP3 tag editor** — load any number of MP3s and read + rewrite their ID3 metadata: title, artist, album, year, genre, track, disc — and cover art; other tags are preserved
- **Pick from your downloads** — load MP3s straight from Sroub's downloads folder (single file or all), no file picker needed
- **Per-track covers or one default** — click a track's thumbnail to assign its own cover, or stamp one default cover across the whole batch
- **Overwrite or save as new** — after pressing, overwrite the original file on disk, save a new copy, or export everything as a zip; everything happens in your browser

### Telegram
- **Notifications** — every finished download is pushed to one or more chats, with a caption carrying the **source name, link and media type**
- **Push on demand** — send any downloaded file to Telegram with one click (even ones downloaded before Telegram was configured)
- **Telegram storage** — upload to Telegram and delete the local file; still playable via proxy
- **Auto-compression** — files > 50 MB are re-encoded with ffmpeg before upload

### Everything else
- **Dark, cinematic UI** — Khmer-inspired gold accents, responsive, auto-hiding sidebar
- **Beautiful Khmer typography** — the whole app renders in the open-source **Battambang** font (SIL OFL), by Danh Hong, via Google Fonts
- **About page** — full credits & acknowledgments for every library, font and service under the hood
- **Clipboard history** — recently pasted links are remembered for quick re-adds
- **Single Docker container** — SQLite database, zero external dependencies

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS · Prisma + SQLite ·
`yt-dlp-wrap` / `yt-dlp` · `node-cron` · ffmpeg · JSZip · Battambang · lucide-react

## Quick start

### Docker (recommended)

```bash
docker compose up -d --build
```

Open http://localhost:8945

### Local development

```bash
npm install
cp .env.example .env      # or edit the Settings page after first run
npx prisma db push
npm run dev
```

You'll need `yt-dlp` and `ffmpeg` on your `PATH` (or set `YT_DLP_PATH`).

## Usage

### Adding a source

1. Go to **Sources** → paste a YouTube, Spotify or Apple Music URL (or pick one from your clipboard history)
2. The name is auto-fetched; adjust type and media (video / mp3 audio)
3. Leave **Auto-download** off to review items before downloading
4. Click **Add source**

### Reviewing & downloading

1. Open the source → click **Check now**
2. New items appear marked *pending*
3. **Select all** or tick the ones you want → **Download (n)**
4. Live progress (speed, ETA, elapsed) shows on the dashboard and source page

### Watching & listening

- **Videos** — open `/video`; click a card to stream in the built-in player
- **Audio** — open `/audio`; click a card's play button to start immediately, or open the track for its dedicated audio page
- **Now playing** — audio stays alive while you move through the app; the floating player includes pause, seek, previous/next, live lyrics and **Next up**
- **Queue** — opening a track from a filtered audio grid uses that grid as the next-up queue; the quick playlist and favourites also provide queues
- **Recently played** — every started track is recorded and appears latest-first on the dashboard
- **Convert** — any item can be re-downloaded as the other format (video ↔ mp3) from its detail page
- **Pick a size** — the *Download as video* menu on any item lists every resolution with its file size (e.g. `480p · 10 MB`, `1080p · 240 MB`); choose one and Sroub re-downloads at exactly that quality
- **Picture-in-Picture** — use the PiP button where the browser supports it to keep playback in a small floating window
- **Subtitles** — open an item and a transcript panel loads (YouTube captions or auto-CC). Click any line to seek the player, or copy the full text. Toggle **Subtitles** and the current line auto-flows as the video plays, highlighting + scrolling the list. If the video has no captions, hit **Transcribe with ASR** — it asks the SpeechLab backend (your `speechlab-main` project, `python studio.py start`) to Whisper it.

### Cover Press

The **Cover Press** tool (sidebar → *Cover Press*) edits MP3 art and tags in batches:

1. **Load tracks** — pick MP3s from your Sroub downloads (dropdown → *Load* or *Load all*), or drop local MP3 files onto the dropzone
2. **Covers** — click any track's thumbnail for a per-track cover, or choose a *default cover* for everything without its own art
3. **Tags** — click the ✏️ on any track to read and edit its ID3 tags (title, artist, album, year, genre, track, disc). Empty fields are removed from the tag; everything else is kept. Untick *Apply metadata* to leave tags untouched
4. **Press all** — rewrites every track (in your browser; nothing is uploaded)
5. **Save** — per track or in bulk: **Overwrite** writes back to the original file on disk (downloads-list tracks), **Save copies** downloads new files, or export everything as a **zip**

### Scheduling

Sroub's scheduler starts automatically with the server and checks every 5 minutes
whether any source is due for a re-check (per its own `checkIntervalMins`). Sources
with **Auto-download** on will download new items as soon as they're found — no
manual action needed. Watch it happen on the dashboard's *Active downloads* panel.

### Pushing to Telegram

Files downloaded before Telegram was configured stay local. Send them anyway:
- Source page → **Push to Telegram (n)** sends every downloaded-but-unpushed file
- Any item row → the ✈️ button sends that single file
- Video/Audio detail page → **Push to Telegram**

## Telegram setup

1. Create a bot via [@BotFather](https://t.me/botfather), copy the token
2. Get your chat ID (use [@userinfobot](https://t.me/userinfobot) or check `getUpdates`)
3. **Settings** → enter bot token and chat ID (comma-separated for multiple chats) → **Test Telegram**
4. Optional: enable **Use Telegram as storage** to delete local files after upload

## Spotify

Sroub resolves Spotify metadata through Spotify's embed endpoint — no credentials
required. For full API access (optional), add a free app's `SPOTIFY_CLIENT_ID` and
`SPOTIFY_CLIENT_SECRET` from the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
in Settings. Note: the official API requires the app owner to have a Premium
subscription, which is exactly why the embed fallback exists.

## How syncing works

1. On a schedule (per-source interval), Sroub fetches metadata only
   (`yt-dlp --flat-playlist --dump-single-json` for YouTube, embed scraping for Spotify,
   iTunes Lookup API for Apple Music).
2. New IDs are diffed against the database and inserted as `PENDING`
   (or `SKIPPED` if they fail a source's rules, or are already downloaded in another source).
3. If **auto-download** is on, pending items are downloaded one at a time with
   `yt-dlp`, written to `DOWNLOADS_ROOT/<source-folder>/`, and marked `DOWNLOADED`.
4. If Telegram is configured, the finished file is sent to your chat; with
   **storage mode**, the local copy is deleted afterwards.

## Configuration

All settings live in the **Settings** page (also settable via env vars):

| Setting | Env var | Default | Description |
|---|---|---|---|
| Downloads root | `DOWNLOADS_ROOT` | `/downloads` | Where media files are stored |
| Filename template | — | `%(title)s [%(id)s].%(ext)s` | yt-dlp output template |
| Cookies file | `COOKIES_FILE_PATH` | — | cookies.txt for private/age-restricted content |
| Bot token | `TELEGRAM_BOT_TOKEN` | — | Telegram bot token |
| Chat ID(s) | `TELEGRAM_CHAT_ID` | — | Telegram chat/channel ID (comma-separated) |
| Telegram storage | `TELEGRAM_STORAGE` | `false` | Delete local file after Telegram upload |
| Spotify client ID | `SPOTIFY_CLIENT_ID` | — | Optional Spotify API credentials |
| Spotify client secret | `SPOTIFY_CLIENT_SECRET` | — | Optional Spotify API credentials |
| SpeechLab URL | `SPEECHLAB_URL` | — | SpeechLab backend for Whisper ASR (transcript fallback) |
| yt-dlp path | `YT_DLP_PATH` | `yt-dlp` | Custom yt-dlp binary path |

## API routes

| Route | Description |
|---|---|
| `GET /api/progress` | All active download progress |
| `GET /api/videos` | List videos (with `?sourceId=` and `?status=` filters) |
| `POST /api/videos/[id]/download` | Start download for a single video |
| `POST /api/videos/[id]/redownload` | Re-download an item as the other media type (`{mediaType, formatId?}`) |
| `POST /api/videos/[id]/played` | Record a playback event for Recently played |
| `PATCH /api/videos/[id]/favorite` | Save or remove a favourite (`{favorite}`) |
| `POST /api/videos/[id]/push-telegram` | Send a downloaded file to Telegram |
| `GET /api/videos/[id]/stream` | Stream a file (local or Telegram proxy) |
| `GET /api/videos/[id]/progress` | Download progress for a single video |
| `GET /api/videos/[id]/transcript` | Transcript for a video (`?force_asr=1` skips captions) |
| `GET /api/videos/[id]/formats` | Available resolutions + sizes for re-download |
| `GET /api/downloads` | List audio files in the downloads folder (`name`, `size`, `isMp3`) |
| `GET /api/downloads/file?name=` | Download raw file bytes from the downloads folder |
| `POST /api/downloads/file` | Overwrite/create a file in the downloads folder (`{name, dataBase64}`) |
| `GET /api/sources` / `POST /api/sources` | List / create sources |
| `POST /api/sources/resolve` | Fetch info from a YouTube/Spotify/Apple Music URL |
| `POST /api/sources/[id]/sync` | Trigger a check for new items |
| `POST /api/sources/[id]/download-selected` | Batch download selected items |
| `POST /api/sources/[id]/push-telegram` | Push all downloaded-but-unpushed files |
| `GET /api/playlist/quick` / `POST /api/playlist/quick` / `DELETE /api/playlist/quick` | Read, add and remove quick-playlist items |
| `GET /api/settings` / `PATCH /api/settings` | Get / update settings |
| `POST /api/settings/test-telegram` | Send a test Telegram message |

## License

MIT — see [LICENSE](LICENSE).

Built by [im4tta](https://github.com/im4tta) · [imeta.asia](https://imeta.asia)
