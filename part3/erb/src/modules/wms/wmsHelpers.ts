import { Op, Transaction } from "sequelize";
import Account from "../../../database/Models/Account";
import { AppError } from "../../utils/appError";
import { Request } from "express";
import { getWmsCompanyFilter } from "./wmsAuth.middleware";

export function parsePositiveInt(val: unknown, fieldName = "id"): number {
  const num = Number.parseInt(String(val), 10);
  if (Number.isNaN(num) || num <= 0) {
    throw new AppError(`Invalid ${fieldName}`, 400);
  }
  return num;
}

export function stripQueryKeys(
  query: Record<string, unknown>,
  keys: string[]
): Record<string, unknown> {
  const clone = { ...query };
  for (const key of keys) {
    delete clone[key];
  }
  return clone;
}

export function normalizeNullableString(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function buildCompanyOrGlobalWhere(req: Request): Record<string, any> {
  const scopedCompanyId = getWmsCompanyFilter(req);
  if (scopedCompanyId === null) return {};
  return {
    [Op.or]: [{ company_id: scopedCompanyId }, { company_id: null }],
  };
}

export async function assertPostingGlAccountById(
  accountId: number | null | undefined,
  label: string,
  transaction?: Transaction
): Promise<Account | null> {
  if (!accountId) return null;
  const account = await Account.findOne({
    where: { id: accountId, is_deleted: false },
    transaction,
  });
  if (!account) {
    throw new AppError(`${label} غير موجود في دليل الحسابات`, 400);
  }
  if (!account.is_posting) {
    throw new AppError(`${label} (${account.code}) ليس حساباً ترحيلياً (is_posting=true)`, 400);
  }
  return account;
}

export async function assertPostingGlAccountByCode(
  code: string,
  label: string,
  transaction?: Transaction
): Promise<Account> {
  const account = await Account.findOne({
    where: { code: code.trim(), is_deleted: false },
    transaction,
  });
  if (!account) {
    throw new AppError(`${label} (${code}) غير موجود في دليل الحسابات`, 400);
  }
  if (!account.is_posting) {
    throw new AppError(`${label} (${code}) ليس حساباً ترحيلياً (is_posting=true)`, 400);
  }
  return account;
}
