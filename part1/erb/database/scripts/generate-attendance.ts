/**
 * Generate realistic attendance records for ahmed1@gmail.com
 * from 2026-05-06 until today (2026-08-06).
 *
 * Usage: npm run generate:attendance
 */
import dotenv from "dotenv";
import { sequelize } from "../db.connection";
import "../Models/relations";

import Employee from "../Models/employee";
import EmployeeContract from "../Models/contracts";
import Shift from "../Models/shift.model";
import Attendance from "../Models/attendance";
import EmployeeAbsence from "../Models/absences";
import AbsenceType from "../Models/absence_type";
import Holiday from "../Models/official_holiday";
import { PayrollAccumulatorService } from "../../src/modules/payroll_summary/payroll_accumulator.service";
import {
  calculateLateHours,
  roundHours,
  timeToMinutes,
} from "../../src/modules/attendance/attendanceTime.utils";

dotenv.config();

const DAY_KEYS = [
  "sunday",  "monday",  "tuesday",  "wednesday",
  "thursday","friday",  "saturday",
];
const DAY_KEYS_SHORT = [
  "sun","mon","tue","wed","thu","fri","sat",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function fmtTime(totalMin: number): string {
  const h = Math.floor(totalMin / 60) % 24;
  const m = Math.floor(totalMin % 60);
  return `${pad2(h)}:${pad2(m)}:00`;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function isWorkDay(dayIndex: number, workDays: any): boolean {
  if (Array.isArray(workDays)) {
    const dayShort = DAY_KEYS_SHORT[dayIndex];
    const dayLong  = DAY_KEYS[dayIndex];
    return workDays.includes(dayShort) || workDays.includes(dayLong);
  }
  if (typeof workDays === "object" && workDays !== null) {
    const dayShort = DAY_KEYS_SHORT[dayIndex];
    const dayLong  = DAY_KEYS[dayIndex];
    return !!(workDays[dayShort] || workDays[dayLong]);
  }
  return dayIndex !== 5 && dayIndex !== 6;
}

async function run() {
  console.log("╔══════════════════════════════════════════════╗");
  console.log("║   Automatic Attendance Generation Script     ║");
  console.log("╚══════════════════════════════════════════════╝\n");

  const transaction = await sequelize.transaction();

  try {
    // 1. Find the employee
    const employee = await Employee.findOne({
      where: { email: "ahmed1@gmail.com", is_deleted: false },
      transaction,
    });

    if (!employee) {
      throw new Error("Employee with email ahmed1@gmail.com not found!");
    }
    console.log(`✓ Employee: ${employee.full_name} (ID: ${employee.id})`);

    // 2. Read active contract
    const contract = await EmployeeContract.findOne({
      where: { employee_id: employee.id, status: "active", is_deleted: false },
      transaction,
    });
    if (!contract) throw new Error("No active contract found!");

    // 3. Read shift
    const shift = await Shift.findByPk(contract.shift_id, { transaction });
    if (!shift) throw new Error("Shift not found!");

    const shiftStartMin = timeToMinutes(shift.start_time);
    const shiftEndMin   = timeToMinutes(shift.end_time);
    const graceMins     = Number(shift.grace_minutes) || 0;

    console.log(`✓ Shift: ${shift.name} (${shift.start_time} → ${shift.end_time}), Grace: ${graceMins} min`);
    console.log(`✓ Work Days: ${JSON.stringify(shift.work_days)}`);

    // 4. Holidays
    const holidays = await Holiday.findAll({ where: { is_deleted: false }, transaction });
    const holidaySet = new Set<string>();
    for (const h of holidays) {
      const hStart = new Date(String(h.start_date).slice(0, 10));
      for (let d = 0; d < (h.days_count || 1); d++) {
        const dt = new Date(hStart);
        dt.setDate(dt.getDate() + d);
        holidaySet.add(fmtDate(dt));
      }
    }

    // 5. Ensure absence type exists
    let absenceType = await AbsenceType.findOne({ where: { is_deleted: false }, transaction });
    if (!absenceType) {
      absenceType = await AbsenceType.create(
        { name: "غياب بدون إذن", deduct_days: 1.0, requires_permission: false, is_deleted: false },
        { transaction }
      );
    }

    // 6. Date range: 2026-05-06 → today
    const START = new Date("2026-05-06");
    const END   = new Date();

    console.log(`✓ Date Range: ${fmtDate(START)} → ${fmtDate(END)}\n`);

    // Build eligible days
    const eligibleDays: string[] = [];
    let weekendSkip = 0;
    let holidaySkip = 0;
    let alreadyExist = 0;

    const cur = new Date(START);
    while (cur <= END) {
      const ds = fmtDate(cur);
      const di = cur.getDay();

      if (!isWorkDay(di, shift.work_days)) {
        weekendSkip++;
      } else if (holidaySet.has(ds)) {
        holidaySkip++;
      } else {
        const exists = await Attendance.findOne({
          where: { employee_id: employee.id, work_date: ds, is_deleted: false },
          transaction,
        });
        if (exists) {
          alreadyExist++;
        } else {
          eligibleDays.push(ds);
        }
      }
      cur.setDate(cur.getDate() + 1);
    }

    console.log(`  Eligible working days to generate: ${eligibleDays.length}`);
    console.log(`  Already existing (skipped):        ${alreadyExist}`);
    console.log(`  Weekend days skipped:              ${weekendSkip}`);
    console.log(`  Holidays skipped:                  ${holidaySkip}\n`);

    // 7. Pick exactly 2 random absent days
    const absentSet = new Set<string>();
    if (eligibleDays.length >= 2) {
      const shuffled = [...eligibleDays].sort(() => 0.5 - Math.random());
      absentSet.add(shuffled[0]);
      absentSet.add(shuffled[1]);
    }

    let presentCount = 0;
    let absentCount  = 0;

    for (const ds of eligibleDays) {
      const dateObj = new Date(ds);
      const month   = dateObj.getMonth() + 1;
      const year    = dateObj.getFullYear();

      if (absentSet.has(ds)) {
        // ABSENT
        await EmployeeAbsence.create(
          {
            employee_id: employee.id,
            absence_type_id: absenceType.id,
            absence_date: dateObj,
            deduction_days: 1.0,
            notes: "غياب تلقائي — اختبار النظام",
            is_deleted: false,
          },
          { transaction }
        );
        absentCount++;
        console.log(`  ✗ ${ds}  ABSENT`);
      } else {
        // PRESENT — realistic check-in/out
        const ciOffset = randInt(-5, 15);
        const ciMin    = shiftStartMin + ciOffset;
        const coOffset = randInt(0, 15);
        const coMin    = shiftEndMin + coOffset;

        const lateHrs  = calculateLateHours(ciMin, shiftStartMin, graceMins);
        const workHrs  = roundHours((coMin - ciMin) / 60);
        const otHrs    = coMin > shiftEndMin ? roundHours((coMin - shiftEndMin) / 60) : 0;

        await Attendance.create(
          {
            employee_id:   employee.id,
            department_id: contract.department_id,
            work_date:     ds,
            check_in:      fmtTime(ciMin),
            check_out:     fmtTime(coMin),
            late_hours:    lateHrs,
            working_hours: workHrs,
            overtime_hours: otHrs,
            notes:         "حضور تلقائي — QR simulation",
            is_deleted:    false,
          },
          { transaction }
        );

        // PayrollAccumulator sync
        await PayrollAccumulatorService.incrementAttendedDays(employee.id, month, year, 1);
        if (otHrs > 0) {
          await PayrollAccumulatorService.incrementOvertime(employee.id, month, year, otHrs);
        }

        presentCount++;
        console.log(`  ✓ ${ds}  IN ${fmtTime(ciMin)}  OUT ${fmtTime(coMin)}  Work ${workHrs}h  Late ${lateHrs}h  OT ${otHrs}h`);
      }
    }

    await transaction.commit();

    console.log("\n╔══════════════════════════════════════════════╗");
    console.log("║          ATTENDANCE GENERATION SUMMARY        ║");
    console.log("╠══════════════════════════════════════════════╣");
    console.log(`║  Employee:        ${employee.full_name}`);
    console.log(`║  Date Range:      ${fmtDate(START)} → ${fmtDate(END)}`);
    console.log(`║  Present Days:    ${presentCount}`);
    console.log(`║  Absent Days:     ${absentCount}`);
    console.log(`║  Weekend Skipped: ${weekendSkip}`);
    console.log(`║  Holiday Skipped: ${holidaySkip}`);
    console.log(`║  Already Existed: ${alreadyExist}`);
    console.log(`║  Total Created:   ${presentCount + absentCount}`);
    console.log("╚══════════════════════════════════════════════╝\n");

    process.exit(0);
  } catch (error) {
    await transaction.rollback();
    console.error("✗ FAILED:", error);
    process.exit(1);
  }
}

run();
