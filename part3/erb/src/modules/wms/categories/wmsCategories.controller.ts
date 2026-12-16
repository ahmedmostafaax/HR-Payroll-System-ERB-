import { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import Account from "../../../../database/Models/Account";
import Company from "../../../../database/Models/company.model";
import WmsProductCategory from "../../../../database/Models/wms/wmsProductCategory.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import { AppError } from "../../../utils/appError";
import { ApiFeatures } from "../../../utils/apiFeatures";
import { formatResponse } from "../../../utils/responseFormatter";
import { assertCompanyAccess, isGlobalSuperAdmin } from "../../../utils/companyScope";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import {
  assertPostingGlAccountById,
  buildCompanyOrGlobalWhere,
  normalizeNullableString,
  parsePositiveInt,
  stripQueryKeys,
} from "../wmsHelpers";
import { getWmsCompanyFilter } from "../wmsAuth.middleware";

class WmsCategoriesController {
  async listCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cleanedQuery = stripQueryKeys(req.query as Record<string, unknown>, [
        "is_active",
        "parent_id",
      ]);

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
      if (req.query.parent_id) {
        where.parent_id = parsePositiveInt(req.query.parent_id, "parent_id");
      }

      const { rows, count: totalItems } = await WmsProductCategory.findAndCountAll({
        ...features.queryOptions,
        where,
        include: [
          { model: WmsProductCategory, as: "parent", attributes: ["id", "code", "name"], required: false },
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: Account, as: "inventoryAccount", attributes: ["id", "code", "name"], required: false },
          { model: Account, as: "cogsAccount", attributes: ["id", "code", "name"], required: false },
          { model: Account, as: "adjustmentAccount", attributes: ["id", "code", "name"], required: false },
        ],
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Product categories fetched successfully", rows, {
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

  async createCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const code = String(req.body.code).trim().toUpperCase();

      const dup = await WmsProductCategory.findOne({
        where: { is_deleted: false, code: { [Op.iLike]: code } },
        transaction,
      });
      if (dup) throw new AppError(`كود التصنيف (${code}) مستخدم بالفعل`, 400);

      const companyId =
        isGlobalSuperAdmin(user) && req.body.company_id !== undefined
          ? req.body.company_id ?? null
          : getWmsCompanyFilter(req);

      if (req.body.parent_id) {
        const parent = await WmsProductCategory.findOne({
          where: { id: Number(req.body.parent_id), is_deleted: false },
          transaction,
        });
        if (!parent) throw new AppError("التصنيف الأب غير موجود", 400);
      }

      await assertPostingGlAccountById(req.body.inventory_account_id, "حساب المخزون", transaction);
      await assertPostingGlAccountById(req.body.cogs_account_id, "حساب تكلفة المنصرف", transaction);
      await assertPostingGlAccountById(req.body.adjustment_account_id, "حساب التسويات", transaction);

      const category = await WmsProductCategory.create(
        {
          company_id: companyId,
          parent_id: req.body.parent_id ? Number(req.body.parent_id) : null,
          code,
          name: String(req.body.name).trim(),
          name_en: normalizeNullableString(req.body.name_en),
          inventory_account_id: req.body.inventory_account_id ? Number(req.body.inventory_account_id) : null,
          cogs_account_id: req.body.cogs_account_id ? Number(req.body.cogs_account_id) : null,
          adjustment_account_id: req.body.adjustment_account_id ? Number(req.body.adjustment_account_id) : null,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsProductCategory",
        entityId: category.id,
        newValues: toAuditSnapshot(category),
      });

      await transaction.commit();

      res.status(201).json(formatResponse(201, "Category created successfully", category));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const category = await WmsProductCategory.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!category) throw new AppError("التصنيف غير موجود", 404);
      if (category.company_id) assertCompanyAccess(category.company_id, req);

      const oldSnapshot = toAuditSnapshot(category);

      let nextCode = category.code;
      if (req.body.code !== undefined) {
        nextCode = String(req.body.code).trim().toUpperCase();
        const dup = await WmsProductCategory.findOne({
          where: { id: { [Op.ne]: id }, is_deleted: false, code: { [Op.iLike]: nextCode } },
          transaction,
        });
        if (dup) throw new AppError(`كود التصنيف (${nextCode}) مستخدم بالفعل`, 400);
      }

      if (req.body.parent_id) {
        const pId = Number(req.body.parent_id);
        if (pId === id) throw new AppError("لا يمكن اختيار التصنيف نفسه كتصنيف أب", 400);
        const parent = await WmsProductCategory.findOne({
          where: { id: pId, is_deleted: false },
          transaction,
        });
        if (!parent) throw new AppError("التصنيف الأب غير موجود", 400);
      }

      await assertPostingGlAccountById(req.body.inventory_account_id, "حساب المخزون", transaction);
      await assertPostingGlAccountById(req.body.cogs_account_id, "حساب تكلفة المنصرف", transaction);
      await assertPostingGlAccountById(req.body.adjustment_account_id, "حساب التسويات", transaction);

      await category.update(
        {
          code: nextCode,
          name: req.body.name !== undefined ? String(req.body.name).trim() : category.name,
          name_en: req.body.name_en !== undefined ? normalizeNullableString(req.body.name_en) : category.name_en,
          parent_id:
            req.body.parent_id !== undefined
              ? req.body.parent_id
                ? Number(req.body.parent_id)
                : null
              : category.parent_id,
          inventory_account_id:
            req.body.inventory_account_id !== undefined
              ? req.body.inventory_account_id
                ? Number(req.body.inventory_account_id)
                : null
              : category.inventory_account_id,
          cogs_account_id:
            req.body.cogs_account_id !== undefined
              ? req.body.cogs_account_id
                ? Number(req.body.cogs_account_id)
                : null
              : category.cogs_account_id,
          adjustment_account_id:
            req.body.adjustment_account_id !== undefined
              ? req.body.adjustment_account_id
                ? Number(req.body.adjustment_account_id)
                : null
              : category.adjustment_account_id,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : category.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsProductCategory",
        entityId: category.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(category),
      });

      await transaction.commit();

      res.status(200).json(formatResponse(200, "Category updated successfully", category));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const category = await WmsProductCategory.findOne({
        where: { id, is_deleted: false },
        transaction,
      });
      if (!category) throw new AppError("التصنيف غير موجود", 404);
      if (category.company_id) assertCompanyAccess(category.company_id, req);

      const usedByProducts = await WmsProduct.count({
        where: { category_id: id, is_deleted: false },
        transaction,
      });
      if (usedByProducts > 0) {
        throw new AppError("لا يمكن حذف التصنيف لأنه مرتبط بمنتجات نشطة", 400);
      }

      const oldSnapshot = toAuditSnapshot(category);
      await category.update({ is_deleted: true, is_active: false }, { transaction });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsProductCategory",
        entityId: category.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();

      res.status(200).json(formatResponse(200, "Category deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsCategoriesController = new WmsCategoriesController();
