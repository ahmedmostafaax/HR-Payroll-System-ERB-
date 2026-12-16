import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsWarehouseAssignmentAttributes {
  id: number;
  user_id: number;
  warehouse_id?: number | null;
  company_id?: number | null;
  wms_role: "WAREHOUSE_MANAGER";
  all_warehouses: boolean;
  permissions_json: string[];
  notes?: string | null;
  is_active: boolean;
  is_deleted: boolean;
  assigned_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsWarehouseAssignmentCreationAttributes
  extends Optional<
    WmsWarehouseAssignmentAttributes,
    | "id"
    | "warehouse_id"
    | "company_id"
    | "wms_role"
    | "all_warehouses"
    | "permissions_json"
    | "notes"
    | "is_active"
    | "is_deleted"
    | "assigned_by"
  > {}

class WmsWarehouseAssignment
  extends Model<WmsWarehouseAssignmentAttributes, WmsWarehouseAssignmentCreationAttributes>
  implements WmsWarehouseAssignmentAttributes
{
  public id!: number;
  public user_id!: number;
  public warehouse_id!: number | null;
  public company_id!: number | null;
  public wms_role!: "WAREHOUSE_MANAGER";
  public all_warehouses!: boolean;
  public permissions_json!: string[];
  public notes!: string | null;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public assigned_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsWarehouseAssignment.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    wms_role: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "WAREHOUSE_MANAGER",
    },
    all_warehouses: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    permissions_json: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    assigned_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_warehouse_assignments",
    timestamps: true,
  }
);

export default WmsWarehouseAssignment;
