import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockIssueAttributes {
  id: number;
  issue_number: string;
  company_id: number | null;
  warehouse_id: number;
  issue_date: string;
  issue_purpose: "internal_consumption" | "department_issuance" | "employee_issuance" | "scrap_damage";
  employee_id: number | null;
  department_id: number | null;
  project_ref: string | null;
  status: "draft" | "pending_approval" | "confirmed" | "rejected" | "reversed";
  total_cost: number;
  journal_entry_id: number | null;
  reversal_journal_entry_id: number | null;
  submitted_by?: number | null;
  submitted_at?: Date | null;
  approved_by?: number | null;
  approved_at?: Date | null;
  rejected_by?: number | null;
  rejected_at?: Date | null;
  rejection_reason?: string | null;
  confirmed_by: number | null;
  confirmed_at: Date | null;
  reversed_by: number | null;
  reversed_at: Date | null;
  reversal_reason: string | null;
  notes: string | null;
  is_deleted: boolean;
  created_by: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsStockIssueCreationAttributes = Optional<
  WmsStockIssueAttributes,
  | "id"
  | "company_id"
  | "issue_purpose"
  | "employee_id"
  | "department_id"
  | "project_ref"
  | "status"
  | "total_cost"
  | "journal_entry_id"
  | "reversal_journal_entry_id"
  | "submitted_by"
  | "submitted_at"
  | "approved_by"
  | "approved_at"
  | "rejected_by"
  | "rejected_at"
  | "rejection_reason"
  | "confirmed_by"
  | "confirmed_at"
  | "reversed_by"
  | "reversed_at"
  | "reversal_reason"
  | "notes"
  | "is_deleted"
  | "created_by"
>;

class WmsStockIssue
  extends Model<WmsStockIssueAttributes, WmsStockIssueCreationAttributes>
  implements WmsStockIssueAttributes
{
  public id!: number;
  public issue_number!: string;
  public company_id!: number | null;
  public warehouse_id!: number;
  public issue_date!: string;
  public issue_purpose!: "internal_consumption" | "department_issuance" | "employee_issuance" | "scrap_damage";
  public employee_id!: number | null;
  public department_id!: number | null;
  public project_ref!: string | null;
  public status!: "draft" | "pending_approval" | "confirmed" | "rejected" | "reversed";
  public total_cost!: number;
  public journal_entry_id!: number | null;
  public reversal_journal_entry_id!: number | null;
  public submitted_by!: number | null;
  public submitted_at!: Date | null;
  public approved_by!: number | null;
  public approved_at!: Date | null;
  public rejected_by!: number | null;
  public rejected_at!: Date | null;
  public rejection_reason!: string | null;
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

WmsStockIssue.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    issue_number: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    issue_date: { type: DataTypes.DATEONLY, allowNull: false },
    issue_purpose: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "internal_consumption" },
    employee_id: { type: DataTypes.INTEGER, allowNull: true },
    department_id: { type: DataTypes.INTEGER, allowNull: true },
    project_ref: { type: DataTypes.STRING(120), allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "draft" },
    total_cost: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    reversal_journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    submitted_by: { type: DataTypes.INTEGER, allowNull: true },
    submitted_at: { type: DataTypes.DATE, allowNull: true },
    approved_by: { type: DataTypes.INTEGER, allowNull: true },
    approved_at: { type: DataTypes.DATE, allowNull: true },
    rejected_by: { type: DataTypes.INTEGER, allowNull: true },
    rejected_at: { type: DataTypes.DATE, allowNull: true },
    rejection_reason: { type: DataTypes.TEXT, allowNull: true },
    confirmed_by: { type: DataTypes.INTEGER, allowNull: true },
    confirmed_at: { type: DataTypes.DATE, allowNull: true },
    reversed_by: { type: DataTypes.INTEGER, allowNull: true },
    reversed_at: { type: DataTypes.DATE, allowNull: true },
    reversal_reason: { type: DataTypes.TEXT, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  { sequelize, tableName: "wms_stock_issues", timestamps: true }
);

export default WmsStockIssue;
