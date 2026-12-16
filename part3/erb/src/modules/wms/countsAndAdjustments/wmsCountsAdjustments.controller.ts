import { NextFunction, Request, Response } from "express";
import { Op, Transaction } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import Company from "../../../../database/Models/company.model";
import JournalEntry from "../../../../database/Models/journal_entries";
import User from "../../../../database/Models/user.model";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsStockBalance from "../../../../database/Models/wms/wmsStockBalance.model";
import WmsWarehouseProductCost from "../../../../database/Models/wms/wmsWarehouseProductCost.model";
import WmsPhysicalCount from "../../../../database/Models/wms/wmsPhysicalCount.model";
import WmsPhysicalCountItem from "../../../../database/Models/wms/wmsPhysicalCountItem.model";
import WmsStockAdjustment from "../../../../database/Models/wms/wmsStockAdjustment.model";
import WmsStockAdjustmentItem from "../../../../database/Models/wms/wmsStockAdjustmentItem.model";
import WmsStockMovement from "../../../../database/Models/wms/wmsStockMovement.model";
import { AppError } from "../../../utils/appError";
import { formatResponse } from "../../../utils/responseFormatter";
import { assertPeriodOpenForDate } from "../../../utils/periodGuard";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import { wmsDocumentNumberService } from "../../../services/wms/wmsDocumentNumber.service";
import { round2, round4 } from "../../../services/wms/wmsCosting.service";
import { wmsLedgerService } from "../../../services/wms/wmsLedger.service";
import { wmsAccountingService } from "../../../services/wms/wmsAccounting.service";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
  getWmsCompanyFilter,
  getWmsContext,
} from "../wmsAuth.middleware";
import { normalizeNullableString, parsePositiveInt } from "../wmsHelpers";
import {
  getWarehouseCurrentUnitCost,
  resolveActiveProductAndConversion,
  resolveWarehouseLocation,
} from "../wmsDocumentHelpers";
import { toCairoDateString } from "../wmsDateHelpers";

async function prepareAdjustmentLines(
  warehouseId: number,
  adjustmentType: string,
  rawItems: any[],
  transaction: Transaction
) {
  const prepared: Array<{
    product_id: number;
    location_id: number;
    input_unit_id: number;
    direction: "in" | "out";
    input_qty: number;
    conversion_factor: number;
    base_qty: number;
    unit_cost: number;
    base_unit_cost: number;
    line_total: number;
    notes: string | null;
  }> = [];

  let totalValue = 0;
  for (const line of rawItems) {
    const { product, inputUnitId, conversionFactor, inputQty, baseQty } =
      await resolveActiveProductAndConversion(
        line.product_id,
        line.input_unit_id,
        line.input_qty,
        transaction
      );

    const locationId = await resolveWarehouseLocation(warehouseId, line.location_id, transaction);
    const direction = line.direction === "out" ? "out" : "in";

    if (adjustmentType === "opening_balance" && direction !== "in") {
      throw new AppError("الرصيد الافتتاحي يجب أن يكون بالزيادة (in) فقط", 400);
    }

    let inputUnitCost = 0;
    let baseUnitCost = 0;
    if (direction === "in" && line.unit_cost !== undefined && Number(line.unit_cost) >= 0) {
      inputUnitCost = round4(Number(line.unit_cost));
      baseUnitCost = round4(inputUnitCost / conversionFactor);
    } else {
      baseUnitCost = await getWarehouseCurrentUnitCost(
        warehouseId,
        product.id,
        Number(product.standard_cost || 0),
        transaction
      );
      inputUnitCost = round4(baseUnitCost * conversionFactor);
    }

    const lineTotal = round2(baseQty * baseUnitCost);
    totalValue = round2(totalValue + (direction === "in" ? lineTotal : -lineTotal));

    prepared.push({
      product_id: product.id,
      location_id: locationId,
      input_unit_id: inputUnitId,
      direction,
      input_qty: inputQty,
      conversion_factor: conversionFactor,
      base_qty: baseQty,
      unit_cost: inputUnitCost,
      base_unit_cost: baseUnitCost,
      line_total: lineTotal,
      notes: normalizeNullableString(line.notes),
    });
  }

  return { prepared, totalValue: Math.abs(totalValue) };
}

