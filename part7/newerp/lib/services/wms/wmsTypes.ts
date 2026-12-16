export interface WmsSettings {
  id: number;
  company_id: number | null;
  default_costing_method: "weighted_average" | "fifo";
  allow_negative_stock: boolean;
  require_issue_approval: boolean;
  require_adjustment_approval: boolean;
  two_step_transfer: boolean;
  grn_accounting_mode: "grni" | "ap";
  auto_post_gl: boolean;
  inventory_account_code: string;
  grni_account_code: string;
  ap_account_code: string;
  cogs_account_code: string;
  adjustment_loss_account_code: string;
  adjustment_gain_account_code: string;
  in_transit_account_code: string;
  opening_balance_equity_code: string;
}

export interface WmsPostingAccount {
  id: number;
  code: string;
  name: string;
  type: string;
  balance_type: string;
}

export interface WmsWarehouseLocation {
  id: number;
  warehouse_id: number;
  parent_location_id?: number | null;
  code: string;
  name: string;
  name_en?: string | null;
  location_type: "receiving" | "storage" | "picking" | "staging" | "quarantine" | "damaged";
  is_default: boolean;
  is_pickable: boolean;
  is_active: boolean;
  warehouse?: { id: number; code: string; name: string; company_id?: number | null };
  parentLocation?: { id: number; code: string; name: string } | null;
  createdAt?: string;
}

export interface WmsWarehouse {
  id: number;
  code: string;
  name: string;
  name_en?: string | null;
  warehouse_type: "main" | "branch" | "transit" | "quarantine";
  company_id?: number | null;
  work_location_id?: number | null;
  manager_employee_id?: number | null;
  address?: string | null;
  phone?: string | null;
  allow_negative_stock?: boolean | null;
  is_active: boolean;
  company?: { id: number; name: string } | null;
  workLocation?: { id: number; name: string } | null;
  managerEmployee?: { id: number; code: string; full_name: string } | null;
  locations?: WmsWarehouseLocation[];
  createdAt?: string;
}

export interface WmsProductCategory {
  id: number;
  company_id?: number | null;
  parent_id?: number | null;
  code: string;
  name: string;
  name_en?: string | null;
  inventory_account_id?: number | null;
  cogs_account_id?: number | null;
  adjustment_account_id?: number | null;
  is_active: boolean;
  parent?: { id: number; code: string; name: string } | null;
  company?: { id: number; name: string } | null;
  inventoryAccount?: { id: number; code: string; name: string } | null;
  cogsAccount?: { id: number; code: string; name: string } | null;
  adjustmentAccount?: { id: number; code: string; name: string } | null;
  createdAt?: string;
}

export interface WmsUnit {
  id: number;
  company_id?: number | null;
  code: string;
  name: string;
  name_en?: string | null;
  decimal_precision: number;
  is_active: boolean;
  createdAt?: string;
}

export interface WmsUnitConversion {
  id: number;
  product_id?: number | null;
  from_unit_id: number;
  to_unit_id: number;
  conversion_factor: number | string;
  is_active: boolean;
  product?: { id: number; sku: string; name: string } | null;
  fromUnit?: { id: number; code: string; name: string; name_en?: string | null };
  toUnit?: { id: number; code: string; name: string; name_en?: string | null };
}

export interface WmsProduct {
  id: number;
  company_id?: number | null;
  sku: string;
  barcode?: string | null;
  name: string;
  name_en?: string | null;
  description?: string | null;
  category_id?: number | null;
  base_unit_id: number;
  product_type: "storable" | "consumable";
  track_inventory: boolean;
  costing_method: "weighted_average" | "fifo";
  standard_cost: number | string;
  selling_price: number | string;
  last_purchase_cost: number | string;
  reorder_point: number | string;
  reorder_qty: number | string;
  min_stock_qty: number | string;
  max_stock_qty?: number | string | null;
  image_url?: string | null;
  is_active: boolean;
  company?: { id: number; name: string } | null;
  category?: { id: number; code: string; name: string; name_en?: string | null } | null;
  baseUnit?: { id: number; code: string; name: string; name_en?: string | null };
  unitConversions?: WmsUnitConversion[];
  createdAt?: string;
}

