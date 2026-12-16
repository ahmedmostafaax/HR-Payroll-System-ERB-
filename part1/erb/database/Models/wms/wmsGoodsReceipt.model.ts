import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsGoodsReceiptAttributes {
  id: number;
  grn_number: string;
  company_id?: number | null;
  warehouse_id: number;
  supplier_id?: number | null;
  receipt_date: Date | string;
  supplier_invoice_number?: string | null;
  purchase_order_ref?: string | null;
  accounting_mode: "grni" | "ap";
  status: "draft" | "confirmed" | "reversed";
  total_cost: number | string;
  journal_entry_id?: number | null;
  reversal_journal_entry_id?: number | null;
  confirmed_by?: number | null;
  confirmed_at?: Date | null;
  reversed_by?: number | null;
  reversed_at?: Date | null;
  reversal_reason?: string | null;
  notes?: string | null;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsGoodsReceiptCreationAttributes
  extends Optional<
    WmsGoodsReceiptAttributes,
    | "id"
    | "company_id"
    | "supplier_id"
    | "supplier_invoice_number"
    | "purchase_order_ref"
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
    | "notes"
    | "is_deleted"
    | "created_by"
  > {}

class WmsGoodsReceipt
  extends Model<WmsGoodsReceiptAttributes, WmsGoodsReceiptCreationAttributes>
  implements WmsGoodsReceiptAttributes
{
  public id!: number;
  public grn_number!: string;
  public company_id!: number | null;
  public warehouse_id!: number;
  public supplier_id!: number | null;
  public receipt_date!: Date | string;
  public supplier_invoice_number!: string | null;
  public purchase_order_ref!: string | null;
  public accounting_mode!: "grni" | "ap";
  public status!: "draft" | "confirmed" | "reversed";
  public total_cost!: number | string;
  public journal_entry_id!: number | null;
  public reversal_journal_entry_id!: number | null;
  public confirmed_by!: number | null;
  public confirmed_at!: Date | null;
  public reversed_by!: number | null;
  public reversed_at!: Date | null;
  public reversal_reason!: string | null;
  public notes!: string | null;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsGoodsReceipt.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    grn_number: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    supplier_id: { type: DataTypes.INTEGER, allowNull: true },
    receipt_date: { type: DataTypes.DATEONLY, allowNull: false },
    supplier_invoice_number: { type: DataTypes.STRING(100), allowNull: true },
    purchase_order_ref: { type: DataTypes.STRING(100), allowNull: true },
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
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_goods_receipts",
    timestamps: true,
  }
);

export default WmsGoodsReceipt;
