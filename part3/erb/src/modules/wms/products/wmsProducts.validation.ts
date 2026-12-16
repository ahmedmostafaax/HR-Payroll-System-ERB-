import Joi from "joi";

export const createProductSchema = Joi.object({
  company_id: Joi.number().integer().positive().allow(null).optional(),
  sku: Joi.string().trim().max(60).allow("", null).optional(),
  barcode: Joi.string().trim().max(100).allow("", null).optional(),
  name: Joi.string().trim().min(1).max(255).required(),
  name_en: Joi.string().trim().max(255).allow("", null).optional(),
  description: Joi.string().trim().max(2000).allow("", null).optional(),
  category_id: Joi.number().integer().positive().allow(null).optional(),
  base_unit_id: Joi.number().integer().positive().required(),
  product_type: Joi.string().valid("storable", "consumable").default("storable"),
  track_inventory: Joi.boolean().optional(),
  costing_method: Joi.string().valid("weighted_average", "fifo").default("weighted_average"),
  standard_cost: Joi.number().min(0).default(0),
  selling_price: Joi.number().min(0).default(0),
  reorder_point: Joi.number().min(0).default(0),
  reorder_qty: Joi.number().min(0).default(0),
  min_stock_qty: Joi.number().min(0).default(0),
  max_stock_qty: Joi.number().min(0).allow(null).optional(),
  image_url: Joi.string().trim().max(1000).allow("", null).optional(),
  is_active: Joi.boolean().optional(),
});

export const updateProductSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  company_id: Joi.number().integer().positive().allow(null).optional(),
  sku: Joi.string().trim().min(1).max(60).optional(),
  barcode: Joi.string().trim().max(100).allow("", null).optional(),
  name: Joi.string().trim().min(1).max(255).optional(),
  name_en: Joi.string().trim().max(255).allow("", null).optional(),
  description: Joi.string().trim().max(2000).allow("", null).optional(),
  category_id: Joi.number().integer().positive().allow(null).optional(),
  base_unit_id: Joi.number().integer().positive().optional(),
  product_type: Joi.string().valid("storable", "consumable").optional(),
  track_inventory: Joi.boolean().optional(),
  costing_method: Joi.string().valid("weighted_average", "fifo").optional(),
  standard_cost: Joi.number().min(0).optional(),
  selling_price: Joi.number().min(0).optional(),
  reorder_point: Joi.number().min(0).optional(),
  reorder_qty: Joi.number().min(0).optional(),
  min_stock_qty: Joi.number().min(0).optional(),
  max_stock_qty: Joi.number().min(0).allow(null).optional(),
  image_url: Joi.string().trim().max(1000).allow("", null).optional(),
  is_active: Joi.boolean().optional(),
});

export const productIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});

export const uploadProductImageSchema = Joi.object({
  image_data: Joi.string()
    .trim()
    .pattern(/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i)
    .required()
    .messages({
      "string.pattern.base": "صيغة الصورة غير مدعومة (مسموح PNG / JPG / WEBP فقط بصيغة base64)",
      "any.required": "بيانات الصورة مطلوبة",
    }),
  filename: Joi.string().trim().max(255).allow("", null).optional(),
});