export interface WmsSupplier {
  id: number;
  company_id?: number | null;
  code: string;
  name: string;
  contact_person?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  tax_number?: string | null;
  commercial_register?: string | null;
  payment_terms_days: number;
  payable_account_id?: number | null;
  notes?: string | null;
  is_active: boolean;
  company?: { id: number; name: string } | null;
  payableAccount?: { id: number; code: string; name: string } | null;
  createdAt?: string;
}

export interface WmsWarehouseAssignment {
  id: number;
  user_id: number;
  warehouse_id?: number | null;
  company_id?: number | null;
  wms_role: "WAREHOUSE_MANAGER";
  all_warehouses: boolean;
  permissions_json: string[];
  notes?: string | null;
  is_active: boolean;
  user?: { id: number; name: string; email: string; role: string; company_id?: number | null };
  warehouse?: { id: number; code: string; name: string } | null;
  company?: { id: number; name: string } | null;
  createdAt?: string;
}

export interface WmsDashboardSummary {
  currency?: string;
  filter: {
    date_preset: string;
    from_date: string | null;
    to_date: string | null;
    company_id: number | null;
  };
  hasSalesModule?: boolean;
  kpis: {
    totalWarehouses: number;
    activeWarehouses: number;
    totalLocations: number;
    totalProducts: number;
    activeProducts: number;
    totalCategories: number;
    totalSuppliers: number;
    totalUnits: number;
    currentStockQty: number;
    totalInventoryValuation: number;
    goodsReceivedCount: number;
    stockIssuedCount: number;
    transfersCount: number;
    adjustmentsCount: number;
    lowStockProductsCount?: number;
    zeroStockProductsCount?: number;
    totalIncomingQty?: number;
    totalOutgoingQty?: number;
  };
  warehouses: WmsWarehouse[];
  recentProducts: WmsProduct[];
  lowStockProducts: Array<{
    warehouse_id: number;
    warehouse_name: string;
    product_id: number;
    sku: string;
    name: string;
    on_hand_qty: number;
    reorder_point: number;
    suggested_reorder_qty?: number;
  }>;
  recentMovements: WmsStockMovement[];
  topMovingProducts: Array<{ product_id: number; sku: string; name: string; total_qty: number; movements_count: number }>;
  mostReceivedProducts?: Array<{ product_id: number; sku: string; name: string; received_qty: number; received_value: number }>;
  mostIssuedProducts?: Array<{ product_id: number; sku: string; name: string; issued_qty: number; issued_value: number }>;
  valuationByWarehouse: Array<{ warehouse_id: number; name: string; total_value: number; total_qty?: number }>;
  valuationByCategory: Array<{ category: string; total_value: number; total_qty?: number }>;
  trends: Array<{
    date: string;
    in_qty: number;
    out_qty: number;
    in_value?: number;
    out_value?: number;
    net_value_change?: number;
    cumulative_period_value?: number;
  }>;
  ledgerInitialized: boolean;
}

export interface WmsWarehouseProductCost {
  id: number;
  warehouse_id: number;
  product_id: number;
  total_on_hand_qty: number | string;
  current_unit_cost: number | string;
  total_value: number | string;
  on_hand_qty?: number | string;
  avg_unit_cost?: number | string;
  available_qty?: number | string;
  warehouse?: { id: number; code: string; name: string; company_id?: number | null };
  product?: WmsProduct;
  updatedAt?: string;
}

export interface WmsStockBalance {
  id: number;
  warehouse_id: number;
  location_id?: number;
  product_id: number;
  on_hand_qty: number | string;
  reserved_qty?: number | string;
  available_qty?: number | string;
  incoming_qty?: number | string;
  outgoing_qty?: number | string;
  avg_unit_cost: number | string;
  total_value: number | string;
  warehouse?: { id: number; code: string; name: string; company_id?: number | null };
  location?: { id: number; code: string; name: string; location_type?: string; is_default?: boolean };
  product?: WmsProduct;
  updatedAt?: string;
}

