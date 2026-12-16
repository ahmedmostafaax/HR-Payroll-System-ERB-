import { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import Company from "../../../../database/Models/company.model";
import WorkLocation from "../../../../database/Models/work_location.model";
import Employee from "../../../../database/Models/employee";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsWarehouseAssignment from "../../../../database/Models/wms/wmsWarehouseAssignment.model";
import { AppError } from "../../../utils/appError";
import { ApiFeatures } from "../../../utils/apiFeatures";
import { formatResponse } from "../../../utils/responseFormatter";
import { resolveCreateCompanyId } from "../../../utils/companyScope";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
  getWmsCompanyFilter,
  getWmsContext,
} from "../wmsAuth.middleware";
import { normalizeNullableString, parsePositiveInt, stripQueryKeys } from "../wmsHelpers";
import { assertWarehouseDeletable } from "../wmsMasterDataGuards";

class WmsWarehousesController {
  async listWarehouses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const cleanedQuery = stripQueryKeys(req.query as Record<string, unknown>, [
        "warehouse_type",
        "is_active",
      ]);

      const features = new ApiFeatures(cleanedQuery)
        .filter()
        .search(["code", "name", "name_en", "address", "phone"])
        .sort()
        .pagination();

      const where: Record<string, any> = {
        ...features.queryOptions.where,
        is_deleted: false,
      };
      if (scopedCompanyId !== null) {
        where.company_id = scopedCompanyId;
      }
      applyWarehouseScopeToWhere(where, req, "id");

      if (req.query.warehouse_type) {
        where.warehouse_type = String(req.query.warehouse_type);
      }
      if (req.query.is_active !== undefined && req.query.is_active !== "") {
        where.is_active = req.query.is_active === "true";
      }

      const { rows, count: totalItems } = await WmsWarehouse.findAndCountAll({
        ...features.queryOptions,
        where,
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WorkLocation, as: "workLocation", attributes: ["id", "name"], required: false },
          { model: Employee, as: "managerEmployee", attributes: ["id", "code", "full_name"], required: false },
          {
            model: WmsLocation,
            as: "locations",
            where: { is_deleted: false },
            required: false,
            attributes: ["id", "code", "name", "location_type", "is_default", "is_active"],
          },
        ],
        distinct: true,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Warehouses fetched successfully", rows, {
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

