import { NextFunction, Request, Response } from "express";
import { Transaction } from "sequelize";
import WmsWarehouse from "../../../database/Models/wms/wmsWarehouse.model";
import WmsWarehouseAssignment from "../../../database/Models/wms/wmsWarehouseAssignment.model";
import { AppError } from "../../utils/appError";
import {
  assertCompanyAccess,
  getEffectiveCompanyId,
  isGlobalSuperAdmin,
  resolveUserCompanyId,
} from "../../utils/companyScope";
import {
  getDefaultWmsPermissionsForGlobalRole,
  isValidWmsPermission,
  WMS_ROLE_PROFILE,
  WmsPermission,
} from "./wmsPermissions";

export interface WmsRequestContext {
  userId: number;
  globalRole: string;
  wmsRole: "WAREHOUSE_MANAGER" | null;
  wmsRoleLabel: string | null;
  isGlobalWmsAdmin: boolean;
  isCompanyWmsAdmin: boolean;
  isAccountant: boolean;
  hasBroadWarehouseAccess: boolean;
  allowedWarehouseIds: number[] | null;
  permissions: Set<WmsPermission>;
  assignments: Array<{
    id: number;
    warehouse_id: number | null;
    all_warehouses: boolean;
    wms_role: string;
    permissions: WmsPermission[];
  }>;
}

export async function buildWmsContextForUser(user: any): Promise<WmsRequestContext> {
  const userId = Number(user?.id);
  const globalRole = String(user?.role ?? "");
  const isSuper = isGlobalSuperAdmin(user);
  const isCompanyAdmin = globalRole === "ADMIN";
  const isAccountant = globalRole === "ACCOUNTING";

  const rows = userId
    ? await WmsWarehouseAssignment.findAll({
        where: { user_id: userId, is_active: true, is_deleted: false },
      })
    : [];

  const permSet = new Set<WmsPermission>(getDefaultWmsPermissionsForGlobalRole(globalRole));
  const assignments = rows.map((row: any) => {
    const rawList: string[] = Array.isArray(row.permissions_json) ? row.permissions_json : [];
    const validPerms = rawList.filter(isValidWmsPermission);
    for (const p of validPerms) permSet.add(p);
    return {
      id: row.id,
      warehouse_id: row.warehouse_id ?? null,
      all_warehouses: Boolean(row.all_warehouses),
      wms_role: row.wms_role || WMS_ROLE_PROFILE.key,
      permissions: validPerms,
    };
  });

  const hasAssignment = assignments.length > 0;
  const hasBroadWarehouseAccess =
    isSuper ||
    isCompanyAdmin ||
    isAccountant ||
    assignments.some((a) => a.all_warehouses);

  const allowedWarehouseIds = hasBroadWarehouseAccess
    ? null
    : Array.from(
        new Set(
          assignments
            .map((a) => a.warehouse_id)
            .filter((id): id is number => typeof id === "number" && id > 0)
        )
      );

  return {
    userId,
    globalRole,
    wmsRole: hasAssignment ? WMS_ROLE_PROFILE.key : null,
    wmsRoleLabel: hasAssignment ? WMS_ROLE_PROFILE.labelAr : null,
    isGlobalWmsAdmin: isSuper,
    isCompanyWmsAdmin: isCompanyAdmin,
    isAccountant,
    hasBroadWarehouseAccess,
    allowedWarehouseIds,
    permissions: permSet,
    assignments,
  };
}

export async function attachWmsContext(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = (req as any).user;
    if (!user) {
      return next(new AppError("Authentication required", 401));
    }
    (req as any).wmsContext = await buildWmsContextForUser(user);
    next();
  } catch (err) {
    next(err);
  }
}

export function getWmsContext(req: Request): WmsRequestContext {
  const ctx = (req as any).wmsContext as WmsRequestContext | undefined;
  if (!ctx) {
    throw new AppError("WMS security context missing", 500);
  }
  return ctx;
}

export function requireWmsPermission(...required: WmsPermission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const ctx = getWmsContext(req);
    const allowed = required.some((perm) => ctx.permissions.has(perm));
    if (!allowed) {
      return next(
        new AppError("ليس لديك الصلاحية اللازمة لتنفيذ هذا الإجراء في نظام المخازن", 403)
      );
    }
    next();
  };
}

export function applyWarehouseScopeToWhere(where: Record<string, any>, req: Request, warehouseField = "id") {
  const ctx = getWmsContext(req);
  if (ctx.allowedWarehouseIds === null) return;
  if (ctx.allowedWarehouseIds.length === 0) {
    // User holds no assigned warehouses -> matches nothing cleanly
    where[warehouseField] = -1;
  } else {
    where[warehouseField] = ctx.allowedWarehouseIds;
  }
}

export async function assertWarehouseAccess(
  warehouseOrId: number | WmsWarehouse,
  req: Request,
  transaction?: Transaction
): Promise<WmsWarehouse> {
  let warehouse: WmsWarehouse | null = null;
  if (typeof warehouseOrId === "number") {
    warehouse = await WmsWarehouse.findOne({
      where: { id: warehouseOrId, is_deleted: false },
      transaction,
    });
  } else {
    warehouse = warehouseOrId;
  }

  if (!warehouse || warehouse.is_deleted) {
    throw new AppError("المخزن غير موجود", 404);
  }

  assertCompanyAccess(warehouse.company_id, req);

  const ctx = getWmsContext(req);
  if (ctx.allowedWarehouseIds !== null && !ctx.allowedWarehouseIds.includes(warehouse.id)) {
    throw new AppError("غير مسموح لك بالوصول إلى هذا المخزن — الصلاحية مقيدة بالمخازن المعينة لك", 403);
  }

  return warehouse;
}

export function getWmsCompanyFilter(req: Request): number | null {
  const user = (req as any).user;
  if (isGlobalSuperAdmin(user)) {
    return getEffectiveCompanyId(req, req.query.company_id);
  }
  return resolveUserCompanyId(user);
}
