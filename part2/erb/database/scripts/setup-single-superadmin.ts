import dotenv from "dotenv";
import bcrypt from "bcrypt";
import { dataBase, sequelize } from "../db.connection";
import "../Models/relations";
import User from "../Models/user.model";

async function main() {
  dotenv.config();
  console.log("🔄 Connecting to Neon PostgreSQL database...");
  await dataBase.connectionDB();

  console.log("🔄 Syncing User table...");
  await User.sync();
  console.log("✅ User table synced.");

  const adminEmail = "ah1691977@gmail.com";
  const adminPass = "01003241993";

  console.log(`🔄 Creating/Updating SUPER-ADMIN user (${adminEmail})...`);
  const hashedPassword = await bcrypt.hash(adminPass, 8);

  const existingUser = await User.findOne({ where: { email: adminEmail } });
  if (existingUser) {
    existingUser.name = "Ahmed Hossam";
    existingUser.role = "SUPER-ADMIN";
    existingUser.isActive = true;
    existingUser.isBlock = false;
    existingUser.is_deleted = false;
    existingUser.force_reset_password = false;
    existingUser.password = hashedPassword;
    await existingUser.save();
    console.log(`✅ Updated existing user to SUPER-ADMIN: ${adminEmail}`);
  } else {
    await User.create({
      name: "Ahmed Hossam",
      email: adminEmail,
      password: hashedPassword,
      role: "SUPER-ADMIN",
      isActive: true,
      isBlock: false,
      is_deleted: false,
      force_reset_password: false,
    });
    console.log(`✅ Created SUPER-ADMIN user: ${adminEmail}`);
  }

  console.log("🔄 Syncing remaining database tables...");
  await sequelize.sync();
  console.log("🎉 All database tables synced successfully!");

  await sequelize.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Setup failed:", err);
  process.exit(1);
});
