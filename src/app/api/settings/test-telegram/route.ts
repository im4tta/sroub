import { NextRequest, NextResponse } from "next/server";
import { sendTelegramTest } from "@/lib/telegram";

export async function POST(req: NextRequest) {
  const { token, chatId } = await req.json();
  if (!token || !chatId) {
    return NextResponse.json({ error: "Missing token or chatId" }, { status: 400 });
  }
  try {
    await sendTelegramTest(token, chatId);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
