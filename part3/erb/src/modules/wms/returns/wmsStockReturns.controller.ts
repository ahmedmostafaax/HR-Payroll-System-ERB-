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
import WmsStockIssue from "../../../../database/Models/wms/wmsStockIssue.model";
import WmsStockIssueItem from "../../../../database/Models/wms/wmsStockIssueItem.model";
import WmsStockReturn from "../../../../database/Models/wms/wmsStockReturn.model";
import WmsStockReturnItem from "../../../../database/Models/wms/wmsStockReturnItem.model";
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
} from "../wmsAuth.middleware";
import { normalizeNullableString, parsePositiveInt } from "../wmsHelpers";
import {
  getWarehouseCurrentUnitCost,
  resolveActiveProductAndConversion,
  resolveWarehouseLocation,
} from "../wmsDocumentHelpers";
import { toCairoDateString } from "../wmsDateHelpers";

async function prepareReturnLines(
  returnType: "purchase_return" | "issue_return",
  warehouseId: number,
  sourceGrnId: number | null,
  sourceIssueId: number | null,
  rawItems: any[],
  transaction: Transaction
) {
  let grnItems: WmsGoodsReceiptItem[] = [];
  if (sourceGrnId) {
    grnItems = await WmsGoodsReceiptItem.findAll({
      where: { goods_receipt_id: sourceGrnId },
      transaction,
    });
  }

  let issueItems: WmsStockIssueItem[] = [];
  if (sourceIssueId) {
    issueItems = await WmsStockIssueItem.findAll({
      where: { stock_issue_id: sourceIssueId },
      transaction,
    });
  }

  const prepared: Array<{
    product_id: number;
    location_id: number;
    source_grn_item_id: number | null;
    source_issue_item_id: number | null;
    input_unit_id: number;
    input_qty: number;
    conversion_factor: number;
    base_qty: number;
    unit_cost: number;
    base_unit_cost: number;
    line_total: number;
    notes: string | null;
  }> = [];

  let totalCost = 0;

  for (const line of rawItems) {
    const { product, inputUnitId, conversionFactor, inputQty, baseQty } =
      await resolveActiveProductAndConversion(
        line.product_id,
        line.input_unit_id,
        line.input_qty,
        transaction
      );

    let locationId = line.location_id
      ? await resolveWarehouseLocation(warehouseId, line.location_id, transaction)
      : null;

    let sourceGrnItemId: number | null = line.source_grn_item_id
      ? Number(line.source_grn_item_id)
      : null;
    let sourceIssueItemId: number | null = line.source_issue_item_id
      ? Number(line.source_issue_item_id)
      : null;

    let baseUnitCost = 0;

    if (returnType === "purchase_return" && sourceGrnId) {
      const matched =
        (sourceGrnItemId ? grnItems.find((g) => g.id === sourceGrnItemId) : null) ||
        grnItems.find(
          (g) => g.product_id === product.id && (!locationId || g.location_id === locationId)
        ) ||
        grnItems.find((g) => g.product_id === product.id);

      if (!matched) {
        throw new AppError(`الصنف (${product.sku}) غير موجود في إذن الاستلام المرجعي`, 400);
      }
      sourceGrnItemId = matched.id;
      if (!locationId) locationId = matched.location_id;

      const returnable = round4(Number(matched.base_qty) - Number(matched.returned_base_qty || 0));
      if (baseQty > round4(returnable + 0.0001)) {
        throw new AppError(
          `الكمية المرتجعة (${baseQty}) تتجاوز المتاح للإرجاع (${returnable}) من إذن الاستلام الأصلي`,
          400
        );
      }
      baseUnitCost = round4(Number(matched.base_unit_cost));
    } else if (returnType === "issue_return" && sourceIssueId) {
      const matched =
        (sourceIssueItemId ? issueItems.find((i) => i.id === sourceIssueItemId) : null) ||
        issueItems.find(
          (i) => i.product_id === product.id && (!locationId || i.location_id === locationId)
        ) ||
        issueItems.find((i) => i.product_id === product.id);

      if (!matched) {
        throw new AppError(`الصنف (${product.sku}) غير موجود في إذن الصرف المرجعي`, 400);
      }
      sourceIssueItemId = matched.id;
      if (!locationId) locationId = matched.location_id;

      const returnable = round4(Number(matched.base_qty) - Number(matched.returned_base_qty || 0));
      if (baseQty > round4(returnable + 0.0001)) {
        throw new AppError(
          `الكمية المرتجعة (${baseQty}) تتجاوز المتاح للإرجاع (${returnable}) من إذن الصرف الأصلي`,
          400
        );
      }
      baseUnitCost = round4(Number(matched.base_unit_cost));
    } else {
      if (!locationId) {
        locationId = await resolveWarehouseLocation(warehouseId, null, transaction);
      }
      if (line.unit_cost !== undefined && Number(line.unit_cost) >= 0) {
        baseUnitCost = round4(Number(line.unit_cost) / conversionFactor);
      } else {
        baseUnitCost = await getWarehouseCurrentUnitCost(
          warehouseId,
          product.id,
          Number(product.standard_cost || 0),
          transaction
        );
      }
    }

    const inputUnitCost = round4(baseUnitCost * conversionFactor);
    const lineTotal = round2(baseQty * baseUnitCost);
    totalCost = round2(totalCost + lineTotal);

    prepared.push({
      product_id: product.id,
      location_id: locationId,
      source_grn_item_id: sourceGrnItemId,
      source_issue_item_id: sourceIssueItemId,
      input_unit_id: inputUnitId,
      input_qty: inputQty,
      conversion_factor: conversionFactor,
      base_qty: baseQty,
      unit_cost: inputUnitCost,
      base_unit_cost: baseUnitCost,
      line_total: lineTotal,
      notes: normalizeNullableString(line.notes),
    });
  }

  return { prepared, totalCost };
}

