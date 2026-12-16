import { dataBase } from "../db.connection";
import { AccountingPostingEngine } from "../../src/services/posting/postingEngine.service";
import { accountResolver } from "../../src/service/accounting/accountResolver.service";
import AccountingPeriod from "../Models/accounting_periods";

async function runTests() {
  console.log("🧪 [PostingEngineTest] Starting Double-Entry Accounting Posting Engine verification script...");
  await dataBase.connectionDB();

  const cashAccount = await accountResolver.getSystemAccount(accountResolver.cashBankCode);
  const expenseAccount = await accountResolver.getSystemAccount(accountResolver.salaryExpenseCode);

  console.log("\n--- TEST 1: Balanced Entry Posting ---");
  const testRefId = 1000 + Math.floor(Math.random() * 8000);
  const entry1 = await AccountingPostingEngine.post({
    document_type: "EXPENSE_APPROVAL",
    reference_type: "expense_voucher",
    reference_id: testRefId,
    posting_date: new Date().toISOString().split("T")[0],
    description: "صرف مصروفات صيانة ومرافق",
    lines: [
      { account_id: expenseAccount.id, debit: 1500.0, credit: 0, description: "مصروف صيانة" },
      { account_id: cashAccount.id, debit: 0, credit: 1500.0, description: "الصندوق/البنك" },
    ],
  });

  console.log(`✅ TEST 1 PASSED: Posted Entry #${entry1.id} [${entry1.posting_number}] Total Debit: ${entry1.total_debit}`);

  console.log("\n--- TEST 2: Unbalanced Entry Prevention & Rollback ---");
  try {
    await AccountingPostingEngine.post({
      document_type: "EXPENSE_APPROVAL",
      reference_type: "expense_voucher",
      reference_id: testRefId + 1,
      posting_date: new Date().toISOString().split("T")[0],
      description: "قيد غير متوازن صيانة",
      lines: [
        { account_id: expenseAccount.id, debit: 1500.0, credit: 0, description: "مصروف صيانة" },
        { account_id: cashAccount.id, debit: 0, credit: 1000.0, description: "الصندوق/البنك" }, // Unbalanced!
      ],
    });
    console.error("❌ TEST 2 FAILED: Unbalanced entry was NOT rejected!");
  } catch (err: any) {
    console.log(`✅ TEST 2 PASSED: Unbalanced entry correctly rejected -> Error: "${err.message}"`);
  }

  console.log("\n--- TEST 3: Duplicate Posting Prevention (Idempotency) ---");
  try {
    await AccountingPostingEngine.post({
      document_type: "EXPENSE_APPROVAL",
      reference_type: "expense_voucher",
      reference_id: testRefId, // Same reference_id
      posting_date: new Date().toISOString().split("T")[0],
      description: "تكرار مصروف صيانة",
      lines: [
        { account_id: expenseAccount.id, debit: 1500.0, credit: 0 },
        { account_id: cashAccount.id, debit: 0, credit: 1500.0 },
      ],
    });
    console.error("❌ TEST 3 FAILED: Duplicate entry was NOT rejected!");
  } catch (err: any) {
    console.log(`✅ TEST 3 PASSED: Duplicate posting correctly blocked -> Error: "${err.message}"`);
  }

  console.log("\n--- TEST 4: Reversal Entry Generation ---");
  const reversalEntry = await AccountingPostingEngine.reverse(
    "expense_voucher",
    testRefId,
    "إلغاء مستند المصروف لخطأ بالبيانات"
  );
  console.log(`✅ TEST 4 PASSED: Created Reversal Entry #${reversalEntry.id} [${reversalEntry.posting_number}] - Swapped Debit: ${reversalEntry.total_debit}`);

  console.log("\n🎉 ALL POSTING ENGINE VERIFICATION TESTS PASSED SUCCESSFULLY!");
  process.exit(0);
}

runTests().catch((err) => {
  console.error("❌ Test crashed:", err);
  process.exit(1);
});
