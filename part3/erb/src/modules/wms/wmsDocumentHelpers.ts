import { Transaction } from "sequelize";
import WmsLocation from "../../../database/Models/wms/wmsLocation.model";
import WmsProduct from "../../../database/Models/wms/wmsProduct.model";
import WmsWarehouseProductCost from "../../../database/Models/wms/wmsWarehouseProductCost.model";
import { AppError } from "../../utils/appError";
import { wmsUnitConversionService } from "../../services/wms/wmsUnitConversion.service";
import { round4 } from "../../services/wms/wmsCosting.service";
import { parsePositiveInt } from "./wmsHelpers";

export async function resolveWarehouseLocation(
  warehouseId: number,
  rawLocationId: unknown,
  transaction: Transaction
): Promise<number> {
  if (rawLocationId) {
    const locId = parsePositiveInt(rawLocationId, "location_id");
    const loc = await WmsLocation.findOne({
      where: { id: locId, warehouse_id: warehouseId, is_deleted: false },
      transaction,
    });
    if (!loc || !loc.is_active) {
      throw new AppError(`موقع التخزين (#${locId}) غير تابع للمخزن المحدد أو غير نشط`, 400);
    }
    return loc.id;
  }

  const defaultLoc = await WmsLocation.findOne({
    where: { warehouse_id: warehouseId, is_default: true, is_deleted: false, is_active: true },
    transaction,
  });
  if (defaultLoc) return defaultLoc.id;

  const firstActive = await WmsLocation.findOne({
    where: { warehouse_id: warehouseId, is_deleted: false, is_active: true },
    order: [["id", "ASC"]],
    transaction,
  });
  if (!firstActive) {
    throw new AppError("لا يوجد موقع تخزين نشط لهذا المخزن، يرجى تحديد الموقع", 400);
  }
  return firstActive.id;
}

export async function resolveActiveProductAndConversion(
  productIdRaw: unknown,
  inputUnitIdRaw: unknown,
  inputQtyRaw: unknown,
  transaction: Transaction
): Promise<{
  product: WmsProduct;
  inputUnitId: number;
  conversionFactor: number;
  inputQty: number;
  baseQty: number;
}> {
  const productId = parsePositiveInt(productIdRaw, "product_id");
  const product = await WmsProduct.findOne({
    where: { id: productId, is_deleted: false },
    transaction,
  });
  if (!product || !product.is_active) {
    throw new AppError(`المنتج (#${productId}) غير موجود أو غير نشط`, 400);
  }
  if (product.product_type === "consumable" || !product.track_inventory) {
    throw new AppError(
      `المنتج "${product.name}" (#${product.id}) استهلاكي أو غير خاضع لتتبع المخزون ولا يمكن إدراجه في الحركات المخزنية`,
      400
    );
  }

  const inputUnitId = parsePositiveInt(inputUnitIdRaw, "input_unit_id");
  const conversionFactor = await wmsUnitConversionService.resolveFactor(
    inputUnitId,
    product.base_unit_id,
    product.id,
    transaction
  );

  const inputQty = round4(Number(inputQtyRaw));
  if (!Number.isFinite(inputQty) || inputQty <= 0) {
    throw new AppError("الكمية يجب أن تكون أكبر من صفر", 400);
  }
  const baseQty = round4(inputQty * conversionFactor);
  if (baseQty <= 0) {
    throw new AppError("الكمية المحسوبة بالوحدة الأساسية غير صالحة", 400);
  }

  return { product, inputUnitId, conversionFactor, inputQty, baseQty };
}

export async function getWarehouseCurrentUnitCost(
  warehouseId: number,
  productId: number,
  fallbackStandardCost: number,
  transaction: Transaction
): Promise<number> {
  const whCost = await WmsWarehouseProductCost.findOne({
    where: { warehouse_id: warehouseId, product_id: productId },
    transaction,
  });
  if (whCost && Number(whCost.current_unit_cost) > 0) {
    return round4(Number(whCost.current_unit_cost));
  }
  return round4(Number(fallbackStandardCost || 0));
}
