import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const videos = await prisma.video.findMany({
    where: { isFavorite: true },
    include: { source: { select: { name: true, mediaType: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(videos);
}