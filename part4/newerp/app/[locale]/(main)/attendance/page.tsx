"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import {
  PageHeader,
  DataTable,
  FormModal,
  StatusBadge,
} from "@/components/shared";
import type { DataTableColumn, FormFieldConfig } from "@/components/shared";
import { useListPage } from "@/lib/hooks/useListPage";
import { getUser } from "@/lib/auth";
import { can, Permission } from "@/lib/permissions";
import { notify } from "@/lib/toast";
import { attendanceService, type Attendance } from "./service";
import { attendanceCheckSchema } from "@/lib/validations/attendance.schema";
import { z } from "zod";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { AttendanceQrScannerButton } from "@/components/attendance/AttendanceQrScanner";
import { SelfieAttendanceButton } from "@/components/attendance/SelfieAttendanceModal";
import { useEmployeeOptions } from "@/lib/hooks/useEmployeeOptions";
import { formatLateHours, lateHoursFromRow } from "@/lib/utils/lateHours";
import { PeriodFilter, ListFilters, type FilterFieldConfig } from "@/components/shared";
import { usePeriodFilter } from "@/lib/hooks/usePeriodFilter";
import { useCompanyFilter } from "@/lib/hooks/useCompanyFilter";
import { useAttendanceLiveRefresh } from "@/lib/hooks/useAttendanceLiveRefresh";
import { notifyAttendanceRecorded } from "@/lib/attendance/attendanceLive";

function AttendanceRoleGuard({ children }: { children: ReactNode }) {
  const user = getUser();
  const allowed =
    user &&
    (can(user.role, "read:employees") || can(user.role, "manage:attendance"));

  if (!allowed) {
    return (
      <div className="flex items-center justify-center h-64 text-red-500 font-medium">
        ليس لديك صلاحية لعرض هذه الصفحة
      </div>
    );
  }

  return <>{children}</>;
}

