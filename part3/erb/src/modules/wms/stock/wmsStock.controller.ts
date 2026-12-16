import { NextFunction, Request, Response } from "express";
import { Op } from "sequelize";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import WmsProductCategory from "../../../../database/Models/wms/wmsProductCategory.model";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsWarehouseProductCost from "../../../../database/Models/wms/wmsWarehouseProductCost.model";
import WmsStockBalance from "../../../../database/Models/wms/wmsStockBalance.model";
import WmsStockMovement from "../../../../database/Models/wms/wmsStockMovement.model";
import WmsCostRevaluation from "../../../../database/Models/wms/wmsCostRevaluation.model";
import User from "../../../../database/Models/user.model";
import JournalEntry from "../../../../database/Models/journal_entries";
import { AppError } from "../../../utils/appError";
import { formatResponse } from "../../../utils/responseFormatter";
import { assertCompanyAccess } from "../../../utils/companyScope";
import { wmsCostingService } from "../../../services/wms/wmsCosting.service";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
  getWmsCompanyFilter,
} from "../wmsAuth.middleware";
import { parsePositiveInt } from "../wmsHelpers";

class WmsStockController {
  async listBalances(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const view = req.query.view === "warehouse" ? "warehouse" : "location";
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      const warehouseIncludeWhere: Record<string, any> = { is_deleted: false };
      if (scopedCompanyId !== null) {
        warehouseIncludeWhere.company_id = scopedCompanyId;
      }

      const baseWhere: Record<string, any> = {};
      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        baseWhere.warehouse_id = whId;
      } else {
        applyWarehouseScopeToWhere(baseWhere, req, "warehouse_id");
      }

      if (req.query.product_id) {
        baseWhere.product_id = parsePositiveInt(req.query.product_id, "product_id");
      }

