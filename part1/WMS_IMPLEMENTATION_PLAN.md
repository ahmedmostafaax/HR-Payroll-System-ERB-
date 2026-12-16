# Warehouse Management System (WMS) — Architecture & Implementation Blueprint

> **Document Type:** Design-Only Architectural & Implementation Plan  
> **Target Repository:** `erb/` (Node.js + Express 5 + Sequelize 6 + PostgreSQL), `newerp/` (Next.js 16 + React 19 + Tailwind CSS 4 + next-intl)  
> **Status:** Architectural Specification — **No WMS tables, models, routes, or UI pages currently exist in the repository.**  
> **Baseline Reference:** `PROJECT_MASTER_DOCUMENTATION.md` (verified against actual source code; discrepancies and source-verified subtleties are documented in **Section 13**).

---

## 1. Executive Architectural Overview & Non-Destructive Guardrails

### 1.1 Architectural Context
The existing ERP manages HR, biometric/QR attendance, leaves, loans, bonuses, payroll runs, and General Ledger accounting (`Account`, `AccountingPeriod`, `JournalEntry`, `JournalLine`, `AccountingPostingEngine`, `ReversalEngineService`, `AuditLog`). As confirmed across `erb/database/Models/` and `erb/src/modules/bootstrap.ts`, the repository currently contains **no inventory, warehouse, product/SKU, unit of measure, supplier, purchasing, stock movement, or inventory valuation implementation**. The existing `CustodyTransfer` model (`erb/database/Models/custody.ts`, table `custody_transfers`) is strictly an employee-to-employee free-text custody log (`item_name`, `from_employee_id`, `to_employee_id`, `transfer_type`) and **must not be reused or altered** for WMS.

### 1.2 Mandatory Non-Destructive Constraints
All WMS implementation work derived from this blueprint must operate as an **isolated, strictly additive subsystem**:
1. **Namespace Isolation:**
   - Every WMS PostgreSQL table uses the `wms_` prefix (`wms_warehouses`, `wms_stock_movements`, etc.).
   - Every WMS backend route is mounted under `/api/v1/wms/...` (`erb/src/modules/wms/`).
   - Every WMS frontend route lives under `newerp/app/[locale]/(main)/wms/...` (URL prefix `/{locale}/wms/...`).
2. **Zero Existing Behavioral Regression:**
   - Do not rename, delete, or alter existing Sequelize models, database columns, existing API request/response contracts, payroll calculations, biometric verification, or HR approval workflows.
   - Do not modify `User.role` ENUM (`"SUPER-ADMIN" | "ADMIN" | "HR" | "ACCOUNTING" | "EMPLOYEE"`).
   - Do not modify existing accounting rules, `SYSTEM_ACCOUNTS` definitions in `erb/src/service/accounting/defaultChartOfAccounts.service.ts`, or payroll posting engines.
3. **Reuse Over Duplication:**
   - **Auth & RBAC:** Reuse `auth.protectedRoutes`, `auth.allowedTo(...)` in `erb`, and `RoleGuard`, `can()` in `newerp`.
   - **Accounting:** Post and reverse all inventory journal entries strictly through `AccountingPostingEngine.post(...)`, `AccountingPostingEngine.reverse(...)`, and `assertPeriodOpenForDate(...)`.
   - **Audit:** Log all WMS mutations via `auditFromRequest(...)` (`erb/src/service/audit/auditHelpers.ts`), adhering to the existing `AuditAction` ENUM.
   - **Frontend UI:** Reuse `DataTable`, `FormModal`, `PageHeader`, `ListFilters`, `RoleGuard`, `ConfirmDialog`, `SearchableSelect`, `StatusBadge`, `Modal`, `createCrudService`, `useListPage`, and `useListFilters`.

---

## 2. WMS Scope & Business Modules (MVP vs. Phase 2+)

### 2.1 Module Responsibility Matrix

| # | Module | Primary Responsibility | Phase |
|---|---|---|---|
| 1 | **Warehouse Management** | Defines physical or logical warehouses (`wms_warehouses`), optional link to existing `companies` / `work_locations`, default receiving/issue locations, and active status. | **MVP** |
| 2 | **Zones & Storage Locations / Bins** | Subdivides each warehouse into zones, aisles, racks, or bins (`wms_locations`), supporting flat or parent-child hierarchy, picking vs receiving vs quarantine usage types. | **MVP** |
| 3 | **Product Categories** | Hierarchical classification of items (`wms_product_categories`) with optional default GL account overrides (Inventory, COGS, Adjustment). | **MVP** |
| 4 | **Products & SKU Management** | Master catalog (`wms_products`): unique SKU, optional barcode, product type (`storable` vs `consumable`), base UoM, reorder thresholds, moving weighted-average cost cache, track-inventory flag. | **MVP** |
| 5 | **Units of Measurement & Conversions** | Base and alternate units (`wms_units`, `wms_unit_conversions`) converting document entry quantities into canonical base units with fixed decimal precision. | **MVP** (single base UoM) / **Phase 1.5** (multi-UoM conversions) |
| 6 | **Suppliers** | Vendor master (`wms_suppliers`) with tax/commercial registration metadata, contact info, payment terms, and optional AP GL sub-account link. | **MVP** |
| 7 | **Goods Receipt Notes (GRN)** | Inbound receiving documents (`wms_goods_receipts`, `wms_goods_receipt_items`) supporting draft entry, confirmation (posting stock IN + cost update + GL entry), and reversal. | **MVP** |
| 8 | **Stock Balances** | Authoritative current stock snapshot (`wms_stock_balances`) keyed by `(warehouse_id, location_id, product_id)` tracking `on_hand_qty`, `reserved_qty`, `incoming_qty`, `outgoing_qty`, `available_qty`, and `avg_unit_cost`. Never edited directly. | **MVP** |
| 9 | **Stock Movement Ledger** | Immutable append-only audit log of every stock quantity/value change (`wms_stock_movements`) with before/after running balances, document provenance, and idempotency keys. | **MVP** |
| 10 | **Stock Issues** | Outbound issuance documents (`wms_stock_issues`, `wms_stock_issue_items`) for internal department consumption, employee issuance, cost center allocation, or sales dispatch. | **MVP** |
| 11 | **Inter-Warehouse Transfers** | Movement of stock between warehouses/locations (`wms_stock_transfers`, `wms_stock_transfer_items`) supporting direct or two-step dispatch -> transit -> receive workflow. | **MVP** |
| 12 | **Stock Adjustments** | Physical inventory counts, opening balances, damage, and shrinkage write-offs (`wms_stock_adjustments`, `wms_stock_adjustment_items`) with variance computation and approval workflow. | **MVP** |
| 13 | **Purchase Returns** | Returning received goods back to a supplier (`wms_stock_returns` where `return_type = 'purchase_return'`), reducing stock and reversing/crediting Inventory vs GRNI/AP. | **MVP** |
| 14 | **Stock / Issue Returns** | Returning previously issued stock back into warehouse inventory (`wms_stock_returns` where `return_type = 'issue_return'`), restoring stock at source issue cost. | **MVP** |
| 15 | **Inventory Valuation** | Continuous Weighted Average Cost (WAC) valuation on `wms_stock_balances` and `wms_stock_movements`, plus optional FIFO cost layer tracking (`wms_cost_layers`) and valuation summary endpoints. | **MVP** (WAC) / **Phase 2** (FIFO option) |
| 16 | **Accounting Integration** | Dedicated `WmsAccountingService` mapping confirmed/reversed WMS documents to balanced `JournalEntry` + `JournalLine` records via `AccountingPostingEngine`. | **MVP** |
| 17 | **Reports & Dashboard** | WMS KPI overview, Stock-on-Hand Valuation Report, Low-Stock / Reorder Alerts, Movement History Ledger Report, Expiry/Slow-Moving (Phase 2), Excel export via `DataTable`. | **MVP** (Core KPIs, Balances, Ledger, Low Stock) |
| 18 | **WMS Permissions & Audit Trail** | Additive frontend `Permission` keys (`newerp/lib/permissions.ts`), backend `auth.allowedTo(...)` guards, `wms_settings`, and full `AuditLog` tracking via `auditFromRequest`. | **MVP** |

### 2.2 Explicit Separation: Essential MVP vs. Optional Phase 2+ Features
- **Essential MVP Scope:**
  - Single-company multi-warehouse support with locations/bins (each warehouse auto-provisions at least one default storage location so location-tracked balances stay uniform even for simple warehouses).
  - Product categories, SKUs, base UoM + optional UoM conversion factor, Suppliers.
  - Draft -> Confirm -> Reverse lifecycle for: **GRN**, **Stock Issue**, **Stock Transfer** (with configurable direct vs 2-step transit), **Stock Adjustment** (with approval state), **Purchase Return**, and **Issue Return**.
  - Immutable `wms_stock_movements` ledger + locked `wms_stock_balances` projection.
  - **Weighted Average Cost (WAC)** valuation per `(warehouse_id, product_id)` + GL posting via `AccountingPostingEngine`.
  - Core WMS pages, sidebar navigation, AR/EN translations, and 4 operational reports.
- **Deferred to Phase 2+ (Do Not Block MVP):**
  - Full Purchase Orders (PO) / 3-way invoice matching (`PO -> GRN -> Vendor Bill`) and Accounts Payable sub-ledger aging.
  - Sales Orders (SO) / Customer master & Picking Waves / Packing Lists.
  - Lot / Batch / Serial Number tracking and Expiration Dates (FEFO).
  - Barcode label PDF generation & mobile handheld/Zebra scanner workflows.
  - Automatic `FIFO` cost-layer consumption (the schema includes optional `wms_cost_layers` readiness, disabled under WAC default).
  - Cycle count scheduling jobs and ABC classification analytics.

---

## 3. Database Architecture (`wms_` Schema)

### 3.1 PostgreSQL & Sequelize Conventions Followed
Matching the verified schema conventions in `erb/database/Models/`:
- **Primary Keys:** Auto-increment `INTEGER` (`SERIAL` in PostgreSQL) named `id`.
- **Quantities:** `DECIMAL(14, 4)` (supports fractional UoMs such as kg/liters/meters without rounding loss, while staying exact for integer counts).
- **Unit Costs:** `DECIMAL(14, 4)` to minimize weighted-average rounding drift.
- **Document Totals & GL Monetary Amounts:** `DECIMAL(14, 2)` matching `journal_entries.total_debit/total_credit` and `journal_lines.debit/credit`.
- **Soft Deletes:** `is_deleted BOOLEAN NOT NULL DEFAULT false` on master/draft documents; **never soft-deleted or updated** on `wms_stock_movements` (immutable append-only ledger).
- **Timestamps:** `timestamps: true` (`"createdAt"`, `"updatedAt"` camelCase in PostgreSQL, matching all Sequelize models except `audit_logs`).
- **Migration Mechanism:** Defined both in Sequelize model files under `erb/database/Models/wms/` AND idempotent `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` blocks executed via an additive `ensureWmsSchema()` helper called from `erb/database/db.connection.ts` (avoiding dependency on `DB_SYNC=true` and matching the repository's existing DDL pattern in `db.connection.ts`).

### 3.2 Complete Table Specifications

#### 1. `wms_settings`
Stores singleton/company operational configuration for the WMS module.
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `company_id` (`INTEGER`, nullable, FK -> `companies.id` `ON DELETE SET NULL`)
  - `default_costing_method` (`VARCHAR(30)`, NOT NULL, DEFAULT `'weighted_average'`) — `'weighted_average' | 'fifo'`
  - `allow_negative_stock` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `require_issue_approval` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `require_adjustment_approval` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `two_step_transfer` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `grn_accounting_mode` (`VARCHAR(20)`, NOT NULL, DEFAULT `'grni'`) — `'grni' | 'ap'`
  - `auto_post_gl` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `inventory_account_code` (`VARCHAR(20)`, NOT NULL, DEFAULT `'1301'`)
  - `grni_account_code` (`VARCHAR(20)`, NOT NULL, DEFAULT `'2102'`)
  - `ap_account_code` (`VARCHAR(20)`, NOT NULL, DEFAULT `'2101'`)
  - `cogs_account_code` (`VARCHAR(20)`, NOT NULL, DEFAULT `'54001'`)
  - `adjustment_loss_account_code` (`VARCHAR(20)`, NOT NULL, DEFAULT `'54002'`)
  - `adjustment_gain_account_code` (`VARCHAR(20)`, NOT NULL, DEFAULT `'42001'`)
  - `in_transit_account_code` (`VARCHAR(20)`, NOT NULL, DEFAULT `'1302'`)
  - `updated_by` (`INTEGER`, nullable, FK -> `users.id`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)
- **Constraints:** Unique partial index on `COALESCE(company_id, 0)` so only one global or per-company settings row exists.

#### 2. `wms_warehouses`
Physical or virtual storage facilities.
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `code` (`VARCHAR(30)`, NOT NULL, UNIQUE)
  - `name` (`VARCHAR(200)`, NOT NULL)
  - `name_en` (`VARCHAR(200)`, nullable)
  - `warehouse_type` (`VARCHAR(30)`, NOT NULL, DEFAULT `'main'`) — `'main' | 'branch' | 'transit' | 'quarantine'`
  - `company_id` (`INTEGER`, nullable, FK -> `companies.id` `ON DELETE SET NULL`)
  - `work_location_id` (`INTEGER`, nullable, FK -> `work_locations.id` `ON DELETE SET NULL`)
  - `manager_employee_id` (`INTEGER`, nullable, FK -> `employees.id` `ON DELETE SET NULL`)
  - `address` (`TEXT`, nullable)
  - `phone` (`VARCHAR(50)`, nullable)
  - `allow_negative_stock` (`BOOLEAN`, nullable) — overrides global setting when non-null
  - `is_active` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_deleted` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `created_by` (`INTEGER`, nullable, FK -> `users.id`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)
- **Indexes:** Unique on `code` (`WHERE is_deleted = false` optional or strict unique `code`), index on `(company_id, is_active, is_deleted)`.

#### 3. `wms_locations`
Zones, aisles, racks, or bins within a warehouse.
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `warehouse_id` (`INTEGER`, NOT NULL, FK -> `wms_warehouses.id` `ON DELETE RESTRICT`)
  - `parent_location_id` (`INTEGER`, nullable, FK -> `wms_locations.id` `ON DELETE SET NULL`)
  - `code` (`VARCHAR(50)`, NOT NULL)
  - `name` (`VARCHAR(200)`, NOT NULL)
  - `location_type` (`VARCHAR(30)`, NOT NULL, DEFAULT `'storage'`) — `'receiving' | 'storage' | 'picking' | 'staging' | 'quarantine' | 'damaged'`
  - `is_default` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `is_pickable` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_active` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_deleted` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `created_by` (`INTEGER`, nullable, FK -> `users.id`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)
- **Unique Constraints & Indexes:**
  - Unique `(warehouse_id, code)` where `is_deleted = false`.
  - Partial unique index `(warehouse_id)` where `is_default = true AND is_deleted = false` (at most one default bin per warehouse).

#### 4. `wms_product_categories`
Product categorization and optional category-level GL account overrides.
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `parent_id` (`INTEGER`, nullable, FK -> `wms_product_categories.id` `ON DELETE SET NULL`)
  - `code` (`VARCHAR(30)`, NOT NULL, UNIQUE)
  - `name` (`VARCHAR(200)`, NOT NULL)
  - `name_en` (`VARCHAR(200)`, nullable)
  - `inventory_account_id` (`INTEGER`, nullable, FK -> `accounts.id` `ON DELETE SET NULL`)
  - `cogs_account_id` (`INTEGER`, nullable, FK -> `accounts.id` `ON DELETE SET NULL`)
  - `adjustment_account_id` (`INTEGER`, nullable, FK -> `accounts.id` `ON DELETE SET NULL`)
  - `is_active` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_deleted` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)

