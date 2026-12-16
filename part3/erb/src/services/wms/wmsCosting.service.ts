import { Request } from "express";
import { Transaction } from "sequelize";
import { sequelize } from "../../../database/db.connection";
import WmsWarehouse from "../../../database/Models/wms/wmsWarehouse.model";
import WmsProduct from "../../../database/Models/wms/wmsProduct.model";
import WmsWarehouseProductCost from "../../../database/Models/wms/wmsWarehouseProductCost.model";
import WmsStockBalance from "../../../database/Models/wms/wmsStockBalance.model";
import WmsStockMovement from "../../../database/Models/wms/wmsStockMovement.model";
import WmsCostRevaluation from "../../../database/Models/wms/wmsCostRevaluation.model";
import { AppError } from "../../utils/appError";
import { assertPeriodOpenForDate } from "../../utils/periodGuard";
import { auditFromRequest, toAuditSnapshot } from "../../service/audit/auditHelpers";
import { wmsDocumentNumberService } from "./wmsDocumentNumber.service";
import { wmsAccountingService } from "./wmsAccounting.service";

export function round4(val: number): number {
  return Math.round((Number(val) || 0) * 10000) / 10000;
}

export function round2(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

export class WmsCostingService {
  /**
   * Moving Weighted Average Cost (WAC) formula at warehouse+product scope:
   * Maintains accumulated `total_value` as the authoritative GL-aligned valuation and derives
   * `current_unit_cost = total_value / total_on_hand_qty`.
   */
  computeMovingWeightedAverage(params: {
    oldQty: number;
    oldUnitCost: number;
    oldTotalValue?: number;
    receivedQty: number;
    receivedTotalValue: number;
  }): { newQty: number; newAvgCost: number; newTotalValue: number } {
    const oldQty = round4(params.oldQty);
    const oldUnitCost = round4(params.oldUnitCost);
    const baseOldValue =
      params.oldTotalValue !== undefined && params.oldTotalValue !== null
        ? round2(params.oldTotalValue)
        : round2(oldQty * oldUnitCost);
    const receivedQty = round4(params.receivedQty);
    const receivedTotalValue = round2(Number(params.receivedTotalValue) || 0);

    const newQty = round4(oldQty + receivedQty);
    const newTotalValue = round2(baseOldValue + receivedTotalValue);

    if (newQty <= 0) {
      if (newQty === 0 && newTotalValue < -0.01) {
        throw new AppError(
          `تقييم المخزون غير صالح: القيمة المتبقية (${newTotalValue}) سالبة عند تصفير الكمية`,
          422
        );
      }
      if (newQty === 0 && Math.abs(newTotalValue) <= 0.01) {
        return { newQty: 0, newAvgCost: 0, newTotalValue: 0 };
      }
      return {
        newQty,
        newAvgCost: newQty < 0 ? oldUnitCost : 0,
        newTotalValue: newQty === 0 ? newTotalValue : round2(newTotalValue),
      };
    }

    if (newTotalValue < -0.009) {
      throw new AppError(
        `قيمة المخزون الإجمالية لا يمكن أن تكون سالبة (${newTotalValue}) بينما الكمية = ${newQty}`,
        422
      );
    }

    const safeTotalValue = Math.abs(newTotalValue) < 0.01 ? 0 : newTotalValue;
    const newAvgCost = round4(safeTotalValue / newQty);

    return { newQty, newAvgCost, newTotalValue: safeTotalValue };
  }

  /**
   * Manual Stock Revaluation:
   * Applies ONLY to remaining warehouse stock at effective_date, never alters historical GRNs or movements,
   * records an immutable wms_cost_revaluations event + immutable wms_stock_movements entry + balanced GL entry + AuditLog.
   */
  async revalueStock(
    params: {
      warehouseId: number;
      productId: number;
      newUnitCost: number;
      effectiveDate: string;
      reason: string;
      userId: number | null;
    },
    req: Request,
    externalTransaction?: Transaction
  ): Promise<WmsCostRevaluation> {
    const newUnitCost = round4(params.newUnitCost);
    if (!Number.isFinite(newUnitCost) || newUnitCost < 0) {
      throw new AppError("تكلفة الوحدة الجديدة يجب أن تكون قيمة غير سالبة", 400);
    }

    const reason = String(params.reason || "").trim();
    if (!reason) {
      throw new AppError("سبب إعادة التقييم مطلوب", 400);
    }

    await assertPeriodOpenForDate(params.effectiveDate);

    const runInsideTx = async (transaction: Transaction): Promise<WmsCostRevaluation> => {
      const warehouse = await WmsWarehouse.findOne({
        where: { id: params.warehouseId, is_deleted: false },
        transaction,
      });
      if (!warehouse) throw new AppError("المخزن غير موجود", 404);

      const product = await WmsProduct.findOne({
        where: { id: params.productId, is_deleted: false },
        transaction,
      });
      if (!product) throw new AppError("المنتج غير موجود", 404);
      if (product.product_type === "consumable" || !product.track_inventory) {
        throw new AppError(
          `المنتج "${product.name}" (#${product.id}) استهلاكي أو غير خاضع لتتبع المخزون ولا يمكن إعادة تقييم تكلفته`,
          400
        );
      }

      // Lock warehouse+product cost row and all location balance rows canonically
      await sequelize.query(
        `
        INSERT INTO wms_warehouse_product_costs (warehouse_id, product_id, "createdAt", "updatedAt")
        VALUES (:warehouseId, :productId, NOW(), NOW())
        ON CONFLICT (warehouse_id, product_id) DO NOTHING
        `,
        {
          replacements: { warehouseId: params.warehouseId, productId: params.productId },
          transaction,
        }
      );

      const whCostRow = await WmsWarehouseProductCost.findOne({
        where: { warehouse_id: params.warehouseId, product_id: params.productId },
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });
      if (!whCostRow) throw new AppError("تعذر قفل سجل تكلفة المخزن", 500);

      const balanceRows = await WmsStockBalance.findAll({
        where: { warehouse_id: params.warehouseId, product_id: params.productId },
        order: [["location_id", "ASC"]],
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });

      const qtyAffected = round4(
        balanceRows.reduce((sum, row) => sum + Number(row.on_hand_qty || 0), 0)
      );

      if (qtyAffected <= 0) {
        throw new AppError(
          "لا يمكن إعادة تقييم المخزون لأن الكمية المتوفرة حالياً في هذا المخزن تساوي صفراً",
          400
        );
      }

      const previousUnitCost = round4(Number(whCostRow.current_unit_cost || 0));
      const storedTotalValue = round2(Number(whCostRow.total_value || 0));
      const oldTotalValue =
        storedTotalValue !== 0 || previousUnitCost === 0
          ? storedTotalValue
          : round2(qtyAffected * previousUnitCost);
      const newTotalValue = round2(qtyAffected * newUnitCost);
      const valueDifference = round2(newTotalValue - oldTotalValue);

      const revaluationNumber = await wmsDocumentNumberService.nextNumber(
        "REV",
        params.effectiveDate,
        transaction
      );
      const movementNumber = await wmsDocumentNumberService.nextNumber(
        "MOV",
        params.effectiveDate,
        transaction
      );

      const reval = await WmsCostRevaluation.create(
        {
          revaluation_number: revaluationNumber,
          warehouse_id: params.warehouseId,
          product_id: params.productId,
          effective_date: params.effectiveDate,
          quantity_affected: qtyAffected,
          previous_unit_cost: previousUnitCost,
          new_unit_cost: newUnitCost,
          old_total_value: oldTotalValue,
          new_total_value: newTotalValue,
          value_difference: valueDifference,
          reason,
          status: "confirmed",
          created_by: params.userId,
        },
        { transaction }
      );

      const movement = await WmsStockMovement.create(
        {
          movement_number: movementNumber,
          movement_type: "revaluation",
          direction: "reval",
          warehouse_id: params.warehouseId,
          location_id: null,
          product_id: params.productId,
          input_unit_id: product.base_unit_id,
          input_qty: qtyAffected,
          conversion_factor: 1,
          qty_base: qtyAffected,
          signed_qty_base: 0,
          unit_cost: newUnitCost,
          total_cost: valueDifference,
          balance_before_qty: qtyAffected,
          balance_after_qty: qtyAffected,
          balance_after_avg_cost: newUnitCost,
          reference_type: "WmsCostRevaluation",
          reference_id: reval.id,
          idempotency_key: `wms_reval:${reval.id}:confirm`,
          posting_date: params.effectiveDate,
          posted_at: new Date(),
          created_by: params.userId,
          notes: `${revaluationNumber}: ${reason} (${previousUnitCost} -> ${newUnitCost})`,
        },
        { transaction }
      );

      const je = await wmsAccountingService.postRevaluationEntry(
        reval,
        warehouse,
        product,
        params.userId,
        transaction
      );

      await reval.update(
        {
          movement_id: movement.id,
          journal_entry_id: je?.id ?? null,
        },
        { transaction }
      );

      await whCostRow.update(
        {
          total_on_hand_qty: qtyAffected,
          current_unit_cost: newUnitCost,
          total_value: newTotalValue,
          last_movement_id: movement.id,
          last_revaluation_id: reval.id,
          version: Number(whCostRow.version) + 1,
        },
        { transaction }
      );

      // Keep every location row in this warehouse synchronized to the single warehouse unit cost
      for (const locBal of balanceRows) {
        const locQty = round4(Number(locBal.on_hand_qty || 0));
        await locBal.update(
          {
            avg_unit_cost: newUnitCost,
            total_value: round2(locQty * newUnitCost),
            version: Number(locBal.version) + 1,
          },
          { transaction }
        );
      }

      await auditFromRequest(req, {
        action: "APPROVE",
        entityType: "WmsCostRevaluation",
        entityId: reval.id,
        oldValues: {
          warehouse_id: params.warehouseId,
          product_id: params.productId,
          unit_cost: previousUnitCost,
          total_value: oldTotalValue,
        },
        newValues: {
          ...toAuditSnapshot(reval),
          wms_action: "MANUAL_REVALUATION",
        },
      });

      return reval;
    };

    if (externalTransaction) {
      return runInsideTx(externalTransaction);
    }

    const tx = await sequelize.transaction();
    try {
      const result = await runInsideTx(tx);
      await tx.commit();
      return result;
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  }
}

export const wmsCostingService = new WmsCostingService();
