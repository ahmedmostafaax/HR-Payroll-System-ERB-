import Joi from "joi";

export const createUnitSchema = Joi.object({
  company_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(20).required(),
  name: Joi.string().trim().min(1).max(100).required(),
  name_en: Joi.string().trim().max(100).allow("", null).optional(),
  decimal_precision: Joi.number().integer().min(0).max(4).default(2),
  is_active: Joi.boolean().optional(),
});

export const updateUnitSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  company_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(20).optional(),
  name: Joi.string().trim().min(1).max(100).optional(),
  name_en: Joi.string().trim().max(100).allow("", null).optional(),
  decimal_precision: Joi.number().integer().min(0).max(4).optional(),
  is_active: Joi.boolean().optional(),
});

export const createConversionSchema = Joi.object({
  product_id: Joi.number().integer().positive().allow(null).optional(),
  from_unit_id: Joi.number().integer().positive().required(),
  to_unit_id: Joi.number().integer().positive().required(),
  conversion_factor: Joi.number().positive().required(),
  is_active: Joi.boolean().optional(),
});

export const updateConversionSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  conversion_factor: Joi.number().positive().optional(),
  is_active: Joi.boolean().optional(),
});

export const unitIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
