import { Transaction } from "sequelize";
import { sequelize } from "../../../database/db.connection";
import WmsWarehouse from "../../../database/Models/wms/wmsWarehouse.model";
import WmsProduct from "../../../database/Models/wms/wmsProduct.model";
import WmsWarehouseProductCost from "../../../database/Models/wms/wmsWarehouseProductCost.model";
import WmsStockBalance from "../../../database/Models/wms/wmsStockBalance.model";
import WmsStockMovement from "../../../database/Models/wms/wmsStockMovement.model";
import { AppError } from "../../utils/appError";
import { wmsAccountingService } from "./wmsAccounting.service";
import { round2, round4, wmsCostingService } from "./wmsCosting.service";
import { wmsDocumentNumberService } from "./wmsDocumentNumber.service";

export interface StockLockSlot {
  warehouse_id: number;
  location_id: number;
  product_id: number;
}

export class WmsLedgerService {
  /**
   * Acquires canonical sorted row locks (`FOR UPDATE`) on warehouse+product costs
   * and ALL location balance rows belonging to those warehouse+product pairs to prevent deadlocks
   * and guarantee warehouse-level consistent average cost across locations.
   */
  async lockSlots(slots: StockLockSlot[], transaction: Transaction): Promise<void> {
    if (slots.length === 0) return;

    // 1. Canonical sort of unique (warehouse_id, product_id)
    const whProdMap = new Map<string, { warehouse_id: number; product_id: number }>();
    for (const s of slots) {
      whProdMap.set(`${s.warehouse_id}:${s.product_id}`, {
        warehouse_id: s.warehouse_id,
        product_id: s.product_id,
      });
    }
    const sortedWhProd = Array.from(whProdMap.values()).sort((a, b) =>
      a.warehouse_id !== b.warehouse_id
        ? a.warehouse_id - b.warehouse_id
        : a.product_id - b.product_id
    );

    // 2. Canonical sort of unique (warehouse_id, location_id, product_id)
    const locMap = new Map<string, StockLockSlot>();
    for (const s of slots) {
      locMap.set(`${s.warehouse_id}:${s.location_id}:${s.product_id}`, s);
    }
    const sortedLocs = Array.from(locMap.values()).sort((a, b) => {
      if (a.warehouse_id !== b.warehouse_id) return a.warehouse_id - b.warehouse_id;
      if (a.location_id !== b.location_id) return a.location_id - b.location_id;
      return a.product_id - b.product_id;
    });

    for (const wp of sortedWhProd) {
      await sequelize.query(
        `
        INSERT INTO wms_warehouse_product_costs (warehouse_id, product_id, "createdAt", "updatedAt")
        VALUES (:warehouse_id, :product_id, NOW(), NOW())
        ON CONFLICT (warehouse_id, product_id) DO NOTHING
        `,
        { replacements: wp, transaction }
      );
    }

    for (const loc of sortedLocs) {
      await sequelize.query(
        `
        INSERT INTO wms_stock_balances (warehouse_id, location_id, product_id, "createdAt", "updatedAt")
        VALUES (:warehouse_id, :location_id, :product_id, NOW(), NOW())
        ON CONFLICT (warehouse_id, location_id, product_id) DO NOTHING
        `,
        {
          replacements: {
            warehouse_id: loc.warehouse_id,
            location_id: loc.location_id,
            product_id: loc.product_id,
          },
          transaction,
        }
      );
    }

    for (const wp of sortedWhProd) {
      await WmsWarehouseProductCost.findOne({
        where: { warehouse_id: wp.warehouse_id, product_id: wp.product_id },
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });

      await WmsStockBalance.findAll({
        where: { warehouse_id: wp.warehouse_id, product_id: wp.product_id },
        order: [["location_id", "ASC"]],
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });
    }
  }

  private async isNegativeStockAllowed(
    warehouseId: number,
    transaction: Transaction
  ): Promise<boolean> {
    const warehouse = await WmsWarehouse.findByPk(warehouseId, { transaction });
    if (!warehouse) throw new AppError("المخزن غير موجود", 404);
    if (warehouse.allow_negative_stock !== null && warehouse.allow_negative_stock !== undefined) {
      return Boolean(warehouse.allow_negative_stock);
    }
    const settings = await wmsAccountingService.resolveEffectiveSettings(
      warehouse.company_id,
      transaction
    );
    return Boolean(settings.allow_negative_stock);
  }

