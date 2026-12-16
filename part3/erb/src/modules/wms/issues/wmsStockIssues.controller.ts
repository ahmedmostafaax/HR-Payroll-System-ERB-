import { NextFunction, Request, Response } from "express";
import { Op, Transaction } from "sequelize";
import { sequelize } from "../../../../database/db.connection";
import Company from "../../../../database/Models/company.model";
import Department from "../../../../database/Models/department.model";
import Employee from "../../../../database/Models/employee";
import JournalEntry from "../../../../database/Models/journal_entries";
import User from "../../../../database/Models/user.model";
import WmsWarehouse from "../../../../database/Models/wms/wmsWarehouse.model";
import WmsLocation from "../../../../database/Models/wms/wmsLocation.model";
import WmsProduct from "../../../../database/Models/wms/wmsProduct.model";
import WmsUnit from "../../../../database/Models/wms/wmsUnit.model";
import WmsStockIssue from "../../../../database/Models/wms/wmsStockIssue.model";
import WmsStockIssueItem from "../../../../database/Models/wms/wmsStockIssueItem.model";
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
import { toCairoDateString } from "../wmsDateHelpers";
import {
  getWarehouseCurrentUnitCost,
  resolveActiveProductAndConversion,
  resolveWarehouseLocation,
} from "../wmsDocumentHelpers";

async function prepareIssueLines(
  warehouseId: number,
  rawItems: any[],
  transaction: Transaction
) {
  const prepared: Array<{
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

    const locationId = await resolveWarehouseLocation(warehouseId, line.location_id, transaction);
    const estBaseCost = await getWarehouseCurrentUnitCost(
      warehouseId,
      product.id,
      Number(product.standard_cost || 0),
      transaction
    );
    const lineTotal = round2(baseQty * estBaseCost);
    const inputUnitCost = round4(estBaseCost * conversionFactor);
    totalCost = round2(totalCost + lineTotal);

    prepared.push({
      product_id: product.id,
      location_id: locationId,
      input_unit_id: inputUnitId,
      input_qty: inputQty,
      conversion_factor: conversionFactor,
      base_qty: baseQty,
      unit_cost: inputUnitCost,
      base_unit_cost: estBaseCost,
      line_total: lineTotal,
      notes: normalizeNullableString(line.notes),
    });
  }

  return { prepared, totalCost };
}

