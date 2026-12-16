import { Transaction } from "sequelize";
import Account from "../../../database/Models/Account";
import JournalEntry from "../../../database/Models/journal_entries";
import WmsSettings from "../../../database/Models/wms/wmsSettings.model";
import WmsProduct from "../../../database/Models/wms/wmsProduct.model";
import WmsProductCategory from "../../../database/Models/wms/wmsProductCategory.model";
import WmsSupplier from "../../../database/Models/wms/wmsSupplier.model";
import WmsWarehouse from "../../../database/Models/wms/wmsWarehouse.model";
import WmsGoodsReceipt from "../../../database/Models/wms/wmsGoodsReceipt.model";
import WmsGoodsReceiptItem from "../../../database/Models/wms/wmsGoodsReceiptItem.model";
import WmsCostRevaluation from "../../../database/Models/wms/wmsCostRevaluation.model";
import WmsStockIssue from "../../../database/Models/wms/wmsStockIssue.model";
import WmsStockIssueItem from "../../../database/Models/wms/wmsStockIssueItem.model";
import WmsStockTransfer from "../../../database/Models/wms/wmsStockTransfer.model";
import WmsStockTransferItem from "../../../database/Models/wms/wmsStockTransferItem.model";
import WmsStockAdjustment from "../../../database/Models/wms/wmsStockAdjustment.model";
import WmsStockAdjustmentItem from "../../../database/Models/wms/wmsStockAdjustmentItem.model";
import WmsStockReturn from "../../../database/Models/wms/wmsStockReturn.model";
import WmsStockReturnItem from "../../../database/Models/wms/wmsStockReturnItem.model";
import { AppError } from "../../utils/appError";
import { assertPeriodOpenForDate } from "../../utils/periodGuard";
import { AccountingPostingEngine } from "../posting/postingEngine.service";
import { PostingLineInput } from "../posting/postingValidator.service";
import { ensureWmsGlAccounts } from "./wmsGlAccounts.service";
import { toCairoDateString } from "../../modules/wms/wmsDateHelpers";

function round2(val: number): number {
  return Math.round((Number(val) || 0) * 100) / 100;
}

function getDefaultCurrency(): string {
  return process.env.DEFAULT_CURRENCY?.trim() || "EGP";
}

export class WmsAccountingService {
  async resolveEffectiveSettings(
    companyId: number | null | undefined,
    transaction?: Transaction
  ): Promise<WmsSettings> {
    let settings =
      companyId !== null && companyId !== undefined
        ? await WmsSettings.findOne({ where: { company_id: companyId }, transaction })
        : null;

    if (!settings) {
      settings = await WmsSettings.findOne({ where: { company_id: null }, transaction });
    }
    if (!settings) {
      settings = await WmsSettings.create({ company_id: null }, { transaction });
    }
    return settings;
  }

  private async resolveInventoryAccountCode(
    productId: number,
    settings: WmsSettings,
    transaction?: Transaction
  ): Promise<string> {
    const product = await WmsProduct.findByPk(productId, {
      include: [{ model: WmsProductCategory, as: "category", required: false }],
      transaction,
    });
    const catInvId = (product as any)?.category?.inventory_account_id;
    if (catInvId) {
      const acc = await Account.findOne({
        where: { id: catInvId, is_deleted: false, is_posting: true },
        transaction,
      });
      if (acc) return acc.code;
    }
    return settings.inventory_account_code || "1301";
  }

