import api from "@/lib/api";
import { createCrudService } from "../createCrudService";
import { normalizeServiceError, unwrapResponseData } from "../serviceUtils";
import type {
  WmsPhysicalCount,
  WmsStockAdjustment,
  WmsStockIssue,
  WmsStockReturn,
  WmsStockTransfer,
} from "./wmsTypes";

export const wmsIssueService = {
  ...createCrudService<WmsStockIssue>("/wms/issues"),
  submit: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/issues/${id}/submit`);
      return unwrapResponseData<WmsStockIssue>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تقديم إذن الصرف للاعتماد");
    }
  },
  approve: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/issues/${id}/approve`);
      return unwrapResponseData<WmsStockIssue>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل اعتماد إذن الصرف");
    }
  },
  reject: async (id: number | string, rejection_reason?: string) => {
    try {
      const r = await api.post(
        `/wms/issues/${id}/reject`,
        rejection_reason ? { rejection_reason } : {}
      );
      return unwrapResponseData<WmsStockIssue>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل رفض إذن الصرف");
    }
  },
  confirm: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/issues/${id}/confirm`);
      return unwrapResponseData<WmsStockIssue>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تأكيد إذن الصرف");
    }
  },
  reverse: async (id: number | string, reversal_reason: string) => {
    try {
      const r = await api.post(`/wms/issues/${id}/reverse`, { reversal_reason });
      return unwrapResponseData<WmsStockIssue>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل عكس إذن الصرف");
    }
  },
};

export const wmsTransferService = {
  ...createCrudService<WmsStockTransfer>("/wms/transfers"),
  cancel: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/transfers/${id}/cancel`);
      return unwrapResponseData<WmsStockTransfer>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل إلغاء التحويل");
    }
  },
  dispatch: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/transfers/${id}/dispatch`);
      return unwrapResponseData<WmsStockTransfer>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل إرسال التحويل");
    }
  },
  receive: async (
    id: number | string,
    payload?: {
      receipt_date?: string;
      items?: Array<{
        transfer_item_id: number;
        received_input_qty: number;
        damaged_input_qty?: number;
        destination_location_id?: number | null;
      }>;
    }
  ) => {
    try {
      const r = await api.post(`/wms/transfers/${id}/receive`, payload || {});
      return unwrapResponseData<WmsStockTransfer>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل استلام التحويل");
    }
  },
  reverse: async (id: number | string, reversal_reason: string) => {
    try {
      const r = await api.post(`/wms/transfers/${id}/reverse`, { reversal_reason });
      return unwrapResponseData<WmsStockTransfer>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل عكس التحويل");
    }
  },
};

export const wmsPhysicalCountService = {
  ...createCrudService<WmsPhysicalCount>("/wms/physical-counts"),
  complete: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/physical-counts/${id}/complete`);
      return unwrapResponseData<WmsPhysicalCount>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل إتمام الجرد");
    }
  },
  generateAdjustment: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/physical-counts/${id}/generate-adjustment`);
      return unwrapResponseData<{ count: WmsPhysicalCount; adjustment: WmsStockAdjustment }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل توليد تسوية الفروقات");
    }
  },
};

export const wmsAdjustmentService = {
  ...createCrudService<WmsStockAdjustment>("/wms/adjustments"),
  submit: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/adjustments/${id}/submit`);
      return unwrapResponseData<WmsStockAdjustment>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تقديم التسوية للاعتماد");
    }
  },
  reject: async (id: number | string, rejection_reason?: string) => {
    try {
      const r = await api.post(
        `/wms/adjustments/${id}/reject`,
        rejection_reason ? { rejection_reason } : {}
      );
      return unwrapResponseData<WmsStockAdjustment>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل رفض التسوية");
    }
  },
  approve: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/adjustments/${id}/approve`);
      return unwrapResponseData<WmsStockAdjustment>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل اعتماد التسوية");
    }
  },
  confirm: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/adjustments/${id}/confirm`);
      return unwrapResponseData<WmsStockAdjustment>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تأكيد التسوية");
    }
  },
  reverse: async (id: number | string, reversal_reason: string) => {
    try {
      const r = await api.post(`/wms/adjustments/${id}/reverse`, { reversal_reason });
      return unwrapResponseData<WmsStockAdjustment>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل عكس التسوية");
    }
  },
};

