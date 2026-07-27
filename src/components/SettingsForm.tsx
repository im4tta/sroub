"use client";

import { useState } from "react";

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
    <form onSubmit={handleSubmit} className="card flex flex-col gap-4">
      <div>
        <label className="text-xs text-gray-400">Downloads root path</label>
        <input
          className="input mt-1"
          value={values.DOWNLOADS_ROOT}
          onChange={(e) => update("DOWNLOADS_ROOT", e.target.value)}
        />
      </div>
      <div>
        <label className="text-xs text-gray-400">
          Default filename template (yt-dlp output template)
        </label>
        <input
          className="input mt-1"
          value={values.DEFAULT_FILENAME_TEMPLATE}
          onChange={(e) => update("DEFAULT_FILENAME_TEMPLATE", e.target.value)}
        />
      </div>
      <div>
        <label className="text-xs text-gray-400">Cookies file path (optional)</label>
        <input
          className="input mt-1"
          placeholder="/config/cookies.txt"
          value={values.COOKIES_FILE_PATH}
          onChange={(e) => update("COOKIES_FILE_PATH", e.target.value)}
        />
      </div>

      <hr className="border-base-border" />

      <h3 className="text-sm font-medium">Telegram notifications</h3>

      <div>
        <label className="text-xs text-gray-400">Bot token</label>
        <input
          className="input mt-1 font-mono"
          placeholder="123456:ABC-def_ghi"
          value={values.TELEGRAM_BOT_TOKEN}
          onChange={(e) => update("TELEGRAM_BOT_TOKEN", e.target.value)}
        />
      </div>
      <div>
        <label className="text-xs text-gray-400">Chat ID or @channelusername</label>
        <input
          className="input mt-1 font-mono"
          placeholder="-1001234567890 or @channel"
          value={values.TELEGRAM_CHAT_ID}
          onChange={(e) => update("TELEGRAM_CHAT_ID", e.target.value)}
        />
      </div>
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          id="tg-storage"
          checked={values.TELEGRAM_STORAGE === "true"}
          onChange={(e) => update("TELEGRAM_STORAGE", e.target.checked ? "true" : "false")}
          className="accent-accent"
        />
        <label htmlFor="tg-storage" className="text-sm cursor-pointer">
          Use Telegram as storage (delete local files after upload)
        </label>
      </div>

      <div className="flex gap-3">
        <button type="submit" className="btn-primary self-start">
          {saved ? "Saved ✓" : "Save settings"}
        </button>
        <button
          type="button"
          onClick={testTelegram}
          disabled={!values.TELEGRAM_BOT_TOKEN || !values.TELEGRAM_CHAT_ID}
          className="btn-secondary self-start text-sm"
        >
          Test Telegram
        </button>
      </div>
      {telegramTestStatus && (
        <p className="text-xs text-gray-400">{telegramTestStatus}</p>
      )}
    </form>
  );
}
