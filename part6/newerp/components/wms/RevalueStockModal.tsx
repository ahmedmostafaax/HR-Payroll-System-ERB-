"use client";

import { useState } from "react";
import { Loader2, RefreshCw, X } from "lucide-react";
import { wmsStockService } from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

interface RevalueTarget {
  warehouse_id: number;
  warehouse_name: string;
  product_id: number;
  product_name: string;
  product_sku?: string;
  current_qty: number;
  current_unit_cost: number;
}

interface RevalueStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  locale: string;
  target: RevalueTarget | null;
}

export function RevalueStockModal({
  isOpen,
  onClose,
  onSuccess,
  locale,
  target,
}: RevalueStockModalProps) {
  if (!isOpen || !target) return null;

  return (
    <RevalueStockModalContent
      key={`${target.warehouse_id}-${target.product_id}-${target.current_unit_cost}`}
      onClose={onClose}
      onSuccess={onSuccess}
      locale={locale}
      target={target}
    />
  );
}

function RevalueStockModalContent({
  onClose,
  onSuccess,
  locale,
  target,
}: {
  onClose: () => void;
  onSuccess: () => void;
  locale: string;
  target: RevalueTarget;
}) {
  const isAr = locale === "ar";
  const [newUnitCost, setNewUnitCost] = useState(() =>
    String(Number(target.current_unit_cost || 0))
  );
  const [effectiveDate, setEffectiveDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const qty = Number(target.current_qty || 0);
  const oldUnitCost = Number(target.current_unit_cost || 0);
  const parsedNewCost = Number(newUnitCost);
  const validNewCost = Number.isFinite(parsedNewCost) && parsedNewCost >= 0 ? parsedNewCost : 0;

  const oldTotalValue = qty * oldUnitCost;
  const newTotalValue = qty * validNewCost;
  const valueDiff = newTotalValue - oldTotalValue;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qty <= 0) {
      notify.error(isAr ? "لا يمكن إعادة التقييم لكمية صفرية" : "Cannot revalue zero stock");
      return;
    }
    if (!Number.isFinite(parsedNewCost) || parsedNewCost < 0) {
      notify.error(isAr ? "أدخل تكلفة وحدة صحيحة" : "Enter a valid new unit cost");
      return;
    }
    if (reason.trim().length < 2) {
      notify.error(isAr ? "أدخل سبب إعادة التقييم" : "Enter a revaluation reason");
      return;
    }

    setSubmitting(true);
    try {
      await wmsStockService.revalue({
        warehouse_id: target.warehouse_id,
        product_id: target.product_id,
        new_unit_cost: parsedNewCost,
        effective_date: effectiveDate,
        reason: reason.trim(),
      });
      notify.success(isAr ? "تمت إعادة تقييم تكلفة المخزون بنجاح" : "Stock cost revalued successfully");
      onSuccess();
      onClose();
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل إعادة التقييم" : "Revaluation failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        dir={isAr ? "rtl" : "ltr"}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <RefreshCw className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "إعادة تقييم التكلفة الحالية للمخزون" : "Revalue Current Stock Cost"}
              </h3>
              <p className="text-xs text-slate-500">
                {target.product_sku ? `${target.product_sku} — ` : ""}
                {target.product_name} ({target.warehouse_name})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <div className="text-slate-500">{isAr ? "الكمية المتبقية" : "Remaining Qty"}</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {qty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{isAr ? "التكلفة الحالية" : "Current Cost"}</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {oldUnitCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{isAr ? "القيمة الحالية" : "Current Value"}</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                {oldTotalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {isAr ? "التكلفة الجديدة للوحدة *" : "New Unit Cost *"}
              </label>
              <input
                type="number"
                step="0.0001"
                min="0"
                required
                value={newUnitCost}
                onChange={(e) => setNewUnitCost(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {isAr ? "تاريخ السريان *" : "Effective Date *"}
              </label>
              <input
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
            <div>
              <span className="text-slate-500">{isAr ? "القيمة الجديدة:" : "New Value:"} </span>
              <span className="font-mono font-bold text-slate-900">
                {newTotalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
            <div>
              <span className="text-slate-500">{isAr ? "فرق التقييم:" : "Difference:"} </span>
              <span
                className={`font-mono font-bold ${
                  valueDiff > 0 ? "text-emerald-600" : valueDiff < 0 ? "text-rose-600" : "text-slate-600"
                }`}
              >
                {valueDiff > 0 ? "+" : ""}
                {valueDiff.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "سبب إعادة التقييم *" : "Revaluation Reason *"}
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isAr
                  ? "مثال: تعديل سعر التكلفة بناءً على جرد أو تحديث مورد..."
                  : "Reason for manual cost revaluation..."
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
            />
          </div>

          <p className="text-[11px] text-slate-500">
            {isAr
              ? "ملاحظة: لا يتم تعديل أذون الاستلام أو الحركات التاريخية؛ يتم إنشاء حدث إعادة تقييم مستقل وقيد محاسبي تلقائي."
              : "Note: Historical GRNs and movements remain untouched. An immutable revaluation event and balanced journal entry are created."}
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={submitting || qty <= 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isAr ? "اعتماد إعادة التقييم" : "Apply Revaluation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
