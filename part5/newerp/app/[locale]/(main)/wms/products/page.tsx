"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import {
  PageHeader,
  DataTable,
  FormModal,
  ConfirmDialog,
  ListFilters,
  type DataTableColumn,
  type RowAction,
  type FormFieldConfig,
  type FilterFieldConfig,
} from "@/components/shared";
import { WmsRoleGuard } from "@/components/wms/WmsRoleGuard";
import { useListPage } from "@/lib/hooks/useListPage";
import { useListFilters } from "@/lib/hooks/useListFilters";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import { notify, type ApiErrorLike } from "@/lib/toast";
import {
  wmsCategoryService,
  wmsProductService,
  wmsUnitService,
  type WmsProduct,
} from "@/lib/services";
import { wmsProductSchema } from "@/lib/validations/wms/wmsSchemas";
import { z } from "zod";

const PRODUCT_FILTER_INITIAL = {
  company_id: "",
  category_id: "",
  base_unit_id: "",
  product_type: "",
  is_active: "",
};

export default function WmsProductsPage() {
  const params = useParams();
  const router = useRouter();
  const locale = params?.locale as string;
  const isAr = locale === "ar";
  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:products");

  const { filters, setFilter, resetFilters, apiParams } = useListFilters(PRODUCT_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);
  const list = useListPage(wmsProductService, apiParams);

  const [categoryOptions, setCategoryOptions] = useState<{ label: string; value: number }[]>([]);
  const [unitOptions, setUnitOptions] = useState<{ label: string; value: number }[]>([]);

  useEffect(() => {
    Promise.all([
      wmsCategoryService.getAll({ limit: 500 }),
      wmsUnitService.getAll({ limit: 500 }),
    ])
      .then(([catRes, unitRes]) => {
        setCategoryOptions(
          (catRes.data ?? []).map((c) => ({
            label: `${c.code} - ${c.name}`,
            value: c.id,
          }))
        );
        setUnitOptions(
          (unitRes.data ?? []).map((u) => ({
            label: `${u.name} (${u.code})`,
            value: u.id,
          }))
        );
      })
      .catch(() => {});
  }, []);

  const productTypeOptions = useMemo(
    () => [
      { label: isAr ? "مخزني (يقبل الاستلام والصرف والجرد)" : "Storable (tracked inventory)", value: "storable" },
      { label: isAr ? "استهلاكي / خدمي (لا يُستلم في المخزون)" : "Consumable (non-inventory)", value: "consumable" },
    ],
    [isAr]
  );

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
      {
        key: "category_id",
        label: isAr ? "التصنيف" : "Category",
        type: "select",
        options: categoryOptions,
      },
      {
        key: "base_unit_id",
        label: isAr ? "الوحدة الأساسية" : "Base Unit",
        type: "select",
        options: unitOptions,
      },
      {
        key: "product_type",
        label: isAr ? "نوع المنتج" : "Product Type",
        type: "select",
        options: productTypeOptions,
      },
      {
        key: "is_active",
        label: isAr ? "الحالة" : "Status",
        type: "select",
        options: [
          { label: isAr ? "نشط" : "Active", value: "true" },
          { label: isAr ? "موقوف" : "Inactive", value: "false" },
        ],
      },
    ],
    [companyFilter.companyFilterField, isAr, categoryOptions, unitOptions, productTypeOptions]
  );

  const fields: FormFieldConfig[] = useMemo(
    () => [
      {
        name: "sku",
        label: isAr ? "رمز الصنف (SKU)" : "SKU",
        type: "text",
        placeholder: isAr ? "اتركه فارغاً للتوليد التلقائي" : "Leave blank to auto-generate",
        actionButton: !list.selected
          ? {
              label: isAr ? "توليد تلقائي" : "Auto SKU",
              icon: <Sparkles className="h-3.5 w-3.5" />,
              onClick: async (setValue) => {
                try {
                  const res = await wmsProductService.nextSku();
                  if (res?.sku) setValue("sku", res.sku);
                } catch (err) {
                  notify.handleApiError(err as ApiErrorLike);
                }
              },
            }
          : undefined,
      },
      {
        name: "barcode",
        label: isAr ? "الباركود (اختياري)" : "Barcode (Optional)",
        type: "text",
        placeholder: "6221234567890",
      },
      {
        name: "name",
        label: isAr ? "اسم المنتج (عربي) *" : "Product Name *",
        type: "text",
      },
      {
        name: "name_en",
        label: isAr ? "الاسم بالإنجليزية" : "English Name",
        type: "text",
      },
      {
        name: "category_id",
        label: isAr ? "التصنيف" : "Category",
        type: "select",
        options: categoryOptions,
      },
      {
        name: "base_unit_id",
        label: isAr ? "الوحدة الأساسية *" : "Base Unit *",
        type: "select",
        options: unitOptions,
      },
      {
        name: "product_type",
        label: isAr ? "النوع" : "Product Type",
        type: "select",
        options: productTypeOptions,
      },
      ...(companyFilter.isSuperAdmin
        ? [
            {
              name: "company_id",
              label: isAr ? "الشركة / الفرع" : "Company / Branch",
              type: "select" as const,
              options: companyFilter.companyOptions,
            },
          ]
        : []),
      {
        name: "selling_price",
        label: isAr ? "سعر البيع (منفصل عن التكلفة)" : "Selling Price",
        type: "number",
      },
      {
        name: "standard_cost",
        label: isAr ? "التكلفة التقديرية الأولية" : "Standard Cost",
        type: "number",
      },
      {
        name: "min_stock_qty",
        label: isAr ? "الحد الأدنى للمخزون" : "Minimum Stock Qty",
        type: "number",
      },
      {
        name: "reorder_point",
        label: isAr ? "نقطة إعادة الطلب" : "Reorder Point",
        type: "number",
      },
      {
        name: "reorder_qty",
        label: isAr ? "كمية إعادة الطلب" : "Reorder Qty",
        type: "number",
      },
      {
        name: "description",
        label: isAr ? "الوصف" : "Description",
        type: "textarea",
        colSpan: 2,
      },
      {
        name: "is_active",
        label: isAr ? "المنتج نشط" : "Product Active",
        type: "checkbox",
      },
    ],
    [
      isAr,
      list.selected,
      categoryOptions,
      unitOptions,
      productTypeOptions,
      companyFilter.isSuperAdmin,
      companyFilter.companyOptions,
    ]
  );

  const columns: DataTableColumn<WmsProduct>[] = [
    {
      key: "sku",
      label: "SKU",
      width: "120px",
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-mono text-xs font-bold text-indigo-600">{row.sku}</span>
          {row.barcode && <span className="text-[10px] text-slate-400 font-mono">{row.barcode}</span>}
        </div>
      ),
    },
    {
      key: "name",
      label: isAr ? "المنتج" : "Product",
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.image_url ? (
            <img
              src={row.image_url}
              alt={row.name}
              className="h-9 w-9 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : null}
          <div>
            <p className="font-semibold text-slate-900">{row.name}</p>
            {row.name_en && <p className="text-xs text-slate-400">{row.name_en}</p>}
          </div>
        </div>
      ),
    },
    {
      key: "category",
      label: isAr ? "التصنيف" : "Category",
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">{row.category?.name ?? "—"}</span>
      ),
    },
    {
      key: "baseUnit",
      label: isAr ? "الوحدة" : "Unit",
      render: (row) => (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
          {row.baseUnit?.name ?? "—"}
        </span>
      ),
    },
    {
      key: "product_type",
      label: isAr ? "النوع" : "Type",
      render: (row) => {
        const isConsumable = row.product_type === "consumable" || row.track_inventory === false;
        return (
          <span
            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isConsumable
                ? "bg-amber-50 text-amber-800 border border-amber-200"
                : "bg-indigo-50 text-indigo-700 border border-indigo-200"
            }`}
          >
            {isConsumable
              ? isAr
                ? "استهلاكي (غير مخزني)"
                : "Consumable"
              : isAr
                ? "مخزني"
                : "Storable"}
          </span>
        );
      },
    },
    {
      key: "selling_price",
      label: isAr ? "سعر البيع" : "Selling Price",
      render: (row) => (
        <span className="font-semibold text-emerald-700">
          {Number(row.selling_price ?? 0).toLocaleString(isAr ? "ar-EG" : "en-US")} EGP
        </span>
      ),
    },
    {
      key: "reorder_point",
      label: isAr ? "حد الطلب / الأدنى" : "Reorder / Min",
      render: (row) => (
        <span className="text-xs text-slate-600">
          {Number(row.reorder_point ?? 0)} / {Number(row.min_stock_qty ?? 0)}
        </span>
      ),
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

  const actions: RowAction<WmsProduct>[] = [
    {
      type: "view",
      onClick: (row) => router.push(`/${locale}/wms/products/${row.id}`),
    },
  ];
  if (canManage) {
    actions.push(
      { type: "edit", onClick: list.openEdit },
      { type: "delete", onClick: (row) => list.setDeleteTarget(row) }
    );
  }

  const defaultValues = list.selected
    ? {
        sku: list.selected.sku,
        barcode: list.selected.barcode ?? "",
        name: list.selected.name,
        name_en: list.selected.name_en ?? "",
        category_id: list.selected.category_id ?? "",
        base_unit_id: list.selected.base_unit_id,
        product_type: list.selected.product_type,
        company_id: list.selected.company_id ? String(list.selected.company_id) : "",
        selling_price: Number(list.selected.selling_price ?? 0),
        standard_cost: Number(list.selected.standard_cost ?? 0),
        min_stock_qty: Number(list.selected.min_stock_qty ?? 0),
        reorder_point: Number(list.selected.reorder_point ?? 0),
        reorder_qty: Number(list.selected.reorder_qty ?? 0),
        description: list.selected.description ?? "",
        is_active: list.selected.is_active,
      }
    : {
        sku: "",
        barcode: "",
        name: "",
        name_en: "",
        category_id: "",
        base_unit_id: unitOptions[0]?.value ?? "",
        product_type: "storable",
        company_id: user?.company_id ? String(user.company_id) : "",
        selling_price: 0,
        standard_cost: 0,
        min_stock_qty: 0,
        reorder_point: 0,
        reorder_qty: 0,
        description: "",
        is_active: true,
      };

  return (
    <WmsRoleGuard permission="read:products">
      <div className="p-6">
        <PageHeader
          title={isAr ? "المنتجات ودليل الأصناف (SKUs)" : "Products & SKUs"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "المنتجات" : "Products" },
          ]}
          action={
            canManage
              ? {
                  label: isAr ? "منتج جديد" : "New Product",
                  onClick: list.openCreate,
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof PRODUCT_FILTER_INITIAL, v);
            list.setPage(1);
          }}
          onReset={() => {
            resetFilters();
            list.setPage(1);
          }}
          isAr={isAr}
        />

        <DataTable
          columns={columns}
          data={list.data}
          loading={list.loading}
          exportFetcher={list.fetchAllData}
          exportFilename="wms-products"
          pagination={{
            page: list.page,
            limit: list.limit,
            total: list.total,
            onPageChange: list.setPage,
          }}
          onSearch={list.setKeyword}
          searchPlaceholder={isAr ? "بحث بالـ SKU أو الباركود أو اسم المنتج..." : "Search SKU, barcode or name..."}
          onRowClick={(row) => router.push(`/${locale}/wms/products/${row.id}`)}
          actions={actions}
          emptyMessage={isAr ? "لا توجد منتجات مسجلة" : "No products found"}
          emptyAction={
            canManage
              ? { label: isAr ? "إضافة منتج" : "Add Product", onClick: list.openCreate }
              : undefined
          }
        />

        <FormModal
          isOpen={list.modalOpen}
          onClose={list.closeModal}
          mode={list.selected ? "edit" : "create"}
          entityName={isAr ? "المنتج" : "Product"}
          schema={wmsProductSchema as z.ZodTypeAny}
          defaultValues={defaultValues}
          fields={fields}
          onSubmit={list.handleSave}
          createTitle={isAr ? "إضافة منتج جديد" : "Create Product"}
          editTitle={isAr ? "تعديل بيانات المنتج" : "Edit Product"}
        />

        <ConfirmDialog
          open={!!list.deleteTarget}
          title={isAr ? "حذف المنتج" : "Delete Product"}
          description={
            isAr
              ? `هل أنت متأكد من حذف المنتج "${list.deleteTarget?.name}"؟`
              : `Are you sure you want to delete "${list.deleteTarget?.name}"?`
          }
          confirmLabel={isAr ? "حذف" : "Delete"}
          cancelLabel={isAr ? "إلغاء" : "Cancel"}
          loading={list.deleting}
          onConfirm={list.confirmDelete}
          onCancel={() => list.setDeleteTarget(null)}
        />
      </div>
    </WmsRoleGuard>
  );
}
