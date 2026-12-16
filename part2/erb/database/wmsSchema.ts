import { sequelize } from "./db.connection";

/**
 * Idempotent DDL bootstrapper for all WMS tables (strictly wms_* prefixed).
 * Mirrors the repository's safe CREATE TABLE IF NOT EXISTS / INDEX IF NOT EXISTS pattern
 * without touching any existing HR, Payroll, Attendance, or Accounting schema.
 */
export async function ensureWmsSchema(): Promise<void> {
  console.log("🔄 [WMS] Ensuring WMS database tables & indexes exist...");

  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS wms_settings (
      id SERIAL PRIMARY KEY,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      default_costing_method VARCHAR(30) NOT NULL DEFAULT 'weighted_average',
      allow_negative_stock BOOLEAN NOT NULL DEFAULT false,
      require_issue_approval BOOLEAN NOT NULL DEFAULT false,
      require_adjustment_approval BOOLEAN NOT NULL DEFAULT true,
      two_step_transfer BOOLEAN NOT NULL DEFAULT true,
      grn_accounting_mode VARCHAR(20) NOT NULL DEFAULT 'grni',
      auto_post_gl BOOLEAN NOT NULL DEFAULT true,
      inventory_account_code VARCHAR(20) NOT NULL DEFAULT '1301',
      grni_account_code VARCHAR(20) NOT NULL DEFAULT '2102',
      ap_account_code VARCHAR(20) NOT NULL DEFAULT '2101',
      cogs_account_code VARCHAR(20) NOT NULL DEFAULT '54001',
      adjustment_loss_account_code VARCHAR(20) NOT NULL DEFAULT '54002',
      adjustment_gain_account_code VARCHAR(20) NOT NULL DEFAULT '42001',
      in_transit_account_code VARCHAR(20) NOT NULL DEFAULT '1302',
      opening_balance_equity_code VARCHAR(20) NOT NULL DEFAULT '3201',
      updated_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_settings_company
      ON wms_settings (COALESCE(company_id, 0));

    CREATE TABLE IF NOT EXISTS wms_warehouses (
      id SERIAL PRIMARY KEY,
      code VARCHAR(30) NOT NULL,
      name VARCHAR(200) NOT NULL,
      name_en VARCHAR(200) NULL,
      warehouse_type VARCHAR(30) NOT NULL DEFAULT 'main',
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      work_location_id INTEGER NULL REFERENCES work_locations(id) ON DELETE SET NULL,
      manager_employee_id INTEGER NULL REFERENCES employees(id) ON DELETE SET NULL,
      address TEXT NULL,
      phone VARCHAR(50) NULL,
      allow_negative_stock BOOLEAN NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_warehouses_code_active
      ON wms_warehouses (UPPER(code))
      WHERE is_deleted = false;

    CREATE INDEX IF NOT EXISTS idx_wms_warehouses_company
      ON wms_warehouses (company_id, is_active, is_deleted);

    CREATE TABLE IF NOT EXISTS wms_locations (
      id SERIAL PRIMARY KEY,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      parent_location_id INTEGER NULL REFERENCES wms_locations(id) ON DELETE SET NULL,
      code VARCHAR(50) NOT NULL,
      name VARCHAR(200) NOT NULL,
      name_en VARCHAR(200) NULL,
      location_type VARCHAR(30) NOT NULL DEFAULT 'storage',
      is_default BOOLEAN NOT NULL DEFAULT false,
      is_pickable BOOLEAN NOT NULL DEFAULT true,
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_locations_wh_code
      ON wms_locations (warehouse_id, UPPER(code))
      WHERE is_deleted = false;

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_locations_wh_default
      ON wms_locations (warehouse_id)
      WHERE is_default = true AND is_deleted = false;

    CREATE INDEX IF NOT EXISTS idx_wms_locations_warehouse
      ON wms_locations (warehouse_id, is_active, is_deleted);

    CREATE TABLE IF NOT EXISTS wms_product_categories (
      id SERIAL PRIMARY KEY,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      parent_id INTEGER NULL REFERENCES wms_product_categories(id) ON DELETE SET NULL,
      code VARCHAR(30) NOT NULL,
      name VARCHAR(200) NOT NULL,
      name_en VARCHAR(200) NULL,
      inventory_account_id INTEGER NULL REFERENCES accounts(id) ON DELETE SET NULL,
      cogs_account_id INTEGER NULL REFERENCES accounts(id) ON DELETE SET NULL,
      adjustment_account_id INTEGER NULL REFERENCES accounts(id) ON DELETE SET NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_categories_code_active
      ON wms_product_categories (UPPER(code))
      WHERE is_deleted = false;

    CREATE INDEX IF NOT EXISTS idx_wms_categories_company
      ON wms_product_categories (company_id, is_active, is_deleted);

    CREATE TABLE IF NOT EXISTS wms_units (
      id SERIAL PRIMARY KEY,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      code VARCHAR(20) NOT NULL,
      name VARCHAR(100) NOT NULL,
      name_en VARCHAR(100) NULL,
      decimal_precision INTEGER NOT NULL DEFAULT 2 CHECK (decimal_precision BETWEEN 0 AND 4),
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_units_code_active
      ON wms_units (UPPER(code))
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_products (
      id SERIAL PRIMARY KEY,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      sku VARCHAR(60) NOT NULL,
      barcode VARCHAR(100) NULL,
      name VARCHAR(255) NOT NULL,
      name_en VARCHAR(255) NULL,
      description TEXT NULL,
      category_id INTEGER NULL REFERENCES wms_product_categories(id) ON DELETE SET NULL,
      base_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      product_type VARCHAR(20) NOT NULL DEFAULT 'storable',
      track_inventory BOOLEAN NOT NULL DEFAULT true,
      costing_method VARCHAR(30) NOT NULL DEFAULT 'weighted_average',
      standard_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      selling_price DECIMAL(14, 4) NOT NULL DEFAULT 0,
      last_purchase_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      reorder_point DECIMAL(14, 4) NOT NULL DEFAULT 0,
      reorder_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      min_stock_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      max_stock_qty DECIMAL(14, 4) NULL,
      image_url TEXT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_products_sku_active
      ON wms_products (UPPER(sku))
      WHERE is_deleted = false;

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_products_barcode_active
      ON wms_products (barcode)
      WHERE barcode IS NOT NULL AND barcode <> '' AND is_deleted = false;

    CREATE INDEX IF NOT EXISTS idx_wms_products_lookup
      ON wms_products (company_id, category_id, is_active, is_deleted);

    CREATE TABLE IF NOT EXISTS wms_unit_conversions (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NULL REFERENCES wms_products(id) ON DELETE CASCADE,
      from_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      to_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      conversion_factor DECIMAL(18, 6) NOT NULL CHECK (conversion_factor > 0),
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_wms_unit_conv_diff CHECK (from_unit_id <> to_unit_id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_unit_conv_pair
      ON wms_unit_conversions (COALESCE(product_id, 0), from_unit_id, to_unit_id)
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_suppliers (
      id SERIAL PRIMARY KEY,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      code VARCHAR(30) NOT NULL,
      name VARCHAR(255) NOT NULL,
      contact_person VARCHAR(150) NULL,
      phone VARCHAR(50) NULL,
      email VARCHAR(150) NULL,
      address TEXT NULL,
      tax_number VARCHAR(100) NULL,
      commercial_register VARCHAR(100) NULL,
      payment_terms_days INTEGER NOT NULL DEFAULT 0,
      payable_account_id INTEGER NULL REFERENCES accounts(id) ON DELETE SET NULL,
      notes TEXT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_suppliers_code_active
      ON wms_suppliers (UPPER(code))
      WHERE is_deleted = false;

    CREATE INDEX IF NOT EXISTS idx_wms_suppliers_company
      ON wms_suppliers (company_id, is_active, is_deleted);

    CREATE TABLE IF NOT EXISTS wms_warehouse_assignments (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      warehouse_id INTEGER NULL REFERENCES wms_warehouses(id) ON DELETE CASCADE,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      wms_role VARCHAR(40) NOT NULL DEFAULT 'WAREHOUSE_MANAGER',
      all_warehouses BOOLEAN NOT NULL DEFAULT false,
      permissions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
      notes TEXT NULL,
      is_active BOOLEAN NOT NULL DEFAULT true,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      assigned_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE UNIQUE INDEX IF NOT EXISTS uq_wms_assignment_user_wh
      ON wms_warehouse_assignments (user_id, COALESCE(warehouse_id, 0))
      WHERE is_deleted = false;

    CREATE INDEX IF NOT EXISTS idx_wms_assignment_user
      ON wms_warehouse_assignments (user_id, is_active, is_deleted);

    -- Seed default global WMS settings row only if table has zero rows
    INSERT INTO wms_settings (
      company_id,
      default_costing_method,
      allow_negative_stock,
      require_issue_approval,
      require_adjustment_approval,
      two_step_transfer,
      grn_accounting_mode,
      auto_post_gl
    )
    SELECT NULL, 'weighted_average', false, false, true, true, 'grni', true
    WHERE NOT EXISTS (SELECT 1 FROM wms_settings WHERE company_id IS NULL);

    -- Seed standard master units of measurement only if wms_units is empty
    INSERT INTO wms_units (code, name, name_en, decimal_precision)
    SELECT v.code, v.name, v.name_en, v.decimal_precision
    FROM (
      VALUES
        ('PCS', 'قطعة', 'Piece', 0),
        ('BOX', 'علبة', 'Box', 0),
        ('CTN', 'كرتونة', 'Carton', 0),
        ('KG', 'كيلوجرام', 'Kilogram', 3),
        ('LTR', 'لتر', 'Liter', 3),
        ('MTR', 'متر', 'Meter', 2)
    ) AS v(code, name, name_en, decimal_precision)
    WHERE NOT EXISTS (SELECT 1 FROM wms_units WHERE is_deleted = false);

    -- Task 2: Inventory Engine, Stock Ledger, Costing & Goods Receipts
    CREATE TABLE IF NOT EXISTS wms_document_sequences (
      id SERIAL PRIMARY KEY,
      prefix VARCHAR(20) NOT NULL,
      year INTEGER NOT NULL,
      last_number INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT uq_wms_doc_seq_prefix_year UNIQUE (prefix, year)
    );

    CREATE TABLE IF NOT EXISTS wms_warehouse_product_costs (
      id SERIAL PRIMARY KEY,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      total_on_hand_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      current_unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      total_value DECIMAL(14, 2) NOT NULL DEFAULT 0,
      last_movement_id INTEGER NULL,
      last_revaluation_id INTEGER NULL,
      version INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT uq_wms_wh_prod_cost UNIQUE (warehouse_id, product_id)
    );

    CREATE INDEX IF NOT EXISTS idx_wms_wh_prod_cost_product
      ON wms_warehouse_product_costs (product_id, warehouse_id);

    CREATE TABLE IF NOT EXISTS wms_stock_balances (
      id SERIAL PRIMARY KEY,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      on_hand_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      reserved_qty DECIMAL(14, 4) NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
      incoming_qty DECIMAL(14, 4) NOT NULL DEFAULT 0 CHECK (incoming_qty >= 0),
      outgoing_qty DECIMAL(14, 4) NOT NULL DEFAULT 0 CHECK (outgoing_qty >= 0),
      avg_unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      total_value DECIMAL(14, 2) NOT NULL DEFAULT 0,
      last_movement_id INTEGER NULL,
      last_movement_at TIMESTAMPTZ NULL,
      version INTEGER NOT NULL DEFAULT 0,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT uq_wms_balance_wh_loc_prod UNIQUE (warehouse_id, location_id, product_id)
    );

    CREATE INDEX IF NOT EXISTS idx_wms_balance_prod_wh
      ON wms_stock_balances (product_id, warehouse_id);

    CREATE TABLE IF NOT EXISTS wms_stock_movements (
      id SERIAL PRIMARY KEY,
      movement_number VARCHAR(60) NOT NULL UNIQUE,
      movement_type VARCHAR(40) NOT NULL,
      direction VARCHAR(10) NOT NULL,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      location_id INTEGER NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      input_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      input_qty DECIMAL(14, 4) NOT NULL,
      conversion_factor DECIMAL(18, 6) NOT NULL DEFAULT 1,
      qty_base DECIMAL(14, 4) NOT NULL,
      signed_qty_base DECIMAL(14, 4) NOT NULL,
      unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      balance_before_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      balance_after_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      balance_after_avg_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      reference_type VARCHAR(40) NOT NULL,
      reference_id INTEGER NOT NULL,
      reference_line_id INTEGER NULL,
      reversal_of_movement_id INTEGER NULL REFERENCES wms_stock_movements(id) ON DELETE RESTRICT,
      idempotency_key VARCHAR(140) NOT NULL UNIQUE,
      posting_date DATE NOT NULL,
      posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_movements_wh_prod_date
      ON wms_stock_movements (warehouse_id, product_id, posted_at DESC);

    CREATE INDEX IF NOT EXISTS idx_wms_movements_ref
      ON wms_stock_movements (reference_type, reference_id);

    CREATE INDEX IF NOT EXISTS idx_wms_movements_posting_date
      ON wms_stock_movements (posting_date);

    CREATE TABLE IF NOT EXISTS wms_cost_revaluations (
      id SERIAL PRIMARY KEY,
      revaluation_number VARCHAR(60) NOT NULL UNIQUE,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      effective_date DATE NOT NULL,
      quantity_affected DECIMAL(14, 4) NOT NULL,
      previous_unit_cost DECIMAL(14, 4) NOT NULL,
      new_unit_cost DECIMAL(14, 4) NOT NULL,
      old_total_value DECIMAL(14, 2) NOT NULL,
      new_total_value DECIMAL(14, 2) NOT NULL,
      value_difference DECIMAL(14, 2) NOT NULL,
      reason TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'confirmed',
      journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      movement_id INTEGER NULL REFERENCES wms_stock_movements(id) ON DELETE SET NULL,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_revaluations_wh_prod
      ON wms_cost_revaluations (warehouse_id, product_id, effective_date DESC);

    CREATE TABLE IF NOT EXISTS wms_goods_receipts (
      id SERIAL PRIMARY KEY,
      grn_number VARCHAR(50) NOT NULL UNIQUE,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      supplier_id INTEGER NULL REFERENCES wms_suppliers(id) ON DELETE RESTRICT,
      receipt_date DATE NOT NULL,
      supplier_invoice_number VARCHAR(100) NULL,
      purchase_order_ref VARCHAR(100) NULL,
      accounting_mode VARCHAR(20) NOT NULL DEFAULT 'grni',
      status VARCHAR(20) NOT NULL DEFAULT 'draft',
      total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      reversal_journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      confirmed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      confirmed_at TIMESTAMPTZ NULL,
      reversed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      reversed_at TIMESTAMPTZ NULL,
      reversal_reason TEXT NULL,
      notes TEXT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_grn_wh_status
      ON wms_goods_receipts (warehouse_id, status, receipt_date DESC)
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_goods_receipt_items (
      id SERIAL PRIMARY KEY,
      goods_receipt_id INTEGER NOT NULL REFERENCES wms_goods_receipts(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      input_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      input_qty DECIMAL(14, 4) NOT NULL CHECK (input_qty > 0),
      conversion_factor DECIMAL(18, 6) NOT NULL DEFAULT 1,
      base_qty DECIMAL(14, 4) NOT NULL CHECK (base_qty > 0),
      unit_cost DECIMAL(14, 4) NOT NULL CHECK (unit_cost >= 0),
      base_unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      line_total DECIMAL(14, 2) NOT NULL DEFAULT 0,
      returned_base_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      notes TEXT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_grn_items_grn
      ON wms_goods_receipt_items (goods_receipt_id);

    -- Task 3: Stock Issues, Transfers, Physical Counts, Adjustments & Returns
    CREATE TABLE IF NOT EXISTS wms_stock_issues (
      id SERIAL PRIMARY KEY,
      issue_number VARCHAR(50) NOT NULL UNIQUE,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      issue_date DATE NOT NULL,
      issue_purpose VARCHAR(40) NOT NULL DEFAULT 'internal_consumption',
      employee_id INTEGER NULL REFERENCES employees(id) ON DELETE SET NULL,
      department_id INTEGER NULL REFERENCES departments(id) ON DELETE SET NULL,
      project_ref VARCHAR(120) NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'draft',
      total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      reversal_journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      confirmed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      confirmed_at TIMESTAMPTZ NULL,
      reversed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      reversed_at TIMESTAMPTZ NULL,
      reversal_reason TEXT NULL,
      notes TEXT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_issues_wh_status
      ON wms_stock_issues (warehouse_id, status, issue_date DESC)
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_stock_issue_items (
      id SERIAL PRIMARY KEY,
      stock_issue_id INTEGER NOT NULL REFERENCES wms_stock_issues(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      input_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      input_qty DECIMAL(14, 4) NOT NULL CHECK (input_qty > 0),
      conversion_factor DECIMAL(18, 6) NOT NULL DEFAULT 1,
      base_qty DECIMAL(14, 4) NOT NULL CHECK (base_qty > 0),
      unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      base_unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      line_total DECIMAL(14, 2) NOT NULL DEFAULT 0,
      returned_base_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      notes TEXT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_issue_items_issue
      ON wms_stock_issue_items (stock_issue_id);

    CREATE TABLE IF NOT EXISTS wms_stock_transfers (
      id SERIAL PRIMARY KEY,
      transfer_number VARCHAR(50) NOT NULL UNIQUE,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      source_warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      destination_warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      transfer_date DATE NOT NULL,
      dispatched_at TIMESTAMPTZ NULL,
      received_at TIMESTAMPTZ NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'draft',
      is_same_warehouse BOOLEAN NOT NULL DEFAULT false,
      total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      dispatch_journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      receipt_journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      reversal_journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      dispatched_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      received_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      reversed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      reversed_at TIMESTAMPTZ NULL,
      reversal_reason TEXT NULL,
      notes TEXT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_transfers_wh_status
      ON wms_stock_transfers (source_warehouse_id, destination_warehouse_id, status, transfer_date DESC)
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_stock_transfer_items (
      id SERIAL PRIMARY KEY,
      stock_transfer_id INTEGER NOT NULL REFERENCES wms_stock_transfers(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      source_location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      destination_location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      input_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      requested_input_qty DECIMAL(14, 4) NOT NULL CHECK (requested_input_qty > 0),
      dispatched_input_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      received_input_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      damaged_input_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      conversion_factor DECIMAL(18, 6) NOT NULL DEFAULT 1,
      requested_base_qty DECIMAL(14, 4) NOT NULL CHECK (requested_base_qty > 0),
      dispatched_base_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      received_base_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      damaged_base_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      dispatched_base_unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      dispatched_total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      received_total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      damaged_total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      notes TEXT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_transfer_items_trf
      ON wms_stock_transfer_items (stock_transfer_id);

    CREATE TABLE IF NOT EXISTS wms_stock_adjustments (
      id SERIAL PRIMARY KEY,
      adjustment_number VARCHAR(50) NOT NULL UNIQUE,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      adjustment_date DATE NOT NULL,
      adjustment_type VARCHAR(30) NOT NULL DEFAULT 'positive',
      physical_count_id INTEGER NULL,
      reason TEXT NOT NULL,
      status VARCHAR(25) NOT NULL DEFAULT 'draft',
      total_value DECIMAL(14, 2) NOT NULL DEFAULT 0,
      journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      reversal_journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      approved_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      approved_at TIMESTAMPTZ NULL,
      reversed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      reversed_at TIMESTAMPTZ NULL,
      reversal_reason TEXT NULL,
      notes TEXT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_adj_wh_status
      ON wms_stock_adjustments (warehouse_id, status, adjustment_date DESC)
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_stock_adjustment_items (
      id SERIAL PRIMARY KEY,
      stock_adjustment_id INTEGER NOT NULL REFERENCES wms_stock_adjustments(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      input_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      direction VARCHAR(10) NOT NULL DEFAULT 'in',
      input_qty DECIMAL(14, 4) NOT NULL CHECK (input_qty > 0),
      conversion_factor DECIMAL(18, 6) NOT NULL DEFAULT 1,
      base_qty DECIMAL(14, 4) NOT NULL CHECK (base_qty > 0),
      unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      base_unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      line_total DECIMAL(14, 2) NOT NULL DEFAULT 0,
      notes TEXT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_adj_items_adj
      ON wms_stock_adjustment_items (stock_adjustment_id);

    CREATE TABLE IF NOT EXISTS wms_physical_counts (
      id SERIAL PRIMARY KEY,
      count_number VARCHAR(50) NOT NULL UNIQUE,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      count_date DATE NOT NULL,
      status VARCHAR(25) NOT NULL DEFAULT 'draft',
      generated_adjustment_id INTEGER NULL REFERENCES wms_stock_adjustments(id) ON DELETE SET NULL,
      completed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      completed_at TIMESTAMPTZ NULL,
      notes TEXT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_counts_wh_status
      ON wms_physical_counts (warehouse_id, status, count_date DESC)
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_physical_count_items (
      id SERIAL PRIMARY KEY,
      physical_count_id INTEGER NOT NULL REFERENCES wms_physical_counts(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      base_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      expected_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      counted_qty DECIMAL(14, 4) NOT NULL DEFAULT 0 CHECK (counted_qty >= 0),
      variance_qty DECIMAL(14, 4) NOT NULL DEFAULT 0,
      unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      variance_value DECIMAL(14, 2) NOT NULL DEFAULT 0,
      notes TEXT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_count_items_cnt
      ON wms_physical_count_items (physical_count_id);

    CREATE TABLE IF NOT EXISTS wms_stock_returns (
      id SERIAL PRIMARY KEY,
      return_number VARCHAR(50) NOT NULL UNIQUE,
      return_type VARCHAR(25) NOT NULL,
      company_id INTEGER NULL REFERENCES companies(id) ON DELETE SET NULL,
      warehouse_id INTEGER NOT NULL REFERENCES wms_warehouses(id) ON DELETE RESTRICT,
      supplier_id INTEGER NULL REFERENCES wms_suppliers(id) ON DELETE RESTRICT,
      source_grn_id INTEGER NULL REFERENCES wms_goods_receipts(id) ON DELETE RESTRICT,
      source_issue_id INTEGER NULL REFERENCES wms_stock_issues(id) ON DELETE RESTRICT,
      return_date DATE NOT NULL,
      accounting_mode VARCHAR(20) NOT NULL DEFAULT 'grni',
      status VARCHAR(20) NOT NULL DEFAULT 'draft',
      total_cost DECIMAL(14, 2) NOT NULL DEFAULT 0,
      journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      reversal_journal_entry_id INTEGER NULL REFERENCES journal_entries(id) ON DELETE SET NULL,
      confirmed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      confirmed_at TIMESTAMPTZ NULL,
      reversed_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      reversed_at TIMESTAMPTZ NULL,
      reversal_reason TEXT NULL,
      reason TEXT NULL,
      notes TEXT NULL,
      is_deleted BOOLEAN NOT NULL DEFAULT false,
      created_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_returns_type_wh
      ON wms_stock_returns (return_type, warehouse_id, status, return_date DESC)
      WHERE is_deleted = false;

    CREATE TABLE IF NOT EXISTS wms_stock_return_items (
      id SERIAL PRIMARY KEY,
      stock_return_id INTEGER NOT NULL REFERENCES wms_stock_returns(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES wms_products(id) ON DELETE RESTRICT,
      location_id INTEGER NOT NULL REFERENCES wms_locations(id) ON DELETE RESTRICT,
      source_grn_item_id INTEGER NULL REFERENCES wms_goods_receipt_items(id) ON DELETE RESTRICT,
      source_issue_item_id INTEGER NULL REFERENCES wms_stock_issue_items(id) ON DELETE RESTRICT,
      input_unit_id INTEGER NOT NULL REFERENCES wms_units(id) ON DELETE RESTRICT,
      input_qty DECIMAL(14, 4) NOT NULL CHECK (input_qty > 0),
      conversion_factor DECIMAL(18, 6) NOT NULL DEFAULT 1,
      base_qty DECIMAL(14, 4) NOT NULL CHECK (base_qty > 0),
      unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      base_unit_cost DECIMAL(14, 4) NOT NULL DEFAULT 0,
      line_total DECIMAL(14, 2) NOT NULL DEFAULT 0,
      notes TEXT NULL,
      "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_wms_return_items_ret
      ON wms_stock_return_items (stock_return_id);

    -- Additive Stabilization Columns (Transfer Multi-Receipt JEs & Approval Metadata)
    ALTER TABLE wms_stock_transfers
      ADD COLUMN IF NOT EXISTS receipt_journal_entry_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS reversal_journal_entry_ids JSONB NOT NULL DEFAULT '[]'::jsonb;

    UPDATE wms_stock_transfers
    SET receipt_journal_entry_ids = jsonb_build_array(receipt_journal_entry_id)
    WHERE receipt_journal_entry_id IS NOT NULL
      AND jsonb_array_length(receipt_journal_entry_ids) = 0;

    ALTER TABLE wms_stock_issues
      ADD COLUMN IF NOT EXISTS submitted_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ NULL,
      ADD COLUMN IF NOT EXISTS approved_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ NULL,
      ADD COLUMN IF NOT EXISTS rejected_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ NULL,
      ADD COLUMN IF NOT EXISTS rejection_reason TEXT NULL;

    ALTER TABLE wms_stock_adjustments
      ADD COLUMN IF NOT EXISTS submitted_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ NULL,
      ADD COLUMN IF NOT EXISTS rejected_by INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ NULL,
      ADD COLUMN IF NOT EXISTS rejection_reason TEXT NULL;
  `);

  console.log("✅ [WMS] WMS database schema verified successfully.");
}
