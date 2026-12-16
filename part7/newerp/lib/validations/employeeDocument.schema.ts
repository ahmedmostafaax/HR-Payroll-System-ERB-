import { z } from "zod";

export const employeeDocumentSchema = z.object({
  employee_id: z.coerce.number().min(1, "يرجى اختيار الموظف"),
  doc_name: z.string().min(1, "اسم المستند مطلوب"),
  file_path: z.string().min(1, "رابط أو مسار المستند مطلوب"),
});

export type EmployeeDocumentFormData = z.infer<typeof employeeDocumentSchema>;
