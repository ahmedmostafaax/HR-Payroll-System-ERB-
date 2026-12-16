import Joi from "joi";

const transferLineSchema = Joi.object({
  product_id: Joi.number().integer().positive().required(),
  source_location_id: Joi.number().integer().positive().allow(null).optional(),
  destination_location_id: Joi.number().integer().positive().allow(null).optional(),
  input_unit_id: Joi.number().integer().positive().required(),
  requested_input_qty: Joi.number().positive().required(),
  notes: Joi.string().trim().max(500).allow("", null).optional(),
});

export const createStockTransferSchema = Joi.object({
  source_warehouse_id: Joi.number().integer().positive().required(),
  destination_warehouse_id: Joi.number().integer().positive().required(),
  transfer_date: Joi.date().iso().required(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(transferLineSchema).min(1).required(),
});

export const updateStockTransferSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  source_warehouse_id: Joi.number().integer().positive().optional(),
  destination_warehouse_id: Joi.number().integer().positive().optional(),
  transfer_date: Joi.date().iso().optional(),
  notes: Joi.string().trim().max(2000).allow("", null).optional(),
  items: Joi.array().items(transferLineSchema).min(1).optional(),
});

export const receiveStockTransferSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  receipt_date: Joi.date().iso().optional(),
  items: Joi.array()
    .items(
      Joi.object({
        transfer_item_id: Joi.number().integer().positive().required(),
        received_input_qty: Joi.number().min(0).required(),
        damaged_input_qty: Joi.number().min(0).default(0),
        destination_location_id: Joi.number().integer().positive().allow(null).optional(),
        notes: Joi.string().trim().max(500).allow("", null).optional(),
      })
    )
    .min(1)
    .optional(),
});

export const reverseStockTransferSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  reversal_reason: Joi.string().trim().min(2).max(1000).required(),
});

export const stockTransferIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
