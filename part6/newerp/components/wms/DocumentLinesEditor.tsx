"use client";

import { useMemo } from "react";
import { Plus, Trash2 } from "lucide-react";
import { SearchableSelect } from "@/components/shared";
import type {
  WmsWarehouseLocation,
  WmsProduct,
  WmsUnit,
  WmsUnitConversion,
} from "@/lib/services";

export interface DocumentLineInput {
  key: string;
  product_id: number | "";
  location_id: number | "";
  input_unit_id: number | "";
  input_qty: string;
  unit_cost: string;
  notes: string;
}

interface DocumentLinesEditorProps {
  lines: DocumentLineInput[];
  onChange: (lines: DocumentLineInput[]) => void;
  products: WmsProduct[];
  locations: WmsWarehouseLocation[];
  units: WmsUnit[];
  conversions: WmsUnitConversion[];
  locale: string;
  defaultLocationId?: number | null;
  disabled?: boolean;
  showUnitCost?: boolean;
}

function makeLineKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyDocumentLine(defaultLocationId?: number | null): DocumentLineInput {
  return {
    key: makeLineKey(),
    product_id: "",
    location_id: defaultLocationId ?? "",
    input_unit_id: "",
    input_qty: "1",
    unit_cost: "0",
    notes: "",
  };
}

