import { ModelStatic, Op, Transaction } from "sequelize";
import WmsGoodsReceipt from "../../../database/Models/wms/wmsGoodsReceipt.model";
import WmsGoodsReceiptItem from "../../../database/Models/wms/wmsGoodsReceiptItem.model";
import WmsPhysicalCount from "../../../database/Models/wms/wmsPhysicalCount.model";
import WmsPhysicalCountItem from "../../../database/Models/wms/wmsPhysicalCountItem.model";
import WmsStockAdjustment from "../../../database/Models/wms/wmsStockAdjustment.model";
import WmsStockAdjustmentItem from "../../../database/Models/wms/wmsStockAdjustmentItem.model";
import WmsStockBalance from "../../../database/Models/wms/wmsStockBalance.model";
import WmsStockIssue from "../../../database/Models/wms/wmsStockIssue.model";
import WmsStockIssueItem from "../../../database/Models/wms/wmsStockIssueItem.model";
import WmsStockMovement from "../../../database/Models/wms/wmsStockMovement.model";
import WmsStockReturn from "../../../database/Models/wms/wmsStockReturn.model";
import WmsStockReturnItem from "../../../database/Models/wms/wmsStockReturnItem.model";
import WmsStockTransfer from "../../../database/Models/wms/wmsStockTransfer.model";
import WmsStockTransferItem from "../../../database/Models/wms/wmsStockTransferItem.model";
import { AppError } from "../../utils/appError";

const OPEN_DOC_STATUSES = [
  "draft",
  "pending_approval",
  "in_progress",
  "dispatched",
  "in_transit",
  "partially_received",
];

const NON_ZERO_BALANCE_OR = [
  { on_hand_qty: { [Op.ne]: 0 } },
  { incoming_qty: { [Op.ne]: 0 } },
  { reserved_qty: { [Op.ne]: 0 } },
  { outgoing_qty: { [Op.ne]: 0 } },
];

interface ItemHeaderRef {
  itemModel: ModelStatic<any>;
  headerModel: ModelStatic<any>;
  as: string;
}

const DOC_LINE_REFS: ItemHeaderRef[] = [
  { itemModel: WmsGoodsReceiptItem, headerModel: WmsGoodsReceipt, as: "goodsReceipt" },
  { itemModel: WmsStockIssueItem, headerModel: WmsStockIssue, as: "stockIssue" },
  { itemModel: WmsStockTransferItem, headerModel: WmsStockTransfer, as: "stockTransfer" },
  { itemModel: WmsStockAdjustmentItem, headerModel: WmsStockAdjustment, as: "stockAdjustment" },
  { itemModel: WmsPhysicalCountItem, headerModel: WmsPhysicalCount, as: "physicalCount" },
  { itemModel: WmsStockReturnItem, headerModel: WmsStockReturn, as: "stockReturn" },
];

async function hasDocLinesMatching(
  lineWhere: Record<string, unknown>,
  openOnly: boolean,
  transaction: Transaction
): Promise<boolean> {
  const headerWhere: Record<string, unknown> = { is_deleted: false };
  if (openOnly) {
    headerWhere.status = { [Op.in]: OPEN_DOC_STATUSES };
  }

  for (const ref of DOC_LINE_REFS) {
    const count = await ref.itemModel.count({
      where: lineWhere,
      include: [
        {
          model: ref.headerModel,
          as: ref.as,
          attributes: [],
          where: headerWhere,
          required: true,
        },
      ],
      transaction,
    });
    if (count > 0) return true;
  }
  return false;
}

export async function assertProductBaseUnitEditable(
  productId: number,
  transaction: Transaction
): Promise<void> {
  const movCount = await WmsStockMovement.count({
    where: { product_id: productId },
    transaction,
  });
  if (movCount > 0) {
    throw new AppError(
      "لا يمكن تغيير الوحدة الأساسية لمنتج مسجل عليه حركات مخزنية",
      400
    );
  }

  const nonZeroBalCount = await WmsStockBalance.count({
    where: { product_id: productId, [Op.or]: NON_ZERO_BALANCE_OR },
    transaction,
  });
  if (nonZeroBalCount > 0) {
    throw new AppError(
      "لا يمكن تغيير الوحدة الأساسية لمنتج لديه أرصدة أو كميات قيد التنفيذ",
      400
    );
  }

  if (await hasDocLinesMatching({ product_id: productId }, false, transaction)) {
    throw new AppError(
      "لا يمكن تغيير الوحدة الأساسية لمنتج مرتبط بمستندات مخزنية قائمة",
      400
    );
  }
}

