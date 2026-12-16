"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BarChart3, AlertTriangle, RefreshCw, Layers, ArrowLeftRight } from "lucide-react";
import {
  CompanyFilterSelect,
  DataTable,
  PageHeader,
  SearchableSelect,
  type DataTableColumn,
} from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { JournalEntryLinkBadge } from "@/components/wms/JournalEntryLinkBadge";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { hasFreshApiCache } from "@/lib/apiCache";
import {
  wmsProductService,
  wmsReportsService,
  wmsWarehouseService,
  type WmsProduct,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

type ReportTab = "valuation" | "movements" | "low-stock" | "performance" | "revaluations";
type DatePreset = "all" | "today" | "yesterday" | "this_week" | "this_month" | "this_year" | "custom";

interface ReportDisplayRow {
  id: number | string;
  sku?: string;
  product_id?: number;
  product_name?: string;
  unit_code?: string;
  warehouse_name?: string;
  warehouse_code?: string;
  location_name?: string;
  quantity?: number;
  unit_cost?: number;
  total_value?: number;
  posting_date?: string;
  movement_type?: string;
  inbound_qty?: number;
  outbound_qty?: number;
  reference_type?: string;
  reference_id?: number;
  user_name?: string;
  current_qty?: number;
  reorder_point?: number;
  suggested_reorder_qty?: number;
  is_zero_stock?: boolean;
  incoming_qty?: number;
  outgoing_qty?: number;
  transfers_count?: number;
  adjustments_count?: number;
  current_valuation?: number;
  effective_date?: string;
  previous_unit_cost?: number;
  new_unit_cost?: number;
  quantity_affected?: number;
  value_difference?: number;
  reason?: string;
  journal_entry_id?: number | null;
  journal_posting_number?: string;
}

const DATE_PRESET_LABELS: Record<DatePreset, { ar: string; en: string }> = {
  all: { ar: "الكل", en: "All" },
  today: { ar: "اليوم", en: "Today" },
  yesterday: { ar: "أمس", en: "Yesterday" },
  this_week: { ar: "هذا الأسبوع", en: "This Week" },
  this_month: { ar: "هذا الشهر", en: "This Month" },
  this_year: { ar: "هذه السنة", en: "This Year" },
  custom: { ar: "فترة مخصصة", en: "Custom Range" },
};

export default function WmsReportsPage() {
  const params = useParams();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";
  const companyFilter = useCompanyFilter(isAr);

  const [activeTab, setActiveTab] = useState<ReportTab>("valuation");
  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [products, setProducts] = useState<WmsProduct[]>([]);

  // Shared authorized filters
  const [warehouseId, setWarehouseId] = useState("");
  const [productId, setProductId] = useState("");
  const [valuationView, setValuationView] = useState<"location" | "warehouse">("warehouse");
  const [datePreset, setDatePreset] = useState<DatePreset>("this_month");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [keyword, setKeyword] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<ReportDisplayRow[]>([]);
  const [summaryMeta, setSummaryMeta] = useState<Record<string, number>>({});

  useEffect(() => {
    wmsWarehouseService
      .getAll({ limit: 500 })
      .then((res) => setWarehouses(res.data || []))
      .catch(() => setWarehouses([]));
    wmsProductService
      .getAllPaged()
      .then((list) => setProducts(list))
      .catch(() => setProducts([]));
  }, []);

  const loadReport = useCallback(async () => {
    const commonParams: Record<string, unknown> = {
      ...companyFilter.companyParam,
      ...(warehouseId ? { warehouse_id: warehouseId } : {}),
      ...(productId ? { product_id: productId } : {}),
      ...(keyword ? { keyword } : {}),
      date_preset: datePreset,
      ...(datePreset === "custom" && fromDate ? { from_date: fromDate } : {}),
      ...(datePreset === "custom" && toDate ? { to_date: toDate } : {}),
    };
    const reportPathMap: Record<ReportTab, string> = {
      valuation: "/wms/reports/valuation",
      movements: "/wms/reports/movements",
      "low-stock": "/wms/reports/low-stock",
      performance: "/wms/reports/warehouse-performance",
      revaluations: "/wms/reports/revaluations",
    };
    const reportParams =
      activeTab === "valuation" ? { ...commonParams, view: valuationView } : commonParams;
    if (!hasFreshApiCache(reportPathMap[activeTab], reportParams)) setLoading(true);
    setError(null);

    try {
      if (activeTab === "valuation") {
        const res = await wmsReportsService.getValuation({ ...commonParams, view: valuationView });
        setRows(res.rows || []);
        setSummaryMeta(res.summary || {});
      } else if (activeTab === "movements") {
        const res = await wmsReportsService.getMovements(commonParams);
        setRows(res.rows || []);
        setSummaryMeta(res.summary || {});
      } else if (activeTab === "low-stock") {
        const res = await wmsReportsService.getLowStock(commonParams);
        setRows(res.rows || []);
        setSummaryMeta(res.summary || {});
      } else if (activeTab === "performance") {
        const res = await wmsReportsService.getWarehousePerformance(commonParams);
        setRows(res.rows || []);
        setSummaryMeta({});
      } else {
        const res = await wmsReportsService.getRevaluations(commonParams);
        setRows(res.rows || []);
        setSummaryMeta({});
      }
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر جلب التقرير" : "Failed to load report");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [activeTab, companyFilter.companyParam, warehouseId, productId, keyword, valuationView, datePreset, fromDate, toDate, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadReport();
    });
    return () => {
      active = false;
    };
  }, [loadReport]);

  const tabs: Array<{
    key: ReportTab;
    labelAr: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "valuation", labelAr: "تقييم المخزون", labelEn: "Stock Valuation", icon: Layers },
    { key: "movements", labelAr: "حركات المخزون", labelEn: "Stock Movements", icon: ArrowLeftRight },
    { key: "low-stock", labelAr: "النواقص وإعادة الطلب", labelEn: "Low Stock", icon: AlertTriangle },
    { key: "performance", labelAr: "أداء المخازن", labelEn: "Warehouse Performance", icon: BarChart3 },
    { key: "revaluations", labelAr: "إعادة التقييم اليدوي", labelEn: "Manual Revaluations", icon: RefreshCw },
  ];

  const valuationCols: DataTableColumn<ReportDisplayRow>[] = useMemo(
    () => [
      { key: "sku", label: "SKU", render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
      {
        key: "product_name",
        label: isAr ? "الصنف" : "Product",
        render: (r) => (
          <Link href={`/${locale}/wms/stock/${r.product_id}`} className="font-semibold text-indigo-600 hover:underline">
            {r.product_name}
          </Link>
        ),
      },
      { key: "warehouse_name", label: isAr ? "المخزن" : "Warehouse" },
      { key: "location_name", label: isAr ? "الموقع" : "Location" },
      { key: "quantity", label: isAr ? "الكمية" : "Qty", render: (r) => <span className="font-mono font-bold">{r.quantity} {r.unit_code}</span> },
      { key: "unit_cost", label: isAr ? "تكلفة الوحدة" : "Unit Cost", render: (r) => <span className="font-mono">{Number(r.unit_cost).toFixed(4)}</span> },
      { key: "total_value", label: isAr ? "إجمالي القيمة" : "Total Value", render: (r) => <span className="font-mono font-bold text-indigo-700">{Number(r.total_value).toFixed(2)}</span> },
    ],
    [isAr, locale]
  );

  const movementCols: DataTableColumn<ReportDisplayRow>[] = useMemo(
    () => [
      { key: "posting_date", label: isAr ? "التاريخ" : "Date", render: (r) => <span className="font-mono text-xs">{r.posting_date}</span> },
      { key: "sku", label: "SKU", render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
      { key: "product_name", label: isAr ? "الصنف" : "Product" },
      { key: "movement_type", label: isAr ? "النوع" : "Type" },
      { key: "warehouse_name", label: isAr ? "المخزن" : "Warehouse" },
      { key: "location_name", label: isAr ? "الموقع" : "Location" },
      { key: "inbound_qty", label: isAr ? "وارد" : "Inbound", render: (r) => <span className="font-mono text-emerald-700 font-semibold">{r.inbound_qty}</span> },
      { key: "outbound_qty", label: isAr ? "صادر" : "Outbound", render: (r) => <span className="font-mono text-rose-700 font-semibold">{r.outbound_qty}</span> },
      { key: "unit_cost", label: isAr ? "التكلفة" : "Unit Cost", render: (r) => <span className="font-mono">{Number(r.unit_cost).toFixed(4)}</span> },
      { key: "reference", label: isAr ? "المرجع" : "Reference", exportValue: (r) => `${r.reference_type}#${r.reference_id}`, render: (r) => <span className="font-mono text-xs">{r.reference_type} #{r.reference_id}</span> },
      { key: "user_name", label: isAr ? "المستخدم" : "User" },
    ],
    [isAr]
  );

  const lowStockCols: DataTableColumn<ReportDisplayRow>[] = useMemo(
    () => [
      { key: "sku", label: "SKU", render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
      { key: "product_name", label: isAr ? "الصنف" : "Product" },
      { key: "warehouse_name", label: isAr ? "المخزن" : "Warehouse" },
      {
        key: "current_qty",
        label: isAr ? "الرصيد الحالي" : "Current Qty",
        render: (r) => (
          <span className={`font-mono font-bold ${r.is_zero_stock ? "text-rose-600" : "text-amber-600"}`}>
            {r.current_qty} {r.unit_code}
          </span>
        ),
      },
      { key: "reorder_point", label: isAr ? "حد إعادة الطلب" : "Reorder Point" },
      { key: "suggested_reorder_qty", label: isAr ? "الكمية المقترحة للطلب" : "Suggested Order", render: (r) => <span className="font-mono font-bold text-indigo-700">{r.suggested_reorder_qty}</span> },
    ],
    [isAr]
  );

  const performanceCols: DataTableColumn<ReportDisplayRow>[] = useMemo(
    () => [
      { key: "warehouse_code", label: isAr ? "الكود" : "Code", render: (r) => <span className="font-mono">{r.warehouse_code}</span> },
      { key: "warehouse_name", label: isAr ? "المخزن" : "Warehouse" },
      { key: "incoming_qty", label: isAr ? "إجمالي الوارد" : "Incoming Qty", render: (r) => <span className="font-mono text-emerald-700 font-semibold">{r.incoming_qty}</span> },
      { key: "outgoing_qty", label: isAr ? "إجمالي الصادر" : "Outgoing Qty", render: (r) => <span className="font-mono text-rose-700 font-semibold">{r.outgoing_qty}</span> },
      { key: "transfers_count", label: isAr ? "التحويلات" : "Transfers" },
      { key: "adjustments_count", label: isAr ? "التسويات" : "Adjustments" },
      { key: "current_valuation", label: isAr ? "التقييم الحالي" : "Current Valuation", render: (r) => <span className="font-mono font-bold text-indigo-700">{Number(r.current_valuation).toFixed(2)}</span> },
    ],
    [isAr]
  );

  const revaluationCols: DataTableColumn<ReportDisplayRow>[] = useMemo(
    () => [
      { key: "effective_date", label: isAr ? "التاريخ" : "Date", render: (r) => <span className="font-mono text-xs">{r.effective_date}</span> },
      { key: "sku", label: "SKU", render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
      { key: "product_name", label: isAr ? "الصنف" : "Product" },
      { key: "warehouse_name", label: isAr ? "المخزن" : "Warehouse" },
      { key: "previous_unit_cost", label: isAr ? "التكلفة السابقة" : "Previous Cost", render: (r) => <span className="font-mono">{Number(r.previous_unit_cost).toFixed(4)}</span> },
      { key: "new_unit_cost", label: isAr ? "التكلفة الجديدة" : "New Cost", render: (r) => <span className="font-mono font-bold text-indigo-700">{Number(r.new_unit_cost).toFixed(4)}</span> },
      { key: "quantity_affected", label: isAr ? "الكمية" : "Qty Affected" },
      {
        key: "value_difference",
        label: isAr ? "فرق التقييم" : "Value Diff",
        render: (r) => (
          <span className={`font-mono font-bold ${Number(r.value_difference) >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
            {Number(r.value_difference) > 0 ? "+" : ""}
            {Number(r.value_difference).toFixed(2)}
          </span>
        ),
      },
      { key: "user_name", label: isAr ? "المستخدم" : "User" },
      { key: "reason", label: isAr ? "السبب" : "Reason" },
      {
        key: "journal",
        label: isAr ? "القيد" : "Journal",
        exportValue: (r) => r.journal_posting_number,
        render: (r) => (
          <JournalEntryLinkBadge
            journalEntry={r.journal_entry_id ? { id: r.journal_entry_id, posting_number: r.journal_posting_number } : null}
            journalEntryId={r.journal_entry_id}
            locale={locale}
          />
        ),
      },
    ],
    [isAr, locale]
  );

  const columnsMap: Record<ReportTab, DataTableColumn<ReportDisplayRow>[]> = {
    valuation: valuationCols,
    movements: movementCols,
    "low-stock": lowStockCols,
    performance: performanceCols,
    revaluations: revaluationCols,
  };

  return (
    <WmsRoleGuard permission="read:wmsReports">
      <div className="p-6 space-y-5">
        <PageHeader
          title={isAr ? "تقارير المخازن والتقييم المالي" : "WMS Reports & Exports"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التقارير" : "Reports" },
          ]}
        />

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === tab.key
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {isAr ? tab.labelAr : tab.labelEn}
              </button>
            );
          })}
        </div>

        {/* Scoped Filters Bar */}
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
            <div className="min-w-[230px]">
              <SearchableSelect
                options={warehouses.map((w) => ({
                  value: String(w.id),
                  label: `${w.code} — ${w.name}`,
                  searchText: `${w.code} ${w.name}`,
                }))}
                value={warehouseId}
                onChange={(v) => setWarehouseId(v ? String(v) : "")}
                allowClear
                clearLabel={isAr ? "جميع المخازن المصرح بها" : "All Authorized Warehouses"}
                placeholder={isAr ? "جميع المخازن المصرح بها" : "All Authorized Warehouses"}
                searchPlaceholder={isAr ? "بحث عن مخزن..." : "Search warehouse..."}
              />
            </div>

            <div className="min-w-[230px] max-w-xs">
              <SearchableSelect
                options={[
                  { value: "", label: isAr ? "جميع الأصناف" : "All Products" },
                  ...products.map((p) => ({
                    value: String(p.id),
                    label: `${p.sku} — ${isAr ? p.name : p.name_en || p.name}`,
                    searchText: `${p.sku} ${p.barcode || ""} ${p.name} ${p.name_en || ""}`,
                  })),
                ]}
                value={productId}
                onChange={(v) => setProductId(v ? String(v) : "")}
                placeholder={isAr ? "جميع الأصناف" : "All Products"}
              />
            </div>

            {activeTab === "valuation" && (
              <div className="min-w-[230px]">
                <SearchableSelect
                  searchable={false}
                  options={[
                    {
                      value: "warehouse",
                      label: isAr ? "عرض حسب المخزن (التقييم الموحد)" : "By Warehouse",
                    },
                    {
                      value: "location",
                      label: isAr ? "عرض تفصيلي بالمواقع" : "By Location",
                    },
                  ]}
                  value={valuationView}
                  onChange={(v) => setValuationView(v === "location" ? "location" : "warehouse")}
                />
              </div>
            )}
          </div>

          {activeTab !== "valuation" && activeTab !== "low-stock" && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {(["all", "today", "yesterday", "this_week", "this_month", "this_year", "custom"] as DatePreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setDatePreset(p)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    datePreset === p ? "bg-indigo-600 text-white" : "bg-slate-50 border border-slate-200 text-slate-600"
                  }`}
                >
                  {isAr ? DATE_PRESET_LABELS[p].ar : DATE_PRESET_LABELS[p].en}
                </button>
              ))}
              {datePreset === "custom" && (
                <div className="flex items-center gap-2">
                  <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 text-xs" />
                  <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 text-xs" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Report Summary Pills */}
        {activeTab === "valuation" && (
          <div className="flex flex-wrap gap-4 rounded-xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs font-semibold text-indigo-900">
            <span>{isAr ? "إجمالي القيمة المعتمدة:" : "Authorized Total Valuation:"} <strong className="font-mono">{Number(summaryMeta.totalValuation || 0).toFixed(2)}</strong></span>
            <span>{isAr ? "إجمالي الكميات:" : "Total Qty:"} <strong className="font-mono">{Number(summaryMeta.totalQty || 0)}</strong></span>
            <span>{isAr ? "عدد الأصناف:" : "Distinct SKUs:"} <strong className="font-mono">{summaryMeta.distinctProducts || 0}</strong></span>
          </div>
        )}

        <DataTable
          columns={columnsMap[activeTab]}
          data={rows}
          loading={loading}
          error={error}
          onSearch={setKeyword}
          searchPlaceholder={isAr ? "ابحث بالاسم أو SKU..." : "Search name or SKU..."}
          exportFilename={`wms-report-${activeTab}`}
          exportFetcher={async () => {
            const exportParams: Record<string, unknown> = {
              ...companyFilter.companyParam,
              ...(warehouseId ? { warehouse_id: warehouseId } : {}),
              ...(productId ? { product_id: productId } : {}),
              ...(keyword ? { keyword } : {}),
              date_preset: datePreset,
              ...(datePreset === "custom" && fromDate ? { from_date: fromDate } : {}),
              ...(datePreset === "custom" && toDate ? { to_date: toDate } : {}),
              export: "true",
            };
            if (activeTab === "valuation") {
              return (await wmsReportsService.getValuation({ ...exportParams, view: valuationView })).rows || [];
            }
            if (activeTab === "movements") {
              return (await wmsReportsService.getMovements(exportParams)).rows || [];
            }
            if (activeTab === "low-stock") {
              return (await wmsReportsService.getLowStock(exportParams)).rows || [];
            }
            if (activeTab === "performance") {
              return (await wmsReportsService.getWarehousePerformance(exportParams)).rows || [];
            }
            return (await wmsReportsService.getRevaluations(exportParams)).rows || [];
          }}
        />
      </div>
    </WmsRoleGuard>
  );
}
