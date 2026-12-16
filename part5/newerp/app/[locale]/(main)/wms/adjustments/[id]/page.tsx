"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Pencil, Plus, RotateCcw, Send, Trash2, XCircle } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { JournalEntryLinkBadge } from "@/components/wms/JournalEntryLinkBadge";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import {
  wmsAdjustmentService,
  wmsProductService,
  wmsSettingsService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsStockAdjustment,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
  type WmsWarehouseLocation,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

interface EditableAdjLine {
  key: string;
  product_id: number | "";
  location_id: number | "";
  input_unit_id: number | "";
  direction: "in" | "out";
  input_qty: string;
  unit_cost: string;
  notes: string;
}

function makeEmptyAdjLine(defaultLocationId?: number | null): EditableAdjLine {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    product_id: "",
    location_id: defaultLocationId ?? "",
    input_unit_id: "",
    direction: "in",
    input_qty: "1",
    unit_cost: "0",
    notes: "",
  };
}

export default function WmsAdjustmentDetailsPage() {
  const params = useParams();
  const locale = (params?.locale as string) || "ar";
  const adjId = params?.id as string;
  const isAr = locale === "ar";

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);
  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:stockAdjustments");
  const canApprove = canWithWmsAccess(user, wmsAccess, "approve:stockAdjustments");
  const canReverse = canWithWmsAccess(user, wmsAccess, "reverse:wmsDocuments");

  const [adj, setAdj] = useState<WmsStockAdjustment | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [requireAdjApproval, setRequireAdjApproval] = useState(true);
  const [reverseReason, setReverseReason] = useState("");
  const [showReverseModal, setShowReverseModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [showRejectModal, setShowRejectModal] = useState(false);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);

  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [adjustmentDate, setAdjustmentDate] = useState("");
  const [adjustmentType, setAdjustmentType] = useState<WmsStockAdjustment["adjustment_type"]>("positive");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<EditableAdjLine[]>([]);

  const hydrateEdit = useCallback((doc: WmsStockAdjustment) => {
    setWarehouseId(doc.warehouse_id);
    setAdjustmentDate(doc.adjustment_date);
    setAdjustmentType(doc.adjustment_type);
    setReason(doc.reason || "");
    setNotes(doc.notes || "");
    setLines(
      (doc.items || []).map((item, idx) => ({
        key: `${item.id || idx}-${Date.now()}`,
        product_id: item.product_id,
        location_id: item.location_id ?? "",
        input_unit_id: item.input_unit_id,
        direction: item.direction,
        input_qty: String(item.input_qty),
        unit_cost: String(item.unit_cost || 0),
        notes: item.notes || "",
      }))
    );
  }, []);

  const loadAdjustment = useCallback(async () => {
    if (!adjId) return;
    setLoading(true);
    try {
      const doc = await wmsAdjustmentService.getById(adjId);
      setAdj(doc);
      hydrateEdit(doc);
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Failed to load adjustment"));
    } finally {
      setLoading(false);
    }
  }, [adjId, hydrateEdit]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadAdjustment();
    });
    return () => {
      active = false;
    };
  }, [loadAdjustment]);

  useEffect(() => {
    wmsSettingsService
      .get()
      .then((res) => setRequireAdjApproval(Boolean(res.settings?.require_adjustment_approval)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!canManage) return;
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
    ])
      .then(([whRes, prodRes, unitRes, convRes]) => {
        setWarehouses((whRes.data || []).filter((w) => w.is_active !== false));
        setProducts((prodRes.data || []).filter((p) => p.is_active !== false));
        setUnits(unitRes.data || []);
        setConversions(convRes.data || []);
      })
      .catch(() => {});
  }, [canManage]);

  const selectedWarehouse = useMemo(
    () => warehouses.find((w) => w.id === Number(warehouseId)),
    [warehouses, warehouseId]
  );

  const warehouseLocations: WmsWarehouseLocation[] = useMemo(
    () => (selectedWarehouse?.locations || []).filter((l) => l.is_active !== false),
    [selectedWarehouse]
  );

  const defaultLocationId = useMemo(
    () => warehouseLocations.find((l) => l.is_default)?.id ?? warehouseLocations[0]?.id ?? null,
    [warehouseLocations]
  );

  const handleSaveEdit = async () => {
    if (!adj || !warehouseId) return;
    if (reason.trim().length < 2) {
      notify.error(isAr ? "يرجى إدخال سبب التسوية" : "Adjustment reason is required");
      return;
    }
    const validLines = lines.filter((l) => l.product_id && l.input_unit_id && Number(l.input_qty) > 0);
    if (validLines.length === 0) {
      notify.error(isAr ? "أضف بنداً صالحاً واحداً على الأقل" : "Add at least one valid item line");
      return;
    }
    setBusy(true);
    try {
      const updated = await wmsAdjustmentService.update(adj.id, {
        warehouse_id: Number(warehouseId),
        adjustment_date: adjustmentDate,
        adjustment_type: adjustmentType,
        reason: reason.trim(),
        notes: notes.trim() || null,
        items: validLines.map((l) => ({
          product_id: Number(l.product_id),
          location_id: l.location_id ? Number(l.location_id) : defaultLocationId,
          input_unit_id: Number(l.input_unit_id),
          direction: l.direction,
          input_qty: Number(l.input_qty),
          ...(l.direction === "in" ? { unit_cost: Number(l.unit_cost || 0) } : {}),
          notes: l.notes.trim() || null,
        })),
      });
      setAdj(updated);
      hydrateEdit(updated);
      setIsEditing(false);
      notify.success(isAr ? "تم حفظ تعديلات المسودة" : "Draft updated");
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل تحديث المسودة" : "Update failed"));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري التحميل..." : "Loading..."}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  if (!adj) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {isAr ? "التسوية غير موجودة" : "Adjustment not found"}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-6">
        <PageHeader
          title={`${isAr ? "تسوية مخزنية" : "Stock Adjustment"} — ${adj.adjustment_number}`}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التسويات المخزنية" : "Adjustments", href: `/${locale}/wms/adjustments` },
            { label: adj.adjustment_number },
          ]}
        />

        <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${locale}/wms/adjustments`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            <span>{isAr ? "العودة للتسويات" : "Back to Adjustments"}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {(() => {
              const statusMeta: Record<string, { label: string; cls: string }> = {
                draft: { label: isAr ? "مسودة" : "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" },
                pending_approval: { label: isAr ? "بانتظار الاعتماد" : "Pending Approval", cls: "bg-amber-50 text-amber-800 border-amber-200" },
                confirmed: { label: isAr ? "مؤكد" : "Confirmed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
                rejected: { label: isAr ? "مرفوض" : "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
                reversed: { label: isAr ? "معكوس" : "Reversed", cls: "bg-rose-50 text-rose-700 border-rose-200" },
              };
              const m = statusMeta[adj.status] || statusMeta.draft;
              return (
                <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${m.cls}`}>
                  {m.label}
                </span>
              );
            })()}

            {adj.status === "draft" && canManage && !isEditing && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                {isAr ? "تعديل المسودة" : "Edit Draft"}
              </button>
            )}

            {adj.status === "draft" && canManage && isEditing && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isAr ? "حفظ التعديلات" : "Save Changes"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    hydrateEdit(adj);
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {isAr ? "إلغاء التعديل" : "Cancel"}
                </button>
              </>
            )}

            {adj.status === "draft" && canManage && !isEditing && requireAdjApproval && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const upd = await wmsAdjustmentService.submit(adj.id);
                    setAdj(upd);
                    notify.success(isAr ? "تم تقديم التسوية للاعتماد" : "Submitted for approval");
                  } catch (err) {
                    notify.error(getApiErrorMessage(err, "Failed"));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Send className="h-3.5 w-3.5" />
                {isAr ? "تقديم للاعتماد" : "Submit for Approval"}
              </button>
            )}

            {adj.status === "draft" && !isEditing && !requireAdjApproval && (canManage || canApprove) && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const upd = await wmsAdjustmentService.confirm(adj.id);
                    setAdj(upd);
                    notify.success(isAr ? "تم تأكيد وترحيل التسوية المخزنية" : "Adjustment confirmed & posted");
                  } catch (err) {
                    notify.error(getApiErrorMessage(err, "Confirmation failed"));
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isAr ? "تأكيد وترحيل" : "Confirm & Post"}
              </button>
            )}

            {adj.status === "pending_approval" && canApprove && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const upd = await wmsAdjustmentService.approve(adj.id);
                      setAdj(upd);
                      notify.success(isAr ? "تم اعتماد وترحيل التسوية المخزنية" : "Adjustment approved & posted");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Approval failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isAr ? "اعتماد وترحيل" : "Approve & Post"}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowRejectModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  {isAr ? "رفض" : "Reject"}
                </button>
              </>
            )}

            {adj.status === "confirmed" && canReverse && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowReverseModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isAr ? "عكس التسوية" : "Reverse"}
              </button>
            )}
          </div>
        </div>

        {(adj.journal_entry_id || adj.reversal_journal_entry_id) && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3">
            <span className="text-xs font-semibold text-slate-600">{isAr ? "القيود:" : "Journals:"}</span>
            <JournalEntryLinkBadge journalEntry={adj.journalEntry} journalEntryId={adj.journal_entry_id} locale={locale} />
            <JournalEntryLinkBadge
              journalEntry={adj.reversalJournalEntry}
              journalEntryId={adj.reversal_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "عكس:" : "Reversal:"}
              variant="reversal"
            />
          </div>
        )}

        {isEditing ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المخزن *" : "Warehouse *"}
                </label>
                <SearchableSelect
                  options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                  value={warehouseId}
                  onChange={(v) => setWarehouseId(v ? Number(v) : "")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "التاريخ *" : "Date *"}
                </label>
                <input
                  type="date"
                  value={adjustmentDate}
                  onChange={(e) => setAdjustmentDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "نوع التسوية" : "Adjustment Type"}
                </label>
                <SearchableSelect
                  searchable={false}
                  options={[
                    { value: "positive", label: isAr ? "تسوية بالزيادة" : "Positive" },
                    { value: "negative", label: isAr ? "تسوية بالعجز" : "Negative" },
                    { value: "damage", label: isAr ? "تلف" : "Damage" },
                    { value: "shrinkage", label: isAr ? "فاقد" : "Shrinkage" },
                    { value: "opening_balance", label: isAr ? "رصيد افتتاحي" : "Opening Balance" },
                    { value: "physical_count", label: isAr ? "فروقات جرد" : "Physical Count" },
                  ]}
                  value={adjustmentType}
                  onChange={(v) =>
                    setAdjustmentType(String(v) as WmsStockAdjustment["adjustment_type"])
                  }
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "السبب *" : "Reason *"}
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{isAr ? "تعديل بنود التسوية" : "Edit Adjustment Items"}</h3>
                <button
                  type="button"
                  onClick={() => setLines([...lines, makeEmptyAdjLine(defaultLocationId)])}
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isAr ? "إضافة بند" : "Add Line"}
                </button>
              </div>

              <div className="space-y-2.5">
                {lines.map((line) => {
                  const prod = products.find((p) => p.id === Number(line.product_id));
                  const allowedUnits = prod
                    ? units.filter((u) => {
                        if (u.id === prod.base_unit_id) return true;
                        return conversions.some(
                          (c) =>
                            c.is_active !== false &&
                            (c.product_id == null || c.product_id === prod.id) &&
                            (c.from_unit_id === u.id || c.to_unit_id === u.id)
                        );
                      })
                    : units;

                  return (
                    <div
                      key={line.key}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-12 items-end"
                    >
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">{isAr ? "الصنف" : "Product"}</label>
                        <SearchableSelect
                          options={products.map((p) => ({ value: p.id, label: `${p.sku} — ${isAr ? p.name : p.name_en || p.name}` }))}
                          value={line.product_id}
                          onChange={(v) => {
                            const nextProd = products.find((p) => p.id === Number(v));
                            setLines(
                              lines.map((item) =>
                                item.key === line.key
                                  ? {
                                      ...item,
                                      product_id: v ? Number(v) : "",
                                      input_unit_id: nextProd?.base_unit_id ?? item.input_unit_id,
                                    }
                                  : item
                              )
                            );
                          }}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">{isAr ? "الموقع" : "Location"}</label>
                        <SearchableSelect
                          options={warehouseLocations.map((l) => ({
                            value: l.id,
                            label: `${l.code} — ${l.name}`,
                          }))}
                          value={line.location_id}
                          onChange={(v) =>
                            setLines(
                              lines.map((item) =>
                                item.key === line.key
                                  ? { ...item, location_id: v ? Number(v) : "" }
                                  : item
                              )
                            )
                          }
                          menuMinWidth={200}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">{isAr ? "الاتجاه" : "Dir"}</label>
                        <SearchableSelect
                          searchable={false}
                          options={[
                            { value: "in", label: isAr ? "زيادة (+)" : "In (+)" },
                            { value: "out", label: isAr ? "عجز (-)" : "Out (-)" },
                          ]}
                          value={line.direction}
                          onChange={(v) =>
                            setLines(
                              lines.map((item) =>
                                item.key === line.key
                                  ? { ...item, direction: v === "out" ? "out" : "in" }
                                  : item
                              )
                            )
                          }
                          menuMinWidth={140}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">{isAr ? "الوحدة" : "Unit"}</label>
                        <SearchableSelect
                          options={allowedUnits.map((u) => ({
                            value: u.id,
                            label: u.code,
                          }))}
                          value={line.input_unit_id}
                          onChange={(v) =>
                            setLines(
                              lines.map((item) =>
                                item.key === line.key
                                  ? { ...item, input_unit_id: v ? Number(v) : "" }
                                  : item
                              )
                            )
                          }
                          allowClear
                          clearLabel="—"
                          placeholder="—"
                          menuMinWidth={160}
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">{isAr ? "الكمية" : "Qty"}</label>
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={line.input_qty}
                          onChange={(e) =>
                            setLines(lines.map((item) => (item.key === line.key ? { ...item, input_qty: e.target.value } : item)))
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">{isAr ? "التكلفة" : "Cost"}</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          disabled={line.direction === "out"}
                          value={line.direction === "out" ? "" : line.unit_cost}
                          onChange={(e) =>
                            setLines(lines.map((item) => (item.key === line.key ? { ...item, unit_cost: e.target.value } : item)))
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs disabled:bg-slate-100"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setLines(lines.filter((item) => item.key !== line.key))}
                            className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
        <>
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4 text-xs">
          <div>
            <div className="text-slate-400">{isAr ? "المخزن" : "Warehouse"}</div>
            <div className="mt-1 font-semibold text-slate-900">{adj.warehouse?.name}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "النوع" : "Type"}</div>
            <div className="mt-1 font-semibold text-slate-900">{adj.adjustment_type}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "التاريخ" : "Date"}</div>
            <div className="mt-1 font-mono font-semibold text-slate-900">{adj.adjustment_date}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "القيمة" : "Value"}</div>
            <div className="mt-1 font-mono text-sm font-bold text-indigo-700">{Number(adj.total_value || 0).toFixed(2)}</div>
          </div>
          <div className="sm:col-span-4 border-t border-slate-100 pt-3">
            <div className="text-slate-400">{isAr ? "السبب" : "Reason"}</div>
            <div className="mt-1 text-slate-800">{adj.reason}</div>
          </div>
          {adj.status === "rejected" && (
            <div className="sm:col-span-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-rose-800">
              <span className="font-semibold">{isAr ? "سبب الرفض:" : "Rejection Reason:"}</span>{" "}
              {adj.rejection_reason || (isAr ? "غير محدد" : "Not specified")}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">{isAr ? "بنود التسوية" : "Adjustment Items"}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الصنف" : "Product"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الموقع" : "Location"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الاتجاه" : "Dir"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "تكلفة الوحدة" : "Unit Cost"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الإجمالي" : "Line Total"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(adj.items || []).map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-slate-900">{item.product?.name}</span>
                      <div className="font-mono text-[11px] text-slate-400">{item.product?.sku}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{item.location?.code}</td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.direction === "in" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                        {item.direction === "in" ? "+" : "-"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs font-bold">
                      {Number(item.input_qty)} {item.inputUnit?.code}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs">{Number(item.base_unit_cost || 0).toFixed(4)}</td>
                    <td className="px-3 py-2.5 font-mono text-xs font-bold text-indigo-700">{Number(item.line_total || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
        )}

        {showRejectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" dir={isAr ? "rtl" : "ltr"}>
              <h3 className="mb-3 text-base font-bold text-slate-900">{isAr ? "رفض التسوية المخزنية" : "Reject Stock Adjustment"}</h3>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={isAr ? "سبب الرفض (اختياري)..." : "Rejection reason (optional)..."}
                className="mb-4 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectionReason("");
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const upd = await wmsAdjustmentService.reject(
                        adj.id,
                        rejectionReason.trim() || undefined
                      );
                      setAdj(upd);
                      setShowRejectModal(false);
                      setRejectionReason("");
                      notify.success(isAr ? "تم رفض التسوية" : "Adjustment rejected");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Reject failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  {isAr ? "تأكيد الرفض" : "Confirm Reject"}
                </button>
              </div>
            </div>
          </div>
        )}

        {showReverseModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl" dir={isAr ? "rtl" : "ltr"}>
              <h3 className="mb-3 text-base font-bold text-slate-900">{isAr ? "عكس التسوية المخزنية" : "Reverse Adjustment"}</h3>
              <textarea
                rows={3}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder={isAr ? "سبب العكس..." : "Reversal reason..."}
                className="mb-4 w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowReverseModal(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={busy || reverseReason.trim().length < 2}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const rev = await wmsAdjustmentService.reverse(adj.id, reverseReason.trim());
                      setAdj(rev);
                      setShowReverseModal(false);
                      notify.success(isAr ? "تم عكس التسوية" : "Adjustment reversed");
                    } catch (err) {
                      notify.error(getApiErrorMessage(err, "Failed"));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
                >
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