export async function assertProductDeletable(
  productId: number,
  transaction: Transaction
): Promise<void> {
  const nonZeroBalCount = await WmsStockBalance.count({
    where: { product_id: productId, [Op.or]: NON_ZERO_BALANCE_OR },
    transaction,
  });
  if (nonZeroBalCount > 0) {
    throw new AppError(
      "لا يمكن حذف منتج لديه أرصدة مخزنية أو كميات قيد التحويل",
      409
    );
  }

  const movCount = await WmsStockMovement.count({
    where: { product_id: productId },
    transaction,
  });
  if (movCount > 0) {
    throw new AppError(
      "لا يمكن حذف منتج مسجل عليه حركات مخزنية؛ يمكنك تعطيله (is_active=false) بدلاً من الحذف",
      409
    );
  }

  if (await hasDocLinesMatching({ product_id: productId }, true, transaction)) {
    throw new AppError(
      "لا يمكن حذف منتج مرتبط بمستندات مسودة أو قيد التنفيذ",
      409
    );
  }
}

export async function assertWarehouseDeletable(
  warehouseId: number,
  transaction: Transaction
): Promise<void> {
  const nonZeroBalCount = await WmsStockBalance.count({
    where: { warehouse_id: warehouseId, [Op.or]: NON_ZERO_BALANCE_OR },
    transaction,
  });
  if (nonZeroBalCount > 0) {
    throw new AppError(
      "لا يمكن حذف مخزن يحتوي على أرصدة أو كميات قيد التحويل",
      409
    );
  }

  const movCount = await WmsStockMovement.count({
    where: { warehouse_id: warehouseId },
    transaction,
  });
  if (movCount > 0) {
    throw new AppError(
      "لا يمكن حذف مخزن مسجل عليه حركات مخزنية تاريخية؛ يمكنك تعطيله بدلاً من الحذف",
      409
    );
  }

  const singleWhModels: ModelStatic<any>[] = [
    WmsGoodsReceipt,
    WmsStockIssue,
    WmsStockAdjustment,
    WmsPhysicalCount,
    WmsStockReturn,
  ];
  for (const model of singleWhModels) {
    const openCount = await model.count({
      where: {
        warehouse_id: warehouseId,
        is_deleted: false,
        status: { [Op.in]: OPEN_DOC_STATUSES },
      },
      transaction,
    });
    if (openCount > 0) {
      throw new AppError(
        "لا يمكن حذف مخزن مرتبط بمستندات مسودة أو قيد التنفيذ",
        409
      );
    }
  }

  const openTransfers = await WmsStockTransfer.count({
    where: {
      is_deleted: false,
      status: { [Op.in]: OPEN_DOC_STATUSES },
      [Op.or]: [
        { source_warehouse_id: warehouseId },
        { destination_warehouse_id: warehouseId },
      ],
    },
    transaction,
  });
  if (openTransfers > 0) {
    throw new AppError(
      "لا يمكن حذف مخزن مرتبط بتحويلات مسودة أو قيد النقل",
      409
    );
  }
}

export async function assertLocationDeletable(
  locationId: number,
  transaction: Transaction
): Promise<void> {
  const nonZeroBalCount = await WmsStockBalance.count({
    where: { location_id: locationId, [Op.or]: NON_ZERO_BALANCE_OR },
    transaction,
  });
  if (nonZeroBalCount > 0) {
    throw new AppError(
      "لا يمكن حذف موقع تخزين يحتوي على أرصدة أو كميات واردة قيد التحويل",
      409
    );
  }

  const movCount = await WmsStockMovement.count({
    where: { location_id: locationId },
    transaction,
  });
  if (movCount > 0) {
    throw new AppError(
      "لا يمكن حذف موقع تخزين مسجل عليه حركات مخزنية؛ يمكنك تعطيله بدلاً من الحذف",
      409
    );
  }

  const locLineRefs: ItemHeaderRef[] = DOC_LINE_REFS.filter(
    (r) => r.itemModel !== WmsStockTransferItem
  );
  for (const ref of locLineRefs) {
    const count = await ref.itemModel.count({
      where: { location_id: locationId },
      include: [
        {
          model: ref.headerModel,
          as: ref.as,
          attributes: [],
          where: { is_deleted: false, status: { [Op.in]: OPEN_DOC_STATUSES } },
          required: true,
        },
      ],
      transaction,
    });
    if (count > 0) {
      throw new AppError(
        "لا يمكن حذف موقع تخزين مرتبط ببنود مستندات مسودة أو قيد التنفيذ",
        409
      );
    }
  }

  const transferLineCount = await WmsStockTransferItem.count({
    where: {
      [Op.or]: [
        { source_location_id: locationId },
        { destination_location_id: locationId },
      ],
    },
    include: [
      {
        model: WmsStockTransfer,
        as: "stockTransfer",
        attributes: [],
        where: { is_deleted: false, status: { [Op.in]: OPEN_DOC_STATUSES } },
        required: true,
      },
    ],
    transaction,
  });
  if (transferLineCount > 0) {
    throw new AppError(
      "لا يمكن حذف موقع تخزين مرتبط بتحويلات مسودة أو قيد النقل",
      409
    );
  }
}
