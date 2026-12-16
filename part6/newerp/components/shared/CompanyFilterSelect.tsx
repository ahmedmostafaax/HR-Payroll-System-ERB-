"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { SearchableSelect, type SelectOption } from "@/components/ui/SearchableSelect";

interface CompanyFilterSelectProps {
  visible: boolean;
  options: SelectOption[];
  value: string;
  onChange: (companyId: string) => void;
  isAr?: boolean;
  className?: string;
  compact?: boolean;
}

export function CompanyFilterSelect({
  visible,
  options,
  value,
  onChange,
  isAr = true,
  className = "",
  compact = false,
}: CompanyFilterSelectProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [fieldShown, setFieldShown] = useState(Boolean(value));
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) setFieldShown(true);
  }, [value]);

  useEffect(() => {
    if (!pickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [pickerOpen]);

  const selectedLabel = useMemo(() => {
    if (!value) return "";
    return options.find((o) => String(o.value) === value)?.label ?? value;
  }, [options, value]);

  if (!visible) return null;

  if (compact) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
          <Building2 className="h-4 w-4 text-indigo-600 shrink-0" />
          <span>{isAr ? "الشركة / الفرع:" : "Company / Branch:"}</span>
        </div>
        <div className="min-w-[200px]">
          <SearchableSelect
            options={options}
            value={value}
            onChange={(val) => onChange(String(val ?? ""))}
            allowClear
            clearLabel={isAr ? "كل الشركات" : "All Companies"}
            placeholder={isAr ? "كل الشركات / الفروع" : "All Companies / Branches"}
            searchPlaceholder={isAr ? "بحث عن شركة..." : "Search company..."}
          />
        </div>
      </div>
    );
  }

  const clearAndHide = () => {
    setFieldShown(false);
    setPickerOpen(false);
    if (value) onChange("");
  };

  return (
    <div
      className={`mb-4 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative" ref={pickerRef}>
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-all ${
                pickerOpen || fieldShown || Boolean(value)
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>{isAr ? "فلترة" : "Filter"}</span>
              {value && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[11px] font-bold text-white">
                  1
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${pickerOpen ? "rotate-180" : ""}`}
              />
            </button>

            {pickerOpen && (
              <div
                className={`absolute top-full z-40 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-xl ${
                  isAr ? "right-0" : "left-0"
                }`}
              >
                <div className="mb-2 border-b border-slate-100 pb-2 text-xs font-bold text-slate-700">
                  {isAr ? "اختر حقول التصفية" : "Choose filter fields"}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (fieldShown) {
                      clearAndHide();
                    } else {
                      setFieldShown(true);
                    }
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    fieldShown
                      ? "bg-indigo-50/90 text-indigo-800 font-semibold"
                      : "text-slate-700 hover:bg-slate-50 font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        fieldShown
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {fieldShown && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span>{isAr ? "الشركة / الفرع" : "Company / Branch"}</span>
                  </span>
                  {value && <span className="h-2 w-2 rounded-full bg-emerald-500" />}
                </button>
                <div className="mt-2.5 flex justify-end border-t border-slate-100 pt-2">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(false)}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                  >
                    {isAr ? "تم" : "Done"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {!fieldShown ? (
            <span className="text-xs text-slate-400">
              {isAr
                ? 'اضغط "فلترة" لاختيار التصفية حسب الشركة / الفرع'
                : 'Click "Filter" to filter by company / branch'}
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                value
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              <span>{isAr ? "الشركة / الفرع" : "Company / Branch"}</span>
              {selectedLabel && (
                <span className="text-indigo-900 font-bold">: {selectedLabel}</span>
              )}
              <button
                type="button"
                onClick={clearAndHide}
                className="rounded-full p-0.5 text-slate-400 hover:bg-white hover:text-rose-600 transition-colors"
                aria-label={isAr ? "إزالة الفلتر" : "Remove filter"}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
        </div>

        {(fieldShown || Boolean(value)) && (
          <button
            type="button"
            onClick={clearAndHide}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isAr ? "مسح الفلاتر" : "Clear filters"}</span>
          </button>
        )}
      </div>

      {fieldShown && (
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600">
                {isAr ? "الشركة / الفرع" : "Company / Branch"}
              </label>
              <button
                type="button"
                onClick={clearAndHide}
                className="text-slate-400 hover:text-rose-600 transition-colors"
                title={isAr ? "إزالة هذا الفلتر" : "Remove filter"}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            <SearchableSelect
              options={options}
              value={value}
              onChange={(val) => onChange(String(val ?? ""))}
              allowClear
              clearLabel={isAr ? "كل الشركات" : "All Companies"}
              placeholder={isAr ? "كل الشركات / الفروع" : "All Companies / Branches"}
              searchPlaceholder={isAr ? "بحث عن شركة..." : "Search company..."}
            />
          </div>
        </div>
      )}
    </div>
  );
}
