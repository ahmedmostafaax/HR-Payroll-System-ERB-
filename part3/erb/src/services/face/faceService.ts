import dotenv from "dotenv";
dotenv.config();

const DEFAULT_FACE_SERVICE_URL = "http://127.0.0.1:8000";
const REQUEST_TIMEOUT_MS = 10000; // 10 seconds timeout

export interface EncodeResponse {
  success: boolean;
  descriptor?: number[];
  reason?: string;
}

export interface VerifyResponse {
  success: boolean;
  match: boolean;
  distance?: number;
  threshold?: number;
  reason?: string;
}

export class FaceService {
  private static get baseUrl(): string {
    return process.env.FACE_SERVICE_URL || DEFAULT_FACE_SERVICE_URL;
  }

  /**
   * Sends reference image buffer to internal python face-service /encode with timeout.
   */
  static async encodeImage(imageBuffer: Buffer, filename: string = "photo.jpg"): Promise<EncodeResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const blob = new Blob([new Uint8Array(imageBuffer)], { type: "image/jpeg" });
      const formData = new FormData();
      formData.append("file", blob, filename);

      const response = await fetch(`${this.baseUrl}/encode`, {
        method: "POST",
        body: formData as any,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        const errText = await response.text();
        console.error("[FaceService] /encode returned non-ok status:", response.status);
        return { success: false, reason: "service_error" };
      }

      return (await response.json()) as EncodeResponse;
    } catch (err: any) {
      clearTimeout(timer);
      if (err.name === "AbortError") {
        console.error("[FaceService] /encode request timed out (>10s)");
        return { success: false, reason: "timeout" };
      }
      console.error("[FaceService] /encode connection failed:", err?.message);
      return { success: false, reason: "connection_failed" };
    }
  }

  /**
   * Sends selfie image buffer and reference vector to internal python face-service /verify with timeout.
   */
  static async verifyFace(
    selfieBuffer: Buffer,
    referenceDescriptor: number[],
    filename: string = "selfie.jpg"
  ): Promise<VerifyResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const blob = new Blob([new Uint8Array(selfieBuffer)], { type: "image/jpeg" });
      const formData = new FormData();
      formData.append("selfie", blob, filename);
      formData.append("reference_descriptor", JSON.stringify(referenceDescriptor));

      const response = await fetch(`${this.baseUrl}/verify`, {
        method: "POST",
        body: formData as any,
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (!response.ok) {
        console.error("[FaceService] /verify returned non-ok status:", response.status);
        return { success: false, match: false, reason: "service_error" };
      }

      return (await response.json()) as VerifyResponse;
    } catch (err: any) {
      clearTimeout(timer);
      if (err.name === "AbortError") {
        console.error("[FaceService] /verify request timed out (>10s)");
        return { success: false, match: false, reason: "timeout" };
      }
      console.error("[FaceService] /verify connection failed:", err?.message);
      return { success: false, match: false, reason: "connection_failed" };
    }
  }
}
