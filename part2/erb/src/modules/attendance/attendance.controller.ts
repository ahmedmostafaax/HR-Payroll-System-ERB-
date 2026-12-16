import { Request, Response, NextFunction } from "express";
import Attendance from "../../../database/Models/attendance";
import Employee from "../../../database/Models/employee";
import Department from "../../../database/Models/department.model";
import { checkItemFound } from "../../middleware/chickiItemFound";
import { ApiFeatures } from "../../utils/apiFeatures";
import { formatResponse } from "../../utils/responseFormatter";
import EmployeeContract from "../../../database/Models/contracts";
import Shift from "../../../database/Models/shift.model";
import { PayrollAccumulatorService } from "../payroll_summary/payroll_accumulator.service";
import { assertPeriodOpenForDate } from "../../utils/periodGuard";
import { AppError } from "../../utils/appError";
import PayrollRun from "../../../database/Models/payroll_runs";
import {
  parsePeriod,
  stripPeriodKeys,
  dateFieldBetween,
  mergePeriodWhere,
  getPayrollPeriodDates,
} from "../../utils/periodFilter";
import {
  calculateCheckoutMetrics,
  calculateLateHours,
  currentTimeString,
  getShiftScheduleMinutes,
  localWorkDate,
  normalizeTimeValue,
  resolveEffectiveCheckInMinutes,
} from "./attendanceTime.utils";
import fs from "fs";
import path from "path";
import EmployeeBiometrics from "../../../database/Models/employee_biometrics";
import WorkLocation from "../../../database/Models/work_location.model";
import Company from "../../../database/Models/company.model";
import { verifyGeofence } from "../../utils/geofence.utils";
import { FaceService } from "../../services/face/faceService";
import { validateAndDecodeImage } from "../../utils/imageValidator.utils";
import { StorageService } from "../../services/storage/storageService";
import { auditFromRequest } from "../../service/audit/auditHelpers";
import {
  assertEmployeeInScope,
  getEffectiveCompanyId,
} from "../../utils/companyScope";

type ScanAction = "auto" | "check_in" | "check_out";

interface AttendanceSummarySnapshot {
  employee_id: number;
  work_date: string | Date;
  check_in: string | null;
  overtime_hours: number;
  is_deleted: boolean;
}

class AttendanceLogic {
  private getMonthYear(workDate: string | Date) {
    const date = new Date(workDate);
    return { month: date.getMonth() + 1, year: date.getFullYear() };
  }

  private snapshotForSummary(record: any): AttendanceSummarySnapshot {
    return {
      employee_id: Number(record.employee_id),
      work_date: record.work_date,
      check_in: record.check_in ?? null,
      overtime_hours: parseFloat(record.overtime_hours || 0),
      is_deleted: !!record.is_deleted,
    };
  }

  /** Sync attended_days + overtime_hours in the monthly summary for one attendance row */
  private async applySummaryForRecord(
    record: AttendanceSummarySnapshot,
    direction: "add" | "remove"
  ) {
    if (!record.check_in || record.is_deleted) {
      return;
    }

    const sign = direction === "add" ? 1 : -1;
    const { month, year } = this.getMonthYear(record.work_date);

    await PayrollAccumulatorService.incrementAttendedDays(
      record.employee_id,
      month,
      year,
      sign
    );

    if (record.overtime_hours > 0) {
      await PayrollAccumulatorService.incrementOvertime(
        record.employee_id,
        month,
        year,
        sign * record.overtime_hours
      );
    }
  }

