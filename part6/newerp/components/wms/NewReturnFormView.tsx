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
  wmsIssueService,
  wmsProductService,
  wmsReceiptService,
  wmsReturnService,
  wmsSupplierService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsGoodsReceipt,
  type WmsProduct,
  type WmsStockIssue,
  type WmsSupplier,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

interface EditableReturnLine extends DocumentLineInput {
  source_grn_item_id?: number | null;
  source_issue_item_id?: number | null;
}

export function NewReturnFormView({ returnType }: { returnType: "purchase_return" | "issue_return" }) {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";
  const isPurchase = returnType === "purchase_return";
  const basePath = isPurchase ? `/${locale}/wms/returns/purchase` : `/${locale}/wms/returns/issue`;

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [suppliers, setSuppliers] = useState<WmsSupplier[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);
  const [confirmedGrns, setConfirmedGrns] = useState<WmsGoodsReceipt[]>([]);
  const [confirmedIssues, setConfirmedIssues] = useState<WmsStockIssue[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [sourceId, setSourceId] = useState<number | "">("");
  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [supplierId, setSupplierId] = useState<number | "">("");
  const [returnDate, setReturnDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [accountingMode, setAccountingMode] = useState<"grni" | "ap">("grni");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<EditableReturnLine[]>([createEmptyDocumentLine()]);

  useEffect(() => {
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      isPurchase ? wmsSupplierService.getAll({ limit: 500 }) : Promise.resolve({ data: [] as WmsSupplier[] }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
      isPurchase
        ? wmsReceiptService.getAll({ status: "confirmed", limit: 200 })
        : wmsIssueService.getAll({ status: "confirmed", limit: 200 }),
    ]).then(([wRes, sRes, pRes, uRes, cRes, srcRes]) => {
      setWarehouses((wRes.data || []).filter((w) => w.is_active !== false));
      setSuppliers(sRes.data || []);
      setProducts((pRes.data || []).filter((p) => p.is_active !== false));
      setUnits(uRes.data || []);
      setConversions(cRes.data || []);
      if (isPurchase) {
        setConfirmedGrns((srcRes.data || []) as WmsGoodsReceipt[]);
      } else {
        setConfirmedIssues((srcRes.data || []) as WmsStockIssue[]);
      }
    });
  }, [isPurchase]);

  const handleSelectSource = async (val: string | number) => {
    const idNum = val ? Number(val) : "";
    setSourceId(idNum);
    if (!idNum) return;

    try {
      if (isPurchase) {
        const grn = await wmsReceiptService.getById(idNum);
        setWarehouseId(grn.warehouse_id);
        setSupplierId(grn.supplier_id ?? "");
        setAccountingMode(grn.accounting_mode);
        const mapped = (grn.items || [])
          .filter((it) => Number(it.base_qty || 0) - Number(it.returned_base_qty || 0) > 0)
          .map((it, idx) => {
            const remBase = Number(it.base_qty || 0) - Number(it.returned_base_qty || 0);
            const fac = Number(it.conversion_factor || 1);
            return {
              key: `grn-${it.id || idx}`,
              product_id: it.product_id,
              location_id: it.location_id ?? ("" as const),
              source_grn_item_id: it.id ?? null,
              input_unit_id: it.input_unit_id,
              input_qty: String(remBase / fac),
              unit_cost: String(it.unit_cost),
              notes: "",
            };
          });
        if (mapped.length > 0) setLines(mapped);
      } else {
        const issue = await wmsIssueService.getById(idNum);
        setWarehouseId(issue.warehouse_id);
        const mapped = (issue.items || [])
          .filter((it) => Number(it.base_qty || 0) - Number(it.returned_base_qty || 0) > 0)
          .map((it, idx) => {
            const remBase = Number(it.base_qty || 0) - Number(it.returned_base_qty || 0);
            const fac = Number(it.conversion_factor || 1);
            return {
              key: `iss-${it.id || idx}`,
              product_id: it.product_id,
              location_id: it.location_id ?? ("" as const),
              source_issue_item_id: it.id ?? null,
              input_unit_id: it.input_unit_id,
              input_qty: String(remBase / fac),
              unit_cost: String(it.unit_cost || 0),
              notes: "",
            };
          });
        if (mapped.length > 0) setLines(mapped);
      }
    } catch {
      notify.error(isAr ? "تعذر جلب تفاصيل المستند المرجعي" : "Failed to load source document");
    }
  };

  const locations = useMemo(
    () => (warehouses.find((w) => w.id === Number(warehouseId))?.locations || []).filter((l) => l.is_active !== false),
    [warehouses, warehouseId]
  );

  const defaultLocationId = useMemo(
    () => locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null,
    [locations]
  );

  const handleSubmit = async (andConfirm: boolean) => {
    if (!warehouseId) {
      notify.error(isAr ? "يرجى اختيار المخزن" : "Select warehouse");
      return;
    }

    let items;
    try {
      items = lines.map((l, i) => {
        if (!l.product_id || !l.input_unit_id) {
          throw new Error(isAr ? `حدد الصنف والوحدة بالسطر ${i + 1}` : `Select product & unit on line ${i + 1}`);
        }
        return {
          product_id: Number(l.product_id),
          location_id: l.location_id ? Number(l.location_id) : defaultLocationId,
          ...(isPurchase && l.source_grn_item_id ? { source_grn_item_id: l.source_grn_item_id } : {}),
          ...(!isPurchase && l.source_issue_item_id ? { source_issue_item_id: l.source_issue_item_id } : {}),
          input_unit_id: Number(l.input_unit_id),
          input_qty: Number(l.input_qty),
          unit_cost: Number(l.unit_cost || 0),
          notes: l.notes.trim() || null,
        };
      });
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Validation error"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await wmsReturnService.create({
        return_type: returnType,
        warehouse_id: Number(warehouseId),
        supplier_id: isPurchase && supplierId ? Number(supplierId) : null,
        source_grn_id: isPurchase && sourceId ? Number(sourceId) : null,
        source_issue_id: !isPurchase && sourceId ? Number(sourceId) : null,
        return_date: returnDate,
        accounting_mode: accountingMode,
        reason: reason.trim() || null,
        notes: notes.trim() || null,
        items,
      });

      if (andConfirm) {
        await wmsReturnService.confirm(created.id);
        notify.success(isAr ? "تم إنشاء وتأكيد المرتجع بنجاح" : "Return created & confirmed");
      } else {
        notify.success(isAr ? "تم حفظ مسودة المرتجع" : "Draft return saved");
      }
      router.push(`${basePath}/${created.id}`);
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Failed to save return"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WmsRoleGuard permission="manage:stockReturns">
      <div className="p-6 space-y-6">
        <PageHeader
          title={
            isPurchase
              ? isAr
                ? "إنشاء مرتجع مشتريات"
                : "Create Purchase Return"
              : isAr
                ? "إنشاء مرتجع صرف مخزني"
                : "Create Issue Return"
          }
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
            { label: isAr ? "مرتجع جديد" : "New Return" },
          ]}
        />

        <div className="-mt-2 flex items-center gap-2 text-xs text-slate-500">
          <Link
            href={basePath}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            {isPurchase
              ? isAr
                ? "العودة لمرتجعات المشتريات"
                : "Back to Purchase Returns"
              : isAr
                ? "العودة لمرتجعات الصرف"
                : "Back to Issue Returns"}
          </Link>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {isPurchase
                  ? isAr
                    ? "إذن الاستلام المرجعي (GRN)"
                    : "Source Goods Receipt (GRN)"
                  : isAr
                    ? "إذن الصرف المرجعي"
                    : "Source Stock Issue"}
              </label>
              <SearchableSelect
                options={
                  isPurchase
                    ? confirmedGrns.map((g) => ({
                        value: g.id,
                        label: `${g.grn_number} (${g.warehouse?.name || ""})`,
                      }))
                    : confirmedIssues.map((iss) => ({
                        value: iss.id,
                        label: `${iss.issue_number} (${iss.warehouse?.name || ""})`,
                      }))
                }
                value={sourceId}
                onChange={handleSelectSource}
                allowClear
                clearLabel={isAr ? "مرتجع مستقل بدون مرجع" : "Standalone Return"}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "المخزن *" : "Warehouse *"}</label>
              <SearchableSelect
                options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                value={warehouseId}
                onChange={(v) => setWarehouseId(v ? Number(v) : "")}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "تاريخ المرتجع *" : "Return Date *"}</label>
              <input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            {isPurchase && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "المورد" : "Supplier"}</label>
                  <SearchableSelect
                    options={suppliers.map((s) => ({ value: s.id, label: `${s.code} — ${s.name}` }))}
                    value={supplierId}
                    onChange={(v) => setSupplierId(v ? Number(v) : "")}
                    allowClear
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "التوجيه المحاسبي" : "Account Mode"}</label>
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
              </>
            )}

            <div className={isPurchase ? "" : "sm:col-span-2"}>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "سبب الإرجاع" : "Reason"}</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className={isPurchase ? "sm:col-span-2 lg:col-span-3" : ""}>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "ملاحظات" : "Notes"}</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <DocumentLinesEditor
            lines={lines}
            onChange={setLines}
            products={products}
            locations={locations}
            units={units}
            conversions={conversions}
            locale={locale}
            defaultLocationId={defaultLocationId}
          />

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isAr ? "حفظ كمسودة" : "Save Draft"}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {isAr ? "حفظ وتأكيد المرتجع" : "Save & Confirm"}
            </button>
          </div>
        </div>
      </div>
    </WmsRoleGuard>
  );
}
