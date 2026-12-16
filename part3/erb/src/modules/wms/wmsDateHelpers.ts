const CAIRO_TZ = "Africa/Cairo";

export function toCairoDateString(dt: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CAIRO_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

export function toLocalDateString(dt: Date): string {
  return toCairoDateString(dt);
}

export interface WmsResolvedDateRange {
  start: Date;
  end: Date;
  fromDateStr: string;
  toDateStr: string;
}

/**
 * Resolves preset date filters ('today', 'yesterday', 'this_week', 'this_month',
 * 'this_year', 'custom', 'all') using inclusive local calendar boundaries so
 * DATEONLY columns match exact calendar days without UTC shift artifacts.
 */
export function resolveWmsDateRange(
  preset?: string,
  fromDate?: string,
  toDate?: string
): WmsResolvedDateRange | null {
  const now = new Date();
  if (!preset || preset === "all") {
    if (fromDate || toDate) {
      const fStr = fromDate?.trim() || "1970-01-01";
      const tStr = toDate?.trim() || toLocalDateString(now);
      return {
        start: new Date(`${fStr}T00:00:00`),
        end: new Date(`${tStr}T23:59:59.999`),
        fromDateStr: fStr,
        toDateStr: tStr,
      };
    }
    return null;
  }

  const start = new Date(now);
  const end = new Date(now);

  switch (preset) {
    case "today": {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      const s = toLocalDateString(start);
      return { start, end, fromDateStr: s, toDateStr: s };
    }
    case "yesterday": {
      start.setDate(start.getDate() - 1);
      start.setHours(0, 0, 0, 0);
      end.setDate(end.getDate() - 1);
      end.setHours(23, 59, 59, 999);
      const s = toLocalDateString(start);
      return { start, end, fromDateStr: s, toDateStr: s };
    }
    case "this_week": {
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return {
        start,
        end,
        fromDateStr: toLocalDateString(start),
        toDateStr: toLocalDateString(end),
      };
    }
    case "this_month": {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return {
        start,
        end,
        fromDateStr: toLocalDateString(start),
        toDateStr: toLocalDateString(end),
      };
    }
    case "this_year": {
      start.setMonth(0, 1);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return {
        start,
        end,
        fromDateStr: toLocalDateString(start),
        toDateStr: toLocalDateString(end),
      };
    }
    case "custom": {
      const fStr = fromDate?.trim() || "1970-01-01";
      const tStr = toDate?.trim() || toLocalDateString(now);
      return {
        start: new Date(`${fStr}T00:00:00`),
        end: new Date(`${tStr}T23:59:59.999`),
        fromDateStr: fStr,
        toDateStr: tStr,
      };
    }
    default:
      return null;
  }
}
