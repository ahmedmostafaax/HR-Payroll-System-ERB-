import Joi from "joi";

export const revalueStockSchema = Joi.object({
  warehouse_id: Joi.number().integer().positive().required(),
  product_id: Joi.number().integer().positive().required(),
  new_unit_cost: Joi.number().min(0).required(),
  effective_date: Joi.date().iso().required(),
  reason: Joi.string().trim().min(2).max(1000).required(),
});

export const productIdParamSchema = Joi.object({
  productId: Joi.number().integer().positive().required(),
});
