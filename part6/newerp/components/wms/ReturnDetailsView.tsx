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
  wmsReturnService,
  wmsSupplierService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsStockReturn,
  type WmsSupplier,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
  type WmsWarehouseLocation,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

interface EditableReturnLine extends DocumentLineInput {
  source_grn_item_id?: number | null;
  source_issue_item_id?: number | null;
}

export function ReturnDetailsView({
  returnType,
  returnId,
}: {
  returnType: "purchase_return" | "issue_return";
  returnId: string;
}) {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";
  const isPurchase = returnType === "purchase_return";
  const basePath = isPurchase ? `/${locale}/wms/returns/purchase` : `/${locale}/wms/returns/issue`;

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);
  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:stockReturns");
  const canReverse = canWithWmsAccess(user, wmsAccess, "reverse:wmsDocuments");

  const [ret, setRet] = useState<WmsStockReturn | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [suppliers, setSuppliers] = useState<WmsSupplier[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);

  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [returnDate, setReturnDate] = useState("");
  const [accountingMode, setAccountingMode] = useState<"grni" | "ap">("grni");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<EditableReturnLine[]>([]);

  const hydrateEdit = useCallback((doc: WmsStockReturn) => {
    setWarehouseId(doc.warehouse_id);
    setSupplierId(doc.supplier_id ?? "");
    setReturnDate(doc.return_date);
    setAccountingMode(doc.accounting_mode || "grni");
    setReason(doc.reason || "");
    setNotes(doc.notes || "");
    setLines(
      (doc.items || []).map((item, i) => ({
        key: `${item.id || i}-${Date.now()}`,
        product_id: item.product_id,
        location_id: item.location_id ?? "",
        input_unit_id: item.input_unit_id,
        input_qty: String(item.input_qty),
        unit_cost: String(item.unit_cost || 0),
        notes: item.notes || "",
        source_grn_item_id: item.source_grn_item_id ?? null,
        source_issue_item_id: item.source_issue_item_id ?? null,
      }))
    );
  }, []);

  const loadReturn = useCallback(async () => {
    if (!returnId) return;
    setLoading(true);
    try {
      const doc = await wmsReturnService.getById(returnId);
      setRet(doc);
      hydrateEdit(doc);
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Failed to load return"));
    } finally {
      setLoading(false);
    }
  }, [returnId, hydrateEdit]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadReturn();
    });
    return () => {
      active = false;
    };
  }, [loadReturn]);

  useEffect(() => {
    if (!canManage) return;
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
      isPurchase ? wmsSupplierService.getAll({ limit: 500 }) : Promise.resolve({ data: [] as WmsSupplier[] }),
    ])
      .then(([whRes, prodRes, unitRes, convRes, supRes]) => {
        setWarehouses((whRes.data || []).filter((w) => w.is_active !== false));
        setProducts((prodRes.data || []).filter((p) => p.is_active !== false));
        setUnits(unitRes.data || []);
        setConversions(convRes.data || []);
        setSuppliers((supRes.data || []).filter((s) => s.is_active !== false));
      })
      .catch(() => {});
  }, [canManage, isPurchase]);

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
    if (!ret || !warehouseId) return;
    setBusy(true);
    try {
      const updated = await wmsReturnService.update(ret.id, {
        warehouse_id: Number(warehouseId),
        ...(isPurchase ? { supplier_id: supplierId ? Number(supplierId) : null, accounting_mode: accountingMode } : {}),
        return_date: returnDate,
        reason: reason.trim() || null,
        notes: notes.trim() || null,
        items: lines.map((l) => ({
          product_id: Number(l.product_id),
          location_id: l.location_id ? Number(l.location_id) : defaultLocationId,
          source_grn_item_id: l.source_grn_item_id ?? null,
          source_issue_item_id: l.source_issue_item_id ?? null,
          input_unit_id: Number(l.input_unit_id),
          input_qty: Number(l.input_qty),
          unit_cost: Number(l.unit_cost || 0),
          notes: l.notes.trim() || null,
        })),
      });
      setRet(updated);
      hydrateEdit(updated);
      setIsEditing(false);
      notify.success(isAr ? "تم تحديث مسودة المرتجع" : "Draft return updated");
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

  if (!ret) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {isAr ? "المرتجع غير موجود" : "Return not found"}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-6">
        <PageHeader
          title={`${isPurchase ? (isAr ? "مرتجع مشتريات" : "Purchase Return") : isAr ? "مرتجع صرف" : "Issue Return"} — ${ret.return_number}`}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            {
              label: isPurchase
                ? isAr
                  ? "مرتجعات المشتريات"
                  : "Purchase Returns"
                : isAr
                  ? "مرتجعات الصرف"
                  : "Issue Returns",
              href: basePath,
            },
            { label: ret.return_number },
          ]}
        />

        <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
          <Link
            href={basePath}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            <span>
              {isPurchase
                ? isAr
                  ? "العودة لمرتجعات المشتريات"
                  : "Back to Purchase Returns"
                : isAr
                  ? "العودة لمرتجعات الصرف"
                  : "Back to Issue Returns"}
            </span>
          </Link>
          <DocumentActionBar
            status={ret.status}
            locale={locale}
            canEdit={canManage}
            canConfirm={canManage}
            canReverse={canReverse}
            canDelete={canManage}
            isEditing={isEditing}
            busy={busy}
            onToggleEdit={() => {
              if (isEditing) {
                hydrateEdit(ret);
                setIsEditing(false);
              } else {
                setIsEditing(true);
              }
            }}
            onSaveEdit={handleSaveEdit}
            onConfirm={async () => {
              setBusy(true);
              try {
                const confirmed = await wmsReturnService.confirm(ret.id);
                setRet(confirmed);
                notify.success(isAr ? "تم تأكيد المرتجع" : "Return confirmed");
              } catch (err) {
                notify.error(getApiErrorMessage(err, "Failed"));
              } finally {
                setBusy(false);
              }
            }}
            onReverse={async (reason) => {
              setBusy(true);
              try {
                const rev = await wmsReturnService.reverse(ret.id, reason);
                setRet(rev);
                notify.success(isAr ? "تم عكس المرتجع" : "Return reversed");
              } catch (err) {
                notify.error(getApiErrorMessage(err, "Failed"));
              } finally {
                setBusy(false);
              }
            }}
            onDelete={async () => {
              setBusy(true);
              try {
                await wmsReturnService.delete(ret.id);
                notify.success(isAr ? "تم حذف المسودة" : "Deleted");
                router.push(basePath);
              } catch (err) {
                notify.error(getApiErrorMessage(err, "Failed"));
                setBusy(false);
              }
            }}
          />
        </div>

        {(ret.journal_entry_id || ret.reversal_journal_entry_id) && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3">
            <span className="text-xs font-semibold text-slate-600">{isAr ? "القيود:" : "Journals:"}</span>
            <JournalEntryLinkBadge journalEntry={ret.journalEntry} journalEntryId={ret.journal_entry_id} locale={locale} />
            <JournalEntryLinkBadge
              journalEntry={ret.reversalJournalEntry}
              journalEntryId={ret.reversal_journal_entry_id}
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
                  disabled={Boolean(ret.source_grn_id || ret.source_issue_id)}
                  onChange={(v) => setWarehouseId(v ? Number(v) : "")}
                />
              </div>
              {isPurchase && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "المورد" : "Supplier"}
                  </label>
                  <SearchableSelect
                    options={suppliers.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
                    value={supplierId}
                    onChange={(v) => setSupplierId(v ? Number(v) : "")}
                  />
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "تاريخ المرتجع *" : "Return Date *"}
                </label>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              {isPurchase && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {isAr ? "الوضع المحاسبي" : "Accounting Mode"}
                  </label>
                  <SearchableSelect
                    searchable={false}
                    options={[
                      { value: "grni", label: "GRNI" },
                      { value: "ap", label: isAr ? "ذمم الموردين (AP)" : "Accounts Payable" },
                    ]}
                    value={accountingMode}
                    onChange={(v) => setAccountingMode(v === "ap" ? "ap" : "grni")}
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "السبب" : "Reason"}
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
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

            <DocumentLinesEditor
              lines={lines.length ? lines : [createEmptyDocumentLine(defaultLocationId)]}
              onChange={(next) =>
                setLines(
                  next.map((item) => {
                    const existing = lines.find((prev) => prev.key === item.key);
                    return {
                      ...item,
                      source_grn_item_id: existing?.source_grn_item_id ?? null,
                      source_issue_item_id: existing?.source_issue_item_id ?? null,
                    };
                  })
                )
              }
              products={products}
              locations={warehouseLocations}
              units={units}
              conversions={conversions}
              locale={locale}
              defaultLocationId={defaultLocationId}
              showUnitCost={true}
            />
          </div>
        ) : (
        <>
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-4 text-xs">
          <div>
            <div className="text-slate-400">{isAr ? "المخزن" : "Warehouse"}</div>
            <div className="mt-1 font-semibold text-slate-900">{ret.warehouse?.name}</div>
          </div>
          <div>
            <div className="text-slate-400">{isPurchase ? (isAr ? "إذن الاستلام" : "Source GRN") : isAr ? "إذن الصرف" : "Source Issue"}</div>
            <div className="mt-1 font-mono font-semibold text-indigo-600">
              {isPurchase ? ret.sourceGrn?.grn_number || "—" : ret.sourceIssue?.issue_number || "—"}
            </div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "التاريخ" : "Date"}</div>
            <div className="mt-1 font-mono text-slate-900">{ret.return_date}</div>
          </div>
          <div>
            <div className="text-slate-400">{isAr ? "الإجمالي" : "Total Cost"}</div>
            <div className="mt-1 font-mono text-sm font-bold text-indigo-700">{Number(ret.total_cost || 0).toFixed(2)}</div>
          </div>
          {ret.reason && (
            <div className="sm:col-span-4 border-t border-slate-100 pt-3">
              <div className="text-slate-400">{isAr ? "السبب" : "Reason"}</div>
              <div className="mt-1 text-slate-800">{ret.reason}</div>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">{isAr ? "الأصناف المرتجعة" : "Returned Items"}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الصنف" : "Product"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الموقع" : "Location"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "التكلفة المحفوظة" : "Unit Cost"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الإجمالي" : "Line Total"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ret.items || []).map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-slate-900">{item.product?.name}</span>
                      <div className="font-mono text-[11px] text-slate-400">{item.product?.sku}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{item.location?.code}</td>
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
      </div>
    </WmsRoleGuard>
  );
}
