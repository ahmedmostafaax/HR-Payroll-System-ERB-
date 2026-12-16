import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsPhysicalCountAttributes {
  id: number;
  count_number: string;
  company_id: number | null;
  warehouse_id: number;
  count_date: string;
  status: "draft" | "completed" | "adjusted" | "cancelled";
  generated_adjustment_id: number | null;
  completed_by: number | null;
  completed_at: Date | null;
  notes: string | null;
  is_deleted: boolean;
  created_by: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsPhysicalCountCreationAttributes = Optional<
  WmsPhysicalCountAttributes,
  | "id"
  | "company_id"
  | "status"
  | "generated_adjustment_id"
  | "completed_by"
  | "completed_at"
  | "notes"
  | "is_deleted"
  | "created_by"
>;

class WmsPhysicalCount
  extends Model<WmsPhysicalCountAttributes, WmsPhysicalCountCreationAttributes>
  implements WmsPhysicalCountAttributes
{
  public id!: number;
  public count_number!: string;
  public company_id!: number | null;
  public warehouse_id!: number;
  public count_date!: string;
  public status!: "draft" | "completed" | "adjusted" | "cancelled";
  public generated_adjustment_id!: number | null;
  public completed_by!: number | null;
  public completed_at!: Date | null;
  public notes!: string | null;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsPhysicalCount.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    count_number: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    count_date: { type: DataTypes.DATEONLY, allowNull: false },
    status: { type: DataTypes.STRING(25), allowNull: false, defaultValue: "draft" },
    generated_adjustment_id: { type: DataTypes.INTEGER, allowNull: true },
    completed_by: { type: DataTypes.INTEGER, allowNull: true },
    completed_at: { type: DataTypes.DATE, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  { sequelize, tableName: "wms_physical_counts", timestamps: true }
);

export default WmsPhysicalCount;
