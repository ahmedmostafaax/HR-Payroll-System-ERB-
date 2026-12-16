import { sequelize } from "../../../database/db.connection";

/**
 * Distributed Advisory Lock using PostgreSQL pg_try_advisory_lock
 * Ensures single instance execution across clustered app servers.
 */
export class AbsenceLockService {
  // Constant unique advisory lock key for automatic absence detection
  private static LOCK_KEY = 884729104;

  static async acquireLock(): Promise<boolean> {
    try {
      const [results]: any = await sequelize.query(
        `SELECT pg_try_advisory_lock(${this.LOCK_KEY}) as acquired;`
      );
      const acquired = Boolean(results[0]?.acquired);
      return acquired;
    } catch (err: any) {
      console.error("❌ [AbsenceLock] Failed to acquire advisory lock:", err?.message);
      return false;
    }
  }

  static async releaseLock(): Promise<void> {
    try {
      await sequelize.query(`SELECT pg_advisory_unlock(${this.LOCK_KEY});`);
      console.log("🔒 [AbsenceLock] Released advisory lock successfully.");
    } catch (err: any) {
      console.warn("⚠️ [AbsenceLock] Warning releasing advisory lock:", err?.message);
    }
  }
}
