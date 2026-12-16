import Joi from "joi";

class CompanyValidation {
  createCompany = Joi.object({
    name: Joi.string().min(2).max(255).required(),
    address: Joi.string().allow("", null).optional(),
    latitude: Joi.number().min(-90).max(90).allow(null).optional(),
    longitude: Joi.number().min(-180).max(180).allow(null).optional(),
    phone: Joi.string().allow("", null).optional(),
    email: Joi.string().email().allow("", null).optional(),
    commercial_register: Joi.string().allow("", null).optional(),
    tax_number: Joi.string().allow("", null).optional(),
    website: Joi.string().allow("", null).optional(),
    notes: Joi.string().allow("", null).optional(),
    geofence_radius_meters: Joi.number().min(10).max(100000).allow(null).optional(),
    isActive: Joi.boolean().optional(),
  });

  updateCompany = Joi.object({
    id: Joi.number().required(),
    name: Joi.string().min(2).max(255).optional(),
    address: Joi.string().allow("", null).optional(),
    latitude: Joi.number().min(-90).max(90).allow(null).optional(),
    longitude: Joi.number().min(-180).max(180).allow(null).optional(),
    phone: Joi.string().allow("", null).optional(),
    email: Joi.string().email().allow("", null).optional(),
    commercial_register: Joi.string().allow("", null).optional(),
    tax_number: Joi.string().allow("", null).optional(),
    website: Joi.string().allow("", null).optional(),
    notes: Joi.string().allow("", null).optional(),
    geofence_radius_meters: Joi.number().min(10).max(100000).allow(null).optional(),
    isActive: Joi.boolean().optional(),
  });

  idParam = Joi.object({
    id: Joi.number().required(),
  });
}

export const companyValidation = new CompanyValidation();
