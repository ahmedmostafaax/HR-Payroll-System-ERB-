export type ServiceError = {
  status?: number;
  message: string;
  data?: unknown;
};

export function unwrapResponseData<T>(payload: unknown): T {
  const data = payload as { data?: unknown; result?: unknown };
  if (data?.data !== undefined) return data.data as T;
  if (data?.result !== undefined) return data.result as T;
  return payload as T;
}

export function toServiceError(error: any, fallbackMessage: string): ServiceError {
  const status = error?.response?.status || error?.status;
  const serverMsg =
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.response?.data?.detail;

  const message =
    serverMsg ||
    (error?.message && !error.message.includes("status code") ? error.message : null) ||
    fallbackMessage;

  return {
    status,
    message,
    data: error?.response?.data || error?.data,
  };
}

export function normalizeServiceError(error: unknown, fallbackMessage: string): never {
  throw toServiceError(error, fallbackMessage);
}
