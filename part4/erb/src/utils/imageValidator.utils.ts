import { AppError } from "./appError";

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB limit

/**
 * Validates actual image content bytes (magic numbers), rejects SVG/HTML/Executables,
 * and ensures image size is within acceptable bounds.
 */
export function validateAndDecodeImage(rawPhoto: any): Buffer {
  if (!rawPhoto) {
    throw new AppError("يرجى توفير صورة صالحة", 400);
  }

  let buffer: Buffer;
  if (typeof rawPhoto === "string" && rawPhoto.startsWith("data:image")) {
    const base64Data = rawPhoto.replace(/^data:image\/\w+;base64,/, "");
    buffer = Buffer.from(base64Data, "base64");
  } else if (typeof rawPhoto === "string" && /^[A-Za-z0-9+/=]+$/.test(rawPhoto.slice(0, 100))) {
    buffer = Buffer.from(rawPhoto, "base64");
  } else if (Buffer.isBuffer(rawPhoto)) {
    buffer = rawPhoto;
  } else {
    throw new AppError("صيغة بيانات الصورة غير مدعومة", 400);
  }

  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new AppError("حجم الصورة يتجاوز الحد المسموح به (10 ميجابايت)", 400);
  }

  if (buffer.length < 100) {
    throw new AppError("ملف الصورة تالف أو غير مكتمل", 400);
  }

  // Validate magic bytes header for JPEG, PNG, and WEBP
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50;

  // Reject SVG, HTML, XML, Scripts, and Windows Executables (MZ header)
  const headerSample = buffer.slice(0, 150).toString("utf8").toLowerCase();
  if (
    headerSample.includes("<svg") ||
    headerSample.includes("<?xml") ||
    headerSample.includes("<html") ||
    headerSample.includes("<script") ||
    (buffer[0] === 0x4d && buffer[1] === 0x5a) // Executable MZ header
  ) {
    throw new AppError("نوع الملف غير مسموح به — يُسمح فقط بصور JPEG أو PNG أو WEBP حقيقية", 400);
  }

  if (!isJpeg && !isPng && !isWebp) {
    throw new AppError("صيغة الصورة غير مدعومة — يجب رفع صورة JPEG أو PNG أو WEBP صالحة", 400);
  }

  return buffer;
}
