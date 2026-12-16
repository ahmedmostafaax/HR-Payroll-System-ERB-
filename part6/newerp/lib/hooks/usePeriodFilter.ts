"use client";

import { useCallback, useMemo, useState } from "react";

export type PeriodScope = "month" | "year";

export function usePeriodFilter(initialScope: PeriodScope = "month", initialCutoffDay: number = 26) {
  const now = new Date();
  const [scope, setScope] = useState<PeriodScope>(initialScope);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [cutoffDay, setCutoffDay] = useState(initialCutoffDay);

  const apiParams = useMemo(
    () => ({
      period: scope,
      year,
      ...(scope === "month" ? { month, cutoff_day: cutoffDay } : {}),
    }),
    [scope, month, year, cutoffDay]
  );

  const reset = useCallback(() => {
    const d = new Date();
    setScope("month");
    setMonth(d.getMonth() + 1);
    setYear(d.getFullYear());
    setCutoffDay(26);
  }, []);

  return {
    scope,
    setScope,
    month,
    setMonth,
    year,
    setYear,
    cutoffDay,
    setCutoffDay,
    apiParams,
    reset,
  };
}
