import Joi from "joi";

export const createCategorySchema = Joi.object({
  company_id: Joi.number().integer().positive().allow(null).optional(),
  parent_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(30).required(),
  name: Joi.string().trim().min(1).max(200).required(),
  name_en: Joi.string().trim().max(200).allow("", null).optional(),
  inventory_account_id: Joi.number().integer().positive().allow(null).optional(),
  cogs_account_id: Joi.number().integer().positive().allow(null).optional(),
  adjustment_account_id: Joi.number().integer().positive().allow(null).optional(),
  is_active: Joi.boolean().optional(),
});

export const updateCategorySchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  company_id: Joi.number().integer().positive().allow(null).optional(),
  parent_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(30).optional(),
  name: Joi.string().trim().min(1).max(200).optional(),
  name_en: Joi.string().trim().max(200).allow("", null).optional(),
  inventory_account_id: Joi.number().integer().positive().allow(null).optional(),
  cogs_account_id: Joi.number().integer().positive().allow(null).optional(),
  adjustment_account_id: Joi.number().integer().positive().allow(null).optional(),
  is_active: Joi.boolean().optional(),
});

export const categoryIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
