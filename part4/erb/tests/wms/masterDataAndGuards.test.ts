import fs from "fs";
import path from "path";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import "../../database/Models/relations";
import { sequelize } from "../../database/db.connection";
import {
  cleanupByTag,
  createTempUserAndLogin,
  deleteTempUsersByEmailPrefix,
  getTodayCairo,
  loginSuperAdmin,
  reqJson,
} from "./testHelper";

const TAG = "MDTEST";

describe("WMS Master Data, Safeguards, Upload Validation & Warehouse Manager Scoping", () => {
  let token = "";
  let pcsId = 0;
  let wh1: any;
  let wh2: any;
  let cat: any;
  let sup: any;
  let boxUnit: any;
  let prod: any;
  let prodUnused: any;
  let consumableProd: any;
  const uploadedFilesToCleanup: string[] = [];
  const today = getTodayCairo();

  before(async () => {
    await sequelize.authenticate();
    await deleteTempUsersByEmailPrefix(`${TAG.toLowerCase()}.`);
    await cleanupByTag(TAG);

    const sa = await loginSuperAdmin();
    token = sa.token;

    const unitsRes = await reqJson("/wms/units", "GET", token);
    assert.equal(unitsRes.status, 200);
    pcsId = unitsRes.json.data.find((u: any) => u.code === "PCS")?.id ?? unitsRes.json.data[0].id;
  });

  after(async () => {
    for (const rel of uploadedFilesToCleanup) {
      const fullPath = path.join(process.cwd(), "uploads", "public", rel.replace(/^\/uploads\//, ""));
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    await deleteTempUsersByEmailPrefix(`${TAG.toLowerCase()}.`);
    await cleanupByTag(TAG);
    await sequelize.close();
  });

  it("creates warehouses, locations, categories, units, conversions, suppliers & products with validation", async () => {
    // Warehouses & auto-created MAIN location
    const w1Res = await reqJson("/wms/warehouses", "POST", token, {
      code: `${TAG}-WH1`,
      name: "Master Test Warehouse 1",
      warehouse_type: "main",
      company_id: 1,
    });
    assert.equal(w1Res.status, 201);
    wh1 = w1Res.json.data;
    assert.ok(wh1.locations?.some((l: any) => l.is_default), "Default location should auto-create");

    const w2Res = await reqJson("/wms/warehouses", "POST", token, {
      code: `${TAG}-WH2`,
      name: "Master Test Warehouse 2",
      warehouse_type: "branch",
      company_id: 1,
    });
    assert.equal(w2Res.status, 201);
    wh2 = w2Res.json.data;

    // Extra bin in WH1 + delete unused bin succeeds
    const binRes = await reqJson(`/wms/warehouses/${wh1.id}/locations`, "POST", token, {
      code: "TEMP-BIN",
      name: "Temporary Bin",
      location_type: "storage",
    });
    assert.equal(binRes.status, 201);
    const delUnusedBin = await reqJson(`/wms/locations/${binRes.json.data.id}`, "DELETE", token);
    assert.equal(delUnusedBin.status, 200);

    // Category & Supplier
    const catRes = await reqJson("/wms/categories", "POST", token, {
      code: `${TAG}-CAT`,
      name: "Master Data Category",
      company_id: 1,
    });
    assert.equal(catRes.status, 201);
    cat = catRes.json.data;

    const supRes = await reqJson("/wms/suppliers", "POST", token, {
      code: `${TAG}-SUP`,
      name: "Master Test Supplier",
      tax_number: "999-888-777",
      company_id: 1,
    });
    assert.equal(supRes.status, 201);
    sup = supRes.json.data;

    // Custom test unit + conversion
    const unitRes = await reqJson("/wms/units", "POST", token, {
      code: `${TAG}BX`,
      name: "Test Carton",
      decimal_precision: 2,
    });
    assert.equal(unitRes.status, 201);
    boxUnit = unitRes.json.data;

    // Storable + Unused + Consumable products
    const p1Res = await reqJson("/wms/products", "POST", token, {
      sku: `${TAG}-P1`,
      name: "Storable Item P1",
      category_id: cat.id,
      base_unit_id: pcsId,
      product_type: "storable",
      track_inventory: true,
      standard_cost: 50,
      selling_price: 95,
      reorder_point: 5,
    });
    assert.equal(p1Res.status, 201);
    prod = p1Res.json.data;
    assert.equal(Number(prod.selling_price), 95);

    const convRes = await reqJson("/wms/units/conversions", "POST", token, {
      product_id: prod.id,
      from_unit_id: boxUnit.id,
      to_unit_id: pcsId,
      conversion_factor: 6,
    });
    assert.equal(convRes.status, 201);

    const pUnusedRes = await reqJson("/wms/products", "POST", token, {
      sku: `${TAG}-PUNUSED`,
      name: "Deletable Unused Item",
      base_unit_id: pcsId,
    });
    assert.equal(pUnusedRes.status, 201);
    prodUnused = pUnusedRes.json.data;

    // Can change base_unit_id while unused, then cleanly delete unused product
    const editUnitRes = await reqJson(`/wms/products/${prodUnused.id}`, "PATCH", token, {
      base_unit_id: boxUnit.id,
      selling_price: 120,
    });
    assert.equal(editUnitRes.status, 200);
    const delUnusedProd = await reqJson(`/wms/products/${prodUnused.id}`, "DELETE", token);
    assert.equal(delUnusedProd.status, 200);

    const pConsRes = await reqJson("/wms/products", "POST", token, {
      sku: `${TAG}-CONS`,
      name: "Consumable Non-Tracked Service",
      base_unit_id: pcsId,
      product_type: "consumable",
      track_inventory: false,
    });
    assert.equal(pConsRes.status, 201);
    consumableProd = pConsRes.json.data;
  });

  it("enforces Joi schema validation on /products/upload-image", async () => {
    const missingBody = await reqJson("/wms/products/upload-image", "POST", token, {});
    assert.equal(missingBody.status, 400);

    const badMime = await reqJson("/wms/products/upload-image", "POST", token, {
      image_data: "data:text/plain;base64,SGVsbG8=",
    });
    assert.equal(badMime.status, 400);

    // Valid tiny 1x1 PNG base64
    const tinyPng =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
    const okUpload = await reqJson("/wms/products/upload-image", "POST", token, {
      image_data: tinyPng,
    });
    assert.equal(okUpload.status, 201);
    assert.ok(String(okUpload.json.data.image_url).startsWith("/uploads/wms/products/"));
    uploadedFilesToCleanup.push(okUpload.json.data.image_url);
  });

  it("rejects consumable / track_inventory=false products across all stock documents and revaluation", async () => {
    const loc1Id = wh1.locations[0].id;
    const loc2Id = wh2.locations[0].id;

    const badGrn = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh1.id,
      supplier_id: sup.id,
      receipt_date: today,
      items: [{ product_id: consumableProd.id, location_id: loc1Id, input_unit_id: pcsId, input_qty: 2, unit_cost: 10 }],
    });
    assert.equal(badGrn.status, 400);

    const badIss = await reqJson("/wms/issues", "POST", token, {
      warehouse_id: wh1.id,
      issue_date: today,
      items: [{ product_id: consumableProd.id, location_id: loc1Id, input_unit_id: pcsId, input_qty: 1 }],
    });
    assert.equal(badIss.status, 400);

    const badTrf = await reqJson("/wms/transfers", "POST", token, {
      source_warehouse_id: wh1.id,
      destination_warehouse_id: wh2.id,
      transfer_date: today,
      items: [{ product_id: consumableProd.id, source_location_id: loc1Id, destination_location_id: loc2Id, input_unit_id: pcsId, requested_input_qty: 1 }],
    });
    assert.equal(badTrf.status, 400);

    const badAdj = await reqJson("/wms/adjustments", "POST", token, {
      warehouse_id: wh1.id,
      adjustment_date: today,
      adjustment_type: "positive",
      reason: "Test consumable guard",
      items: [{ product_id: consumableProd.id, location_id: loc1Id, input_unit_id: pcsId, direction: "in", input_qty: 1, unit_cost: 10 }],
    });
    assert.equal(badAdj.status, 400);

    const badCount = await reqJson("/wms/physical-counts", "POST", token, {
      warehouse_id: wh1.id,
      count_date: today,
      items: [{ product_id: consumableProd.id, location_id: loc1Id, counted_qty: 1 }],
    });
    assert.equal(badCount.status, 400);

    const badRet = await reqJson("/wms/returns", "POST", token, {
      return_type: "purchase_return",
      warehouse_id: wh1.id,
      supplier_id: sup.id,
      return_date: today,
      items: [{ product_id: consumableProd.id, location_id: loc1Id, input_unit_id: pcsId, input_qty: 1, unit_cost: 10 }],
    });
    assert.equal(badRet.status, 400);

    const badReval = await reqJson("/wms/stock/revalue", "POST", token, {
      warehouse_id: wh1.id,
      product_id: consumableProd.id,
      new_unit_cost: 15,
      effective_date: today,
      reason: "Should fail",
    });
    assert.equal(badReval.status, 400);
  });

  it("blocks base_unit_id change and deleting used product, location & warehouse", async () => {
    const loc1Id = wh1.locations[0].id;
    const grn = await reqJson("/wms/receipts", "POST", token, {
      warehouse_id: wh1.id,
      supplier_id: sup.id,
      receipt_date: today,
      items: [{ product_id: prod.id, location_id: loc1Id, input_unit_id: boxUnit.id, input_qty: 2, unit_cost: 300 }],
    });
    assert.equal(grn.status, 201);
    const conf = await reqJson(`/wms/receipts/${grn.json.data.id}/confirm`, "POST", token);
    assert.equal(conf.status, 200);

    // Editing non-unit fields (e.g. selling_price) and warehouse details must still SUCCEED when stocked
    const editPriceRes = await reqJson(`/wms/products/${prod.id}`, "PATCH", token, {
      selling_price: 110,
    });
    assert.equal(editPriceRes.status, 200);
    assert.equal(Number(editPriceRes.json.data.selling_price), 110);

    const editWhRes = await reqJson(`/wms/warehouses/${wh1.id}`, "PATCH", token, {
      phone: "01000000001",
    });
    assert.equal(editWhRes.status, 200);

    // Changing base_unit_id after movements must reject (400)
    const blockBaseUnit = await reqJson(`/wms/products/${prod.id}`, "PATCH", token, {
      base_unit_id: boxUnit.id,
    });
    assert.equal(blockBaseUnit.status, 400);

    // Deleting product/location/warehouse with active stock & movements must reject (409)
    const blockDelProd = await reqJson(`/wms/products/${prod.id}`, "DELETE", token);
    assert.equal(blockDelProd.status, 409);

    const blockDelLoc = await reqJson(`/wms/locations/${loc1Id}`, "DELETE", token);
    assert.equal(blockDelLoc.status, 409);

    const blockDelWh = await reqJson(`/wms/warehouses/${wh1.id}`, "DELETE", token);
    assert.equal(blockDelWh.status, 409);
  });

  it("enforces WAREHOUSE_MANAGER scoped warehouse access without modifying User.role ENUM", async () => {
    const wmUser = await createTempUserAndLogin({
      name: "WM Scoped Tester",
      email: `${TAG.toLowerCase()}.wm@test.com`,
      password: "WmTest123@",
      role: "EMPLOYEE",
      companyId: 1,
    });
    assert.equal(wmUser.user.role, "EMPLOYEE");

    // Assign user strictly to wh1 with operational non-sensitive permissions
    const assignRes = await reqJson("/wms/assignments", "POST", token, {
      user_id: wmUser.user.id,
      warehouse_id: wh1.id,
      all_warehouses: false,
      wms_role: "WAREHOUSE_MANAGER",
      permissions_json: ["read:wmsDashboard", "read:warehouses", "read:products", "read:stock", "manage:stockReceipts"],
      is_active: true,
    });
    assert.equal(assignRes.status, 201);

    const accessRes = await reqJson("/wms/my-access", "GET", wmUser.token);
    assert.equal(accessRes.status, 200);
    assert.equal(accessRes.json.data.globalRole, "EMPLOYEE");
    assert.equal(accessRes.json.data.wmsRole, "WAREHOUSE_MANAGER");
    assert.deepEqual(accessRes.json.data.allowedWarehouseIds, [wh1.id]);

    // Can view wh1 (200) and balances for wh1 (200), but blocked on wh2 (403)
    assert.equal((await reqJson(`/wms/warehouses/${wh1.id}`, "GET", wmUser.token)).status, 200);
    assert.equal((await reqJson(`/wms/warehouses/${wh2.id}`, "GET", wmUser.token)).status, 403);
    assert.equal((await reqJson(`/wms/stock/balances?warehouse_id=${wh2.id}`, "GET", wmUser.token)).status, 403);

    // Blocked from sensitive endpoints (revalue, reverse, settings)
    assert.equal(
      (await reqJson("/wms/stock/revalue", "POST", wmUser.token, {
        warehouse_id: wh1.id,
        product_id: prod.id,
        new_unit_cost: 60,
        effective_date: today,
        reason: "Unauthorized test",
      })).status,
      403
    );
    assert.equal((await reqJson("/wms/settings", "PATCH", wmUser.token, { allow_negative_stock: true })).status, 403);
  });
});
