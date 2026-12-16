import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsSettingsAttributes {
  id: number;
  company_id?: number | null;
  default_costing_method: "weighted_average" | "fifo";
  allow_negative_stock: boolean;
  require_issue_approval: boolean;
  require_adjustment_approval: boolean;
  two_step_transfer: boolean;
  grn_accounting_mode: "grni" | "ap";
  auto_post_gl: boolean;
  inventory_account_code: string;
  grni_account_code: string;
  ap_account_code: string;
  cogs_account_code: string;
  adjustment_loss_account_code: string;
  adjustment_gain_account_code: string;
  in_transit_account_code: string;
  opening_balance_equity_code: string;
  updated_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsSettingsCreationAttributes
  extends Optional<
    WmsSettingsAttributes,
    | "id"
    | "company_id"
    | "default_costing_method"
    | "allow_negative_stock"
    | "require_issue_approval"
    | "require_adjustment_approval"
    | "two_step_transfer"
    | "grn_accounting_mode"
    | "auto_post_gl"
    | "inventory_account_code"
    | "grni_account_code"
    | "ap_account_code"
    | "cogs_account_code"
    | "adjustment_loss_account_code"
    | "adjustment_gain_account_code"
    | "in_transit_account_code"
    | "opening_balance_equity_code"
    | "updated_by"
  > {}

class WmsSettings
  extends Model<WmsSettingsAttributes, WmsSettingsCreationAttributes>
  implements WmsSettingsAttributes
{
  public id!: number;
  public company_id!: number | null;
  public default_costing_method!: "weighted_average" | "fifo";
  public allow_negative_stock!: boolean;
  public require_issue_approval!: boolean;
  public require_adjustment_approval!: boolean;
  public two_step_transfer!: boolean;
  public grn_accounting_mode!: "grni" | "ap";
  public auto_post_gl!: boolean;
  public inventory_account_code!: string;
  public grni_account_code!: string;
  public ap_account_code!: string;
  public cogs_account_code!: string;
  public adjustment_loss_account_code!: string;
  public adjustment_gain_account_code!: string;
  public in_transit_account_code!: string;
  public opening_balance_equity_code!: string;
  public updated_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsSettings.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    default_costing_method: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "weighted_average",
    },
    allow_negative_stock: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    require_issue_approval: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    require_adjustment_approval: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    two_step_transfer: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    grn_accounting_mode: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "grni",
    },
    auto_post_gl: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    inventory_account_code: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "1301" },
    grni_account_code: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "2102" },
    ap_account_code: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "2101" },
    cogs_account_code: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "54001" },
    adjustment_loss_account_code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "54002",
    },
    adjustment_gain_account_code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "42001",
    },
    in_transit_account_code: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "1302" },
    opening_balance_equity_code: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "3201",
    },
    updated_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_settings",
    timestamps: true,
  }
);

export default WmsSettings;
