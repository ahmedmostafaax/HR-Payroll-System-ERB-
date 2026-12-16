import { Transaction, Op } from "sequelize";
import { sequelize } from "../../../database/db.connection";
import JournalEntry from "../../../database/Models/journal_entries";
import JournalLine from "../../../database/Models/journal_lines";
import Account from "../../../database/Models/Account";
import { PostingLockService } from "./postingLock.service";
import { PostingValidatorService, PostingDocumentInput } from "./postingValidator.service";
import { ReversalEngineService } from "./reversalEngine.service";
import { AppError } from "../../utils/appError";

export class AccountingPostingEngine {
  private static sequence = 0;

  /**
   * Generates a unique sequential posting number (e.g., POST-20260806-000101)
   */
  private static generatePostingNumber(): string {
    const now = new Date();
    const dateStr = now.toISOString().split("T")[0].replace(/-/g, "");
    this.sequence = (this.sequence + 1) % 999999;
    const seqStr = String(this.sequence).padStart(6, "0");
    return `POST-${dateStr}-${seqStr}`;
  }

  /**
   * Centralized Single Entry Point for Financial Posting (Double-Entry Engine).
   * All business modules MUST communicate through this method.
   */
  static async post(
    doc: PostingDocumentInput,
    externalTransaction?: Transaction
  ): Promise<JournalEntry> {
    const executionId = `post-exec-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const transaction = externalTransaction || (await sequelize.transaction());

    // 1. Acquire transaction-bound PostgreSQL advisory lock to prevent concurrent duplicate posting
    const lockAcquired = await PostingLockService.acquireDocumentLock(
      doc.reference_type,
      doc.reference_id,
      transaction
    );
    if (!lockAcquired) {
      if (!externalTransaction) {
        await transaction.rollback();
      }
      throw new AppError(
        `Posting locked: Another process is currently posting document [${doc.reference_type} #${doc.reference_id}]`,
        409
      );
    }

    try {
      // 2. Validate all posting rules (Balance check: Total Debit == Total Credit, Open Fiscal Period, Active Accounts)
      const { totalDebit, totalCredit, fiscalPeriodId } = await PostingValidatorService.validateDocument(doc, transaction);

      const postingNumber = this.generatePostingNumber();

      // 3. Create Journal Entry Header (Status: POSTED, Locked & Immutable)
      const entry = await JournalEntry.create(
        {
          posting_number: postingNumber,
          reference_type: doc.reference_type,
          reference_id: doc.reference_id,
          payroll_run_id: doc.payroll_run_id ?? null,
          document_type: doc.document_type,
          fiscal_period_id: fiscalPeriodId,
          entry_type: doc.document_type.toLowerCase(),
          posting_date: new Date(doc.posting_date),
          description: doc.description,
          total_debit: totalDebit,
          total_credit: totalCredit,
          status: "posted",
          execution_id: executionId,
          created_by: doc.created_by ?? null,
          posted_by: doc.posted_by ?? doc.created_by ?? null,
          posted_at: new Date(),
          currency: doc.currency || "EGP",
          exchange_rate: doc.exchange_rate || 1.0,
          company_id: doc.company_id ?? null,
          is_deleted: false,
        },
        { transaction }
      );

      // 4. Create Journal Entry Lines in bulk
      const accountIds = doc.lines.map((l) => l.account_id).filter((id): id is number => !!id);
      const accountCodes = doc.lines.map((l) => l.account_code).filter((c): c is string => !!c);

      const accounts = await Account.findAll({
        where: {
          [Op.or]: [
            ...(accountIds.length > 0 ? [{ id: { [Op.in]: accountIds } }] : []),
            ...(accountCodes.length > 0 ? [{ code: { [Op.in]: accountCodes } }] : []),
          ],
        },
        transaction,
      });

      const accountByIdMap = new Map(accounts.map((a) => [a.id, a]));
      const accountByCodeMap = new Map(accounts.map((a) => [a.code, a]));

      const lineRecords = doc.lines.map((lineInput) => {
        const account = lineInput.account_id
          ? accountByIdMap.get(lineInput.account_id)
          : lineInput.account_code
          ? accountByCodeMap.get(lineInput.account_code)
          : null;

        if (!account) {
          throw new AppError(`Account lookup failed for line: ${lineInput.description || 'unnamed'}`, 400);
        }

        return {
          journal_entry_id: entry.id,
          account_id: account.id,
          account_code: account.code,
          account_name: account.name,
          debit: Math.round((Number(lineInput.debit) || 0) * 100) / 100,
          credit: Math.round((Number(lineInput.credit) || 0) * 100) / 100,
          description: lineInput.description || doc.description,
          employee_id: lineInput.employee_id ?? null,
          department_id: lineInput.department_id ?? null,
          branch_id: lineInput.branch_id ?? null,
          cost_center_id: lineInput.cost_center_id ?? null,
          currency: doc.currency || "EGP",
          exchange_rate: doc.exchange_rate || 1.0,
          memo: lineInput.memo ?? null,
        };
      });

      await JournalLine.bulkCreate(lineRecords, { transaction });

      // Commit transaction if managed internally
      if (!externalTransaction) {
        await transaction.commit();
      }

      console.log(
        `✅ [PostingEngine] Successfully posted Journal Entry #${entry.id} (${postingNumber}) for [${doc.reference_type} #${doc.reference_id}] | Total: ${totalDebit} ${doc.currency || "EGP"}`
      );

      return entry;
    } catch (err) {
      // Rollback transaction on ANY failure
      if (!externalTransaction) {
        await transaction.rollback();
      }
      console.error(`❌ [PostingEngine] Posting failed for [${doc.reference_type} #${doc.reference_id}]:`, (err as any)?.message);
      throw err;
    } finally {
      await PostingLockService.releaseDocumentLock(
        doc.reference_type,
        doc.reference_id,
        transaction
      );
    }
  }

  /**
   * Reverse a posted document cleanly using the Reversal Engine.
   */
  static async reverse(
    referenceType: string,
    referenceId: number,
    reason: string,
    userId?: number | null,
    transaction?: Transaction
  ): Promise<JournalEntry> {
    return ReversalEngineService.createReversalEntry(
      referenceType,
      referenceId,
      reason,
      userId,
      (doc, tx) => this.post(doc, tx),
      transaction
    );
  }
}
