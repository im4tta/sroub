import cron from "node-cron";
import { syncAllDueSources } from "./sync";

const globalForScheduler = globalThis as unknown as { SroubSchedulerStarted?: boolean };

/**
 * Starts a cron job that checks every 5 minutes whether any source is due
 * for a re-check (per its own checkIntervalMins). Guarded against Next.js
 * hot-reload / multiple invocations in dev.
 */
export function startScheduler() {
  if (globalForScheduler.SroubSchedulerStarted) return;
  globalForScheduler.SroubSchedulerStarted = true;

  cron.schedule("*/5 * * * *", async () => {
    try {
      await syncAllDueSources();
    } catch (err) {
      console.error("[scheduler] sync run failed:", err);
    }
  });

  console.log("[scheduler] ស្រូប scheduler started — checking sources every 5 minutes");
}
