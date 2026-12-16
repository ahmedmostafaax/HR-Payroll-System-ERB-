import { Transaction } from "sequelize";
import JournalEntry from "../../../database/Models/journal_entries";
import JournalLine from "../../../database/Models/journal_lines";
import Account from "../../../database/Models/Account";
import { AccountingPostingEngine } from "../../services/posting/postingEngine.service";

export interface JournalLineInput {
  account_id: number;
  debit?: number;
  credit?: number;
  description?: string | null;
  employee_id?: number | null;
  cost_center_id?: number | null;
}

export interface CreateJournalEntryInput {
  entry_type: string;
  description: string;
  lines: JournalLineInput[];
  payroll_run_id?: number | null;
  reference_type?: string | null;
  reference_id?: number | null;
  posting_date?: string | Date;
  status?: "draft" | "posted" | "cancelled";
  created_by?: number | null;
  company_id?: number | null;
}

class JournalEntryService {
  /**
   * Delegates creation to the Centralized Double-Entry Accounting Posting Engine.
   */
  async createJournalEntry(
    input: CreateJournalEntryInput,
    externalTransaction?: Transaction
  ) {
    const refType = input.reference_type || "manual_entry";
    const refId = input.reference_id || Math.floor(Date.now() + Math.random() * 1000);

    const doc = {
      document_type: (input.entry_type || "MANUAL_JOURNAL").toUpperCase(),
      reference_type: refType,
      reference_id: refId,
      posting_date: input.posting_date || new Date(),
      description: input.description,
      lines: input.lines.map((l) => ({
        account_id: l.account_id,
        debit: l.debit || 0,
        credit: l.credit || 0,
        description: l.description || input.description,
        employee_id: l.employee_id ?? null,
        cost_center_id: l.cost_center_id ?? null,
      })),
      created_by: input.created_by ?? null,
      payroll_run_id: input.payroll_run_id ?? null,
      company_id: input.company_id ?? null,
    };

    const entry = await AccountingPostingEngine.post(doc, externalTransaction);

    return JournalEntry.findByPk(entry.id, {
      include: [
        {
          model: JournalLine,
          as: "lines",
          include: [{ model: Account, as: "account", attributes: ["id", "code", "name"] }],
        },
      ],
      transaction: externalTransaction,
    });
  }
}

export const journalEntryService = new JournalEntryService();
