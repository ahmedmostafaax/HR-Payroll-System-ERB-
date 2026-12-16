import { Op, Transaction } from "sequelize";
import WmsUnit from "../../../database/Models/wms/wmsUnit.model";
import WmsUnitConversion from "../../../database/Models/wms/wmsUnitConversion.model";
import { AppError } from "../../utils/appError";

export class WmsUnitConversionService {
  /**
   * Resolves multiplier M such that: qty_in_toUnit = qty_in_fromUnit * M.
   * Priority:
   *  1. Same unit -> 1
   *  2. Product-specific direct conversion (from -> to)
   *  3. Product-specific inverse conversion (to -> from) => 1 / factor
   *  4. Global direct conversion (from -> to)
   *  5. Global inverse conversion (to -> from) => 1 / factor
   */
  async resolveFactor(
    fromUnitId: number,
    toUnitId: number,
    productId?: number | null,
    transaction?: Transaction
  ): Promise<number> {
    if (fromUnitId === toUnitId) return 1;

    const candidates = await WmsUnitConversion.findAll({
      where: {
        is_deleted: false,
        is_active: true,
        [Op.or]: [
          ...(productId ? [{ product_id: productId }] : []),
          { product_id: null },
        ],
      },
      transaction,
    });

    const filtered = candidates.filter(
      (c) =>
        (productId ? c.product_id === productId || c.product_id === null : c.product_id === null) &&
        ((c.from_unit_id === fromUnitId && c.to_unit_id === toUnitId) ||
          (c.from_unit_id === toUnitId && c.to_unit_id === fromUnitId))
    );

    // Priority order
    const pick =
      filtered.find((c) => c.product_id === productId && c.from_unit_id === fromUnitId) ||
      filtered.find((c) => c.product_id === productId && c.to_unit_id === fromUnitId) ||
      filtered.find((c) => c.product_id === null && c.from_unit_id === fromUnitId) ||
      filtered.find((c) => c.product_id === null && c.to_unit_id === fromUnitId);

    if (!pick) {
      const [fromU, toU] = await Promise.all([
        WmsUnit.findByPk(fromUnitId, { transaction }),
        WmsUnit.findByPk(toUnitId, { transaction }),
      ]);
      throw new AppError(
        `لا يوجد معامل تحويل معرف بين الوحدة (${fromU?.name ?? fromUnitId}) والوحدة الأساسية (${toU?.name ?? toUnitId})`,
        400
      );
    }

    const rawFactor = Number(pick.conversion_factor);
    if (!Number.isFinite(rawFactor) || rawFactor <= 0) {
      throw new AppError("معامل تحويل الوحدة غير صالح", 400);
    }

    if (pick.from_unit_id === fromUnitId && pick.to_unit_id === toUnitId) {
      return Number(rawFactor.toFixed(6));
    }

    return Number((1 / rawFactor).toFixed(6));
  }
}

export const wmsUnitConversionService = new WmsUnitConversionService();