  async postGrnEntry(
    grn: WmsGoodsReceipt,
    items: WmsGoodsReceiptItem[],
    userId: number | null,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    const settings = await this.resolveEffectiveSettings(grn.company_id, transaction);
    if (!settings.auto_post_gl) return null;

    const totalCost = round2(Number(grn.total_cost));
    if (totalCost <= 0) return null;

    await ensureWmsGlAccounts(transaction);
    await assertPeriodOpenForDate(grn.receipt_date);

    // Aggregate Debit lines by Inventory Account (supports category overrides cleanly)
    const debitByAccountCode = new Map<string, number>();
    for (const item of items) {
      const lineTotal = round2(Number(item.line_total));
      if (lineTotal <= 0) continue;
      const invCode = await this.resolveInventoryAccountCode(item.product_id, settings, transaction);
      debitByAccountCode.set(invCode, round2((debitByAccountCode.get(invCode) ?? 0) + lineTotal));
    }

    if (debitByAccountCode.size === 0) return null;

    // Resolve Credit offset account: GRNI (2102) or Supplier AP (supplier.payable_account_id or 2101)
    let creditAccountCode = settings.grni_account_code || "2102";
    if (grn.accounting_mode === "ap") {
      creditAccountCode = settings.ap_account_code || "2101";
      if (grn.supplier_id) {
        const supplier = await WmsSupplier.findByPk(grn.supplier_id, { transaction });
        if (supplier?.payable_account_id) {
          const supAcc = await Account.findOne({
            where: { id: supplier.payable_account_id, is_deleted: false, is_posting: true },
            transaction,
          });
          if (supAcc) creditAccountCode = supAcc.code;
        }
      }
    }

    const lines: PostingLineInput[] = [];
    let debitSum = 0;
    for (const [code, amount] of debitByAccountCode.entries()) {
      if (amount <= 0) continue;
      debitSum = round2(debitSum + amount);
      lines.push({
        account_code: code,
        debit: amount,
        credit: 0,
        description: `استلام مخزني إذن #${grn.grn_number}`,
      });
    }

    lines.push({
      account_code: creditAccountCode,
      debit: 0,
      credit: debitSum,
      description:
        grn.accounting_mode === "ap"
          ? `استحقاق مورد - إذن استلام #${grn.grn_number}`
          : `بضائع مستلمة غير مفوترة - إذن #${grn.grn_number}`,
    });

    return AccountingPostingEngine.post(
      {
        document_type: "WMS_GRN",
        reference_type: "WmsGoodsReceipt",
        reference_id: grn.id,
        posting_date: grn.receipt_date,
        description: `قيد استلام مخزني رقم ${grn.grn_number}`,
        lines,
        created_by: userId,
        posted_by: userId,
        currency: getDefaultCurrency(),
        company_id: grn.company_id ?? null,
      },
      transaction
    );
  }

  async postRevaluationEntry(
    revaluation: WmsCostRevaluation,
    warehouse: WmsWarehouse,
    product: WmsProduct,
    userId: number | null,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    const settings = await this.resolveEffectiveSettings(warehouse.company_id, transaction);
    if (!settings.auto_post_gl) return null;

    const diff = round2(Number(revaluation.value_difference));
    if (Math.abs(diff) < 0.01) return null;

    await ensureWmsGlAccounts(transaction);
    await assertPeriodOpenForDate(revaluation.effective_date);

    const invCode = await this.resolveInventoryAccountCode(product.id, settings, transaction);
    const category = product.category_id
      ? await WmsProductCategory.findByPk(product.category_id, { transaction })
      : null;

    let offsetAccountCode =
      diff > 0
        ? settings.adjustment_gain_account_code || "42001"
        : settings.adjustment_loss_account_code || "54002";

    if (category?.adjustment_account_id) {
      const catAdjAcc = await Account.findOne({
        where: { id: category.adjustment_account_id, is_deleted: false, is_posting: true },
        transaction,
      });
      if (catAdjAcc) offsetAccountCode = catAdjAcc.code;
    }

    const absAmount = round2(Math.abs(diff));
    const lines: PostingLineInput[] =
      diff > 0
        ? [
            {
              account_code: invCode,
              debit: absAmount,
              credit: 0,
              description: `إعادة تقييم مخزون (+) ${product.sku} - ${revaluation.revaluation_number}`,
            },
            {
              account_code: offsetAccountCode,
              debit: 0,
              credit: absAmount,
              description: `فروق إعادة تقييم مخزون (+) - ${revaluation.reason}`,
            },
          ]
        : [
            {
              account_code: offsetAccountCode,
              debit: absAmount,
              credit: 0,
              description: `فروق إعادة تقييم مخزون (-) - ${revaluation.reason}`,
            },
            {
              account_code: invCode,
              debit: 0,
              credit: absAmount,
              description: `إعادة تقييم مخزون (-) ${product.sku} - ${revaluation.revaluation_number}`,
            },
          ];

    return AccountingPostingEngine.post(
      {
        document_type: "WMS_REVALUATION",
        reference_type: "WmsCostRevaluation",
        reference_id: revaluation.id,
        posting_date: revaluation.effective_date,
        description: `إعادة تقييم تكلفة المخزون (${revaluation.revaluation_number}) - ${product.name}`,
        lines,
        created_by: userId,
        posted_by: userId,
        currency: getDefaultCurrency(),
        company_id: warehouse.company_id ?? null,
      },
      transaction
    );
  }

