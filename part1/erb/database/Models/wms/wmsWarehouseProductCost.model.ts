import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsWarehouseProductCostAttributes {
  id: number;
  warehouse_id: number;
  product_id: number;
  total_on_hand_qty: number | string;
  current_unit_cost: number | string;
  total_value: number | string;
  last_movement_id?: number | null;
  last_revaluation_id?: number | null;
  version: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsWarehouseProductCostCreationAttributes
  extends Optional<
    WmsWarehouseProductCostAttributes,
    | "id"
    | "total_on_hand_qty"
    | "current_unit_cost"
    | "total_value"
    | "last_movement_id"
    | "last_revaluation_id"
    | "version"
  > {}

class WmsWarehouseProductCost
  extends Model<WmsWarehouseProductCostAttributes, WmsWarehouseProductCostCreationAttributes>
  implements WmsWarehouseProductCostAttributes
{
  public id!: number;
  public warehouse_id!: number;
  public product_id!: number;
  public total_on_hand_qty!: number | string;
  public current_unit_cost!: number | string;
  public total_value!: number | string;
  public last_movement_id!: number | null;
  public last_revaluation_id!: number | null;
  public version!: number;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsWarehouseProductCost.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    total_on_hand_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    current_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    total_value: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    last_movement_id: { type: DataTypes.INTEGER, allowNull: true },
    last_revaluation_id: { type: DataTypes.INTEGER, allowNull: true },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  {
    sequelize,
    tableName: "wms_warehouse_product_costs",
    timestamps: true,
  }
);

export default WmsWarehouseProductCost;
