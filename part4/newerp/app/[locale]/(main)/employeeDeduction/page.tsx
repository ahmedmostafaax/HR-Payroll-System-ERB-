"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  RoleGuard,
  PageHeader,
  DataTable,
  FormModal,
  ConfirmDialog,
  ApprovalBadge,
  PeriodFilter,
  ListFilters,
  type FilterFieldConfig,
} from "@/components/shared";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import type { DataTableColumn, RowAction, FormFieldConfig } from "@/components/shared";
import { useListPage } from "@/lib/hooks/useListPage";
import { usePeriodFilter } from "@/lib/hooks/usePeriodFilter";
import { getUser } from "@/lib/auth";
import { can, Permission } from "@/lib/permissions";
import { notify } from "@/lib/toast";
import { deductionService, type EmployeeDeduction } from "@/lib/services";
import { employeeService } from "@/lib/services";
import { employeeDeductionSchema } from "@/lib/validations/employeeDeduction.schema";
import { z } from "zod";

type SelectOption = { label: string; value: string | number };
type ApprovalFilter = "all" | "pending" | "approved" | "rejected";

export default function EmployeeDeductionsPage() {
  const params = useParams();
  const router = useRouter();
  const locale = params?.locale as string;
  const isAr = locale === "ar";
  const user = getUser();

  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>("all");
  const period = usePeriodFilter();
  const companyFilter = useCompanyFilter(isAr);
  const extraParams = useMemo(
    () => ({
      ...period.apiParams,
      ...companyFilter.companyParam,
      ...(approvalFilter === "all" ? {} : { approval_status: approvalFilter }),
    }),
    [approvalFilter, period.apiParams, companyFilter.companyParam]
  );

  const list = useListPage(deductionService, extraParams);

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
      {
        key: "approval_status",
        label: isAr ? "حالة الاعتماد" : "Approval status",
        type: "select",
        options: [
          { label: isAr ? "قيد الانتظار" : "Pending", value: "pending" },
          { label: isAr ? "معتمد" : "Approved", value: "approved" },
          { label: isAr ? "مرفوض" : "Rejected", value: "rejected" },
        ],
      },
    ],
    [companyFilter.companyFilterField, isAr]
  );

  const filterValues = useMemo(
    () => ({
      company_id: companyFilter.selectedCompanyId,
      approval_status: approvalFilter === "all" ? "" : approvalFilter,
    }),
    [companyFilter.selectedCompanyId, approvalFilter]
  );
  const [employeeOptions, setEmployeeOptions] = useState<SelectOption[]>([]);
  const [rejectTarget, setRejectTarget] = useState<EmployeeDeduction | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [approving, setApproving] = useState(false);

  const canApprove = user && can(user.role, "approve:bonuses"); // shares approval role

  useEffect(() => {
    employeeService.getAll({ limit: 1000 }).then((empRes) => {
      setEmployeeOptions(
        empRes.data.map((e) => ({
          label: `${e.code} - ${e.full_name}`,
          value: e.id,
        }))
      );
    });
  }, []);

  const handleApprove = useCallback(
    async (row: EmployeeDeduction) => {
      setApproving(true);
      try {
        await deductionService.update(row.id, { approval_status: "approved" });
        notify.success(isAr ? "تم اعتماد الخصم" : "Deduction approved");
        await list.fetch();
      } catch (err) {
        notify.handleApiError(err as { message?: string });
      } finally {
        setApproving(false);
      }
    },
    [isAr, list]
  );

  const handleReject = useCallback(async () => {
    if (!rejectTarget) return;
    setApproving(true);
    try {
      await deductionService.update(rejectTarget.id, {
        approval_status: "rejected",
        rejection_reason: rejectionReason,
      });
      notify.success(isAr ? "تم رفض الخصم" : "Deduction rejected");
      setRejectTarget(null);
      setRejectionReason("");
      await list.fetch();
    } catch (err) {
      notify.handleApiError(err as { message?: string });
    } finally {
      setApproving(false);
    }
  }, [rejectTarget, rejectionReason, isAr, list]);

  const fields: FormFieldConfig[] = useMemo(
    () => [
      {
        name: "employee_id",
        label: isAr ? "الموظف" : "Employee",
        type: "select",
        options: employeeOptions,
        colSpan: 2,
      },
      {
        name: "reason",
        label: isAr ? "سبب الخصم / الوصف" : "Reason / Description",
        type: "text",
        colSpan: 2,
        placeholder: isAr
          ? "ادخل سبب الخصم أو الوصف (مثال: جزاء تأخير عملاء، تلفيات، إلخ)"
          : "Enter reason or description",
      },
      {
        name: "amount",
        label: isAr ? "مبلغ الخصم" : "Deduction Amount",
        type: "number",
      },
      {
        name: "deduction_date",
        label: isAr ? "تاريخ الخصم" : "Deduction Date",
        type: "date",
      },
      {
        name: "payment_month",
        label: isAr ? "شهر الاستحقاق (على المرتب)" : "Payment Month",
        type: "number",
      },
      {
        name: "payment_year",
        label: isAr ? "سنة الاستحقاق (على المرتب)" : "Payment Year",
        type: "number",
      },
    ],
    [employeeOptions, isAr]
  );

  const columns: DataTableColumn<EmployeeDeduction>[] = useMemo(() => {
    const base: DataTableColumn<EmployeeDeduction>[] = [
      {
        key: "employee",
        label: isAr ? "الموظف" : "Employee",
        render: (row) => (
          <div className="flex flex-col">
            <span className="font-semibold text-slate-800">
              {row.Employee?.full_name ?? row.employee?.full_name ?? "—"}
            </span>
            <span className="text-xs text-slate-400">
              {row.Employee?.code ?? row.employee?.code ?? ""}
            </span>
          </div>
        ),
      },
      {
        key: "reason",
        label: isAr ? "سبب الخصم / الوصف" : "Reason / Description",
        render: (row) => (
          <span className="font-medium text-slate-900 line-clamp-2 max-w-xs">
            {row.reason}
          </span>
        ),
      },
      {
        key: "amount",
        label: isAr ? "قيمة الخصم" : "Amount",
        render: (row) => (
          <span className="font-bold text-red-600">
            -{Number(row.amount).toLocaleString(isAr ? "ar-EG" : "en-US")} EGP
          </span>
        ),
      },
      {
        key: "payment_method",
        label: isAr ? "طريقة الخصم" : "Type",
        render: () => (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800">
            {isAr ? "على المرتب (Payroll)" : "On Salary"}
          </span>
        ),
      },
      {
        key: "payment_period",
        label: isAr ? "فترة الاستحقاق" : "Period",
        render: (row) =>
          row.payment_month && row.payment_year
            ? `${row.payment_month}/${row.payment_year}`
            : "—",
      },
      {
        key: "approval_status",
        label: isAr ? "حالة الاعتماد" : "Approval",
        render: (row) => <ApprovalBadge status={row.approval_status} />,
      },
    ];

    if (canApprove) {
      base.push({
        key: "approval_actions",
        label: isAr ? "إجراءات الاعتماد" : "Approval Actions",
        render: (row) =>
          row.approval_status === "pending" ? (
            <div
              className="flex items-center gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={approving}
                onClick={() => void handleApprove(row)}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded transition"
              >
                {isAr ? "اعتماد" : "Approve"}
              </button>
              <button
                type="button"
                disabled={approving}
                onClick={() => setRejectTarget(row)}
                className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded transition"
              >
                {isAr ? "رفض" : "Reject"}
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">—</span>
          ),
      });
    }

    return base;
  }, [isAr, canApprove, approving, handleApprove]);

  const actions: RowAction<EmployeeDeduction>[] = [];
  if (user && can(user.role, "manage:bonuses")) {
    actions.push(
      { type: "edit", onClick: list.openEdit },
      { type: "delete", onClick: (row) => list.setDeleteTarget(row) }
    );
  }

  const defaultValues = list.selected
    ? {
        employee_id: list.selected.employee_id,
        reason: list.selected.reason,
        amount: list.selected.amount,
        deduction_date: list.selected.deduction_date?.split("T")[0] ?? "",
        payment_month: list.selected.payment_month ?? new Date().getMonth() + 1,
        payment_year: list.selected.payment_year ?? new Date().getFullYear(),
      }
    : {
        employee_id: "",
        reason: "",
        amount: "",
        deduction_date: new Date().toISOString().split("T")[0],
        payment_month: new Date().getMonth() + 1,
        payment_year: new Date().getFullYear(),
      };

  return (
    <RoleGuard permission="read:employees">
      <div className="p-6">
        <PageHeader
          title={isAr ? "خصومات الموظفين" : "Employee Deductions"}
          breadcrumbs={[
            { label: isAr ? "الرئيسية" : "Home", href: `/${locale}` },
            { label: isAr ? "الخصومات" : "Deductions" },
          ]}
          action={
            user && can(user.role, "manage:bonuses")
              ? {
                  label: isAr ? "تسجيل خصم" : "Add Deduction",
                  onClick: list.openCreate,
                  permission: "manage:bonuses" as Permission,
                }
              : undefined
          }
        />

        <PeriodFilter
          className="mb-4"
          scope={period.scope}
          month={period.month}
          year={period.year}
          onScopeChange={period.setScope}
          onMonthChange={period.setMonth}
          onYearChange={period.setYear}
          onAnyChange={() => list.setPage(1)}
          isAr={isAr}
        />

        <ListFilters
          fields={filterFields}
          values={filterValues}
          onChange={(key, value) => {
            if (key === "company_id") companyFilter.setSelectedCompanyId(value);
            else if (key === "approval_status")
              setApprovalFilter((value || "all") as ApprovalFilter);
            list.setPage(1);
          }}
          onReset={() => {
            companyFilter.setSelectedCompanyId("");
            setApprovalFilter("all");
            list.setPage(1);
          }}
          isAr={isAr}
        />

        <DataTable
          columns={columns}
          data={list.data}
          loading={list.loading}
          pagination={{
            page: list.page,
            limit: list.limit,
            total: list.total,
            onPageChange: list.setPage,
          }}
          onSearch={list.setKeyword}
          searchPlaceholder={
            isAr ? "بحث باسم الموظف أو سبب الخصم..." : "Search employee or reason..."
          }
          actions={actions}
          emptyMessage={isAr ? "لا توجد خصومات مسجلة" : "No deductions found"}
          emptyAction={
            user && can(user.role, "manage:bonuses")
              ? {
                  label: isAr ? "تسجيل خصم" : "Add Deduction",
                  onClick: list.openCreate,
                }
              : undefined
          }
        />

        <FormModal
          isOpen={list.modalOpen}
          onClose={list.closeModal}
          mode={list.selected ? "edit" : "create"}
          entityName={isAr ? "الخصم" : "Deduction"}
          schema={employeeDeductionSchema as z.ZodTypeAny}
          defaultValues={defaultValues}
          fields={fields}
          onSubmit={list.handleSave}
          createTitle={isAr ? "تسجيل خصم جديد على موظف" : "New Employee Deduction"}
          editTitle={isAr ? "تعديل الخصم" : "Edit Deduction"}
        />

        <ConfirmDialog
          open={!!list.deleteTarget}
          title={isAr ? "تأكيد الحذف" : "Confirm Delete"}
          description={
            isAr
              ? "هل أنت متأكد من حذف هذا الخصم؟"
              : "Are you sure you want to delete this deduction?"
          }
          confirmLabel={isAr ? "حذف" : "Delete"}
          loading={list.deleting}
          onConfirm={list.confirmDelete}
          onCancel={() => list.setDeleteTarget(null)}
        />

        {rejectTarget && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={() => !approving && setRejectTarget(null)}
          >
            <div
              className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden"
              onClick={(e) => e.stopPropagation()}
              dir={isAr ? "rtl" : "ltr"}
            >
              <div className="p-6">
                <h3 className="text-xl font-bold text-slate-800 mb-2">
                  {isAr ? "رفض الخصم" : "Reject Deduction"}
                </h3>
                <p className="text-slate-600 mb-4 text-sm">
                  {isAr
                    ? "يرجى إدخال سبب الرفض قبل المتابعة."
                    : "Please provide a rejection reason before continuing."}
                </p>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder={isAr ? "سبب الرفض..." : "Rejection reason..."}
                  className="w-full h-24 p-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-4"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={approving}
                    onClick={() => setRejectTarget(null)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition"
                  >
                    {isAr ? "إلغاء" : "Cancel"}
                  </button>
                  <button
                    type="button"
                    disabled={approving}
                    onClick={() => void handleReject()}
                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition"
                  >
                    {isAr ? "تأكيد الرفض" : "Confirm Reject"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
