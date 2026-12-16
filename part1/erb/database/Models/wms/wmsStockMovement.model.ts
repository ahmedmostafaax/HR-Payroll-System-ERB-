import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockMovementAttributes {
  id: number;
  movement_number: string;
  movement_type: string;
  direction: "in" | "out" | "reval";
  warehouse_id: number;
  location_id?: number | null;
  product_id: number;
  input_unit_id: number;
  input_qty: number | string;
  conversion_factor: number | string;
  qty_base: number | string;
  signed_qty_base: number | string;
  unit_cost: number | string;
  total_cost: number | string;
  balance_before_qty: number | string;
  balance_after_qty: number | string;
  balance_after_avg_cost: number | string;
  reference_type: string;
  reference_id: number;
  reference_line_id?: number | null;
  reversal_of_movement_id?: number | null;
  idempotency_key: string;
  posting_date: Date | string;
  posted_at: Date;
  created_by?: number | null;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsStockMovementCreationAttributes
  extends Optional<
    WmsStockMovementAttributes,
    | "id"
    | "location_id"
    | "conversion_factor"
    | "reference_line_id"
    | "reversal_of_movement_id"
    | "posted_at"
    | "created_by"
    | "notes"
  > {}

class WmsStockMovement
  extends Model<WmsStockMovementAttributes, WmsStockMovementCreationAttributes>
  implements WmsStockMovementAttributes
{
  public id!: number;
  public movement_number!: string;
  public movement_type!: string;
  public direction!: "in" | "out" | "reval";
  public warehouse_id!: number;
  public location_id!: number | null;
  public product_id!: number;
  public input_unit_id!: number;
  public input_qty!: number | string;
  public conversion_factor!: number | string;
  public qty_base!: number | string;
  public signed_qty_base!: number | string;
  public unit_cost!: number | string;
  public total_cost!: number | string;
  public balance_before_qty!: number | string;
  public balance_after_qty!: number | string;
  public balance_after_avg_cost!: number | string;
  public reference_type!: string;
  public reference_id!: number;
  public reference_line_id!: number | null;
  public reversal_of_movement_id!: number | null;
  public idempotency_key!: string;
  public posting_date!: Date | string;
  public posted_at!: Date;
  public created_by!: number | null;
  public notes!: string | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockMovement.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    movement_number: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    movement_type: { type: DataTypes.STRING(40), allowNull: false },
    direction: { type: DataTypes.STRING(10), allowNull: false },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    location_id: { type: DataTypes.INTEGER, allowNull: true },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    input_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    input_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    conversion_factor: { type: DataTypes.DECIMAL(18, 6), allowNull: false, defaultValue: 1 },
    qty_base: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    signed_qty_base: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    total_cost: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    balance_before_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    balance_after_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    balance_after_avg_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    reference_type: { type: DataTypes.STRING(40), allowNull: false },
    reference_id: { type: DataTypes.INTEGER, allowNull: false },
    reference_line_id: { type: DataTypes.INTEGER, allowNull: true },
    reversal_of_movement_id: { type: DataTypes.INTEGER, allowNull: true },
    idempotency_key: { type: DataTypes.STRING(140), allowNull: false, unique: true },
    posting_date: { type: DataTypes.DATEONLY, allowNull: false },
    posted_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_stock_movements",
    timestamps: true,
  }
);

export default WmsStockMovement;
