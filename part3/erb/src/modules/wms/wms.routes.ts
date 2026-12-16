import { Router } from "express";
import { auth } from "../auth/auth.controller";
import { validationMiddleware } from "../../middleware/validation";
import { attachWmsContext, requireWmsPermission } from "./wmsAuth.middleware";
import { wmsAccessController } from "./access/wmsAccess.controller";
import { wmsSettingsController } from "./settings/wmsSettings.controller";
import { updateWmsSettingsSchema } from "./settings/wmsSettings.validation";
import { wmsAssignmentsController } from "./assignments/wmsAssignments.controller";
import {
  createWmsAssignmentSchema,
  updateWmsAssignmentSchema,
  wmsAssignmentIdParamSchema,
} from "./assignments/wmsAssignments.validation";
import { wmsWarehousesController } from "./warehouses/wmsWarehouses.controller";
import {
  createWarehouseSchema,
  updateWarehouseSchema,
  warehouseIdParamSchema,
} from "./warehouses/wmsWarehouses.validation";
import { wmsLocationsController } from "./locations/wmsLocations.controller";
import {
  createLocationSchema,
  locationIdParamSchema,
  updateLocationSchema,
} from "./locations/wmsLocations.validation";
import { wmsCategoriesController } from "./categories/wmsCategories.controller";
import {
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./categories/wmsCategories.validation";
import { wmsUnitsController } from "./units/wmsUnits.controller";
import {
  createConversionSchema,
  createUnitSchema,
  unitIdParamSchema,
  updateConversionSchema,
  updateUnitSchema,
} from "./units/wmsUnits.validation";
import { wmsProductsController } from "./products/wmsProducts.controller";
import {
  createProductSchema,
  productIdParamSchema,
  updateProductSchema,
  uploadProductImageSchema,
} from "./products/wmsProducts.validation";
import { wmsSuppliersController } from "./suppliers/wmsSuppliers.controller";
import {
  createSupplierSchema,
  supplierIdParamSchema,
  updateSupplierSchema,
} from "./suppliers/wmsSuppliers.validation";
import { wmsStockController } from "./stock/wmsStock.controller";
import {
  productIdParamSchema as stockProductIdParamSchema,
  revalueStockSchema,
} from "./stock/wmsStock.validation";
import { wmsGoodsReceiptsController } from "./goodsReceipts/wmsGoodsReceipts.controller";
import {
  createGoodsReceiptSchema,
  goodsReceiptIdParamSchema,
  reverseGoodsReceiptSchema,
  updateGoodsReceiptSchema,
} from "./goodsReceipts/wmsGoodsReceipts.validation";
import { wmsStockIssuesController } from "./issues/wmsStockIssues.controller";
import {
  createStockIssueSchema,
  rejectStockIssueSchema,
  reverseStockIssueSchema,
  stockIssueIdParamSchema,
  updateStockIssueSchema,
} from "./issues/wmsStockIssues.validation";
import { wmsStockTransfersController } from "./transfers/wmsStockTransfers.controller";
import {
  createStockTransferSchema,
  receiveStockTransferSchema,
  reverseStockTransferSchema,
  stockTransferIdParamSchema,
  updateStockTransferSchema,
} from "./transfers/wmsStockTransfers.validation";
import { wmsCountsAdjustmentsController } from "./countsAndAdjustments/wmsCountsAdjustments.controller";
import {
  adjustmentIdParamSchema,
  createPhysicalCountSchema,
  createStockAdjustmentSchema,
  physicalCountIdParamSchema,
  rejectStockAdjustmentSchema,
  reverseStockAdjustmentSchema,
  updatePhysicalCountSchema,
  updateStockAdjustmentSchema,
} from "./countsAndAdjustments/wmsCountsAdjustments.validation";
import { wmsStockReturnsController } from "./returns/wmsStockReturns.controller";
import {
  createStockReturnSchema,
  reverseStockReturnSchema,
  stockReturnIdParamSchema,
  updateStockReturnSchema,
} from "./returns/wmsStockReturns.validation";
import { wmsReportsController } from "./reports/wmsReports.controller";

const wmsRouter = Router();

// All WMS endpoints require JWT authentication + resolved WAREHOUSE_MANAGER / global RBAC context
wmsRouter.use(auth.protectedRoutes, attachWmsContext);

// Current user WMS role/permissions profile
wmsRouter.get("/my-access", wmsAccessController.getMyAccess);

// WMS Dashboard summary
wmsRouter.get(
  "/dashboard",
  requireWmsPermission("read:wmsDashboard", "read:warehouses", "read:products"),
  wmsAccessController.getDashboardSummary
);

// Settings
wmsRouter
  .route("/settings")
  .get(
    requireWmsPermission("manage:wmsSettings", "read:warehouses", "read:stock"),
    wmsSettingsController.getSettings
  )
  .patch(
    requireWmsPermission("manage:wmsSettings"),
    validationMiddleware.validate(updateWmsSettingsSchema),
    wmsSettingsController.updateSettings
  );

// Warehouse Manager Assignments (WAREHOUSE_MANAGER role & scoped warehouse access)
wmsRouter.get(
  "/assignments/presets",
  requireWmsPermission("manage:wmsAssignments"),
  wmsAssignmentsController.getPresets
);
wmsRouter
  .route("/assignments")
  .get(
    requireWmsPermission("manage:wmsAssignments"),
    wmsAssignmentsController.listAssignments
  )
  .post(
    requireWmsPermission("manage:wmsAssignments"),
    validationMiddleware.validate(createWmsAssignmentSchema),
    wmsAssignmentsController.createAssignment
  );
wmsRouter
  .route("/assignments/:id")
  .patch(
    requireWmsPermission("manage:wmsAssignments"),
    validationMiddleware.validate(updateWmsAssignmentSchema),
    wmsAssignmentsController.updateAssignment
  )
  .delete(
    requireWmsPermission("manage:wmsAssignments"),
    validationMiddleware.validate(wmsAssignmentIdParamSchema),
    wmsAssignmentsController.deleteAssignment
  );

// Warehouses & nested Locations
wmsRouter
  .route("/warehouses")
  .get(requireWmsPermission("read:warehouses", "manage:warehouses"), wmsWarehousesController.listWarehouses)
  .post(
    requireWmsPermission("manage:warehouses"),
    validationMiddleware.validate(createWarehouseSchema),
    wmsWarehousesController.createWarehouse
  );

wmsRouter
  .route("/warehouses/:id")
  .get(
    requireWmsPermission("read:warehouses", "manage:warehouses"),
    validationMiddleware.validate(warehouseIdParamSchema),
    wmsWarehousesController.getWarehouse
  )
  .patch(
    requireWmsPermission("manage:warehouses"),
    validationMiddleware.validate(updateWarehouseSchema),
    wmsWarehousesController.updateWarehouse
  )
  .delete(
    requireWmsPermission("manage:warehouses"),
    validationMiddleware.validate(warehouseIdParamSchema),
    wmsWarehousesController.deleteWarehouse
  );

wmsRouter
  .route("/warehouses/:warehouseId/locations")
  .get(requireWmsPermission("read:warehouses", "manage:warehouses"), wmsLocationsController.listLocations)
  .post(
    requireWmsPermission("manage:warehouses"),
    validationMiddleware.validate(createLocationSchema),
    wmsLocationsController.createLocation
  );

// Flat Locations endpoints
wmsRouter
  .route("/locations")
  .get(requireWmsPermission("read:warehouses", "manage:warehouses"), wmsLocationsController.listLocations)
  .post(
    requireWmsPermission("manage:warehouses"),
    validationMiddleware.validate(createLocationSchema),
    wmsLocationsController.createLocation
  );
wmsRouter
  .route("/locations/:id")
  .patch(
    requireWmsPermission("manage:warehouses"),
    validationMiddleware.validate(updateLocationSchema),
    wmsLocationsController.updateLocation
  )
  .delete(
    requireWmsPermission("manage:warehouses"),
    validationMiddleware.validate(locationIdParamSchema),
    wmsLocationsController.deleteLocation
  );

// Product Categories
wmsRouter
  .route("/categories")
  .get(requireWmsPermission("read:products", "manage:products"), wmsCategoriesController.listCategories)
  .post(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(createCategorySchema),
    wmsCategoriesController.createCategory
  );
wmsRouter
  .route("/categories/:id")
  .patch(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(updateCategorySchema),
    wmsCategoriesController.updateCategory
  )
  .delete(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(categoryIdParamSchema),
    wmsCategoriesController.deleteCategory
  );

// Units & Unit Conversions (note: /units/conversions placed before /units/:id!)
wmsRouter
  .route("/units/conversions")
  .get(requireWmsPermission("read:products", "manage:products"), wmsUnitsController.listConversions)
  .post(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(createConversionSchema),
    wmsUnitsController.createConversion
  );
wmsRouter
  .route("/units/conversions/:id")
  .patch(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(updateConversionSchema),
    wmsUnitsController.updateConversion
  )
  .delete(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(unitIdParamSchema),
    wmsUnitsController.deleteConversion
  );

wmsRouter
  .route("/units")
  .get(requireWmsPermission("read:products", "manage:products"), wmsUnitsController.listUnits)
  .post(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(createUnitSchema),
    wmsUnitsController.createUnit
  );
wmsRouter
  .route("/units/:id")
  .patch(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(updateUnitSchema),
    wmsUnitsController.updateUnit
  )
  .delete(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(unitIdParamSchema),
    wmsUnitsController.deleteUnit
  );

// Products
wmsRouter.get(
  "/products/next-sku",
  requireWmsPermission("read:products", "manage:products"),
  wmsProductsController.nextSku
);
wmsRouter.post(
  "/products/upload-image",
  requireWmsPermission("manage:products"),
  validationMiddleware.validate(uploadProductImageSchema),
  wmsProductsController.uploadImage
);
wmsRouter
  .route("/products")
  .get(requireWmsPermission("read:products", "manage:products"), wmsProductsController.listProducts)
  .post(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(createProductSchema),
    wmsProductsController.createProduct
  );
wmsRouter
  .route("/products/:id")
  .get(
    requireWmsPermission("read:products", "manage:products"),
    validationMiddleware.validate(productIdParamSchema),
    wmsProductsController.getProduct
  )
  .patch(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(updateProductSchema),
    wmsProductsController.updateProduct
  )
  .delete(
    requireWmsPermission("manage:products"),
    validationMiddleware.validate(productIdParamSchema),
    wmsProductsController.deleteProduct
  );

// Suppliers
wmsRouter
  .route("/suppliers")
  .get(requireWmsPermission("read:suppliers", "manage:suppliers"), wmsSuppliersController.listSuppliers)
  .post(
    requireWmsPermission("manage:suppliers"),
    validationMiddleware.validate(createSupplierSchema),
    wmsSuppliersController.createSupplier
  );
wmsRouter
  .route("/suppliers/:id")
  .get(
    requireWmsPermission("read:suppliers", "manage:suppliers"),
    validationMiddleware.validate(supplierIdParamSchema),
    wmsSuppliersController.getSupplier
  )
  .patch(
    requireWmsPermission("manage:suppliers"),
    validationMiddleware.validate(updateSupplierSchema),
    wmsSuppliersController.updateSupplier
  )
  .delete(
    requireWmsPermission("manage:suppliers"),
    validationMiddleware.validate(supplierIdParamSchema),
    wmsSuppliersController.deleteSupplier
  );

// Stock Balances, Movements Ledger (read-only) & Manual Cost Revaluation (explicit permission)
wmsRouter.get(
  "/stock/balances",
  requireWmsPermission("read:stock"),
  wmsStockController.listBalances
);
wmsRouter.get(
  "/stock/movements",
  requireWmsPermission("read:stock"),
  wmsStockController.listMovements
);
wmsRouter.get(
  "/stock/revaluations",
  requireWmsPermission("read:stock", "revalue:stockCost"),
  wmsStockController.listRevaluations
);
wmsRouter.get(
  "/stock/products/:productId",
  requireWmsPermission("read:stock"),
  validationMiddleware.validate(stockProductIdParamSchema),
  wmsStockController.getProductStockDetails
);
wmsRouter.post(
  "/stock/revalue",
  requireWmsPermission("revalue:stockCost"),
  validationMiddleware.validate(revalueStockSchema),
  wmsStockController.revalueStock
);

// Goods Receipt Notes (GRN)
wmsRouter
  .route("/receipts")
  .get(
    requireWmsPermission("read:stock", "manage:stockReceipts"),
    wmsGoodsReceiptsController.listReceipts
  )
  .post(
    requireWmsPermission("manage:stockReceipts"),
    validationMiddleware.validate(createGoodsReceiptSchema),
    wmsGoodsReceiptsController.createDraftReceipt
  );
wmsRouter
  .route("/receipts/:id")
  .get(
    requireWmsPermission("read:stock", "manage:stockReceipts"),
    validationMiddleware.validate(goodsReceiptIdParamSchema),
    wmsGoodsReceiptsController.getReceipt
  )
  .patch(
    requireWmsPermission("manage:stockReceipts"),
    validationMiddleware.validate(updateGoodsReceiptSchema),
    wmsGoodsReceiptsController.updateDraftReceipt
  )
  .delete(
    requireWmsPermission("manage:stockReceipts"),
    validationMiddleware.validate(goodsReceiptIdParamSchema),
    wmsGoodsReceiptsController.deleteDraftReceipt
  );
wmsRouter.post(
  "/receipts/:id/confirm",
  requireWmsPermission("manage:stockReceipts"),
  validationMiddleware.validate(goodsReceiptIdParamSchema),
  wmsGoodsReceiptsController.confirmReceipt
);
wmsRouter.post(
  "/receipts/:id/reverse",
  requireWmsPermission("reverse:wmsDocuments"),
  validationMiddleware.validate(reverseGoodsReceiptSchema),
  wmsGoodsReceiptsController.reverseReceipt
);

// Stock Issues
wmsRouter
  .route("/issues")
  .get(
    requireWmsPermission("read:stock", "manage:stockIssues"),
    wmsStockIssuesController.listIssues
  )
  .post(
    requireWmsPermission("manage:stockIssues"),
    validationMiddleware.validate(createStockIssueSchema),
    wmsStockIssuesController.createDraftIssue
  );
wmsRouter
  .route("/issues/:id")
  .get(
    requireWmsPermission("read:stock", "manage:stockIssues"),
    validationMiddleware.validate(stockIssueIdParamSchema),
    wmsStockIssuesController.getIssue
  )
  .patch(
    requireWmsPermission("manage:stockIssues"),
    validationMiddleware.validate(updateStockIssueSchema),
    wmsStockIssuesController.updateDraftIssue
  )
  .delete(
    requireWmsPermission("manage:stockIssues"),
    validationMiddleware.validate(stockIssueIdParamSchema),
    wmsStockIssuesController.deleteDraftIssue
  );
wmsRouter.post(
  "/issues/:id/submit",
  requireWmsPermission("manage:stockIssues"),
  validationMiddleware.validate(stockIssueIdParamSchema),
  wmsStockIssuesController.submitIssueForApproval
);
wmsRouter.post(
  "/issues/:id/reject",
  requireWmsPermission("approve:stockIssues"),
  validationMiddleware.validate(rejectStockIssueSchema),
  wmsStockIssuesController.rejectIssue
);
wmsRouter.post(
  "/issues/:id/approve",
  requireWmsPermission("approve:stockIssues"),
  validationMiddleware.validate(stockIssueIdParamSchema),
  wmsStockIssuesController.approveIssue
);
wmsRouter.post(
  "/issues/:id/confirm",
  requireWmsPermission("manage:stockIssues"),
  validationMiddleware.validate(stockIssueIdParamSchema),
  wmsStockIssuesController.confirmIssue
);
wmsRouter.post(
  "/issues/:id/reverse",
  requireWmsPermission("reverse:wmsDocuments"),
  validationMiddleware.validate(reverseStockIssueSchema),
  wmsStockIssuesController.reverseIssue
);

// Warehouse & Location Transfers
wmsRouter
  .route("/transfers")
  .get(
    requireWmsPermission("read:stock", "manage:stockTransfers"),
    wmsStockTransfersController.listTransfers
  )
  .post(
    requireWmsPermission("manage:stockTransfers"),
    validationMiddleware.validate(createStockTransferSchema),
    wmsStockTransfersController.createDraftTransfer
  );
wmsRouter
  .route("/transfers/:id")
  .get(
    requireWmsPermission("read:stock", "manage:stockTransfers"),
    validationMiddleware.validate(stockTransferIdParamSchema),
    wmsStockTransfersController.getTransfer
  )
  .patch(
    requireWmsPermission("manage:stockTransfers"),
    validationMiddleware.validate(updateStockTransferSchema),
    wmsStockTransfersController.updateDraftTransfer
  );
wmsRouter.post(
  "/transfers/:id/cancel",
  requireWmsPermission("manage:stockTransfers"),
  validationMiddleware.validate(stockTransferIdParamSchema),
  wmsStockTransfersController.cancelTransfer
);
wmsRouter.post(
  "/transfers/:id/dispatch",
  requireWmsPermission("manage:stockTransfers"),
  validationMiddleware.validate(stockTransferIdParamSchema),
  wmsStockTransfersController.dispatchTransfer
);
wmsRouter.post(
  "/transfers/:id/receive",
  requireWmsPermission("manage:stockTransfers"),
  validationMiddleware.validate(receiveStockTransferSchema),
  wmsStockTransfersController.receiveTransfer
);
wmsRouter.post(
  "/transfers/:id/reverse",
  requireWmsPermission("reverse:wmsDocuments"),
  validationMiddleware.validate(reverseStockTransferSchema),
  wmsStockTransfersController.reverseTransfer
);

// Physical Counts
wmsRouter
  .route("/physical-counts")
  .get(
    requireWmsPermission("read:stock", "manage:stockAdjustments", "approve:stockAdjustments"),
    wmsCountsAdjustmentsController.listPhysicalCounts
  )
  .post(
    requireWmsPermission("manage:stockAdjustments"),
    validationMiddleware.validate(createPhysicalCountSchema),
    wmsCountsAdjustmentsController.createPhysicalCount
  );
wmsRouter
  .route("/physical-counts/:id")
  .get(
    requireWmsPermission("read:stock", "manage:stockAdjustments", "approve:stockAdjustments"),
    validationMiddleware.validate(physicalCountIdParamSchema),
    wmsCountsAdjustmentsController.getPhysicalCount
  )
  .patch(
    requireWmsPermission("manage:stockAdjustments"),
    validationMiddleware.validate(updatePhysicalCountSchema),
    wmsCountsAdjustmentsController.updatePhysicalCount
  );
wmsRouter.post(
  "/physical-counts/:id/complete",
  requireWmsPermission("manage:stockAdjustments"),
  validationMiddleware.validate(physicalCountIdParamSchema),
  wmsCountsAdjustmentsController.completePhysicalCount
);
wmsRouter.post(
  "/physical-counts/:id/generate-adjustment",
  requireWmsPermission("manage:stockAdjustments"),
  validationMiddleware.validate(physicalCountIdParamSchema),
  wmsCountsAdjustmentsController.generateAdjustmentFromCount
);

// Stock Adjustments
wmsRouter
  .route("/adjustments")
  .get(
    requireWmsPermission("read:stock", "manage:stockAdjustments", "approve:stockAdjustments"),
    wmsCountsAdjustmentsController.listAdjustments
  )
  .post(
    requireWmsPermission("manage:stockAdjustments"),
    validationMiddleware.validate(createStockAdjustmentSchema),
    wmsCountsAdjustmentsController.createAdjustment
  );
wmsRouter
  .route("/adjustments/:id")
  .get(
    requireWmsPermission("read:stock", "manage:stockAdjustments", "approve:stockAdjustments"),
    validationMiddleware.validate(adjustmentIdParamSchema),
    wmsCountsAdjustmentsController.getAdjustment
  )
  .patch(
    requireWmsPermission("manage:stockAdjustments"),
    validationMiddleware.validate(updateStockAdjustmentSchema),
    wmsCountsAdjustmentsController.updateAdjustment
  );
wmsRouter.post(
  "/adjustments/:id/submit",
  requireWmsPermission("manage:stockAdjustments"),
  validationMiddleware.validate(adjustmentIdParamSchema),
  wmsCountsAdjustmentsController.submitAdjustmentForApproval
);
wmsRouter.post(
  "/adjustments/:id/reject",
  requireWmsPermission("approve:stockAdjustments"),
  validationMiddleware.validate(rejectStockAdjustmentSchema),
  wmsCountsAdjustmentsController.rejectAdjustment
);
wmsRouter.post(
  "/adjustments/:id/approve",
  requireWmsPermission("approve:stockAdjustments"),
  validationMiddleware.validate(adjustmentIdParamSchema),
  wmsCountsAdjustmentsController.approveAdjustment
);
wmsRouter.post(
  "/adjustments/:id/confirm",
  requireWmsPermission("manage:stockAdjustments"),
  validationMiddleware.validate(adjustmentIdParamSchema),
  wmsCountsAdjustmentsController.confirmAdjustment
);
wmsRouter.post(
  "/adjustments/:id/reverse",
  requireWmsPermission("reverse:wmsDocuments"),
  validationMiddleware.validate(reverseStockAdjustmentSchema),
  wmsCountsAdjustmentsController.reverseAdjustment
);

// Returns (Purchase Returns & Issue Returns)
wmsRouter
  .route("/returns")
  .get(
    requireWmsPermission("read:stock", "manage:stockReturns"),
    wmsStockReturnsController.listReturns
  )
  .post(
    requireWmsPermission("manage:stockReturns"),
    validationMiddleware.validate(createStockReturnSchema),
    wmsStockReturnsController.createReturn
  );
wmsRouter
  .route("/returns/:id")
  .get(
    requireWmsPermission("read:stock", "manage:stockReturns"),
    validationMiddleware.validate(stockReturnIdParamSchema),
    wmsStockReturnsController.getReturn
  )
  .patch(
    requireWmsPermission("manage:stockReturns"),
    validationMiddleware.validate(updateStockReturnSchema),
    wmsStockReturnsController.updateReturn
  )
  .delete(
    requireWmsPermission("manage:stockReturns"),
    validationMiddleware.validate(stockReturnIdParamSchema),
    wmsStockReturnsController.deleteReturn
  );
wmsRouter.post(
  "/returns/:id/confirm",
  requireWmsPermission("manage:stockReturns"),
  validationMiddleware.validate(stockReturnIdParamSchema),
  wmsStockReturnsController.confirmReturn
);
wmsRouter.post(
  "/returns/:id/reverse",
  requireWmsPermission("reverse:wmsDocuments"),
  validationMiddleware.validate(reverseStockReturnSchema),
  wmsStockReturnsController.reverseReturn
);

// WMS Analytics Reports
wmsRouter.get(
  "/reports/valuation",
  requireWmsPermission("read:wmsReports", "read:stock"),
  wmsReportsController.getValuationReport
);
wmsRouter.get(
  "/reports/movements",
  requireWmsPermission("read:wmsReports", "read:stock"),
  wmsReportsController.getMovementReport
);
wmsRouter.get(
  "/reports/low-stock",
  requireWmsPermission("read:wmsReports", "read:stock"),
  wmsReportsController.getLowStockReport
);
wmsRouter.get(
  "/reports/warehouse-performance",
  requireWmsPermission("read:wmsReports"),
  wmsReportsController.getWarehousePerformanceReport
);
wmsRouter.get(
  "/reports/revaluations",
  requireWmsPermission("read:wmsReports", "revalue:stockCost"),
  wmsReportsController.getRevaluationReport
);

export default wmsRouter;
