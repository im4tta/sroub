import cron from "node-cron";
import { prisma } from "./prisma";
import { syncAllDueSources } from "./sync";

const globalForScheduler = globalThis as unknown as { SroubSchedulerStarted?: boolean };

/**
 * Resets DOWNLOADING rows left behind by a previous process crash / restart.
 * Progress entries are held in memory, so stale rows would otherwise sit in
 * DOWNLOADING forever with nothing showing in the live monitor.
 */
async function recoverStaleDownloads() {
  try {
    const res = await prisma.video.updateMany({
      where: { status: "DOWNLOADING" },
      data: { status: "PENDING" },
    });
    if (res.count > 0) {
      console.log(`[scheduler] reset ${res.count} stale DOWNLOADING → PENDING`);
    }
  } catch (err) {
    console.error("[scheduler] recover stale downloads failed:", err);
  }
}

/**
 * Starts a cron job that checks every 5 minutes whether any source is due
 * for a re-check (per its own checkIntervalMins). Guarded against Next.js
 * hot-reload / multiple invocations in dev.
 */
export function startScheduler() {
  if (globalForScheduler.SroubSchedulerStarted) return;
  globalForScheduler.SroubSchedulerStarted = true;

  void recoverStaleDownloads();

  cron.schedule("*/5 * * * *", async () => {
    try {
      await syncAllDueSources();
    } catch (err) {
      console.error("[scheduler] sync run failed:", err);
    }
  });

  console.log("[scheduler] ស្រូប scheduler started — checking sources every 5 minutes");
}