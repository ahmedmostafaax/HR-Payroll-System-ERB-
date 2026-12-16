import { dataBase } from "../db.connection";
import { AbsenceDetectionEngine } from "../../src/services/absence/absenceDetectionEngine.service";

async function runTest() {
  console.log("🧪 [AutoAbsenceTest] Starting verification script...");
  await dataBase.connectionDB();

  const testDate = new Date();
  testDate.setDate(testDate.getDate() - 1);
  const testDateStr = testDate.toISOString().split("T")[0];

  console.log(`\n--- RUN 1: Normal Execution for Date (${testDateStr}) ---`);
  const summary1 = await AbsenceDetectionEngine.runEngine(testDateStr);
  console.log("Summary Run 1:", summary1);

  console.log(`\n--- RUN 2: Idempotency Re-run Execution for Same Date (${testDateStr}) ---`);
  const summary2 = await AbsenceDetectionEngine.runEngine(testDateStr);
  console.log("Summary Run 2 (Should create 0 new absences):", summary2);

  if (summary2) {
    if (summary2.absencesCreated === 0) {
      console.log("✅ SUCCESS: Idempotency verified! 0 duplicate absences created on re-run.");
    } else {
      console.error("❌ FAILURE: Idempotency failed! Created duplicate absences.");
    }
  }

  process.exit(0);
}

runTest().catch((err) => {
  console.error("❌ Test crashed:", err);
  process.exit(1);
});
