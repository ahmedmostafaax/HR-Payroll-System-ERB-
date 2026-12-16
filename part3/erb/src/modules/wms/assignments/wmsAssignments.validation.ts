import Joi from "joi";
import { ALL_WMS_PERMISSIONS } from "../wmsPermissions";

export const createWmsAssignmentSchema = Joi.object({
  user_id: Joi.number().integer().positive().required(),
  warehouse_id: Joi.number().integer().positive().allow(null).optional(),
  all_warehouses: Joi.boolean().optional(),
  wms_role: Joi.string().valid("WAREHOUSE_MANAGER").default("WAREHOUSE_MANAGER"),
  permissions_json: Joi.array()
    .items(Joi.string().valid(...ALL_WMS_PERMISSIONS))
    .optional(),
  notes: Joi.string().trim().max(1000).allow("", null).optional(),
  is_active: Joi.boolean().optional(),
});

export const updateWmsAssignmentSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  warehouse_id: Joi.number().integer().positive().allow(null).optional(),
  all_warehouses: Joi.boolean().optional(),
  permissions_json: Joi.array()
    .items(Joi.string().valid(...ALL_WMS_PERMISSIONS))
    .optional(),
  notes: Joi.string().trim().max(1000).allow("", null).optional(),
  is_active: Joi.boolean().optional(),
});

export const wmsAssignmentIdParamSchema = Joi.object({
  id: Joi.number().integer().positive().required(),
});
