import { NextRequest, NextResponse } from "next/server";
import { downloadSingleVideo } from "@/lib/sync";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: RouteContext) {
  const { id: sourceId } = await params;
  const { videoIds } = await req.json();

  if (!Array.isArray(videoIds) || videoIds.length === 0) {
    return NextResponse.json({ error: "No videoIds provided" }, { status: 400 });
  }

  const uniqueIds = [...new Set(videoIds)];
  const results: { videoId: string; ok: boolean; error?: string }[] = [];

  for (const videoId of uniqueIds) {
    try {
      await downloadSingleVideo(videoId);
      results.push({ videoId, ok: true });
    } catch (err: any) {
      results.push({ videoId, ok: false, error: String(err?.message ?? err) });
    }
  }

  return NextResponse.json({ results });
}
