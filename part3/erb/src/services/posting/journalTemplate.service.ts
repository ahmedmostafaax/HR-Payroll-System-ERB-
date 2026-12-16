import { Transaction } from "sequelize";
import { JournalTemplate, JournalTemplateLine } from "../../../database/Models/journal_templates";

export class JournalTemplateEngine {
  /**
   * Resolves active Journal Template for document type or creates fallback template.
   */
  static async resolveTemplate(
    documentType: string,
    transaction?: Transaction
  ): Promise<{ template: JournalTemplate; lines: JournalTemplateLine[] } | null> {
    const template = await JournalTemplate.findOne({
      where: { document_type: documentType, is_active: true, is_deleted: false },
      transaction,
    });

    if (!template) return null;

    const lines = await JournalTemplateLine.findAll({
      where: { template_id: template.id },
      transaction,
    });

    return { template, lines };
  }
}
