import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  if (typeof body.favorite !== "boolean") {
    return NextResponse.json({ error: "favorite must be a boolean" }, { status: 400 });
  }

  const video = await prisma.video.findUnique({ where: { id }, select: { id: true } });
  if (!video) return NextResponse.json({ error: "Video not found" }, { status: 404 });

  await prisma.video.update({ where: { id }, data: { isFavorite: body.favorite } });
  return NextResponse.json({ ok: true, isFavorite: body.favorite });
}