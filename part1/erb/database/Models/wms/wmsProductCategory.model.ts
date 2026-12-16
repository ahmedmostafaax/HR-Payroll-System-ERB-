import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsProductCategoryAttributes {
  id: number;
  company_id?: number | null;
  parent_id?: number | null;
  code: string;
  name: string;
  name_en?: string | null;
  inventory_account_id?: number | null;
  cogs_account_id?: number | null;
  adjustment_account_id?: number | null;
  is_active: boolean;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsProductCategoryCreationAttributes
  extends Optional<
    WmsProductCategoryAttributes,
    | "id"
    | "company_id"
    | "parent_id"
    | "name_en"
    | "inventory_account_id"
    | "cogs_account_id"
    | "adjustment_account_id"
    | "is_active"
    | "is_deleted"
    | "created_by"
  > {}

class WmsProductCategory
  extends Model<WmsProductCategoryAttributes, WmsProductCategoryCreationAttributes>
  implements WmsProductCategoryAttributes
{
  public id!: number;
  public company_id!: number | null;
  public parent_id!: number | null;
  public code!: string;
  public name!: string;
  public name_en!: string | null;
  public inventory_account_id!: number | null;
  public cogs_account_id!: number | null;
  public adjustment_account_id!: number | null;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsProductCategory.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    parent_id: { type: DataTypes.INTEGER, allowNull: true },
    code: { type: DataTypes.STRING(30), allowNull: false },
    name: { type: DataTypes.STRING(200), allowNull: false },
    name_en: { type: DataTypes.STRING(200), allowNull: true },
    inventory_account_id: { type: DataTypes.INTEGER, allowNull: true },
    cogs_account_id: { type: DataTypes.INTEGER, allowNull: true },
    adjustment_account_id: { type: DataTypes.INTEGER, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_product_categories",
    timestamps: true,
  }
);

export default WmsProductCategory;
