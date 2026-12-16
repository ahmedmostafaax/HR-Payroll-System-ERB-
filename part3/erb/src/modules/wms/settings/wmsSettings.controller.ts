import { NextFunction, Request, Response } from "express";
import { sequelize } from "../../../../database/db.connection";
import Account from "../../../../database/Models/Account";
import WmsSettings from "../../../../database/Models/wms/wmsSettings.model";
import { ensureWmsGlAccounts } from "../../../services/wms/wmsGlAccounts.service";
import { auditFromRequest, toAuditSnapshot } from "../../../service/audit/auditHelpers";
import { formatResponse } from "../../../utils/responseFormatter";
import { assertCompanyAccess, isGlobalSuperAdmin } from "../../../utils/companyScope";
import { assertPostingGlAccountByCode } from "../wmsHelpers";
import { getWmsCompanyFilter } from "../wmsAuth.middleware";

class WmsSettingsController {
  async getSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await ensureWmsGlAccounts();

      const requestedCompanyId = getWmsCompanyFilter(req);
      let settings =
        requestedCompanyId !== null
          ? await WmsSettings.findOne({ where: { company_id: requestedCompanyId } })
          : null;

      if (!settings) {
        settings = await WmsSettings.findOne({ where: { company_id: null } });
      }

      if (!settings) {
        settings = await WmsSettings.create({ company_id: null });
      }

      const postingAccounts = await Account.findAll({
        where: { is_deleted: false, is_posting: true },
        attributes: ["id", "code", "name", "type", "balance_type"],
        order: [["code", "ASC"]],
      });

      res.status(200).json(
        formatResponse(200, "WMS settings fetched successfully", {
          settings,
          postingAccounts,
        })
      );
    } catch (err) {
      next(err);
    }
  }

  async updateSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      const user = (req as any).user;
      const bodyCompanyId =
        isGlobalSuperAdmin(user) && req.body.company_id !== undefined
          ? req.body.company_id
          : getWmsCompanyFilter(req);

      if (bodyCompanyId !== null && bodyCompanyId !== undefined) {
        assertCompanyAccess(bodyCompanyId, req);
      }

      const accountCodeFields: Array<[string, string]> = [
        ["inventory_account_code", "حساب المخزون"],
        ["grni_account_code", "حساب بضائع مستلمة غير مفوترة (GRNI)"],
        ["ap_account_code", "حساب ذمم الموردين"],
        ["cogs_account_code", "حساب تكلفة المنصرف"],
        ["adjustment_loss_account_code", "حساب خسائر فروقات الجرد"],
        ["adjustment_gain_account_code", "حساب أرباح فروقات الجرد"],
        ["in_transit_account_code", "حساب بضائع في الطريق"],
        ["opening_balance_equity_code", "حساب الرصيد الافتتاحي"],
      ];

      for (const [field, label] of accountCodeFields) {
        if (req.body[field]) {
          await assertPostingGlAccountByCode(req.body[field], label, transaction);
        }
      }

      let settings = await WmsSettings.findOne({
        where: { company_id: bodyCompanyId ?? null },
        transaction,
      });

      const oldSnapshot = settings ? toAuditSnapshot(settings) : null;

      if (!settings) {
        const globalDefault = await WmsSettings.findOne({
          where: { company_id: null },
          transaction,
        });
        settings = await WmsSettings.create(
          {
            company_id: bodyCompanyId ?? null,
            default_costing_method:
              req.body.default_costing_method ?? globalDefault?.default_costing_method ?? "weighted_average",
            allow_negative_stock:
              req.body.allow_negative_stock ?? globalDefault?.allow_negative_stock ?? false,
            require_issue_approval:
              req.body.require_issue_approval ?? globalDefault?.require_issue_approval ?? false,
            require_adjustment_approval:
              req.body.require_adjustment_approval ?? globalDefault?.require_adjustment_approval ?? true,
            two_step_transfer: req.body.two_step_transfer ?? globalDefault?.two_step_transfer ?? true,
            grn_accounting_mode:
              req.body.grn_accounting_mode ?? globalDefault?.grn_accounting_mode ?? "grni",
            auto_post_gl: req.body.auto_post_gl ?? globalDefault?.auto_post_gl ?? true,
            inventory_account_code:
              req.body.inventory_account_code ?? globalDefault?.inventory_account_code ?? "1301",
            grni_account_code:
              req.body.grni_account_code ?? globalDefault?.grni_account_code ?? "2102",
            ap_account_code: req.body.ap_account_code ?? globalDefault?.ap_account_code ?? "2101",
            cogs_account_code:
              req.body.cogs_account_code ?? globalDefault?.cogs_account_code ?? "54001",
            adjustment_loss_account_code:
              req.body.adjustment_loss_account_code ??
              globalDefault?.adjustment_loss_account_code ??
              "54002",
            adjustment_gain_account_code:
              req.body.adjustment_gain_account_code ??
              globalDefault?.adjustment_gain_account_code ??
              "42001",
            in_transit_account_code:
              req.body.in_transit_account_code ?? globalDefault?.in_transit_account_code ?? "1302",
            opening_balance_equity_code:
              req.body.opening_balance_equity_code ??
              globalDefault?.opening_balance_equity_code ??
              "3201",
            updated_by: user?.id ?? null,
          },
          { transaction }
        );
      } else {
        const updatePayload = { ...req.body, updated_by: user?.id ?? null };
        delete updatePayload.company_id;
        await settings.update(updatePayload, { transaction });
      }

      await auditFromRequest(req, {
        action: oldSnapshot ? "UPDATE" : "CREATE",
        entityType: "WmsSettings",
        entityId: settings.id,
        oldValues: oldSnapshot,
        newValues: toAuditSnapshot(settings),
      });

      await transaction.commit();

      res.status(200).json(formatResponse(200, "WMS settings updated successfully", settings));
    } catch (err) {
      await transaction.rollback();
      next(err);
    }
  }
}

export const wmsSettingsController = new WmsSettingsController();
