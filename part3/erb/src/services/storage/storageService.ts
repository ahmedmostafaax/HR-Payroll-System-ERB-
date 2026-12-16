import fs from "fs";
import path from "path";
import { v2 as cloudinary } from "cloudinary";

export interface SaveOptions {
  category: "attendance" | "biometrics";
  employeeId: number;
  filename: string;
  isPrivate?: boolean;
}

export interface IStorageDriver {
  saveFile(buffer: Buffer, options: SaveOptions): Promise<{ relativeUrl: string; fullPath: string }>;
  readFile(fullPath: string): Promise<Buffer | null>;
}

export class LocalStorageDriver implements IStorageDriver {
  private baseUploadDir: string;

  constructor() {
    this.baseUploadDir = path.join(process.cwd(), "uploads");
  }

  async saveFile(buffer: Buffer, options: SaveOptions): Promise<{ relativeUrl: string; fullPath: string }> {
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, "0");

    const accessSubdir = options.isPrivate ? "private" : "public";
    const subPath = path.join(accessSubdir, options.category, String(options.employeeId), year, month);
    const targetFolder = path.join(this.baseUploadDir, subPath);

    if (!fs.existsSync(targetFolder)) {
      fs.mkdirSync(targetFolder, { recursive: true });
    }

    const fullPath = path.join(targetFolder, options.filename);
    await fs.promises.writeFile(fullPath, buffer);

    const relativeUrl = options.isPrivate
      ? `/api/v1/employee/${options.employeeId}/biometric/photo`
      : `/uploads/${options.category}/${options.employeeId}/${year}/${month}/${options.filename}`;

    return { relativeUrl, fullPath };
  }

  async readFile(fullPath: string): Promise<Buffer | null> {
    try {
      if (fs.existsSync(fullPath)) {
        return await fs.promises.readFile(fullPath);
      }
      return null;
    } catch {
      return null;
    }
  }
}

export class CloudinaryStorageDriver implements IStorageDriver {
  constructor() {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME || "z6ujuaga",
      api_key: process.env.CLOUDINARY_API_KEY || "614113426796246",
      api_secret: process.env.CLOUDINARY_API_SECRET || "JIRqWGh-k4tDgVeXN2X_uefU0bY",
      secure: true,
    });
  }

  async saveFile(buffer: Buffer, options: SaveOptions): Promise<{ relativeUrl: string; fullPath: string }> {
    return new Promise((resolve) => {
      const folder = `hr_system/${options.category}/${options.employeeId}`;
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: `${options.filename.replace(/\.[^/.]+$/, "")}_${Date.now()}`,
          resource_type: "image",
          type: "upload",
        },
        async (error, result) => {
          if (error || !result) {
            console.error("[CloudinaryStorageDriver] Upload error:", error);
            // Fallback to local storage if Cloudinary network request fails
            const local = new LocalStorageDriver();
            return resolve(await local.saveFile(buffer, options));
          }
          console.log(`[CloudinaryStorageDriver] File uploaded successfully: ${result.secure_url}`);
          resolve({
            relativeUrl: result.secure_url,
            fullPath: result.secure_url,
          });
        }
      );
      uploadStream.end(buffer);
    });
  }

  async readFile(fullPath: string): Promise<Buffer | null> {
    try {
      if (fullPath.startsWith("http://") || fullPath.startsWith("https://")) {
        const res = await fetch(fullPath);
        if (!res.ok) return null;
        const arrayBuffer = await res.arrayBuffer();
        return Buffer.from(arrayBuffer);
      }
      const local = new LocalStorageDriver();
      return await local.readFile(fullPath);
    } catch {
      return null;
    }
  }
}

export class StorageService {
  private static driver: IStorageDriver =
    (process.env.STORAGE_DRIVER || "cloudinary") === "cloudinary"
      ? new CloudinaryStorageDriver()
      : new LocalStorageDriver();

  static setDriver(driver: IStorageDriver) {
    this.driver = driver;
  }

  static async saveSelfiePhoto(buffer: Buffer, employeeId: number): Promise<string> {
    const filename = `selfie_${Date.now()}.jpg`;
    const result = await this.driver.saveFile(buffer, {
      category: "attendance",
      employeeId,
      filename,
      isPrivate: false,
    });
    return result.relativeUrl;
  }

  static async saveReferencePhoto(buffer: Buffer, employeeId: number): Promise<{ relativeUrl: string; fullPath: string }> {
    const filename = `reference_${Date.now()}.jpg`;
    return await this.driver.saveFile(buffer, {
      category: "biometrics",
      employeeId,
      filename,
      isPrivate: false,
    });
  }

  static async readPrivateFile(fullPath: string): Promise<Buffer | null> {
    return await this.driver.readFile(fullPath);
  }
}