  async reverseDocumentPosting(
    referenceType: string,
    referenceId: number,
    reason: string,
    userId: number | null,
    originalDocDate: string | Date,
    companyId: number | null | undefined,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    // Dual Period Guard runs unconditionally before checking GL presence so closed periods cannot be bypassed in stock-only mode
    await assertPeriodOpenForDate(originalDocDate);
    await assertPeriodOpenForDate(toCairoDateString(new Date()));

    const existingPosted = await JournalEntry.findOne({
      where: {
        reference_type: referenceType,
        reference_id: referenceId,
        status: "posted",
        is_deleted: false,
      },
      transaction,
    });

    if (!existingPosted) {
      // Document was posted in stock-only mode (auto_post_gl=false or zero total cost)
      return null;
    }

    const revEntry = await AccountingPostingEngine.reverse(
      referenceType,
      referenceId,
      reason,
      userId,
      transaction
    );

    if (companyId && !revEntry.company_id) {
      await revEntry.update({ company_id: companyId }, { transaction });
    }

    return revEntry;
  }

  async reverseByJournalEntryId(
    journalEntryId: number | null | undefined,
    reason: string,
    userId: number | null,
    originalDocDate: string | Date,
    companyId: number | null | undefined,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    if (!journalEntryId) {
      await assertPeriodOpenForDate(originalDocDate);
      await assertPeriodOpenForDate(toCairoDateString(new Date()));
      return null;
    }
    const je = await JournalEntry.findOne({
      where: { id: journalEntryId, status: "posted", is_deleted: false },
      transaction,
    });
    if (!je || !je.reference_type || !je.reference_id) {
      await assertPeriodOpenForDate(originalDocDate);
      await assertPeriodOpenForDate(toCairoDateString(new Date()));
      return null;
    }

    // Validate the original Journal Entry's own posting_date + today's reversal date
    await assertPeriodOpenForDate(je.posting_date);
    await assertPeriodOpenForDate(toCairoDateString(new Date()));

    const revEntry = await AccountingPostingEngine.reverse(
      je.reference_type,
      je.reference_id,
      reason,
      userId,
      transaction
    );

    if (companyId && !revEntry.company_id) {
      await revEntry.update({ company_id: companyId }, { transaction });
    }

    return revEntry;
  }

  private async resolveCogsOrLossAccountCode(
    productId: number,
    isScrapOrLoss: boolean,
    settings: WmsSettings,
    transaction?: Transaction
  ): Promise<string> {
    const product = await WmsProduct.findByPk(productId, {
      include: [{ model: WmsProductCategory, as: "category", required: false }],
      transaction,
    });
    const cat = (product as any)?.category;
    const fieldId = isScrapOrLoss ? cat?.adjustment_account_id : cat?.cogs_account_id;
    if (fieldId) {
      const acc = await Account.findOne({
        where: { id: fieldId, is_deleted: false, is_posting: true },
        transaction,
      });
      if (acc) return acc.code;
    }
    return isScrapOrLoss
      ? settings.adjustment_loss_account_code || "54002"
      : settings.cogs_account_code || "54001";
  }

