"use client";

import { useState } from "react";

export default function SettingsForm({ settings }: { settings: Record<string, string> }) {
  const [values, setValues] = useState(settings);
  const [saved, setSaved] = useState(false);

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
      <button type="submit" className="btn-primary self-start">
        {saved ? "Saved ✓" : "Save settings"}
      </button>
    </form>
  );
}
