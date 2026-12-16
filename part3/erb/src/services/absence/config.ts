import dotenv from "dotenv";
dotenv.config();

export interface AutoAbsenceConfig {
  enabled: boolean;
  cronExpression: string;
  defaultAbsenceTypeId: number;
  lookbackDays: number;
  batchSize: number;
  timezone: string;
}

export function getAutoAbsenceConfig(): AutoAbsenceConfig {
  return {
    enabled: process.env.AUTO_ABSENCE_ENABLED === "true",
    cronExpression: process.env.AUTO_ABSENCE_CRON || "0 4 * * *",
    defaultAbsenceTypeId: Number(process.env.AUTO_ABSENCE_DEFAULT_TYPE_ID) || 1,
    lookbackDays: Number(process.env.AUTO_ABSENCE_LOOKBACK_DAYS) || 1,
    batchSize: Number(process.env.AUTO_ABSENCE_BATCH_SIZE) || 500,
    timezone: process.env.AUTO_ABSENCE_TIMEZONE || "Africa/Cairo",
  };
}
