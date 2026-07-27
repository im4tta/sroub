import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { createReadStream, statSync, existsSync } from "node:fs";
import { getSettings } from "@/lib/settings";
import { getTelegramFileStream } from "@/lib/telegram";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;

  const video = await prisma.video.findUnique({ where: { id } });
  if (!video?.filePath && !video?.telegramFileId) {
    return new Response("Not found", { status: 404 });
  }

  // Try local file first
  if (video.filePath && existsSync(video.filePath)) {
    let fileSize: number;
    try {
      fileSize = statSync(video.filePath).size;
    } catch {
      return new Response("File not found on disk", { status: 404 });
    }

    if (fileSize === 0) {
      return new Response("Empty file", { status: 500 });
    }

    const range = req.headers.get("range");
    const contentType = video.filePath.endsWith(".mp3") ? "audio/mpeg" : "video/mp4";
    const start = range ? parseInt(range.replace(/bytes=/, "").split("-")[0], 10) : 0;
    const end = range ? parseInt(range.replace(/bytes=/, "").split("-")[1] || String(fileSize - 1), 10) : fileSize - 1;
    const chunkSize = end - start + 1;

    let closed = false;
    function cleanup() { if (closed) return; closed = true; }

    const nodeStream = createReadStream(video.filePath, { start, end });
    req.signal.addEventListener("abort", () => { cleanup(); nodeStream.destroy(); });

    const webStream = new ReadableStream({
      start(controller) {
        nodeStream.on("data", (chunk: string | Buffer) => {
          if (closed) return;
          if (typeof chunk === "string") return;
          controller.enqueue(chunk);
        });
        nodeStream.on("end", () => {
          if (closed) return;
          cleanup();
          controller.close();
        });
        nodeStream.on("error", (err) => {
          if (closed) return;
          cleanup();
          controller.error(err);
        });
      },
      cancel() { cleanup(); nodeStream.destroy(); },
    });

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
    };

    if (range) {
      headers["Content-Range"] = `bytes ${start}-${end}/${fileSize}`;
      headers["Content-Length"] = String(chunkSize);
      return new Response(webStream, { status: 206, headers });
    }

    headers["Content-Length"] = String(fileSize);
    return new Response(webStream, { status: 200, headers });
  }

  // Fallback to Telegram proxy
  if (video.telegramFileId) {
    const settings = await getSettings();
    const token = settings.TELEGRAM_BOT_TOKEN;
    if (!token) return new Response("Telegram not configured", { status: 500 });

    const tg = await getTelegramFileStream(token, video.telegramFileId);
    if (!tg) return new Response("Failed to fetch from Telegram", { status: 502 });

    return new Response(tg.stream, {
      status: 200,
      headers: { "Content-Type": tg.contentType },
    });
  }

  return new Response("Not found", { status: 404 });
}
