import { Op, Transaction } from "sequelize";
import Account from "../../../database/Models/Account";
import Employee from "../../../database/Models/employee";
import EmployeeContract from "../../../database/Models/contracts";
import Department from "../../../database/Models/department.model";
import { AppError } from "../../utils/appError";
import {
  ACCOUNT_CODES,
  EmployeeAccountCategory,
  rootCodeForCategory,
} from "./accountCodes";

class AccountResolverService {
  private sanitizeCodePart(value: string): string {
    return value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  }

  async getSystemAccount(
    code: string,
    transaction?: Transaction
  ): Promise<Account> {
    let account = await Account.findOne({
      where: { code, is_deleted: false, is_posting: true },
      transaction,
    });

    if (!account) {
      account = await Account.findOne({
        where: { code, is_deleted: false },
        transaction,
      });
      if (account) {
        account.is_posting = true;
        await account.save({ transaction });
        return account;
      }
    }

    if (!account) {
      const defaultNames: Record<string, { name: string; type: string }> = {
        "1101": { name: "الصندوق والبنك", type: "asset" },
        "1210": { name: "سلف وقروض الموظفين", type: "asset" },
        "2100": { name: "مستحقات وذمم الموظفين", type: "liability" },
        "51001": { name: "مصروف الأجور والرواتب", type: "expense" },
        "52001": { name: "مصروف المكافآت والحوافز", type: "expense" },
        "53001": { name: "مصروف التأمينات الاجتماعية", type: "expense" },
        "22001": { name: "تأمينات اجتماعية مستحقة", type: "liability" },
        "2200": { name: "خصم تأمينات الموظفين", type: "liability" },
        "41001": { name: "إيرادات خصومات غياب", type: "revenue" },
      };

      const info = defaultNames[code] ?? { name: `حساب ${code}`, type: "asset" };

      account = await Account.create(
        {
          code,
          name: info.name,
          type: info.type as any,
          balance_type: info.type === "asset" || info.type === "expense" ? "debit" : "credit",
          currency: "EGP",
          is_posting: true,
          is_deleted: false,
        },
        { transaction }
      );
    }

    return account;
  }

  async getAccountByCode(
    code: string,
    transaction?: Transaction
  ): Promise<Account | null> {
    return Account.findOne({
      where: { code, is_deleted: false },
      transaction,
    });
  }

  /**
   * Resolves the employee-level posting account under Department → Employee hierarchy.
   * Expected codes: {root}.{departmentId}.{employeeCode}
   * Fallback: auto-create hierarchy or fallback to root account.
   */
  async resolveEmployeeAccount(
    category: EmployeeAccountCategory,
    employeeId: number,
    transaction?: Transaction
  ): Promise<Account> {
    const rootCode = rootCodeForCategory(category);
    const rootAccount = await this.getSystemAccount(rootCode, transaction);

    try {
      const employee: any = await Employee.findOne({
        where: { id: employeeId, is_deleted: false },
        include: [{ model: Department, attributes: ["id", "name"] }],
        transaction,
      });

      if (!employee) {
        return rootAccount;
      }

      const contract = await EmployeeContract.findOne({
        where: { employee_id: employeeId, status: "active", is_deleted: false },
        transaction,
      });

      const departmentId = contract?.department_id ?? employee.department_id ?? 1;
      const employeeCodeClean = employee.code ? this.sanitizeCodePart(employee.code) : `EMP${employeeId}`;
      const hierarchicalCode = `${rootCode}.${departmentId}.${employeeCodeClean}`;

      let account = await Account.findOne({
        where: { code: hierarchicalCode, is_deleted: false, is_posting: true },
        transaction,
      });

      if (account) {
        return account;
      }

      const departmentCode = `${rootCode}.${departmentId}`;
      let departmentAccount = await Account.findOne({
        where: { code: departmentCode, is_deleted: false },
        transaction,
      });

      if (!departmentAccount) {
        departmentAccount = await Account.create(
          {
            code: departmentCode,
            name: `قسم ${departmentId} - ${rootAccount.name}`,
            type: rootAccount.type,
            parent_id: rootAccount.id,
            currency: "EGP",
            is_posting: false,
            is_deleted: false,
          },
          { transaction }
        );
      }

      account = await Account.create(
        {
          code: hierarchicalCode,
          name: `${rootAccount.name} - ${employee.full_name}`,
          type: departmentAccount.type,
          parent_id: departmentAccount.id,
          currency: "EGP",
          is_posting: true,
          is_deleted: false,
        },
        { transaction }
      );

      return account;
    } catch {
      return rootAccount;
    }
  }

  async resolveAllowanceAccount(
    accountCode: string,
    transaction?: Transaction
  ): Promise<Account> {
    return this.getSystemAccount(accountCode, transaction);
  }

  /** Convenience accessors for system-wide posting accounts */
  get cashBankCode(): string {
    return ACCOUNT_CODES.CASH_BANK;
  }

  get salaryExpenseCode(): string {
    return ACCOUNT_CODES.SALARY_EXPENSE;
  }

  get bonusExpenseCode(): string {
    return ACCOUNT_CODES.BONUS_EXPENSE;
  }

  get insuranceExpenseCode(): string {
    return ACCOUNT_CODES.INSURANCE_EXPENSE;
  }

  get insuranceCompanyPayableCode(): string {
    return ACCOUNT_CODES.INSURANCE_COMPANY_PAYABLE;
  }

  get absenceRevenueCode(): string {
    return ACCOUNT_CODES.ABSENCE_REVENUE;
  }
}

export const accountResolver = new AccountResolverService();
