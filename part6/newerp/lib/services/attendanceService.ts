import api from '@/lib/api';
import { createCrudService } from './createCrudService';
import type { Attendance } from './entities';
import { toServiceError } from './serviceUtils';

const base = createCrudService<Attendance>('/attendance');

export interface SelfieAttendancePayload {
  photo_data: string;
  latitude?: number | null;
  longitude?: number | null;
  attendance_type?: 'CHECK_IN' | 'CHECK_OUT' | 'auto';
  employee_id?: number;
}

export const createSelfieAttendance = async (payload: SelfieAttendancePayload) => {
  try {
    const r = await api.post('/attendance/selfie', payload);
    if (r.status < 200 || r.status >= 300) {
      throw toServiceError(r.data, 'حدث خطأ في تسجيل الحضور بالسيلفي');
    }
    return r.data;
  } catch (error: any) {
    throw toServiceError(error, 'حدث خطأ في تسجيل الحضور بالسيلفي');
  }
};

const attendanceService = {
  ...base,
  createSelfieAttendance,
};

export default attendanceService;
export { attendanceService };
