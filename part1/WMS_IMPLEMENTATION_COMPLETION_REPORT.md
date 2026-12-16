# WMS Implementation Completion Report

**Audit Date:** 2026-12-12  
**Auditor Scope:** Strict read-only, evidence-based audit of the Warehouse Management System (WMS) implementation against the existing ERP repository, `PROJECT_MASTER_DOCUMENTATION.md`, `WMS_IMPLEMENTATION_PLAN.md`, and Task 1–4 specifications.  
**Repository Root:** `c:\Users\Ahmed Hossam\Desktop\erp-production\hr-system`

---

## Section 1 — Executive Summary

### What WMS Functionality Exists
An isolated, additive WMS subsystem has been implemented across the Express 5 / Sequelize 6 / PostgreSQL backend (`erb/`) and Next.js 16 / React 19 / TypeScript / Tailwind CSS 4 frontend (`newerp/`), covering:
- **Master Data & Governance (Task 1):** Multi-company/branch warehouses (`wms_warehouses`), nested bin/storage locations (`wms_locations` with automatic `MAIN` default bin creation), product categories (`wms_product_categories`), units of measure (`wms_units`) and conversions (`wms_unit_conversions`), product/SKU catalog (`wms_products` with optional image upload and selling-price vs. cost separation), suppliers (`wms_suppliers`), WMS system settings (`wms_settings`), and the warehouse-scoped `WAREHOUSE_MANAGER` (`مدير مخزن`) profile via `wms_warehouse_assignments` without altering the PostgreSQL `enum_users_role` enum.
- **Core Inventory Engine, WAC Costing & Receiving (Task 2):** Warehouse+product valuation subledger (`wms_warehouse_product_costs`), bin-level balance projection (`wms_stock_balances`), append-only movement ledger (`wms_stock_movements`), moving weighted-average costing (`WmsCostingService`), manual warehouse-level stock revaluation (`wms_cost_revaluations`), centralized ledger mutations (`WmsLedgerService`), PostgreSQL advisory document sequence numbering (`wms_document_sequences`), and Goods Receipt Notes (`wms_goods_receipts`, `wms_goods_receipt_items`) with draft/edit/confirm/reverse workflows and automatic GL posting.
- **Operational Stock Workflows (Task 3):** Stock Issues (`wms_stock_issues`, `wms_stock_issue_items`), Inter-Warehouse & Intra-Warehouse Transfers (`wms_stock_transfers`, `wms_stock_transfer_items` with two-step dispatch/in-transit/partial receipt and damage tracking), Physical Counts (`wms_physical_counts`, `wms_physical_count_items`), Stock Adjustments & Opening Balances (`wms_stock_adjustments`, `wms_stock_adjustment_items` with draft/submit/approve/reject/reverse), and Purchase & Issue Returns (`wms_stock_returns`, `wms_stock_return_items`).
- **Analytics, Reporting & Dashboard Integration (Task 4):** Dedicated localized dashboard (`/[locale]/wms`) with 10 KPI cards, 4 Recharts visualizations, 3 top-product tables, low-stock and recent-movement feeds, 7 date presets (`all`, `today`, `yesterday`, `this_week`, `this_month`, `this_year`, `custom`), explicit separation of internal stock issues from sales (`hasSalesModule: false`), a lightweight summary widget on the main ERP dashboard (`MainDashboardWmsWidget`), and 5 analytical report tabs (`valuation`, `movements`, `low-stock`, `performance`, `revaluations`) with client-side Excel export via `DataTable`.

### Overall Implementation Status
- **Functionally Implemented (Core MVP):** All 4 implementation tasks have working database structures (26 `wms_*` tables), 97 backend endpoints under `/api/v1/wms/*`, 34 frontend routes under `newerp/app/[locale]/(main)/wms/*`, and verified GL posting integration into the existing `AccountingPostingEngine` and `ReversalEngineService`.
- **Production Readiness:** **NOT READY FOR PRODUCTION** without resolving **6 High-severity functional/accounting integrity bugs**, **missing committed automated test suites**, **frontend ESLint/build blockers**, and **unimplemented workflow settings flags**. It **is ready for structured QA/staging remediation** once high-priority fixes are applied.

### Most Important Missing or Risky Areas
1. **Partial Transfer Receipt Reversal GL Leak (HIGH):** `wmsStockTransfers.controller.ts` overwrites `transfer.receipt_journal_entry_id` on each partial receipt; reversing the transfer only reverses the last receipt JE, stranding earlier partial receipt JEs as `posted` and leaving GL accounts `1301`/`1302` out of balance.
2. **Partial Transfer `destination_location_id` Override Bug (HIGH):** Redirecting a partial receipt to another bin skips upfront lock/transfer-in-qty migration, causing orphaned `incoming_qty` on the original destination bin row.
3. **Same-Warehouse Damaged Transfer Missing GL Write-Off (HIGH):** `WmsAccountingService.postTransferReceiptEntry` skips GL posting whenever `is_same_warehouse === true`, even when `damaged_base_qty > 0` permanently removes inventory quantity and value (`54002` loss missing).
4. **4-Decimal WAC Rounding vs. 2-Decimal GL Drift & Reversal Clamping (HIGH):** Multiplying `round4(current_unit_cost) * qty` can drift from `total_value` / GL `1301` (`Inventory Asset`), and high-cost historical returns are clamped at `Math.max(0, ...)` on `total_value` during reversals.
5. **Dropped `reversal_of_movement_id` & Closed-Period Reversal Bypass (HIGH / MEDIUM):** `WmsLedgerService.postInboundReceipt` and `recordZeroImpactMovement` omit `reversal_of_movement_id` on insert (`NULL`), and `WmsAccountingService.reverseDocumentPosting` returns before calling `assertPeriodOpenForDate` when `auto_post_gl = false` or GL JE is absent.
6. **Ignored Settings Flags & Concurrency/Build Gaps (HIGH / MEDIUM):** `two_step_transfer`, `require_issue_approval`, and `require_adjustment_approval` settings flags are not honored dynamically; `PostingLockService` advisory locks lack explicit `{ transaction }` binding; `newerp` fails offline `npm run build` (Google Fonts network fetch) and has 40 WMS ESLint errors; zero committed Jest/Vitest tests exist inside the repository.

---

## Section 2 — Implementation Overview

### Backend Architecture (`erb/`)
- **Entry & Mounting:** `erb/server.ts` loads `erb/database/Models/relations.ts` (`registerWmsRelations()`), connects via `erb/database/db.connection.ts` (`ensureWmsSchema()`), serves static files from `/uploads` mapped to `uploads/public`, and mounts `wmsRouter` via `erb/src/modules/bootstrap.ts` under `/api/v1/wms`.
- **Database Schema Bootstrap:** No Sequelize CLI migrations directory (`erb/database/migrations/`) exists in the repository; instead, WMS follows the repo convention via idempotent `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` DDL in `erb/database/wmsSchema.ts` (`ensureWmsSchema()`), supplemented by `erb/database/scripts/setup-wms-foundation.ts`. Note: `db.connection.ts` catches `ensureWmsSchema()` errors with `console.warn` rather than aborting startup.
- **Core Services (`erb/src/services/wms/`):**
  - `wmsGlAccounts.service.ts` — ensures 8 default GL accounts (`1301`, `1302`, `2101`, `2102`, `3201`, `42001`, `54001`, `54002`).
  - `wmsDocumentNumber.service.ts` — atomic sequential document numbering (`GRN-YYYY-0001`, `ISS-...`, `TRF-...`, `CNT-...`, `ADJ-...`, `RET-...`, `MOV-...`, `REV-...`) backed by `wms_document_sequences`.
  - `wmsUnitConversion.service.ts` — single-hop direct/inverse factor resolution against `wms_unit_conversions`.
  - `wmsCosting.service.ts` — moving weighted-average cost calculation (`computeMovingWeightedAverage`) and manual warehouse-level revaluation (`revalueStock`).
  - `wmsLedger.service.ts` — canonical `FOR UPDATE` row locking (`lockSlots`), `postInboundReceipt`, `postOutboundMovement`, `adjustInTransitQty`, `recordZeroImpactMovement`, and `syncWarehouseLocationCosts`.
  - `wmsAccounting.service.ts` — bridges WMS documents to `AccountingPostingEngine` (`erb/src/services/posting/postingEngine.service.ts`), `assertPeriodOpenForDate`, and `ReversalEngineService`.
- **API Layer (`erb/src/modules/wms/`):**
  - `wms.routes.ts` applies `auth.protectedRoutes` + `attachWmsContext` globally, then per-route `requireWmsPermission(...)` and Joi `validationMiddleware.validate(...)`.
  - 14 domain controllers & helpers across `access`, `assignments`, `categories`, `countsAndAdjustments`, `goodsReceipts`, `issues`, `locations`, `products`, `reports`, `returns`, `settings`, `stock`, `suppliers`, `transfers`, `units`, and `warehouses`, plus shared `wmsPermissions.ts`, `wmsAuth.middleware.ts`, `wmsDateHelpers.ts`, `wmsDocumentHelpers.ts`, and `wmsHelpers.ts`.

### Frontend Architecture (`newerp/`)
- **Routing (`newerp/app/[locale]/(main)/wms/`):** 34 Next.js App Router pages spanning dashboard, master data, stock/movements/product valuation card, receipts, issues, transfers, counts, adjustments, purchase/issue returns, reports, and settings.
- **Permission State:** `useWmsAccessStore` (`newerp/lib/wmsAuthStore.ts`) fetches `/wms/my-access` into Zustand; `canWithWmsAccess()` (`newerp/lib/permissions.ts`) merges global role defaults (`SUPER-ADMIN`, `ADMIN`, `ACCOUNTING`) with warehouse-manager `assignments`; `<WmsRoleGuard>` (`newerp/components/wms/WmsRoleGuard.tsx`) protects pages.
- **API Services & Validation:** Type definitions (`newerp/lib/services/wms/wmsTypes.ts`), services (`wmsMasterServices.ts`, `wmsInventoryServices.ts`, `wmsOperationsServices.ts`) built over `createCrudService` and Axios `api`, and Zod form schemas (`newerp/lib/validations/wms/wmsSchemas.ts`).
- **UI Components (`newerp/components/wms/`):** 9 WMS-specific reusable components (`DocumentActionBar`, `DocumentLinesEditor`, `JournalEntryLinkBadge`, `MainDashboardWmsWidget`, `NewReturnFormView`, `ReturnDetailsView`, `ReturnsListView`, `RevalueStockModal`, `WmsRoleGuard`) integrated alongside shared `DataTable`, `FormModal`, `PageHeader`, `ListFilters`, `ConfirmDialog`, `CompanyFilterSelect`, and `SearchableSelect`.

---

## Section 3 — Database Audit

