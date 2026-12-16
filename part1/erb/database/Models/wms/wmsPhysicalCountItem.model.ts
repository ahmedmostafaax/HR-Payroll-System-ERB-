import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsPhysicalCountItemAttributes {
  id: number;
  physical_count_id: number;
  product_id: number;
  location_id: number;
  base_unit_id: number;
  expected_qty: number;
  counted_qty: number;
  variance_qty: number;
  unit_cost: number;
  variance_value: number;
  notes: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsPhysicalCountItemCreationAttributes = Optional<
  WmsPhysicalCountItemAttributes,
  "id" | "expected_qty" | "counted_qty" | "variance_qty" | "unit_cost" | "variance_value" | "notes"
>;

class WmsPhysicalCountItem
  extends Model<WmsPhysicalCountItemAttributes, WmsPhysicalCountItemCreationAttributes>
  implements WmsPhysicalCountItemAttributes
{
  public id!: number;
  public physical_count_id!: number;
  public product_id!: number;
  public location_id!: number;
  public base_unit_id!: number;
  public expected_qty!: number;
  public counted_qty!: number;
  public variance_qty!: number;
  public unit_cost!: number;
  public variance_value!: number;
  public notes!: string | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsPhysicalCountItem.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    physical_count_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    location_id: { type: DataTypes.INTEGER, allowNull: false },
    base_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    expected_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    counted_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    variance_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    variance_value: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: true },
  },
  { sequelize, tableName: "wms_physical_count_items", timestamps: true }
);

export default WmsPhysicalCountItem;
