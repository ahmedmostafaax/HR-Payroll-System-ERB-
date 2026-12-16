import { Router } from "express";
import { employeeDeductionsLogic } from "./employee_deductions.controller";
import { auth } from "../auth/auth.controller";
import { validationMiddleware } from "../../middleware/validation";
import { employeeDeductionsValidation } from "./employee_deductions.validation";

const employeeDeductionsRouter = Router();

employeeDeductionsRouter
  .route("/")
  .post(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR"),
    validationMiddleware.validate(employeeDeductionsValidation.createDeduction),
    employeeDeductionsLogic.createDeduction
  )
  .get(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"),
    employeeDeductionsLogic.allDeductions
  );

employeeDeductionsRouter
  .route("/:id")
  .get(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"),
    validationMiddleware.validate(employeeDeductionsValidation.idParam),
    employeeDeductionsLogic.singleDeduction
  )
  .patch(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING"),
    validationMiddleware.validate(employeeDeductionsValidation.updateDeduction),
    employeeDeductionsLogic.updateDeduction
  )
  .delete(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR"),
    validationMiddleware.validate(employeeDeductionsValidation.idParam),
    employeeDeductionsLogic.deleteDeduction
  );

export default employeeDeductionsRouter;
