import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockReturnAttributes {
  id: number;
  return_number: string;
  return_type: "purchase_return" | "issue_return";
  company_id: number | null;
  warehouse_id: number;
  supplier_id: number | null;
  source_grn_id: number | null;
  source_issue_id: number | null;
  return_date: string;
  accounting_mode: "grni" | "ap";
  status: "draft" | "confirmed" | "reversed";
  total_cost: number;
  journal_entry_id: number | null;
  reversal_journal_entry_id: number | null;
  confirmed_by: number | null;
  confirmed_at: Date | null;
  reversed_by: number | null;
  reversed_at: Date | null;
  reversal_reason: string | null;
  reason: string | null;
  notes: string | null;
  is_deleted: boolean;
  created_by: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsStockReturnCreationAttributes = Optional<
  WmsStockReturnAttributes,
  | "id"
  | "company_id"
  | "supplier_id"
  | "source_grn_id"
  | "source_issue_id"
  | "accounting_mode"
  | "status"
  | "total_cost"
  | "journal_entry_id"
  | "reversal_journal_entry_id"
  | "confirmed_by"
  | "confirmed_at"
  | "reversed_by"
  | "reversed_at"
  | "reversal_reason"
  | "reason"
  | "notes"
  | "is_deleted"
  | "created_by"
>;

class WmsStockReturn
  extends Model<WmsStockReturnAttributes, WmsStockReturnCreationAttributes>
  implements WmsStockReturnAttributes
{
  public id!: number;
  public return_number!: string;
  public return_type!: "purchase_return" | "issue_return";
  public company_id!: number | null;
  public warehouse_id!: number;
  public supplier_id!: number | null;
  public source_grn_id!: number | null;
  public source_issue_id!: number | null;
  public return_date!: string;
  public accounting_mode!: "grni" | "ap";
  public status!: "draft" | "confirmed" | "reversed";
  public total_cost!: number;
  public journal_entry_id!: number | null;
  public reversal_journal_entry_id!: number | null;
  public confirmed_by!: number | null;
  public confirmed_at!: Date | null;
  public reversed_by!: number | null;
  public reversed_at!: Date | null;
  public reversal_reason!: string | null;
  public reason!: string | null;
  public notes!: string | null;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockReturn.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    return_number: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    return_type: { type: DataTypes.STRING(25), allowNull: false },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    supplier_id: { type: DataTypes.INTEGER, allowNull: true },
    source_grn_id: { type: DataTypes.INTEGER, allowNull: true },
    source_issue_id: { type: DataTypes.INTEGER, allowNull: true },
    return_date: { type: DataTypes.DATEONLY, allowNull: false },
    accounting_mode: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "grni" },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "draft" },
    total_cost: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    reversal_journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    confirmed_by: { type: DataTypes.INTEGER, allowNull: true },
    confirmed_at: { type: DataTypes.DATE, allowNull: true },
    reversed_by: { type: DataTypes.INTEGER, allowNull: true },
    reversed_at: { type: DataTypes.DATE, allowNull: true },
    reversal_reason: { type: DataTypes.TEXT, allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  { sequelize, tableName: "wms_stock_returns", timestamps: true }
);

export default WmsStockReturn;
