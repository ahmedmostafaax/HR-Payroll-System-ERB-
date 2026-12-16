import { Model, Optional, DataTypes } from "sequelize";
import { sequelize } from "../db.connection";

interface JournalTemplateAttributes {
  id: number;
  code: string;
  name: string;
  document_type: string;
  description?: string | null;
  is_active: boolean;
  is_deleted: boolean;
}

interface JournalTemplateCreationAttributes
  extends Optional<JournalTemplateAttributes, "id" | "description" | "is_active" | "is_deleted"> {}

export class JournalTemplate
  extends Model<JournalTemplateAttributes, JournalTemplateCreationAttributes>
  implements JournalTemplateAttributes
{
  public id!: number;
  public code!: string;
  public name!: string;
  public document_type!: string;
  public description!: string | null;
  public is_active!: boolean;
  public is_deleted!: boolean;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

JournalTemplate.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    code: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    name: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    document_type: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    is_deleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
  },
  {
    sequelize,
    tableName: "journal_templates",
    timestamps: true,
  }
);

interface JournalTemplateLineAttributes {
  id: number;
  template_id: number;
  side: "debit" | "credit";
  account_code: string;
  description_pattern?: string | null;
  formula?: string | null;
}

interface JournalTemplateLineCreationAttributes
  extends Optional<JournalTemplateLineAttributes, "id" | "description_pattern" | "formula"> {}

export class JournalTemplateLine
  extends Model<JournalTemplateLineAttributes, JournalTemplateLineCreationAttributes>
  implements JournalTemplateLineAttributes
{
  public id!: number;
  public template_id!: number;
  public side!: "debit" | "credit";
  public account_code!: string;
  public description_pattern!: string | null;
  public formula!: string | null;

  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

JournalTemplateLine.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    template_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "journal_templates",
        key: "id",
      },
      onDelete: "CASCADE",
    },
    side: {
      type: DataTypes.ENUM("debit", "credit"),
      allowNull: false,
    },
    account_code: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    description_pattern: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    formula: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: "journal_template_lines",
    timestamps: true,
  }
);
