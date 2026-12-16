import dotenv from "dotenv";
dotenv.config();

import { sequelize } from "../database/db.connection";

async function check() {
  const [tables]: any = await sequelize.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public'
    ORDER BY table_name;
  `);

  console.log("Tables list and row counts:");
  for (const t of tables) {
    const tableName = t.table_name;
    const [cnt]: any = await sequelize.query(`SELECT COUNT(*) FROM "${tableName}"`);
    console.log(`- ${tableName}: ${cnt[0].count} rows`);
  }
  process.exit(0);
}

check().catch((e) => {
  console.error(e);
  process.exit(1);
});
