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
  wmsReturnService,
  wmsWarehouseService,
  type WmsStockReturn,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const RETURN_FILTER_INITIAL = {
  company_id: "",
  warehouse_id: "",
  status: "",
};

export function ReturnsListView({ returnType }: { returnType: "purchase_return" | "issue_return" }) {
  const params = useParams();
  const router = useRouter();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";
  const isPurchase = returnType === "purchase_return";
  const basePath = isPurchase ? `/${locale}/wms/returns/purchase` : `/${locale}/wms/returns/issue`;

  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);
  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canCreate = canWithWmsAccess(user, wmsAccess, "manage:stockReturns");
  const { filters, setFilter, resetFilters, apiParams } = useListFilters(RETURN_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [rows, setRows] = useState<WmsStockReturn[]>([]);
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

  const fetchReturns = useCallback(async () => {
    const queryParams = {
      page,
      limit,
      return_type: returnType,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/returns", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsReturnService.getAll(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل المرتجعات" : "Failed to load returns");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, limit, returnType, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchReturns();
    });
    return () => {
      active = false;
    };
  }, [fetchReturns]);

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
          { label: isAr ? "مؤكد" : "Confirmed", value: "confirmed" },
          { label: isAr ? "معكوس" : "Reversed", value: "reversed" },
        ],
      },
    ],
    [companyFilter.companyFilterField, isAr, warehouses]
  );

  const columns: DataTableColumn<WmsStockReturn>[] = useMemo(
    () => [
      {
        key: "return_number",
        label: isAr ? "رقم المرتجع" : "Return #",
        render: (r) => (
          <Link
            href={`${basePath}/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs font-bold text-indigo-600 hover:underline"
          >
            {r.return_number}
          </Link>
        ),
      },
      {
        key: "return_date",
        label: isAr ? "التاريخ" : "Date",
        render: (r) => <span className="font-mono text-xs text-slate-600">{r.return_date}</span>,
      },
      {
        key: "warehouse",
        label: isAr ? "المخزن" : "Warehouse",
        render: (r) => <span className="text-xs font-medium text-slate-700">{r.warehouse?.name}</span>,
      },
      {
        key: "source",
        label: isPurchase ? (isAr ? "المورد / الاستلام" : "Supplier / GRN") : isAr ? "إذن الصرف المرجعي" : "Source Issue",
        render: (r) => (
          <div className="text-xs text-slate-700">
            {isPurchase
              ? `${r.supplier?.name || "—"} ${r.sourceGrn ? `(${r.sourceGrn.grn_number})` : ""}`
              : r.sourceIssue?.issue_number || "—"}
          </div>
        ),
      },
      {
        key: "total_cost",
        label: isAr ? "التكلفة" : "Total Cost",
        exportValue: (r) => Number(r.total_cost || 0),
        render: (r) => (
          <span className="font-mono text-xs font-bold text-slate-900">
            {Number(r.total_cost || 0).toFixed(2)}
          </span>
        ),
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        render: (r) => {
          const meta = {
            draft: { label: isAr ? "مسودة" : "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" },
            confirmed: { label: isAr ? "مؤكد" : "Confirmed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
            reversed: { label: isAr ? "معكوس" : "Reversed", cls: "bg-rose-50 text-rose-700 border-rose-200" },
          }[r.status];
          return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}>{meta.label}</span>;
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
          <Link href={`${basePath}/${r.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50">
            <Eye className="h-3.5 w-3.5" />
          </Link>
        ),
      },
    ],
    [isAr, isPurchase, basePath, locale]
  );

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6">
        <PageHeader
          title={
            isPurchase
              ? isAr
                ? "مرتجعات المشتريات (للمورد)"
                : "Purchase Returns (to Suppliers)"
              : isAr
                ? "مرتجعات الصرف المخزني (للمخزن)"
                : "Issue Returns (to Warehouse)"
          }
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            {
              label: isPurchase
                ? isAr
                  ? "مرتجعات المشتريات"
                  : "Purchase Returns"
                : isAr
                  ? "مرتجعات الصرف"
                  : "Issue Returns",
            },
          ]}
          action={
            canCreate
              ? {
                  label: isPurchase
                    ? isAr
                      ? "مرتجع مشتريات جديد"
                      : "New Purchase Return"
                    : isAr
                      ? "مرتجع صرف جديد"
                      : "New Issue Return",
                  onClick: () => router.push(`${basePath}/new`),
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof RETURN_FILTER_INITIAL, v);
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
          onRowClick={(r) => router.push(`${basePath}/${r.id}`)}
          exportFilename={isPurchase ? "wms-purchase-returns" : "wms-issue-returns"}
        />
      </div>
    </WmsRoleGuard>
  );
}
