import "../../../database/Models/relations";
import EmployeeContract from "../../../database/Models/contracts";
import Shift from "../../../database/Models/shift.model";
import Employee from "../../../database/Models/employee";
import { getAutoAbsenceConfig } from "./config";
import { AbsenceLockService } from "./absenceLock.service";
import { ShiftValidationService } from "./shiftValidation.service";
import { AttendanceValidationService } from "./attendanceValidation.service";
import { LeaveValidationService } from "./leaveValidation.service";
import { PermissionValidationService } from "./permissionValidation.service";
import { AbsenceCreationService } from "./absenceCreation.service";

export interface ProcessingSummary {
  executionId: string;
  targetDate: string;
  employeesScanned: number;
  workingEmployees: number;
  attendanceFound: number;
  approvedLeaves: number;
  approvedPermissions: number;
  absencesCreated: number;
  skippedExisting: number;
  skippedNonWorking: number;
  errorsCount: number;
  executionTimeMs: number;
}

export class AbsenceDetectionEngine {
  /**
   * Primary Orchestration Engine for Automatic Absence Detection.
   * Scalable to 50,000+ employees using chunked batch processing and low memory footprint.
   */
  static async runEngine(customDateStr?: string): Promise<ProcessingSummary | null> {
    const startTime = Date.now();
    const config = getAutoAbsenceConfig();
    const executionId = `abs-exec-${Date.now()}`;

    // 1. Acquire Distributed Advisory Lock to prevent concurrent execution in clusters
    const lockAcquired = await AbsenceLockService.acquireLock();
    if (!lockAcquired) {
      console.log(`⚠️ [AbsenceEngine] Lock active on another instance. Skipping execution ${executionId}`);
      return null;
    }

    try {
      // 2. Determine target date (default to lookback days, e.g., yesterday)
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() - config.lookbackDays);
      const targetDateStr = customDateStr || targetDate.toISOString().split("T")[0];

      console.log(`🚀 [AbsenceEngine] Started execution ${executionId} for Date: ${targetDateStr}`);

      const summary: ProcessingSummary = {
        executionId,
        targetDate: targetDateStr,
        employeesScanned: 0,
        workingEmployees: 0,
        attendanceFound: 0,
        approvedLeaves: 0,
        approvedPermissions: 0,
        absencesCreated: 0,
        skippedExisting: 0,
        skippedNonWorking: 0,
        errorsCount: 0,
        executionTimeMs: 0,
      };

      // 3. Pre-fetch company official holidays for the target date
      const holidaySet = await ShiftValidationService.getHolidaysForDate(targetDateStr);
      const deductDays = await AbsenceCreationService.getDefaultDeductDays(config.defaultAbsenceTypeId);

      // 4. Fetch total active employee contracts for processing
      const activeContracts = await EmployeeContract.findAll({
        where: { is_active: true },
        include: [
          { model: Shift },
          { model: Employee, attributes: ["id", "full_name", "code", "is_active"] },
        ],
      });

      // Filter active non-deleted employees
      const validContracts = activeContracts.filter(
        (c: any) => c.Employee && c.Employee.is_active && !c.Employee.is_deleted
      );

      summary.employeesScanned = validContracts.length;
      console.log(`📊 [AbsenceEngine] Total active employees scanned: ${summary.employeesScanned}`);

      // 5. Process in chunks of batchSize (e.g. 500 employees per iteration)
      const chunkSize = config.batchSize || 500;
      for (let i = 0; i < validContracts.length; i += chunkSize) {
        const chunk = validContracts.slice(i, i + chunkSize);
        const chunkEmployeeIds = chunk.map((c: any) => c.employee_id);

        // Batch load validations in single queries for this chunk
        const [attendedSet, leaveSet, permissionSet, existingAbsenceSet] = await Promise.all([
          AttendanceValidationService.getAttendedEmployeeIds(targetDateStr, chunkEmployeeIds),
          LeaveValidationService.getOnLeaveEmployeeIds(targetDateStr, chunkEmployeeIds),
          PermissionValidationService.getHasPermissionEmployeeIds(targetDateStr, chunkEmployeeIds),
          AbsenceCreationService.getExistingAbsenceEmployeeIds(targetDateStr, chunkEmployeeIds),
        ]);

        // Process each employee independently for fault tolerance
        for (const contract of chunk) {
          const empId = contract.employee_id;

          try {
            // Step 1 — Validate working day (Shift & Holidays)
            const isWorking = ShiftValidationService.isWorkingDay(targetDateStr, contract.Shift, holidaySet);
            if (!isWorking) {
              summary.skippedNonWorking++;
              continue;
            }
            summary.workingEmployees++;

            // Step 2 — Validate attendance
            if (attendedSet.has(empId)) {
              summary.attendanceFound++;
              continue;
            }

            // Step 3 — Validate approved leave
            if (leaveSet.has(empId)) {
              summary.approvedLeaves++;
              continue;
            }

            // Step 4 — Validate approved permission / mission / WFH
            if (permissionSet.has(empId)) {
              summary.approvedPermissions++;
              continue;
            }

            // Check if absence is already recorded
            if (existingAbsenceSet.has(empId)) {
              summary.skippedExisting++;
              continue;
            }

            // Step 5 — Create Absence Record (Idempotent DB Insert)
            const created = await AbsenceCreationService.createAutoAbsence(
              empId,
              targetDateStr,
              config.defaultAbsenceTypeId,
              deductDays,
              executionId
            );

            if (created) {
              summary.absencesCreated++;
            } else {
              summary.skippedExisting++;
            }
          } catch (empErr: any) {
            summary.errorsCount++;
            console.error(
              `❌ [AbsenceEngine] Error processing Employee #${empId} [${contract.Employee?.full_name}]:`,
              empErr?.message
            );
            // Fault Tolerance: Continue loop for remaining employees!
          }
        }
      }

      summary.executionTimeMs = Date.now() - startTime;

      console.log(`✅ [AbsenceEngine] Completed execution ${executionId}:`, JSON.stringify(summary, null, 2));

      return summary;
    } finally {
      // Always release lock
      await AbsenceLockService.releaseLock();
    }
  }
}
