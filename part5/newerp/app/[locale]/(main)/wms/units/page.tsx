"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  PageHeader,
  DataTable,
  FormModal,
  ConfirmDialog,
  type DataTableColumn,
  type RowAction,
  type FormFieldConfig,
} from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { useListPage } from "@/lib/hooks/useListPage";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { notify, type ApiErrorLike } from "@/lib/toast";
import {
  wmsProductService,
  wmsUnitConversionService,
  wmsUnitService,
  type WmsUnit,
  type WmsUnitConversion,
} from "@/lib/services";
import { wmsUnitConversionSchema, wmsUnitSchema } from "@/lib/validations/wms/wmsSchemas";
import { z } from "zod";

export default function WmsUnitsPage() {
  const params = useParams();
  const locale = params?.locale as string;
  const isAr = locale === "ar";
  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:products");

  const [tab, setTab] = useState<"units" | "conversions">("units");
  const list = useListPage(wmsUnitService);

  // Conversions state
  const [conversions, setConversions] = useState<WmsUnitConversion[]>([]);
  const [convLoading, setConvLoading] = useState(false);
  const [convModalOpen, setConvModalOpen] = useState(false);
  const [deleteConvTarget, setDeleteConvTarget] = useState<WmsUnitConversion | null>(null);
  const [deletingConv, setDeletingConv] = useState(false);
  const [productOptions, setProductOptions] = useState<{ label: string; value: number }[]>([]);
  const [allUnits, setAllUnits] = useState<WmsUnit[]>([]);

  const loadAllUnits = useCallback(async () => {
    try {
      const res = await wmsUnitService.getAll({ limit: 500 });
      setAllUnits(res.data ?? []);
    } catch {
      // ignore fallback to list.data
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadAllUnits();
    });
    return () => {
      active = false;
    };
  }, [loadAllUnits]);

  const loadConversions = useCallback(async () => {
    setConvLoading(true);
    try {
      const [convRes, prodRes, unitsRes] = await Promise.all([
        wmsUnitConversionService.getAll(),
        wmsProductService.getAll({ limit: 500 }),
        wmsUnitService.getAll({ limit: 500 }),
      ]);
      setConversions(convRes.data ?? []);
      setAllUnits(unitsRes.data ?? []);
      setProductOptions(
        (prodRes.data ?? []).map((p) => ({ label: `${p.sku} - ${p.name}`, value: p.id }))
      );
    } catch (err) {
      notify.handleApiError(err as ApiErrorLike);
    } finally {
      setConvLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (tab === "conversions") {
      Promise.resolve().then(() => {
        if (active) void loadConversions();
      });
    }
    return () => {
      active = false;
    };
  }, [tab, loadConversions]);

  const unitOptions = useMemo(
    () => (allUnits.length > 0 ? allUnits : list.data).map((u) => ({ label: `${u.name} (${u.code})`, value: u.id })),
    [allUnits, list.data]
  );

  const unitFields: FormFieldConfig[] = useMemo(
    () => [
      { name: "code", label: isAr ? "الرمز *" : "Code *", type: "text", placeholder: "BOX" },
      { name: "name", label: isAr ? "الاسم *" : "Name *", type: "text", placeholder: isAr ? "علبة" : "Box" },
      { name: "name_en", label: isAr ? "الاسم بالإنجليزية" : "English Name", type: "text" },
      {
        name: "decimal_precision",
        label: isAr ? "الكسور العشرية (0-4)" : "Decimal Precision (0-4)",
        type: "number",
      },
      { name: "is_active", label: isAr ? "نشط" : "Active", type: "checkbox" },
    ],
    [isAr]
  );

  const unitColumns: DataTableColumn<WmsUnit>[] = [
    {
      key: "code",
      label: isAr ? "الرمز" : "Code",
      width: "110px",
      render: (row) => <span className="font-mono text-xs font-bold text-indigo-600">{row.code}</span>,
    },
    { key: "name", label: isAr ? "الاسم" : "Name" },
    {
      key: "name_en",
      label: isAr ? "الاسم بالإنجليزية" : "English Name",
      render: (row) => row.name_en || "—",
    },
    {
      key: "decimal_precision",
      label: isAr ? "الدقة العشرية" : "Precision",
      render: (row) => <span className="font-mono text-xs">{row.decimal_precision}</span>,
    },
    {
      key: "is_active",
      label: isAr ? "الحالة" : "Status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.is_active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
          }`}
        >
          {row.is_active ? (isAr ? "نشط" : "Active") : isAr ? "موقوف" : "Inactive"}
        </span>
      ),
    },
  ];

  const unitActions: RowAction<WmsUnit>[] = canManage
    ? [
        { type: "edit", onClick: list.openEdit },
        { type: "delete", onClick: (row) => list.setDeleteTarget(row) },
      ]
    : [];

  const convFields: FormFieldConfig[] = useMemo(
    () => [
      {
        name: "product_id",
        label: isAr ? "المنتج (اتركه فارغاً للتحويل العام)" : "Product (optional for global rule)",
        type: "select",
        options: productOptions,
        colSpan: 2,
      },
      {
        name: "from_unit_id",
        label: isAr ? "من وحدة *" : "From Unit *",
        type: "select",
        options: unitOptions,
      },
      {
        name: "to_unit_id",
        label: isAr ? "إلى وحدة *" : "To Unit *",
        type: "select",
        options: unitOptions,
      },
      {
        name: "conversion_factor",
        label: isAr ? "معامل التحويل (1 من = كم إلى) *" : "Factor (1 From = X To) *",
        type: "number",
        colSpan: 2,
      },
    ],
    [isAr, productOptions, unitOptions]
  );

  const convColumns: DataTableColumn<WmsUnitConversion>[] = [
    {
      key: "product",
      label: isAr ? "النطاق / المنتج" : "Scope / Product",
      render: (row) =>
        row.product ? (
          <span className="text-xs font-semibold text-indigo-700">
            {row.product.sku} - {row.product.name}
          </span>
        ) : (
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
            {isAr ? "تحويل عام" : "Global"}
          </span>
        ),
    },
    {
      key: "fromUnit",
      label: isAr ? "من وحدة" : "From",
      render: (row) => `${row.fromUnit?.name ?? ""} (${row.fromUnit?.code ?? ""})`,
    },
    {
      key: "conversion_factor",
      label: isAr ? "المعامل" : "Factor",
      render: (row) => (
        <span className="font-mono font-bold text-emerald-700">{Number(row.conversion_factor)}</span>
      ),
    },
    {
      key: "toUnit",
      label: isAr ? "إلى وحدة" : "To",
      render: (row) => `${row.toUnit?.name ?? ""} (${row.toUnit?.code ?? ""})`,
    },
  ];

  return (
    <WmsRoleGuard permission="read:products">
      <div className="p-6 space-y-4">
        <PageHeader
          title={isAr ? "وحدات القياس ومعاملات التحويل" : "Units & Conversions"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "وحدات القياس" : "Units" },
          ]}
          action={
            canManage
              ? {
                  label:
                    tab === "units"
                      ? isAr
                        ? "وحدة جديدة"
                        : "New Unit"
                      : isAr
                      ? "تحويل جديد"
                      : "New Conversion",
                  onClick: () => (tab === "units" ? list.openCreate() : setConvModalOpen(true)),
                }
              : undefined
          }
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("units")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "units"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {isAr ? "وحدات القياس" : "Units of Measure"}
          </button>
          <button
            type="button"
            onClick={() => setTab("conversions")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "conversions"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {isAr ? "معاملات التحويل" : "Unit Conversions"}
          </button>
        </div>

        {tab === "units" ? (
          <DataTable
            columns={unitColumns}
            data={list.data}
            loading={list.loading}
            pagination={{
              page: list.page,
              limit: list.limit,
              total: list.total,
              onPageChange: list.setPage,
            }}
            onSearch={list.setKeyword}
            searchPlaceholder={isAr ? "بحث في الوحدات..." : "Search units..."}
            actions={unitActions}
            emptyMessage={isAr ? "لا توجد وحدات" : "No units found"}
          />
        ) : (
          <DataTable
            columns={convColumns}
            data={conversions}
            loading={convLoading}
            actions={
              canManage
                ? [{ type: "delete", onClick: (row) => setDeleteConvTarget(row) }]
                : []
            }
            emptyMessage={isAr ? "لا توجد معاملات تحويل" : "No conversions found"}
          />
        )}

        <FormModal
          isOpen={list.modalOpen}
          onClose={list.closeModal}
          mode={list.selected ? "edit" : "create"}
          entityName={isAr ? "الوحدة" : "Unit"}
          schema={wmsUnitSchema as z.ZodTypeAny}
          defaultValues={
            list.selected
              ? {
                  code: list.selected.code,
                  name: list.selected.name,
                  name_en: list.selected.name_en ?? "",
                  decimal_precision: list.selected.decimal_precision,
                  is_active: list.selected.is_active,
                }
              : { code: "", name: "", name_en: "", decimal_precision: 2, is_active: true }
          }
          fields={unitFields}
          onSubmit={async (formData) => {
            await list.handleSave(formData);
            await loadAllUnits();
          }}
          createTitle={isAr ? "إضافة وحدة قياس" : "Add Unit"}
          editTitle={isAr ? "تعديل وحدة القياس" : "Edit Unit"}
        />

        <FormModal
          isOpen={convModalOpen}
          onClose={() => setConvModalOpen(false)}
          mode="create"
          entityName={isAr ? "تحويل وحدة" : "Conversion"}
          schema={wmsUnitConversionSchema as z.ZodTypeAny}
          defaultValues={{ product_id: "", from_unit_id: "", to_unit_id: "", conversion_factor: 1 }}
          fields={convFields}
          onSubmit={async (formData) => {
            await wmsUnitConversionService.create(formData as Partial<WmsUnitConversion>);
            notify.success(isAr ? "تمت إضافة معامل التحويل" : "Conversion added");
            setConvModalOpen(false);
            await loadConversions();
          }}
          createTitle={isAr ? "إضافة معامل تحويل" : "Add Unit Conversion"}
        />

        <ConfirmDialog
          open={!!list.deleteTarget}
          title={isAr ? "حذف الوحدة" : "Delete Unit"}
          description={isAr ? "هل تريد حذف هذه الوحدة؟" : "Delete this unit?"}
          confirmLabel={isAr ? "حذف" : "Delete"}
          cancelLabel={isAr ? "إلغاء" : "Cancel"}
          loading={list.deleting}
          onConfirm={list.confirmDelete}
          onCancel={() => list.setDeleteTarget(null)}
        />

        <ConfirmDialog
          open={!!deleteConvTarget}
          title={isAr ? "حذف التحويل" : "Delete Conversion"}
          description={isAr ? "هل تريد حذف معامل التحويل هذا؟" : "Delete this conversion rule?"}
          confirmLabel={isAr ? "حذف" : "Delete"}
          cancelLabel={isAr ? "إلغاء" : "Cancel"}
          loading={deletingConv}
          onConfirm={async () => {
            if (!deleteConvTarget) return;
            setDeletingConv(true);
            try {
              await wmsUnitConversionService.delete(deleteConvTarget.id);
              setDeleteConvTarget(null);
              await loadConversions();
            } catch (err) {
              notify.handleApiError(err as ApiErrorLike);
            } finally {
              setDeletingConv(false);
            }
          }}
          onCancel={() => setDeleteConvTarget(null)}
        />
      </div>
    </WmsRoleGuard>
  );
}
