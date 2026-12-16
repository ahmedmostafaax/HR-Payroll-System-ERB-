import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";

interface CacheEntry {
  data: unknown;
  status: number;
  statusText: string;
  headers: AxiosResponse["headers"];
  expiresAt: number;
}

const MAX_CACHE_ENTRIES = 500;
const MASTER_TTL_MS = 120_000; // 2 minutes for master/reference lists
const OPERATIONAL_TTL_MS = 45_000; // 45s for operational lists, stock, dashboard & reports

const responseCache = new Map<string, CacheEntry>();
const inflightRequests = new Map<string, Promise<AxiosResponse>>();
const attachedInstances = new WeakSet<AxiosInstance>();
const mutationListeners = new Set<(normalizedPath: string) => void>();

export function registerCacheMutationListener(
  listener: (normalizedPath: string) => void
): () => void {
  mutationListeners.add(listener);
  return () => {
    mutationListeners.delete(listener);
  };
}

function getTokenFingerprint(): string {
  if (typeof window === "undefined") return "ssr";
  const token = window.localStorage.getItem("auth_token");
  if (!token) return "anon";
  return `u:${token.length}:${token.slice(-20)}`;
}

function normalizeUrlPath(rawUrl: string): string {
  const withoutOrigin = rawUrl.replace(/^https?:\/\/[^/]+/i, "");
  const [pathname] = withoutOrigin.split("?");
  const trimmed = pathname.replace(/\/+$/, "") || "/";
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function serializeValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return `[${value.map((item) => serializeValue(item)).join(",")}]`;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    return `{${keys
      .filter((k) => obj[k] !== undefined)
      .map((k) => `${k}:${serializeValue(obj[k])}`)
      .join(",")}}`;
  }
  return String(value);
}

function serializeParams(params: unknown): string {
  if (!params) return "";
  if (params instanceof URLSearchParams) {
    const pairs: Array<[string, string]> = [];
    params.forEach((v, k) => pairs.push([k, v]));
    pairs.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
    return pairs.map(([k, v]) => `${k}=${v}`).join("&");
  }
  if (typeof params === "object") {
    const obj = params as Record<string, unknown>;
    return Object.keys(obj)
      .sort()
      .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== "")
      .map((k) => `${k}=${serializeValue(obj[k])}`)
      .join("&");
  }
  return String(params);
}

function splitUrlAndParams(
  url: string,
  params?: unknown
): { normalizedPath: string; serializedQuery: string } {
  const withoutOrigin = url.replace(/^https?:\/\/[^/]+/i, "");
  const qIndex = withoutOrigin.indexOf("?");
  const baseUrlPart = qIndex >= 0 ? withoutOrigin.slice(0, qIndex) : withoutOrigin;
  const inlineQuery = qIndex >= 0 ? withoutOrigin.slice(qIndex + 1) : "";

  const normalizedPath = normalizeUrlPath(baseUrlPart);
  const inlineSerialized = inlineQuery
    ? serializeParams(new URLSearchParams(inlineQuery))
    : "";
  const extraSerialized = serializeParams(params);
  const serializedQuery = [inlineSerialized, extraSerialized].filter(Boolean).join("&");

  return { normalizedPath, serializedQuery };
}

function buildCacheKey(baseURL: string, url: string, params?: unknown): string {
  const { normalizedPath, serializedQuery } = splitUrlAndParams(url, params);
  const cleanBase = baseURL.replace(/\/+$/, "");
  return `${getTokenFingerprint()}::${cleanBase}::${normalizedPath}?${serializedQuery}`;
}

function cloneData<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  try {
    return structuredClone(value);
  } catch {
    try {
      return JSON.parse(JSON.stringify(value)) as T;
    } catch {
      return value;
    }
  }
}

function getCacheTtlMs(rawUrl: string): number {
  const path = normalizeUrlPath(rawUrl).toLowerCase();

  if (
    path.includes("/auth/") ||
    path === "/health" ||
    path.includes("/biometric") ||
    path.includes("/attendance/selfie") ||
    path.includes("/attendance/qr") ||
    path.includes("/wms/products/next-sku") ||
    path.includes("/wms/products/upload-image")
  ) {
    return 0;
  }

  const masterPrefixes = [
    "/wms/warehouses",
    "/wms/locations",
    "/wms/categories",
    "/wms/units",
    "/wms/products",
    "/wms/suppliers",
    "/wms/my-access",
    "/wms/settings",
    "/wms/assignments",
    "/company",
    "/department",
    "/shift",
    "/account",
    "/leavetype",
    "/absencetype",
    "/bonustype",
    "/allowancetype",
    "/insurancesetting",
    "/user",
  ];

  if (
    masterPrefixes.some((prefix) => path.includes(prefix)) ||
    /^(\/api\/v1)?\/employees?(\/|$)/i.test(path)
  ) {
    return MASTER_TTL_MS;
  }

  return OPERATIONAL_TTL_MS;
}

function readSkipCacheHeader(headers: AxiosRequestConfig["headers"]): boolean {
  if (!headers) return false;
  if (typeof (headers as { get?: (name: string) => unknown }).get === "function") {
    const v = (headers as { get: (name: string) => unknown }).get("x-skip-cache");
    return v === "true" || v === true;
  }
  const record = headers as Record<string, unknown>;
  const val = record["x-skip-cache"] ?? record["X-Skip-Cache"];
  return val === "true" || val === true;
}

