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
  wmsReceiptService,
  wmsSupplierService,
  wmsWarehouseService,
  type WmsGoodsReceipt,
  type WmsSupplier,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const RECEIPT_FILTER_INITIAL = {
  company_id: "",
  warehouse_id: "",
  supplier_id: "",
  status: "",
  from_date: "",
  to_date: "",
};

export default function WmsGoodsReceiptsPage() {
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

  const canCreate = canWithWmsAccess(user, wmsAccess, "manage:stockReceipts");

  const { filters, setFilter, resetFilters, apiParams } = useListFilters(RECEIPT_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [suppliers, setSuppliers] = useState<WmsSupplier[]>([]);
  const [rows, setRows] = useState<WmsGoodsReceipt[]>([]);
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
    wmsSupplierService
      .getAll({ limit: 500 })
      .then((res) => setSuppliers(res.data || []))
      .catch(() => setSuppliers([]));
  }, []);

  const fetchReceipts = useCallback(async () => {
    const queryParams = {
      page,
      limit,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/receipts", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsReceiptService.getAll(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر تحميل أذون الاستلام" : "Failed to load receipts");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchReceipts();
    });
    return () => {
      active = false;
    };
  }, [fetchReceipts]);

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
        key: "supplier_id",
        label: isAr ? "المورد" : "Supplier",
        type: "select",
        options: suppliers.map((s) => ({
          label: `${s.code} — ${s.name}`,
          value: String(s.id),
        })),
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
      { key: "from_date", label: isAr ? "من تاريخ" : "From Date", type: "date" },
      { key: "to_date", label: isAr ? "إلى تاريخ" : "To Date", type: "date" },
    ],
    [companyFilter.companyFilterField, isAr, warehouses, suppliers]
  );

  const columns: DataTableColumn<WmsGoodsReceipt>[] = useMemo(
    () => [
      {
        key: "grn_number",
        label: isAr ? "رقم الإذن" : "GRN #",
        render: (r) => (
          <Link
            href={`/${locale}/wms/receipts/${r.id}`}
            onClick={(e) => e.stopPropagation()}
            className="font-mono text-xs font-bold text-indigo-600 hover:underline"
          >
            {r.grn_number}
          </Link>
        ),
      },
      {
        key: "receipt_date",
        label: isAr ? "تاريخ الاستلام" : "Receipt Date",
        render: (r) => <span className="font-mono text-xs text-slate-600">{r.receipt_date}</span>,
      },
      {
        key: "warehouse",
        label: isAr ? "المخزن" : "Warehouse",
        exportValue: (r) => r.warehouse?.name || "",
        render: (r) => <span className="text-xs font-medium text-slate-700">{r.warehouse?.name}</span>,
      },
      {
        key: "supplier",
        label: isAr ? "المورد" : "Supplier",
        exportValue: (r) => r.supplier?.name || "",
        render: (r) => (
          <span className="text-xs text-slate-600">{r.supplier ? r.supplier.name : "—"}</span>
        ),
      },
      {
        key: "accounting_mode",
        label: isAr ? "التوجيه المحاسبي" : "Account Mode",
        render: (r) => (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
            {r.accounting_mode === "ap" ? "AP (2101)" : "GRNI (2102)"}
          </span>
        ),
      },
      {
        key: "total_cost",
        label: isAr ? "الإجمالي" : "Total Cost",
        exportValue: (r) => Number(r.total_cost || 0),
        render: (r) => (
          <span className="font-mono text-xs font-bold text-slate-900">
            {Number(r.total_cost || 0).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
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
          return (
            <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}>
              {meta.label}
            </span>
          );
        },
      },
      {
        key: "journal",
        label: isAr ? "القيد المحاسبي" : "Journal",
        render: (r) => (
          <div onClick={(e) => e.stopPropagation()} className="flex flex-wrap gap-1">
            <JournalEntryLinkBadge
              journalEntry={r.journalEntry}
              journalEntryId={r.journal_entry_id}
              locale={locale}
            />
          </div>
        ),
      },
      {
        key: "actions",
        label: isAr ? "عرض" : "View",
        render: (r) => (
          <Link
            href={`/${locale}/wms/receipts/${r.id}`}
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
          title={isAr ? "أذون استلام البضاعة (GRN)" : "Goods Receipt Notes (GRN)"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "أذون الاستلام" : "Goods Receipts" },
          ]}
          action={
            canCreate
              ? {
                  label: isAr ? "إذن استلام جديد" : "New Goods Receipt",
                  onClick: () => router.push(`/${locale}/wms/receipts/new`),
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof RECEIPT_FILTER_INITIAL, v);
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
          searchPlaceholder={isAr ? "ابحث برقم الإذن أو فاتورة المورد..." : "Search GRN # or supplier invoice..."}
          pagination={{
            page,
            limit,
            total,
            onPageChange: setPage,
          }}
          onRowClick={(r) => router.push(`/${locale}/wms/receipts/${r.id}`)}
          exportFilename="wms-goods-receipts"
        />
      </div>
    </WmsRoleGuard>
  );
}
