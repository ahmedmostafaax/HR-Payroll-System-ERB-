import { NextFunction, Request, Response } from "express";
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsWarehouseProductCost from "../../../../database/Models/wms/wmsWarehouseProductCost.model";
import WmsStockBalance from "../../../../database/Models/wms/wmsStockBalance.model";
import WmsStockMovement from "../../../../database/Models/wms/wmsStockMovement.model";
import WmsCostRevaluation from "../../../../database/Models/wms/wmsCostRevaluation.model";
import WmsStockTransfer from "../../../../database/Models/wms/wmsStockTransfer.model";
import WmsStockAdjustment from "../../../../database/Models/wms/wmsStockAdjustment.model";
import User from "../../../../database/Models/user.model";
import JournalEntry from "../../../../database/Models/journal_entries";
import { formatResponse } from "../../../utils/responseFormatter";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
  getWmsCompanyFilter,
} from "../wmsAuth.middleware";
import { resolveWmsDateRange } from "../wmsDateHelpers";
import { parsePositiveInt } from "../wmsHelpers";

async function resolveAuthorizedWarehouseIds(req: Request): Promise<{
  warehouseIds: number[];
  warehouses: WmsWarehouse[];
}> {
  const scopedCompanyId = getWmsCompanyFilter(req);
  const where: Record<string, any> = { is_deleted: false };
  if (scopedCompanyId !== null) where.company_id = scopedCompanyId;

  if (req.query.warehouse_id) {
    const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
    await assertWarehouseAccess(whId, req);
    where.id = whId;
  } else {
    applyWarehouseScopeToWhere(where, req, "id");
  }

  const warehouses = await WmsWarehouse.findAll({
    where,
    attributes: ["id", "code", "name", "company_id", "is_active"],
    order: [["id", "ASC"]],
  });
  return { warehouseIds: warehouses.map((w) => w.id), warehouses };
}

class WmsReportsController {
  // A. Stock Valuation Report
  async getValuationReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { warehouseIds } = await resolveAuthorizedWarehouseIds(req);
      const view = req.query.view === "warehouse" ? "warehouse" : "location";
      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      const productId = req.query.product_id ? parsePositiveInt(req.query.product_id, "product_id") : null;

      if (warehouseIds.length === 0) {
        res.status(200).json(
          formatResponse(200, "Stock valuation report fetched", {
            rows: [],
            summary: { totalQty: 0, totalValuation: 0, distinctProducts: 0 },
          })
        );
        return;
      }