function getFreshEntry(key: string): CacheEntry | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    responseCache.delete(key);
    return null;
  }
  // Refresh LRU ordering
  responseCache.delete(key);
  responseCache.set(key, entry);
  return entry;
}

function setCacheEntry(key: string, response: AxiosResponse, ttlMs: number): void {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(key, {
    data: cloneData(response.data),
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
    expiresAt: Date.now() + ttlMs,
  });
}

function extractPathSegment(rawUrl: string): string {
  const path = normalizeUrlPath(rawUrl).replace(/^\/api\/v1/i, "");
  const parts = path.split("/").filter(Boolean);
  return parts[0] ? `/${parts[0].toLowerCase()}` : "/";
}

export function invalidateCacheByPrefix(prefixes: string[]): void {
  if (prefixes.length === 0) return;
  const lowerPrefixes = prefixes.map((p) => p.toLowerCase());
  for (const key of Array.from(responseCache.keys())) {
    const pathPart = (key.split("::")[2] || "").toLowerCase();
    if (lowerPrefixes.some((prefix) => pathPart.includes(prefix))) {
      responseCache.delete(key);
    }
  }
  for (const key of Array.from(inflightRequests.keys())) {
    const pathPart = (key.split("::")[2] || "").toLowerCase();
    if (lowerPrefixes.some((prefix) => pathPart.includes(prefix))) {
      inflightRequests.delete(key);
    }
  }
}

export function invalidateCacheForMutation(rawUrl: string): void {
  const normalizedPath = normalizeUrlPath(rawUrl);
  const lower = normalizedPath.toLowerCase();

  if (lower.includes("/wms")) {
    invalidateCacheByPrefix(["/wms", "/journalentr", "/account", "/dashboard", "/audit"]);
  } else {
    const rootSegment = extractPathSegment(normalizedPath);
    const prefixes = [rootSegment, "/dashboard", "/report", "/audit"];
    if (
      rootSegment.includes("payroll") ||
      rootSegment.includes("loan") ||
      rootSegment.includes("bonus") ||
      rootSegment.includes("deduction") ||
      rootSegment.includes("journal")
    ) {
      prefixes.push("/journalentr", "/account", "/payroll");
    }
    invalidateCacheByPrefix(prefixes);
  }

  for (const listener of mutationListeners) {
    try {
      listener(lower);
    } catch {
      // Ignore listener errors
    }
  }
}

export function clearAllApiCache(): void {
  responseCache.clear();
  inflightRequests.clear();
}

export function hasFreshApiCache(
  url: string,
  params?: Record<string, unknown>,
  baseURL = "/api/v1"
): boolean {
  if (typeof window === "undefined") return false;
  if (getCacheTtlMs(url) <= 0) return false;
  const key = buildCacheKey(baseURL, url, params);
  return getFreshEntry(key) !== null;
}

export function peekApiCacheData<T>(
  url: string,
  params?: Record<string, unknown>,
  baseURL = "/api/v1"
): T | null {
  if (typeof window === "undefined") return null;
  if (getCacheTtlMs(url) <= 0) return null;
  const key = buildCacheKey(baseURL, url, params);
  const hit = getFreshEntry(key);
  return hit ? cloneData(hit.data as T) : null;
}

export function attachApiCache(instance: AxiosInstance): void {
  if (attachedInstances.has(instance)) return;
  attachedInstances.add(instance);

  const rawRequest = instance.request.bind(instance);

  instance.request = (async function cachedRequest<
    T = unknown,
    R = AxiosResponse<T>,
    D = unknown,
  >(config: AxiosRequestConfig<D>): Promise<R> {
    const reqConfig: AxiosRequestConfig<D> = { ...(config || {}) };

    const method = (reqConfig.method || instance.defaults.method || "get").toLowerCase();
    const url = reqConfig.url || "";
    const skipCache = readSkipCacheHeader(reqConfig.headers);

    if (
      typeof window !== "undefined" &&
      method === "get" &&
      !skipCache &&
      !reqConfig.signal &&
      (!reqConfig.responseType || reqConfig.responseType === "json")
    ) {
      const ttlMs = getCacheTtlMs(url);
      if (ttlMs > 0) {
        const base = String(reqConfig.baseURL ?? instance.defaults.baseURL ?? "");
        const key = buildCacheKey(base, url, reqConfig.params);

        const cached = getFreshEntry(key);
        if (cached) {
          return {
            data: cloneData(cached.data),
            status: cached.status,
            statusText: cached.statusText,
            headers: cached.headers,
            config: reqConfig as InternalAxiosRequestConfig<D>,
          } as unknown as R;
        }

        const existingInflight = inflightRequests.get(key);
        if (existingInflight) {
          const sharedRes = await existingInflight;
          return {
            ...sharedRes,
            data: cloneData(sharedRes.data),
            config: reqConfig as InternalAxiosRequestConfig<D>,
          } as unknown as R;
        }

        const promise = (rawRequest(reqConfig) as Promise<AxiosResponse>)
          .then((res) => {
            if (res.status >= 200 && res.status < 300) {
              setCacheEntry(key, res, ttlMs);
            }
            return res;
          })
          .finally(() => {
            inflightRequests.delete(key);
          });

        inflightRequests.set(key, promise);
        const res = await promise;
        return {
          ...res,
          data: cloneData(res.data),
        } as unknown as R;
      }
    }

    const result = (await rawRequest(reqConfig)) as AxiosResponse;

    if (method !== "get" && method !== "head" && method !== "options") {
      invalidateCacheForMutation(url);
    }

    return result as unknown as R;
  }) as AxiosInstance["request"];
}
