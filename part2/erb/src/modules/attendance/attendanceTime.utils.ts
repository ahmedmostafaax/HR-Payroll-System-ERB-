/** Normalize TIME / Date / string to HH:mm:ss */
export function normalizeTimeValue(time: string | Date | null | undefined): string {
  if (!time) return "00:00:00";
  if (time instanceof Date) {
    return time.toTimeString().slice(0, 8);
  }
  const s = String(time).trim();
  if (s.includes("T")) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return d.toTimeString().slice(0, 8);
    }
  }
  const parts = s.split(":");
  if (parts.length >= 2) {
    const h = parts[0].padStart(2, "0");
    const m = parts[1].padStart(2, "0");
    const sec = (parts[2] ?? "00").slice(0, 2).padStart(2, "0");
    return `${h}:${m}:${sec}`;
  }
  return "00:00:00";
}

export function timeToMinutes(time: string | Date | null | undefined): number {
  const normalized = normalizeTimeValue(time);
  const [h, m, s] = normalized.split(":").map(Number);
  return h * 60 + m + (s || 0) / 60;
}

export function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getShiftScheduleMinutes(
  shiftStartTime: string | Date | null | undefined,
  shiftEndTime: string | Date | null | undefined
) {
  const shiftStartMinutes = timeToMinutes(shiftStartTime);
  const rawShiftEndMinutes = timeToMinutes(shiftEndTime);
  const isOvernightShift = rawShiftEndMinutes <= shiftStartMinutes;
  const shiftEndMinutes = isOvernightShift
    ? rawShiftEndMinutes + 1440
    : rawShiftEndMinutes;
  const shiftDurationMinutes = Math.max(0, shiftEndMinutes - shiftStartMinutes);

  return {
    shiftStartMinutes,
    rawShiftEndMinutes,
    shiftEndMinutes,
    shiftDurationMinutes,
    isOvernightShift,
  };
}

export function resolveEffectiveCheckInMinutes(
  checkInTime: string | Date | null | undefined,
  shiftStartMinutes: number,
  rawShiftEndMinutes: number,
  isOvernightShift: boolean
): number {
  const rawCheckInMinutes = timeToMinutes(checkInTime);
  if (isOvernightShift && rawCheckInMinutes < rawShiftEndMinutes) {
    return rawCheckInMinutes + 1440;
  }
  return rawCheckInMinutes;
}

export function calculateLateHours(
  checkInMinutes: number,
  shiftStartMinutes: number,
  graceMinutes: number
): number {
  let lateMinutes =
    checkInMinutes > shiftStartMinutes ? checkInMinutes - shiftStartMinutes : 0;
  if (lateMinutes <= graceMinutes) {
    lateMinutes = 0;
  }
  return roundHours(lateMinutes / 60);
}

/**
 * Computes late_hours, working_hours, and overtime_hours for a completed shift.
 * Overtime is only earned after completing the full shift/contract duration
 * AND staying past the scheduled shift end time.
 */
export function calculateCheckoutMetrics(params: {
  checkInTime: string | Date | null | undefined;
  checkOutTime: string | Date | null | undefined;
  shiftStartTime: string | Date | null | undefined;
  shiftEndTime: string | Date | null | undefined;
  graceMinutes: number;
  overtimeEnabled: boolean;
}) {
  const {
    shiftStartMinutes,
    rawShiftEndMinutes,
    shiftEndMinutes,
    shiftDurationMinutes,
    isOvernightShift,
  } = getShiftScheduleMinutes(params.shiftStartTime, params.shiftEndTime);

  const effectiveCheckInMinutes = resolveEffectiveCheckInMinutes(
    params.checkInTime,
    shiftStartMinutes,
    rawShiftEndMinutes,
    isOvernightShift
  );

  const rawCheckOutMinutes = timeToMinutes(params.checkOutTime);
  const effectiveCheckOutMinutes =
    rawCheckOutMinutes < effectiveCheckInMinutes
      ? rawCheckOutMinutes + 1440
      : rawCheckOutMinutes;

  const late_hours = calculateLateHours(
    effectiveCheckInMinutes,
    shiftStartMinutes,
    params.graceMinutes
  );

  const workedMinutes = Math.max(
    0,
    effectiveCheckOutMinutes - effectiveCheckInMinutes
  );
  const working_hours = roundHours(workedMinutes / 60);

  let overtimeMinutes = 0;
  if (params.overtimeEnabled && shiftDurationMinutes > 0) {
    const extraWorkedMinutes = workedMinutes - shiftDurationMinutes;
    const pastShiftEndMinutes = effectiveCheckOutMinutes - shiftEndMinutes;
    if (extraWorkedMinutes > 0 && pastShiftEndMinutes > 0) {
      overtimeMinutes = Math.min(extraWorkedMinutes, pastShiftEndMinutes);
    }
  }

  return {
    late_hours,
    working_hours,
    overtime_hours: roundHours(overtimeMinutes / 60),
  };
}

export function localWorkDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function currentTimeString(d = new Date()): string {
  return d.toTimeString().slice(0, 8);
}