      const prodWhere: Record<PropertyKey, any> = { is_deleted: false };
      if (productId) prodWhere.id = productId;
      if (keyword) {
        prodWhere[Op.or] = [
          { sku: { [Op.iLike]: `%${keyword}%` } },
          { name: { [Op.iLike]: `%${keyword}%` } },
          { name_en: { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      // Authoritative warehouse+product valuation subledger (prevents double-counting across locations)
      const whCosts = await WmsWarehouseProductCost.findAll({
        where: {
          warehouse_id: warehouseIds,
          total_on_hand_qty: { [Op.gt]: 0 },
        },
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          {
            model: WmsProduct,
            as: "product",
            where: prodWhere,
            required: true,
            attributes: ["id", "sku", "name", "name_en"],
            include: [{ model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name"] }],
          },
        ],
        order: [["warehouse_id", "ASC"], ["product_id", "ASC"]],
      });

      const totalQty = whCosts.reduce((s, r: any) => s + Number(r.total_on_hand_qty || 0), 0);
      const totalValuation = whCosts.reduce((s, r: any) => s + Number(r.total_value || 0), 0);
      const distinctProducts = new Set(whCosts.map((r: any) => r.product_id)).size;

      if (view === "warehouse") {
        const rows = whCosts.map((r: any) => ({
          id: r.id,
          product_id: r.product_id,
          sku: r.product?.sku ?? "",
          product_name: r.product?.name ?? "",
          unit_code: r.product?.baseUnit?.code ?? "",
          warehouse_id: r.warehouse_id,
          warehouse_name: r.warehouse?.name ?? "",
          location_name: "—",
          quantity: Number(r.total_on_hand_qty || 0),
          unit_cost: Number(r.current_unit_cost || 0),
          total_value: Number(r.total_value || 0),
        }));

        res.status(200).json(
          formatResponse(200, "Stock valuation report fetched", {
            rows,
            summary: {
              totalQty: Math.round(totalQty * 10000) / 10000,
              totalValuation: Math.round(totalValuation * 100) / 100,
              distinctProducts,
            },
          })
        );
        return;
      }

      const locBalances = await WmsStockBalance.findAll({
        where: {
          warehouse_id: warehouseIds,
          on_hand_qty: { [Op.gt]: 0 },
        },
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
          {
            model: WmsProduct,
            as: "product",
            where: prodWhere,
            required: true,
            attributes: ["id", "sku", "name", "name_en"],
            include: [{ model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name"] }],
          },
        ],
        order: [["warehouse_id", "ASC"], ["product_id", "ASC"], ["location_id", "ASC"]],
      });

      const rows = locBalances.map((r: any) => {
        const q = Number(r.on_hand_qty || 0);
        const uc = Number(r.avg_unit_cost || 0);
        return {
          id: r.id,
          product_id: r.product_id,
          sku: r.product?.sku ?? "",
          product_name: r.product?.name ?? "",
          unit_code: r.product?.baseUnit?.code ?? "",
          warehouse_id: r.warehouse_id,
          warehouse_name: r.warehouse?.name ?? "",
          location_id: r.location_id,
          location_name: r.location ? `${r.location.code} — ${r.location.name}` : "—",
          quantity: q,
          unit_cost: uc,
          total_value: Math.round(q * uc * 100) / 100,
        };
      });

      res.status(200).json(
        formatResponse(200, "Stock valuation report fetched", {
          rows,
          summary: {
            totalQty: Math.round(totalQty * 10000) / 10000,
            totalValuation: Math.round(totalValuation * 100) / 100,
            distinctProducts,
          },
        })
      );
    } catch (err) {
      next(err);
    }
  }

  // B. Stock Movement Report
  async getMovementReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { warehouseIds } = await resolveAuthorizedWarehouseIds(req);
      const dateRange = resolveWmsDateRange(
        typeof req.query.date_preset === "string" ? req.query.date_preset : undefined,
        typeof req.query.from_date === "string" ? req.query.from_date : undefined,
        typeof req.query.to_date === "string" ? req.query.to_date : undefined
      );

      if (warehouseIds.length === 0) {
        res.status(200).json(formatResponse(200, "Movement report fetched", { rows: [], summary: { totalInbound: 0, totalOutbound: 0 } }));
        return;
      }

      const where: Record<string, any> = { warehouse_id: warehouseIds };
      if (dateRange) {
        where.posting_date = { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] };
      }
      if (req.query.product_id) {
        where.product_id = parsePositiveInt(req.query.product_id, "product_id");
      }
      if (req.query.movement_type) {
        where.movement_type = String(req.query.movement_type);
      }

      const prodWhere: Record<PropertyKey, any> = {};
      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        prodWhere[Op.or] = [
          { sku: { [Op.iLike]: `%${keyword}%` } },
          { name: { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      const reqLimit = Number(req.query.limit);
      const effectiveLimit =
        req.query.export === "true"
          ? undefined
          : Number.isFinite(reqLimit) && reqLimit > 0
            ? Math.min(20000, Math.floor(reqLimit))
            : 5000;

      const movements = await WmsStockMovement.findAll({
        where,
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
          {
            model: WmsProduct,
            as: "product",
            attributes: ["id", "sku", "name"],
            ...(keyword ? { where: prodWhere, required: true } : {}),
          },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
        ],
        ...(effectiveLimit ? { limit: effectiveLimit } : {}),
        order: [["posting_date", "DESC"], ["id", "DESC"]],
      });

      let totalInbound = 0;
      let totalOutbound = 0;

      const rows = movements.map((m: any) => {
        const signed = Number(m.signed_qty_base || 0);
        const inbound = signed > 0 ? signed : 0;
        const outbound = signed < 0 ? Math.abs(signed) : 0;
        totalInbound += inbound;
        totalOutbound += outbound;

        return {
          id: m.id,
          movement_number: m.movement_number,
          posting_date: m.posting_date,
          product_id: m.product_id,
          sku: m.product?.sku ?? "",
          product_name: m.product?.name ?? "",
          movement_type: m.movement_type,
          warehouse_name: m.warehouse?.name ?? "",
          location_name: m.location ? `${m.location.code} — ${m.location.name}` : "—",
          inbound_qty: Math.round(inbound * 10000) / 10000,
          outbound_qty: Math.round(outbound * 10000) / 10000,
          unit_cost: Number(m.unit_cost || 0),
          total_cost: Number(m.total_cost || 0),
          reference_type: m.reference_type,
          reference_id: m.reference_id,
          user_name: m.creator?.name ?? "—",
        };
      });

      res.status(200).json(
        formatResponse(200, "Stock movement report fetched", {
          rows,
          summary: {
            totalInbound: Math.round(totalInbound * 10000) / 10000,
            totalOutbound: Math.round(totalOutbound * 10000) / 10000,
          },
        })
      );
    } catch (err) {
      next(err);
    }
  }

  // C. Low Stock & Zero Stock Report
  async getLowStockReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { warehouseIds, warehouses } = await resolveAuthorizedWarehouseIds(req);
      const scopedCompanyId = getWmsCompanyFilter(req);

      if (warehouseIds.length === 0) {
        res.status(200).json(formatResponse(200, "Low stock report fetched", { rows: [], summary: { lowStockCount: 0, zeroStockCount: 0 } }));
        return;
      }

      const prodWhere: Record<PropertyKey, any> = { is_deleted: false, is_active: true };
      if (scopedCompanyId !== null) {
        prodWhere[Op.or] = [{ company_id: scopedCompanyId }, { company_id: null }];
      }
      if (req.query.product_id) {
        prodWhere.id = parsePositiveInt(req.query.product_id, "product_id");
      }

      const [products, whCosts] = await Promise.all([
        WmsProduct.findAll({
          where: prodWhere,
          include: [{ model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name"] }],
          order: [["id", "ASC"]],
        }),
        WmsWarehouseProductCost.findAll({
          where: { warehouse_id: warehouseIds },
        }),
      ]);

      const qtyByWhProd = new Map<string, number>();
      for (const wc of whCosts as any[]) {
        qtyByWhProd.set(`${wc.warehouse_id}:${wc.product_id}`, Number(wc.total_on_hand_qty || 0));
      }

      const rows: any[] = [];
      let lowStockCount = 0;
      let zeroStockCount = 0;

      for (const p of products as any[]) {
        const rp = Number(p.reorder_point || 0);
        const rq = Number(p.reorder_qty || 0);
        for (const w of warehouses) {
          if (w.company_id && p.company_id && w.company_id !== p.company_id) continue;
          const currentQty = qtyByWhProd.get(`${w.id}:${p.id}`) ?? 0;
          const isZero = currentQty <= 0;
          const isLow = rp > 0 && currentQty <= rp;
          if (isZero) zeroStockCount += 1;
          if (isLow) lowStockCount += 1;

          if (isZero || isLow) {
            const deficit = Math.max(0, rp - currentQty);
            const suggested = Math.max(rq, deficit);
            rows.push({
              id: `${w.id}-${p.id}`,
              product_id: p.id,
              sku: p.sku,
              product_name: p.name,
              unit_code: p.baseUnit?.code ?? "",
              warehouse_id: w.id,
              warehouse_name: w.name,
              current_qty: currentQty,
              reorder_point: rp,
              suggested_reorder_qty: Math.round(suggested * 10000) / 10000,
              is_zero_stock: isZero,
            });
          }
        }
      }

      res.status(200).json(
        formatResponse(200, "Low stock report fetched", {
          rows,
          summary: { lowStockCount, zeroStockCount },
        })
      );
    } catch (err) {
      next(err);
    }
  }

  // D. Warehouse Performance Report
  async getWarehousePerformanceReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { warehouseIds, warehouses } = await resolveAuthorizedWarehouseIds(req);
      const dateRange = resolveWmsDateRange(
        typeof req.query.date_preset === "string" ? req.query.date_preset : undefined,
        typeof req.query.from_date === "string" ? req.query.from_date : undefined,
        typeof req.query.to_date === "string" ? req.query.to_date : undefined
      );

      if (warehouseIds.length === 0) {
        res.status(200).json(formatResponse(200, "Warehouse performance report fetched", { rows: [] }));
        return;
      }

      const movWhere: Record<string, any> = { warehouse_id: warehouseIds };
      if (dateRange) {
        movWhere.posting_date = { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] };
      }

      const [whCosts, movAggRaw, transfers, adjustments] = await Promise.all([
        WmsWarehouseProductCost.findAll({ where: { warehouse_id: warehouseIds } }),
        sequelize.query<{
          warehouse_id: number;
          in_qty: string | number;
          out_qty: string | number;
        }>(
          `
          SELECT warehouse_id,
                 ROUND(SUM(CASE WHEN signed_qty_base > 0 THEN signed_qty_base ELSE 0 END)::numeric, 4) AS in_qty,
                 ROUND(SUM(CASE WHEN signed_qty_base < 0 THEN ABS(signed_qty_base) ELSE 0 END)::numeric, 4) AS out_qty
          FROM wms_stock_movements
          WHERE warehouse_id IN (:warehouseIds)
            ${dateRange ? "AND posting_date BETWEEN :fromDate AND :toDate" : ""}
          GROUP BY warehouse_id
          `,
          {
            type: QueryTypes.SELECT,
            replacements: {
              warehouseIds,
              ...(dateRange
                ? { fromDate: dateRange.fromDateStr, toDate: dateRange.toDateStr }
                : {}),
            },
          }
        ),
        WmsStockTransfer.findAll({
          where: {
            is_deleted: false,
            status: { [Op.in]: ["dispatched", "in_transit", "partially_received", "received"] },
            [Op.or]: [
              { source_warehouse_id: warehouseIds },
              { destination_warehouse_id: warehouseIds },
            ],
            ...(dateRange ? { transfer_date: { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] } } : {}),
          },
        }),
        WmsStockAdjustment.findAll({
          where: {
            is_deleted: false,
            status: "confirmed",
            warehouse_id: warehouseIds,
            ...(dateRange ? { adjustment_date: { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] } } : {}),
          },
        }),
      ]);

