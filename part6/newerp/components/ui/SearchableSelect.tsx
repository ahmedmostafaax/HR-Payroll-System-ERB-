"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface SelectOption {
  label: string;
  value: string | number;
  searchText?: string;
}

export interface SearchableSelectProps {
  options: SelectOption[];
  value?: string | number | null;
  onChange: (value: string | number) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  noResultsText?: string;
  disabled?: boolean;
  allowClear?: boolean;
  clearLabel?: string;
  className?: string;
  buttonClassName?: string;
  id?: string;
  searchable?: boolean;
  size?: "md" | "sm";
  variant?: "light" | "dark";
  menuMinWidth?: number;
}

interface FloatingCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  isRtl: boolean;
}

function normalizeSearch(text: string) {
  return text.toLowerCase().trim().replace(/\s+/g, " ");
}

function matchesOption(option: SelectOption, query: string) {
  const q = normalizeSearch(query);
  if (!q) return true;
  const haystack = normalizeSearch(
    `${option.label} ${option.searchText ?? ""} ${option.value}`
  );
  return haystack.includes(q);
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "— اختر —",
  searchPlaceholder = "بحث...",
  noResultsText = "لا توجد نتائج",
  disabled = false,
  allowClear = false,
  clearLabel = "الكل",
  className = "",
  buttonClassName = "",
  id,
  searchable = true,
  size = "md",
  variant = "light",
  menuMinWidth,
}: SearchableSelectProps) {
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<FloatingCoords | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const computeCoords = useCallback((): FloatingCoords | null => {
    const el = wrapperRef.current;
    if (!el || typeof window === "undefined") return null;

    const rect = el.getBoundingClientRect();
    const isRtl = window.getComputedStyle(el).direction === "rtl";
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    const fallbackMinW = searchable ? 210 : 170;
    const desiredW = Math.max(rect.width, menuMinWidth ?? Math.min(fallbackMinW, Math.max(rect.width, 170)));
    const clampedW = Math.min(desiredW, Math.max(140, viewportW - 16));

    let left = isRtl ? rect.right - clampedW : rect.left;
    left = Math.max(8, Math.min(left, viewportW - clampedW - 8));

    const spaceBelow = viewportH - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;

    return openUpward
      ? {
          bottom: viewportH - rect.top + 4,
          left,
          width: clampedW,
          isRtl,
        }
      : {
          top: rect.bottom + 4,
          left,
          width: clampedW,
          isRtl,
        };
  }, [menuMinWidth, searchable]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (wrapperRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
      setSearch("");
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setSearch("");
      }
    };

    const handleReposition = (e: Event) => {
      if (e.type === "scroll" && menuRef.current?.contains(e.target as Node)) {
        return;
      }
      const next = computeCoords();
      if (next) setCoords(next);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen, computeCoords]);

  useEffect(() => {
    if (isOpen && searchable && coords) {
      const raf = requestAnimationFrame(() => {
        searchInputRef.current?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [isOpen, searchable, coords]);

  const filtered = searchable ? options.filter((opt) => matchesOption(opt, search)) : options;

  const selectedLabel = options.find(
    (opt) => String(opt.value) === String(value ?? "")
  )?.label;

  const displayValue =
    value === "" || value === null || value === undefined
      ? allowClear
        ? clearLabel
        : null
      : selectedLabel;

  const openDropdown = () => {
    if (disabled) return;
    if (!isOpen) {
      setCoords(computeCoords());
      setSearch("");
    }
    setIsOpen((prev) => !prev);
  };

  const isDark = variant === "dark";
  const isSmall = size === "sm";

  const triggerSizeClass = isSmall
    ? "h-9 px-2.5 text-xs gap-1.5"
    : "h-10 px-3 text-[14px] gap-2";

  const triggerThemeClass = disabled
    ? isDark
      ? "opacity-60 bg-slate-800/70 cursor-not-allowed border-white/10 text-slate-400"
      : "opacity-60 bg-slate-200/80 cursor-not-allowed border-slate-300 text-slate-500"
    : isOpen
      ? isDark
        ? "bg-slate-900 border-indigo-500 ring-2 ring-indigo-500/30 text-white"
        : "bg-white border-indigo-600 ring-2 ring-indigo-500/20 text-slate-900"
      : isDark
        ? "bg-slate-900 border-white/10 hover:border-white/25 text-white"
        : "bg-slate-100 border-slate-300 hover:bg-slate-200/70 hover:border-slate-400 text-slate-900";

  const menuEl =
    isOpen && coords && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            data-searchable-select-menu="true"
            dir={coords.isRtl ? "rtl" : "ltr"}
            style={{
              position: "fixed",
              zIndex: 9999,
              left: coords.left,
              width: coords.width,
              ...(coords.top !== undefined ? { top: coords.top } : {}),
              ...(coords.bottom !== undefined ? { bottom: coords.bottom } : {}),
            }}
            className={`rounded-xl shadow-2xl overflow-hidden border ${
              isDark
                ? "bg-slate-900 border-slate-700 text-slate-100"
                : "bg-white border-slate-300 text-slate-900"
            }`}
          >
            {searchable && (
              <div
                className={`p-2 border-b ${
                  isDark ? "border-slate-800 bg-slate-950/60" : "border-slate-200 bg-slate-50/50"
                }`}
              >
                <div className="relative">
                  <svg
                    className="absolute start-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={searchPlaceholder}
                    className={`w-full h-9 ps-8 pe-3 rounded-lg border text-sm font-bold outline-none ${
                      isDark
                        ? "border-slate-700 bg-slate-900 text-white placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30"
                        : "border-slate-300 bg-white text-slate-950 placeholder:text-slate-600 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20"
                    }`}
                  />
                </div>
              </div>
            )}

            <div className="max-h-56 overflow-y-auto">
              {allowClear && (
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setIsOpen(false);
                    setSearch("");
                  }}
                  className={`w-full text-start px-4 py-2.5 text-sm transition-colors ${
                    value === "" || value === null || value === undefined
                      ? isDark
                        ? "bg-indigo-950/70 text-indigo-300 font-extrabold"
                        : "bg-indigo-50 text-indigo-700 font-extrabold"
                      : isDark
                        ? "text-slate-300 font-bold hover:bg-slate-800"
                        : "text-slate-700 font-bold hover:bg-slate-100"
                  }`}
                >
                  {clearLabel}
                </button>
              )}

              {filtered.length === 0 ? (
                <div
                  className={`px-4 py-6 text-center text-sm font-bold ${
                    isDark ? "text-slate-400" : "text-slate-700"
                  }`}
                >
                  {noResultsText}
                </div>
              ) : (
                filtered.map((opt) => {
                  const isSelected = String(opt.value) === String(value ?? "");
                  return (
                    <button
                      type="button"
                      key={String(opt.value)}
                      onClick={() => {
                        onChange(opt.value);
                        setIsOpen(false);
                        setSearch("");
                      }}
                      className={`w-full text-start px-4 py-2.5 text-sm transition-colors flex items-center justify-between gap-2 ${
                        isSelected
                          ? isDark
                            ? "bg-indigo-950/70 text-indigo-300 font-extrabold"
                            : "bg-indigo-50 text-indigo-800 font-extrabold"
                          : isDark
                            ? "text-slate-100 font-bold hover:bg-slate-800"
                            : "text-slate-950 font-bold hover:bg-indigo-50/80 hover:text-indigo-900"
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <svg
                          className={`w-4 h-4 shrink-0 ${
                            isDark ? "text-indigo-400" : "text-indigo-600"
                          }`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2.5}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={wrapperRef} className={`relative w-full ${className}`}>
      <button
        id={id}
        type="button"
        onClick={openDropdown}
        disabled={disabled}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`w-full rounded-lg border font-medium text-start outline-none transition-all flex items-center justify-between shadow-2xs ${triggerSizeClass} ${triggerThemeClass} ${buttonClassName}`}
      >
        <span
          className={`truncate ${
            displayValue
              ? isDark
                ? "text-white font-semibold"
                : "text-slate-950 font-bold"
              : isDark
                ? "text-slate-400 font-medium"
                : "text-slate-600 font-semibold"
          }`}
        >
          {displayValue || placeholder}
        </span>
        <svg
          className={`w-4 h-4 shrink-0 transition-transform ${
            isOpen
              ? isDark
                ? "rotate-180 text-indigo-400"
                : "rotate-180 text-indigo-600"
              : isDark
                ? "text-slate-400"
                : "text-slate-700"
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {menuEl}
    </div>
  );
}
