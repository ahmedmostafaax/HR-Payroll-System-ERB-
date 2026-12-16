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
import { JournalEntryLinkBadge } from "@/components/wms/JournalEntryLinkBadge";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { useListFilters } from "@/lib/hooks/useListFilters";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { hasFreshApiCache } from "@/lib/apiCache";
import {
  wmsAdjustmentService,
  wmsWarehouseService,
  type WmsStockAdjustment,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const ADJ_FILTER_INITIAL = {
  company_id: "",
  warehouse_id: "",
  adjustment_type: "",
  status: "",
};

export default function WmsStockAdjustmentsPage() {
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
  const { filters, setFilter, resetFilters, apiParams } = useListFilters(ADJ_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [rows, setRows] = useState<WmsStockAdjustment[]>([]);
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

  const fetchAdjustments = useCallback(async () => {
    const queryParams = {
      page,
      limit,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/adjustments", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsAdjustmentService.getAll(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل التسويات" : "Failed to load adjustments");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchAdjustments();
    });
    return () => {
      active = false;
    };
  }, [fetchAdjustments]);

  const typeLabels: Record<string, { ar: string; en: string }> = useMemo(
    () => ({
      physical_count: { ar: "فرق جرد فعلي", en: "Physical Count" },
      positive: { ar: "تسوية بالزيادة", en: "Positive" },
      negative: { ar: "تسوية بالعجز", en: "Negative" },
      damage: { ar: "تالف", en: "Damage" },
      shrinkage: { ar: "فاقد / عجز", en: "Shrinkage" },
      opening_balance: { ar: "رصيد افتتاحي", en: "Opening Balance" },
    }),
    []
  );

  const statusMeta: Record<string, { ar: string; en: string; cls: string }> = useMemo(
    () => ({
      draft: { ar: "مسودة", en: "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" },
      pending_approval: { ar: "بانتظار الاعتماد", en: "Pending Approval", cls: "bg-amber-50 text-amber-800 border-amber-200" },
      confirmed: { ar: "معتمد ومرحل", en: "Confirmed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      rejected: { ar: "مرفوض", en: "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
      reversed: { ar: "معكوس", en: "Reversed", cls: "bg-rose-50 text-rose-700 border-rose-200" },
    }),
    []
  );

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
        key: "adjustment_type",
        label: isAr ? "نوع التسوية" : "Type",
        type: "select",
        options: Object.entries(typeLabels).map(([value, l]) => ({ value, label: isAr ? l.ar : l.en })),
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        type: "select",
        options: Object.entries(statusMeta).map(([value, m]) => ({ value, label: isAr ? m.ar : m.en })),
      },
    ],
    [companyFilter.companyFilterField, isAr, warehouses, typeLabels, statusMeta]
  );

  const columns: DataTableColumn<WmsStockAdjustment>[] = useMemo(
    () => [
      {
        key: "adjustment_number",
        label: isAr ? "رقم التسوية" : "Adjustment #",
        render: (r) => (
          <Link
            href={`/${locale}/wms/adjustments/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs font-bold text-indigo-600 hover:underline"
          >
            {r.adjustment_number}
          </Link>
        ),
      },
      {
        key: "adjustment_date",
        label: isAr ? "التاريخ" : "Date",
        render: (r) => <span className="font-mono text-xs text-slate-600">{r.adjustment_date}</span>,
      },
      {
        key: "warehouse",
        label: isAr ? "المخزن" : "Warehouse",
        render: (r) => <span className="text-xs font-medium text-slate-700">{r.warehouse?.name}</span>,
      },
      {
        key: "adjustment_type",
        label: isAr ? "النوع" : "Type",
        render: (r) => {
          const t = typeLabels[r.adjustment_type];
          return <span className="text-xs text-slate-700">{t ? (isAr ? t.ar : t.en) : r.adjustment_type}</span>;
        },
      },
      {
        key: "total_value",
        label: isAr ? "إجمالي القيمة" : "Total Value",
        exportValue: (r) => Number(r.total_value || 0),
        render: (r) => (
          <span className="font-mono text-xs font-bold text-slate-900">
            {Number(r.total_value || 0).toFixed(2)}
          </span>
        ),
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        render: (r) => {
          const m = statusMeta[r.status];
          return (
            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${m?.cls || ""}`}>
              {m ? (isAr ? m.ar : m.en) : r.status}
            </span>
          );
        },
      },
      {
        key: "journal",
        label: isAr ? "القيد" : "Journal",
        render: (r) => (
          <div onClick={(e) => e.stopPropagation()}>
            <JournalEntryLinkBadge journalEntry={r.journalEntry} journalEntryId={r.journal_entry_id} locale={locale} />
          </div>
        ),
      },
      {
        key: "actions",
        label: isAr ? "عرض" : "View",
        render: (r) => (
          <Link
            href={`/${locale}/wms/adjustments/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>
        ),
      },
    ],
    [isAr, locale, typeLabels, statusMeta]
  );

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6">
        <PageHeader
          title={isAr ? "تسويات المخزون والأرصدة الافتتاحية" : "Stock Adjustments & Opening Balances"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التسويات المخزنية" : "Adjustments" },
          ]}
          action={
            canCreate
              ? {
                  label: isAr ? "تسوية مخزنية جديدة" : "New Adjustment",
                  onClick: () => router.push(`/${locale}/wms/adjustments/new`),
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof ADJ_FILTER_INITIAL, v);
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
          onRowClick={(r) => router.push(`/${locale}/wms/adjustments/${r.id}`)}
          exportFilename="wms-stock-adjustments"
        />
      </div>
    </WmsRoleGuard>
  );
}
