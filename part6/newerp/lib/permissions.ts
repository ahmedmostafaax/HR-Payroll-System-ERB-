import { AuthUser, UserRole } from "./auth";

export type Permission =
  | "manage:users"
  | "read:users"
  | "read:dashboard"
  | "manage:employees"
  | "read:employees"
  | "manage:settings"
  | "read:settings"
  | "manage:attendance"
  | "manage:leaves"
  | "manage:loans"
  | "approve:loans"
  | "manage:bonuses"
  | "approve:bonuses"
  | "manage:payroll"
  | "read:payroll"
  | "read:payrollDetails"
  | "manage:journalEntries"
  | "manage:accountingPeriods"
  | "read:reports"
  | "read:auditLog"
  | "manage:accounts"
  | "read:selfProfile"
  | "create:ownLeave"
  | "create:ownLoan"
  | "read:ownAttendance"
  // Additive WMS permissions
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

const PERMISSIONS: Record<Permission, UserRole[]> = {
  "manage:users": ["SUPER-ADMIN", "ADMIN"],
  "read:users": ["SUPER-ADMIN", "ADMIN"],
  "read:dashboard": ["SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"],
  "manage:employees": ["SUPER-ADMIN", "ADMIN", "HR"],
  "read:employees": ["SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"],
  "manage:settings": ["SUPER-ADMIN", "ADMIN", "HR"],
  "read:settings": ["SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"],
  "manage:attendance": ["SUPER-ADMIN", "ADMIN", "HR"],
  "manage:leaves": ["SUPER-ADMIN", "ADMIN", "HR"],
  "manage:loans": ["SUPER-ADMIN", "ADMIN", "HR"],
  "approve:loans": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:bonuses": ["SUPER-ADMIN", "ADMIN", "HR"],
  "approve:bonuses": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:payroll": ["SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"],
  "read:payroll": ["SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"],
  "read:payrollDetails": ["SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"],
  "manage:journalEntries": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:accountingPeriods": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "read:reports": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "read:auditLog": ["SUPER-ADMIN", "ADMIN"],
  "manage:accounts": ["SUPER-ADMIN", "ADMIN", "HR"],
  "read:selfProfile": ["ADMIN", "HR", "ACCOUNTING", "EMPLOYEE"],
  "create:ownLeave": ["ADMIN", "HR", "ACCOUNTING", "EMPLOYEE"],
  "create:ownLoan": ["ADMIN", "HR", "ACCOUNTING", "EMPLOYEE"],
  "read:ownAttendance": ["ADMIN", "HR", "ACCOUNTING", "EMPLOYEE"],
  // WMS defaults for global roles (WAREHOUSE_MANAGER users receive explicit permissions from backend assignments)
  "read:wmsDashboard": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "read:warehouses": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:warehouses": ["SUPER-ADMIN", "ADMIN"],
  "read:products": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:products": ["SUPER-ADMIN", "ADMIN"],
  "read:suppliers": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:suppliers": ["SUPER-ADMIN", "ADMIN"],
  "read:stock": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:stockReceipts": ["SUPER-ADMIN", "ADMIN"],
  "manage:stockIssues": ["SUPER-ADMIN", "ADMIN"],
  "approve:stockIssues": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:stockTransfers": ["SUPER-ADMIN", "ADMIN"],
  "manage:stockAdjustments": ["SUPER-ADMIN", "ADMIN"],
  "approve:stockAdjustments": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:stockReturns": ["SUPER-ADMIN", "ADMIN"],
  "revalue:stockCost": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "reverse:wmsDocuments": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "read:wmsReports": ["SUPER-ADMIN", "ADMIN", "ACCOUNTING"],
  "manage:wmsSettings": ["SUPER-ADMIN", "ADMIN"],
  "manage:wmsAssignments": ["SUPER-ADMIN", "ADMIN"],
};

const SELF_PROFILE_PERMISSIONS: Permission[] = [
  "read:selfProfile",
  "create:ownLeave",
  "create:ownLoan",
  "read:ownAttendance",
];

export const can = (role: UserRole, permission: Permission): boolean => {
  if (role === "SUPER-ADMIN") {
    if (SELF_PROFILE_PERMISSIONS.includes(permission)) return false;
    return true;
  }
  return PERMISSIONS[permission]?.includes(role) ?? false;
};

export interface WmsAccessStateLike {
  permissions?: string[];
}

export const canWithWmsAccess = (
  user: AuthUser | null,
  wmsAccess: WmsAccessStateLike | null | undefined,
  permission: Permission
): boolean => {
  if (!user) return false;
  if (can(user.role, permission)) return true;
  return Boolean(wmsAccess?.permissions?.includes(permission));
};
