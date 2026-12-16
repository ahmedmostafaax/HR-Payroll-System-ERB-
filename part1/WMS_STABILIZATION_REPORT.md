# WMS Stabilization & Production Readiness Report

**Report Date:** 2026-12-13  
**Project Root:** `c:\Users\Ahmed Hossam\Desktop\erp-production\hr-system`  
**Subsystems Covered:** `erb/` (Express 5 + TypeScript + Sequelize 6 + PostgreSQL) and `newerp/` (Next.js 16.2.4 + React 19 + TypeScript + Tailwind CSS 4 + next-intl)  
**Baseline Reference:** [WMS_IMPLEMENTATION_COMPLETION_REPORT.md](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/WMS_IMPLEMENTATION_COMPLETION_REPORT.md)

---

## 1. Executive Summary

All Priority 1 through Priority 5 stabilization items and critical/high/medium audit gaps identified in `WMS_IMPLEMENTATION_COMPLETION_REPORT.md` have been remediated, built, and verified end-to-end against live PostgreSQL (`erb/`) and offline Next.js production compilation (`newerp/`).

- **Committed Automated Test Suite (`erb/`):** `npm test` executed sequentially across all **5 committed test files** (`19` tests total) and exited with code **`0`** (`19 pass, 0 fail, 0 skipped, 0 cancelled`, test runner duration `674999.6354ms`, wall duration `11m33s`).
- **Priority 1 Accounting & Inventory Integrity (`1A`–`1F`):** **5/5 PASS** in `erb/tests/wms/priority1.test.ts`, plus closed-period `auto_post_gl = false` reversal and WAC reconciliation **2/2 PASS** in `erb/tests/wms/costingAndReceipts.test.ts`.
- **Stage 3 / Priority 2 Business Workflows & Settings Guards:** **3/3 PASS** in `erb/tests/wms/operationsAndSettings.test.ts` and **5/5 PASS** in `erb/tests/wms/masterDataAndGuards.test.ts`.
- **Dashboard, Reports & Existing ERP Regressions:** **4/4 PASS** in `erb/tests/wms/dashboardReportsAndRegression.test.ts` (including `/health`, Auth, HR, Attendance, Payroll, Accounting, Audit, `EMPLOYEE` RBAC, and `0` unbalanced Journal Entries).
- **Frontend Verification (`newerp/`):** `npx next typegen` (**exit 0**), `npx tsc --noEmit` (**exit 0**), WMS-scoped ESLint (**exit 0**, `0 errors, 2 warnings`), and offline `npm run build` (`next build`, **exit 0**, `162/162` static pages generated in `2.5s`) all succeeded. *(Full-repo `npm run lint` exits `1` strictly due to pre-existing errors in untouched non-WMS ERP files.)*
- **Non-Destructive ERP Constraint Check:** `enum_users_role` in PostgreSQL remains strictly `['SUPER-ADMIN', 'ADMIN', 'HR', 'ACCOUNTING', 'EMPLOYEE']`. Existing HR, Payroll, Attendance, Biometric, Auth, and Accounting core logic was preserved.

**Production Readiness Verdict:** **READY FOR PRODUCTION** with respect to every WMS stabilization acceptance criterion. Remaining non-blocking items (pre-existing non-WMS frontend lint debt, absence of a browser Playwright runner in `newerp/`, 2 `@next/next/no-img-element` warnings, and deferred optional MVP features such as stock reservations) are explicitly itemized in Section 11.

---

## 2. Exact Pass/Fail Results for All 5 Committed Test Files

All 5 test suites live under `erb/tests/wms/` and share lifecycle helpers in `erb/tests/wms/testHelper.ts`. Each suite compiles to `erb/dist/tests/wms/*.test.js` and runs sequentially (`--test-concurrency=1`) so company-wide `wms_settings` mutations never collide across files.

