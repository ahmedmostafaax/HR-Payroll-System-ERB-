"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Camera, Loader2, QrCode, ShieldCheck, MapPin } from "lucide-react";
import { RoleGuard } from "@/components/shared";
import { EmployeeQrCard, buildEmployeeQrPayload } from "@/components/employee/EmployeeQrCard";
import { SelfieAttendanceButton } from "@/components/attendance/SelfieAttendanceModal";
import { EnrollBiometricButton } from "@/components/attendance/EnrollBiometricModal";
import { employeeService, type Employee } from "@/lib/services";
import { notify, type ApiErrorLike } from "@/lib/toast";

export default function MyAttendancePage() {
  const params = useParams();
  const locale = params?.locale as string;
  const isAr = locale === "ar";
  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [payload, setPayload] = useState<ReturnType<typeof buildEmployeeQrPayload> | null>(null);

  useEffect(() => {
    employeeService
      .getMe()
      .then((emp) => {
        if (emp) {
          setEmployee(emp);
          setPayload(buildEmployeeQrPayload(emp));
        }
      })
      .catch((err) => notify.handleApiError(err as ApiErrorLike))
      .finally(() => setLoading(false));
  }, []);

  return (
    <RoleGuard permission="read:ownAttendance">
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mb-1">
              {isAr ? "تسجيل الحضور والانصراف" : "My Attendance"}
            </h1>
            <p className="text-sm text-slate-500">
              {isAr
                ? "اختر طريقة تسجيل الحضور المتاحة لك: بصمة الوجه عبر الكاميرا والجي بي إس أو كارت الـ QR"
                : "Choose your attendance method: Face Selfie + GPS or Employee QR Code"}
            </p>
          </div>

          {employee && (
            <EnrollBiometricButton
              employeeId={employee.id}
              employeeName={employee.full_name || employee.code}
              isAr={isAr}
            />
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Selfie & Camera Attendance Card */}
            <div className="p-6 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-800">
                  {isAr ? "تسجيل الحضور بالسيلفي (الكاميرا)" : "Selfie Face Attendance"}
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {isAr
                    ? "التقط صورة سيلفي مباشرة عبر كاميرا جهازك ليتم التحقق من بصمة الوجه والموقع الجغرافي (GPS) وتسجيل الحضور فوراً."
                    : "Take a live selfie to verify face recognition & GPS geofencing position for instant attendance."}
                </p>

                <div className="space-y-2 pt-1 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>{isAr ? "التحقق المباشر من مطابقة الوجه" : "Real-time face verification"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-indigo-500" />
                    <span>{isAr ? "التحقق من التواجد داخل موقع العمل" : "GPS geofence radius check"}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <SelfieAttendanceButton
                  isAr={isAr}
                  className="w-full justify-center py-3 text-sm font-semibold rounded-xl shadow-sm"
                />
              </div>
            </div>

            {/* QR Code Card */}
            <div className="p-6 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <QrCode className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-800">
                  {isAr ? "كارت الـ QR المخصص لك" : "Your Employee QR Code"}
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {isAr
                    ? "عرض رمز الـ QR الخاص بك ليتم مسحه بواسطة جهاز الماسح المعتمد في مقر الشركة."
                    : "Display your personal QR code to be scanned by an authorized scanner at company premises."}
                </p>
              </div>

              {payload ? (
                <div className="pt-2">
                  <EmployeeQrCard payload={payload} isAr={isAr} />
                </div>
              ) : (
                <p className="text-center text-xs text-slate-400">
                  {isAr ? "تعذر تحميل كارت QR" : "QR card unavailable"}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
