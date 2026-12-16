"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Plus, Save, Send, Trash2 } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import {
  wmsProductService,
  wmsTransferService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

interface TransferLineRow {
  key: string;
  product_id: number | "";
  source_location_id: number | "";
  destination_location_id: number | "";
  input_unit_id: number | "";
  requested_input_qty: string;
  notes: string;
}

export default function WmsNewTransferPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [sourceWhId, setSourceWhId] = useState<number | "">("");
  const [destWhId, setDestWhId] = useState<number | "">("");
  const [transferDate, setTransferDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<TransferLineRow[]>([
    { key: "1", product_id: "", source_location_id: "", destination_location_id: "", input_unit_id: "", requested_input_qty: "1", notes: "" },
  ]);

  useEffect(() => {
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
    ])
      .then(([whRes, pRes, uRes, cRes]) => {
        setWarehouses((whRes.data || []).filter((w) => w.is_active !== false));
        setProducts((pRes.data || []).filter((p) => p.is_active !== false));
        setUnits(uRes.data || []);
        setConversions(cRes.data || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const getAllowedUnitsForProduct = (productId: number | "") => {
    if (!productId) return units;
    const prod = products.find((p) => p.id === Number(productId));
    if (!prod) return units;
    const allowedIds = new Set<number>([prod.base_unit_id]);
    for (const conv of conversions) {
      if (conv.is_active === false) continue;
      if (conv.product_id && Number(conv.product_id) !== prod.id) continue;
      if (Number(conv.to_unit_id) === prod.base_unit_id) allowedIds.add(Number(conv.from_unit_id));
      if (Number(conv.from_unit_id) === prod.base_unit_id) allowedIds.add(Number(conv.to_unit_id));
    }
    return units.filter((u) => allowedIds.has(u.id));
  };

  const srcLocations = useMemo(
    () => (warehouses.find((w) => w.id === Number(sourceWhId))?.locations || []).filter((l) => l.is_active !== false),
    [warehouses, sourceWhId]
  );

  const dstLocations = useMemo(
    () => (warehouses.find((w) => w.id === Number(destWhId))?.locations || []).filter((l) => l.is_active !== false),
    [warehouses, destWhId]
  );

  const productOptions = useMemo(
    () => products.map((p) => ({ value: p.id, label: `${p.sku} — ${isAr ? p.name : p.name_en || p.name}` })),
    [products, isAr]
  );

  const updateLine = (idx: number, patch: Partial<TransferLineRow>) => {
    const next = [...lines];
    const row = { ...next[idx], ...patch };
    if (patch.product_id && patch.product_id !== next[idx].product_id) {
      const prod = products.find((p) => p.id === Number(patch.product_id));
      if (prod) row.input_unit_id = prod.base_unit_id;
    }
    next[idx] = row;
    setLines(next);
  };

  const handleSubmit = async (andDispatch: boolean) => {
    if (!sourceWhId || !destWhId) {
      notify.error(isAr ? "يرجى تحديد المخزن المصدر والوجهة" : "Select source and destination warehouses");
      return;
    }
    let items;
    try {
      items = lines.map((l, idx) => {
        if (!l.product_id || !l.input_unit_id) {
          throw new Error(isAr ? `حدد الصنف والوحدة في السطر ${idx + 1}` : `Select product & unit on line ${idx + 1}`);
        }
        const qty = Number(l.requested_input_qty);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(isAr ? `الكمية غير صالحة في السطر ${idx + 1}` : `Invalid qty on line ${idx + 1}`);
        }
        return {
          product_id: Number(l.product_id),
          source_location_id: l.source_location_id ? Number(l.source_location_id) : null,
          destination_location_id: l.destination_location_id ? Number(l.destination_location_id) : null,
          input_unit_id: Number(l.input_unit_id),
          requested_input_qty: qty,
          notes: l.notes.trim() || null,
        };
      });
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Validation error"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await wmsTransferService.create({
        source_warehouse_id: Number(sourceWhId),
        destination_warehouse_id: Number(destWhId),
        transfer_date: transferDate,
        notes: notes.trim() || null,
        items,
      });
      if (andDispatch) {
        await wmsTransferService.dispatch(created.id);
        notify.success(isAr ? "تم إنشاء وإرسال التحويل بنجاح" : "Transfer created & dispatched");
      } else {
        notify.success(isAr ? "تم حفظ مسودة التحويل" : "Draft transfer saved");
      }
      router.push(`/${locale}/wms/transfers/${created.id}`);
    } catch (err) {
      notify.error(getApiErrorMessage(err, isAr ? "فشل حفظ التحويل" : "Failed to save transfer"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WmsRoleGuard permission="manage:stockTransfers">
      <div className="p-6 space-y-6">
        <PageHeader
          title={isAr ? "إنشاء تحويل مخزني جديد" : "Create Stock Transfer"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التحويلات" : "Transfers", href: `/${locale}/wms/transfers` },
            { label: isAr ? "تحويل جديد" : "New Transfer" },
          ]}
        />

        <div className="-mt-2 flex items-center gap-2 text-xs text-slate-500">
          <Link
            href={`/${locale}/wms/transfers`}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            {isAr ? "العودة للتحويلات" : "Back to Transfers"}
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري التحميل..." : "Loading..."}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المخزن المصدر *" : "Source Warehouse *"}
                </label>
                <SearchableSelect
                  options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                  value={sourceWhId}
                  onChange={(v) => setSourceWhId(v ? Number(v) : "")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "المخزن الوجهة *" : "Destination Warehouse *"}
                </label>
                <SearchableSelect
                  options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                  value={destWhId}
                  onChange={(v) => setDestWhId(v ? Number(v) : "")}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {isAr ? "تاريخ التحويل *" : "Transfer Date *"}
                </label>
                <input
                  type="date"
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="sm:col-span-3">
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

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">{isAr ? "بنود التحويل" : "Transfer Items"}</h3>
                <button
                  type="button"
                  onClick={() =>
                    setLines([
                      ...lines,
                      { key: String(Date.now()), product_id: "", source_location_id: "", destination_location_id: "", input_unit_id: "", requested_input_qty: "1", notes: "" },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isAr ? "إضافة صنف" : "Add Line"}
                </button>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 text-start w-64">{isAr ? "الصنف *" : "Product *"}</th>
                      <th className="px-3 py-2.5 text-start w-44">{isAr ? "من موقع" : "From Location"}</th>
                      <th className="px-3 py-2.5 text-start w-44">{isAr ? "إلى موقع" : "To Location"}</th>
                      <th className="px-3 py-2.5 text-start w-36">{isAr ? "الوحدة *" : "Unit *"}</th>
                      <th className="px-3 py-2.5 text-start w-28">{isAr ? "الكمية *" : "Qty *"}</th>
                      <th className="px-3 py-2.5 w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lines.map((line, i) => (
                      <tr key={line.key}>
                        <td className="px-3 py-2.5">
                          <SearchableSelect
                            options={productOptions}
                            value={line.product_id}
                            onChange={(v) => updateLine(i, { product_id: v ? Number(v) : "" })}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <SearchableSelect
                            options={srcLocations.map((loc) => ({
                              value: loc.id,
                              label: `${loc.code} — ${loc.name}`,
                            }))}
                            value={line.source_location_id}
                            onChange={(v) =>
                              updateLine(i, { source_location_id: v ? Number(v) : "" })
                            }
                            allowClear
                            clearLabel={isAr ? "الافتراضي" : "Default"}
                            placeholder={isAr ? "الافتراضي" : "Default"}
                            menuMinWidth={200}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <SearchableSelect
                            options={dstLocations.map((loc) => ({
                              value: loc.id,
                              label: `${loc.code} — ${loc.name}`,
                            }))}
                            value={line.destination_location_id}
                            onChange={(v) =>
                              updateLine(i, { destination_location_id: v ? Number(v) : "" })
                            }
                            allowClear
                            clearLabel={isAr ? "الافتراضي" : "Default"}
                            placeholder={isAr ? "الافتراضي" : "Default"}
                            menuMinWidth={200}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <SearchableSelect
                            options={getAllowedUnitsForProduct(line.product_id).map((u) => ({
                              value: u.id,
                              label: `${u.code} (${u.name})`,
                            }))}
                            value={line.input_unit_id}
                            onChange={(v) =>
                              updateLine(i, { input_unit_id: v ? Number(v) : "" })
                            }
                            allowClear
                            clearLabel={isAr ? "— الوحدة —" : "— Unit —"}
                            placeholder={isAr ? "— الوحدة —" : "— Unit —"}
                            menuMinWidth={180}
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0.0001"
                            step="any"
                            value={line.requested_input_qty}
                            onChange={(e) => updateLine(i, { requested_input_qty: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs text-slate-900"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            disabled={lines.length <= 1}
                            onClick={() => setLines(lines.filter((_, idx) => idx !== i))}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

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
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {isAr ? "حفظ وإرسال (قيد النقل)" : "Save & Dispatch"}
              </button>
            </div>
          </div>
        )}
      </div>
    </WmsRoleGuard>
  );
}
