import LeaveRequest from "../../../database/Models/leave_requests";
import { Op } from "sequelize";

export class LeaveValidationService {
  /**
   * Batch fetch employee IDs who have approved leaves covering target date.
   */
  static async getOnLeaveEmployeeIds(
    targetDateStr: string,
    employeeIds: number[]
  ): Promise<Set<number>> {
    if (employeeIds.length === 0) return new Set();

    const leaves = await LeaveRequest.findAll({
      where: {
        employee_id: { [Op.in]: employeeIds },
        status: "approved",
        is_deleted: false,
        start_date: { [Op.lte]: targetDateStr },
        end_date: { [Op.gte]: targetDateStr },
      },
      attributes: ["employee_id"],
      raw: true,
    });

    return new Set<number>(leaves.map((l: any) => Number(l.employee_id)));
  }
}