export const wmsReturnService = {
  ...createCrudService<WmsStockReturn>("/wms/returns"),
  confirm: async (id: number | string) => {
    try {
      const r = await api.post(`/wms/returns/${id}/confirm`);
      return unwrapResponseData<WmsStockReturn>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل تأكيد المرتجع");
    }
  },
  reverse: async (id: number | string, reversal_reason: string) => {
    try {
      const r = await api.post(`/wms/returns/${id}/reverse`, { reversal_reason });
      return unwrapResponseData<WmsStockReturn>(r.data);
    } catch (error) {
      normalizeServiceError(error, "فشل عكس المرتجع");
    }
  },
};

export const wmsReportsService = {
  getValuation: async (params: Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/reports/valuation", { params });
      return unwrapResponseData<{
        rows: Array<{
          id: number;
          product_id: number;
          sku: string;
          product_name: string;
          unit_code: string;
          warehouse_id: number;
          warehouse_name: string;
          location_name: string;
          quantity: number;
          unit_cost: number;
          total_value: number;
        }>;
        summary: { totalQty: number; totalValuation: number; distinctProducts: number };
      }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب تقرير التقييم المخزني");
    }
  },
  getMovements: async (params: Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/reports/movements", { params });
      return unwrapResponseData<{
        rows: Array<{
          id: number;
          movement_number: string;
          posting_date: string;
          product_id: number;
          sku: string;
          product_name: string;
          movement_type: string;
          warehouse_name: string;
          location_name: string;
          inbound_qty: number;
          outbound_qty: number;
          unit_cost: number;
          total_cost: number;
          reference_type: string;
          reference_id: number;
          user_name: string;
        }>;
        summary: { totalInbound: number; totalOutbound: number };
      }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب تقرير حركات المخزون");
    }
  },
  getLowStock: async (params: Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/reports/low-stock", { params });
      return unwrapResponseData<{
        rows: Array<{
          id: string;
          product_id: number;
          sku: string;
          product_name: string;
          unit_code: string;
          warehouse_id: number;
          warehouse_name: string;
          current_qty: number;
          reorder_point: number;
          suggested_reorder_qty: number;
          is_zero_stock: boolean;
        }>;
        summary: { lowStockCount: number; zeroStockCount: number };
      }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب تقرير النواقص والرصيد المنخفض");
    }
  },
  getWarehousePerformance: async (params: Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/reports/warehouse-performance", { params });
      return unwrapResponseData<{
        rows: Array<{
          id: number;
          warehouse_id: number;
          warehouse_code: string;
          warehouse_name: string;
          incoming_qty: number;
          outgoing_qty: number;
          transfers_count: number;
          adjustments_count: number;
          current_valuation: number;
        }>;
      }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب تقرير أداء المخازن");
    }
  },
  getRevaluations: async (params: Record<string, unknown> = {}) => {
    try {
      const r = await api.get("/wms/reports/revaluations", { params });
      return unwrapResponseData<{
        rows: Array<{
          id: number;
          revaluation_number: string;
          product_id: number;
          sku: string;
          product_name: string;
          warehouse_name: string;
          previous_unit_cost: number;
          new_unit_cost: number;
          quantity_affected: number;
          value_difference: number;
          user_name: string;
          effective_date: string;
          reason: string;
          journal_entry_id?: number | null;
          journal_posting_number: string;
        }>;
      }>(r.data);
    } catch (error) {
      normalizeServiceError(error, "تعذر جلب تقرير إعادة التقييم اليدوي");
    }
  },
};
