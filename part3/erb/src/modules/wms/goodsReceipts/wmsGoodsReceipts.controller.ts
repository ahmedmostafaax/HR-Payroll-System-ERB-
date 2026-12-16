import { NextFunction, Request, Response } from "express";
import { Op, Transaction } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import Company from "../../../../database/Models/company.model";
import JournalEntry from "../../../../database/Models/journal_entries";
import User from "../../../../database/Models/user.model";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsSupplier from "../../../../database/Models/wms/wmsSupplier.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsGoodsReceipt from "../../../../database/Models/wms/wmsGoodsReceipt.model";
import WmsGoodsReceiptItem from "../../../../database/Models/wms/wmsGoodsReceiptItem.model";
import WmsStockMovement from "../../../../database/Models/wms/wmsStockMovement.model";
import { AppError } from "../../../utils/appError";
import { formatResponse } from "../../../utils/responseFormatter";
import { assertPeriodOpenForDate } from "../../../utils/periodGuard";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import { wmsUnitConversionService } from "../../../services/wms/wmsUnitConversion.service";
import { wmsDocumentNumberService } from "../../../services/wms/wmsDocumentNumber.service";
import { round2, round4 } from "../../../services/wms/wmsCosting.service";
import { wmsLedgerService } from "../../../services/wms/wmsLedger.service";
import { wmsAccountingService } from "../../../services/wms/wmsAccounting.service";
import {
  applyWarehouseScopeToWhere,
  assertWarehouseAccess,
  getWmsCompanyFilter,
} from "../wmsAuth.middleware";
import { normalizeNullableString, parsePositiveInt } from "../wmsHelpers";
import { toCairoDateString } from "../wmsDateHelpers";

async function prepareGrnLines(
  warehouseId: number,
  rawItems: any[],
  transaction: Transaction
): Promise<{
  prepared: Array<{
    product_id: number;
    location_id: number;
    input_unit_id: number;
    input_qty: number;
    conversion_factor: number;
    base_qty: number;
    unit_cost: number;
    base_unit_cost: number;
    line_total: number;
    notes: string | null;
  }>;
  totalCost: number;
}> {
  const defaultLoc = await WmsLocation.findOne({
    where: { warehouse_id: warehouseId, is_default: true, is_deleted: false },
    transaction,
  });

  const prepared = [];
  let totalCost = 0;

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
        `المنتج "${product.name}" (#${product.id}) استهلاكي أو غير خاضع لتتبع المخزون ولا يمكن استلامه مخزنياً`,
        400
      );
    }

    let locationId = line.location_id ? parsePositiveInt(line.location_id, "location_id") : null;
    if (!locationId) {
      if (!defaultLoc) {
        throw new AppError("لا يوجد موقع تخزين افتراضي لهذا المخزن، يرجى تحديد الموقع", 400);
      }
      locationId = defaultLoc.id;
    } else {
      const loc = await WmsLocation.findOne({
        where: { id: locationId, warehouse_id: warehouseId, is_deleted: false },
        transaction,
      });
      if (!loc || !loc.is_active) {
        throw new AppError(`موقع التخزين (#${locationId}) غير تابع للمخزن المحدد أو غير نشط`, 400);
      }
    }

    const inputUnitId = parsePositiveInt(line.input_unit_id, "input_unit_id");
    const factor = await wmsUnitConversionService.resolveFactor(
      inputUnitId,
      product.base_unit_id,
      product.id,
      transaction
    );

    const inputQty = round4(Number(line.input_qty));
    const baseQty = round4(inputQty * factor);
    const unitCost = round4(Number(line.unit_cost));
    const lineTotal = round2(inputQty * unitCost);
    const baseUnitCost = baseQty > 0 ? round4(lineTotal / baseQty) : 0;

    if (inputQty <= 0 || baseQty <= 0) {
      throw new AppError("الكمية المستلمة يجب أن تكون أكبر من صفر", 400);
    }

    totalCost = round2(totalCost + lineTotal);
    prepared.push({
      product_id: productId,
      location_id: locationId,
      input_unit_id: inputUnitId,
      input_qty: inputQty,
      conversion_factor: factor,
      base_qty: baseQty,
      unit_cost: unitCost,
      base_unit_cost: baseUnitCost,
      line_total: lineTotal,
      notes: normalizeNullableString(line.notes),
    });
  }

  return { prepared, totalCost };
}

