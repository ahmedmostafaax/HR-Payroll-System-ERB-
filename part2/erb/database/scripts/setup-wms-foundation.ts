import { dataBase, sequelize } from "../db.connection";
import { ensureWmsSchema } from "../wmsSchema";
import { ensureWmsGlAccounts } from "../../src/services/wms/wmsGlAccounts.service";

async function runSetup() {
  try {
    await dataBase.connectionDB();
    await ensureWmsSchema();
    await ensureWmsGlAccounts();
    console.log("✅ [WMS Setup] WMS foundation schema & GL accounts ready.");
  } catch (err) {
    console.error("❌ [WMS Setup] Failed:", err);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

runSetup();