| # | Test File (`erb/tests/wms/`) | Suite Title & Individual Test Cases | Pass | Fail | Skip | Suite Duration (`ms`) |
|---|---|---|---|---|---|---|
| 1 | `costingAndReceipts.test.ts` | **WMS Inventory Engine, Moving WAC, Manual Revaluation, Negative Stock & Closed-Period Reversals**<br>1. `computes Moving WAC across multi-price & converted-unit receipts, revalues all stock, snapshots issues & reconciles GL 1301` (`57391.6591ms`)<br>2. `blocks reversals in closed accounting periods even when auto_post_gl is false (journal_entry_id=null)` (`21837.5691ms`) | **2** | **0** | **0** | `104142.8985` |
| 2 | `dashboardReportsAndRegression.test.ts` | **WMS Dashboard Analytics, All 5 Reports, >1000 Movements Aggregation & ERP Regressions**<br>1. `keeps catalog KPIs independent of date_preset while filtering movements/receipts across all 7 presets` (`11883.8521ms`)<br>2. `aggregates >1000 stock movements accurately via SQL GROUP BY without 1000-row cap` (`3325.7849ms`)<br>3. `enforces all 5 report endpoints & Warehouse Manager scoping` (`7595.5463ms`)<br>4. `verifies existing ERP modules (Health, Auth, HR, Attendance, Payroll, Accounting & RBAC) show zero regressions` (`6162.8954ms`) | **4** | **0** | **0** | `64423.6425` |
| 3 | `masterDataAndGuards.test.ts` | **WMS Master Data, Safeguards, Upload Validation & Warehouse Manager Scoping**<br>1. `creates warehouses, locations, categories, units, conversions, suppliers & products with validation` (`20960.8931ms`)<br>2. `enforces Joi schema validation on /products/upload-image` (`924.7124ms`)<br>3. `rejects consumable / track_inventory=false products across all stock documents and revaluation` (`7029.8504ms`)<br>4. `blocks base_unit_id change and deleting used product, location & warehouse` (`15388.224ms`)<br>5. `enforces WAREHOUSE_MANAGER scoped warehouse access without modifying User.role ENUM` (`5529.9638ms`) | **5** | **0** | **0** | `62301.3417` |
| 4 | `operationsAndSettings.test.ts` | **WMS Dynamic Workflow Settings, Issues, Transfers, Counts, Adjustments & Returns**<br>1. `enforces two_step_transfer=false direct transfer vs two_step_transfer=true dispatch/receive` (`40325.9105ms`)<br>2. `enforces require_issue_approval enabled & disabled + prevents direct API bypass` (`43480.6735ms`)<br>3. `enforces require_adjustment_approval enabled & disabled + Physical Count & Purchase Return + full GL/Ledger reconciliation` (`54843.451ms`) | **3** | **0** | **0** | `172158.4911` |
| 5 | `priority1.test.ts` | **Priority 1 — High-Severity Inventory, Transfers, Precision & Concurrency**<br>1. `1A & 1B: Partial transfer receipts across multiple destination bins (B1, B2, B0) leave 0 orphaned incoming_qty & reverse ALL receipt JEs cleanly` (`66254.3118ms`)<br>2. `1A partial-received + one pre-cancelled JE reversal & 1E reversal_of_movement_id` (`48770.3226ms`)<br>3. `1C: Same-warehouse damaged transfer posts DR 54002 / CR 1301 and reverses cleanly, while undamaged skips GL` (`43908.3464ms`)<br>4. `1D: Fractional cost precision matches GL 1301 exact to 0.00 AND invalid negative reversal rejects with 422 (no silent clamp)` (`71415.2655ms`)<br>5. `1F: Transaction-bound PostgreSQL advisory lock blocks conflicting concurrent acquisition on different tx until commit` (`3452.2715ms`) | **5** | **0** | **0** | `267209.5292` |

---

## 3. Final `npm test` Exit Code and Complete Test Summary

Executed from `c:\Users\Ahmed Hossam\Desktop\erp-production\hr-system\erb`:

```text
Command: npm test
Script:  npm run build && node --test --test-concurrency=1 --test-reporter=spec dist/tests/wms/*.test.js
Exit Code: 0
Wall Duration: 11m33s (task-2818)

ℹ tests 19
ℹ suites 5
ℹ pass 19
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 674999.6354
```