  async postIssueEntry(
    issue: WmsStockIssue,
    items: WmsStockIssueItem[],
    userId: number | null,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    const settings = await this.resolveEffectiveSettings(issue.company_id, transaction);
    if (!settings.auto_post_gl) return null;

    const totalCost = round2(Number(issue.total_cost));
    if (totalCost <= 0) return null;

    await ensureWmsGlAccounts(transaction);
    await assertPeriodOpenForDate(issue.issue_date);

    const isScrap = issue.issue_purpose === "scrap_damage";
    const debitByAccount = new Map<string, number>();
    const creditByAccount = new Map<string, number>();

    for (const item of items) {
      const lineTotal = round2(Number(item.line_total));
      if (lineTotal <= 0) continue;
      const expCode = await this.resolveCogsOrLossAccountCode(item.product_id, isScrap, settings, transaction);
      const invCode = await this.resolveInventoryAccountCode(item.product_id, settings, transaction);
      debitByAccount.set(expCode, round2((debitByAccount.get(expCode) ?? 0) + lineTotal));
      creditByAccount.set(invCode, round2((creditByAccount.get(invCode) ?? 0) + lineTotal));
    }

    const lines: PostingLineInput[] = [];
    for (const [code, amount] of debitByAccount.entries()) {
      if (amount > 0) {
        lines.push({
          account_code: code,
          debit: amount,
          credit: 0,
          employee_id: issue.employee_id ?? null,
          department_id: issue.department_id ?? null,
          description: `صرف مخزني (${issue.issue_purpose}) - إذن #${issue.issue_number}`,
        });
      }
    }
    for (const [code, amount] of creditByAccount.entries()) {
      if (amount > 0) {
        lines.push({
          account_code: code,
          debit: 0,
          credit: amount,
          employee_id: issue.employee_id ?? null,
          department_id: issue.department_id ?? null,
          description: `تخفيض مخزون - إذن صرف #${issue.issue_number}`,
        });
      }
    }
    if (lines.length === 0) return null;

    return AccountingPostingEngine.post(
      {
        document_type: "WMS_ISSUE",
        reference_type: "WmsStockIssue",
        reference_id: issue.id,
        posting_date: issue.issue_date,
        description: `قيد صرف مخزني رقم ${issue.issue_number}`,
        lines,
        created_by: userId,
        posted_by: userId,
        currency: getDefaultCurrency(),
        company_id: issue.company_id ?? null,
      },
      transaction
    );
  }

  async postTransferDispatchEntry(
    transfer: WmsStockTransfer,
    items: WmsStockTransferItem[],
    userId: number | null,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    if (transfer.is_same_warehouse) return null;
    const settings = await this.resolveEffectiveSettings(transfer.company_id, transaction);
    if (!settings.auto_post_gl) return null;

    const totalCost = round2(Number(transfer.total_cost));
    if (totalCost <= 0) return null;

    await ensureWmsGlAccounts(transaction);
    await assertPeriodOpenForDate(transfer.transfer_date);

    const transitCode = settings.in_transit_account_code || "1302";
    const creditByAccount = new Map<string, number>();
    let totalDebit = 0;

    for (const item of items) {
      const amt = round2(Number(item.dispatched_total_cost));
      if (amt <= 0) continue;
      const invCode = await this.resolveInventoryAccountCode(item.product_id, settings, transaction);
      creditByAccount.set(invCode, round2((creditByAccount.get(invCode) ?? 0) + amt));
      totalDebit = round2(totalDebit + amt);
    }
    if (totalDebit <= 0) return null;

    const lines: PostingLineInput[] = [
      {
        account_code: transitCode,
        debit: totalDebit,
        credit: 0,
        description: `بضائع في الطريق - تحويل #${transfer.transfer_number}`,
      },
    ];
    for (const [code, amount] of creditByAccount.entries()) {
      if (amount > 0) {
        lines.push({
          account_code: code,
          debit: 0,
          credit: amount,
          description: `صرف تحويل بين المخازن #${transfer.transfer_number}`,
        });
      }
    }

    return AccountingPostingEngine.post(
      {
        document_type: "WMS_TRANSFER_DISPATCH",
        reference_type: "WmsStockTransferDispatch",
        reference_id: transfer.id,
        posting_date: transfer.transfer_date,
        description: `قيد إرسال تحويل مخزني رقم ${transfer.transfer_number}`,
        lines,
        created_by: userId,
        posted_by: userId,
        currency: getDefaultCurrency(),
        company_id: transfer.company_id ?? null,
      },
      transaction
    );
  }

