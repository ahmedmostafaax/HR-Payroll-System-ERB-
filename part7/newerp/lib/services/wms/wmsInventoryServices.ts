import api from "@/lib/api";
import { createCrudService } from "../createCrudService";
import { normalizeServiceError, unwrapResponseData } from "../serviceUtils";
import type { ListParams, ListResponse } from "../types";
import type {
  WmsCostRevaluation,
  WmsGoodsReceipt,
  WmsProductStockDetails,
  WmsStockBalance,
  WmsStockMovement,
} from "./wmsTypes";

export const wmsStockService = {
  listBalances: async (params: ListParams & Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/stock/balances", { params });
      return r.data as ListResponse<WmsStockBalance>;
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب أرصدة المخزون");
    }
  },

  getProductStockDetails: async (productId: number | string) => {
    try {
      const r = await api.get(`/wms/stock/products/${productId}`);
      return unwrapResponseData<WmsProductStockDetails>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب تفاصيل مخزون المنتج");
    }
  },

  listMovements: async (params: ListParams & Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/stock/movements", { params });
      return r.data as ListResponse<WmsStockMovement>;
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب سجل حركات المخزون");
    }
  },

  listRevaluations: async (params: Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/stock/revaluations", { params });
      return unwrapResponseData<WmsCostRevaluation[]>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب سجل إعادة التقييم");
    }
  },

  revalue: async (payload: {
    warehouse_id: number;
    product_id: number;
    new_unit_cost: number;
    effective_date: string;
    reason: string;
  }) => {
    try {
      const r = await api.post("/wms/stock/revalue", payload);
      return unwrapResponseData<WmsCostRevaluation>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تنفيذ إعادة تقييم المخزون");
    }
  },
};

export const wmsReceiptService = {
  ...createCrudService<WmsGoodsReceipt>("/wms/receipts"),
  confirm: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/receipts/${id}/confirm`);
      return unwrapResponseData<WmsGoodsReceipt>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تأكيد إذن الاستلام");
    }
  },
  reverse: async (id: number | string, reversal_reason: string) => {
    try {
      const r = await api.post(`/wms/receipts/${id}/reverse`, { reversal_reason });
      return unwrapResponseData<WmsGoodsReceipt>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل عكس إذن الاستلام");
    }
  },
};
