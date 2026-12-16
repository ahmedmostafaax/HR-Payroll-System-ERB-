import Joi from "joi";

const adjustmentLineSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  location_id: Joi.number().integer().positive().allow(null).optional(),
  input_unit_id: Joi.number().integer().positive().required(),
  direction: Joi.string().valid("in", "out").required(),
  input_qty: Joi.number().positive().required(),
  unit_cost: Joi.number().min(0).optional(),
  notes: Joi.string().trim().max(500).allow("", null).optional(),
});

export const createStockAdjustmentSchema = Joi.object({
  warehouse_id: Joi.number().integer().positive().required(),
  adjustment_date: Joi.date().iso().required(),
  adjustment_type: Joi.string()
    .valid("physical_count", "positive", "negative", "damage", "shrinkage", "opening_balance")
    .default("positive"),
  reason: Joi.string().trim().min(2).max(1000).required(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(adjustmentLineSchema).min(1).required(),
});

export const updateStockAdjustmentSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  warehouse_id: Joi.number().integer().positive().optional(),
  adjustment_date: Joi.date().iso().optional(),
  adjustment_type: Joi.string()
    .valid("physical_count", "positive", "negative", "damage", "shrinkage", "opening_balance")
    .optional(),
  reason: Joi.string().trim().min(2).max(1000).optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(adjustmentLineSchema).min(1).optional(),
});

export const reverseStockAdjustmentSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  reversal_reason: Joi.string().trim().min(2).max(1000).required(),
});

export const rejectStockAdjustmentSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  rejection_reason: Joi.string().trim().min(2).max(1000).allow("", null).optional(),
});

export const adjustmentIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

const countLineSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  location_id: Joi.number().integer().positive().allow(null).optional(),
  counted_qty: Joi.number().min(0).required(),
  notes: Joi.string().trim().max(500).allow("", null).optional(),
});

export const createPhysicalCountSchema = Joi.object({
  warehouse_id: Joi.number().integer().positive().required(),
  count_date: Joi.date().iso().required(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(countLineSchema).min(1).required(),
});

export const updatePhysicalCountSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  count_date: Joi.date().iso().optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(countLineSchema).min(1).optional(),
});

export const physicalCountIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
