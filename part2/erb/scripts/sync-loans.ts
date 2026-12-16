import dotenv from "dotenv";
dotenv.config();

import "../database/Models/relations";
import { sequelize } from "../database/db.connection";
import EmployeeAdvanceLoan from "../database/Models/employee_loans";
import Employee from "../database/Models/employee";
import JournalEntry from "../database/Models/journal_entries";
import { journalEntryService } from "../src/modules/journal_entries/journalEntry.service";
import { accountResolver } from "../src/service/accounting/accountResolver.service";

async function run() {
  console.log("🔄 Starting sync for approved loans...");
  const [rawLoans]: any = await sequelize.query("SELECT * FROM employee_advances_loans WHERE is_deleted = false");
  console.log(`Found ${rawLoans.length} loans via raw SQL.`);
  for (const l of rawLoans) {
    console.log(`Loan #${l.id}, employee_id: ${l.employee_id}, approval_status: '${l.approval_status}', amount: ${l.amount}`);

    const [existingJes]: any = await sequelize.query(`SELECT * FROM journal_entries WHERE reference_type = 'employee_loan' AND reference_id = ${l.id} AND is_deleted = false`);
    if (existingJes.length > 0) {
      console.log(`Loan #${l.id} already has JE #${existingJes[0].id}`);
      continue;
    }

    if (l.approval_status === "approved" || l.status === "active") {
      const loanObj = await EmployeeAdvanceLoan.findByPk(l.id, {
        include: [{ model: Employee, attributes: ["id", "full_name", "code"] }],
      });
      if (loanObj) {
        const amount = parseFloat(String(l.amount));
        const loanAcc = await accountResolver.resolveEmployeeAccount("loans", l.employee_id);
        const cashAcc = await accountResolver.getSystemAccount(accountResolver.cashBankCode);

        const entry = await journalEntryService.createJournalEntry({
          entry_type: "loan_grant",
          description: `صرف ${l.type === "loan" ? "قرض" : "سلفة"} – ${(loanObj as any).Employee?.full_name ?? `موظف #${l.employee_id}`}`,
          reference_type: "employee_loan",
          reference_id: l.id,
          lines: [
            {
              account_id: loanAcc.id,
              debit: amount,
              credit: 0,
              employee_id: l.employee_id,
              description: `سلف موظفين – ${(loanObj as any).Employee?.full_name ?? ""}`,
            },
            {
              account_id: cashAcc.id,
              debit: 0,
              credit: amount,
              employee_id: l.employee_id,
              description: "الصندوق/البنك",
            },
          ],
          created_by: 1,
        });

        console.log(`✅ Created JE #${entry?.id} for loan #${l.id}!`);
      }
    }
  }

  const allEntries = await JournalEntry.findAll();
  console.log(`Total Journal Entries in DB now: ${allEntries.length}`);
  process.exit(0);
}

run().catch((e) => {
  console.error("❌ Error running sync:", e);
  process.exit(1);
});