  private async reconcileSummaryChange(
    before: AttendanceSummarySnapshot,
    after: AttendanceSummarySnapshot
  ) {
    await this.applySummaryForRecord(before, "remove");
    await this.applySummaryForRecord(after, "add");
  }

createAttendance = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      employee_id,
      work_date: workDateInput,
      check_in,
      check_out,
      notes,
      action: actionInput,
    } = req.body;

    const action: ScanAction =
      actionInput === "check_in" || actionInput === "check_out"
        ? actionInput
        : "auto";

    const work_date =
      workDateInput != null
        ? String(workDateInput).slice(0, 10)
        : localWorkDate();

    await assertPeriodOpenForDate(work_date);

    const employee: any = await assertEmployeeInScope(employee_id, req);

    const contract = await EmployeeContract.findOne({
      where: {
        employee_id,
        status: "active",
        is_deleted: false,
      },
    });

    if (!contract) {
      return next(
        new AppError("لا يوجد عقد نشط لهذا الموظف", 404)
      );
    }

    const department_id = contract.department_id;

    const shift = await Shift.findByPk(contract.shift_id);

    if (!shift) {
      return next(new AppError("الشيفت غير موجود", 404));
    }

    const now = normalizeTimeValue(
      check_in || check_out || currentTimeString()
    );

    const {
      shiftStartMinutes,
      rawShiftEndMinutes,
      isOvernightShift,
    } = getShiftScheduleMinutes(shift.start_time, shift.end_time);
    const graceMinutes = Number(shift.grace_minutes) || 0;

    const attendanceExists = await Attendance.findOne({
      where: {
        employee_id,
        work_date,
        is_deleted: false,
      },
    });

    if (!attendanceExists) {
      if (action === "check_out") {
        return next(
          new AppError("لم يسجّل الموظف حضوراً اليوم — لا يمكن تسجيل الانصراف", 400)
        );
      }

      const effectiveCheckInMinutes = resolveEffectiveCheckInMinutes(
        check_in || now,
        shiftStartMinutes,
        rawShiftEndMinutes,
        isOvernightShift
      );
      const late_hours = calculateLateHours(
        effectiveCheckInMinutes,
        shiftStartMinutes,
        graceMinutes
      );

      const attendance = await Attendance.create({
        employee_id,
        department_id,
        company_id: employee.company_id ?? null,
        work_date,
        check_in: check_in || now,
        late_hours,
        notes,
        photo_url: req.body.photo_url || null,
        latitude: req.body.latitude != null ? Number(req.body.latitude) : null,
        longitude: req.body.longitude != null ? Number(req.body.longitude) : null,
        location_verified: req.body.location_verified ?? null,
        face_verified: req.body.face_verified ?? null,
        face_distance: req.body.face_distance != null ? Number(req.body.face_distance) : null,
        attendance_method: req.body.attendance_method || "QR",
      });

      const workDateObj = new Date(work_date);
      await PayrollAccumulatorService.incrementAttendedDays(
        Number(employee_id),
        workDateObj.getMonth() + 1,
        workDateObj.getFullYear(),
        1
      );

      return res.status(201).json(
        formatResponse(201, "تم التثبت من مطابقة الوجه بنجاح — تم تسجيل الحضور (Check-In)", {
          ...attendance.toJSON(),
          scan_action: "check_in",
        })
      );
    }

    if (!attendanceExists.check_out) {
      if (action === "check_in") {
        return next(
          new AppError("الموظف مسجّل حضوره بالفعل اليوم", 400)
        );
      }

      const {
        late_hours,
        working_hours,
        overtime_hours,
      } = calculateCheckoutMetrics({
        checkInTime: attendanceExists.check_in,
        checkOutTime: check_out || now,
        shiftStartTime: shift.start_time,
        shiftEndTime: shift.end_time,
        graceMinutes,
        overtimeEnabled: Boolean(contract.overtime_enabled),
      });

      attendanceExists.check_out = check_out || now;
      attendanceExists.late_hours = late_hours;
      attendanceExists.working_hours = working_hours;
      attendanceExists.overtime_hours = overtime_hours;
      if (req.body.photo_url) attendanceExists.photo_url = req.body.photo_url;
      if (req.body.latitude != null) attendanceExists.latitude = Number(req.body.latitude);
      if (req.body.longitude != null) attendanceExists.longitude = Number(req.body.longitude);
      if (req.body.location_verified != null) attendanceExists.location_verified = req.body.location_verified;
      if (req.body.face_verified != null) attendanceExists.face_verified = req.body.face_verified;
      if (req.body.face_distance != null) attendanceExists.face_distance = Number(req.body.face_distance);
      if (req.body.attendance_method) attendanceExists.attendance_method = req.body.attendance_method;

      await attendanceExists.save();

      if (overtime_hours > 0) {
        const workDateObj = new Date(attendanceExists.work_date);
        await PayrollAccumulatorService.incrementOvertime(
          Number(employee_id),
          workDateObj.getMonth() + 1,
          workDateObj.getFullYear(),
          overtime_hours
        );
      }

      return res.status(200).json(
        formatResponse(200, "تم التثبت من مطابقة الوجه بنجاح — تم تسجيل الانصراف (Check-Out)", {
          ...attendanceExists.toJSON(),
          scan_action: "check_out",
        })
      );
    }

    return next(
      new AppError("تم تسجيل الحضور والانصراف لهذا اليوم مسبقاً", 400)
    );
  } catch (error) {
    next(error);
  }
}

  allAttendance = async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      let period = parsePeriod(req.query as Record<string, unknown>);
      const query = stripPeriodKeys(req.query as Record<string, unknown>);
      const scopedCompanyId = getEffectiveCompanyId(req, req.query.company_id);

      if (query.payroll_run_id) {
        const prId = Number(query.payroll_run_id);
        delete query.payroll_run_id;
        if (!isNaN(prId)) {
          const payrollRun: any = await PayrollRun.findByPk(prId);
          if (payrollRun) {
            const { startStr, endStr } = getPayrollPeriodDates(
              payrollRun.month,
              payrollRun.year,
              payrollRun.cutoff_day || 26
            );
            period = {
              scope: "month",
              month: payrollRun.month,
              year: payrollRun.year,
              startStr: payrollRun.start_date ? String(payrollRun.start_date) : startStr,
              endStr: payrollRun.end_date ? String(payrollRun.end_date) : endStr,
            };
          }
        }
      }

      const features = new ApiFeatures(query)
        .filter()
        .search(["notes", "$Employee.full_name$", "$Employee.code$"])
        .sort()
        .fields()
        .pagination();

      mergePeriodWhere(
        features,
        period,
        period ? dateFieldBetween("work_date", period) : null
      );

      const { rows: attendanceRecords, count: totalItems } =
        await Attendance.findAndCountAll({
          ...features.queryOptions,
          subQuery: false,
          include: [
            {
              model: Employee,
              attributes: ["id", "full_name", "code", "company_id"],
              ...(scopedCompanyId !== null
                ? { where: { company_id: scopedCompanyId, is_deleted: false }, required: true }
                : {}),
            },
            { model: Department, attributes: ["id", "name"] }
          ]
        });

      const totalPages = Math.ceil(
        totalItems / features.pageLimit
      );

      return res.status(200).json(
        formatResponse(200, "success get all attendance records", attendanceRecords, {
          page: features.pageNumber,
          limit: features.pageLimit,
          totalItems,
          totalPages,
        })
      );
    } catch (error) {
      next(error);
    }
  }

  singleAttendance = async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const foundAtt: any = await checkItemFound.checkItem(id, Attendance);
      await assertEmployeeInScope(foundAtt.employee_id, req);

      const attendance = await Attendance.findOne({
        where: { id, is_deleted: false },
        include: [
          { model: Employee, attributes: ["id", "full_name", "code", "company_id"] },
          { model: Department, attributes: ["id", "name"] }
        ]
      });

      return res.status(200).json(
        formatResponse(200, "success get attendance", attendance)
      );
    } catch (error) {
      next(error);
    }
  }

  updateAttendance = async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }
      const { employee_id, department_id, work_date, check_in, check_out, late_hours, overtime_hours, working_hours, notes, is_deleted } = req.body;

      const attendance: any = await checkItemFound.checkItem(
        id,
        Attendance
      );

      await assertEmployeeInScope(attendance.employee_id, req);

      await assertPeriodOpenForDate(attendance.work_date);
      if (work_date !== undefined) {
        await assertPeriodOpenForDate(work_date);
      }

      const beforeSnapshot = this.snapshotForSummary(attendance);

      if (employee_id && employee_id !== attendance.employee_id) {
        const nextEmp: any = await assertEmployeeInScope(employee_id, req);
        attendance.employee_id = employee_id;
        attendance.company_id = nextEmp.company_id ?? null;
      }

      if (department_id && department_id !== attendance.department_id) {
        await checkItemFound.checkItem(department_id, Department);
        attendance.department_id = department_id;
      }

      if (work_date !== undefined) attendance.work_date = work_date;
      if (check_in !== undefined) attendance.check_in = check_in;
      if (check_out !== undefined) attendance.check_out = check_out;

      // Recalculate metrics when times are edited and explicit overrides aren't supplied
      if (
        (check_in !== undefined || check_out !== undefined) &&
        late_hours === undefined &&
        working_hours === undefined &&
        overtime_hours === undefined
      ) {
        const contract = await EmployeeContract.findOne({
          where: {
            employee_id: attendance.employee_id,
            status: "active",
            is_deleted: false,
          },
        });
        const shift = contract ? await Shift.findByPk(contract.shift_id) : null;
        if (contract && shift) {
          const graceMinutes = Number(shift.grace_minutes) || 0;
          if (attendance.check_in && attendance.check_out) {
            const metrics = calculateCheckoutMetrics({
              checkInTime: attendance.check_in,
              checkOutTime: attendance.check_out,
              shiftStartTime: shift.start_time,
              shiftEndTime: shift.end_time,
              graceMinutes,
              overtimeEnabled: Boolean(contract.overtime_enabled),
            });
            attendance.late_hours = metrics.late_hours;
            attendance.working_hours = metrics.working_hours;
            attendance.overtime_hours = metrics.overtime_hours;
          } else if (attendance.check_in) {
            const schedule = getShiftScheduleMinutes(shift.start_time, shift.end_time);
            const effIn = resolveEffectiveCheckInMinutes(
              attendance.check_in,
              schedule.shiftStartMinutes,
              schedule.rawShiftEndMinutes,
              schedule.isOvernightShift
            );
            attendance.late_hours = calculateLateHours(
              effIn,
              schedule.shiftStartMinutes,
              graceMinutes
            );
          }
        }
      }

      if (late_hours !== undefined) attendance.late_hours = late_hours;
      if (overtime_hours !== undefined) attendance.overtime_hours = overtime_hours;
      if (working_hours !== undefined) attendance.working_hours = working_hours;
      if (notes !== undefined) attendance.notes = notes;
      if (is_deleted !== undefined) attendance.is_deleted = is_deleted;

      await attendance.save();

      await this.reconcileSummaryChange(
        beforeSnapshot,
        this.snapshotForSummary(attendance)
      );

      return res.status(200).json(
        formatResponse(
          200,
          "Employee attendance updated successfully",
          attendance
        )
      );
    } catch (error) {
      next(error);
    }
  }

  deleteAttendance = async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    try {
      const id = Number.parseInt(String(req.params.id), 10);
      if (Number.isNaN(id) || id <= 0) {
        return next(new AppError("Invalid id", 400));
      }

      const attendance: any = await checkItemFound.checkItem(
        id,
        Attendance
      );

      await assertEmployeeInScope(attendance.employee_id, req);

      await assertPeriodOpenForDate(attendance.work_date);

      const beforeSnapshot = this.snapshotForSummary(attendance);
      attendance.is_deleted = !attendance.is_deleted;
      await attendance.save();

      await this.reconcileSummaryChange(
        beforeSnapshot,
        this.snapshotForSummary(attendance)
      );

      return res.status(200).json(
        formatResponse(
          200,
          attendance.is_deleted ? "Employee attendance deleted successfully" : "Employee attendance restored successfully",
          attendance
        )
      );
    } catch (error) {
      next(error);
    }
  }

  selfieAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      const isManagerOrAdmin = Boolean(
        user && ["SUPER-ADMIN", "ADMIN", "HR"].includes(user.role)
      );
      const isKioskMode = Boolean(isManagerOrAdmin && req.body.employee_id);
      let employee_id: number | null = null;

      if (isKioskMode) {
        // Manager / Admin / HR photographing and selecting an employee on the dashboard
        employee_id = Number(req.body.employee_id);
      } else if (user?.employee_id) {
        // Self-service: bind strictly to authenticated user session's employee_id
        employee_id = Number(user.employee_id);
      }

      if (!employee_id || isNaN(employee_id) || employee_id <= 0) {
        return next(
          new AppError(
            isManagerOrAdmin
              ? "يرجى اختيار الموظف المطلوب تسجيل حضوره"
              : "لم يتم العثور على ملف موظف مرتبط بهذه الجلسة — يرجى تسجيل الدخول بحساب موظف",
            400
          )
        );
      }

      req.body.employee_id = employee_id;

      const { photo_data, photo, latitude, longitude, attendance_type, action } = req.body;
      const rawPhoto = photo_data || photo;

      if (!rawPhoto) {
        return next(new AppError("يرجى التقاط وتوفير صورة الوجه الشخصية (Selfie)", 400));
      }

      const hasCoords =
        latitude !== undefined &&
        latitude !== null &&
        latitude !== "" &&
        longitude !== undefined &&
        longitude !== null &&
        longitude !== "";

      if (!hasCoords && !isKioskMode) {
        return next(new AppError("تعذر الحصول على إحداثيات الجي بي إس (GPS) الخاصة بالموظف", 400));
      }

      const empLat = hasCoords ? Number(latitude) : null;
      const empLng = hasCoords ? Number(longitude) : null;

      if (hasCoords && (isNaN(empLat!) || isNaN(empLng!))) {
        return next(new AppError("إحداثيات الـ GPS غير صالحة", 400));
      }

      // Step 1: Geofence validation against assigned WorkLocation or Company location
      let targetLat: number | null = null;
      let targetLng: number | null = null;
      let radiusMeters = 500;

      const employee: any = await assertEmployeeInScope(employee_id, req);

      if (employee.work_location_id) {
        const wl = await WorkLocation.findByPk(employee.work_location_id);
        if (wl && wl.is_active && !wl.is_deleted) {
          targetLat = wl.latitude;
          targetLng = wl.longitude;
          radiusMeters = wl.radius_meters || 500;
        }
      }

      if (targetLat === null || targetLng === null) {
        const company: any = employee.company_id
          ? await Company.findOne({ where: { id: employee.company_id, isActive: true, is_deleted: false } })
          : await Company.findOne({ where: { isActive: true, is_deleted: false } });
        if (company && company.latitude && company.longitude) {
          targetLat = Number(company.latitude);
          targetLng = Number(company.longitude);
          radiusMeters = Number(company.geofence_radius_meters) || 500;
        }
      }

      if (!req.body.department_id && employee?.department_id) {
        req.body.department_id = employee.department_id;
      }

      let location_verified = !isKioskMode;
      if (hasCoords && targetLat !== null && targetLng !== null) {
        const geofenceRes = verifyGeofence(empLat!, empLng!, targetLat, targetLng, radiusMeters);
        location_verified = geofenceRes.isWithinRadius;
        if (!geofenceRes.isWithinRadius && !isKioskMode) {
          await auditFromRequest(req, {
            action: "UPDATE",
            entityType: "AttendanceFailure",
            newValues: {
              reason: "OUTSIDE_GEOFENCE",
              employee_id,
              distanceMeters: geofenceRes.distanceMeters,
              radiusMeters: geofenceRes.radiusMeters,
              latitude: empLat,
              longitude: empLng,
            },
          });
          return next(
            new AppError(
              `تنبيه: أنت خارج نطاق موقع العمل المسموح به (المسافة الحالية: ${geofenceRes.distanceMeters} م — الحد المسموح: ${geofenceRes.radiusMeters} م)`,
              400
            )
          );
        }
      }

      // Step 2: Load biometric record for employee
      const biometric: any = await EmployeeBiometrics.findOne({
        where: { employee_id, is_active: true },
      });

      if (!biometric || (!biometric.face_descriptor && !biometric.reference_photo_url)) {
        await auditFromRequest(req, {
          action: "UPDATE",
          entityType: "AttendanceFailure",
          newValues: {
            reason: "BIOMETRIC_NOT_ENROLLED",
            employee_id,
          },
        });
        return next(
          new AppError(
            isKioskMode
              ? "لم يتم تسجيل بصمة الوجه المرجعية لهذا الموظف بعد — يرجى تسجيل الوجه أو رفع الصورة المرجعية له أولاً"
              : "لم يتم تسجيل بصمة الوجه المرجعية لملفك الوظيفي بعد — يرجى التواصل مع مسئول HR لتسجيل الوجه أو رفع الصورة المرجعية أولاً",
            400
          )
        );
      }

      // If face_descriptor is missing but reference_photo_url exists (e.g. uploaded to Cloudinary), encode on-the-fly
      if (!biometric.face_descriptor && biometric.reference_photo_url) {
        try {
          const refBuffer = await StorageService.readPrivateFile(biometric.reference_photo_url);
          if (refBuffer) {
            const encodeRes = await FaceService.encodeImage(refBuffer, `ref_emp_${employee_id}.jpg`);
            if (encodeRes.success && encodeRes.descriptor) {
              biometric.face_descriptor = encodeRes.descriptor;
              await biometric.save();
            }
          }
        } catch (err) {
          console.error("[selfieAttendance] Auto-encode reference photo error:", err);
        }
      }

      if (!biometric.face_descriptor) {
        return next(
          new AppError(
            "تعذر استخراج بصمة الوجه المرجعية — يرجى إعادة رفع صورة الوجه المرجعية بوضوح",
            400
          )
        );
      }

      let faceDescriptorArray: number[];
      if (Array.isArray(biometric.face_descriptor)) {
        faceDescriptorArray = biometric.face_descriptor;
      } else if (typeof biometric.face_descriptor === "string") {
        faceDescriptorArray = JSON.parse(biometric.face_descriptor);
      } else {
        faceDescriptorArray = Object.values(biometric.face_descriptor);
      }

      // Validate magic bytes & decode image buffer securely
      const imageBuffer = validateAndDecodeImage(rawPhoto);

      // Step 3: Face verification via FaceService
      const verifyRes = await FaceService.verifyFace(
        imageBuffer,
        faceDescriptorArray,
        `selfie_emp_${employee_id}.jpg`
      );

      if (!verifyRes.success && ["connection_failed", "timeout", "service_error"].includes(String(verifyRes.reason))) {
        return next(
          new AppError("خدمة التحقق بالوجه غير متاحة حالياً — يرجى تسجيل الحضور عن طريق مسح رمز QR", 503)
        );
      }

      if (!verifyRes.success || !verifyRes.match) {
        if (verifyRes.reason === "no_face_detected") {
          await auditFromRequest(req, {
            action: "UPDATE",
            entityType: "AttendanceFailure",
            newValues: { reason: "NO_FACE_DETECTED", employee_id },
          });
          return next(new AppError("لم يتم التعرّف على أي وجه في الصورة الملتقطة — يرجى التقاط الصورة بوضوح أمام الكاميرا", 400));
        }
        if (verifyRes.reason === "multiple_faces_detected") {
          await auditFromRequest(req, {
            action: "UPDATE",
            entityType: "AttendanceFailure",
            newValues: { reason: "MULTIPLE_FACES", employee_id },
          });
          return next(new AppError("تم اكتشاف أكثر من شخص في الصورة — يرجى التقاط صورة بمفردك لتسجيل الحضور", 400));
        }

        await auditFromRequest(req, {
          action: "UPDATE",
          entityType: "AttendanceFailure",
          newValues: {
            reason: "FACE_MISMATCH",
            employee_id,
            distance: verifyRes.distance ?? null,
          },
        });
        return next(
          new AppError(
            "عفواً! الصورة الملتقطة لا تتطابق مع صورة الوجه المرجعية المسجلة لهذا الموظف — لن يتم تسجيل الحضور",
            400
          )
        );
      }

      // Save selfie photo via StorageService using structured path (attendance/empId/year/month)
      const photo_url = await StorageService.saveSelfiePhoto(imageBuffer, employee_id);

      // Step 4: Delegate to existing createAttendance logic with metadata
      req.body.photo_url = photo_url;
      req.body.latitude = empLat;
      req.body.longitude = empLng;
      req.body.location_verified = location_verified;
      req.body.face_verified = true;
      req.body.face_distance = verifyRes.distance ?? null;
      req.body.attendance_method = "SELFIE";

      // Step 4: Map CHECK_IN / CHECK_OUT action and delegate to existing createAttendance engine
      const rawAction = String(
        attendance_type || action || req.body.type || req.body.scan_action || "auto"
      )
        .toLowerCase()
        .trim();

      if (rawAction === "check_in" || rawAction === "checkin") {
        req.body.action = "check_in";
      } else if (rawAction === "check_out" || rawAction === "checkout") {
        req.body.action = "check_out";
      } else {
        req.body.action = "auto";
      }

      return attendanceLogic.createAttendance(req, res, next);
    } catch (error) {
      next(error);
    }
  }
}


export const attendanceLogic = new AttendanceLogic();
