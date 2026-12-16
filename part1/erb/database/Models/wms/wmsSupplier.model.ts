import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsSupplierAttributes {
  id: number;
  company_id?: number | null;
  code: string;
  name: string;
  contact_person?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  tax_number?: string | null;
  commercial_register?: string | null;
  payment_terms_days: number;
  payable_account_id?: number | null;
  notes?: string | null;
  is_active: boolean;
  is_deleted: boolean;
  created_by?: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface WmsSupplierCreationAttributes
  extends Optional<
    WmsSupplierAttributes,
    | "id"
    | "company_id"
    | "contact_person"
    | "phone"
    | "email"
    | "address"
    | "tax_number"
    | "commercial_register"
    | "payment_terms_days"
    | "payable_account_id"
    | "notes"
    | "is_active"
    | "is_deleted"
    | "created_by"
  > {}

class WmsSupplier
  extends Model<WmsSupplierAttributes, WmsSupplierCreationAttributes>
  implements WmsSupplierAttributes
{
  public id!: number;
  public company_id!: number | null;
  public code!: string;
  public name!: string;
  public contact_person!: string | null;
  public phone!: string | null;
  public email!: string | null;
  public address!: string | null;
  public tax_number!: string | null;
  public commercial_register!: string | null;
  public payment_terms_days!: number;
  public payable_account_id!: number | null;
  public notes!: string | null;
  public is_active!: boolean;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsSupplier.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    code: { type: DataTypes.STRING(30), allowNull: false },
    name: { type: DataTypes.STRING(255), allowNull: false },
    contact_person: { type: DataTypes.STRING(150), allowNull: true },
    phone: { type: DataTypes.STRING(50), allowNull: true },
    email: { type: DataTypes.STRING(150), allowNull: true },
    address: { type: DataTypes.TEXT, allowNull: true },
    tax_number: { type: DataTypes.STRING(100), allowNull: true },
    commercial_register: { type: DataTypes.STRING(100), allowNull: true },
    payment_terms_days: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    payable_account_id: { type: DataTypes.INTEGER, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  {
    sequelize,
    tableName: "wms_suppliers",
    timestamps: true,
  }
);

export default WmsSupplier;
