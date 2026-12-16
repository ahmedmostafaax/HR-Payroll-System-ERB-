import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsWarehouseAttributes {
  id: number;
  code: string;
  name: string;
  name_en?: string | null;
  warehouse_type: "main" | "branch" | "transit" | "quarantine";
  company_id?: number | null;
  work_location_id?: number | null;
  manager_employee_id?: number | null;
  address?: string | null;
  phone?: string | null;
  allow_negative_stock?: boolean | null;
  is_active: boolean;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsWarehouseCreationAttributes
  extends Optional<
    WmsWarehouseAttributes,
    | "id"
    | "name_en"
    | "warehouse_type"
    | "company_id"
    | "work_location_id"
    | "manager_employee_id"
    | "address"
    | "phone"
    | "allow_negative_stock"
    | "is_active"
    | "is_deleted"
    | "created_by"
  > {}

class WmsWarehouse
  extends Model<WmsWarehouseAttributes, WmsWarehouseCreationAttributes>
  implements WmsWarehouseAttributes
{
  public id!: number;
  public code!: string;
  public name!: string;
  public name_en!: string | null;
  public warehouse_type!: "main" | "branch" | "transit" | "quarantine";
  public company_id!: number | null;
  public work_location_id!: number | null;
  public manager_employee_id!: number | null;
  public address!: string | null;
  public phone!: string | null;
  public allow_negative_stock!: boolean | null;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsWarehouse.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(30), allowNull: false },
    name: { type: DataTypes.STRING(200), allowNull: false },
    name_en: { type: DataTypes.STRING(200), allowNull: true },
    warehouse_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "main" },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    work_location_id: { type: DataTypes.INTEGER, allowNull: true },
    manager_employee_id: { type: DataTypes.INTEGER, allowNull: true },
    address: { type: DataTypes.TEXT, allowNull: true },
    phone: { type: DataTypes.STRING(50), allowNull: true },
    allow_negative_stock: { type: DataTypes.BOOLEAN, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_warehouses",
    timestamps: true,
  }
);

export default WmsWarehouse;
