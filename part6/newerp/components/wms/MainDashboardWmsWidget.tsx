"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Boxes, Warehouse } from "lucide-react";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { wmsDashboardService, type WmsDashboardSummary } from "@/lib/services";

export function MainDashboardWmsWidget({ locale }: { locale: string }) {
  const isAr = locale === "ar";
  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWms = useWmsAccessStore((s) => s.load);

  const [summary, setSummary] = useState<WmsDashboardSummary | null>(null);

  useEffect(() => {
    loadWms();
  }, [loadWms]);

  const hasAccess = canWithWmsAccess(user, wmsAccess, "read:wmsDashboard");

  useEffect(() => {
    if (!hasAccess) return;
    wmsDashboardService
      .getSummary({ date_preset: "this_month" })
      .then((res) => setSummary(res))
      .catch(() => setSummary(null));
  }, [hasAccess]);

  if (!hasAccess || !summary) return null;

  const lowCount = summary.kpis.lowStockProductsCount ?? summary.lowStockProducts.length;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Warehouse className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isAr ? "ملخص المخازن والمستودعات (هذا الشهر)" : "Warehouse Inventory Summary (This Month)"}
            </h3>
            <p className="text-xs text-slate-500">
              {isAr ? "أرصدة حية متصلة بدفتر المخازن" : "Live balances from WMS subledger"}
            </p>
          </div>
        </div>

        <Link
          href={`/${locale}/wms`}
          className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
        >
          {isAr ? "لوحة المخازن" : "Open WMS"}
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "قيمة المخزون الحالية" : "Total Inventory Value"}</span>
            <Boxes className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 font-mono text-lg font-black text-slate-900">
            {Number(summary.kpis.totalInventoryValuation || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} {summary.currency || "EGP"}
          </div>
          <div className="text-[11px] text-slate-500">
            {isAr ? `الكمية المتاحة: ${summary.kpis.currentStockQty}` : `On-hand: ${summary.kpis.currentStockQty}`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isAr ? "تنبيهات نقص المخزون" : "Low-Stock Alerts"}</span>
            <AlertTriangle className={`h-4 w-4 ${lowCount > 0 ? "text-amber-600" : "text-emerald-600"}`} />
          </div>
          <div className={`mt-1.5 font-mono text-lg font-black ${lowCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>
            {lowCount}
          </div>
          <Link href={`/${locale}/wms/reports`} className="text-[11px] font-semibold text-indigo-600 hover:underline">
            {isAr ? "مراجعة تقرير النواقص" : "Review low stock"}
          </Link>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
          <div className="text-xs text-slate-500 mb-1">
            {isAr ? "أحدث حركات الشهر" : "Recent Movements"}
          </div>
          {summary.recentMovements.length === 0 ? (
            <div className="text-xs text-slate-400">{isAr ? "لا توجد حركات حديثة" : "No recent moves"}</div>
          ) : (
            <div className="space-y-1 text-[11px]">
              {summary.recentMovements.slice(0, 3).map((m) => (
                <div key={m.id} className="flex items-center justify-between truncate">
                  <span className="truncate text-slate-700">{m.product?.name}</span>
                  <span className={`font-mono font-bold ${Number(m.signed_qty_base) > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {Number(m.signed_qty_base) > 0 ? "+" : ""}
                    {m.signed_qty_base}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