      const movAggByWh = new Map<number, { inQty: number; outQty: number }>();
      for (const row of movAggRaw) {
        movAggByWh.set(Number(row.warehouse_id), {
          inQty: Number(row.in_qty || 0),
          outQty: Number(row.out_qty || 0),
        });
      }

      const rows = warehouses.map((w) => {
        const whVal = (whCosts as any[])
          .filter((c) => c.warehouse_id === w.id)
          .reduce((s, c) => s + Number(c.total_value || 0), 0);

        const agg = movAggByWh.get(w.id);
        const inQty = agg?.inQty ?? 0;
        const outQty = agg?.outQty ?? 0;

        const trfCount = (transfers as any[]).filter(
          (t) => t.source_warehouse_id === w.id || t.destination_warehouse_id === w.id
        ).length;
        const adjCount = (adjustments as any[]).filter((a) => a.warehouse_id === w.id).length;

        return {
          id: w.id,
          warehouse_id: w.id,
          warehouse_code: w.code,
          warehouse_name: w.name,
          incoming_qty: Math.round(inQty * 10000) / 10000,
          outgoing_qty: Math.round(outQty * 10000) / 10000,
          transfers_count: trfCount,
          adjustments_count: adjCount,
          current_valuation: Math.round(whVal * 100) / 100,
        };
      });

