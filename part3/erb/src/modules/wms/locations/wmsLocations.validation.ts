import Joi from "joi";

export const createLocationSchema = Joi.object({
  warehouseId: Joi.number().integer().positive().optional(),
  warehouse_id: Joi.number().integer().positive().optional(),
  parent_location_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(50).required(),
  name: Joi.string().trim().min(1).max(200).required(),
  name_en: Joi.string().trim().max(200).allow("", null).optional(),
  location_type: Joi.string()
    .valid("receiving", "storage", "picking", "staging", "quarantine", "damaged")
    .default("storage"),
  is_default: Joi.boolean().optional(),
  is_pickable: Joi.boolean().optional(),
  is_active: Joi.boolean().optional(),
});

export const updateLocationSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  parent_location_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(50).optional(),
  name: Joi.string().trim().min(1).max(200).optional(),
  name_en: Joi.string().trim().max(200).allow("", null).optional(),
  location_type: Joi.string()
    .valid("receiving", "storage", "picking", "staging", "quarantine", "damaged")
    .optional(),
  is_default: Joi.boolean().optional(),
  is_pickable: Joi.boolean().optional(),
  is_active: Joi.boolean().optional(),
});

export const locationIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
