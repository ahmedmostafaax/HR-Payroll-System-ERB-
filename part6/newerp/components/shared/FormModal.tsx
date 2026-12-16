"use client";

import { useEffect, useRef, useState } from "react";
import {
  useForm,
  UseFormRegister,
  Resolver,
  UseFormWatch,
  UseFormSetValue,
  Control,
  Controller,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { X, Loader2, Eye, EyeOff } from "lucide-react";

function FormPasswordInput({
  field,
  register,
  baseClass,
}: {
  field: FormFieldConfig;
  register: UseFormRegister<any>;
  baseClass: string;
}) {
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div className="relative">
      <input
        type={showPassword ? "text" : "password"}
        {...register(field.name)}
        placeholder={field.placeholder}
        disabled={field.disabled}
        readOnly={field.readOnly}
        className={`${baseClass} pe-10`}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setShowPassword((prev) => !prev)}
        className="absolute inset-y-0 end-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
        aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
      >
        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
import { z } from "zod";
import { notify } from "@/lib/toast";
import { SearchableSelect, type SelectOption } from "@/components/ui/SearchableSelect";

export type FormFieldType =
  | "text"
  | "number"
  | "email"
  | "password"
  | "date"
  | "time"
  | "textarea"
  | "select"
  | "checkbox"
  | "work_days";

export interface FormFieldConfig {
  name: string;
  label: string;
  type?: FormFieldType;
  placeholder?: string;
  options?: SelectOption[];
  disabled?: boolean;
  readOnly?: boolean;
  min?: string;
  max?: string;
  minFromField?: string;
  colSpan?: number;
  actionButton?: {
    label: string;
    onClick: (setValue: UseFormSetValue<Record<string, unknown>>) => void;
    icon?: React.ReactNode;
  };
  onChange?: (
    value: any,
    setValue: UseFormSetValue<Record<string, unknown>>,
    watch: UseFormWatch<Record<string, unknown>>
  ) => void;
}

interface FormModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  entityName?: string;
  schema: z.ZodTypeAny;
  defaultValues?: Record<string, unknown>;
  fields: FormFieldConfig[];
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  createTitle?: string;
  editTitle?: string;
  createSuccessMessage?: string;
  editSuccessMessage?: string;
  renderAfterFields?: (ctx: {
    watch: UseFormWatch<Record<string, unknown>>;
    setValue: UseFormSetValue<Record<string, unknown>>;
  }) => React.ReactNode;
  onWatch?: (
    values: Record<string, unknown>,
    helpers: { setValue: UseFormSetValue<Record<string, unknown>> }
  ) => void;
}

