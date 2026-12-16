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
import WmsStockTransfer from "../../../../database/Models/wms/wmsStockTransfer.model";
import WmsStockTransferItem from "../../../../database/Models/wms/wmsStockTransferItem.model";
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

async function prepareTransferLines(
  sourceWarehouseId: number,
  destWarehouseId: number,
  rawItems: any[],
  transaction: Transaction
) {
  const isSameWh = sourceWarehouseId === destWarehouseId;
  const prepared: Array<{
    product_id: number;
    source_location_id: number;
    destination_location_id: number;
    input_unit_id: number;
    requested_input_qty: number;
    conversion_factor: number;
    requested_base_qty: number;
    dispatched_base_unit_cost: number;
    dispatched_total_cost: number;
    notes: string | null;
  }> = [];

  for (const line of rawItems) {
    const { product, inputUnitId, conversionFactor, inputQty, baseQty } =
      await resolveActiveProductAndConversion(
        line.product_id,
        line.input_unit_id,
        line.requested_input_qty,
        transaction
      );

    const srcLocId = await resolveWarehouseLocation(
      sourceWarehouseId,
      line.source_location_id,
      transaction
    );
    const dstLocId = await resolveWarehouseLocation(
      destWarehouseId,
      line.destination_location_id,
      transaction
    );

    if (isSameWh && srcLocId === dstLocId) {
      throw new AppError(
        "عند التحويل داخل نفس المخزن يجب أن يختلف موقع التخزين المصدر عن الوجهة",
        400
      );
    }

    const estCost = await getWarehouseCurrentUnitCost(
      sourceWarehouseId,
      product.id,
      Number(product.standard_cost || 0),
      transaction
    );

    prepared.push({
      product_id: product.id,
      source_location_id: srcLocId,
      destination_location_id: dstLocId,
      input_unit_id: inputUnitId,
      requested_input_qty: inputQty,
      conversion_factor: conversionFactor,
      requested_base_qty: baseQty,
      dispatched_base_unit_cost: estCost,
      dispatched_total_cost: round2(baseQty * estCost),
      notes: normalizeNullableString(line.notes),
    });
  }

  return prepared;
}

