import { z } from "zod";
import { amountField, dateField, idField } from "./common.schema";

export const employeeDeductionSchema = z.object({
  employee_id: idField,
  reason: z.string().min(1, "سبب الخصم مطلوب"),
  amount: amountField,
  deduction_date: dateField,
  payment_month: z.coerce.number().min(1).max(12).optional(),
  payment_year: z.coerce.number().min(2000).max(2100).optional(),
});

export type EmployeeDeductionFormData = z.infer<typeof employeeDeductionSchema>;
