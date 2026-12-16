import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

export type AttendanceMethod = "QR" | "SELFIE" | "MANUAL";

export interface AttendanceAttributes {
  id: number;
  employee_id: number;
  department_id: number;
  company_id?: number | null;
  work_date: string;
  check_in?: string | null;
  check_out?: string | null;
  late_hours: number;
  overtime_hours: number;
  working_hours?: number | null;
  notes?: string | null;
  is_deleted: boolean;
  photo_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  location_verified?: boolean | null;
  face_verified?: boolean | null;
  face_distance?: number | null;
  attendance_method?: AttendanceMethod;
}

export interface AttendanceCreationAttributes
  extends Optional<
    AttendanceAttributes,
    | "id"
    | "check_in"
    | "check_out"
    | "late_hours"
    | "overtime_hours"
    | "working_hours"
    | "notes"
    | "is_deleted"
    | "photo_url"
    | "latitude"
    | "longitude"
    | "location_verified"
    | "face_verified"
    | "face_distance"
    | "attendance_method"
    | "company_id"
  > {}

class Attendance
  extends Model<AttendanceAttributes, AttendanceCreationAttributes>
  implements AttendanceAttributes
{
  public id!: number;
  public employee_id!: number;
  public department_id!: number;
  public company_id!: number | null;
  public work_date!: string;
  public check_in!: string | null;
  public check_out!: string | null;
  public late_hours!: number;
  public overtime_hours!: number;
  public working_hours!: number | null;
  public notes!: string | null;
  public is_deleted!: boolean;
  public photo_url!: string | null;
  public latitude!: number | null;
  public longitude!: number | null;
  public location_verified!: boolean | null;
  public face_verified!: boolean | null;
  public face_distance!: number | null;
  public attendance_method!: AttendanceMethod;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Attendance.init(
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
    department_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    work_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    check_in: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    check_out: {
      type: DataTypes.TIME,
      allowNull: true,
    },
    late_hours: {
      type: DataTypes.DECIMAL(6, 2),
      defaultValue: 0,
    },
    overtime_hours: {
      type: DataTypes.DECIMAL(4, 2),
      defaultValue: 0,
    },
    working_hours: {
      type: DataTypes.DECIMAL(4, 2),
      defaultValue: 0,
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    photo_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    latitude: {
      type: DataTypes.DECIMAL(10, 8),
      allowNull: true,
      get() {
        const val = this.getDataValue("latitude");
        return val === null || val === undefined ? null : parseFloat(val as any);
      },
    },
    longitude: {
      type: DataTypes.DECIMAL(11, 8),
      allowNull: true,
      get() {
        const val = this.getDataValue("longitude");
        return val === null || val === undefined ? null : parseFloat(val as any);
      },
    },
    location_verified: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
    },
    face_verified: {
      type: DataTypes.BOOLEAN,
      allowNull: true,
    },
    face_distance: {
      type: DataTypes.DECIMAL(6, 4),
      allowNull: true,
      get() {
        const val = this.getDataValue("face_distance");
        return val === null || val === undefined ? null : parseFloat(val as any);
      },
    },
    attendance_method: {
      type: DataTypes.STRING(20),
      defaultValue: "QR",
    },
    company_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "companies", key: "id" },
      onDelete: "SET NULL",
    },
  },
  {
    sequelize,
    tableName: "attendance",
    timestamps: true,
  }
);

export default Attendance;