import bcrypt from "bcrypt";
import { sequelize } from "../../database/db.connection";
import User from "../../database/Models/user.model";

export const API_BASE = process.env.ERP_TEST_API_BASE || "http://localhost:5000/api/v1";

export function getTodayCairo(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
}

export function shiftCairoDate(deltaDays: number): string {
  const today = new Date(`${getTodayCairo()}T12:00:00Z`);
  today.setUTCDate(today.getUTCDate() + deltaDays);
  return today.toISOString().slice(0, 10);
}

export async function reqJson(url: string, method = "GET", token?: string, body?: any) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${url}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 300) };
  }
  return { status: res.status, json };
}

export async function loginSuperAdmin(): Promise<{ token: string; user: any }> {
  const res = await reqJson("/auth/login", "POST", undefined, {
    identifier: process.env.TEST_ADMIN_IDENTIFIER || "ah1691977@gmail.com",
    password: process.env.TEST_ADMIN_PASSWORD || "Ahmed123@",
  });
  if (res.status !== 200 || !res.json?.data?.token) {
    throw new Error(`Super-admin login failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return { token: res.json.data.token, user: res.json.data.user };
}

export async function loginEmployee(
  identifier = process.env.TEST_EMP_IDENTIFIER || "cip.emp@gmail.com",
  password = process.env.TEST_EMP_PASSWORD || "Cip123@"
): Promise<{ token: string; user: any }> {
  const res = await reqJson("/auth/login", "POST", undefined, { identifier, password });
  if (res.status !== 200 || !res.json?.data?.token) {
    throw new Error(`Employee login failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return { token: res.json.data.token, user: res.json.data.user };
}

export async function getJeSummary(jeId: number) {
  const [jeRows]: any = await sequelize.query(
    `SELECT id, posting_number, status, document_type, reference_type, reference_id, posting_date, total_debit, total_credit FROM journal_entries WHERE id = :jeId`,
    { replacements: { jeId } }
  );
  const [lineRows]: any = await sequelize.query(
    `SELECT account_code, debit, credit, employee_id, department_id FROM journal_lines WHERE journal_entry_id = :jeId`,
    { replacements: { jeId } }
  );
  return { je: jeRows[0] ?? null, lines: lineRows };
}

export async function getGl1301NetForJes(jeIds: number[]): Promise<number> {
  if (jeIds.length === 0) return 0;
  const [rows]: any = await sequelize.query(
    `
    SELECT COALESCE(SUM(jl.debit - jl.credit), 0) AS net_amt
    FROM journal_lines jl
    INNER JOIN journal_entries je ON je.id = jl.journal_entry_id
    WHERE jl.account_code = '1301'
      AND je.id IN (:jeIds)
      AND je.is_deleted = false
    `,
    { replacements: { jeIds } }
  );
  return Math.round(Number(rows[0]?.net_amt || 0) * 100) / 100;
}

export async function getWmsSettingsSnapshot(token: string, companyId = 1) {
  const res = await reqJson(`/wms/settings?company_id=${companyId}`, "GET", token);
  const s = res.json?.data?.settings ?? {};
  return {
    company_id: s.company_id ?? companyId,
    default_costing_method: s.default_costing_method ?? "weighted_average",
    allow_negative_stock: Boolean(s.allow_negative_stock),
    require_issue_approval: Boolean(s.require_issue_approval),
    require_adjustment_approval: Boolean(s.require_adjustment_approval),
    two_step_transfer: Boolean(s.two_step_transfer),
    grn_accounting_mode: s.grn_accounting_mode ?? "grni",
    auto_post_gl: s.auto_post_gl !== undefined ? Boolean(s.auto_post_gl) : true,
  };
}

export async function restoreWmsSettings(token: string, snapshot: Record<string, unknown>) {
  await reqJson("/wms/settings", "PATCH", token, snapshot);
}

export async function createTempUserAndLogin(opts: {
  name: string;
  email: string;
  password: string;
  role: "SUPER-ADMIN" | "ADMIN" | "HR" | "ACCOUNTING" | "EMPLOYEE";
  companyId: number | null;
}) {
  const existing = await User.findOne({ where: { email: opts.email } });
  if (existing) {
    const hashedPassword = await bcrypt.hash(opts.password, 8);
    await existing.update({
      name: opts.name,
      password: hashedPassword,
      role: opts.role,
      company_id: opts.companyId,
      isActive: true,
      isBlock: false,
      is_deleted: false,
      force_reset_password: false,
    });
  } else {
    await User.create({
      name: opts.name,
      email: opts.email,
      password: opts.password,
      role: opts.role,
      company_id: opts.companyId,
      isActive: true,
      isBlock: false,
      is_deleted: false,
      force_reset_password: false,
    });
  }
  const loginRes = await reqJson("/auth/login", "POST", undefined, {
    identifier: opts.email,
    password: opts.password,
  });
  if (loginRes.status !== 200 || !loginRes.json?.data?.token) {
    throw new Error(`Temp user login failed (${loginRes.status}): ${JSON.stringify(loginRes.json)}`);
  }
  return {
    token: loginRes.json.data.token as string,
    user: loginRes.json.data.user,
  };
}

export async function deleteTempUsersByEmailPrefix(prefix: string) {
  await sequelize.query(
    `DELETE FROM wms_warehouse_assignments WHERE user_id IN (SELECT id FROM users WHERE email LIKE :pat)`,
    { replacements: { pat: `${prefix}%` } }
  );
  await sequelize.query(`DELETE FROM users WHERE email LIKE :pat`, {
    replacements: { pat: `${prefix}%` },
  });
}

export async function cleanupByTag(tag: string) {
  const [whRows]: any = await sequelize.query(
    `SELECT id FROM wms_warehouses WHERE code LIKE :pat`,
    { replacements: { pat: `${tag}%` } }
  );
  const whIds: number[] = whRows.map((r: any) => Number(r.id));

  const jeIds = new Set<number>();

  if (whIds.length > 0) {
    const tablesWithJe = [
      `SELECT journal_entry_id, reversal_journal_entry_id FROM wms_goods_receipts WHERE warehouse_id IN (:whIds)`,
      `SELECT journal_entry_id, reversal_journal_entry_id FROM wms_stock_issues WHERE warehouse_id IN (:whIds)`,
      `SELECT journal_entry_id, reversal_journal_entry_id FROM wms_stock_adjustments WHERE warehouse_id IN (:whIds)`,
      `SELECT journal_entry_id, reversal_journal_entry_id FROM wms_stock_returns WHERE warehouse_id IN (:whIds)`,
      `SELECT journal_entry_id FROM wms_cost_revaluations WHERE warehouse_id IN (:whIds)`,
    ];
    for (const q of tablesWithJe) {
      const [rows]: any = await sequelize.query(q, { replacements: { whIds } });
      for (const r of rows) {
        if (r.journal_entry_id) jeIds.add(Number(r.journal_entry_id));
        if (r.reversal_journal_entry_id) jeIds.add(Number(r.reversal_journal_entry_id));
      }
    }

    const [trfRows]: any = await sequelize.query(
      `SELECT id, dispatch_journal_entry_id, receipt_journal_entry_id, receipt_journal_entry_ids, reversal_journal_entry_id, reversal_journal_entry_ids FROM wms_stock_transfers WHERE source_warehouse_id IN (:whIds) OR destination_warehouse_id IN (:whIds)`,
      { replacements: { whIds } }
    );
    const movIds: number[] = [];
    const [movRows]: any = await sequelize.query(
      `SELECT id FROM wms_stock_movements WHERE warehouse_id IN (:whIds)`,
      { replacements: { whIds } }
    );
    for (const m of movRows) movIds.push(Number(m.id));

    for (const t of trfRows) {
      if (t.dispatch_journal_entry_id) jeIds.add(Number(t.dispatch_journal_entry_id));
      if (t.receipt_journal_entry_id) jeIds.add(Number(t.receipt_journal_entry_id));
      if (t.reversal_journal_entry_id) jeIds.add(Number(t.reversal_journal_entry_id));
      if (Array.isArray(t.receipt_journal_entry_ids)) {
        for (const x of t.receipt_journal_entry_ids) if (x) jeIds.add(Number(x));
      }
      if (Array.isArray(t.reversal_journal_entry_ids)) {
        for (const x of t.reversal_journal_entry_ids) if (x) jeIds.add(Number(x));
      }
    }

    if (movIds.length > 0) {
      const [movJes]: any = await sequelize.query(
        `SELECT id FROM journal_entries WHERE reference_type = 'WmsStockTransferReceipt' AND reference_id IN (:movIds)`,
        { replacements: { movIds } }
      );
      for (const j of movJes) jeIds.add(Number(j.id));
    }

    await sequelize.query(`UPDATE wms_stock_movements SET reversal_of_movement_id = NULL WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_movements WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_cost_revaluations WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_return_items WHERE stock_return_id IN (SELECT id FROM wms_stock_returns WHERE warehouse_id IN (:whIds))`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_returns WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`UPDATE wms_physical_counts SET generated_adjustment_id = NULL WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`UPDATE wms_stock_adjustments SET physical_count_id = NULL WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_physical_count_items WHERE physical_count_id IN (SELECT id FROM wms_physical_counts WHERE warehouse_id IN (:whIds))`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_physical_counts WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_adjustment_items WHERE stock_adjustment_id IN (SELECT id FROM wms_stock_adjustments WHERE warehouse_id IN (:whIds))`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_adjustments WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_transfer_items WHERE stock_transfer_id IN (SELECT id FROM wms_stock_transfers WHERE source_warehouse_id IN (:whIds) OR destination_warehouse_id IN (:whIds))`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_transfers WHERE source_warehouse_id IN (:whIds) OR destination_warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_issue_items WHERE stock_issue_id IN (SELECT id FROM wms_stock_issues WHERE warehouse_id IN (:whIds))`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_issues WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_goods_receipt_items WHERE goods_receipt_id IN (SELECT id FROM wms_goods_receipts WHERE warehouse_id IN (:whIds))`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_goods_receipts WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_stock_balances WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_warehouse_product_costs WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_warehouse_assignments WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_locations WHERE warehouse_id IN (:whIds)`, { replacements: { whIds } });
    await sequelize.query(`DELETE FROM wms_warehouses WHERE id IN (:whIds)`, { replacements: { whIds } });
  }

  if (jeIds.size > 0) {
    const idList = Array.from(jeIds);
    await sequelize.query(`DELETE FROM journal_lines WHERE journal_entry_id IN (:idList)`, {
      replacements: { idList },
    });
    await sequelize.query(`DELETE FROM journal_entries WHERE id IN (:idList)`, {
      replacements: { idList },
    });
  }

  await sequelize.query(
    `DELETE FROM wms_unit_conversions WHERE product_id IN (SELECT id FROM wms_products WHERE sku LIKE :pat) OR from_unit_id IN (SELECT id FROM wms_units WHERE code LIKE :pat) OR to_unit_id IN (SELECT id FROM wms_units WHERE code LIKE :pat)`,
    { replacements: { pat: `${tag}%` } }
  );
  await sequelize.query(`DELETE FROM wms_products WHERE sku LIKE :pat`, { replacements: { pat: `${tag}%` } });
  await sequelize.query(`DELETE FROM wms_units WHERE code LIKE :pat`, { replacements: { pat: `${tag}%` } });
  await sequelize.query(`DELETE FROM wms_suppliers WHERE code LIKE :pat`, { replacements: { pat: `${tag}%` } });
  await sequelize.query(`DELETE FROM wms_product_categories WHERE code LIKE :pat`, { replacements: { pat: `${tag}%` } });
}
