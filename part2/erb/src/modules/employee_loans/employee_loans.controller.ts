import { Request, Response, NextFunction } from "express";
import EmployeeAdvanceLoan from "../../../database/Models/employee_loans";
import Employee from "../../../database/Models/employee";
import { checkItemFound } from "../../middleware/chickiItemFound";
import { ApiFeatures } from "../../utils/apiFeatures";
import { formatResponse } from "../../utils/responseFormatter";
import { sequelize } from "../../../database/db.connection";
import { erpEmitter, EVENTS } from "../../events/eventEmitter";
import { PayrollAccumulatorService } from "../payroll_summary/payroll_accumulator.service";
import { calculateLoanMonthlyDeduction } from "../payroll_summary/payroll_source.service";
import { assertPeriodOpenForDate } from "../../utils/periodGuard";
import { auditFromRequest, toAuditSnapshot } from "../../service/audit/auditHelpers";
import { assertCanChangeApprovalStatus } from "../../utils/approvalGuard";
import { AppError } from "../../utils/appError";
import {
  parsePeriod,
  stripPeriodKeys,
  dateFieldBetween,
  mergePeriodWhere,
} from "../../utils/periodFilter";
import {
  assertEmployeeInScope,
  getEffectiveCompanyId,
} from "../../utils/companyScope";

function loanMonthlyDeductionForRecord(loan: {
  type: "advance" | "loan";
  amount: number | string;
  paid_amount: number | string;
  installment_amount?: number | string | null;
  grant_date: Date | string;
}): { monthlyDeduction: number; month: number; year: number } {
  const grantDate = new Date(loan.grant_date);
  const monthlyDeduction = calculateLoanMonthlyDeduction({
    type: loan.type,
    amount: loan.amount,
    paid_amount: loan.paid_amount ?? 0,
    installment_amount: loan.installment_amount,
  });
  return {
    monthlyDeduction,
    month: grantDate.getMonth() + 1,
    year: grantDate.getFullYear(),
  };
}

