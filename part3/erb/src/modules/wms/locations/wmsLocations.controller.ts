import { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import { AppError } from "../../../utils/appError";
import { ApiFeatures } from "../../../utils/apiFeatures";
import { formatResponse } from "../../../utils/responseFormatter";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
  getWmsCompanyFilter,
} from "../wmsAuth.middleware";
import { normalizeNullableString, parsePositiveInt, stripQueryKeys } from "../wmsHelpers";
import { assertLocationDeletable } from "../wmsMasterDataGuards";

class WmsLocationsController {
  async listLocations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const paramWarehouseId = req.params.warehouseId
        ? parsePositiveInt(req.params.warehouseId, "warehouseId")
        : req.query.warehouse_id
        ? parsePositiveInt(req.query.warehouse_id, "warehouse_id")
        : null;

      if (paramWarehouseId) {
        await assertWarehouseAccess(paramWarehouseId, req);
      }

      const cleanedQuery = stripQueryKeys(req.query as Record<string, unknown>, [
        "warehouse_id",
        "location_type",
        "is_active",
      ]);

      const features = new ApiFeatures(cleanedQuery)
        .filter()
        .search(["code", "name", "name_en"])
        .sort()
        .pagination();

      const where: Record<string, any> = {
        ...features.queryOptions.where,
        is_deleted: false,
      };

      if (paramWarehouseId) {
        where.warehouse_id = paramWarehouseId;
      } else {
        applyWarehouseScopeToWhere(where, req, "warehouse_id");
      }

      if (req.query.location_type) {
        where.location_type = String(req.query.location_type);
      }
      if (req.query.is_active !== undefined && req.query.is_active !== "") {
        where.is_active = req.query.is_active === "true";
      }

      const warehouseIncludeWhere: Record<string, any> = { is_deleted: false };
      if (scopedCompanyId !== null) {
        warehouseIncludeWhere.company_id = scopedCompanyId;
      }

      const { rows, count: totalItems } = await WmsLocation.findAndCountAll({
        ...features.queryOptions,
        where,
        include: [
          {
            model: WmsWarehouse,
            as: "warehouse",
            where: warehouseIncludeWhere,
            required: true,
            attributes: ["id", "code", "name", "company_id"],
          },
          {
            model: WmsLocation,
            as: "parentLocation",
            attributes: ["id", "code", "name"],
            required: false,
          },
        ],
        order: [
          ["is_default", "DESC"],
          ["id", "ASC"],
        ],
      });

