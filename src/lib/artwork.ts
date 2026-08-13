import fs from "node:fs";
import path from "node:path";

/**
 * Downloads an artwork/cover image next to the media file and returns its
 * absolute path, or null if it couldn't be saved. Non-fatal by design.
 */
export async function saveArtwork(
  url: string | null | undefined,
  outDir: string,
  stem: string
): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok || !res.body) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 100) return null;
    const ext = (path.extname(new URL(url).pathname) || ".jpg").slice(0, 6);
    const filePath = path.join(outDir, `${stem}.cover${ext}`);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(filePath, buf);
    return filePath;
  } catch {
    return null;
  }
}