import { NextResponse } from "next/server";
import os from "node:os";
import fs from "node:fs";
import { getSettings } from "@/lib/settings";

let prevCpu: { idle: number; total: number } | null = null;

export const dynamic = "force-dynamic";

export async function GET() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const c of cpus) {
    idle += c.times.idle;
    total += c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq;
  }

  let cpu = 0;
  if (prevCpu) {
    const dIdle = idle - prevCpu.idle;
    const dTotal = total - prevCpu.total;
    cpu = dTotal > 0 ? Math.max(0, Math.min(100, ((dTotal - dIdle) / dTotal) * 100)) : 0;
  }
  prevCpu = { idle, total };

  const totalMem = os.totalmem();
  const usedMem = totalMem - os.freemem();

  let disk = { used: 0, total: 0 };
  try {
    const s = await getSettings();
    const st = fs.statfsSync(s.DOWNLOADS_ROOT);
    disk = { used: (st.blocks - st.bfree) * st.bsize, total: st.blocks * st.bsize };
  } catch {}

  return NextResponse.json({
    cpu,
    ram: { used: usedMem, total: totalMem, pct: totalMem ? (usedMem / totalMem) * 100 : 0 },
    disk,
    uptimeSecs: os.uptime(),
    hostname: os.hostname(),
    platform: os.platform(),
    node: process.version,
    pid: process.pid,
  });
}