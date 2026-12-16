import "../../../database/Models/relations";
import { Transaction, Op } from "sequelize";
import JournalEntry from "../../../database/Models/journal_entries";
import JournalLine from "../../../database/Models/journal_lines";
import { AppError } from "../../utils/appError";
import { PostingDocumentInput, PostingLineInput } from "./postingValidator.service";

export class ReversalEngineService {
  /**
   * Generates a Reverse Journal Entry for a posted document, marking the original as cancelled.
   * Enforces immutability: Original journal entry is NEVER edited or deleted.
   */
  static async createReversalEntry(
    referenceType: string,
    referenceId: number,
    reason: string,
    userId?: number | null,
    postingEnginePostCallback?: (doc: PostingDocumentInput, tx?: Transaction) => Promise<JournalEntry>,
    transaction?: Transaction
  ): Promise<JournalEntry> {
    const originalEntry: any = await JournalEntry.findOne({
      where: {
        reference_type: referenceType,
        reference_id: referenceId,
        status: "posted",
        is_deleted: false,
        entry_type: { [Op.notLike]: "%reversal%" },
      },
      include: [{ model: JournalLine, as: "lines" }],
      transaction,
    });

    if (!originalEntry) {
      throw new AppError(`No posted Journal Entry found for [${referenceType} #${referenceId}] to reverse`, 404);
    }

    // Build reverse lines (Swap Debit and Credit)
    const reverseLines: PostingLineInput[] = originalEntry.lines.map((line: any) => ({
      account_id: line.account_id,
      account_code: line.account_code,
      debit: Number(line.credit),
      credit: Number(line.debit),
      description: `عكس: ${line.description || originalEntry.description}`,
      employee_id: line.employee_id,
      department_id: line.department_id,
      branch_id: line.branch_id,
      cost_center_id: line.cost_center_id,
      memo: reason,
    }));

    const reversalDoc: PostingDocumentInput = {
      document_type: `${originalEntry.document_type || originalEntry.entry_type}_REVERSAL`,
      reference_type: referenceType,
      reference_id: referenceId,
      posting_date: new Date().toISOString().split("T")[0],
      description: `قيد عكسي: ${reason} (مرجع قيد #${originalEntry.id})`,
      lines: reverseLines,
      created_by: userId ?? originalEntry.created_by,
      posted_by: userId ?? originalEntry.posted_by,
      payroll_run_id: originalEntry.payroll_run_id,
    };

    // Mark original entry status as cancelled
    originalEntry.status = "cancelled";
    await originalEntry.save({ transaction });

    if (postingEnginePostCallback) {
      return postingEnginePostCallback(reversalDoc, transaction);
    }

    throw new AppError("Posting engine callback required for reversal execution", 500);
  }
}
