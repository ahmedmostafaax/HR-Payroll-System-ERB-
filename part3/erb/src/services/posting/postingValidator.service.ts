import { Transaction, Op } from "sequelize";
import Account from "../../../database/Models/Account";
import AccountingPeriod from "../../../database/Models/accounting_periods";
import JournalEntry from "../../../database/Models/journal_entries";
import { AppError } from "../../utils/appError";

export interface PostingLineInput {
  account_id?: number;
  account_code?: string;
  debit: number;
  credit: number;
  description?: string | null;
  employee_id?: number | null;
  department_id?: number | null;
  branch_id?: number | null;
  cost_center_id?: number | null;
  memo?: string | null;
}

export interface PostingDocumentInput {
  document_type: string;
  reference_type: string;
  reference_id: number;
  posting_date: string | Date;
  description: string;
  lines: PostingLineInput[];
  created_by?: number | null;
  posted_by?: number | null;
  currency?: string;
  exchange_rate?: number;
  payroll_run_id?: number | null;
  company_id?: number | null;
}

export class PostingValidatorService {
  private static round2(val: number): number {
    return Math.round((Number(val) || 0) * 100) / 100;
  }

  /**
   * Validates all enterprise posting rules. Throws AppError if any rule is violated.
   */
  static async validateDocument(
    doc: PostingDocumentInput,
    transaction?: Transaction
  ): Promise<{ totalDebit: number; totalCredit: number; fiscalPeriodId: number | null }> {
    // 1. Minimum 2 lines check
    if (!doc.lines || doc.lines.length < 2) {
      throw new AppError("Journal Entry must contain at least 2 lines (Double Entry)", 400);
    }

    // 2. Validate line amounts and calculate total debit & credit
    let totalDebit = 0;
    let totalCredit = 0;

    for (let i = 0; i < doc.lines.length; i++) {
      const line = doc.lines[i];
      const debit = this.round2(line.debit);
      const credit = this.round2(line.credit);

      if (debit < 0 || credit < 0) {
        throw new AppError(`Line #${i + 1} contains negative amounts`, 400);
      }

      if (debit === 0 && credit === 0) {
        throw new AppError(`Line #${i + 1} has both zero debit and credit`, 400);
      }

      if (debit > 0 && credit > 0) {
        throw new AppError(`Line #${i + 1} cannot have both debit and credit amounts`, 400);
      }

      totalDebit += debit;
      totalCredit += credit;
    }

    totalDebit = this.round2(totalDebit);
    totalCredit = this.round2(totalCredit);

    // 3. Double Entry Balance Validation (Total Debit MUST equal Total Credit)
    if (Math.abs(totalDebit - totalCredit) > 0.001) {
      throw new AppError(
        `Unbalanced Journal Entry! Total Debit (${totalDebit}) does not equal Total Credit (${totalCredit})`,
        400
      );
    }

    // 4. Validate accounts existence and active posting status using bulk fetch
    const accountIds = doc.lines.map((l) => l.account_id).filter((id): id is number => !!id);
    const accountCodes = doc.lines.map((l) => l.account_code).filter((c): c is string => !!c);

    const fetchedAccounts = await Account.findAll({
      where: {
        [Op.or]: [
          ...(accountIds.length > 0 ? [{ id: { [Op.in]: accountIds } }] : []),
          ...(accountCodes.length > 0 ? [{ code: { [Op.in]: accountCodes } }] : []),
        ],
      },
      transaction,
    });

    const accountByIdMap = new Map(fetchedAccounts.map((a) => [a.id, a]));
    const accountByCodeMap = new Map(fetchedAccounts.map((a) => [a.code, a]));

    for (const line of doc.lines) {
      const account = line.account_id
        ? accountByIdMap.get(line.account_id)
        : line.account_code
        ? accountByCodeMap.get(line.account_code)
        : null;

      if (!account || account.is_deleted) {
        throw new AppError(`Account not found or deleted for line: "${line.description || 'unnamed'}"`, 404);
      }

      if (!account.is_posting) {
        throw new AppError(`Account [${account.code} - ${account.name}] is a header account and does not allow posting`, 400);
      }
    }

    // 5. Fiscal Period Validation (Must be inside an OPEN period)
    const postingDate = new Date(doc.posting_date);
    const month = postingDate.getMonth() + 1;
    const year = postingDate.getFullYear();

    const period = await AccountingPeriod.findOne({
      where: { month, year, is_deleted: false },
      transaction,
    });

    if (period && period.status === "closed") {
      throw new AppError(`Posting failed: Accounting period ${month}/${year} is CLOSED`, 400);
    }

    // 6. Check for duplicate posted entries (Idempotency)
    const existing = await JournalEntry.findOne({
      where: {
        reference_type: doc.reference_type,
        reference_id: doc.reference_id,
        status: "posted",
        is_deleted: false,
        entry_type: { [Op.notLike]: "%reversal%" },
      },
      transaction,
    });

    if (existing) {
      throw new AppError(
        `Document [${doc.reference_type} #${doc.reference_id}] has already been posted in Journal Entry #${existing.id}`,
        409
      );
    }

    return {
      totalDebit,
      totalCredit,
      fiscalPeriodId: period ? period.id : null,
    };
  }
}
