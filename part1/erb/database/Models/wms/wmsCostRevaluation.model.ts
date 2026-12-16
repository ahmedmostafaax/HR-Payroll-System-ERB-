import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsCostRevaluationAttributes {
  id: number;
  revaluation_number: string;
  warehouse_id: number;
  product_id: number;
  effective_date: Date | string;
  quantity_affected: number | string;
  previous_unit_cost: number | string;
  new_unit_cost: number | string;
  old_total_value: number | string;
  new_total_value: number | string;
  value_difference: number | string;
  reason: string;
  status: "confirmed";
  journal_entry_id?: number | null;
  movement_id?: number | null;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsCostRevaluationCreationAttributes
  extends Optional<
    WmsCostRevaluationAttributes,
    "id" | "status" | "journal_entry_id" | "movement_id" | "created_by"
  > {}

class WmsCostRevaluation
  extends Model<WmsCostRevaluationAttributes, WmsCostRevaluationCreationAttributes>
  implements WmsCostRevaluationAttributes
{
  public id!: number;
  public revaluation_number!: string;
  public warehouse_id!: number;
  public product_id!: number;
  public effective_date!: Date | string;
  public quantity_affected!: number | string;
  public previous_unit_cost!: number | string;
  public new_unit_cost!: number | string;
  public old_total_value!: number | string;
  public new_total_value!: number | string;
  public value_difference!: number | string;
  public reason!: string;
  public status!: "confirmed";
  public journal_entry_id!: number | null;
  public movement_id!: number | null;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsCostRevaluation.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    revaluation_number: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    effective_date: { type: DataTypes.DATEONLY, allowNull: false },
    quantity_affected: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    previous_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    new_unit_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false },
    old_total_value: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    new_total_value: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    value_difference: { type: DataTypes.DECIMAL(14, 2), allowNull: false },
    reason: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "confirmed" },
    journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    movement_id: { type: DataTypes.INTEGER, allowNull: true },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_cost_revaluations",
    timestamps: true,
  }
);

export default WmsCostRevaluation;
