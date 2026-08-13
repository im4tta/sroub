export interface LyricLine {
  time: number | null; // seconds, null for plain text
  text: string;
}

const LRC_RE = /\[(\d{1,3}):(\d{1,2}(?:\.\d{1,3})?)\]/g;

export function parseLyrics(raw: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const timestamps: number[] = [];
    const stripped = line.replace(LRC_RE, (_, mm: string, ss: string) => {
      timestamps.push(parseInt(mm, 10) * 60 + parseFloat(ss));
      return "";
    });
    const text = stripped.trim();
    if (!text) continue;
    if (timestamps.length > 0) {
      for (const t of timestamps) lines.push({ time: t, text });
    } else {
      lines.push({ time: null, text });
    }
  }
  return lines;
}

export function fmtLrcTime(sec: number): string {
  const mm = Math.floor(sec / 60);
  const ss = sec - mm * 60;
  return `[${String(mm).padStart(2, "0")}:${ss.toFixed(2).padStart(5, "0")}]`;
}

function fmtSrt(sec: number) {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const f = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(f).padStart(3, "0")}`;
}

/** LRC-style text with timestamps on every timed line (plain lines kept as-is). */
export function toLrc(lines: LyricLine[]): string {
  return lines.map((l) => (l.time !== null ? `${fmtLrcTime(l.time)}${l.text}` : l.text)).join("\n") + "\n";
}

export function toSrt(lines: LyricLine[]): string {
  const timed = lines.filter((l) => l.time !== null);
  if (timed.length === 0) return "";
  let out = "";
  for (let i = 0; i < timed.length; i++) {
    const start = timed[i].time!;
    const end = i + 1 < timed.length ? timed[i + 1].time! : start + 4;
    out += `${i + 1}\n${fmtSrt(start)} --> ${fmtSrt(end)}\n${timed[i].text}\n\n`;
  }
  return out.trimEnd() + "\n";
}

export function toTxt(lines: LyricLine[]): string {
  return lines.map((l) => (l.time !== null ? `${fmtLrcTime(l.time)}${l.text}` : l.text)).join("\n") + "\n";
}

export function toMd(lines: LyricLine[]): string {
  const timed = lines.filter((l) => l.time !== null);
  const body = timed.length > 0 ? toLrc(lines) : toTxt(lines);
  return `# Lyrics\n\n\`\`\`\n${body}\n\`\`\`\n`;
}

/** Index of the last timed line at or before `time`, or -1. */
export function activeIndexFor(lines: LyricLine[], time: number): number {
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time !== null && lines[i].time! <= time) idx = i;
    else break;
  }
  return idx;
}

export function downloadText(name: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}