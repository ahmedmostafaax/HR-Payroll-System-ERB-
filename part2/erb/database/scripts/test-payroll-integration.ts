import { dataBase } from "../db.connection";
import PayrollRun from "../Models/payroll_runs";
import JournalEntry from "../Models/journal_entries";
import JournalLine from "../Models/journal_lines";
import { payrollDetailsService } from "../../src/modules/payroll_details/payroll_details.services";
import { createPaymentJournalEntryForPayroll } from "../../src/service/accounting/payrollAccounting.service";
import { sequelize } from "../db.connection";

async function runPayrollIntegrationTest() {
  console.log("🧪 [PayrollIntegrationTest] Starting Payroll & Accounting Posting Engine integration test...");
  await dataBase.connectionDB();

  // Find or create test payroll run
  const month = 8;
  const year = 2026;

  let run: any = await PayrollRun.findOne({
    where: { month, year, is_deleted: false },
  });

  if (!run) {
    console.log(`📌 Creating test payroll run for ${month}/${year}...`);
    run = await PayrollRun.create({
      month,
      year,
      cutoff_day: 26,
      status: "draft",
    });
  } else {
    // Reset status to draft for testing
    await run.update({ status: "draft" });
    await JournalEntry.update({ is_deleted: true }, { where: { payroll_run_id: run.id } });
    await JournalEntry.update({ is_deleted: true }, { where: { reference_type: "payroll_run_payment", reference_id: run.id } });
  }

  // Recalculate details if needed
  console.log(`📌 Calculating payroll details for run #${run.id}...`);
  await payrollDetailsService.recalculateForAllEmployees(run.id).catch(() => {});

  if (run.status === "draft") {
    console.log(`\n--- STEP 1: Confirm Payroll Run (Draft -> Confirmed) ---`);
    await payrollDetailsService.confirmPayrollRun(run.id, 1);
    await run.reload();
  }

  console.log(`✅ Payroll Run status after confirmation: "${run.status}"`);

  // Verify Accrual Journal Entries
  const accrualEntries = await JournalEntry.findAll({
    where: { payroll_run_id: run.id, is_deleted: false, status: "posted" },
    include: [{ model: JournalLine, as: "lines" }],
  });

  console.log(`📊 Found ${accrualEntries.length} posted Journal Entries for Payroll Run #${run.id}:`);
  for (const entry of accrualEntries) {
    console.log(`   - JE #${entry.id} [${entry.posting_number}] Type: "${entry.entry_type}" | Total Debit: ${entry.total_debit} | Total Credit: ${entry.total_credit}`);
    const isBalanced = Math.abs(Number(entry.total_debit) - Number(entry.total_credit)) < 0.01;
    if (!isBalanced) {
      throw new Error(`❌ Unbalanced Journal Entry #${entry.id}!`);
    }
  }

  if (accrualEntries.length === 0) {
    throw new Error("❌ FAILURE: No Accrual Journal Entries created during payroll confirmation!");
  }
  console.log("✅ STEP 1 PASSED: Accrual Journal Entries created and balanced!");

  console.log(`\n--- STEP 2: Register Payment for Payroll Run (Confirmed -> Paid) ---`);
  const tx = await sequelize.transaction();
  try {
    await createPaymentJournalEntryForPayroll(run.id, 1, tx);
    await run.update({ status: "paid", processed_at: new Date() }, { transaction: tx });
    await tx.commit();
  } catch (err: any) {
    await tx.rollback();
    if (err?.status !== 409) throw err;
  }

  await run.reload();
  console.log(`✅ Payroll Run status after payment registration: "${run.status}"`);

  // Verify Payment Journal Entry
  const paymentEntry = await JournalEntry.findOne({
    where: {
      reference_type: "payroll_run_payment",
      reference_id: run.id,
      status: "posted",
      is_deleted: false,
    },
    include: [{ model: JournalLine, as: "lines" }],
  });

  if (!paymentEntry) {
    throw new Error("❌ FAILURE: No Payment Journal Entry created during payment registration!");
  }

  console.log(`✅ STEP 2 PASSED: Payment Journal Entry #${paymentEntry.id} [${paymentEntry.posting_number}] created successfully! Total Debit: ${paymentEntry.total_debit} | Total Credit: ${paymentEntry.total_credit}`);

  console.log("\n🎉 ALL PAYROLL & ACCOUNTING POSTING ENGINE INTEGRATION TESTS PASSED 100%!");
  process.exit(0);
}

runPayrollIntegrationTest().catch((err) => {
  console.error("❌ Payroll integration test crashed:", err);
  process.exit(1);
});
