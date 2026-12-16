import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

interface EmployeeAdvanceLoanAttributes {
  id: number;
  employee_id: number;
  company_id?: number | null;
  type: "advance" | "loan";
  amount: number;
  grant_date: Date;
  installment_amount?: number | null;
  paid_amount: number;
  status: "active" | "settled";
  approval_status: "pending" | "approved" | "rejected";
  approved_by?: number | null;
  approved_at?: Date | null;
  hr_approved?: boolean;
  manager_approved?: boolean;
  hr_approved_by?: number | null;
  manager_approved_by?: number | null;
  rejection_reason?: string | null;
  is_deleted?: boolean;
}

interface EmployeeAdvanceLoanCreationAttributes
  extends Optional<
    EmployeeAdvanceLoanAttributes,
    | "id"
    | "installment_amount"
    | "paid_amount"
    | "approval_status"
    | "approved_by"
    | "approved_at"
    | "hr_approved"
    | "manager_approved"
    | "hr_approved_by"
    | "manager_approved_by"
    | "rejection_reason"
    | "is_deleted"
    | "company_id"
  > {}

class EmployeeAdvanceLoan
  extends Model<EmployeeAdvanceLoanAttributes, EmployeeAdvanceLoanCreationAttributes>
  implements EmployeeAdvanceLoanAttributes
{
  public id!: number;
  public employee_id!: number;
  public type!: "advance" | "loan";
  public amount!: number;
  public grant_date!: Date;
  public installment_amount!: number | null;
  public paid_amount!: number;
  public status!: "active" | "settled";
  public approval_status!: "pending" | "approved" | "rejected";
  public approved_by!: number | null;
  public approved_at!: Date | null;
  public hr_approved!: boolean;
  public manager_approved!: boolean;
  public hr_approved_by!: number | null;
  public manager_approved_by!: number | null;
  public rejection_reason!: string | null;
  public is_deleted!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

EmployeeAdvanceLoan.init(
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
    type: {
      type: DataTypes.ENUM("advance", "loan"),
      allowNull: false,
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    grant_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    installment_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    paid_amount: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM("active", "settled"),
      allowNull: false,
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
    hr_approved: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    manager_approved: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    hr_approved_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    manager_approved_by: {
      type: DataTypes.INTEGER,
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
    tableName: "employee_advances_loans",
    timestamps: true,
  }
);

export default EmployeeAdvanceLoan;