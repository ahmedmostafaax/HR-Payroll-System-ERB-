import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

export interface EmployeeBiometricsAttributes {
  id: number;
  employee_id: number;
  reference_photo_url?: string | null;
  face_descriptor?: any | null;
  face_model_version?: string | null;
  is_active: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface EmployeeBiometricsCreationAttributes
  extends Optional<EmployeeBiometricsAttributes, "id" | "is_active"> {}

class EmployeeBiometrics
  extends Model<EmployeeBiometricsAttributes, EmployeeBiometricsCreationAttributes>
  implements EmployeeBiometricsAttributes
{
  public id!: number;
  public employee_id!: number;
  public reference_photo_url!: string | null;
  public face_descriptor!: any | null;
  public face_model_version!: string | null;
  public is_active!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

EmployeeBiometrics.init(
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
    reference_photo_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    face_descriptor: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    face_model_version: {
      type: DataTypes.STRING(50),
      defaultValue: "facenet_v1",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    sequelize,
    tableName: "employee_biometrics",
    timestamps: true,
  }
);

export default EmployeeBiometrics;
