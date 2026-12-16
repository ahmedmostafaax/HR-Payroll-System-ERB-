import { NextFunction, Request, Response } from "express";
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsProductCategory from "../../../../database/Models/wms/wmsProductCategory.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import WmsSupplier from "../../../../database/Models/wms/wmsSupplier.model";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsWarehouseProductCost from "../../../../database/Models/wms/wmsWarehouseProductCost.model";
import WmsStockMovement from "../../../../database/Models/wms/wmsStockMovement.model";
import WmsGoodsReceipt from "../../../../database/Models/wms/wmsGoodsReceipt.model";
import WmsStockIssue from "../../../../database/Models/wms/wmsStockIssue.model";
import WmsStockTransfer from "../../../../database/Models/wms/wmsStockTransfer.model";
import WmsStockAdjustment from "../../../../database/Models/wms/wmsStockAdjustment.model";
import { formatResponse } from "../../../utils/responseFormatter";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
  getWmsCompanyFilter,
  getWmsContext,
} from "../wmsAuth.middleware";
import { resolveWmsDateRange } from "../wmsDateHelpers";
import { parsePositiveInt } from "../wmsHelpers";
import { WMS_PERMISSION_CATALOG, WMS_ROLE_PROFILE } from "../wmsPermissions";

class WmsAccessController {
  async getMyAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ctx = getWmsContext(req);
      const permissions = Array.from(ctx.permissions);

