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
  wmsIssueService,
  wmsWarehouseService,
  type WmsStockIssue,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const ISSUE_FILTER_INITIAL = {
  company_id: "",
  warehouse_id: "",
  issue_purpose: "",
  status: "",
  from_date: "",
  to_date: "",
};

export default function WmsStockIssuesPage() {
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

  const canCreate = canWithWmsAccess(user, wmsAccess, "manage:stockIssues");

  const { filters, setFilter, resetFilters, apiParams } = useListFilters(ISSUE_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [rows, setRows] = useState<WmsStockIssue[]>([]);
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

  const fetchIssues = useCallback(async () => {
    const queryParams = {
      page,
      limit,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/issues", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsIssueService.getAll(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر جلب أذون الصرف" : "Failed to load issues");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchIssues();
    });
    return () => {
      active = false;
    };
  }, [fetchIssues]);

  const purposeLabels: Record<string, { ar: string; en: string }> = useMemo(
    () => ({
      internal_consumption: { ar: "استهلاك داخلي", en: "Internal Consumption" },
      department_issuance: { ar: "صرف لقسم", en: "Department Issuance" },
      employee_issuance: { ar: "صرف لموظف", en: "Employee Issuance" },
      scrap_damage: { ar: "تلف / هالك", en: "Scrap / Damage" },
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
        key: "issue_purpose",
        label: isAr ? "غرض الصرف" : "Purpose",
        type: "select",
        options: Object.entries(purposeLabels).map(([value, l]) => ({
          value,
          label: isAr ? l.ar : l.en,
        })),
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        type: "select",
        options: [
          { label: isAr ? "مسودة" : "Draft", value: "draft" },
          { label: isAr ? "بانتظار الاعتماد" : "Pending Approval", value: "pending_approval" },
          { label: isAr ? "مؤكد" : "Confirmed", value: "confirmed" },
          { label: isAr ? "مرفوض" : "Rejected", value: "rejected" },
          { label: isAr ? "معكوس" : "Reversed", value: "reversed" },
        ],
      },
      { key: "from_date", label: isAr ? "من تاريخ" : "From Date", type: "date" },
      { key: "to_date", label: isAr ? "إلى تاريخ" : "To Date", type: "date" },
    ],
    [companyFilter.companyFilterField, isAr, warehouses, purposeLabels]
  );

  const columns: DataTableColumn<WmsStockIssue>[] = useMemo(
    () => [
      {
        key: "issue_number",
        label: isAr ? "رقم الإذن" : "Issue #",
        render: (r) => (
          <Link
            href={`/${locale}/wms/issues/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs font-bold text-indigo-600 hover:underline"
          >
            {r.issue_number}
          </Link>
        ),
      },
      {
        key: "issue_date",
        label: isAr ? "التاريخ" : "Date",
        render: (r) => <span className="font-mono text-xs text-slate-600">{r.issue_date}</span>,
      },
      {
        key: "warehouse",
        label: isAr ? "المخزن" : "Warehouse",
        exportValue: (r) => r.warehouse?.name || "",
        render: (r) => <span className="text-xs font-medium text-slate-700">{r.warehouse?.name}</span>,
      },
      {
        key: "issue_purpose",
        label: isAr ? "الغرض" : "Purpose",
        render: (r) => {
          const p = purposeLabels[r.issue_purpose];
          return <span className="text-xs text-slate-700">{p ? (isAr ? p.ar : p.en) : r.issue_purpose}</span>;
        },
      },
      {
        key: "target",
        label: isAr ? "الجهة المستفيدة" : "Recipient / Ref",
        render: (r) => (
          <div className="text-xs text-slate-600">
            {r.department?.name || r.employee?.full_name || r.project_ref || "—"}
          </div>
        ),
      },
      {
        key: "total_cost",
        label: isAr ? "التكلفة" : "Total Cost",
        exportValue: (r) => Number(r.total_cost || 0),
        render: (r) => (
          <span className="font-mono text-xs font-bold text-slate-900">
            {Number(r.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        render: (r) => {
          const metaMap: Record<string, { label: string; cls: string }> = {
            draft: { label: isAr ? "مسودة" : "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" },
            pending_approval: { label: isAr ? "بانتظار الاعتماد" : "Pending Approval", cls: "bg-amber-50 text-amber-800 border-amber-200" },
            confirmed: { label: isAr ? "مؤكد" : "Confirmed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
            rejected: { label: isAr ? "مرفوض" : "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
            reversed: { label: isAr ? "معكوس" : "Reversed", cls: "bg-rose-50 text-rose-700 border-rose-200" },
          };
          const meta = metaMap[r.status] || metaMap.draft;
          return (
            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}>
              {meta.label}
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
            href={`/${locale}/wms/issues/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>
        ),
      },
    ],
    [isAr, locale, purposeLabels]
  );

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6">
        <PageHeader
          title={isAr ? "أذون الصرف المخزني" : "Stock Issues"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "أذون الصرف" : "Stock Issues" },
          ]}
          action={
            canCreate
              ? {
                  label: isAr ? "إذن صرف جديد" : "New Stock Issue",
                  onClick: () => router.push(`/${locale}/wms/issues/new`),
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof ISSUE_FILTER_INITIAL, v);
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
          searchPlaceholder={isAr ? "ابحث برقم الإذن أو المشروع أو الملاحظات..." : "Search issue # or reference..."}
          pagination={{ page, limit, total, onPageChange: setPage }}
          onRowClick={(r) => router.push(`/${locale}/wms/issues/${r.id}`)}
          exportFilename="wms-stock-issues"
        />
      </div>
    </WmsRoleGuard>
  );
}
