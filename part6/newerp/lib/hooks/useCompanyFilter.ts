"use client";

import { useEffect, useMemo, useState } from "react";
import { getUser } from "@/lib/auth";
import { useLookupStore } from "@/lib/store";
import type { FilterFieldConfig } from "@/components/shared/ListFilters";
import type { SelectOption } from "@/components/ui/SearchableSelect";

export function useCompanyFilter(isAr = true) {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const companies = useLookupStore((s) => s.companies);
  const loaded = useLookupStore((s) => s.loaded);
  const load = useLookupStore((s) => s.load);

  useEffect(() => {
    const user = getUser();
    const superAdmin = user?.role === "SUPER-ADMIN";
    setIsSuperAdmin(superAdmin);
    if (superAdmin && !loaded) {
      load();
    }
  }, [loaded, load]);

  const companyOptions: SelectOption[] = useMemo(
    () =>
      companies.map((c) => ({
        label: c.name,
        value: String(c.id),
      })),
    [companies]
  );

  const companyNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of companies) {
      map.set(Number(c.id), c.name);
    }
    return map;
  }, [companies]);

  const companyParam = useMemo((): Record<string, number> => {
    if (!isSuperAdmin || !selectedCompanyId) return {};
    const num = Number(selectedCompanyId);
    return Number.isFinite(num) && num > 0 ? { company_id: num } : {};
  }, [isSuperAdmin, selectedCompanyId]);

  const companyFilterField: FilterFieldConfig | null = useMemo(() => {
    if (!isSuperAdmin) return null;
    return {
      key: "company_id",
      label: isAr ? "الشركة / الفرع" : "Company / Branch",
      type: "select",
      options: companyOptions,
      placeholder: isAr ? "كل الشركات / الفروع" : "All Companies / Branches",
    };
  }, [isSuperAdmin, isAr, companyOptions]);

  return {
    isSuperAdmin,
    companies,
    companyOptions,
    companyNameById,
    selectedCompanyId,
    setSelectedCompanyId,
    companyParam,
    companyFilterField,
  };
}