export function DocumentLinesEditor({
  lines,
  onChange,
  products,
  locations,
  units,
  conversions,
  locale,
  defaultLocationId,
  disabled = false,
  showUnitCost = true,
}: DocumentLinesEditorProps) {
  const isAr = locale === "ar";

  const productMap = useMemo(() => {
    const map = new Map<number, WmsProduct>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const productOptions = useMemo(
    () =>
      products.map((p) => {
        const isNonTracked = p.product_type === "consumable" || p.track_inventory === false;
        const suffix = isNonTracked
          ? isAr
            ? " (استهلاكي - غير مخزني)"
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

  const unitMap = useMemo(() => {
    const map = new Map<number, WmsUnit>();
    for (const u of units) map.set(u.id, u);
    return map;
  }, [units]);

  const getAllowedUnitsForProduct = (productId: number | "") => {
    if (!productId) return units;
    const product = productMap.get(Number(productId));
    if (!product) return units;

    const allowedIds = new Set<number>([product.base_unit_id]);
    for (const conv of conversions) {
      if (conv.is_active === false) continue;
      if (conv.product_id && Number(conv.product_id) !== product.id) continue;
      if (Number(conv.to_unit_id) === product.base_unit_id) {
        allowedIds.add(Number(conv.from_unit_id));
      }
      if (Number(conv.from_unit_id) === product.base_unit_id) {
        allowedIds.add(Number(conv.to_unit_id));
      }
    }
    return units.filter((u) => allowedIds.has(u.id));
  };

  const getConversionFactor = (productId: number | "", inputUnitId: number | ""): number => {
    if (!productId || !inputUnitId) return 1;
    const product = productMap.get(Number(productId));
    if (!product) return 1;
    const baseId = product.base_unit_id;
    const inId = Number(inputUnitId);
    if (inId === baseId) return 1;

    const matchSpecific = conversions.find(
      (c) => c.is_active !== false && Number(c.product_id) === product.id && Number(c.from_unit_id) === inId && Number(c.to_unit_id) === baseId
    );
    if (matchSpecific) return Number(matchSpecific.conversion_factor) || 1;

    const matchGlobal = conversions.find(
      (c) => c.is_active !== false && !c.product_id && Number(c.from_unit_id) === inId && Number(c.to_unit_id) === baseId
    );
    if (matchGlobal) return Number(matchGlobal.conversion_factor) || 1;

    const reverseSpecific = conversions.find(
      (c) => c.is_active !== false && Number(c.product_id) === product.id && Number(c.from_unit_id) === baseId && Number(c.to_unit_id) === inId
    );
    if (reverseSpecific && Number(reverseSpecific.conversion_factor) > 0) {
      return 1 / Number(reverseSpecific.conversion_factor);
    }

    const reverseGlobal = conversions.find(
      (c) => c.is_active !== false && !c.product_id && Number(c.from_unit_id) === baseId && Number(c.to_unit_id) === inId
    );
    if (reverseGlobal && Number(reverseGlobal.conversion_factor) > 0) {
      return 1 / Number(reverseGlobal.conversion_factor);
    }

    return 1;
  };

  const updateLine = (index: number, patch: Partial<DocumentLineInput>) => {
    const next = [...lines];
    const current = { ...next[index], ...patch };

    if (patch.product_id !== undefined && patch.product_id !== next[index].product_id) {
      const prod = productMap.get(Number(patch.product_id));
      if (prod) {
        current.input_unit_id = prod.base_unit_id;
        if (showUnitCost) {
          const suggestedCost = Number(prod.last_purchase_cost || prod.standard_cost || 0);
          current.unit_cost = String(suggestedCost);
        }
      }
    }

    next[index] = current;
    onChange(next);
  };

  const handleAddLine = () => {
    onChange([...lines, createEmptyDocumentLine(defaultLocationId)]);
  };

  const handleRemoveLine = (index: number) => {
    if (lines.length <= 1) return;
    onChange(lines.filter((_, i) => i !== index));
  };

  const grandTotal = useMemo(() => {
    return lines.reduce((sum, line) => {
      const q = Number(line.input_qty) || 0;
      const c = Number(line.unit_cost) || 0;
      return sum + q * c;
    }, 0);
  }, [lines]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">
          {isAr ? "بنود المستند" : "Document Line Items"}
        </h3>
        {!disabled && (
          <button
            type="button"
            onClick={handleAddLine}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            {isAr ? "إضافة صنف" : "Add Line"}
          </button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-3 py-2.5 text-start w-64">{isAr ? "الصنف *" : "Product *"}</th>
              <th className="px-3 py-2.5 text-start w-44">{isAr ? "الموقع" : "Location"}</th>
              <th className="px-3 py-2.5 text-start w-36">{isAr ? "الوحدة *" : "Unit *"}</th>
              <th className="px-3 py-2.5 text-start w-28">{isAr ? "الكمية *" : "Qty *"}</th>
              {showUnitCost && (
                <>
                  <th className="px-3 py-2.5 text-start w-32">{isAr ? "تكلفة الوحدة" : "Unit Cost"}</th>
                  <th className="px-3 py-2.5 text-start w-32">{isAr ? "الإجمالي" : "Line Total"}</th>
                </>
              )}
              <th className="px-3 py-2.5 text-start">{isAr ? "ملاحظات" : "Notes"}</th>
              {!disabled && <th className="px-3 py-2.5 w-12" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {lines.map((line, index) => {
              const allowedUnits = getAllowedUnitsForProduct(line.product_id);
              const factor = getConversionFactor(line.product_id, line.input_unit_id);
              const qtyNum = Number(line.input_qty) || 0;
              const costNum = Number(line.unit_cost) || 0;
              const baseQty = qtyNum * factor;
              const lineTotal = qtyNum * costNum;
              const prod = line.product_id ? productMap.get(Number(line.product_id)) : undefined;
              const baseUnit = prod ? unitMap.get(prod.base_unit_id) : undefined;

              return (
                <tr key={line.key} className="align-top">
                  <td className="px-3 py-2.5">
                    <SearchableSelect
                      options={productOptions}
                      value={line.product_id}
                      onChange={(val) => updateLine(index, { product_id: val ? Number(val) : "" })}
                      placeholder={isAr ? "اختر الصنف..." : "Select product..."}
                      disabled={disabled}
                    />
                    {prod && (prod.product_type === "consumable" || prod.track_inventory === false) && (
                      <p className="mt-1 text-[11px] font-semibold text-amber-700">
                        {isAr
                          ? "⚠️ استهلاكي — لا يُسمح باستلامه أو صرفه مخزنياً؛ عدّل نوعه إلى «مخزني» من صفحة المنتجات"
                          : "⚠️ Consumable — cannot be stocked; switch to Storable in Products"}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-2.5">
                    <SearchableSelect
                      disabled={disabled}
                      options={locations.map((loc) => ({
                        value: loc.id,
                        label: `${loc.code} — ${loc.name}`,
                      }))}
                      value={line.location_id}
                      onChange={(val) =>
                        updateLine(index, {
                          location_id: val ? Number(val) : "",
                        })
                      }
                      allowClear
                      clearLabel={isAr ? "الموقع الافتراضي" : "Default Location"}
                      placeholder={isAr ? "الموقع الافتراضي" : "Default Location"}
                      menuMinWidth={210}
                    />
                  </td>

                  <td className="px-3 py-2.5">
                    <SearchableSelect
                      disabled={disabled || !line.product_id}
                      options={allowedUnits.map((u) => ({
                        value: u.id,
                        label: `${u.code} (${isAr ? u.name : u.name_en || u.name})`,
                      }))}
                      value={line.input_unit_id}
                      onChange={(val) =>
                        updateLine(index, {
                          input_unit_id: val ? Number(val) : "",
                        })
                      }
                      allowClear
                      clearLabel={isAr ? "— الوحدة —" : "— Unit —"}
                      placeholder={isAr ? "— الوحدة —" : "— Unit —"}
                      menuMinWidth={190}
                    />
                    {prod && line.input_unit_id && Number(line.input_unit_id) !== prod.base_unit_id && (
                      <p className="mt-1 text-[11px] text-indigo-600">
                        = {baseQty.toFixed(4)} {baseUnit?.code || ""}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-2.5">
                    <input
                      type="number"
                      min="0.0001"
                      step="any"
                      disabled={disabled}
                      value={line.input_qty}
                      onChange={(e) => updateLine(index, { input_qty: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-mono text-slate-900 outline-none focus:border-indigo-500 disabled:bg-slate-50"
                    />
                  </td>

                  {showUnitCost && (
                    <>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          disabled={disabled}
                          value={line.unit_cost}
                          onChange={(e) => updateLine(index, { unit_cost: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-mono text-slate-900 outline-none focus:border-indigo-500 disabled:bg-slate-50"
                        />
                      </td>
                      <td className="px-3 py-2.5 pt-4 font-mono text-xs font-semibold text-slate-900">
                        {lineTotal.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    </>
                  )}

                  <td className="px-3 py-2.5">
                    <input
                      type="text"
                      disabled={disabled}
                      value={line.notes}
                      onChange={(e) => updateLine(index, { notes: e.target.value })}
                      placeholder={isAr ? "ملاحظة..." : "Notes..."}
                      className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 disabled:bg-slate-50"
                    />
                  </td>

                  {!disabled && (
                    <td className="px-3 py-2.5 pt-3 text-center">
                      <button
                        type="button"
                        disabled={lines.length <= 1}
                        onClick={() => handleRemoveLine(index)}
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                        title={isAr ? "حذف البند" : "Remove line"}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          {showUnitCost && (
            <tfoot className="bg-slate-50/70 border-t border-slate-200">
              <tr>
                <td colSpan={5} className="px-4 py-3 text-end text-xs font-bold text-slate-700">
                  {isAr ? "إجمالي قيمة المستند:" : "Document Total:"}
                </td>
                <td className="px-3 py-3 font-mono text-sm font-bold text-indigo-700" colSpan={disabled ? 2 : 3}>
                  {grandTotal.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