#### 5. `wms_units`
Master units of measurement (Piece, Box, Carton, Kg, Liter, Meter).
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `code` (`VARCHAR(20)`, NOT NULL, UNIQUE)
  - `name` (`VARCHAR(100)`, NOT NULL)
  - `name_en` (`VARCHAR(100)`, nullable)
  - `decimal_precision` (`INTEGER`, NOT NULL, DEFAULT `2`) — `0..4`
  - `is_active` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_deleted` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)

#### 6. `wms_unit_conversions`
Conversion multipliers between alternate UoMs and a product's base UoM (or global UoM pairs).
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `product_id` (`INTEGER`, nullable, FK -> `wms_products.id` `ON DELETE CASCADE`) — null means global conversion
  - `from_unit_id` (`INTEGER`, NOT NULL, FK -> `wms_units.id` `ON DELETE RESTRICT`)
  - `to_unit_id` (`INTEGER`, NOT NULL, FK -> `wms_units.id` `ON DELETE RESTRICT`)
  - `conversion_factor` (`DECIMAL(18, 6)`, NOT NULL) — `1 from_unit = conversion_factor * to_unit`, `CHECK (conversion_factor > 0)`
  - `is_active` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_deleted` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)
- **Unique Constraints:** Unique index on `(COALESCE(product_id, 0), from_unit_id, to_unit_id)` where `is_deleted = false`.
- **Business Rule:** `from_unit_id <> to_unit_id`.

#### 7. `wms_products`
Master SKU & inventory item catalog.
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `sku` (`VARCHAR(60)`, NOT NULL, UNIQUE)
  - `barcode` (`VARCHAR(100)`, nullable)
  - `name` (`VARCHAR(255)`, NOT NULL)
  - `name_en` (`VARCHAR(255)`, nullable)
  - `description` (`TEXT`, nullable)
  - `category_id` (`INTEGER`, nullable, FK -> `wms_product_categories.id` `ON DELETE SET NULL`)
  - `base_unit_id` (`INTEGER`, NOT NULL, FK -> `wms_units.id` `ON DELETE RESTRICT`)
  - `product_type` (`VARCHAR(20)`, NOT NULL, DEFAULT `'storable'`) — `'storable' | 'consumable'`
  - `track_inventory` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `costing_method` (`VARCHAR(30)`, NOT NULL, DEFAULT `'weighted_average'`) — `'weighted_average' | 'fifo'`
  - `standard_cost` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`)
  - `last_purchase_cost` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`)
  - `reorder_point` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`)
  - `reorder_qty` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`)
  - `min_stock_qty` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`)
  - `max_stock_qty` (`DECIMAL(14, 4)`, nullable)
  - `is_active` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_deleted` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `created_by` (`INTEGER`, nullable, FK -> `users.id`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)
- **Indexes:** Unique partial index on `barcode` (`WHERE barcode IS NOT NULL AND is_deleted = false`), index on `(category_id, is_active, is_deleted)`, GIN/BTREE search on `(sku, name)`.

#### 8. `wms_suppliers`
Vendor / supplier registry for inbound goods receipts and purchase returns.
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `code` (`VARCHAR(30)`, NOT NULL, UNIQUE)
  - `name` (`VARCHAR(255)`, NOT NULL)
  - `contact_person` (`VARCHAR(150)`, nullable)
  - `phone` (`VARCHAR(50)`, nullable)
  - `email` (`VARCHAR(150)`, nullable)
  - `address` (`TEXT`, nullable)
  - `tax_number` (`VARCHAR(100)`, nullable)
  - `commercial_register` (`VARCHAR(100)`, nullable)
  - `payment_terms_days` (`INTEGER`, NOT NULL, DEFAULT `0`)
  - `payable_account_id` (`INTEGER`, nullable, FK -> `accounts.id` `ON DELETE SET NULL`)
  - `notes` (`TEXT`, nullable)
  - `is_active` (`BOOLEAN`, NOT NULL, DEFAULT `true`)
  - `is_deleted` (`BOOLEAN`, NOT NULL, DEFAULT `false`)
  - `created_by` (`INTEGER`, nullable, FK -> `users.id`)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)

#### 9. `wms_stock_balances`
Real-time authoritative stock projection per warehouse + storage location + product.
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `warehouse_id` (`INTEGER`, NOT NULL, FK -> `wms_warehouses.id` `ON DELETE RESTRICT`)
  - `location_id` (`INTEGER`, NOT NULL, FK -> `wms_locations.id` `ON DELETE RESTRICT`)
  - `product_id` (`INTEGER`, NOT NULL, FK -> `wms_products.id` `ON DELETE RESTRICT`)
  - `on_hand_qty` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`)
  - `reserved_qty` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`)
  - `incoming_qty` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`) — draft/in-transit inbound visibility
  - `outgoing_qty` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`) — draft/approved outbound visibility
  - `avg_unit_cost` (`DECIMAL(14, 4)`, NOT NULL, DEFAULT `0`) — moving weighted average unit cost
  - `total_value` (`DECIMAL(14, 2)`, NOT NULL, DEFAULT `0`) — `ROUND(on_hand_qty * avg_unit_cost, 2)`
  - `last_movement_id` (`INTEGER`, nullable)
  - `last_movement_at` (`TIMESTAMPTZ`, nullable)
  - `version` (`INTEGER`, NOT NULL, DEFAULT `0`) — optimistic concurrency counter
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)
- **Constraints & Indexes:**
  - `UNIQUE (warehouse_id, location_id, product_id)` (`uq_wms_balance_wh_loc_prod`).
  - `CHECK (reserved_qty >= 0)`, `CHECK (incoming_qty >= 0)`, `CHECK (outgoing_qty >= 0)`.
  - Index `(product_id, warehouse_id)` for cross-warehouse SKU availability queries.
- **Note:** Requires `location_id` NOT NULL (default warehouse location assigned automatically if user omits a specific bin) to eliminate PostgreSQL `NULL <> NULL` unique-index pitfalls! No `is_deleted` column; zero-quantity rows remain intact with history.

#### 10. `wms_stock_movements` (Immutable Inventory Ledger)
Single source of truth for every historical stock change. **Append-only (`UPDATE` and `DELETE` strictly forbidden in service/DB layer).**
- **Columns:**
  - `id` (`INTEGER`, PK, AI)
  - `movement_number` (`VARCHAR(60)`, NOT NULL, UNIQUE)
  - `movement_type` (`VARCHAR(40)`, NOT NULL) — `'grn_receipt' | 'grn_reversal' | 'issue' | 'issue_reversal' | 'transfer_out' | 'transfer_in' | 'transfer_cancel' | 'adjustment_in' | 'adjustment_out' | 'adjustment_reversal' | 'purchase_return' | 'purchase_return_reversal' | 'issue_return' | 'issue_return_reversal'`
  - `direction` (`VARCHAR(10)`, NOT NULL) — `'in' | 'out'`
  - `warehouse_id` (`INTEGER`, NOT NULL, FK -> `wms_warehouses.id` `ON DELETE RESTRICT`)
  - `location_id` (`INTEGER`, NOT NULL, FK -> `wms_locations.id` `ON DELETE RESTRICT`)
  - `product_id` (`INTEGER`, NOT NULL, FK -> `wms_products.id` `ON DELETE RESTRICT`)
  - `input_unit_id` (`INTEGER`, NOT NULL, FK -> `wms_units.id`)
  - `input_qty` (`DECIMAL(14, 4)`, NOT NULL) — positive qty entered on document (`> 0`)
  - `conversion_factor` (`DECIMAL(18, 6)`, NOT NULL, DEFAULT `1`)
  - `qty_base` (`DECIMAL(14, 4)`, NOT NULL) — positive magnitude in base UoM (`> 0`)
  - `signed_qty_base` (`DECIMAL(14, 4)`, NOT NULL) — `+qty_base` if `'in'`, `-qty_base` if `'out'`
  - `unit_cost` (`DECIMAL(14, 4)`, NOT NULL)
  - `total_cost` (`DECIMAL(14, 2)`, NOT NULL) — signed or positive valuation (`qty_base * unit_cost`)
  - `balance_before_qty` (`DECIMAL(14, 4)`, NOT NULL)
  - `balance_after_qty` (`DECIMAL(14, 4)`, NOT NULL)
  - `balance_after_avg_cost` (`DECIMAL(14, 4)`, NOT NULL)
  - `reference_type` (`VARCHAR(40)`, NOT NULL) — `'wms_grn' | 'wms_issue' | 'wms_transfer' | 'wms_adjustment' | 'wms_return'`
  - `reference_id` (`INTEGER`, NOT NULL)
  - `reference_line_id` (`INTEGER`, nullable)
  - `reversal_of_movement_id` (`INTEGER`, nullable, FK -> `wms_stock_movements.id`)
  - `idempotency_key` (`VARCHAR(120)`, NOT NULL, UNIQUE)
  - `posting_date` (`DATE`, NOT NULL)
  - `posted_at` (`TIMESTAMPTZ`, NOT NULL, DEFAULT `NOW()`)
  - `created_by` (`INTEGER`, nullable, FK -> `users.id`)
  - `notes` (`TEXT`, nullable)
  - `createdAt`, `updatedAt` (`TIMESTAMPTZ`)
- **Indexes:** `(warehouse_id, product_id, posted_at DESC)`, `(reference_type, reference_id)`, `(posting_date)`.

#### 11. `wms_goods_receipts` & `wms_goods_receipt_items`
Inbound supplier deliveries.
- **`wms_goods_receipts` Columns:**
  - `id` (`INTEGER`, PK, AI), `grn_number` (`VARCHAR(50)`, UNIQUE), `warehouse_id` (FK `wms_warehouses.id`), `supplier_id` (FK `wms_suppliers.id`, nullable if internal/misc receipt), `receipt_date` (`DATE`, NOT NULL), `supplier_invoice_number` (`VARCHAR(100)`), `purchase_order_ref` (`VARCHAR(100)`), `accounting_mode` (`VARCHAR(20)` DEFAULT `'grni'`), `status` (`VARCHAR(20)`: `'draft' | 'confirmed' | 'reversed'`), `total_cost` (`DECIMAL(14, 2)` DEFAULT `0`), `journal_entry_id` (`INTEGER`, nullable, FK `journal_entries.id`), `reversal_journal_entry_id` (`INTEGER`, nullable, FK `journal_entries.id`), `confirmed_by` (FK `users.id`), `confirmed_at` (`TIMESTAMPTZ`), `reversed_by` (FK `users.id`), `reversed_at` (`TIMESTAMPTZ`), `reversal_reason` (`TEXT`), `notes` (`TEXT`), `is_deleted` (`BOOLEAN`), `created_by` (FK `users.id`), `createdAt`, `updatedAt`.
- **`wms_goods_receipt_items` Columns:**
  - `id` (`INTEGER`, PK, AI), `goods_receipt_id` (FK `wms_goods_receipts.id` `ON DELETE CASCADE`), `product_id` (FK `wms_products.id`), `location_id` (FK `wms_locations.id`), `input_unit_id` (FK `wms_units.id`), `input_qty` (`DECIMAL(14, 4)` `> 0`), `conversion_factor` (`DECIMAL(18, 6)` DEFAULT `1`), `base_qty` (`DECIMAL(14, 4)` `> 0`), `unit_cost` (`DECIMAL(14, 4)` `>= 0`), `line_total` (`DECIMAL(14, 2)`), `returned_base_qty` (`DECIMAL(14, 4)` DEFAULT `0`), `notes` (`TEXT`), `createdAt`, `updatedAt`.

#### 12. `wms_stock_issues` & `wms_stock_issue_items`
Outbound stock consumption / department or employee issuance / dispatch.
- **`wms_stock_issues` Columns:**
  - `id` (`INTEGER`, PK, AI), `issue_number` (`VARCHAR(50)`, UNIQUE), `warehouse_id` (FK `wms_warehouses.id`), `issue_purpose` (`VARCHAR(30)`: `'department' | 'employee' | 'project' | 'sales' | 'scrap'`), `department_id` (nullable, FK `departments.id`), `employee_id` (nullable, FK `employees.id`), `cost_center_id` (`INTEGER`, nullable), `expense_account_id` (nullable, FK `accounts.id`), `issue_date` (`DATE`, NOT NULL), `status` (`VARCHAR(20)`: `'draft' | 'approved' | 'confirmed' | 'reversed'`), `total_cost` (`DECIMAL(14, 2)` DEFAULT `0`), `journal_entry_id` (nullable, FK `journal_entries.id`), `reversal_journal_entry_id` (nullable, FK `journal_entries.id`), `approved_by`/`approved_at`, `confirmed_by`/`confirmed_at`, `reversed_by`/`reversed_at`, `reversal_reason`, `notes`, `is_deleted`, `created_by`, `createdAt`, `updatedAt`.
- **`wms_stock_issue_items` Columns:**
  - `id` (`INTEGER`, PK, AI), `stock_issue_id` (FK `wms_stock_issues.id` `ON DELETE CASCADE`), `product_id` (FK `wms_products.id`), `location_id` (FK `wms_locations.id`), `input_unit_id` (FK `wms_units.id`), `input_qty` (`DECIMAL(14, 4)` `> 0`), `conversion_factor` (`DECIMAL(18, 6)`), `base_qty` (`DECIMAL(14, 4)` `> 0`), `unit_cost` (`DECIMAL(14, 4)` DEFAULT `0` — populated at confirmation from WAC/FIFO), `line_total` (`DECIMAL(14, 2)` DEFAULT `0`), `returned_base_qty` (`DECIMAL(14, 4)` DEFAULT `0`), `notes`, `createdAt`, `updatedAt`.

#### 13. `wms_stock_transfers` & `wms_stock_transfer_items`
Transfers between two locations (same warehouse bin-to-bin OR warehouse A -> warehouse B).
- **`wms_stock_transfers` Columns:**
  - `id` (`INTEGER`, PK, AI), `transfer_number` (`VARCHAR(50)`, UNIQUE), `from_warehouse_id` (FK `wms_warehouses.id`), `to_warehouse_id` (FK `wms_warehouses.id`), `transfer_date` (`DATE`, NOT NULL), `status` (`VARCHAR(20)`: `'draft' | 'dispatched' | 'received' | 'cancelled'`), `is_two_step` (`BOOLEAN` DEFAULT `true`), `total_cost` (`DECIMAL(14, 2)` DEFAULT `0`), `dispatch_journal_entry_id` (nullable, FK `journal_entries.id`), `receive_journal_entry_id` (nullable, FK `journal_entries.id`), `dispatched_by`/`dispatched_at`, `received_by`/`received_at`, `cancelled_by`/`cancelled_at`, `cancellation_reason`, `notes`, `is_deleted`, `created_by`, `createdAt`, `updatedAt`.
- **`wms_stock_transfer_items` Columns:**
  - `id` (`INTEGER`, PK, AI), `stock_transfer_id` (FK `wms_stock_transfers.id` `ON DELETE CASCADE`), `product_id` (FK `wms_products.id`), `from_location_id` (FK `wms_locations.id`), `to_location_id` (FK `wms_locations.id`), `input_unit_id` (FK `wms_units.id`), `input_qty` (`DECIMAL(14, 4)` `> 0`), `conversion_factor` (`DECIMAL(18, 6)`), `dispatched_base_qty` (`DECIMAL(14, 4)` `> 0`), `received_base_qty` (`DECIMAL(14, 4)` DEFAULT `0`), `unit_cost` (`DECIMAL(14, 4)` DEFAULT `0`), `line_total` (`DECIMAL(14, 2)` DEFAULT `0`), `notes`, `createdAt`, `updatedAt`.
- **Constraint:** `(from_warehouse_id <> to_warehouse_id) OR (from_location_id <> to_location_id)` validated in service/Joi on items.

