import dotenv from "dotenv";
import { dataBase, sequelize } from "../db.connection";
import "../Models/relations";

async function main() {
  dotenv.config();
  console.log("🔄 Connecting to Neon PostgreSQL database...");
  await dataBase.connectionDB();

  console.log("🔄 Syncing ALL database tables with PostgreSQL...");
  await sequelize.sync();
  console.log("🎉 All database tables created and synced successfully!");

  await sequelize.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Sync failed:", err);
  process.exit(1);
});