  async postTransferReceiptEntry(
    transfer: WmsStockTransfer,
    receiptItems: Array<{ product_id: number; good_total_cost: number; damaged_total_cost: number }>,
    uniqueRefId: number,
    postingDate: string,
    userId: number | null,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    const settings = await this.resolveEffectiveSettings(transfer.company_id, transaction);
    if (!settings.auto_post_gl) return null;

    const transitCode = settings.in_transit_account_code || "1302";
    const lossCode = settings.adjustment_loss_account_code || "54002";

    if (transfer.is_same_warehouse) {
      // Same-warehouse transfers without damage generate no GL impact;
      // damaged quantities write off inventory value (DR 54002 / CR 1301).
      const dmgCreditByInv = new Map<string, number>();
      let totalSameWhDamage = 0;

      for (const row of receiptItems) {
        const dmg = round2(row.damaged_total_cost);
        if (dmg > 0) {
          const invCode = await this.resolveInventoryAccountCode(row.product_id, settings, transaction);
          dmgCreditByInv.set(invCode, round2((dmgCreditByInv.get(invCode) ?? 0) + dmg));
          totalSameWhDamage = round2(totalSameWhDamage + dmg);
        }
      }

      if (totalSameWhDamage <= 0) return null;

      await ensureWmsGlAccounts(transaction);
      await assertPeriodOpenForDate(postingDate);

      const lines: PostingLineInput[] = [
        {
          account_code: lossCode,
          debit: totalSameWhDamage,
          credit: 0,
          description: `خسارة/تالف تحويل داخلي - تحويل #${transfer.transfer_number}`,
        },
      ];
      for (const [invCode, dmgAmt] of dmgCreditByInv.entries()) {
        if (dmgAmt > 0) {
          lines.push({
            account_code: invCode,
            debit: 0,
            credit: dmgAmt,
            description: `تخفيض مخزون للتالف أثناء النقل الداخلي - تحويل #${transfer.transfer_number}`,
          });
        }
      }

      return AccountingPostingEngine.post(
        {
          document_type: "WMS_TRANSFER_RECEIPT",
          reference_type: "WmsStockTransferReceipt",
          reference_id: uniqueRefId,
          posting_date: postingDate,
          description: `قيد خسارة تالف تحويل داخلي رقم ${transfer.transfer_number}`,
          lines,
          created_by: userId,
          posted_by: userId,
          currency: getDefaultCurrency(),
          company_id: transfer.company_id ?? null,
        },
        transaction
      );
    }

    await ensureWmsGlAccounts(transaction);
    await assertPeriodOpenForDate(postingDate);

    const debitInvByAcc = new Map<string, number>();
    let totalDamage = 0;
    let totalClearedTransit = 0;

    for (const row of receiptItems) {
      const good = round2(row.good_total_cost);
      const dmg = round2(row.damaged_total_cost);
      if (good > 0) {
        const invCode = await this.resolveInventoryAccountCode(row.product_id, settings, transaction);
        debitInvByAcc.set(invCode, round2((debitInvByAcc.get(invCode) ?? 0) + good));
        totalClearedTransit = round2(totalClearedTransit + good);
      }
      if (dmg > 0) {
        totalDamage = round2(totalDamage + dmg);
        totalClearedTransit = round2(totalClearedTransit + dmg);
      }
    }

    if (totalClearedTransit <= 0) return null;

    const lines: PostingLineInput[] = [];
    for (const [code, amt] of debitInvByAcc.entries()) {
      lines.push({
        account_code: code,
        debit: amt,
        credit: 0,
        description: `استلام تحويل مخزني #${transfer.transfer_number}`,
      });
    }
    if (totalDamage > 0) {
      lines.push({
        account_code: lossCode,
        debit: totalDamage,
        credit: 0,
        description: `تلفيات/فاقد أثناء النقل - تحويل #${transfer.transfer_number}`,
      });
    }
    lines.push({
      account_code: transitCode,
      debit: 0,
      credit: totalClearedTransit,
      description: `إقفال بضائع في الطريق - تحويل #${transfer.transfer_number}`,
    });

    return AccountingPostingEngine.post(
      {
        document_type: "WMS_TRANSFER_RECEIPT",
        reference_type: "WmsStockTransferReceipt",
        reference_id: uniqueRefId,
        posting_date: postingDate,
        description: `قيد استلام تحويل مخزني رقم ${transfer.transfer_number}`,
        lines,
        created_by: userId,
        posted_by: userId,
        currency: getDefaultCurrency(),
        company_id: transfer.company_id ?? null,
      },
      transaction
    );
  }

