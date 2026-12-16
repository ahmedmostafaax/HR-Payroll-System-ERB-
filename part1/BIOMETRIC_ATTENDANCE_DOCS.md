# Biometric Selfie + GPS + Face Verification Attendance System — Documentation

This document provides a comprehensive technical guide for setting up, configuring, deploying, and maintaining the **Biometric Selfie + GPS + Face Verification Attendance System**.

---

## 1. Environment Variables Reference

### Backend Node.js / Express (`erb/.env`)
```ini
# Internal Python Microservice URL
FACE_SERVICE_URL=http://127.0.0.1:8000

# Backend Server Port
PORT=5000

# PostgreSQL Database Connection
DB_NAME=hr_production
DB_USER=postgres
DB_PASSWORD=your_secure_password
DB_HOST=127.0.0.1
DB_PORT=5432
```

### Python Face Verification Microservice (`face-service/.env`)
```ini
# Service Port
PORT=8000

# Vector Distance Threshold (Recommended initial value: 0.5)
FACE_MATCH_THRESHOLD=0.5

# Maximum Upload File Size in Bytes (Default: 10 MB)
MAX_UPLOAD_SIZE_BYTES=10485760

# Pluggable Liveness Check Flag (Default: false in V1)
ENABLE_LIVENESS_CHECK=false
```

> [!CAUTION]
> **Security Notice**: Never commit `.env` files or API secrets to version control repositories. Use `.env.example` templates for deployment reference.

---

## 2. Running `face-service` Locally

### Prerequisites
- Python **3.9+** (Python 3.10 or 3.11 recommended)
- `pip` and `virtualenv`
- CMake & C++ Build Tools (required by `dlib` for `face_recognition`)

### Step-by-Step Local Setup

1. **Navigate to microservice directory**:
   ```bash
   cd face-service
   ```

2. **Create & activate virtual environment**:
   ```bash
   python -m venv venv
   
   # Windows (PowerShell):
   .\venv\Scripts\Activate.ps1
   
   # Linux/macOS:
   source venv/bin/activate
   ```

3. **Install Python dependencies**:
   ```bash
   pip install --upgrade pip setuptools wheel
   pip install -r requirements.txt
   ```

