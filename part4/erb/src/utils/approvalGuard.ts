import { Request } from "express";
import { AppError } from "./appError";

const APPROVAL_ROLES = ["HR", "ADMIN", "SUPER-ADMIN", "ACCOUNTING"];

export function assertCanChangeApprovalStatus(req: Request): void {
  const role = (req as any).user?.role;
  if (!APPROVAL_ROLES.includes(role)) {
    throw new AppError(
      "Only HR, Manager/Admin, or Super-Admin can approve or reject requests",
      403
    );
  }
}
