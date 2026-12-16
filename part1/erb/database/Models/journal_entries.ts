import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

interface JournalEntryAttributes {
  id: number;
  posting_number?: string | null;
  reference_type?: string | null;
  reference_id?: number | null;
  payroll_run_id?: number | null;
  document_type?: string | null;
  fiscal_period_id?: number | null;
  entry_type: string;
  posting_date: Date;
  description: string;
  total_debit: number;
  total_credit: number;
  status: "draft" | "posted" | "cancelled";
  execution_id?: string | null;
  created_by?: number | null;
  posted_by?: number | null;
  posted_at?: Date | null;
  currency?: string;
  exchange_rate?: number;
  company_id?: number | null;
  is_deleted?: boolean;
}

interface JournalEntryCreationAttributes
  extends Optional<
    JournalEntryAttributes,
    | "id"
    | "posting_number"
    | "reference_type"
    | "reference_id"
    | "payroll_run_id"
    | "document_type"
    | "fiscal_period_id"
    | "status"
    | "execution_id"
    | "created_by"
    | "posted_by"
    | "posted_at"
    | "currency"
    | "exchange_rate"
    | "company_id"
    | "is_deleted"
  > {}

class JournalEntry
  extends Model<JournalEntryAttributes, JournalEntryCreationAttributes>
  implements JournalEntryAttributes
{
  public id!: number;
  public posting_number!: string | null;
  public reference_type!: string | null;
  public reference_id!: number | null;
  public payroll_run_id!: number | null;
  public document_type!: string | null;
  public fiscal_period_id!: number | null;
  public entry_type!: string;
  public posting_date!: Date;
  public description!: string;
  public total_debit!: number;
  public total_credit!: number;
  public status!: "draft" | "posted" | "cancelled";
  public execution_id!: string | null;
  public created_by!: number | null;
  public posted_by!: number | null;
  public posted_at!: Date | null;
  public currency!: string;
  public exchange_rate!: number;
  public company_id!: number | null;
  public is_deleted!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

JournalEntry.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    posting_number: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    reference_type: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    reference_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    payroll_run_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "payroll_runs",
        key: "id",
      },
      onDelete: "SET NULL",
    },
    document_type: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    fiscal_period_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "accounting_periods",
        key: "id",
      },
      onDelete: "SET NULL",
    },
    entry_type: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    posting_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    total_debit: {
      type: DataTypes.DECIMAL(14, 2),
      allowNull: false,
    },
    total_credit: {
      type: DataTypes.DECIMAL(14, 2),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("draft", "posted", "cancelled"),
      allowNull: false,
      defaultValue: "posted",
    },
    execution_id: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
      onDelete: "SET NULL",
    },
    posted_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
      onDelete: "SET NULL",
    },
    posted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    currency: {
      type: DataTypes.STRING(10),
      defaultValue: "EGP",
    },
    exchange_rate: {
      type: DataTypes.DECIMAL(12, 6),
      defaultValue: 1.0,
    },
    company_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "companies", key: "id" },
      onDelete: "SET NULL",
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: "journal_entries",
    timestamps: true,
  }
);

export default JournalEntry;