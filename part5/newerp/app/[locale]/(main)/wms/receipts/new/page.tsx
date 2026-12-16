"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Save } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import {
  DocumentLinesEditor,
  createEmptyDocumentLine,
  type DocumentLineInput,
} from "@/components/wms/DocumentLinesEditor";
import {
  wmsProductService,
  wmsReceiptService,
  wmsSupplierService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsWarehouseLocation,
  type WmsProduct,
  type WmsSupplier,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

export default function WmsNewGoodsReceiptPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [suppliers, setSuppliers] = useState<WmsSupplier[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [accountingMode, setAccountingMode] = useState<"grni" | "ap">("grni");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [purchaseOrderRef, setPurchaseOrderRef] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DocumentLineInput[]>([createEmptyDocumentLine()]);

  useEffect(() => {
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsSupplierService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
    ])
      .then(([whRes, supRes, prodRes, unitRes, convRes]) => {
        const whList = (whRes.data || []).filter((w) => w.is_active !== false);
        setWarehouses(whList);
        setSuppliers((supRes.data || []).filter((s) => s.is_active !== false));
        setProducts((prodRes.data || []).filter((p) => p.is_active !== false));
        setUnits(unitRes.data || []);
        setConversions(convRes.data || []);
        if (typeof window !== "undefined") {
          const whParam = new URLSearchParams(window.location.search).get("warehouse_id");
          const requestedId = whParam ? Number(whParam) : null;
          if (requestedId && whList.some((w) => w.id === requestedId)) {
            setWarehouseId(requestedId);
          } else if (whList.length === 1) {
            setWarehouseId(whList[0].id);
          }
        } else if (whList.length === 1) {
          setWarehouseId(whList[0].id);
        }
      })
      .catch(() => notify.error(isAr ? "تعذر تحميل البيانات الأساسية" : "Failed to load master data"))
      .finally(() => setLoadingMaster(false));
  }, [isAr]);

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

  const handleWarehouseChange = (nextId: string | number) => {
    const idNum = nextId ? Number(nextId) : "";
    setWarehouseId(idNum);
    const nextWh = warehouses.find((w) => w.id === Number(idNum));
    const locs = (nextWh?.locations || []).filter((l) => l.is_active !== false);
    const defLoc = locs.find((l) => l.is_default)?.id ?? locs[0]?.id ?? "";
    setLines((prev) => prev.map((l) => ({ ...l, location_id: defLoc })));
  };

  const buildPayload = () => {
    if (!warehouseId) {
      throw new Error(isAr ? "يرجى اختيار المخزن" : "Please select a warehouse");
    }
    if (accountingMode === "ap" && !supplierId) {
      throw new Error(isAr ? "يرجى اختيار المورد عند استخدام حساب ذمم الموردين" : "Select a supplier for AP accounting mode");
    }
    const items = lines.map((line, i) => {
      if (!line.product_id || !line.input_unit_id) {
        throw new Error(
          isAr ? `يرجى تحديد الصنف والوحدة في السطر رقم ${i + 1}` : `Select product and unit on line ${i + 1}`
        );
      }
      const qty = Number(line.input_qty);
      const cost = Number(line.unit_cost);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new Error(isAr ? `الكمية يجب أن تكون أكبر من صفر في السطر ${i + 1}` : `Invalid qty on line ${i + 1}`);
      }
      if (!Number.isFinite(cost) || cost < 0) {
        throw new Error(isAr ? `التكلفة غير صالحة في السطر ${i + 1}` : `Invalid cost on line ${i + 1}`);
      }
      return {
        product_id: Number(line.product_id),
        location_id: line.location_id ? Number(line.location_id) : defaultLocationId,
        input_unit_id: Number(line.input_unit_id),
        input_qty: qty,
        unit_cost: cost,
        notes: line.notes.trim() || null,
      };
    });

    return {
      warehouse_id: Number(warehouseId),
      supplier_id: supplierId ? Number(supplierId) : null,
      receipt_date: receiptDate,
      accounting_mode: accountingMode,
      supplier_invoice_number: supplierInvoiceNumber.trim() || null,
      purchase_order_ref: purchaseOrderRef.trim() || null,
      notes: notes.trim() || null,
      items,
    };
  };

  const handleSubmit = async (andConfirm: boolean) => {
    let payload: ReturnType<typeof buildPayload>;
    try {
      payload = buildPayload();
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Validation error"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await wmsReceiptService.create(payload);
      if (andConfirm) {
        await wmsReceiptService.confirm(created.id);
        notify.success(isAr ? "تم إنشاء وتأكيد إذن الاستلام بنجاح" : "Goods receipt created and confirmed");
      } else {
        notify.success(isAr ? "تم حفظ مسودة إذن الاستلام بنجاح" : "Draft goods receipt saved");
      }
      router.push(`/${locale}/wms/receipts/${created.id}`);
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل حفظ إذن الاستلام" : "Failed to save receipt"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WmsRoleGuard permission="manage:stockReceipts">
      <div className="p-6 space-y-6">
        <PageHeader
          title={isAr ? "إنشاء إذن استلام بضاعة (GRN)" : "Create Goods Receipt (GRN)"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "أذون الاستلام" : "Goods Receipts", href: `/${locale}/wms/receipts` },
            { label: isAr ? "إذن استلام جديد" : "New Receipt" },
          ]}
        />

        <div className="-mt-2 flex items-center gap-2 text-xs text-slate-500">
          <Link
            href={`/${locale}/wms/receipts`}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            {isAr ? "العودة لأذون الاستلام" : "Back to Goods Receipts"}
          </Link>
        </div>

        {loadingMaster ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري تحميل المخازن والأصناف..." : "Loading warehouses and products..."}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المخزن المستلم *" : "Receiving Warehouse *"}
                </label>
                <SearchableSelect
                  options={warehouses.map((w) => ({
                    value: w.id,
                    label: `${w.code} — ${w.name}`,
                  }))}
                  value={warehouseId}
                  onChange={handleWarehouseChange}
                  placeholder={isAr ? "اختر المخزن..." : "Select warehouse..."}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المورد" : "Supplier"}
                </label>
                <SearchableSelect
                  options={suppliers.map((s) => ({
                    value: s.id,
                    label: `${s.code} — ${s.name}`,
                  }))}
                  value={supplierId}
                  onChange={(val) => setSupplierId(val ? Number(val) : "")}
                  allowClear
                  clearLabel={isAr ? "بدون مورد" : "None"}
                  placeholder={isAr ? "اختر المورد..." : "Select supplier..."}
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
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "التوجيه المحاسبي *" : "Accounting Posting Mode *"}
                </label>
                <SearchableSelect
                  searchable={false}
                  options={[
                    {
                      value: "grni",
                      label: isAr ? "بضاعة مستلمة غير مفوترة (GRNI - 2102)" : "GRNI (Account 2102)",
                    },
                    {
                      value: "ap",
                      label: isAr ? "ذمم الموردين مباشرة (AP - 2101)" : "Supplier Payable (Account 2101)",
                    },
                  ]}
                  value={accountingMode}
                  onChange={(v) => setAccountingMode(v === "ap" ? "ap" : "grni")}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "رقم فاتورة المورد" : "Supplier Invoice #"}
                </label>
                <input
                  type="text"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "مرجع أمر الشراء" : "Purchase Order Ref"}
                </label>
                <input
                  type="text"
                  value={purchaseOrderRef}
                  onChange={(e) => setPurchaseOrderRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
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
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <DocumentLinesEditor
              lines={lines}
              onChange={setLines}
              products={products}
              locations={warehouseLocations}
              units={units}
              conversions={conversions}
              locale={locale}
              defaultLocationId={defaultLocationId}
            />

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isAr ? "حفظ كمسودة" : "Save Draft"}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition disabled:opacity-50 shadow-xs"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {isAr ? "حفظ وتأكيد الترحيل" : "Save & Confirm"}
              </button>
            </div>
          </div>
        )}
      </div>
    </WmsRoleGuard>
  );
}