export interface WmsStockMovement {
  id: number;
  movement_number: string;
  movement_type: string;
  direction: "in" | "out" | "reval";
  warehouse_id: number;
  location_id?: number | null;
  product_id: number;
  input_unit_id: number;
  input_qty: number | string;
  conversion_factor: number | string;
  qty_base: number | string;
  signed_qty_base: number | string;
  unit_cost: number | string;
  total_cost: number | string;
  balance_before_qty: number | string;
  balance_after_qty: number | string;
  balance_after_avg_cost: number | string;
  reference_type: string;
  reference_id: number;
  posting_date: string;
  posted_at: string;
  notes?: string | null;
  warehouse?: { id: number; code: string; name: string };
  location?: { id: number; code: string; name: string } | null;
  product?: { id: number; sku: string; name: string; name_en?: string | null };
  inputUnit?: { id: number; code: string; name: string };
  creator?: { id: number; name: string } | null;
}

export interface WmsCostRevaluation {
  id: number;
  revaluation_number: string;
  warehouse_id: number;
  product_id: number;
  effective_date: string;
  quantity_affected: number | string;
  previous_unit_cost: number | string;
  new_unit_cost: number | string;
  old_total_value: number | string;
  new_total_value: number | string;
  value_difference: number | string;
  reason: string;
  status: "confirmed";
  journal_entry_id?: number | null;
  warehouse?: { id: number; code: string; name: string };
  product?: { id: number; sku: string; name: string };
  journalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  creator?: { id: number; name: string } | null;
  createdAt?: string;
}

export interface WmsProductStockDetails {
  product: WmsProduct;
  summary: {
    total_on_hand_qty: number;
    total_inventory_value: number;
  };
  warehouseCosts: WmsWarehouseProductCost[];
  locationBalances: WmsStockBalance[];
  recentMovements: WmsStockMovement[];
  revaluations: WmsCostRevaluation[];
}

export interface WmsGoodsReceiptItem {
  id?: number;
  product_id: number;
  location_id?: number | null;
  input_unit_id: number;
  input_qty: number;
  conversion_factor?: number | string;
  base_qty?: number | string;
  unit_cost: number;
  base_unit_cost?: number | string;
  line_total?: number | string;
  returned_base_qty?: number | string;
  notes?: string | null;
  product?: { id: number; sku: string; name: string; base_unit_id: number; baseUnit?: { id: number; code: string; name: string } };
  location?: { id: number; code: string; name: string };
  inputUnit?: { id: number; code: string; name: string };
}

export interface WmsGoodsReceipt {
  id: number;
  grn_number: string;
  company_id?: number | null;
  warehouse_id: number;
  supplier_id?: number | null;
  receipt_date: string;
  supplier_invoice_number?: string | null;
  purchase_order_ref?: string | null;
  accounting_mode: "grni" | "ap";
  status: "draft" | "confirmed" | "reversed";
  total_cost: number | string;
  journal_entry_id?: number | null;
  reversal_journal_entry_id?: number | null;
  confirmed_at?: string | null;
  reversed_at?: string | null;
  reversal_reason?: string | null;
  notes?: string | null;
  warehouse?: { id: number; code: string; name: string };
  supplier?: { id: number; code: string; name: string } | null;
  journalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  reversalJournalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  creator?: { id: number; name: string } | null;
  confirmedByUser?: { id: number; name: string } | null;
  reversedByUser?: { id: number; name: string } | null;
  items?: WmsGoodsReceiptItem[];
  movements?: WmsStockMovement[];
  createdAt?: string;
}

export interface WmsStockIssueItem {
  id?: number;
  product_id: number;
  location_id?: number | null;
  input_unit_id: number;
  input_qty: number;
  conversion_factor?: number | string;
  base_qty?: number | string;
  unit_cost?: number | string;
  base_unit_cost?: number | string;
  line_total?: number | string;
  returned_base_qty?: number | string;
  notes?: string | null;
  product?: { id: number; sku: string; name: string; base_unit_id?: number; baseUnit?: { id: number; code: string; name: string } };
  location?: { id: number; code: string; name: string };
  inputUnit?: { id: number; code: string; name: string };
}