Inspection against live PostgreSQL (`audit_db_inspect.ts`) confirmed **26 `wms_*` tables**, **25 Sequelize models** in `erb/database/Models/wms/`, and **1 raw-SQL sequence table** (`wms_document_sequences`). All tables are created idempotently in `erb/database/wmsSchema.ts`, and all 25 models are exported in `erb/database/Models/wms/index.ts` and registered in `erb/database/Models/wms/relations.ts` (`registerWmsRelations()` called from `erb/database/Models/relations.ts`). No missing migrations or unused WMS tables were observed (`reserved_qty` and `outgoing_qty` columns on `wms_stock_balances` are populated as `0` and currently unused by reservation logic).

| # | Table Name | Purpose | Key Columns / PK / FKs | Unique Constraints & Key Indexes | Soft Delete / Timestamps | Schema (`wmsSchema.ts`) & Model Status |
|---|---|---|---|---|---|---|
| 1 | `wms_settings` | Global or per-company WMS configuration & GL code mappings | PK `id`; FK `company_id`, `updated_by` | `uq_wms_settings_company` (`COALESCE(company_id, 0)`) | No `is_deleted`; `createdAt`, `updatedAt` | `WmsSettings` (`wmsSettings.model.ts`) — Registered |
| 2 | `wms_warehouses` | Warehouses linked optionally to company, work location & manager | PK `id`; FK `company_id`, `work_location_id`, `manager_employee_id`, `created_by` | `uq_wms_warehouses_code_active` (`UPPER(code)` where `is_deleted=false`); `idx_wms_warehouses_company` | `is_deleted`, `is_active`; timestamps | `WmsWarehouse` (`wmsWarehouse.model.ts`) — Registered |
| 3 | `wms_locations` | Storage zones/bins within warehouses | PK `id`; FK `warehouse_id` (`RESTRICT`), `parent_location_id`, `created_by` | `uq_wms_locations_wh_code`, `uq_wms_locations_wh_default` (single default per WH), `idx_wms_locations_warehouse` | `is_deleted`, `is_active`; timestamps | `WmsLocation` (`wmsLocation.model.ts`) — Registered |
| 4 | `wms_product_categories` | Hierarchical SKU categories & optional GL overrides | PK `id`; FK `company_id`, `parent_id`, `inventory_account_id`, `cogs_account_id`, `adjustment_account_id`, `created_by` | Active unique code index (`UPPER(code)` / company scoped); parent/company indexes | `is_deleted`, `is_active`; timestamps | `WmsProductCategory` (`wmsProductCategory.model.ts`) — Registered |
| 5 | `wms_units` | Units of measure & decimal precision | PK `id`; FK `company_id`, `created_by` | Unique active `UPPER(code)` | `is_deleted`, `is_active`; timestamps | `WmsUnit` (`wmsUnit.model.ts`) — Registered |
| 6 | `wms_unit_conversions` | Direct UoM conversion ratios (global or product-specific) | PK `id`; FK `product_id`, `from_unit_id`, `to_unit_id`, `created_by` | Unique active `(COALESCE(product_id, 0), from_unit_id, to_unit_id)` | `is_deleted`, `is_active`; timestamps | `WmsUnitConversion` (`wmsUnitConversion.model.ts`) — Registered |
| 7 | `wms_products` | SKU catalog, selling price, reorder rules, type (`storable`/`consumable`) | PK `id`; FK `company_id`, `category_id`, `base_unit_id` (`RESTRICT`), `created_by` | Unique active `UPPER(sku)` & `barcode` (where non-null); category/name indexes | `is_deleted`, `is_active`; timestamps | `WmsProduct` (`wmsProduct.model.ts`) — Registered |
| 8 | `wms_suppliers` | Vendor master separate from HR/Users | PK `id`; FK `company_id`, `payable_account_id`, `created_by` | Unique active `UPPER(code)`; company/active index | `is_deleted`, `is_active`; timestamps | `WmsSupplier` (`wmsSupplier.model.ts`) — Registered |
| 9 | `wms_warehouse_assignments` | `WAREHOUSE_MANAGER` profile & scoped warehouse permissions JSONB | PK `id`; FK `user_id`, `warehouse_id`, `company_id`, `assigned_by` | Unique active `(user_id, COALESCE(warehouse_id, 0))` | `is_deleted`, `is_active`; timestamps | `WmsWarehouseAssignment` (`wmsWarehouseAssignment.model.ts`) — Registered |
| 10 | `wms_document_sequences` | Sequential counters per `(doc_type, year)` | Composite PK `(doc_type, year)`, `last_seq` | PK enforces uniqueness | No soft-delete; `updatedAt` | **No Sequelize model** (SQL-only via `WmsDocumentNumberService`) |
| 11 | `wms_warehouse_product_costs` | Authoritative warehouse+product qty, moving WAC & total value | PK `id`; FK `warehouse_id`, `product_id` | Unique `(warehouse_id, product_id)` | No soft-delete; timestamps | `WmsWarehouseProductCost` (`wmsWarehouseProductCost.model.ts`) — Registered |
| 12 | `wms_stock_balances` | Per-location qty breakdown (`on_hand_qty`, `reserved_qty`, `incoming_qty`, `outgoing_qty`, `avg_unit_cost`) | PK `id`; FK `warehouse_id`, `location_id`, `product_id` | Unique `(warehouse_id, location_id, product_id)` | No soft-delete; timestamps | `WmsStockBalance` (`wmsStockBalance.model.ts`) — Registered |
| 13 | `wms_stock_movements` | Immutable append-only stock ledger with before/after snapshots & costs | PK `id`; FK `warehouse_id`, `location_id` (**NULLable**), `product_id`, `input_unit_id`, `reversal_of_movement_id`, `created_by` | Unique `movement_number`, unique partial `idempotency_key`; product/warehouse/ref/date indexes | Immutable ledger (no soft-delete); timestamps | `WmsStockMovement` (`wmsStockMovement.model.ts`) — Registered |
| 14 | `wms_cost_revaluations` | Immutable manual unit cost revaluation events & GL link | PK `id`; FK `warehouse_id`, `product_id`, `journal_entry_id`, `created_by` | Unique `revaluation_number` | Immutable (no soft-delete); timestamps | `WmsCostRevaluation` (`wmsCostRevaluation.model.ts`) — Registered |
| 15 | `wms_goods_receipts` | GRN headers (`draft`/`confirmed`/`reversed`), supplier/GL refs | PK `id`; FK `company_id`, `warehouse_id`, `supplier_id`, `journal_entry_id`, `reversal_journal_entry_id`, `created_by`, `confirmed_by`, `reversed_by` | Unique `grn_number`; unique partial `idempotency_key` | `is_deleted`; timestamps | `WmsGoodsReceipt` (`wmsGoodsReceipt.model.ts`) — Registered |
| 16 | `wms_goods_receipt_items` | GRN line items (input/base qty, unit cost, line total) | PK `id`; FK `goods_receipt_id`, `product_id`, `location_id`, `input_unit_id` | Index on `goods_receipt_id` | No independent soft-delete; timestamps | `WmsGoodsReceiptItem` (`wmsGoodsReceiptItem.model.ts`) — Registered |
| 17 | `wms_stock_issues` | Stock issue headers (`internal_use`, `department`, `employee`, `scrap`, `other`) | PK `id`; FK `company_id`, `warehouse_id`, `employee_id`, `department_id`, `journal_entry_id`, `reversal_journal_entry_id` | Unique `issue_number`; unique partial `idempotency_key` | `is_deleted`; timestamps | `WmsStockIssue` (`wmsStockIssue.model.ts`) — Registered |
| 18 | `wms_stock_issue_items` | Issue lines with confirmed `unit_cost` snapshot | PK `id`; FK `stock_issue_id`, `product_id`, `location_id`, `input_unit_id` | Index on `stock_issue_id` | No independent soft-delete; timestamps | `WmsStockIssueItem` (`wmsStockIssueItem.model.ts`) — Registered |
| 19 | `wms_stock_transfers` | Transfer headers (`draft`/`dispatched`/`in_transit`/`partially_received`/`received`/`cancelled`/`reversed`) | PK `id`; FK `company_id`, `source_warehouse_id`, `destination_warehouse_id`, `dispatch_journal_entry_id`, `receipt_journal_entry_id`, `reversal_journal_entry_id` | Unique `transfer_number` | `is_deleted`; timestamps | `WmsStockTransfer` (`wmsStockTransfer.model.ts`) — Registered |
| 20 | `wms_stock_transfer_items` | Transfer lines with dispatched/received/damaged quantities & unit cost snapshot | PK `id`; FK `stock_transfer_id`, `product_id`, `source_location_id`, `destination_location_id`, `input_unit_id` | Index on `stock_transfer_id` | No independent soft-delete; timestamps | `WmsStockTransferItem` (`wmsStockTransferItem.model.ts`) — Registered |
| 21 | `wms_physical_counts` | Cycle/full physical stock count headers (`draft`/`completed`) | PK `id`; FK `company_id`, `warehouse_id`, `location_id`, `generated_adjustment_id`, `created_by`, `completed_by` | Unique `count_number` | `is_deleted`; timestamps | `WmsPhysicalCount` (`wmsPhysicalCount.model.ts`) — Registered |
| 22 | `wms_physical_count_items` | Expected vs. counted quantities & variance calculation | PK `id`; FK `physical_count_id`, `product_id`, `location_id`, `unit_id` | Index on `physical_count_id` | No independent soft-delete; timestamps | `WmsPhysicalCountItem` (`wmsPhysicalCountItem.model.ts`) — Registered |
| 23 | `wms_stock_adjustments` | Adjustment & opening balance headers (`draft`/`pending_approval`/`confirmed`/`rejected`/`reversed`) | PK `id`; FK `company_id`, `warehouse_id`, `physical_count_id`, `journal_entry_id`, `reversal_journal_entry_id` | Unique `adjustment_number` | `is_deleted`; timestamps | `WmsStockAdjustment` (`wmsStockAdjustment.model.ts`) — Registered |
| 24 | `wms_stock_adjustment_items` | Adjustment lines (`direction`: `in`/`out`, `qty_base`, `unit_cost`, `total_cost`) | PK `id`; FK `stock_adjustment_id`, `product_id`, `location_id`, `input_unit_id` | Index on `stock_adjustment_id` | No independent soft-delete; timestamps | `WmsStockAdjustmentItem` (`wmsStockAdjustmentItem.model.ts`) — Registered |
| 25 | `wms_stock_returns` | Purchase & Issue returns (`purchase_return` / `issue_return`) | PK `id`; FK `company_id`, `warehouse_id`, `supplier_id`, `source_grn_id`, `source_issue_id`, `journal_entry_id`, `reversal_journal_entry_id` | Unique `return_number` | `is_deleted`; timestamps | `WmsStockReturn` (`wmsStockReturn.model.ts`) — Registered |
| 26 | `wms_stock_return_items` | Return lines preserving historical GRN/issue unit cost | PK `id`; FK `stock_return_id`, `product_id`, `location_id`, `input_unit_id`, `source_grn_item_id`, `source_issue_item_id` | Index on `stock_return_id` | No independent soft-delete; timestamps | `WmsStockReturnItem` (`wmsStockReturnItem.model.ts`) — Registered |

