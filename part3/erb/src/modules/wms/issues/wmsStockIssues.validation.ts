import Joi from "joi";

const issueLineSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  location_id: Joi.number().integer().positive().allow(null).optional(),
  input_unit_id: Joi.number().integer().positive().required(),
  input_qty: Joi.number().positive().required(),
  notes: Joi.string().trim().max(500).allow("", null).optional(),
});

export const createStockIssueSchema = Joi.object({
  warehouse_id: Joi.number().integer().positive().required(),
  issue_date: Joi.date().iso().required(),
  issue_purpose: Joi.string()
    .valid("internal_consumption", "department_issuance", "employee_issuance", "scrap_damage")
    .default("internal_consumption"),
  employee_id: Joi.number().integer().positive().allow(null).optional(),
  department_id: Joi.number().integer().positive().allow(null).optional(),
  project_ref: Joi.string().trim().max(120).allow("", null).optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(issueLineSchema).min(1).required(),
});

export const updateStockIssueSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  warehouse_id: Joi.number().integer().positive().optional(),
  issue_date: Joi.date().iso().optional(),
  issue_purpose: Joi.string()
    .valid("internal_consumption", "department_issuance", "employee_issuance", "scrap_damage")
    .optional(),
  employee_id: Joi.number().integer().positive().allow(null).optional(),
  department_id: Joi.number().integer().positive().allow(null).optional(),
  project_ref: Joi.string().trim().max(120).allow("", null).optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(issueLineSchema).min(1).optional(),
});

export const reverseStockIssueSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  reversal_reason: Joi.string().trim().min(2).max(1000).required(),
});

export const rejectStockIssueSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  rejection_reason: Joi.string().trim().min(2).max(1000).allow("", null).optional(),
});

export const stockIssueIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
