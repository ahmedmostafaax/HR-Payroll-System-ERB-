import { Request, Response, NextFunction } from "express";
import Company from "../../../database/Models/company.model";
import User from "../../../database/Models/user.model";
import { checkItemFound } from "../../middleware/chickiItemFound";
import { ApiFeatures } from "../../utils/apiFeatures";
import { formatResponse } from "../../utils/responseFormatter";
import { AppError } from "../../utils/appError";
import {
  assertCompanyAccess,
  getEffectiveCompanyId,
  isGlobalSuperAdmin,
} from "../../utils/companyScope";

class CompanyLogic {
  async createCompany(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        name,
        address,
        latitude,
        longitude,
        phone,
        email,
        commercial_register,
        tax_number,
        website,
        notes,
        geofence_radius_meters,
        isActive,
      } = req.body;

      const user = (req as any).user;

      const company = await Company.create({
        name,
        address: address || null,
        latitude: latitude !== undefined && latitude !== null && latitude !== "" ? Number(latitude) : null,
        longitude: longitude !== undefined && longitude !== null && longitude !== "" ? Number(longitude) : null,
        phone: phone || null,
        email: email || null,
        commercial_register: commercial_register || null,
        tax_number: tax_number || null,
        website: website || null,
        notes: notes || null,
        geofence_radius_meters:
          geofence_radius_meters !== undefined && geofence_radius_meters !== null && geofence_radius_meters !== ""
            ? Number(geofence_radius_meters)
            : 500,
        isActive: isActive !== undefined ? isActive : true,
        created_by: user?.id || null,
      });

      return res
        .status(201)
        .json(formatResponse(201, "Company created successfully", company));
    } catch (error) {
      next(error);
    }
  }

  async allCompanies(req: Request, res: Response, next: NextFunction) {
    try {
      const scopedCompanyId = getEffectiveCompanyId(req, req.query.company_id);
      const features = new ApiFeatures(req.query)
        .filter()
        .search(["name", "address", "phone", "email", "commercial_register", "tax_number"])
        .sort()
        .fields()
        .pagination();

      const where: any = {
        ...features.queryOptions.where,
        is_deleted: false,
      };
      if (scopedCompanyId !== null) {
        where.id = scopedCompanyId;
      }

      const { rows: companies, count: totalItems } = await Company.findAndCountAll({
        ...features.queryOptions,
        where,
      });

      const totalPages = Math.ceil(totalItems / features.pageLimit);

      return res.status(200).json(
        formatResponse(200, "Successfully fetched all companies", companies, {
          page: features.pageNumber,
          limit: features.pageLimit,
          totalItems,
          totalPages,
        })
      );
    } catch (error) {
      next(error);
    }
  }

  async singleCompany(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      await checkItemFound.checkItem(id, Company);
      assertCompanyAccess(id, req);

      const company = await Company.findOne({
        where: { id, is_deleted: false },
        include: [
          {
            model: User,
            as: "creator",
            attributes: ["id", "name", "email", "role"],
          },
        ],
      });

      return res
        .status(200)
        .json(formatResponse(200, "Successfully fetched company details", company));
    } catch (error) {
      next(error);
    }
  }

  async updateCompany(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const {
        name,
        address,
        latitude,
        longitude,
        phone,
        email,
        commercial_register,
        tax_number,
        website,
        notes,
        geofence_radius_meters,
        isActive,
      } = req.body;

      const company: any = await checkItemFound.checkItem(id, Company);
      assertCompanyAccess(company.id, req);

      if (name !== undefined) company.name = name;
      if (address !== undefined) company.address = address;
      if (latitude !== undefined)
        company.latitude = latitude !== null && latitude !== "" ? Number(latitude) : null;
      if (longitude !== undefined)
        company.longitude = longitude !== null && longitude !== "" ? Number(longitude) : null;
      if (phone !== undefined) company.phone = phone;
      if (email !== undefined) company.email = email;
      if (commercial_register !== undefined) company.commercial_register = commercial_register;
      if (tax_number !== undefined) company.tax_number = tax_number;
      if (website !== undefined) company.website = website;
      if (notes !== undefined) company.notes = notes;
      if (geofence_radius_meters !== undefined)
        company.geofence_radius_meters =
          geofence_radius_meters !== null && geofence_radius_meters !== ""
            ? Number(geofence_radius_meters)
            : 500;
      if (isActive !== undefined) company.isActive = isActive;

      await company.save();

      return res
        .status(200)
        .json(formatResponse(200, "Company updated successfully", company));
    } catch (error) {
      next(error);
    }
  }

  async deleteCompany(req: Request, res: Response, next: NextFunction) {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      if (!isGlobalSuperAdmin((req as any).user)) {
        return next(new AppError("فقط الأدمن الرئيسي يمكنه حذف شركة", 403));
      }
      const company: any = await checkItemFound.checkItem(id, Company);

      company.isActive = false;
      company.is_deleted = true;

      await company.save();

      return res.status(200).json(
        formatResponse(200, "Company deleted successfully", company)
      );
    } catch (error) {
      next(error);
    }
  }
}

export const companyLogic = new CompanyLogic();