function renderField(
  field: FormFieldConfig,
  register: UseFormRegister<Record<string, unknown>>,
  control: Control<Record<string, unknown>>,
  watch: UseFormWatch<Record<string, unknown>>,
  setValue: UseFormSetValue<Record<string, unknown>>,
  error?: string
) {
  const baseClass = `w-full px-3 py-2.5 rounded-lg border text-sm outline-none transition-all ${
    error
      ? "bg-red-50 border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20 text-red-950 font-bold"
      : "bg-slate-100 border-slate-300 hover:bg-slate-200/70 focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 text-slate-950 font-bold shadow-2xs placeholder:text-slate-600 placeholder:font-medium"
  } ${field.readOnly ? "bg-slate-200/80 text-slate-700 cursor-not-allowed border-slate-300 font-bold" : ""}`;

  if (field.type === "textarea") {
    return (
      <textarea
        {...register(field.name)}
        placeholder={field.placeholder}
        disabled={field.disabled}
        rows={3}
        className={`${baseClass} resize-none`}
      />
    );
  }

  if (field.type === "select") {
    return (
      <Controller
        name={field.name}
        control={control}
        render={({ field: formField }) => (
          <SearchableSelect
            options={field.options ?? []}
            value={formField.value as string | number}
            onChange={(val) => {
              formField.onChange(val);
              if (field.onChange) {
                field.onChange(val, setValue, watch);
              }
            }}
            disabled={field.disabled || field.readOnly}
            placeholder={field.placeholder ?? "— اختر —"}
          />
        )}
      />
    );
  }

  if (field.type === "work_days") {
    const DAYS_CONFIG = [
      { key: "sun", ar: "الأحد", en: "Sun" },
      { key: "mon", ar: "الإثنين", en: "Mon" },
      { key: "tue", ar: "الثلاثاء", en: "Tue" },
      { key: "wed", ar: "الأربعاء", en: "Wed" },
      { key: "thu", ar: "الخميس", en: "Thu" },
      { key: "fri", ar: "الجمعة", en: "Fri" },
      { key: "sat", ar: "السبت", en: "Sat" },
    ];

    return (
      <Controller
        name={field.name}
        control={control}
        render={({ field: formField }) => {
          const selectedDays: string[] = Array.isArray(formField.value)
            ? formField.value.map(String)
            : typeof formField.value === "string" && formField.value.trim()
            ? formField.value.split(",").map((s) => s.trim())
            : [];

          const toggleDay = (dayKey: string) => {
            let next: string[];
            if (selectedDays.includes(dayKey)) {
              next = selectedDays.filter((d) => d !== dayKey);
            } else {
              const order = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
              next = [...selectedDays, dayKey].sort(
                (a, b) => order.indexOf(a) - order.indexOf(b)
              );
            }
            formField.onChange(next.join(","));
          };

          return (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {DAYS_CONFIG.map((day) => {
                const isSelected = selectedDays.includes(day.key);
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => toggleDay(day.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs transition-all border flex items-center justify-center font-bold ${
                      isSelected
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xs ring-2 ring-indigo-500/20 scale-105"
                        : "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200/80"
                    }`}
                  >
                    {day.ar}
                  </button>
                );
              })}
            </div>
          );
        }}
      />
    );
  }

  if (field.type === "checkbox") {
    return (
      <input
        type="checkbox"
        {...register(field.name)}
        disabled={field.disabled}
        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
      />
    );
  }

  if (field.type === "password") {
    return <FormPasswordInput field={field} register={register} baseClass={baseClass} />;
  }

  return (
    <input
      type={field.type === "time" ? "time" : field.type || "text"}
      {...register(field.name)}
      placeholder={field.placeholder}
      disabled={field.disabled}
      readOnly={field.readOnly}
      min={
        field.minFromField
          ? (watch(field.minFromField) as string | undefined) || field.min
          : field.min
      }
      max={field.max}
      className={baseClass}
    />
  );
}

export function FormModal({
  isOpen,
  onClose,
  mode,
  entityName = "السجل",
  schema,
  defaultValues,
  fields,
  onSubmit,
  createTitle,
  editTitle,
  createSuccessMessage,
  editSuccessMessage,
  renderAfterFields,
  onWatch,
}: FormModalProps) {
  const submitLock = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<Record<string, unknown>>({
    resolver: zodResolver(
      schema as Parameters<typeof zodResolver>[0]
    ) as Resolver<Record<string, unknown>>,
    defaultValues,
  });

  useEffect(() => {
    if (isOpen) {
      reset(defaultValues);
    }
  }, [isOpen, defaultValues, reset]);

  const startDate = watch("start_date");
  const endDate = watch("end_date");
  const daysCount = watch("days_count");

  useEffect(() => {
    if (!isOpen || !onWatch) return;
    onWatch(
      { start_date: startDate, end_date: endDate, days_count: daysCount },
      { setValue }
    );
  }, [isOpen, onWatch, setValue, startDate, endDate, daysCount]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const title =
    mode === "create"
      ? createTitle ?? `إضافة ${entityName}`
      : editTitle ?? `تعديل ${entityName}`;

  const submit = handleSubmit(async (data) => {
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    try {
      await onSubmit(data);
      const message =
        mode === "create"
          ? createSuccessMessage ?? "تم الإضافة بنجاح"
          : editSuccessMessage ?? "تم التحديث بنجاح";
      notify.success(message);
      onClose();
    } catch (err) {
      notify.handleApiError(err as { message?: string });
      throw err;
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  });

  const isBusy = isSubmitting || submitting;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200"
        dir="rtl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-800">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e).catch(() => {
              /* errors handled inside submit */
            });
          }}
          className="p-6 max-h-[75vh] overflow-y-auto"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {fields.map((field) => {
              const fieldError = errors[field.name]?.message as string | undefined;

              return (
                <div
                  key={field.name}
                  className={`flex flex-col gap-1.5 ${
                    field.colSpan === 2 || field.type === "textarea" || field.type === "checkbox"
                      ? "sm:col-span-2"
                      : ""
                  } ${field.type === "checkbox" ? "flex-row items-center gap-3" : ""}`}
                >
                  {field.type !== "checkbox" && (
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-slate-900">
                        {field.label}
                      </label>
                      {field.actionButton && (
                        <button
                          type="button"
                          onClick={() => field.actionButton?.onClick(setValue)}
                          className="text-xs font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1 bg-indigo-100/80 hover:bg-indigo-200/80 px-2.5 py-1 rounded-md transition-colors"
                        >
                          {field.actionButton.icon}
                          <span>{field.actionButton.label}</span>
                        </button>
                      )}
                    </div>
                  )}
                  {renderField(field, register, control, watch, setValue, fieldError)}
                  {field.type === "checkbox" && (
                    <label className="text-sm font-semibold text-slate-700">
                      {field.label}
                    </label>
                  )}
                  {fieldError && (
                    <p className="text-xs text-red-500 font-medium">{fieldError}</p>
                  )}
                </div>
              );
            })}
          </div>

          {renderAfterFields?.({ watch, setValue })}

          <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="px-4 py-2 rounded-lg text-slate-600 bg-slate-100 hover:bg-slate-200 font-medium transition-colors disabled:opacity-50"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "create" ? "إضافة" : "حفظ"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
