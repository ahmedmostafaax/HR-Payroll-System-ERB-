"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, PackageCheck, RotateCcw, Send, XCircle } from "lucide-react";
import { PageHeader } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { JournalEntryLinkBadge } from "@/components/wms/JournalEntryLinkBadge";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { wmsTransferService, type WmsStockTransfer } from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

export default function WmsTransferDetailsPage() {
  const params = useParams();
  const locale = (params?.locale as string) || "ar";
  const transferId = params?.id as string;
  const isAr = locale === "ar";

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);
  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:stockTransfers");
  const canReverse = canWithWmsAccess(user, wmsAccess, "reverse:wmsDocuments");

  const [transfer, setTransfer] = useState<WmsStockTransfer | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [receiveInputs, setReceiveInputs] = useState<Record<number, { good: string; damaged: string }>>({});
  const [reverseReason, setReverseReason] = useState("");
  const [showReverseModal, setShowReverseModal] = useState(false);

  const loadTransfer = useCallback(async () => {
    if (!transferId) return;
    setLoading(true);
    try {
      const doc = await wmsTransferService.getById(transferId);
      setTransfer(doc);
      const init: Record<number, { good: string; damaged: string }> = {};
      for (const it of doc.items || []) {
        if (!it.id) continue;
        const rem = Math.max(
          0,
          Number(it.dispatched_input_qty || 0) -
            Number(it.received_input_qty || 0) -
            Number(it.damaged_input_qty || 0)
        );
        init[it.id] = { good: String(rem), damaged: "0" };
      }
      setReceiveInputs(init);
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "تعذر تحميل التحويل" : "Failed to load transfer"));
    } finally {
      setLoading(false);
    }
  }, [transferId, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadTransfer();
    });
    return () => {
      active = false;
    };
  }, [loadTransfer]);

  if (loading) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري التحميل..." : "Loading transfer..."}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  if (!transfer) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {isAr ? "مستند التحويل غير موجود" : "Transfer not found"}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  const canReceiveNow = ["dispatched", "in_transit", "partially_received"].includes(transfer.status);
  const canReverseNow = ["dispatched", "in_transit", "partially_received", "received"].includes(transfer.status);

  const handleDispatch = async () => {
    setBusy(true);
    try {
      const updated = await wmsTransferService.dispatch(transfer.id);
      setTransfer(updated);
      await loadTransfer();
      notify.success(isAr ? "تم إرسال التحويل ووضع الكميات قيد النقل" : "Transfer dispatched (In Transit)");
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Dispatch failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleReceive = async () => {
    setBusy(true);
    try {
      const items = (transfer.items || [])
        .filter((it) => it.id && receiveInputs[it.id])
        .map((it) => ({
          transfer_item_id: it.id!,
          received_input_qty: Number(receiveInputs[it.id!].good || 0),
          damaged_input_qty: Number(receiveInputs[it.id!].damaged || 0),
        }))
        .filter((it) => it.received_input_qty + it.damaged_input_qty > 0);

      if (items.length === 0) {
        notify.error(isAr ? "أدخل كمية مستلمة واحدة على الأقل" : "Enter at least one received quantity");
        setBusy(false);
        return;
      }

      await wmsTransferService.receive(transfer.id, { items });
      notify.success(isAr ? "تم استلام التحويل وتحديث المخزون والتكلفة" : "Transfer receipt recorded");
      await loadTransfer();
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Receipt failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-6">
        <PageHeader
          title={`${isAr ? "تحويل مخزني" : "Stock Transfer"} — ${transfer.transfer_number}`}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التحويلات" : "Transfers", href: `/${locale}/wms/transfers` },
            { label: transfer.transfer_number },
          ]}
        />

        <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${locale}/wms/transfers`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            <span>{isAr ? "العودة للتحويلات" : "Back to Transfers"}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {transfer.status}
            </span>

            {transfer.status === "draft" && canManage && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDispatch}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {isAr ? "إرسال البضاعة (بدء النقل)" : "Dispatch Transfer"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const upd = await wmsTransferService.cancel(transfer.id);
                      setTransfer(upd);
                      notify.success(isAr ? "تم إلغاء المسودة" : "Cancelled");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Cancel failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
              </>
            )}

            {canReceiveNow && canManage && (
              <button
                type="button"
                disabled={busy}
                onClick={handleReceive}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PackageCheck className="h-3.5 w-3.5" />}
                {isAr ? "تأكيد استلام الكميات المدخلة" : "Receive Dispatched Qty"}
              </button>
            )}

            {canReverseNow && canReverse && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowReverseModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isAr ? "عكس التحويل" : "Reverse"}
              </button>
            )}
          </div>
        </div>

        {(transfer.dispatch_journal_entry_id || transfer.receipt_journal_entry_id || transfer.reversal_journal_entry_id) && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3">
            <span className="text-xs font-semibold text-slate-600">{isAr ? "القيود:" : "Journals:"}</span>
            <JournalEntryLinkBadge
              journalEntry={transfer.dispatchJournalEntry}
              journalEntryId={transfer.dispatch_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "إرسال (1302):" : "Dispatch:"}
            />
            <JournalEntryLinkBadge
              journalEntry={transfer.receiptJournalEntry}
              journalEntryId={transfer.receipt_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "استلام:" : "Receipt:"}
            />
            <JournalEntryLinkBadge
              journalEntry={transfer.reversalJournalEntry}
              journalEntryId={transfer.reversal_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "عكس:" : "Reversal:"}
              variant="reversal"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4 text-xs">
          <div>
            <div className="text-slate-400">{isAr ? "المخزن المصدر" : "Source Warehouse"}</div>
            <div className="mt-1 font-semibold text-slate-900">{transfer.sourceWarehouse?.name}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "المخزن الوجهة" : "Destination Warehouse"}</div>
            <div className="mt-1 font-semibold text-indigo-700">{transfer.destinationWarehouse?.name}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "التاريخ" : "Date"}</div>
            <div className="mt-1 font-mono font-semibold text-slate-900">{transfer.transfer_date}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "إجمالي التكلفة" : "Dispatched Value"}</div>
            <div className="mt-1 font-mono text-sm font-bold text-slate-900">
              {Number(transfer.total_cost || 0).toFixed(2)}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">{isAr ? "تفاصيل أصناف التحويل" : "Transfer Line Items"}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الصنف" : "Product"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "من موقع ← إلى موقع" : "From -> To Loc"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "مطلوب / مرسل" : "Req / Dispatched"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "مستلم / تالف" : "Received / Damaged"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "التكلفة المرسلة" : "Unit Cost"}</th>
                  {canReceiveNow && canManage && (
                    <>
                      <th className="px-3 py-2.5 text-start w-28">{isAr ? "استلام سليم" : "Receive Qty"}</th>
                      <th className="px-3 py-2.5 text-start w-28">{isAr ? "تالف / مفقود" : "Damaged Qty"}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(transfer.items || []).map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-slate-900">{item.product?.name}</span>
                      <div className="font-mono text-[11px] text-slate-400">{item.product?.sku}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">
                      {item.sourceLocation?.code} ← <span className="font-semibold text-indigo-700">{item.destinationLocation?.code}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-800">
                      {Number(item.requested_input_qty)} / {Number(item.dispatched_input_qty || 0)}{" "}
                      <span className="font-sans text-[11px] text-slate-400">{item.inputUnit?.code}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs">
                      <span className="text-emerald-700 font-semibold">{Number(item.received_input_qty || 0)}</span> /{" "}
                      <span className="text-rose-600">{Number(item.damaged_input_qty || 0)}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                      {Number(item.dispatched_base_unit_cost || 0).toFixed(4)}
                    </td>
                    {canReceiveNow && canManage && item.id && (
                      <>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={receiveInputs[item.id]?.good ?? "0"}
                            onChange={(e) =>
                              setReceiveInputs((prev) => ({
                                ...prev,
                                [item.id!]: { ...prev[item.id!], good: e.target.value },
                              }))
                            }
                            className="w-24 rounded-xl border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={receiveInputs[item.id]?.damaged ?? "0"}
                            onChange={(e) =>
                              setReceiveInputs((prev) => ({
                                ...prev,
                                [item.id!]: { ...prev[item.id!], damaged: e.target.value },
                              }))
                            }
                            className="w-24 rounded-xl border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                          />
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showReverseModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" dir={isAr ? "rtl" : "ltr"}>
              <h3 className="mb-3 text-base font-bold text-slate-900">{isAr ? "عكس التحويل المخزني" : "Reverse Transfer"}</h3>
              <textarea
                rows={3}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder={isAr ? "سبب عكس التحويل..." : "Reversal reason..."}
                className="mb-4 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReverseModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={busy || reverseReason.trim().length < 2}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const rev = await wmsTransferService.reverse(transfer.id, reverseReason.trim());
                      setTransfer(rev);
                      setShowReverseModal(false);
                      notify.success(isAr ? "تم عكس التحويل" : "Transfer reversed");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Reverse failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isAr ? "تأكيد العكس" : "Reverse"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </WmsRoleGuard>
  );
}
