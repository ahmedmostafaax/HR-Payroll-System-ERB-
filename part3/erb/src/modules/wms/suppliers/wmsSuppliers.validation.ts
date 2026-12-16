import Joi from "joi";

export const createSupplierSchema = Joi.object({
  company_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(30).required(),
  name: Joi.string().trim().min(1).max(255).required(),
  contact_person: Joi.string().trim().max(150).allow("", null).optional(),
  phone: Joi.string().trim().max(50).allow("", null).optional(),
  email: Joi.string().trim().email().max(150).allow("", null).optional(),
  address: Joi.string().trim().max(1000).allow("", null).optional(),
  tax_number: Joi.string().trim().max(100).allow("", null).optional(),
  commercial_register: Joi.string().trim().max(100).allow("", null).optional(),
  payment_terms_days: Joi.number().integer().min(0).max(3650).default(0),
  payable_account_id: Joi.number().integer().positive().allow(null).optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  is_active: Joi.boolean().optional(),
});

export const updateSupplierSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  company_id: Joi.number().integer().positive().allow(null).optional(),
  code: Joi.string().trim().min(1).max(30).optional(),
  name: Joi.string().trim().min(1).max(255).optional(),
  contact_person: Joi.string().trim().max(150).allow("", null).optional(),
  phone: Joi.string().trim().max(50).allow("", null).optional(),
  email: Joi.string().trim().email().max(150).allow("", null).optional(),
  address: Joi.string().trim().max(1000).allow("", null).optional(),
  tax_number: Joi.string().trim().max(100).allow("", null).optional(),
  commercial_register: Joi.string().trim().max(100).allow("", null).optional(),
  payment_terms_days: Joi.number().integer().min(0).max(3650).optional(),
  payable_account_id: Joi.number().integer().positive().allow(null).optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  is_active: Joi.boolean().optional(),
});

export const supplierIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