---

## Section 4 — Backend Modules Audit

| Module | Implemented | Partially Implemented | Missing | Evidence / File Paths | Notes |
|---|---|---|---|---|---|
| Auth, Scoping & Profile | Yes | — | — | `erb/src/modules/wms/wmsAuth.middleware.ts`, `wmsPermissions.ts`, `wmsAccess.controller.ts` | Resolves `WAREHOUSE_MANAGER` without altering `User.role` ENUM |
| Settings & GL Mappings | — | Yes | Working enforcement of 3 workflow flags | `erb/src/modules/wms/settings/wmsSettings.controller.ts`, `wmsSettings.validation.ts` | Validates GL posting accounts; `two_step_transfer`, `require_issue_approval`, `require_adjustment_approval` ignored in runtime controllers |
| Warehouse Manager Assignments | Yes | — | — | `erb/src/modules/wms/assignments/wmsAssignments.controller.ts`, `wmsAssignments.validation.ts` | Full CRUD + permission presets + multi-warehouse or single-warehouse scoping |
| Warehouses & Default Bin | — | Yes | Stock-existence check before soft delete | `erb/src/modules/wms/warehouses/wmsWarehouses.controller.ts` | Auto-creates `MAIN` location; `deleteWarehouse` does not block deletion when non-zero stock exists |
| Locations / Bins | Yes | — | — | `erb/src/modules/wms/locations/wmsLocations.controller.ts` | Nested & flat endpoints, default bin switching, bin type enum |
| Categories | Yes | — | — | `erb/src/modules/wms/categories/wmsCategories.controller.ts` | Supports optional category-level GL account overrides (`resolveInventoryAccountCode`, etc.) |
| Units & Conversions | — | Yes | Multi-hop conversion graph; exact rational inverse | `erb/src/modules/wms/units/wmsUnits.controller.ts`, `erb/src/services/wms/wmsUnitConversion.service.ts` | Single-hop lookup only; inverse rounded to 6 decimals; global unit query per resolve call |
| Products & SKUs | — | Yes | Blocking `base_unit_id` edit or stock delete; Joi schema on `upload-image` | `erb/src/modules/wms/products/wmsProducts.controller.ts` | Auto SKU generation, selling price separation, image upload (`uploads/public/wms/...`), `track_inventory` & `consumable` unchecked on docs |
| Suppliers | Yes | — | — | `erb/src/modules/wms/suppliers/wmsSuppliers.controller.ts` | Separate from employees/users; supports optional `payable_account_id` |
| Stock Ledger & Balances | — | Yes | Stock reservations (`reserved_qty` unused); `reversal_of_movement_id` on inbound | `erb/src/services/wms/wmsLedger.service.ts`, `erb/src/modules/wms/stock/wmsStock.controller.ts` | `lockSlots` serializes updates; `outgoing_qty` & `reserved_qty` stay `0` |
| Costing & Manual Revaluation | — | Yes | Revaluation reversal; exact GL subledger cent-drift handling | `erb/src/services/wms/wmsCosting.service.ts` | Moving WAC + immutable revaluation event + GL JE; `round4` causes fractional drift vs 2-dp GL |
| Document Numbering | Yes | — | Warehouse/UTC timezone awareness | `erb/src/services/wms/wmsDocumentNumber.service.ts` | Uses PostgreSQL advisory lock + `wms_document_sequences`; uses server local year (`new Date().getFullYear()`) |
| Goods Receipts (GRN) | Yes | — | Negative stock reversal edge rounding check | `erb/src/modules/wms/goodsReceipts/wmsGoodsReceipts.controller.ts` | Full draft/edit/delete/confirm/reverse lifecycle + GL `grni`/`ap` modes |
| Stock Issues | — | Yes | `require_issue_approval` workflow; GL analytics dimensions (`employee_id`/`department_id`) | `erb/src/modules/wms/issues/wmsStockIssues.controller.ts` | Draft/edit/delete/confirm/reverse; ignores `settings.require_issue_approval` |
| Warehouse Transfers | — | Yes | Multi-batch partial receipt reversal; 1-step transfer option; same-WH damaged loss GL; lock on overridden dest bin | `erb/src/modules/wms/transfers/wmsStockTransfers.controller.ts` | Two-step dispatch & partial receive work, but 3 HIGH defects affect partial receipts/reversals & same-WH damage GL |
| Physical Counts | Yes | — | Batch import / barcode count entry | `erb/src/modules/wms/countsAndAdjustments/wmsCountsAdjustments.controller.ts` | Create, update counted qty, complete, auto-generate draft adjustment from variance |
| Stock Adjustments | — | Yes | `require_adjustment_approval` toggle enforcement; GL `isReversal` flag check on loss/gain | `erb/src/modules/wms/countsAndAdjustments/wmsCountsAdjustments.controller.ts` | Has empty `if (settings.require_adjustment_approval ...)` block; direct `approve` from `draft` always allowed |
| Returns (Purchase & Issue) | — | Yes | Return reversal `reversal_of_movement_id` FK population | `erb/src/modules/wms/returns/wmsStockReturns.controller.ts` | Returnable qty tracking & historical cost recovery implemented |
| Accounting Integration | — | Yes | Closed-period check when `auto_post_gl=false`; multi-JE transfer reversal | `erb/src/services/wms/wmsAccounting.service.ts` | Uses `AccountingPostingEngine` & `ReversalEngineService` (`reverseDocumentPosting` skips period check if `!existingPosted`) |
| Dashboard & Reports | — | Yes | Unbounded DB aggregation queries (no 1000/2000 limit truncation); server-side `.xlsx` export | `erb/src/modules/wms/access/wmsAccess.controller.ts`, `erb/src/modules/wms/reports/wmsReports.controller.ts` | Real DB aggregations, date presets, 5 reports; `periodMovements` capped at `1000` & `totalProducts` filtered by `createdAt` when preset selected |

---

## Section 5 — Frontend Modules Audit

Inspection of disk files confirmed **34 page files** under `newerp/app/[locale]/(main)/wms/`, **9 WMS components** under `newerp/components/wms/`, and **6 WMS library files** under `newerp/lib/`. Every WMS page wraps its content in `<WmsRoleGuard>`.

| Frontend Area / Module | Implemented | Partially Implemented | Missing | Route / File Path(s) | Notes |
|---|---|---|---|---|---|
| WMS Dashboard & Analytics | — | Yes | — | `newerp/app/[locale]/(main)/wms/page.tsx` | 10 KPI cards, 4 Recharts charts (`ResponsiveContainer`), 3 top tables, low stock, recent moves, 7 date presets, `hasSalesModule === false` banner |
| Main ERP Dashboard Widget | Yes | — | — | `newerp/components/wms/MainDashboardWmsWidget.tsx`, integrated in `app/[locale]/(main)/dashpord/page.tsx` | Shows inventory valuation, low-stock count & recent 3 moves for authorized users |
| Warehouses & Details / Bins | Yes | — | — | `wms/warehouses/page.tsx`, `wms/warehouses/[id]/page.tsx` | Warehouse CRUD + nested storage locations manager (`FormModal`, `DataTable`) |
| Products, Categories, Units, Suppliers | Yes | — | — | `wms/products/page.tsx`, `wms/products/[id]/page.tsx`, `wms/categories/page.tsx`, `wms/units/page.tsx`, `wms/suppliers/page.tsx` | Master CRUD pages with `useListPage` & `ListFilters` (`products/page.tsx` passes `wmsProductSchema`) |
| Stock Balances & Ledger | — | Yes | Revaluation history reversal action | `wms/stock/page.tsx`, `wms/stock/[productId]/page.tsx`, `wms/movements/page.tsx`, `components/wms/RevalueStockModal.tsx` | Dual Warehouse/Location views; product card displays `warehouseCosts` vs `locationBalances` + inline Revalue modal |
| Goods Receipts (GRN) | Yes | — | — | `wms/receipts/page.tsx`, `wms/receipts/new/page.tsx`, `wms/receipts/[id]/page.tsx` | List, new draft, draft edit, confirm, delete, reverse + journal badge |
| Stock Issues | Yes | — | — | `wms/issues/page.tsx`, `wms/issues/new/page.tsx`, `wms/issues/[id]/page.tsx` | List, new draft (employee/department selectors), draft edit, confirm, reverse |
| Transfers | Yes | — | — | `wms/transfers/page.tsx`, `wms/transfers/new/page.tsx`, `wms/transfers/[id]/page.tsx` | List, new transfer, partial receive + damage inputs per line, cancel/dispatch/receive/reverse |
| Physical Counts | Yes | — | — | `wms/counts/page.tsx`, `wms/counts/new/page.tsx`, `wms/counts/[id]/page.tsx` | Create count, inline counted qty edits, complete, one-click generate adjustment |
| Adjustments | — | Yes | Draft editing UI on details page | `wms/adjustments/page.tsx`, `wms/adjustments/new/page.tsx`, `wms/adjustments/[id]/page.tsx` | Supports submit/approve/reject/reverse; `adjustments/[id]/page.tsx` lacks inline draft edit controls |
| Returns (Purchase & Issue) | — | Yes | Draft editing UI on details view | `wms/returns/purchase/{page,new,[id]/page}.tsx`, `wms/returns/issue/{page,new,[id]/page}.tsx`, `components/wms/{ReturnsListView,NewReturnFormView,ReturnDetailsView}.tsx` | `ReturnDetailsView.tsx` omits `canEdit` / `onToggleEdit` props on `DocumentActionBar` |
| Reports & Excel Export | — | Yes | Localized date preset labels; server-side export / >1000 product lookup | `wms/reports/page.tsx` | 5 report tabs + client XLSX export; **preset buttons render raw keys (`all`, `this_month`, etc.) instead of AR/EN labels** |
| Settings & Warehouse Managers | Yes | — | — | `wms/settings/page.tsx`, `lib/wmsAuthStore.ts` | GL account dropdowns, workflow switches, `WAREHOUSE_MANAGER` assignment & granular permission checkboxes |
| Sidebar & i18n Dictionaries | — | Yes | Full `messages/*.json` key coverage | `newerp/components/sidebar/AppSidebar.tsx`, `newerp/lib/menu.ts`, `newerp/messages/{ar,en}.json` | Sidebar group works cleanly; `ar.json`/`en.json` only hold `sidebar.items.wms*` + 3 top-level `wms` keys while pages hardcode `isAr ? ... : ...` |

