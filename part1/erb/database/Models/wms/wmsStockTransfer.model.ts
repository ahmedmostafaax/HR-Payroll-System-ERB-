import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../../db.connection";

export interface WmsStockTransferAttributes {
  id: number;
  transfer_number: string;
  company_id: number | null;
  source_warehouse_id: number;
  destination_warehouse_id: number;
  transfer_date: string;
  dispatched_at: Date | null;
  received_at: Date | null;
  status:
    | "draft"
    | "dispatched"
    | "in_transit"
    | "partially_received"
    | "received"
    | "cancelled"
    | "reversed";
  is_same_warehouse: boolean;
  total_cost: number;
  dispatch_journal_entry_id: number | null;
  receipt_journal_entry_id: number | null;
  receipt_journal_entry_ids: number[];
  reversal_journal_entry_id: number | null;
  reversal_journal_entry_ids: number[];
  dispatched_by: number | null;
  received_by: number | null;
  reversed_by: number | null;
  reversed_at: Date | null;
  reversal_reason: string | null;
  notes: string | null;
  is_deleted: boolean;
  created_by: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export type WmsStockTransferCreationAttributes = Optional<
  WmsStockTransferAttributes,
  | "id"
  | "company_id"
  | "dispatched_at"
  | "received_at"
  | "status"
  | "is_same_warehouse"
  | "total_cost"
  | "dispatch_journal_entry_id"
  | "receipt_journal_entry_id"
  | "receipt_journal_entry_ids"
  | "reversal_journal_entry_id"
  | "reversal_journal_entry_ids"
  | "dispatched_by"
  | "received_by"
  | "reversed_by"
  | "reversed_at"
  | "reversal_reason"
  | "notes"
  | "is_deleted"
  | "created_by"
>;

class WmsStockTransfer
  extends Model<WmsStockTransferAttributes, WmsStockTransferCreationAttributes>
  implements WmsStockTransferAttributes
{
  public id!: number;
  public transfer_number!: string;
  public company_id!: number | null;
  public source_warehouse_id!: number;
  public destination_warehouse_id!: number;
  public transfer_date!: string;
  public dispatched_at!: Date | null;
  public received_at!: Date | null;
  public status!:
    | "draft"
    | "dispatched"
    | "in_transit"
    | "partially_received"
    | "received"
    | "cancelled"
    | "reversed";
  public is_same_warehouse!: boolean;
  public total_cost!: number;
  public dispatch_journal_entry_id!: number | null;
  public receipt_journal_entry_id!: number | null;
  public receipt_journal_entry_ids!: number[];
  public reversal_journal_entry_id!: number | null;
  public reversal_journal_entry_ids!: number[];
  public dispatched_by!: number | null;
  public received_by!: number | null;
  public reversed_by!: number | null;
  public reversed_at!: Date | null;
  public reversal_reason!: string | null;
  public notes!: string | null;
  public is_deleted!: boolean;
  public created_by!: number | null;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

WmsStockTransfer.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    transfer_number: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    company_id: { type: DataTypes.INTEGER, allowNull: true },
    source_warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    destination_warehouse_id: { type: DataTypes.INTEGER, allowNull: false },
    transfer_date: { type: DataTypes.DATEONLY, allowNull: false },
    dispatched_at: { type: DataTypes.DATE, allowNull: true },
    received_at: { type: DataTypes.DATE, allowNull: true },
    status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "draft" },
    is_same_warehouse: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    total_cost: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    dispatch_journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    receipt_journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    receipt_journal_entry_ids: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    reversal_journal_entry_id: { type: DataTypes.INTEGER, allowNull: true },
    reversal_journal_entry_ids: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    dispatched_by: { type: DataTypes.INTEGER, allowNull: true },
    received_by: { type: DataTypes.INTEGER, allowNull: true },
    reversed_by: { type: DataTypes.INTEGER, allowNull: true },
    reversed_at: { type: DataTypes.DATE, allowNull: true },
    reversal_reason: { type: DataTypes.TEXT, allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    created_by: { type: DataTypes.INTEGER, allowNull: true },
  },
  { sequelize, tableName: "wms_stock_transfers", timestamps: true }
);

export default WmsStockTransfer;
