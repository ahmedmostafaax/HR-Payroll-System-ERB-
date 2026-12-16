import { Request } from "express";
import { Op, Transaction } from "sequelize";
import Employee from "../../database/Models/employee";
import Company from "../../database/Models/company.model";
import { AppError } from "./appError";

export function isGlobalSuperAdmin(user: any): boolean {
  return user?.role === "SUPER-ADMIN";
}

export function resolveUserCompanyId(user: any): number | null {
  if (!user || isGlobalSuperAdmin(user)) return null;
  const raw = user.company_id ?? user.employee?.company_id ?? null;
  if (raw === null || raw === undefined || raw === "") return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseCompanyFilter(val: unknown): number | null {
  if (val === undefined || val === null || val === "" || val === "all") {
    return null;
  }
  const parsed = Number.parseInt(String(val), 10);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new AppError("Invalid company_id filter", 400);
  }
  return parsed;
}

/**
 * Returns the company_id that the current request is allowed to access.
 * - For SUPER-ADMIN: returns the requested company_id if passed, otherwise null (all companies).
 * - For branch/company users (ADMIN/HR/ACCOUNTING/EMPLOYEE): always returns their own company_id
 *   and throws 403 if they attempt to specify another company_id.
 */
export function getEffectiveCompanyId(
  req: Request,
  requestedCompanyId?: unknown
): number | null {
  const user = (req as any).user;
  const parsedRequested = parseCompanyFilter(requestedCompanyId);

  if (isGlobalSuperAdmin(user)) {
    return parsedRequested;
  }

  const userCompanyId = resolveUserCompanyId(user);
  if (!userCompanyId) {
    throw new AppError(
      "هذا الحساب غير مرتبط بأي شركة أو فرع — يرجى التواصل مع الأدمن الرئيسي",
      403
    );
  }

  if (parsedRequested !== null && parsedRequested !== userCompanyId) {
    throw new AppError(
      "غير مسموح بالوصول أو التعديل على بيانات شركة أخرى",
      403
    );
  }

  return userCompanyId;
}

/**
 * Resolves the company_id to assign when creating a new record.
 * - Non-SUPER-ADMIN users always create inside their own company.
 * - SUPER-ADMIN uses requestedCompanyId if given, otherwise fallbackCompanyId or first active company.
 */
export async function resolveCreateCompanyId(
  req: Request,
  requestedCompanyId?: unknown,
  fallbackCompanyId?: number | null,
  transaction?: Transaction
): Promise<number> {
  const user = (req as any).user;

  if (!isGlobalSuperAdmin(user)) {
    return getEffectiveCompanyId(req, requestedCompanyId)!;
  }

  const parsed = parseCompanyFilter(requestedCompanyId);
  if (parsed !== null) {
    const comp = await Company.findOne({
      where: { id: parsed, is_deleted: false },
      transaction,
    });
    if (!comp) {
      throw new AppError("الشركة المحددة غير موجودة", 404);
    }
    return parsed;
  }

  if (fallbackCompanyId) {
    return fallbackCompanyId;
  }

  const firstCompany: any = await Company.findOne({
    where: { is_deleted: false },
    order: [["id", "ASC"]],
    transaction,
  });

  if (!firstCompany) {
    throw new AppError("لا توجد أي شركة مسجلة في النظام", 400);
  }

  return firstCompany.id;
}

export function assertCompanyAccess(
  recordCompanyId: number | null | undefined,
  req: Request
): void {
  const user = (req as any).user;
  if (isGlobalSuperAdmin(user)) return;

  const userCompanyId = getEffectiveCompanyId(req)!;
  if (Number(recordCompanyId) !== userCompanyId) {
    throw new AppError(
      "غير مسموح بالوصول أو التعديل على بيانات شركة أخرى",
      403
    );
  }
}

export async function assertEmployeeInScope(
  employeeId: number | string,
  req: Request,
  transaction?: Transaction
): Promise<any> {
  const parsedId = Number.parseInt(String(employeeId), 10);
  if (Number.isNaN(parsedId) || parsedId <= 0) {
    throw new AppError("Invalid employee_id", 400);
  }

  const employee = await Employee.findOne({
    where: { id: parsedId, is_deleted: false },
    transaction,
  });

  if (!employee) {
    throw new AppError("Employee not found", 404);
  }

  assertCompanyAccess(employee.company_id, req);
  return employee;
}

export async function getScopedEmployeeIds(
  companyId: number,
  transaction?: Transaction
): Promise<number[]> {
  const rows: any[] = await Employee.findAll({
    where: { company_id: companyId, is_deleted: false },
    attributes: ["id"],
    raw: true,
    transaction,
  });
  return rows.map((r) => Number(r.id));
}

export function stripCompanyQuery(query: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...query };
  delete copy.company_id;
  return copy;
}

export function employeeCompanyIncludeWhere(
  companyId: number | null
): Record<string, unknown> | undefined {
  if (companyId === null) return undefined;
  return { company_id: companyId, is_deleted: false };
}

export function scopeWhereByEmployeeCompany(
  where: Record<string, unknown>,
  companyId: number | null,
  employeeIds?: number[]
): void {
  if (companyId === null) return;
  if (employeeIds) {
    where.employee_id =
      employeeIds.length > 0 ? { [Op.in]: employeeIds } : { [Op.in]: [-1] };
  }
}
