import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

interface EmployeeDeductionAttributes {
  id: number;
  employee_id: number;
  company_id?: number | null;
  reason: string;
  amount: number;
  deduction_date: Date;
  is_deducted: boolean;
  payment_month?: number | null;
  payment_year?: number | null;
  approval_status: "pending" | "approved" | "rejected";
  approved_by?: number | null;
  approved_at?: Date | null;
  rejection_reason?: string | null;
  is_deleted?: boolean;
}

interface EmployeeDeductionCreationAttributes
  extends Optional<
    EmployeeDeductionAttributes,
    | "id"
    | "is_deducted"
    | "payment_month"
    | "payment_year"
    | "approval_status"
    | "approved_by"
    | "approved_at"
    | "rejection_reason"
    | "is_deleted"
    | "company_id"
  > {}

class EmployeeDeduction
  extends Model<EmployeeDeductionAttributes, EmployeeDeductionCreationAttributes>
  implements EmployeeDeductionAttributes
{
  public id!: number;
  public employee_id!: number;
  public reason!: string;
  public amount!: number;
  public deduction_date!: Date;
  public is_deducted!: boolean;
  public payment_month!: number | null;
  public payment_year!: number | null;
  public approval_status!: "pending" | "approved" | "rejected";
  public approved_by!: number | null;
  public approved_at!: Date | null;
  public rejection_reason!: string | null;
  public is_deleted!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

EmployeeDeduction.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    employee_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    deduction_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    is_deducted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    payment_month: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    payment_year: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    approval_status: {
      type: DataTypes.ENUM("pending", "approved", "rejected"),
      allowNull: false,
      defaultValue: "pending",
    },
    approved_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    approved_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    rejection_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    company_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: "employee_deductions",
    timestamps: true,
  }
);

export default EmployeeDeduction;
