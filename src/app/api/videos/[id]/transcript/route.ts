import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getTranscript } from "@/lib/transcript";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const video = await prisma.video.findUnique({ where: { id }, select: { youtubeId: true } });
  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });

  const forceAsr = new URL(req.url).searchParams.get("force_asr") === "1";

  try {
    const transcript = await getTranscript(video.youtubeId, forceAsr);
    return NextResponse.json(transcript);
  } catch (err: any) {
    return NextResponse.json({ error: String(err?.message ?? err) }, { status: 500 });
  }
}