#### 14. `wms_stock_adjustments` & `wms_stock_adjustment_items`
Physical stock count reconciliation, opening balances, damage, or shrinkage adjustments.
- **`wms_stock_adjustments` Columns:**
  - `id` (`INTEGER`, PK, AI), `adjustment_number` (`VARCHAR(50)`, UNIQUE), `warehouse_id` (FK `wms_warehouses.id`), `adjustment_date` (`DATE`, NOT NULL), `reason_code` (`VARCHAR(30)`: `'cycle_count' | 'opening_balance' | 'damage' | 'shrinkage' | 'other'`), `status` (`VARCHAR(25)`: `'draft' | 'pending_approval' | 'confirmed' | 'reversed'`), `net_value_delta` (`DECIMAL(14, 2)` DEFAULT `0`), `journal_entry_id` (nullable, FK `journal_entries.id`), `reversal_journal_entry_id` (nullable, FK `journal_entries.id`), `approved_by`/`approved_at`, `confirmed_by`/`confirmed_at`, `reversed_by`/`reversed_at`, `reversal_reason`, `notes`, `is_deleted`, `created_by`, `createdAt`, `updatedAt`.
- **`wms_stock_adjustment_items` Columns:**
  - `id` (`INTEGER`, PK, AI), `stock_adjustment_id` (FK `wms_stock_adjustments.id` `ON DELETE CASCADE`), `product_id` (FK `wms_products.id`), `location_id` (FK `wms_locations.id`), `system_base_qty` (`DECIMAL(14, 4)`), `counted_base_qty` (`DECIMAL(14, 4)` `>= 0`), `variance_base_qty` (`DECIMAL(14, 4)`), `unit_cost` (`DECIMAL(14, 4)` `>= 0`), `value_delta` (`DECIMAL(14, 2)`), `notes`, `createdAt`, `updatedAt`.

#### 15. `wms_stock_returns` & `wms_stock_return_items`
Unified returns header+lines handling **Purchase Returns** (outbound back to supplier) and **Issue Returns** (inbound back from internal consumer/department) without duplicating return tables.
- **`wms_stock_returns` Columns:**
  - `id` (`INTEGER`, PK, AI), `return_number` (`VARCHAR(50)`, UNIQUE), `return_type` (`VARCHAR(25)`, NOT NULL: `'purchase_return' | 'issue_return'`), `warehouse_id` (FK `wms_warehouses.id`), `supplier_id` (nullable, FK `wms_suppliers.id`), `department_id` (nullable, FK `departments.id`), `employee_id` (nullable, FK `employees.id`), `source_document_type` (`VARCHAR(30)`: `'wms_grn' | 'wms_issue'`, nullable), `source_document_id` (`INTEGER`, nullable), `return_date` (`DATE`, NOT NULL), `status` (`VARCHAR(20)`: `'draft' | 'confirmed' | 'reversed'`), `total_cost` (`DECIMAL(14, 2)` DEFAULT `0`), `journal_entry_id` (nullable, FK `journal_entries.id`), `reversal_journal_entry_id` (nullable, FK `journal_entries.id`), `confirmed_by`/`confirmed_at`, `reversed_by`/`reversed_at`, `reversal_reason`, `reason` (`TEXT`, NOT NULL), `is_deleted`, `created_by`, `createdAt`, `updatedAt`.
- **`wms_stock_return_items` Columns:**
  - `id` (`INTEGER`, PK, AI), `stock_return_id` (FK `wms_stock_returns.id` `ON DELETE CASCADE`), `source_line_id` (`INTEGER`, nullable), `product_id` (FK `wms_products.id`), `location_id` (FK `wms_locations.id`), `input_unit_id` (FK `wms_units.id`), `input_qty` (`DECIMAL(14, 4)` `> 0`), `conversion_factor` (`DECIMAL(18, 6)`), `base_qty` (`DECIMAL(14, 4)` `> 0`), `unit_cost` (`DECIMAL(14, 4)`), `line_total` (`DECIMAL(14, 2)`), `notes`, `createdAt`, `updatedAt`.

#### 16. `wms_cost_layers` (Phase-2 FIFO Readiness / Optional Cost Tracking)
Created only if FIFO costing is enabled or reserved cleanly for Phase 2 without refactoring stock movements:
- `id`, `warehouse_id`, `location_id`, `product_id`, `source_movement_id` (FK `wms_stock_movements.id`), `received_at`, `original_qty_base`, `remaining_qty_base` (`CHECK >= 0`), `unit_cost`, `is_exhausted`, `createdAt`, `updatedAt`.

### 3.3 Document Tables vs. Ledger Table Relationship
- **Document Tables** (`wms_goods_receipts`, `wms_stock_issues`, `wms_stock_transfers`, `wms_stock_adjustments`, `wms_stock_returns` + their `*_items` lines) store **business intent, draft edits, commercial context (supplier, department, employee, invoice ref), approval state, and GL link**.
- **Ledger Table (`wms_stock_movements`)** stores **only confirmed physical stock facts**. Drafts produce **zero** ledger rows. Confirming a document inserts immutable movement rows; reversing a confirmed document inserts compensating opposite-direction movement rows (`reversal_of_movement_id`) and updates the document's `status` to `'reversed'`.
- **Projection Table (`wms_stock_balances`)** stores **fast O(1) current quantities and moving average cost** updated atomically inside the same PostgreSQL transaction as `wms_stock_movements`.

### 3.4 Entity-Relationship Diagrams

#### Domain 1: WMS Master Data & Catalog (plus Additive Links to Existing ERP Entities)

```mermaid
erDiagram
    companies ||--o{ wms_warehouses : "company_id (nullable)"
    work_locations ||--o{ wms_warehouses : "work_location_id (nullable)"
    employees ||--o{ wms_warehouses : "manager_employee_id"
    wms_warehouses ||--o{ wms_locations : "warehouse_id"
    wms_locations ||--o{ wms_locations : "parent_location_id"

    wms_product_categories ||--o{ wms_product_categories : "parent_id"
    accounts ||--o{ wms_product_categories : "inventory/cogs/adj accounts"
    wms_product_categories ||--o{ wms_products : "category_id"
    wms_units ||--o{ wms_products : "base_unit_id"
    wms_products ||--o{ wms_unit_conversions : "product_id (nullable)"
    wms_units ||--o{ wms_unit_conversions : "from_unit_id / to_unit_id"
    accounts ||--o{ wms_suppliers : "payable_account_id"
```

#### Domain 2: Documents, Immutable Stock Ledger, Balances & GL Accounting

```mermaid
erDiagram
    wms_warehouses ||--o{ wms_stock_balances : "warehouse_id"
    wms_locations ||--o{ wms_stock_balances : "location_id"
    wms_products ||--o{ wms_stock_balances : "product_id"

    wms_warehouses ||--o{ wms_stock_movements : "warehouse_id"
    wms_locations ||--o{ wms_stock_movements : "location_id"
    wms_products ||--o{ wms_stock_movements : "product_id"
    wms_stock_movements ||--o{ wms_stock_movements : "reversal_of_movement_id"

    wms_suppliers ||--o{ wms_goods_receipts : "supplier_id"
    wms_goods_receipts ||--o{ wms_goods_receipt_items : "goods_receipt_id"
    journal_entries ||--o| wms_goods_receipts : "journal_entry_id"

    departments ||--o{ wms_stock_issues : "department_id"
    employees ||--o{ wms_stock_issues : "employee_id"
    wms_stock_issues ||--o{ wms_stock_issue_items : "stock_issue_id"
    journal_entries ||--o| wms_stock_issues : "journal_entry_id"

    wms_warehouses ||--o{ wms_stock_transfers : "from/to warehouse_id"
    wms_stock_transfers ||--o{ wms_stock_transfer_items : "stock_transfer_id"

    wms_stock_adjustments ||--o{ wms_stock_adjustment_items : "stock_adjustment_id"
    journal_entries ||--o| wms_stock_adjustments : "journal_entry_id"

    wms_stock_returns ||--o{ wms_stock_return_items : "stock_return_id"
    journal_entries ||--o| wms_stock_returns : "journal_entry_id"
```

---

## 4. Inventory Ledger & Stock Calculation Engine

### 4.1 Stock Quantity Definitions & Formulas
Every `(warehouse_id, location_id, product_id)` balance tuple tracks five quantities in base UoM (`DECIMAL(14, 4)`):

| Metric | Meaning | Source of Update |
|---|---|---|
| **`on_hand_qty`** | Physical quantity currently present at that warehouse + location. | Incremented/decremented **exclusively** when a stock movement is appended to `wms_stock_movements`. |
| **`reserved_qty`** | Soft/hard allocation committed to approved/pending outbound issues or transfers before physical dispatch. | Optional reservation step (incremented on approval/reserve; decremented on issue confirm or release). Always `0 <= reserved_qty <= on_hand_qty` when reservations are enabled. |
| **`available_qty`** | Derived quantity free to issue or transfer: `available_qty = on_hand_qty - reserved_qty`. | Computed dynamically (getter/SQL view/response projection; never stored redundantly out of sync). |
| **`incoming_qty`** | Expected inbound quantity from confirmed in-transit transfers (`status = 'dispatched'`) destined to this location (or optional confirmed POs in Phase 2). | Incremented when transfer is dispatched; decremented when transfer is received or cancelled. |
| **`outgoing_qty`** | Quantity scheduled on approved/reserved outbound documents awaiting physical confirmation. | Incremented on issue/transfer approval; decremented upon physical confirm or cancellation. |

### 4.2 Authoritative Stock Balance Integrity Rules
1. **No Direct Edits:** No API endpoint may accept direct `PATCH` updates to `wms_stock_balances.on_hand_qty` or `avg_unit_cost`. Every balance change must originate from a domain document (`GRN`, `Issue`, `Transfer`, `Adjustment`, `Return`) creating an immutable `wms_stock_movements` row.
2. **Ledger Reconciliation Invariant:** For every `(warehouse_id, location_id, product_id)`:
   $$\text{on\_hand\_qty} = \sum \text{signed\_qty\_base} \quad (\text{across } \texttt{wms\_stock\_movements})$$
   An automated reconciliation check query can verify balance consistency against the ledger at any time.
3. **Immutable Movement Ledger:** `wms_stock_movements` never supports `UPDATE` or `DELETE` (enforce in service layer + PostgreSQL trigger/rule optional in Phase 2).
4. **Unit Conversion Rule:**
   - Document lines capture `input_unit_id`, `input_qty`, and snapshot `conversion_factor` at save/confirm time.
   - If `input_unit_id === product.base_unit_id`, `conversion_factor = 1`.
   - Otherwise, `WmsUnitConversionService` resolves `(product_id, from_unit_id, base_unit_id)` first, falling back to global `(null, from_unit_id, base_unit_id)`. Missing conversion throws HTTP `400 AppError`.
   - `base_qty = ROUND(input_qty * conversion_factor, 4)`. Ledger and balances operate exclusively in `base_qty`.

### 4.3 Document Confirmation, Cancellation & Reversal
- **Draft Phase (`status = 'draft'`):** Allows editing header/lines and soft-deleting (`is_deleted = true`). Produces **zero** movements and **zero** GL entries.
- **Confirmation (`POST /confirm`):**
  1. Validates period openness via `assertPeriodOpenForDate(docDate)`.
  2. Transitions document atomically (`draft -> confirmed`, or `approved -> confirmed` when approval is enabled).
  3. Inserts one `wms_stock_movements` row per line (plus `wms_stock_balances` update).
  4. Posts balanced GL journal entry via `WmsAccountingService` -> `AccountingPostingEngine.post(...)` inside the **same database transaction**.
- **Reversal (`POST /reverse`):**
  - Permitted **only** on `'confirmed'` documents (never on `'draft'` or `'reversed'`).
  - **Checks BEFORE reversing:**
    1. Neither `originalDoc.date` nor `today` (`new Date()`) falls inside a closed `AccountingPeriod` (calls `assertPeriodOpenForDate` on **both** dates — see Section 6.1 regarding `ReversalEngineService`!).
    2. For a GRN, rejects reversal if `SUM(returned_base_qty) > 0` or if reversing the receipt would drive `on_hand_qty` below zero (when negative stock is disallowed).
  - Appends compensating `wms_stock_movements` rows with opposite `direction`, same `qty_base`, `unit_cost = originalMovement.unit_cost`, and `reversal_of_movement_id = originalMovement.id`.
  - Calls `AccountingPostingEngine.reverse(referenceType, doc.id, reason, userId, transaction)`.
  - Sets document `status = 'reversed'` (terminal; prevents re-confirming the same `reference_id`).

### 4.4 Concurrency Control, Row-Level Locking, Idempotency & Negative Stock Prevention
Because `erb/database/db.connection.ts` uses Sequelize's PostgreSQL connection pool (default `max: 5`), concurrency safety **must not rely on `PostingLockService`** alone (see Section 13.1 for why session-level `pg_try_advisory_lock` is unsafe across pooled queries). Instead, `WmsInventoryLedgerService.postMovements(...)` implements four defense layers inside `sequelize.transaction`:
1. **Transaction-Scoped Document Lock:**
   Acquires `SELECT id FROM <doc_table> WHERE id = :docId FOR UPDATE NOWAIT` (or `FOR UPDATE`) immediately inside the transaction, ensuring two concurrent `/confirm` requests serialize and the second observes `status === 'confirmed'` and aborts with HTTP `409 Conflict` (`AppError`).
2. **Deterministic Sorted Balance Row Locking (Deadlock Prevention):**
   Before processing multi-line documents, sort all target `(warehouse_id, location_id, product_id)` tuples lexicographically by `(warehouse_id ASC, location_id ASC, product_id ASC)` and execute:
   - First `INSERT INTO wms_stock_balances (...) VALUES (...) ON CONFLICT (warehouse_id, location_id, product_id) DO NOTHING;` (atomically creates any missing zero-balance row without race conditions).
   - Then `SELECT ... FROM wms_stock_balances WHERE (warehouse_id, location_id, product_id) IN (...) ORDER BY warehouse_id, location_id, product_id FOR UPDATE;`
   All locks are acquired in identical canonical order across all transactions, preventing circular deadlocks.
3. **Database-Level Idempotency Key:**
   Every ledger insert computes `idempotency_key = "${referenceType}:${referenceId}:${lineId}:${phase}"` (e.g., `"wms_grn:42:108:confirm"` or `"wms_grn:42:108:reverse"`). The `UNIQUE` constraint on `wms_stock_movements.idempotency_key` guarantees duplicate execution is physically impossible even under network retries.
4. **Negative Stock Guard:**
   Unless `effectiveAllowNegativeStock === true`, every `'out'` movement verifies inside the `FOR UPDATE` lock:
   $$\text{balance.on\_hand\_qty} - \text{qty\_base} \ge 0$$
   (and for issues respecting reservations, `available_qty >= qty_base`). Insufficient stock throws HTTP `422 Unprocessable Entity` (`AppError`) listing SKU, requested qty, and available qty, rolling back the entire transaction. Optionally, a PostgreSQL constraint or trigger enforces `on_hand_qty >= 0` when negative stock is disabled system-wide.

---

## 5. Inventory Costing Strategy

### 5.1 Weighted Average Cost (WAC) vs. FIFO Comparison