4. **Launch FastAPI development server with uvicorn**:
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```

5. **Verify service health**:
   Open browser or curl:
   ```bash
   curl http://127.0.0.1:8000/health
   ```
   *Expected Response:*
   ```json
   {
     "status": "UP",
     "service": "face-verification",
     "threshold": 0.5,
     "face_recognition_available": true
   }
   ```

---

## 3. Database Design & Migrations

The database migration executes automatically upon starting the Express backend (`erb/database/db.connection.ts`). Manual DB modifications are not required.

### Created / Modified Tables
- **`employee_biometrics`** (New Table):
  - `id`: Primary Key (`SERIAL`)
  - `employee_id`: Foreign Key (`employees.id`)
  - `reference_photo_url`: Path to private reference photo
  - `face_descriptor`: 128-d vector float array stored natively as `JSONB`
  - `face_model_version`: Default `'facenet_v1'`
  - `is_active`: `BOOLEAN` (Default `true`)
- **`attendance`** (Modified Columns):
  - `photo_url` (`TEXT`): Path to stored selfie image
  - `latitude` (`NUMERIC(10, 8)`): GPS Latitude
  - `longitude` (`NUMERIC(11, 8)`): GPS Longitude
  - `location_verified` (`BOOLEAN`): Geofence check flag
  - `face_verified` (`BOOLEAN`): Face verification status
  - `face_distance` (`NUMERIC(6, 4)`): Computed Euclidean feature distance
  - `attendance_method` (`VARCHAR(20)`): `'QR' | 'SELFIE' | 'MANUAL'`
- **`work_locations`** (New Table):
  - `id`, `company_id`, `department_id`, `name`, `latitude`, `longitude`, `radius_meters` (Default `500` m), `is_active`, `is_deleted`.

---

## 4. API Reference

### A. Employee Biometric Enrollment
- **Endpoint**: `POST /api/v1/employee/:id/biometric`
- **Authorization**: `SUPER-ADMIN`, `ADMIN`, `HR`
- **Request Body**:
  ```json
  {
    "photo_data": "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  }
  ```
- **Response** (200 OK):
  ```json
  {
    "status": 200,
    "message": "Employee biometric enrolled successfully",
    "data": {
      "id": 1,
      "employee_id": 12,
      "reference_photo_url": "/api/v1/employee/12/biometric/photo",
      "is_active": true
    }
  }
  ```
  *(Note: The 128-d face descriptor is stored securely in PostgreSQL JSONB and is NEVER returned in the API response).*

---

### B. Selfie Attendance Check-In / Check-Out
- **Endpoint**: `POST /api/v1/attendance/selfie`
- **Authorization**: JWT Protected (`EMPLOYEE`, `SUPER-ADMIN`, `ADMIN`, `HR`)
- **Request Body**:
  ```json
  {
    "photo_data": "data:image/jpeg;base64,...",
    "latitude": 30.0444,
    "longitude": 31.2357,
    "attendance_type": "CHECK_IN" // "CHECK_IN" | "CHECK_OUT" | "auto"
  }
  ```
- **Response** (201 Created / 200 OK):
  ```json
  {
    "status": 201,
    "message": "Check-in recorded",
    "data": {
      "id": 105,
      "employee_id": 12,
      "work_date": "2026-08-07",
      "check_in": "09:02:15",
      "attendance_method": "SELFIE",
      "location_verified": true,
      "face_verified": true,
      "face_distance": 0.3124
    }
  }
  ```

---

## 5. Frontend & Browser Requirements

### Camera Requirements
- **Browser API**: `navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } })`
- **Security Context**: Browsers **require an HTTPS connection** or `localhost` / `127.0.0.1` to grant camera permissions.
- **Permissions**: If denied by user, a clear message guides the user to grant camera permissions in site settings.

### GPS Geolocation Requirements
- **Browser API**: `navigator.geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 })`
- **Verification**: The backend recalculates Haversine distance from target work location coordinates. Frontend coordinates are treated as input data and verified server-side.

---

## 6. Security & Storage Architecture

### Magic Byte Content Inspection
All image uploads are verified by inspecting binary magic bytes (`imageValidator.utils.ts`):
- Accepts: JPEG (`0xFF 0xD8 0xFF`), PNG (`0x89 0x50 0x4E 0x47`), WEBP (`RIFF...WEBP`).
- Rejects: SVGs (`<svg`), HTML, XML, Scripts, and Executables (`MZ`).

### Privacy & Storage Structure (`storageService.ts`)
- **Attendance Selfies**: Stored under `uploads/public/attendance/{employeeId}/{year}/{month}/selfie_{timestamp}.jpg` (served statically).
- **Biometric References**: Stored under `uploads/private/biometrics/{employeeId}/{year}/{month}/reference_{timestamp}.jpg` (**Strictly hidden from static public HTTP access**).
- **Pluggable Storage Driver**: Implement `IStorageDriver` interface to swap local disk storage with AWS S3, MinIO, or Cloudinary.

### Rate Limiting
Biometric routes use `biometricRateLimiter.ts` restricting requests to maximum **6 verification attempts per minute** per IP/User.

---

## 7. Security & Anti-Spoofing Disclosure

> [!WARNING]
> **V1 Anti-Spoofing & Liveness Limitations**:
> In V1, the system performs **Face Verification** (Euclidean feature distance comparison between 128-d vectors).
> Face verification alone **DOES NOT** provide anti-spoofing or Presentation Attack Detection (PAD).
> A static photo attack (e.g., presenting a printed photograph or holding up a smartphone screen displaying a photo) may pass V1 feature matching if the photo matches the employee's reference vector.

### Pluggable V2 Liveness Architecture
The microservice includes a pluggable stub interface (`evaluate_liveness_v2_stub` in `face-service/main.py`). Enabling `ENABLE_LIVENESS_CHECK=true` in V2 allows plugging in ML anti-spoofing models (e.g. MiniFASNet / Silent-Face-Anti-Spoofing) or active challenge triggers (eye blink / head turn) without refactoring backend Express APIs or database models.

---

## 8. Production Deployment Guide

1. **Internal Networking**: Bind Python `face-service` to internal network interfaces (`127.0.0.1` or internal Docker container name `http://face-service:8000`). Never expose port 8000 directly to the public internet.
2. **Reverse Proxy (Nginx / Caddy)**:
   - Route public domain requests to Express backend (`http://127.0.0.1:5000`).
   - Enforce HTTPS / TLS 1.3 certificates.
3. **Environment Setup**:
   Set `NODE_ENV=production` and `FACE_MATCH_THRESHOLD=0.5`.
4. **Monitoring & Logging**:
   Ensure application logs omit raw image bytes and biometric vectors (enforced by `SENSITIVE_KEYS` in `auditHelpers.ts`).