export interface WmsStockIssue {
  id: number;
  issue_number: string;
  company_id?: number | null;
  warehouse_id: number;
  issue_date: string;
  issue_purpose: "internal_consumption" | "department_issuance" | "employee_issuance" | "scrap_damage";
  employee_id?: number | null;
  department_id?: number | null;
  project_ref?: string | null;
  status: "draft" | "pending_approval" | "confirmed" | "rejected" | "reversed";
  total_cost: number | string;
  journal_entry_id?: number | null;
  reversal_journal_entry_id?: number | null;
  submitted_at?: string | null;
  approved_at?: string | null;
  rejected_at?: string | null;
  confirmed_at?: string | null;
  reversed_at?: string | null;
  rejection_reason?: string | null;
  reversal_reason?: string | null;
  notes?: string | null;
  warehouse?: { id: number; code: string; name: string };
  employee?: { id: number; full_name: string; code?: string } | null;
  department?: { id: number; name: string } | null;
  journalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  reversalJournalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  creator?: { id: number; name: string } | null;
  submittedByUser?: { id: number; name: string } | null;
  approvedByUser?: { id: number; name: string } | null;
  rejectedByUser?: { id: number; name: string } | null;
  confirmedByUser?: { id: number; name: string } | null;
  reversedByUser?: { id: number; name: string } | null;
  items?: WmsStockIssueItem[];
  movements?: WmsStockMovement[];
  createdAt?: string;
}

export interface WmsStockTransferItem {
  id?: number;
  product_id: number;
  source_location_id?: number | null;
  destination_location_id?: number | null;
  input_unit_id: number;
  requested_input_qty: number;
  dispatched_input_qty?: number | string;
  received_input_qty?: number | string;
  damaged_input_qty?: number | string;
  conversion_factor?: number | string;
  requested_base_qty?: number | string;
  dispatched_base_qty?: number | string;
  received_base_qty?: number | string;
  damaged_base_qty?: number | string;
  dispatched_base_unit_cost?: number | string;
  dispatched_total_cost?: number | string;
  received_total_cost?: number | string;
  damaged_total_cost?: number | string;
  notes?: string | null;
  product?: { id: number; sku: string; name: string; base_unit_id?: number; baseUnit?: { id: number; code: string; name: string } };
  sourceLocation?: { id: number; code: string; name: string };
  destinationLocation?: { id: number; code: string; name: string };
  inputUnit?: { id: number; code: string; name: string };
}

export interface WmsStockTransfer {
  id: number;
  transfer_number: string;
  company_id?: number | null;
  source_warehouse_id: number;
  destination_warehouse_id: number;
  transfer_date: string;
  dispatched_at?: string | null;
  received_at?: string | null;
  status: "draft" | "dispatched" | "in_transit" | "partially_received" | "received" | "cancelled" | "reversed";
  is_same_warehouse: boolean;
  total_cost: number | string;
  dispatch_journal_entry_id?: number | null;
  receipt_journal_entry_id?: number | null;
  reversal_journal_entry_id?: number | null;
  reversal_reason?: string | null;
  notes?: string | null;
  sourceWarehouse?: { id: number; code: string; name: string };
  destinationWarehouse?: { id: number; code: string; name: string };
  dispatchJournalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  receiptJournalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  reversalJournalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  creator?: { id: number; name: string } | null;
  items?: WmsStockTransferItem[];
  movements?: WmsStockMovement[];
  createdAt?: string;
}

export interface WmsPhysicalCountItem {
  id?: number;
  product_id: number;
  location_id?: number | null;
  base_unit_id?: number;
  expected_qty?: number | string;
  counted_qty: number;
  variance_qty?: number | string;
  unit_cost?: number | string;
  variance_value?: number | string;
  notes?: string | null;
  product?: { id: number; sku: string; name: string };
  location?: { id: number; code: string; name: string };
  baseUnit?: { id: number; code: string; name: string };
}