  private async syncWarehouseLocationCosts(
    warehouseId: number,
    productId: number,
    unitCost: number,
    authoritativeTotalWhValue: number,
    movementId: number,
    postedAt: Date,
    transaction: Transaction
  ): Promise<{ totalWhQty: number; totalWhValue: number; derivedUnitCost: number }> {
    const allLocBalances = await WmsStockBalance.findAll({
      where: { warehouse_id: warehouseId, product_id: productId },
      order: [["location_id", "ASC"]],
      transaction,
    });

    let totalWhQty = 0;
    for (const row of allLocBalances) {
      const qty = round4(Number(row.on_hand_qty || 0));
      totalWhQty = round4(totalWhQty + qty);
    }

    const totalWhValue = round2(authoritativeTotalWhValue);
    const derivedUnitCost =
      totalWhQty > 0 ? round4(totalWhValue / totalWhQty) : round4(unitCost);

    for (const row of allLocBalances) {
      const qty = round4(Number(row.on_hand_qty || 0));
      await row.update(
        {
          avg_unit_cost: derivedUnitCost,
          total_value: round2(qty * derivedUnitCost),
          last_movement_id: movementId,
          last_movement_at: postedAt,
          version: Number(row.version) + 1,
        },
        { transaction }
      );
    }

    await WmsWarehouseProductCost.update(
      {
        total_on_hand_qty: totalWhQty,
        current_unit_cost: derivedUnitCost,
        total_value: totalWhValue,
        last_movement_id: movementId,
      },
      { where: { warehouse_id: warehouseId, product_id: productId }, transaction }
    );

    return { totalWhQty, totalWhValue, derivedUnitCost };
  }

  async postInboundReceipt(params: {
    warehouseId: number;
    locationId: number;
    productId: number;
    inputUnitId: number;
    inputQty: number;
    conversionFactor: number;
    baseQty: number;
    totalLineCost: number;
    movementType?: string;
    postingDate: string | Date;
    referenceType: string;
    referenceId: number;
    referenceLineId?: number | null;
    reversalOfMovementId?: number | null;
    idempotencyKey: string;
    userId: number | null;
    notes?: string | null;
    transaction: Transaction;
  }): Promise<WmsStockMovement> {
    const dup = await WmsStockMovement.findOne({
      where: { idempotency_key: params.idempotencyKey },
      transaction: params.transaction,
    });
    if (dup) {
      throw new AppError(`حركة مخزنية مكررة (${params.idempotencyKey})`, 409);
    }

    await this.lockSlots(
      [
        {
          warehouse_id: params.warehouseId,
          location_id: params.locationId,
          product_id: params.productId,
        },
      ],
      params.transaction
    );

    const whCost = await WmsWarehouseProductCost.findOne({
      where: { warehouse_id: params.warehouseId, product_id: params.productId },
      transaction: params.transaction,
    });
    const locBal = await WmsStockBalance.findOne({
      where: {
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        product_id: params.productId,
      },
      transaction: params.transaction,
    });

    if (!whCost || !locBal) {
      throw new AppError("تعذر تهيئة سجل الرصيد المخزني", 500);
    }

    const oldWhQty = round4(Number(whCost.total_on_hand_qty || 0));
    const oldWhUnitCost = round4(Number(whCost.current_unit_cost || 0));
    const oldWhTotalValue = round2(Number(whCost.total_value || 0));
    const oldLocQty = round4(Number(locBal.on_hand_qty || 0));

    const baseQty = round4(params.baseQty);
    const totalLineCost = round2(params.totalLineCost);
    const unitCostPerBase = baseQty > 0 ? round4(totalLineCost / baseQty) : 0;

    // Warehouse-level moving weighted average preserving accumulated total_value
    const wac = wmsCostingService.computeMovingWeightedAverage({
      oldQty: oldWhQty,
      oldUnitCost: oldWhUnitCost,
      oldTotalValue: oldWhTotalValue,
      receivedQty: baseQty,
      receivedTotalValue: totalLineCost,
    });

    const newLocQty = round4(oldLocQty + baseQty);
    await locBal.update({ on_hand_qty: newLocQty }, { transaction: params.transaction });

    const postedAt = new Date();
    const movementNumber = await wmsDocumentNumberService.nextNumber(
      "MOV",
      params.postingDate,
      params.transaction
    );

    const movement = await WmsStockMovement.create(
      {
        movement_number: movementNumber,
        movement_type: params.movementType ?? "grn_receipt",
        direction: "in",
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        product_id: params.productId,
        input_unit_id: params.inputUnitId,
        input_qty: round4(params.inputQty),
        conversion_factor: Number(params.conversionFactor),
        qty_base: baseQty,
        signed_qty_base: baseQty,
        unit_cost: unitCostPerBase,
        total_cost: totalLineCost,
        balance_before_qty: oldLocQty,
        balance_after_qty: newLocQty,
        balance_after_avg_cost: wac.newAvgCost,
        reference_type: params.referenceType,
        reference_id: params.referenceId,
        reference_line_id: params.referenceLineId ?? null,
        reversal_of_movement_id: params.reversalOfMovementId ?? null,
        idempotency_key: params.idempotencyKey,
        posting_date: params.postingDate,
        posted_at: postedAt,
        created_by: params.userId,
        notes: params.notes ?? null,
      },
      { transaction: params.transaction }
    );

    await this.syncWarehouseLocationCosts(
      params.warehouseId,
      params.productId,
      wac.newAvgCost,
      wac.newTotalValue,
      movement.id,
      postedAt,
      params.transaction
    );

    await WmsProduct.update(
      { last_purchase_cost: unitCostPerBase },
      { where: { id: params.productId }, transaction: params.transaction }
    );

    return movement;
  }

