import { z } from "zod";

const optionalPositiveInt = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().int().positive().nullable().optional()
);

const numericNonNegative = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? 0 : Number(v)),
  z.number().min(0, "يجب أن تكون القيمة موجبة أو صفر")
);

export const wmsWarehouseSchema = z.object({
  code: z.string().trim().min(1, "كود المخزن مطلوب").max(30),
  name: z.string().trim().min(1, "اسم المخزن مطلوب").max(200),
  name_en: z.string().trim().max(200).optional().nullable(),
  warehouse_type: z.enum(["main", "branch", "transit", "quarantine"]).default("main"),
  company_id: optionalPositiveInt,
  work_location_id: optionalPositiveInt,
  manager_employee_id: optionalPositiveInt,
  address: z.string().max(1000).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  allow_negative_stock: z
    .preprocess((v) => (v === "" ? null : v), z.boolean().nullable().optional()),
  is_active: z.boolean().optional(),
});

export const wmsLocationSchema = z.object({
  warehouse_id: optionalPositiveInt,
  parent_location_id: optionalPositiveInt,
  code: z.string().trim().min(1, "كود الموقع مطلوب").max(50),
  name: z.string().trim().min(1, "اسم الموقع مطلوب").max(200),
  name_en: z.string().trim().max(200).optional().nullable(),
  location_type: z
    .enum(["receiving", "storage", "picking", "staging", "quarantine", "damaged"])
    .default("storage"),
  is_default: z.boolean().optional(),
  is_pickable: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export const wmsCategorySchema = z.object({
  company_id: optionalPositiveInt,
  parent_id: optionalPositiveInt,
  code: z.string().trim().min(1, "كود التصنيف مطلوب").max(30),
  name: z.string().trim().min(1, "اسم التصنيف مطلوب").max(200),
  name_en: z.string().trim().max(200).optional().nullable(),
  inventory_account_id: optionalPositiveInt,
  cogs_account_id: optionalPositiveInt,
  adjustment_account_id: optionalPositiveInt,
  is_active: z.boolean().optional(),
});

export const wmsUnitSchema = z.object({
  code: z.string().trim().min(1, "رمز الوحدة مطلوب").max(20),
  name: z.string().trim().min(1, "اسم الوحدة مطلوب").max(100),
  name_en: z.string().trim().max(100).optional().nullable(),
  decimal_precision: z.coerce.number().int().min(0).max(4).default(2),
  is_active: z.boolean().optional(),
});

export const wmsUnitConversionSchema = z.object({
  product_id: optionalPositiveInt,
  from_unit_id: z.coerce.number().int().positive("اختر الوحدة المصدر"),
  to_unit_id: z.coerce.number().int().positive("اختر الوحدة الهدف"),
  conversion_factor: z.coerce.number().positive("معامل التحويل يجب أن يكون أكبر من صفر"),
  is_active: z.boolean().optional(),
});

export const wmsProductSchema = z.object({
  company_id: optionalPositiveInt,
  sku: z.string().trim().max(60).optional().nullable(),
  barcode: z.string().trim().max(100).optional().nullable(),
  name: z.string().trim().min(1, "اسم المنتج مطلوب").max(255),
  name_en: z.string().trim().max(255).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  category_id: optionalPositiveInt,
  base_unit_id: z.coerce.number().int().positive("الوحدة الأساسية مطلوبة"),
  product_type: z.enum(["storable", "consumable"]).default("storable"),
  track_inventory: z.boolean().optional(),
  costing_method: z.enum(["weighted_average", "fifo"]).default("weighted_average"),
  standard_cost: numericNonNegative,
  selling_price: numericNonNegative,
  reorder_point: numericNonNegative,
  reorder_qty: numericNonNegative,
  min_stock_qty: numericNonNegative,
  max_stock_qty: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().min(0).nullable().optional()
  ),
  image_url: z.string().max(1000).optional().nullable(),
  is_active: z.boolean().optional(),
});

export const wmsSupplierSchema = z.object({
  company_id: optionalPositiveInt,
  code: z.string().trim().min(1, "كود المورد مطلوب").max(30),
  name: z.string().trim().min(1, "اسم المورد مطلوب").max(255),
  contact_person: z.string().trim().max(150).optional().nullable(),
  phone: z.string().trim().max(50).optional().nullable(),
  email: z.preprocess(
    (v) => (v === "" ? null : v),
    z.string().email("بريد إلكتروني غير صالح").max(150).nullable().optional()
  ),
  address: z.string().max(1000).optional().nullable(),
  tax_number: z.string().max(100).optional().nullable(),
  commercial_register: z.string().max(100).optional().nullable(),
  payment_terms_days: z.coerce.number().int().min(0).max(3650).default(0),
  payable_account_id: optionalPositiveInt,
  notes: z.string().max(2000).optional().nullable(),
  is_active: z.boolean().optional(),
});
