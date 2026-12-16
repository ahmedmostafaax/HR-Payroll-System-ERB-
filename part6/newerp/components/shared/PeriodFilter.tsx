"use client";

import { CalendarDays } from "lucide-react";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { monthLabel, yearOptions } from "@/lib/constants/period";
import type { PeriodScope } from "@/lib/hooks/usePeriodFilter";

interface PeriodFilterProps {
  scope: PeriodScope;
  month: number;
  year: number;
  cutoffDay?: number;
  onScopeChange: (scope: PeriodScope) => void;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  onCutoffDayChange?: (cutoffDay: number) => void;
  onAnyChange?: () => void;
  isAr?: boolean;
  className?: string;
}

function getPeriodPreview(month: number, year: number, cutoffDay: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  if (!cutoffDay || cutoffDay <= 1) {
    const lastDay = new Date(year, month, 0).getDate();
    return `01/${pad(month)}/${year} - ${pad(lastDay)}/${pad(month)}/${year}`;
  }
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  return `${pad(cutoffDay)}/${pad(prevMonth)}/${prevYear} ~ ${pad(cutoffDay - 1)}/${pad(month)}/${year}`;
}

export function PeriodFilter({
  scope,
  month,
  year,
  cutoffDay = 26,
  onScopeChange,
  onMonthChange,
  onYearChange,
  onCutoffDayChange,
  onAnyChange,
  isAr = true,
  className = "",
}: PeriodFilterProps) {
  const years = yearOptions(6);

  const handleScope = (next: PeriodScope) => {
    onScopeChange(next);
    onAnyChange?.();
  };

  const handleMonth = (next: number) => {
    onMonthChange(next);
    onAnyChange?.();
  };

  const handleYear = (next: number) => {
    onYearChange(next);
    onAnyChange?.();
  };

  const handleCutoff = (next: number) => {
    onCutoffDayChange?.(next);
    onAnyChange?.();
  };

  const preview = scope === "month" ? getPeriodPreview(month, year, cutoffDay) : null;

  return (
    <div
      className={`flex flex-wrap items-end gap-3 rounded-xl border border-slate-100 bg-white p-4 shadow-sm ${className}`}
    >
      <div className="flex items-center gap-2 text-indigo-500">
        <CalendarDays className="h-5 w-5" />
        <span className="text-sm font-bold text-slate-700">
          {isAr ? "الفترة" : "Period"}
        </span>
      </div>

      <div className="flex rounded-lg border border-slate-200 p-0.5">
        <button
          type="button"
          onClick={() => handleScope("month")}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
            scope === "month"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          {isAr ? "شهري" : "Monthly"}
        </button>
        <button
          type="button"
          onClick={() => handleScope("year")}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
            scope === "year"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          {isAr ? "سنوي" : "Yearly"}
        </button>
      </div>

      {scope === "month" && (
        <div className="flex flex-col gap-1 text-xs font-semibold text-slate-500 min-w-[150px]">
          <span>{isAr ? "الشهر" : "Month"}</span>
          <SearchableSelect
            options={Array.from({ length: 12 }, (_, i) => ({
              value: i + 1,
              label: monthLabel(i + 1, isAr),
            }))}
            value={month}
            onChange={(val) => handleMonth(Number(val))}
          />
        </div>
      )}

      <div className="flex flex-col gap-1 text-xs font-semibold text-slate-500 min-w-[115px]">
        <span>{isAr ? "السنة" : "Year"}</span>
        <SearchableSelect
          options={years.map((y) => ({ value: y, label: String(y) }))}
          value={year}
          onChange={(val) => handleYear(Number(val))}
          searchable={false}
          menuMinWidth={130}
        />
      </div>

      {scope === "month" && onCutoffDayChange && (
        <div className="flex flex-col gap-1 text-xs font-semibold text-slate-500 min-w-[155px]">
          <span>{isAr ? "يوم قطع الدورة" : "Cutoff Day"}</span>
          <SearchableSelect
            options={[
              { value: 26, label: isAr ? "26 (منتصف الشهر)" : "26th" },
              { value: 21, label: isAr ? "21 (منتصف الشهر)" : "21st" },
              { value: 1, label: isAr ? "1 (أول الشهر)" : "1st" },
            ]}
            value={cutoffDay}
            onChange={(val) => handleCutoff(Number(val))}
            searchable={false}
            menuMinWidth={165}
          />
        </div>
      )}

      <div className="mb-1 flex flex-col gap-0.5">
        <p className="text-xs text-slate-500">
          {scope === "month"
            ? isAr
              ? `دورة ${monthLabel(month, isAr)} ${year}`
              : `Cycle ${monthLabel(month, isAr)} ${year}`
            : isAr
              ? `عرض بيانات سنة ${year}`
              : `Showing year ${year}`}
        </p>
        {preview && (
          <span className="inline-flex items-center text-[11px] font-mono text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded dir-ltr">
            {preview}
          </span>
        )}
      </div>
    </div>
  );
}
