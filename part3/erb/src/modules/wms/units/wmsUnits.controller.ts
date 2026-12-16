import { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsUnitConversion from "../../../../database/Models/wms/wmsUnitConversion.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import { AppError } from "../../../utils/appError";
import { ApiFeatures } from "../../../utils/apiFeatures";
import { formatResponse } from "../../../utils/responseFormatter";
import { assertCompanyAccess, isGlobalSuperAdmin } from "../../../utils/companyScope";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import {
  buildCompanyOrGlobalWhere,
  normalizeNullableString,
  parsePositiveInt,
  stripQueryKeys,
} from "../wmsHelpers";
import { getWmsCompanyFilter } from "../wmsAuth.middleware";

class WmsUnitsController {
  async listUnits(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cleanedQuery = stripQueryKeys(req.query as Record<string, unknown>, ["is_active"]);
      const features = new ApiFeatures(cleanedQuery)
        .filter()
        .search(["code", "name", "name_en"])
        .sort()
        .pagination();

      const where: Record<string, any> = {
        ...features.queryOptions.where,
        ...buildCompanyOrGlobalWhere(req),
        is_deleted: false,
      };
      if (req.query.is_active !== undefined && req.query.is_active !== "") {
        where.is_active = req.query.is_active === "true";
      }

      const { rows, count: totalItems } = await WmsUnit.findAndCountAll({
        ...features.queryOptions,
        where,
        order: [["id", "ASC"]],
      });

      res.status(200).json(
        formatResponse(200, "Units fetched successfully", rows, {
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

  async createUnit(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const code = String(req.body.code).trim().toUpperCase();

      const dup = await WmsUnit.findOne({
        where: { is_deleted: false, code: { [Op.iLike]: code } },
        transaction,
      });
      if (dup) throw new AppError(`كود الوحدة (${code}) مستخدم بالفعل`, 400);

      const companyId =
        isGlobalSuperAdmin(user) && req.body.company_id !== undefined
          ? req.body.company_id ?? null
          : getWmsCompanyFilter(req);

      const unit = await WmsUnit.create(
        {
          company_id: companyId,
          code,
          name: String(req.body.name).trim(),
          name_en: normalizeNullableString(req.body.name_en),
          decimal_precision:
            req.body.decimal_precision !== undefined ? Number(req.body.decimal_precision) : 2,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsUnit",
        entityId: unit.id,
        newValues: toAuditSnapshot(unit),
      });

      await transaction.commit();
      res.status(201).json(formatResponse(201, "Unit created successfully", unit));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateUnit(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const unit = await WmsUnit.findOne({ where: { id, is_deleted: false }, transaction });
      if (!unit) throw new AppError("الوحدة غير موجودة", 404);
      if (unit.company_id) assertCompanyAccess(unit.company_id, req);

      const oldSnapshot = toAuditSnapshot(unit);

      let nextCode = unit.code;
      if (req.body.code !== undefined) {
        nextCode = String(req.body.code).trim().toUpperCase();
        const dup = await WmsUnit.findOne({
          where: { id: { [Op.ne]: id }, is_deleted: false, code: { [Op.iLike]: nextCode } },
          transaction,
        });
        if (dup) throw new AppError(`كود الوحدة (${nextCode}) مستخدم بالفعل`, 400);
      }

      await unit.update(
        {
          code: nextCode,
          name: req.body.name !== undefined ? String(req.body.name).trim() : unit.name,
          name_en: req.body.name_en !== undefined ? normalizeNullableString(req.body.name_en) : unit.name_en,
          decimal_precision:
            req.body.decimal_precision !== undefined
              ? Number(req.body.decimal_precision)
              : unit.decimal_precision,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : unit.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsUnit",
        entityId: unit.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(unit),
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Unit updated successfully", unit));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteUnit(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const unit = await WmsUnit.findOne({ where: { id, is_deleted: false }, transaction });
      if (!unit) throw new AppError("الوحدة غير موجودة", 404);
      if (unit.company_id) assertCompanyAccess(unit.company_id, req);

      const usedByProducts = await WmsProduct.count({
        where: { base_unit_id: id, is_deleted: false },
        transaction,
      });
      if (usedByProducts > 0) {
        throw new AppError("لا يمكن حذف الوحدة لأنها مستخدمة كوحدة أساسية لمنتجات نشطة", 400);
      }

      const oldSnapshot = toAuditSnapshot(unit);
      await unit.update({ is_deleted: true, is_active: false }, { transaction });
      await WmsUnitConversion.update(
        { is_deleted: true, is_active: false },
        { where: { [Op.or]: [{ from_unit_id: id }, { to_unit_id: id }] }, transaction }
      );

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsUnit",
        entityId: unit.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Unit deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async listConversions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const where: Record<string, any> = { is_deleted: false };
      if (req.query.product_id === "global") {
        where.product_id = null;
      } else if (req.query.product_id) {
        where.product_id = parsePositiveInt(req.query.product_id, "product_id");
      }

      const rows = await WmsUnitConversion.findAll({
        where,
        include: [
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"], required: false },
          { model: WmsUnit, as: "fromUnit", attributes: ["id", "code", "name", "name_en"], required: true },
          { model: WmsUnit, as: "toUnit", attributes: ["id", "code", "name", "name_en"], required: true },
        ],
        order: [["id", "DESC"]],
      });

      res.status(200).json(formatResponse(200, "Unit conversions fetched successfully", rows));
    } catch (err) {
      next(err);
    }
  }

  async createConversion(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const fromUnitId = parsePositiveInt(req.body.from_unit_id, "from_unit_id");
      const toUnitId = parsePositiveInt(req.body.to_unit_id, "to_unit_id");
      const productId = req.body.product_id ? parsePositiveInt(req.body.product_id, "product_id") : null;

      if (fromUnitId === toUnitId) {
        throw new AppError("لا يمكن إنشاء تحويل بين نفس الوحدة", 400);
      }

      const [fromUnit, toUnit] = await Promise.all([
        WmsUnit.findOne({ where: { id: fromUnitId, is_deleted: false }, transaction }),
        WmsUnit.findOne({ where: { id: toUnitId, is_deleted: false }, transaction }),
      ]);
      if (!fromUnit || !toUnit) throw new AppError("إحدى الوحدات المحددة غير موجودة", 404);

      if (productId) {
        const prod = await WmsProduct.findOne({
          where: { id: productId, is_deleted: false },
          transaction,
        });
        if (!prod) throw new AppError("المنتج غير موجود", 404);
      }

      const dup = await WmsUnitConversion.findOne({
        where: {
          product_id: productId,
          from_unit_id: fromUnitId,
          to_unit_id: toUnitId,
          is_deleted: false,
        },
        transaction,
      });
      if (dup) {
        throw new AppError("معامل التحويل لهذا الزوج من الوحدات موجود بالفعل", 400);
      }

      const conversion = await WmsUnitConversion.create(
        {
          product_id: productId,
          from_unit_id: fromUnitId,
          to_unit_id: toUnitId,
          conversion_factor: Number(req.body.conversion_factor),
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsUnitConversion",
        entityId: conversion.id,
        newValues: toAuditSnapshot(conversion),
      });

      await transaction.commit();

      const full = await WmsUnitConversion.findByPk(conversion.id, {
        include: [
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"], required: false },
          { model: WmsUnit, as: "fromUnit", attributes: ["id", "code", "name", "name_en"] },
          { model: WmsUnit, as: "toUnit", attributes: ["id", "code", "name", "name_en"] },
        ],
      });

      res.status(201).json(formatResponse(201, "Unit conversion created successfully", full));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateConversion(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const conversion = await WmsUnitConversion.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!conversion) throw new AppError("معامل التحويل غير موجود", 404);

      const oldSnapshot = toAuditSnapshot(conversion);
      await conversion.update(
        {
          conversion_factor:
            req.body.conversion_factor !== undefined
              ? Number(req.body.conversion_factor)
              : conversion.conversion_factor,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : conversion.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsUnitConversion",
        entityId: conversion.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(conversion),
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Unit conversion updated successfully", conversion));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteConversion(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const conversion = await WmsUnitConversion.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!conversion) throw new AppError("معامل التحويل غير موجود", 404);

      const oldSnapshot = toAuditSnapshot(conversion);
      await conversion.update({ is_deleted: true, is_active: false }, { transaction });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsUnitConversion",
        entityId: conversion.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Unit conversion deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsUnitsController = new WmsUnitsController();
