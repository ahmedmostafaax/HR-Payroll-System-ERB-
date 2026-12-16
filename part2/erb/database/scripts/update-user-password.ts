import dotenv from "dotenv";
import bcrypt from "bcrypt";
import { dataBase, sequelize } from "../db.connection";
import "../Models/relations";
import User from "../Models/user.model";
import { Op } from "sequelize";

async function updatePassword() {
  dotenv.config();
  console.log("🔄 Connecting to PostgreSQL database...");
  await dataBase.connectionDB();

  const newPassword = "01003241993";
  const hashedPassword = await bcrypt.hash(newPassword, 8);

  const users = await User.findAll({
    where: {
      [Op.or]: [
        { email: { [Op.iLike]: "%ah1691977%" } },
        { name: { [Op.iLike]: "%ah1691977%" } },
      ],
    },
  });

  if (users.length === 0) {
    // If not found by ilike, check all users
    const allUsers = await User.findAll();
    console.log("📋 Available users in system:");
    allUsers.forEach((u) => console.log(`   - ID: ${u.id} | Email: ${u.email} | Name: ${u.name}`));

    // Update the primary super-admin user or ah1691977@gmail.com
    let target = allUsers.find((u) => u.email.includes("ah1691977") || u.role === "SUPER-ADMIN");
    if (target) {
      target.password = hashedPassword;
      target.force_reset_password = false;
      target.isBlock = false;
      target.isActive = true;
      await target.save();
      console.log(`✅ Updated password for user ID #${target.id} (${target.email}) to "01003241993"`);
    } else {
      console.error("❌ Target user not found.");
    }
  } else {
    for (const u of users) {
      u.password = hashedPassword;
      u.force_reset_password = false;
      u.isBlock = false;
      u.isActive = true;
      await u.save();
      console.log(`✅ Updated password for user ID #${u.id} (${u.email}) to "01003241993"`);
    }
  }

  await sequelize.close();
  process.exit(0);
}

updatePassword().catch((err) => {
  console.error("❌ Password update failed:", err);
  process.exit(1);
});
