import fs from "fs";
import path from "path";
import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import { Op, Transaction } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import Company from "../../../../database/Models/company.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import WmsProductCategory from "../../../../database/Models/wms/wmsProductCategory.model";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsUnitConversion from "../../../../database/Models/wms/wmsUnitConversion.model";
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
import { assertProductBaseUnitEditable, assertProductDeletable } from "../wmsMasterDataGuards";

async function generateNextSku(transaction?: Transaction): Promise<string> {
  const latest = await WmsProduct.findOne({
    order: [["id", "DESC"]],
    attributes: ["id"],
    transaction,
  });
  let seq = (latest?.id ?? 0) + 1;
  while (seq < 1_000_000) {
    const candidate = `SKU-${String(seq).padStart(4, "0")}`;
    const exists = await WmsProduct.findOne({
      where: { is_deleted: false, sku: { [Op.iLike]: candidate } },
      attributes: ["id"],
      transaction,
    });
    if (!exists) return candidate;
    seq += 1;
  }
  return `SKU-${Date.now()}`;
}

class WmsProductsController {
  async nextSku(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const sku = await generateNextSku();
      res.status(200).json(formatResponse(200, "Next SKU generated", { sku }));
    } catch (err) {
      next(err);
    }
  }

  async listProducts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cleanedQuery = stripQueryKeys(req.query as Record<string, unknown>, [
        "category_id",
        "base_unit_id",
        "product_type",
        "is_active",
      ]);

      const features = new ApiFeatures(cleanedQuery)
        .filter()
        .search(["sku", "barcode", "name", "name_en", "description"])
        .sort()
        .pagination();

      const where: Record<string, any> = {
        ...features.queryOptions.where,
        ...buildCompanyOrGlobalWhere(req),
        is_deleted: false,
      };
      if (req.query.category_id) {
        where.category_id = parsePositiveInt(req.query.category_id, "category_id");
      }
      if (req.query.base_unit_id) {
        where.base_unit_id = parsePositiveInt(req.query.base_unit_id, "base_unit_id");
      }
      if (req.query.product_type) {
        where.product_type = String(req.query.product_type);
      }
      if (req.query.is_active !== undefined && req.query.is_active !== "") {
        where.is_active = req.query.is_active === "true";
      }

      const { rows, count: totalItems } = await WmsProduct.findAndCountAll({
        ...features.queryOptions,
        where,
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WmsProductCategory, as: "category", attributes: ["id", "code", "name", "name_en"], required: false },
          { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name", "name_en", "decimal_precision"], required: true },
        ],
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Products fetched successfully", rows, {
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

  async getProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id);
      const product = await WmsProduct.findOne({
        where: { id, is_deleted: false },
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WmsProductCategory, as: "category", attributes: ["id", "code", "name", "name_en"], required: false },
          { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name", "name_en", "decimal_precision"] },
          {
            model: WmsUnitConversion,
            as: "unitConversions",
            where: { is_deleted: false },
            required: false,
            include: [
              { model: WmsUnit, as: "fromUnit", attributes: ["id", "code", "name", "name_en"] },
              { model: WmsUnit, as: "toUnit", attributes: ["id", "code", "name", "name_en"] },
            ],
          },
        ],
      });
      if (!product) throw new AppError("المنتج غير موجود", 404);
      if (product.company_id) assertCompanyAccess(product.company_id, req);

      res.status(200).json(formatResponse(200, "Product fetched successfully", product));
    } catch (err) {
      next(err);
    }
  }

  async createProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const sku = normalizeNullableString(req.body.sku)?.toUpperCase() ?? (await generateNextSku(transaction));
      const barcode = normalizeNullableString(req.body.barcode);

      const dupSku = await WmsProduct.findOne({
        where: { is_deleted: false, sku: { [Op.iLike]: sku } },
        transaction,
      });
      if (dupSku) throw new AppError(`رمز الصنف SKU (${sku}) مستخدم بالفعل`, 400);

      if (barcode) {
        const dupBarcode = await WmsProduct.findOne({
          where: { is_deleted: false, barcode },
          transaction,
        });
        if (dupBarcode) throw new AppError(`الباركود (${barcode}) مستخدم لمنتج آخر`, 400);
      }

      const unit = await WmsUnit.findOne({
        where: { id: Number(req.body.base_unit_id), is_deleted: false },
        transaction,
      });
      if (!unit) throw new AppError("وحدة القياس الأساسية غير موجودة", 400);

      if (req.body.category_id) {
        const cat = await WmsProductCategory.findOne({
          where: { id: Number(req.body.category_id), is_deleted: false },
          transaction,
        });
        if (!cat) throw new AppError("التصنيف المحدد غير موجود", 400);
      }

      const companyId =
        isGlobalSuperAdmin(user) && req.body.company_id !== undefined
          ? req.body.company_id ?? null
          : getWmsCompanyFilter(req);

      const product = await WmsProduct.create(
        {
          company_id: companyId,
          sku,
          barcode,
          name: String(req.body.name).trim(),
          name_en: normalizeNullableString(req.body.name_en),
          description: normalizeNullableString(req.body.description),
          category_id: req.body.category_id ? Number(req.body.category_id) : null,
          base_unit_id: Number(req.body.base_unit_id),
          product_type: req.body.product_type ?? "storable",
          track_inventory:
            req.body.track_inventory !== undefined
              ? Boolean(req.body.track_inventory)
              : (req.body.product_type ?? "storable") === "storable",
          costing_method: req.body.costing_method ?? "weighted_average",
          standard_cost: Number(req.body.standard_cost ?? 0),
          selling_price: Number(req.body.selling_price ?? 0),
          reorder_point: Number(req.body.reorder_point ?? 0),
          reorder_qty: Number(req.body.reorder_qty ?? 0),
          min_stock_qty: Number(req.body.min_stock_qty ?? 0),
          max_stock_qty:
            req.body.max_stock_qty !== undefined && req.body.max_stock_qty !== null
              ? Number(req.body.max_stock_qty)
              : null,
          image_url: normalizeNullableString(req.body.image_url),
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : true,
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsProduct",
        entityId: product.id,
        newValues: toAuditSnapshot(product),
      });

      await transaction.commit();

      const full = await WmsProduct.findByPk(product.id, {
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WmsProductCategory, as: "category", attributes: ["id", "code", "name"], required: false },
          { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name", "name_en"] },
        ],
      });

      res.status(201).json(formatResponse(201, "Product created successfully", full));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const product = await WmsProduct.findOne({ where: { id, is_deleted: false }, transaction });
      if (!product) throw new AppError("المنتج غير موجود", 404);
      if (product.company_id) assertCompanyAccess(product.company_id, req);

      const oldSnapshot = toAuditSnapshot(product);

      let nextSku = product.sku;
      if (req.body.sku !== undefined) {
        nextSku = String(req.body.sku).trim().toUpperCase();
        const dupSku = await WmsProduct.findOne({
          where: { id: { [Op.ne]: id }, is_deleted: false, sku: { [Op.iLike]: nextSku } },
          transaction,
        });
        if (dupSku) throw new AppError(`رمز الصنف SKU (${nextSku}) مستخدم بالفعل`, 400);
      }

      let nextBarcode = product.barcode;
      if (req.body.barcode !== undefined) {
        nextBarcode = normalizeNullableString(req.body.barcode);
        if (nextBarcode) {
          const dupBc = await WmsProduct.findOne({
            where: { id: { [Op.ne]: id }, is_deleted: false, barcode: nextBarcode },
            transaction,
          });
          if (dupBc) throw new AppError(`الباركود (${nextBarcode}) مستخدم لمنتج آخر`, 400);
        }
      }

      if (req.body.base_unit_id !== undefined) {
        const nextUnitId = Number(req.body.base_unit_id);
        const unit = await WmsUnit.findOne({
          where: { id: nextUnitId, is_deleted: false },
          transaction,
        });
        if (!unit) throw new AppError("وحدة القياس الأساسية غير موجودة", 400);
        if (nextUnitId !== Number(product.base_unit_id)) {
          await assertProductBaseUnitEditable(product.id, transaction);
        }
      }

      if (req.body.category_id) {
        const cat = await WmsProductCategory.findOne({
          where: { id: Number(req.body.category_id), is_deleted: false },
          transaction,
        });
        if (!cat) throw new AppError("التصنيف المحدد غير موجود", 400);
      }

      await product.update(
        {
          sku: nextSku,
          barcode: nextBarcode,
          name: req.body.name !== undefined ? String(req.body.name).trim() : product.name,
          name_en: req.body.name_en !== undefined ? normalizeNullableString(req.body.name_en) : product.name_en,
          description:
            req.body.description !== undefined
              ? normalizeNullableString(req.body.description)
              : product.description,
          category_id:
            req.body.category_id !== undefined
              ? req.body.category_id
                ? Number(req.body.category_id)
                : null
              : product.category_id,
          base_unit_id:
            req.body.base_unit_id !== undefined ? Number(req.body.base_unit_id) : product.base_unit_id,
          product_type: req.body.product_type ?? product.product_type,
          track_inventory:
            req.body.track_inventory !== undefined
              ? Boolean(req.body.track_inventory)
              : req.body.product_type !== undefined && req.body.product_type !== product.product_type
                ? req.body.product_type === "storable"
                : product.track_inventory,
          costing_method: req.body.costing_method ?? product.costing_method,
          standard_cost:
            req.body.standard_cost !== undefined ? Number(req.body.standard_cost) : product.standard_cost,
          selling_price:
            req.body.selling_price !== undefined ? Number(req.body.selling_price) : product.selling_price,
          reorder_point:
            req.body.reorder_point !== undefined ? Number(req.body.reorder_point) : product.reorder_point,
          reorder_qty:
            req.body.reorder_qty !== undefined ? Number(req.body.reorder_qty) : product.reorder_qty,
          min_stock_qty:
            req.body.min_stock_qty !== undefined ? Number(req.body.min_stock_qty) : product.min_stock_qty,
          max_stock_qty:
            req.body.max_stock_qty !== undefined
              ? req.body.max_stock_qty !== null
                ? Number(req.body.max_stock_qty)
                : null
              : product.max_stock_qty,
          image_url:
            req.body.image_url !== undefined ? normalizeNullableString(req.body.image_url) : product.image_url,
          is_active: req.body.is_active !== undefined ? Boolean(req.body.is_active) : product.is_active,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsProduct",
        entityId: product.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(product),
      });

      await transaction.commit();

      const full = await WmsProduct.findByPk(product.id, {
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WmsProductCategory, as: "category", attributes: ["id", "code", "name"], required: false },
          { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name", "name_en"] },
        ],
      });

      res.status(200).json(formatResponse(200, "Product updated successfully", full));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteProduct(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const product = await WmsProduct.findOne({ where: { id, is_deleted: false }, transaction });
      if (!product) throw new AppError("المنتج غير موجود", 404);
      if (product.company_id) assertCompanyAccess(product.company_id, req);

      await assertProductDeletable(product.id, transaction);

      const oldSnapshot = toAuditSnapshot(product);
      await product.update({ is_deleted: true, is_active: false }, { transaction });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsProduct",
        entityId: product.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Product deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async uploadImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const rawData = String(req.body.image_data || "");
      const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(rawData);
      if (!match) {
        throw new AppError("صيغة الصورة غير مدعومة (مسموح PNG / JPG / WEBP فقط)", 400);
      }

      const ext = match[1].toLowerCase() === "jpeg" ? "jpg" : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], "base64");
      if (buffer.length > 2 * 1024 * 1024) {
        throw new AppError("حجم الصورة يتجاوز الحد المسموح (2MB)", 400);
      }

      const now = new Date();
      const year = String(now.getFullYear());
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const filename = `prod_${crypto.randomBytes(8).toString("hex")}.${ext}`;
      const targetDir = path.join(process.cwd(), "uploads", "public", "wms", "products", year, month);
      fs.mkdirSync(targetDir, { recursive: true });
      await fs.promises.writeFile(path.join(targetDir, filename), buffer);

      const image_url = `/uploads/wms/products/${year}/${month}/${filename}`;
      res.status(201).json(formatResponse(201, "Product image uploaded successfully", { image_url }));
    } catch (err) {
      next(err);
    }
  }
}

export const wmsProductsController = new WmsProductsController();
