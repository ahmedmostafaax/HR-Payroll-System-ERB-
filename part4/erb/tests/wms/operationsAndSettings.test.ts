import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import "../../database/Models/relations";
import { sequelize } from "../../database/db.connection";
import {
  cleanupByTag,
  createTempUserAndLogin,
  deleteTempUsersByEmailPrefix,
  getGl1301NetForJes,
  getTodayCairo,
  getWmsSettingsSnapshot,
  loginSuperAdmin,
  reqJson,
  restoreWmsSettings,
} from "./testHelper";

const TAG = "OPTEST";

describe("WMS Dynamic Workflow Settings, Issues, Transfers, Counts, Adjustments & Returns", () => {
  let token = "";
  let pcsId = 0;
  let whA: any;
  let whB: any;
  let locA: any;
  let locB: any;
  let prod: any;
  let sup: any;
  let wmUser: any;
  let settingsSnapshot: any = null;
  const today = getTodayCairo();
  const trackedJeIds: number[] = [];

  before(async () => {
    await sequelize.authenticate();
    await deleteTempUsersByEmailPrefix(`${TAG.toLowerCase()}.`);
    await cleanupByTag(TAG);

    const sa = await loginSuperAdmin();
    token = sa.token;
    settingsSnapshot = await getWmsSettingsSnapshot(token, 1);

    await reqJson("/wms/settings", "PATCH", token, {
      company_id: 1,
      auto_post_gl: true,
      allow_negative_stock: false,
      two_step_transfer: true,
      require_issue_approval: true,
      require_adjustment_approval: true,
    });

    const unitsRes = await reqJson("/wms/units", "GET", token);
    pcsId = unitsRes.json.data.find((u: any) => u.code === "PCS")?.id ?? unitsRes.json.data[0].id;

    whA = (
      await reqJson("/wms/warehouses", "POST", token, {
        code: `${TAG}-WHA`,
        name: "Operations WH A",
        warehouse_type: "main",
        company_id: 1,
      })
    ).json.data;
    locA = whA.locations[0];

    whB = (
      await reqJson("/wms/warehouses", "POST", token, {
        code: `${TAG}-WHB`,
        name: "Operations WH B",
        warehouse_type: "branch",
        company_id: 1,
      })
    ).json.data;
    locB = whB.locations[0];

    sup = (
      await reqJson("/wms/suppliers", "POST", token, {
        code: `${TAG}-SUP`,
        name: "Ops Supplier",
        company_id: 1,
      })
    ).json.data;

    prod = (
      await reqJson("/wms/products", "POST", token, {
        sku: `${TAG}-P1`,
        name: "Ops Product P1",
        base_unit_id: pcsId,
        standard_cost: 50,
      })
    ).json.data;

    // Seed initial 100 PCS @ 50.00 = 5000.00 into WH-A
    const grn = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: whA.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "grni",
      items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, input_qty: 100, unit_cost: 50 }],
    });
    assert.equal(grn.status, 201);
    const conf = await reqJson(`/wms/receipts/${grn.json.data.id}/confirm`, "POST", token);
    assert.equal(conf.status, 200);
    trackedJeIds.push(conf.json.data.journal_entry_id);

    // Create Warehouse Manager WITHOUT approve:stockIssues / approve:stockAdjustments
    wmUser = await createTempUserAndLogin({
      name: "Ops WM Non-Approver",
      email: `${TAG.toLowerCase()}.wm@test.com`,
      password: "WmOps123@",
      role: "EMPLOYEE",
      companyId: 1,
    });
    const assignRes = await reqJson("/wms/assignments", "POST", token, {
      user_id: wmUser.user.id,
      warehouse_id: whA.id,
      all_warehouses: false,
      wms_role: "WAREHOUSE_MANAGER",
      permissions_json: ["read:stock", "manage:stockIssues", "manage:stockAdjustments"],
      is_active: true,
    });
    assert.equal(assignRes.status, 201);
  });

  after(async () => {
    await deleteTempUsersByEmailPrefix(`${TAG.toLowerCase()}.`);
    if (settingsSnapshot) await restoreWmsSettings(token, settingsSnapshot);
    await cleanupByTag(TAG);
    await sequelize.close();
  });

  it("enforces two_step_transfer=false direct transfer vs two_step_transfer=true dispatch/receive", async () => {
    // Case A: two_step_transfer = false -> direct transfer completes on /dispatch without 1302 in-transit JE
    await reqJson("/wms/settings", "PATCH", token, { company_id: 1, two_step_transfer: false });

    const trfDirect = await reqJson("/wms/transfers", "POST", token, {
      source_warehouse_id: whA.id,
      destination_warehouse_id: whB.id,
      transfer_date: today,
      items: [
        {
          product_id: prod.id,
          source_location_id: locA.id,
          destination_location_id: locB.id,
          input_unit_id: pcsId,
          requested_input_qty: 10,
        },
      ],
    });
    assert.equal(trfDirect.status, 201);
    const dispDirect = await reqJson(`/wms/transfers/${trfDirect.json.data.id}/dispatch`, "POST", token);
    assert.equal(dispDirect.status, 200);
    assert.equal(dispDirect.json.data.status, "received");
    assert.equal(dispDirect.json.data.dispatch_journal_entry_id, null);

    // Check WH-B received 10 PCS immediately with 0 incoming_qty
    const whBBal = await reqJson(`/wms/stock/balances?warehouse_id=${whB.id}&product_id=${prod.id}`, "GET", token);
    assert.equal(Number(whBBal.json.data[0].on_hand_qty), 10);
    assert.equal(Number(whBBal.json.data[0].incoming_qty), 0);

    // Reverse direct transfer -> restores 10 PCS back to WH-A
    const revDirect = await reqJson(`/wms/transfers/${trfDirect.json.data.id}/reverse`, "POST", token, {
      reversal_reason: "Reverse 1-step transfer",
    });
    assert.equal(revDirect.status, 200);
    assert.equal(revDirect.json.data.status, "reversed");

    // Re-enable two_step_transfer = true for 2-step workflow test
    await reqJson("/wms/settings", "PATCH", token, { company_id: 1, two_step_transfer: true });
    const trfTwoStep = await reqJson("/wms/transfers", "POST", token, {
      source_warehouse_id: whA.id,
      destination_warehouse_id: whB.id,
      transfer_date: today,
      items: [
        {
          product_id: prod.id,
          source_location_id: locA.id,
          destination_location_id: locB.id,
          input_unit_id: pcsId,
          requested_input_qty: 20,
        },
      ],
    });
    const d2 = await reqJson(`/wms/transfers/${trfTwoStep.json.data.id}/dispatch`, "POST", token);
    assert.equal(d2.status, 200);
    assert.equal(d2.json.data.status, "in_transit");
    trackedJeIds.push(d2.json.data.dispatch_journal_entry_id);

    const r2 = await reqJson(`/wms/transfers/${trfTwoStep.json.data.id}/receive`, "POST", token, {
      receipt_date: today,
    });
    assert.equal(r2.status, 200);
    assert.equal(r2.json.data.status, "received");
    for (const jeId of r2.json.data.receipt_journal_entry_ids || []) trackedJeIds.push(jeId);
  });

  it("enforces require_issue_approval enabled & disabled + prevents direct API bypass", async () => {
    await reqJson("/wms/settings", "PATCH", token, { company_id: 1, require_issue_approval: true });

    // Create two draft issues as WM (who lacks approve:stockIssues)
    const iss1Res = await reqJson("/wms/issues", "POST", wmUser.token, {
      warehouse_id: whA.id,
      issue_date: today,
      issue_purpose: "internal_consumption",
      items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, input_qty: 5 }],
    });
    assert.equal(iss1Res.status, 201);
    const iss1Id = iss1Res.json.data.id;

    // WM cannot bypass via /confirm on draft (403) nor admin on unsubmitted draft (400)
    assert.equal((await reqJson(`/wms/issues/${iss1Id}/confirm`, "POST", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/issues/${iss1Id}/confirm`, "POST", token)).status, 400);
    assert.equal((await reqJson(`/wms/issues/${iss1Id}/approve`, "POST", token)).status, 400);

    // WM submits -> pending_approval, still cannot /confirm (403) or /approve (403)
    const sub1 = await reqJson(`/wms/issues/${iss1Id}/submit`, "POST", wmUser.token);
    assert.equal(sub1.status, 200);
    assert.equal(sub1.json.data.status, "pending_approval");
    assert.equal((await reqJson(`/wms/issues/${iss1Id}/confirm`, "POST", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/issues/${iss1Id}/approve`, "POST", wmUser.token)).status, 403);

    // SuperAdmin rejects iss1 with reason
    const rej1 = await reqJson(`/wms/issues/${iss1Id}/reject`, "POST", token, {
      rejection_reason: "Exceeds department budget",
    });
    assert.equal(rej1.status, 200);
    assert.equal(rej1.json.data.status, "rejected");
    assert.equal(rej1.json.data.rejection_reason, "Exceeds department budget");

    // Issue 2: draft -> submit -> SuperAdmin approve -> confirmed (deducts 5 PCS @ 50 = 250)
    const iss2 = (
      await reqJson("/wms/issues", "POST", wmUser.token, {
        warehouse_id: whA.id,
        issue_date: today,
        items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, input_qty: 5 }],
      })
    ).json.data;
    assert.equal((await reqJson(`/wms/issues/${iss2.id}/submit`, "POST", wmUser.token)).status, 200);
    const app2 = await reqJson(`/wms/issues/${iss2.id}/approve`, "POST", token);
    assert.equal(app2.status, 200);
    assert.equal(app2.json.data.status, "confirmed");
    trackedJeIds.push(app2.json.data.journal_entry_id);

    // Disable require_issue_approval -> WM direct /confirm works immediately
    await reqJson("/wms/settings", "PATCH", token, { company_id: 1, require_issue_approval: false });
    const iss3 = (
      await reqJson("/wms/issues", "POST", wmUser.token, {
        warehouse_id: whA.id,
        issue_date: today,
        items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, input_qty: 5 }],
      })
    ).json.data;
    const conf3 = await reqJson(`/wms/issues/${iss3.id}/confirm`, "POST", wmUser.token);
    assert.equal(conf3.status, 200);
    assert.equal(conf3.json.data.status, "confirmed");
    trackedJeIds.push(conf3.json.data.journal_entry_id);

    // Test Issue Return referencing iss3 (cannot return > 5, can return 2 PCS @ 50 = 100)
    const badRet = await reqJson("/wms/returns", "POST", token, {
      return_type: "issue_return",
      warehouse_id: whA.id,
      source_issue_id: iss3.id,
      return_date: today,
      items: [
        {
          product_id: prod.id,
          location_id: locA.id,
          source_issue_item_id: conf3.json.data.items[0].id,
          input_unit_id: pcsId,
          input_qty: 6,
        },
      ],
    });
    assert.equal(badRet.status, 400);

    const goodRet = await reqJson("/wms/returns", "POST", token, {
      return_type: "issue_return",
      warehouse_id: whA.id,
      source_issue_id: iss3.id,
      return_date: today,
      items: [
        {
          product_id: prod.id,
          location_id: locA.id,
          source_issue_item_id: conf3.json.data.items[0].id,
          input_unit_id: pcsId,
          input_qty: 2,
        },
      ],
    });
    assert.equal(goodRet.status, 201);
    const confRet = await reqJson(`/wms/returns/${goodRet.json.data.id}/confirm`, "POST", token);
    assert.equal(confRet.status, 200);
    assert.equal(Number(confRet.json.data.total_cost), 100);
    trackedJeIds.push(confRet.json.data.journal_entry_id);
  });

  it("enforces require_adjustment_approval enabled & disabled + Physical Count & Purchase Return + full GL/Ledger reconciliation", async () => {
    await reqJson("/wms/settings", "PATCH", token, { company_id: 1, require_adjustment_approval: true });

    // 1. Physical Count: WH-A currently has 100 - 20(trf) - 5(iss2) - 5(iss3) + 2(ret) = 72 PCS. Count 70 (-2 shrinkage)
    const pc = await reqJson("/wms/physical-counts", "POST", token, {
      warehouse_id: whA.id,
      count_date: today,
      items: [{ product_id: prod.id, location_id: locA.id, counted_qty: 70 }],
    });
    assert.equal(pc.status, 201);
    assert.equal((await reqJson(`/wms/physical-counts/${pc.json.data.id}/complete`, "POST", token)).status, 200);
    const genAdj = await reqJson(`/wms/physical-counts/${pc.json.data.id}/generate-adjustment`, "POST", token);
    assert.equal(genAdj.status, 201);
    const pcAdjId = genAdj.json.data.adjustment.id;
    assert.equal(genAdj.json.data.adjustment.status, "pending_approval");

    // Non-approver WM cannot bypass approval via /approve or /confirm (403); SuperAdmin approves (200)
    assert.equal((await reqJson(`/wms/adjustments/${pcAdjId}/approve`, "POST", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/adjustments/${pcAdjId}/confirm`, "POST", wmUser.token)).status, 403);
    const pcAdjApp = await reqJson(`/wms/adjustments/${pcAdjId}/approve`, "POST", token);
    assert.equal(pcAdjApp.status, 200);
    assert.equal(pcAdjApp.json.data.status, "confirmed");
    trackedJeIds.push(pcAdjApp.json.data.journal_entry_id);

    // 2. Manual draft adjustment with require_adjustment_approval=true: direct /approve and /confirm on draft MUST fail (400/403)!
    const manAdj = await reqJson("/wms/adjustments", "POST", wmUser.token, {
      warehouse_id: whA.id,
      adjustment_date: today,
      adjustment_type: "positive",
      reason: "Found extra unit during audit",
      items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, direction: "in", input_qty: 1, unit_cost: 50 }],
    });
    assert.equal(manAdj.status, 201);
    assert.equal(manAdj.json.data.status, "draft");
    const manAdjId = manAdj.json.data.id;

    assert.equal((await reqJson(`/wms/adjustments/${manAdjId}/approve`, "POST", token)).status, 400);
    assert.equal((await reqJson(`/wms/adjustments/${manAdjId}/confirm`, "POST", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/adjustments/${manAdjId}/confirm`, "POST", token)).status, 400);

    // Submit -> SuperAdmin Approve -> confirmed (+1 PCS = +50.00 -> 71 PCS)
    assert.equal((await reqJson(`/wms/adjustments/${manAdjId}/submit`, "POST", wmUser.token)).status, 200);
    const manAdjApp = await reqJson(`/wms/adjustments/${manAdjId}/approve`, "POST", token);
    assert.equal(manAdjApp.status, 200);
    assert.equal(manAdjApp.json.data.status, "confirmed");
    trackedJeIds.push(manAdjApp.json.data.journal_entry_id);

    // Rejection workflow preserves stock & records rejection_reason
    const rejAdj = (
      await reqJson("/wms/adjustments", "POST", wmUser.token, {
        warehouse_id: whA.id,
        adjustment_date: today,
        adjustment_type: "positive",
        reason: "Unverified count",
        items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, direction: "in", input_qty: 99, unit_cost: 50 }],
      })
    ).json.data;
    assert.equal((await reqJson(`/wms/adjustments/${rejAdj.id}/submit`, "POST", wmUser.token)).status, 200);
    const rejRes = await reqJson(`/wms/adjustments/${rejAdj.id}/reject`, "POST", token, {
      rejection_reason: "Invalid physical evidence",
    });
    assert.equal(rejRes.status, 200);
    assert.equal(rejRes.json.data.status, "rejected");
    assert.equal(rejRes.json.data.rejection_reason, "Invalid physical evidence");

    // 3. Disable require_adjustment_approval -> WM direct /confirm works (+2 PCS @ 50 = +100.00 -> 73 PCS)
    await reqJson("/wms/settings", "PATCH", token, { company_id: 1, require_adjustment_approval: false });
    const adjDirect = await reqJson("/wms/adjustments", "POST", wmUser.token, {
      warehouse_id: whA.id,
      adjustment_date: today,
      adjustment_type: "positive",
      reason: "Found surplus bin",
      items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, direction: "in", input_qty: 2, unit_cost: 50 }],
    });
    assert.equal(adjDirect.status, 201);
    const adjConf = await reqJson(`/wms/adjustments/${adjDirect.json.data.id}/confirm`, "POST", wmUser.token);
    assert.equal(adjConf.status, 200);
    assert.equal(adjConf.json.data.status, "confirmed");
    trackedJeIds.push(adjConf.json.data.journal_entry_id);

    // 4. Purchase Return (5 PCS from WH-A @ 50 = 250 -> 68 PCS)
    const pr = await reqJson("/wms/returns", "POST", token, {
      return_type: "purchase_return",
      warehouse_id: whA.id,
      supplier_id: sup.id,
      return_date: today,
      accounting_mode: "grni",
      items: [{ product_id: prod.id, location_id: locA.id, input_unit_id: pcsId, input_qty: 5, unit_cost: 50 }],
    });
    assert.equal(pr.status, 201);
    const prConf = await reqJson(`/wms/returns/${pr.json.data.id}/confirm`, "POST", token);
    assert.equal(prConf.status, 200);
    trackedJeIds.push(prConf.json.data.journal_entry_id);

    // Final Ledger-to-Balance and GL 1301 Reconciliation across WH-A + WH-B!
    // WH-A: 70 - 2? (already counted 70 above) + 3 - 5 = 68 PCS. WH-B: 20 PCS. Combined = 88 PCS @ 50.00 = 4400.00.
    const [balRows]: any = await sequelize.query(
      `SELECT COALESCE(SUM(on_hand_qty), 0) AS bal_qty FROM wms_stock_balances WHERE warehouse_id IN (:whIds)`,
      { replacements: { whIds: [whA.id, whB.id] } }
    );
    const [movRows]: any = await sequelize.query(
      `SELECT COALESCE(SUM(signed_qty_base), 0) AS mov_qty FROM wms_stock_movements WHERE warehouse_id IN (:whIds)`,
      { replacements: { whIds: [whA.id, whB.id] } }
    );
    const [costRows]: any = await sequelize.query(
      `SELECT COALESCE(SUM(total_on_hand_qty), 0) AS cost_qty, COALESCE(SUM(total_value), 0) AS val FROM wms_warehouse_product_costs WHERE warehouse_id IN (:whIds)`,
      { replacements: { whIds: [whA.id, whB.id] } }
    );

    assert.equal(Number(balRows[0].bal_qty), 88);
    assert.equal(Number(movRows[0].mov_qty), 88);
    assert.equal(Number(costRows[0].cost_qty), 88);
    assert.equal(Number(costRows[0].val), 4400);

    const gl1301Net = await getGl1301NetForJes(trackedJeIds);
    assert.equal(gl1301Net, 4400, "GL account 1301 net across all operations must equal 4400.00");
  });
});
