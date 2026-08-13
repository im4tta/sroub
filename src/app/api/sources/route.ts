import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createSourceSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  type: z.enum(["CHANNEL", "PLAYLIST", "SPOTIFY_PLAYLIST", "SPOTIFY_ALBUM", "SPOTIFY_TRACK", "SPOTIFY_ARTIST", "APPLE_MUSIC_ALBUM", "APPLE_MUSIC_TRACK", "APPLE_MUSIC_ARTIST"]).default("CHANNEL"),
  mediaType: z.enum(["VIDEO_AUDIO", "AUDIO_ONLY"]).default("VIDEO_AUDIO"),
  autoDownload: z.boolean().default(false),
  checkIntervalMins: z.number().int().positive().default(120),
  downloadShorts: z.boolean().default(true),
  downloadLive: z.boolean().default(false),
  titleFilterRegex: z.string().optional(),
  outputFolder: z.string().optional(),
});

export async function GET() {
  const sources = await prisma.source.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { videos: true } } },
  });
  return NextResponse.json(sources);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createSourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const source = await prisma.source.create({ data: parsed.data });
  return NextResponse.json(source, { status: 201 });
}
