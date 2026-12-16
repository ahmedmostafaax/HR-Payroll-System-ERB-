import Holiday from "../../../database/Models/official_holiday";
import { Op } from "sequelize";

export class ShiftValidationService {
  /**
   * Batch fetch active holidays for the target date.
   */
  static async getHolidaysForDate(targetDateStr: string): Promise<Set<string>> {
    const target = new Date(targetDateStr);
    const holidays = await Holiday.findAll({
      where: {
        is_deleted: false,
        start_date: { [Op.lte]: targetDateStr },
      },
    });

    const activeHolidays = new Set<string>();
    for (const h of holidays) {
      const hStart = new Date(h.start_date);
      const hEnd = new Date(hStart);
      hEnd.setDate(hEnd.getDate() + Math.max(1, h.days_count) - 1);

      if (target >= hStart && target <= hEnd) {
        activeHolidays.add(targetDateStr);
        break;
      }
    }

    return activeHolidays;
  }

  /**
   * Determine if a date is a scheduled working day for an employee shift.
   */
  static isWorkingDay(
    targetDateStr: string,
    shift: { work_days?: any } | null,
    holidaySet: Set<string>
  ): boolean {
    // 1. If today is an official holiday -> Not a working day
    if (holidaySet.has(targetDateStr)) {
      return false;
    }

    if (!shift || !shift.work_days) {
      return true; // Default to working day if shift is unspecified
    }

    const dayOfWeekIndex = new Date(targetDateStr).getDay(); // 0 = Sunday, 1 = Monday ...
    const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const currentDayName = dayNames[dayOfWeekIndex];

    const workDays = shift.work_days;
    if (Array.isArray(workDays)) {
      return workDays.map((d) => String(d).toLowerCase()).includes(currentDayName);
    } else if (typeof workDays === "object" && workDays !== null) {
      return Boolean((workDays as Record<string, boolean>)[currentDayName]);
    }

    return true;
  }
}
