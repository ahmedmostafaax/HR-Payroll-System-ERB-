import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsProductAttributes {
  id: number;
  company_id?: number | null;
  sku: string;
  barcode?: string | null;
  name: string;
  name_en?: string | null;
  description?: string | null;
  category_id?: number | null;
  base_unit_id: number;
  product_type: "storable" | "consumable";
  track_inventory: boolean;
  costing_method: "weighted_average" | "fifo";
  standard_cost: number | string;
  selling_price: number | string;
  last_purchase_cost: number | string;
  reorder_point: number | string;
  reorder_qty: number | string;
  min_stock_qty: number | string;
  max_stock_qty?: number | string | null;
  image_url?: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsProductCreationAttributes
  extends Optional<
    WmsProductAttributes,
    | "id"
    | "company_id"
    | "barcode"
    | "name_en"
    | "description"
    | "category_id"
    | "product_type"
    | "track_inventory"
    | "costing_method"
    | "standard_cost"
    | "selling_price"
    | "last_purchase_cost"
    | "reorder_point"
    | "reorder_qty"
    | "min_stock_qty"
    | "max_stock_qty"
    | "image_url"
    | "is_active"
    | "is_deleted"
    | "created_by"
  > {}

class WmsProduct
  extends Model<WmsProductAttributes, WmsProductCreationAttributes>
  implements WmsProductAttributes
{
  public id!: number;
  public company_id!: number | null;
  public sku!: string;
  public barcode!: string | null;
  public name!: string;
  public name_en!: string | null;
  public description!: string | null;
  public category_id!: number | null;
  public base_unit_id!: number;
  public product_type!: "storable" | "consumable";
  public track_inventory!: boolean;
  public costing_method!: "weighted_average" | "fifo";
  public standard_cost!: number | string;
  public selling_price!: number | string;
  public last_purchase_cost!: number | string;
  public reorder_point!: number | string;
  public reorder_qty!: number | string;
  public min_stock_qty!: number | string;
  public max_stock_qty!: number | string | null;
  public image_url!: string | null;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsProduct.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    sku: { type: DataTypes.STRING(60), allowNull: false },
    barcode: { type: DataTypes.STRING(100), allowNull: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    name_en: { type: DataTypes.STRING(255), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    category_id: { type: DataTypes.INTEGER, allowNull: true },
    base_unit_id: { type: DataTypes.INTEGER, allowNull: false },
    product_type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "storable" },
    track_inventory: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    costing_method: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "weighted_average",
    },
    standard_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    selling_price: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    last_purchase_cost: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    reorder_point: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    reorder_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    min_stock_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
    max_stock_qty: { type: DataTypes.DECIMAL(14, 4), allowNull: true },
    image_url: { type: DataTypes.TEXT, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_products",
    timestamps: true,
  }
);

export default WmsProduct;
