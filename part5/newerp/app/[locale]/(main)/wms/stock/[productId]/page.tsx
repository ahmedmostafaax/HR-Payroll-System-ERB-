"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, ArrowLeft, RefreshCw, PackageCheck, Coins, Warehouse, Tag } from "lucide-react";
import { PageHeader } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { RevalueStockModal } from "@/components/wms/RevalueStockModal";
import { JournalEntryLinkBadge } from "@/components/wms/JournalEntryLinkBadge";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { hasFreshApiCache } from "@/lib/apiCache";
import { wmsStockService, type WmsProductStockDetails } from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

export default function WmsProductStockDetailsPage() {
  const params = useParams();
  const locale = (params?.locale as string) || "ar";
  const productId = params?.productId as string;
  const isAr = locale === "ar";

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canRevalue = canWithWmsAccess(user, wmsAccess, "revalue:stockCost");
  const canReadProducts = canWithWmsAccess(user, wmsAccess, "read:products");

  const [details, setDetails] = useState<WmsProductStockDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revalueTarget, setRevalueTarget] = useState<{
    warehouse_id: number;
    warehouse_name: string;
    product_id: number;
    product_name: string;
    product_sku?: string;
    current_qty: number;
    current_unit_cost: number;
  } | null>(null);

  const loadDetails = useCallback(async () => {
    if (!productId) return;
    if (!hasFreshApiCache(`/wms/stock/products/${productId}`)) setLoading(true);
    setError(null);
    try {
      const data = await wmsStockService.getProductStockDetails(productId);
      setDetails(data);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل تفاصيل المخزون" : "Failed to load product stock");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [productId, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadDetails();
    });
    return () => {
      active = false;
    };
  }, [loadDetails]);

  if (loading) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            {isAr ? "جاري تحميل بطاقة الصنف..." : "Loading product stock details..."}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  if (error || !details) {
    return (
      <WmsRoleGuard permission="read:stock">
        <div className="p-6">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
            {error || (isAr ? "الصنف غير موجود" : "Product not found")}
          </div>
        </div>
      </WmsRoleGuard>
    );
  }

  const { product, summary, warehouseCosts, locationBalances, recentMovements, revaluations } = details;
  const productName = isAr ? product.name : product.name_en || product.name;

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-6">
        <PageHeader
          title={productName}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "أرصدة المخزون" : "Stock Balances", href: `/${locale}/wms/stock` },
            { label: product.sku },
          ]}
        />

        <div className="-mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <Link
            href={`/${locale}/wms/stock`}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
          >
            {isAr ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowLeft className="h-3.5 w-3.5" />}
            {isAr ? "العودة لأرصدة المخزون" : "Back to Stock Balances"}
          </Link>
          {canReadProducts && (
            <Link
              href={`/${locale}/wms/products/${productId}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 transition-colors"
            >
              {isAr ? "بيانات المنتج والوحدات والتسعير" : "Product Setup & Pricing"}
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{isAr ? "إجمالي الكمية المتوفرة" : "Total On-Hand Qty"}</span>
              <PackageCheck className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {Number(summary.total_on_hand_qty || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}{" "}
              <span className="font-sans text-xs font-medium text-slate-400">
                {product.baseUnit?.code || ""}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{isAr ? "إجمالي قيمة المخزون" : "Total Inventory Value"}</span>
              <Coins className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-emerald-700">
              {Number(summary.total_inventory_value || 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{isAr ? "المخازن النشطة للصنف" : "Warehouses Holding Stock"}</span>
              <Warehouse className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {warehouseCosts.length}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{isAr ? "سعر البيع المستقل" : "Independent Selling Price"}</span>
              <Tag className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {Number(product.selling_price || 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
          </div>
        </div>

        {/* Warehouse Cost Valuation Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            {isAr ? "تكلفة وتقييم المخزون حسب المخزن" : "Valuation & Cost by Warehouse"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "المخزن" : "Warehouse"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "متوسط التكلفة الحالي" : "Current Unit Cost"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "إجمالي القيمة" : "Total Value"}</th>
                  {canRevalue && <th className="px-3 py-2.5 text-end">{isAr ? "إجراء" : "Action"}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {warehouseCosts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-xs text-slate-400">
                      {isAr ? "لا توجد أرصدة مسجلة في المخازن بعد" : "No warehouse cost records yet"}
                    </td>
                  </tr>
                ) : (
                  warehouseCosts.map((wc) => {
                    const qty = Number(wc.total_on_hand_qty || 0);
                    return (
                      <tr key={wc.id}>
                        <td className="px-3 py-2.5 font-medium text-slate-800">
                          {wc.warehouse?.code} — {wc.warehouse?.name}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-900">
                          {qty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                          {Number(wc.current_unit_cost || 0).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 4,
                          })}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold text-indigo-700">
                          {Number(wc.total_value || 0).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        {canRevalue && (
                          <td className="px-3 py-2.5 text-end">
                            {qty > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevalueTarget({
                                    warehouse_id: wc.warehouse_id,
                                    warehouse_name: wc.warehouse?.name || "",
                                    product_id: product.id,
                                    product_name: productName,
                                    product_sku: product.sku,
                                    current_qty: qty,
                                    current_unit_cost: Number(wc.current_unit_cost || 0),
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                {isAr ? "إعادة تقييم المخزون الحالي" : "Revalue Current Stock"}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Storage Locations Breakdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            {isAr ? "توزيع الكميات على مواقع التخزين" : "Balances by Storage Location"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "المخزن" : "Warehouse"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الموقع" : "Location"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "تكلفة الوحدة الموحدة" : "Unit Cost"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {locationBalances.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-xs text-slate-400">
                      {isAr ? "لا توجد أرصدة مواقع مسجلة" : "No location balances"}
                    </td>
                  </tr>
                ) : (
                  locationBalances.map((lb) => (
                    <tr key={lb.id}>
                      <td className="px-3 py-2.5 text-slate-700">
                        {lb.warehouse?.code} — {lb.warehouse?.name}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {lb.location?.code} — {lb.location?.name}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-900">
                        {Number(lb.on_hand_qty || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                        {Number(lb.avg_unit_cost || 0).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 4,
                        })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Manual Revaluation Audit Log */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            {isAr ? "سجل أحداث إعادة التقييم اليدوي" : "Manual Stock Revaluation History"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الرقم المرجعي" : "Reference"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "المخزن" : "Warehouse"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "تاريخ السريان" : "Date"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الكمية المتأثرة" : "Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "التكلفة السابقة ← الجديدة" : "Old -> New Cost"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "فرق القيمة" : "Diff"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "السبب" : "Reason"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "القيد" : "Journal"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {revaluations.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center text-xs text-slate-400">
                      {isAr ? "لا توجد عمليات إعادة تقييم يدوية" : "No manual revaluations recorded"}
                    </td>
                  </tr>
                ) : (
                  revaluations.map((rv) => {
                    const diff = Number(rv.value_difference || 0);
                    return (
                      <tr key={rv.id}>
                        <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                          {rv.revaluation_number}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-700">{rv.warehouse?.name}</td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{rv.effective_date}</td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                          {Number(rv.quantity_affected).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                          {Number(rv.previous_unit_cost).toFixed(4)} →{" "}
                          <span className="font-bold text-indigo-700">{Number(rv.new_unit_cost).toFixed(4)}</span>
                        </td>
                        <td
                          className={`px-3 py-2.5 font-mono text-xs font-bold ${
                            diff >= 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {diff > 0 ? "+" : ""}
                          {diff.toFixed(2)}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-600">{rv.reason}</td>
                        <td className="px-3 py-2.5">
                          <JournalEntryLinkBadge
                            journalEntry={rv.journalEntry}
                            journalEntryId={rv.journal_entry_id}
                            locale={locale}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Movements */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            {isAr ? "أحدث حركات الصنف" : "Recent Movements"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 text-start">{isAr ? "رقم الحركة" : "Movement #"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "النوع" : "Type"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "التاريخ" : "Date"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "المخزن / الموقع" : "Warehouse / Loc"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الكمية" : "Qty"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "تكلفة الوحدة" : "Unit Cost"}</th>
                  <th className="px-3 py-2.5 text-start">{isAr ? "الرصيد بعد" : "After Qty"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentMovements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-xs text-slate-400">
                      {isAr ? "لا توجد حركات مسجلة بعد" : "No movements recorded yet"}
                    </td>
                  </tr>
                ) : (
                  recentMovements.map((m) => (
                    <tr key={m.id}>
                      <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-800">
                        {m.movement_number}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            m.direction === "in"
                              ? "bg-emerald-50 text-emerald-700"
                              : m.direction === "out"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          {m.movement_type}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{m.posting_date}</td>
                      <td className="px-3 py-2.5 text-xs text-slate-700">
                        {m.warehouse?.name}
                        {m.location ? ` / ${m.location.code}` : ""}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs font-bold text-slate-900">
                        {Number(m.signed_qty_base) > 0 ? "+" : ""}
                        {Number(m.signed_qty_base).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-700">
                        {Number(m.unit_cost).toFixed(4)}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                        {Number(m.balance_after_qty).toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <RevalueStockModal
          isOpen={!!revalueTarget}
          onClose={() => setRevalueTarget(null)}
          onSuccess={loadDetails}
          locale={locale}
          target={revalueTarget}
        />
      </div>
    </WmsRoleGuard>
  );
}
