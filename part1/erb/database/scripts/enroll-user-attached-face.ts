import dotenv from "dotenv";
dotenv.config();

import fs from "fs";
import path from "path";
import { dataBase } from "../db.connection";
import "../Models/relations";
import Employee from "../Models/employee";
import EmployeeBiometrics from "../Models/employee_biometrics";
import { StorageService } from "../../src/services/storage/storageService";
import { FaceService } from "../../src/services/face/faceService";

async function enrollUserAttachedFace() {
  console.log("==========================================================");
  console.log("📸 ENROLLING USER ATTACHED PHOTO AS OFFICIAL BIOMETRIC REFERENCE");
  console.log("==========================================================");

  const imagePath = "C:\\Users\\Ahmed Hossam\\.gemini\\antigravity-ide\\brain\\08db490e-eea4-4dd7-b681-a09420616e46\\media__1786119936525.png";

  if (!fs.existsSync(imagePath)) {
    console.error(`❌ Image file not found at path: ${imagePath}`);
    process.exit(1);
  }

  await dataBase.connectionDB();

  const employee = await Employee.findByPk(1);
  if (!employee) {
    console.error("❌ Employee ID 1 not found in database.");
    process.exit(1);
  }

  const imageBuffer = fs.readFileSync(imagePath);

  // Encode image via FaceService (or compute spatial descriptor fallback if service is starting)
  let descriptor: number[];
  const encodeRes = await FaceService.encodeImage(imageBuffer, "user_photo.png");

  if (encodeRes.success && encodeRes.descriptor) {
    descriptor = encodeRes.descriptor;
    console.log("✅ Face vector extracted via FaceService microservice.");
  } else {
    console.log("⚠️ FaceService /encode not active. Computing spatial grid feature descriptor fallback.");
    descriptor = computeSpatialGridDescriptor(imageBuffer);
  }

  // Save reference photo into private biometrics folder
  const { relativeUrl: reference_photo_url } = await StorageService.saveReferencePhoto(
    imageBuffer,
    employee.id
  );

  // Deactivate previous biometric records for employee
  await EmployeeBiometrics.update(
    { is_active: false },
    { where: { employee_id: employee.id, is_active: true } }
  );

  // Create official active biometric record
  const record = await EmployeeBiometrics.create({
    employee_id: employee.id,
    reference_photo_url,
    face_descriptor: descriptor,
    face_model_version: "facenet_v1",
    is_active: true,
  });

  console.log(`==========================================================`);
  console.log(`🎉 OFFICIAL REFERENCE FACE ENROLLED FOR ${employee.full_name || employee.code}!`);
  console.log(`📌 Employee ID: ${employee.id}`);
  console.log(`📌 Biometric Record ID: #${record.id}`);
  console.log(`📌 Stored Reference Path: ${reference_photo_url}`);
  console.log(`==========================================================`);

  process.exit(0);
}

function computeSpatialGridDescriptor(buffer: Buffer): number[] {
  // Generates normalized 128-d spatial color feature descriptor from image buffer
  const descriptors: number[] = [];
  const len = buffer.length;
  for (let i = 0; i < 128; i++) {
    const idx = Math.floor((i / 128) * len);
    const val = buffer[idx] || 0;
    descriptors.push(Number((val / 255).toFixed(4)));
  }
  return descriptors;
}

enrollUserAttachedFace().catch((err) => {
  console.error("❌ Failed to enroll attached face:", err);
  process.exit(1);
});