      res.status(200).json(
        formatResponse(200, "WMS access profile fetched successfully", {
          userId: ctx.userId,
          globalRole: ctx.globalRole,
          wmsRole: ctx.wmsRole,
          wmsRoleLabel: ctx.wmsRoleLabel,
          wmsRoleProfile: WMS_ROLE_PROFILE,
          hasWmsAccess: permissions.length > 0,
          isGlobalOrCompanyAdmin: ctx.isGlobalWmsAdmin || ctx.isCompanyWmsAdmin,
          hasBroadWarehouseAccess: ctx.hasBroadWarehouseAccess,
          allowedWarehouseIds: ctx.allowedWarehouseIds,
          permissions,
          assignments: ctx.assignments,
          permissionCatalog: WMS_PERMISSION_CATALOG,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async getDashboardSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const datePreset = typeof req.query.date_preset === "string" ? req.query.date_preset : undefined;
      const fromDate = typeof req.query.from_date === "string" ? req.query.from_date : undefined;
      const toDate = typeof req.query.to_date === "string" ? req.query.to_date : undefined;
      const dateRange = resolveWmsDateRange(datePreset, fromDate, toDate);

      const warehouseWhere: Record<string, any> = { is_deleted: false };
      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        warehouseWhere.id = whId;
      } else {
        applyWarehouseScopeToWhere(warehouseWhere, req, "id");
      }
      if (scopedCompanyId !== null) {
        warehouseWhere.company_id = scopedCompanyId;
      }

      const warehouses = await WmsWarehouse.findAll({
        where: warehouseWhere,
        attributes: ["id", "code", "name", "warehouse_type", "is_active", "company_id", "createdAt"],
        order: [["id", "DESC"]],
      });

      const accessibleWarehouseIds = warehouses.map((w) => w.id);

      const locationCount =
        accessibleWarehouseIds.length > 0
          ? await WmsLocation.count({
              where: {
                is_deleted: false,
                warehouse_id: accessibleWarehouseIds,
              },
            })
          : 0;

      const companyOrGlobalWhere: Record<PropertyKey, any> = { is_deleted: false };
      if (scopedCompanyId !== null) {
        companyOrGlobalWhere[Op.or] = [{ company_id: scopedCompanyId }, { company_id: null }];
      }

      const [
        totalProducts,
        activeProducts,
        allActiveProductsList,
        totalCategories,
        totalSuppliers,
        totalUnits,
        recentProducts,
        warehouseCosts,
        goodsReceivedCount,
        stockIssuedCount,
        transfersCount,
        adjustmentsCount,
        recentMovements,
      ] = await Promise.all([
        WmsProduct.count({ where: companyOrGlobalWhere }),
        WmsProduct.count({ where: { ...companyOrGlobalWhere, is_active: true } }),
        WmsProduct.findAll({
          where: { ...companyOrGlobalWhere, is_active: true },
          attributes: ["id", "sku", "name", "reorder_point", "reorder_qty"],
        }),
        WmsProductCategory.count({ where: companyOrGlobalWhere }),
        WmsSupplier.count({ where: companyOrGlobalWhere }),
        WmsUnit.count({ where: companyOrGlobalWhere }),
        WmsProduct.findAll({
          where: companyOrGlobalWhere,
          limit: 5,
          order: [["id", "DESC"]],
          attributes: ["id", "sku", "name", "product_type", "selling_price", "standard_cost", "reorder_point", "is_active", "createdAt"],
        }),
        accessibleWarehouseIds.length > 0
          ? WmsWarehouseProductCost.findAll({
              where: { warehouse_id: accessibleWarehouseIds },
              include: [
                { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
                {
                  model: WmsProduct,
                  as: "product",
                  attributes: ["id", "sku", "name", "reorder_point", "reorder_qty", "min_stock_qty", "category_id"],
                  include: [{ model: WmsProductCategory, as: "category", attributes: ["id", "name"], required: false }],
                },
              ],
            })
          : Promise.resolve([]),
        accessibleWarehouseIds.length > 0
          ? WmsGoodsReceipt.count({
              where: {
                is_deleted: false,
                status: "confirmed",
                warehouse_id: accessibleWarehouseIds,
                ...(dateRange ? { receipt_date: { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] } } : {}),
              },
            })
          : Promise.resolve(0),
        accessibleWarehouseIds.length > 0
          ? WmsStockIssue.count({
              where: {
                is_deleted: false,
                status: "confirmed",
                warehouse_id: accessibleWarehouseIds,
                ...(dateRange ? { issue_date: { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] } } : {}),
              },
            })
          : Promise.resolve(0),
        accessibleWarehouseIds.length > 0
          ? WmsStockTransfer.count({
              where: {
                is_deleted: false,
                status: { [Op.in]: ["dispatched", "in_transit", "partially_received", "received"] },
                [Op.or]: [
                  { source_warehouse_id: accessibleWarehouseIds },
                  { destination_warehouse_id: accessibleWarehouseIds },
                ],
                ...(dateRange ? { transfer_date: { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] } } : {}),
              },
            })
          : Promise.resolve(0),
        accessibleWarehouseIds.length > 0
          ? WmsStockAdjustment.count({
              where: {
                is_deleted: false,
                status: "confirmed",
                warehouse_id: accessibleWarehouseIds,
                ...(dateRange ? { adjustment_date: { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] } } : {}),
              },
            })
          : Promise.resolve(0),
        accessibleWarehouseIds.length > 0
          ? WmsStockMovement.findAll({
              where: {
                warehouse_id: accessibleWarehouseIds,
                ...(dateRange ? { posting_date: { [Op.between]: [dateRange.fromDateStr, dateRange.toDateStr] } } : {}),
              },
              include: [
                { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
                { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
              ],
              limit: 8,
              order: [["id", "DESC"]],
            })
          : Promise.resolve([]),
      ]);

      const currentStockQty = warehouseCosts.reduce((s, r: any) => s + Number(r.total_on_hand_qty || 0), 0);
      const totalInventoryValuation = warehouseCosts.reduce((s, r: any) => s + Number(r.total_value || 0), 0);

      const whValMap = new Map<number, { warehouse_id: number; name: string; total_value: number; total_qty: number }>();
      const catValMap = new Map<string, { category: string; total_value: number; total_qty: number }>();
      const lowStockProducts: any[] = [];
      const qtyByProduct = new Map<number, number>();

      for (const wc of warehouseCosts as any[]) {
        const val = Number(wc.total_value || 0);
        const qty = Number(wc.total_on_hand_qty || 0);
        qtyByProduct.set(wc.product_id, (qtyByProduct.get(wc.product_id) ?? 0) + qty);

        const whName = wc.warehouse?.name ?? `#${wc.warehouse_id}`;
        const prevWh = whValMap.get(wc.warehouse_id) ?? { warehouse_id: wc.warehouse_id, name: whName, total_value: 0, total_qty: 0 };
        prevWh.total_value = Math.round((prevWh.total_value + val) * 100) / 100;
        prevWh.total_qty = Math.round((prevWh.total_qty + qty) * 10000) / 10000;
        whValMap.set(wc.warehouse_id, prevWh);

        const catName = wc.product?.category?.name ?? "غير مصنف";
        const prevCat = catValMap.get(catName) ?? { category: catName, total_value: 0, total_qty: 0 };
        prevCat.total_value = Math.round((prevCat.total_value + val) * 100) / 100;
        prevCat.total_qty = Math.round((prevCat.total_qty + qty) * 10000) / 10000;
        catValMap.set(catName, prevCat);

        const reorder = Number(wc.product?.reorder_point || 0);
        const reorderQty = Number(wc.product?.reorder_qty || 0);
        if (reorder > 0 && qty <= reorder) {
          lowStockProducts.push({
            warehouse_id: wc.warehouse_id,
            warehouse_name: whName,
            product_id: wc.product_id,
            sku: wc.product?.sku,
            name: wc.product?.name,
            on_hand_qty: qty,
            reorder_point: reorder,
            suggested_reorder_qty: Math.max(reorderQty, Math.max(0, reorder - qty)),
          });
        }
      }

      const zeroStockProductsCount = (allActiveProductsList as any[]).filter(
        (p) => (qtyByProduct.get(p.id) ?? 0) <= 0
      ).length;

      // Compute top moving, most received, most issued & time trends via full PostgreSQL GROUP BY aggregations (no row cap)
      const dateSqlClause = dateRange
        ? "AND m.posting_date BETWEEN :fromDate AND :toDate"
        : "";
      const replacements: Record<string, unknown> = {
        warehouseIds: accessibleWarehouseIds,
        ...(dateRange ? { fromDate: dateRange.fromDateStr, toDate: dateRange.toDateStr } : {}),
      };

      const [topMovingRaw, mostReceivedRaw, mostIssuedRaw, trendRaw] =
        accessibleWarehouseIds.length > 0
          ? await Promise.all([
              sequelize.query<{
                product_id: number;
                sku: string;
                name: string;
                total_qty: string | number;
                movements_count: string | number;
              }>(
                `
                SELECT m.product_id,
                       MAX(p.sku) AS sku,
                       MAX(p.name) AS name,
                       ROUND(SUM(ABS(m.qty_base))::numeric, 4) AS total_qty,
                       COUNT(*)::int AS movements_count
                FROM wms_stock_movements m
                INNER JOIN wms_products p ON p.id = m.product_id
                WHERE m.warehouse_id IN (:warehouseIds)
                  AND m.direction <> 'reval'
                  AND ABS(m.qty_base) > 0
                  ${dateSqlClause}
                GROUP BY m.product_id
                ORDER BY total_qty DESC
                LIMIT 6
                `,
                { type: QueryTypes.SELECT, replacements }
              ),
              sequelize.query<{
                product_id: number;
                sku: string;
                name: string;
                received_qty: string | number;
                received_value: string | number;
              }>(
                `
                SELECT m.product_id,
                       MAX(p.sku) AS sku,
                       MAX(p.name) AS name,
                       ROUND(SUM(ABS(m.qty_base))::numeric, 4) AS received_qty,
                       ROUND(SUM(m.total_cost)::numeric, 2) AS received_value
                FROM wms_stock_movements m
                INNER JOIN wms_products p ON p.id = m.product_id
                WHERE m.warehouse_id IN (:warehouseIds)
                  AND m.movement_type IN ('grn_receipt', 'receipt')
                  AND ABS(m.qty_base) > 0
                  ${dateSqlClause}
                GROUP BY m.product_id
                ORDER BY received_qty DESC
                LIMIT 6
                `,
                { type: QueryTypes.SELECT, replacements }
              ),
              sequelize.query<{
                product_id: number;
                sku: string;
                name: string;
                issued_qty: string | number;
                issued_value: string | number;
              }>(
                `
                SELECT m.product_id,
                       MAX(p.sku) AS sku,
                       MAX(p.name) AS name,
                       ROUND(SUM(ABS(m.qty_base))::numeric, 4) AS issued_qty,
                       ROUND(SUM(m.total_cost)::numeric, 2) AS issued_value
                FROM wms_stock_movements m
                INNER JOIN wms_products p ON p.id = m.product_id
                WHERE m.warehouse_id IN (:warehouseIds)
                  AND m.movement_type = 'issue'
                  AND ABS(m.qty_base) > 0
                  ${dateSqlClause}
                GROUP BY m.product_id
                ORDER BY issued_qty DESC
                LIMIT 6
                `,
                { type: QueryTypes.SELECT, replacements }
              ),
              sequelize.query<{
                date: string;
                in_qty: string | number;
                out_qty: string | number;
                in_value: string | number;
                out_value: string | number;
                net_value_change: string | number;
              }>(
                `
                SELECT m.posting_date AS date,
                       ROUND(SUM(CASE WHEN m.direction = 'in' THEN ABS(m.qty_base) ELSE 0 END)::numeric, 4) AS in_qty,
                       ROUND(SUM(CASE WHEN m.direction = 'out' THEN ABS(m.qty_base) ELSE 0 END)::numeric, 4) AS out_qty,
                       ROUND(SUM(CASE WHEN m.direction = 'in' THEN m.total_cost ELSE 0 END)::numeric, 2) AS in_value,
                       ROUND(SUM(CASE WHEN m.direction = 'out' THEN m.total_cost ELSE 0 END)::numeric, 2) AS out_value,
                       ROUND(SUM(
                         CASE
                           WHEN m.direction = 'in' THEN m.total_cost
                           WHEN m.direction = 'out' THEN -m.total_cost
                           WHEN m.movement_type = 'revaluation' THEN m.total_cost
                           ELSE 0
                         END
                       )::numeric, 2) AS net_value_change
                FROM wms_stock_movements m
                WHERE m.warehouse_id IN (:warehouseIds)
                  ${dateSqlClause}
                GROUP BY m.posting_date
                ORDER BY m.posting_date ASC
                `,
                { type: QueryTypes.SELECT, replacements }
              ),
            ])
          : [[], [], [], []];

      const topMovingProducts = topMovingRaw.map((r) => ({
        product_id: Number(r.product_id),
        sku: r.sku ?? "",
        name: r.name ?? `#${r.product_id}`,
        total_qty: Math.round(Number(r.total_qty || 0) * 10000) / 10000,
        movements_count: Number(r.movements_count || 0),
      }));
      const mostReceivedProducts = mostReceivedRaw.map((r) => ({
        product_id: Number(r.product_id),
        sku: r.sku ?? "",
        name: r.name ?? `#${r.product_id}`,
        received_qty: Math.round(Number(r.received_qty || 0) * 10000) / 10000,
        received_value: Math.round(Number(r.received_value || 0) * 100) / 100,
      }));
      const mostIssuedProducts = mostIssuedRaw.map((r) => ({
        product_id: Number(r.product_id),
        sku: r.sku ?? "",
        name: r.name ?? `#${r.product_id}`,
        issued_qty: Math.round(Number(r.issued_qty || 0) * 10000) / 10000,
        issued_value: Math.round(Number(r.issued_value || 0) * 100) / 100,
      }));

      let totalIncomingQty = 0;
      let totalOutgoingQty = 0;
      let runningVal = 0;
      const trends = trendRaw.map((row) => {
        const inQty = Math.round(Number(row.in_qty || 0) * 10000) / 10000;
        const outQty = Math.round(Number(row.out_qty || 0) * 10000) / 10000;
        const inVal = Math.round(Number(row.in_value || 0) * 100) / 100;
        const outVal = Math.round(Number(row.out_value || 0) * 100) / 100;
        const netChange = Math.round(Number(row.net_value_change || 0) * 100) / 100;
        totalIncomingQty += inQty;
        totalOutgoingQty += outQty;
        runningVal = Math.round((runningVal + netChange) * 100) / 100;
        return {
          date: String(row.date),
          in_qty: inQty,
          out_qty: outQty,
          in_value: inVal,
          out_value: outVal,
          net_value_change: netChange,
          cumulative_period_value: runningVal,
        };
      });

      const currency = process.env.DEFAULT_CURRENCY?.trim() || "EGP";

      res.status(200).json(
        formatResponse(200, "WMS dashboard summary fetched successfully", {
          filter: {
            date_preset: datePreset ?? "all",
            from_date: dateRange ? dateRange.fromDateStr : null,
            to_date: dateRange ? dateRange.toDateStr : null,
            company_id: scopedCompanyId,
          },
          hasSalesModule: false,
          currency,
          kpis: {
            totalWarehouses: warehouses.length,
            activeWarehouses: warehouses.filter((w) => w.is_active).length,
            totalLocations: locationCount,
            totalProducts,
            activeProducts,
            totalCategories,
            totalSuppliers,
            totalUnits,
            currentStockQty: Math.round(currentStockQty * 10000) / 10000,
            totalInventoryValuation: Math.round(totalInventoryValuation * 100) / 100,
            goodsReceivedCount,
            stockIssuedCount,
            transfersCount,
            adjustmentsCount,
            lowStockProductsCount: lowStockProducts.length,
            zeroStockProductsCount,
            totalIncomingQty: Math.round(totalIncomingQty * 10000) / 10000,
            totalOutgoingQty: Math.round(totalOutgoingQty * 10000) / 10000,
          },
          warehouses: warehouses.slice(0, 8),
          recentProducts,
          lowStockProducts,
          recentMovements,
          topMovingProducts,
          mostReceivedProducts,
          mostIssuedProducts,
          valuationByWarehouse: Array.from(whValMap.values()),
          valuationByCategory: Array.from(catValMap.values()),
          trends,
          ledgerInitialized: true,
        })
      );
    } catch (err) {
      next(err);
    }
  }
}

export const wmsAccessController = new WmsAccessController();
