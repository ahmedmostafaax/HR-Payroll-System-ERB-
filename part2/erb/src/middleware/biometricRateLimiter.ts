import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/appError";

interface RateRecord {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateRecord>();
const WINDOW_MS = 60 * 1000; // 1 minute window
const MAX_ATTEMPTS = 6; // Max 6 biometric requests per minute

/**
 * In-memory rate limiting middleware for biometric endpoints.
 */
export function biometricRateLimiter(req: Request, res: Response, next: NextFunction) {
  const user = (req as any).user;
  const ip = req.ip || req.headers["x-forwarded-for"] || "unknown";
  const isKioskTarget =
    user && ["SUPER-ADMIN", "ADMIN", "HR"].includes(user.role) && req.body?.employee_id;
  const identifier = user?.id
    ? isKioskTarget
      ? `user_${user.id}_emp_${req.body.employee_id}`
      : `user_${user.id}`
    : `ip_${ip}`;

  const now = Date.now();
  const record = rateLimitMap.get(identifier);

  if (!record || now > record.resetTime) {
    rateLimitMap.set(identifier, { count: 1, resetTime: now + WINDOW_MS });
    return next();
  }

  if (record.count >= MAX_ATTEMPTS) {
    return next(
      new AppError(
        "تجاوزت الحد المسموح من محاولات التحقق من الوجه — يرجى الانتظار لمدة دقيقة واحدة قبل المحاولة مجدداً",
        429
      )
    );
  }

  record.count += 1;
  return next();
}