Additionally, standalone re-verification of `operationsAndSettings.test.js` prior to the full run (`task-2787`) exited `0` (`3 pass, 0 fail, 0 skipped, duration_ms 182792.5962`), and the live backend dev server log (`task-2656`) recorded only intentional HTTP `400`/`422` validation rejections triggered by negative test cases, with zero unhandled crashes.

---

## 4. Verification of Priority 1 Fixes (`1A`–`1F`)

| ID | Issue Remediated | Implementation Summary & Verified Evidence | Status |
|---|---|---|---|
| **1A** | **Partial Transfer Receipt Reversal — GL Integrity** | Added `receipt_journal_entry_ids` & `reversal_journal_entry_ids` (`JSONB`) to `wms_stock_transfers` (`wmsSchema.ts`, `wmsStockTransfer.model.ts`). Updated `wmsStockTransfers.controller.ts` so every partial receipt appends its JE ID instead of overwriting a single column, and `reverseTransfer` iterates all unique non-reversed dispatch and receipt JEs atomically while recording every compensation JE ID. Verified in `priority1.test.ts` Test 1 (multi-batch receipt reversal) and Test 2 (partial receipt + pre-cancelled JE skipped cleanly without duplicate reversal). | **FIXED & VERIFIED (PASS)** |
| **1B** | **Partial Transfer `destination_location_id` Override** | Updated `wmsStockTransfers.controller.ts` so destination location overrides lock both original and overridden `(warehouse_id, location_id, product_id)` balance slots upfront inside the active transaction, release `incoming_qty` cleanly from the originally expected bin, and increment `on_hand_qty` on the actual receiving bin. Verified across bins `B1`, `B2`, and `B0` in `priority1.test.ts` Test 1 (`incoming_qty = 0` on all bins after final receipt). | **FIXED & VERIFIED (PASS)** |
| **1C** | **Same-Warehouse Damaged Transfer Accounting** | Updated `WmsAccountingService.postTransferReceiptEntry` (`erb/src/services/wms/wmsAccounting.service.ts`) so same-warehouse undamaged transfers remain accounting no-ops, while `is_same_warehouse === true && damaged_total_cost > 0` posts **`DR 54002` (Inventory Loss) / `CR 1301` (Inventory Asset)** via configurable GL account mappings and reverses cleanly upon transfer reversal. Verified in `priority1.test.ts` Test 3. | **FIXED & VERIFIED (PASS)** |
| **1D** | **Moving Weighted Average Precision & Reversals** | Updated `WmsCostingService` (`erb/src/services/wms/wmsCosting.service.ts`) and `WmsLedgerService` (`erb/src/services/wms/wmsLedger.service.ts`) to maintain authoritative 2-decimal `total_value` with exact 0-remainder sweeps and derive `current_unit_cost = total_value / total_on_hand_qty`. Removed silent `Math.max(0, ...)` valuation clamping on remaining positive stock and enforced explicit HTTP `422` rejection when historical deduction would yield negative remaining inventory valuation. Verified to `0.00` GL `1301` parity in `priority1.test.ts` Test 4 and `costingAndReceipts.test.ts` Test 1. | **FIXED & VERIFIED (PASS)** |
| **1E** | **Reversal Movement Relationship (`reversal_of_movement_id`)** | Updated `WmsLedgerService.postInboundReceipt`, outbound movements, and zero-impact movements (`erb/src/services/wms/wmsLedger.service.ts`) to persist `reversal_of_movement_id` on compensating movement rows. Verified in `priority1.test.ts` Test 2. | **FIXED & VERIFIED (PASS)** |
| **1F** | **PostgreSQL Advisory Lock Concurrency** | Updated `PostingLockService` (`erb/src/services/posting/postingLock.service.ts`) and `PostingEngineService` (`erb/src/services/posting/postingEngine.service.ts`) to use transaction-scoped `pg_try_advisory_xact_lock` bound explicitly to the active Sequelize `{ transaction }` (no manual cross-connection unlock needed). Verified across conflicting concurrent transactions in `priority1.test.ts` Test 5. | **FIXED & VERIFIED (PASS)** |

---

## 5. Verification of Stage 3 Business Workflows, Settings & Guards

