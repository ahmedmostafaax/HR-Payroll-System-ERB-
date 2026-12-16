import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import "../../database/Models/relations";
import { sequelize } from "../../database/db.connection";
import {
  API_BASE,
  cleanupByTag,
  createTempUserAndLogin,
  deleteTempUsersByEmailPrefix,
  getTodayCairo,
  loginEmployee,
  loginSuperAdmin,
  reqJson,
  shiftCairoDate,
} from "./testHelper";

const TAG = "DRTEST";

describe("WMS Dashboard Analytics, All 5 Reports, >1000 Movements Aggregation & ERP Regressions", () => {
  let token = "";
  let pcsId = 0;
  let wh1: any;
  let wh2: any;
  let loc1: any;
  let prod: any;
  let sup: any;
  let wmUser: any;
  const today = getTodayCairo();
  const yesterday = shiftCairoDate(-1);

  before(async () => {
    await sequelize.authenticate();
    await deleteTempUsersByEmailPrefix(`${TAG.toLowerCase()}.`);
    await cleanupByTag(TAG);

    const sa = await loginSuperAdmin();
    token = sa.token;

    const unitsRes = await reqJson("/wms/units", "GET", token);
    pcsId = unitsRes.json.data.find((u: any) => u.code === "PCS")?.id ?? unitsRes.json.data[0].id;

    wh1 = (
      await reqJson("/wms/warehouses", "POST", token, {
        code: `${TAG}-WH1`,
        name: "Analytics WH 1",
        warehouse_type: "main",
        company_id: 1,
      })
    ).json.data;
    loc1 = wh1.locations[0];

    wh2 = (
      await reqJson("/wms/warehouses", "POST", token, {
        code: `${TAG}-WH2`,
        name: "Analytics WH 2",
        warehouse_type: "branch",
        company_id: 1,
      })
    ).json.data;

    sup = (
      await reqJson("/wms/suppliers", "POST", token, {
        code: `${TAG}-SUP`,
        name: "Analytics Supplier",
        company_id: 1,
      })
    ).json.data;

    prod = (
      await reqJson("/wms/products", "POST", token, {
        sku: `${TAG}-P1`,
        name: "Analytics Item P1",
        base_unit_id: pcsId,
        reorder_point: 50,
        reorder_qty: 100,
      })
    ).json.data;

    // Seed real GRN dated yesterday (10 PCS @ 40 = 400) -> triggers low stock (< 50) in WH1 & zero stock in WH2
    const grnY = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh1.id,
      supplier_id: sup.id,
      receipt_date: yesterday,
      accounting_mode: "grni",
      items: [{ product_id: prod.id, location_id: loc1.id, input_unit_id: pcsId, input_qty: 10, unit_cost: 40 }],
    });
    assert.equal(grnY.status, 201);
    assert.equal((await reqJson(`/wms/receipts/${grnY.json.data.id}/confirm`, "POST", token)).status, 200);

    // Seed manual revaluation today
    const reval = await reqJson("/wms/stock/revalue", "POST", token, {
      warehouse_id: wh1.id,
      product_id: prod.id,
      new_unit_cost: 45,
      effective_date: today,
      reason: "Analytics test revaluation",
    });
    assert.equal(reval.status, 201);

    // Scoped Warehouse Manager restricted strictly to WH1
    wmUser = await createTempUserAndLogin({
      name: "Analytics WM",
      email: `${TAG.toLowerCase()}.wm@test.com`,
      password: "WmDr123@",
      role: "EMPLOYEE",
      companyId: 1,
    });
    const assign = await reqJson("/wms/assignments", "POST", token, {
      user_id: wmUser.user.id,
      warehouse_id: wh1.id,
      all_warehouses: false,
      wms_role: "WAREHOUSE_MANAGER",
      permissions_json: ["read:wmsDashboard", "read:warehouses", "read:stock", "read:wmsReports"],
      is_active: true,
    });
    assert.equal(assign.status, 201);
  });

  after(async () => {
    await deleteTempUsersByEmailPrefix(`${TAG.toLowerCase()}.`);
    await cleanupByTag(TAG);
    await sequelize.close();
  });

  it("keeps catalog KPIs independent of date_preset while filtering movements/receipts across all 7 presets", async () => {
    const dAll = await reqJson("/wms/dashboard?date_preset=all", "GET", token);
    assert.equal(dAll.status, 200);
    assert.equal(dAll.json.data.hasSalesModule, false);
    assert.ok(dAll.json.data.currency, "Dashboard summary should expose currency");

    const baseTotalProducts = dAll.json.data.kpis.totalProducts;
    const baseActiveProducts = dAll.json.data.kpis.activeProducts;

    for (const preset of ["today", "yesterday", "this_week", "this_month", "this_year"]) {
      const res = await reqJson(`/wms/dashboard?date_preset=${preset}`, "GET", token);
      assert.equal(res.status, 200);
      assert.equal(
        res.json.data.kpis.totalProducts,
        baseTotalProducts,
        `totalProducts changed on date_preset=${preset}`
      );
      assert.equal(
        res.json.data.kpis.activeProducts,
        baseActiveProducts,
        `activeProducts changed on date_preset=${preset}`
      );
    }

    // Scoped to wh1 only: yesterday shows the 10-unit receipt; today excludes yesterday's receipt
    const yWh1 = await reqJson(`/wms/dashboard?date_preset=yesterday&warehouse_id=${wh1.id}`, "GET", token);
    const tWh1 = await reqJson(`/wms/dashboard?date_preset=today&warehouse_id=${wh1.id}`, "GET", token);
    const cWh1 = await reqJson(
      `/wms/dashboard?date_preset=custom&from_date=${yesterday}&to_date=${yesterday}&warehouse_id=${wh1.id}`,
      "GET",
      token
    );

    assert.equal(yWh1.json.data.kpis.goodsReceivedCount, 1);
    assert.equal(tWh1.json.data.kpis.goodsReceivedCount, 0);
    assert.equal(cWh1.json.data.kpis.goodsReceivedCount, 1);
  });

  it("aggregates >1000 stock movements accurately via SQL GROUP BY without 1000-row cap", async () => {
    // Batch-insert 1055 movement rows into wh2 via SQL generate_series (cleaned up by warehouse_id in after())
    await sequelize.query(
      `
      INSERT INTO wms_stock_movements (
        movement_number, movement_type, direction, warehouse_id, location_id, product_id,
        input_unit_id, input_qty, conversion_factor, qty_base, signed_qty_base,
        unit_cost, total_cost, balance_before_qty, balance_after_qty, balance_after_avg_cost,
        reference_type, reference_id, idempotency_key, posting_date, posted_at, "createdAt", "updatedAt"
      )
      SELECT
        :prefix || '-' || g::text,
        'adjustment_in',
        'in',
        :whId,
        :locId,
        :prodId,
        :pcsId,
        1,
        1,
        1,
        1,
        10,
        10,
        g - 1,
        g,
        10,
        'bulk_agg_test',
        g,
        :prefix || '-KEY-' || g::text,
        :postingDate,
        NOW(),
        NOW(),
        NOW()
      FROM generate_series(1, 1055) AS g
      `,
      {
        replacements: {
          prefix: `${TAG}-BULK`,
          whId: wh2.locations[0].warehouse_id ?? wh2.id,
          locId: wh2.locations[0].id,
          prodId: prod.id,
          pcsId,
          postingDate: today,
        },
      }
    );

    const dashWh2 = await reqJson(`/wms/dashboard?date_preset=today&warehouse_id=${wh2.id}`, "GET", token);
    assert.equal(dashWh2.status, 200);
    assert.equal(dashWh2.json.data.kpis.totalIncomingQty, 1055);
    assert.equal(dashWh2.json.data.topMovingProducts[0].movements_count, 1055);
    assert.equal(dashWh2.json.data.topMovingProducts[0].total_qty, 1055);

    // Warehouse performance report also reflects full 1055 incoming_qty
    const perfRes = await reqJson(`/wms/reports/warehouse-performance?date_preset=today&warehouse_id=${wh2.id}`, "GET", token);
    assert.equal(perfRes.status, 200);
    assert.equal(perfRes.json.data.rows[0].incoming_qty, 1055);
  });

  it("enforces all 5 report endpoints & Warehouse Manager scoping", async () => {
    for (const path of [
      "/wms/reports/valuation?view=warehouse",
      "/wms/reports/valuation?view=location",
      `/wms/reports/movements?date_preset=all&export=true&warehouse_id=${wh1.id}`,
      `/wms/reports/low-stock?warehouse_id=${wh1.id}`,
      `/wms/reports/warehouse-performance?date_preset=this_month&warehouse_id=${wh1.id}`,
      `/wms/reports/revaluations?date_preset=today&warehouse_id=${wh1.id}`,
    ]) {
      const r = await reqJson(path, "GET", wmUser.token);
      assert.equal(r.status, 200, `WM should access authorized report ${path}`);
    }

    // Revaluation report shows our revaluation record
    const revRpt = await reqJson(`/wms/reports/revaluations?date_preset=today&warehouse_id=${wh1.id}`, "GET", wmUser.token);
    assert.equal(revRpt.json.data.rows.length, 1);
    assert.equal(revRpt.json.data.rows[0].reason, "Analytics test revaluation");

    // WM must receive 403 when querying unauthorized WH2 on dashboard or any report
    assert.equal((await reqJson(`/wms/dashboard?warehouse_id=${wh2.id}`, "GET", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/reports/valuation?warehouse_id=${wh2.id}`, "GET", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/reports/movements?warehouse_id=${wh2.id}`, "GET", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/reports/warehouse-performance?warehouse_id=${wh2.id}`, "GET", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/reports/revaluations?warehouse_id=${wh2.id}`, "GET", wmUser.token)).status, 403);
  });

  it("verifies existing ERP modules (Health, Auth, HR, Attendance, Payroll, Accounting & RBAC) show zero regressions", async () => {
    const healthRes = await fetch(`${API_BASE.replace(/\/api\/v1$/, "")}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson: any = await healthRes.json();
    assert.equal(healthJson.status, "UP");

    for (const erpPath of [
      "/user",
      "/company",
      "/department",
      "/employee",
      "/contract",
      "/attendance",
      "/absence",
      "/leaveRequest",
      "/payrollRun",
      "/account",
      "/accountingPeriod",
      "/journalEntry",
      "/auditLog",
    ]) {
      const res = await reqJson(erpPath, "GET", token);
      assert.equal(res.status, 200, `Existing ERP endpoint ${erpPath} regressed (${res.status})`);
    }

    // Verify existing non-WMS EMPLOYEE cannot access admin ERP or WMS endpoints
    const emp = await loginEmployee();
    assert.equal(emp.user.role, "EMPLOYEE");
    assert.equal((await reqJson("/wms/dashboard", "GET", emp.token)).status, 403);
    assert.equal((await reqJson("/user", "GET", emp.token)).status, 403);
    assert.equal((await reqJson("/payrollRun", "GET", emp.token)).status, 403);

    // Verify no unbalanced WMS journal entries exist anywhere in journal_entries
    const [unbalanced]: any = await sequelize.query(
      `
      SELECT id, posting_number, total_debit, total_credit
      FROM journal_entries
      WHERE is_deleted = false
        AND document_type LIKE 'wms_%'
        AND ABS(COALESCE(total_debit, 0) - COALESCE(total_credit, 0)) > 0.01
      `
    );
    assert.equal(unbalanced.length, 0, `Found unbalanced WMS JEs: ${JSON.stringify(unbalanced)}`);
  });
});