*Note on Shared `DataTable` (`newerp/components/shared/DataTable.tsx` line 18 & 338):* `DataTable` row `actions` use global `can(user.role, a.permission)` rather than `canWithWmsAccess`. Current WMS pages generally place row actions inside custom column `render` cells instead of passing `actions` with `permission`, avoiding immediate breakage, but using `actions` with `permission` in future WMS pages would hide actions from `WAREHOUSE_MANAGER` users.

---

## Section 6 — Inventory and Costing Logic

Direct inspection of `erb/src/services/wms/wmsCosting.service.ts`, `erb/src/services/wms/wmsLedger.service.ts`, and `erb/src/modules/wms/*` establishes the following behaviors:

1. **Stock Quantity Calculation:** Quantified in base units (`qty_base = round4(qty_input * conversion_factor)`) via `resolveActiveProductAndConversion` (`wmsDocumentHelpers.ts` lines 44–83). Bin-level balances reside in `wms_stock_balances`, while warehouse-wide totals reside in `wms_warehouse_product_costs`.
2. **Stock Balance Maintenance:** `WmsStockBalance` and `WmsWarehouseProductCost` are database projections updated **only** inside `WmsLedgerService` (`postInboundReceipt`, `postOutboundMovement`, `adjustInTransitQty`) under active Sequelize transactions and `FOR UPDATE` row locks. No REST endpoint exposes direct updates to balances or movements.
3. **Inbound Movements:** `WmsLedgerService.postInboundReceipt` (`wmsLedger.service.ts`) adds `qtyBase` to `whCost.total_on_hand_qty` and `balance.on_hand_qty`, appends an immutable `wms_stock_movements` row (`direction: "in"`, `signed_qty_base: +qtyBase`), updates moving WAC if `recalculateCost !== false`, and calls `syncWarehouseLocationCosts`.
4. **Outbound Movements:** `WmsLedgerService.postOutboundMovement` locks slots, checks available quantity (`on_hand_qty - reserved_qty`), throws HTTP 422 (`AppError`) on shortfall unless `allow_negative_stock` is enabled, uses `whCost.current_unit_cost` (or explicit override for reversals), creates an immutable `wms_stock_movements` row (`direction: "out"`, `signed_qty_base: -qtyBase`), and updates warehouse+location projections.
5. **Weighted Average Cost (WAC) Formula:** Implemented in `WmsCostingService.computeMovingWeightedAverage` (`wmsCosting.service.ts` lines 29–51):
   ```ts
   const oldStockValue = oldQty * oldUnitCost;
   const rawNewAvg = (oldStockValue + receivedTotalValue) / newQty;
   const newAvgCost = round4(Math.max(0, rawNewAvg));
   const newTotalValue = round2(newQty * newAvgCost);
   ```
   Verified in Task 2 test script: `((10 * 100) + (5 * 150)) / 15 = 116.6667`.
