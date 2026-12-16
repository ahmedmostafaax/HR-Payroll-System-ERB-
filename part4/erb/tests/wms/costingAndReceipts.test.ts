import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import "../../database/Models/relations";
import AccountingPeriod from "../../database/Models/accounting_periods";
import { sequelize } from "../../database/db.connection";
import {
  cleanupByTag,
  getGl1301NetForJes,
  getTodayCairo,
  getWmsSettingsSnapshot,
  loginSuperAdmin,
  reqJson,
  restoreWmsSettings,
} from "./testHelper";

const TAG = "CRTEST";

describe("WMS Inventory Engine, Moving WAC, Manual Revaluation, Negative Stock & Closed-Period Reversals", () => {
  let token = "";
  let pcsId = 0;
  let boxId = 0;
  let wh: any;
  let locId = 0;
  let prod: any;
  let zeroProd: any;
  let sup: any;
  let settingsSnapshot: any = null;
  const today = getTodayCairo();
  const TEST_CLOSED_YEAR = 2098;
  const TEST_CLOSED_MONTH = 4;
  const TEST_CLOSED_DATE = "2098-04-15";

  before(async () => {
    await sequelize.authenticate();
    await sequelize.query(`DELETE FROM accounting_periods WHERE year = :y AND month = :m`, {
      replacements: { y: TEST_CLOSED_YEAR, m: TEST_CLOSED_MONTH },
    });
    await cleanupByTag(TAG);

    const sa = await loginSuperAdmin();
    token = sa.token;
    settingsSnapshot = await getWmsSettingsSnapshot(token, 1);

    await reqJson("/wms/settings", "PATCH", token, {
      company_id: 1,
      auto_post_gl: true,
      allow_negative_stock: false,
      require_issue_approval: false,
    });

    const unitsRes = await reqJson("/wms/units", "GET", token);
    pcsId = unitsRes.json.data.find((u: any) => u.code === "PCS")?.id ?? unitsRes.json.data[0].id;
    boxId = (
      await reqJson("/wms/units", "POST", token, {
        code: `${TAG}BX`,
        name: "CR Carton",
        decimal_precision: 2,
      })
    ).json.data.id;

    wh = (
      await reqJson("/wms/warehouses", "POST", token, {
        code: `${TAG}-WH1`,
        name: "Costing & Receipts Test WH",
        warehouse_type: "main",
        company_id: 1,
      })
    ).json.data;
    locId = wh.locations[0].id;

    sup = (
      await reqJson("/wms/suppliers", "POST", token, {
        code: `${TAG}-SUP`,
        name: "Costing Test Supplier",
        company_id: 1,
      })
    ).json.data;

    prod = (
      await reqJson("/wms/products", "POST", token, {
        sku: `${TAG}-P1`,
        name: "Weighted Cost Item",
        base_unit_id: pcsId,
        standard_cost: 100,
        selling_price: 250,
      })
    ).json.data;

    zeroProd = (
      await reqJson("/wms/products", "POST", token, {
        sku: `${TAG}-ZERO`,
        name: "Zero Stock Item",
        base_unit_id: pcsId,
      })
    ).json.data;

    await reqJson("/wms/units/conversions", "POST", token, {
      product_id: prod.id,
      from_unit_id: boxId,
      to_unit_id: pcsId,
      conversion_factor: 5,
    });
  });

  after(async () => {
    await sequelize.query(`DELETE FROM accounting_periods WHERE year = :y AND month = :m`, {
      replacements: { y: TEST_CLOSED_YEAR, m: TEST_CLOSED_MONTH },
    });
    if (settingsSnapshot) await restoreWmsSettings(token, settingsSnapshot);
    await cleanupByTag(TAG);
    await sequelize.close();
  });

  it("computes Moving WAC across multi-price & converted-unit receipts, revalues all stock, snapshots issues & reconciles GL 1301", async () => {
    const trackedJeIds: number[] = [];

    // 1. Draft GRN -> edit draft -> confirm 10 PCS @ 100 = 1000.00
    const g1 = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "grni",
      items: [{ product_id: prod.id, location_id: locId, input_unit_id: pcsId, input_qty: 8, unit_cost: 90 }],
    });
    assert.equal(g1.status, 201);
    const editG1 = await reqJson(`/wms/receipts/${g1.json.data.id}`, "PATCH", token, {
      notes: "Edited draft GRN",
      items: [{ product_id: prod.id, location_id: locId, input_unit_id: pcsId, input_qty: 10, unit_cost: 100 }],
    });
    assert.equal(editG1.status, 200);

    // Concurrent duplicate confirm test: only 1 succeeds (200), duplicate rejects (409)
    const [c1, c2] = await Promise.all([
      reqJson(`/wms/receipts/${g1.json.data.id}/confirm`, "POST", token),
      reqJson(`/wms/receipts/${g1.json.data.id}/confirm`, "POST", token),
    ]);
    const statuses = [c1.status, c2.status].sort();
    assert.deepEqual(statuses, [200, 409]);
    const confirmedG1 = c1.status === 200 ? c1.json.data : c2.json.data;
    trackedJeIds.push(confirmedG1.journal_entry_id);

    // 2. Receive 5 PCS @ 150 = 750.00 -> Total 15 PCS @ 1750.00, WAC = 116.6667
    const g2 = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "grni",
      items: [{ product_id: prod.id, location_id: locId, input_unit_id: pcsId, input_qty: 5, unit_cost: 150 }],
    });
    const g2Conf = await reqJson(`/wms/receipts/${g2.json.data.id}/confirm`, "POST", token);
    assert.equal(g2Conf.status, 200);
    trackedJeIds.push(g2Conf.json.data.journal_entry_id);

    // Receive fractional converted 1.5 BOX (= 7.5 PCS) @ 123.45 / box (= 185.18) -> 22.5 PCS total = 1935.18
    const g3 = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "ap",
      items: [{ product_id: prod.id, location_id: locId, input_unit_id: boxId, input_qty: 1.5, unit_cost: 123.45 }],
    });
    const g3Conf = await reqJson(`/wms/receipts/${g3.json.data.id}/confirm`, "POST", token);
    assert.equal(g3Conf.status, 200);
    trackedJeIds.push(g3Conf.json.data.journal_entry_id);

    // 3. Reject zero-stock revaluation
    const badZeroRev = await reqJson("/wms/stock/revalue", "POST", token, {
      warehouse_id: wh.id,
      product_id: zeroProd.id,
      new_unit_cost: 50,
      effective_date: today,
      reason: "Zero stock must reject",
    });
    assert.equal(badZeroRev.status, 400);

    // 4. Manual revaluation of remaining 22.5 PCS to 150.00/PCS -> total_value = 3375.00
    const revRes = await reqJson("/wms/stock/revalue", "POST", token, {
      warehouse_id: wh.id,
      product_id: prod.id,
      new_unit_cost: 150,
      effective_date: today,
      reason: "Manual replacement cost update",
    });
    assert.equal(revRes.status, 201);
    trackedJeIds.push(revRes.json.data.journal_entry_id);

    // Historical GRN1 line unchanged (still 100.00)
    const checkG1 = await reqJson(`/wms/receipts/${g1.json.data.id}`, "GET", token);
    assert.equal(Number(checkG1.json.data.items[0].base_unit_cost), 100);

    // 5. Reject negative-stock issue > 22.5 PCS
    const negIss = await reqJson("/wms/issues", "POST", token, {
      warehouse_id: wh.id,
      issue_date: today,
      items: [{ product_id: prod.id, location_id: locId, input_unit_id: pcsId, input_qty: 23 }],
    });
    assert.equal(negIss.status, 201);
    const negConf = await reqJson(`/wms/issues/${negIss.json.data.id}/confirm`, "POST", token);
    assert.equal(negConf.status, 422);

    // Issue 2.5 PCS at revalued cost 150.00 -> 375.00 out, 20 PCS = 3000.00 remaining
    const issRes = await reqJson("/wms/issues", "POST", token, {
      warehouse_id: wh.id,
      issue_date: today,
      items: [{ product_id: prod.id, location_id: locId, input_unit_id: pcsId, input_qty: 2.5 }],
    });
    assert.equal(issRes.status, 201);
    const issConf = await reqJson(`/wms/issues/${issRes.json.data.id}/confirm`, "POST", token);
    assert.equal(issConf.status, 200);
    assert.equal(Number(issConf.json.data.total_cost), 375);
    trackedJeIds.push(issConf.json.data.journal_entry_id);

    const stockDetails = await reqJson(`/wms/stock/products/${prod.id}`, "GET", token);
    assert.equal(Number(stockDetails.json.data.summary.total_on_hand_qty), 20);
    assert.equal(Number(stockDetails.json.data.summary.total_inventory_value), 3000);

    const gl1301Net = await getGl1301NetForJes(trackedJeIds);
    assert.equal(gl1301Net, 3000, "GL account 1301 must match subledger value 3000.00");
  });

  it("blocks reversals in closed accounting periods even when auto_post_gl is false (journal_entry_id=null)", async () => {
    // Ensure closed test month is initially open while confirming GRNs
    const gGlOn = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh.id,
      supplier_id: sup.id,
      receipt_date: TEST_CLOSED_DATE,
      accounting_mode: "grni",
      items: [{ product_id: zeroProd.id, location_id: locId, input_unit_id: pcsId, input_qty: 4, unit_cost: 25 }],
    });
    assert.equal(gGlOn.status, 201);
    assert.equal((await reqJson(`/wms/receipts/${gGlOn.json.data.id}/confirm`, "POST", token)).status, 200);

    // Create another GRN with auto_post_gl = false (journal_entry_id = null)
    await reqJson("/wms/settings", "PATCH", token, { company_id: 1, auto_post_gl: false });
    const gGlOff = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh.id,
      supplier_id: sup.id,
      receipt_date: TEST_CLOSED_DATE,
      accounting_mode: "grni",
      items: [{ product_id: zeroProd.id, location_id: locId, input_unit_id: pcsId, input_qty: 3, unit_cost: 25 }],
    });
    assert.equal(gGlOff.status, 201);
    const confOff = await reqJson(`/wms/receipts/${gGlOff.json.data.id}/confirm`, "POST", token);
    assert.equal(confOff.status, 200);
    assert.equal(confOff.json.data.journal_entry_id, null);

    // Close TEST_CLOSED_YEAR-TEST_CLOSED_MONTH
    await AccountingPeriod.create({
      year: TEST_CLOSED_YEAR,
      month: TEST_CLOSED_MONTH,
      status: "closed",
      is_deleted: false,
    });

    // Both reversals MUST reject (403), including when journal_entry_id is null!
    const revOn = await reqJson(`/wms/receipts/${gGlOn.json.data.id}/reverse`, "POST", token, {
      reversal_reason: "Closed period reversal must fail",
    });
    assert.equal(revOn.status, 403);

    const revOff = await reqJson(`/wms/receipts/${gGlOff.json.data.id}/reverse`, "POST", token, {
      reversal_reason: "Closed period reversal without JE must still fail",
    });
    assert.equal(revOff.status, 403);
  });
});
