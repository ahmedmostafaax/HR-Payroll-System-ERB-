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
  wmsSupplierService,
  type WmsSupplier,
} from "@/lib/services";
import { wmsSupplierSchema } from "@/lib/validations/wms/wmsSchemas";
import { z } from "zod";

const SUPPLIER_FILTER_INITIAL = {
  company_id: "",
  is_active: "",
};

export default function WmsSuppliersPage() {
  const params = useParams();
  const locale = params?.locale as string;
  const isAr = locale === "ar";
  const user = getUser();
  const wmsAccess = useWmsAccessStore((s) => s.data);
  const loadWmsAccess = useWmsAccessStore((s) => s.load);

  useEffect(() => {
    loadWmsAccess();
  }, [loadWmsAccess]);

  const canManage = canWithWmsAccess(user, wmsAccess, "manage:suppliers");
  const { filters, setFilter, resetFilters, apiParams } = useListFilters(SUPPLIER_FILTER_INITIAL);
  const companyFilter = useCompanyFilter(isAr);
  const list = useListPage(wmsSupplierService, apiParams);

  const [accountOptions, setAccountOptions] = useState<{ label: string; value: number }[]>([]);

  useEffect(() => {
    accountService
      .getAll({ limit: 1000 })
      .then((res) => {
        const posting = (res.data ?? []).filter((a) => a.is_posting);
        setAccountOptions(posting.map((a) => ({ label: `${a.code} - ${a.name}`, value: a.id })));
      })
      .catch(() => {});
  }, []);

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
      { name: "code", label: isAr ? "كود المورد *" : "Supplier Code *", type: "text", placeholder: "SUP-001" },
      { name: "name", label: isAr ? "اسم المورد *" : "Supplier Name *", type: "text" },
      { name: "contact_person", label: isAr ? "الشخص المسؤول" : "Contact Person", type: "text" },
      { name: "phone", label: isAr ? "رقم الهاتف" : "Phone", type: "text" },
      { name: "email", label: isAr ? "البريد الإلكتروني" : "Email", type: "email" },
      { name: "tax_number", label: isAr ? "الرقم الضريبي" : "Tax Number", type: "text" },
      { name: "commercial_register", label: isAr ? "السجل التجاري" : "Commercial Register", type: "text" },
      { name: "payment_terms_days", label: isAr ? "فترة السداد (أيام)" : "Payment Terms (Days)", type: "number" },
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
        name: "payable_account_id",
        label: isAr ? "حساب المورد المحاسبي (اختياري)" : "Payable GL Account",
        type: "select",
        options: accountOptions,
      },
      { name: "address", label: isAr ? "العنوان" : "Address", type: "textarea", colSpan: 2 },
      { name: "notes", label: isAr ? "ملاحظات" : "Notes", type: "textarea", colSpan: 2 },
      { name: "is_active", label: isAr ? "نشط" : "Active", type: "checkbox" },
    ],
    [isAr, companyFilter.isSuperAdmin, companyFilter.companyOptions, accountOptions]
  );

  const columns: DataTableColumn<WmsSupplier>[] = [
    {
      key: "code",
      label: isAr ? "الكود" : "Code",
      width: "110px",
      render: (row) => <span className="font-mono text-xs font-bold text-indigo-600">{row.code}</span>,
    },
    {
      key: "name",
      label: isAr ? "اسم المورد" : "Supplier",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.name}</p>
          {row.contact_person && <p className="text-xs text-slate-400">{row.contact_person}</p>}
        </div>
      ),
    },
    {
      key: "phone",
      label: isAr ? "الهاتف / البريد" : "Contact",
      render: (row) => (
        <div className="text-xs text-slate-600">
          <p>{row.phone || "—"}</p>
          {row.email && <p className="text-slate-400">{row.email}</p>}
        </div>
      ),
    },
    {
      key: "tax_number",
      label: isAr ? "الرقم الضريبي" : "Tax ID",
      render: (row) => <span className="font-mono text-xs text-slate-700">{row.tax_number || "—"}</span>,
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

  const actions: RowAction<WmsSupplier>[] = canManage
    ? [
        { type: "edit", onClick: list.openEdit },
        { type: "delete", onClick: (row) => list.setDeleteTarget(row) },
      ]
    : [];

  const defaultValues = list.selected
    ? {
        code: list.selected.code,
        name: list.selected.name,
        contact_person: list.selected.contact_person ?? "",
        phone: list.selected.phone ?? "",
        email: list.selected.email ?? "",
        tax_number: list.selected.tax_number ?? "",
        commercial_register: list.selected.commercial_register ?? "",
        payment_terms_days: list.selected.payment_terms_days ?? 0,
        company_id: list.selected.company_id ? String(list.selected.company_id) : "",
        payable_account_id: list.selected.payable_account_id ?? "",
        address: list.selected.address ?? "",
        notes: list.selected.notes ?? "",
        is_active: list.selected.is_active,
      }
    : {
        code: "",
        name: "",
        contact_person: "",
        phone: "",
        email: "",
        tax_number: "",
        commercial_register: "",
        payment_terms_days: 0,
        company_id: "",
        payable_account_id: "",
        address: "",
        notes: "",
        is_active: true,
      };

  return (
    <WmsRoleGuard permission="read:suppliers">
      <div className="p-6">
        <PageHeader
          title={isAr ? "إدارة الموردين" : "Suppliers"}
          breadcrumbs={[
            { label: isAr ? "لوحة المخازن" : "WMS", href: `/${locale}/wms` },
            { label: isAr ? "الموردون" : "Suppliers" },
          ]}
          action={
            canManage
              ? { label: isAr ? "مورد جديد" : "New Supplier", onClick: list.openCreate }
              : undefined
          }
        />
        <p className="mb-3 text-sm text-slate-500">
          {isAr
            ? "سجل الموردين المستقل عن حسابات المستخدمين والموظفين"
            : "Independent vendor registry separate from system users and employees"}
        </p>

        <ListFilters
          fields={filterFields}
          values={filters}
          onChange={(k, v) => {
            setFilter(k as keyof typeof SUPPLIER_FILTER_INITIAL, v);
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
          exportFilename="wms-suppliers"
          pagination={{
            page: list.page,
            limit: list.limit,
            total: list.total,
            onPageChange: list.setPage,
          }}
          onSearch={list.setKeyword}
          searchPlaceholder={isAr ? "بحث بالاسم أو الكود أو الرقم الضريبي..." : "Search suppliers..."}
          actions={actions}
          emptyMessage={isAr ? "لا يوجد موردون مسجلون" : "No suppliers found"}
        />

        <FormModal
          isOpen={list.modalOpen}
          onClose={list.closeModal}
          mode={list.selected ? "edit" : "create"}
          entityName={isAr ? "المورد" : "Supplier"}
          schema={wmsSupplierSchema as z.ZodTypeAny}
          defaultValues={defaultValues}
          fields={fields}
          onSubmit={list.handleSave}
          createTitle={isAr ? "إضافة مورد جديد" : "Create Supplier"}
          editTitle={isAr ? "تعديل بيانات المورد" : "Edit Supplier"}
        />

        <ConfirmDialog
          open={!!list.deleteTarget}
          title={isAr ? "حذف المورد" : "Delete Supplier"}
          description={
            isAr
              ? `هل أنت متأكد من حذف المورد "${list.deleteTarget?.name}"؟`
              : `Delete supplier "${list.deleteTarget?.name}"?`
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
