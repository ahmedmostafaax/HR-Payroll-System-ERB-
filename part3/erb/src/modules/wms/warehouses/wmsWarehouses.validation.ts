import Joi from "joi";

export const createWarehouseSchema = Joi.object({
  code: Joi.string().trim().min(1).max(30).required(),
  name: Joi.string().trim().min(1).max(200).required(),
  name_en: Joi.string().trim().max(200).allow("", null).optional(),
  warehouse_type: Joi.string().valid("main", "branch", "transit", "quarantine").default("main"),
  company_id: Joi.number().integer().positive().allow(null).optional(),
  work_location_id: Joi.number().integer().positive().allow(null).optional(),
  manager_employee_id: Joi.number().integer().positive().allow(null).optional(),
  address: Joi.string().trim().max(1000).allow("", null).optional(),
  phone: Joi.string().trim().max(50).allow("", null).optional(),
  allow_negative_stock: Joi.boolean().allow(null).optional(),
  is_active: Joi.boolean().optional(),
});

export const updateWarehouseSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  code: Joi.string().trim().min(1).max(30).optional(),
  name: Joi.string().trim().min(1).max(200).optional(),
  name_en: Joi.string().trim().max(200).allow("", null).optional(),
  warehouse_type: Joi.string().valid("main", "branch", "transit", "quarantine").optional(),
  company_id: Joi.number().integer().positive().allow(null).optional(),
  work_location_id: Joi.number().integer().positive().allow(null).optional(),
  manager_employee_id: Joi.number().integer().positive().allow(null).optional(),
  address: Joi.string().trim().max(1000).allow("", null).optional(),
  phone: Joi.string().trim().max(50).allow("", null).optional(),
  allow_negative_stock: Joi.boolean().allow(null).optional(),
  is_active: Joi.boolean().optional(),
});

export const warehouseIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
