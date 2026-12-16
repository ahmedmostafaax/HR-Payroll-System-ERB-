import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

export interface CompanyAttributes {
  id: number;
  name: string;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  email?: string | null;
  commercial_register?: string | null;
  tax_number?: string | null;
  website?: string | null;
  notes?: string | null;
  geofence_radius_meters?: number | null;
  isActive: boolean;
  is_deleted: boolean;
  created_by?: number | null;
}

export interface CompanyCreationAttributes
  extends Optional<CompanyAttributes, "id" | "isActive" | "is_deleted"> {}

class Company
  extends Model<CompanyAttributes, CompanyCreationAttributes>
  implements CompanyAttributes
{
  public id!: number;
  public name!: string;
  public address!: string | null;
  public latitude!: number | null;
  public longitude!: number | null;
  public phone!: string | null;
  public email!: string | null;
  public commercial_register!: string | null;
  public tax_number!: string | null;
  public website!: string | null;
  public notes!: string | null;
  public geofence_radius_meters!: number | null;
  public isActive!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Company.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    latitude: {
      type: DataTypes.DECIMAL(10, 8),
      allowNull: true,
      get() {
        const val = this.getDataValue("latitude");
        return val === null || val === undefined ? null : parseFloat(val as any);
      },
    },
    longitude: {
      type: DataTypes.DECIMAL(11, 8),
      allowNull: true,
      get() {
        const val = this.getDataValue("longitude");
        return val === null || val === undefined ? null : parseFloat(val as any);
      },
    },
    phone: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    email: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    commercial_register: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    tax_number: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    website: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    geofence_radius_meters: {
      type: DataTypes.INTEGER,
      defaultValue: 500,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    sequelize: sequelize,
    tableName: "companies",
    timestamps: true,
  }
);

export default Company;
