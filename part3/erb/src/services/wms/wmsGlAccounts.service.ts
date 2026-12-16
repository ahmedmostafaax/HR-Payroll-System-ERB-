import { Transaction } from "sequelize";
import Account from "../../../database/Models/Account";

export interface WmsGlAccountSeed {
  code: string;
  name: string;
  type: "asset" | "liability" | "equity" | "revenue" | "expense";
  balance_type: "debit" | "credit";
  is_posting: boolean;
  description: string;
}

export const WMS_SYSTEM_ACCOUNTS: WmsGlAccountSeed[] = [
  {
    code: "1301",
    name: "مخزون البضائع - Inventory Asset",
    type: "asset",
    balance_type: "debit",
    is_posting: true,
    description: "حساب أصل المخزون الرئيسي للمستودعات",
  },
  {
    code: "1302",
    name: "بضائع في الطريق - Goods In Transit",
    type: "asset",
    balance_type: "debit",
    is_posting: true,
    description: "حساب وسيط للتحويلات المخزنية قيد النقل بين المستودعات",
  },
  {
    code: "2101",
    name: "ذمم الموردين - Supplier Payables",
    type: "liability",
    balance_type: "credit",
    is_posting: true,
    description: "التزامات الموردين المباشرة",
  },
  {
    code: "2102",
    name: "بضائع مستلمة غير مفوترة - GRNI",
    type: "liability",
    balance_type: "credit",
    is_posting: true,
    description: "حساب وسيط للبضائع المستلمة قبل إصدار فاتورة المورد",
  },
  {
    code: "3201",
    name: "رصيد افتتاحي للمخزون - Inventory Opening Balance",
    type: "equity",
    balance_type: "credit",
    is_posting: true,
    description: "حساب مقابل الأرصدة الافتتاحية للمخزون",
  },
  {
    code: "42001",
    name: "أرباح فروقات الجرد وإعادة التقييم - Inventory Gain",
    type: "revenue",
    balance_type: "credit",
    is_posting: true,
    description: "فروقات الجرد بالزيادة وأرباح إعادة تقييم التكلفة",
  },
  {
    code: "54001",
    name: "تكلفة البضاعة المنصرفة - COGS & Stock Issues",
    type: "expense",
    balance_type: "debit",
    is_posting: true,
    description: "تكلفة المنصرف المخزني للإدارات والمشاريع والمبيعات",
  },
  {
    code: "54002",
    name: "خسائر فروقات الجرد والتالف - Inventory Loss & Shrinkage",
    type: "expense",
    balance_type: "debit",
    is_posting: true,
    description: "عجز الجرد والتالف وخسائر إعادة تقييم المخزون",
  },
];

/**
 * Ensures all baseline WMS GL accounts exist in the Chart of Accounts without
 * modifying any existing payroll/HR GL account definitions.
 */
export async function ensureWmsGlAccounts(transaction?: Transaction): Promise<void> {
  for (const seed of WMS_SYSTEM_ACCOUNTS) {
    const existing = await Account.findOne({
      where: { code: seed.code },
      transaction,
    });

    if (!existing) {
      await Account.create(
        {
          code: seed.code,
          name: seed.name,
          type: seed.type,
          balance_type: seed.balance_type,
          is_posting: seed.is_posting,
          level: 1,
          currency: "EGP",
          description: seed.description,
          is_deleted: false,
        },
        { transaction }
      );
    } else if (existing.is_deleted) {
      await existing.update({ is_deleted: false }, { transaction });
    }
  }
}