      res.status(200).json(
        formatResponse(200, "Storage locations fetched successfully", rows, {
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

  async createLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const rawWhId = req.params.warehouseId ?? req.body.warehouse_id;
      if (!rawWhId) {
        throw new AppError("warehouse_id is required", 400);
      }
      const warehouseId = parsePositiveInt(rawWhId, "warehouse_id");
      await assertWarehouseAccess(warehouseId, req, transaction);

      const code = String(req.body.code).trim().toUpperCase();
      const dup = await WmsLocation.findOne({
        where: { warehouse_id: warehouseId, is_deleted: false, code: { [Op.iLike]: code } },
        transaction,
      });
      if (dup) {
        throw new AppError(`كود الموقع (${code}) مستخدم بالفعل داخل هذا المخزن`, 400);
      }

      const parentId = req.body.parent_location_id ? Number(req.body.parent_location_id) : null;
      if (parentId) {
        const parent = await WmsLocation.findOne({
          where: { id: parentId, is_deleted: false },
          transaction,
        });
        if (!parent || parent.warehouse_id !== warehouseId) {
          throw new AppError("الموقع الأب يجب أن ينتمي إلى نفس المخزن", 400);
        }
      }

      const isDefault = Boolean(req.body.is_default);
      if (isDefault) {
        await WmsLocation.update(
          { is_default: false },
          { where: { warehouse_id: warehouseId, is_default: true, is_deleted: false }, transaction }
        );
      }

      const location = await WmsLocation.create(
        {
          warehouse_id: warehouseId,
          parent_location_id: parentId,
          code,
          name: String(req.body.name).trim(),
          name_en: normalizeNullableString(req.body.name_en),
          location_type: req.body.location_type ?? "storage",
          is_default: isDefault,
          is_pickable: req.body.is_pickable !== undefined ? Boolean(req.body.is_pickable) : true,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsLocation",
        entityId: location.id,
        newValues: toAuditSnapshot(location),
      });

      await transaction.commit();

      res.status(201).json(formatResponse(201, "Storage location created successfully", location));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const location = await WmsLocation.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!location) {
        throw new AppError("موقع التخزين غير موجود", 404);
      }
      await assertWarehouseAccess(location.warehouse_id, req, transaction);

      const oldSnapshot = toAuditSnapshot(location);

      let nextCode = location.code;
      if (req.body.code !== undefined) {
        nextCode = String(req.body.code).trim().toUpperCase();
        const dup = await WmsLocation.findOne({
          where: {
            id: { [Op.ne]: id },
            warehouse_id: location.warehouse_id,
            is_deleted: false,
            code: { [Op.iLike]: nextCode },
          },
          transaction,
        });
        if (dup) throw new AppError(`كود الموقع (${nextCode}) مستخدم بالفعل داخل هذا المخزن`, 400);
      }

      if (req.body.parent_location_id) {
        const pId = Number(req.body.parent_location_id);
        if (pId === id) throw new AppError("لا يمكن ربط الموقع بنفسه كموقع أب", 400);
        const parent = await WmsLocation.findOne({
          where: { id: pId, is_deleted: false },
          transaction,
        });
        if (!parent || parent.warehouse_id !== location.warehouse_id) {
          throw new AppError("الموقع الأب يجب أن ينتمي إلى نفس المخزن", 400);
        }
      }

      if (req.body.is_default === true && !location.is_default) {
        await WmsLocation.update(
          { is_default: false },
          {
            where: {
              warehouse_id: location.warehouse_id,
              is_default: true,
              is_deleted: false,
            },
            transaction,
          }
        );
      }

      await location.update(
        {
          code: nextCode,
          name: req.body.name !== undefined ? String(req.body.name).trim() : location.name,
          name_en: req.body.name_en !== undefined ? normalizeNullableString(req.body.name_en) : location.name_en,
          parent_location_id:
            req.body.parent_location_id !== undefined
              ? req.body.parent_location_id
                ? Number(req.body.parent_location_id)
                : null
              : location.parent_location_id,
          location_type: req.body.location_type ?? location.location_type,
          is_default: req.body.is_default !== undefined ? Boolean(req.body.is_default) : location.is_default,
          is_pickable: req.body.is_pickable !== undefined ? Boolean(req.body.is_pickable) : location.is_pickable,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : location.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsLocation",
        entityId: location.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(location),
      });

      await transaction.commit();

      res.status(200).json(formatResponse(200, "Storage location updated successfully", location));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteLocation(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const location = await WmsLocation.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!location) {
        throw new AppError("موقع التخزين غير موجود", 404);
      }
      await assertWarehouseAccess(location.warehouse_id, req, transaction);
      await assertLocationDeletable(location.id, transaction);

      if (location.is_default) {
        const otherLocations = await WmsLocation.count({
          where: { warehouse_id: location.warehouse_id, id: { [Op.ne]: id }, is_deleted: false },
          transaction,
        });
        if (otherLocations > 0) {
          throw new AppError("عيّن موقعاً آخر كافتراضي للمخزن قبل حذف الموقع الافتراضي الحالي", 400);
        }
      }

      const oldSnapshot = toAuditSnapshot(location);
      await location.update({ is_deleted: true, is_active: false, is_default: false }, { transaction });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsLocation",
        entityId: location.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();

      res.status(200).json(formatResponse(200, "Storage location deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsLocationsController = new WmsLocationsController();