  async postOutboundMovement(params: {
    warehouseId: number;
    locationId: number;
    productId: number;
    inputUnitId: number;
    inputQty: number;
    conversionFactor: number;
    baseQty: number;
    movementType: string;
    postingDate: string | Date;
    referenceType: string;
    referenceId: number;
    referenceLineId?: number | null;
    reversalOfMovementId?: number | null;
    overrideCostDeductionTotal?: number | null;
    idempotencyKey: string;
    userId: number | null;
    notes?: string | null;
    transaction: Transaction;
  }): Promise<WmsStockMovement> {
    const dup = await WmsStockMovement.findOne({
      where: { idempotency_key: params.idempotencyKey },
      transaction: params.transaction,
    });
    if (dup) {
      throw new AppError(`حركة مخزنية مكررة (${params.idempotencyKey})`, 409);
    }

    await this.lockSlots(
      [
        {
          warehouse_id: params.warehouseId,
          location_id: params.locationId,
          product_id: params.productId,
        },
      ],
      params.transaction
    );

    const whCost = await WmsWarehouseProductCost.findOne({
      where: { warehouse_id: params.warehouseId, product_id: params.productId },
      transaction: params.transaction,
    });
    const locBal = await WmsStockBalance.findOne({
      where: {
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        product_id: params.productId,
      },
      transaction: params.transaction,
    });
    const product = await WmsProduct.findByPk(params.productId, { transaction: params.transaction });

    if (!whCost || !locBal || !product) {
      throw new AppError("تعذر العثور على بيانات الرصيد المخزني", 404);
    }

    const baseQty = round4(params.baseQty);
    const oldLocQty = round4(Number(locBal.on_hand_qty || 0));
    const reservedQty = round4(Number(locBal.reserved_qty || 0));
    const availableLocQty = round4(oldLocQty - reservedQty);
    const oldWhQty = round4(Number(whCost.total_on_hand_qty || 0));
    const oldWhTotalValue = round2(Number(whCost.total_value || 0));
    const currentUnitCost =
      oldWhQty > 0 ? round4(oldWhTotalValue / oldWhQty) : round4(Number(whCost.current_unit_cost || 0));

    const allowNegative = await this.isNegativeStockAllowed(
      params.warehouseId,
      params.transaction
    );

    if (!allowNegative && (availableLocQty < baseQty || oldWhQty < baseQty)) {
      throw new AppError(
        `الرصيد غير كافٍ للصنف (${product.sku} - ${product.name}): المتاح بالموقع = ${availableLocQty}، المطلوب = ${baseQty}`,
        422
      );
    }

    const newLocQty = round4(oldLocQty - baseQty);
    const newWhQty = round4(oldWhQty - baseQty);

    let nextUnitCost = currentUnitCost;
    let totalMovementCost = 0;
    let snapshotUnitCost = currentUnitCost;
    let newWhTotalValue = 0;

    if (
      params.overrideCostDeductionTotal !== undefined &&
      params.overrideCostDeductionTotal !== null
    ) {
      // Used on Reversals / Historical Purchase Returns: deducts exact historical cost and preserves GL reconciliation
      totalMovementCost = round2(params.overrideCostDeductionTotal);
      snapshotUnitCost = baseQty > 0 ? round4(totalMovementCost / baseQty) : currentUnitCost;
      newWhTotalValue = round2(oldWhTotalValue - totalMovementCost);

      if (newWhQty > 0 && newWhTotalValue < -0.009) {
        throw new AppError(
          `لا يمكن خصم التكلفة التاريخية (${totalMovementCost}) لأنها تجعل قيمة المخزون المتبقية سالبة (${newWhTotalValue}) رغم بقاء كمية (${newWhQty})`,
          422
        );
      }
      if (newWhQty === 0) {
        if (newWhTotalValue < -0.01) {
          throw new AppError(
            `لا يمكن تنفيذ الحركة لأن القيمة المتبقية للمخزون تصبح سالبة (${newWhTotalValue}) عند تصفير الرصيد`,
            422
          );
        }
        if (Math.abs(newWhTotalValue) <= 0.01) {
          newWhTotalValue = 0;
          nextUnitCost = 0;
        } else {
          nextUnitCost = 0;
        }
      } else if (newWhQty > 0) {
        nextUnitCost = round4(newWhTotalValue / newWhQty);
      }
    } else {
      // Normal outbound using authoritative accumulated total_value
      if (oldWhQty > 0 && oldWhTotalValue >= 0) {
        if (newWhQty === 0) {
          // Final remaining unit sweep eliminates fractional rounding drift between subledger and GL 1301
          totalMovementCost = round2(oldWhTotalValue);
          newWhTotalValue = 0;
          nextUnitCost = 0;
        } else {
          totalMovementCost = round2((oldWhTotalValue * baseQty) / oldWhQty);
          newWhTotalValue = round2(oldWhTotalValue - totalMovementCost);
          nextUnitCost = newWhQty > 0 ? round4(newWhTotalValue / newWhQty) : currentUnitCost;
        }
        snapshotUnitCost = baseQty > 0 ? round4(totalMovementCost / baseQty) : currentUnitCost;
      } else {
        totalMovementCost = round2(baseQty * currentUnitCost);
        newWhTotalValue = round2(oldWhTotalValue - totalMovementCost);
        snapshotUnitCost = currentUnitCost;
        nextUnitCost = currentUnitCost;
      }
    }

    await locBal.update({ on_hand_qty: newLocQty }, { transaction: params.transaction });

    const postedAt = new Date();
    const movementNumber = await wmsDocumentNumberService.nextNumber(
      "MOV",
      params.postingDate,
      params.transaction
    );

    const movement = await WmsStockMovement.create(
      {
        movement_number: movementNumber,
        movement_type: params.movementType,
        direction: "out",
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        product_id: params.productId,
        input_unit_id: params.inputUnitId,
        input_qty: round4(params.inputQty),
        conversion_factor: Number(params.conversionFactor),
        qty_base: baseQty,
        signed_qty_base: round4(-baseQty),
        unit_cost: snapshotUnitCost,
        total_cost: totalMovementCost,
        balance_before_qty: oldLocQty,
        balance_after_qty: newLocQty,
        balance_after_avg_cost: nextUnitCost,
        reference_type: params.referenceType,
        reference_id: params.referenceId,
        reference_line_id: params.referenceLineId ?? null,
        reversal_of_movement_id: params.reversalOfMovementId ?? null,
        idempotency_key: params.idempotencyKey,
        posting_date: params.postingDate,
        posted_at: postedAt,
        created_by: params.userId,
        notes: params.notes ?? null,
      },
      { transaction: params.transaction }
    );

    await this.syncWarehouseLocationCosts(
      params.warehouseId,
      params.productId,
      nextUnitCost,
      newWhTotalValue,
      movement.id,
      postedAt,
      params.transaction
    );

    return movement;
  }

