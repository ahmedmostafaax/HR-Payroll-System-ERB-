import dotenv from "dotenv";
import { sequelize } from "../db.connection";
import "../Models/relations";

async function main() {
  dotenv.config();
  console.log("⚡ Authenticating with Neon PostgreSQL database...");
  await sequelize.authenticate();

  console.log("🔄 Syncing all registered Sequelize models...");
  await sequelize.sync();
  console.log("🎉 ALL database tables synced and verified!");

  await sequelize.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Sync failed:", err);
  process.exit(1);
});
