"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Eye } from "lucide-react";
import {
  DataTable,
  ListFilters,
  PageHeader,
  type DataTableColumn,
  type FilterFieldConfig,
} from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { useListFilters } from "@/lib/hooks/useListFilters";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { hasFreshApiCache } from "@/lib/apiCache";
import {
  wmsPhysicalCountService,
  wmsWarehouseService,
  type WmsPhysicalCount,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const COUNT_FILTER_INITIAL = {
  company_id: "",
  warehouse_id: "",
  status: "",
};

export default function WmsPhysicalCountsPage() {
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

  const canCreate = canWithWmsAccess(user, wmsAccess, "manage:stockAdjustments");
  const { filters, setFilter, resetFilters, apiParams } = useListFilters(COUNT_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [rows, setRows] = useState<WmsPhysicalCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  useEffect(() => {
    wmsWarehouseService
      .getAll({ limit: 500 })
      .then((res) => setWarehouses(res.data || []))
      .catch(() => setWarehouses([]));
  }, []);

  const fetchCounts = useCallback(async () => {
    const queryParams = {
      page,
      limit,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/physical-counts", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsPhysicalCountService.getAll(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل الجرد الفعلي" : "Failed to load counts");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchCounts();
    });
    return () => {
      active = false;
    };
  }, [fetchCounts]);

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
      {
        key: "warehouse_id",
        label: isAr ? "المخزن" : "Warehouse",
        type: "select",
        options: warehouses.map((w) => ({ label: `${w.code} — ${w.name}`, value: String(w.id) })),
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        type: "select",
        options: [
          { label: isAr ? "مسودة" : "Draft", value: "draft" },
          { label: isAr ? "مكتمل" : "Completed", value: "completed" },
          { label: isAr ? "تمت التسوية" : "Adjusted", value: "adjusted" },
        ],
      },
    ],
    [companyFilter.companyFilterField, isAr, warehouses]
  );

  const columns: DataTableColumn<WmsPhysicalCount>[] = useMemo(
    () => [
      {
        key: "count_number",
        label: isAr ? "رقم الجرد" : "Count #",
        render: (r) => (
          <Link
            href={`/${locale}/wms/counts/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs font-bold text-indigo-600 hover:underline"
          >
            {r.count_number}
          </Link>
        ),
      },
      {
        key: "count_date",
        label: isAr ? "التاريخ" : "Date",
        render: (r) => <span className="font-mono text-xs text-slate-600">{r.count_date}</span>,
      },
      {
        key: "warehouse",
        label: isAr ? "المخزن" : "Warehouse",
        render: (r) => <span className="text-xs font-medium text-slate-700">{r.warehouse?.name}</span>,
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        render: (r) => {
          const meta = {
            draft: { label: isAr ? "مسودة" : "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" },
            completed: { label: isAr ? "مكتمل" : "Completed", cls: "bg-sky-50 text-sky-700 border-sky-200" },
            adjusted: { label: isAr ? "تم توليد التسوية" : "Adjusted", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
            cancelled: { label: isAr ? "ملغى" : "Cancelled", cls: "bg-rose-50 text-rose-700 border-rose-200" },
          }[r.status];
          return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}>{meta.label}</span>;
        },
      },
      {
        key: "generatedAdjustment",
        label: isAr ? "التسوية الناتجة" : "Generated Adjustment",
        render: (r) =>
          r.generatedAdjustment ? (
            <Link
              href={`/${locale}/wms/adjustments/${r.generatedAdjustment.id}`}
              onClick={(e) => e.stopPropagation()}
              className="rounded-lg bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              {r.generatedAdjustment.adjustment_number}
            </Link>
          ) : (
            <span className="text-xs text-slate-400">—</span>
          ),
      },
      {
        key: "actions",
        label: isAr ? "عرض" : "View",
        render: (r) => (
          <Link
            href={`/${locale}/wms/counts/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>
        ),
      },
    ],
    [isAr, locale]
  );

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6">
        <PageHeader
          title={isAr ? "الجرد الفعلي للمخازن" : "Physical Inventory Counts"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "الجرد الفعلي" : "Physical Counts" },
          ]}
          action={
            canCreate
              ? {
                  label: isAr ? "مستند جرد جديد" : "New Physical Count",
                  onClick: () => router.push(`/${locale}/wms/counts/new`),
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof COUNT_FILTER_INITIAL, v);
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
          pagination={{ page, limit, total, onPageChange: setPage }}
          onRowClick={(r) => router.push(`/${locale}/wms/counts/${r.id}`)}
          exportFilename="wms-physical-counts"
        />
      </div>
    </WmsRoleGuard>
  );
}