async function loadFullIssue(id: number, transaction?: Transaction) {
  const issue = await WmsStockIssue.findOne({
    where: { id, is_deleted: false },
    include: [
      { model: Company, as: "company", attributes: ["id", "name"], required: false },
      { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name", "company_id"] },
      { model: Employee, as: "employee", attributes: ["id", "full_name", "code"], required: false },
      { model: Department, as: "department", attributes: ["id", "name"], required: false },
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
      { model: User, as: "confirmedByUser", attributes: ["id", "name"], required: false },
      { model: User, as: "reversedByUser", attributes: ["id", "name"], required: false },
      {
        model: WmsStockIssueItem,
        as: "items",
        include: [
          {
            model: WmsProduct,
            as: "product",
            attributes: ["id", "sku", "name", "name_en", "base_unit_id"],
            include: [{ model: WmsUnit, as: "baseUnit", attributes: ["id", "code", "name"] }],
          },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
          { model: WmsUnit, as: "inputUnit", attributes: ["id", "code", "name", "name_en"] },
        ],
      },
    ],
      transaction,
    });
    return issue;
}

async function executeIssueConfirmation(
  issue: WmsStockIssue,
  userId: number | null,
  req: Request,
  transaction: Transaction,
  options?: { setApproved?: boolean }
): Promise<void> {
  await assertPeriodOpenForDate(issue.issue_date);

  const items = await WmsStockIssueItem.findAll({
    where: { stock_issue_id: issue.id },
    order: [["id", "ASC"]],
    transaction,
  });
  if (items.length === 0) {
    throw new AppError("لا يمكن تأكيد إذن صرف بدون أصناف", 400);
  }

  await wmsLedgerService.lockSlots(
    items.map((item) => ({
      warehouse_id: issue.warehouse_id,
      location_id: item.location_id,
      product_id: item.product_id,
    })),
    transaction
  );

  let totalCost = 0;
  for (const item of items) {
    const movement = await wmsLedgerService.postOutboundMovement({
      warehouseId: issue.warehouse_id,
      locationId: item.location_id,
      productId: item.product_id,
      inputUnitId: item.input_unit_id,
      inputQty: Number(item.input_qty),
      conversionFactor: Number(item.conversion_factor),
      baseQty: Number(item.base_qty),
      movementType: "issue",
      postingDate: issue.issue_date,
      referenceType: "stock_issue",
      referenceId: issue.id,
      referenceLineId: item.id,
      idempotencyKey: `ISS-CONFIRM-${issue.id}-LINE-${item.id}`,
      userId,
      notes: `صرف مخزني #${issue.issue_number} (${issue.issue_purpose})`,
      transaction,
    });

    const baseUnitCost = round4(Number(movement.unit_cost));
    const lineTotal = round2(Number(movement.total_cost));
    const inputUnitCost = round4(baseUnitCost * Number(item.conversion_factor));
    totalCost = round2(totalCost + lineTotal);

    await item.update(
      {
        base_unit_cost: baseUnitCost,
        unit_cost: inputUnitCost,
        line_total: lineTotal,
      },
      { transaction }
    );
  }

  await issue.update({ total_cost: totalCost }, { transaction });

  const je = await wmsAccountingService.postIssueEntry(issue, items, userId, transaction);

  const now = new Date();
  await issue.update(
    {
      status: "confirmed",
      journal_entry_id: je?.id ?? null,
      confirmed_by: userId,
      confirmed_at: now,
      ...(options?.setApproved
        ? {
            approved_by: userId,
            approved_at: now,
          }
        : {}),
    },
    { transaction }
  );

  await auditFromRequest(req, {
    action: "APPROVE",
    entityType: "WmsStockIssue",
    entityId: issue.id,
    newValues: toAuditSnapshot({
      status: "confirmed",
      total_cost: totalCost,
      journal_entry_id: je?.id ?? null,
    }),
  });
}

class WmsStockIssuesController {

  async listIssues(req: Request, res: Response, next: NextFunction): Promise<void> {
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
      if (req.query.issue_purpose) where.issue_purpose = String(req.query.issue_purpose);
      if (req.query.from_date && req.query.to_date) {
        where.issue_date = { [Op.between]: [req.query.from_date, req.query.to_date] };
      } else if (req.query.from_date) {
        where.issue_date = { [Op.gte]: req.query.from_date };
      } else if (req.query.to_date) {
        where.issue_date = { [Op.lte]: req.query.to_date };
      }

      const keyword = typeof req.query.keyword === "string" ? req.query.keyword.trim() : "";
      if (keyword) {
        where[Op.or] = [
          { issue_number: { [Op.iLike]: `%${keyword}%` } },
          { project_ref: { [Op.iLike]: `%${keyword}%` } },
          { notes: { [Op.iLike]: `%${keyword}%` } },
        ];
      }

      const { rows, count: totalItems } = await WmsStockIssue.findAndCountAll({
        where,
        include: [
          { model: WmsWarehouse, as: "warehouse", attributes: ["id", "code", "name"] },
          { model: Employee, as: "employee", attributes: ["id", "full_name", "code"], required: false },
          { model: Department, as: "department", attributes: ["id", "name"], required: false },
          { model: JournalEntry, as: "journalEntry", attributes: ["id", "posting_number", "status"], required: false },
          { model: User, as: "creator", attributes: ["id", "name"], required: false },
        ],
        limit,
        offset,
        order: [["id", "DESC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock issues fetched successfully", rows, {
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

  async getIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const issue = await loadFullIssue(id);
      if (!issue) {
        throw new AppError("إذن الصرف غير موجود", 404);
      }
      await assertWarehouseAccess(issue.warehouse_id, req);

      const movements = await WmsStockMovement.findAll({
        where: { reference_type: "stock_issue", reference_id: issue.id },
        include: [
          { model: WmsProduct, as: "product", attributes: ["id", "sku", "name"] },
          { model: WmsLocation, as: "location", attributes: ["id", "code", "name"] },
        ],
        order: [["id", "ASC"]],
      });

      res.status(200).json(
        formatResponse(200, "Stock issue fetched successfully", {
          ...issue.toJSON(),
          movements,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async createDraftIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const warehouseId = parsePositiveInt(req.body.warehouse_id, "warehouse_id");
      const warehouse = await assertWarehouseAccess(warehouseId, req);

      if (req.body.employee_id) {
        const emp = await Employee.findByPk(req.body.employee_id);
        if (!emp) throw new AppError("الموظف المحدد غير موجود", 400);
      }
      if (req.body.department_id) {
        const dept = await Department.findByPk(req.body.department_id);
        if (!dept) throw new AppError("القسم المحدد غير موجود", 400);
      }

      const createdId = await sequelize.transaction(async (transaction) => {
        const { prepared, totalCost } = await prepareIssueLines(
          warehouseId,
          req.body.items,
          transaction
        );

        const issueNumber = await wmsDocumentNumberService.nextNumber(
          "ISS",
          req.body.issue_date,
          transaction
        );

        const issue = await WmsStockIssue.create(
          {
            issue_number: issueNumber,
            company_id: warehouse.company_id ?? null,
            warehouse_id: warehouseId,
            issue_date: req.body.issue_date,
            issue_purpose: req.body.issue_purpose || "internal_consumption",
            employee_id: req.body.employee_id ? Number(req.body.employee_id) : null,
            department_id: req.body.department_id ? Number(req.body.department_id) : null,
            project_ref: normalizeNullableString(req.body.project_ref),
            status: "draft",
            total_cost: totalCost,
            notes: normalizeNullableString(req.body.notes),
            created_by: (req as any).user?.id ?? null,
          },
          { transaction }
        );

        await WmsStockIssueItem.bulkCreate(
          prepared.map((line) => ({ stock_issue_id: issue.id, ...line })),
          { transaction }
        );

        await auditFromRequest(req, {
          action: "CREATE",
          entityType: "WmsStockIssue",
          entityId: issue.id,
          newValues: toAuditSnapshot({ issue_number: issueNumber, warehouse_id: warehouseId, total_cost: totalCost }),
        });

        return issue.id;
      });

      const full = await loadFullIssue(createdId);
      res.status(201).json(formatResponse(201, "Draft stock issue created", full));
    } catch (err) {
      next(err);
    }
  }

  async updateDraftIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      await sequelize.transaction(async (transaction) => {
        const issue = await WmsStockIssue.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!issue) throw new AppError("إذن الصرف غير موجود", 404);
        await assertWarehouseAccess(issue.warehouse_id, req, transaction);
        if (issue.status !== "draft") {
          throw new AppError("لا يمكن تعديل إذن صرف مؤكد أو معكوس", 409);
        }

        const nextWarehouseId = req.body.warehouse_id
          ? parsePositiveInt(req.body.warehouse_id, "warehouse_id")
          : issue.warehouse_id;
        const warehouse = await assertWarehouseAccess(nextWarehouseId, req, transaction);

        if (req.body.items) {
          const { prepared, totalCost } = await prepareIssueLines(
            nextWarehouseId,
            req.body.items,
            transaction
          );
          await WmsStockIssueItem.destroy({ where: { stock_issue_id: issue.id }, transaction });
          await WmsStockIssueItem.bulkCreate(
            prepared.map((line) => ({ stock_issue_id: issue.id, ...line })),
            { transaction }
          );
          await issue.update({ total_cost: totalCost }, { transaction });
        }

        await issue.update(
          {
            warehouse_id: nextWarehouseId,
            company_id: warehouse.company_id ?? issue.company_id,
            issue_date: req.body.issue_date ?? issue.issue_date,
            issue_purpose: req.body.issue_purpose ?? issue.issue_purpose,
            employee_id: req.body.employee_id !== undefined ? req.body.employee_id : issue.employee_id,
            department_id: req.body.department_id !== undefined ? req.body.department_id : issue.department_id,
            project_ref:
              req.body.project_ref !== undefined
                ? normalizeNullableString(req.body.project_ref)
                : issue.project_ref,
            notes: req.body.notes !== undefined ? normalizeNullableString(req.body.notes) : issue.notes,
          },
          { transaction }
        );
      });

      const full = await loadFullIssue(id);
      res.status(200).json(formatResponse(200, "Draft stock issue updated", full));
    } catch (err) {
      next(err);
    }
  }

  async deleteDraftIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const issue = await WmsStockIssue.findOne({ where: { id, is_deleted: false } });
      if (!issue) throw new AppError("إذن الصرف غير موجود", 404);
      await assertWarehouseAccess(issue.warehouse_id, req);
      if (issue.status !== "draft") {
        throw new AppError("لا يمكن حذف إذن صرف بعد تأكيده", 409);
      }

      await issue.update({ is_deleted: true });
      await auditFromRequest(req, {
        action: "DELETE",
        entityType: "WmsStockIssue",
        entityId: issue.id,
        oldValues: toAuditSnapshot(issue),
      });

      res.status(200).json(formatResponse(200, "Draft stock issue deleted", { id }));
    } catch (err) {
      next(err);
    }
  }

  async submitIssueForApproval(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const issue = await WmsStockIssue.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!issue) throw new AppError("إذن الصرف غير موجود", 404);
        await assertWarehouseAccess(issue.warehouse_id, req, transaction);

        if (issue.status !== "draft") {
          throw new AppError("لا يمكن تقديم إذن الصرف بعد تقديمه أو تأكيده مسبقاً", 409);
        }

        await issue.update(
          {
            status: "pending_approval",
            submitted_by: userId,
            submitted_at: new Date(),
          },
          { transaction }
        );

        await auditFromRequest(req, {
          action: "UPDATE",
          entityType: "WmsStockIssue",
          entityId: issue.id,
          oldValues: toAuditSnapshot({ status: "draft" }),
          newValues: toAuditSnapshot({ status: "pending_approval" }),
        });
      });

      const full = await loadFullIssue(id);
      res.status(200).json(formatResponse(200, "Stock issue submitted for approval", full));
    } catch (err) {
      next(err);
    }
  }

  async approveIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const issue = await WmsStockIssue.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!issue) throw new AppError("إذن الصرف غير موجود", 404);
        await assertWarehouseAccess(issue.warehouse_id, req, transaction);

        if (!["draft", "pending_approval"].includes(issue.status)) {
          throw new AppError("تم اعتماد أو معالجة إذن الصرف مسبقاً", 409);
        }

        const settings = await wmsAccountingService.resolveEffectiveSettings(
          issue.company_id,
          transaction
        );
        if (settings.require_issue_approval && issue.status === "draft") {
          throw new AppError("إعدادات المخازن تتطلب تقديم إذن الصرف للاعتماد أولاً قبل اعتماده", 400);
        }

        await executeIssueConfirmation(issue, userId, req, transaction, { setApproved: true });
      });

      const full = await loadFullIssue(id);
      res.status(200).json(formatResponse(200, "Stock issue approved and confirmed", full));
    } catch (err) {
      next(err);
    }
  }

  async rejectIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;
      const rejectionReason = normalizeNullableString(req.body?.rejection_reason);

      await sequelize.transaction(async (transaction) => {
        const issue = await WmsStockIssue.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!issue) throw new AppError("إذن الصرف غير موجود", 404);
        await assertWarehouseAccess(issue.warehouse_id, req, transaction);

        if (!["draft", "pending_approval"].includes(issue.status)) {
          throw new AppError("لا يمكن رفض إذن صرف مؤكد أو معكوس", 409);
        }

        const prevStatus = issue.status;
        await issue.update(
          {
            status: "rejected",
            rejected_by: userId,
            rejected_at: new Date(),
            rejection_reason: rejectionReason,
          },
          { transaction }
        );

        await auditFromRequest(req, {
          action: "REJECT",
          entityType: "WmsStockIssue",
          entityId: issue.id,
          oldValues: toAuditSnapshot({ status: prevStatus }),
          newValues: toAuditSnapshot({ status: "rejected", rejection_reason: rejectionReason }),
        });
      });

      const full = await loadFullIssue(id);
      res.status(200).json(formatResponse(200, "Stock issue rejected", full));
    } catch (err) {
      next(err);
    }
  }

  async confirmIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const issue = await WmsStockIssue.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!issue) throw new AppError("إذن الصرف غير موجود", 404);
        await assertWarehouseAccess(issue.warehouse_id, req, transaction);

        if (!["draft", "pending_approval"].includes(issue.status)) {
          throw new AppError("تم تأكيد إذن الصرف مسبقاً ولا يمكن تأكيده مرتين", 409);
        }

        const settings = await wmsAccountingService.resolveEffectiveSettings(
          issue.company_id,
          transaction
        );
        if (settings.require_issue_approval) {
          const wmsCtx = getWmsContext(req);
          if (!wmsCtx.permissions.has("approve:stockIssues")) {
            throw new AppError(
              "إعدادات المخازن تتطلب اعتماد أذون الصرف من مستخدم لديه صلاحية approve:stockIssues قبل خصم المخزون",
              403
            );
          }
          if (issue.status === "draft") {
            throw new AppError("إعدادات المخازن تتطلب تقديم إذن الصرف للاعتماد أولاً", 400);
          }
        }

        await executeIssueConfirmation(issue, userId, req, transaction, {
          setApproved: settings.require_issue_approval,
        });
      });

      const full = await loadFullIssue(id);
      res.status(200).json(formatResponse(200, "Stock issue confirmed successfully", full));
    } catch (err) {
      next(err);
    }
  }

  async reverseIssue(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = parsePositiveInt(req.params.id, "id");
      const reason = String(req.body.reversal_reason || "").trim();
      const userId = (req as any).user?.id ?? null;

      await sequelize.transaction(async (transaction) => {
        const issue = await WmsStockIssue.findOne({
          where: { id, is_deleted: false },
          lock: Transaction.LOCK.UPDATE,
          transaction,
        });
        if (!issue) throw new AppError("إذن الصرف غير موجود", 404);
        await assertWarehouseAccess(issue.warehouse_id, req, transaction);

        if (issue.status !== "confirmed") {
          throw new AppError(
            issue.status === "reversed"
              ? "تم عكس إذن الصرف مسبقاً"
              : "لا يمكن عكس إذن صرف غير مؤكد",
            409
          );
        }

        const items = await WmsStockIssueItem.findAll({
          where: { stock_issue_id: issue.id },
          order: [["id", "ASC"]],
          transaction,
        });

        for (const item of items) {
          if (Number(item.returned_base_qty || 0) > 0) {
            throw new AppError(
              "لا يمكن عكس إذن الصرف لوجود مرتجعات مرتبطة به مسبقاً",
              409
            );
          }
        }

        const revJe = await wmsAccountingService.reverseDocumentPosting(
          "WmsStockIssue",
          issue.id,
          reason,
          userId,
          issue.issue_date,
          issue.company_id,
          transaction
        );

        await wmsLedgerService.lockSlots(
          items.map((item) => ({
            warehouse_id: issue.warehouse_id,
            location_id: item.location_id,
            product_id: item.product_id,
          })),
          transaction
        );

        const origMovements = await WmsStockMovement.findAll({
          where: { reference_type: "stock_issue", reference_id: issue.id, movement_type: "issue" },
          transaction,
        });
        const movByLineId = new Map<number, WmsStockMovement>();
        for (const m of origMovements) {
          if (m.reference_line_id) movByLineId.set(m.reference_line_id, m);
        }

        for (const item of items) {
          const origMov = movByLineId.get(item.id);
          await wmsLedgerService.postInboundReceipt({
            warehouseId: issue.warehouse_id,
            locationId: item.location_id,
            productId: item.product_id,
            inputUnitId: item.input_unit_id,
            inputQty: Number(item.input_qty),
            conversionFactor: Number(item.conversion_factor),
            baseQty: Number(item.base_qty),
            totalLineCost: Number(item.line_total),
            movementType: "issue_reversal",
            postingDate: toCairoDateString(new Date()),
            referenceType: "stock_issue",
            referenceId: issue.id,
            referenceLineId: item.id,
            reversalOfMovementId: origMov?.id ?? null,
            idempotencyKey: `ISS-REV-${issue.id}-LINE-${item.id}`,
            userId,
            notes: `عكس إذن صرف #${issue.issue_number}: ${reason}`,
            transaction,
          });
        }

        await issue.update(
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
          entityType: "WmsStockIssue",
          entityId: issue.id,
          oldValues: toAuditSnapshot({ status: "confirmed" }),
          newValues: toAuditSnapshot({ status: "reversed", reversal_reason: reason }),
        });
      });

      const full = await loadFullIssue(id);
      res.status(200).json(formatResponse(200, "Stock issue reversed successfully", full));
    } catch (err) {
      next(err);
    }
  }
}

export const wmsStockIssuesController = new WmsStockIssuesController();
