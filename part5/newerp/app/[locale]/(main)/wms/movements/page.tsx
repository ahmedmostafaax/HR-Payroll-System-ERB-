"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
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
import { hasFreshApiCache } from "@/lib/apiCache";
import {
  wmsStockService,
  wmsWarehouseService,
  type WmsStockMovement,
  type WmsWarehouse,
} from "@/lib/services";
import { getApiErrorMessage, notify } from "@/lib/toast";

const MOVEMENTS_FILTER_INITIAL = {
  company_id: "",
  warehouse_id: "",
  movement_type: "",
  from_date: "",
  to_date: "",
};

export default function WmsStockMovementsPage() {
  const params = useParams();
  const locale = (params?.locale as string) || "ar";
  const isAr = locale === "ar";

  const { filters, setFilter, resetFilters, apiParams } = useListFilters(MOVEMENTS_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);

  const [warehouses, setWarehouses] = useState<WmsWarehouse[]>([]);
  const [rows, setRows] = useState<WmsStockMovement[]>([]);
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

  const fetchMovements = useCallback(async () => {
    const queryParams = {
      page,
      limit,
      keyword: keyword || undefined,
      ...apiParams,
    };
    if (!hasFreshApiCache("/wms/stock/movements", queryParams)) setLoading(true);
    setError(null);
    try {
      const res = await wmsStockService.listMovements(queryParams);
      setRows(res.data || []);
      setTotal(res.meta?.pagination?.totalItems ?? res.data?.length ?? 0);
    } catch (err) {
      const msg = getApiErrorMessage(err, isAr ? "تعذر جلب سجل الحركات" : "Failed to load movements");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }, [page, limit, keyword, apiParams, isAr]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchMovements();
    });
    return () => {
      active = false;
    };
  }, [fetchMovements]);

  const movementTypeLabels: Record<string, { ar: string; en: string; cls: string }> = useMemo(
    () => ({
      grn_receipt: { ar: "استلام بضاعة", en: "Goods Receipt", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      grn_reversal: { ar: "عكس استلام", en: "GRN Reversal", cls: "bg-rose-50 text-rose-700 border-rose-200" },
      receipt: { ar: "استلام بضاعة", en: "Receipt", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      receipt_reversal: { ar: "عكس استلام", en: "Receipt Reversal", cls: "bg-rose-50 text-rose-700 border-rose-200" },
      transfer_damage: { ar: "تلف تحويل", en: "Transfer Damage", cls: "bg-rose-50 text-rose-700 border-rose-200" },
      issue: { ar: "صرف مخزني", en: "Issue", cls: "bg-amber-50 text-amber-800 border-amber-200" },
      issue_reversal: { ar: "عكس صرف", en: "Issue Reversal", cls: "bg-sky-50 text-sky-700 border-sky-200" },
      transfer_out: { ar: "تحويل صادر", en: "Transfer Out", cls: "bg-orange-50 text-orange-700 border-orange-200" },
      transfer_in: { ar: "تحويل وارد", en: "Transfer In", cls: "bg-teal-50 text-teal-700 border-teal-200" },
      adjustment_in: { ar: "تسوية زيادة", en: "Adjustment +", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      adjustment_out: { ar: "تسوية عجز", en: "Adjustment -", cls: "bg-rose-50 text-rose-700 border-rose-200" },
      purchase_return: { ar: "مرتجع مشتريات", en: "Purchase Return", cls: "bg-rose-50 text-rose-700 border-rose-200" },
      stock_return_in: { ar: "مرتجع صرف", en: "Stock Return", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      revaluation: { ar: "إعادة تقييم", en: "Revaluation", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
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
        options: warehouses.map((w) => ({
          label: `${w.code} — ${w.name}`,
          value: String(w.id),
        })),
      },
      {
        key: "movement_type",
        label: isAr ? "نوع الحركة" : "Movement Type",
        type: "select",
        options: Object.entries(movementTypeLabels).map(([val, meta]) => ({
          value: val,
          label: isAr ? meta.ar : meta.en,
        })),
      },
      {
        key: "from_date",
        label: isAr ? "من تاريخ" : "From Date",
        type: "date",
      },
      {
        key: "to_date",
        label: isAr ? "إلى تاريخ" : "To Date",
        type: "date",
      },
    ],
    [companyFilter.companyFilterField, isAr, warehouses, movementTypeLabels]
  );

  const columns: DataTableColumn<WmsStockMovement>[] = useMemo(
    () => [
      {
        key: "movement_number",
        label: isAr ? "رقم الحركة" : "Movement #",
        render: (r) => <span className="font-mono text-xs font-bold text-slate-900">{r.movement_number}</span>,
      },
      {
        key: "posting_date",
        label: isAr ? "التاريخ" : "Date",
        render: (r) => <span className="font-mono text-xs text-slate-600">{r.posting_date}</span>,
      },
      {
        key: "movement_type",
        label: isAr ? "النوع" : "Type",
        render: (r) => {
          const meta = movementTypeLabels[r.movement_type];
          return (
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                meta?.cls || "bg-slate-100 text-slate-700 border-slate-200"
              }`}
            >
              {meta ? (isAr ? meta.ar : meta.en) : r.movement_type}
            </span>
          );
        },
      },
      {
        key: "product",
        label: isAr ? "الصنف" : "Product",
        exportValue: (r) => `${r.product?.sku || ""} - ${r.product?.name || ""}`,
        render: (r) => (
          <div>
            <Link
              href={`/${locale}/wms/stock/${r.product_id}`}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              {isAr ? r.product?.name : r.product?.name_en || r.product?.name}
            </Link>
            <div className="font-mono text-[11px] text-slate-400">{r.product?.sku}</div>
          </div>
        ),
      },
      {
        key: "warehouse",
        label: isAr ? "المخزن / الموقع" : "Warehouse / Loc",
        exportValue: (r) => `${r.warehouse?.name || ""} ${r.location?.code || ""}`,
        render: (r) => (
          <div className="text-xs text-slate-700">
            <div>{r.warehouse?.name}</div>
            {r.location && <div className="text-[11px] text-slate-400">{r.location.code}</div>}
          </div>
        ),
      },
      {
        key: "signed_qty_base",
        label: isAr ? "الكمية (بالأساس)" : "Base Qty",
        exportValue: (r) => Number(r.signed_qty_base || 0),
        render: (r) => {
          const val = Number(r.signed_qty_base || 0);
          return (
            <span
              className={`font-mono text-xs font-bold ${
                val > 0 ? "text-emerald-600" : val < 0 ? "text-rose-600" : "text-indigo-600"
              }`}
            >
              {val > 0 ? "+" : ""}
              {val.toLocaleString(undefined, { maximumFractionDigits: 4 })}
            </span>
          );
        },
      },
      {
        key: "unit_cost",
        label: isAr ? "تكلفة الوحدة" : "Unit Cost",
        exportValue: (r) => Number(r.unit_cost || 0),
        render: (r) => <span className="font-mono text-xs text-slate-700">{Number(r.unit_cost || 0).toFixed(4)}</span>,
      },
      {
        key: "total_cost",
        label: isAr ? "إجمالي التكلفة" : "Total Cost",
        exportValue: (r) => Number(r.total_cost || 0),
        render: (r) => (
          <span className="font-mono text-xs font-semibold text-slate-900">
            {Number(r.total_cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        ),
      },
      {
        key: "balance_after_qty",
        label: isAr ? "الرصيد بعد" : "Balance After",
        exportValue: (r) => Number(r.balance_after_qty || 0),
        render: (r) => (
          <span className="font-mono text-xs text-slate-600">
            {Number(r.balance_after_qty || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}
          </span>
        ),
      },
      {
        key: "reference",
        label: isAr ? "المستند المرجعي" : "Reference",
        exportValue: (r) => `${r.reference_type}#${r.reference_id}`,
        render: (r) =>
          r.reference_type === "goods_receipt" ? (
            <Link
              href={`/${locale}/wms/receipts/${r.reference_id}`}
              className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50"
            >
              GRN #{r.reference_id}
            </Link>
          ) : (
            <span className="font-mono text-[11px] text-slate-500">
              {r.reference_type} #{r.reference_id}
            </span>
          ),
      },
    ],
    [isAr, locale, movementTypeLabels]
  );

  return (
    <WmsRoleGuard permission="read:stock">
      <div className="p-6">
        <PageHeader
          title={isAr ? "سجل حركات المخزون (الدفتر الثابت)" : "Stock Movement Ledger"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "سجل الحركات" : "Stock Movements" },
          ]}
        />
        <p className="mb-4 -mt-3 text-sm text-slate-500">
          {isAr
            ? "سجل تاريخي غير قابل للتعديل لجميع حركات الإضافة والصرف وإعادة التقييم والعكس."
            : "Immutable chronological ledger of every stock movement and cost revaluation event."}
        </p>

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof MOVEMENTS_FILTER_INITIAL, v);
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
          searchPlaceholder={isAr ? "ابحث برقم الحركة أو الملاحظات..." : "Search movement # or notes..."}
          pagination={{
            page,
            limit,
            total,
            onPageChange: setPage,
          }}
          exportFilename="wms-stock-movements"
        />
      </div>
    </WmsRoleGuard>
  );
}
