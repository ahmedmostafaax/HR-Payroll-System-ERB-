import Joi from "joi";

export const updateWmsSettingsSchema = Joi.object({
  company_id: Joi.number().integer().positive().allow(null).optional(),
  default_costing_method: Joi.string().valid("weighted_average", "fifo").optional(),
  allow_negative_stock: Joi.boolean().optional(),
  require_issue_approval: Joi.boolean().optional(),
  require_adjustment_approval: Joi.boolean().optional(),
  two_step_transfer: Joi.boolean().optional(),
  grn_accounting_mode: Joi.string().valid("grni", "ap").optional(),
  auto_post_gl: Joi.boolean().optional(),
  inventory_account_code: Joi.string().trim().max(20).optional(),
  grni_account_code: Joi.string().trim().max(20).optional(),
  ap_account_code: Joi.string().trim().max(20).optional(),
  cogs_account_code: Joi.string().trim().max(20).optional(),
  adjustment_loss_account_code: Joi.string().trim().max(20).optional(),
  adjustment_gain_account_code: Joi.string().trim().max(20).optional(),
  in_transit_account_code: Joi.string().trim().max(20).optional(),
  opening_balance_equity_code: Joi.string().trim().max(20).optional(),
});