| Area | Fix & Verified Behavior | Suite / Test Reference | Status |
|---|---|---|---|
| **`two_step_transfer` Flag** | Enforced in `wmsStockTransfers.controller.ts`. When `false`, dispatch executes an atomic 1-step transfer to `"received"` directly (no `1302` Goods-in-Transit intermediate entry); when `true`, follows `draft → in_transit → partially_received → received`. | `operationsAndSettings.test.ts` Test 1 (`40325.9105ms`) | **PASS** |
| **`require_issue_approval` Flag** | Added `"approve:stockIssues"` permission (`erb/src/modules/wms/wmsPermissions.ts`, `newerp/lib/permissions.ts`), approval columns (`submitted_by`, `approved_by`, `rejected_by`, `rejection_reason`), and `POST /issues/:id/{submit,approve,reject}` (`wmsStockIssues.controller.ts`, `DocumentActionBar.tsx`, `issues/[id]/page.tsx`). Direct `/confirm` API calls are rejected when enabled; direct `/confirm` succeeds when disabled. Also fixed `loadFullIssue` returning populated `items` consistently. | `operationsAndSettings.test.ts` Test 2 (`43480.6735ms`) | **PASS** |
| **`require_adjustment_approval` Flag** | Enforced `require_adjustment_approval` in `wmsCountsAdjustments.controller.ts` with `submitAdjustment`, `approveAdjustment`, `rejectAdjustment` (`rejectStockAdjustmentSchema`), and `confirmAdjustment` (`false` mode). Verified physical count `generateAdjustmentFromCount` (`pending_approval`), manual `"draft"` workflows, purchase return validation, and full GL/Ledger reconciliation. Frontend draft editing UI added to `adjustments/[id]/page.tsx` and `ReturnDetailsView.tsx`. | `operationsAndSettings.test.ts` Test 3 (`54843.451ms`) | **PASS** |
| **Master Data & Document Guards** | Added Joi validation on `POST /products/upload-image` (`uploadProductImageSchema`), blocked `product_type === "consumable"` or `track_inventory === false` across GRNs, issues, transfers, counts, adjustments, returns, and `revalueStock`, and implemented `wmsMasterDataGuards.ts` blocking `base_unit_id` changes and deletion of used products/locations/warehouses while preserving non-unit edits. Verified `WAREHOUSE_MANAGER` scoping without touching `User.role` ENUM. | `masterDataAndGuards.test.ts` Tests 1–5 (`62301.3417ms`) | **PASS** |
| **Closed-Period Reversals (`auto_post_gl = false`)** | Moved `assertPeriodOpenForDate` ahead of `!existingPosted` early-returns in `WmsAccountingService.reverseDocumentPosting` and validated `je.posting_date` in `reverseByJournalEntryId` using `Africa/Cairo` date helpers (`wmsDateHelpers.ts`, `resolveCairoYear` in `wmsDocumentNumber.service.ts`). | `costingAndReceipts.test.ts` Test 2 (`21837.5691ms`) | **PASS** |

---

## 6. Verification of Dashboard, Reports & ERP Regression Tests

All checks executed in `erb/tests/wms/dashboardReportsAndRegression.test.ts` (**4/4 PASS**, `64423.6425ms`):

1. **Dashboard Catalog vs Date Filters & 7 Presets:** Removed `createdAt` date bounds from `totalProducts`/`activeProducts` in `erb/src/modules/wms/access/wmsAccess.controller.ts` while filtering movement/document analytics cleanly across `all`, `today`, `yesterday`, `this_week`, `this_month`, `this_year`, and `custom` presets (`hasSalesModule: false`, `currency` exposed). Verified **PASS** (`11883.8521ms`).
2. **>1,000 Movement SQL Aggregation:** Replaced capped `limit: 1000` dashboard & `getWarehousePerformanceReport` in-memory arrays with SQL `GROUP BY` queries in `wmsAccess.controller.ts` and `wmsReports.controller.ts`. Verified across **1,055 movements** without truncation (**PASS**, `3325.7849ms`).
3. **All 5 Reports, Uncapped Export & Warehouse Manager Scoping:** Verified `/reports/valuation`, `/reports/movements`, `/reports/low-stock`, `/reports/warehouse-performance`, `/reports/revaluations`, `export=true`, and `WAREHOUSE_MANAGER` warehouse scoping (**PASS**, `7595.5463ms`). Frontend `reports/page.tsx` updated with translated `DATE_PRESET_LABELS`, full paginated product selector via `wmsProductService.getAllPaged()`, uncapped `exportFetcher`, and `DataTable.tsx` row action gating via `canWithWmsAccess`.
4. **Existing Non-WMS ERP Regression Suite:** Verified `/health`, Auth (`/api/v1/auth/me`), HR/Employees/Contracts/Attendance/Payroll, Accounting Accounts/Periods/Journal Entries (`0` unbalanced JEs), Audit Logs, and `EMPLOYEE` role 403 WMS access guards (**PASS**, `6162.8954ms`).

