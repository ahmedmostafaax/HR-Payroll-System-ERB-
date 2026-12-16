import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockAdjustmentItemAttributes {
  id: number;
  stock_adjustment_id: number;
  product_id: number;
  location_id: number;
  input_unit_id: number;
  direction: "in" | "out";
  input_qty: number;
  conversion_factor: number;
  base_qty: number;
  unit_cost: number;
  base_unit_cost: number;
  line_total: number;
  notes: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsStockAdjustmentItemCreationAttributes = Optional<
  WmsStockAdjustmentItemAttributes,
  "id" | "direction" | "conversion_factor" | "unit_cost" | "base_unit_cost" | "line_total" | "notes"
>;

class WmsStockAdjustmentItem
  extends Model<WmsStockAdjustmentItemAttributes, WmsStockAdjustmentItemCreationAttributes>
  implements WmsStockAdjustmentItemAttributes
{
  public id!: number;
  public stock_adjustment_id!: number;
  public product_id!: number;
  public location_id!: number;
  public input_unit_id!: number;
  public direction!: "in" | "out";
  public input_qty!: number;
  public conversion_factor!: number;
  public base_qty!: number;
  public unit_cost!: number;
  public base_unit_cost!: number;
  public line_total!: number;
  public notes!: string | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockAdjustmentItem.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    stock_adjustment_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    location_id: { type: DataTypes.INTEGER, allowNull: false },
    input_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    direction: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "in" },
    input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    conversion_factor: { type: DataTypes.DECIMAL(18, 6), allowNull: false, defaultValue: 1 },
    base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    base_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    line_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: true },
  },
  { sequelize, tableName: "wms_stock_adjustment_items", timestamps: true }
);

export default WmsStockAdjustmentItem;