      res.status(200).json(formatResponse(200, "Warehouse performance report fetched", { rows }));
    } catch (err) {
      next(err);
    }
  }

  // E. Manual Revaluation Report
  async getRevaluationReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { warehouseIds } = await resolveAuthorizedWarehouseIds(req);
      const dateRange = resolveWmsDateRange(
        typeof req.query.date_preset === "string" ? req.query.date_preset : undefined,
        typeof req.query.from_date === "string" ? req.query.from_date : undefined,
        typeof req.query.to_date === "string" ? req.query.to_date : undefined
      );

      if (warehouseIds.length === 0) {
        res.status(200).json(formatResponse(200, "Revaluation report fetched", { rows: [] }));
        return;
      }

      const where: Record<string, any> = { warehouse_id: warehouseIds };
      if (dateRange) {
        where.effective_date = { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] };
      }
      if (req.query.product_id) {
        where.product_id = parsePositiveInt(req.query.product_id, "product_id");
      }

      const reqLimit = Number(req.query.limit);
      const effectiveLimit =
        req.query.export === "true"
          ? undefined
          : Number.isFinite(reqLimit) && reqLimit > 0
            ? Math.min(20000, Math.floor(reqLimit))
            : 5000;

      const records = await WmsCostRevaluation.findAll({
        where,
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
          { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
        ],
        order: [["effective_date", "DESC"], ["id", "DESC"]],
        ...(effectiveLimit ? { limit: effectiveLimit } : {}),
      });

      const rows = records.map((r: any) => ({
        id: r.id,
        revaluation_number: r.revaluation_number,
        product_id: r.product_id,
        sku: r.product?.sku ?? "",
        product_name: r.product?.name ?? "",
        warehouse_name: r.warehouse?.name ?? "",
        previous_unit_cost: Number(r.previous_unit_cost || 0),
        new_unit_cost: Number(r.new_unit_cost || 0),
        quantity_affected: Number(r.quantity_affected || 0),
        value_difference: Number(r.value_difference || 0),
        user_name: r.creator?.name ?? "—",
        effective_date: r.effective_date,
        reason: r.reason,
        journal_entry_id: r.journal_entry_id,
        journal_posting_number: r.journalEntry?.posting_number ?? (r.journal_entry_id ? `#${r.journal_entry_id}` : "—"),
      }));

      res.status(200).json(formatResponse(200, "Revaluation report fetched", { rows }));
    } catch (err) {
      next(err);
    }
  }
}

export const wmsReportsController = new WmsReportsController();