async function loadFullReturn(id: number, transaction?: Transaction) {
  return WmsStockReturn.findOne({
    where: { id, is_deleted: false },
    include: [
      { model: Company, as: "company", attributes: ["id", "name"], required: false },
      { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name", "company_id"] },
      { model: WmsSupplier, as: "supplier", attributes: ["id", "code", "name"], required: false },
      {
        model: WmsGoodsReceipt,
        as: "sourceGrn",
        attributes: ["id", "grn_number", "receipt_date", "accounting_mode"],
        required: false,
      },
      {
        model: WmsStockIssue,
        as: "sourceIssue",
        attributes: ["id", "issue_number", "issue_date", "issue_purpose"],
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
      {
        model: WmsStockReturnItem,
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

class WmsStockReturnsController {

  async listReturns(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scopedCompanyId = getWmsCompanyFilter(req);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      const where: Record<PropertyKey, any> = { is_deleted: false };
      if (scopedCompanyId !== null) where.company_id = scopedCompanyId;
      if (req.query.return_type) where.return_type = String(req.query.return_type);
      if (req.query.status) where.status = String(req.query.status);

      if (req.query.warehouse_id) {
        const whId = parsePositiveInt(req.query.warehouse_id, "warehouse_id");
        await assertWarehouseAccess(whId, req);
        where.warehouse_id = whId;
      } else {
        applyWarehouseScopeToWhere(where, req, "warehouse_id");
      }

      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        where[Op.or] = [
          { return_number: { [Op.iLike]: `%${keyword}%` } },
          { reason: { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      const { rows, count: totalItems } = await WmsStockReturn.findAndCountAll({
        where,
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: WmsSupplier, as: "supplier", attributes: ["id", "code", "name"], required: false },
          { model: WmsGoodsReceipt, as: "sourceGrn", attributes: ["id", "grn_number"], required: false },
          { model: WmsStockIssue, as: "sourceIssue", attributes: ["id", "issue_number"], required: false },
          { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
        ],
        limit,
        offset,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock returns fetched successfully", rows, {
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

  async getReturn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const ret = await loadFullReturn(id);
      if (!ret) throw new AppError("مستند المرتجع غير موجود", 404);
      await assertWarehouseAccess(ret.warehouse_id, req);

      const movements = await WmsStockMovement.findAll({
        where: { reference_type: "stock_return", reference_id: ret.id },
        include: [
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
        ],
        order: [["id", "ASC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock return fetched successfully", {
          ...ret.toJSON(),
          movements,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async createReturn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const returnType = req.body.return_type as "purchase_return" | "issue_return";
      const warehouseId = parsePositiveInt(req.body.warehouse_id, "warehouse_id");
      const warehouse = await assertWarehouseAccess(warehouseId, req);

      let sourceGrnId: number | null = req.body.source_grn_id ? Number(req.body.source_grn_id) : null;
      let sourceIssueId: number | null = req.body.source_issue_id ? Number(req.body.source_issue_id) : null;
      let supplierId: number | null = req.body.supplier_id ? Number(req.body.supplier_id) : null;
      let accountingMode: "grni" | "ap" = req.body.accounting_mode || "grni";

      if (returnType === "purchase_return" && sourceGrnId) {
        const grn = await WmsGoodsReceipt.findOne({ where: { id: sourceGrnId, is_deleted: false } });
        if (!grn || grn.status !== "confirmed") {
          throw new AppError("إذن الاستلام المرجعي يجب أن يكون مؤكداً", 400);
        }
        if (grn.warehouse_id !== warehouseId) {
          throw new AppError("مخزن مرتجع المشتريات لا يطابق مخزن إذن الاستلام الأصلي", 400);
        }
        if (!supplierId && grn.supplier_id) supplierId = grn.supplier_id;
        if (!req.body.accounting_mode) accountingMode = grn.accounting_mode;
      }

      if (returnType === "issue_return" && sourceIssueId) {
        const issue = await WmsStockIssue.findOne({ where: { id: sourceIssueId, is_deleted: false } });
        if (!issue || issue.status !== "confirmed") {
          throw new AppError("إذن الصرف المرجعي يجب أن يكون مؤكداً", 400);
        }
        if (issue.warehouse_id !== warehouseId) {
          throw new AppError("مخزن مرتجع الصرف لا يطابق مخزن إذن الصرف الأصلي", 400);
        }
      }

      const createdId = await sequelize.transaction(async (transaction) => {
        const { prepared, totalCost } = await prepareReturnLines(
          returnType,
          warehouseId,
          sourceGrnId,
          sourceIssueId,
          req.body.items,
          transaction
        );

        const prefix = returnType === "purchase_return" ? "PRT" : "IRT";
        const retNumber = await wmsDocumentNumberService.nextNumber(
          prefix,
          req.body.return_date,
          transaction
        );

        const ret = await WmsStockReturn.create(
          {
            return_number: retNumber,
            return_type: returnType,
            company_id: warehouse.company_id ?? null,
            warehouse_id: warehouseId,
            supplier_id: supplierId,
            source_grn_id: sourceGrnId,
            source_issue_id: sourceIssueId,
            return_date: req.body.return_date,
            accounting_mode: accountingMode,
            status: "draft",
            total_cost: totalCost,
            reason: normalizeNullableString(req.body.reason),
            notes: normalizeNullableString(req.body.notes),
            created_by: (req as any).user?.id ?? null,
          },
          { transaction }
        );

        await WmsStockReturnItem.bulkCreate(
          prepared.map((l) => ({ stock_return_id: ret.id, ...l })),
          { transaction }
        );

        return ret.id;
      });

      const full = await loadFullReturn(createdId);
      res.status(201).json(formatResponse(201, "Draft return created", full));
    } catch (err) {
      next(err);
    }
  }

  async updateReturn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      await sequelize.transaction(async (transaction) => {
        const ret = await WmsStockReturn.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!ret) throw new AppError("مستند المرتجع غير موجود", 404);
        await assertWarehouseAccess(ret.warehouse_id, req, transaction);
        if (ret.status !== "draft") {
          throw new AppError("لا يمكن تعديل المرتجع بعد تأكيده", 409);
        }

        const nextWhId = req.body.warehouse_id
          ? parsePositiveInt(req.body.warehouse_id, "warehouse_id")
          : ret.warehouse_id;
        const nextGrnId =
          req.body.source_grn_id !== undefined ? req.body.source_grn_id : ret.source_grn_id;
        const nextIssueId =
          req.body.source_issue_id !== undefined ? req.body.source_issue_id : ret.source_issue_id;

        if (req.body.items) {
          const { prepared, totalCost } = await prepareReturnLines(
            ret.return_type,
            nextWhId,
            nextGrnId,
            nextIssueId,
            req.body.items,
            transaction
          );
          await WmsStockReturnItem.destroy({ where: { stock_return_id: ret.id }, transaction });
          await WmsStockReturnItem.bulkCreate(
            prepared.map((l) => ({ stock_return_id: ret.id, ...l })),
            { transaction }
          );
          await ret.update({ total_cost: totalCost }, { transaction });
        }

        await ret.update(
          {
            warehouse_id: nextWhId,
            supplier_id: req.body.supplier_id !== undefined ? req.body.supplier_id : ret.supplier_id,
            source_grn_id: nextGrnId,
            source_issue_id: nextIssueId,
            return_date: req.body.return_date ?? ret.return_date,
            accounting_mode: req.body.accounting_mode ?? ret.accounting_mode,
            reason: req.body.reason !== undefined ? normalizeNullableString(req.body.reason) : ret.reason,
            notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : ret.notes,
          },
          { transaction }
        );
      });

      const full = await loadFullReturn(id);
      res.status(200).json(formatResponse(200, "Draft return updated", full));
    } catch (err) {
      next(err);
    }
  }

  async deleteReturn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const ret = await WmsStockReturn.findOne({ where: { id, is_deleted: false } });
      if (!ret) throw new AppError("مستند المرتجع غير موجود", 404);
      await assertWarehouseAccess(ret.warehouse_id, req);
      if (ret.status !== "draft") {
        throw new AppError("لا يمكن حذف المرتجع بعد تأكيده", 409);
      }

      await ret.update({ is_deleted: true });
      res.status(200).json(formatResponse(200, "Draft return deleted", { id }));
    } catch (err) {
      next(err);
    }
  }

  async confirmReturn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const ret = await WmsStockReturn.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!ret) throw new AppError("مستند المرتجع غير موجود", 404);
        await assertWarehouseAccess(ret.warehouse_id, req, transaction);

        if (ret.status !== "draft") {
          throw new AppError("تم تأكيد المرتجع مسبقاً ولا يمكن تأكيده مرتين", 409);
        }

        await assertPeriodOpenForDate(ret.return_date);

        const items = await WmsStockReturnItem.findAll({
          where: { stock_return_id: ret.id },
          order: [["id", "ASC"]],
          transaction,
        });
        if (items.length === 0) throw new AppError("لا توجد أصناف في المرتجع", 400);

        await wmsLedgerService.lockSlots(
          items.map((it) => ({
            warehouse_id: ret.warehouse_id,
            location_id: it.location_id,
            product_id: it.product_id,
          })),
          transaction
        );

        let sourceIssuePurpose: string | null = null;
        let issueDimensions: { employee_id?: number | null; department_id?: number | null } | null = null;
        if (ret.source_issue_id) {
          const iss = await WmsStockIssue.findByPk(ret.source_issue_id, { transaction });
          sourceIssuePurpose = iss?.issue_purpose ?? null;
          issueDimensions = iss
            ? { employee_id: iss.employee_id, department_id: iss.department_id }
            : null;
        }

        for (const item of items) {
          const baseQty = round4(Number(item.base_qty));

          if (ret.return_type === "purchase_return") {
            if (item.source_grn_item_id) {
              const grnItem = await WmsGoodsReceiptItem.findByPk(item.source_grn_item_id, {
                lock: Transaction.LOCK.UPDATE,
                transaction,
              });
              if (!grnItem) throw new AppError("بند إذن الاستلام المرجعي غير موجود", 404);
              const returnable = round4(
                Number(grnItem.base_qty) - Number(grnItem.returned_base_qty || 0)
              );
              if (baseQty > round4(returnable + 0.0001)) {
                throw new AppError(
                  `الكمية المرتجعة (${baseQty}) تتجاوز الرصيد المتاح للإرجاع (${returnable})`,
                  400
                );
              }
              await grnItem.update(
                { returned_base_qty: round4(Number(grnItem.returned_base_qty || 0) + baseQty) },
                { transaction }
              );
            }

            await wmsLedgerService.postOutboundMovement({
              warehouseId: ret.warehouse_id,
              locationId: item.location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty,
              movementType: "purchase_return",
              postingDate: ret.return_date,
              referenceType: "stock_return",
              referenceId: ret.id,
              referenceLineId: item.id,
              overrideCostDeductionTotal: Number(item.line_total),
              idempotencyKey: `RET-CONF-${ret.id}-LINE-${item.id}`,
              userId,
              notes: `مرتجع مشتريات #${ret.return_number}`,
              transaction,
            });
          } else {
            // issue_return -> increment returned_base_qty on source issue item & restore into stock at exact issue cost
            if (item.source_issue_item_id) {
              const issItem = await WmsStockIssueItem.findByPk(item.source_issue_item_id, {
                lock: Transaction.LOCK.UPDATE,
                transaction,
              });
              if (!issItem) throw new AppError("بند إذن الصرف المرجعي غير موجود", 404);
              const returnable = round4(
                Number(issItem.base_qty) - Number(issItem.returned_base_qty || 0)
              );
              if (baseQty > round4(returnable + 0.0001)) {
                throw new AppError(
                  `الكمية المرتجعة (${baseQty}) تتجاوز الكمية المنصرفة المتاحة للإرجاع (${returnable})`,
                  400
                );
              }
              await issItem.update(
                { returned_base_qty: round4(Number(issItem.returned_base_qty || 0) + baseQty) },
                { transaction }
              );
            }

            await wmsLedgerService.postInboundReceipt({
              warehouseId: ret.warehouse_id,
              locationId: item.location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty,
              totalLineCost: Number(item.line_total),
              movementType: "stock_return_in",
              postingDate: ret.return_date,
              referenceType: "stock_return",
              referenceId: ret.id,
              referenceLineId: item.id,
              idempotencyKey: `RET-CONF-${ret.id}-LINE-${item.id}`,
              userId,
              notes: `مرتجع صرف مخزني #${ret.return_number}`,
              transaction,
            });
          }
        }

        const je = await wmsAccountingService.postReturnEntry(
          ret,
          items,
          sourceIssuePurpose,
          userId,
          transaction,
          issueDimensions
        );

        await ret.update(
          {
            status: "confirmed",
            journal_entry_id: je?.id ?? null,
            confirmed_by: userId,
            confirmed_at: new Date(),
          },
          { transaction }
        );

        await auditFromRequest(req, {
          action: "APPROVE",
          entityType: "WmsStockReturn",
          entityId: ret.id,
          newValues: toAuditSnapshot({
            status: "confirmed",
            return_type: ret.return_type,
            total_cost: ret.total_cost,
            journal_entry_id: je?.id ?? null,
          }),
        });
      });

      const full = await loadFullReturn(id);
      res.status(200).json(formatResponse(200, "Stock return confirmed", full));
    } catch (err) {
      next(err);
    }
  }

  async reverseReturn(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const reason = String(req.body.reversal_reason || "").trim();
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const ret = await WmsStockReturn.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!ret) throw new AppError("مستند المرتجع غير موجود", 404);
        await assertWarehouseAccess(ret.warehouse_id, req, transaction);
        if (ret.status !== "confirmed") {
          throw new AppError("يمكن عكس المرتجعات المؤكدة فقط", 409);
        }

        const revJe = await wmsAccountingService.reverseDocumentPosting(
          "WmsStockReturn",
          ret.id,
          reason,
          userId,
          ret.return_date,
          ret.company_id,
          transaction
        );

        const items = await WmsStockReturnItem.findAll({
          where: { stock_return_id: ret.id },
          transaction,
        });
        await wmsLedgerService.lockSlots(
          items.map((it) => ({
            warehouse_id: ret.warehouse_id,
            location_id: it.location_id,
            product_id: it.product_id,
          })),
          transaction
        );

        const origRetMovs = await WmsStockMovement.findAll({
          where: {
            reference_type: "stock_return",
            reference_id: ret.id,
            reversal_of_movement_id: null,
          },
          transaction,
        });
        const origRetByLineId = new Map<number, WmsStockMovement>();
        for (const m of origRetMovs) {
          if (m.reference_line_id) origRetByLineId.set(m.reference_line_id, m);
        }

        const today = toCairoDateString(new Date());
        for (const item of items) {
          const baseQty = round4(Number(item.base_qty));
          const origMov = origRetByLineId.get(item.id);

          if (ret.return_type === "purchase_return") {
            if (item.source_grn_item_id) {
              const grnItem = await WmsGoodsReceiptItem.findByPk(item.source_grn_item_id, {
                lock: Transaction.LOCK.UPDATE,
                transaction,
              });
              if (grnItem) {
                await grnItem.update(
                  {
                    returned_base_qty: round4(
                      Math.max(0, Number(grnItem.returned_base_qty || 0) - baseQty)
                    ),
                  },
                  { transaction }
                );
              }
            }
            await wmsLedgerService.postInboundReceipt({
              warehouseId: ret.warehouse_id,
              locationId: item.location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty,
              totalLineCost: Number(item.line_total),
              movementType: "receipt",
              postingDate: today,
              referenceType: "stock_return",
              referenceId: ret.id,
              referenceLineId: item.id,
              reversalOfMovementId: origMov?.id ?? null,
              idempotencyKey: `RET-REV-${ret.id}-LINE-${item.id}`,
              userId,
              notes: `عكس مرتجع مشتريات #${ret.return_number}: ${reason}`,
              transaction,
            });
          } else {
            if (item.source_issue_item_id) {
              const issItem = await WmsStockIssueItem.findByPk(item.source_issue_item_id, {
                lock: Transaction.LOCK.UPDATE,
                transaction,
              });
              if (issItem) {
                await issItem.update(
                  {
                    returned_base_qty: round4(
                      Math.max(0, Number(issItem.returned_base_qty || 0) - baseQty)
                    ),
                  },
                  { transaction }
                );
              }
            }
            await wmsLedgerService.postOutboundMovement({
              warehouseId: ret.warehouse_id,
              locationId: item.location_id,
              productId: item.product_id,
              inputUnitId: item.input_unit_id,
              inputQty: Number(item.input_qty),
              conversionFactor: Number(item.conversion_factor),
              baseQty,
              movementType: "issue",
              postingDate: today,
              referenceType: "stock_return",
              referenceId: ret.id,
              referenceLineId: item.id,
              reversalOfMovementId: origMov?.id ?? null,
              overrideCostDeductionTotal: Number(item.line_total),
              idempotencyKey: `RET-REV-${ret.id}-LINE-${item.id}`,
              userId,
              notes: `عكس مرتجع صرف #${ret.return_number}: ${reason}`,
              transaction,
            });
          }
        }

        await ret.update(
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
          entityType: "WmsStockReturn",
          entityId: ret.id,
          newValues: toAuditSnapshot({ status: "reversed", reversal_reason: reason }),
        });
      });

      const full = await loadFullReturn(id);
      res.status(200).json(formatResponse(200, "Stock return reversed", full));
    } catch (err) {
      next(err);
    }
  }
}

export const wmsStockReturnsController = new WmsStockReturnsController();
