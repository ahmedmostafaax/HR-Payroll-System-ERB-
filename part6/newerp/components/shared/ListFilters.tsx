"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { SearchableSelect, type SelectOption } from "@/components/ui/SearchableSelect";

export interface FilterFieldConfig {
  key: string;
  label: string;
  type: "select" | "number" | "text" | "date";
  options?: SelectOption[];
  placeholder?: string;
  minWidth?: string;
}

interface ListFiltersProps {
  fields: FilterFieldConfig[];
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onReset: () => void;
  isAr?: boolean;
}

export function ListFilters({
  fields,
  values,
  onChange,
  onReset,
  isAr = true,
}: ListFiltersProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>(() =>
    fields.filter((f) => Boolean(values[f.key])).map((f) => f.key)
  );
  const pickerRef = useRef<HTMLDivElement>(null);

  // Sync any externally populated values (e.g., initial or preset filters) into visible fields
  useEffect(() => {
    const activeFromValues = fields
      .filter((f) => Boolean(values[f.key]))
      .map((f) => f.key);
    if (activeFromValues.length === 0) return;

    setSelectedKeys((prev) => {
      const nextSet = new Set(prev);
      let changed = false;
      for (const k of activeFromValues) {
        if (!nextSet.has(k)) {
          nextSet.add(k);
          changed = true;
        }
      }
      return changed ? Array.from(nextSet) : prev;
    });
  }, [fields, values]);

  // Close picker popover on outside click or Escape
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

  const validSelectedKeys = useMemo(() => {
    const fieldKeys = new Set(fields.map((f) => f.key));
    return selectedKeys.filter((k) => fieldKeys.has(k));
  }, [fields, selectedKeys]);

  const visibleFields = useMemo(
    () => fields.filter((f) => validSelectedKeys.includes(f.key)),
    [fields, validSelectedKeys]
  );

  const activeValueCount = useMemo(
    () => fields.filter((f) => Boolean(values[f.key])).length,
    [fields, values]
  );

  if (fields.length === 0) {
    return null;
  }

  const toggleField = (key: string) => {
    if (validSelectedKeys.includes(key)) {
      setSelectedKeys((prev) => prev.filter((k) => k !== key));
      if (values[key]) {
        onChange(key, "");
      }
    } else {
      setSelectedKeys((prev) => [...prev, key]);
    }
  };

  const removeField = (key: string) => {
    setSelectedKeys((prev) => prev.filter((k) => k !== key));
    if (values[key]) {
      onChange(key, "");
    }
  };

  const handleResetAll = () => {
    setSelectedKeys([]);
    setPickerOpen(false);
    onReset();
  };

  const getValuePreview = (field: FilterFieldConfig, raw: string) => {
    if (!raw) return "";
    if (field.type === "select" && field.options) {
      const match = field.options.find((opt) => String(opt.value) === raw);
      if (match) return match.label;
    }
    return raw;
  };

  return (
    <div className="mb-4 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Filter field picker trigger */}
          <div className="relative" ref={pickerRef}>
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition-all ${
                pickerOpen || validSelectedKeys.length > 0 || activeValueCount > 0
                  ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100/80"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4 shrink-0" />
              <span>{isAr ? "فلترة" : "Filter"}</span>
              {activeValueCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[11px] font-bold text-white">
                  {activeValueCount}
                </span>
              )}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${pickerOpen ? "rotate-180" : ""}`}
              />
            </button>

            {pickerOpen && (
              <div
                className={`absolute top-full z-40 mt-2 w-72 sm:w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl ${
                  isAr ? "right-0" : "left-0"
                }`}
              >
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-700">
                    {isAr ? "اختر حقول التصفية" : "Choose filter fields"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedKeys(fields.map((f) => f.key))}
                      className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {isAr ? "الكل" : "All"}
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={handleResetAll}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-600"
                    >
                      {isAr ? "مسح" : "Clear"}
                    </button>
                  </div>
                </div>

                <div className="max-h-64 space-y-1 overflow-y-auto pr-0.5">
                  {fields.map((field) => {
                    const checked = validSelectedKeys.includes(field.key);
                    const hasVal = Boolean(values[field.key]);
                    return (
                      <button
                        key={field.key}
                        type="button"
                        onClick={() => toggleField(field.key)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors ${
                          checked
                            ? "bg-indigo-50/90 text-indigo-800 font-semibold"
                            : "text-slate-700 hover:bg-slate-50 font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                              checked
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {checked && <Check className="h-3 w-3 stroke-[3]" />}
                          </span>
                          <span className="truncate">{field.label}</span>
                        </span>
                        {hasVal && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                            title={isAr ? "قيمة نشطة" : "Active value"}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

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

          {/* Active summary chips or subtle hint when empty */}
          {visibleFields.length === 0 ? (
            <span className="text-xs text-slate-400">
              {isAr
                ? 'اضغط "فلترة" لاختيار الحقول التي تريد التصفية بها'
                : 'Click "Filter" to pick the criteria you want to filter by'}
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {visibleFields.map((field) => {
                const rawVal = values[field.key] ?? "";
                const preview = getValuePreview(field, rawVal);
                return (
                  <span
                    key={field.key}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      rawVal
                        ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                    }`}
                  >
                    <span>{field.label}</span>
                    {preview && (
                      <span className="max-w-[140px] truncate text-indigo-900 font-bold">
                        : {preview}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeField(field.key)}
                      className="rounded-full p-0.5 text-slate-400 hover:bg-white hover:text-rose-600 transition-colors"
                      aria-label={isAr ? `إزالة ${field.label}` : `Remove ${field.label}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {(visibleFields.length > 0 || activeValueCount > 0) && (
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isAr ? "مسح الفلاتر" : "Clear filters"}</span>
          </button>
        )}
      </div>

      {/* Only render the chosen filter controls */}
      {visibleFields.length > 0 && (
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleFields.map((field) => (
            <div
              key={field.key}
              className="flex flex-col gap-1.5"
              style={{ minWidth: field.minWidth }}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600">
                  {field.label}
                </label>
                <button
                  type="button"
                  onClick={() => removeField(field.key)}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-400 hover:text-rose-600 transition-colors"
                  title={isAr ? "إزالة هذا الفلتر" : "Remove filter"}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              {field.type === "select" ? (
                <SearchableSelect
                  options={field.options ?? []}
                  value={values[field.key] ?? ""}
                  onChange={(val) => onChange(field.key, String(val))}
                  allowClear
                  clearLabel={isAr ? "الكل" : "All"}
                  placeholder={field.placeholder ?? (isAr ? "الكل" : "All")}
                  searchPlaceholder={isAr ? "بحث..." : "Search..."}
                />
              ) : (
                <input
                  type={field.type}
                  value={values[field.key] ?? ""}
                  onChange={(e) => onChange(field.key, e.target.value)}
                  placeholder={field.placeholder}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-sm font-medium text-slate-900 outline-none hover:border-slate-300 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all placeholder:text-slate-400"
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
