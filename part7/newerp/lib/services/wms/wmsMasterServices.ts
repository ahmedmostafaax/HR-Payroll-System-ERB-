import api from "@/lib/api";
import { createCrudService } from "../createCrudService";
import { normalizeServiceError, unwrapResponseData } from "../serviceUtils";
import type {
  WmsDashboardSummary,
  WmsPostingAccount,
  WmsProduct,
  WmsProductCategory,
  WmsSettings,
  WmsSupplier,
  WmsUnit,
  WmsUnitConversion,
  WmsWarehouse,
  WmsWarehouseAssignment,
  WmsWarehouseLocation,
} from "./wmsTypes";
import type { WmsPermissionCatalogItem } from "@/lib/wmsAuthStore";

export const wmsWarehouseService = createCrudService<WmsWarehouse>("/wms/warehouses");
export const wmsLocationService = createCrudService<WmsWarehouseLocation>("/wms/locations");
export const wmsCategoryService = createCrudService<WmsProductCategory>("/wms/categories");
export const wmsUnitService = createCrudService<WmsUnit>("/wms/units");
export const wmsUnitConversionService = createCrudService<WmsUnitConversion>("/wms/units/conversions");
export const wmsSupplierService = createCrudService<WmsSupplier>("/wms/suppliers");
export const wmsAssignmentService = {
  ...createCrudService<WmsWarehouseAssignment>("/wms/assignments"),
  getPresets: async () => {
    try {
      const r = await api.get("/wms/assignments/presets");
      return unwrapResponseData<{
        roleProfile: { key: string; labelAr: string; labelEn: string };
        defaultPermissions: string[];
        permissionCatalog: WmsPermissionCatalogItem[];
      }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب صلاحيات مدير المخزن");
    }
  },
};

export const wmsProductService = {
  ...createCrudService<WmsProduct>("/wms/products"),
  getAllPaged: async (params: Record<string, unknown> = {}) => {
    const first = await createCrudService<WmsProduct>("/wms/products").getAll({
      ...params,
      page: 1,
      limit: 1000,
    });
    const rows = [...(first.data || [])];
    const totalPages = first.meta?.pagination?.totalPages ?? 1;
    if (totalPages > 1) {
      const rest = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) =>
          createCrudService<WmsProduct>("/wms/products").getAll({
            ...params,
            page: i + 2,
            limit: 1000,
          })
        )
      );
      for (const r of rest) {
        rows.push(...(r.data || []));
      }
    }
    return rows;
  },
  nextSku: async () => {
    try {
      const r = await api.get("/wms/products/next-sku");
      return unwrapResponseData<{ sku: string }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر توليد رمز SKU تلقائي");
    }
  },
  uploadImage: async (imageData: string) => {
    try {
      const r = await api.post("/wms/products/upload-image", { image_data: imageData });
      return unwrapResponseData<{ image_url: string }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل رفع صورة المنتج");
    }
  },
};

export const wmsSettingsService = {
  get: async (params?: Record<string, unknown>) => {
    try {
      const r = await api.get("/wms/settings", { params });
      return unwrapResponseData<{
        settings: WmsSettings;
        postingAccounts: WmsPostingAccount[];
      }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر تحميل إعدادات المخازن");
    }
  },
  update: async (payload: Partial<WmsSettings>) => {
    try {
      const r = await api.patch("/wms/settings", payload);
      return unwrapResponseData<WmsSettings>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تحديث إعدادات المخازن");
    }
  },
};

export const wmsDashboardService = {
  getSummary: async (params?: Record<string, unknown>) => {
    try {
      const r = await api.get("/wms/dashboard", { params });
      return unwrapResponseData<WmsDashboardSummary>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر تحميل إحصائيات لوحة المخازن");
    }
  },
};
