import { QueryTypes, Transaction } from "sequelize";
import { sequelize } from "../../../database/db.connection";

export class PostingLockService {
  /**
   * Generates a deterministic positive 32-bit integer hash from a string key.
   */
  private static hashKey(key: string): number {
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      const char = key.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return Math.abs(hash);
  }

  /**
   * Acquire a PostgreSQL advisory lock for a specific reference document.
   * When a Sequelize Transaction is provided, uses transaction-scoped `pg_try_advisory_xact_lock`
   * bound to that exact transaction connection so it releases automatically on commit/rollback.
   */
  static async acquireDocumentLock(
    referenceType: string,
    referenceId: number,
    transaction?: Transaction
  ): Promise<boolean> {
    const lockKey = this.hashKey(`posting_doc_${referenceType}_${referenceId}`);
    try {
      const sql = transaction
        ? `SELECT pg_try_advisory_xact_lock(CAST(:lockKey AS bigint)) AS acquired;`
        : `SELECT pg_try_advisory_lock(CAST(:lockKey AS bigint)) AS acquired;`;
      const [row]: any = await sequelize.query(sql, {
        replacements: { lockKey },
        type: QueryTypes.SELECT,
        transaction,
      });
      return Boolean(row?.acquired);
    } catch (err: any) {
      console.error("❌ [PostingLock] Advisory lock acquisition failed:", err?.message);
      return false;
    }
  }

  /**
   * Release session-level PostgreSQL advisory lock when no transaction was used.
   * Transaction-scoped advisory locks (`pg_try_advisory_xact_lock`) release automatically on commit/rollback.
   */
  static async releaseDocumentLock(
    referenceType: string,
    referenceId: number,
    transaction?: Transaction
  ): Promise<void> {
    if (transaction) {
      return;
    }
    const lockKey = this.hashKey(`posting_doc_${referenceType}_${referenceId}`);
    try {
      await sequelize.query(`SELECT pg_advisory_unlock(CAST(:lockKey AS bigint));`, {
        replacements: { lockKey },
        type: QueryTypes.SELECT,
      });
    } catch (err: any) {
      console.warn("⚠️ [PostingLock] Advisory lock release warning:", err?.message);
    }
  }
}