| Dimension | Weighted Average Cost (Perpetual Moving Average) | First-In, First-Out (FIFO Layers) |
|---|---|---|
| **Valuation Formula** | On each receipt: $\text{New Avg Cost} = \frac{(\text{Old Qty} \times \text{Old Avg}) + (\text{Recv Qty} \times \text{Recv Cost})}{\text{Old Qty} + \text{Recv Qty}}$. Outbound moves at current `avg_unit_cost`. | Each receipt creates a `wms_cost_layers` lot `(remaining_qty, unit_cost)`. Outbound issues consume oldest open layers sequentially; a single issue line may split across 2+ unit costs. |
| **Schema & Code Complexity** | **Low:** Stored directly on `wms_stock_balances.avg_unit_cost` (updated in-place inside `FOR UPDATE`). | **High:** Requires `wms_cost_layers` + `wms_cost_consumptions` tables, split-layer consumption locking, and exact layer restoration on reversals/returns. |
| **Accounting Impact** | Smooths COGS against temporary purchase price spikes; `on_hand_qty * avg_unit_cost` reconciles cleanly with GL Account `1301` (`Inventory Asset`). | Matches physical batch flow (perishables/inflationary goods); ending balance equals latest purchase prices, COGS reflects oldest prices. |
| **Reversal & Backdated Entry Edge Cases** | Straightforward if negative stock is disallowed and postings occur chronologically; backdated receipts require either accepting current moving avg or recalculating forward (rarely needed in operational ERPs if periods lock). | Reversing an issue must restore exact consumed quantities onto their original `wms_cost_layers` rows; if layers were partially consumed by other issues, strict layer tracking prevents drift. |
| **Negative Stock Compatibility** | Tolerates transient negative stock (carries last `avg_unit_cost`) though negative stock still causes valuation distortion until replenished. | Breaks cleanly under negative stock unless "unlinked negative layer" placeholder debt mechanics are engineered. |

### 5.2 Costing Behavior Across All WMS Transactions (Under Recommended WAC)
- **Goods Receipt (GRN Confirm):** Recomputes moving average per `(warehouse_id, product_id)` across all locations in that warehouse (recommended scope: per **warehouse + product**, storing the synchronized `avg_unit_cost` on `wms_stock_balances` rows in that warehouse) OR per `(warehouse_id, location_id, product_id)`:
  - *Note:* Computing WAC at `(warehouse_id, product_id)` prevents weird cost fragmentation between Bin A1 and Bin A2 in the same warehouse.
- **Stock Issue Confirm:** Uses current `avg_unit_cost`. Does **not** alter `avg_unit_cost`; reduces `total_value` proportionally (`qty_base * avg_unit_cost`).
- **Inter-Warehouse Transfer:**
  - *Dispatch from Source Warehouse A:* Outbound at `Warehouse A avg_unit_cost`. Does not alter `Warehouse A avg_unit_cost`.
  - *Receive at Destination Warehouse B:* Treated as an inbound cost transfer at `dispatched unit_cost` -> updates `Warehouse B avg_unit_cost` using WAC formula (preserves consolidated company inventory asset total value cleanly).
- **Positive Stock Adjustment (Cycle Count Surplus / Opening Balance):**
  - Opening balance / positive count specifies `unit_cost` (defaults to current `avg_unit_cost`, or `product.standard_cost` if balance was zero). Updates WAC if `unit_cost` differs from existing `avg_unit_cost`.
