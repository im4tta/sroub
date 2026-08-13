import { prisma } from "./prisma";

export const DEFAULTS = {
  DOWNLOADS_ROOT: process.env.DOWNLOADS_ROOT || "/downloads",
  DEFAULT_FILENAME_TEMPLATE: "%(title)s [%(id)s].%(ext)s",
  MAX_CONCURRENT_DOWNLOADS: "2",
  COOKIES_FILE_PATH: process.env.COOKIES_FILE_PATH || "",
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || "",
  TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID || "",
  TELEGRAM_STORAGE: process.env.TELEGRAM_STORAGE || "false",
  SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID || "",
  SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET || "",
  APPLE_MUSIC_MEDIA_USER_TOKEN: process.env.APPLE_MUSIC_MEDIA_USER_TOKEN || "",
  SPEECHLAB_URL: process.env.SPEECHLAB_URL || "",
};

export type SettingsMap = Record<string, string>;

export async function getSettings(): Promise<SettingsMap> {
  const rows = await prisma.setting.findMany();
  const map: SettingsMap = { ...DEFAULTS };
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export async function getSetting(key: string): Promise<string> {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value ?? (DEFAULTS as SettingsMap)[key] ?? "";
}

export async function setSetting(key: string, value: string) {
  return prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function setSettings(values: SettingsMap) {
  await Promise.all(
    Object.entries(values).map(([key, value]) => setSetting(key, value))
  );
}
