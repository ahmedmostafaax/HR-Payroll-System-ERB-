"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Download, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import {
  wmsPhysicalCountService,
  wmsProductService,
  wmsStockService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsStockBalance,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

interface CountLineInput {
  key: string;
  product_id: number | "";
  location_id: number | "";
  expected_qty: number;
  counted_qty: string;
  notes: string;
}

export default function WmsNewPhysicalCountPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [warehouseBalances, setWarehouseBalances] = useState<WmsStockBalance[]>([]);
  const [balancesLoadedWh, setBalancesLoadedWh] = useState<number | "">("");
  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [countDate, setCountDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<CountLineInput[]>([
    { key: "1", product_id: "", location_id: "", expected_qty: 0, counted_qty: "0", notes: "" },
  ]);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
    ]).then(([wRes, pRes]) => {
      setWarehouses((wRes.data || []).filter((w) => w.is_active !== false));
      setProducts((pRes.data || []).filter((p) => p.is_active !== false));
    });
  }, []);

  useEffect(() => {
    if (!warehouseId) return;
    let active = true;
    wmsStockService
      .listBalances({
        view: "location",
        warehouse_id: Number(warehouseId),
        limit: 500,
      })
      .then((res) => {
        if (active) {
          setWarehouseBalances(res.data || []);
          setBalancesLoadedWh(Number(warehouseId));
        }
      })
      .catch(() => {
        if (active) {
          setWarehouseBalances([]);
          setBalancesLoadedWh(Number(warehouseId));
        }
      });
    return () => {
      active = false;
    };
  }, [warehouseId]);

  const locations = useMemo(
    () => (warehouses.find((w) => w.id === Number(warehouseId))?.locations || []).filter((l) => l.is_active !== false),
    [warehouses, warehouseId]
  );

  const defaultLocationId = useMemo(
    () => locations.find((l) => l.is_default)?.id ?? locations[0]?.id ?? null,
    [locations]
  );

  const handleWarehouseChange = (nextVal: string | number) => {
    const nextId = nextVal ? Number(nextVal) : "";
    setWarehouseBalances([]);
    setBalancesLoadedWh("");
    setWarehouseId(nextId);
  };

  const productOptions = useMemo(
    () =>
      products.map((p) => {
        const isNonTracked = p.product_type === "consumable" || p.track_inventory === false;
        const suffix = isNonTracked
          ? isAr
            ? " (استهلاكي - لا يُجرد)"
            : " (Consumable - non-stock)"
          : "";
        return {
          value: p.id,
          label: `${p.sku} — ${isAr ? p.name : p.name_en || p.name}${suffix}`,
          searchText: `${p.sku} ${p.barcode || ""} ${p.name} ${p.name_en || ""}`,
        };
      }),
    [products, isAr]
  );

  const handleLoadSnapshot = async () => {
    if (!warehouseId) {
      notify.error(isAr ? "اختر المخزن أولاً" : "Select warehouse first");
      return;
    }
    setLoadingBalances(true);
    try {
      const res = await wmsStockService.listBalances({
        view: "location",
        warehouse_id: Number(warehouseId),
        limit: 200,
      });
      const bals = res.data || [];
      setWarehouseBalances(bals);
      setBalancesLoadedWh(Number(warehouseId));
      if (bals.length === 0) {
        notify.error(isAr ? "لا توجد أرصدة حالية في هذا المخزن" : "No balances in warehouse");
        return;
      }
      setLines(
        bals.map((b, i) => ({
          key: `${b.id}-${i}`,
          product_id: b.product_id,
          location_id: b.location_id ?? "",
          expected_qty: Number(b.on_hand_qty || 0),
          counted_qty: String(Number(b.on_hand_qty || 0)),
          notes: "",
        }))
      );
      notify.success(isAr ? "تم تحميل الأرصدة المتوقعة بالمخزن" : "Warehouse balances loaded");
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Failed to load balances"));
    } finally {
      setLoadingBalances(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warehouseId) {
      notify.error(isAr ? "يرجى اختيار المخزن" : "Select warehouse");
      return;
    }
    const items = lines
      .filter((l) => l.product_id)
      .map((l) => ({
        product_id: Number(l.product_id),
        location_id: l.location_id ? Number(l.location_id) : null,
        counted_qty: Number(l.counted_qty || 0),
        notes: l.notes.trim() || null,
      }));
    if (items.length === 0) {
      notify.error(isAr ? "أضف صنفاً واحداً على الأقل" : "Add at least one item");
      return;
    }

    setSubmitting(true);
    try {
      const created = await wmsPhysicalCountService.create({
        warehouse_id: Number(warehouseId),
        count_date: countDate,
        notes: notes.trim() || null,
        items,
      });
      notify.success(isAr ? "تم إنشاء مستند الجرد الفعلي بنجاح" : "Physical count created");
      router.push(`/${locale}/wms/counts/${created.id}`);
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Failed to save count"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WmsRoleGuard permission="manage:stockAdjustments">
      <div className="p-6 space-y-6">
        <PageHeader
          title={isAr ? "إنشاء جرد فعلي جديد" : "New Physical Count"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "الجرد الفعلي" : "Physical Counts", href: `/${locale}/wms/counts` },
            { label: isAr ? "جرد جديد" : "New Count" },
          ]}
        />

        <div className="-mt-2 flex items-center gap-2 text-xs text-slate-500">
          <Link
            href={`/${locale}/wms/counts`}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            {isAr ? "العودة للجرد الفعلي" : "Back to Physical Counts"}
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "المخزن *" : "Warehouse *"}</label>
              <SearchableSelect
                options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                value={warehouseId}
                onChange={handleWarehouseChange}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "تاريخ الجرد *" : "Count Date *"}</label>
              <input
                type="date"
                value={countDate}
                onChange={(e) => setCountDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={loadingBalances || !warehouseId}
                onClick={handleLoadSnapshot}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                {loadingBalances ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {isAr ? "تحميل أرصدة المخزن تلقائياً" : "Load Current Stock"}
              </button>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "ملاحظات" : "Notes"}</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{isAr ? "الأصناف المعدودة" : "Count Items"}</h3>
              <button
                type="button"
                onClick={() =>
                  setLines([...lines, { key: String(Date.now()), product_id: "", location_id: "", expected_qty: 0, counted_qty: "0", notes: "" }])
                }
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" />
                {isAr ? "إضافة صنف" : "Add Item"}
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-start w-64">{isAr ? "الصنف *" : "Product *"}</th>
                    <th className="px-3 py-2.5 text-start w-44">{isAr ? "الموقع" : "Location"}</th>
                    <th className="px-3 py-2.5 text-start w-28">{isAr ? "الكمية الدفترية" : "Expected"}</th>
                    <th className="px-3 py-2.5 text-start w-32">{isAr ? "الكمية الفعلية *" : "Counted *"}</th>
                    <th className="px-3 py-2.5 text-start w-28">{isAr ? "الفرق" : "Variance"}</th>
                    <th className="px-3 py-2.5 w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((line, i) => {
                    const effectiveLocId = line.location_id || defaultLocationId || "";
                    const matchedBal =
                      warehouseId && line.product_id && effectiveLocId
                        ? warehouseBalances.find(
                            (b) =>
                              Number(b.product_id) === Number(line.product_id) &&
                              Number(b.location_id) === Number(effectiveLocId)
                          )
                        : undefined;
                    const expectedQty =
                      warehouseId && line.product_id
                        ? Number(
                            matchedBal
                              ? matchedBal.on_hand_qty
                              : balancesLoadedWh === Number(warehouseId)
                                ? 0
                                : line.expected_qty ?? 0
                          )
                        : 0;
                    const variance = Number(line.counted_qty || 0) - expectedQty;
                    const prod = line.product_id
                      ? products.find((p) => p.id === Number(line.product_id))
                      : undefined;
                    return (
                      <tr key={line.key}>
                        <td className="px-3 py-2.5">
                          <SearchableSelect
                            options={productOptions}
                            value={line.product_id}
                            onChange={(v) => {
                              const next = [...lines];
                              next[i] = { ...next[i], product_id: v ? Number(v) : "" };
                              setLines(next);
                            }}
                          />
                          {prod && (prod.product_type === "consumable" || prod.track_inventory === false) && (
                            <p className="mt-1 text-[11px] font-semibold text-amber-700">
                              {isAr
                                ? "⚠️ استهلاكي — لا يُسمح بجرده مخزنياً"
                                : "⚠️ Consumable — cannot be counted"}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <SearchableSelect
                            options={locations.map((loc) => ({
                              value: loc.id,
                              label: `${loc.code} — ${loc.name}`,
                            }))}
                            value={line.location_id}
                            onChange={(v) => {
                              const next = [...lines];
                              next[i] = { ...next[i], location_id: v ? Number(v) : "" };
                              setLines(next);
                            }}
                            allowClear
                            clearLabel={isAr ? "الافتراضي" : "Default"}
                            placeholder={isAr ? "الافتراضي" : "Default"}
                            menuMinWidth={200}
                          />
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-700 font-semibold">
                          {expectedQty}
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={line.counted_qty}
                            onChange={(e) => {
                              const next = [...lines];
                              next[i] = { ...next[i], counted_qty: e.target.value };
                              setLines(next);
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs"
                          />
                        </td>
                        <td
                          className={`px-3 py-2.5 font-mono text-xs font-bold ${
                            variance > 0 ? "text-emerald-600" : variance < 0 ? "text-rose-600" : "text-slate-400"
                          }`}
                        >
                          {variance > 0 ? "+" : ""}
                          {variance.toFixed(4)}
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isAr ? "حفظ مسودة الجرد" : "Save Count Sheet"}
            </button>
          </div>
        </form>
      </div>
    </WmsRoleGuard>
  );
}