  async postAdjustmentEntry(
    adjustment: WmsStockAdjustment,
    items: WmsStockAdjustmentItem[],
    userId: number | null,
    transaction: Transaction
  ): Promise<JournalEntry | null> {
    const settings = await this.resolveEffectiveSettings(adjustment.company_id, transaction);
    if (!settings.auto_post_gl) return null;

    await ensureWmsGlAccounts(transaction);
    await assertPeriodOpenForDate(adjustment.adjustment_date);

    const isOpening = adjustment.adjustment_type === "opening_balance";
    const gainCode = isOpening
      ? settings.opening_balance_equity_code || "3201"
      : settings.adjustment_gain_account_code || "42001";
    const lossCode = settings.adjustment_loss_account_code || "54002";

    const debitAcc = new Map<string, number>();
    const creditAcc = new Map<string, number>();

    for (const item of items) {
      const amt = round2(Number(item.line_total));
      if (amt <= 0) continue;
      const invCode = await this.resolveInventoryAccountCode(item.product_id, settings, transaction);
      if (item.direction === "in") {
        debitAcc.set(invCode, round2((debitAcc.get(invCode) ?? 0) + amt));
        creditAcc.set(gainCode, round2((creditAcc.get(gainCode) ?? 0) + amt));
      } else {
        debitAcc.set(lossCode, round2((debitAcc.get(lossCode) ?? 0) + amt));
        creditAcc.set(invCode, round2((creditAcc.get(invCode) ?? 0) + amt));
      }
    }

    const lines: PostingLineInput[] = [];
    for (const [code, amt] of debitAcc.entries()) {
      if (amt > 0) {
        lines.push({
          account_code: code,
          debit: amt,
          credit: 0,
          description: `تسوية مخزنية (${adjustment.adjustment_type}) #${adjustment.adjustment_number}`,
        });
      }
    }
    for (const [code, amt] of creditAcc.entries()) {
      if (amt > 0) {
        lines.push({
          account_code: code,
          debit: 0,
          credit: amt,
          description: `تسوية مخزنية (${adjustment.adjustment_type}) #${adjustment.adjustment_number}`,
        });
      }
    }
    if (lines.length === 0) return null;

    return AccountingPostingEngine.post(
      {
        document_type: "WMS_ADJUSTMENT",
        reference_type: "WmsStockAdjustment",
        reference_id: adjustment.id,
        posting_date: adjustment.adjustment_date,
        description: `قيد تسوية مخزنية رقم ${adjustment.adjustment_number}`,
        lines,
        created_by: userId,
        posted_by: userId,
        currency: getDefaultCurrency(),
        company_id: adjustment.company_id ?? null,
      },
      transaction
    );
  }

