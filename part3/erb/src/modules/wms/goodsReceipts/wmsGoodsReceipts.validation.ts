import Joi from "joi";

const grnLineSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  location_id: Joi.number().integer().positive().allow(null).optional(),
  input_unit_id: Joi.number().integer().positive().required(),
  input_qty: Joi.number().positive().required(),
  unit_cost: Joi.number().min(0).required(),
  notes: Joi.string().trim().max(500).allow("", null).optional(),
});

export const createGoodsReceiptSchema = Joi.object({
  warehouse_id: Joi.number().integer().positive().required(),
  supplier_id: Joi.number().integer().positive().allow(null).optional(),
  receipt_date: Joi.date().iso().required(),
  supplier_invoice_number: Joi.string().trim().max(100).allow("", null).optional(),
  purchase_order_ref: Joi.string().trim().max(100).allow("", null).optional(),
  accounting_mode: Joi.string().valid("grni", "ap").default("grni"),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(grnLineSchema).min(1).required(),
});

export const updateGoodsReceiptSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  warehouse_id: Joi.number().integer().positive().optional(),
  supplier_id: Joi.number().integer().positive().allow(null).optional(),
  receipt_date: Joi.date().iso().optional(),
  supplier_invoice_number: Joi.string().trim().max(100).allow("", null).optional(),
  purchase_order_ref: Joi.string().trim().max(100).allow("", null).optional(),
  accounting_mode: Joi.string().valid("grni", "ap").optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(grnLineSchema).min(1).optional(),
});

export const reverseGoodsReceiptSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  reversal_reason: Joi.string().trim().min(2).max(1000).required(),
});

export const goodsReceiptIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
