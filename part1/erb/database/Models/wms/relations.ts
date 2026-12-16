import Employee from "../employee";
import Department from "../department.model";
import Company from "../company.model";
import WorkLocation from "../work_location.model";
import User from "../user.model";
import Account from "../Account";
import JournalEntry from "../journal_entries";
import {
  WmsSettings,
  WmsWarehouse,
  WmsLocation,
  WmsProductCategory,
  WmsUnit,
  WmsUnitConversion,
  WmsProduct,
  WmsSupplier,
  WmsWarehouseAssignment,
  WmsWarehouseProductCost,
  WmsStockBalance,
  WmsStockMovement,
  WmsCostRevaluation,
  WmsGoodsReceipt,
  WmsGoodsReceiptItem,
  WmsStockIssue,
  WmsStockIssueItem,
  WmsStockTransfer,
  WmsStockTransferItem,
  WmsStockAdjustment,
  WmsStockAdjustmentItem,
  WmsPhysicalCount,
  WmsPhysicalCountItem,
  WmsStockReturn,
  WmsStockReturnItem,
} from "./index";

let registered = false;

export function registerWmsRelations(): void {
  if (registered) return;
  registered = true;

  // Settings
  WmsSettings.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsSettings.belongsTo(User, { foreignKey: "updated_by", as: "updatedByUser" });

  // Warehouses
  WmsWarehouse.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsWarehouse.belongsTo(WorkLocation, { foreignKey: "work_location_id", as: "workLocation" });
  WmsWarehouse.belongsTo(Employee, { foreignKey: "manager_employee_id", as: "managerEmployee" });
  WmsWarehouse.belongsTo(User, { foreignKey: "created_by", as: "creator" });

  WmsWarehouse.hasMany(WmsLocation, { foreignKey: "warehouse_id", as: "locations" });
  WmsLocation.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });

  WmsLocation.belongsTo(WmsLocation, { foreignKey: "parent_location_id", as: "parentLocation" });
  WmsLocation.hasMany(WmsLocation, { foreignKey: "parent_location_id", as: "childLocations" });
  WmsLocation.belongsTo(User, { foreignKey: "created_by", as: "creator" });

  // Categories
  WmsProductCategory.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsProductCategory.belongsTo(WmsProductCategory, { foreignKey: "parent_id", as: "parent" });
  WmsProductCategory.hasMany(WmsProductCategory, { foreignKey: "parent_id", as: "children" });
  WmsProductCategory.belongsTo(Account, { foreignKey: "inventory_account_id", as: "inventoryAccount" });
  WmsProductCategory.belongsTo(Account, { foreignKey: "cogs_account_id", as: "cogsAccount" });
  WmsProductCategory.belongsTo(Account, { foreignKey: "adjustment_account_id", as: "adjustmentAccount" });

  // Units & Conversions
  WmsUnit.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsUnitConversion.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsUnitConversion.belongsTo(WmsUnit, { foreignKey: "from_unit_id", as: "fromUnit" });
  WmsUnitConversion.belongsTo(WmsUnit, { foreignKey: "to_unit_id", as: "toUnit" });

  // Products
  WmsProduct.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsProduct.belongsTo(WmsProductCategory, { foreignKey: "category_id", as: "category" });
  WmsProductCategory.hasMany(WmsProduct, { foreignKey: "category_id", as: "products" });
  WmsProduct.belongsTo(WmsUnit, { foreignKey: "base_unit_id", as: "baseUnit" });
  WmsProduct.hasMany(WmsUnitConversion, { foreignKey: "product_id", as: "unitConversions" });
  WmsProduct.belongsTo(User, { foreignKey: "created_by", as: "creator" });

  // Suppliers
  WmsSupplier.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsSupplier.belongsTo(Account, { foreignKey: "payable_account_id", as: "payableAccount" });
  WmsSupplier.belongsTo(User, { foreignKey: "created_by", as: "creator" });

  // Warehouse Manager Assignments (WAREHOUSE_MANAGER profile)
  WmsWarehouseAssignment.belongsTo(User, { foreignKey: "user_id", as: "user" });
  WmsWarehouseAssignment.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsWarehouseAssignment.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsWarehouseAssignment.belongsTo(User, { foreignKey: "assigned_by", as: "assignedByUser" });
  WmsWarehouse.hasMany(WmsWarehouseAssignment, { foreignKey: "warehouse_id", as: "assignments" });

  // Warehouse+Product Costing Projection
  WmsWarehouseProductCost.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsWarehouseProductCost.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsProduct.hasMany(WmsWarehouseProductCost, { foreignKey: "product_id", as: "warehouseCosts" });

  // Stock Balances
  WmsStockBalance.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsStockBalance.belongsTo(WmsLocation, { foreignKey: "location_id", as: "location" });
  WmsStockBalance.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsProduct.hasMany(WmsStockBalance, { foreignKey: "product_id", as: "stockBalances" });

  // Stock Movements (Immutable Ledger)
  WmsStockMovement.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsStockMovement.belongsTo(WmsLocation, { foreignKey: "location_id", as: "location" });
  WmsStockMovement.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsStockMovement.belongsTo(WmsUnit, { foreignKey: "input_unit_id", as: "inputUnit" });
  WmsStockMovement.belongsTo(User, { foreignKey: "created_by", as: "creator" });
  WmsStockMovement.belongsTo(WmsStockMovement, { foreignKey: "reversal_of_movement_id", as: "reversalOf" });

  // Cost Revaluations
  WmsCostRevaluation.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsCostRevaluation.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsCostRevaluation.belongsTo(JournalEntry, { foreignKey: "journal_entry_id", as: "journalEntry" });
  WmsCostRevaluation.belongsTo(WmsStockMovement, { foreignKey: "movement_id", as: "movement" });
  WmsCostRevaluation.belongsTo(User, { foreignKey: "created_by", as: "creator" });

  // Goods Receipts (GRN)
  WmsGoodsReceipt.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsGoodsReceipt.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsGoodsReceipt.belongsTo(WmsSupplier, { foreignKey: "supplier_id", as: "supplier" });
  WmsGoodsReceipt.belongsTo(JournalEntry, { foreignKey: "journal_entry_id", as: "journalEntry" });
  WmsGoodsReceipt.belongsTo(JournalEntry, { foreignKey: "reversal_journal_entry_id", as: "reversalJournalEntry" });
  WmsGoodsReceipt.belongsTo(User, { foreignKey: "created_by", as: "creator" });
  WmsGoodsReceipt.belongsTo(User, { foreignKey: "confirmed_by", as: "confirmedByUser" });
  WmsGoodsReceipt.belongsTo(User, { foreignKey: "reversed_by", as: "reversedByUser" });
  WmsGoodsReceipt.hasMany(WmsGoodsReceiptItem, { foreignKey: "goods_receipt_id", as: "items" });

  WmsGoodsReceiptItem.belongsTo(WmsGoodsReceipt, { foreignKey: "goods_receipt_id", as: "goodsReceipt" });
  WmsGoodsReceiptItem.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsGoodsReceiptItem.belongsTo(WmsLocation, { foreignKey: "location_id", as: "location" });
  WmsGoodsReceiptItem.belongsTo(WmsUnit, { foreignKey: "input_unit_id", as: "inputUnit" });

  // Stock Issues
  WmsStockIssue.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsStockIssue.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsStockIssue.belongsTo(Employee, { foreignKey: "employee_id", as: "employee" });
  WmsStockIssue.belongsTo(Department, { foreignKey: "department_id", as: "department" });
  WmsStockIssue.belongsTo(JournalEntry, { foreignKey: "journal_entry_id", as: "journalEntry" });
  WmsStockIssue.belongsTo(JournalEntry, { foreignKey: "reversal_journal_entry_id", as: "reversalJournalEntry" });
  WmsStockIssue.belongsTo(User, { foreignKey: "created_by", as: "creator" });
  WmsStockIssue.belongsTo(User, { foreignKey: "submitted_by", as: "submittedByUser" });
  WmsStockIssue.belongsTo(User, { foreignKey: "approved_by", as: "approvedByUser" });
  WmsStockIssue.belongsTo(User, { foreignKey: "rejected_by", as: "rejectedByUser" });
  WmsStockIssue.belongsTo(User, { foreignKey: "confirmed_by", as: "confirmedByUser" });
  WmsStockIssue.belongsTo(User, { foreignKey: "reversed_by", as: "reversedByUser" });
  WmsStockIssue.hasMany(WmsStockIssueItem, { foreignKey: "stock_issue_id", as: "items" });

  WmsStockIssueItem.belongsTo(WmsStockIssue, { foreignKey: "stock_issue_id", as: "stockIssue" });
  WmsStockIssueItem.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsStockIssueItem.belongsTo(WmsLocation, { foreignKey: "location_id", as: "location" });
  WmsStockIssueItem.belongsTo(WmsUnit, { foreignKey: "input_unit_id", as: "inputUnit" });

  // Stock Transfers
  WmsStockTransfer.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsStockTransfer.belongsTo(WmsWarehouse, { foreignKey: "source_warehouse_id", as: "sourceWarehouse" });
  WmsStockTransfer.belongsTo(WmsWarehouse, { foreignKey: "destination_warehouse_id", as: "destinationWarehouse" });
  WmsStockTransfer.belongsTo(JournalEntry, { foreignKey: "dispatch_journal_entry_id", as: "dispatchJournalEntry" });
  WmsStockTransfer.belongsTo(JournalEntry, { foreignKey: "receipt_journal_entry_id", as: "receiptJournalEntry" });
  WmsStockTransfer.belongsTo(JournalEntry, { foreignKey: "reversal_journal_entry_id", as: "reversalJournalEntry" });
  WmsStockTransfer.belongsTo(User, { foreignKey: "created_by", as: "creator" });
  WmsStockTransfer.belongsTo(User, { foreignKey: "dispatched_by", as: "dispatchedByUser" });
  WmsStockTransfer.belongsTo(User, { foreignKey: "received_by", as: "receivedByUser" });
  WmsStockTransfer.belongsTo(User, { foreignKey: "reversed_by", as: "reversedByUser" });
  WmsStockTransfer.hasMany(WmsStockTransferItem, { foreignKey: "stock_transfer_id", as: "items" });

  WmsStockTransferItem.belongsTo(WmsStockTransfer, { foreignKey: "stock_transfer_id", as: "stockTransfer" });
  WmsStockTransferItem.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsStockTransferItem.belongsTo(WmsLocation, { foreignKey: "source_location_id", as: "sourceLocation" });
  WmsStockTransferItem.belongsTo(WmsLocation, { foreignKey: "destination_location_id", as: "destinationLocation" });
  WmsStockTransferItem.belongsTo(WmsUnit, { foreignKey: "input_unit_id", as: "inputUnit" });

  // Physical Counts & Stock Adjustments
  WmsPhysicalCount.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsPhysicalCount.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsPhysicalCount.belongsTo(WmsStockAdjustment, { foreignKey: "generated_adjustment_id", as: "generatedAdjustment" });
  WmsPhysicalCount.belongsTo(User, { foreignKey: "created_by", as: "creator" });
  WmsPhysicalCount.belongsTo(User, { foreignKey: "completed_by", as: "completedByUser" });
  WmsPhysicalCount.hasMany(WmsPhysicalCountItem, { foreignKey: "physical_count_id", as: "items" });

  WmsPhysicalCountItem.belongsTo(WmsPhysicalCount, { foreignKey: "physical_count_id", as: "physicalCount" });
  WmsPhysicalCountItem.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsPhysicalCountItem.belongsTo(WmsLocation, { foreignKey: "location_id", as: "location" });
  WmsPhysicalCountItem.belongsTo(WmsUnit, { foreignKey: "base_unit_id", as: "baseUnit" });

  WmsStockAdjustment.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsStockAdjustment.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsStockAdjustment.belongsTo(WmsPhysicalCount, { foreignKey: "physical_count_id", as: "physicalCount" });
  WmsStockAdjustment.belongsTo(JournalEntry, { foreignKey: "journal_entry_id", as: "journalEntry" });
  WmsStockAdjustment.belongsTo(JournalEntry, { foreignKey: "reversal_journal_entry_id", as: "reversalJournalEntry" });
  WmsStockAdjustment.belongsTo(User, { foreignKey: "created_by", as: "creator" });
  WmsStockAdjustment.belongsTo(User, { foreignKey: "submitted_by", as: "submittedByUser" });
  WmsStockAdjustment.belongsTo(User, { foreignKey: "approved_by", as: "approvedByUser" });
  WmsStockAdjustment.belongsTo(User, { foreignKey: "rejected_by", as: "rejectedByUser" });
  WmsStockAdjustment.belongsTo(User, { foreignKey: "reversed_by", as: "reversedByUser" });
  WmsStockAdjustment.hasMany(WmsStockAdjustmentItem, { foreignKey: "stock_adjustment_id", as: "items" });

  WmsStockAdjustmentItem.belongsTo(WmsStockAdjustment, { foreignKey: "stock_adjustment_id", as: "stockAdjustment" });
  WmsStockAdjustmentItem.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsStockAdjustmentItem.belongsTo(WmsLocation, { foreignKey: "location_id", as: "location" });
  WmsStockAdjustmentItem.belongsTo(WmsUnit, { foreignKey: "input_unit_id", as: "inputUnit" });

  // Returns (Purchase Returns & Issue Returns)
  WmsStockReturn.belongsTo(Company, { foreignKey: "company_id", as: "company" });
  WmsStockReturn.belongsTo(WmsWarehouse, { foreignKey: "warehouse_id", as: "warehouse" });
  WmsStockReturn.belongsTo(WmsSupplier, { foreignKey: "supplier_id", as: "supplier" });
  WmsStockReturn.belongsTo(WmsGoodsReceipt, { foreignKey: "source_grn_id", as: "sourceGrn" });
  WmsStockReturn.belongsTo(WmsStockIssue, { foreignKey: "source_issue_id", as: "sourceIssue" });
  WmsStockReturn.belongsTo(JournalEntry, { foreignKey: "journal_entry_id", as: "journalEntry" });
  WmsStockReturn.belongsTo(JournalEntry, { foreignKey: "reversal_journal_entry_id", as: "reversalJournalEntry" });
  WmsStockReturn.belongsTo(User, { foreignKey: "created_by", as: "creator" });
  WmsStockReturn.belongsTo(User, { foreignKey: "confirmed_by", as: "confirmedByUser" });
  WmsStockReturn.belongsTo(User, { foreignKey: "reversed_by", as: "reversedByUser" });
  WmsStockReturn.hasMany(WmsStockReturnItem, { foreignKey: "stock_return_id", as: "items" });

  WmsStockReturnItem.belongsTo(WmsStockReturn, { foreignKey: "stock_return_id", as: "stockReturn" });
  WmsStockReturnItem.belongsTo(WmsProduct, { foreignKey: "product_id", as: "product" });
  WmsStockReturnItem.belongsTo(WmsLocation, { foreignKey: "location_id", as: "location" });
  WmsStockReturnItem.belongsTo(WmsGoodsReceiptItem, { foreignKey: "source_grn_item_id", as: "sourceGrnItem" });
  WmsStockReturnItem.belongsTo(WmsStockIssueItem, { foreignKey: "source_issue_item_id", as: "sourceIssueItem" });
  WmsStockReturnItem.belongsTo(WmsUnit, { foreignKey: "input_unit_id", as: "inputUnit" });
}
