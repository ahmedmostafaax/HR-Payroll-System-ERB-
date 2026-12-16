import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import "../../database/Models/relations";
import { sequelize } from "../../database/db.connection";
import { PostingLockService } from "../../src/services/posting/postingLock.service";
import {
  cleanupByTag,
  getGl1301NetForJes,
  getJeSummary,
  getTodayCairo,
  getWmsSettingsSnapshot,
  loginSuperAdmin,
  reqJson,
  restoreWmsSettings,
} from "./testHelper";

const TAG = "P1TEST";

describe("Priority 1 — High-Severity Inventory, Transfers, Precision & Concurrency", () => {
  let token = "";
  let pcsId = 0;
  let whA: any;
  let whB: any;
  let locA1: any;
  let locA2: any;
  let locB0: any;
  let locB1: any;
  let locB2: any;
  let prod: any;
  let fracProd: any;
  let sup: any;
  let settingsSnapshot: any = null;
  const today = getTodayCairo();

  before(async () => {
    await sequelize.authenticate();
    await cleanupByTag(TAG);

    const sa = await loginSuperAdmin();
    token = sa.token;
    settingsSnapshot = await getWmsSettingsSnapshot(token, 1);

    // Ensure 2-step transfer & auto_post_gl active cleanly
    await reqJson("/wms/settings", "PATCH", token, {
      company_id: 1,
      two_step_transfer: true,
      auto_post_gl: true,
      allow_negative_stock: false,
      require_issue_approval: false,
      require_adjustment_approval: true,
    });

    const unitsRes = await reqJson("/wms/units", "GET", token);
    pcsId = unitsRes.json.data.find((u: any) => u.code === "PCS")?.id ?? unitsRes.json.data[0].id;

    const whARes = await reqJson("/wms/warehouses", "POST", token, {
      code: `${TAG}-WHA`,
      name: "P1 Test Warehouse A",
      warehouse_type: "main",
      company_id: 1,
    });
    assert.equal(whARes.status, 201);
    whA = whARes.json.data;
    locA1 = whA.locations[0];

    const locA2Res = await reqJson(`/wms/warehouses/${whA.id}/locations`, "POST", token, {
      code: "A-BIN2",
      name: "A Bin 2",
      location_type: "storage",
    });
    assert.equal(locA2Res.status, 201);
    locA2 = locA2Res.json.data;

    const whBRes = await reqJson("/wms/warehouses", "POST", token, {
      code: `${TAG}-WHB`,
      name: "P1 Test Warehouse B",
      warehouse_type: "branch",
      company_id: 1,
    });
    assert.equal(whBRes.status, 201);
    whB = whBRes.json.data;
    locB0 = whB.locations[0];

    locB1 = (
      await reqJson(`/wms/warehouses/${whB.id}/locations`, "POST", token, {
        code: "B-BIN1",
        name: "Bin B1",
        location_type: "storage",
      })
    ).json.data;
    locB2 = (
      await reqJson(`/wms/warehouses/${whB.id}/locations`, "POST", token, {
        code: "B-BIN2",
        name: "Bin B2",
        location_type: "storage",
      })
    ).json.data;

    prod = (
      await reqJson("/wms/products", "POST", token, {
        sku: `${TAG}-SKU-1`,
        name: "P1 Transfer Product",
        base_unit_id: pcsId,
        standard_cost: 50,
        selling_price: 200,
        company_id: 1,
      })
    ).json.data;

    fracProd = (
      await reqJson("/wms/products", "POST", token, {
        sku: `${TAG}-FRAC-1`,
        name: "P1 Fractional Product",
        base_unit_id: pcsId,
        standard_cost: 0.03,
        selling_price: 5,
        company_id: 1,
      })
    ).json.data;

    sup = (
      await reqJson("/wms/suppliers", "POST", token, {
        code: `${TAG}-SUP-1`,
        name: "P1 Supplier",
        company_id: 1,
      })
    ).json.data;

    // Seed 50 PCS @ 100 = 5000 into WH-A locA1
    const grn = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: whA.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "grni",
      items: [{ product_id: prod.id, location_id: locA1.id, input_unit_id: pcsId, input_qty: 50, unit_cost: 100 }],
    });
    assert.equal(grn.status, 201);
    assert.equal((await reqJson(`/wms/receipts/${grn.json.data.id}/confirm`, "POST", token)).status, 200);
  });

  after(async () => {
    if (settingsSnapshot) await restoreWmsSettings(token, settingsSnapshot);
    await cleanupByTag(TAG);
    await sequelize.close();
  });

  it("1A & 1B: Partial transfer receipts across multiple destination bins (B1, B2, B0) leave 0 orphaned incoming_qty & reverse ALL receipt JEs cleanly", async () => {
    // Dispatch 10 PCS from WH-A to WH-B planned locB0
    const trfRes = await reqJson("/wms/transfers", "POST", token, {
      source_warehouse_id: whA.id,
      destination_warehouse_id: whB.id,
      transfer_date: today,
      items: [
        {
          product_id: prod.id,
          source_location_id: locA1.id,
          destination_location_id: locB0.id,
          input_unit_id: pcsId,
          requested_input_qty: 10,
        },
      ],
    });
    assert.equal(trfRes.status, 201);
    const trfId = trfRes.json.data.id;
    const itemId = trfRes.json.data.items[0].id;

    const dispRes = await reqJson(`/wms/transfers/${trfId}/dispatch`, "POST", token);
    assert.equal(dispRes.status, 200);
    const dispJeId = dispRes.json.data.dispatch_journal_entry_id;

    // Batch 1: receive 3 PCS into overridden locB1
    const r1 = await reqJson(`/wms/transfers/${trfId}/receive`, "POST", token, {
      receipt_date: today,
      items: [{ transfer_item_id: itemId, received_input_qty: 3, damaged_input_qty: 0, destination_location_id: locB1.id }],
    });
    assert.equal(r1.status, 200);
    assert.equal(r1.json.data.status, "partially_received");

    // Batch 2: receive 4 PCS into overridden locB2
    const r2 = await reqJson(`/wms/transfers/${trfId}/receive`, "POST", token, {
      receipt_date: today,
      items: [{ transfer_item_id: itemId, received_input_qty: 4, damaged_input_qty: 0, destination_location_id: locB2.id }],
    });
    assert.equal(r2.status, 200);
    assert.equal(r2.json.data.status, "partially_received");

    // Batch 3: receive final 3 PCS into locB0
    const r3 = await reqJson(`/wms/transfers/${trfId}/receive`, "POST", token, {
      receipt_date: today,
      items: [{ transfer_item_id: itemId, received_input_qty: 3, damaged_input_qty: 0, destination_location_id: locB0.id }],
    });
    assert.equal(r3.status, 200);
    assert.equal(r3.json.data.status, "received");
    assert.equal(r3.json.data.receipt_journal_entry_ids.length, 3);

    // Verify all 3 bins in WH-B have exact quantities AND ZERO orphaned incoming_qty!
    const [bRows]: any = await sequelize.query(
      `SELECT location_id, on_hand_qty, incoming_qty FROM wms_stock_balances WHERE warehouse_id = :whB AND product_id = :p`,
      { replacements: { whB: whB.id, p: prod.id } }
    );
    const byLoc = new Map<number, { onHand: number; incoming: number }>(
      bRows.map((x: any) => [Number(x.location_id), { onHand: Number(x.on_hand_qty), incoming: Number(x.incoming_qty) }])
    );
    assert.equal(byLoc.get(locB1.id)?.onHand, 3);
    assert.equal(byLoc.get(locB2.id)?.onHand, 4);
    assert.equal(byLoc.get(locB0.id)?.onHand, 3);
    for (const [lid, val] of byLoc.entries()) {
      assert.equal(val.incoming, 0, `Orphaned incoming_qty on bin ${lid}: ${val.incoming}`);
    }

    // Cancel ONE receipt JE manually to simulate a partially already-reversed JE edge case? First test normal full reversal of all 3 batches!
    const allRecJeIds: number[] = r3.json.data.receipt_journal_entry_ids;
    const revRes = await reqJson(`/wms/transfers/${trfId}/reverse`, "POST", token, {
      reversal_reason: "Multi-batch transfer reversal verification",
    });
    assert.equal(revRes.status, 200);
    assert.equal(revRes.json.data.status, "reversed");

    // Duplicate reversal must fail with 409
    const dupRev = await reqJson(`/wms/transfers/${trfId}/reverse`, "POST", token, {
      reversal_reason: "Duplicate attempt",
    });
    assert.equal(dupRev.status, 409);

    // Every single receipt JE AND dispatch JE must be marked cancelled (none left active 'posted')
    for (const jeId of [dispJeId, ...allRecJeIds]) {
      const { je } = await getJeSummary(jeId);
      assert.equal(je.status, "cancelled", `JE #${jeId} was left '${je.status}' after full transfer reversal!`);
    }

    // Net 1301 GL across dispatch + receipt + reversal JEs must be 0.00!
    const allJeIds = [dispJeId, ...allRecJeIds, ...revRes.json.data.reversal_journal_entry_ids];
    assert.equal(await getGl1301NetForJes(allJeIds), 0);

    // Verify WH-B has 0 qty across all 3 bins and WH-A is back to 50
    const [bAfter]: any = await sequelize.query(
      `SELECT SUM(on_hand_qty) AS qty FROM wms_stock_balances WHERE warehouse_id = :whB AND product_id = :p`,
      { replacements: { whB: whB.id, p: prod.id } }
    );
    assert.equal(Number(bAfter[0]?.qty || 0), 0);
  });

  it("1A partial-received + one pre-cancelled JE reversal & 1E reversal_of_movement_id", async () => {
    const trfRes = await reqJson("/wms/transfers", "POST", token, {
      source_warehouse_id: whA.id,
      destination_warehouse_id: whB.id,
      transfer_date: today,
      items: [{ product_id: prod.id, source_location_id: locA1.id, destination_location_id: locB0.id, input_unit_id: pcsId, requested_input_qty: 6 }],
    });
    const trfId = trfRes.json.data.id;
    const itemId = trfRes.json.data.items[0].id;
    await reqJson(`/wms/transfers/${trfId}/dispatch`, "POST", token);

    const rec1 = await reqJson(`/wms/transfers/${trfId}/receive`, "POST", token, {
      receipt_date: today,
      items: [{ transfer_item_id: itemId, received_input_qty: 2, destination_location_id: locB1.id }],
    });
    assert.equal(rec1.status, 200);
    const rec2 = await reqJson(`/wms/transfers/${trfId}/receive`, "POST", token, {
      receipt_date: today,
      items: [{ transfer_item_id: itemId, received_input_qty: 2, destination_location_id: locB2.id }],
    });
    assert.equal(rec2.status, 200);
    assert.equal(rec2.json.data.status, "partially_received");

    // Mark rec1's JE cancelled prior to transfer reversal to confirm graceful skip
    const je1 = rec1.json.data.receipt_journal_entry_ids[0];
    await sequelize.query(`UPDATE journal_entries SET status = 'cancelled' WHERE id = :id`, { replacements: { id: je1 } });

    const revRes = await reqJson(`/wms/transfers/${trfId}/reverse`, "POST", token, {
      reversal_reason: "Reverse partially_received transfer with 1 pre-cancelled JE",
    });
    assert.equal(revRes.status, 200);

    // Check remaining incoming_qty on locB0 is 0 and reversal movements link reversal_of_movement_id
    const [bRows]: any = await sequelize.query(
      `SELECT SUM(incoming_qty) AS inc, SUM(on_hand_qty) AS oh FROM wms_stock_balances WHERE warehouse_id = :whB AND product_id = :p`,
      { replacements: { whB: whB.id, p: prod.id } }
    );
    assert.equal(Number(bRows[0]?.inc || 0), 0);
    assert.equal(Number(bRows[0]?.oh || 0), 0);

    const [revMovs]: any = await sequelize.query(
      `SELECT id, reversal_of_movement_id, idempotency_key FROM wms_stock_movements WHERE reference_type = 'stock_transfer' AND reference_id = :trfId AND idempotency_key LIKE 'TRF-REV-%'`,
      { replacements: { trfId } }
    );
    assert.ok(revMovs.length >= 3);
    for (const rm of revMovs) {
      assert.ok(Number(rm.reversal_of_movement_id) > 0, `Movement ${rm.idempotency_key} dropped reversal_of_movement_id!`);
    }
  });

  it("1C: Same-warehouse damaged transfer posts DR 54002 / CR 1301 and reverses cleanly, while undamaged skips GL", async () => {
    // 1) Undamaged same-WH bin transfer -> no GL
    const cleanTrf = await reqJson("/wms/transfers", "POST", token, {
      source_warehouse_id: whA.id,
      destination_warehouse_id: whA.id,
      transfer_date: today,
      items: [{ product_id: prod.id, source_location_id: locA1.id, destination_location_id: locA2.id, input_unit_id: pcsId, requested_input_qty: 2 }],
    });
    assert.equal(cleanTrf.status, 201);
    const d1 = await reqJson(`/wms/transfers/${cleanTrf.json.data.id}/dispatch`, "POST", token);
    assert.equal(d1.json.data.dispatch_journal_entry_id, null);
    const r1 = await reqJson(`/wms/transfers/${cleanTrf.json.data.id}/receive`, "POST", token, {});
    assert.equal(r1.status, 200);
    assert.equal(r1.json.data.receipt_journal_entry_id, null);

    // 2) Damaged same-WH transfer (3 good + 2 damaged @ 100 -> 200 loss DR 54002 / CR 1301)
    const dmgTrf = await reqJson("/wms/transfers", "POST", token, {
      source_warehouse_id: whA.id,
      destination_warehouse_id: whA.id,
      transfer_date: today,
      items: [{ product_id: prod.id, source_location_id: locA1.id, destination_location_id: locA2.id, input_unit_id: pcsId, requested_input_qty: 5 }],
    });
    const dmgTrfId = dmgTrf.json.data.id;
    const dmgItemId = dmgTrf.json.data.items[0].id;
    await reqJson(`/wms/transfers/${dmgTrfId}/dispatch`, "POST", token);

    const dmgRec = await reqJson(`/wms/transfers/${dmgTrfId}/receive`, "POST", token, {
      receipt_date: today,
      items: [{ transfer_item_id: dmgItemId, received_input_qty: 3, damaged_input_qty: 2 }],
    });
    assert.equal(dmgRec.status, 200);
    const dmgJeId = dmgRec.json.data.receipt_journal_entry_id;
    assert.ok(dmgJeId > 0, "Same-warehouse damaged transfer failed to post GL loss entry!");

    const { je, lines } = await getJeSummary(dmgJeId);
    assert.equal(je.status, "posted");
    const dr54002 = lines.find((l: any) => l.account_code === "54002" && Number(l.debit) === 200);
    const cr1301 = lines.find((l: any) => l.account_code === "1301" && Number(l.credit) === 200);
    assert.ok(dr54002 && cr1301, `Unexpected same-WH damage GL lines: ${JSON.stringify(lines)}`);

    // Reverse damaged same-WH transfer and confirm 54002/1301 reverses cleanly
    const revDmg = await reqJson(`/wms/transfers/${dmgTrfId}/reverse`, "POST", token, {
      reversal_reason: "Reverse same-WH damaged transfer",
    });
    assert.equal(revDmg.status, 200);
    assert.equal((await getJeSummary(dmgJeId)).je.status, "cancelled");
    assert.ok(revDmg.json.data.reversal_journal_entry_id > 0);
  });

  it("1D: Fractional cost precision matches GL 1301 exact to 0.00 AND invalid negative reversal rejects with 422 (no silent clamp)", async () => {
    // Receive 3000 PCS @ 0.033333? Enter input qty 3000 with unit_cost = 100/3000? Use 3 boxes of 1000 = 100.00! Or qty=3 @ 33.3333 -> total 100.00
    // Receive 3000 @ 0.0333 = 99.90, better: receive 3 @ 33.3333 -> line_total = 100.00! Or receive 30 @ 3.3333 -> line_total = 100.00!
    // Even clearer: receive 30 @ 3.3333 (= 100.00 exact? round2(30 * 3.3333) = 100.00!), then issue 10 -> 33.33, issue 10 -> 33.33, issue 10 -> 33.34! Sum = 100.00!
    const gFrac = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: whA.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "grni",
      items: [{ product_id: fracProd.id, location_id: locA1.id, input_unit_id: pcsId, input_qty: 30, unit_cost: 3.3333 }],
    });
    assert.equal(gFrac.status, 201);
    const gFracConf = await reqJson(`/wms/receipts/${gFrac.json.data.id}/confirm`, "POST", token);
    assert.equal(gFracConf.status, 200);

    const jeIds: number[] = [gFracConf.json.data.journal_entry_id];
    for (let i = 0; i < 3; i++) {
      const iss = await reqJson("/wms/issues", "POST", token, {
        warehouse_id: whA.id,
        issue_date: today,
        issue_purpose: "internal_consumption",
        items: [{ product_id: fracProd.id, location_id: locA1.id, input_unit_id: pcsId, input_qty: 10 }],
      });
      const c = await reqJson(`/wms/issues/${iss.json.data.id}/confirm`, "POST", token);
      assert.equal(c.status, 200);
      jeIds.push(c.json.data.journal_entry_id);
    }

    // Both subledger valuation AND GL 1301 net balance for this product must equal exact 0.00!
    const det = await reqJson(`/wms/stock/products/${fracProd.id}`, "GET", token);
    assert.equal(Number(det.json.data.summary.total_on_hand_qty), 0);
    assert.equal(Number(det.json.data.summary.total_inventory_value), 0);
    assert.equal(await getGl1301NetForJes(jeIds), 0);

    // Invalid post-revaluation GRN reversal rejection test (no Math.max(0,...) silent clamp!)
    const grnHi = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: whB.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "grni",
      items: [{ product_id: fracProd.id, location_id: locB0.id, input_unit_id: pcsId, input_qty: 10, unit_cost: 100 }],
    });
    assert.equal(grnHi.status, 201);
    const grnHiId = grnHi.json.data.id;
    assert.equal((await reqJson(`/wms/receipts/${grnHiId}/confirm`, "POST", token)).status, 200);

    const grnLo = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: whB.id,
      supplier_id: sup.id,
      receipt_date: today,
      accounting_mode: "grni",
      items: [{ product_id: fracProd.id, location_id: locB0.id, input_unit_id: pcsId, input_qty: 5, unit_cost: 20 }],
    });
    assert.equal((await reqJson(`/wms/receipts/${grnLo.json.data.id}/confirm`, "POST", token)).status, 200);

    // Revalue total 15 units down to 10/unit (total value = 150.00)
    const revDown = await reqJson("/wms/stock/revalue", "POST", token, {
      warehouse_id: whB.id,
      product_id: fracProd.id,
      new_unit_cost: 10,
      effective_date: today,
      reason: "Market markdown test",
    });
    assert.equal(revDown.status, 201);

    // Attempting to reverse grnHi (1000.00) while remaining value is 150.00 must reject with 422!
    const badRev = await reqJson(`/wms/receipts/${grnHiId}/reverse`, "POST", token, {
      reversal_reason: "Should reject negative remaining value",
    });
    assert.equal(badRev.status, 422, `Expected 422 rejecting invalid negative value, got ${badRev.status}`);
  });

  it("1F: Transaction-bound PostgreSQL advisory lock blocks conflicting concurrent acquisition on different tx until commit", async () => {
    const t1 = await sequelize.transaction();
    const t2 = await sequelize.transaction();
    try {
      const a1 = await PostingLockService.acquireDocumentLock("TestLockDoc", 777001, t1);
      const a2 = await PostingLockService.acquireDocumentLock("TestLockDoc", 777001, t2);
      assert.equal(a1, true);
      assert.equal(a2, false, "Different transaction acquired the same xact advisory lock concurrently!");
      await t1.commit();
      await t2.rollback();

      const t3 = await sequelize.transaction();
      const a3 = await PostingLockService.acquireDocumentLock("TestLockDoc", 777001, t3);
      assert.equal(a3, true, "Lock was not automatically released after t1 commit!");
      await t3.commit();
    } catch (err) {
      await t1.rollback().catch(() => {});
      await t2.rollback().catch(() => {});
      throw err;
    }
  });
});