  async getWarehouse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id);
      const warehouse = await assertWarehouseAccess(id, req);

      const full = await WmsWarehouse.findByPk(warehouse.id, {
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WorkLocation, as: "workLocation", attributes: ["id", "name"], required: false },
          { model: Employee, as: "managerEmployee", attributes: ["id", "code", "full_name"], required: false },
          {
            model: WmsLocation,
            as: "locations",
            where: { is_deleted: false },
            required: false,
          },
        ],
      });

      res.status(200).json(formatResponse(200, "Warehouse fetched successfully", full));
    } catch (err) {
      next(err);
    }
  }

  async createWarehouse(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const ctx = getWmsContext(req);
      const code = String(req.body.code).trim().toUpperCase();

      const dup = await WmsWarehouse.findOne({
        where: { is_deleted: false, code: { [Op.iLike]: code } },
        transaction,
      });
      if (dup) {
        throw new AppError(`كود المخزن (${code}) مستخدم بالفعل`, 400);
      }

      const resolvedCompanyId = await resolveCreateCompanyId(
        req,
        req.body.company_id,
        user?.company_id ?? null,
        transaction
      );

      if (req.body.work_location_id) {
        const wl = await WorkLocation.findOne({
          where: { id: Number(req.body.work_location_id), is_deleted: false },
          transaction,
        });
        if (!wl) throw new AppError("موقع العمل المحدد غير موجود", 400);
        if (wl.company_id && Number(wl.company_id) !== resolvedCompanyId) {
          throw new AppError("موقع العمل ينتمي لشركة أخرى", 400);
        }
      }

      if (req.body.manager_employee_id) {
        const emp = await Employee.findOne({
          where: { id: Number(req.body.manager_employee_id), is_deleted: false },
          transaction,
        });
        if (!emp) throw new AppError("الموظف المسؤول المحدد غير موجود", 400);
        if (emp.company_id && Number(emp.company_id) !== resolvedCompanyId) {
          throw new AppError("الموظف المسؤول ينتمي لشركة أخرى", 400);
        }
      }

      const warehouse = await WmsWarehouse.create(
        {
          code,
          name: String(req.body.name).trim(),
          name_en: normalizeNullableString(req.body.name_en),
          warehouse_type: req.body.warehouse_type ?? "main",
          company_id: resolvedCompanyId,
          work_location_id: req.body.work_location_id ? Number(req.body.work_location_id) : null,
          manager_employee_id: req.body.manager_employee_id ? Number(req.body.manager_employee_id) : null,
          address: normalizeNullableString(req.body.address),
          phone: normalizeNullableString(req.body.phone),
          allow_negative_stock:
            req.body.allow_negative_stock !== undefined ? req.body.allow_negative_stock : null,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      // Automatically create default storage location for the new warehouse
      const defaultLocation = await WmsLocation.create(
        {
          warehouse_id: warehouse.id,
          code: "MAIN",
          name: "الموقع الرئيسي",
          name_en: "Default Location",
          location_type: "storage",
          is_default: true,
          is_pickable: true,
          is_active: true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      // If created by a scoped warehouse manager, link them to the new warehouse automatically
      if (ctx.allowedWarehouseIds !== null && user?.id) {
        await WmsWarehouseAssignment.create(
          {
            user_id: user.id,
            warehouse_id: warehouse.id,
            company_id: resolvedCompanyId,
            wms_role: "WAREHOUSE_MANAGER",
            all_warehouses: false,
            permissions_json: Array.from(ctx.permissions),
            assigned_by: user.id,
          },
          { transaction }
        );
      }

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsWarehouse",
        entityId: warehouse.id,
        newValues: { ...toAuditSnapshot(warehouse), default_location_id: defaultLocation.id },
      });

      await transaction.commit();

      const full = await WmsWarehouse.findByPk(warehouse.id, {
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WorkLocation, as: "workLocation", attributes: ["id", "name"], required: false },
          { model: Employee, as: "managerEmployee", attributes: ["id", "code", "full_name"], required: false },
          { model: WmsLocation, as: "locations", where: { is_deleted: false }, required: false },
        ],
      });

      res.status(201).json(formatResponse(201, "Warehouse created successfully", full));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateWarehouse(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const warehouse = await assertWarehouseAccess(id, req, transaction);
      const oldSnapshot = toAuditSnapshot(warehouse);

      let nextCode = warehouse.code;
      if (req.body.code !== undefined) {
        nextCode = String(req.body.code).trim().toUpperCase();
        const dup = await WmsWarehouse.findOne({
          where: { id: { [Op.ne]: id }, is_deleted: false, code: { [Op.iLike]: nextCode } },
          transaction,
        });
        if (dup) throw new AppError(`كود المخزن (${nextCode}) مستخدم بالفعل`, 400);
      }

      const nextCompanyId =
        req.body.company_id !== undefined
          ? await resolveCreateCompanyId(req, req.body.company_id, warehouse.company_id, transaction)
          : warehouse.company_id;

      await warehouse.update(
        {
          code: nextCode,
          name: req.body.name !== undefined ? String(req.body.name).trim() : warehouse.name,
          name_en: req.body.name_en !== undefined ? normalizeNullableString(req.body.name_en) : warehouse.name_en,
          warehouse_type: req.body.warehouse_type ?? warehouse.warehouse_type,
          company_id: nextCompanyId,
          work_location_id:
            req.body.work_location_id !== undefined
              ? req.body.work_location_id
                ? Number(req.body.work_location_id)
                : null
              : warehouse.work_location_id,
          manager_employee_id:
            req.body.manager_employee_id !== undefined
              ? req.body.manager_employee_id
                ? Number(req.body.manager_employee_id)
                : null
              : warehouse.manager_employee_id,
          address: req.body.address !== undefined ? normalizeNullableString(req.body.address) : warehouse.address,
          phone: req.body.phone !== undefined ? normalizeNullableString(req.body.phone) : warehouse.phone,
          allow_negative_stock:
            req.body.allow_negative_stock !== undefined
              ? req.body.allow_negative_stock
              : warehouse.allow_negative_stock,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : warehouse.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsWarehouse",
        entityId: warehouse.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(warehouse),
      });

      await transaction.commit();

      const full = await WmsWarehouse.findByPk(warehouse.id, {
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WorkLocation, as: "workLocation", attributes: ["id", "name"], required: false },
          { model: Employee, as: "managerEmployee", attributes: ["id", "code", "full_name"], required: false },
          { model: WmsLocation, as: "locations", where: { is_deleted: false }, required: false },
        ],
      });

      res.status(200).json(formatResponse(200, "Warehouse updated successfully", full));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteWarehouse(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const warehouse = await assertWarehouseAccess(id, req, transaction);
      await assertWarehouseDeletable(warehouse.id, transaction);
      const oldSnapshot = toAuditSnapshot(warehouse);

      await warehouse.update({ is_deleted: true, is_active: false }, { transaction });
      await WmsLocation.update(
        { is_deleted: true, is_active: false, is_default: false },
        { where: { warehouse_id: warehouse.id }, transaction }
      );
      await WmsWarehouseAssignment.update(
        { is_deleted: true, is_active: false },
        { where: { warehouse_id: warehouse.id }, transaction }
      );

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsWarehouse",
        entityId: warehouse.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();

      res.status(200).json(formatResponse(200, "Warehouse deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsWarehousesController = new WmsWarehousesController();
