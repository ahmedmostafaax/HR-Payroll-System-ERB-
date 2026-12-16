import dotenv from "dotenv";
import { sequelize } from "../db.connection";
import Holiday from "../Models/official_holiday";

async function main() {
  dotenv.config();
  console.log("⚡ Authenticating with Neon PostgreSQL database...");
  await sequelize.authenticate();

  console.log("🔄 Creating 'holidays' table...");
  await Holiday.sync();
  console.log("✅ 'holidays' table created successfully!");

  await sequelize.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Sync failed:", err);
  process.exit(1);
});
