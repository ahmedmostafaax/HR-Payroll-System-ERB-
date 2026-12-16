import { Request, Response, NextFunction } from "express";
import EmployeeDeduction from "../../../database/Models/employee_deductions";
import Employee from "../../../database/Models/employee";
import { checkItemFound } from "../../middleware/chickiItemFound";
import { ApiFeatures } from "../../utils/apiFeatures";
import { formatResponse } from "../../utils/responseFormatter";
import { assertPeriodOpenForDate } from "../../utils/periodGuard";
import { auditFromRequest, toAuditSnapshot } from "../../service/audit/auditHelpers";
import { assertCanChangeApprovalStatus } from "../../utils/approvalGuard";
import { AppError } from "../../utils/appError";
import {
  parsePeriod,
  stripPeriodKeys,
  deductionPeriodWhere,
  mergePeriodWhere,
} from "../../utils/periodFilter";
import {
  assertEmployeeInScope,
  getEffectiveCompanyId,
} from "../../utils/companyScope";

class EmployeeDeductionsLogic {
  async createDeduction(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { employee_id, reason, amount, deduction_date, payment_month, payment_year } = req.body;

      await assertPeriodOpenForDate(deduction_date);
      const employee: any = await assertEmployeeInScope(employee_id, req);

      const dDate = new Date(deduction_date);
      const computedMonth = payment_month ? Number(payment_month) : dDate.getMonth() + 1;
      const computedYear = payment_year ? Number(payment_year) : dDate.getFullYear();

      const deduction = await EmployeeDeduction.create({
        employee_id,
        company_id: employee.company_id ?? null,
        reason,
        amount,
        deduction_date,
        is_deducted: false,
        payment_month: computedMonth,
        payment_year: computedYear,
        approval_status: "pending",
      });

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "EmployeeDeduction",
        entityId: deduction.id,
        newValues: toAuditSnapshot(deduction),
      });

      res.status(201).json(
        formatResponse(201, "Employee deduction created successfully", deduction)
      );
    } catch (error) {
      next(error);
    }
  }

  async allDeductions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const period = parsePeriod(req.query as Record<string, unknown>);
      const query = stripPeriodKeys(req.query as Record<string, unknown>);
      const scopedCompanyId = getEffectiveCompanyId(req, req.query.company_id);

      const features = new ApiFeatures(query)
        .filter()
        .search(["reason", "payment_month", "payment_year", "approval_status", "$Employee.full_name$", "$Employee.code$"])
        .sort()
        .fields()
        .pagination();

      mergePeriodWhere(
        features,
        period,
        period ? deductionPeriodWhere(period) : null
      );

      features.queryOptions.where = {
        ...features.queryOptions.where,
        is_deleted: false,
      };

      const { rows: deductions, count: totalItems } =
        await EmployeeDeduction.findAndCountAll({
          ...features.queryOptions,
          subQuery: false,
          include: [
            {
              model: Employee,
              attributes: ["id", "full_name", "code", "company_id"],
              ...(scopedCompanyId !== null
                ? { where: { company_id: scopedCompanyId, is_deleted: false }, required: true }
                : {}),
            },
          ],
        });

      const totalPages = Math.ceil(totalItems / features.pageLimit);

      res.status(200).json(
        formatResponse(200, "Employee deductions retrieved successfully", deductions, {
          page: features.pageNumber,
          limit: features.pageLimit,
          totalItems,
          totalPages,
        })
      );
    } catch (error) {
      next(error);
    }
  }

  async singleDeduction(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const foundDeduction: any = await checkItemFound.checkItem(id, EmployeeDeduction);
      await assertEmployeeInScope(foundDeduction.employee_id, req);

      const deduction = await EmployeeDeduction.findOne({
        where: { id, is_deleted: false },
        include: [{ model: Employee, attributes: ["id", "full_name", "code", "company_id"] }],
      });

      res
        .status(200)
        .json(formatResponse(200, "Employee deduction retrieved successfully", deduction));
    } catch (error) {
      next(error);
    }
  }

  async updateDeduction(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const deduction = await checkItemFound.checkItem(id, EmployeeDeduction);
      await assertEmployeeInScope(deduction.employee_id, req);
      if (req.body.employee_id && req.body.employee_id !== deduction.employee_id) {
        await assertEmployeeInScope(req.body.employee_id, req);
      }
      const oldSnapshot = toAuditSnapshot(deduction);

      if (req.body.deduction_date) {
        await assertPeriodOpenForDate(req.body.deduction_date);
      } else {
        await assertPeriodOpenForDate(deduction.deduction_date);
      }

      if (req.body.approval_status) {
        assertCanChangeApprovalStatus(req);
      }

      const updates = { ...req.body };
      if (req.body.approval_status === "approved" || req.body.approval_status === "rejected") {
        updates.approved_by = req.user?.id ?? null;
        updates.approved_at = new Date();
      }

      await deduction.update(updates);

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "EmployeeDeduction",
        entityId: deduction.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(deduction),
      });

      res
        .status(200)
        .json(formatResponse(200, "Employee deduction updated successfully", deduction));
    } catch (error) {
      next(error);
    }
  }

  async deleteDeduction(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const deduction = await checkItemFound.checkItem(id, EmployeeDeduction);
      await assertEmployeeInScope(deduction.employee_id, req);
      await assertPeriodOpenForDate(deduction.deduction_date);

      if (deduction.is_deducted) {
        throw new AppError("لا يمكن حذف خصم تم إدراجه وتصفيته بالفعل في مسير الرواتب", 400);
      }

      const oldSnapshot = toAuditSnapshot(deduction);
      await deduction.update({ is_deleted: true });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "EmployeeDeduction",
        entityId: deduction.id,
        oldValues: oldSnapshot,
      });

      res
        .status(200)
        .json(formatResponse(200, "Employee deduction deleted successfully"));
    } catch (error) {
      next(error);
    }
  }
}

export const employeeDeductionsLogic = new EmployeeDeductionsLogic();
