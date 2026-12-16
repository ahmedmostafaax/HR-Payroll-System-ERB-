import { QueryTypes, Transaction } from "sequelize";
import { sequelize } from "../../../database/db.connection";

const CAIRO_TZ = "Africa/Cairo";

export function resolveCairoYear(dateInput?: string | Date): number {
  const dt = dateInput ? new Date(dateInput) : new Date();
  const target = Number.isNaN(dt.getTime()) ? new Date() : dt;
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}/.test(dateInput.trim())) {
    const parsedYear = Number(dateInput.trim().slice(0, 4));
    if (Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100) {
      return parsedYear;
    }
  }
  const yearStr = new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TZ,
    year: "numeric",
  }).format(target);
  const y = Number(yearStr);
  return Number.isInteger(y) ? y : target.getUTCFullYear();
}

export class WmsDocumentNumberService {
  /**
   * Generates a concurrency-safe sequential document number (e.g. GRN-2026-00001).
   * Uses PostgreSQL UPSERT atomic row increment inside the active transaction,
   * using Africa/Cairo business timezone for year boundaries.
   */
  async nextNumber(
    prefix: "GRN" | "MOV" | "REV" | "ISS" | "TRF" | "ADJ" | "CNT" | "RET" | "PRT" | "IRT",
    dateInput: string | Date | undefined,
    transaction?: Transaction
  ): Promise<string> {
    const year = resolveCairoYear(dateInput);

    const [rows]: any = await sequelize.query(
      `
      INSERT INTO wms_document_sequences (prefix, year, last_number, "createdAt", "updatedAt")
      VALUES (:prefix, :year, 1, NOW(), NOW())
      ON CONFLICT (prefix, year)
      DO UPDATE SET last_number = wms_document_sequences.last_number + 1, "updatedAt" = NOW()
      RETURNING last_number;
      `,
      {
        replacements: { prefix, year },
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    const seq = Number(rows?.last_number ?? 1);
    return `${prefix}-${year}-${String(seq).padStart(5, "0")}`;
  }
}

export const wmsDocumentNumberService = new WmsDocumentNumberService();