async function preparePhysicalCountLines(
  warehouseId: number,
  rawItems: any[],
  transaction: Transaction
) {
  const prepared: Array<{
    product_id: number;
    location_id: number;
    base_unit_id: number;
    expected_qty: number;
    counted_qty: number;
    variance_qty: number;
    unit_cost: number;
    variance_value: number;
    notes: string | null;
  }> = [];

  for (const line of rawItems) {
    const productId = parsePositiveInt(line.product_id, "product_id");
    const product = await WmsProduct.findOne({
      where: { id: productId, is_deleted: false },
      transaction,
    });
    if (!product || !product.is_active) {
      throw new AppError(`المنتج (#${productId}) غير موجود أو غير نشط`, 400);
    }
    if (product.product_type === "consumable" || !product.track_inventory) {
      throw new AppError(
        `المنتج "${product.name}" (#${product.id}) استهلاكي أو غير خاضع لتتبع المخزون ولا يمكن جرده`,
        400
      );
    }

    const locationId = await resolveWarehouseLocation(warehouseId, line.location_id, transaction);
    const bal = await WmsStockBalance.findOne({
      where: { warehouse_id: warehouseId, location_id: locationId, product_id: product.id },
      transaction,
    });
    const whCost = await WmsWarehouseProductCost.findOne({
      where: { warehouse_id: warehouseId, product_id: product.id },
      transaction,
    });

    const expectedQty = round4(Number(bal?.on_hand_qty || 0));
    const countedQty = round4(Number(line.counted_qty || 0));
    const varianceQty = round4(countedQty - expectedQty);
    const unitCost = round4(
      Number(whCost?.current_unit_cost || product.standard_cost || 0)
    );
    const varianceValue = round2(varianceQty * unitCost);

    prepared.push({
      product_id: product.id,
      location_id: locationId,
      base_unit_id: product.base_unit_id,
      expected_qty: expectedQty,
      counted_qty: countedQty,
      variance_qty: varianceQty,
      unit_cost: unitCost,
      variance_value: varianceValue,
      notes: normalizeNullableString(line.notes),
    });
  }

  return prepared;
}

