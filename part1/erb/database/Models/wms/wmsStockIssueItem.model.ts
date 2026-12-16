import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockIssueItemAttributes {
  id: number;
  stock_issue_id: number;
  product_id: number;
  location_id: number;
  input_unit_id: number;
  input_qty: number;
  conversion_factor: number;
  base_qty: number;
  unit_cost: number;
  base_unit_cost: number;
  line_total: number;
  returned_base_qty: number;
  notes: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsStockIssueItemCreationAttributes = Optional<
  WmsStockIssueItemAttributes,
  "id" | "conversion_factor" | "unit_cost" | "base_unit_cost" | "line_total" | "returned_base_qty" | "notes"
>;

class WmsStockIssueItem
  extends Model<WmsStockIssueItemAttributes, WmsStockIssueItemCreationAttributes>
  implements WmsStockIssueItemAttributes
{
  public id!: number;
  public stock_issue_id!: number;
  public product_id!: number;
  public location_id!: number;
  public input_unit_id!: number;
  public input_qty!: number;
  public conversion_factor!: number;
  public base_qty!: number;
  public unit_cost!: number;
  public base_unit_cost!: number;
  public line_total!: number;
  public returned_base_qty!: number;
  public notes!: string | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockIssueItem.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    stock_issue_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    location_id: { type: DataTypes.INTEGER, allowNull: false },
    input_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    conversion_factor: { type: DataTypes.DECIMAL(18, 6), allowNull: false, defaultValue: 1 },
    base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    base_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    line_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    returned_base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: true },
  },
  { sequelize, tableName: "wms_stock_issue_items", timestamps: true }
);

export default WmsStockIssueItem;
