import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsUnitConversionAttributes {
  id: number;
  product_id?: number | null;
  from_unit_id: number;
  to_unit_id: number;
  conversion_factor: number | string;
  is_active: boolean;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsUnitConversionCreationAttributes
  extends Optional<
    WmsUnitConversionAttributes,
    "id" | "product_id" | "is_active" | "is_deleted" | "created_by"
  > {}

class WmsUnitConversion
  extends Model<WmsUnitConversionAttributes, WmsUnitConversionCreationAttributes>
  implements WmsUnitConversionAttributes
{
  public id!: number;
  public product_id!: number | null;
  public from_unit_id!: number;
  public to_unit_id!: number;
  public conversion_factor!: number | string;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsUnitConversion.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    product_id: { type: DataTypes.INTEGER, allowNull: true },
    from_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    to_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    conversion_factor: { type: DataTypes.DECIMAL(18, 6), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_unit_conversions",
    timestamps: true,
  }
);

export default WmsUnitConversion;
