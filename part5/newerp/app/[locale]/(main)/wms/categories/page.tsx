"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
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
import {
  accountService,
  wmsCategoryService,
  type WmsProductCategory,
} from "@/lib/services";
import { wmsCategorySchema } from "@/lib/validations/wms/wmsSchemas";
import { z } from "zod";

const CATEGORY_FILTER_INITIAL = {
  company_id: "",
  is_active: "",
};

export default function WmsCategoriesPage() {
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
  const { filters, setFilter, resetFilters, apiParams } = useListFilters(CATEGORY_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);
  const list = useListPage(wmsCategoryService, apiParams);

  const [accountOptions, setAccountOptions] = useState<{ label: string; value: number }[]>([]);
  const [allCategories, setAllCategories] = useState<WmsProductCategory[]>([]);

  useEffect(() => {
    accountService
      .getAll({ limit: 1000 })
      .then((res) => {
        const posting = (res.data ?? []).filter((a) => a.is_posting);
        setAccountOptions(posting.map((a) => ({ label: `${a.code} - ${a.name}`, value: a.id })));
      })
      .catch(() => {});
    wmsCategoryService
      .getAll({ limit: 500 })
      .then((res) => setAllCategories(res.data ?? []))
      .catch(() => {});
  }, []);

  const parentOptions = useMemo(
    () =>
      (allCategories.length > 0 ? allCategories : list.data)
        .filter((c) => c.id !== list.selected?.id)
        .map((c) => ({ label: `${c.code} - ${c.name}`, value: c.id })),
    [allCategories, list.data, list.selected?.id]
  );

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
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
    [companyFilter.companyFilterField, isAr]
  );

  const fields: FormFieldConfig[] = useMemo(
    () => [
      {
        name: "code",
        label: isAr ? "كود التصنيف *" : "Category Code *",
        type: "text",
        placeholder: "CAT-01",
      },
      {
        name: "name",
        label: isAr ? "اسم التصنيف *" : "Category Name *",
        type: "text",
      },
      {
        name: "name_en",
        label: isAr ? "الاسم بالإنجليزية" : "English Name",
        type: "text",
      },
      {
        name: "parent_id",
        label: isAr ? "التصنيف الأب (اختياري)" : "Parent Category",
        type: "select",
        options: parentOptions,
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
        name: "inventory_account_id",
        label: isAr ? "حساب المخزون المخصص (اختياري)" : "Inventory GL Override",
        type: "select",
        options: accountOptions,
      },
      {
        name: "cogs_account_id",
        label: isAr ? "حساب تكلفة المنصرف المخصص" : "COGS GL Override",
        type: "select",
        options: accountOptions,
      },
      {
        name: "adjustment_account_id",
        label: isAr ? "حساب التسويات المخصص" : "Adjustment GL Override",
        type: "select",
        options: accountOptions,
      },
      {
        name: "is_active",
        label: isAr ? "نشط" : "Active",
        type: "checkbox",
      },
    ],
    [isAr, parentOptions, companyFilter.isSuperAdmin, companyFilter.companyOptions, accountOptions]
  );

  const columns: DataTableColumn<WmsProductCategory>[] = [
    {
      key: "code",
      label: isAr ? "الكود" : "Code",
      width: "110px",
      render: (row) => <span className="font-mono text-xs font-bold text-indigo-600">{row.code}</span>,
    },
    {
      key: "name",
      label: isAr ? "اسم التصنيف" : "Category Name",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          {row.parent && (
            <p className="text-xs text-slate-400">
              {isAr ? "تابع لـ:" : "Parent:"} {row.parent.name}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "inventoryAccount",
      label: isAr ? "حساب المخزون" : "Inventory GL",
      render: (row) =>
        row.inventoryAccount ? `${row.inventoryAccount.code} - ${row.inventoryAccount.name}` : "—",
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

  const actions: RowAction<WmsProductCategory>[] = canManage
    ? [
        { type: "edit", onClick: list.openEdit },
        { type: "delete", onClick: (row) => list.setDeleteTarget(row) },
      ]
    : [];

  const defaultValues = list.selected
    ? {
        code: list.selected.code,
        name: list.selected.name,
        name_en: list.selected.name_en ?? "",
        parent_id: list.selected.parent_id ?? "",
        company_id: list.selected.company_id ? String(list.selected.company_id) : "",
        inventory_account_id: list.selected.inventory_account_id ?? "",
        cogs_account_id: list.selected.cogs_account_id ?? "",
        adjustment_account_id: list.selected.adjustment_account_id ?? "",
        is_active: list.selected.is_active,
      }
    : {
        code: "",
        name: "",
        name_en: "",
        parent_id: "",
        company_id: "",
        inventory_account_id: "",
        cogs_account_id: "",
        adjustment_account_id: "",
        is_active: true,
      };

  return (
    <WmsRoleGuard permission="read:products">
      <div className="p-6">
        <PageHeader
          title={isAr ? "تصنيفات المنتجات" : "Product Categories"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "التصنيفات" : "Categories" },
          ]}
          action={
            canManage
              ? {
                  label: isAr ? "تصنيف جديد" : "New Category",
                  onClick: list.openCreate,
                }
              : undefined
          }
        />

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof CATEGORY_FILTER_INITIAL, v);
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
          exportFilename="wms-categories"
          pagination={{
            page: list.page,
            limit: list.limit,
            total: list.total,
            onPageChange: list.setPage,
          }}
          onSearch={list.setKeyword}
          searchPlaceholder={isAr ? "بحث في التصنيفات..." : "Search categories..."}
          actions={actions}
          emptyMessage={isAr ? "لا توجد تصنيفات بعد" : "No categories found"}
        />

        <FormModal
          isOpen={list.modalOpen}
          onClose={list.closeModal}
          mode={list.selected ? "edit" : "create"}
          entityName={isAr ? "التصنيف" : "Category"}
          schema={wmsCategorySchema as z.ZodTypeAny}
          defaultValues={defaultValues}
          fields={fields}
          onSubmit={async (formData) => {
            await list.handleSave(formData);
            const res = await wmsCategoryService.getAll({ limit: 500 }).catch(() => null);
            if (res?.data) setAllCategories(res.data);
          }}
          createTitle={isAr ? "إضافة تصنيف جديد" : "Create Category"}
          editTitle={isAr ? "تعديل التصنيف" : "Edit Category"}
        />

        <ConfirmDialog
          open={!!list.deleteTarget}
          title={isAr ? "حذف التصنيف" : "Delete Category"}
          description={
            isAr
              ? `هل أنت متأكد من حذف التصنيف "${list.deleteTarget?.name}"؟`
              : `Delete category "${list.deleteTarget?.name}"?`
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