class EmployeeLoansLogic {
  async createLoan(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      let { employee_id, type, amount, grant_date, installment_amount, paid_amount, status } = req.body;
      const user = (req as any).user;

      if (user?.employee_id) {
        employee_id = user.employee_id;
        status = "active";
        paid_amount = 0;
      } else if (!employee_id) {
        return next(new AppError("employee_id is required", 400));
      }

      await assertPeriodOpenForDate(grant_date);
      const employee: any = await assertEmployeeInScope(employee_id, req);

      const loan = await EmployeeAdvanceLoan.create({
        employee_id,
        company_id: employee.company_id ?? null,
        type,
        amount,
        grant_date,
        installment_amount,
        paid_amount: paid_amount || 0,
        status: status || "active",
        approval_status: "pending",
      });

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "EmployeeLoan",
        entityId: loan.id,
        newValues: toAuditSnapshot(loan),
      });

      res.status(201).json(
        formatResponse(201, "Employee loan/advance created successfully", loan)
      );
    } catch (error) {
      next(error);
    }
  }

  async allLoans(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const user = (req as any).user;
      const period = parsePeriod(req.query as Record<string, unknown>);
      const scopedQuery = stripPeriodKeys({ ...req.query } as Record<string, unknown>);
      const scopedCompanyId = getEffectiveCompanyId(req, req.query.company_id);

      if (user?.role === "EMPLOYEE") {
        if (!user.employee_id) {
          return next(new AppError("No employee profile linked to this account", 403));
        }
        scopedQuery.employee_id = String(user.employee_id);
      }

      const features = new ApiFeatures(scopedQuery)
        .filter()
        .search(["type", "status", "approval_status", "$Employee.full_name$", "$Employee.code$"])
        .sort()
        .fields()
        .pagination();

      mergePeriodWhere(
        features,
        period,
        period ? dateFieldBetween("grant_date", period) : null
      );

      const { rows: loans, count: totalItems } =
        await EmployeeAdvanceLoan.findAndCountAll({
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

      const totalPages = Math.ceil(
        totalItems / features.pageLimit
      );

      res.status(200).json(
        formatResponse(200, "success get all loans", loans, {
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

  async singleLoan(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const foundLoan: any = await checkItemFound.checkItem(id, EmployeeAdvanceLoan);

      const user = (req as any).user;
      if (user?.role === "EMPLOYEE") {
        if (foundLoan.employee_id !== user.employee_id) {
          return next(new AppError("You can only view your own loan requests", 403));
        }
      } else {
        await assertEmployeeInScope(foundLoan.employee_id, req);
      }

      const loan = await EmployeeAdvanceLoan.findOne({
        where: { id, is_deleted: false },
        include: [{ model: Employee, attributes: ["id", "full_name", "code", "company_id"] }]
      });

      res.status(200).json(
        formatResponse(200, "success get loan", loan)
      );
    } catch (error) {
      next(error);
    }
  }

  async updateLoan(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }
      const {
        employee_id,
        type,
        amount,
        grant_date,
        installment_amount,
        paid_amount,
        status,
        approval_status,
        rejection_reason,
        is_deleted,
      } = req.body;

      const loan: any = await checkItemFound.checkItem(
        id,
        EmployeeAdvanceLoan,
        { transaction }
      );

      await assertEmployeeInScope(loan.employee_id, req, transaction);

      const oldSnapshot = toAuditSnapshot(loan);
      const oldApprovalStatus = loan.approval_status;
      const oldAmount = parseFloat(String(loan.amount));

      await assertPeriodOpenForDate(loan.grant_date);
      if (grant_date !== undefined) {
        await assertPeriodOpenForDate(grant_date);
      }

      if (employee_id && employee_id !== loan.employee_id) {
        await assertEmployeeInScope(employee_id, req, transaction);
        loan.employee_id = employee_id;
      }

      loan.type = type ?? loan.type;
      loan.amount = amount ?? loan.amount;
      loan.grant_date = grant_date ?? loan.grant_date;
      if (installment_amount !== undefined) loan.installment_amount = installment_amount;
      if (paid_amount !== undefined) loan.paid_amount = paid_amount;
      loan.status = status ?? loan.status;
      if (is_deleted !== undefined) loan.is_deleted = is_deleted;

      let approvalChanged = false;
      const userRole = (req as any).user?.role;
      const userId = (req as any).user?.id;

      if (approval_status !== undefined && approval_status !== oldApprovalStatus) {
        assertCanChangeApprovalStatus(req);

        let newEffectiveStatus = oldApprovalStatus;

        if (approval_status === "approved") {
          if (userRole === "SUPER-ADMIN") {
            loan.hr_approved = true;
            loan.manager_approved = true;
            loan.hr_approved_by = userId;
            loan.manager_approved_by = userId;
            loan.approved_by = userId;
            loan.approved_at = new Date();
            loan.rejection_reason = null;
            newEffectiveStatus = "approved";
          } else if (userRole === "HR") {
            loan.hr_approved = true;
            loan.hr_approved_by = userId;
            if (loan.manager_approved) {
              newEffectiveStatus = "approved";
              loan.approved_by = userId;
              loan.approved_at = new Date();
              loan.rejection_reason = null;
            } else {
              newEffectiveStatus = "pending";
            }
          } else if (userRole === "ADMIN") {
            loan.manager_approved = true;
            loan.manager_approved_by = userId;
            if (loan.hr_approved) {
              newEffectiveStatus = "approved";
              loan.approved_by = userId;
              loan.approved_at = new Date();
              loan.rejection_reason = null;
            } else {
              newEffectiveStatus = "pending";
            }
          }
        } else if (approval_status === "rejected") {
          loan.hr_approved = false;
          loan.manager_approved = false;
          loan.rejection_reason = rejection_reason !== undefined ? rejection_reason || null : loan.rejection_reason;
          loan.approved_by = null;
          loan.approved_at = null;
          newEffectiveStatus = "rejected";
        }

        if (newEffectiveStatus !== oldApprovalStatus) {
          approvalChanged = true;
          loan.approval_status = newEffectiveStatus;
        }
      } else if (rejection_reason !== undefined && loan.approval_status === "rejected") {
        assertCanChangeApprovalStatus(req);
        loan.rejection_reason = rejection_reason || null;
      }

      await loan.save({ transaction });

      if (approvalChanged && loan.approval_status === "approved" && oldApprovalStatus !== "approved") {
        const { monthlyDeduction, month, year } = loanMonthlyDeductionForRecord(loan);
        if (monthlyDeduction > 0) {
          await PayrollAccumulatorService.incrementLoanDeduction(
            loan.employee_id,
            month,
            year,
            monthlyDeduction,
            transaction
          );
        }
      }

      if (approvalChanged && loan.approval_status !== "approved" && oldApprovalStatus === "approved") {
        const { monthlyDeduction, month, year } = loanMonthlyDeductionForRecord(loan);
        if (monthlyDeduction > 0) {
          await PayrollAccumulatorService.incrementLoanDeduction(
            loan.employee_id,
            month,
            year,
            -monthlyDeduction,
            transaction
          );
        }
      }

      await transaction.commit();

      if (approvalChanged && approval_status === "approved" && oldApprovalStatus !== "approved") {
        erpEmitter.emit(EVENTS.LOAN_CREATED, loan.id, req.user);
        erpEmitter.emit(EVENTS.LOAN_APPROVED, {
          employeeId: loan.employee_id,
          amount: parseFloat(String(loan.amount)),
          type: loan.type,
        });
      }

      if (approvalChanged && approval_status === "rejected" && oldApprovalStatus === "approved") {
        erpEmitter.emit(
          EVENTS.LOAN_DELETED,
          {
            loanId: loan.id,
            originalAmount: parseFloat(String(loan.amount)),
            employeeId: loan.employee_id,
            grantDate: loan.grant_date,
          },
          req.user
        );
      }

      const newAmount = parseFloat(String(loan.amount));
      if (
        amount !== undefined &&
        oldAmount !== newAmount &&
        loan.approval_status === "approved"
      ) {
        erpEmitter.emit(
          EVENTS.LOAN_UPDATED,
          {
            loanId: loan.id,
            oldAmount,
            newAmount,
            employeeId: loan.employee_id,
          },
          req.user
        );
      }

      let auditAction: "UPDATE" | "APPROVE" | "REJECT" = "UPDATE";
      if (approvalChanged) {
        if (approval_status === "approved") auditAction = "APPROVE";
        else if (approval_status === "rejected") auditAction = "REJECT";
      }

      await auditFromRequest(req, {
        action: auditAction,
        entityType: "EmployeeLoan",
        entityId: loan.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(loan),
      });

      res.status(200).json(
        formatResponse(
          200,
          "Employee loan updated successfully",
          loan
        )
      );
    } catch (error) {
      await transaction.rollback();
      next(error);
    }
  }

  async deleteLoan(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const loan: any = await checkItemFound.checkItem(
        id,
        EmployeeAdvanceLoan,
        { transaction }
      );

      await assertEmployeeInScope(loan.employee_id, req, transaction);

      const oldSnapshot = toAuditSnapshot(loan);

      await assertPeriodOpenForDate(loan.grant_date);

      const wasDeleted = loan.is_deleted;
      const wasApproved = loan.approval_status === "approved";

      loan.is_deleted = !loan.is_deleted;
      await loan.save({ transaction });

      if (loan.is_deleted && !wasDeleted && wasApproved) {
        const { monthlyDeduction, month, year } = loanMonthlyDeductionForRecord(loan);
        if (monthlyDeduction > 0) {
          await PayrollAccumulatorService.incrementLoanDeduction(
            loan.employee_id,
            month,
            year,
            -monthlyDeduction,
            transaction
          );
        }
      }

      await transaction.commit();

      if (loan.is_deleted && !wasDeleted && wasApproved) {
        erpEmitter.emit(
          EVENTS.LOAN_DELETED,
          {
            loanId: loan.id,
            originalAmount: parseFloat(String(loan.amount)),
            employeeId: loan.employee_id,
            grantDate: loan.grant_date,
          },
          req.user
        );
      }

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "EmployeeLoan",
        entityId: loan.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(loan),
      });

      res.status(200).json(
        formatResponse(
          200,
          loan.is_deleted ? "Employee loan deleted successfully" : "Employee loan restored successfully",
          loan
        )
      );
    } catch (error) {
      await transaction.rollback();
      next(error);
    }
  }
}

export const employeeLoansLogic = new EmployeeLoansLogic();
