import Joi from "joi";

class EmployeeDeductionsValidation {
  createDeduction = Joi.object({
    employee_id: Joi.number().required(),
    reason: Joi.string().required(),
    amount: Joi.number().min(0).precision(2).required(),
    deduction_date: Joi.date().iso().required(),
    payment_month: Joi.number().min(1).max(12).optional().allow(null, ""),
    payment_year: Joi.number().min(1900).optional().allow(null, ""),
  });

  updateDeduction = Joi.object({
    id: Joi.number().required(),
    employee_id: Joi.number().optional(),
    reason: Joi.string().optional(),
    amount: Joi.number().min(0).precision(2).optional(),
    deduction_date: Joi.date().iso().optional(),
    payment_month: Joi.number().min(1).max(12).optional().allow(null, ""),
    payment_year: Joi.number().min(1900).optional().allow(null, ""),
    approval_status: Joi.string().valid("pending", "approved", "rejected").optional(),
    rejection_reason: Joi.string().optional().allow(null, ""),
    is_deleted: Joi.boolean().optional(),
  });

  idParam = Joi.object({
    id: Joi.number().required(),
  });
}

export const employeeDeductionsValidation = new EmployeeDeductionsValidation();
