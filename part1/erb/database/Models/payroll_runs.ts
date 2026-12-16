import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

interface PayrollRunAttributes {
  id: number;
  month: number;
  year: number;
  cutoff_day?: number | null;
  start_date?: string | Date | null;
  end_date?: string | Date | null;
  status: "draft" | "confirmed" | "paid";
  processed_at?: Date | null;
  processed_by?: number | null;
  is_deleted: boolean;
  company_id?: number | null;
  created_by?: number | null;
}

interface PayrollRunCreationAttributes
  extends Optional<
    PayrollRunAttributes,
    "id" | "processed_at" | "processed_by" | "is_deleted" | "cutoff_day" | "start_date" | "end_date" | "company_id"
  > {}

class PayrollRun
  extends Model<PayrollRunAttributes, PayrollRunCreationAttributes>
  implements PayrollRunAttributes
{
  public id!: number;
  public month!: number;
  public year!: number;
  public cutoff_day!: number | null;
  public start_date!: string | Date | null;
  public end_date!: string | Date | null;
  public status!: "draft" | "confirmed" | "paid";
  public processed_at!: Date | null;
  public processed_by!: number | null;
  public is_deleted!: boolean;
  public company_id!: number | null;
  public created_by!: number | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

PayrollRun.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    month: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    cutoff_day: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 26,
    },
    start_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    end_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("draft", "confirmed", "paid"),
      allowNull: false,
      defaultValue: "draft",
    },
    processed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    processed_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    company_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "companies", key: "id" },
      onDelete: "SET NULL",
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: "payroll_runs",
    timestamps: true,
  }
);

export default PayrollRun;