import bcrypt from "bcrypt";
import { dataBase, sequelize } from "../db.connection";
import Company from "../Models/company.model";
import Employee from "../Models/employee";
import EmployeeContract from "../Models/contracts";
import User from "../Models/user.model";
import "../Models/relations";

async function seedMultiCompanyTest() {
  await dataBase.connectionDB();

  const transaction = await sequelize.transaction();
  try {
    // 1. Ensure CIP company exists
    let cip: any = await Company.findOne({
      where: { name: "CIP", is_deleted: false },
      transaction,
    });

    if (!cip) {
      cip = await Company.create(
        {
          name: "CIP",
          address: "القاهرة، مصر",
          latitude: 30.0444,
          longitude: 31.2357,
          phone: "01099001100",
          email: "info@cip-erp.com",
          geofence_radius_meters: 500,
          isActive: true,
          is_deleted: false,
          created_by: 1,
        },
        { transaction }
      );
      console.log("✅ Created new company: CIP (id=" + cip.id + ")");
    } else {
      console.log("ℹ️ Company CIP already exists (id=" + cip.id + ")");
    }

    const passwordHash = await bcrypt.hash("Cip123@", 8);

    const testUsersSpec = [
      {
        code: "C10001",
        full_name: "أحمد مدير CIP",
        national_id: "29901011200011",
        phone_number: "01099001122",
        email: "cip.admin@gmail.com",
        role: "ADMIN" as const,
        job_title: "مدير فرع CIP",
        base_salary: 15000,
      },
      {
        code: "C10002",
        full_name: "محمود موظف CIP",
        national_id: "29902021200022",
        phone_number: "01099001133",
        email: "cip.emp@gmail.com",
        role: "EMPLOYEE" as const,
        job_title: "موظف عمليات CIP",
        base_salary: 8000,
      },
    ];

    for (const spec of testUsersSpec) {
      let emp: any = await Employee.findOne({
        where: { code: spec.code },
        transaction,
      });

      if (!emp) {
        emp = await Employee.create(
          {
            code: spec.code,
            full_name: spec.full_name,
            birth_date: new Date("1993-05-10"),
            age: 33,
            phone_number: spec.phone_number,
            gender: "M",
            national_id: spec.national_id,
            email: spec.email,
            address: "القاهرة، مصر",
            marital_status: "single",
            department_id: 1,
            company_id: cip.id,
            is_active: true,
            is_deleted: false,
            created_by: 1,
            updated_by: 1,
            deleted_by: 1,
          },
          { transaction }
        );
      } else if (emp.company_id !== cip.id) {
        emp.company_id = cip.id;
        await emp.save({ transaction });
      }

      const existingContract = await EmployeeContract.findOne({
        where: { employee_id: emp.id, status: "active", is_deleted: false },
        transaction,
      });

      if (!existingContract) {
        await EmployeeContract.create(
          {
            employee_id: emp.id,
            department_id: 1,
            shift_id: 1,
            company_id: cip.id,
            job_title: spec.job_title,
            start_date: new Date("2026-01-01"),
            base_salary: spec.base_salary,
            status: "active",
            overtime_enabled: true,
            created_by: 1,
            updated_by: 1,
            is_active: true,
            is_deleted: false,
          },
          { transaction }
        );
      }

      let usr: any = await User.findOne({
        where: { email: spec.email },
        transaction,
      });

      if (!usr) {
        usr = await User.create(
          {
            name: spec.full_name,
            email: spec.email,
            phoneNumber: spec.phone_number,
            password: "Cip123@",
            role: spec.role,
            employee_id: emp.id,
            company_id: cip.id,
            isActive: true,
            isBlock: false,
            is_deleted: false,
            force_reset_password: false,
          },
          { transaction }
        );
      } else {
        await User.update(
          {
            password: passwordHash,
            role: spec.role,
            employee_id: emp.id,
            company_id: cip.id,
            isActive: true,
            is_deleted: false,
            force_reset_password: false,
          },
          { where: { id: usr.id }, transaction }
        );
      }
      console.log(`✅ Ready CIP user: ${spec.email} (${spec.role}) -> emp #${emp.id}, company #${cip.id}`);
    }

    await transaction.commit();
    console.log("🎉 Multi-company CIP test data seeded successfully!");
    process.exit(0);
  } catch (err) {
    await transaction.rollback();
    console.error("❌ Failed to seed CIP test data:", err);
    process.exit(1);
  }
}

seedMultiCompanyTest();
