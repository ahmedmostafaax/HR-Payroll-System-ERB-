import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsUnitAttributes {
  id: number;
  company_id?: number | null;
  code: string;
  name: string;
  name_en?: string | null;
  decimal_precision: number;
  is_active: boolean;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsUnitCreationAttributes
  extends Optional<
    WmsUnitAttributes,
    "id" | "company_id" | "name_en" | "decimal_precision" | "is_active" | "is_deleted" | "created_by"
  > {}

class WmsUnit extends Model<WmsUnitAttributes, WmsUnitCreationAttributes> implements WmsUnitAttributes {
  public id!: number;
  public company_id!: number | null;
  public code!: string;
  public name!: string;
  public name_en!: string | null;
  public decimal_precision!: number;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsUnit.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    code: { type: DataTypes.STRING(20), allowNull: false },
    name: { type: DataTypes.STRING(100), allowNull: false },
    name_en: { type: DataTypes.STRING(100), allowNull: true },
    decimal_precision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2 },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_units",
    timestamps: true,
  }
);

export default WmsUnit;
