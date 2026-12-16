import { toast } from "sonner";
import { isPeriodLockedError } from "@/components/shared/PeriodLockedBanner";

export type ApiErrorLike = { status?: number; message?: string };

export const PERIOD_LOCKED_TOAST =
  "⚠️ الفترة المحاسبية مقفولة — لا يمكن تعديل البيانات لهذا الشهر";

export function getApiErrorMessage(
  err: unknown,
  fallback = "حدث خطأ، يرجى المحاولة مرة أخرى"
): string {
  if (isPeriodLockedError(err as ApiErrorLike)) {
    return PERIOD_LOCKED_TOAST;
  }
  if (typeof err === "string" && err.trim()) {
    return err;
  }
  if (typeof err === "object" && err !== null) {
    const anyErr = err as {
      message?: unknown;
      response?: { data?: { error?: { message?: unknown }; meta?: { message?: unknown } } };
    };
    const nestedMsg =
      anyErr.response?.data?.error?.message ||
      anyErr.response?.data?.meta?.message;
    if (typeof nestedMsg === "string" && nestedMsg.trim()) {
      return nestedMsg;
    }
    if (typeof anyErr.message === "string" && anyErr.message.trim()) {
      return anyErr.message;
    }
  }
  return fallback;
}

export const notify = {
  success: (msg: string) => toast.success(msg),
  error: (msg: string) => toast.error(msg),
  info: (msg: string) => toast.info(msg),
  warning: (msg: string) => toast.warning(msg),
  apiError: (err: ApiErrorLike, fallback?: string) =>
    toast.error(getApiErrorMessage(err, fallback)),
  handleApiError: (err: ApiErrorLike, fallback?: string) => {
    toast.error(getApiErrorMessage(err, fallback));
  },
};