class WmsGoodsReceiptsController {
  async listReceipts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      const where: Record<PropertyKey, any> = { is_deleted: false };
      if (scopedCompanyId !== null) {
        where.company_id = scopedCompanyId;
      }

      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        where.warehouse_id = whId;
      } else {
        applyWarehouseScopeToWhere(where, req, "warehouse_id");
      }

      if (req.query.supplier_id) {
        where.supplier_id = parsePositiveInt(req.query.supplier_id, "supplier_id");
      }
      if (req.query.status) {
        where.status = String(req.query.status);
      }
      if (req.query.from_date || req.query.to_date) {
        where.receipt_date = {};
        if (req.query.from_date) where.receipt_date[Op.gte] = String(req.query.from_date);
        if (req.query.to_date) where.receipt_date[Op.lte] = String(req.query.to_date);
      }

      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        where[Op.or] = [
          { grn_number: { [Op.iLike]: `%${keyword}%` } },
          { supplier_invoice_number: { [Op.iLike]: `%${keyword}%` } },
          { purchase_order_ref: { [Op.iLike]: `%${keyword}%` } },
          { "$supplier.name$": { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      const { rows, count: totalItems } = await WmsGoodsReceipt.findAndCountAll({
        where,
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"], required: true },
          { model: WmsSupplier, as: "supplier", attributes: ["id", "code", "name"], required: false },
          { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
        ],
        subQuery: false,
        limit,
        offset,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Goods receipts fetched successfully", rows, {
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

  async getReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id);
      const grn = await WmsGoodsReceipt.findOne({
        where: { id, is_deleted: false },
        include: [
          { model: Company, as: "company", attributes: ["id", "name"], required: false },
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name", "company_id"] },
          { model: WmsSupplier, as: "supplier", attributes: ["id", "code", "name"], required: false },
          { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status", "total_debit"], required: false },
          { model: JournalEntry, as: "reversalJournalEntry", attributes: ["id", "posting_number", "status"], required: false },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
          { model: User, as: "confirmedByUser", attributes: ["id", "name"], required: false },
          { model: User, as: "reversedByUser", attributes: ["id", "name"], required: false },
          {
            model: WmsGoodsReceiptItem,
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
      });

      if (!grn) throw new AppError("إذن الاستلام غير موجود", 404);
      await assertWarehouseAccess(grn.warehouse_id, req);

      const movements = await WmsStockMovement.findAll({
        where: { reference_type: "WmsGoodsReceipt", reference_id: grn.id },
        include: [
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"], required: false },
          { model: WmsUnit, as: "inputUnit", attributes: ["id", "code", "name"] },
        ],
        order: [["id", "ASC"]],
      });

      res.status(200).json(
        formatResponse(200, "Goods receipt fetched successfully", {
          ...grn.toJSON(),
          movements,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async createDraftReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const warehouseId = parsePositiveInt(req.body.warehouse_id, "warehouse_id");
      const warehouse = await assertWarehouseAccess(warehouseId, req, transaction);

      if (req.body.supplier_id) {
        const supplier = await WmsSupplier.findOne({
          where: { id: Number(req.body.supplier_id), is_deleted: false },
          transaction,
        });
        if (!supplier || !supplier.is_active) {
          throw new AppError("المورد المحدد غير موجود أو غير نشط", 400);
        }
      }

      const { prepared, totalCost } = await prepareGrnLines(
        warehouseId,
        req.body.items,
        transaction
      );

      const grnNumber = await wmsDocumentNumberService.nextNumber(
        "GRN",
        req.body.receipt_date,
        transaction
      );

      const grn = await WmsGoodsReceipt.create(
        {
          grn_number: grnNumber,
          company_id: warehouse.company_id ?? null,
          warehouse_id: warehouseId,
          supplier_id: req.body.supplier_id ? Number(req.body.supplier_id) : null,
          receipt_date: String(req.body.receipt_date).slice(0, 10),
          supplier_invoice_number: normalizeNullableString(req.body.supplier_invoice_number),
          purchase_order_ref: normalizeNullableString(req.body.purchase_order_ref),
          accounting_mode: req.body.accounting_mode ?? "grni",
          status: "draft",
          total_cost: totalCost,
          notes: normalizeNullableString(req.body.notes),
          created_by: user?.id ?? null,
        },
        { transaction }
      );

      await WmsGoodsReceiptItem.bulkCreate(
        prepared.map((p) => ({
          goods_receipt_id: grn.id,
          ...p,
        })),
        { transaction }
      );

      await auditFromRequest(req, {
        action: "CREATE",
        entityType: "WmsGoodsReceipt",
        entityId: grn.id,
        newValues: { ...toAuditSnapshot(grn), item_count: prepared.length },
      });

      await transaction.commit();

      const full = await WmsGoodsReceipt.findByPk(grn.id, {
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: WmsSupplier, as: "supplier", attributes: ["id", "code", "name"], required: false },
          { model: WmsGoodsReceiptItem, as: "items" },
        ],
      });

      res.status(201).json(formatResponse(201, "Draft goods receipt created successfully", full));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async updateDraftReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const grn = await WmsGoodsReceipt.findOne({
        where: { id, is_deleted: false },
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });
      if (!grn) throw new AppError("إذن الاستلام غير موجود", 404);
      await assertWarehouseAccess(grn.warehouse_id, req, transaction);

      if (grn.status !== "draft") {
        throw new AppError("لا يمكن تعديل إذن استلام مؤكد أو معكوس", 400);
      }

      const oldSnapshot = toAuditSnapshot(grn);
      const nextWarehouseId = req.body.warehouse_id
        ? parsePositiveInt(req.body.warehouse_id, "warehouse_id")
        : grn.warehouse_id;
      const nextWarehouse = await assertWarehouseAccess(nextWarehouseId, req, transaction);

      if (req.body.supplier_id) {
        const sup = await WmsSupplier.findOne({
          where: { id: Number(req.body.supplier_id), is_deleted: false },
          transaction,
        });
        if (!sup || !sup.is_active) throw new AppError("المورد المحدد غير موجود أو غير نشط", 400);
      }

      let nextTotalCost = Number(grn.total_cost);
      if (Array.isArray(req.body.items)) {
        const { prepared, totalCost } = await prepareGrnLines(
          nextWarehouseId,
          req.body.items,
          transaction
        );
        nextTotalCost = totalCost;
        await WmsGoodsReceiptItem.destroy({ where: { goods_receipt_id: grn.id }, transaction });
        await WmsGoodsReceiptItem.bulkCreate(
          prepared.map((p) => ({ goods_receipt_id: grn.id, ...p })),
          { transaction }
        );
      }

      await grn.update(
        {
          warehouse_id: nextWarehouseId,
          company_id: nextWarehouse.company_id ?? null,
          supplier_id:
            req.body.supplier_id !== undefined
              ? req.body.supplier_id
                ? Number(req.body.supplier_id)
                : null
              : grn.supplier_id,
          receipt_date:
            req.body.receipt_date !== undefined
              ? String(req.body.receipt_date).slice(0, 10)
              : grn.receipt_date,
          supplier_invoice_number:
            req.body.supplier_invoice_number !== undefined
              ? normalizeNullableString(req.body.supplier_invoice_number)
              : grn.supplier_invoice_number,
          purchase_order_ref:
            req.body.purchase_order_ref !== undefined
              ? normalizeNullableString(req.body.purchase_order_ref)
              : grn.purchase_order_ref,
          accounting_mode: req.body.accounting_mode ?? grn.accounting_mode,
          notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : grn.notes,
          total_cost: nextTotalCost,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "UPDATE",
        entityType: "WmsGoodsReceipt",
        entityId: grn.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(grn),
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Draft goods receipt updated successfully", grn));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async deleteDraftReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const id = parsePositiveInt(req.params.id);
      const grn = await WmsGoodsReceipt.findOne({
        where: { id, is_deleted: false },
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });
      if (!grn) throw new AppError("إذن الاستلام غير موجود", 404);
      await assertWarehouseAccess(grn.warehouse_id, req, transaction);

      if (grn.status !== "draft") {
        throw new AppError("لا يمكن حذف إذن استلام مؤكد أو معكوس — استخدم خيار العكس للمستندات المؤكدة", 400);
      }

      const oldSnapshot = toAuditSnapshot(grn);
      await grn.update({ is_deleted: true }, { transaction });

      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsGoodsReceipt",
        entityId: grn.id,
        oldValues: oldSnapshot,
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Draft goods receipt deleted successfully"));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async confirmReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const id = parsePositiveInt(req.params.id);

      const grn = await WmsGoodsReceipt.findOne({
        where: { id, is_deleted: false },
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });
      if (!grn) throw new AppError("إذن الاستلام غير موجود", 404);
      await assertWarehouseAccess(grn.warehouse_id, req, transaction);

      if (grn.status !== "draft") {
        throw new AppError(
          grn.status === "confirmed"
            ? "تم تأكيد إذن الاستلام مسبقاً ولا يمكن تأكيده مرتين"
            : "لا يمكن تأكيد إذن استلام معكوس",
          409
        );
      }

      await assertPeriodOpenForDate(grn.receipt_date);

      const items = await WmsGoodsReceiptItem.findAll({
        where: { goods_receipt_id: grn.id },
        order: [["id", "ASC"]],
        transaction,
      });
      if (items.length === 0) {
        throw new AppError("لا يمكن تأكيد إذن استلام فارغ بدون أصناف", 400);
      }

      // Lock all target balance slots canonically upfront to avoid deadlocks
      await wmsLedgerService.lockSlots(
        items.map((item) => ({
          warehouse_id: grn.warehouse_id,
          location_id: item.location_id,
          product_id: item.product_id,
        })),
        transaction
      );

      for (const item of items) {
        await wmsLedgerService.postInboundReceipt({
          warehouseId: grn.warehouse_id,
          locationId: item.location_id,
          productId: item.product_id,
          inputUnitId: item.input_unit_id,
          inputQty: Number(item.input_qty),
          conversionFactor: Number(item.conversion_factor),
          baseQty: Number(item.base_qty),
          totalLineCost: Number(item.line_total),
          movementType: "grn_receipt",
          postingDate: grn.receipt_date,
          referenceType: "WmsGoodsReceipt",
          referenceId: grn.id,
          referenceLineId: item.id,
          idempotencyKey: `wms_grn:${grn.id}:line:${item.id}:confirm`,
          userId: user?.id ?? null,
          notes: `تأكيد إذن استلام #${grn.grn_number}`,
          transaction,
        });
      }

      const je = await wmsAccountingService.postGrnEntry(
        grn,
        items,
        user?.id ?? null,
        transaction
      );

      await grn.update(
        {
          status: "confirmed",
          journal_entry_id: je?.id ?? null,
          confirmed_by: user?.id ?? null,
          confirmed_at: new Date(),
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "APPROVE",
        entityType: "WmsGoodsReceipt",
        entityId: grn.id,
        oldValues: { status: "draft" },
        newValues: {
          ...toAuditSnapshot(grn),
          wms_action: "CONFIRM_GRN",
        },
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Goods receipt confirmed successfully", grn));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }

  async reverseReceipt(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const id = parsePositiveInt(req.params.id);
      const reason = String(req.body.reversal_reason || "").trim();
      if (!reason) {
        throw new AppError("سبب العكس مطلوب", 400);
      }

      const grn = await WmsGoodsReceipt.findOne({
        where: { id, is_deleted: false },
        lock: Transaction.LOCK.UPDATE,
        transaction,
      });
      if (!grn) throw new AppError("إذن الاستلام غير موجود", 404);
      await assertWarehouseAccess(grn.warehouse_id, req, transaction);

      if (grn.status !== "confirmed") {
        throw new AppError(
          grn.status === "reversed"
            ? "تم عكس إذن الاستلام مسبقاً"
            : "يمكن عكس أذون الاستلام المؤكدة فقط",
          409
        );
      }

      const items = await WmsGoodsReceiptItem.findAll({
        where: { goods_receipt_id: grn.id },
        order: [["id", "ASC"]],
        transaction,
      });

      for (const item of items) {
        if (Number(item.returned_base_qty || 0) > 0) {
          throw new AppError(
            "لا يمكن عكس إذن الاستلام لوجود مرتجعات مشتريات مرتبطة ببنوده",
            422
          );
        }
      }

      await wmsLedgerService.lockSlots(
        items.map((item) => ({
          warehouse_id: grn.warehouse_id,
          location_id: item.location_id,
          product_id: item.product_id,
        })),
        transaction
      );

      // Reverse GL first (includes Dual Period Guard on original date + today)
      const revJe = await wmsAccountingService.reverseDocumentPosting(
        "WmsGoodsReceipt",
        grn.id,
        reason,
        user?.id ?? null,
        grn.receipt_date,
        grn.company_id,
        transaction
      );

      // Reverse inventory movements immutably
      const origMovements = await WmsStockMovement.findAll({
        where: {
          reference_type: "WmsGoodsReceipt",
          reference_id: grn.id,
          movement_type: "grn_receipt",
        },
        transaction,
      });
      const origMovByLine = new Map(origMovements.map((m) => [m.reference_line_id, m]));

      const todayStr = toCairoDateString(new Date());
      for (const item of items) {
        const origMov = origMovByLine.get(item.id);
        await wmsLedgerService.postOutboundMovement({
          warehouseId: grn.warehouse_id,
          locationId: item.location_id,
          productId: item.product_id,
          inputUnitId: item.input_unit_id,
          inputQty: Number(item.input_qty),
          conversionFactor: Number(item.conversion_factor),
          baseQty: Number(item.base_qty),
          movementType: "grn_reversal",
          postingDate: todayStr,
          referenceType: "WmsGoodsReceipt",
          referenceId: grn.id,
          referenceLineId: item.id,
          reversalOfMovementId: origMov?.id ?? null,
          overrideCostDeductionTotal: Number(item.line_total),
          idempotencyKey: `wms_grn:${grn.id}:line:${item.id}:reverse`,
          userId: user?.id ?? null,
          notes: `عكس إذن استلام #${grn.grn_number}: ${reason}`,
          transaction,
        });
      }

      await grn.update(
        {
          status: "reversed",
          reversal_journal_entry_id: revJe?.id ?? null,
          reversed_by: user?.id ?? null,
          reversed_at: new Date(),
          reversal_reason: reason,
        },
        { transaction }
      );

      await auditFromRequest(req, {
        action: "REJECT",
        entityType: "WmsGoodsReceipt",
        entityId: grn.id,
        oldValues: { status: "confirmed" },
        newValues: {
          ...toAuditSnapshot(grn),
          wms_action: "REVERSE_GRN",
        },
      });

      await transaction.commit();
      res.status(200).json(formatResponse(200, "Goods receipt reversed successfully", grn));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsGoodsReceiptsController = new WmsGoodsReceiptsController();
