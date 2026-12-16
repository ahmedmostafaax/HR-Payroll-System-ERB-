import Attendance from "../../../database/Models/attendance";
import { Op } from "sequelize";

export class AttendanceValidationService {
  /**
   * Batch fetch employee IDs who recorded attendance for target date.
   */
  static async getAttendedEmployeeIds(
    targetDateStr: string,
    employeeIds: number[]
  ): Promise<Set<number>> {
    if (employeeIds.length === 0) return new Set();

    const records = await Attendance.findAll({
      where: {
        work_date: targetDateStr,
        employee_id: { [Op.in]: employeeIds },
        is_deleted: false,
      },
      attributes: ["employee_id"],
      raw: true,
    });

    return new Set<number>(records.map((r: any) => Number(r.employee_id)));
  }
}
