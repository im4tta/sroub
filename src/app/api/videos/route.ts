import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || undefined;
  const sourceId = searchParams.get("sourceId") || undefined;

  const videos = await prisma.video.findMany({
    where: {
      status: status as any,
      sourceId,
    },
    include: { source: { select: { name: true } } },
    orderBy: { publishedAt: "desc" },
    take: 200,
  });

  return NextResponse.json(videos);
}