6. **Costing Scope (Warehouse+Product vs. Location):** Costing is strictly **per `warehouse_id + product_id`** in `WmsWarehouseProductCost`, and `syncWarehouseLocationCosts` (`wmsLedger.service.ts`) propagates the identical `current_unit_cost` across all `WmsStockBalance` location rows in that warehouse.
7. **Manual Revaluation Workflow:** `WmsCostingService.revalueStock` (`wmsCosting.service.ts` lines 58–273) validates `assertPeriodOpenForDate(effectiveDate)`, rejects zero-quantity products (`total_on_hand_qty <= 0`), computes `previousTotalValue = round2(qty * previousCost)` and `newTotalValue = round2(qty * newUnitCost)`, inserts an immutable `wms_cost_revaluations` row, updates `whCost` and all warehouse bin rows, appends a `revaluation` entry in `wms_stock_movements` (`location_id: null`, `qty_base: 0`, `signed_qty_base: 0`), posts a balanced GL revaluation JE via `WmsAccountingService.postRevaluationEntry`, and calls `auditFromRequest`.
8. **Scope of Revaluation:** Revaluation affects **all remaining quantity** (`whCost.total_on_hand_qty`) in the selected warehouse (`syncWarehouseLocationCosts` updates every bin's `avg_unit_cost`).
9. **Costing of Future Issues:** `WmsStockIssuesController.confirmIssue` calls `WmsLedgerService.postOutboundMovement`, which reads the locked `whCost.current_unit_cost` at confirmation time and persists that exact `unit_cost` snapshot on `WmsStockIssueItem` and `WmsStockMovement`.
10. **Immutability of Historical Movements:** Confirmed. No `PATCH`/`DELETE` endpoints exist for `wms_stock_movements` or `wms_cost_revaluations`. Reversals create compensating movements (`grn_reversal`, `issue_reversal`, etc.) rather than deleting or mutating historical receipts.
11. **Inventory Valuation Calculation & Subledger/GL Precision Risk (HIGH):** `WmsWarehouseProductCost.total_value` stores `round2(qty * round4(current_unit_cost))`. Because unit costs are rounded to 4 decimals (`round4`), fractional quantities/unit prices (e.g., `3000` units costing `100.00` total → `0.0333`/unit → `3000 * 0.0333 = 99.90`) cause subledger `total_value` to diverge from exact invoice/GL `1301` (`100.00`). Similarly, `revalueStock` calculates `previousTotalValue = round2(qty * prevCost)` instead of reading stored `whCost.total_value`, and negative-value reversal clamping (`Math.max(0, whCost.total_value - overrideCostDeductionTotal)`) can decouple subledger valuation from GL when returning items at a historical cost higher than current WAC.
12. **Negative Stock Prevention:** Disabled by default (`wms_settings.allow_negative_stock = false`, warehouse `allow_negative_stock = null` inherits settings). `WmsLedgerService.postOutboundMovement` throws HTTP `422` whenever `available < qtyBase` and `allowNegative` is false. Verified by Task 2 (`PASS 5`) and Task 3 (`PASS 2`).
13. **Concurrency Protection:**
    - `WmsLedgerService.lockSlots` canonically sorts `(warehouse_id, product_id)` and `(warehouse_id, location_id, product_id)` tuples, upserts rows via `ON CONFLICT DO NOTHING`, and acquires PostgreSQL `FOR UPDATE` row locks inside the active transaction to prevent deadlocks and lost updates. Verified by Task 2 parallel execution test (`PASS 7`: qty=20 exact sum).
    - **Concurrency Gap (`PostingLockService`):** `erb/src/services/posting/postingLock.service.ts` acquires/releases `pg_try_advisory_lock` via `sequelize.query` without passing `{ transaction }`, risking lock/unlock on different Neon pool connections under high load.
14. **Duplicate Request Protection:**
    - Conditional unique partial index on `idempotency_key` in `wms_goods_receipts`, `wms_stock_issues`, and `wms_stock_movements`.
    - Document state transitions (`confirm`, `reverse`, `dispatch`, `approve`) lock document rows with `Transaction.LOCK.UPDATE` before checking `status` and return HTTP `409 Conflict` on duplicate submissions (verified by Task 2 `PASS 2/6/7` and Task 3 `PASS 2`).
    - **Defect (`reversal_of_movement_id`):** Although `WmsLedgerService` interfaces accept `reversalOfMovementId`, both `postInboundReceipt` and `recordZeroImpactMovement` fail to pass `reversal_of_movement_id` into `WmsStockMovement.create(...)`, leaving `reversal_of_movement_id = NULL` on inbound/revaluation reversals.

---

## Section 7 — Warehouse Manager and Permissions

- **Implementation of `WAREHOUSE_MANAGER` (`مدير مخزن`):** Defined in `erb/src/modules/wms/wmsPermissions.ts` (`WMS_ROLE_PROFILE`) and persisted in `wms_warehouse_assignments`. **Existing PostgreSQL `enum_users_role` (`SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE`) is completely unchanged**, verified directly against `pg_enum` (`ROLE_ENUMS`).
- **Warehouse Assignment & Scoping:** Users (typically `EMPLOYEE` global role) are assigned to specific warehouses (`warehouse_id`) or all company warehouses (`all_warehouses = true`) with explicit JSONB `permissions_json`.
  - Backend `attachWmsContext` (`erb/src/modules/wms/wmsAuth.middleware.ts`) builds `WmsRequestContext`: `SUPER-ADMIN`, `ADMIN`, and `ACCOUNTING` receive `allowedWarehouseIds = null` (broad access within their company scope), while assigned `WAREHOUSE_MANAGER` users receive exact `allowedWarehouseIds: number[]`. Unassigned `EMPLOYEE` and `HR` users get empty `permissions` and `allowedWarehouseIds = []`.
- **Backend Enforcement:** Every endpoint on `wms.routes.ts` passes `auth.protectedRoutes` → `attachWmsContext` → `requireWmsPermission(...)`. List endpoints call `applyWarehouseScopeToWhere()`, and single-document/mutation handlers call `assertWarehouseAccess(warehouseId, req, transaction)` returning HTTP `403`. Verified in Tasks 1, 3, and 4 tests.
- **Frontend vs. Backend Parity:** Both `erb/src/modules/wms/wmsPermissions.ts` and `newerp/lib/permissions.ts` define identical **19 WMS permissions**:
  - Standard (14): `read:wmsDashboard`, `read:warehouses`, `manage:warehouses`, `read:products`, `manage:products`, `read:suppliers`, `manage:suppliers`, `read:stock`, `manage:stockReceipts`, `manage:stockIssues`, `manage:stockTransfers`, `manage:stockAdjustments`, `manage:stockReturns`, `read:wmsReports` (default granted to `WAREHOUSE_MANAGER`).
  - Sensitive Governance (5, excluded from default `WAREHOUSE_MANAGER` preset unless explicitly checked by admin): `approve:stockAdjustments`, `revalue:stockCost`, `reverse:wmsDocuments`, `manage:wmsSettings`, `manage:wmsAssignments` (accounting defaults include `read:*`, `approve:stockAdjustments`, `revalue:stockCost`, `reverse:wmsDocuments`, `read:wmsReports`).
  - Frontend uses `useWmsAccessStore` + `canWithWmsAccess` + `<WmsRoleGuard>` to mirror backend permissions accurately. Note: `DataTable` built-in `actions[].permission` still uses `can()` instead of `canWithWmsAccess()`.

---

## Section 8 — Accounting Integration

Inspecting `erb/src/services/wms/wmsAccounting.service.ts` and `erb/src/services/wms/wmsGlAccounts.service.ts` confirms all financial postings reuse `AccountingPostingEngine` (`erb/src/services/posting/postingEngine.service.ts`), `ReversalEngineService`, and `assertPeriodOpenForDate` without altering existing HR/payroll accounting logic.

### Verified GL Accounts (`accounts` table)
Verified live in PostgreSQL (`WMS_GL_ACCOUNTS`):
- `1301`: Inventory Asset (`asset`, `debit`, `is_posting: true`)
- `1302`: Goods In Transit (`asset`, `debit`, `is_posting: true`)
- `2101`: Supplier Payables (`liability`, `credit`, `is_posting: true`)
- `2102`: Goods Received Not Invoiced — GRNI (`liability`, `credit`, `is_posting: true`)
- `3201`: Inventory Opening Balance Equity (`equity`, `credit`, `is_posting: true`)
- `42001`: Inventory Gain (`revenue`, `credit`, `is_posting: true`)
- `54001`: COGS & Stock Issues (`expense`, `debit`, `is_posting: true`)
- `54002`: Inventory Loss & Shrinkage (`expense`, `debit`, `is_posting: true`)
*(Configurable via `wms_settings` per company, with optional category overrides on `wms_product_categories` and supplier override `payable_account_id` on `wms_suppliers`.)*

### Journal Mapping by Operation & Verified Gaps
| Operation | Verified Debit / Credit Posting | Reversal & Period Handling | Issues / Gaps Identified |
|---|---|---|---|
| **GRN Confirmation** | DR `1301` (or category `inventory_account_id`) / CR `2102` (GRNI) or `2101` (Supplier AP) | `reverseDocumentPosting` creates balanced reversal JE via `ReversalEngineService` | None major; skips GL if `auto_post_gl = false` |
| **Manual Cost Revaluation** | Value increase: DR `1301` / CR `42001`; Value decrease: DR `54002` / CR `1301` | `assertPeriodOpenForDate` checked upfront; **no revaluation reversal workflow** | Uses `round2(qty * prevCost)` rather than stored `total_value` |
| **Stock Issue** | DR `54001` (or category `cogs_account_id`) / CR `1301` | `reverseDocumentPosting` reverses JE | `JournalLine` does not populate `employee_id`/`department_id` analytics columns on issues |
| **Inter-WH Transfer Dispatch** | DR `1302` (In Transit) / CR `1301` | Reversed via `reverseByJournalEntryId` | Same-warehouse transfers skip dispatch/receipt GL |
| **Transfer Receipt & Damage** | Good qty: DR `1301` / CR `1302`; Damaged qty: DR `54002` / CR `1302` | **BROKEN on partial receipts** (`receipt_journal_entry_id` overwritten per partial batch → reversal strands earlier JEs); **BROKEN on same-WH damage** (`postTransferReceiptEntry` skips GL completely when `is_same_warehouse = true`) | **HIGH** GL reconciliation gaps |
| **Stock Adjustments / Opening** | Gain (`in`): DR `1301` / CR `42001` (or `3201` for `opening_balance`); Loss (`out`): DR `54002` / CR `1301` | Reversed via `reverseDocumentPosting` | Same-direction posting; skips period check on reversal when `auto_post_gl = false` |
| **Purchase & Issue Returns** | Purchase return: DR `2102`/`2101` / CR `1301`; Issue return: DR `1301` / CR `54001` | Reversed via `reverseDocumentPosting` | High historical cost reversals may clamp `total_value` at `0` |
| **Reversal Period Guard** | Uses `assertPeriodOpenForDate` before `ReversalEngineService` | **MEDIUM BUG:** `reverseDocumentPosting` exits early on `!existingPosted` *before* period validation, allowing closed-period reversals when `auto_post_gl = false` or for same-WH transfers; `reverseByJournalEntryId` validates `transfer.transfer_date` rather than `je.posting_date` | Closed-period protection inconsistent |

---

## Section 9 — Dashboard and Analytics

- **Dedicated Dashboard (`newerp/app/[locale]/(main)/wms/page.tsx` → `GET /api/v1/wms/dashboard`):**
  - Real database aggregations enforced by `getWmsCompanyFilter`, `assertWarehouseAccess`, and `applyWarehouseScopeToWhere`.
  - **KPIs:** `totalWarehouses`, `activeWarehouses`, `totalLocations`, `totalProducts`, `activeProducts`, `currentStockQty`, `totalInventoryValuation`, `lowStockProductsCount`, `zeroStockProductsCount`, `goodsReceivedCount` (+ `totalIncomingQty`), `stockIssuedCount` (+ `totalOutgoingQty`), `transfersCount`, `adjustmentsCount`.
  - **Charts (Recharts inside `ResponsiveContainer`):** Incoming vs. Outgoing Qty Over Time (`BarChart`), Cumulative Period Stock Value Change (`LineChart`), Inventory Valuation by Warehouse (`BarChart`), Inventory Valuation by Category (`PieChart`).
  - **Sales vs. Issues Separation:** Backend returns `hasSalesModule: false`; UI renders an explicit Arabic/English alert noting no Sales module is active and outgoing figures represent internal stock issues/consumption/scrap only.
  - **Dashboard Date Filter Gaps (MEDIUM):** When a date preset (`today`, etc.) is active, `wmsAccess.controller.ts` lines 96–119 also filter `WmsProduct.count` by `createdAt` inside that range, causing catalog product counts to drop to `0` on `today`/`yesterday`. Additionally, `periodMovements` query is capped at `limit: 1000`, which truncates chart trends and top-moving calculations in high-volume periods.
- **5 Analytical Reports (`newerp/app/[locale]/(main)/wms/reports/page.tsx` → `/api/v1/wms/reports/*`):**
  1. **Stock Valuation (`/reports/valuation`):** Supports `view=warehouse` (authoritative `wms_warehouse_product_costs`) and `view=location` (`wms_stock_balances` rows; note `location` view computes row value via `round2(q * avg_unit_cost)`).
  2. **Stock Movements (`/reports/movements`):** Date/warehouse/product/type/keyword filtered; capped at `limit: 2000`.
  3. **Low Stock (`/reports/low-stock`):** Active products vs. `wms_warehouse_product_costs` calculating `suggested_reorder_qty`.
  4. **Warehouse Performance (`/reports/warehouse-performance`):** Real incoming/outgoing qtys, transfer/adjustment counts, current valuation.
  5. **Manual Revaluations (`/reports/revaluations`):** Immutable cost revaluation audit with linked GL posting number; capped at `limit: 1000`.
  - **Report UI/Export Gaps:** On `wms/reports/page.tsx` lines 316–326, date preset buttons render raw keys (`all`, `this_month`, etc.) instead of Arabic/English labels, product dropdown only fetches first `1000` records, and Excel export relies purely on client-side `DataTable` XLSX export of loaded rows (no dedicated backend `.xlsx` streaming endpoint).

---

## Section 10 — API Documentation

All **97 endpoints** are mounted under `/api/v1/wms` in `erb/src/modules/wms/wms.routes.ts`, behind `auth.protectedRoutes` (JWT) + `attachWmsContext`. Standard envelope via `formatResponse(status, message, data, meta?)`.

| Method | Path (`/api/v1/wms...`) | Controller Method | Required Permission(s) | Joi Validation | Main Behavior / Response |
|---|---|---|---|---|---|
| `GET` | `/my-access` | `wmsAccessController.getMyAccess` | Authenticated JWT | — | Returns resolved WMS role, warehouse scope & 19-item catalog |
| `GET` | `/dashboard` | `wmsAccessController.getDashboardSummary` | `read:wmsDashboard` \| `read:warehouses` \| `read:products` | — | Scoped KPIs, valuation maps, trends, low-stock & recent moves |
| `GET` | `/settings` | `wmsSettingsController.getSettings` | `manage:wmsSettings` \| `read:warehouses` | — | Effective company/global `wms_settings` + posting GL accounts |
| `PATCH` | `/settings` | `wmsSettingsController.updateSettings` | `manage:wmsSettings` | `updateWmsSettingsSchema` | Validates GL codes (`is_posting=true`) & saves settings + audit |
| `GET` | `/assignments/presets` | `wmsAssignmentsController.getPresets` | `manage:wmsAssignments` | — | Returns `WAREHOUSE_MANAGER` profile & permission presets |
| `GET` | `/assignments` | `wmsAssignmentsController.listAssignments` | `manage:wmsAssignments` | — | Paginated assignment list scoped by company |
| `POST` | `/assignments` | `wmsAssignmentsController.createAssignment` | `manage:wmsAssignments` | `createWmsAssignmentSchema` | Assigns user to specific warehouse or `all_warehouses` |
| `PATCH` | `/assignments/:id` | `wmsAssignmentsController.updateAssignment` | `manage:wmsAssignments` | `updateWmsAssignmentSchema` | Updates warehouse scope, permissions array, or `is_active` |
| `DELETE` | `/assignments/:id` | `wmsAssignmentsController.deleteAssignment` | `manage:wmsAssignments` | `wmsAssignmentIdParamSchema` | Soft-deletes assignment |
| `GET` | `/warehouses` | `wmsWarehousesController.listWarehouses` | `read:warehouses` \| `manage:warehouses` | — | Paginated, searched, scoped warehouse list with nested locations |
| `POST` | `/warehouses` | `wmsWarehousesController.createWarehouse` | `manage:warehouses` | `createWarehouseSchema` | Creates warehouse + auto `MAIN` default location + auto-links creator if scoped |
| `GET` | `/warehouses/:id` | `wmsWarehousesController.getWarehouse` | `read:warehouses` \| `manage:warehouses` | `warehouseIdParamSchema` | Fetches single warehouse (enforces `assertWarehouseAccess`) |
| `PATCH` | `/warehouses/:id` | `wmsWarehousesController.updateWarehouse` | `manage:warehouses` | `updateWarehouseSchema` | Updates warehouse fields & company/location links |
| `DELETE` | `/warehouses/:id` | `wmsWarehousesController.deleteWarehouse` | `manage:warehouses` | `warehouseIdParamSchema` | Soft-deletes warehouse, locations & assignments (no stock balance guard) |
| `GET` | `/warehouses/:warehouseId/locations`, `/locations` | `wmsLocationsController.listLocations` | `read:warehouses` \| `manage:warehouses` | — | Lists bins scoped by authorized warehouse(s) |
| `POST` | `/warehouses/:warehouseId/locations`, `/locations` | `wmsLocationsController.createLocation` | `manage:warehouses` | `createLocationSchema` | Creates bin; manages `is_default` uniqueness |
| `PATCH` | `/locations/:id` | `wmsLocationsController.updateLocation` | `manage:warehouses` | `updateLocationSchema` | Updates bin metadata / default flag |
| `DELETE` | `/locations/:id` | `wmsLocationsController.deleteLocation` | `manage:warehouses` | `locationIdParamSchema` | Soft-deletes bin |
| `GET` | `/categories` | `wmsCategoriesController.listCategories` | `read:products` \| `manage:products` | — | Lists product categories (`company_id` or global) |
| `POST` | `/categories` | `wmsCategoriesController.createCategory` | `manage:products` | `createCategorySchema` | Creates category with optional GL overrides |
| `PATCH` | `/categories/:id` | `wmsCategoriesController.updateCategory` | `manage:products` | `updateCategorySchema` | Updates category |
| `DELETE` | `/categories/:id` | `wmsCategoriesController.deleteCategory` | `manage:products` | `categoryIdParamSchema` | Soft-deletes category |
| `GET` | `/units/conversions` | `wmsUnitsController.listConversions` | `read:products` \| `manage:products` | — | Lists active UoM conversions |
| `POST` | `/units/conversions` | `wmsUnitsController.createConversion` | `manage:products` | `createConversionSchema` | Creates conversion rule |
| `PATCH` | `/units/conversions/:id` | `wmsUnitsController.updateConversion` | `manage:products` | `updateConversionSchema` | Updates conversion factor/status |
| `DELETE` | `/units/conversions/:id` | `wmsUnitsController.deleteConversion` | `manage:products` | `unitIdParamSchema` | Soft-deletes conversion |
| `GET` | `/units` | `wmsUnitsController.listUnits` | `read:products` \| `manage:products` | — | Lists units of measurement |
| `POST` | `/units` | `wmsUnitsController.createUnit` | `manage:products` | `createUnitSchema` | Creates UoM |
| `PATCH` | `/units/:id` | `wmsUnitsController.updateUnit` | `manage:products` | `updateUnitSchema` | Updates UoM |
| `DELETE` | `/units/:id` | `wmsUnitsController.deleteUnit` | `manage:products` | `unitIdParamSchema` | Soft-deletes UoM |
| `GET` | `/products/next-sku` | `wmsProductsController.nextSku` | `read:products` \| `manage:products` | — | Generates next `SKU-XXXX` candidate |
| `POST` | `/products/upload-image` | `wmsProductsController.uploadImage` | `manage:products` | *Missing Joi validation* | Saves base64 PNG/JPG/WEBP (<=2MB) to `uploads/public/wms/products/...` |
| `GET` | `/products` | `wmsProductsController.listProducts` | `read:products` \| `manage:products` | — | Paginated SKU catalog filtered by category/unit/type/active |
| `POST` | `/products` | `wmsProductsController.createProduct` | `manage:products` | `createProductSchema` | Creates product with separate `selling_price` & `standard_cost` |
| `GET` | `/products/:id` | `wmsProductsController.getProduct` | `read:products` \| `manage:products` | `productIdParamSchema` | Product details + conversions |
| `PATCH` | `/products/:id` | `wmsProductsController.updateProduct` | `manage:products` | `updateProductSchema` | Updates product (unblocked `base_unit_id` edit) |
| `DELETE` | `/products/:id` | `wmsProductsController.deleteProduct` | `manage:products` | `productIdParamSchema` | Soft-deletes product (no active-stock check) |
| `GET/POST/GET:id/PATCH:id/DELETE:id` | `/suppliers`, `/suppliers/:id` | `wmsSuppliersController.*` | `read:suppliers` (GET) / `manage:suppliers` (write) | `create/update/supplierIdParamSchema` | Full supplier CRUD + GL payable account validation (5 endpoints) |
| `GET` | `/stock/balances` | `wmsStockController.listBalances` | `read:stock` | — | Scoped paginated balances (`view=warehouse` or `view=location`) |
| `GET` | `/stock/movements` | `wmsStockController.listMovements` | `read:stock` | — | Scoped immutable ledger query (date/type/warehouse/location/product/keyword) |
| `GET` | `/stock/revaluations` | `wmsStockController.listRevaluations` | `read:stock` \| `revalue:stockCost` | — | Lists up to 100 latest cost revaluations |
| `GET` | `/stock/products/:productId` | `wmsStockController.getProductStockDetails` | `read:stock` | `stockProductIdParamSchema` | Product card: warehouse WACs, location qtys, 50 moves, revaluations |
| `POST` | `/stock/revalue` | `wmsStockController.revalueStock` | `revalue:stockCost` | `revalueStockSchema` | Executes atomic manual cost revaluation + GL JE + Audit |
| `GET/POST/GET:id/PATCH:id/DELETE:id` | `/receipts`, `/receipts/:id` | `wmsGoodsReceiptsController.*` | `read:stock` \| `manage:stockReceipts` / `manage:stockReceipts` | `create/update/goodsReceiptIdParamSchema` | GRN draft lifecycle CRUD (5 endpoints) |
| `POST` | `/receipts/:id/confirm` | `wmsGoodsReceiptsController.confirmReceipt` | `manage:stockReceipts` | `goodsReceiptIdParamSchema` | Confirms GRN → moving WAC + ledger + GL JE |
| `POST` | `/receipts/:id/reverse` | `wmsGoodsReceiptsController.reverseReceipt` | `reverse:wmsDocuments` | `reverseGoodsReceiptSchema` | Reverses confirmed GRN + GL reversal JE + outbound movement |
| `GET/POST/GET:id/PATCH:id/DELETE:id` | `/issues`, `/issues/:id` | `wmsStockIssuesController.*` | `read:stock` \| `manage:stockIssues` / `manage:stockIssues` | `create/update/stockIssueIdParamSchema` | Stock Issue draft lifecycle CRUD (5 endpoints) |
| `POST` | `/issues/:id/confirm` | `wmsStockIssuesController.confirmIssue` | `manage:stockIssues` | `stockIssueIdParamSchema` | Confirms Issue at current WAC + GL JE (`54001` / `1301`) |
| `POST` | `/issues/:id/reverse` | `wmsStockIssuesController.reverseIssue` | `reverse:wmsDocuments` | `reverseStockIssueSchema` | Reverses Issue + restores stock + GL reversal |
| `GET/POST/GET:id/PATCH:id` | `/transfers`, `/transfers/:id` | `wmsStockTransfersController.*` | `read:stock` \| `manage:stockTransfers` / `manage:stockTransfers` | `create/update/stockTransferIdParamSchema` | Transfer draft CRUD (4 endpoints) |
| `POST` | `/transfers/:id/cancel` | `wmsStockTransfersController.cancelTransfer` | `manage:stockTransfers` | `stockTransferIdParamSchema` | Cancels draft transfer |
| `POST` | `/transfers/:id/dispatch` | `wmsStockTransfersController.dispatchTransfer` | `manage:stockTransfers` | `stockTransferIdParamSchema` | Dispatches source stock (`1302` In-Transit JE if cross-WH) |
| `POST` | `/transfers/:id/receive` | `wmsStockTransfersController.receiveTransfer` | `manage:stockTransfers` | `receiveStockTransferSchema` | Partial/full receipt + damage write-off |
| `POST` | `/transfers/:id/reverse` | `wmsStockTransfersController.reverseTransfer` | `reverse:wmsDocuments` | `reverseStockTransferSchema` | Reverses dispatched/received transfer |
| `GET/POST/GET:id/PATCH:id` | `/physical-counts`, `/physical-counts/:id` | `wmsCountsAdjustmentsController.*` | `read:stock` \| `*Adjustments` / `manage:stockAdjustments` | `create/update/physicalCountIdParamSchema` | Physical count CRUD (4 endpoints) |
| `POST` | `/physical-counts/:id/complete` | `wmsCountsAdjustmentsController.completePhysicalCount` | `manage:stockAdjustments` | `physicalCountIdParamSchema` | Marks physical count completed |
| `POST` | `/physical-counts/:id/generate-adjustment` | `wmsCountsAdjustmentsController.generateAdjustmentFromCount` | `manage:stockAdjustments` | `physicalCountIdParamSchema` | Generates draft adjustment from non-zero count variances |
| `GET/POST/GET:id/PATCH:id` | `/adjustments`, `/adjustments/:id` | `wmsCountsAdjustmentsController.*` | `read:stock` \| `*Adjustments` / `manage:stockAdjustments` | `create/update/adjustmentIdParamSchema` | Stock adjustment CRUD (4 endpoints) |
| `POST` | `/adjustments/:id/submit` | `wmsCountsAdjustmentsController.submitAdjustmentForApproval` | `manage:stockAdjustments` | `adjustmentIdParamSchema` | Submits draft adjustment → `pending_approval` |
| `POST` | `/adjustments/:id/reject` | `wmsCountsAdjustmentsController.rejectAdjustment` | `approve:stockAdjustments` | `adjustmentIdParamSchema` | Rejects `pending_approval` adjustment |
| `POST` | `/adjustments/:id/approve` | `wmsCountsAdjustmentsController.approveAdjustment` | `approve:stockAdjustments` | `adjustmentIdParamSchema` | Confirms adjustment, updates WAC/stock & posts GL |
| `POST` | `/adjustments/:id/reverse` | `wmsCountsAdjustmentsController.reverseAdjustment` | `reverse:wmsDocuments` | `reverseStockAdjustmentSchema` | Reverses confirmed adjustment |
| `GET/POST/GET:id/PATCH:id/DELETE:id` | `/returns`, `/returns/:id` | `wmsStockReturnsController.*` | `read:stock` \| `manage:stockReturns` / `manage:stockReturns` | `create/update/stockReturnIdParamSchema` | Purchase & Issue Return draft CRUD (5 endpoints) |
| `POST` | `/returns/:id/confirm` | `wmsStockReturnsController.confirmReturn` | `manage:stockReturns` | `stockReturnIdParamSchema` | Confirms return against GRN/Issue returnable caps |
| `POST` | `/returns/:id/reverse` | `wmsStockReturnsController.reverseReturn` | `reverse:wmsDocuments` | `reverseStockReturnSchema` | Reverses confirmed return |
| `GET` | `/reports/valuation` | `wmsReportsController.getValuationReport` | `read:wmsReports` \| `read:stock` | — | Warehouse or location valuation report |
| `GET` | `/reports/movements` | `wmsReportsController.getMovementReport` | `read:wmsReports` \| `read:stock` | — | Scoped movement ledger report (`limit: 2000`) |
| `GET` | `/reports/low-stock` | `wmsReportsController.getLowStockReport` | `read:wmsReports` \| `read:stock` | — | Low-stock & zero-stock report with reorder quantities |
| `GET` | `/reports/warehouse-performance` | `wmsReportsController.getWarehousePerformanceReport` | `read:wmsReports` | — | In/out qty, transfer/adjustment counts, current valuation per WH |
| `GET` | `/reports/revaluations` | `wmsReportsController.getRevaluationReport` | `read:wmsReports` \| `revalue:stockCost` | — | Manual revaluation audit report (`limit: 1000`) |

*(Total distinct route registrations in `erb/src/modules/wms/wms.routes.ts`: **97** — note two pairs `/warehouses/:warehouseId/locations` and `/locations` map to the same locations controller, accounting for 95 unique handler operations + 2 path aliases = 97 registered routes.)*

---

## Section 11 — Testing and Build Status

| Check Description | Exact Command Executed | Result | Details Observed |
|---|---|---|---|
| **Committed Repo Tests** | `Get-ChildItem *test* / *spec*` across `erb` & `newerp` | **Missing** (0 WMS test files in repo) | Only legacy manual scripts exist under `erb/database/scripts/` (`test-auto-absence.ts`, `test-biometric-attendance.ts`, `test-payroll-integration.ts`, `test-posting-engine.ts`). No Jest/Vitest/Playwright suite committed in repository. |
| **Backend TypeScript & Build** | `cd erb; npx tsc --noEmit; npm run build` | **PASSED** (`exit 0`, 35s) | Clean TypeScript compilation (`tsc`) across entire backend including WMS. |
| **Frontend `next typegen` + `tsc`** | `cd newerp; npx next typegen; npx tsc --noEmit` | **FAILED** (`typegen=0`, `tsc=2`) | Failed exclusively in generated `.next/dev/types/routes.d.ts` (lines 127–202 syntax errors from truncated `.next/dev` artifact) and `.next/dev/types/validator.ts` (line 578). Zero WMS source errors reported, but clean full `tsc` could not pass while corrupted `.next/dev` file remains. |
| **Frontend Production Build** | `cd newerp; npm run build` | **FAILED** (`exit 1`) | Failed in offline environment because Turbopack `next/font/google` could not fetch `Cairo`, `Geist`, and `Geist Mono` from `https://fonts.googleapis.com` (`./app/[locale]/layout.tsx`). |
| **Frontend WMS ESLint** | `cd newerp; npx eslint "app/[locale]/(main)/wms" "components/wms" "lib/services/wms" "lib/validations/wms" "lib/wmsAuthStore.ts"` | **FAILED** (`exit 1`) | **44 problems (40 errors, 4 warnings)**, mostly `react-hooks/set-state-in-effect` (`WmsRoleGuard.tsx`, `RevalueStockModal.tsx`, `ReturnDetailsView.tsx`, `ReturnsListView.tsx`, etc.) and `@typescript-eslint/no-unused-vars`. (Full repo `npm run lint` also exited `1` with 534 problems: 353 errors, 181 warnings.) |
| **Task 1 E2E Script** *(external scratch)* | `npx ts-node --transpile-only .../scratch/verify_wms_task1.ts` | **PASSED** (`exit 0`, **6/6 PASS groups**) | Verified 9 foundation tables, 8 GL accounts, 403 RBAC, WH+default bin auto-creation, categories/units/products/suppliers, `WAREHOUSE_MANAGER` scoping, dashboard/audit/HR regression. |
| **Task 2 E2E Script** *(external scratch)* | `npx ts-node --transpile-only .../scratch/verify_wms_task2.ts` | **PASSED** (`exit 0`, **8/8 PASS groups**) | Verified 7 Task 2 tables, GRN draft/edit/confirm/409 dup, moving WAC (`116.6667`), manual revaluation (`15*150=2250`), issue cost snapshot, 422 negative stock, GRN reversal, concurrent 200/409 race + parallel serialized qty (`20`), permissions. |
| **Task 3 E2E Script** *(external scratch)* | `npx ts-node --transpile-only .../scratch/verify_wms_task3.ts` | **PASSED** (`exit 0`, **7/7 PASS groups**) | Verified 10 Task 3 tables, stock issue GL & 422/409 guards, same-WH & cross-WH transfer with damage GL, physical count → adjustment approval & opening balance, purchase/issue returns & 400 excess guards, ledger-to-balance math (`SUM(signed_qty_base) === SUM(on_hand_qty)`), Task 3 dashboard KPIs. |
| **Task 4 E2E Script** *(external scratch)* | `npx ts-node --transpile-only .../scratch/verify_wms_task4.ts` | **PASSED** (`exit 0`, **4/4 PASS groups**) | Verified dashboard 7 presets (`7*60=420`), `hasSalesModule===false`, all 5 reports, scoped manager 403/filtered export isolation, existing HR/Contracts/Attendance/Payroll/Accounting/Audit non-regression. |
| **Post-Test DB Hygiene Check** | `.../scratch/audit_db_inspect.ts` | **PASSED** (`exit 0`) | Confirmed `wms_stock_balances=0`, `wms_stock_movements=0` (clean E2E cleanup of ledger/balance tables; soft-deleted master test records remain marked `is_deleted=true`). |

---

## Section 12 — Security and Data Integrity

- **Authentication & RBAC:** All 97 endpoints enforce `auth.protectedRoutes` + `attachWmsContext` + `requireWmsPermission`. No public unauthenticated endpoints exist under `/api/v1/wms/*`.
- **Warehouse & Company Scoping:** `applyWarehouseScopeToWhere` and `assertWarehouseAccess` strictly isolate `WAREHOUSE_MANAGER` users to assigned warehouses and company users to their `company_id`.
- **Input Validation:** All POST/PATCH operational & master endpoints validate inputs using Joi (`erb/src/modules/wms/*/*.validation.ts`) except `POST /api/v1/wms/products/upload-image`, which validates image format manually with regex/size check (`<= 2MB`) rather than middleware Joi schema. Global `express-xss-sanitizer` runs in `erb/server.ts`.
- **SQL Injection Risk:** Low. Controllers use Sequelize ORM with parameterized `Op` operators; raw SQL in `WmsDocumentNumberService`, `WmsLedgerService`, and `WmsCostingService` uses named `:replacements` bindings.
- **Transaction Boundaries & Concurrency:** Stock-mutating flows execute inside `sequelize.transaction()` with `FOR UPDATE` row locks on documents and canonical sorted locks (`lockSlots`) on warehouse+product and location balances. **Weakness:** `PostingLockService` advisory locks execute without `{ transaction }`, risking acquire/release connection mismatches on pooled Postgres (`pg`) connections; `AuditService.log` (`auditFromRequest`) runs outside the caller's Sequelize transaction, so failed commits could leave an audit log if logged prior to commit, or a post-commit failure could skip auditing (note: controllers generally log immediately before `transaction.commit()`, reducing risk except if `commit()` fails).
- **Ledger Immutability & Financial Precision:** `wms_stock_movements` and `wms_cost_revaluations` have no update/delete endpoints. However, **4-decimal WAC rounding (`round4`) + 2-decimal `total_value` recalculation** can cause minor cent drift against exact 2-decimal GL postings (`1301`). Additionally, reversals log `action: "UPDATE"` in `AuditLog` rather than a distinct `"REVERSE"`/`"REJECT"` action, and `reversal_of_movement_id` is omitted (`NULL`) when `WmsLedgerService` creates inbound/revaluation compensation movements.

---

## Section 13 — Missing and Incomplete Features

### HIGH Severity
1. **Partial Transfer Receipt Reversal Orphaned GL Journals**
   - **Evidence & Files:** `erb/src/modules/wms/transfers/wmsStockTransfers.controller.ts` (`receiveTransfer`, `reverseTransfer`), `wms_stock_transfers.receipt_journal_entry_id`.
   - **Impact:** Receiving a transfer across multiple partial deliveries overwrites `receipt_journal_entry_id` each time. Reversing the transfer later only reverses the final partial receipt JE, leaving earlier receipt JEs `posted` and corrupting GL balances (`1301` vs `1302`).
   - **Recommended Fix:** Store an array/join table or lookup all `JournalEntry` rows with `reference_type = 'wms_stock_transfer'` / `reference_id = transfer.id` (or dispatch vs. receipt reference sub-types) and reverse every non-reversed receipt JE on transfer reversal.
2. **Partial Transfer `destination_location_id` Override Leaves Stuck `incoming_qty`**
   - **Evidence & Files:** `erb/src/modules/wms/transfers/wmsStockTransfers.controller.ts` (`receiveTransfer` / `lockSlots`).
   - **Impact:** Supplying a different `destination_location_id` during `receiveTransfer` does not lock the new location upfront, decrements `incoming_qty` on the previous location, and overwrites `item.destination_location_id` — leaving subsequent partials/reversals out of sync with `wms_stock_balances.incoming_qty`.
   - **Recommended Fix:** Lock both original and overridden destination slots upfront, keep dispatch `incoming_qty` tracked on original `item.destination_location_id`, or update `incoming_qty` atomically upon override.
3. **Same-Warehouse Transfer With Damaged Quantity Omits GL Loss Entry**
   - **Evidence & Files:** `erb/src/services/wms/wmsAccounting.service.ts` (`postTransferReceiptEntry`).
   - **Impact:** `postTransferReceiptEntry` skips GL posting completely whenever `transfer.is_same_warehouse` is `true`, even if `damaged_base_qty > 0` permanently removes stock from `on_hand_qty` — failing to credit `1301` (Inventory Asset) and debit `54002` (Inventory Loss).
   - **Recommended Fix:** Post DR `54002` / CR `1301` for `damaged_base_qty * unit_cost` whenever `is_same_warehouse === true` and `damaged_base_qty > 0`.
4. **WAC 4-Decimal Subledger Rounding Drift vs. Exact 2-Decimal GL (`1301`) & Reversal Value Clamping**
   - **Evidence & Files:** `erb/src/services/wms/wmsCosting.service.ts` (`computeMovingWeightedAverage`, `revalueStock`), `erb/src/services/wms/wmsLedger.service.ts` (`postOutboundMovement`).
   - **Impact:** `newTotalValue = round2(newQty * round4(rawNewAvg))` can drift from exact accumulated invoice/GL value (e.g., `3000 @ 100/3000` → `99.90` subledger vs `100.00` GL), and `Math.max(0, whCost.total_value - overrideCostDeductionTotal)` during historical-cost returns can clamp valuation to zero while stock qty remains > 0.
   - **Recommended Fix:** Maintain accumulated `total_value = round2(old_total_value + delta_total_value)` directly from exact transaction value (`current_unit_cost = total_value / total_qty`), rather than recomputing `total_value` from truncated `round4(avg)`.
5. **Dropped `reversal_of_movement_id` FK in `WmsLedgerService`**
   - **Evidence & Files:** `erb/src/services/wms/wmsLedger.service.ts` (`postInboundReceipt`, `recordZeroImpactMovement`).
   - **Impact:** Issue reversals and return reversals declare `reversalOfMovementId` in method parameters but omit `reversal_of_movement_id` inside `WmsStockMovement.create`, leaving `reversal_of_movement_id = NULL` in PostgreSQL.
   - **Recommended Fix:** Pass `reversal_of_movement_id: params.reversalOfMovementId ?? null` in `WmsStockMovement.create`.
6. **Pooled PostgreSQL Advisory Locks Executed Outside Active Transaction (`PostingLockService`)**
   - **Evidence & Files:** `erb/src/services/posting/postingLock.service.ts`.
   - **Impact:** Session-level `pg_try_advisory_lock` without `{ transaction }` can execute `acquire` and `release` on different `pg` pool connections under concurrency, leaking locks or failing mutual exclusion.
   - **Recommended Fix:** Switch to transaction-scoped `pg_advisory_xact_lock` bound explicitly to `{ transaction }` inside `sequelize.transaction`.

### MEDIUM Severity
7. **WMS Settings Workflow Flags Ignored (`two_step_transfer`, `require_issue_approval`, `require_adjustment_approval`)**
   - **Evidence & Files:** `wmsCountsAdjustments.controller.ts` (contains an empty `if (settings.require_adjustment_approval ...)` block), `wmsStockIssues.controller.ts`, `wmsStockTransfers.controller.ts`.
   - **Impact:** Toggling these 3 flags in `/wms/settings` has no effect at runtime (`draft` adjustments can be approved directly without `submit`; issues lack an approval state; `two_step_transfer=false` does not perform 1-step immediate transfer).
   - **Recommended Fix:** Enforce `require_adjustment_approval` / `require_issue_approval` state checks (or auto-confirm on submit/create when `false`) and implement 1-step transfer option.
8. **Closed-Period Reversal Check Bypass & Wrong Transfer Reversal Date Check**
   - **Evidence & Files:** `erb/src/services/wms/wmsAccounting.service.ts` (`reverseDocumentPosting`, `reverseByJournalEntryId`).
   - **Impact:** `reverseDocumentPosting` exits early when `!existingPosted` *before* calling `assertPeriodOpenForDate`, allowing closed-period reversals if `auto_post_gl = false`; `reverseByJournalEntryId` checks `transfer.transfer_date` rather than `je.posting_date`.
   - **Recommended Fix:** Always validate `assertPeriodOpenForDate` before early return on `!existingPosted`, and check `je.posting_date` in `reverseByJournalEntryId`.
9. **Dashboard Date Filter & Movement Query Limits**
   - **Evidence & Files:** `erb/src/modules/wms/access/wmsAccess.controller.ts` (`productDateWhere` lines 96–99, `periodMovements` `limit: 1000` line 210), `erb/src/modules/wms/reports/wmsReports.controller.ts` (`limit: 2000` / `1000`).
   - **Impact:** Filtering the dashboard by "Today" causes `totalProducts`/`activeProducts` KPIs to show `0` (unless SKUs were created today); periods with >1,000 movements truncate trend/top-product analytics.
   - **Recommended Fix:** Remove `createdAt` date filter from catalog totals (`totalProducts`/`activeProducts`) and compute trends/top-movers using SQL `GROUP BY` aggregates instead of in-memory capped arrays.
10. **Missing Draft Editing UI for Stock Adjustments & Returns**
    - **Evidence & Files:** `newerp/components/wms/ReturnDetailsView.tsx` (lines 104–146), `newerp/app/[locale]/(main)/wms/adjustments/[id]/page.tsx`.
    - **Impact:** Backend `PATCH /returns/:id` and `PATCH /adjustments/:id` exist, but users cannot edit draft returns or adjustments from their detail pages.
    - **Recommended Fix:** Wire `canEdit`, `onToggleEdit`, `onSaveEdit`, and `DocumentLinesEditor` into `ReturnDetailsView.tsx` and `adjustments/[id]/page.tsx`.
11. **Master Data Deletion / Mutation Safety & Product Type Enforcement**
    - **Evidence & Files:** `wmsProducts.controller.ts` (`updateProduct`, `deleteProduct`, unvalidated `uploadImage`), `wmsWarehouses.controller.ts` (`deleteWarehouse`), `wmsDocumentHelpers.ts`.
    - **Impact:** Changing `base_unit_id` after movements exist corrupts historical UoM comparability; deleting a warehouse/product with active stock leaves stranded balance rows; `track_inventory = false` / `consumable` products still mutate inventory.
    - **Recommended Fix:** Block `base_unit_id` change once movements exist, block warehouse/product deletion when `on_hand_qty != 0`, and check `track_inventory`.
12. **Zero Committed Test Suite & Frontend Build/ESLint Errors**
    - **Evidence & Files:** Repository lacks Jest/Vitest suites; `newerp` `npm run build` fails offline (`next/font/google`), WMS ESLint has 40 errors (`react-hooks/set-state-in-effect`), and `tsc` hits corrupted `.next/dev/types/routes.d.ts`.
    - **Recommended Fix:** Migrate the 4 scratch suites into committed Jest/Vitest CI tests under `erb/`, fix ESLint hook effects, and configure local/fallback font loading for offline Next.js builds.

### LOW Severity
13. **Raw Date Preset Keys on Reports Page & Non-JSON Localization:** `newerp/app/[locale]/(main)/wms/reports/page.tsx` lines 316–326 display literal strings (`all`, `this_month`) instead of translated labels; WMS pages rely on inline `isAr ? ... : ...` rather than centralized `messages/{ar,en}.json` keys.
14. **Revaluation Ledger Gaps & Accounting Dimensions:** `wms_stock_movements.location_id` is `NULL` on `revaluation` (hiding revaluations when filtering by location); no revaluation reversal flow exists; `WmsStockIssue` `employee_id`/`department_id` are not forwarded to `JournalLine`.
15. **Unused `reserved_qty` / `outgoing_qty`, Hardcoded `"EGP"`, & Server-Timezone Doc Years:** Reservation columns stay `0`; dashboard/reports hardcode `"EGP"`; `WmsDocumentNumberService` uses Node local `getFullYear()` rather than `Africa/Cairo`.
16. **Report Dropdown Limit & Client-Only Export:** Reports product selector fetches `limit: 1000` only; Excel export uses client-side `DataTable` (`exportExcel`) instead of streaming server exports; `DataTable` `actions[].permission` uses `can()` instead of `canWithWmsAccess()`.

---

## Section 14 — Original Task Completion Matrix

| Original Task | Status | Evidence & Rationale |
|---|---|---|
| **Task 1 — WMS Foundation, Database, Permissions & Master Data** | **COMPLETED** | All foundation tables, models, associations, 19 permissions, `WAREHOUSE_MANAGER` profile (leaving `User.role` ENUM untouched), Warehouses+`MAIN` bin auto-creation, Categories, Units/Conversions, Products, Suppliers, Settings, and frontend pages are implemented and pass Task 1 6/6 E2E checks (`exit 0`). *(Minor deletion/mutation guards logged in Section 13.)* |
| **Task 2 — Inventory Engine, Stock Ledger, Costing & Goods Receipts** | **PARTIALLY COMPLETED** | Core `WmsLedgerService`, `WmsCostingService` (moving WAC & manual revaluation), canonical `lockSlots`, GRN draft/edit/confirm/reverse, GL posting/reversal, and Task 2 frontend pages work and pass Task 2 8/8 E2E checks (`exit 0`). **Not fully complete** due to High-severity gaps: fractional `round4` WAC vs GL cent drift, dropped `reversal_of_movement_id` on inbound/revaluation rows, and pooled `PostingLockService` advisory lock scope. |
| **Task 3 — Stock Issues, Transfers, Adjustments, Returns & Inventory Operations** | **IMPLEMENTED BUT BROKEN** *(partially broken on specific transfer edge paths)* | Standard single-receipt transfers, stock issues, physical counts, adjustments, and purchase/issue returns work end-to-end and pass Task 3 7/7 E2E checks (`exit 0`). However, **3 concrete defects** break integrity on multi-batch partial transfer reversals (orphaned GL JEs), partial receipt bin overrides (stuck `incoming_qty`), and same-warehouse damaged transfers (missing GL loss entry), plus ignored settings flags (`two_step_transfer`, `require_issue_approval`, `require_adjustment_approval`) and missing draft edit UI on returns/adjustments. |
| **Task 4 — WMS Dashboard, Analytics, Reports, Export & Final Verification** | **PARTIALLY COMPLETED** | Dedicated WMS dashboard, 10 KPIs, 4 Recharts visualizations, 5 report tabs, client XLSX export, `hasSalesModule: false` distinction, main dashboard widget, and Task 4 4/4 E2E checks (`exit 0`) are implemented. **Incomplete** for production due to missing committed test suite, failed `newerp` `npm run build` (offline fonts), 40 WMS ESLint errors, dashboard `createdAt` filter dropping product KPIs to `0` on date presets, `limit: 1000` trend truncation, and untranslated report preset button keys. |

---

## Section 15 — Final Recommendation

### Completion Assessment
- **Estimated Functional Completion:** **~85%** of all specified Task 1–4 functional requirements are implemented and verified end-to-end against PostgreSQL, with **~15%** remaining across multi-batch transfer reversal accounting fixes, edge-case precision/period-guard hardening, ignored settings workflow switches, committed automated test coverage, and frontend build/lint cleanup.
- **Ready for Staging / QA Testing:** **YES** — core master data, receiving, costing, issues, standard transfers, counts, adjustments, returns, and reports operate cleanly against PostgreSQL.
- **Ready for Production Deployment:** **NO** — must resolve the 6 HIGH-severity accounting/ledger integrity items and frontend build/ESLint failures first.

### Exact Next Steps & Recommended Remediation Order
1. **Fix Transfer GL & Bin Integrity (HIGH #1, #2, #3):**
   - Link and reverse **all** non-reversed receipt Journal Entries on `reverseTransfer`.
   - Handle `destination_location_id` overrides cleanly inside `lockSlots` and `incoming_qty`.
   - Post DR `54002` / CR `1301` when `is_same_warehouse === true` and `damaged_base_qty > 0`.
2. **Fix Subledger Valuation & Ledger FK Integrity (HIGH #4, #5, #6):**
   - Derive `current_unit_cost` from `total_value / total_on_hand_qty` (maintaining accumulated `total_value` cleanly without subledger vs. GL cent drift) and avoid clamping legitimate reversal deductions.
   - Persist `reversal_of_movement_id` in `WmsLedgerService.postInboundReceipt` and `recordZeroImpactMovement`.
   - Bind `PostingLockService` advisory locks to `pg_advisory_xact_lock` inside `{ transaction }`.
3. **Close Period, Settings & Safety Gaps (MEDIUM #7, #8, #9, #10, #11):**
   - Run `assertPeriodOpenForDate` unconditionally in `reverseDocumentPosting`; check `je.posting_date` in `reverseByJournalEntryId`.
   - Honor `two_step_transfer`, `require_issue_approval`, and `require_adjustment_approval` in backend controllers.
   - Fix `wmsAccess.controller.ts` (`totalProducts` unaffected by date preset; SQL `GROUP BY` for trends instead of `limit: 1000`), add Joi validation on `/products/upload-image`, guard `base_unit_id` edits / non-zero stock deletes, and wire draft editing into `ReturnDetailsView.tsx` and `adjustments/[id]/page.tsx`.
4. **Fix Frontend Build, ESLint & UI Polish (MEDIUM #12, LOW #13):**
   - Translate date preset buttons in `newerp/app/[locale]/(main)/wms/reports/page.tsx`.
   - Resolve the 40 WMS ESLint errors (`react-hooks/set-state-in-effect`), clear/regenerate `.next/dev` for clean `tsc --noEmit`, and use local/offline font CSS so `next build` passes offline.
5. **Commit Automated Test Suite:** Convert `verify_wms_task1..4.ts` plus new regression cases for partial-transfer reversals, closed periods, and fractional-cost precision into committed Jest/Vitest tests inside `erb/`.