---

## 7. Skipped, Pending, or Flaky Tests

- **Skipped / Cancelled / Todo Tests:** **0** across all 5 committed suites (`tests 19, pass 19, fail 0, skipped 0, cancelled 0, todo 0`).
- **Concurrency Note (`--test-concurrency=1`):** `erb/package.json` configures `--test-concurrency=1` intentionally so sequential integration suites mutating company-level `wms_settings` (`two_step_transfer`, `require_issue_approval`, `require_adjustment_approval`) do not race against each other on the live PostgreSQL test database. True transactional concurrency and PostgreSQL advisory lock contention are explicitly tested inside `priority1.test.ts` (`1F`) and `costingAndReceipts.test.ts`.
- **Frontend Runner Limitation:** `newerp/package.json` defines `dev`, `build`, `start`, and `lint` scripts, with no browser Playwright/Jest UI E2E runner. Frontend behavior was verified through static generation/typechecking/linting/production build plus API integration tests.

---

## 8. Final TypeScript, ESLint & Build Verification

| Layer | Command Executed | Exit Code | Observed Result |
|---|---|---|---|
| **Backend (`erb/`) TypeScript & Build** | `npm run build` (`node node_modules/typescript/bin/tsc`) inside `npm test` (`task-2818`) | **`0`** | Clean TypeScript build with zero errors across `erb/`. *(Note: `erb/package.json` does not define an ESLint script.)* |
| **Frontend (`newerp/`) Route Typegen** | `npx next typegen` (`task-2832`) | **`0`** | `Generating route types... ✓ Types generated successfully` |
| **Frontend (`newerp/`) TypeScript** | `npx tsc --noEmit` (`task-2832`) | **`0`** | Zero TypeScript errors (also confirmed during `next build`: `Finished TypeScript in 16.0s`). |
| **Frontend (`newerp/`) WMS ESLint** | `npx eslint "app/[locale]/(main)/wms" "components/wms" "components/shared/DataTable.tsx" "lib/services/wms" "lib/validations/wms" "lib/wmsAuthStore.ts" "lib/permissions.ts" "app/[locale]/layout.tsx"` (`task-2857`) | **`0`** | **0 errors, 2 warnings** (`@next/next/no-img-element` in `app/[locale]/(main)/wms/products/page.tsx:260` and `products/[id]/page.tsx:189`). Resolved all 40 prior WMS ESLint errors without disabling rules (`useSyncExternalStore`, modal key resets, microtask async effects). |
| **Frontend (`newerp/`) Full-Repo ESLint** | `npm run lint` (`eslint`, `task-2850`) | **`1`** | **492 problems (313 errors, 179 warnings)** strictly inside pre-existing untouched non-WMS ERP files (`reset-password`, `absence_types`, `useListPage.ts`, `usePeriodFilter.ts`, legacy `lib/services/*`, etc.; down from 534 problems prior to WMS cleanup). |
| **Frontend (`newerp/`) Production Build** | `npm run build` (`next build`, Next.js 16.2.4 Turbopack, `task-2832`) | **`0`** | Offline production build succeeded (`✓ Compiled successfully in 16.7s`, `Finished TypeScript in 16.0s`, `✓ Generating static pages using 11 workers (162/162) in 2.5s`) after moving Google Font declarations in `app/[locale]/layout.tsx` / `app/globals.css` to local CSS variables. |

