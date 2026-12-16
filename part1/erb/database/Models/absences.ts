import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

export type AbsenceSource = "MANUAL" | "AUTO";

interface EmployeeAbsenceAttributes {
  id: number;
  employee_id: number;
  absence_type_id: number;
  absence_date: Date;
  deduction_days: number;
  notes?: string | null;
  source?: AbsenceSource;
  created_by_system?: boolean;
  execution_id?: string | null;
  company_id?: number | null;
  is_deleted?: boolean;
}

interface EmployeeAbsenceCreationAttributes
  extends Optional<
    EmployeeAbsenceAttributes,
    "id" | "notes" | "source" | "created_by_system" | "execution_id" | "company_id" | "is_deleted"
  > {}

class EmployeeAbsence
  extends Model<EmployeeAbsenceAttributes, EmployeeAbsenceCreationAttributes>
  implements EmployeeAbsenceAttributes
{
  public id!: number;
  public employee_id!: number;
  public absence_type_id!: number;
  public absence_date!: Date;
  public deduction_days!: number;
  public notes!: string | null;
  public source!: AbsenceSource;
  public created_by_system!: boolean;
  public execution_id!: string | null;
  public company_id!: number | null;
  public is_deleted!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

EmployeeAbsence.init(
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
    absence_type_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    absence_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    deduction_days: {
      type: DataTypes.DECIMAL(3, 1),
      allowNull: false,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    source: {
      type: DataTypes.ENUM("MANUAL", "AUTO"),
      allowNull: false,
      defaultValue: "MANUAL",
    },
    created_by_system: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    execution_id: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    company_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "companies", key: "id" },
      onDelete: "SET NULL",
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: "employee_absences",
    timestamps: true,
  }
);

export default EmployeeAbsence;