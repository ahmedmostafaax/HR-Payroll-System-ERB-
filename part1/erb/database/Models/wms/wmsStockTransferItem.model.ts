import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockTransferItemAttributes {
  id: number;
  stock_transfer_id: number;
  product_id: number;
  source_location_id: number;
  destination_location_id: number;
  input_unit_id: number;
  requested_input_qty: number;
  dispatched_input_qty: number;
  received_input_qty: number;
  damaged_input_qty: number;
  conversion_factor: number;
  requested_base_qty: number;
  dispatched_base_qty: number;
  received_base_qty: number;
  damaged_base_qty: number;
  dispatched_base_unit_cost: number;
  dispatched_total_cost: number;
  received_total_cost: number;
  damaged_total_cost: number;
  notes: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsStockTransferItemCreationAttributes = Optional<
  WmsStockTransferItemAttributes,
  | "id"
  | "dispatched_input_qty"
  | "received_input_qty"
  | "damaged_input_qty"
  | "conversion_factor"
  | "dispatched_base_qty"
  | "received_base_qty"
  | "damaged_base_qty"
  | "dispatched_base_unit_cost"
  | "dispatched_total_cost"
  | "received_total_cost"
  | "damaged_total_cost"
  | "notes"
>;

class WmsStockTransferItem
  extends Model<WmsStockTransferItemAttributes, WmsStockTransferItemCreationAttributes>
  implements WmsStockTransferItemAttributes
{
  public id!: number;
  public stock_transfer_id!: number;
  public product_id!: number;
  public source_location_id!: number;
  public destination_location_id!: number;
  public input_unit_id!: number;
  public requested_input_qty!: number;
  public dispatched_input_qty!: number;
  public received_input_qty!: number;
  public damaged_input_qty!: number;
  public conversion_factor!: number;
  public requested_base_qty!: number;
  public dispatched_base_qty!: number;
  public received_base_qty!: number;
  public damaged_base_qty!: number;
  public dispatched_base_unit_cost!: number;
  public dispatched_total_cost!: number;
  public received_total_cost!: number;
  public damaged_total_cost!: number;
  public notes!: string | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockTransferItem.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    stock_transfer_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    source_location_id: { type: DataTypes.INTEGER, allowNull: false },
    destination_location_id: { type: DataTypes.INTEGER, allowNull: false },
    input_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    requested_input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    dispatched_input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    received_input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    damaged_input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    conversion_factor: { type: DataTypes.DECIMAL(18, 6), allowNull: false, defaultValue: 1 },
    requested_base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    dispatched_base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    received_base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    damaged_base_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    dispatched_base_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    dispatched_total_cost: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    received_total_cost: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    damaged_total_cost: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    notes: { type: DataTypes.TEXT, allowNull: true },
  },
  { sequelize, tableName: "wms_stock_transfer_items", timestamps: true }
);

export default WmsStockTransferItem;
