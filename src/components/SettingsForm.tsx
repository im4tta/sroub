"use client";

import { useState } from "react";
import {
  Save,
  FolderDown,
  FileText,
  Send,
  SendHorizonal,
  Headphones,
  Captions,
  Loader2,
  CheckCircle2,
} from "lucide-react";

export default function SettingsForm({ settings }: { settings: Record<string, string> }) {
  const [values, setValues] = useState(settings);
  const [saved, setSaved] = useState(false);
  const [telegramTestStatus, setTelegramTestStatus] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  function update(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function testTelegram() {
    setTelegramTestStatus("sending…");
    try {
      const res = await fetch("/api/settings/test-telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: values.TELEGRAM_BOT_TOKEN, chatId: values.TELEGRAM_CHAT_ID }),
      });
      setTelegramTestStatus(res.ok ? "Sent! Check Telegram." : "Failed — check token and chat ID");
    } catch {
      setTelegramTestStatus("Request failed");
    }
    setTimeout(() => setTelegramTestStatus(null), 4000);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <section className="card flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-accent-soft border border-accent/20 flex items-center justify-center text-accent">
            <FolderDown size={16} />
          </div>
          <div>
            <h2 className="section-title">Downloads</h2>
            <p className="text-xs text-gray-500 mt-0.5">Where files are written and how they are named.</p>
          </div>
        </div>
        <div>
          <label className="label">Downloads root path</label>
          <input
            className="input font-mono text-xs"
            value={values.DOWNLOADS_ROOT}
            onChange={(e) => update("DOWNLOADS_ROOT", e.target.value)}
          />
        </div>
        <div>
          <label className="label">Default filename template</label>
          <input
            className="input font-mono text-xs"
            value={values.DEFAULT_FILENAME_TEMPLATE}
            onChange={(e) => update("DEFAULT_FILENAME_TEMPLATE", e.target.value)}
          />
        </div>
        <div>
          <label className="label">Cookies file path (optional)</label>
          <input
            className="input font-mono text-xs"
            placeholder="/config/cookies.txt"
            value={values.COOKIES_FILE_PATH}
            onChange={(e) => update("COOKIES_FILE_PATH", e.target.value)}
          />
        </div>
      </section>

      <section className="card flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-ok-soft border border-ok/20 flex items-center justify-center text-ok">
            <Headphones size={16} />
          </div>
          <div>
            <h2 className="section-title">Spotify</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Free credentials from{" "}
              <a
                href="https://developer.spotify.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="text-accent hover:underline"
              >
                developer.spotify.com
              </a>{" "}
              — optional now that embed fallback is used.
            </p>
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="label">Client ID</label>
            <input
              className="input font-mono text-xs"
              value={values.SPOTIFY_CLIENT_ID || ""}
              onChange={(e) => update("SPOTIFY_CLIENT_ID", e.target.value)}
            />
          </div>
          <div>
            <label className="label">Client Secret</label>
            <input
              className="input font-mono text-xs"
              type="password"
              value={values.SPOTIFY_CLIENT_SECRET || ""}
              onChange={(e) => update("SPOTIFY_CLIENT_SECRET", e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="card flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-ok-soft border border-ok/20 flex items-center justify-center text-ok">
            <Headphones size={16} />
          </div>
          <div>
            <h2 className="section-title">Apple Music lyrics</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Optional. Apple's lyrics API needs a subscriber token. Without it, Sroub falls back to the
              free LRCLIB database (synced timestamps when available).
            </p>
          </div>
        </div>
        <div>
          <label className="label">Media-User-Token</label>
          <input
            className="input font-mono text-xs"
            type="password"
            placeholder="Get it from music.apple.com — DevTools → Application → Cookies → media-user-token"
            value={values.APPLE_MUSIC_MEDIA_USER_TOKEN || ""}
            onChange={(e) => update("APPLE_MUSIC_MEDIA_USER_TOKEN", e.target.value)}
          />
          <p className="text-[11px] text-gray-600 mt-1.5">
            Only needed for Apple Music lyrics. Open{" "}
            <a
              href="https://music.apple.com"
              target="_blank"
              rel="noreferrer"
              className="text-accent hover:underline"
            >
              music.apple.com
            </a>{" "}
            while signed in, open DevTools → Application → Cookies, copy the{" "}
            <code className="text-amber-400">media-user-token</code> cookie value.
          </p>
        </div>
      </section>

      <section className="card flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-info-soft border border-info/20 flex items-center justify-center text-info">
            <Captions size={16} />
          </div>
          <div>
            <h2 className="section-title">Transcription (SpeechLab)</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Optional. When a video has no captions, Sroub asks the SpeechLab backend
              (your speechlab-main project) to transcribe the audio with Whisper.
            </p>
          </div>
        </div>
        <div>
          <label className="label">SpeechLab backend URL</label>
          <input
            className="input font-mono text-xs"
            placeholder="http://localhost:8880"
            value={values.SPEECHLAB_URL || ""}
            onChange={(e) => update("SPEECHLAB_URL", e.target.value)}
          />
          <p className="text-[11px] text-gray-600 mt-1.5">
            Leave empty to use YouTube captions only (still works — captions never need SpeechLab).
          </p>
        </div>
      </section>

      <section className="card flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-info-soft border border-info/20 flex items-center justify-center text-info">
            <Send size={16} />
          </div>
          <div>
            <h2 className="section-title">Telegram notifications</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Push new downloads to one or more chats (comma-separated IDs).
            </p>
          </div>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="label">Bot token</label>
            <input
              className="input font-mono text-xs"
              placeholder="123456:ABC-def_ghi"
              value={values.TELEGRAM_BOT_TOKEN}
              onChange={(e) => update("TELEGRAM_BOT_TOKEN", e.target.value)}
            />
          </div>
          <div>
            <label className="label">Chat ID(s)</label>
            <input
              className="input font-mono text-xs"
              placeholder="-1001234567890 or @channel"
              value={values.TELEGRAM_CHAT_ID}
              onChange={(e) => update("TELEGRAM_CHAT_ID", e.target.value)}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => update("TELEGRAM_STORAGE", values.TELEGRAM_STORAGE === "true" ? "false" : "true")}
          className="flex items-center gap-3 cursor-pointer group w-fit"
        >
          <div
            className={`w-10 h-6 rounded-full transition-colors relative ${
              values.TELEGRAM_STORAGE === "true" ? "bg-accent" : "bg-base-border2"
            }`}
          >
            <div
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all duration-200 ${
                values.TELEGRAM_STORAGE === "true" ? "left-[18px]" : "left-0.5"
              }`}
            />
          </div>
          <div className="text-left">
            <div className="text-sm text-gray-300">Use Telegram as storage</div>
            <div className="text-[11px] text-gray-600">Delete local files after upload</div>
          </div>
        </button>
      </section>

      <div className="flex gap-3">
        <button type="submit" className="btn-primary">
          {saved ? <CheckCircle2 size={15} /> : <Save size={15} />}
          {saved ? "Saved" : "Save settings"}
        </button>
        <button
          type="button"
          onClick={testTelegram}
          disabled={!values.TELEGRAM_BOT_TOKEN || !values.TELEGRAM_CHAT_ID}
          className="btn-secondary"
        >
          {telegramTestStatus === "sending…" ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <SendHorizonal size={15} />
          )}
          Test Telegram
        </button>
        {telegramTestStatus && (
          <span className="text-xs text-gray-400 self-center">{telegramTestStatus}</span>
        )}
      </div>
    </form>
  );
}