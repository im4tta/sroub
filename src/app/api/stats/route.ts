import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const [sources, downloaded, pending, failed, downloading] = await Promise.all([
    prisma.source.count(),
    prisma.video.count({ where: { status: "DOWNLOADED" } }),
    prisma.video.count({ where: { status: { in: ["PENDING", "DOWNLOADING"] } } }),
    prisma.video.count({ where: { status: "FAILED" } }),
    prisma.video.count({ where: { status: "DOWNLOADING" } }),
  ]);

  return NextResponse.json({ sources, downloaded, pending, failed, downloading });
}
