import EmployeeAbsence from "../../../database/Models/absences";
import AbsenceType from "../../../database/Models/absence_type";
import Employee from "../../../database/Models/employee";
import { Op } from "sequelize";
import { sequelize } from "../../../database/db.connection";

export class AbsenceCreationService {
  /**
   * Batch fetch existing absence employee IDs for target date.
   */
  static async getExistingAbsenceEmployeeIds(
    targetDateStr: string,
    employeeIds: number[]
  ): Promise<Set<number>> {
    if (employeeIds.length === 0) return new Set();

    const records = await EmployeeAbsence.findAll({
      where: {
        absence_date: targetDateStr,
        employee_id: { [Op.in]: employeeIds },
        is_deleted: false,
      },
      attributes: ["employee_id"],
      raw: true,
    });

    return new Set<number>(records.map((r: any) => Number(r.employee_id)));
  }

  /**
   * Get default deduction days from AbsenceType configuration.
   */
  static async getDefaultDeductDays(absenceTypeId: number): Promise<number> {
    const type = await AbsenceType.findByPk(absenceTypeId);
    return type ? Number(type.deduct_days) || 1 : 1;
  }

  /**
   * Safely create employee absence record with database transaction and conflict handling.
   */
  static async createAutoAbsence(
    employeeId: number,
    targetDateStr: string,
    absenceTypeId: number,
    deductDays: number,
    executionId: string
  ): Promise<boolean> {
    const transaction = await sequelize.transaction();

    try {
      // Double-check existence inside transaction to prevent race conditions
      const existing = await EmployeeAbsence.findOne({
        where: {
          employee_id: employeeId,
          absence_date: targetDateStr,
          is_deleted: false,
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (existing) {
        await transaction.rollback();
        return false; // Skipped (already exists)
      }

      const emp: any = await Employee.findByPk(employeeId, {
        attributes: ["id", "company_id"],
        transaction,
      });

      await EmployeeAbsence.create(
        {
          employee_id: employeeId,
          absence_type_id: absenceTypeId,
          company_id: emp?.company_id ?? null,
          absence_date: new Date(targetDateStr),
          deduction_days: deductDays,
          notes: `غياب آلي بدون إذن - رقم العملية: ${executionId}`,
          source: "AUTO",
          created_by_system: true,
          execution_id: executionId,
          is_deleted: false,
        },
        { transaction }
      );

      await transaction.commit();
      return true; // Successfully created
    } catch (err: any) {
      await transaction.rollback();
      // If PostgreSQL unique constraint was hit by a race condition, return false
      if (err?.name === "SequelizeUniqueConstraintError") {
        return false;
      }
      throw err;
    }
  }
}