  async postReturnEntry(
    stockReturn: WmsStockReturn,
    items: WmsStockReturnItem[],
    sourceIssuePurpose: string | null,
    userId: number | null,
    transaction: Transaction,
    issueDimensions?: { employee_id?: number | null; department_id?: number | null } | null
  ): Promise<JournalEntry | null> {
    const settings = await this.resolveEffectiveSettings(stockReturn.company_id, transaction);
    if (!settings.auto_post_gl) return null;

    const totalCost = round2(Number(stockReturn.total_cost));
    if (totalCost <= 0) return null;

    await ensureWmsGlAccounts(transaction);
    await assertPeriodOpenForDate(stockReturn.return_date);

    const lines: PostingLineInput[] = [];

    if (stockReturn.return_type === "purchase_return") {
      let debitCode = settings.grni_account_code || "2102";
      if (stockReturn.accounting_mode === "ap") {
        debitCode = settings.ap_account_code || "2101";
        if (stockReturn.supplier_id) {
          const sup = await WmsSupplier.findByPk(stockReturn.supplier_id, { transaction });
          if (sup?.payable_account_id) {
            const supAcc = await Account.findOne({
              where: { id: sup.payable_account_id, is_deleted: false, is_posting: true },
              transaction,
            });
            if (supAcc) debitCode = supAcc.code;
          }
        }
      }

      const creditByInv = new Map<string, number>();
      let debitSum = 0;
      for (const item of items) {
        const amt = round2(Number(item.line_total));
        if (amt <= 0) continue;
        const invCode = await this.resolveInventoryAccountCode(item.product_id, settings, transaction);
        creditByInv.set(invCode, round2((creditByInv.get(invCode) ?? 0) + amt));
        debitSum = round2(debitSum + amt);
      }
      if (debitSum <= 0) return null;

      lines.push({
        account_code: debitCode,
        debit: debitSum,
        credit: 0,
        description: `مرتجع مشتريات للمورد - #${stockReturn.return_number}`,
      });
      for (const [code, amt] of creditByInv.entries()) {
        lines.push({
          account_code: code,
          debit: 0,
          credit: amt,
          description: `تخفيض مخزون بمرتجع مشتريات #${stockReturn.return_number}`,
        });
      }
    } else {
      // issue_return: DR Inventory / CR COGS or Loss matching original issue purpose
      const isScrap = sourceIssuePurpose === "scrap_damage";
      const debitByInv = new Map<string, number>();
      const creditByExp = new Map<string, number>();

      for (const item of items) {
        const amt = round2(Number(item.line_total));
        if (amt <= 0) continue;
        const invCode = await this.resolveInventoryAccountCode(item.product_id, settings, transaction);
        const expCode = await this.resolveCogsOrLossAccountCode(item.product_id, isScrap, settings, transaction);
        debitByInv.set(invCode, round2((debitByInv.get(invCode) ?? 0) + amt));
        creditByExp.set(expCode, round2((creditByExp.get(expCode) ?? 0) + amt));
      }

      for (const [code, amt] of debitByInv.entries()) {
        lines.push({
          account_code: code,
          debit: amt,
          credit: 0,
          employee_id: issueDimensions?.employee_id ?? null,
          department_id: issueDimensions?.department_id ?? null,
          description: `مرتجع صرف للمخزن #${stockReturn.return_number}`,
        });
      }
      for (const [code, amt] of creditByExp.entries()) {
        lines.push({
          account_code: code,
          debit: 0,
          credit: amt,
          employee_id: issueDimensions?.employee_id ?? null,
          department_id: issueDimensions?.department_id ?? null,
          description: `رد تكلفة منصرف مخزني - #${stockReturn.return_number}`,
        });
      }
    }

    if (lines.length === 0) return null;

    return AccountingPostingEngine.post(
      {
        document_type: stockReturn.return_type === "purchase_return" ? "WMS_PURCHASE_RETURN" : "WMS_ISSUE_RETURN",
        reference_type: "WmsStockReturn",
        reference_id: stockReturn.id,
        posting_date: stockReturn.return_date,
        description:
          stockReturn.return_type === "purchase_return"
            ? `قيد مرتجع مشتريات رقم ${stockReturn.return_number}`
            : `قيد مرتجع صرف مخزني رقم ${stockReturn.return_number}`,
        lines,
        created_by: userId,
        posted_by: userId,
        currency: getDefaultCurrency(),
        company_id: stockReturn.company_id ?? null,
      },
      transaction
    );
  }
}

export const wmsAccountingService = new WmsAccountingService();
