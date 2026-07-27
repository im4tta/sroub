import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { prisma } from "./prisma";
import { setProgress } from "./progress";

const TELEGRAM_API = "https://api.telegram.org/bot";
const MAX_FILE_SIZE = 50 * 1024 * 1024;

function compressVideo(inputPath: string, targetSize: number): string | null {
  const parsed = path.parse(inputPath);
  const outputPath = path.join(parsed.dir, `${parsed.name}.compressed${parsed.ext}`);

  const presets: { scale: string; crf: string; audio: string }[] = [
    { scale: "854:480", crf: "28", audio: "96k" },
    { scale: "640:360", crf: "30", audio: "64k" },
    { scale: "426:240", crf: "32", audio: "48k" },
  ];

  for (const p of presets) {
    try {
      execSync(
        `ffmpeg -y -i "${inputPath}" -c:v libx264 -crf ${p.crf} -preset fast -vf "scale=${p.scale}:force_original_aspect_ratio=decrease" -c:a aac -b:a ${p.audio} -movflags +faststart "${outputPath}"`,
        { stdio: "ignore", timeout: 300_000 }
      );
      const size = fs.statSync(outputPath).size;
      if (size <= targetSize) return outputPath;
      fs.unlinkSync(outputPath);
    } catch {}
  }

  return null;
}

export async function sendToTelegram(
  video: { id: string; title: string; filePath: string; sourceName: string },
  settings: Record<string, string>
) {
  const token = settings.TELEGRAM_BOT_TOKEN;
  const chatId = settings.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  let fileSize = 0;
  try {
    fileSize = fs.statSync(video.filePath).size;
  } catch {
    return;
  }

  const caption = `${video.title}\n📺 ${video.sourceName}`;
  let sendPath = video.filePath;

  if (fileSize > MAX_FILE_SIZE) {
    setProgress(video.id, {
      videoId: video.id, videoTitle: video.title, sourceName: video.sourceName, sourceId: "",
      percent: 0, speed: "", eta: "", downloadedBytes: 0, totalBytes: 0, stage: "compressing",
    });

    const compressed = compressVideo(video.filePath, MAX_FILE_SIZE);
    if (!compressed) {
      const baseUrl = process.env.BASE_URL || `http://localhost:8945`;
      const text = `${video.title}\n📺 ${video.sourceName}\n\n🔗 Watch: ${baseUrl}/videos/${video.id}`;
      await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text }),
      });
      return;
    }
    sendPath = compressed;
    fileSize = fs.statSync(sendPath).size;
  }

  setProgress(video.id, {
    videoId: video.id, videoTitle: video.title, sourceName: video.sourceName, sourceId: "",
    percent: 100, speed: "", eta: "", downloadedBytes: 0, totalBytes: 0, stage: "uploading",
  });

  let telegramFileId: string | null = null;

  try {
    const formData = new FormData();
    formData.append("chat_id", chatId);
    formData.append("caption", caption);

    const buffer = fs.readFileSync(sendPath);
    const blob = new Blob([buffer]);
    const filename = path.basename(sendPath);
    const isAudio = sendPath.endsWith(".mp3");
    formData.append(isAudio ? "audio" : "video", blob, filename);

    const method = isAudio ? "sendAudio" : "sendVideo";
    const res = await fetch(`${TELEGRAM_API}${token}/${method}`, { method: "POST", body: formData });
    const json = await res.json();
    if (json.ok) {
      telegramFileId = json.result?.video?.file_id || json.result?.audio?.file_id || null;
    }
  } finally {
    if (sendPath !== video.filePath) {
      try { fs.unlinkSync(sendPath); } catch {}
    }
  }

  if (telegramFileId) {
    await prisma.video.update({
      where: { id: video.id },
      data: { telegramFileId },
    });
  }

  const useTelegramStorage = settings.TELEGRAM_STORAGE === "true";
  if (useTelegramStorage && telegramFileId && video.filePath) {
    try { fs.unlinkSync(video.filePath); } catch {}
  }
}

export async function sendTelegramTest(token: string, chatId: string) {
  await fetch(`${TELEGRAM_API}${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: "✅ Sroub Telegram notifications are working!" }),
  });
}

export async function getTelegramFileStream(
  token: string,
  fileId: string,
  range?: string | null
): Promise<{
  stream: ReadableStream;
  status: number;
  headers: Record<string, string>;
} | null> {
  try {
    const fileRes = await fetch(`${TELEGRAM_API}${token}/getFile?file_id=${fileId}`);
    const fileJson = await fileRes.json();
    if (!fileJson.ok || !fileJson.result?.file_path) return null;

    const filePath = fileJson.result.file_path;
    const ext = path.extname(filePath).toLowerCase();
    const contentType = [".mp4", ".webm", ".mkv"].includes(ext) ? "video/mp4"
      : ext === ".mp3" ? "audio/mpeg"
      : "video/mp4";

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
    };

    const dlHeaders: Record<string, string> = {};
    if (range) dlHeaders["range"] = range;

    const dlRes = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`, {
      headers: dlHeaders,
    });
    if (!dlRes.ok || !dlRes.body) return null;

    if (dlRes.headers.get("content-range")) {
      headers["Content-Range"] = dlRes.headers.get("content-range")!;
    }
    const cl = dlRes.headers.get("content-length");
    if (cl) headers["Content-Length"] = cl;

    return {
      stream: dlRes.body as ReadableStream,
      status: range ? 206 : 200,
      headers,
    };
  } catch {
    return null;
  }
}
