"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Loader2, RefreshCw, UserCheck, ShieldCheck, Upload, Image as ImageIcon } from "lucide-react";
import Modal from "@/components/ui/Modal";
import { notify } from "@/lib/toast";
import api from "@/lib/api";

interface EnrollBiometricModalProps {
  employeeId: number;
  employeeName?: string;
  isAr?: boolean;
  onEnrolled?: () => void;
  className?: string;
}

export function EnrollBiometricButton({
  employeeId,
  employeeName,
  isAr = true,
  onEnrolled,
  className = "",
}: EnrollBiometricModalProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"camera" | "upload">("upload");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(isAr ? "متصفحك لا يدعم فتح الكاميرا" : "Camera unsupported");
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

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch((e) => console.error("Video play error:", e));
        };
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError(isAr ? "تعذر فتح الكاميرا. يرجى منح الإذن للمتصفح." : "Camera permission denied.");
    }
  }, [isAr]);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
  }, [stream]);

  useEffect(() => {
    if (open) {
      setCapturedPhoto(null);
      if (mode === "camera") {
        startCamera();
      } else {
        stopCamera();
      }
    } else {
      stopCamera();
    }
  }, [open, mode]);

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current || document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      setCapturedPhoto(canvas.toDataURL("image/jpeg", 0.9));
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      notify.error(isAr ? "يرجى اختيار ملف صورة صالح (JPEG, PNG, WebP)" : "Please select a valid image file");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCapturedPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEnroll = async () => {
    if (!capturedPhoto) {
      notify.error(isAr ? "يرجى اختيار أو التقاط صورة الوجه أولاً" : "Please select or capture photo first");
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post(`/employee/${employeeId}/biometric`, {
        photo_data: capturedPhoto,
      });

      if (res?.status === 200 || res?.status === 201) {
        notify.success(isAr ? "تم تحديث بصمة الوجه المرجعية بنجاح! سيتم الاعتماد عليها في مطابقة الحضور بالسيلفي." : "Reference face enrolled successfully!");
        onEnrolled?.();
        setOpen(false);
      } else {
        notify.error(res?.data?.message || (isAr ? "فشل تسجيل بصمة الوجه" : "Enrollment failed"));
      }
    } catch (err: any) {
      console.error("Enrollment error:", err);
      notify.error(err?.response?.data?.message || err?.message || (isAr ? "حدث خطأ أثناء تسجيل بصمة الوجه" : "Enrollment error"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-all ${className}`}
      >
        <UserCheck className="w-3.5 h-3.5" />
        <span>{isAr ? "تعديل صورة الوجه المرجعية" : "Change Reference Face"}</span>
      </button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={isAr ? `تحديث بصمة الوجه المرجعية: ${employeeName || ""}` : "Update Biometric Reference Face"}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            {isAr
              ? "يمكنك رفع صورة شخصية من جهازك أو فتح الكاميرا والتقاط صورة مباشرة لتحديث بصمة الوجه المرجعية للموظف."
              : "Upload a photo from your computer or use the camera to set the employee's reference face."}
          </p>

          {/* Tab Selector */}
          <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => { setMode("upload"); setCapturedPhoto(null); }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                mode === "upload" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isAr ? "رفع صورة من الكمبيوتر" : "Upload File"}</span>
            </button>

            <button
              type="button"
              onClick={() => { setMode("camera"); setCapturedPhoto(null); }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                mode === "camera" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isAr ? "التقاط بالكاميرا" : "Use Camera"}</span>
            </button>
          </div>

          <div className="relative h-72 sm:h-[360px] w-full bg-slate-100 border border-slate-200 rounded-xl overflow-hidden flex items-center justify-center">
            {capturedPhoto ? (
              <img src={capturedPhoto} alt="Reference Photo Preview" className="w-full h-full object-cover" />
            ) : mode === "upload" ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-full border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-xl flex flex-col items-center justify-center cursor-pointer p-4 text-center group transition-all bg-slate-50"
              >
                <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                  <ImageIcon className="w-6 h-6" />
                </div>
                <p className="text-xs font-semibold text-slate-700">
                  {isAr ? "اضغط هنا لاختيار صورة الوجه المرجعية" : "Click to select a reference photo"}
                </p>
                <p className="text-[10px] text-slate-500 mt-1">PNG, JPG, WEBP (Max 10MB)</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>
            ) : cameraError ? (
              <div className="p-4 text-center text-rose-600 text-xs">
                <p className="mb-2">{cameraError}</p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg inline-flex items-center gap-1 shadow-sm"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
                </button>
              </div>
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
                    {isAr ? "اجعل الوجه واضحاً وداخل الإطار" : "Center face in oval"}
                  </span>
                </div>
              </>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>

            {capturedPhoto ? (
              <>
                <button
                  type="button"
                  onClick={() => setCapturedPhoto(null)}
                  disabled={submitting}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{isAr ? "اختيار صورة أخرى" : "Choose Another"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleEnroll}
                  disabled={submitting}
                  className="px-4 py-1.5 text-xs font-semibold !text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{isAr ? "جاري التشفير والحفظ..." : "Encoding..."}</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{isAr ? "اعتماد كصورة مرجعية" : "Save Reference"}</span>
                    </>
                  )}
                </button>
              </>
            ) : mode === "camera" ? (
              <button
                type="button"
                onClick={capturePhoto}
                disabled={!!cameraError}
                className="px-4 py-1.5 text-xs font-semibold !text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isAr ? "التقاط الصورة الحالية" : "Capture Photo"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-1.5 text-xs font-semibold !text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isAr ? "تصفح الصور" : "Browse Files"}</span>
              </button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
