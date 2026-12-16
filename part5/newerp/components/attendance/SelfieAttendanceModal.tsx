"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  MapPin,
  Loader2,
  RefreshCw,
  LogIn,
  LogOut,
  CheckCircle2,
  ShieldAlert,
  UserCheck,
  ScanFace,
  XCircle,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { getUser } from "@/lib/auth";
import { notify } from "@/lib/toast";
import { employeeService, type Employee } from "@/lib/services";
import { createSelfieAttendance } from "@/lib/services/attendanceService";
import { notifyAttendanceRecorded } from "@/lib/attendance/attendanceLive";

type AttendanceAction = "auto" | "check_in" | "check_out";

interface VerificationFeedback {
  status: "success" | "mismatch" | "error";
  message: string;
  employeeName?: string;
}

interface SelfieAttendanceModalProps {
  isAr?: boolean;
  variant?: "button" | "icon";
  className?: string;
  onAttendanceRecorded?: () => void;
}

export function SelfieAttendanceButton({
  isAr = true,
  variant = "button",
  className = "",
  onAttendanceRecorded,
}: SelfieAttendanceModalProps) {
  const user = getUser();
  const isManagerOrAdmin =
    !!user && ["SUPER-ADMIN", "ADMIN", "HR"].includes(user.role);

  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<AttendanceAction>("auto");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | "">("");
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [fetchingGps, setFetchingGps] = useState(false);
  const [feedback, setFeedback] = useState<VerificationFeedback | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!open || !isManagerOrAdmin || employees.length > 0) return;
    setLoadingEmployees(true);
    employeeService
      .getAll({ limit: 500 })
      .then((res) => {
        setEmployees(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(() => {})
      .finally(() => setLoadingEmployees(false));
  }, [open, isManagerOrAdmin, employees.length]);

  const employeeOptions = useMemo(
    () =>
      employees.map((emp) => ({
        value: emp.id,
        label: emp.code ? `${emp.full_name} (${emp.code})` : emp.full_name,
        searchText: `${emp.full_name || ""} ${emp.code || ""}`,
      })),
    [employees]
  );

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === Number(selectedEmployeeId)),
    [employees, selectedEmployeeId]
  );

  // Stop camera stream
  const stopCamera = useCallback(() => {
    const active = streamRef.current;
    if (active) {
      active.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setStream(null);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Initialize camera stream
  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(isAr ? "متصفحك لا يدعم فتح الكاميرا" : "Your browser does not support camera access");
      return;
    }

    if (
      window.location.protocol !== "https:" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ) {
      setCameraError(isAr ? "يتطلب فتح الكاميرا استخدام اتصال آمن (HTTPS)" : "Camera requires an HTTPS connection");
      return;
    }

    try {
      let mediaStream: MediaStream;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);
    } catch (err: any) {
      console.error("Camera access error:", err);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setCameraError(isAr ? "تم رفض إذن الوصول للكاميرا. يرجى منح الإذن من إعدادات المتصفح." : "Camera permission denied.");
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        setCameraError(isAr ? "لم يتم العثور على كاميرا متصلة بالجهاز." : "No camera device found.");
      } else {
        setCameraError(isAr ? "فشل تشغيل الكاميرا. يرجى التأكد من عدم استخدامها من تطبيق آخر." : "Failed to access camera.");
      }
    }
  }, [isAr]);

  // Attach stream to video element when mounted
  useEffect(() => {
    if (stream && videoRef.current && !capturedPhoto) {
      videoRef.current.srcObject = stream;
      videoRef.current.onloadedmetadata = () => {
        videoRef.current?.play().catch(() => {});
      };
    }
  }, [stream, capturedPhoto]);

  // Get current GPS coordinates
  const fetchLocation = useCallback(() => {
    setGpsError(null);
    setFetchingGps(true);

    if (!navigator.geolocation) {
      setGpsError(isAr ? "متصفحك لا يدعم تحديد الموقع الجغرافي (GPS)" : "Geolocation not supported");
      setFetchingGps(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setFetchingGps(false);
      },
      (err) => {
        setFetchingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(isAr ? "تم رفض إذن الوصول للموقع الجغرافي (GPS)" : "GPS permission denied");
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError(isAr ? "تعذر تحديد الموقع الجغرافي حالياً" : "GPS position unavailable");
        } else {
          setGpsError(isAr ? "انتهت مهلة جلب الموقع الجغرافي" : "GPS request timeout");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, [isAr]);

  // Open / close modal handler
  useEffect(() => {
    if (open) {
      setCapturedPhoto(null);
      setSelectedEmployeeId("");
      setFeedback(null);
      startCamera();
      fetchLocation();
    } else {
      stopCamera();
    }
  }, [open, startCamera, stopCamera, fetchLocation]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Capture current frame from video stream
  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const srcW = video.videoWidth || 640;
    const srcH = video.videoHeight || 480;
    const maxWidth = 960;
    const scale = srcW > maxWidth ? maxWidth / srcW : 1;
    const canvas = canvasRef.current || document.createElement("canvas");
    canvas.width = Math.round(srcW * scale);
    canvas.height = Math.round(srcH * scale);

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setCapturedPhoto(dataUrl);
      setFeedback(null);
    }
  };

  // Retake photo
  const retakePhoto = () => {
    setCapturedPhoto(null);
    setFeedback(null);
    if (!streamRef.current) {
      startCamera();
    }
  };

  // Reset for next person (manager kiosk flow)
  const resetForNextPerson = () => {
    setCapturedPhoto(null);
    setSelectedEmployeeId("");
    setFeedback(null);
    if (!streamRef.current) {
      startCamera();
    }
  };

  // Submit Selfie Attendance
  const handleSubmit = async () => {
    if (!capturedPhoto) {
      notify.error(isAr ? "يرجى التقاط صورة الوجه أولاً" : "Please capture a photo first");
      return;
    }

    if (isManagerOrAdmin && !selectedEmployeeId) {
      notify.error(isAr ? "يرجى اختيار الموظف المصوَّر أولاً" : "Please select the photographed employee");
      return;
    }

    if (!isManagerOrAdmin && !gpsLocation) {
      notify.error(isAr ? "يرجى الانتظار لحين جلب الموقع الجغرافي (GPS)" : "GPS location required");
      fetchLocation();
      return;
    }

    try {
      setSubmitting(true);
      setFeedback(null);

      const res = await createSelfieAttendance({
        photo_data: capturedPhoto,
        latitude: gpsLocation?.lat ?? null,
        longitude: gpsLocation?.lng ?? null,
        attendance_type: action === "auto" ? undefined : (action.toUpperCase() as any),
        employee_id: isManagerOrAdmin ? Number(selectedEmployeeId) : undefined,
      });

      const msg =
        res?.meta?.message ||
        res?.message ||
        (isAr ? "الصورة مطابقة — تم تسجيل الحضور بنجاح" : "Face matched — attendance recorded successfully");

      setFeedback({
        status: "success",
        message: msg,
        employeeName: selectedEmployee?.full_name || user?.name,
      });

      notify.success(msg);
      notifyAttendanceRecorded();
      onAttendanceRecorded?.();

      if (!isManagerOrAdmin) {
        setOpen(false);
      }
    } catch (err: any) {
      const errMsg =
        err?.message ||
        (isAr ? "تعذر التحقق من الصورة أو تسجيل الحضور" : "Failed to verify face or record attendance");
      const isMismatch =
        errMsg.includes("لا تتطابق") ||
        errMsg.includes("غير مطابقة") ||
        errMsg.toLowerCase().includes("mismatch");

      setFeedback({
        status: isMismatch ? "mismatch" : "error",
        message: errMsg,
        employeeName: selectedEmployee?.full_name,
      });
      notify.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const modeButtons: { id: AttendanceAction; label: string; icon: typeof LogIn }[] = [
    { id: "auto", label: isAr ? "تلقائي" : "Auto", icon: RefreshCw },
    { id: "check_in", label: isAr ? "حضور" : "Check In", icon: LogIn },
    { id: "check_out", label: isAr ? "انصراف" : "Check Out", icon: LogOut },
  ];

  const triggerTitle = isAr ? "تسجيل الحضور بالوجه" : "Face Attendance Camera";

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 p-2.5 text-indigo-600 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-100 ${className}`}
          title={triggerTitle}
          aria-label={triggerTitle}
        >
          <ScanFace className="h-5 w-5" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl !text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition-all ${className}`}
        >
          <ScanFace className="w-4 h-4" />
          <span>{triggerTitle}</span>
        </button>
      )}

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={
          isManagerOrAdmin
            ? isAr
              ? "تسجيل الحضور بالوجه (كاميرا المدير)"
              : "Face Attendance Camera (Manager)"
            : isAr
              ? "تسجيل الحضور بالوجه والجي بي إس"
              : "Selfie & GPS Attendance"
        }
      >
        <div className="space-y-4">
          {/* Action Mode Selector */}
          <div className="flex flex-wrap gap-2">
            {modeButtons.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setAction(id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition ${
                  action === id
                    ? "bg-indigo-600 !text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Camera Container */}
          <div className="relative h-72 sm:h-[340px] w-full bg-slate-100 border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center">
            {cameraError ? (
              <div className="p-6 text-center text-rose-600 max-w-md">
                <ShieldAlert className="w-11 h-11 mx-auto mb-2 text-rose-500" />
                <p className="font-semibold text-sm mb-3">{cameraError}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 rounded-lg transition-all inline-flex items-center gap-1.5 shadow-sm"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? "إعادة المحاولة" : "Retry Camera"}</span>
                </button>
              </div>
            ) : capturedPhoto ? (
              <img src={capturedPhoto} alt="Captured Selfie" className="w-full h-full object-cover" />
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover transform -scale-x-100"
                />
                <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-2">
                  <div className="h-[84%] aspect-[3/4] rounded-[50%] border-4 border-dashed border-indigo-400/90 shadow-[0_0_24px_rgba(99,102,241,0.35)]" />
                  <span className="mt-2 text-xs font-semibold text-slate-700 bg-white/95 px-4 py-1 rounded-full shadow-sm border border-slate-200">
                    {isAr ? "ضع الوجه داخل الإطار الموضح" : "Center face inside oval"}
                  </span>
                </div>
              </>
            )}

            <canvas ref={canvasRef} className="hidden" />
          </div>

          {/* Employee Selection for Manager / Admin after capturing photo */}
          {isManagerOrAdmin && capturedPhoto && (
            <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                  <span>{isAr ? "اختر الموظف المصوَّر:" : "Select photographed employee:"}</span>
                </label>
                {loadingEmployees && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />}
              </div>
              <SearchableSelect
                size="sm"
                options={employeeOptions}
                value={selectedEmployeeId}
                onChange={(val) => {
                  setSelectedEmployeeId(val ? Number(val) : "");
                  setFeedback(null);
                }}
                allowClear
                clearLabel={isAr ? "-- اختر الموظف --" : "-- Select Employee --"}
                placeholder={isAr ? "-- اختر الموظف --" : "-- Select Employee --"}
                searchPlaceholder={isAr ? "بحث بالاسم أو كود الموظف..." : "Search by name or code..."}
              />
            </div>
          )}

          {/* Location Status Bar */}
          <div className="flex items-center justify-between px-3 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs">
            <div className="flex items-center gap-2">
              <MapPin className={`w-4 h-4 shrink-0 ${gpsLocation ? "text-emerald-600" : "text-amber-500"}`} />
              {fetchingGps ? (
                <span className="text-slate-600 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {isAr ? "جاري جلب إحداثيات GPS..." : "Fetching GPS..."}
                </span>
              ) : gpsLocation ? (
                <span className="text-slate-700 font-mono">
                  GPS: {gpsLocation.lat.toFixed(5)}, {gpsLocation.lng.toFixed(5)}
                </span>
              ) : (
                <span className="text-slate-600">
                  {gpsError ||
                    (isManagerOrAdmin
                      ? isAr
                        ? "GPS غير مفعّل (متاح في وضع المدير)"
                        : "GPS unavailable (Manager mode)"
                      : isAr
                        ? "لم يتم تحديد الموقع"
                        : "Location unknown")}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={fetchLocation}
              className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{isAr ? "تحديث" : "Refresh"}</span>
            </button>
          </div>

          {/* Inline Verification Result */}
          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                feedback.status === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-900"
              }`}
            >
              <div className="flex items-start gap-2">
                {feedback.status === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5 flex-1">
                  <p className="font-bold">
                    {feedback.status === "success"
                      ? isAr
                        ? `تم التحقق بنجاح${feedback.employeeName ? ` — ${feedback.employeeName}` : ""}`
                        : `Verified${feedback.employeeName ? ` — ${feedback.employeeName}` : ""}`
                      : feedback.status === "mismatch"
                        ? isAr
                          ? "الصورة غير مطابقة للموظف المختار!"
                          : "Face does NOT match selected employee!"
                        : isAr
                          ? "تعذر تسجيل الحضور"
                          : "Attendance Error"}
                  </p>
                  <p className="leading-relaxed">{feedback.message}</p>
                </div>
              </div>
              {feedback.status === "success" && isManagerOrAdmin && (
                <button
                  type="button"
                  onClick={resetForNextPerson}
                  className="px-3 py-1.5 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 !text-white rounded-lg inline-flex items-center gap-1.5 transition-all"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isAr ? "تصوير موظف آخر" : "Capture Next Person"}</span>
                </button>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all"
            >
              {isAr ? "إغلاق" : "Close"}
            </button>

            {capturedPhoto ? (
              <>
                <button
                  type="button"
                  onClick={retakePhoto}
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? "إعادة الالتقاط" : "Retake"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={
                    submitting ||
                    (isManagerOrAdmin && !selectedEmployeeId) ||
                    (!isManagerOrAdmin && !gpsLocation)
                  }
                  className="px-5 py-2 text-xs font-semibold !text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl shadow-sm transition-all inline-flex items-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isAr ? "جاري التحقق والتسجيل..." : "Verifying..."}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isAr ? "تأكيد وتسجيل الحضور" : "Confirm Attendance"}</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={capturePhoto}
                disabled={!!cameraError}
                className="px-5 py-2 text-xs font-semibold !text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl shadow-sm transition-all inline-flex items-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>{isAr ? "التقاط الصورة" : "Capture Photo"}</span>
              </button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
