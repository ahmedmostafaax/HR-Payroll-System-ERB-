"use client";

import { useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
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
import { useEmployeeOptions } from "@/lib/hooks/useEmployeeOptions";
import { useWmsAccessStore } from "@/lib/wmsAuthStore";
import { getUser } from "@/lib/auth";
import { canWithWmsAccess } from "@/lib/permissions";
import {
  wmsWarehouseService,
  type WmsWarehouse,
} from "@/lib/services";
import { wmsWarehouseSchema } from "@/lib/validations/wms/wmsSchemas";
import { z } from "zod";

const WAREHOUSE_FILTER_INITIAL = {
  company_id: "",
  warehouse_type: "",
  is_active: "",
};

export default function WmsWarehousesPage() {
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

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:warehouses");

  const { filters, setFilter, resetFilters, apiParams } = useListFilters(WAREHOUSE_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);
  const { options: employeeOptions } = useEmployeeOptions();

  const list = useListPage(wmsWarehouseService, apiParams);

  const warehouseTypeOptions = useMemo(
    () => [
      { label: isAr ? "مخزن رئيسي" : "Main Warehouse", value: "main" },
      { label: isAr ? "مخزن فرعي" : "Branch Warehouse", value: "branch" },
      { label: isAr ? "مخزن عبور / نقل" : "Transit Warehouse", value: "transit" },
      { label: isAr ? "فحص وحجر مخزني" : "Quarantine", value: "quarantine" },
    ],
    [isAr]
  );

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
      {
        key: "warehouse_type",
        label: isAr ? "نوع المخزن" : "Warehouse Type",
        type: "select",
        options: warehouseTypeOptions,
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
    [companyFilter.companyFilterField, isAr, warehouseTypeOptions]
  );

  const fields: FormFieldConfig[] = useMemo(() => {
    const base: FormFieldConfig[] = [
      {
        name: "code",
        label: isAr ? "كود المخزن *" : "Warehouse Code *",
        type: "text",
        placeholder: "WH-MAIN",
      },
      {
        name: "name",
        label: isAr ? "اسم المخزن (عربي) *" : "Warehouse Name *",
        type: "text",
        placeholder: isAr ? "المخزن الرئيسي" : "Main Warehouse",
      },
      {
        name: "name_en",
        label: isAr ? "الاسم بالإنجليزية" : "English Name",
        type: "text",
        placeholder: "Main Warehouse",
      },
      {
        name: "warehouse_type",
        label: isAr ? "نوع المخزن" : "Warehouse Type",
        type: "select",
        options: warehouseTypeOptions,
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
        name: "manager_employee_id",
        label: isAr ? "الموظف المسؤول (اختياري)" : "Responsible Employee",
        type: "select",
        options: employeeOptions,
      },
      {
        name: "phone",
        label: isAr ? "رقم الهاتف" : "Phone",
        type: "text",
        placeholder: "01xxxxxxxxx",
      },
      {
        name: "address",
        label: isAr ? "العنوان" : "Address",
        type: "textarea",
        colSpan: 2,
      },
      {
        name: "is_active",
        label: isAr ? "المخزن نشط" : "Warehouse Active",
        type: "checkbox",
      },
    ];
    return base;
  }, [isAr, warehouseTypeOptions, companyFilter.isSuperAdmin, companyFilter.companyOptions, employeeOptions]);

  const columns: DataTableColumn<WmsWarehouse>[] = [
    {
      key: "code",
      label: isAr ? "الكود" : "Code",
      width: "110px",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-indigo-600">{row.code}</span>
      ),
    },
    {
      key: "name",
      label: isAr ? "اسم المخزن" : "Warehouse",
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-900">{row.name}</span>
          {row.name_en && <span className="text-xs text-slate-400">{row.name_en}</span>}
        </div>
      ),
    },
    {
      key: "warehouse_type",
      label: isAr ? "النوع" : "Type",
      render: (row) => (
        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200">
          {warehouseTypeOptions.find((t) => t.value === row.warehouse_type)?.label ?? row.warehouse_type}
        </span>
      ),
    },
    {
      key: "company",
      label: isAr ? "الشركة / الفرع" : "Company",
      render: (row) => (
        <span className="text-xs font-medium text-slate-600">{row.company?.name ?? "—"}</span>
      ),
    },
    {
      key: "locations",
      label: isAr ? "عدد المواقع" : "Locations",
      render: (row) => (
        <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
          {row.locations?.length ?? 0}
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

  const actions: RowAction<WmsWarehouse>[] = [
    {
      type: "view",
      onClick: (row) => router.push(`/${locale}/wms/warehouses/${row.id}`),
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
        code: list.selected.code,
        name: list.selected.name,
        name_en: list.selected.name_en ?? "",
        warehouse_type: list.selected.warehouse_type,
        company_id: list.selected.company_id ? String(list.selected.company_id) : "",
        manager_employee_id: list.selected.manager_employee_id ?? "",
        phone: list.selected.phone ?? "",
        address: list.selected.address ?? "",
        is_active: list.selected.is_active,
      }
    : {
        code: "",
        name: "",
        name_en: "",
        warehouse_type: "main",
        company_id: user?.company_id ? String(user.company_id) : "",
        manager_employee_id: "",
        phone: "",
        address: "",
        is_active: true,
      };

  return (
    <WmsRoleGuard permission="read:warehouses">
      <div className="p-6">
        <PageHeader
          title={isAr ? "إدارة المخازن ومواقع التخزين" : "Warehouses Management"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "المخازن" : "Warehouses" },
          ]}
          action={
            canManage
              ? {
                  label: isAr ? "مخزن جديد" : "New Warehouse",
                  onClick: list.openCreate,
                }
              : undefined
          }
        />
        <p className="mb-3 text-sm text-slate-500">
          {isAr
            ? "يتم إنشاء موقع تخزين افتراضي (MAIN) تلقائياً مع كل مخزن جديد"
            : "A default storage location (MAIN) is automatically created for every new warehouse"}
        </p>

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof WAREHOUSE_FILTER_INITIAL, v);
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
          exportFilename="wms-warehouses"
          pagination={{
            page: list.page,
            limit: list.limit,
            total: list.total,
            onPageChange: list.setPage,
          }}
          onSearch={list.setKeyword}
          searchPlaceholder={isAr ? "بحث بالكود أو اسم المخزن..." : "Search warehouses..."}
          onRowClick={(row) => router.push(`/${locale}/wms/warehouses/${row.id}`)}
          actions={actions}
          emptyMessage={isAr ? "لا توجد مخازن مسجلة" : "No warehouses found"}
          emptyAction={
            canManage
              ? { label: isAr ? "إضافة مخزن" : "Add Warehouse", onClick: list.openCreate }
              : undefined
          }
        />

        <FormModal
          isOpen={list.modalOpen}
          onClose={list.closeModal}
          mode={list.selected ? "edit" : "create"}
          entityName={isAr ? "المخزن" : "Warehouse"}
          schema={wmsWarehouseSchema as z.ZodTypeAny}
          defaultValues={defaultValues}
          fields={fields}
          onSubmit={list.handleSave}
          createTitle={isAr ? "إضافة مخزن جديد" : "Create Warehouse"}
          editTitle={isAr ? "تعديل بيانات المخزن" : "Edit Warehouse"}
        />

        <ConfirmDialog
          open={!!list.deleteTarget}
          title={isAr ? "حذف المخزن" : "Delete Warehouse"}
          description={
            isAr
              ? `هل أنت متأكد من حذف المخزن "${list.deleteTarget?.name}"؟`
              : `Are you sure you want to delete warehouse "${list.deleteTarget?.name}"?`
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
