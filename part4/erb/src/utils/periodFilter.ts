import { Op } from "sequelize";
import { AppError } from "./appError";

export type PeriodScope = "month" | "year";

export interface PeriodRange {
  scope: PeriodScope;
  month: number;
  year: number;
  startStr: string;
  endStr: string;
}

export const PERIOD_QUERY_KEYS = ["period", "month", "year", "cutoff_day", "cutoff", "start_date", "end_date"] as const;

export function getPayrollPeriodDates(
  month: number,
  year: number,
  cutoffDay: number = 26
): { startStr: string; endStr: string } {
  const pad = (n: number) => String(n).padStart(2, "0");

  if (!cutoffDay || cutoffDay <= 1) {
    const startStr = `${year}-${pad(month)}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endStr = `${year}-${pad(month)}-${pad(lastDay)}`;
    return { startStr, endStr };
  }

  // E.g. for Month 8/2026 with cutoff 26:
  // start: 2026-07-26
  // end: 2026-08-25
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;

  const maxPrevDays = new Date(prevYear, prevMonth, 0).getDate();
  const actualStartDay = Math.min(cutoffDay, maxPrevDays);

  const endDay = cutoffDay - 1;
  const maxCurrDays = new Date(year, month, 0).getDate();
  const actualEndDay = Math.min(endDay, maxCurrDays);

  const startStr = `${prevYear}-${pad(prevMonth)}-${pad(actualStartDay)}`;
  const endStr = `${year}-${pad(month)}-${pad(actualEndDay)}`;

  return { startStr, endStr };
}

export function parsePeriod(query: Record<string, unknown>): PeriodRange | null {
  const hasYear = query.year !== undefined && query.year !== "";
  const hasMonth = query.month !== undefined && query.month !== "";
  const hasPeriod =
    query.period !== undefined &&
    query.period !== "" &&
    query.period !== "period";
  const hasCustomDates = Boolean(query.start_date && query.end_date);

  if (!hasYear && !hasMonth && !hasPeriod && !hasCustomDates) {
    return null;
  }

  if (hasCustomDates) {
    return {
      scope: "month",
      month: Number(query.month) || new Date().getMonth() + 1,
      year: Number(query.year) || new Date().getFullYear(),
      startStr: String(query.start_date),
      endStr: String(query.end_date),
    };
  }

  const scopeRaw = String(query.period ?? "month").toLowerCase();
  const scope: PeriodScope = scopeRaw === "year" ? "year" : "month";

  const now = new Date();
  const year = Number(query.year) || now.getFullYear();

  if (year < 2000 || year > 2100) {
    throw new AppError("year is out of range", 400);
  }

  if (scope === "year") {
    return {
      scope,
      month: 0,
      year,
      startStr: `${year}-01-01`,
      endStr: `${year}-12-31`,
    };
  }

  const month = Number(query.month) || now.getMonth() + 1;
  if (month < 1 || month > 12) {
    throw new AppError("month must be between 1 and 12", 400);
  }

  const rawCutoff = query.cutoff_day ?? query.cutoff;
  const cutoffDay = rawCutoff !== undefined && rawCutoff !== "" ? Number(rawCutoff) : 26;

  const { startStr, endStr } = getPayrollPeriodDates(month, year, cutoffDay);

  return {
    scope,
    month,
    year,
    startStr,
    endStr,
  };
}

export function stripPeriodKeys(query: Record<string, unknown>) {
  const next = { ...query };
  PERIOD_QUERY_KEYS.forEach((key) => delete next[key]);
  return next;
}

export function dateFieldBetween(field: string, period: PeriodRange) {
  return { [field]: { [Op.between]: [period.startStr, period.endStr] } };
}

export function leavePeriodWhere(period: PeriodRange) {
  const { startStr, endStr } = period;
  return {
    [Op.or]: [
      { start_date: { [Op.between]: [startStr, endStr] } },
      { end_date: { [Op.between]: [startStr, endStr] } },
      {
        [Op.and]: [
          { start_date: { [Op.lte]: startStr } },
          { end_date: { [Op.gte]: endStr } },
        ],
      },
    ],
  };
}

export function bonusPeriodWhere(period: PeriodRange) {
  if (period.scope === "year") {
    return {
      [Op.or]: [
        { payment_year: period.year },
        { grant_date: { [Op.between]: [period.startStr, period.endStr] } },
      ],
    };
  }

  return {
    [Op.or]: [
      { payment_month: period.month, payment_year: period.year },
      { grant_date: { [Op.between]: [period.startStr, period.endStr] } },
    ],
  };
}

export function deductionPeriodWhere(period: PeriodRange) {
  if (period.scope === "year") {
    return {
      [Op.or]: [
        { payment_year: period.year },
        { deduction_date: { [Op.between]: [period.startStr, period.endStr] } },
      ],
    };
  }

  return {
    [Op.or]: [
      { payment_month: period.month, payment_year: period.year },
      { deduction_date: { [Op.between]: [period.startStr, period.endStr] } },
    ],
  };
}

export function mergePeriodWhere(
  features: { queryOptions: { where: Record<string, unknown> } },
  period: PeriodRange | null,
  whereClause: Record<string, unknown> | null
) {
  if (!period || !whereClause) return;
  features.queryOptions.where = {
    ...features.queryOptions.where,
    ...whereClause,
  };
}

/** Direct month/year columns on payroll_runs. */
export function payrollRunPeriodWhere(period: PeriodRange) {
  if (period.scope === "year") {
    return { year: period.year };
  }
  return { month: period.month, year: period.year };
}
