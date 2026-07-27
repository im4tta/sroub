import { NextRequest, NextResponse } from "next/server";
import { getProgress } from "@/lib/progress";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  const progress = getProgress(id);
  if (!progress) return NextResponse.json(null);
  return NextResponse.json(progress);
}
