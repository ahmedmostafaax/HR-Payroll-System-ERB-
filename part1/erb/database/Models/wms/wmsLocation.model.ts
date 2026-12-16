import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsLocationAttributes {
  id: number;
  warehouse_id: number;
  parent_location_id?: number | null;
  code: string;
  name: string;
  name_en?: string | null;
  location_type: "receiving" | "storage" | "picking" | "staging" | "quarantine" | "damaged";
  is_default: boolean;
  is_pickable: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsLocationCreationAttributes
  extends Optional<
    WmsLocationAttributes,
    | "id"
    | "parent_location_id"
    | "name_en"
    | "location_type"
    | "is_default"
    | "is_pickable"
    | "is_active"
    | "is_deleted"
    | "created_by"
  > {}

class WmsLocation
  extends Model<WmsLocationAttributes, WmsLocationCreationAttributes>
  implements WmsLocationAttributes
{
  public id!: number;
  public warehouse_id!: number;
  public parent_location_id!: number | null;
  public code!: string;
  public name!: string;
  public name_en!: string | null;
  public location_type!: "receiving" | "storage" | "picking" | "staging" | "quarantine" | "damaged";
  public is_default!: boolean;
  public is_pickable!: boolean;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsLocation.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    parent_location_id: { type: DataTypes.INTEGER, allowNull: true },
    code: { type: DataTypes.STRING(50), allowNull: false },
    name: { type: DataTypes.STRING(200), allowNull: false },
    name_en: { type: DataTypes.STRING(200), allowNull: true },
    location_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "storage" },
    is_default: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_pickable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_locations",
    timestamps: true,
  }
);

export default WmsLocation;