  /**
   * Adjusts incoming / outgoing in-transit counters safely on a location balance row.
   */
  async adjustInTransitQty(params: {
    warehouseId: number;
    locationId: number;
    productId: number;
    deltaIncomingQty?: number;
    deltaOutgoingQty?: number;
    transaction: Transaction;
  }): Promise<void> {
    await this.lockSlots(
      [
        {
          warehouse_id: params.warehouseId,
          location_id: params.locationId,
          product_id: params.productId,
        },
      ],
      params.transaction
    );

    const locBal = await WmsStockBalance.findOne({
      where: {
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        product_id: params.productId,
      },
      transaction: params.transaction,
    });
    if (!locBal) return;

    const nextIncoming = round4(
      Math.max(0, Number(locBal.incoming_qty || 0) + Number(params.deltaIncomingQty || 0))
    );
    const nextOutgoing = round4(
      Math.max(0, Number(locBal.outgoing_qty || 0) + Number(params.deltaOutgoingQty || 0))
    );

    await locBal.update(
      {
        incoming_qty: nextIncoming,
        outgoing_qty: nextOutgoing,
      },
      { transaction: params.transaction }
    );
  }

  /**
   * Records a zero-qty-impact trace movement (e.g. transfer damage loss already excluded from destination stock)
   * while preserving strict SUM(signed_qty_base) === SUM(on_hand_qty) reconciliation.
   */
  async recordZeroImpactMovement(params: {
    warehouseId: number;
    locationId: number;
    productId: number;
    inputUnitId: number;
    inputQty: number;
    conversionFactor: number;
    baseQty: number;
    unitCost: number;
    totalCost: number;
    movementType: string;
    postingDate: string | Date;
    referenceType: string;
    referenceId: number;
    referenceLineId?: number | null;
    reversalOfMovementId?: number | null;
    idempotencyKey: string;
    userId: number | null;
    notes?: string | null;
    transaction: Transaction;
  }): Promise<WmsStockMovement> {
    const dup = await WmsStockMovement.findOne({
      where: { idempotency_key: params.idempotencyKey },
      transaction: params.transaction,
    });
    if (dup) {
      throw new AppError(`حركة مخزنية مكررة (${params.idempotencyKey})`, 409);
    }

    const whCost = await WmsWarehouseProductCost.findOne({
      where: { warehouse_id: params.warehouseId, product_id: params.productId },
      transaction: params.transaction,
    });
    const locBal = await WmsStockBalance.findOne({
      where: {
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        product_id: params.productId,
      },
      transaction: params.transaction,
    });

    const movementNumber = await wmsDocumentNumberService.nextNumber(
      "MOV",
      params.postingDate,
      params.transaction
    );

    return WmsStockMovement.create(
      {
        movement_number: movementNumber,
        movement_type: params.movementType,
        direction: "reval",
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        product_id: params.productId,
        input_unit_id: params.inputUnitId,
        input_qty: round4(params.inputQty),
        conversion_factor: Number(params.conversionFactor),
        qty_base: round4(params.baseQty),
        signed_qty_base: 0,
        unit_cost: round4(params.unitCost),
        total_cost: round2(params.totalCost),
        balance_before_qty: round4(Number(locBal?.on_hand_qty || 0)),
        balance_after_qty: round4(Number(locBal?.on_hand_qty || 0)),
        balance_after_avg_cost: round4(Number(whCost?.current_unit_cost || 0)),
        reference_type: params.referenceType,
        reference_id: params.referenceId,
        reference_line_id: params.referenceLineId ?? null,
        reversal_of_movement_id: params.reversalOfMovementId ?? null,
        idempotency_key: params.idempotencyKey,
        posting_date: params.postingDate,
        posted_at: new Date(),
        created_by: params.userId,
        notes: params.notes ?? null,
      },
      { transaction: params.transaction }
    );
  }
}

export const wmsLedgerService = new WmsLedgerService();
