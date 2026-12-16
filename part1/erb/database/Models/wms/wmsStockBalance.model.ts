import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockBalanceAttributes {
  id: number;
  warehouse_id: number;
  location_id: number;
  product_id: number;
  on_hand_qty: number | string;
  reserved_qty: number | string;
  incoming_qty: number | string;
  outgoing_qty: number | string;
  avg_unit_cost: number | string;
  total_value: number | string;
  last_movement_id?: number | null;
  last_movement_at?: Date | null;
  version: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsStockBalanceCreationAttributes
  extends Optional<
    WmsStockBalanceAttributes,
    | "id"
    | "on_hand_qty"
    | "reserved_qty"
    | "incoming_qty"
    | "outgoing_qty"
    | "avg_unit_cost"
    | "total_value"
    | "last_movement_id"
    | "last_movement_at"
    | "version"
  > {}

class WmsStockBalance
  extends Model<WmsStockBalanceAttributes, WmsStockBalanceCreationAttributes>
  implements WmsStockBalanceAttributes
{
  public id!: number;
  public warehouse_id!: number;
  public location_id!: number;
  public product_id!: number;
  public on_hand_qty!: number | string;
  public reserved_qty!: number | string;
  public incoming_qty!: number | string;
  public outgoing_qty!: number | string;
  public avg_unit_cost!: number | string;
  public total_value!: number | string;
  public last_movement_id!: number | null;
  public last_movement_at!: Date | null;
  public version!: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockBalance.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    location_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    on_hand_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    reserved_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    incoming_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    outgoing_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    avg_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    total_value: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    last_movement_id: { type: DataTypes.INTEGER, allowNull: true },
    last_movement_at: { type: DataTypes.DATE, allowNull: true },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  {
    sequelize,
    tableName: "wms_stock_balances",
    timestamps: true,
  }
);

export default WmsStockBalance;
