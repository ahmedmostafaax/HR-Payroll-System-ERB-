import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockAdjustmentAttributes {
  id: number;
  adjustment_number: string;
  company_id: number | null;
  warehouse_id: number;
  adjustment_date: string;
  adjustment_type: "physical_count" | "positive" | "negative" | "damage" | "shrinkage" | "opening_balance";
  physical_count_id: number | null;
  reason: string;
  status: "draft" | "pending_approval" | "confirmed" | "rejected" | "reversed";
  total_value: number;
  journal_entry_id: number | null;
  reversal_journal_entry_id: number | null;
  submitted_by?: number | null;
  submitted_at?: Date | null;
  approved_by: number | null;
  approved_at: Date | null;
  rejected_by?: number | null;
  rejected_at?: Date | null;
  rejection_reason?: string | null;
  reversed_by: number | null;
  reversed_at: Date | null;
  reversal_reason: string | null;
  notes: string | null;
  is_deleted: boolean;
  created_by: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsStockAdjustmentCreationAttributes = Optional<
  WmsStockAdjustmentAttributes,
  | "id"
  | "company_id"
  | "adjustment_type"
  | "physical_count_id"
  | "status"
  | "total_value"
  | "journal_entry_id"
  | "reversal_journal_entry_id"
  | "submitted_by"
  | "submitted_at"
  | "approved_by"
  | "approved_at"
  | "rejected_by"
  | "rejected_at"
  | "rejection_reason"
  | "reversed_by"
  | "reversed_at"
  | "reversal_reason"
  | "notes"
  | "is_deleted"
  | "created_by"
>;

class WmsStockAdjustment
  extends Model<WmsStockAdjustmentAttributes, WmsStockAdjustmentCreationAttributes>
  implements WmsStockAdjustmentAttributes
{
  public id!: number;
  public adjustment_number!: string;
  public company_id!: number | null;
  public warehouse_id!: number;
  public adjustment_date!: string;
  public adjustment_type!: "physical_count" | "positive" | "negative" | "damage" | "shrinkage" | "opening_balance";
  public physical_count_id!: number | null;
  public reason!: string;
  public status!: "draft" | "pending_approval" | "confirmed" | "rejected" | "reversed";
  public total_value!: number;
  public journal_entry_id!: number | null;
  public reversal_journal_entry_id!: number | null;
  public submitted_by!: number | null;
  public submitted_at!: Date | null;
  public approved_by!: number | null;
  public approved_at!: Date | null;
  public rejected_by!: number | null;
  public rejected_at!: Date | null;
  public rejection_reason!: string | null;
  public reversed_by!: number | null;
  public reversed_at!: Date | null;
  public reversal_reason!: string | null;
  public notes!: string | null;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockAdjustment.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    adjustment_number: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    adjustment_date: { type: DataTypes.DATEONLY, allowNull: false },
    adjustment_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "positive" },
    physical_count_id: { type: DataTypes.INTEGER, allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.STRING(25), allowNull: false, defaultValue: "draft" },
    total_value: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    reversal_journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    submitted_by: { type: DataTypes.INTEGER, allowNull: true },
    submitted_at: { type: DataTypes.DATE, allowNull: true },
    approved_by: { type: DataTypes.INTEGER, allowNull: true },
    approved_at: { type: DataTypes.DATE, allowNull: true },
    rejected_by: { type: DataTypes.INTEGER, allowNull: true },
    rejected_at: { type: DataTypes.DATE, allowNull: true },
    rejection_reason: { type: DataTypes.TEXT, allowNull: true },
    reversed_by: { type: DataTypes.INTEGER, allowNull: true },
    reversed_at: { type: DataTypes.DATE, allowNull: true },
    reversal_reason: { type: DataTypes.TEXT, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  { sequelize, tableName: "wms_stock_adjustments", timestamps: true }
);

export default WmsStockAdjustment;
