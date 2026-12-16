import { Router } from "express";
import { companyLogic } from "./company.controller";
import { auth } from "../auth/auth.controller";
import { validationMiddleware } from "../../middleware/validation";
import { companyValidation } from "./company.validation";

const companyRouter = Router();

companyRouter
  .route("/")
  .post(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN"),
    validationMiddleware.validate(companyValidation.createCompany),
    companyLogic.createCompany
  )
  .get(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING", "EMPLOYEE"),
    companyLogic.allCompanies
  );

companyRouter
  .route("/:id")
  .get(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR", "ACCOUNTING", "EMPLOYEE"),
    validationMiddleware.validate(companyValidation.idParam),
    companyLogic.singleCompany
  )
  .patch(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR"),
    validationMiddleware.validate(companyValidation.updateCompany),
    companyLogic.updateCompany
  )
  .put(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN", "ADMIN", "HR"),
    validationMiddleware.validate(companyValidation.updateCompany),
    companyLogic.updateCompany
  )
  .delete(
    auth.protectedRoutes,
    auth.allowedTo("SUPER-ADMIN"),
    validationMiddleware.validate(companyValidation.idParam),
    companyLogic.deleteCompany
  );

export default companyRouter;
