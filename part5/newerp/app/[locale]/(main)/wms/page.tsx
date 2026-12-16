"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Building2,
  ClipboardCheck,
  Info,
  Package,
  PackageCheck,
  PackageMinus,
  PackageX,
  RefreshCw,
  Warehouse,
} from "lucide-react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CompanyFilterSelect, PageHeader, SearchableSelect } from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import Loading from "@/components/ui/Loading";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { hasFreshApiCache, invalidateCacheByPrefix, peekApiCacheData } from "@/lib/apiCache";
import {
  wmsDashboardService,
  wmsWarehouseService,
  type WmsDashboardSummary,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify, type ApiErrorLike } from "@/lib/toast";

type DatePreset = "all" | "today" | "yesterday" | "this_week" | "this_month" | "this_year" | "custom";

const emptySubscribe = () => () => {};
const CHART_COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#0ea5e9", "#8b5cf6", "#ec4899"];

export default function WmsDashboardPage() {
  const params = useParams();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";
  const companyFilter = useCompanyFilter(isAr);
  const wmsAccess = useWmsAccessStore((s) => s.data);

  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [warehousesList, setWarehousesList] = useState<WmsWarehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState<string>("");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<WmsDashboardSummary | null>(null);

  useEffect(() => {
    wmsWarehouseService
      .getAll({ limit: 500 })
      .then((res) => setWarehousesList(res.data || []))
      .catch(() => setWarehousesList([]));
  }, []);

  const loadSummary = useCallback(async () => {
    const queryParams = {
      ...companyFilter.companyParam,
      ...(warehouseId ? { warehouse_id: warehouseId } : {}),
      date_preset: datePreset,
      ...(datePreset === "custom" && fromDate ? { from_date: fromDate } : {}),
      ...(datePreset === "custom" && toDate ? { to_date: toDate } : {}),
    };
    const cachedEnvelope = peekApiCacheData<{ data?: WmsDashboardSummary } | WmsDashboardSummary>(
      "/wms/dashboard",
      queryParams
    );
    if (cachedEnvelope) {
      const payload =
        (cachedEnvelope as { data?: WmsDashboardSummary })?.data ??
        (cachedEnvelope as WmsDashboardSummary);
      setSummary(payload);
    }
    if (!hasFreshApiCache("/wms/dashboard", queryParams)) setLoading(true);
    setError(null);
    try {
      const data = await wmsDashboardService.getSummary(queryParams);
      setSummary(data);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل المؤشرات" : "Failed to load metrics");
      setError(msg);
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setLoading(false);
    }
  }, [companyFilter.companyParam, warehouseId, datePreset, fromDate, toDate, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadSummary();
    });
    return () => {
      active = false;
    };
  }, [loadSummary]);

  const dateButtons: { key: DatePreset; labelAr: string; labelEn: string }[] = useMemo(
    () => [
      { key: "all", labelAr: "الكل", labelEn: "All Time" },
      { key: "today", labelAr: "اليوم", labelEn: "Today" },
      { key: "yesterday", labelAr: "أمس", labelEn: "Yesterday" },
      { key: "this_week", labelAr: "هذا الأسبوع", labelEn: "This Week" },
      { key: "this_month", labelAr: "هذا الشهر", labelEn: "This Month" },
      { key: "this_year", labelAr: "هذه السنة", labelEn: "This Year" },
      { key: "custom", labelAr: "فترة مخصصة", labelEn: "Custom" },
    ],
    []
  );

  const kpis = summary?.kpis;
  const currency = summary?.currency || "EGP";
  const trends = summary?.trends || [];
  const valByWh = summary?.valuationByWarehouse || [];
  const valByCat = summary?.valuationByCategory || [];
  const topMoving = summary?.topMovingProducts || [];
  const mostReceived = summary?.mostReceivedProducts || [];
  const mostIssued = summary?.mostIssuedProducts || [];
  const lowStock = summary?.lowStockProducts || [];
  const recentMovements = summary?.recentMovements || [];

  return (
    <WmsRoleGuard permission="read:wmsDashboard">
      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageHeader
            title={isAr ? "لوحة تحكم وتحليلات المخازن" : "WMS Dashboard & Analytics"}
            breadcrumbs={[
              { label: isAr ? "الرئيسية" : "Home", href: `/${locale}/dashpord` },
              { label: isAr ? "المخازن" : "WMS" },
            ]}
          />
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                invalidateCacheByPrefix(["/wms/dashboard", "/wms/warehouses"]);
                void loadSummary();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 shadow-xs transition-all active:scale-95"
              title={isAr ? "تحديث البيانات من السيرفر" : "Force Refresh"}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span>{isAr ? "تحديث" : "Refresh"}</span>
            </button>
            <Link
              href={`/${locale}/wms/reports`}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm transition-all active:scale-95"
            >
              <BarChart3 className="h-4 w-4" />
              {isAr ? "تقارير المخازن والتصدير" : "Reports & Excel Export"}
            </Link>
          </div>
        </div>

        {/* Role & Scope Banner */}
        {wmsAccess?.wmsRole && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-sm">
            <div className="flex items-center gap-2 text-indigo-800 font-semibold">
              <Building2 className="h-4 w-4 text-indigo-600" />
              <span>
                {isAr
                  ? `ملف المخازن الخاص بك: ${wmsAccess.wmsRoleLabel ?? "مدير مخزن"}`
                  : `Your WMS Profile: Warehouse Manager`}
              </span>
            </div>
            <span className="text-xs font-medium text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
              {wmsAccess.hasBroadWarehouseAccess
                ? isAr
                  ? "صلاحية شاملة لجميع مخازن الشركة"
                  : "All company warehouses"
                : isAr
                ? `مقيد بـ ${wmsAccess.allowedWarehouseIds?.length ?? 0} مخزن`
                : `Scoped to ${wmsAccess.allowedWarehouseIds?.length ?? 0} warehouse(s)`}
            </span>
          </div>
        )}

        {/* Distinction Notice: Stock Issues vs Sales */}
        {summary?.hasSalesModule === false && (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-2.5 text-xs text-sky-900">
            <Info className="h-4 w-4 shrink-0 text-sky-600 mt-0.5" />
            <span>
              {isAr
                ? "تنبيه تحليلي: لا يوجد نظام مبيعات مفعّل في النظام حالياً. جميع أرقام الصرف وحركات الخروج تمثل أذون الصرف المخزني والاستهلاك الداخلي وصرف الأقسام/الموظفين فقط، ولا تمثل مبيعات."
                : "Analytics note: No external Sales module is active in this ERP. Outgoing quantities and issues strictly represent internal stock issues, department consumption, and scrap—not sales."}
            </span>
          </div>
        )}

        {/* Filters Row */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center gap-3">
            <CompanyFilterSelect
              visible={companyFilter.isSuperAdmin}
              options={companyFilter.companyOptions}
              value={companyFilter.selectedCompanyId}
              onChange={(v) => {
                companyFilter.setSelectedCompanyId(v);
                setWarehouseId("");
              }}
              isAr={isAr}
              className="mb-0"
            />
            <div className="min-w-[240px]">
              <SearchableSelect
                options={warehousesList.map((w) => ({
                  value: String(w.id),
                  label: `${w.code} — ${w.name}`,
                  searchText: `${w.code} ${w.name}`,
                }))}
                value={warehouseId}
                onChange={(val) => setWarehouseId(String(val ?? ""))}
                allowClear
                clearLabel={isAr ? "جميع المخازن المصرح بها" : "All Authorized Warehouses"}
                placeholder={isAr ? "جميع المخازن المصرح بها" : "All Authorized Warehouses"}
                searchPlaceholder={isAr ? "بحث عن مخزن..." : "Search warehouse..."}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs font-bold text-slate-500 me-1">
              {isAr ? "الفترة:" : "Date Filter:"}
            </span>
            {dateButtons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setDatePreset(btn.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  datePreset === btn.key
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {isAr ? btn.labelAr : btn.labelEn}
              </button>
            ))}

            {datePreset === "custom" && (
              <div className="flex flex-wrap items-center gap-2 ms-auto">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800"
                />
                <span className="text-xs text-slate-400">→</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-800"
                />
              </div>
            )}
          </div>
        </div>

        {loading && !summary ? (
          <Loading className="min-h-[240px]" />
        ) : error && !summary ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">{error}</div>
        ) : (
          <>
            {/* 10 Real KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>{isAr ? "المخازن" : "Warehouses"}</span>
                  <Warehouse className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-black text-slate-900">{kpis?.totalWarehouses ?? 0}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {isAr ? `النشطة: ${kpis?.activeWarehouses ?? 0} | المواقع: ${kpis?.totalLocations ?? 0}` : `Active: ${kpis?.activeWarehouses ?? 0} | Bins: ${kpis?.totalLocations ?? 0}`}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>{isAr ? "الأصناف النشطة" : "Active Products"}</span>
                  <Package className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-black text-slate-900">{kpis?.activeProducts ?? 0}</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {isAr ? `الإجمالي المعرف: ${kpis?.totalProducts ?? 0}` : `Total SKUs: ${kpis?.totalProducts ?? 0}`}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>{isAr ? "إجمالي كمية المخزون" : "Total Stock Qty"}</span>
                  <Boxes className="h-4 w-4 text-sky-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-black text-slate-900">
                  {Number(kpis?.currentStockQty ?? 0).toLocaleString()}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {isAr ? "بالوحدات الأساسية" : "Base units on-hand"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>{isAr ? "إجمالي قيمة المخزون" : "Inventory Valuation"}</span>
                  <Boxes className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="mt-2 font-mono text-xl font-black text-indigo-700">
                  {Number(kpis?.totalInventoryValuation ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} {currency}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {isAr ? "بحسب متوسط التكلفة" : "Current WAC subledger"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <span>{isAr ? "أصناف صفرية / نواقص" : "Zero / Low Stock"}</span>
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                </div>
                <div className="mt-2 flex items-baseline gap-2 font-mono text-xl font-black">
                  <span className="text-amber-600">{kpis?.lowStockProductsCount ?? lowStock.length}</span>
                  <span className="text-slate-300">/</span>
                  <span className="text-rose-600 inline-flex items-center gap-1">
                    <PackageX className="h-4 w-4" />
                    {kpis?.zeroStockProductsCount ?? 0}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  {isAr ? "منخفض / رصيد صفر" : "Low / Zero stock"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Link href={`/${locale}/wms/receipts`} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-center gap-3 hover:border-emerald-300 transition">
                <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600">
                  <PackageCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">{isAr ? "أذون الاستلام المؤكدة" : "Goods Received"}</p>
                  <p className="text-lg font-bold text-slate-900">
                    {kpis?.goodsReceivedCount ?? 0}{" "}
                    <span className="text-xs font-mono text-emerald-600">
                      (+{Number(kpis?.totalIncomingQty ?? 0).toLocaleString()})
                    </span>
                  </p>
                </div>
              </Link>

              <Link href={`/${locale}/wms/issues`} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-center gap-3 hover:border-rose-300 transition">
                <div className="rounded-lg bg-rose-50 p-2.5 text-rose-600">
                  <PackageMinus className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">{isAr ? "أذون الصرف والاستهلاك" : "Stock Issues"}</p>
                  <p className="text-lg font-bold text-slate-900">
                    {kpis?.stockIssuedCount ?? 0}{" "}
                    <span className="text-xs font-mono text-rose-600">
                      (-{Number(kpis?.totalOutgoingQty ?? 0).toLocaleString()})
                    </span>
                  </p>
                </div>
              </Link>

              <Link href={`/${locale}/wms/transfers`} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-center gap-3 hover:border-indigo-300 transition">
                <div className="rounded-lg bg-indigo-50 p-2.5 text-indigo-600">
                  <ArrowLeftRight className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">{isAr ? "التحويلات المخزنية" : "Transfers"}</p>
                  <p className="text-lg font-bold text-slate-900">{kpis?.transfersCount ?? 0}</p>
                </div>
              </Link>

              <Link href={`/${locale}/wms/adjustments`} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-center gap-3 hover:border-amber-300 transition">
                <div className="rounded-lg bg-amber-50 p-2.5 text-amber-600">
                  <ClipboardCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-medium">{isAr ? "التسويات المعتمدة" : "Adjustments"}</p>
                  <p className="text-lg font-bold text-slate-900">{kpis?.adjustmentsCount ?? 0}</p>
                </div>
              </Link>
            </div>

            {/* Recharts Analytics Grid */}
            {mounted && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 1. Incoming vs Outgoing Trends */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">
                    {isAr ? "حركة الوارد مقابل الصادر عبر الزمن (كميات)" : "Incoming vs Outgoing Stock Over Time"}
                  </h3>
                  {trends.length === 0 ? (
                    <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
                      {isAr ? "لا توجد حركات مخزنية في الفترة المحددة" : "No movements in selected period"}
                    </div>
                  ) : (
                    <div className="h-[260px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={trends}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="in_qty" name={isAr ? "وارد" : "Incoming"} fill="#10b981" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="out_qty" name={isAr ? "صادر" : "Outgoing"} fill="#f43f5e" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* 2. Cumulative Period Stock Value Change */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">
                    {isAr ? "صافي التغير التراكمي لقيمة المخزون خلال الفترة" : "Net Stock Value Change Over Time"}
                  </h3>
                  {trends.length === 0 ? (
                    <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
                      {isAr ? "لا توجد بيانات مالية في الفترة المحددة" : "No value changes in selected period"}
                    </div>
                  ) : (
                    <div className="h-[260px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height={260}>
                        <LineChart data={trends}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Legend />
                          <Line
                            type="monotone"
                            dataKey="cumulative_period_value"
                            name={isAr ? `صافي القيمة (${currency})` : `Net Value (${currency})`}
                            stroke="#4f46e5"
                            strokeWidth={2.5}
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* 3. Valuation by Warehouse */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">
                    {isAr ? "توزيع قيمة المخزون حسب المخزن" : "Inventory Valuation by Warehouse"}
                  </h3>
                  {valByWh.length === 0 ? (
                    <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
                      {isAr ? "لا توجد أرصدة مقيمة بعد" : "No valued inventory yet"}
                    </div>
                  ) : (
                    <div className="h-[260px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={valByWh}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="total_value" name={isAr ? `القيمة (${currency})` : `Valuation (${currency})`} fill="#4f46e5" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* 4. Valuation by Category */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="mb-3 text-sm font-bold text-slate-900">
                    {isAr ? "توزيع قيمة المخزون حسب التصنيف" : "Inventory Valuation by Category"}
                  </h3>
                  {valByCat.length === 0 ? (
                    <div className="flex h-[260px] items-center justify-center text-xs text-slate-400">
                      {isAr ? "لا توجد بيانات تصنيفات بعد" : "No category valuation data yet"}
                    </div>
                  ) : (
                    <div className="h-[260px] w-full min-w-0">
                      <ResponsiveContainer width="100%" height={260}>
                        <PieChart>
                          <Pie
                            data={valByCat}
                            dataKey="total_value"
                            nameKey="category"
                            cx="50%"
                            cy="50%"
                            outerRadius={90}
                            label
                          >
                            {valByCat.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Most Received, Most Issued (Non-Sales), & Top Moving Tables */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  {isAr ? "الأصناف الأكثر استلاماً" : "Most Received Products"}
                </h3>
                {mostReceived.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">{isAr ? "لا توجد استلامات" : "No receipts"}</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {mostReceived.map((p) => (
                      <div key={p.product_id} className="flex items-center justify-between py-2">
                        <div>
                          <Link href={`/${locale}/wms/stock/${p.product_id}`} className="font-semibold text-indigo-600 hover:underline">
                            {p.name}
                          </Link>
                          <div className="font-mono text-[11px] text-slate-400">{p.sku}</div>
                        </div>
                        <span className="font-mono font-bold text-emerald-700">+{p.received_qty}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  {isAr ? "الأصناف الأكثر صرفاً (استهلاك داخلي)" : "Most Issued Products (Internal Issues)"}
                </h3>
                {mostIssued.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">{isAr ? "لا توجد أذون صرف" : "No stock issues"}</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {mostIssued.map((p) => (
                      <div key={p.product_id} className="flex items-center justify-between py-2">
                        <div>
                          <Link href={`/${locale}/wms/stock/${p.product_id}`} className="font-semibold text-indigo-600 hover:underline">
                            {p.name}
                          </Link>
                          <div className="font-mono text-[11px] text-slate-400">{p.sku}</div>
                        </div>
                        <span className="font-mono font-bold text-rose-700">-{p.issued_qty}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  {isAr ? "الأصناف الأعلى دوراناً وحركة" : "Top Moving Products"}
                </h3>
                {topMoving.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">{isAr ? "لا توجد حركات" : "No movements"}</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {topMoving.map((p) => (
                      <div key={p.product_id} className="flex items-center justify-between py-2">
                        <div>
                          <Link href={`/${locale}/wms/stock/${p.product_id}`} className="font-semibold text-indigo-600 hover:underline">
                            {p.name}
                          </Link>
                          <div className="text-[11px] text-slate-400">{p.movements_count} {isAr ? "حركات" : "moves"}</div>
                        </div>
                        <span className="font-mono font-bold text-slate-900">{p.total_qty}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Low Stock Alerts & Recent Movements */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">{isAr ? "تنبيهات انخفاض المخزون" : "Low-Stock Alerts"}</h3>
                  <Link href={`/${locale}/wms/reports`} className="text-xs font-semibold text-indigo-600 hover:underline">
                    {isAr ? "التقرير الكامل" : "Full Report"}
                  </Link>
                </div>
                {lowStock.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">{isAr ? "جميع الأرصدة فوق حد إعادة الطلب" : "No low-stock alerts"}</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {lowStock.slice(0, 6).map((item, idx) => (
                      <div key={`${item.warehouse_id}-${item.product_id}-${idx}`} className="flex items-center justify-between py-2">
                        <div>
                          <Link href={`/${locale}/wms/stock/${item.product_id}`} className="font-semibold text-slate-900 hover:text-indigo-600">
                            {item.name}
                          </Link>
                          <div className="text-[11px] text-slate-400">{item.warehouse_name} ({item.sku})</div>
                        </div>
                        <div className="text-end font-mono">
                          <span className="font-bold text-amber-600">{item.on_hand_qty}</span>
                          <span className="text-slate-400"> / {item.reorder_point}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">{isAr ? "أحدث حركات المخزون" : "Recent Stock Movements"}</h3>
                  <Link href={`/${locale}/wms/movements`} className="text-xs font-semibold text-indigo-600 hover:underline">
                    {isAr ? "السجل الكامل" : "View Ledger"}
                  </Link>
                </div>
                {recentMovements.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">{isAr ? "لا توجد حركات بعد" : "No movements yet"}</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {recentMovements.slice(0, 6).map((m) => (
                      <div key={m.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="font-semibold text-slate-900">{m.product?.name}</div>
                          <div className="text-[11px] text-slate-400">
                            {m.warehouse?.name} · {m.movement_type} · {m.posting_date}
                          </div>
                        </div>
                        <span className={`font-mono font-bold ${Number(m.signed_qty_base) > 0 ? "text-emerald-600" : Number(m.signed_qty_base) < 0 ? "text-rose-600" : "text-indigo-600"}`}>
                          {Number(m.signed_qty_base) > 0 ? "+" : ""}
                          {m.signed_qty_base}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </WmsRoleGuard>
  );
}
