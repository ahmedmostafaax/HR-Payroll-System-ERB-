import Joi from "joi";

const returnLineSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  location_id: Joi.number().integer().positive().allow(null).optional(),
  source_grn_item_id: Joi.number().integer().positive().allow(null).optional(),
  source_issue_item_id: Joi.number().integer().positive().allow(null).optional(),
  input_unit_id: Joi.number().integer().positive().required(),
  input_qty: Joi.number().positive().required(),
  unit_cost: Joi.number().min(0).optional(),
  notes: Joi.string().trim().max(500).allow("", null).optional(),
});

export const createStockReturnSchema = Joi.object({
  return_type: Joi.string().valid("purchase_return", "issue_return").required(),
  warehouse_id: Joi.number().integer().positive().required(),
  supplier_id: Joi.number().integer().positive().allow(null).optional(),
  source_grn_id: Joi.number().integer().positive().allow(null).optional(),
  source_issue_id: Joi.number().integer().positive().allow(null).optional(),
  return_date: Joi.date().iso().required(),
  accounting_mode: Joi.string().valid("grni", "ap").default("grni"),
  reason: Joi.string().trim().max(1000).allow("", null).optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(returnLineSchema).min(1).required(),
});

export const updateStockReturnSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  warehouse_id: Joi.number().integer().positive().optional(),
  supplier_id: Joi.number().integer().positive().allow(null).optional(),
  source_grn_id: Joi.number().integer().positive().allow(null).optional(),
  source_issue_id: Joi.number().integer().positive().allow(null).optional(),
  return_date: Joi.date().iso().optional(),
  accounting_mode: Joi.string().valid("grni", "ap").optional(),
  reason: Joi.string().trim().max(1000).allow("", null).optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(returnLineSchema).min(1).optional(),
});

export const reverseStockReturnSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  reversal_reason: Joi.string().trim().min(2).max(1000).required(),
});

export const stockReturnIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
