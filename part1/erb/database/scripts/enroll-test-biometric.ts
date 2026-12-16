import dotenv from "dotenv";
dotenv.config();

import { dataBase } from "../db.connection";
import "../Models/relations";
import Employee from "../Models/employee";
import EmployeeBiometrics from "../Models/employee_biometrics";
import { StorageService } from "../../src/services/storage/storageService";

async function enrollTestBiometrics() {
  console.log("==========================================================");
  console.log("🧪 SEEDING TEST BIOMETRIC ENROLLMENTS FOR EMPLOYEES");
  console.log("==========================================================");

  await dataBase.connectionDB();

  const employees = await Employee.findAll({ where: { is_deleted: false } });

  if (employees.length === 0) {
    console.log("⚠️ No employees found in database.");
    process.exit(0);
  }

  // Create mock 128-d reference descriptor vector
  const mockDescriptor = Array.from({ length: 128 }, () => Math.random() * 0.1);

  // Valid 1x1 JPEG byte header
  const sampleJpegHeader = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
    0x00, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01,
    0x11, 0x00, 0xff, 0xc4, 0x00, 0x1f, 0x00, 0x00, 0x01, 0x05, 0x01, 0x01,
    0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0xff,
    0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xd2, 0xcf, 0x20,
    0xff, 0xd9
  ]);
  const padding = Buffer.alloc(100, 0x00);
  const sampleJpegBuffer = Buffer.concat([sampleJpegHeader, padding]);

  for (const emp of employees) {
    const { relativeUrl: reference_photo_url } = await StorageService.saveReferencePhoto(
      sampleJpegBuffer,
      emp.id
    );

    // Deactivate old records
    await EmployeeBiometrics.update(
      { is_active: false },
      { where: { employee_id: emp.id, is_active: true } }
    );

    // Create active biometric record
    const record = await EmployeeBiometrics.create({
      employee_id: emp.id,
      reference_photo_url,
      face_descriptor: mockDescriptor,
      face_model_version: "facenet_v1",
      is_active: true,
    });

    console.log(`✅ Biometric reference enrolled for Employee ID ${emp.id} (${emp.full_name || emp.code}): Biometric Record ID #${record.id}`);
  }

  console.log("==========================================================");
  console.log("🎉 TEST BIOMETRICS SUCCESSFULLY SEEDED!");
  console.log("==========================================================");

  process.exit(0);
}

enrollTestBiometrics().catch((err) => {
  console.error("❌ Failed to seed test biometrics:", err);
  process.exit(1);
});