      const productIncludeWhere: Record<PropertyKey, any> = { is_deleted: false };
      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        productIncludeWhere[Op.or] = [
          { sku: { [Op.iLike]: `%${keyword}%` } },
          { barcode: { [Op.iLike]: `%${keyword}%` } },
          { name: { [Op.iLike]: `%${keyword}%` } },
          { name_en: { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      if (view === "warehouse") {
        if (req.query.in_stock_only === "true") {
          baseWhere.total_on_hand_qty = { [Op.gt]: 0 };
        }

        const { rows, count: totalItems } = await WmsWarehouseProductCost.findAndCountAll({
          where: baseWhere,
          include: [
            {
              model: WmsWarehouse,
              as: "warehouse",
              where: warehouseIncludeWhere,
              required: true,
              attributes: ["id", "code", "name", "company_id"],
            },
            {
              model: WmsProduct,
              as: "product",
              where: productIncludeWhere,
              required: true,
              attributes: [
                "id",
                "sku",
                "barcode",
                "name",
                "name_en",
                "selling_price",
                "reorder_point",
                "min_stock_qty",
              ],
              include: [
                { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name", "name_en"] },
                { model: WmsProductCategory, as: "category", attributes: ["id", "code", "name"] },
              ],
            },
          ],
          subQuery: false,
          limit,
          offset,
          order: [["updatedAt", "DESC"]],
        });

        const formatted = rows.map((r: any) => {
          const json = r.toJSON();
          return {
            ...json,
            on_hand_qty: json.total_on_hand_qty,
            avg_unit_cost: json.current_unit_cost,
            available_qty: json.total_on_hand_qty,
          };
        });

        res.status(200).json(
          formatResponse(200, "Warehouse stock balances fetched successfully", formatted, {
            page,
            limit,
            totalItems,
            totalPages: Math.ceil(totalItems / limit),
          })
        );
        return;
      }

      if (req.query.location_id) {
        baseWhere.location_id = parsePositiveInt(req.query.location_id, "location_id");
      }
      if (req.query.in_stock_only === "true") {
        baseWhere.on_hand_qty = { [Op.gt]: 0 };
      }

      const { rows, count: totalItems } = await WmsStockBalance.findAndCountAll({
        where: baseWhere,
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
            as: "location",
            where: { is_deleted: false },
            required: true,
            attributes: ["id", "code", "name", "location_type", "is_default"],
          },
          {
            model: WmsProduct,
            as: "product",
            where: productIncludeWhere,
            required: true,
            attributes: [
              "id",
              "sku",
              "barcode",
              "name",
              "name_en",
              "selling_price",
              "reorder_point",
              "min_stock_qty",
            ],
            include: [
              { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name", "name_en"] },
              { model: WmsProductCategory, as: "category", attributes: ["id", "code", "name"] },
            ],
          },
        ],
        subQuery: false,
        limit,
        offset,
        order: [["updatedAt", "DESC"]],
      });

      const formatted = rows.map((r: any) => {
        const json = r.toJSON();
        const available = Number(json.on_hand_qty || 0) - Number(json.reserved_qty || 0);
        return {
          ...json,
          available_qty: Math.round(available * 10000) / 10000,
        };
      });

      res.status(200).json(
        formatResponse(200, "Stock balances fetched successfully", formatted, {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit),
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async getProductStockDetails(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const productId = parsePositiveInt(req.params.productId, "productId");
      const product = await WmsProduct.findOne({
        where: { id: productId, is_deleted: false },
        include: [
          { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name", "name_en"] },
          { model: WmsProductCategory, as: "category", attributes: ["id", "code", "name"] },
        ],
      });
      if (!product) throw new AppError("المنتج غير موجود", 404);
      if (product.company_id) assertCompanyAccess(product.company_id, req);

      const scopedCompanyId = getWmsCompanyFilter(req);
      const warehouseIncludeWhere: Record<string, any> = { is_deleted: false };
      if (scopedCompanyId !== null) {
        warehouseIncludeWhere.company_id = scopedCompanyId;
      }

      const scopeWhere: Record<string, any> = { product_id: productId };
      applyWarehouseScopeToWhere(scopeWhere, req, "warehouse_id");

      const [warehouseCosts, locationBalances, recentMovements, revaluations] = await Promise.all([
        WmsWarehouseProductCost.findAll({
          where: scopeWhere,
          include: [
            {
              model: WmsWarehouse,
              as: "warehouse",
              where: warehouseIncludeWhere,
              required: true,
              attributes: ["id", "code", "name", "company_id"],
            },
          ],
          order: [["warehouse_id", "ASC"]],
        }),
        WmsStockBalance.findAll({
          where: scopeWhere,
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
              as: "location",
              attributes: ["id", "code", "name", "location_type", "is_default"],
            },
          ],
          order: [
            ["warehouse_id", "ASC"],
            ["location_id", "ASC"],
          ],
        }),
        WmsStockMovement.findAll({
          where: scopeWhere,
          include: [
            {
              model: WmsWarehouse,
              as: "warehouse",
              where: warehouseIncludeWhere,
              required: true,
              attributes: ["id", "code", "name"],
            },
            { model: WmsLocation, as: "location", attributes: ["id", "code", "name"], required: false },
            { model: WmsUnit, as: "inputUnit", attributes: ["id", "code", "name"] },
            { model: User, as: "creator", attributes: ["id", "name"], required: false },
          ],
          limit: 50,
          order: [["id", "DESC"]],
        }),
        WmsCostRevaluation.findAll({
          where: scopeWhere,
          include: [
            {
              model: WmsWarehouse,
              as: "warehouse",
              where: warehouseIncludeWhere,
              required: true,
              attributes: ["id", "code", "name"],
            },
            { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
            { model: User, as: "creator", attributes: ["id", "name"], required: false },
          ],
          order: [["id", "DESC"]],
        }),
      ]);

      const totalQty = warehouseCosts.reduce((s, w) => s + Number(w.total_on_hand_qty || 0), 0);
      const totalValue = warehouseCosts.reduce((s, w) => s + Number(w.total_value || 0), 0);

      res.status(200).json(
        formatResponse(200, "Product stock details fetched successfully", {
          product,
          summary: {
            total_on_hand_qty: Math.round(totalQty * 10000) / 10000,
            total_inventory_value: Math.round(totalValue * 100) / 100,
          },
          warehouseCosts,
          locationBalances,
          recentMovements,
          revaluations,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async listMovements(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      const where: Record<PropertyKey, any> = {};
      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        where.warehouse_id = whId;
      } else {
        applyWarehouseScopeToWhere(where, req, "warehouse_id");
      }

      if (req.query.location_id) {
        where.location_id = parsePositiveInt(req.query.location_id, "location_id");
      }
      if (req.query.product_id) {
        where.product_id = parsePositiveInt(req.query.product_id, "product_id");
      }
      if (req.query.movement_type) {
        where.movement_type = String(req.query.movement_type);
      }
      if (req.query.reference_type) {
        where.reference_type = String(req.query.reference_type);
      }
      if (req.query.from_date || req.query.to_date) {
        where.posting_date = {};
        if (req.query.from_date) where.posting_date[Op.gte] = String(req.query.from_date);
        if (req.query.to_date) where.posting_date[Op.lte] = String(req.query.to_date);
      }

      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        where[Op.or] = [
          { movement_number: { [Op.iLike]: `%${keyword}%` } },
          { "$product.sku$": { [Op.iLike]: `%${keyword}%` } },
          { "$product.name$": { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      const warehouseIncludeWhere: Record<string, any> = { is_deleted: false };
      if (scopedCompanyId !== null) {
        warehouseIncludeWhere.company_id = scopedCompanyId;
      }

      const { rows, count: totalItems } = await WmsStockMovement.findAndCountAll({
        where,
        include: [
          {
            model: WmsWarehouse,
            as: "warehouse",
            where: warehouseIncludeWhere,
            required: true,
            attributes: ["id", "code", "name", "company_id"],
          },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"], required: false },
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name", "name_en"], required: true },
          { model: WmsUnit, as: "inputUnit", attributes: ["id", "code", "name", "name_en"], required: true },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
        ],
        subQuery: false,
        limit,
        offset,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock movements fetched successfully", rows, {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit),
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async revalueStock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = (req as any).user;
      const warehouseId = parsePositiveInt(req.body.warehouse_id, "warehouse_id");
      const productId = parsePositiveInt(req.body.product_id, "product_id");

      await assertWarehouseAccess(warehouseId, req);

      const reval = await wmsCostingService.revalueStock(
        {
          warehouseId,
          productId,
          newUnitCost: Number(req.body.new_unit_cost),
          effectiveDate: String(req.body.effective_date).slice(0, 10),
          reason: String(req.body.reason),
          userId: user?.id ?? null,
        },
        req
      );

      res.status(201).json(formatResponse(201, "Stock revalued successfully", reval));
    } catch (err) {
      next(err);
    }
  }

  async listRevaluations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const where: Record<string, any> = {};
      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        where.warehouse_id = whId;
      } else {
        applyWarehouseScopeToWhere(where, req, "warehouse_id");
      }
      if (req.query.product_id) {
        where.product_id = parsePositiveInt(req.query.product_id, "product_id");
      }

      const warehouseIncludeWhere: Record<string, any> = { is_deleted: false };
      if (scopedCompanyId !== null) {
        warehouseIncludeWhere.company_id = scopedCompanyId;
      }

      const rows = await WmsCostRevaluation.findAll({
        where,
        include: [
          {
            model: WmsWarehouse,
            as: "warehouse",
            where: warehouseIncludeWhere,
            required: true,
            attributes: ["id", "code", "name"],
          },
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
          { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
        ],
        order: [["id", "DESC"]],
        limit: 100,
      });

      res.status(200).json(formatResponse(200, "Cost revaluations fetched successfully", rows));
    } catch (err) {
      next(err);
    }
  }
}

export const wmsStockController = new WmsStockController();