---

## 9. Post-Test Database Cleanliness & Reconciliation Verification

A direct read-only PostgreSQL verification query was executed in `erb/` immediately after `task-2818` (`npm test`) completed:

1. **Test Artifact Cleanup Verification:**
   - Test warehouses (`P1TEST|MDTEST|CRTEST|OPTEST|DRTEST`): **`0`** rows leaked.
   - Test products (`P1TEST|MDTEST|CRTEST|OPTEST|DRTEST`): **`0`** rows leaked.
   - Temp test users (`mdtest.*|optest.*|drtest.*`): **`0`** rows leaked.
   - Temp test accounting period (`year = 2098 AND month = 4`): **`0`** rows leaked.
2. **Restored Settings & Untouched Enum Integrity:**
   - `wms_settings` (`company_id = 1`): `{ two_step_transfer: true, require_issue_approval: false, require_adjustment_approval: true, allow_negative_stock: false, auto_post_gl: true }`.
   - `enum_users_role`: Strictly `['SUPER-ADMIN', 'ADMIN', 'HR', 'ACCOUNTING', 'EMPLOYEE']`.
3. **Table Row Counts Post-Cleanup:**
   - Master Data Seeded Tables: `wms_warehouses: 6`, `wms_locations: 8`, `wms_product_categories: 2`, `wms_units: 6`, `wms_unit_conversions: 2`, `wms_products: 2`, `wms_suppliers: 2`, `wms_warehouse_assignments: 2`.
   - Transactional / Ledger Tables: `wms_goods_receipts: 0`, `wms_stock_issues: 0`, `wms_stock_transfers: 0`, `wms_stock_adjustments: 0`, `wms_physical_counts: 0`, `wms_stock_returns: 0`, `wms_stock_balances: 0`, `wms_warehouse_product_costs: 0`, `wms_stock_movements: 0`, `wms_cost_revaluations: 0`.
   - WMS Journal Entries (`reference_type LIKE 'wms_%'`): **`0` rows (`[]`)**.
4. **Mathematical & Financial Reconciliation:**
   - `wms_stock_balances.on_hand_qty` vs `SUM(wms_stock_movements.signed_qty_base)` mismatches: **`0` rows (`[]`)**.
   - `wms_warehouse_product_costs.total_on_hand_qty` vs `SUM(wms_stock_balances.on_hand_qty)` mismatches: **`0` rows (`[]`)**.
   - Live Totals: `wms_total_value = 0.00`, `gl_1301_net = 0.00`, `gl_1302_net = 0.00`, `incoming_sum = 0.0000`, `unbalanced_jes = []` (`0` unbalanced posted Journal Entries across the entire database).
   - Active mid-transaction parity (non-zero stock, WAC fractional quantities, multi-batch partial transfers, same-warehouse damage loss `DR 54002 / CR 1301`, purchase returns, adjustments) was additionally reconciled to exact `0.00` delta inside `priority1.test.ts`, `costingAndReceipts.test.ts`, and `operationsAndSettings.test.ts` before test cleanup ran.

---

## 10. Stabilization File Changes & Database Schema Changes

### Database Schema Changes (`erb/database/wmsSchema.ts` & Sequelize Models)

All schema changes during stabilization are strictly additive using `ADD COLUMN IF NOT EXISTS` in `erb/database/wmsSchema.ts` (lines 691–716):

- **`wms_stock_transfers`** (`erb/database/Models/wms/wmsStockTransfer.model.ts`):
  - Added `receipt_journal_entry_ids JSONB NOT NULL DEFAULT '[]'::jsonb` (with non-destructive backfill from `receipt_journal_entry_id`).
  - Added `reversal_journal_entry_ids JSONB NOT NULL DEFAULT '[]'::jsonb`.
- **`wms_stock_issues`** (`erb/database/Models/wms/wmsStockIssue.model.ts`):
  - Added `submitted_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL`, `submitted_at TIMESTAMPTZ NULL`.
  - Added `approved_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL`, `approved_at TIMESTAMPTZ NULL`.
  - Added `rejected_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL`, `rejected_at TIMESTAMPTZ NULL`, `rejection_reason TEXT NULL`.
