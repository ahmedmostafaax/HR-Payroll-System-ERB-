"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Plus, Save, Send, Trash2 } from "lucide-react";
import { PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import {
  wmsAdjustmentService,
  wmsProductService,
  wmsUnitConversionService,
  wmsUnitService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsUnit,
  type WmsUnitConversion,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

interface AdjLine {
  key: string;
  product_id: number | "";
  location_id: number | "";
  input_unit_id: number | "";
  direction: "in" | "out";
  input_qty: string;
  unit_cost: string;
}

export default function WmsNewAdjustmentPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);
  const [units, setUnits] = useState<WmsUnit[]>([]);
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [warehouseId, setWarehouseId] = useState<number | "">("");
  const [adjustmentDate, setAdjustmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [adjustmentType, setAdjustmentType] = useState<
    "positive" | "negative" | "damage" | "shrinkage" | "opening_balance"
  >("positive");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<AdjLine[]>([
    { key: "1", product_id: "", location_id: "", input_unit_id: "", direction: "in", input_qty: "1", unit_cost: "0" },
  ]);

  useEffect(() => {
    Promise.all([
      wmsWarehouseService.getAll({ limit: 500 }),
      wmsProductService.getAll({ limit: 1000 }),
      wmsUnitService.getAll({ limit: 500 }),
      wmsUnitConversionService.getAll({ limit: 1000 }),
    ]).then(([wRes, pRes, uRes, cRes]) => {
      setWarehouses((wRes.data || []).filter((w) => w.is_active !== false));
      setProducts((pRes.data || []).filter((p) => p.is_active !== false));
      setUnits(uRes.data || []);
      setConversions(cRes.data || []);
    });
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

  const locations = useMemo(
    () => (warehouses.find((w) => w.id === Number(warehouseId))?.locations || []).filter((l) => l.is_active !== false),
    [warehouses, warehouseId]
  );

  const productOptions = useMemo(
    () => products.map((p) => ({ value: p.id, label: `${p.sku} — ${isAr ? p.name : p.name_en || p.name}` })),
    [products, isAr]
  );

  const handleTypeChange = (nextType: typeof adjustmentType) => {
    setAdjustmentType(nextType);
    const dir = ["negative", "damage", "shrinkage"].includes(nextType) ? "out" : "in";
    setLines((prev) => prev.map((l) => ({ ...l, direction: dir })));
  };

  const handleSubmit = async (andSubmit: boolean) => {
    if (!warehouseId) {
      notify.error(isAr ? "اختر المخزن" : "Select warehouse");
      return;
    }
    if (reason.trim().length < 2) {
      notify.error(isAr ? "يرجى إدخال سبب التسوية" : "Enter adjustment reason");
      return;
    }

    let items;
    try {
      items = lines.map((l, idx) => {
        if (!l.product_id || !l.input_unit_id) {
          throw new Error(isAr ? `حدد الصنف والوحدة بالسطر ${idx + 1}` : `Select product & unit on line ${idx + 1}`);
        }
        return {
          product_id: Number(l.product_id),
          location_id: l.location_id ? Number(l.location_id) : null,
          input_unit_id: Number(l.input_unit_id),
          direction: adjustmentType === "opening_balance" ? "in" : l.direction,
          input_qty: Number(l.input_qty),
          ...(l.direction === "in" ? { unit_cost: Number(l.unit_cost || 0) } : {}),
        };
      });
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Validation error"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await wmsAdjustmentService.create({
        warehouse_id: Number(warehouseId),
        adjustment_date: adjustmentDate,
        adjustment_type: adjustmentType,
        reason: reason.trim(),
        notes: notes.trim() || null,
        items,
      });
      if (andSubmit) {
        await wmsAdjustmentService.submit(created.id);
        notify.success(isAr ? "تم إنشاء وتقديم التسوية للاعتماد" : "Adjustment created & submitted");
      } else {
        notify.success(isAr ? "تم حفظ مسودة التسوية" : "Draft adjustment saved");
      }
      router.push(`/${locale}/wms/adjustments/${created.id}`);
    } catch (err) {
      notify.error(getApiErrorMessage(err, "Failed to save adjustment"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WmsRoleGuard permission="manage:stockAdjustments">
      <div className="p-6 space-y-6">
        <PageHeader
          title={isAr ? "إنشاء تسوية مخزنية / رصيد افتتاحي" : "Create Stock Adjustment"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التسويات المخزنية" : "Adjustments", href: `/${locale}/wms/adjustments` },
            { label: isAr ? "تسوية جديدة" : "New Adjustment" },
          ]}
        />

        <div className="-mt-2 flex items-center gap-2 text-xs text-slate-500">
          <Link
            href={`/${locale}/wms/adjustments`}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            {isAr ? "العودة للتسويات" : "Back to Adjustments"}
          </Link>
        </div>

        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "المخزن *" : "Warehouse *"}</label>
              <SearchableSelect
                options={warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` }))}
                value={warehouseId}
                onChange={(v) => setWarehouseId(v ? Number(v) : "")}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "نوع التسوية *" : "Adjustment Type *"}</label>
              <SearchableSelect
                searchable={false}
                options={[
                  { value: "positive", label: isAr ? "تسوية بالزيادة (+)" : "Positive Adjustment (+)" },
                  { value: "negative", label: isAr ? "تسوية بالعجز (-)" : "Negative Adjustment (-)" },
                  { value: "damage", label: isAr ? "تلف مخزني (54002)" : "Damage (54002)" },
                  { value: "shrinkage", label: isAr ? "فاقد / عجز (54002)" : "Shrinkage (54002)" },
                  { value: "opening_balance", label: isAr ? "رصيد افتتاحي (3201)" : "Opening Balance (3201)" },
                ]}
                value={adjustmentType}
                onChange={(v) => handleTypeChange(String(v) as typeof adjustmentType)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "تاريخ التسوية *" : "Date *"}</label>
              <input
                type="date"
                value={adjustmentDate}
                onChange={(e) => setAdjustmentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "سبب التسوية *" : "Reason *"}</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">{isAr ? "ملاحظات" : "Notes"}</label>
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
              <h3 className="text-sm font-bold text-slate-900">{isAr ? "بنود التسوية" : "Adjustment Lines"}</h3>
              <button
                type="button"
                onClick={() =>
                  setLines([
                    ...lines,
                    {
                      key: String(Date.now()),
                      product_id: "",
                      location_id: "",
                      input_unit_id: "",
                      direction: ["negative", "damage", "shrinkage"].includes(adjustmentType) ? "out" : "in",
                      input_qty: "1",
                      unit_cost: "0",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                {isAr ? "إضافة صنف" : "Add Line"}
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 text-start w-60">{isAr ? "الصنف *" : "Product *"}</th>
                    <th className="px-3 py-2.5 text-start w-40">{isAr ? "الموقع" : "Location"}</th>
                    <th className="px-3 py-2.5 text-start w-28">{isAr ? "الاتجاه" : "Dir"}</th>
                    <th className="px-3 py-2.5 text-start w-36">{isAr ? "الوحدة *" : "Unit *"}</th>
                    <th className="px-3 py-2.5 text-start w-28">{isAr ? "الكمية *" : "Qty *"}</th>
                    <th className="px-3 py-2.5 text-start w-32">{isAr ? "تكلفة الوحدة (للزيادة)" : "Unit Cost (+)"}</th>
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
                          onChange={(v) => {
                            const next = [...lines];
                            const prod = products.find((p) => p.id === Number(v));
                            next[i] = {
                              ...next[i],
                              product_id: v ? Number(v) : "",
                              input_unit_id: prod?.base_unit_id ?? next[i].input_unit_id,
                              unit_cost: prod ? String(Number(prod.last_purchase_cost || prod.standard_cost || 0)) : "0",
                            };
                            setLines(next);
                          }}
                        />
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
                      <td className="px-3 py-2.5">
                        <SearchableSelect
                          searchable={false}
                          disabled={adjustmentType === "opening_balance"}
                          options={[
                            { value: "in", label: isAr ? "زيادة (+)" : "In (+)" },
                            { value: "out", label: isAr ? "نقص (-)" : "Out (-)" },
                          ]}
                          value={line.direction}
                          onChange={(v) => {
                            const next = [...lines];
                            next[i] = { ...next[i], direction: v === "out" ? "out" : "in" };
                            setLines(next);
                          }}
                          menuMinWidth={140}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <SearchableSelect
                          options={getAllowedUnitsForProduct(line.product_id).map((u) => ({
                            value: u.id,
                            label: u.code,
                          }))}
                          value={line.input_unit_id}
                          onChange={(v) => {
                            const next = [...lines];
                            next[i] = { ...next[i], input_unit_id: v ? Number(v) : "" };
                            setLines(next);
                          }}
                          allowClear
                          clearLabel={isAr ? "— الوحدة —" : "— Unit —"}
                          placeholder={isAr ? "— الوحدة —" : "— Unit —"}
                          menuMinWidth={160}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={line.input_qty}
                          onChange={(e) => {
                            const next = [...lines];
                            next[i] = { ...next[i], input_qty: e.target.value };
                            setLines(next);
                          }}
                          className="w-full rounded-xl border border-slate-200 px-2 py-2 font-mono text-xs"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          disabled={line.direction === "out"}
                          value={line.unit_cost}
                          onChange={(e) => {
                            const next = [...lines];
                            next[i] = { ...next[i], unit_cost: e.target.value };
                            setLines(next);
                          }}
                          className="w-full rounded-xl border border-slate-200 px-2 py-2 font-mono text-xs disabled:bg-slate-50"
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {isAr ? "حفظ وتقديم للاعتماد" : "Save & Submit"}
            </button>
          </div>
        </div>
      </div>
    </WmsRoleGuard>
  );
}