async function loadFullCount(id: number, transaction?: Transaction) {
  return WmsPhysicalCount.findOne({
    where: { id, is_deleted: false },
    include: [
      { model: Company, as: "company", attributes: ["id", "name"], required: false },
      { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name", "company_id"] },
      {
        model: WmsStockAdjustment,
        as: "generatedAdjustment",
        attributes: ["id", "adjustment_number", "status"],
        required: false,
      },
      { model: User, as: "creator", attributes: ["id", "name"], required: false },
      { model: User, as: "completedByUser", attributes: ["id", "name"], required: false },
      {
        model: WmsPhysicalCountItem,
        as: "items",
        include: [
          {
            model: WmsProduct,
            as: "product",
            attributes: ["id", "sku", "name", "name_en"],
          },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
          { model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name"] },
        ],
      },
    ],
    transaction,
  });
}

async function loadFullAdjustment(id: number, transaction?: Transaction) {
  return WmsStockAdjustment.findOne({
    where: { id, is_deleted: false },
    include: [
      { model: Company, as: "company", attributes: ["id", "name"], required: false },
      { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name", "company_id"] },
      {
        model: WmsPhysicalCount,
        as: "physicalCount",
        attributes: ["id", "count_number"],
        required: false,
      },
      { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
      {
        model: JournalEntry,
        as: "reversalJournalEntry",
        attributes: ["id", "posting_number", "status"],
        required: false,
      },
      { model: User, as: "creator", attributes: ["id", "name"], required: false },
      { model: User, as: "submittedByUser", attributes: ["id", "name"], required: false },
      { model: User, as: "approvedByUser", attributes: ["id", "name"], required: false },
      { model: User, as: "rejectedByUser", attributes: ["id", "name"], required: false },
      { model: User, as: "reversedByUser", attributes: ["id", "name"], required: false },
      {
        model: WmsStockAdjustmentItem,
        as: "items",
        include: [
          {
            model: WmsProduct,
            as: "product",
            attributes: ["id", "sku", "name", "name_en", "base_unit_id"],
            include: [{ model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name"] }],
          },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
          { model: WmsUnit, as: "inputUnit", attributes: ["id", "code", "name"] },
        ],
      },
    ],
    transaction,
  });
}

async function executeAdjustmentConfirmation(
  adj: WmsStockAdjustment,
  userId: number | null,
  req: Request,
  transaction: Transaction,
  options?: { setApproved?: boolean }
): Promise<void> {
  await assertPeriodOpenForDate(adj.adjustment_date);

  const items = await WmsStockAdjustmentItem.findAll({
    where: { stock_adjustment_id: adj.id },
    order: [["id", "ASC"]],
    transaction,
  });
  if (items.length === 0) throw new AppError("لا توجد بنود في التسوية", 400);

  await wmsLedgerService.lockSlots(
    items.map((it) => ({
      warehouse_id: adj.warehouse_id,
      location_id: it.location_id,
      product_id: it.product_id,
    })),
    transaction
  );

  let netTotal = 0;
  for (const item of items) {
    if (item.direction === "in") {
      const mv = await wmsLedgerService.postInboundReceipt({
        warehouseId: adj.warehouse_id,
        locationId: item.location_id,
        productId: item.product_id,
        inputUnitId: item.input_unit_id,
        inputQty: Number(item.input_qty),
        conversionFactor: Number(item.conversion_factor),
        baseQty: Number(item.base_qty),
        totalLineCost: Number(item.line_total),
        movementType: "adjustment_in",
        postingDate: adj.adjustment_date,
        referenceType: "stock_adjustment",
        referenceId: adj.id,
        referenceLineId: item.id,
        idempotencyKey: `ADJ-APP-${adj.id}-LINE-${item.id}`,
        userId,
        notes: `تسوية مخزنية (+) #${adj.adjustment_number}: ${adj.reason}`,
        transaction,
      });
      netTotal = round2(netTotal + Number(mv.total_cost));
    } else {
      const mv = await wmsLedgerService.postOutboundMovement({
        warehouseId: adj.warehouse_id,
        locationId: item.location_id,
        productId: item.product_id,
        inputUnitId: item.input_unit_id,
        inputQty: Number(item.input_qty),
        conversionFactor: Number(item.conversion_factor),
        baseQty: Number(item.base_qty),
        movementType: "adjustment_out",
        postingDate: adj.adjustment_date,
        referenceType: "stock_adjustment",
        referenceId: adj.id,
        referenceLineId: item.id,
        idempotencyKey: `ADJ-APP-${adj.id}-LINE-${item.id}`,
        userId,
        notes: `تسوية مخزنية (-) #${adj.adjustment_number}: ${adj.reason}`,
        transaction,
      });
      const bUnit = round4(Number(mv.unit_cost));
      const lTot = round2(Number(mv.total_cost));
      await item.update(
        {
          base_unit_cost: bUnit,
          unit_cost: round4(bUnit * Number(item.conversion_factor)),
          line_total: lTot,
        },
        { transaction }
      );
      netTotal = round2(netTotal + lTot);
    }
  }

  await adj.update({ total_value: netTotal }, { transaction });
  const je = await wmsAccountingService.postAdjustmentEntry(adj, items, userId, transaction);

  await adj.update(
    {
      status: "confirmed",
      journal_entry_id: je?.id ?? null,
      ...(options?.setApproved !== false
        ? {
            approved_by: userId,
            approved_at: new Date(),
          }
        : {}),
    },
    { transaction }
  );

  await auditFromRequest(req, {
    action: "APPROVE",
    entityType: "WmsStockAdjustment",
    entityId: adj.id,
    newValues: toAuditSnapshot({
      status: "confirmed",
      total_value: netTotal,
      journal_entry_id: je?.id ?? null,
    }),
  });
}

class WmsCountsAdjustmentsController {
  // ---------------- Physical Counts ----------------

  async listPhysicalCounts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      const where: Record<PropertyKey, any> = { is_deleted: false };
      if (scopedCompanyId !== null) where.company_id = scopedCompanyId;
      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        where.warehouse_id = whId;
      } else {
        applyWarehouseScopeToWhere(where, req, "warehouse_id");
      }
      if (req.query.status) where.status = String(req.query.status);
      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) where.count_number = { [Op.iLike]: `%${keyword}%` };

      const { rows, count: totalItems } = await WmsPhysicalCount.findAndCountAll({
        where,
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          {
            model: WmsStockAdjustment,
            as: "generatedAdjustment",
            attributes: ["id", "adjustment_number", "status"],
            required: false,
          },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
        ],
        limit,
        offset,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Physical counts fetched successfully", rows, {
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

  async getPhysicalCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const cnt = await loadFullCount(id);
      if (!cnt) throw new AppError("مستند الجرد غير موجود", 404);
      await assertWarehouseAccess(cnt.warehouse_id, req);
      res.status(200).json(formatResponse(200, "Physical count fetched", cnt));
    } catch (err) {
      next(err);
    }
  }

  async createPhysicalCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const warehouseId = parsePositiveInt(req.body.warehouse_id, "warehouse_id");
      const wh = await assertWarehouseAccess(warehouseId, req);

      const createdId = await sequelize.transaction(async (transaction) => {
        const prepared = await preparePhysicalCountLines(warehouseId, req.body.items, transaction);
        const countNumber = await wmsDocumentNumberService.nextNumber(
          "CNT",
          req.body.count_date,
          transaction
        );
        const cnt = await WmsPhysicalCount.create(
          {
            count_number: countNumber,
            company_id: wh.company_id ?? null,
            warehouse_id: warehouseId,
            count_date: req.body.count_date,
            status: "draft",
            notes: normalizeNullableString(req.body.notes),
            created_by: (req as any).user?.id ?? null,
          },
          { transaction }
        );
        await WmsPhysicalCountItem.bulkCreate(
          prepared.map((l) => ({ physical_count_id: cnt.id, ...l })),
          { transaction }
        );
        return cnt.id;
      });

      const full = await loadFullCount(createdId);
      res.status(201).json(formatResponse(201, "Physical count created", full));
    } catch (err) {
      next(err);
    }
  }

  async updatePhysicalCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      await sequelize.transaction(async (transaction) => {
        const cnt = await WmsPhysicalCount.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!cnt) throw new AppError("مستند الجرد غير موجود", 404);
        await assertWarehouseAccess(cnt.warehouse_id, req, transaction);
        if (cnt.status !== "draft") {
          throw new AppError("لا يمكن تعديل مستند الجرد بعد إتمامه", 409);
        }

        if (req.body.items) {
          const prepared = await preparePhysicalCountLines(
            cnt.warehouse_id,
            req.body.items,
            transaction
          );
          await WmsPhysicalCountItem.destroy({ where: { physical_count_id: cnt.id }, transaction });
          await WmsPhysicalCountItem.bulkCreate(
            prepared.map((l) => ({ physical_count_id: cnt.id, ...l })),
            { transaction }
          );
        }

        await cnt.update(
          {
            count_date: req.body.count_date ?? cnt.count_date,
            notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : cnt.notes,
          },
          { transaction }
        );
      });

      const full = await loadFullCount(id);
      res.status(200).json(formatResponse(200, "Physical count updated", full));
    } catch (err) {
      next(err);
    }
  }

  async completePhysicalCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const cnt = await WmsPhysicalCount.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!cnt) throw new AppError("مستند الجرد غير موجود", 404);
        await assertWarehouseAccess(cnt.warehouse_id, req, transaction);
        if (cnt.status !== "draft") {
          throw new AppError("تم إنهاء الجرد مسبقاً", 409);
        }

        await cnt.update(
          { status: "completed", completed_by: userId, completed_at: new Date() },
          { transaction }
        );
      });

      const full = await loadFullCount(id);
      res.status(200).json(formatResponse(200, "Physical count completed", full));
    } catch (err) {
      next(err);
    }
  }

  async generateAdjustmentFromCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      const result = await sequelize.transaction(async (transaction) => {
        const cnt = await WmsPhysicalCount.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!cnt) throw new AppError("مستند الجرد غير موجود", 404);
        await assertWarehouseAccess(cnt.warehouse_id, req, transaction);

        if (cnt.generated_adjustment_id || cnt.status === "adjusted") {
          throw new AppError("تم توليد تسوية مخزنية لهذا الجرد مسبقاً", 409);
        }
        if (cnt.status !== "completed" && cnt.status !== "draft") {
          throw new AppError("حالة الجرد لا تسمح بتوليد تسوية", 409);
        }

        const items = await WmsPhysicalCountItem.findAll({
          where: { physical_count_id: cnt.id },
          transaction,
        });
        const varianceItems = items.filter((it) => Math.abs(Number(it.variance_qty)) > 0.0001);
        if (varianceItems.length === 0) {
          throw new AppError("لا توجد فروقات جرد لتوليد تسوية مخزنية", 400);
        }

        const adjNum = await wmsDocumentNumberService.nextNumber("ADJ", cnt.count_date, transaction);
        let totalAbs = 0;
        const adjItems = varianceItems.map((it) => {
          const diff = round4(Number(it.variance_qty));
          const dir = diff > 0 ? ("in" as const) : ("out" as const);
          const qty = Math.abs(diff);
          const uc = round4(Number(it.unit_cost));
          const lt = round2(qty * uc);
          totalAbs = round2(totalAbs + lt);
          return {
            product_id: it.product_id,
            location_id: it.location_id,
            input_unit_id: it.base_unit_id,
            direction: dir,
            input_qty: qty,
            conversion_factor: 1,
            base_qty: qty,
            unit_cost: uc,
            base_unit_cost: uc,
            line_total: lt,
            notes: `فرق جرد (${cnt.count_number}): متوقع=${it.expected_qty}, فعلي=${it.counted_qty}`,
          };
        });

        const adj = await WmsStockAdjustment.create(
          {
            adjustment_number: adjNum,
            company_id: cnt.company_id,
            warehouse_id: cnt.warehouse_id,
            adjustment_date: cnt.count_date,
            adjustment_type: "physical_count",
            physical_count_id: cnt.id,
            reason: `تسوية تلقائية من الجرد الفعلي رقم ${cnt.count_number}`,
            status: "pending_approval",
            total_value: totalAbs,
            created_by: userId,
          },
          { transaction }
        );

        await WmsStockAdjustmentItem.bulkCreate(
          adjItems.map((l) => ({ stock_adjustment_id: adj.id, ...l })),
          { transaction }
        );

        await cnt.update(
          {
            status: "adjusted",
            generated_adjustment_id: adj.id,
            completed_by: cnt.completed_by ?? userId,
            completed_at: cnt.completed_at ?? new Date(),
          },
          { transaction }
        );

        return { countId: cnt.id, adjustmentId: adj.id };
      });

      const adjFull = await loadFullAdjustment(result.adjustmentId);
      const cntFull = await loadFullCount(result.countId);
      res.status(201).json(
        formatResponse(201, "Adjustment generated from physical count", {
          count: cntFull,
          adjustment: adjFull,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  // ---------------- Stock Adjustments ----------------

  async listAdjustments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      const where: Record<PropertyKey, any> = { is_deleted: false };
      if (scopedCompanyId !== null) where.company_id = scopedCompanyId;
      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        where.warehouse_id = whId;
      } else {
        applyWarehouseScopeToWhere(where, req, "warehouse_id");
      }
      if (req.query.status) where.status = String(req.query.status);
      if (req.query.adjustment_type) where.adjustment_type = String(req.query.adjustment_type);

      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        where[Op.or] = [
          { adjustment_number: { [Op.iLike]: `%${keyword}%` } },
          { reason: { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      const { rows, count: totalItems } = await WmsStockAdjustment.findAndCountAll({
        where,
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
        ],
        limit,
        offset,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock adjustments fetched successfully", rows, {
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

  async getAdjustment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const adj = await loadFullAdjustment(id);
      if (!adj) throw new AppError("مستند التسوية غير موجود", 404);
      await assertWarehouseAccess(adj.warehouse_id, req);

      const movements = await WmsStockMovement.findAll({
        where: { reference_type: "stock_adjustment", reference_id: adj.id },
        include: [
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
        ],
        order: [["id", "ASC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock adjustment fetched successfully", {
          ...adj.toJSON(),
          movements,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async createAdjustment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const warehouseId = parsePositiveInt(req.body.warehouse_id, "warehouse_id");
      const wh = await assertWarehouseAccess(warehouseId, req);

      const createdId = await sequelize.transaction(async (transaction) => {
        const adjType = req.body.adjustment_type || "positive";
        const { prepared, totalValue } = await prepareAdjustmentLines(
          warehouseId,
          adjType,
          req.body.items,
          transaction
        );
        const adjNum = await wmsDocumentNumberService.nextNumber(
          "ADJ",
          req.body.adjustment_date,
          transaction
        );

        const adj = await WmsStockAdjustment.create(
          {
            adjustment_number: adjNum,
            company_id: wh.company_id ?? null,
            warehouse_id: warehouseId,
            adjustment_date: req.body.adjustment_date,
            adjustment_type: adjType,
            reason: req.body.reason,
            status: "draft",
            total_value: totalValue,
            notes: normalizeNullableString(req.body.notes),
            created_by: (req as any).user?.id ?? null,
          },
          { transaction }
        );

        await WmsStockAdjustmentItem.bulkCreate(
          prepared.map((l) => ({ stock_adjustment_id: adj.id, ...l })),
          { transaction }
        );

        return adj.id;
      });

      const full = await loadFullAdjustment(createdId);
      res.status(201).json(formatResponse(201, "Draft adjustment created", full));
    } catch (err) {
      next(err);
    }
  }

  async updateAdjustment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      await sequelize.transaction(async (transaction) => {
        const adj = await WmsStockAdjustment.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!adj) throw new AppError("مستند التسوية غير موجود", 404);
        await assertWarehouseAccess(adj.warehouse_id, req, transaction);
        if (adj.status !== "draft") {
          throw new AppError("لا يمكن تعديل التسوية بعد تقديمها أو اعتمادها", 409);
        }

        const nextWhId = req.body.warehouse_id
          ? parsePositiveInt(req.body.warehouse_id, "warehouse_id")
          : adj.warehouse_id;
        const nextType = req.body.adjustment_type ?? adj.adjustment_type;

        if (req.body.items) {
          const { prepared, totalValue } = await prepareAdjustmentLines(
            nextWhId,
            nextType,
            req.body.items,
            transaction
          );
          await WmsStockAdjustmentItem.destroy({
            where: { stock_adjustment_id: adj.id },
            transaction,
          });
          await WmsStockAdjustmentItem.bulkCreate(
            prepared.map((l) => ({ stock_adjustment_id: adj.id, ...l })),
            { transaction }
          );
          await adj.update({ total_value: totalValue }, { transaction });
        }

        await adj.update(
          {
            warehouse_id: nextWhId,
            adjustment_date: req.body.adjustment_date ?? adj.adjustment_date,
            adjustment_type: nextType,
            reason: req.body.reason ?? adj.reason,
            notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : adj.notes,
          },
          { transaction }
        );
      });

      const full = await loadFullAdjustment(id);
      res.status(200).json(formatResponse(200, "Draft adjustment updated", full));
    } catch (err) {
      next(err);
    }
  }

  async submitAdjustmentForApproval(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;
      const adj = await WmsStockAdjustment.findOne({ where: { id, is_deleted: false } });
      if (!adj) throw new AppError("مستند التسوية غير موجود", 404);
      await assertWarehouseAccess(adj.warehouse_id, req);
      if (adj.status !== "draft") {
        throw new AppError("التسوية مقدمة بالفعل أو معتمدة", 409);
      }

      await adj.update({
        status: "pending_approval",
        submitted_by: userId,
        submitted_at: new Date(),
      });
      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsStockAdjustment",
        entityId: adj.id,
        oldValues: toAuditSnapshot({ status: "draft" }),
        newValues: toAuditSnapshot({ status: "pending_approval" }),
      });

      const full = await loadFullAdjustment(id);
      res.status(200).json(formatResponse(200, "Adjustment submitted for approval", full));
    } catch (err) {
      next(err);
    }
  }

  async rejectAdjustment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;
      const rejectionReason = normalizeNullableString(req.body?.rejection_reason);
      const adj = await WmsStockAdjustment.findOne({ where: { id, is_deleted: false } });
      if (!adj) throw new AppError("مستند التسوية غير موجود", 404);
      await assertWarehouseAccess(adj.warehouse_id, req);
      if (!["draft", "pending_approval"].includes(adj.status)) {
        throw new AppError("لا يمكن رفض تسوية مؤكدة", 409);
      }

      const prevStatus = adj.status;
      await adj.update({
        status: "rejected",
        rejected_by: userId,
        rejected_at: new Date(),
        rejection_reason: rejectionReason,
      });
      await auditFromRequest(req, {
        action: "REJECT",
        entityType: "WmsStockAdjustment",
        entityId: adj.id,
        oldValues: toAuditSnapshot({ status: prevStatus }),
        newValues: toAuditSnapshot({ status: "rejected", rejection_reason: rejectionReason }),
      });

      const full = await loadFullAdjustment(id);
      res.status(200).json(formatResponse(200, "Adjustment rejected", full));
    } catch (err) {
      next(err);
    }
  }

  async approveAdjustment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const adj = await WmsStockAdjustment.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!adj) throw new AppError("مستند التسوية غير موجود", 404);
        await assertWarehouseAccess(adj.warehouse_id, req, transaction);

        if (!["draft", "pending_approval"].includes(adj.status)) {
          throw new AppError("تم اعتماد أو معالجة التسوية مسبقاً", 409);
        }

        const settings = await wmsAccountingService.resolveEffectiveSettings(
          adj.company_id,
          transaction
        );
        if (settings.require_adjustment_approval && adj.status === "draft") {
          throw new AppError(
            "إعدادات المخازن تتطلب تقديم التسوية للاعتماد أولاً قبل اعتمادها",
            400
          );
        }

        await executeAdjustmentConfirmation(adj, userId, req, transaction, { setApproved: true });
      });

      const full = await loadFullAdjustment(id);
      res.status(200).json(formatResponse(200, "Stock adjustment approved & confirmed", full));
    } catch (err) {
      next(err);
    }
  }

  async confirmAdjustment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const adj = await WmsStockAdjustment.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!adj) throw new AppError("مستند التسوية غير موجود", 404);
        await assertWarehouseAccess(adj.warehouse_id, req, transaction);

        if (!["draft", "pending_approval"].includes(adj.status)) {
          throw new AppError("تم تأكيد أو معالجة التسوية مسبقاً", 409);
        }

        const settings = await wmsAccountingService.resolveEffectiveSettings(
          adj.company_id,
          transaction
        );
        if (settings.require_adjustment_approval) {
          const wmsCtx = getWmsContext(req);
          if (!wmsCtx.permissions.has("approve:stockAdjustments")) {
            throw new AppError(
              "إعدادات المخازن تتطلب صلاحية approve:stockAdjustments لاعتماد وتأكيد التسوية",
              403
            );
          }
          if (adj.status === "draft") {
            throw new AppError(
              "إعدادات المخازن تتطلب تقديم التسوية للاعتماد أولاً قبل تأكيدها",
              400
            );
          }
        }

        await executeAdjustmentConfirmation(adj, userId, req, transaction, {
          setApproved: true,
        });
      });

      const full = await loadFullAdjustment(id);
      res.status(200).json(formatResponse(200, "Stock adjustment confirmed", full));
    } catch (err) {
      next(err);
    }
  }

  async reverseAdjustment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const reason = String(req.body.reversal_reason || "").trim();
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const adj = await WmsStockAdjustment.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!adj) throw new AppError("مستند التسوية غير موجود", 404);
        await assertWarehouseAccess(adj.warehouse_id, req, transaction);
        if (adj.status !== "confirmed") {
          throw new AppError("يمكن عكس التسويات المؤكدة فقط", 409);
        }

        const revJe = await wmsAccountingService.reverseDocumentPosting(
          "WmsStockAdjustment",
          adj.id,
          reason,
          userId,
          adj.adjustment_date,
          adj.company_id,
          transaction
        );

        const items = await WmsStockAdjustmentItem.findAll({
          where: { stock_adjustment_id: adj.id },
          transaction,
        });
        await wmsLedgerService.lockSlots(
          items.map((it) => ({
            warehouse_id: adj.warehouse_id,
            location_id: it.location_id,
            product_id: it.product_id,
          })),
          transaction
        );

        const origMovs = await WmsStockMovement.findAll({
          where: {
            reference_type: "stock_adjustment",
            reference_id: adj.id,
            reversal_of_movement_id: null,
          },
          transaction,
        });
        const origByLineId = new Map<number, WmsStockMovement>();
        for (const m of origMovs) {
          if (m.reference_line_id) origByLineId.set(m.reference_line_id, m);
        }

        const today = toCairoDateString(new Date());
        for (const item of items) {
          const origMov = origByLineId.get(item.id);
          if (item.direction === "in") {
            await wmsLedgerService.postOutboundMovement({
              warehouseId: adj.warehouse_id,
              locationId: item.location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty: Number(item.base_qty),
              movementType: "adjustment_out",
              postingDate: today,
              referenceType: "stock_adjustment",
              referenceId: adj.id,
              referenceLineId: item.id,
              reversalOfMovementId: origMov?.id ?? null,
              overrideCostDeductionTotal: Number(item.line_total),
              idempotencyKey: `ADJ-REV-${adj.id}-LINE-${item.id}`,
              userId,
              notes: `عكس تسوية زيادة #${adj.adjustment_number}: ${reason}`,
              transaction,
            });
          } else {
            await wmsLedgerService.postInboundReceipt({
              warehouseId: adj.warehouse_id,
              locationId: item.location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty: Number(item.base_qty),
              totalLineCost: Number(item.line_total),
              movementType: "adjustment_in",
              postingDate: today,
              referenceType: "stock_adjustment",
              referenceId: adj.id,
              referenceLineId: item.id,
              reversalOfMovementId: origMov?.id ?? null,
              idempotencyKey: `ADJ-REV-${adj.id}-LINE-${item.id}`,
              userId,
              notes: `عكس تسوية عجز #${adj.adjustment_number}: ${reason}`,
              transaction,
            });
          }
        }

        await adj.update(
          {
            status: "reversed",
            reversal_journal_entry_id: revJe?.id ?? null,
            reversed_by: userId,
            reversed_at: new Date(),
            reversal_reason: reason,
          },
          { transaction }
        );

        await auditFromRequest(req, {
          action: "UPDATE",
          entityType: "WmsStockAdjustment",
          entityId: adj.id,
          newValues: toAuditSnapshot({ status: "reversed", reversal_reason: reason }),
        });
      });

      const full = await loadFullAdjustment(id);
      res.status(200).json(formatResponse(200, "Stock adjustment reversed", full));
    } catch (err) {
      next(err);
    }
  }
}

export const wmsCountsAdjustmentsController = new WmsCountsAdjustmentsController();