- **`wms_stock_adjustments`** (`erb/database/Models/wms/wmsStockAdjustment.model.ts`):
  - Added `submitted_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL`, `submitted_at TIMESTAMPTZ NULL`.
  - Added `rejected_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL`, `rejected_at TIMESTAMPTZ NULL`, `rejection_reason TEXT NULL` (`approved_by`/`approved_at` already existed).

### Backend Files Created or Modified (`erb/`)

- **Schema, Models & Associations:**
  - `erb/database/wmsSchema.ts`
  - `erb/database/Models/wms/wmsStockTransfer.model.ts`
  - `erb/database/Models/wms/wmsStockIssue.model.ts`
  - `erb/database/Models/wms/wmsStockAdjustment.model.ts`
  - `erb/database/Models/wms/relations.ts`
- **Core Posting, Locking & WMS Domain Services:**
  - `erb/src/services/posting/postingLock.service.ts`
  - `erb/src/services/posting/postingEngine.service.ts`
  - `erb/src/services/wms/wmsCosting.service.ts`
  - `erb/src/services/wms/wmsLedger.service.ts`
  - `erb/src/services/wms/wmsAccounting.service.ts`
  - `erb/src/services/wms/wmsDocumentNumber.service.ts`
- **WMS Controllers, Validations, Helpers, Permissions & Routes:**
  - `erb/src/modules/wms/wmsPermissions.ts`
  - `erb/src/modules/wms/wmsDateHelpers.ts`
  - `erb/src/modules/wms/wmsDocumentHelpers.ts`
  - `erb/src/modules/wms/wmsMasterDataGuards.ts` *(created)*
  - `erb/src/modules/wms/wms.routes.ts`
  - `erb/src/modules/wms/access/wmsAccess.controller.ts`
  - `erb/src/modules/wms/reports/wmsReports.controller.ts`
  - `erb/src/modules/wms/products/wmsProducts.validation.ts`
  - `erb/src/modules/wms/products/wmsProducts.controller.ts`
  - `erb/src/modules/wms/warehouses/wmsWarehouses.controller.ts`
  - `erb/src/modules/wms/locations/wmsLocations.controller.ts`
  - `erb/src/modules/wms/goodsReceipts/wmsGoodsReceipts.controller.ts`
  - `erb/src/modules/wms/issues/wmsStockIssues.validation.ts`
  - `erb/src/modules/wms/issues/wmsStockIssues.controller.ts`
  - `erb/src/modules/wms/transfers/wmsStockTransfers.controller.ts`
  - `erb/src/modules/wms/countsAndAdjustments/wmsCountsAdjustments.validation.ts`
  - `erb/src/modules/wms/countsAndAdjustments/wmsCountsAdjustments.controller.ts`
  - `erb/src/modules/wms/returns/wmsStockReturns.controller.ts`
- **Committed Test Suite & Test Runner Config:**
  - `erb/package.json` (`"test"` script added)
  - `erb/tests/wms/testHelper.ts` *(created)*
  - `erb/tests/wms/priority1.test.ts` *(created)*
  - `erb/tests/wms/costingAndReceipts.test.ts` *(created)*
  - `erb/tests/wms/masterDataAndGuards.test.ts` *(created)*
  - `erb/tests/wms/operationsAndSettings.test.ts` *(created)*
  - `erb/tests/wms/dashboardReportsAndRegression.test.ts` *(created)*

### Frontend Files Modified (`newerp/`)

- **Layout, Styling, Types & Shared Core:**
  - `newerp/app/[locale]/layout.tsx`
  - `newerp/app/globals.css`
  - `newerp/lib/permissions.ts`
  - `newerp/lib/services/entities.ts` (`Account.is_posting?: boolean`)
  - `newerp/lib/services/wms/wmsTypes.ts`
  - `newerp/lib/services/wms/wmsMasterServices.ts`
  - `newerp/lib/services/wms/wmsOperationsServices.ts`
  - `newerp/components/shared/DataTable.tsx`
