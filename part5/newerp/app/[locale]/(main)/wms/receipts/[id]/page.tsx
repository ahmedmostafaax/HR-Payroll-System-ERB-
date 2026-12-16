"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { DocumentActionBar } from "@/components/wms/DocumentActionBar";
import { JournalEntryLinkBadge } from "@/components/wms/JournalEntryLinkBadge";
import {
  DocumentLinesEditor,
  createEmptyDocumentLine,
  type DocumentLineInput,
} from "@/components/wms/DocumentLinesEditor";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import {
  wmsProductService,
  wmsReceiptService,
  wmsSupplierService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsGoodsReceipt,
  type WmsWarehouseLocation,
  type WmsProduct,
  type WmsSupplier,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

export default function WmsGoodsReceiptDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const receiptId = params?.id as string;
  const isAr = locale === "ar";

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManageReceipts = canWithWmsAccess(user, wmsAccess, "manage:stockReceipts");
  const canReverseDocs = canWithWmsAccess(user, wmsAccess, "reverse:wmsDocuments");

  const [receipt, setReceipt] = useState<WmsGoodsReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Edit master data
  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [suppliers, setSuppliers] = useState<WmsSupplier[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);

  // Edit state
  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [receiptDate, setReceiptDate] = useState("");
  const [accountingMode, setAccountingMode] = useState<"grni" | "ap">("grni");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [purchaseOrderRef, setPurchaseOrderRef] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DocumentLineInput[]>([]);

  const hydrateEditForm = (doc: WmsGoodsReceipt) => {
    setWarehouseId(doc.warehouse_id);
    setSupplierId(doc.supplier_id ?? "");
    setReceiptDate(doc.receipt_date);
    setAccountingMode(doc.accounting_mode);
    setSupplierInvoiceNumber(doc.supplier_invoice_number || "");
    setPurchaseOrderRef(doc.purchase_order_ref || "");
    setNotes(doc.notes || "");
    setLines(
      (doc.items || []).map((item, idx) => ({
        key: `${item.id || idx}-${Date.now()}`,
        product_id: item.product_id,
        location_id: item.location_id ?? "",
        input_unit_id: item.input_unit_id,
        input_qty: String(item.input_qty),
        unit_cost: String(item.unit_cost),
        notes: item.notes || "",
      }))
    );
  };

  const loadReceipt = useCallback(async () => {
    if (!receiptId) return;
    setLoading(true);
    try {
      const doc = await wmsReceiptService.getById(receiptId);
      setReceipt(doc);
      hydrateEditForm(doc);
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "تعذر تحميل إذن الاستلام" : "Failed to load receipt"));
    } finally {
      setLoading(false);
    }
  }, [receiptId, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadReceipt();
    });
    return () => {
      active = false;
    };
  }, [loadReceipt]);

  useEffect(() => {
    if (!canManageReceipts) return;
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsSupplierService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
    ])
      .then(([whRes, supRes, prodRes, unitRes, convRes]) => {
        setWarehouses((whRes.data || []).filter((w) => w.is_active !== false));
        setSuppliers((supRes.data || []).filter((s) => s.is_active !== false));
        setProducts((prodRes.data || []).filter((p) => p.is_active !== false));
        setUnits(unitRes.data || []);
        setConversions(convRes.data || []);
      })
      .catch(() => {});
  }, [canManageReceipts]);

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
    if (!receipt) return;
    if (!warehouseId) {
      notify.error(isAr ? "يرجى اختيار المخزن" : "Select warehouse");
      return;
    }
    setBusy(true);
    try {
      const updated = await wmsReceiptService.update(receipt.id, {
        warehouse_id: Number(warehouseId),
        supplier_id: supplierId ? Number(supplierId) : null,
        receipt_date: receiptDate,
        accounting_mode: accountingMode,
        supplier_invoice_number: supplierInvoiceNumber.trim() || null,
        purchase_order_ref: purchaseOrderRef.trim() || null,
        notes: notes.trim() || null,
        items: lines.map((l) => ({
          product_id: Number(l.product_id),
          location_id: l.location_id ? Number(l.location_id) : defaultLocationId,
          input_unit_id: Number(l.input_unit_id),
          input_qty: Number(l.input_qty),
          unit_cost: Number(l.unit_cost),
          notes: l.notes.trim() || null,
        })),
      });
      setReceipt(updated);
      hydrateEditForm(updated);
      setIsEditing(false);
      notify.success(isAr ? "تم تحديث المسودة بنجاح" : "Draft updated");
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل تعديل المسودة" : "Failed to update draft"));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!receipt) return;
    setBusy(true);
    try {
      const confirmed = await wmsReceiptService.confirm(receipt.id);
      setReceipt(confirmed);
      notify.success(isAr ? "تم تأكيد إذن الاستلام وترحيل المخزون والقيد" : "Receipt confirmed and posted");
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل تأكيد الإذن" : "Confirm failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleReverse = async (reason: string) => {
    if (!receipt) return;
    setBusy(true);
    try {
      const reversed = await wmsReceiptService.reverse(receipt.id, reason);
      setReceipt(reversed);
      notify.success(isAr ? "تم عكس إذن الاستلام بنجاح" : "Receipt reversed");
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل عكس الإذن" : "Reversal failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!receipt) return;
    setBusy(true);
    try {
      await wmsReceiptService.delete(receipt.id);
      notify.success(isAr ? "تم حذف المسودة" : "Draft deleted");
      router.push(`/${locale}/wms/receipts`);
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل حذف المسودة" : "Delete failed"));
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري تحميل بيانات الإذن..." : "Loading receipt..."}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  if (!receipt) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {isAr ? "إذن الاستلام غير موجود" : "Goods receipt not found"}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-6">
        <PageHeader
          title={`${isAr ? "إذن استلام بضاعة" : "Goods Receipt"} — ${receipt.grn_number}`}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "أذون الاستلام" : "Goods Receipts", href: `/${locale}/wms/receipts` },
            { label: receipt.grn_number },
          ]}
        />

        <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/${locale}/wms/receipts`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            <span>{isAr ? "العودة لأذون الاستلام" : "Back to Goods Receipts"}</span>
          </Link>
          <DocumentActionBar
            status={receipt.status}
            locale={locale}
            canEdit={canManageReceipts}
            canConfirm={canManageReceipts}
            canReverse={canReverseDocs}
            canDelete={canManageReceipts}
            isEditing={isEditing}
            busy={busy}
            onToggleEdit={() => {
              if (isEditing) {
                hydrateEditForm(receipt);
                setIsEditing(false);
              } else {
                setIsEditing(true);
              }
            }}
            onSaveEdit={handleSaveEdit}
            onConfirm={handleConfirm}
            onReverse={handleReverse}
            onDelete={handleDelete}
          />
        </div>

        {/* Linked Accounting Badges */}
        {(receipt.journal_entry_id || receipt.reversal_journal_entry_id) && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3">
            <span className="text-xs font-semibold text-slate-600">
              {isAr ? "القيود المحاسبية المرتبطة:" : "Accounting Entries:"}
            </span>
            <JournalEntryLinkBadge
              journalEntry={receipt.journalEntry}
              journalEntryId={receipt.journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "قيد الترحيل:" : "Posting JE:"}
            />
            <JournalEntryLinkBadge
              journalEntry={receipt.reversalJournalEntry}
              journalEntryId={receipt.reversal_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "قيد العكس:" : "Reversal JE:"}
              variant="reversal"
            />
          </div>
        )}

        {receipt.status === "reversed" && receipt.reversal_reason && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-xs text-rose-800">
            <span className="font-bold">{isAr ? "سبب العكس:" : "Reversal Reason:"} </span>
            {receipt.reversal_reason}
          </div>
        )}

        {/* Header Info / Edit Form */}
        {isEditing ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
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
                  {isAr ? "المورد" : "Supplier"}
                </label>
                <SearchableSelect
                  options={suppliers.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
                  value={supplierId}
                  onChange={(v) => setSupplierId(v ? Number(v) : "")}
                  allowClear
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "تاريخ الاستلام *" : "Receipt Date *"}
                </label>
                <input
                  type="date"
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "التوجيه المحاسبي" : "Accounting Mode"}
                </label>
                <SearchableSelect
                  searchable={false}
                  options={[
                    { value: "grni", label: "GRNI (2102)" },
                    { value: "ap", label: "Supplier AP (2101)" },
                  ]}
                  value={accountingMode}
                  onChange={(v) => setAccountingMode(v === "ap" ? "ap" : "grni")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "فاتورة المورد" : "Supplier Invoice"}
                </label>
                <input
                  type="text"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "مرجع أمر الشراء" : "PO Reference"}
                </label>
                <input
                  type="text"
                  value={purchaseOrderRef}
                  onChange={(e) => setPurchaseOrderRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "ملاحظات" : "Notes"}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <DocumentLinesEditor
              lines={lines.length ? lines : [createEmptyDocumentLine(defaultLocationId)]}
              onChange={setLines}
              products={products}
              locations={warehouseLocations}
              units={units}
              conversions={conversions}
              locale={locale}
              defaultLocationId={defaultLocationId}
            />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <div>
                <div className="text-slate-400">{isAr ? "المخزن" : "Warehouse"}</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {receipt.warehouse?.code} — {receipt.warehouse?.name}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "المورد" : "Supplier"}</div>
                <div className="mt-1 font-semibold text-slate-900">
                  {receipt.supplier ? `${receipt.supplier.code} — ${receipt.supplier.name}` : "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "تاريخ الاستلام" : "Receipt Date"}</div>
                <div className="mt-1 font-mono font-semibold text-slate-900">{receipt.receipt_date}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "إجمالي التكلفة" : "Total Cost"}</div>
                <div className="mt-1 font-mono text-sm font-bold text-indigo-700">
                  {Number(receipt.total_cost || 0).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "التوجيه المحاسبي" : "Account Mode"}</div>
                <div className="mt-1 font-mono font-semibold text-slate-800">
                  {receipt.accounting_mode === "ap" ? "Supplier Payable (2101)" : "GRNI (2102)"}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "فاتورة المورد" : "Supplier Invoice"}</div>
                <div className="mt-1 font-mono text-slate-700">{receipt.supplier_invoice_number || "—"}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "مرجع أمر الشراء" : "PO Ref"}</div>
                <div className="mt-1 font-mono text-slate-700">{receipt.purchase_order_ref || "—"}</div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "أنشئ بواسطة" : "Created By"}</div>
                <div className="mt-1 text-slate-700">{receipt.creator?.name || "—"}</div>
              </div>
              {receipt.notes && (
                <div className="sm:col-span-2 lg:col-span-4 border-t border-slate-100 pt-3">
                  <div className="text-slate-400">{isAr ? "ملاحظات" : "Notes"}</div>
                  <div className="mt-1 text-slate-700">{receipt.notes}</div>
                </div>
              )}
            </div>

            {/* Receipt Items Table */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                {isAr ? "الأصناف المستلمة" : "Received Items"}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الصنف" : "Product"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الموقع" : "Location"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الكمية المدخلة" : "Input Qty"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الكمية بالأساس" : "Base Qty"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "تكلفة الوحدة" : "Unit Cost"}</th>
                      <th className="px-3 py-2.5 text-start">{isAr ? "الإجمالي" : "Line Total"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(receipt.items || []).map((item, idx) => (
                      <tr key={item.id || idx}>
                        <td className="px-3 py-2.5">
                          <Link
                            href={`/${locale}/wms/stock/${item.product_id}`}
                            className="font-semibold text-indigo-600 hover:underline"
                          >
                            {item.product?.name || `#${item.product_id}`}
                          </Link>
                          <div className="font-mono text-[11px] text-slate-400">{item.product?.sku}</div>
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-700">
                          {item.location ? `${item.location.code} — ${item.location.name}` : "—"}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-800">
                          {Number(item.input_qty).toLocaleString(undefined, { maximumFractionDigits: 4 })}{" "}
                          <span className="font-sans text-[11px] text-slate-400">
                            {item.inputUnit?.code || ""}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-900">
                          {Number(item.base_qty || item.input_qty).toLocaleString(undefined, {
                            maximumFractionDigits: 4,
                          })}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                          {Number(item.unit_cost).toFixed(4)}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold text-indigo-700">
                          {Number(item.line_total || 0).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Linked Ledger Movements */}
            {receipt.movements && receipt.movements.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  {isAr ? "حركات المخزون الناتجة" : "Generated Stock Movements"}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5 text-start">{isAr ? "رقم الحركة" : "Movement #"}</th>
                        <th className="px-3 py-2.5 text-start">{isAr ? "النوع" : "Type"}</th>
                        <th className="px-3 py-2.5 text-start">{isAr ? "التاريخ" : "Date"}</th>
                        <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                        <th className="px-3 py-2.5 text-start">{isAr ? "متوسط التكلفة بعد" : "Avg Cost After"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {receipt.movements.map((m) => (
                        <tr key={m.id}>
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                            {m.movement_number}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-700">{m.movement_type}</td>
                          <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{m.posting_date}</td>
                          <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-900">
                            {Number(m.signed_qty_base) > 0 ? "+" : ""}
                            {Number(m.signed_qty_base).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-indigo-700">
                            {Number(m.balance_after_avg_cost).toFixed(4)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </WmsRoleGuard>
  );
}