- **Negative Stock Adjustment (Shrinkage / Damage):** Outbound at current `avg_unit_cost`. No change to `avg_unit_cost`.
- **Purchase Return:** Outbound at **source GRN line `unit_cost`** (if linked to a GRN line) or current `avg_unit_cost`. When returning at source GRN cost that differs from current WAC:
  - Inventory reduces by `return_qty * avg_unit_cost` (or remaining stock's WAC is re-averaged: `new_val = old_val - return_qty * grn_cost`, floored safely so zero quantity => zero value), and any purchase price variance (`grn_cost - avg_unit_cost`) is posted to COGS/Inventory Price Variance (`54002`) so GL Account `1301` stays 100% tied to sub-ledger valuation!
- **Issue Return:** Inbound at **source Issue line `unit_cost`** (if linked to an Issue) or current `avg_unit_cost`, updating WAC smoothly.
- **Document Reversal:** Restores quantity using the exact `unit_cost` of the original `wms_stock_movements` row (`total_cost` matches original `JournalEntry` penny-for-penny so `Inventory Asset` GL stays exact).

### 5.3 Costing Recommendation
> **Recommended Default (Requires Business Approval — see Section 12):**  
> Use **Perpetual Moving Weighted Average Cost (WAC)** per `(warehouse_id, product_id)` for MVP. It balances GAAP/IFRS-compliant valuation, exact GL-to-subledger tie-out, simple reversal semantics, and clean UX without blocking Phase 2 addition of FIFO layers (`wms_cost_layers`).

---

## 6. Accounting Integration

### 6.1 Verification of Existing ERP Accounting Infrastructure
Direct inspection of `erb/src/services/posting/` and `erb/src/service/accounting/` established the following hard technical constraints that WMS **must obey**:
1. **`AccountingPostingEngine.post(doc, externalTransaction)`** (`erb/src/services/posting/postingEngine.service.ts`):
   - Validates balance (`SUM(debit) === SUM(credit)` within `0.01`, at least 2 lines, positive totals), period openness (`assertPeriodOpenForDate(doc.posting_date)`), and account eligibility (`Account.is_deleted === false && Account.is_posting === true`).
   - Resolves `account_id` or `account_code` (`PostingValidatorService.validateDocument`).
   - Links `fiscal_period_id` if an `AccountingPeriod` row exists for `(month, year)` of `posting_date`.
   - Enforces idempotency via partial unique index `idx_doc_posting_unique` on `(reference_type, reference_id)` where `is_deleted = false AND status = 'posted' AND entry_type NOT LIKE '%reversal%'`.
   - Allows passing an outer Sequelize `externalTransaction` so stock movements + GL entry commit or roll back **atomically**.
2. **CRITICAL REVERSAL RULE (`ReversalEngineService.createReversalEntry`, `erb/src/services/posting/reversalEngine.service.ts`):**
   - `ReversalEngineService` posts the reversing `JournalEntry` using `posting_date = new Date().toISOString().split("T")[0]` (**today's date**, not the original entry's date!) and checks `assertPeriodOpenForDate(today)` only.
   - It marks the original `JournalEntry.status = "cancelled"`. Because `"cancelled"` drops out of `idx_doc_posting_unique`, calling `post()` again with the same `(reference_type, reference_id)` would succeed unless the WMS document itself blocks re-confirmation!
   - **Mandatory WMS Safeguards:**
     - Before reversing, `WmsAccountingService.reverseDocumentEntry` **MUST explicitly call `assertPeriodOpenForDate(originalDocDate)` AND `assertPeriodOpenForDate(new Date())`** so reversing a transaction from a closed accounting month is blocked cleanly (`403`).
     - Confirmed WMS documents transition strictly `'confirmed' -> 'reversed'` (terminal state); `'reversed'` documents can never be re-confirmed.
3. **CRITICAL CONCURRENCY NOTE (`PostingLockService`, `erb/src/services/posting/postingLock.service.ts`):**
   - `PostingLockService` acquires session-level `pg_try_advisory_lock` without pinning a transaction client. Therefore WMS uses **transaction-scoped row locking** (`FOR UPDATE`) on WMS document + balance rows inside `sequelize.transaction`, and passes distinct `(reference_type, reference_id)` namespaces (`"wms_grn"`, `"wms_issue"`, `"wms_transfer"`, `"wms_adjustment"`, `"wms_return"`) to avoid hash collisions with HR reference IDs.
4. **CRITICAL COA FIELD CONSTRAINTS (`Account.ts`, `journal_lines.ts`, `account.controller.ts`):**
   - `JournalLine.account_code` is `VARCHAR(20)`. All WMS account codes must stay $\le 20$ characters.
   - Accounts created manually in `/account` auto-set `is_posting = true` **only when `level >= 3`**. Programmatic seeding via an additive `ensureWmsGlAccounts()` helper must set `is_posting: true` explicitly (or seed level-3 accounts under existing root classes).

### 6.2 Proposed Additive WMS GL Accounts
Seeded by a new additive helper `erb/src/service/accounting/wmsGlAccounts.service.ts` (never modifying `SYSTEM_ACCOUNTS` in `defaultChartOfAccounts.service.ts`):

| Account Code | Name (AR / EN) | `type` | `balance_type` | `is_posting` | Purpose |
|---|---|---|---|---|---|
| **`1301`** | مخزون البضاعة / Inventory Asset | `asset` | `debit` | `true` | Perpetually tracks total on-hand stock asset value. |
| **`1302`** | بضاعة في الطريق / Goods In Transit | `asset` | `debit` | `true` | Optional clearing asset for 2-step inter-warehouse transfers in progress. |
| **`2101`** | ذمم الموردين / Accounts Payable - Suppliers | `liability` | `credit` | `true` | Direct supplier payable (when GRN uses `ap` mode). |
| **`2102`** | بضاعة مستلمة غير مفوترة / Goods Received Not Invoiced (GRNI) | `liability` | `credit` | `true` | Accrued receiving liability (when GRN uses `grni` mode, recommended default until Purchasing Invoices arrive in Phase 2). |
| **`54001`** | تكلفة البضاعة المباعة / المنصرفة / COGS & Inventory Issue Expense | `expense` | `debit` | `true` | Expense recognized when stock is issued for consumption/sales. |
| **`54002`** | فروقات وتوالف المخزون / Inventory Adjustment & Shrinkage Loss | `expense` | `debit` | `true` | Expense for negative physical count variances, damage, shrinkage, and minor return price variance. |
| **`42001`** | أرباح تسويات المخزون / Inventory Adjustment Gain | `revenue` | `credit` | `true` | Credit/offset when positive physical count variance is confirmed (or `3999` Opening Balance Equity for `'opening_balance'`). |
| **`3201`** | رصيد افتتاحي للمخزون / Inventory Opening Balance Equity | `equity` | `credit` | `true` | Clean contra-equity account when importing initial warehouse opening stock (`reason_code = 'opening_balance'`). |

*(Category-level overrides `inventory_account_id`, `cogs_account_id`, `adjustment_account_id` on `wms_product_categories` and `payable_account_id` on `wms_suppliers` fall back to these defaults when null.)*

### 6.3 Balanced, Idempotent & Reversible Debit / Credit Journal Matrix

#### A. Goods Receipt Note (GRN) Confirmation (`reference_type = "wms_grn"`)
Suppose Product X received: `10 pcs * 150.00 EGP = 1,500.00 EGP`.
- **GRNI Mode (Recommended Default):**
  - **Debit** `1301` (Inventory Asset): `1,500.00`
  - **Credit** `2102` (GRNI): `1,500.00`
- **Direct AP Mode (if `accounting_mode = 'ap'`):**
  - **Debit** `1301` (Inventory Asset): `1,500.00`
  - **Credit** `2101` (Accounts Payable - Supplier `[supplier.payable_account_id || 2101]`): `1,500.00`

#### B. Stock Issue Confirmation (`reference_type = "wms_issue"`)
Suppose Product X issued (`5 pcs @ WAC 150.00 = 750.00 EGP`) for Department `department_id = 3`:
- **Debit** `54001` (COGS / Issue Expense, or `issue.expense_account_id` / `category.cogs_account_id`) with `department_id: 3, employee_id, cost_center_id`: `750.00`
- **Credit** `1301` (Inventory Asset): `750.00`
*(Note: Multiple lines sharing the same expense account and dimensions can either be aggregated or kept per-line with `memo: SKU`; `JournalEntry` + `JournalLine` preserves `department_id` and `employee_id` metadata on `JournalLine` natively!)*

#### C. Inter-Warehouse Transfer (`reference_type = "wms_transfer"`)
- **Option 1 (Default when same company & same GL account `1301`):** Net Asset value does not leave `1301`. Two-step transit optionally posts via `1302` (`Goods In Transit`) to reflect in-transit visibility on the balance sheet:
  - *On Dispatch:* **Debit** `1302` (Goods In Transit) `750.00` / **Credit** `1301` (Inventory Asset) `750.00`
  - *On Receive:* **Debit** `1301` (Inventory Asset) `750.00` / **Credit** `1302` (Goods In Transit) `750.00`
  - *(If single-step transfer inside `1301`: zero GL entry needed, only physical ledger movements `transfer_out` + `transfer_in`.)*

#### D. Stock Adjustment Confirmation (`reference_type = "wms_adjustment"`)
- **Negative Variance (Shrinkage / Damage — e.g., -2 pcs @ 150.00 = -300.00):**
  - **Debit** `54002` (Inventory Adjustment & Shrinkage Loss): `300.00`
  - **Credit** `1301` (Inventory Asset): `300.00`
- **Positive Variance (Cycle Count Surplus — e.g., +2 pcs @ 150.00 = +300.00):**
  - **Debit** `1301` (Inventory Asset): `300.00`
  - **Credit** `42001` (Inventory Adjustment Gain): `300.00`
- **Opening Balance (`reason_code = 'opening_balance'` — +100 pcs @ 150.00 = 15,000.00):**
  - **Debit** `1301` (Inventory Asset): `15,000.00`
  - **Credit** `3201` (Inventory Opening Balance Equity): `15,000.00`

#### E. Purchase Return & Issue Return (`reference_type = "wms_return"`)
- **Purchase Return (2 pcs @ GRN cost 150.00 = 300.00; WAC = 150.00):**
  - **Debit** `2102` (GRNI) or `2101` (AP) [matching original GRN mode]: `300.00`
  - **Credit** `1301` (Inventory Asset): `300.00`
  *(If return GRN price `300.00` differs from current WAC reduction `310.00`, post difference `10.00` to `54002` / `42001` so total debits == total credits == `310.00` and Inventory Asset matches sub-ledger.)*
- **Issue Return (1 pc @ Issue cost 150.00 = 150.00):**
  - **Debit** `1301` (Inventory Asset): `150.00`
  - **Credit** `54001` (COGS / Issue Expense): `150.00`

#### F. Transaction Reversal (`AccountingPostingEngine.reverse`)
Calling `AccountingPostingEngine.reverse(referenceType, docId, reason, userId, transaction)` automatically generates a swapped debit/credit `JournalEntry` with `entry_type = "${orig}_REVERSAL"`, `document_type = "${orig}_REVERSAL"`, and marks the original `JournalEntry.status = "cancelled"`.

---

## 7. Backend Architecture (`erb/`)

### 7.1 Proposed Backend Directory & File Structure

```text
erb/
├── database/
│   ├── Models/
│   │   └── wms/                              # All new WMS Sequelize models
│   │       ├── index.ts                      # Barrel export + registerWmsRelations()
│   │       ├── wmsSettings.model.ts
│   │       ├── wmsWarehouse.model.ts
│   │       ├── wmsLocation.model.ts
│   │       ├── wmsProductCategory.model.ts
│   │       ├── wmsUnit.model.ts
│   │       ├── wmsUnitConversion.model.ts
│   │       ├── wmsProduct.model.ts
│   │       ├── wmsSupplier.model.ts
│   │       ├── wmsStockBalance.model.ts
│   │       ├── wmsStockMovement.model.ts
│   │       ├── wmsGoodsReceipt.model.ts
│   │       ├── wmsGoodsReceiptItem.model.ts
│   │       ├── wmsStockIssue.model.ts
│   │       ├── wmsStockIssueItem.model.ts
│   │       ├── wmsStockTransfer.model.ts
│   │       ├── wmsStockTransferItem.model.ts
│   │       ├── wmsStockAdjustment.model.ts
│   │       ├── wmsStockAdjustmentItem.model.ts
│   │       ├── wmsStockReturn.model.ts
│   │       ├── wmsStockReturnItem.model.ts
│   │       └── wmsCostLayer.model.ts         # Phase-2 FIFO layer table
│   ├── scripts/
│   │   ├── setup-wms-schema.ts               # Idempotent DDL + indexes runner
│   │   └── setup-wms-gl-accounts.ts          # CLI seed for WMS GL accounts
│   └── wmsSchema.ts                          # Idempotent ensureWmsSchema() SQL helper
├── src/
│   ├── service/
│   │   └── accounting/
│   │       └── wmsGlAccounts.service.ts      # Additive ensureWmsGlAccounts() + code map
│   ├── services/
│   │   └── wms/
│   │       ├── wmsLedger.service.ts          # Core FOR UPDATE stock balance + immutable ledger engine
│   │       ├── wmsCosting.service.ts         # WAC calculator (+ optional Phase-2 FIFO interface)
│   │       ├── wmsUnitConversion.service.ts  # Base UoM conversion resolver
│   │       ├── wmsDocumentNumber.service.ts  # Sequential doc number generator (GRN-2026-0001, etc.)
│   │       └── wmsAccounting.service.ts      # Maps WMS docs -> AccountingPostingEngine & ReversalEngine
│   └── modules/
│       └── wms/
│           ├── wms.routes.ts                 # Single /api/v1/wms sub-router mount
│           ├── settings/                     # wmsSettings.{validation,service,controller,routes}.ts
│           ├── warehouses/                   # warehouses + nested /locations
│           ├── locations/
│           ├── categories/
│           ├── units/                        # units + unit conversions
│           ├── products/
│           ├── suppliers/
│           ├── stock/                        # Read-only stock balances & stock movement ledger
│           ├── goodsReceipts/                # CRUD + /:id/confirm + /:id/reverse
│           ├── stockIssues/                  # CRUD + /:id/approve + /:id/confirm + /:id/reverse
│           ├── stockTransfers/               # CRUD + /:id/dispatch + /:id/receive + /:id/cancel
│           ├── stockAdjustments/             # CRUD + /:id/submit + /:id/approve + /:id/confirm + /:id/reverse
│           ├── stockReturns/                 # CRUD + /:id/confirm + /:id/reverse
│           └── reports/                      # Dashboard KPIs, valuation, low-stock, movement summary
```

### 7.2 Adherence to Existing `erb/` Technical Conventions
1. **Validation (`erb/src/middleware/validation.ts`):**
   - `validationMiddleware.validate(joiSchema)` merges `{ ...req.params, ...req.body, ...req.query }` before validation.
   - All WMS Joi schemas on routes with `:id` (e.g., `PATCH /:id`, `POST /:id/confirm`) **must** declare `id: Joi.number().integer().positive().required()` alongside body fields, and use descriptive query names that never collide with `:id` or body keys.
2. **Error Handling (`erb/src/utils/appError.ts` & `globalErrorHandler.ts`):**
   - Controllers wrap handlers in `try { ... } catch (err) { next(err); }` and throw `new AppError(message, statusCode)`. Never return raw `res.status(500)`.
3. **Response Format (`erb/src/utils/responseFormatter.ts`):**
   - Every response returns `formatResponse(statusCode, message, data, pagination)` matching `{ meta: { status, success: true, message, pagination? }, data }`.
4. **Pagination & Filtering (`erb/src/utils/apiFeatures.ts`):**
   - **Important Verified Caveat:** `ApiFeatures.filter()` strips only a hardcoded HR array (`age_min`, `salary_min`, `department_id`, `start_date`, `end_date`, etc.) before passing remaining `req.query` keys into Sequelize `where`.
   - Therefore, every WMS list controller MUST extract WMS-specific filter/date/flag query params (`from_date`, `to_date`, `in_stock_only`, `below_reorder`, `direction`, `status`, `warehouse_id`, `category_id`) into a sanitized query copy **before** passing the remainder to `new ApiFeatures(...)`, preventing `Unknown column` SQL errors.
5. **Audit Logging (`erb/src/service/audit/auditHelpers.ts` & `erb/database/Models/audit_logs.ts`):**
   - **Important Verified Caveat:** `AuditLog.action` is a strict PostgreSQL ENUM supporting only 7 values: `"CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "LOGOUT" | "APPROVE" | "REJECT"`.
   - WMS controllers/services MUST map operational actions to valid `AuditAction` values instead of altering the ENUM:
     - Draft creation -> `"CREATE"` (`entityType: "WmsGoodsReceipt"`, etc.)
     - Draft update -> `"UPDATE"`
     - Draft soft-delete -> `"DELETE"`
     - Document confirmation / approval / dispatch / receive -> `"APPROVE"` with `newValues: { ...snapshot, wms_action: "CONFIRM" | "DISPATCH" | "RECEIVE" }`
     - Document reversal / cancellation -> `"REJECT"` (or `"UPDATE"`) with `newValues: { ...snapshot, wms_action: "REVERSE" | "CANCEL", reversal_reason }`
6. **Sequelize Transactions & Isolation:**
   - Confirmation, dispatch, receive, and reversal methods acquire a single `await sequelize.transaction(async (transaction) => { ... })`, perform `assertPeriodOpenForDate`, lock document + sorted stock balance rows (`FOR UPDATE`), append `wms_stock_movements`, update `wms_stock_balances`, and call `AccountingPostingEngine.post/reverse(..., transaction)` within the same transaction.

### 7.3 Existing Central Backend Files Requiring Additive Registration

| Existing File | Additive Change Required | Regression Risk & Mitigation |
|---|---|---|
| `erb/src/modules/bootstrap.ts` | Import `wmsRouter` from `./wms/wms.routes` and add `app.use("/api/v1/wms", wmsRouter);`. | **Low:** Isolated path prefix `/api/v1/wms`; zero overlap with the 32 existing routes. |
| `erb/database/Models/relations.ts` | Import and invoke `registerWmsRelations()` at the bottom of `relations.ts` (associating WMS models with each other and `User`, `Company`, `WorkLocation`, `Department`, `Employee`, `Account`, `JournalEntry`). | **Low–Medium:** Must avoid alias (`as:`) collisions on `User`, `Company`, `Department`, `Employee`, `Account`, `JournalEntry`! Prefix all reverse aliases on existing models with `wms*` (e.g., `Employee.hasMany(WmsStockIssue, { as: "wmsStockIssues" })`). |
| `erb/database/db.connection.ts` | Call `await ensureWmsSchema(sequelize)` right after the existing `DO $$ ... END $$;` migration block inside `connectionDB()`. | **Low:** Must keep WMS DDL strictly inside its own `ensureWmsSchema()` helper with `CREATE TABLE IF NOT EXISTS` wrapped safely so existing table DDL is untouched. |
| `erb/server.ts` *(Optional)* | Optional boot call to `ensureWmsGlAccounts()` only if invoked explicitly on startup (alternatively triggered lazily inside `WmsAccountingService` / setup script — recommended **zero edits to `server.ts`**; seed lazily or via setup script). | **Zero** if omitted from `server.ts`. |

---

## 8. Frontend Architecture (`newerp/`)

### 8.1 Proposed Frontend Route & Component Layout

```text
newerp/
├── app/[locale]/(main)/wms/
│   ├── page.tsx                              # WMS Dashboard (KPIs, low-stock alerts, recent movements, valuation chart)
│   ├── warehouses/
│   │   ├── page.tsx                          # Warehouses CRUD list + FormModal
│   │   └── [id]/page.tsx                     # Warehouse detail + Storage Locations / Bins CRUD + warehouse stock view
│   ├── products/
│   │   ├── page.tsx                          # Products SKU CRUD + category/type/active filters
│   │   └── [id]/page.tsx                     # Product detail, UoM conversions tab, per-warehouse balances, ledger tab
│   ├── categories/page.tsx                   # Product Categories tree/CRUD + optional GL account mapping
│   ├── units/page.tsx                        # Units of Measurement + UoM Conversion Matrix
│   ├── suppliers/page.tsx                    # Suppliers CRUD list
│   ├── stock/page.tsx                        # Stock Balances viewer (warehouse, location, SKU, available, avg cost, value)
│   ├── movements/page.tsx                    # Immutable Stock Movement Ledger (direction, doc ref, running balance)
│   ├── receipts/
│   │   ├── page.tsx                          # Goods Receipts (GRN) list + filters + status badge
│   │   └── [id]/page.tsx                     # GRN workspace (multi-line items editor in draft, Confirm, Reverse, Print/JE link)
│   ├── issues/
│   │   ├── page.tsx                          # Stock Issues list
│   │   └── [id]/page.tsx                     # Stock Issue workspace (Dept/Employee/Purpose, multi-line items, Approve/Confirm/Reverse)
│   ├── transfers/
│   │   ├── page.tsx                          # Inter-Warehouse Transfers list
│   │   └── [id]/page.tsx                     # Transfer workspace (From -> To warehouse/bin, Dispatch -> Receive / Cancel)
│   ├── adjustments/
│   │   ├── page.tsx                          # Stock Adjustments / Physical Count list
│   │   └── [id]/page.tsx                     # Adjustment workspace (auto-loads system qty, variance calculator, Submit/Approve/Confirm)
│   ├── returns/
│   │   ├── page.tsx                          # Unified Purchase Returns & Issue Returns list
│   │   └── [id]/page.tsx                     # Return workspace (links optional source GRN/Issue, Confirm/Reverse)
│   ├── reports/page.tsx                      # Valuation Summary, Low-Stock Reorder Report, Movement Period Summary (+ Excel export)
│   └── settings/page.tsx                     # WMS operational settings & GL account mapping (`manage:wmsSettings`)
├── components/wms/                           # WMS-specific composite widgets (keeps components/shared/ untouched!)
│   ├── DocumentLinesEditor.tsx               # Multi-row line item grid (SearchableSelect product/unit/location, qty, cost, totals)
│   ├── DocumentActionBar.tsx                 # Draft / Approve / Confirm / Reverse action bar + ConfirmDialog + Period check feedback
│   ├── JournalEntryLinkBadge.tsx             # Displays posted & reversal JournalEntry ID link -> /journalEntries
│   └── WmsKpiCards.tsx                       # Recharts + light summary cards for /wms dashboard
└── lib/
    └── services/
        └── wms/
            ├── wmsTypes.ts                   # TypeScript interfaces matching backend wms_ models & DTOs
            ├── wmsMasterServices.ts          # createCrudService wrappers for warehouses, locations, categories, units, products, suppliers
            ├── wmsDocumentServices.ts        # GRN, Issue, Transfer, Adjustment, Return services + action endpoints (/confirm, /reverse, etc.)
            └── wmsStockServices.ts           # Stock balances, movements ledger, reports, settings services
```

### 8.2 Reuse Strategy & Verified Component Caveats

| Existing Shared Component (`newerp/components/`) | How WMS Reuses It | Verified Caveats / Usage Notes |
|---|---|---|
| `RoleGuard` (`shared/RoleGuard.tsx`) | Wraps every `/wms/*` page with its required `Permission` (e.g., `permission="read:warehouses"`). | Default `fallback` text is hardcoded in Arabic (`"ليس لديك صلاحية لعرض هذه الصفحة"`). WMS pages should pass an explicit localized `fallback` using `useTranslations("common")`. |
| `PageHeader` (`shared/PageHeader.tsx`) | Renders page title, localized RTL/LTR breadcrumbs, and permission-gated primary `+ Create` button. | Supports `action={{ label, onClick, permission }}` directly. |
| `DataTable` (`shared/DataTable.tsx`) | Used on every list, balance, movement, and report page (search, sort, pagination, `RowAction[]`, Excel export via `exportFetcher`). | Automatically gates `actions[]` using `can(user.role, action.permission)`. |
| `FormModal` (`shared/FormModal.tsx`) | Used for single-entity master CRUD (`Warehouses`, `Locations`, `Categories`, `Units`, `Suppliers`, simple `Products`). | Supports `SearchableSelect`, `checkbox`, `number`, `textarea`, Zod validation. **Do not** force complex multi-line GRN/Issue/Transfer editors into `FormModal`; use dedicated `/wms/<docs>/[id]/page.tsx` views with `DocumentLinesEditor`. |
| `ListFilters` (`shared/ListFilters.tsx`) | Filter bar above `DataTable` (`warehouse_id`, `status`, `category_id`, `direction`). | Pairs directly with `useListFilters`. Date range inputs can sit cleanly beside `ListFilters` or inside a `PeriodFilter`. |
| `SearchableSelect` (`ui/SearchableSelect.tsx`) | Async/preloaded searchable dropdown for SKUs (`SKU + Name` via `searchText`), warehouses, bins, suppliers, departments, employees. | Supports `allowClear`, custom `searchText`. |
| `ConfirmDialog` (`shared/ConfirmDialog.tsx`) | Confirms destructive/irreversible actions (Confirm GRN, Reverse Document, Delete Draft). | **Verified Caveat:** `ConfirmDialog.tsx:60` has hardcoded `dir="rtl"` and Arabic default strings (`"تأكيد"`, `"إلغاء"`). Always pass explicit localized `confirmLabel` / `cancelLabel` from `next-intl`! |
| `StatusBadge` (`shared/StatusBadge.tsx`) | Displays document status (`draft`, `confirmed`, etc.). | **Verified Caveat:** `StatusBadge.tsx:13-27` currently maps only 10 HR statuses with hardcoded Arabic labels, falling back to `{ label: label || String(status), className: "bg-slate-100 text-slate-600 ..." }` for unknown statuses. Either pass localized `label` + semantic `className` prop for WMS statuses (`dispatched`, `received`, `reversed`, `pending_approval`, `cancelled`), OR append WMS keys additively without changing existing 10 keys. |
| `createCrudService`, `useListPage`, `useListFilters` | Standard data fetching, pagination, search debounce, and error toasting via `notify.handleApiError`. | `notify.handleApiError` already recognizes `403` closed accounting period errors cleanly! |

### 8.3 Styling (`globals.css`) & Localization (`next-intl`) Rules
- **Light UI Surface Mandate (`newerp/app/globals.css`):** Because `globals.css` overrides dark Tailwind utility classes (`.bg-slate-900`, `.text-white`) when `html.light` is active, every WMS card, table, modal, and dashboard banner must use clean light surfaces (`bg-white`, `bg-slate-50`, `border-slate-200`, `text-slate-900`/`text-slate-600`) with `indigo-600` primary actions, `emerald-600` for confirm/inbound, `amber-600` for pending/in-transit, and `rose-600` for reverse/outbound/low-stock alerts.
- **Localization (`newerp/messages/ar.json` & `newerp/messages/en.json`):**
  - Add top-level `"wms"` namespace containing sub-sections (`common`, `dashboard`, `warehouses`, `locations`, `categories`, `units`, `products`, `suppliers`, `stock`, `movements`, `receipts`, `issues`, `transfers`, `adjustments`, `returns`, `reports`, `settings`, `statuses`, `validations`) with 100% key parity between `ar.json` and `en.json`.
  - Add `"wms"` under `sidebar.groups.wms` (`"المخازن والمستودعات"` / `"Warehouses & Inventory"`) and all WMS sidebar item keys under `sidebar.items.wms_*`.
- **Additive Central Frontend File Edits:**
  1. `newerp/lib/permissions.ts` (append WMS permission union keys + `PERMISSIONS` map entries).
  2. `newerp/lib/menu.ts` (append `"wms"` `MenuGroupDef`).
  3. `newerp/components/sidebar/AppSidebar.tsx` (append `wms` icons to `itemIcons` and `wms: false` to `openGroups`).
  4. `newerp/lib/services/index.ts` (re-export `wms/*`).
  5. `newerp/messages/ar.json` & `newerp/messages/en.json` (append `wms` + `sidebar` keys).

---

## 9. Permissions & User Roles Matrix

### 9.1 Mapping Additive Permissions to Existing Five Roles
Consistent with non-destructive rules, **`User.role` ENUM (`SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE`) is NOT modified.** All WMS permissions are appended to `newerp/lib/permissions.ts` and mirrored via `auth.allowedTo(...)` in `erb/src/modules/wms/`:

| Permission Key | Description | `SUPER-ADMIN` | `ADMIN` | `HR` | `ACCOUNTING` | `EMPLOYEE` |
|---|---|---|---|---|---|---|
| `read:warehouses` | View warehouses & storage locations | Yes | Yes | No *(Review)* | Yes | No |
| `manage:warehouses` | Create/edit/deactivate warehouses & locations | Yes | Yes | No | No | No |
| `read:products` | View categories, units, SKU catalog & suppliers | Yes | Yes | No *(Review)* | Yes | No |
| `manage:products` | Create/edit categories, units, products, conversions, suppliers | Yes | Yes | No | No | No |
| `read:stock` | View stock balances & stock movement ledger | Yes | Yes | No *(Review)* | Yes | No |
| `manage:stockReceipts` | Create/edit/confirm Goods Receipts (GRN) | Yes | Yes | No | No *(Review)* | No |
| `manage:stockIssues` | Create/edit/confirm Stock Issues | Yes | Yes | Yes *(Optional — Review)* | No | No |
| `manage:stockTransfers` | Create/dispatch/receive Stock Transfers | Yes | Yes | No | No | No |
| `approve:stockAdjustments` | Approve & confirm physical count adjustments / write-offs | Yes | Yes | No | Yes | No |
| `manage:stockAdjustments` | Create/edit draft physical count adjustments | Yes | Yes | No | No | No |
| `manage:stockReturns` | Create/edit/confirm Purchase & Issue Returns | Yes | Yes | No | No | No |
| `reverse:wmsDocuments` | Reverse confirmed GRNs, Issues, Adjustments, Returns | Yes | Yes | No | Yes | No |
| `read:wmsReports` | View inventory valuation, low-stock & movement reports | Yes | Yes | No | Yes | No |
| `manage:wmsSettings` | Edit WMS costing/approval/GL settings | Yes | Yes *(or SUPER-ADMIN only — Review)* | No | Yes *(GL fields)* | No |

> **Note on Role Granularity:** Because the existing ERP has no `WAREHOUSE_MANAGER` or `STOREKEEPER` role yet, `ADMIN` acts as operational warehouse manager and `ACCOUNTING` receives full read visibility plus financial adjustment approval, reversal governance, and WMS valuation reporting. If a dedicated storekeeper role is later desired without breaking existing users, see **Section 12** (*Business Decisions Required*).

---

## 10. Detailed Step-by-Step Business Workflows

### Workflow 1: Creating a Warehouse
1. **User Action:** User navigates to `/wms/warehouses`, clicks **+ Add Warehouse**, fills `code`, `name`, `warehouse_type`, optional `company_id`, `work_location_id`, `manager_employee_id`, `allow_negative_stock`, submits.
2. **Validation:** Joi checks required `code` (unique alphanumeric, max 30) and `name`; verifies FK targets (`company_id`, `work_location_id`, `manager_employee_id`) exist and are not deleted.
3. **Database Operations:** Inside transaction: creates `wms_warehouses` row; automatically creates one default `wms_locations` row (`code: "MAIN"`, `name: "الموقع الرئيسي / Default Location"`, `location_type: "storage"`, `is_default: true`).
4. **Stock & Accounting Impact:** None.
5. **Audit Log:** `auditFromRequest(req, { action: "CREATE", entityType: "WmsWarehouse", entityId: warehouse.id, newValues })`.
6. **Permissions:** `manage:warehouses` (`SUPER-ADMIN`, `ADMIN`).
7. **Failure Handling:** Duplicate `code` throws Sequelize `SequelizeUniqueConstraintError` -> `globalErrorHandler` maps to `400` / clean message; transaction rolls back so no orphan warehouse without default bin is left.

### Workflow 2: Creating a Storage Location / Bin
1. **User Action:** Inside `/wms/warehouses/[id]`, clicks **+ Add Location**, enters `code` (e.g., `Z1-A01-B02`), `name`, `location_type`, optional `parent_location_id`, `is_default`, `is_pickable`.
2. **Validation:** Joi validates fields; service verifies `warehouse_id` exists and `parent_location_id` (if provided) belongs to the **same** `warehouse_id`.
3. **Database Operations:** Inside transaction: if `is_default: true`, sets `is_default = false` on any prior default location in that warehouse, then creates the `wms_locations` row.
4. **Stock & Accounting Impact:** None (unless `is_pickable: false` / `quarantine`, which future issue UIs filter out).
5. **Audit Log:** `CREATE` on `WmsLocation`.
6. **Permissions:** `manage:warehouses`.
7. **Failure Handling:** Duplicate `(warehouse_id, code)` returns `400`; cross-warehouse parent throws `400 AppError`.

### Workflow 3: Creating a Product (SKU)
1. **User Action:** On `/wms/products`, fills `sku`, optional `barcode`, `name`, `category_id`, `base_unit_id`, `product_type`, `costing_method`, `standard_cost`, `reorder_point`, `reorder_qty`.
2. **Validation:** Joi checks unique `sku`, unique non-null `barcode`, valid `category_id` and `base_unit_id`, non-negative costs and reorder thresholds.
3. **Database Operations:** Inserts row into `wms_products` (`is_active: true`, `is_deleted: false`). Optionally creates alternate UoM conversion rows in `/wms/products/[id]`.
4. **Stock & Accounting Impact:** None until initial GRN or Opening Balance Adjustment is confirmed.
5. **Audit Log:** `CREATE` on `WmsProduct`.
6. **Permissions:** `manage:products`.
7. **Failure Handling:** Duplicate SKU or barcode rolls back with `400`.

### Workflow 4: Receiving Goods (Draft GRN)
1. **User Action:** On `/wms/receipts/new` (or modal -> redirect to `/wms/receipts/[id]`), selects `warehouse_id`, `supplier_id`, `receipt_date`, `accounting_mode` (`grni` or `ap`), `supplier_invoice_number`, and line items (`product_id`, optional `location_id` defaulting to warehouse default bin, `input_unit_id`, `input_qty`, `unit_cost`).
2. **Validation:** At least 1 line; `input_qty > 0`, `unit_cost >= 0`; all `products` active & `track_inventory = true` (or flagged appropriately); resolves `conversion_factor` from `WmsUnitConversionService` and computes `base_qty` and `line_total`.
3. **Database Operations:** Generates sequential `grn_number` (e.g., `GRN-2026-00001`), saves `wms_goods_receipts` (`status: 'draft'`) + `wms_goods_receipt_items`. Increments `wms_stock_balances.incoming_qty` *(optional if draft incoming visibility is enabled; or kept strictly on confirmed-PO Phase 2)*.
4. **Stock & Accounting Impact:** **None on `on_hand_qty` or GL.**
5. **Audit Log:** `CREATE` on `WmsGoodsReceipt`.
6. **Permissions:** `manage:stockReceipts`.
7. **Failure Handling:** Missing UoM conversion or inactive warehouse/product aborts with `400`.

### Workflow 5: Confirming a Goods Receipt (GRN Confirm)
1. **User Action:** User reviews Draft GRN in `/wms/receipts/[id]` and clicks **Confirm Receipt**.
2. **Validation:** `status === 'draft'`, `items.length >= 1`, `await assertPeriodOpenForDate(grn.receipt_date)`.
3. **Database Operations (Single Sequelize Transaction):**
   - Lock `wms_goods_receipts` row (`FOR UPDATE`). Re-verify `status === 'draft'`.
   - Sort `(warehouse_id, location_id, product_id)` tuples; `INSERT ... ON CONFLICT DO NOTHING` missing `wms_stock_balances`; `SELECT ... FOR UPDATE`.
   - For each line:
     - Recompute `avg_unit_cost` via WAC (`(oldWhQty * oldAvg + base_qty * unit_cost_per_base) / (oldWhQty + base_qty)`).
     - Increment `balance.on_hand_qty += base_qty`, update `avg_unit_cost` & `total_value`.
     - Append immutable `wms_stock_movements` (`movement_type: 'grn_receipt'`, `direction: 'in'`, unique `idempotency_key: "wms_grn:${grn.id}:${line.id}:confirm"`).
     - Update `wms_products.last_purchase_cost`.
   - Call `WmsAccountingService.postGrnEntry(grn, lines, transaction)` -> `AccountingPostingEngine.post(...)` -> save `grn.journal_entry_id`.
   - Set `grn.status = 'confirmed'`, `confirmed_by`, `confirmed_at`.
4. **Stock Impact:** `on_hand_qty` increases; WAC recalculates.
5. **Accounting Impact:** Dr `1301` Inventory Asset / Cr `2102` GRNI (or `2101` Supplier AP).
6. **Audit Log:** `APPROVE` on `WmsGoodsReceipt` with `wms_action: "CONFIRM"`, `journal_entry_id`.
7. **Permissions:** `manage:stockReceipts`.
8. **Failure Handling:** Closed period (`403`), missing GL account, or DB error rolls back stock movements, balance changes, and status atomically.

### Workflow 6: Issuing Stock
1. **User Action:** User creates Stock Issue (`warehouse_id`, `issue_purpose`, optional `department_id` / `employee_id`, `issue_date`, lines with `product_id`, `location_id`, `input_unit_id`, `input_qty`), optionally clicks **Approve** (if `require_issue_approval` is enabled), then clicks **Confirm Issue**.
2. **Validation:** Required purpose target (`department_id` if `'department'`, `employee_id` if `'employee'`); `base_qty > 0`; `assertPeriodOpenForDate(issue.issue_date)`.
3. **Database Operations (Single Transaction on Confirm):**
   - Lock issue header + sorted balance rows (`FOR UPDATE`).
   - Verify sufficient stock (`on_hand_qty - reserved_by_others >= base_qty` unless negative stock allowed).
   - Snapshot current `unit_cost = balance.avg_unit_cost` onto `wms_stock_issue_items.unit_cost` and `line_total`.
   - Decrement `balance.on_hand_qty -= base_qty`, update `total_value`.
   - Append `wms_stock_movements` (`movement_type: 'issue'`, `direction: 'out'`, `idempotency_key: "wms_issue:${issue.id}:${line.id}:confirm"`).
   - Post GL via `AccountingPostingEngine.post(...)`; store `issue.journal_entry_id`, `status = 'confirmed'`.
4. **Stock Impact:** `on_hand_qty` decreases; `avg_unit_cost` unchanged.
5. **Accounting Impact:** Dr `54001` COGS / Issue Expense (`department_id`, `employee_id` tagged on `JournalLine`) / Cr `1301` Inventory Asset.
6. **Audit Log:** `CREATE` (draft), `APPROVE` (approve/confirm).
7. **Permissions:** `manage:stockIssues`.
8. **Failure Handling:** Insufficient stock throws `422 AppError` naming exact product SKU & available quantity, rolling back the entire multi-line issue.

### Workflow 7: Transferring Stock Between Warehouses
1. **User Action:** User creates Transfer (`from_warehouse_id`, `to_warehouse_id`, `transfer_date`, lines with `product_id`, `from_location_id`, `to_location_id`, `input_qty`).
   - *Two-step mode (default):* Clicks **Dispatch** at source warehouse -> Status `'dispatched'` -> Destination manager inspects & clicks **Receive** -> Status `'received'`. *(Or single-step atomic transfer if `is_two_step = false`.)*
2. **Validation:** Source & destination locations differ; `assertPeriodOpenForDate(transfer.transfer_date)`; sufficient source `on_hand_qty`.
3. **Database Operations:**
   - **On Dispatch:** Lock transfer + source balances (`FOR UPDATE`); verify stock; decrement source `on_hand_qty -= base_qty`; increment destination `incoming_qty += base_qty`; append `transfer_out` movement at `source avg_unit_cost`; if GL transit enabled, Dr `1302` Goods In Transit / Cr `1301` Inventory Asset; set `status = 'dispatched'`.
   - **On Receive:** Lock transfer + destination balances (`FOR UPDATE`); decrement destination `incoming_qty -= dispatched_base_qty`; increment destination `on_hand_qty += received_base_qty`; update destination WAC using `dispatched unit_cost`; append `transfer_in` movement; if GL transit enabled, Dr `1301` / Cr `1302`; set `status = 'received'`.
4. **Stock & Accounting Impact:** Source decreases on dispatch; destination increases on receive; zero net P&L impact.
5. **Audit Log:** `CREATE`, `APPROVE` (`wms_action: "DISPATCH"` / `"RECEIVE"`), `REJECT` (`"CANCEL"`).
6. **Permissions:** `manage:stockTransfers`.
7. **Failure Handling:** Cannot cancel a transfer after `'received'`; cancelling while `'dispatched'` restores source stock via compensating `transfer_cancel` `'in'` movement, decrements `incoming_qty`, and reverses `dispatch_journal_entry_id`.

### Workflow 8: Adjusting Stock After a Physical Count
1. **User Action:** User creates Adjustment (`warehouse_id`, `adjustment_date`, `reason_code`: `'cycle_count' | 'damage' | 'shrinkage' | 'opening_balance'`), selects products/bins, enters `counted_base_qty` (UI auto-fetches current `system_base_qty` preview). Submits for approval -> Approver clicks **Approve & Confirm**.
2. **Validation:** `counted_base_qty >= 0`; `assertPeriodOpenForDate(adjustment_date)`; lines with zero variance can be skipped or blocked cleanly; approver must hold `approve:stockAdjustments`.
3. **Database Operations (Single Transaction on Confirm):**
   - **Crucial Recompute:** Inside `FOR UPDATE` balance lock, recompute `system_base_qty = balance.on_hand_qty` and `variance_base_qty = counted_base_qty - system_base_qty` at confirmation time (handles stock movements occurring between draft count and approval!).
   - Append `'adjustment_in'` (if `variance > 0`) or `'adjustment_out'` (if `variance < 0`) in `wms_stock_movements`; update balance.
   - Post GL via `AccountingPostingEngine.post(...)` (separate Dr/Cr handling for negative loss `54002`, positive gain `42001`, or opening balance `3201`).
4. **Audit Log:** `CREATE`, `APPROVE`.
5. **Permissions:** `manage:stockAdjustments` (draft/submit) + `approve:stockAdjustments` (confirm).
6. **Failure Handling:** Closed period or concurrent count conflict rolls back safely.

### Workflow 9: Returning Goods (Purchase Return & Issue Return)
1. **User Action:** On `/wms/returns/new`, user chooses `return_type` (`'purchase_return'` or `'issue_return'`), selects optional source document (GRN or Issue), lines, quantities, and mandatory `reason`, then clicks **Confirm Return**.
2. **Validation:**
   - If linked to a source GRN/Issue line: validate `sourceLine.returned_base_qty + returnBaseQty <= sourceLine.base_qty` (prevents over-returning!).
   - `assertPeriodOpenForDate(returnDoc.return_date)`.
3. **Database Operations (Single Transaction):**
   - Lock return doc + source doc lines (if linked) + sorted `wms_stock_balances` (`FOR UPDATE`).
   - **Purchase Return (`'out'`):** Verify sufficient on-hand stock; reduce balance; update `grn_item.returned_base_qty += base_qty`; append `purchase_return` movement; post GL (Dr `2102`/`2101`, Cr `1301`, plus price variance to `54002`/`42001` if WAC != GRN unit cost).
   - **Issue Return (`'in'`):** Increase balance & blend WAC using source issue `unit_cost`; update `issue_item.returned_base_qty += base_qty`; append `issue_return` movement; post GL (Dr `1301`, Cr `54001`).
4. **Audit Log:** `CREATE`, `APPROVE`.
5. **Permissions:** `manage:stockReturns`.
6. **Failure Handling:** Over-return or insufficient warehouse stock for purchase return rolls back with `422 AppError`.

### Workflow 10: Reversing a Confirmed Transaction
1. **User Action:** Authorized user opens a confirmed GRN, Issue, Adjustment, or Return and clicks **Reverse Transaction**, entering a mandatory `reversal_reason`.
2. **Validation:**
   - Document must be in `'confirmed'` state (returns error if `'draft'` or already `'reversed'`).
   - **Dual Period Guard:** Call `await assertPeriodOpenForDate(doc.postingDate)` **AND** `await assertPeriodOpenForDate(new Date())`.
   - If reversing GRN: verify `returned_base_qty === 0` across all items and current warehouse stock covers reversal (unless negative stock enabled).
3. **Database Operations (Single Transaction):**
   - Lock document (`FOR UPDATE`) and target balances (`FOR UPDATE`).
   - For each original `wms_stock_movements` row (`reference_type, reference_id`): insert an exact opposite-direction movement (`reversal_of_movement_id = orig.id`, `idempotency_key = "...:reverse"`) and recalculate balance & WAC consistently.
   - If `doc.journal_entry_id` exists: call `await AccountingPostingEngine.reverse(referenceType, doc.id, reason, userId, transaction)` and save `reversal_journal_entry_id`.
   - Set `doc.status = 'reversed'`, `reversed_by`, `reversed_at`, `reversal_reason`.
4. **Audit Log:** `REJECT` (or `UPDATE`) with `oldValues: { status: "confirmed" }`, `newValues: { status: "reversed", reversal_reason, reversal_journal_entry_id }`.
5. **Permissions:** `reverse:wmsDocuments` (`SUPER-ADMIN`, `ADMIN`, `ACCOUNTING`).
6. **Failure Handling:** Closed historical or current period (`403`), dependent returns present (`422`), or insufficient stock (`422`) aborts cleanly.

### Workflow 11: Posting Accounting Entries (Centralized `WmsAccountingService`)
1. **Trigger:** Invoked internally inside confirmation/dispatch/receive/reversal transactions (plus optional retry endpoint `POST /api/v1/wms/documents/:type/:id/post-gl` only if GL posting was disabled/deferred).
2. **Execution Steps:**
   - Check `wms_settings.auto_post_gl`; if `false`, return `null` cleanly (stock-only mode).
   - Ensure required WMS GL accounts exist via `ensureWmsGlAccounts(transaction)` (cached or fast upsert).
   - Resolve GL accounts respecting Category override -> Warehouse/Supplier override -> `wms_settings` default account codes -> `Account` IDs.
   - Construct `PostingDocumentInput` with lines aggregated cleanly, verify `SUM(debit) === SUM(credit)` rounded to 2 decimals (`accounting_round`), and invoke `AccountingPostingEngine.post(doc, transaction)`.
3. **Failure Handling:** Any imbalance, non-posting GL account, or closed `AccountingPeriod` throws `AppError` and rolls back the **entire** WMS transaction so stock and GL **never diverge**.

---

## 11. Phased Development Roadmap & Dependency Graph

### 11.1 Task Breakdown (`WMS-00` -> `WMS-12`)

> **Parallelization Note:**  
> - **Sequential Spine:** `WMS-00` -> `WMS-01` -> `WMS-02` -> `WMS-03` -> `WMS-04` -> `WMS-05` -> `WMS-06`.  
> - **Parallel Tracks (after `WMS-06`):** `WMS-07` (Issues), `WMS-08` (Transfers), and `WMS-09` (Adjustments) can be implemented in parallel once `WMS-06` confirms real inventory receipts. Reversal flows are built inside each document task (`WMS-06`–`WMS-10`) using the shared `WmsAccountingService` + `WmsLedgerService` helpers from `WMS-04`.  
> - **Sequential Follow-Up:** `WMS-10` (Returns) depends on `WMS-06` & `WMS-07`; `WMS-11` (WMS Dashboard & Reports) aggregates `WMS-06`–`WMS-10`; `WMS-12` closes with End-to-End Reconciliation, RBAC & Production Build Verification.

---

#### `WMS-00`: Foundation — Permissions, Schema DDL, Settings & GL Accounts Seeding
- **Objective:** Establish the non-destructive DB schema bootstrapper, GL account seeding service, operational `wms_settings`, frontend permissions/navigation skeleton, and i18n namespaces.
- **Dependencies:** None.
- **Files to Create:**
  - `erb/database/Models/wms/wmsSettings.model.ts`, `erb/database/Models/wms/index.ts`
  - `erb/database/wmsSchema.ts`, `erb/database/scripts/setup-wms-schema.ts`, `erb/database/scripts/setup-wms-gl-accounts.ts`
  - `erb/src/service/accounting/wmsGlAccounts.service.ts`
  - `erb/src/modules/wms/wms.routes.ts`, `erb/src/modules/wms/settings/*`
  - `newerp/lib/services/wms/wmsTypes.ts`, `newerp/lib/services/wms/wmsStockServices.ts`
  - `newerp/app/[locale]/(main)/wms/settings/page.tsx`
- **Existing Files (Additive Edits):**
  - `erb/database/db.connection.ts` (call `ensureWmsSchema`), `erb/database/Models/relations.ts` (`registerWmsRelations`), `erb/src/modules/bootstrap.ts` (`app.use("/api/v1/wms", wmsRouter)`).
  - `newerp/lib/permissions.ts`, `newerp/lib/menu.ts`, `newerp/components/sidebar/AppSidebar.tsx`, `newerp/lib/services/index.ts`, `newerp/messages/{ar,en}.json`.
- **DB / Backend / Frontend Work:** Create `wms_settings` table & all core DDL (or phased table DDL); seed GL codes `1301`, `1302`, `2101`, `2102`, `3201`, `42001`, `54001`, `54002` with `is_posting: true`; expose `GET/PATCH /api/v1/wms/settings`; build `/wms/settings` page wrapped in `RoleGuard`.
- **Tests:** Verify `ensureWmsSchema()` idempotency on repeat boots; verify GL accounts seeded cleanly without touching `SYSTEM_ACCOUNTS`; verify existing ERP health & routes unbroken.
- **Acceptance Criteria:** App boots cleanly, `wms_settings` returns defaults, sidebar shows WMS group only for permitted roles, zero regression on existing `/api/v1/*` routes.
- **Risks:** Sidebar group state (`openGroups` in `AppSidebar.tsx`) missing `wms` key; i18n missing keys causing Next-Intl runtime warning.

#### `WMS-01`: Warehouses & Storage Locations / Bins
- **Objective:** Implement warehouse CRUD + nested storage locations/bins with auto-created default bin per warehouse.
- **Dependencies:** `WMS-00`.
- **Files to Create:**
  - `erb/database/Models/wms/wmsWarehouse.model.ts`, `wmsLocation.model.ts`
  - `erb/src/modules/wms/warehouses/*`, `erb/src/modules/wms/locations/*`
  - `newerp/lib/services/wms/wmsMasterServices.ts` (warehouses + locations)
  - `newerp/app/[locale]/(main)/wms/warehouses/page.tsx`, `[id]/page.tsx`
- **Existing Files (Additive Edits):** `erb/database/Models/wms/index.ts`, `erb/src/modules/wms/wms.routes.ts`.
- **Tests:** Create warehouse -> verify default `"MAIN"` location auto-created; enforce single `is_default` per warehouse; test duplicate code error `400`; test `auditFromRequest` logs.
- **Acceptance Criteria:** Warehouses & bins CRUD works in UI & API; soft-delete blocks deletion if stock/documents exist later.
- **Risks:** Alias collision on `Company` / `WorkLocation` / `Employee` in `relations.ts`.

#### `WMS-02`: Product Categories, Units of Measurement & UoM Conversions
- **Objective:** Implement category hierarchy (with optional GL overrides), units (`wms_units`), conversion matrix (`wms_unit_conversions`), and `WmsUnitConversionService`.
- **Dependencies:** `WMS-00`. *(Can run in parallel with `WMS-01`!)*
- **Files to Create:**
  - `erb/database/Models/wms/wmsProductCategory.model.ts`, `wmsUnit.model.ts`, `wmsUnitConversion.model.ts`
  - `erb/src/modules/wms/categories/*`, `erb/src/modules/wms/units/*`
  - `erb/src/services/wms/wmsUnitConversion.service.ts`
  - `newerp/app/[locale]/(main)/wms/categories/page.tsx`, `units/page.tsx`
- **Tests:** Verify global & product-specific UoM lookup fallback, cycle/same-unit prevention, category non-posting GL rejection (must require `Account.is_posting === true`).
- **Acceptance Criteria:** Categories & units managed via `DataTable` + `FormModal`; conversion math returns exact `DECIMAL(18,6)` factor.
- **Risks:** `from_unit === to_unit` or `conversion_factor <= 0` if Joi omits `.positive()`.

#### `WMS-03`: Products (SKU Catalog) & Suppliers Master
- **Objective:** Implement SKU catalog (`wms_products`) and vendor registry (`wms_suppliers`).
- **Dependencies:** `WMS-02`.
- **Files to Create:**
  - `erb/database/Models/wms/wmsProduct.model.ts`, `wmsSupplier.model.ts`
  - `erb/src/modules/wms/products/*`, `erb/src/modules/wms/suppliers/*`
  - `newerp/app/[locale]/(main)/wms/products/page.tsx`, `products/[id]/page.tsx`, `suppliers/page.tsx`
- **Tests:** Unique SKU & partial-unique barcode tests; UoM conversion attachment on product detail page; `ApiFeatures` clean search on `["sku", "barcode", "name"]`.
- **Acceptance Criteria:** Full CRUD, Excel export, product-level UoM conversion CRUD, and searchable supplier selector ready.
- **Risks:** Duplicate null/empty barcodes violating uniqueness unless normalized to `NULL` when blank.

#### `WMS-04`: Core Inventory Ledger, Stock Balances, Costing & Document Number Engines
- **Objective:** Implement the foundational transactional services (`WmsLedgerService`, `WmsCostingService`, `WmsAccountingService`, `WmsDocumentNumberService`) and read-only Stock/Movements API + UI views.
- **Dependencies:** `WMS-01`, `WMS-03`.
- **Files to Create:**
  - `erb/database/Models/wms/wmsStockBalance.model.ts`, `wmsStockMovement.model.ts`, `wmsCostLayer.model.ts`
  - `erb/src/services/wms/wmsLedger.service.ts`, `wmsCosting.service.ts`, `wmsDocumentNumber.service.ts`, `wmsAccounting.service.ts`
  - `erb/src/modules/wms/stock/*` (`GET /balances`, `GET /movements` — read-only!)
  - `newerp/app/[locale]/(main)/wms/stock/page.tsx`, `movements/page.tsx`
- **Tests (Unit & Concurrency):**
  - Sorted `FOR UPDATE` locking under simulated concurrent transactions.
  - WAC precision tests, negative stock rejection tests, duplicate `idempotency_key` rejection, closed-period `403` rejection, and `ReversalEngineService` dual-period check (`assertPeriodOpenForDate` on both original & today dates).
- **Acceptance Criteria:** Ledger reconciles `SUM(signed_qty_base) === on_hand_qty`; zero public write endpoints exist on `/stock` or `/movements`.
- **Risks:** Deadlocks if lock ordering is not strictly canonical `(warehouse_id, location_id, product_id)`; floating-point rounding drift in WAC if `DECIMAL` strings aren't rounded carefully.

#### `WMS-05`: Reusable Frontend Document Workspace Components (`components/wms/`)
- **Objective:** Build shared WMS document-editing components (`DocumentLinesEditor`, `DocumentActionBar`, `JournalEntryLinkBadge`) adhering to light UI & RTL/LTR conventions.
- **Dependencies:** `WMS-00`, `WMS-03`. *(Can run in parallel with `WMS-04` frontend work!)*
- **Files to Create:**
  - `newerp/components/wms/DocumentLinesEditor.tsx`, `DocumentActionBar.tsx`, `JournalEntryLinkBadge.tsx`
  - `newerp/lib/services/wms/wmsDocumentServices.ts`
- **Acceptance Criteria:** Reusable line grid handles product `SearchableSelect`, dynamic unit list (`base_unit` + configured conversions), location select, quantity/cost totals, draft-only editing vs read-only confirmed view.
- **Risks:** Exceeding `ConfirmDialog`'s hardcoded `dir="rtl"` without passing localized button labels.

#### `WMS-06`: Goods Receipt Notes (GRN) Module
- **Objective:** End-to-end GRN lifecycle (`Draft -> Confirm -> Reverse`), updating stock IN, WAC, and posting `1301 Inventory` vs `2102 GRNI` / `2101 AP`.
- **Dependencies:** `WMS-04`, `WMS-05`.
- **Files to Create:**
  - `erb/database/Models/wms/wmsGoodsReceipt.model.ts`, `wmsGoodsReceiptItem.model.ts`
  - `erb/src/modules/wms/goodsReceipts/*`
  - `newerp/app/[locale]/(main)/wms/receipts/page.tsx`, `[id]/page.tsx`
- **Tests:** Draft save/edit/delete; Confirm updates stock + WAC + creates `wms_stock_movements` + creates `JournalEntry`; Reverse restores stock & posts reversal JE; cannot confirm twice (`409`); cannot reverse in closed period (`403`).
- **Acceptance Criteria:** Full GRN workflow verifiable end-to-end in UI and Journal Entries page (`/journalEntries`).
- **Risks:** Reversing a GRN after partial issue caused remaining stock to dip below receipt qty (must return clear `422` message).

#### `WMS-07`: Stock Issues Module *(Parallelizable after `WMS-06`)*
- **Objective:** Outbound stock issuance (`department`, `employee`, `project`, `sales`, `scrap`) with optional approval, negative-stock guard, WAC snapshot, and GL expense posting (`54001` vs `1301`).
- **Dependencies:** `WMS-04`, `WMS-05` (recommend testing after `WMS-06` seeds real stock).
- **Files to Create:**
  - `erb/database/Models/wms/wmsStockIssue.model.ts`, `wmsStockIssueItem.model.ts`
  - `erb/src/modules/wms/stockIssues/*`
  - `newerp/app/[locale]/(main)/wms/issues/page.tsx`, `[id]/page.tsx`
- **Tests:** Insufficient stock blocked with `422`; multi-line atomicity (line 2 fail rolls back line 1); `department_id` & `employee_id` propagated to `JournalLine`; reversal restores qty & cancels JE.
- **Acceptance Criteria:** Stock issues reduce balance accurately and create balanced COGS/Expense GL postings.

#### `WMS-08`: Inter-Warehouse Transfers Module *(Parallelizable after `WMS-06`)*
- **Objective:** Warehouse-to-warehouse and bin-to-bin transfers supporting configurable two-step (`dispatched -> received`) and cancel-while-dispatched workflows, updating `incoming_qty` and optional `1302 Goods In Transit`.
- **Dependencies:** `WMS-04`, `WMS-05`.
- **Files to Create:**
  - `erb/database/Models/wms/wmsStockTransfer.model.ts`, `wmsStockTransferItem.model.ts`
  - `erb/src/modules/wms/stockTransfers/*`
  - `newerp/app/[locale]/(main)/wms/transfers/page.tsx`, `[id]/page.tsx`
- **Tests:** Same-warehouse same-bin blocked; dispatch moves `on_hand -> incoming_qty`; receive clears `incoming_qty` and updates destination WAC; cancel while dispatched reverses transit GL and restores source stock.

#### `WMS-09`: Stock Adjustments & Physical Count Reconciliation *(Parallelizable after `WMS-06`)*
- **Objective:** Opening balances, physical count variances, damage/shrinkage write-offs with draft -> submit -> approve & confirm (`approve:stockAdjustments`) -> reverse lifecycle.
- **Dependencies:** `WMS-04`, `WMS-05`.
- **Files to Create:**
  - `erb/database/Models/wms/wmsStockAdjustment.model.ts`, `wmsStockAdjustmentItem.model.ts`
  - `erb/src/modules/wms/stockAdjustments/*`
  - `newerp/app/[locale]/(main)/wms/adjustments/page.tsx`, `[id]/page.tsx`
- **Tests:** Dynamic variance recomputation at confirmation time; distinct GL postings for `'opening_balance'` (`3201`), gain (`42001`), and loss (`54002`); non-approver role blocked `403`.

#### `WMS-10`: Purchase Returns & Issue Returns Module
- **Objective:** Unified returns engine supporting vendor returns (linked to GRN or unlinked) and internal issue returns (linked to Issue or unlinked), enforcing `returned_base_qty <= original base_qty`.
- **Dependencies:** `WMS-06`, `WMS-07`.
- **Files to Create:**
  - `erb/database/Models/wms/wmsStockReturn.model.ts`, `wmsStockReturnItem.model.ts`
  - `erb/src/modules/wms/stockReturns/*`
  - `newerp/app/[locale]/(main)/wms/returns/page.tsx`, `[id]/page.tsx`
- **Tests:** Over-return prevented; purchase return blocks subsequent GRN reversal (`returned_base_qty > 0`); price-variance GL balancing works cleanly when GRN cost != current WAC.

#### `WMS-11`: WMS Reports & Executive Dashboard
- **Objective:** Build `/wms` KPI Dashboard (`WmsKpiCards`, Recharts valuation by warehouse/category, low-stock table, recent movements) and `/wms/reports` (Stock Valuation, Low-Stock Reorder, Movement Summary, Variance Summary) with Excel export.
- **Dependencies:** `WMS-06`, `WMS-07`, `WMS-08`, `WMS-09`, `WMS-10`.
- **Files to Create:**
  - `erb/src/modules/wms/reports/*`
  - `newerp/components/wms/WmsKpiCards.tsx`
  - `newerp/app/[locale]/(main)/wms/page.tsx`, `reports/page.tsx`
- **Tests:** Verify valuation report `SUM(total_value)` ties exactly to GL balance on Account `1301`; verify charts wrap in explicit pixel/min-height containers to avoid Recharts `width(-1)/height(-1)` warnings!

#### `WMS-12`: End-to-End Regression, Concurrency & Build Verification
- **Objective:** Full integration test suite covering ledger reconciliation invariant, GL tie-out across all transaction types & reversals, RBAC matrix checks, Next.js TypeScript/production build (`npm run build`), and existing ERP HR/Payroll regression verification.
- **Dependencies:** `WMS-00` through `WMS-11`.
- **Acceptance Criteria:** Zero build errors in `erb` and `newerp`; 100% ledger-to-balance & subledger-to-GL reconciliation on test scenarios; zero existing HR/Payroll/Attendance tests broken.

### 11.2 Complete Task Dependency Graph

```mermaid
flowchart TD
    W00["WMS-00: Foundation (DDL, Settings, GL Seed, Routes, Permissions, i18n)"]
    W01["WMS-01: Warehouses & Locations"]
    W02["WMS-02: Categories, Units & Conversions"]
    W03["WMS-03: Products (SKUs) & Suppliers"]
    W04["WMS-04: Inventory Ledger, Balances, WAC & Accounting Services"]
    W05["WMS-05: Shared Frontend Document Components"]
    W06["WMS-06: Goods Receipt Notes (GRN)"]
    W07["WMS-07: Stock Issues"]
    W08["WMS-08: Inter-Warehouse Transfers"]
    W09["WMS-09: Stock Adjustments & Physical Counts"]
    W10["WMS-10: Purchase & Issue Returns"]
    W11["WMS-11: WMS Dashboard & Reports"]
    W12["WMS-12: E2E Reconciliation, RBAC & Build Verification"]

    W00 --> W01
    W00 --> W02
    W02 --> W03
    W01 --> W04
    W03 --> W04
    W00 --> W05
    W03 --> W05
    W04 --> W06
    W05 --> W06
    W06 --> W07
    W06 --> W08
    W06 --> W09
    W06 --> W10
    W07 --> W10
    W07 --> W11
    W08 --> W11
    W09 --> W11
    W10 --> W11
    W11 --> W12
```

---

## 12. Business Decisions Required

> **Important:** None of the items below block starting `WMS-00` through `WMS-03`, because the architecture uses configurable flags in `wms_settings` and flexible schemas. However, business stakeholders **must confirm or override the recommended defaults** before confirming production accounting entries (`WMS-04+`).

| # | Decision Question | Options | Recommended Default | Impact of Choosing Differently |
|---|---|---|---|---|
| 1 | **Inventory Costing Method:** FIFO vs. Weighted Average Cost (WAC)? | `weighted_average` vs. `fifo` | **`weighted_average`** | Choosing **FIFO** requires activating `wms_cost_layers` + `wms_cost_consumptions` lot-splitting logic in `WMS-04` and layer-restoration rules on reversals/returns, increasing `WMS-04`–`WMS-10` implementation effort by ~2x. Switching *after* live transactions requires a cutover revaluation migration. |
| 2 | **Is Negative Stock Allowed?** | Strictly disallowed (`false`) vs. Allowed (`true` globally or per-warehouse) | **`false` (Disallowed)** | Allowing negative stock breaks strict GAAP/FIFO valuation, forces placeholder cost estimates on issues prior to receipts, and creates rounding variances once late GRNs arrive. |
| 3 | **Can One Company Own Multiple Warehouses?** | Single warehouse vs. Multiple warehouses per `Company` | **Multiple warehouses (`1:N` `companies -> wms_warehouses`)** | If strictly 1 warehouse per company, `wms_warehouses` UI simplifies, though keeping `wms_warehouses` multi-capable already costs nothing and supports expansion. |
| 4 | **Can Warehouses Serve Multiple Branches / Work Locations?** | Warehouse locked to 1 `WorkLocation` vs. Central/hub warehouses serving multiple departments/`WorkLocation`s | **Multi-branch / optional link (`work_location_id` nullable on `wms_warehouses`)** | Enforcing strict 1:1 warehouse-to-branch segregation requires adding branch-level permission scoping middleware beyond the 5 global roles. |
| 5 | **Is Separate Approval Required for Stock Issues?** | Direct confirm (`false`) vs. Two-step `draft -> approved -> confirmed` (`true`) | **`false` in MVP** *(configurable toggle `require_issue_approval` in `wms_settings`)* | Enabling `true` splits requisition/draft creation (`HR`/`ADMIN`) from physical storekeeper release/confirmation, requiring clear ownership of both `manage:stockIssues` and approval actions. |
| 6 | **Do Inter-Warehouse Transfers Require Two-Step Dispatch & Receipt Confirmation?** | Single-step instant move vs. Two-step (`Dispatched` -> `In Transit` -> `Received`) | **Two-step (`two_step_transfer = true`)** | Single-step (`false`) skips `incoming_qty` tracking and `1302 Goods In Transit` GL postings, making physical loss during multi-day transit harder to audit. |
| 7 | **Are Suppliers & Purchase Orders Required in MVP?** | Suppliers CRUD + GRN only vs. Full Purchase Orders (PO) + Approval + 3-Way Match | **Suppliers CRUD + GRN in MVP; full POs in Phase 2** | Including full POs in MVP adds `wms_purchase_orders`, PO partial-receiving status tracking, and PO-to-GRN variance tolerance rules, delaying initial warehouse rollout. |
| 8 | **Is Stock Reservation Required in MVP?** | Soft reservation column `reserved_qty` tracked on approval vs. No reservations (`available = on_hand`) | **Schema includes `reserved_qty` (`0` default); active reservation logic deferred unless `require_issue_approval = true`** | Active hard reservations require explicit Reserve/Unreserve endpoints and deadlock-free handling when partial stock expires or drafts stale out. |
| 9 | **Can Products Have Multiple Units of Measurement (UoM)?** | Single base UoM only vs. Base UoM + Alternate Purchase/Issue UoMs via `wms_unit_conversions` | **Supported (`Base UoM` mandatory + optional `wms_unit_conversions`)** | Restricting to a single unit forces operators to mentally convert cartons to pieces manually during receiving, causing human-entry valuation errors. |
| 10 | **Is Barcode Scanning Required in MVP?** | Store optional `barcode` field + keyboard-wedge scanner input vs. Dedicated camera/label-printing suite | **Store `barcode` + instant search in `SearchableSelect`; defer label printing / camera kiosk to Phase 2** | Most USB/Bluetooth barcode scanners act as keyboard input and already work inside search boxes without extra software; camera/PDF barcode printing adds external libraries. |
| 11 | **Accounting GRN Offset Mode & Role Expansion** | Credit `2102 GRNI` vs. Direct `2101 Supplier AP`; also clarify whether `HR` gets `manage:stockIssues` & whether a `STOREKEEPER` role is needed later. | **`grni` (`2102`)** until Vendor Bills/AP module exists; keep existing 5 roles in MVP | Direct `2101 AP` assumes GRN acts immediately as an unpaid vendor bill; adding a 6th `User.role` enum (`STOREKEEPER`) later requires coordinated DB enum `ALTER TYPE` + frontend role type updates. |

---

## 13. Final Verification & Master Documentation Audit

### 13.1 Verified Discrepancies & Subtle Realities Found in Source vs. `PROJECT_MASTER_DOCUMENTATION.md`

During direct inspection of source code before authoring this blueprint, the following discrepancies, subtleties, and constraints were verified and directly incorporated into the WMS design:

1. **`ReversalEngineService` Date & Period Check Gap (`erb/src/services/posting/reversalEngine.service.ts:24-35`):**
   - `PROJECT_MASTER_DOCUMENTATION.md` accurately notes `AccountingPostingEngine` checks `assertPeriodOpenForDate`, and `ReversalEngineService` swaps debits/credits. However, direct reading of `reversalEngine.service.ts` shows `ReversalEngineService` hardcodes `posting_date = new Date().toISOString().split("T")[0]` (today) and never checks if the **original** `JournalEntry`'s accounting period was closed! Furthermore, it sets original `JournalEntry.status = "cancelled"`, freeing `(reference_type, reference_id)` in `idx_doc_posting_unique`. **Mitigation built into WMS:** Workflows explicitly lock terminal `'reversed'` status on the WMS document AND call `assertPeriodOpenForDate` on **both** the original document date and today's date.
2. **`PostingLockService` Connection-Pool Caveat (`erb/src/services/posting/postingLock.service.ts:17-41`):**
   - `PostingLockService` calls `pg_try_advisory_lock` via `sequelize.query(...)` without pinning a transaction/session, which on a multi-connection PG pool can leak session locks or unlock on another backend connection. **Mitigation built into WMS:** WMS uses transaction-scoped `FOR UPDATE` row locks (`wmsLedger.service.ts`) in canonical sorted order instead of relying on session advisory locks.
3. **`AuditLog.action` PostgreSQL ENUM Constraint (`erb/database/Models/audit_logs.ts:4-11, 75-85`):**
   - `AuditAction` allows strictly 7 values (`CREATE`, `UPDATE`, `DELETE`, `LOGIN`, `LOGOUT`, `APPROVE`, `REJECT`). Sending `"CONFIRM"` or `"REVERSE"` would throw a PostgreSQL enum error. **Mitigation built into WMS:** Map WMS confirmations/dispatches to `"APPROVE"` and reversals/cancellations to `"REJECT"` with detailed `wms_action` in `newValues`.
4. **`ApiFeatures.filter()` Hardcoded Query Exclusion List (`erb/src/utils/apiFeatures.ts:45-72`):**
   - `ApiFeatures.filter()` deletes only a fixed HR parameter list (`age_min`, `salary_min`, `department_id`, `start_date`, etc.) and spreads everything else into Sequelize `where`. **Mitigation built into WMS:** WMS controllers strip custom query params (`from_date`, `to_date`, `in_stock_only`, `below_reorder`, etc.) before instantiating `ApiFeatures`.
5. **`JournalLine.account_code` Length & Missing `branches` Table (`erb/database/Models/journal_lines.ts:86-119`):**
   - `account_code` is `VARCHAR(20)` (not unbounded string) and `branch_id` is an unconstrained nullable integer with no `branches` table in the ERP (`companies` + `work_locations` are used instead). **Mitigation built into WMS:** Keep all WMS GL codes $\le 20$ chars and link warehouses optionally to `companies` & `work_locations`.
6. **Frontend RBAC / UI Discrepancies Noted in Code:**
   - `PROJECT_MASTER_DOCUMENTATION.md` Section 11.2 line 651 phrasing around `manage:accounts` is ambiguous; verified source `newerp/lib/permissions.ts:51` grants `manage:accounts` to `["SUPER-ADMIN", "ADMIN", "HR"]` (excluding `ACCOUNTING`), while `newerp/lib/menu.ts:74` gates the `account` menu link on `read:settings` inside the `accounting` group (`manage:journalEntries`). WMS permissions avoid modifying any existing keys.
   - `newerp/components/shared/ConfirmDialog.tsx:60` hardcodes `dir="rtl"` and Arabic default button labels; `RoleGuard.tsx:30` hardcodes an Arabic fallback; `StatusBadge.tsx:13-27` maps only 10 HR statuses. **Mitigation built into WMS:** Pass explicit `next-intl` translations (`label`, `confirmLabel`, `cancelLabel`, `fallback`) when reusing these components.

### 13.2 Separation of Existing vs. Proposed Assets

| Category | Existing Verified ERP Assets (DO NOT MODIFY LOGIC) | Proposed New WMS Assets (`WMS-00` -> `WMS-12`) |
|---|---|---|
| **Database Tables** | 36 existing models (`users`, `employees`, `companies`, `work_locations`, `departments`, `accounts`, `accounting_periods`, `journal_entries`, `journal_lines`, `audit_logs`, `custody_transfers`, etc.) | 21 new `wms_*` tables (`wms_settings`, `wms_warehouses`, `wms_locations`, `wms_product_categories`, `wms_units`, `wms_unit_conversions`, `wms_products`, `wms_suppliers`, `wms_stock_balances`, `wms_stock_movements`, `wms_goods_receipts` + `_items`, `wms_stock_issues` + `_items`, `wms_stock_transfers` + `_items`, `wms_stock_adjustments` + `_items`, `wms_stock_returns` + `_items`, `wms_cost_layers`) |
| **Backend Services** | `AccountingPostingEngine`, `ReversalEngineService`, `PostingValidatorService`, `assertPeriodOpenForDate`, `auditFromRequest`, `ApiFeatures`, `formatResponse`, `AppError`, `validationMiddleware` | `wmsGlAccounts.service.ts`, `wmsLedger.service.ts`, `wmsCosting.service.ts`, `wmsUnitConversion.service.ts`, `wmsDocumentNumber.service.ts`, `wmsAccounting.service.ts`, plus 13 `/api/v1/wms/*` sub-modules |
| **Frontend UI** | `DataTable`, `FormModal`, `PageHeader`, `ListFilters`, `RoleGuard`, `ConfirmDialog`, `SearchableSelect`, `StatusBadge`, `Modal`, `createCrudService`, `useListPage`, `useListFilters` | `newerp/app/[locale]/(main)/wms/*` (15 route folders / 20 pages), `components/wms/*` (`DocumentLinesEditor`, `DocumentActionBar`, `JournalEntryLinkBadge`, `WmsKpiCards`), `lib/services/wms/*` |

### 13.3 Non-Destructive Compliance Checklist
- [x] Zero existing source files modified, renamed, or deleted during this design phase.
- [x] Zero application code, migrations, or database tables created in the codebase.
- [x] Every integration signature verified directly against source files (`PostingDocumentInput`, `PostingLineInput`, `AccountingPostingEngine.post/reverse`, `assertPeriodOpenForDate`, `auditFromRequest`, `AuditAction`, `Account`, `JournalEntry`, `JournalLine`, `DataTable`, `FormModal`, `PageHeader`, `ListFilters`, `RoleGuard`, `ConfirmDialog`, `StatusBadge`, `SearchableSelect`, `permissions.ts`, `menu.ts`, `AppSidebar.tsx`, `messages/*.json`).
- [x] Output isolated strictly to `WMS_IMPLEMENTATION_PLAN.md`.
