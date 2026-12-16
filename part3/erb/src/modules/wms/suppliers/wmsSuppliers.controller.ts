import { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import Account from "../../../../database/Models/Account";
import Company from "../../../../database/Models/company.model";
import WmsSupplier from "../../../../database/Models/wms/wmsSupplier.model";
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

class WmsSuppliersController {
  async listSuppliers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cleanedQuery = stripQueryKeys(req.query as Record<string, unknown>, ["is_active"]);

      const features = new ApiFeatures(cleanedQuery)
        .filter()
        .search(["code", "name", "contact_person", "phone", "email", "tax_number"])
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

      const { rows, count: totalItems } = await WmsSupplier.findAndCountAll({
        ...features.queryOptions,
        where,
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: Account, as: "payableAccount", attributes: ["id", "code", "name"], required: false },
        ],
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Suppliers fetched successfully", rows, {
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

  async getSupplier(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id);
      const supplier = await WmsSupplier.findOne({
        where: { id, is_deleted: false },
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: Account, as: "payableAccount", attributes: ["id", "code", "name"], required: false },
        ],
      });
      if (!supplier) throw new AppError("المورد غير موجود", 404);
      if (supplier.company_id) assertCompanyAccess(supplier.company_id, req);

      res.status(200).json(formatResponse(200, "Supplier fetched successfully", supplier));
    } catch (err) {
      next(err);
    }
  }

  async createSupplier(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const code = String(req.body.code).trim().toUpperCase();

      const dup = await WmsSupplier.findOne({
        where: { is_deleted: false, code: { [Op.iLike]: code } },
        transaction,
      });
      if (dup) throw new AppError(`كود المورد (${code}) مستخدم بالفعل`, 400);

      await assertPostingGlAccountById(req.body.payable_account_id, "حساب المورد", transaction);

      const companyId =
        isGlobalSuperAdmin(user) && req.body.company_id !== undefined
          ? req.body.company_id ?? null
          : getWmsCompanyFilter(req);

      const supplier = await WmsSupplier.create(
        {
          company_id: companyId,
          code,
          name: String(req.body.name).trim(),
          contact_person: normalizeNullableString(req.body.contact_person),
          phone: normalizeNullableString(req.body.phone),
          email: normalizeNullableString(req.body.email),
          address: normalizeNullableString(req.body.address),
          tax_number: normalizeNullableString(req.body.tax_number),
          commercial_register: normalizeNullableString(req.body.commercial_register),
          payment_terms_days: Number(req.body.payment_terms_days ?? 0),
          payable_account_id: req.body.payable_account_id ? Number(req.body.payable_account_id) : null,
          notes: normalizeNullableString(req.body.notes),
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsSupplier",
        entityId: supplier.id,
        newValues: toAuditSnapshot(supplier),
      });

      await transaction.commit();
      res.status(201).json(formatResponse(201, "Supplier created successfully", supplier));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateSupplier(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const supplier = await WmsSupplier.findOne({ where: { id, is_deleted: false }, transaction });
      if (!supplier) throw new AppError("المورد غير موجود", 404);
      if (supplier.company_id) assertCompanyAccess(supplier.company_id, req);

      const oldSnapshot = toAuditSnapshot(supplier);

      let nextCode = supplier.code;
      if (req.body.code !== undefined) {
        nextCode = String(req.body.code).trim().toUpperCase();
        const dup = await WmsSupplier.findOne({
          where: { id: { [Op.ne]: id }, is_deleted: false, code: { [Op.iLike]: nextCode } },
          transaction,
        });
        if (dup) throw new AppError(`كود المورد (${nextCode}) مستخدم بالفعل`, 400);
      }

      await assertPostingGlAccountById(req.body.payable_account_id, "حساب المورد", transaction);

      await supplier.update(
        {
          code: nextCode,
          name: req.body.name !== undefined ? String(req.body.name).trim() : supplier.name,
          contact_person:
            req.body.contact_person !== undefined
              ? normalizeNullableString(req.body.contact_person)
              : supplier.contact_person,
          phone: req.body.phone !== undefined ? normalizeNullableString(req.body.phone) : supplier.phone,
          email: req.body.email !== undefined ? normalizeNullableString(req.body.email) : supplier.email,
          address: req.body.address !== undefined ? normalizeNullableString(req.body.address) : supplier.address,
          tax_number:
            req.body.tax_number !== undefined
              ? normalizeNullableString(req.body.tax_number)
              : supplier.tax_number,
          commercial_register:
            req.body.commercial_register !== undefined
              ? normalizeNullableString(req.body.commercial_register)
              : supplier.commercial_register,
          payment_terms_days:
            req.body.payment_terms_days !== undefined
              ? Number(req.body.payment_terms_days)
              : supplier.payment_terms_days,
          payable_account_id:
            req.body.payable_account_id !== undefined
              ? req.body.payable_account_id
                ? Number(req.body.payable_account_id)
                : null
              : supplier.payable_account_id,
          notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : supplier.notes,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : supplier.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsSupplier",
        entityId: supplier.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(supplier),
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Supplier updated successfully", supplier));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteSupplier(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const supplier = await WmsSupplier.findOne({ where: { id, is_deleted: false }, transaction });
      if (!supplier) throw new AppError("المورد غير موجود", 404);
      if (supplier.company_id) assertCompanyAccess(supplier.company_id, req);

      const oldSnapshot = toAuditSnapshot(supplier);
      await supplier.update({ is_deleted: true, is_active: false }, { transaction });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsSupplier",
        entityId: supplier.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Supplier deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsSuppliersController = new WmsSuppliersController();
