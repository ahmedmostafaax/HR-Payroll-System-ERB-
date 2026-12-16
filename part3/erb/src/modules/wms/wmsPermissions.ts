export type WmsPermission =
  | "read:wmsDashboard"
  | "read:warehouses"
  | "manage:warehouses"
  | "read:products"
  | "manage:products"
  | "read:suppliers"
  | "manage:suppliers"
  | "read:stock"
  | "manage:stockReceipts"
  | "manage:stockIssues"
  | "approve:stockIssues"
  | "manage:stockTransfers"
  | "manage:stockAdjustments"
  | "approve:stockAdjustments"
  | "manage:stockReturns"
  | "revalue:stockCost"
  | "reverse:wmsDocuments"
  | "read:wmsReports"
  | "manage:wmsSettings"
  | "manage:wmsAssignments";

export interface WmsPermissionCatalogItem {
  key: WmsPermission;
  labelAr: string;
  labelEn: string;
  sensitive: boolean;
}

export const WMS_ROLE_PROFILE = {
  key: "WAREHOUSE_MANAGER" as const,
  labelAr: "مدير مخزن",
  labelEn: "Warehouse Manager",
};

export const WMS_PERMISSION_CATALOG: WmsPermissionCatalogItem[] = [
  { key: "read:wmsDashboard", labelAr: "عرض لوحة تحكم المخازن", labelEn: "View WMS Dashboard", sensitive: false },
  { key: "read:warehouses", labelAr: "عرض المخازن ومواقع التخزين", labelEn: "View Warehouses & Locations", sensitive: false },
  { key: "manage:warehouses", labelAr: "إدارة المخازن ومواقع التخزين", labelEn: "Manage Warehouses & Locations", sensitive: false },
  { key: "read:products", labelAr: "عرض المنتجات والتصنيفات والوحدات", labelEn: "View Products, Categories & Units", sensitive: false },
  { key: "manage:products", labelAr: "إدارة المنتجات والتصنيفات والوحدات", labelEn: "Manage Products, Categories & Units", sensitive: false },
  { key: "read:suppliers", labelAr: "عرض الموردين", labelEn: "View Suppliers", sensitive: false },
  { key: "manage:suppliers", labelAr: "إدارة الموردين", labelEn: "Manage Suppliers", sensitive: false },
  { key: "read:stock", labelAr: "عرض الأرصدة وحركات المخزون", labelEn: "View Stock Balances & Movements", sensitive: false },
  { key: "manage:stockReceipts", labelAr: "إدارة أذون الاستلام", labelEn: "Manage Goods Receipts", sensitive: false },
  { key: "manage:stockIssues", labelAr: "إدارة أذون الصرف", labelEn: "Manage Stock Issues", sensitive: false },
  { key: "manage:stockTransfers", labelAr: "إدارة التحويلات بين المخازن", labelEn: "Manage Stock Transfers", sensitive: false },
  { key: "manage:stockAdjustments", labelAr: "إنشاء تسويات وجرد المخزون", labelEn: "Create Stock Adjustments & Counts", sensitive: false },
  { key: "manage:stockReturns", labelAr: "إدارة المرتجعات", labelEn: "Manage Stock Returns", sensitive: false },
  { key: "read:wmsReports", labelAr: "عرض تقارير المخازن", labelEn: "View WMS Reports", sensitive: false },
  // Explicit sensitive governance permissions
  { key: "approve:stockIssues", labelAr: "اعتماد أذون الصرف المخزني", labelEn: "Approve Stock Issues", sensitive: true },
  { key: "approve:stockAdjustments", labelAr: "اعتماد التسويات والفروقات المالية", labelEn: "Approve Stock Adjustments", sensitive: true },
  { key: "revalue:stockCost", labelAr: "إعادة تقييم تكلفة المخزون يدوياً", labelEn: "Manual Cost Revaluation", sensitive: true },
  { key: "reverse:wmsDocuments", labelAr: "عكس المستندات المؤكدة", labelEn: "Reverse Confirmed Documents", sensitive: true },
  { key: "manage:wmsSettings", labelAr: "إدارة إعدادات المخازن والحسابات", labelEn: "Manage WMS Settings", sensitive: true },
  { key: "manage:wmsAssignments", labelAr: "إدارة صلاحيات مديري المخازن", labelEn: "Manage Warehouse Manager Assignments", sensitive: true },
];

export const ALL_WMS_PERMISSIONS: WmsPermission[] = WMS_PERMISSION_CATALOG.map((p) => p.key);

export const WAREHOUSE_MANAGER_DEFAULT_PERMISSIONS: WmsPermission[] = WMS_PERMISSION_CATALOG
  .filter((p) => !p.sensitive)
  .map((p) => p.key);

const ACCOUNTING_WMS_PERMISSIONS: WmsPermission[] = [
  "read:wmsDashboard",
  "read:warehouses",
  "read:products",
  "read:suppliers",
  "read:stock",
  "approve:stockIssues",
  "approve:stockAdjustments",
  "revalue:stockCost",
  "reverse:wmsDocuments",
  "read:wmsReports",
];

export function getDefaultWmsPermissionsForGlobalRole(role?: string | null): WmsPermission[] {
  if (role === "SUPER-ADMIN" || role === "ADMIN") {
    return [...ALL_WMS_PERMISSIONS];
  }
  if (role === "ACCOUNTING") {
    return [...ACCOUNTING_WMS_PERMISSIONS];
  }
  return [];
}

export function isValidWmsPermission(value: string): value is WmsPermission {
  return ALL_WMS_PERMISSIONS.includes(value as WmsPermission);
}