async function loadFullTransfer(id: number, transaction?: Transaction) {
  return WmsStockTransfer.findOne({
    where: { id, is_deleted: false },
    include: [
      { model: Company, as: "company", attributes: ["id", "name"], required: false },
      { model: WmsWarehouse, as: "sourceWarehouse", attributes: ["id", "code", "name", "company_id"] },
      { model: WmsWarehouse, as: "destinationWarehouse", attributes: ["id", "code", "name", "company_id"] },
      {
        model: JournalEntry,
        as: "dispatchJournalEntry",
        attributes: ["id", "posting_number", "status"],
        required: false,
      },
      {
        model: JournalEntry,
        as: "receiptJournalEntry",
        attributes: ["id", "posting_number", "status"],
        required: false,
      },
      {
        model: JournalEntry,
        as: "reversalJournalEntry",
        attributes: ["id", "posting_number", "status"],
        required: false,
      },
      { model: User, as: "creator", attributes: ["id", "name"], required: false },
      { model: User, as: "dispatchedByUser", attributes: ["id", "name"], required: false },
      { model: User, as: "receivedByUser", attributes: ["id", "name"], required: false },
      {
        model: WmsStockTransferItem,
        as: "items",
        include: [
          {
            model: WmsProduct,
            as: "product",
            attributes: ["id", "sku", "name", "name_en", "base_unit_id"],
            include: [{ model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name"] }],
          },
          { model: WmsLocation, as: "sourceLocation", attributes: ["id", "code", "name"] },
          { model: WmsLocation, as: "destinationLocation", attributes: ["id", "code", "name"] },
          { model: WmsUnit, as: "inputUnit", attributes: ["id", "code", "name", "name_en"] },
        ],
      },
    ],
    transaction,
  });
}

class WmsStockTransfersController {

  async listTransfers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const ctx = getWmsContext(req);
      const scopedCompanyId = getWmsCompanyFilter(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      const andConditions: any[] = [{ is_deleted: false }];
      if (scopedCompanyId !== null) andConditions.push({ company_id: scopedCompanyId });

      if (ctx.allowedWarehouseIds !== null) {
        if (ctx.allowedWarehouseIds.length === 0) {
          andConditions.push({ source_warehouse_id: -1 });
        } else {
          andConditions.push({
            [Op.or]: [
              { source_warehouse_id: ctx.allowedWarehouseIds },
              { destination_warehouse_id: ctx.allowedWarehouseIds },
            ],
          });
        }
      }

      if (req.query.source_warehouse_id) {
        andConditions.push({
          source_warehouse_id: parsePositiveInt(req.query.source_warehouse_id, "source_warehouse_id"),
        });
      }
      if (req.query.destination_warehouse_id) {
        andConditions.push({
          destination_warehouse_id: parsePositiveInt(
            req.query.destination_warehouse_id,
            "destination_warehouse_id"
          ),
        });
      }
      if (req.query.status) andConditions.push({ status: String(req.query.status) });
      if (req.query.from_date && req.query.to_date) {
        andConditions.push({ transfer_date: { [Op.between]: [req.query.from_date, req.query.to_date] } });
      }
      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        andConditions.push({
          [Op.or]: [
            { transfer_number: { [Op.iLike]: `%${keyword}%` } },
            { notes: { [Op.iLike]: `%${keyword}%` } },
          ],
        });
      }

      const { rows, count: totalItems } = await WmsStockTransfer.findAndCountAll({
        where: { [Op.and]: andConditions },
        include: [
          { model: WmsWarehouse, as: "sourceWarehouse", attributes: ["id", "code", "name"] },
          { model: WmsWarehouse, as: "destinationWarehouse", attributes: ["id", "code", "name"] },
          {
            model: JournalEntry,
            as: "dispatchJournalEntry",
            attributes: ["id", "posting_number", "status"],
            required: false,
          },
          {
            model: JournalEntry,
            as: "receiptJournalEntry",
            attributes: ["id", "posting_number", "status"],
            required: false,
          },
        ],
        limit,
        offset,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock transfers fetched successfully", rows, {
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

  async getTransfer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const transfer = await loadFullTransfer(id);
      if (!transfer) throw new AppError("مستند التحويل غير موجود", 404);

      const ctx = getWmsContext(req);
      if (
        ctx.allowedWarehouseIds !== null &&
        !ctx.allowedWarehouseIds.includes(transfer.source_warehouse_id) &&
        !ctx.allowedWarehouseIds.includes(transfer.destination_warehouse_id)
      ) {
        throw new AppError("ليس لديك صلاحية على المخزن المصدر أو الوجهة", 403);
      }

      const movements = await WmsStockMovement.findAll({
        where: { reference_type: "stock_transfer", reference_id: transfer.id },
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
        ],
        order: [["id", "ASC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock transfer fetched successfully", {
          ...transfer.toJSON(),
          movements,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async createDraftTransfer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const srcWhId = parsePositiveInt(req.body.source_warehouse_id, "source_warehouse_id");
      const dstWhId = parsePositiveInt(req.body.destination_warehouse_id, "destination_warehouse_id");
      const srcWh = await assertWarehouseAccess(srcWhId, req);
      const dstWh = await WmsWarehouse.findOne({ where: { id: dstWhId, is_deleted: false } });
      if (!dstWh || !dstWh.is_active) {
        throw new AppError("المخزن الوجهة غير موجود أو غير نشط", 400);
      }

      const createdId = await sequelize.transaction(async (transaction) => {
        const prepared = await prepareTransferLines(srcWhId, dstWhId, req.body.items, transaction);
        const totalCost = round2(prepared.reduce((s, l) => s + l.dispatched_total_cost, 0));

        const transferNumber = await wmsDocumentNumberService.nextNumber(
          "TRF",
          req.body.transfer_date,
          transaction
        );

        const transfer = await WmsStockTransfer.create(
          {
            transfer_number: transferNumber,
            company_id: srcWh.company_id ?? dstWh.company_id ?? null,
            source_warehouse_id: srcWhId,
            destination_warehouse_id: dstWhId,
            transfer_date: req.body.transfer_date,
            is_same_warehouse: srcWhId === dstWhId,
            status: "draft",
            total_cost: totalCost,
            notes: normalizeNullableString(req.body.notes),
            created_by: (req as any).user?.id ?? null,
          },
          { transaction }
        );

        await WmsStockTransferItem.bulkCreate(
          prepared.map((line) => ({ stock_transfer_id: transfer.id, ...line })),
          { transaction }
        );

        await auditFromRequest(req, {
          action: "CREATE",
          entityType: "WmsStockTransfer",
          entityId: transfer.id,
          newValues: toAuditSnapshot({ transfer_number: transferNumber, srcWhId, dstWhId }),
        });

        return transfer.id;
      });

      const full = await loadFullTransfer(createdId);
      res.status(201).json(formatResponse(201, "Draft transfer created", full));
    } catch (err) {
      next(err);
    }
  }

  async updateDraftTransfer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      await sequelize.transaction(async (transaction) => {
        const transfer = await WmsStockTransfer.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!transfer) throw new AppError("مستند التحويل غير موجود", 404);
        await assertWarehouseAccess(transfer.source_warehouse_id, req, transaction);
        if (transfer.status !== "draft") {
          throw new AppError("لا يمكن تعديل التحويل بعد إرساله", 409);
        }

        const srcWhId = req.body.source_warehouse_id
          ? parsePositiveInt(req.body.source_warehouse_id, "source_warehouse_id")
          : transfer.source_warehouse_id;
        const dstWhId = req.body.destination_warehouse_id
          ? parsePositiveInt(req.body.destination_warehouse_id, "destination_warehouse_id")
          : transfer.destination_warehouse_id;
        const srcWh = await assertWarehouseAccess(srcWhId, req, transaction);
        const dstWh = await WmsWarehouse.findOne({ where: { id: dstWhId, is_deleted: false }, transaction });
        if (!dstWh || !dstWh.is_active) {
          throw new AppError("المخزن الوجهة غير موجود أو غير نشط", 400);
        }

        if (req.body.items) {
          const prepared = await prepareTransferLines(srcWhId, dstWhId, req.body.items, transaction);
          const totalCost = round2(prepared.reduce((s, l) => s + l.dispatched_total_cost, 0));
          await WmsStockTransferItem.destroy({ where: { stock_transfer_id: transfer.id }, transaction });
          await WmsStockTransferItem.bulkCreate(
            prepared.map((line) => ({ stock_transfer_id: transfer.id, ...line })),
            { transaction }
          );
          await transfer.update({ total_cost: totalCost }, { transaction });
        }

        await transfer.update(
          {
            source_warehouse_id: srcWhId,
            destination_warehouse_id: dstWhId,
            company_id: srcWh.company_id ?? transfer.company_id,
            is_same_warehouse: srcWhId === dstWhId,
            transfer_date: req.body.transfer_date ?? transfer.transfer_date,
            notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : transfer.notes,
          },
          { transaction }
        );
      });

      const full = await loadFullTransfer(id);
      res.status(200).json(formatResponse(200, "Draft transfer updated", full));
    } catch (err) {
      next(err);
    }
  }

  async cancelTransfer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const transfer = await WmsStockTransfer.findOne({ where: { id, is_deleted: false } });
      if (!transfer) throw new AppError("مستند التحويل غير موجود", 404);
      await assertWarehouseAccess(transfer.source_warehouse_id, req);
      if (transfer.status !== "draft") {
        throw new AppError("لا يمكن إلغاء المسودة بعد إرسال البضاعة، استخدم إجراء العكس", 409);
      }

      await transfer.update({ status: "cancelled" });
      res.status(200).json(formatResponse(200, "Transfer draft cancelled", transfer));
    } catch (err) {
      next(err);
    }
  }

  async dispatchTransfer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const transfer = await WmsStockTransfer.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!transfer) throw new AppError("مستند التحويل غير موجود", 404);
        await assertWarehouseAccess(transfer.source_warehouse_id, req, transaction);

        if (transfer.status !== "draft") {
          throw new AppError("تم إرسال التحويل مسبقاً أو إلغاؤه", 409);
        }

        await assertPeriodOpenForDate(transfer.transfer_date);

        const items = await WmsStockTransferItem.findAll({
          where: { stock_transfer_id: transfer.id },
          order: [["id", "ASC"]],
          transaction,
        });
        if (items.length === 0) throw new AppError("لا توجد أصناف في مستند التحويل", 400);

        const today = toCairoDateString(new Date());
        const slots: Array<{ warehouse_id: number; location_id: number; product_id: number }> = [];
        for (const it of items) {
          slots.push({
            warehouse_id: transfer.source_warehouse_id,
            location_id: it.source_location_id,
            product_id: it.product_id,
          });
          slots.push({
            warehouse_id: transfer.destination_warehouse_id,
            location_id: it.destination_location_id,
            product_id: it.product_id,
          });
        }
        await wmsLedgerService.lockSlots(slots, transaction);

        const settings = await wmsAccountingService.resolveEffectiveSettings(
          transfer.company_id,
          transaction
        );
        const isTwoStep = Boolean(settings.two_step_transfer);

        let totalCost = 0;
        for (const item of items) {
          const outMov = await wmsLedgerService.postOutboundMovement({
            warehouseId: transfer.source_warehouse_id,
            locationId: item.source_location_id,
            productId: item.product_id,
            inputUnitId: item.input_unit_id,
            inputQty: Number(item.requested_input_qty),
            conversionFactor: Number(item.conversion_factor),
            baseQty: Number(item.requested_base_qty),
            movementType: "transfer_out",
            postingDate: transfer.transfer_date,
            referenceType: "stock_transfer",
            referenceId: transfer.id,
            referenceLineId: item.id,
            idempotencyKey: `TRF-DISP-${transfer.id}-LINE-${item.id}`,
            userId,
            notes: `إرسال تحويل مخزني #${transfer.transfer_number}`,
            transaction,
          });

          const dispUnitCost = round4(Number(outMov.unit_cost));
          const dispTotalCost = round2(Number(outMov.total_cost));
          totalCost = round2(totalCost + dispTotalCost);

          if (isTwoStep) {
            await wmsLedgerService.adjustInTransitQty({
              warehouseId: transfer.destination_warehouse_id,
              locationId: item.destination_location_id,
              productId: item.product_id,
              deltaIncomingQty: Number(item.requested_base_qty),
              transaction,
            });

            await item.update(
              {
                dispatched_input_qty: Number(item.requested_input_qty),
                dispatched_base_qty: Number(item.requested_base_qty),
                dispatched_base_unit_cost: dispUnitCost,
                dispatched_total_cost: dispTotalCost,
              },
              { transaction }
            );
          } else {
            // Direct 1-step transfer (two_step_transfer = false): receive immediately at destination
            await wmsLedgerService.postInboundReceipt({
              warehouseId: transfer.destination_warehouse_id,
              locationId: item.destination_location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.requested_input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty: Number(item.requested_base_qty),
              totalLineCost: dispTotalCost,
              movementType: "transfer_in",
              postingDate: transfer.transfer_date,
              referenceType: "stock_transfer",
              referenceId: transfer.id,
              referenceLineId: item.id,
              idempotencyKey: `TRF-DIRECT-REC-${transfer.id}-LINE-${item.id}`,
              userId,
              notes: `استلام مباشر لتحويل مخزني #${transfer.transfer_number}`,
              transaction,
            });

            await item.update(
              {
                dispatched_input_qty: Number(item.requested_input_qty),
                dispatched_base_qty: Number(item.requested_base_qty),
                dispatched_base_unit_cost: dispUnitCost,
                dispatched_total_cost: dispTotalCost,
                received_input_qty: Number(item.requested_input_qty),
                received_base_qty: Number(item.requested_base_qty),
                received_total_cost: dispTotalCost,
              },
              { transaction }
            );
          }
        }

        await transfer.update({ total_cost: totalCost }, { transaction });

        const dispJe = isTwoStep
          ? await wmsAccountingService.postTransferDispatchEntry(
              transfer,
              items,
              userId,
              transaction
            )
          : null;

        await transfer.update(
          {
            status: isTwoStep ? "in_transit" : "received",
            dispatched_at: new Date(),
            dispatched_by: userId,
            received_at: isTwoStep ? null : new Date(),
            received_by: isTwoStep ? null : userId,
            dispatch_journal_entry_id: dispJe?.id ?? null,
          },
          { transaction }
        );

        await auditFromRequest(req, {
          action: "APPROVE",
          entityType: "WmsStockTransfer",
          entityId: transfer.id,
          newValues: toAuditSnapshot({
            status: isTwoStep ? "in_transit" : "received",
            two_step_transfer: isTwoStep,
            total_cost: totalCost,
            dispatch_journal_entry_id: dispJe?.id ?? null,
          }),
        });
        void today;
      });

      const full = await loadFullTransfer(id);
      res.status(200).json(
        formatResponse(
          200,
          full?.status === "received"
            ? "Stock transfer completed (1-step direct transfer)"
            : "Stock transfer dispatched (in transit)",
          full
        )
      );
    } catch (err) {
      next(err);
    }
  }

  async receiveTransfer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;
      const receiptDate = String(req.body.receipt_date || toCairoDateString(new Date())).slice(0, 10);

      await sequelize.transaction(async (transaction) => {
        const transfer = await WmsStockTransfer.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!transfer) throw new AppError("مستند التحويل غير موجود", 404);
        await assertWarehouseAccess(transfer.destination_warehouse_id, req, transaction);

        if (!["dispatched", "in_transit", "partially_received"].includes(transfer.status)) {
          throw new AppError("لا يمكن استلام تحويل بهذه الحالة", 409);
        }

        await assertPeriodOpenForDate(receiptDate);

        const items = await WmsStockTransferItem.findAll({
          where: { stock_transfer_id: transfer.id },
          order: [["id", "ASC"]],
          transaction,
        });

        const itemMap = new Map<number, WmsStockTransferItem>();
        for (const it of items) itemMap.set(it.id, it);

        const rawLines: any[] =
          Array.isArray(req.body.items) && req.body.items.length > 0
            ? req.body.items
            : items.map((it) => ({
                transfer_item_id: it.id,
                received_input_qty: round4(
                  Number(it.dispatched_input_qty) -
                    Number(it.received_input_qty) -
                    Number(it.damaged_input_qty)
                ),
                damaged_input_qty: 0,
              }));

        // Pre-resolve destination bins (including explicit overrides) and lock ALL planned + override slots upfront
        const resolvedDestByIdx = new Map<number, number>();
        const slotsToLock: Array<{ warehouse_id: number; location_id: number; product_id: number }> = [];
        for (const it of items) {
          slotsToLock.push({
            warehouse_id: transfer.destination_warehouse_id,
            location_id: it.destination_location_id,
            product_id: it.product_id,
          });
        }

        for (let idx = 0; idx < rawLines.length; idx++) {
          const raw = rawLines[idx];
          const item = itemMap.get(Number(raw.transfer_item_id));
          if (!item) {
            throw new AppError(`بند التحويل (#${raw.transfer_item_id}) غير موجود`, 400);
          }
          const destLocId = raw.destination_location_id
            ? await resolveWarehouseLocation(
                transfer.destination_warehouse_id,
                raw.destination_location_id,
                transaction
              )
            : item.destination_location_id;

          resolvedDestByIdx.set(idx, destLocId);
          slotsToLock.push({
            warehouse_id: transfer.destination_warehouse_id,
            location_id: destLocId,
            product_id: item.product_id,
          });
        }

        await wmsLedgerService.lockSlots(slotsToLock, transaction);

        const jeItems: Array<{ product_id: number; good_total_cost: number; damaged_total_cost: number }> = [];
        let firstRefMovId: number | null = null;
        const batchSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

        const itemRunningRecInput = new Map<number, number>();
        const itemRunningDmgInput = new Map<number, number>();
        const itemRunningRecBase = new Map<number, number>();
        const itemRunningDmgBase = new Map<number, number>();
        const itemRunningRecCost = new Map<number, number>();
        const itemRunningDmgCost = new Map<number, number>();

        for (const it of items) {
          itemRunningRecInput.set(it.id, Number(it.received_input_qty || 0));
          itemRunningDmgInput.set(it.id, Number(it.damaged_input_qty || 0));
          itemRunningRecBase.set(it.id, Number(it.received_base_qty || 0));
          itemRunningDmgBase.set(it.id, Number(it.damaged_base_qty || 0));
          itemRunningRecCost.set(it.id, Number(it.received_total_cost || 0));
          itemRunningDmgCost.set(it.id, Number(it.damaged_total_cost || 0));
        }

        for (let idx = 0; idx < rawLines.length; idx++) {
          const raw = rawLines[idx];
          const item = itemMap.get(Number(raw.transfer_item_id))!;

          const curRecIn = itemRunningRecInput.get(item.id) ?? 0;
          const curDmgIn = itemRunningDmgInput.get(item.id) ?? 0;
          const remInput = round4(Number(item.dispatched_input_qty) - curRecIn - curDmgIn);
          const recInput = round4(Number(raw.received_input_qty || 0));
          const dmgInput = round4(Number(raw.damaged_input_qty || 0));

          if (recInput < 0 || dmgInput < 0 || recInput + dmgInput <= 0) continue;
          if (round4(recInput + dmgInput) > round4(remInput + 0.0001)) {
            throw new AppError(
              `الكمية المستلمة والتالفة تتجاوز الكمية المتبقية في الطريق للصنف`,
              400
            );
          }

          const factor = Number(item.conversion_factor || 1);
          const recBase = round4(recInput * factor);
          const dmgBase = round4(dmgInput * factor);
          const destLocId = resolvedDestByIdx.get(idx) ?? item.destination_location_id;

          const curRecBase = itemRunningRecBase.get(item.id) ?? 0;
          const curDmgBase = itemRunningDmgBase.get(item.id) ?? 0;
          const curRecCost = itemRunningRecCost.get(item.id) ?? 0;
          const curDmgCost = itemRunningDmgCost.get(item.id) ?? 0;
          const baseUnitCost = round4(Number(item.dispatched_base_unit_cost));
          const isFinalClearance =
            round4(curRecBase + curDmgBase + recBase + dmgBase) >=
            round4(Number(item.dispatched_base_qty) - 0.0001);

          let recCost = round2(recBase * baseUnitCost);
          let dmgCost = round2(dmgBase * baseUnitCost);
          if (isFinalClearance) {
            const remCostTotal = round2(
              Math.max(0, Number(item.dispatched_total_cost) - curRecCost - curDmgCost)
            );
            if (dmgBase === 0) {
              recCost = remCostTotal;
            } else if (recBase === 0) {
              dmgCost = remCostTotal;
            } else {
              dmgCost = round2(dmgBase * baseUnitCost);
              recCost = round2(Math.max(0, remCostTotal - dmgCost));
            }
          }

          // Decrement in-transit quantity strictly from the planned destination_location_id
          await wmsLedgerService.adjustInTransitQty({
            warehouseId: transfer.destination_warehouse_id,
            locationId: item.destination_location_id,
            productId: item.product_id,
            deltaIncomingQty: -(recBase + dmgBase),
            transaction,
          });

          if (recBase > 0) {
            const inMov = await wmsLedgerService.postInboundReceipt({
              warehouseId: transfer.destination_warehouse_id,
              locationId: destLocId,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: recInput,
              conversionFactor: factor,
              baseQty: recBase,
              totalLineCost: recCost,
              movementType: "transfer_in",
              postingDate: receiptDate,
              referenceType: "stock_transfer",
              referenceId: transfer.id,
              referenceLineId: item.id,
              idempotencyKey: `TRF-REC-${transfer.id}-LINE-${item.id}-${batchSuffix}-${idx}`,
              userId,
              notes: `استلام تحويل مخزني #${transfer.transfer_number}`,
              transaction,
            });
            if (!firstRefMovId) firstRefMovId = inMov.id;
          }

          if (dmgBase > 0) {
            const dmgMov = await wmsLedgerService.recordZeroImpactMovement({
              warehouseId: transfer.destination_warehouse_id,
              locationId: destLocId,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: dmgInput,
              conversionFactor: factor,
              baseQty: dmgBase,
              unitCost: baseUnitCost,
              totalCost: dmgCost,
              movementType: "transfer_damage",
              postingDate: receiptDate,
              referenceType: "stock_transfer",
              referenceId: transfer.id,
              referenceLineId: item.id,
              idempotencyKey: `TRF-DMG-${transfer.id}-LINE-${item.id}-${batchSuffix}-${idx}`,
              userId,
              notes: `فاقد/تالف أثناء النقل في التحويل #${transfer.transfer_number}`,
              transaction,
            });
            if (!firstRefMovId) firstRefMovId = dmgMov.id;
          }

          itemRunningRecInput.set(item.id, round4(curRecIn + recInput));
          itemRunningDmgInput.set(item.id, round4(curDmgIn + dmgInput));
          itemRunningRecBase.set(item.id, round4(curRecBase + recBase));
          itemRunningDmgBase.set(item.id, round4(curDmgBase + dmgBase));
          itemRunningRecCost.set(item.id, round2(curRecCost + recCost));
          itemRunningDmgCost.set(item.id, round2(curDmgCost + dmgCost));

          // Preserve item.destination_location_id so remaining incoming_qty stays traceable on subsequent receipts/reversals
          await item.update(
            {
              received_input_qty: itemRunningRecInput.get(item.id)!,
              damaged_input_qty: itemRunningDmgInput.get(item.id)!,
              received_base_qty: itemRunningRecBase.get(item.id)!,
              damaged_base_qty: itemRunningDmgBase.get(item.id)!,
              received_total_cost: itemRunningRecCost.get(item.id)!,
              damaged_total_cost: itemRunningDmgCost.get(item.id)!,
            },
            { transaction }
          );

          jeItems.push({
            product_id: item.product_id,
            good_total_cost: recCost,
            damaged_total_cost: dmgCost,
          });
        }

        if (jeItems.length === 0) {
          throw new AppError("يرجى إدخال كمية مستلمة صالحة", 400);
        }

        const refreshedItems = await WmsStockTransferItem.findAll({
          where: { stock_transfer_id: transfer.id },
          transaction,
        });
        const allDone = refreshedItems.every(
          (it) =>
            round4(Number(it.received_base_qty) + Number(it.damaged_base_qty)) >=
            round4(Number(it.dispatched_base_qty) - 0.0001)
        );

        const recJe = firstRefMovId
          ? await wmsAccountingService.postTransferReceiptEntry(
              transfer,
              jeItems,
              firstRefMovId,
              receiptDate,
              userId,
              transaction
            )
          : null;

        const prevJeIds = Array.isArray(transfer.receipt_journal_entry_ids)
          ? transfer.receipt_journal_entry_ids.filter((x) => Number.isInteger(Number(x)))
          : [];
        if (transfer.receipt_journal_entry_id && !prevJeIds.includes(transfer.receipt_journal_entry_id)) {
          prevJeIds.push(transfer.receipt_journal_entry_id);
        }
        if (recJe?.id && !prevJeIds.includes(recJe.id)) {
          prevJeIds.push(recJe.id);
        }

        await transfer.update(
          {
            status: allDone ? "received" : "partially_received",
            received_at: allDone ? new Date() : transfer.received_at,
            received_by: userId,
            receipt_journal_entry_id: recJe?.id ?? transfer.receipt_journal_entry_id,
            receipt_journal_entry_ids: prevJeIds,
          },
          { transaction }
        );

        await auditFromRequest(req, {
          action: "APPROVE",
          entityType: "WmsStockTransfer",
          entityId: transfer.id,
          newValues: toAuditSnapshot({
            status: allDone ? "received" : "partially_received",
            receipt_journal_entry_id: recJe?.id ?? null,
            receipt_journal_entry_ids: prevJeIds,
          }),
        });
      });

      const full = await loadFullTransfer(id);
      res.status(200).json(formatResponse(200, "Stock transfer received successfully", full));
    } catch (err) {
      next(err);
    }
  }

  async reverseTransfer(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const reason = String(req.body.reversal_reason || "").trim();
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const transfer = await WmsStockTransfer.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!transfer) throw new AppError("مستند التحويل غير موجود", 404);
        await assertWarehouseAccess(transfer.source_warehouse_id, req, transaction);

        if (!["dispatched", "in_transit", "partially_received", "received"].includes(transfer.status)) {
          throw new AppError(
            transfer.status === "reversed"
              ? "تم عكس التحويل مسبقاً"
              : "لا يمكن عكس تحويل مسودة أو ملغى",
            409
          );
        }

        const items = await WmsStockTransferItem.findAll({
          where: { stock_transfer_id: transfer.id },
          order: [["id", "ASC"]],
          transaction,
        });

        // Discover all original movements (dispatches, partial receipts across any bins, and damage traces)
        const allOrigMovements = await WmsStockMovement.findAll({
          where: {
            reference_type: "stock_transfer",
            reference_id: transfer.id,
            reversal_of_movement_id: null,
          },
          order: [["id", "ASC"]],
          transaction,
        });

        const dispatchMovements = allOrigMovements.filter(
          (m) => m.movement_type === "transfer_out" && m.idempotency_key.startsWith("TRF-DISP-")
        );
        const receiptInMovements = allOrigMovements.filter(
          (m) =>
            m.movement_type === "transfer_in" &&
            (m.idempotency_key.startsWith("TRF-REC-") || m.idempotency_key.startsWith("TRF-DIRECT-REC-"))
        );

        const slotsToLock: Array<{ warehouse_id: number; location_id: number; product_id: number }> =
          items.flatMap((it) => [
            {
              warehouse_id: transfer.source_warehouse_id,
              location_id: it.source_location_id,
              product_id: it.product_id,
            },
            {
              warehouse_id: transfer.destination_warehouse_id,
              location_id: it.destination_location_id,
              product_id: it.product_id,
            },
          ]);
        for (const recMov of receiptInMovements) {
          if (recMov.location_id) {
            slotsToLock.push({
              warehouse_id: recMov.warehouse_id,
              location_id: recMov.location_id,
              product_id: recMov.product_id,
            });
          }
        }
        await wmsLedgerService.lockSlots(slotsToLock, transaction);

        const today = toCairoDateString(new Date());

        await assertPeriodOpenForDate(transfer.transfer_date);
        await assertPeriodOpenForDate(today);

        // Gather EVERY partial receipt Journal Entry linked to this transfer (from array, legacy FK, and movement refs)
        const candidateReceiptJeIds = new Set<number>();
        if (Array.isArray(transfer.receipt_journal_entry_ids)) {
          for (const jeId of transfer.receipt_journal_entry_ids) {
            if (Number(jeId) > 0) candidateReceiptJeIds.add(Number(jeId));
          }
        }
        if (transfer.receipt_journal_entry_id) {
          candidateReceiptJeIds.add(Number(transfer.receipt_journal_entry_id));
        }

        const receiptAndDmgMovIds = allOrigMovements
          .filter(
            (m) =>
              m.idempotency_key.startsWith("TRF-REC-") || m.idempotency_key.startsWith("TRF-DMG-")
          )
          .map((m) => m.id);
        if (receiptAndDmgMovIds.length > 0) {
          const foundReceiptJes = await JournalEntry.findAll({
            where: {
              reference_type: "WmsStockTransferReceipt",
              reference_id: receiptAndDmgMovIds,
              is_deleted: false,
            },
            transaction,
          });
          for (const je of foundReceiptJes) {
            candidateReceiptJeIds.add(je.id);
          }
        }

        const reversalJeIds: number[] = [];
        for (const recJeId of candidateReceiptJeIds) {
          const je = await JournalEntry.findOne({
            where: { id: recJeId, is_deleted: false },
            transaction,
          });
          // Skip already-reversed/cancelled receipt entries cleanly
          if (!je || je.status !== "posted") continue;
          const recRevJe = await wmsAccountingService.reverseByJournalEntryId(
            je.id,
            reason,
            userId,
            je.posting_date,
            transfer.company_id,
            transaction
          );
          if (recRevJe?.id) reversalJeIds.push(recRevJe.id);
        }

        let dispRevJe: JournalEntry | null = null;
        if (transfer.dispatch_journal_entry_id) {
          const dispJe = await JournalEntry.findOne({
            where: { id: transfer.dispatch_journal_entry_id, is_deleted: false },
            transaction,
          });
          if (dispJe && dispJe.status === "posted") {
            dispRevJe = await wmsAccountingService.reverseByJournalEntryId(
              dispJe.id,
              reason,
              userId,
              dispJe.posting_date,
              transfer.company_id,
              transaction
            );
            if (dispRevJe?.id) reversalJeIds.push(dispRevJe.id);
          }
        }

        // Reverse each partial receipt batch from its EXACT received destination bin (Bin B1, Bin B2, etc.)
        const reversedLineTotalByItem = new Map<number, number>();
        for (const recMov of receiptInMovements) {
          if (!recMov.location_id) continue;
          await wmsLedgerService.postOutboundMovement({
            warehouseId: recMov.warehouse_id,
            locationId: recMov.location_id,
            productId: recMov.product_id,
            inputUnitId: recMov.input_unit_id,
            inputQty: Number(recMov.input_qty),
            conversionFactor: Number(recMov.conversion_factor),
            baseQty: Number(recMov.qty_base),
            movementType: "transfer_out",
            postingDate: today,
            referenceType: "stock_transfer",
            referenceId: transfer.id,
            referenceLineId: recMov.reference_line_id ?? null,
            reversalOfMovementId: recMov.id,
            overrideCostDeductionTotal: Number(recMov.total_cost),
            idempotencyKey: `TRF-REV-REC-${transfer.id}-MOV-${recMov.id}`,
            userId,
            notes: `عكس استلام تحويل #${transfer.transfer_number}: ${reason}`,
            transaction,
          });
          if (recMov.reference_line_id) {
            reversedLineTotalByItem.set(
              recMov.reference_line_id,
              round4(
                (reversedLineTotalByItem.get(recMov.reference_line_id) ?? 0) +
                  Number(recMov.qty_base)
              )
            );
          }
        }

        const dispMovByLineId = new Map<number, WmsStockMovement>();
        for (const dm of dispatchMovements) {
          if (dm.reference_line_id) dispMovByLineId.set(dm.reference_line_id, dm);
        }

        for (const item of items) {
          const recBase = Number(item.received_base_qty || 0);
          const dmgBase = Number(item.damaged_base_qty || 0);
          const remainingInTransit = round4(
            Math.max(0, Number(item.dispatched_base_qty) - recBase - dmgBase)
          );

          if (remainingInTransit > 0) {
            await wmsLedgerService.adjustInTransitQty({
              warehouseId: transfer.destination_warehouse_id,
              locationId: item.destination_location_id,
              productId: item.product_id,
              deltaIncomingQty: -remainingInTransit,
              transaction,
            });
          }

          if (recBase > 0 && (reversedLineTotalByItem.get(item.id) ?? 0) <= 0.0001) {
            await wmsLedgerService.postOutboundMovement({
              warehouseId: transfer.destination_warehouse_id,
              locationId: item.destination_location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.received_input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty: recBase,
              movementType: "transfer_out",
              postingDate: today,
              referenceType: "stock_transfer",
              referenceId: transfer.id,
              referenceLineId: item.id,
              overrideCostDeductionTotal: Number(item.received_total_cost),
              idempotencyKey: `TRF-REV-OUT-${transfer.id}-LINE-${item.id}`,
              userId,
              notes: `عكس استلام تحويل #${transfer.transfer_number}: ${reason}`,
              transaction,
            });
          }

          const origDispMov = dispMovByLineId.get(item.id);
          await wmsLedgerService.postInboundReceipt({
            warehouseId: transfer.source_warehouse_id,
            locationId: item.source_location_id,
            productId: item.product_id,
            inputUnitId: item.input_unit_id,
            inputQty: Number(item.dispatched_input_qty),
            conversionFactor: Number(item.conversion_factor),
            baseQty: Number(item.dispatched_base_qty),
            totalLineCost: Number(item.dispatched_total_cost),
            movementType: "transfer_in",
            postingDate: today,
            referenceType: "stock_transfer",
            referenceId: transfer.id,
            referenceLineId: item.id,
            reversalOfMovementId: origDispMov?.id ?? null,
            idempotencyKey: `TRF-REV-IN-${transfer.id}-LINE-${item.id}`,
            userId,
            notes: `عكس إرسال تحويل #${transfer.transfer_number}: ${reason}`,
            transaction,
          });
        }

        await transfer.update(
          {
            status: "reversed",
            reversal_journal_entry_ids: reversalJeIds,
            reversal_journal_entry_id: dispRevJe?.id ?? reversalJeIds[reversalJeIds.length - 1] ?? null,
            reversed_by: userId,
            reversed_at: new Date(),
            reversal_reason: reason,
          },
          { transaction }
        );

        await auditFromRequest(req, {
          action: "REJECT",
          entityType: "WmsStockTransfer",
          entityId: transfer.id,
          newValues: toAuditSnapshot({
            status: "reversed",
            reversal_reason: reason,
            reversal_journal_entry_ids: reversalJeIds,
          }),
        });
      });

      const full = await loadFullTransfer(id);
      res.status(200).json(formatResponse(200, "Stock transfer reversed successfully", full));
    } catch (err) {
      next(err);
    }
  }
}

export const wmsStockTransfersController = new WmsStockTransfersController();
