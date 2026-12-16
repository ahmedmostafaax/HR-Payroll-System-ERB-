import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

export interface WorkLocationAttributes {
  id: number;
  company_id?: number | null;
  department_id?: number | null;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  is_active: boolean;
  is_deleted: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WorkLocationCreationAttributes
  extends Optional<WorkLocationAttributes, "id" | "radius_meters" | "is_active" | "is_deleted"> {}

class WorkLocation
  extends Model<WorkLocationAttributes, WorkLocationCreationAttributes>
  implements WorkLocationAttributes
{
  public id!: number;
  public company_id!: number | null;
  public department_id!: number | null;
  public name!: string;
  public latitude!: number;
  public longitude!: number;
  public radius_meters!: number;
  public is_active!: boolean;
  public is_deleted!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WorkLocation.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    company_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    department_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    latitude: {
      type: DataTypes.DECIMAL(10, 8),
      allowNull: false,
      get() {
        const val = this.getDataValue("latitude");
        return val === null || val === undefined ? 0 : parseFloat(val as any);
      },
    },
    longitude: {
      type: DataTypes.DECIMAL(11, 8),
      allowNull: false,
      get() {
        const val = this.getDataValue("longitude");
        return val === null || val === undefined ? 0 : parseFloat(val as any);
      },
    },
    radius_meters: {
      type: DataTypes.INTEGER,
      defaultValue: 500,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: "work_locations",
    timestamps: true,
  }
);

export default WorkLocation;
