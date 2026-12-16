import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsGoodsReceiptItemAttributes {
  id: number;
  goods_receipt_id: number;
  product_id: number;
  location_id: number;
  input_unit_id: number;
  input_qty: number | string;
  conversion_factor: number | string;
  base_qty: number | string;
  unit_cost: number | string;
  base_unit_cost: number | string;
  line_total: number | string;
  returned_base_qty: number | string;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsGoodsReceiptItemCreationAttributes
  extends Optional<
    WmsGoodsReceiptItemAttributes,
    "id" | "conversion_factor" | "base_unit_cost" | "returned_base_qty" | "notes"
  > {}

class WmsGoodsReceiptItem
  extends Model<WmsGoodsReceiptItemAttributes, WmsGoodsReceiptItemCreationAttributes>
  implements WmsGoodsReceiptItemAttributes
{
  public id!: number;
  public goods_receipt_id!: number;
  public product_id!: number;
  public location_id!: number;
  public input_unit_id!: number;
  public input_qty!: number | string;
  public conversion_factor!: number | string;
  public base_qty!: number | string;
  public unit_cost!: number | string;
  public base_unit_cost!: number | string;
  public line_total!: number | string;
  public returned_base_qty!: number | string;
  public notes!: string | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsGoodsReceiptItem.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    goods_receipt_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    location_id: { type: DataTypes.INTEGER, allowNull: false },
    input_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    conversion_factor: { type: DataTypes.DECIMAL(18, 6), allowNull: false, defaultValue: 1 },
    base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    base_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    line_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    returned_base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_goods_receipt_items",
    timestamps: true,
  }
);

export default WmsGoodsReceiptItem;
