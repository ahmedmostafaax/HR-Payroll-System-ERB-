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
  wmsTransferService,
  wmsWarehouseService,
  type WmsStockTransfer,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const TRANSFER_FILTER_INITIAL = {
  company_id: "",
  source_warehouse_id: "",
  destination_warehouse_id: "",
  status: "",
  from_date: "",
  to_date: "",
};

export default function WmsTransfersPage() {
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

  const canCreate = canWithWmsAccess(user, wmsAccess, "manage:stockTransfers");
  const { filters, setFilter, resetFilters, apiParams } = useListFilters(TRANSFER_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [rows, setRows] = useState<WmsStockTransfer[]>([]);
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

  const fetchTransfers = useCallback(async () => {
    const queryParams = {
      page,
      limit,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/transfers", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsTransferService.getAll(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل التحويلات" : "Failed to load transfers");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchTransfers();
    });
    return () => {
      active = false;
    };
  }, [fetchTransfers]);

  const statusMeta: Record<string, { ar: string; en: string; cls: string }> = useMemo(
    () => ({
      draft: { ar: "مسودة", en: "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" },
      dispatched: { ar: "تم الإرسال", en: "Dispatched", cls: "bg-sky-50 text-sky-700 border-sky-200" },
      in_transit: { ar: "في الطريق", en: "In Transit", cls: "bg-amber-50 text-amber-800 border-amber-200" },
      partially_received: { ar: "استلام جزئي", en: "Partial Receipt", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
      received: { ar: "تم الاستلام", en: "Received", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      cancelled: { ar: "ملغى", en: "Cancelled", cls: "bg-slate-100 text-slate-500 border-slate-200" },
      reversed: { ar: "معكوس", en: "Reversed", cls: "bg-rose-50 text-rose-700 border-rose-200" },
    }),
    []
  );

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
      {
        key: "source_warehouse_id",
        label: isAr ? "من مخزن" : "From Warehouse",
        type: "select",
        options: warehouses.map((w) => ({ label: `${w.code} — ${w.name}`, value: String(w.id) })),
      },
      {
        key: "destination_warehouse_id",
        label: isAr ? "إلى مخزن" : "To Warehouse",
        type: "select",
        options: warehouses.map((w) => ({ label: `${w.code} — ${w.name}`, value: String(w.id) })),
      },
      {
        key: "status",
        label: isAr ? "الحالة" : "Status",
        type: "select",
        options: Object.entries(statusMeta).map(([value, m]) => ({
          value,
          label: isAr ? m.ar : m.en,
        })),
      },
      { key: "from_date", label: isAr ? "من تاريخ" : "From Date", type: "date" },
      { key: "to_date", label: isAr ? "إلى تاريخ" : "To Date", type: "date" },
    ],
    [companyFilter.companyFilterField, isAr, warehouses, statusMeta]
  );

  const columns: DataTableColumn<WmsStockTransfer>[] = useMemo(
    () => [
      {
        key: "transfer_number",
        label: isAr ? "رقم التحويل" : "Transfer #",
        render: (r) => (
          <Link
            href={`/${locale}/wms/transfers/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs font-bold text-indigo-600 hover:underline"
          >
            {r.transfer_number}
          </Link>
        ),
      },
      {
        key: "transfer_date",
        label: isAr ? "التاريخ" : "Date",
        render: (r) => <span className="font-mono text-xs text-slate-600">{r.transfer_date}</span>,
      },
      {
        key: "route",
        label: isAr ? "المسار" : "Source -> Dest",
        exportValue: (r) => `${r.sourceWarehouse?.name || ""} -> ${r.destinationWarehouse?.name || ""}`,
        render: (r) => (
          <div className="text-xs text-slate-700">
            <span className="font-semibold">{r.sourceWarehouse?.name}</span>
            <span className="mx-1.5 text-slate-400">←</span>
            <span className="font-semibold text-indigo-700">{r.destinationWarehouse?.name}</span>
          </div>
        ),
      },
      {
        key: "total_cost",
        label: isAr ? "القيمة" : "Total Cost",
        exportValue: (r) => Number(r.total_cost || 0),
        render: (r) => (
          <span className="font-mono text-xs font-bold text-slate-900">
            {Number(r.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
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
        key: "journals",
        label: isAr ? "القيود" : "Journals",
        render: (r) => (
          <div onClick={(e) => e.stopPropagation()} className="flex flex-wrap gap-1">
            <JournalEntryLinkBadge
              journalEntry={r.dispatchJournalEntry}
              journalEntryId={r.dispatch_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "إرسال:" : "Disp:"}
            />
            <JournalEntryLinkBadge
              journalEntry={r.receiptJournalEntry}
              journalEntryId={r.receipt_journal_entry_id}
              locale={locale}
              labelPrefix={isAr ? "استلام:" : "Rec:"}
            />
          </div>
        ),
      },
      {
        key: "actions",
        label: isAr ? "عرض" : "View",
        render: (r) => (
          <Link
            href={`/${locale}/wms/transfers/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
          </Link>
        ),
      },
    ],
    [isAr, locale, statusMeta]
  );

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6">
        <PageHeader
          title={isAr ? "التحويلات بين المخازن والمواقع" : "Warehouse & Location Transfers"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التحويلات" : "Transfers" },
          ]}
          action={
            canCreate
              ? {
                  label: isAr ? "تحويل مخزني جديد" : "New Transfer",
                  onClick: () => router.push(`/${locale}/wms/transfers/new`),
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof TRANSFER_FILTER_INITIAL, v);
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
          searchPlaceholder={isAr ? "ابحث برقم التحويل أو الملاحظات..." : "Search transfer # or notes..."}
          pagination={{ page, limit, total, onPageChange: setPage }}
          onRowClick={(r) => router.push(`/${locale}/wms/transfers/${r.id}`)}
          exportFilename="wms-stock-transfers"
        />
      </div>
    </WmsRoleGuard>
  );
}