function formatTime(value: string | null | undefined, isAr: boolean) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleTimeString(isAr ? "ar-EG" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AttendancePage() {
  const params = useParams();
  const locale = params?.locale as string;
  const isAr = locale === "ar";
  const user = getUser();
  const canManage = user && can(user.role, "manage:attendance");

  const [employeeFilter, setEmployeeFilter] = useState("");
  const [selectedPhoto, setSelectedPhoto] = useState<{
    url: string;
    employeeName: string;
    date: string;
    checkIn?: string;
  } | null>(null);

  const period = usePeriodFilter();
  const companyFilter = useCompanyFilter(isAr);
  const { options: employees } = useEmployeeOptions();

  const extraParams = useMemo(() => {
    const p: Record<string, unknown> = {
      ...period.apiParams,
      ...companyFilter.companyParam,
    };
    if (employeeFilter) p.employee_id = Number(employeeFilter);
    return p;
  }, [employeeFilter, period.apiParams, companyFilter.companyParam]);

  const list = useListPage(attendanceService, extraParams);

  const filterFields: FilterFieldConfig[] = useMemo(
    () => [
      ...(companyFilter.companyFilterField ? [companyFilter.companyFilterField] : []),
      {
        key: "employee_id",
        label: isAr ? "الموظف" : "Employee",
        type: "select",
        options: employees,
      },
    ],
    [companyFilter.companyFilterField, isAr, employees]
  );

  const filterValues = useMemo(
    () => ({
      company_id: companyFilter.selectedCompanyId,
      employee_id: employeeFilter,
    }),
    [companyFilter.selectedCompanyId, employeeFilter]
  );

  useAttendanceLiveRefresh(list.fetch, { pollMs: 5000 });

  const fields: FormFieldConfig[] = useMemo(
    () => [
      {
        name: "employee_id",
        label: isAr ? "الموظف" : "Employee",
        type: "select",
        options: employees,
        colSpan: 2,
      },
      {
        name: "work_date",
        label: isAr ? "تاريخ العمل" : "Work Date",
        type: "date",
      },
      {
        name: "check_in",
        label: isAr ? "وقت الحضور (اختياري)" : "Check-in (optional)",
        type: "time",
      },
    ],
    [employees, isAr]
  );

  const columns: DataTableColumn<Attendance>[] = [
    {
      key: "employee",
      label: isAr ? "الموظف" : "Employee",
      render: (row) => {
        const rawPhoto = row.photo_url;
        const photoUrl = rawPhoto
          ? rawPhoto.startsWith("http") || rawPhoto.startsWith("data:")
            ? rawPhoto
            : `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"}${rawPhoto.startsWith("/") ? "" : "/"}${rawPhoto}`
          : null;

        return (
          <div className="flex items-center gap-3">
            {photoUrl ? (
              <button
                type="button"
                onClick={() =>
                  setSelectedPhoto({
                    url: photoUrl,
                    employeeName: row.Employee?.full_name ?? "—",
                    date: row.work_date
                      ? new Date(row.work_date).toLocaleDateString(
                          isAr ? "ar-EG" : "en-US"
                        )
                      : "",
                    checkIn: formatTime(row.check_in, isAr),
                  })
                }
                className="group relative h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-indigo-200 shadow-sm transition-all duration-200 hover:scale-110 hover:border-indigo-600 focus:outline-none ring-offset-2 hover:ring-2 hover:ring-indigo-400"
                title={isAr ? "انقر لتكبير صورة الحضور بالسيلفي" : "Click to enlarge selfie photo"}
              >
                <img
                  src={photoUrl}
                  alt={row.Employee?.full_name ?? "Attendance selfie"}
                  className="h-full w-full object-cover transition-all duration-200 group-hover:brightness-110"
                />
              </button>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-slate-500 font-bold text-sm shadow-xs">
                {(row.Employee?.full_name?.[0] ?? "M").toUpperCase()}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-semibold text-slate-800 truncate">
                {row.Employee?.full_name ?? "—"}
              </span>
              <span className="text-xs text-indigo-500 font-medium">
                {row.Employee?.code}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: "work_date",
      label: isAr ? "تاريخ العمل" : "Work Date",
      render: (row) =>
        row.work_date
          ? new Date(row.work_date).toLocaleDateString(
              isAr ? "ar-EG" : "en-US"
            )
          : "—",
    },
    {
      key: "check_in",
      label: isAr ? "حضور" : "Check In",
      render: (row) => formatTime(row.check_in, isAr),
    },
    {
      key: "check_out",
      label: isAr ? "انصراف" : "Check Out",
      render: (row) => formatTime(row.check_out, isAr),
    },
    {
      key: "late_hours",
      label: isAr ? "تأخير (س)" : "Late (h)",
      render: (row) => {
        const hours = lateHoursFromRow(row);
        return (
          <span
            className={
              hours > 0 ? "font-semibold text-amber-600" : "text-slate-600"
            }
          >
            {formatLateHours(hours, isAr)}
          </span>
        );
      },
    },
    {
      key: "overtime_hours",
      label: isAr ? "إضافي (س)" : "Overtime (h)",
      render: (row) => (
        <span
          className={
            row.overtime_hours > 0
              ? "font-semibold text-emerald-600"
              : "text-slate-600"
          }
        >
          {row.overtime_hours}
        </span>
      ),
    },
  ];

  const handleCheckIn = async (formData: Record<string, unknown>) => {
    try {
      await attendanceService.create(formData as Partial<Attendance>);
      notify.success(isAr ? "تم تسجيل الحضور بنجاح" : "Attendance recorded");
      notifyAttendanceRecorded();
      list.closeModal();
      await list.fetch({ silent: true });
    } catch (err) {
      notify.handleApiError(err as { message?: string });
      throw err;
    }
  };

  const defaultValues = {
    employee_id: "",
    work_date: new Date().toISOString().split("T")[0],
    check_in: "",
  };

  return (
    <AttendanceRoleGuard>
      <div className="p-6">
        <PageHeader
          title={isAr ? "سجل الحضور" : "Attendance"}
          breadcrumbs={[
            { label: isAr ? "الرئيسية" : "Home", href: `/${locale}` },
            { label: isAr ? "الحضور" : "Attendance" },
          ]}
          action={
            canManage
              ? {
                  label: isAr ? "تسجيل حضور" : "Check In",
                  onClick: list.openCreate,
                  permission: "manage:attendance" as Permission,
                }
              : undefined
          }
        />

        {canManage && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 shadow-sm">
            <AttendanceQrScannerButton isAr={isAr} onAttendanceRecorded={list.fetch} />
            <SelfieAttendanceButton isAr={isAr} onAttendanceRecorded={list.fetch} />
            <span className="text-xs font-medium text-slate-500 border-r border-slate-300 pr-3 mr-1">
              {isAr
                ? "اختر طريقة تسجيل الحضور: مسح QR أو التقاط سيلفي مع الموقع الجغرافي (GPS)"
                : "Choose attendance method: Scan QR or Selfie + GPS"}
            </span>
          </div>
        )}

        <PeriodFilter
          className="mb-4"
          scope={period.scope}
          month={period.month}
          year={period.year}
          cutoffDay={period.cutoffDay}
          onScopeChange={period.setScope}
          onMonthChange={period.setMonth}
          onYearChange={period.setYear}
          onCutoffDayChange={period.setCutoffDay}
          onAnyChange={() => list.setPage(1)}
          isAr={isAr}
        />

        <ListFilters
          fields={filterFields}
          values={filterValues}
          onChange={(key, value) => {
            if (key === "company_id") companyFilter.setSelectedCompanyId(value);
            else if (key === "employee_id") setEmployeeFilter(value);
            list.setPage(1);
          }}
          onReset={() => {
            companyFilter.setSelectedCompanyId("");
            setEmployeeFilter("");
            list.setPage(1);
          }}
          isAr={isAr}
        />

        <DataTable
          columns={columns}
          exportFetcher={list.fetchAllData}
          exportFilename="attendance"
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
            isAr ? "بحث باسم الموظف..." : "Search by employee..."
          }
          emptyMessage={
            isAr ? "لا توجد سجلات حضور" : "No attendance records found"
          }
          emptyAction={
            canManage
              ? {
                  label: isAr ? "تسجيل حضور" : "Check In",
                  onClick: list.openCreate,
                }
              : undefined
          }
        />

        <FormModal
          isOpen={list.modalOpen}
          onClose={list.closeModal}
          mode="create"
          entityName={isAr ? "الحضور" : "Attendance"}
          schema={attendanceCheckSchema as z.ZodTypeAny}
          defaultValues={defaultValues}
          fields={fields}
          onSubmit={handleCheckIn}
          createTitle={isAr ? "تسجيل حضور" : "Check In"}
        />

        {/* Modal for viewing enlarged selfie attendance photo */}
        {selectedPhoto && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
            onClick={() => setSelectedPhoto(null)}
          >
            <div
              className="relative max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-2xl transition-all border border-slate-100 dark:border-slate-800"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-white text-lg">
                    {selectedPhoto.employeeName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr ? "صورة الحضور بالسيلفي" : "Attendance Selfie Photo"} · {selectedPhoto.date} {selectedPhoto.checkIn ? `(${selectedPhoto.checkIn})` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPhoto(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 transition"
                >
                  ✕
                </button>
              </div>

              <div className="relative overflow-hidden rounded-xl bg-slate-950 flex items-center justify-center min-h-[320px] max-h-[70vh]">
                <img
                  src={selectedPhoto.url}
                  alt={selectedPhoto.employeeName}
                  className="max-h-[65vh] w-auto max-w-full object-contain rounded-lg shadow-md"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </AttendanceRoleGuard>
  );
}
