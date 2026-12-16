import { getAutoAbsenceConfig } from "./config";
import { AbsenceDetectionEngine } from "./absenceDetectionEngine.service";

export class AbsenceSchedulerJob {
  private static timer: NodeJS.Timeout | null = null;
  private static lastRunDate: string | null = null;

  /**
   * Initializes background scheduler based on environment configuration.
   */
  static init(): void {
    const config = getAutoAbsenceConfig();

    if (!config.enabled) {
      console.log("ℹ️ [AbsenceScheduler] Automatic Absence Detection is DISABLED (AUTO_ABSENCE_ENABLED=false).");
      return;
    }

    console.log(
      `⏰ [AbsenceScheduler] Initializing Automatic Absence Scheduler (Cron: "${config.cronExpression}", Timezone: "${config.timezone}")`
    );

    // Schedule ticker running every 60 seconds
    this.timer = setInterval(() => {
      this.tick();
    }, 60000);

    // Run immediate check on server start (non-blocking)
    setImmediate(() => {
      this.tick();
    });
  }

  private static async tick(): Promise<void> {
    try {
      const config = getAutoAbsenceConfig();
      if (!config.enabled) return;

      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];

      // Parse target cron hour & minute (e.g. "0 4 * * *" -> 04:00 AM)
      const parts = config.cronExpression.trim().split(" ");
      const cronMinute = Number(parts[0]) || 0;
      const cronHour = Number(parts[1]) || 4;

      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();

      // Execute once per day at the configured hour and minute
      if (currentHour === cronHour && currentMinute === cronMinute && this.lastRunDate !== todayStr) {
        this.lastRunDate = todayStr;
        console.log(`⏰ [AbsenceScheduler] Scheduled trigger activated for date ${todayStr}`);
        await AbsenceDetectionEngine.runEngine();
      }
    } catch (err: any) {
      console.error("❌ [AbsenceScheduler] Error in scheduler tick:", err?.message);
    }
  }

  static stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      console.log("🛑 [AbsenceScheduler] Background scheduler stopped.");
    }
  }
}