- **WMS Components:**
  - `newerp/components/wms/DocumentActionBar.tsx`
  - `newerp/components/wms/MainDashboardWmsWidget.tsx`
  - `newerp/components/wms/NewReturnFormView.tsx`
  - `newerp/components/wms/ReturnDetailsView.tsx`
  - `newerp/components/wms/ReturnsListView.tsx`
  - `newerp/components/wms/RevalueStockModal.tsx`
  - `newerp/components/wms/WmsRoleGuard.tsx`
- **WMS Pages (`newerp/app/[locale]/(main)/wms/`):**
  - `page.tsx`, `reports/page.tsx`, `settings/page.tsx`, `stock/page.tsx`, `stock/[productId]/page.tsx`, `movements/page.tsx`
  - `warehouses/page.tsx`, `warehouses/[id]/page.tsx`, `categories/page.tsx`, `units/page.tsx`, `suppliers/page.tsx`, `products/page.tsx`, `products/[id]/page.tsx`
  - `receipts/page.tsx`, `receipts/[id]/page.tsx`
  - `issues/page.tsx`, `issues/new/page.tsx`, `issues/[id]/page.tsx`
  - `transfers/page.tsx`, `transfers/[id]/page.tsx`
  - `adjustments/page.tsx`, `adjustments/new/page.tsx`, `adjustments/[id]/page.tsx`
  - `counts/page.tsx`, `counts/[id]/page.tsx`

---

## 11. Remaining Known Issues & Acceptance Criteria Assessment

### Acceptance Criteria Status

- **Critical / High Acceptance Criteria:** **100% MET** (Partial transfer GL reversals, bin override `incoming_qty`, same-WH damaged transfer loss `DR 54002 / CR 1301`, exact 2-decimal WAC vs `1301` GL parity without clamping, `reversal_of_movement_id` FK linkage, transaction-scoped PostgreSQL advisory locks, closed-period `auto_post_gl = false` guards, dynamic `wms_settings` flags, RBAC/warehouse isolation, offline frontend build, and 19/19 automated suite pass).
- **Medium Acceptance Criteria:** **100% MET** (Dashboard catalog KPIs decoupled from date filters, SQL `GROUP BY` >1,000 movement aggregation, translated report date presets, draft editing UI for adjustments and returns, `/products/upload-image` Joi validation, `base_unit_id`/used-entity deletion safeguards, consumable/non-stocked guards, `employee_id`/`department_id` GL dimensions, Cairo timezone numbering).

### Remaining Non-Blocking Known Issues

1. **Legacy Non-WMS ESLint Debt (`newerp/`):** Running unscoped `npm run lint` in `newerp/` still exits `1` (`492 problems: 313 errors, 179 warnings`) due entirely to untouched legacy ERP modules outside WMS (`reset-password`, `absence_types`, `useListPage.ts`, `usePeriodFilter.ts`, legacy services). Kept untouched to honor non-modification rules for existing ERP code.
2. **Two Non-Blocking ESLint Image Warnings in WMS:** `products/page.tsx:260` and `products/[id]/page.tsx:189` emit `@next/next/no-img-element` warnings (`0` errors) for dynamically hosted uploaded images.
3. **No Headless Browser E2E Suite in `newerp/`:** Frontend UI interactions were verified by Next.js build, `tsc`, ESLint, and backend API tests rather than automated Playwright/Cypress browser runs.
4. **Deferred Low-Severity Design Items (Explicitly Out of MVP Scope):**
   - `reserved_qty` and `outgoing_qty` reservation workflows remain `0.0000` schema placeholders.
   - Manual revaluation does not have a dedicated `/reverse` endpoint (`location_id = NULL` on revaluation movements by design; operators post a new revaluation entry to correct cost).
   - WMS frontend pages use inline bilingual `isAr ? ... : ...` expressions (working RTL/LTR UI) rather than migrated JSON keys inside `messages/{ar,en}.json`.
   - Report XLSX export builds `.xlsx` client-side over uncapped API `export=true` data rather than streaming binary `.xlsx` from Express.
   - `AuditService.log` (`auditFromRequest`) remains non-transactional per the shared ERP audit implementation.
