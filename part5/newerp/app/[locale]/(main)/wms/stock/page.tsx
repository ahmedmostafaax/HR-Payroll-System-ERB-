"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Eye, Layers, MapPin, PackagePlus, RefreshCw, Tags } from "lucide-react";
import {
  DataTable,
  ListFilters,
  PageHeader,
  type DataTableColumn,
  type FilterFieldConfig,
} from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { RevalueStockModal } from "@/components/wms/RevalueStockModal";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { useListFilters } from "@/lib/hooks/useListFilters";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { hasFreshApiCache } from "@/lib/apiCache";
import {
  wmsStockService,
  wmsWarehouseService,
  type WmsStockBalance,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const STOCK_FILTER_INITIAL = {
  company_id: "",
  warehouse_id: "",
  in_stock_only: "",
};

export default function WmsStockBalancesPage() {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canRevalue = canWithWmsAccess(user, wmsAccess, "revalue:stockCost");
  const canReadProducts = canWithWmsAccess(user, wmsAccess, "read:products");
  const canCreateReceipt = canWithWmsAccess(user, wmsAccess, "manage:stockReceipts");

  const [view, setView] = useState<"warehouse" | "location">("warehouse");
  const { filters, setFilter, resetFilters, apiParams } = useListFilters(STOCK_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [rows, setRows] = useState<WmsStockBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  const [revalueTarget, setRevalueTarget] = useState<{
    warehouse_id: number;
    warehouse_name: string;
    product_id: number;
    product_name: string;
    product_sku?: string;
    current_qty: number;
    current_unit_cost: number;
  } | null>(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      if (typeof window !== "undefined") {
        const whParam = new URLSearchParams(window.location.search).get("warehouse_id");
        if (whParam) {
          setFilter("warehouse_id", whParam);
        }
      }
    });
  }, [setFilter]);

  useEffect(() => {
    wmsWarehouseService
      .getAll({ limit: 500 })
      .then((res) => setWarehouses(res.data || []))
      .catch(() => setWarehouses([]));
  }, []);

  const fetchBalances = useCallback(async () => {
    const queryParams = {
      view,
      page,
      limit,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/stock/balances", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsStockService.listBalances(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل الأرصدة" : "Failed to load balances");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [view, page, limit, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchBalances();
    });
    return () => {
      active = false;
    };
  }, [fetchBalances]);

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
      {
        key: "warehouse_id",
        label: isAr ? "المخزن" : "Warehouse",
        type: "select",
        options: warehouses.map((w) => ({
          label: `${w.code} — ${w.name}`,
          value: String(w.id),
        })),
      },
      {
        key: "in_stock_only",
        label: isAr ? "توفر الكمية" : "Availability",
        type: "select",
        options: [
          { label: isAr ? "المتوفر فقط (> 0)" : "In stock only (> 0)", value: "true" },
        ],
      },
    ],
    [companyFilter.companyFilterField, isAr, warehouses]
  );

  const columns: DataTableColumn<WmsStockBalance>[] = useMemo(() => {
    const cols: DataTableColumn<WmsStockBalance>[] = [
      {
        key: "product",
        label: isAr ? "الصنف" : "Product",
        exportValue: (r) => `${r.product?.sku || ""} - ${r.product?.name || ""}`,
        render: (r) => (
          <div>
            <Link
              href={`/${locale}/wms/stock/${r.product_id}`}
              className="font-semibold text-indigo-600 hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {isAr ? r.product?.name : r.product?.name_en || r.product?.name}
            </Link>
            <div className="font-mono text-xs text-slate-400">{r.product?.sku}</div>
          </div>
        ),
      },
      {
        key: "warehouse",
        label: isAr ? "المخزن" : "Warehouse",
        exportValue: (r) => r.warehouse?.name || "",
        render: (r) => (
          <span className="text-xs font-medium text-slate-700">
            {r.warehouse?.code} — {r.warehouse?.name}
          </span>
        ),
      },
    ];

    if (view === "location") {
      cols.push({
        key: "location",
        label: isAr ? "الموقع" : "Location",
        exportValue: (r) => r.location?.name || "",
        render: (r) => (
          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
            {r.location?.code} — {r.location?.name}
          </span>
        ),
      });
    }

    cols.push(
      {
        key: "on_hand_qty",
        label: isAr ? "الكمية المتوفرة" : "On-Hand Qty",
        exportValue: (r) => Number(r.on_hand_qty || 0),
        render: (r) => {
          const qty = Number(r.on_hand_qty || 0);
          const reorder = Number(r.product?.reorder_point || 0);
          const isLow = reorder > 0 && qty <= reorder;
          return (
            <div className="flex items-center gap-1.5 font-mono text-xs font-bold">
              <span className={isLow ? "text-amber-600" : "text-slate-900"}>
                {qty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
              </span>
              <span className="font-sans text-[11px] font-normal text-slate-400">
                {r.product?.baseUnit?.code || ""}
              </span>
            </div>
          );
        },
      },
      {
        key: "avg_unit_cost",
        label: isAr ? "تكلفة الوحدة الحالية" : "Current Unit Cost",
        exportValue: (r) => Number(r.avg_unit_cost || 0),
        render: (r) => (
          <span className="font-mono text-xs text-slate-700">
            {Number(r.avg_unit_cost || 0).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 4,
            })}
          </span>
        ),
      },
      {
        key: "total_value",
        label: isAr ? "إجمالي القيمة" : "Total Value",
        exportValue: (r) => Number(r.total_value || 0),
        render: (r) => (
          <span className="font-mono text-xs font-bold text-indigo-700">
            {Number(r.total_value || 0).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
        ),
      },
      {
        key: "actions",
        label: isAr ? "إجراءات" : "Actions",
        render: (r) => {
          const qty = Number(r.on_hand_qty || 0);
          return (
            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => router.push(`/${locale}/wms/stock/${r.product_id}`)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                title={isAr ? "تفاصيل الصنف" : "Product Stock Details"}
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              {view === "warehouse" && canRevalue && qty > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setRevalueTarget({
                      warehouse_id: r.warehouse_id,
                      warehouse_name: r.warehouse?.name || "",
                      product_id: r.product_id,
                      product_name: (isAr ? r.product?.name : r.product?.name_en || r.product?.name) || "",
                      product_sku: r.product?.sku,
                      current_qty: qty,
                      current_unit_cost: Number(r.avg_unit_cost || 0),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  <RefreshCw className="h-3 w-3" />
                  {isAr ? "إعادة تقييم" : "Revalue"}
                </button>
              )}
            </div>
          );
        },
      }
    );

    return cols;
  }, [isAr, locale, view, router, canRevalue]);

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageHeader
            title={isAr ? "أرصدة المخزون والتكاليف" : "Stock Balances & Valuation"}
            breadcrumbs={[
              { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
              { label: isAr ? "أرصدة المخزون" : "Stock Balances" },
            ]}
          />
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {canReadProducts && (
              <Link
                href={`/${locale}/wms/products`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 shadow-xs transition"
              >
                <Tags className="h-3.5 w-3.5" />
                {isAr ? "دليل المنتجات (SKUs)" : "Products Catalog"}
              </Link>
            )}
            {canCreateReceipt && (
              <Link
                href={
                  filters.warehouse_id
                    ? `/${locale}/wms/receipts/new?warehouse_id=${filters.warehouse_id}`
                    : `/${locale}/wms/receipts/new`
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shadow-xs transition"
              >
                <PackagePlus className="h-3.5 w-3.5" />
                {isAr ? "استلام بضاعة جديدة" : "Receive Goods"}
              </Link>
            )}
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  setView("warehouse");
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  view === "warehouse"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                {isAr ? "حسب المخزن (التقييم الموحد)" : "By Warehouse"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setView("location");
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  view === "location"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                {isAr ? "حسب موقع التخزين" : "By Location"}
              </button>
            </div>
          </div>
        </div>

        <p className="-mt-4 text-sm text-slate-500">
          {view === "warehouse"
            ? isAr
              ? "يُعرض متوسط التكلفة المرجح وإجمالي قيمة المخزون على مستوى (المخزن + الصنف) لمنع تكرار التقييم عبر المواقع."
              : "Moving weighted average cost and total valuation are tracked at warehouse + product level across all storage locations."
            : isAr
              ? "توزيع الكميات داخل كل موقع تخزين باستخدام التكلفة الموحدة للمخزن."
              : "Stock quantities distributed per storage location sharing the warehouse unit cost."}
        </p>

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof STOCK_FILTER_INITIAL, v);
            setPage(1);
          }}
          onReset={() => {
            resetFilters();
            setPage(1);
          }}
          isAr={isAr}
        />

        <DataTable
          columns={columns}
          data={rows}
          loading={loading}
          error={error}
          onSearch={(q) => {
            setKeyword(q);
            setPage(1);
          }}
          searchPlaceholder={isAr ? "ابحث برمز SKU أو الباركود أو اسم الصنف..." : "Search SKU, barcode, or product name..."}
          pagination={{
            page,
            limit,
            total,
            onPageChange: setPage,
          }}
          onRowClick={(r) => router.push(`/${locale}/wms/stock/${r.product_id}`)}
          exportFilename="wms-stock-balances"
        />

        <RevalueStockModal
          isOpen={!!revalueTarget}
          onClose={() => setRevalueTarget(null)}
          onSuccess={fetchBalances}
          locale={locale}
          target={revalueTarget}
        />
      </div>
    </WmsRoleGuard>
  );
}
