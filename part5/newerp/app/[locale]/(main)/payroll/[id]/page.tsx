"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Users, Wallet } from "lucide-react";
import {
  RoleGuard,
  PageHeader,
  DataTable,
  StatusBadge,
  LoadingPage,
  ErrorPage,
  ConfirmDialog,
} from "@/components/shared";
import { PayrollRunActions } from "@/components/payroll/PayrollRunActions";
import { PayrollRunStepper } from "@/components/payroll/PayrollRunStepper";
import type { DataTableColumn } from "@/components/shared";
import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { notify } from "@/lib/toast";
import {
  payrollRunService,
  payrollDetailService,
  type PayrollRun,
  type PayrollDetail,
} from "../service";

const MONTHS_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatCurrency(value: number | null | undefined, isAr: boolean) {
  return num(value).toLocaleString(isAr ? "ar-EG" : "en-US");
}

function num(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function monthLabel(month: number, monthNames: string[]) {
  return monthNames[(month ?? 1) - 1] ?? String(month ?? "");
}

function employeeName(row: PayrollDetail) {
  return row.Employee?.full_name ?? row.employee?.full_name ?? "—";
}

function totalAllowances(row: PayrollDetail) {
  const explicit =
    num((row as PayrollDetail & { total_allowances?: number }).total_allowances);
  if (explicit > 0) return explicit;

  return Math.max(
    0,
    num(row.total_earnings) -
      num(row.base_salary) -
      num(row.overtime_pay) -
      num(row.total_bonuses)
  );
}

export default function PayrollRunDetailPage() {
  const params = useParams();
  const router = useRouter();
  const locale = params?.locale as string;
  const id = params?.id as string;
  const isAr = locale === "ar";
  const user = getUser();
  const canManage = user && can(user.role, "manage:payroll");

  const [run, setRun] = useState<PayrollRun | null>(null);
  const [details, setDetails] = useState<PayrollDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recalculating, setRecalculating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const monthNames = isAr ? MONTHS_AR : MONTHS_EN;

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [runData, detailsRes] = await Promise.all([
        payrollRunService.getById(id),
        payrollDetailService.getByRunId(id, { limit: 1000 }),
      ]);
      setRun(detailsRes.payroll_run ?? runData);
      setDetails(Array.isArray(detailsRes.data) ? detailsRes.data : []);
    } catch (err) {
      setError((err as { message?: string })?.message ?? "Failed to load payroll run");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchData();
  }, [id, fetchData]);

  const totals = useMemo(() => {
    let base = 0;
    let allowances = 0;
    let overtime = 0;
    let bonuses = 0;
    let earnings = 0;
    let insuranceEmp = 0;
    let insuranceComp = 0;
    let loans = 0;
    let absence = 0;
    let deductions = 0;
    let net = 0;

    for (const d of details) {
      const b = num(d.base_salary);
      const a = totalAllowances(d);
      const o = num(d.overtime_pay);
      const bn = num(d.total_bonuses);
      const ie = num(d.insurance_employee);
      const ic = num(d.insurance_company);
      const l = num(d.loan_deduction);
      const ab = num(d.absence_deduction);

      const e = num(d.total_earnings) || b + a + o + bn;
      const dd = num(d.total_deductions) || ie + l + ab;
      const n = num(d.net_salary) || e - dd;

      base += b;
      allowances += a;
      overtime += o;
      bonuses += bn;
      earnings += e;
      insuranceEmp += ie;
      insuranceComp += ic;
      loans += l;
      absence += ab;
      deductions += dd;
      net += n;
    }

    return {
      count: details.length,
      base,
      allowances,
      overtime,
      bonuses,
      earnings,
      insuranceEmp,
      insuranceComp,
      loans,
      absence,
      deductions,
      net,
    };
  }, [details]);

  const handleRecalculate = async () => {
    if (!run || run.status !== "draft") return;
    setRecalculating(true);
    try {
      await payrollRunService.recalculate(run.id);
      notify.success(isAr ? "تم إعادة الحساب" : "Recalculated successfully");
      await fetchData();
    } catch (err) {
      notify.handleApiError(err as { message?: string });
    } finally {
      setRecalculating(false);
    }
  };

  const handleConfirm = async () => {
    if (!run || run.status !== "draft") return;
    setConfirming(true);
    try {
      await payrollRunService.update(run.id, { status: "confirmed" });
      notify.success(isAr ? "تم تأكيد دورة الرواتب" : "Payroll run confirmed");
      await fetchData();
    } catch (err) {
      notify.handleApiError(err as { message?: string });
    } finally {
      setConfirming(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!run || run.status !== "confirmed") return;
    setActionBusy(true);
    try {
      await payrollRunService.update(run.id, { status: "paid" });
      notify.success(isAr ? "تم تسجيل الدفع" : "Payroll marked as paid");
      await fetchData();
    } catch (err) {
      notify.handleApiError(err as { message?: string });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!run) return;
    setActionBusy(true);
    try {
      await payrollRunService.delete(run.id);
      notify.success(isAr ? "تم حذف دورة الرواتب" : "Payroll run deleted");
      router.push(`/${locale}/payroll`);
    } catch (err) {
      notify.handleApiError(err as { message?: string });
      setActionBusy(false);
    }
  };

  const busy = actionBusy || recalculating || confirming;

  const columns: DataTableColumn<PayrollDetail>[] = [
    {
      key: "employee",
      label: isAr ? "الموظف" : "Employee",
      exportValue: (row) => {
        const name = employeeName(row);
        const code = row.Employee?.code ?? row.employee?.code;
        return code ? `${name} (${code})` : name;
      },
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-semibold text-slate-800">{employeeName(row)}</span>
          <span className="text-xs text-slate-400">
            {row.Employee?.code ?? row.employee?.code ?? ""}
          </span>
        </div>
      ),
    },
    {
      key: "base_salary",
      label: isAr ? "الراتب الأساسي" : "Base Salary",
      exportValue: (row) => num(row.base_salary),
      render: (row) => `${formatCurrency(row.base_salary, isAr)} EGP`,
    },
    {
      key: "total_allowances",
      label: isAr ? "البدلات" : "Allowances",
      exportValue: (row) => totalAllowances(row),
      render: (row) => `${formatCurrency(totalAllowances(row), isAr)} EGP`,
    },
    {
      key: "overtime_pay",
      label: isAr ? "الإضافي" : "Overtime Pay",
      exportValue: (row) => num(row.overtime_pay),
      render: (row) => `${formatCurrency(row.overtime_pay, isAr)} EGP`,
    },
    {
      key: "total_bonuses",
      label: isAr ? "المكافآت" : "Bonuses",
      exportValue: (row) => num(row.total_bonuses),
      render: (row) => `${formatCurrency(row.total_bonuses, isAr)} EGP`,
    },
    {
      key: "total_earnings",
      label: isAr ? "إجمالي الاستحقاقات" : "Total Earnings",
      exportValue: (row) =>
        num(
          row.total_earnings ||
            num(row.base_salary) +
              totalAllowances(row) +
              num(row.overtime_pay) +
              num(row.total_bonuses)
        ),
      render: (row) => (
        <span className="font-semibold text-indigo-700">
          {formatCurrency(
            row.total_earnings ||
              num(row.base_salary) +
                totalAllowances(row) +
                num(row.overtime_pay) +
                num(row.total_bonuses),
            isAr
          )}{" "}
          EGP
        </span>
      ),
    },
    {
      key: "insurance_employee",
      label: isAr ? "تأمين الموظف" : "Employee Insurance",
      exportValue: (row) => num(row.insurance_employee),
      render: (row) => `${formatCurrency(row.insurance_employee, isAr)} EGP`,
    },
    {
      key: "insurance_company",
      label: isAr ? "تأمين الشركة" : "Company Insurance",
      exportValue: (row) => num(row.insurance_company),
      render: (row) => `${formatCurrency(row.insurance_company, isAr)} EGP`,
    },
    {
      key: "loan_deduction",
      label: isAr ? "القروض" : "Loans",
      exportValue: (row) => num(row.loan_deduction),
      render: (row) => `${formatCurrency(row.loan_deduction, isAr)} EGP`,
    },
    {
      key: "absence_deduction",
      label: isAr ? "الغياب" : "Absence",
      exportValue: (row) => num(row.absence_deduction),
      render: (row) => `${formatCurrency(row.absence_deduction, isAr)} EGP`,
    },
    {
      key: "total_deductions",
      label: isAr ? "إجمالي الخصومات" : "Total Deductions",
      exportValue: (row) =>
        num(
          row.total_deductions ||
            num(row.insurance_employee) +
              num(row.loan_deduction) +
              num(row.absence_deduction)
        ),
      render: (row) => (
        <span className="font-semibold text-rose-600">
          {formatCurrency(
            row.total_deductions ||
              num(row.insurance_employee) +
                num(row.loan_deduction) +
                num(row.absence_deduction),
            isAr
          )}{" "}
          EGP
        </span>
      ),
    },
    {
      key: "net_salary",
      label: isAr ? "صافي الراتب" : "Net Salary",
      exportValue: (row) => num(row.net_salary),
      render: (row) => (
        <span className="font-bold text-emerald-700">
          {formatCurrency(row.net_salary, isAr)} EGP
        </span>
      ),
    },
  ];

  if (loading) {
    return (
      <RoleGuard permission="read:payroll">
        <LoadingPage variant="detail" />
      </RoleGuard>
    );
  }

  if (error || !run) {
    return (
      <RoleGuard permission="read:payroll">
        <ErrorPage
          title={isAr ? "تعذّر تحميل دورة الرواتب" : "Failed to load payroll run"}
          message={error ?? undefined}
          onRetry={fetchData}
          backHref={`/${locale}/payroll`}
          backLabel={isAr ? "العودة للقائمة" : "Back to list"}
        />
      </RoleGuard>
    );
  }

  const title = isAr
    ? `رواتب ${monthLabel(run.month, monthNames)} ${run.year}`
    : `Payroll ${monthLabel(run.month, monthNames)} ${run.year}`;

  return (
    <RoleGuard permission="read:payroll">
      <div className="p-6">
        <Link
          href={`/${locale}/payroll`}
          className={`inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-600 mb-4 transition-colors ${isAr ? "flex-row-reverse" : ""}`}
        >
          <ArrowLeft className={`w-4 h-4 ${isAr ? "rotate-180" : ""}`} />
          {isAr ? "العودة لدورات الرواتب" : "Back to payroll runs"}
        </Link>

        <PageHeader
          title={title}
          breadcrumbs={[
            { label: isAr ? "الرئيسية" : "Home", href: `/${locale}` },
            { label: isAr ? "دورات الرواتب" : "Payroll Runs", href: `/${locale}/payroll` },
            { label: title },
          ]}
        />

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
          <div className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
              <StatusBadge status={run.status} />
              <span className="text-sm text-slate-500">
                {isAr ? "حالة الدورة" : "Run Status"}
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
              <Users className="w-5 h-5 text-indigo-500" />
              <div>
                <p className="text-xs text-slate-500">{isAr ? "عدد الموظفين" : "Employees"}</p>
                <p className="text-xl font-bold text-slate-800">{totals.count}</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className={`flex items-center gap-3 ${isAr ? "flex-row-reverse" : ""}`}>
              <Wallet className="w-5 h-5 text-emerald-500" />
              <div>
                <p className="text-xs text-slate-500">
                  {isAr ? "إجمالي الصافي" : "Total Net"}
                </p>
                <p className="text-xl font-bold text-emerald-700">
                  {formatCurrency(totals.net, isAr)} EGP
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-5 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-indigo-600">
                {isAr ? "دورة الحضور" : "Attendance Cycle"}
              </span>
              <Link
                href={`/${locale}/attendance?month=${run.month}&year=${run.year}&cutoff_day=${run.cutoff_day || 26}`}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                {isAr ? "سجلات الحضور ←" : "View Attendance →"}
              </Link>
            </div>
            <p className="text-xs font-mono text-slate-700 mt-2 dir-ltr font-medium">
              {run.start_date && run.end_date
                ? `${run.start_date} ~ ${run.end_date}`
                : `يوم القطع: ${run.cutoff_day || 26}`}
            </p>
          </div>
        </div>

        {/* Total Summary Breakdown Grid */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 mb-6">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            {isAr ? "الملخص المالي الإجمالي للدورة" : "Payroll Period Totals Breakdown"}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "إجمالي الأساسي" : "Total Base"}</p>
              <p className="text-sm font-bold text-slate-800">{formatCurrency(totals.base, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "إجمالي البدلات" : "Total Allowances"}</p>
              <p className="text-sm font-bold text-indigo-600">{formatCurrency(totals.allowances, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "إجمالي الإضافي" : "Total Overtime"}</p>
              <p className="text-sm font-bold text-indigo-600">{formatCurrency(totals.overtime, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "إجمالي المكافآت" : "Total Bonuses"}</p>
              <p className="text-sm font-bold text-indigo-600">{formatCurrency(totals.bonuses, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-indigo-100 bg-indigo-50/20 shadow-2xs">
              <p className="text-[11px] text-indigo-600 font-semibold">{isAr ? "إجمالي الاستحقاقات" : "Gross Earnings"}</p>
              <p className="text-sm font-extrabold text-indigo-700">{formatCurrency(totals.earnings, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-rose-100 bg-rose-50/20 shadow-2xs">
              <p className="text-[11px] text-rose-600 font-semibold">{isAr ? "إجمالي الخصومات" : "Total Deductions"}</p>
              <p className="text-sm font-extrabold text-rose-700">{formatCurrency(totals.deductions, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "تأمين الموظفين" : "Employee Insurance"}</p>
              <p className="text-sm font-bold text-slate-700">{formatCurrency(totals.insuranceEmp, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "تأمين الشركة" : "Company Insurance"}</p>
              <p className="text-sm font-bold text-slate-700">{formatCurrency(totals.insuranceComp, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "خصم القروض" : "Loan Deductions"}</p>
              <p className="text-sm font-bold text-rose-600">{formatCurrency(totals.loans, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-slate-100 shadow-2xs">
              <p className="text-[11px] text-slate-400 font-medium">{isAr ? "خصم الغياب" : "Absence Deductions"}</p>
              <p className="text-sm font-bold text-rose-600">{formatCurrency(totals.absence, isAr)} EGP</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-emerald-100 bg-emerald-50/30 sm:col-span-2 shadow-2xs">
              <p className="text-[11px] text-emerald-700 font-semibold">{isAr ? "صافي الرواتب المستحق للصرف" : "Total Net Salary Payout"}</p>
              <p className="text-base font-black text-emerald-700">{formatCurrency(totals.net, isAr)} EGP</p>
            </div>
          </div>
        </div>

        <PayrollRunStepper
          className="mb-6"
          run={run}
          isAr={isAr}
          periodLabel={title}
        />

        {canManage && (
          <PayrollRunActions
            className="mb-6"
            run={run}
            isAr={isAr}
            canManage={canManage}
            recalculating={recalculating}
            confirming={confirming}
            actionBusy={actionBusy}
            onRecalculate={() => void handleRecalculate()}
            onConfirm={() => void handleConfirm()}
            onMarkPaid={() => void handleMarkPaid()}
            onDelete={() => setDeleteOpen(true)}
          />
        )}

        <DataTable
          columns={columns}
          exportFetcher={async () => details}
          exportFilename="payroll-details"
          data={details}
          rowKey={(row) => row.employee_id}
          emptyMessage={isAr ? "لا توجد تفاصيل رواتب" : "No payroll details found"}
          onRowClick={(row) =>
            router.push(`/${locale}/payroll/${id}/${row.employee_id}`)
          }
        />
        <ConfirmDialog
          open={deleteOpen}
          title={isAr ? "حذف دورة الرواتب" : "Delete payroll run"}
          description={
            isAr
              ? `هل أنت متأكد من حذف دورة ${title}؟ لا يمكن التراجع.`
              : `Delete ${title}? This cannot be undone.`
          }
          confirmLabel={isAr ? "حذف" : "Delete"}
          loading={busy}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteOpen(false)}
        />
      </div>
    </RoleGuard>
  );
}