export interface WmsPhysicalCount {
  id: number;
  count_number: string;
  company_id?: number | null;
  warehouse_id: number;
  count_date: string;
  status: "draft" | "completed" | "adjusted" | "cancelled";
  generated_adjustment_id?: number | null;
  notes?: string | null;
  warehouse?: { id: number; code: string; name: string };
  generatedAdjustment?: { id: number; adjustment_number: string; status: string } | null;
  creator?: { id: number; name: string } | null;
  items?: WmsPhysicalCountItem[];
  createdAt?: string;
}

export interface WmsStockAdjustmentItem {
  id?: number;
  product_id: number;
  location_id?: number | null;
  input_unit_id: number;
  direction: "in" | "out";
  input_qty: number;
  conversion_factor?: number | string;
  base_qty?: number | string;
  unit_cost?: number | string;
  base_unit_cost?: number | string;
  line_total?: number | string;
  notes?: string | null;
  product?: { id: number; sku: string; name: string; baseUnit?: { id: number; code: string; name: string } };
  location?: { id: number; code: string; name: string };
  inputUnit?: { id: number; code: string; name: string };
}

export interface WmsStockAdjustment {
  id: number;
  adjustment_number: string;
  company_id?: number | null;
  warehouse_id: number;
  adjustment_date: string;
  adjustment_type: "physical_count" | "positive" | "negative" | "damage" | "shrinkage" | "opening_balance";
  physical_count_id?: number | null;
  reason: string;
  status: "draft" | "pending_approval" | "confirmed" | "rejected" | "reversed";
  total_value: number | string;
  journal_entry_id?: number | null;
  reversal_journal_entry_id?: number | null;
  submitted_at?: string | null;
  approved_at?: string | null;
  rejected_at?: string | null;
  reversed_at?: string | null;
  rejection_reason?: string | null;
  reversal_reason?: string | null;
  notes?: string | null;
  warehouse?: { id: number; code: string; name: string };
  physicalCount?: { id: number; count_number: string } | null;
  journalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  reversalJournalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  creator?: { id: number; name: string } | null;
  submittedByUser?: { id: number; name: string } | null;
  approvedByUser?: { id: number; name: string } | null;
  rejectedByUser?: { id: number; name: string } | null;
  reversedByUser?: { id: number; name: string } | null;
  items?: WmsStockAdjustmentItem[];
  movements?: WmsStockMovement[];
  createdAt?: string;
}

export interface WmsStockReturnItem {
  id?: number;
  product_id: number;
  location_id?: number | null;
  source_grn_item_id?: number | null;
  source_issue_item_id?: number | null;
  input_unit_id: number;
  input_qty: number;
  conversion_factor?: number | string;
  base_qty?: number | string;
  unit_cost?: number | string;
  base_unit_cost?: number | string;
  line_total?: number | string;
  notes?: string | null;
  product?: { id: number; sku: string; name: string; baseUnit?: { id: number; code: string; name: string } };
  location?: { id: number; code: string; name: string };
  inputUnit?: { id: number; code: string; name: string };
}

export interface WmsStockReturn {
  id: number;
  return_number: string;
  return_type: "purchase_return" | "issue_return";
  company_id?: number | null;
  warehouse_id: number;
  supplier_id?: number | null;
  source_grn_id?: number | null;
  source_issue_id?: number | null;
  return_date: string;
  accounting_mode: "grni" | "ap";
  status: "draft" | "confirmed" | "reversed";
  total_cost: number | string;
  journal_entry_id?: number | null;
  reversal_journal_entry_id?: number | null;
  reversal_reason?: string | null;
  reason?: string | null;
  notes?: string | null;
  warehouse?: { id: number; code: string; name: string };
  supplier?: { id: number; code: string; name: string } | null;
  sourceGrn?: { id: number; grn_number: string } | null;
  sourceIssue?: { id: number; issue_number: string } | null;
  journalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  reversalJournalEntry?: { id: number; posting_number?: string | null; status: string } | null;
  creator?: { id: number; name: string } | null;
  items?: WmsStockReturnItem[];
  movements?: WmsStockMovement[];
  createdAt?: string;
}
