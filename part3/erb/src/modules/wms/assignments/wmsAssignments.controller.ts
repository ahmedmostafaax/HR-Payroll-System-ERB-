import { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import User from "../../../../database/Models/user.model";
import Company from "../../../../database/Models/company.model";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsWarehouseAssignment from "../../../../database/Models/wms/wmsWarehouseAssignment.model";
import { sequelize } from "../../../../database/db.connection";
import { AppError } from "../../../utils/appError";
import { formatResponse } from "../../../utils/responseFormatter";
import { ApiFeatures } from "../../../utils/apiFeatures";
import { assertCompanyAccess, isGlobalSuperAdmin, resolveCreateCompanyId } from "../../../utils/companyScope";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import {
  WAREHOUSE_MANAGER_DEFAULT_PERMISSIONS,
  WMS_PERMISSION_CATALOG,
  WMS_ROLE_PROFILE,
} from "../wmsPermissions";
import { getWmsCompanyFilter } from "../wmsAuth.middleware";
import { normalizeNullableString, parsePositiveInt, stripQueryKeys } from "../wmsHelpers";

class WmsAssignmentsController {
  async getPresets(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.status(200).json(
        formatResponse(200, "WMS role presets fetched successfully", {
          roleProfile: WMS_ROLE_PROFILE,
          defaultPermissions: WAREHOUSE_MANAGER_DEFAULT_PERMISSIONS,
          permissionCatalog: WMS_PERMISSION_CATALOG,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async listAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const cleanedQuery = stripQueryKeys(req.query as Record<string, unknown>, [
        "warehouse_id",
        "user_id",
        "all_warehouses",
        "is_active",
      ]);

      const features = new ApiFeatures(cleanedQuery)
        .filter()
        .search(["$user.name$", "$user.email$", "$warehouse.name$", "$warehouse.code$"])
        .sort()
        .pagination();

      const where: Record<string, any> = {
        ...features.queryOptions.where,
        is_deleted: false,
      };
      if (scopedCompanyId !== null) {
        where.company_id = scopedCompanyId;
      }
      if (req.query.warehouse_id) {
        where.warehouse_id = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
      }
      if (req.query.user_id) {
        where.user_id = parsePositiveInt(req.query.user_id, "user_id");
      }
      if (req.query.is_active !== undefined && req.query.is_active !== "") {
        where.is_active = req.query.is_active === "true";
      }

      const { rows, count: totalItems } = await WmsWarehouseAssignment.findAndCountAll({
        ...features.queryOptions,
        where,
        subQuery: false,
        include: [
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "email", "role", "company_id", "isActive"],
            required: false,
          },
          {
            model: WmsWarehouse,
            as: "warehouse",
            attributes: ["id", "code", "name", "company_id"],
            required: false,
          },
          {
            model: Company,
            as: "company",
            attributes: ["id", "name"],
            required: false,
          },
        ],
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "WMS warehouse manager assignments fetched successfully", rows, {
          page: features.pageNumber,
          limit: features.pageLimit,
          totalItems,
          totalPages: Math.ceil(totalItems / features.pageLimit),
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async createAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const currentUser = (req as any).user;
      const targetUserId = parsePositiveInt(req.body.user_id, "user_id");
      const targetUser: any = await User.findOne({
        where: { id: targetUserId, is_deleted: false },
        transaction,
      });
      if (!targetUser) {
        throw new AppError("المستخدم غير موجود", 404);
      }

      const allWarehouses = Boolean(req.body.all_warehouses);
      if (allWarehouses && !isGlobalSuperAdmin(currentUser) && currentUser.role !== "ADMIN") {
        throw new AppError("منح صلاحية الوصول لكل المخازن متاح فقط للأدمن الرئيسي أو مدير الشركة", 403);
      }

      let warehouse: WmsWarehouse | null = null;
      if (!allWarehouses) {
        if (!req.body.warehouse_id) {
          throw new AppError("يجب تحديد المخزن أو تفعيل الوصول لجميع مخازن الشركة", 400);
        }
        const whId = parsePositiveInt(req.body.warehouse_id, "warehouse_id");
        warehouse = await WmsWarehouse.findOne({
          where: { id: whId, is_deleted: false },
          transaction,
        });
        if (!warehouse) {
          throw new AppError("المخزن غير موجود", 404);
        }
        assertCompanyAccess(warehouse.company_id, req);
      }

      if (!isGlobalSuperAdmin(currentUser) && targetUser.role !== "SUPER-ADMIN") {
        assertCompanyAccess(targetUser.company_id, req);
      }

      const resolvedCompanyId = warehouse
        ? warehouse.company_id
        : await resolveCreateCompanyId(
            req,
            targetUser.company_id,
            targetUser.company_id ?? null,
            transaction
          );

      const dupWhere: Record<string, any> = {
        user_id: targetUserId,
        warehouse_id: allWarehouses ? null : warehouse!.id,
        is_deleted: false,
      };
      const existing = await WmsWarehouseAssignment.findOne({ where: dupWhere, transaction });
      if (existing) {
        throw new AppError("هذا المستخدم معين بالفعل لهذا النطاق المخزني", 400);
      }

      const permissionsList =
        Array.isArray(req.body.permissions_json) && req.body.permissions_json.length > 0
          ? req.body.permissions_json
          : [...WAREHOUSE_MANAGER_DEFAULT_PERMISSIONS];

      const assignment = await WmsWarehouseAssignment.create(
        {
          user_id: targetUserId,
          warehouse_id: allWarehouses ? null : warehouse!.id,
          company_id: resolvedCompanyId ?? null,
          wms_role: "WAREHOUSE_MANAGER",
          all_warehouses: allWarehouses,
          permissions_json: permissionsList,
          notes: normalizeNullableString(req.body.notes),
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          assigned_by: currentUser?.id ?? null,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsWarehouseAssignment",
        entityId: assignment.id,
        newValues: toAuditSnapshot(assignment),
      });

      await transaction.commit();

      const fullRow = await WmsWarehouseAssignment.findByPk(assignment.id, {
        include: [
          { model: User, as: "user", attributes: ["id", "name", "email", "role", "company_id"] },
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: Company, as: "company", attributes: ["id", "name"] },
        ],
      });

      res.status(201).json(formatResponse(201, "Warehouse manager assigned successfully", fullRow));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const assignment = await WmsWarehouseAssignment.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!assignment) {
        throw new AppError("سجل التعيين غير موجود", 404);
      }
      if (assignment.company_id) {
        assertCompanyAccess(assignment.company_id, req);
      }

      const oldSnapshot = toAuditSnapshot(assignment);
      const nextAllWarehouses =
        req.body.all_warehouses !== undefined ? Boolean(req.body.all_warehouses) : assignment.all_warehouses;

      let nextWarehouseId = assignment.warehouse_id;
      let nextCompanyId = assignment.company_id;

      if (nextAllWarehouses) {
        nextWarehouseId = null;
      } else if (req.body.warehouse_id !== undefined) {
        if (!req.body.warehouse_id) {
          throw new AppError("يجب تحديد المخزن عند تعطيل الوصول لجميع المخازن", 400);
        }
        const wh = await WmsWarehouse.findOne({
          where: { id: parsePositiveInt(req.body.warehouse_id, "warehouse_id"), is_deleted: false },
          transaction,
        });
        if (!wh) throw new AppError("المخزن غير موجود", 404);
        assertCompanyAccess(wh.company_id, req);
        nextWarehouseId = wh.id;
        nextCompanyId = wh.company_id;
      }

      // Guard uniqueness on user + warehouse
      const conflict = await WmsWarehouseAssignment.findOne({
        where: {
          id: { [Op.ne]: id },
          user_id: assignment.user_id,
          warehouse_id: nextWarehouseId ?? null,
          is_deleted: false,
        },
        transaction,
      });
      if (conflict) {
        throw new AppError("يوجد تعيين آخر لنفس المستخدم على هذا المخزن", 400);
      }

      await assignment.update(
        {
          all_warehouses: nextAllWarehouses,
          warehouse_id: nextWarehouseId,
          company_id: nextCompanyId,
          permissions_json:
            req.body.permissions_json !== undefined ? req.body.permissions_json : assignment.permissions_json,
          notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : assignment.notes,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : assignment.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsWarehouseAssignment",
        entityId: assignment.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(assignment),
      });

      await transaction.commit();

      const fullRow = await WmsWarehouseAssignment.findByPk(assignment.id, {
        include: [
          { model: User, as: "user", attributes: ["id", "name", "email", "role", "company_id"] },
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: Company, as: "company", attributes: ["id", "name"] },
        ],
      });

      res.status(200).json(formatResponse(200, "Warehouse manager assignment updated", fullRow));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const assignment = await WmsWarehouseAssignment.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!assignment) {
        throw new AppError("سجل التعيين غير موجود", 404);
      }
      if (assignment.company_id) {
        assertCompanyAccess(assignment.company_id, req);
      }

      const oldSnapshot = toAuditSnapshot(assignment);
      await assignment.update({ is_deleted: true, is_active: false }, { transaction });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsWarehouseAssignment",
        entityId: assignment.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();

      res.status(200).json(formatResponse(200, "Warehouse manager assignment removed successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsAssignmentsController = new WmsAssignmentsController();
