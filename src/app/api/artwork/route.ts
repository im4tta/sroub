import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { getSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const p = searchParams.get("p");
  const download = searchParams.get("download") === "1";
  if (!p) return NextResponse.json({ error: "Missing p" }, { status: 400 });

  const root = await getSetting("DOWNLOADS_ROOT");
  if (!root) return NextResponse.json({ error: "Downloads root not configured" }, { status: 500 });

  const full = path.resolve(root, p);
  if (full !== root && !full.startsWith(root + path.sep)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const buf = fs.readFileSync(full);
  const ext = path.extname(full).toLowerCase();
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      "Content-Length": String(buf.length),
      "Cache-Control": "private, max-age=3600",
      ...(download
        ? { "Content-Disposition": `attachment; filename="${encodeURIComponent(path.basename(full))}"` }
        : {}),
    },
  });
}