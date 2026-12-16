# 🏢 التوثيق الشامل لمشروع HR, Payroll & Financial Accounting System (ERB)

---

## 📋 جدول المحتويات
1. [نظرة عامة على المشروع](#1-نظرة-عامة-على-المشروع)
2. [هيكل المشروع والشجرة التنظيمية](#2-هيكل-المشروع-والشجرة-التنظيمية)
3. [قائمة الـ Features والخصائص الرئيسية](#3-قائمة-الـ-features-والخصائص-الرئيسية)
4. [التقنيات والمكتبات المستخدمة (Dependencies)](#4-التقنيات-والمكتبات-المستخدمة-dependencies)
5. [طريقة تشغيل المشروع محلياً (Setup & Installation)](#5-طريقة-تشغيل-المشروع-محلياً-setup--installation)
6. [متغيرات البيئة وملفات الإعدادات (Environment Variables)](#6-متغيرات-البيئة-وملفات-الإعدادات-environment-variables)
7. [مرجع الـ API Endpoints الشامل](#7-مرجع-الـ-api-endpoints-الشامل)
8. [تصميم قاعدة البيانات والعلاقات (Database Schema & Models)](#8-تصميم-قاعدة-البيانات-والعلاقات-database-schema--models)
9. [السكريبتات والأوامر المهمة (Scripts & Deployment Commands)](#9-السكريبتات-والأوامر-المهمة-scripts--deployment-commands)
10. [المشاكل المعروفة والـ TODOs والـ Bugs](#10-المشاكل-المعروفة-والـ-todos-والـ-bugs)
11. [توصيات واقتراحات لتحسين وتطوير المشروع](#11-توصيات-واقتراحات-لتحسين-وتطوير-المشروع)

---

## 1. نظرة عامة على المشروع

### 🎯 اسم المشروع والهدف منه
مشروع **ERB (Enterprise Resource System for HR, Payroll & Accounting)** هو نظام إدارة موارد بشرية ورواتب ومحاسبة مالية متكامل، معزز بخدمة دقيقة للتحقق البيومتري من الوجه (Facial Recognition System) وتتبع النطاق الجغرافي (GPS Geofencing).

يهدف النظام إلى تقديم حل شامل للشركات والمؤسسات يشمل:
* **إدارة دورة حياة الموظف الكاملة:** الملف الشخصي، المستندات والوثائق الرسمية، أقارب الموظف ووسائل الاتصال في الطوارئ، الخبرات السابقة، والعقود الوظيفية ببدلاتها واستحقاقاتها.
* **الحضور والانصراف البيومتري الذكي:** تسجيل الحضور والانصراف عبر صورة سيلفي تتم معالجتها لحظياً بالبايثون لاستخراج المتجه البيومتري (128-d face embedding) ومقارنته بالصورة المرجعية للموظف، مع التحقق من الموقع الجغرافي للموظف ومطابقته لإحداثيات مقر العمل (Latitude / Longitude / Radius).
* **إدارة الإجازات والغياب:** نظام طلبات الإجازات مع الدورة الاعتمادية (Pending -> Approved / Rejected)، تتبع أرصدة الإجازات، ومجدول آلي ينفذ منتصف الليل لحساب الغياب التلقائي.
* **إدارة المستحقات المالية والسُلف والعُهد:** معالجة السُلف وتجزئة أقساطها، الخصومات والمكافآت (الفورية أو المؤجلة لمسير الراتب)، وتسليم واستلام العُهد بين الموظفين.
* **محرك مسيرات الرواتب (Payroll Engine):** احتساب صافي الراتب آلياً بنهاية كل شهر بدقة تشمل البدلات، حصة الموظف والشركة في التأمينات الاجتماعية، استقطاعات الضريبة والغياب والتأخيرات، الخصومات والسُلف، وإضافة المكافآت.
* **النظام المحاسبي التلقائي (General Ledger & Journal Entries):** دليل حسابات شجري كامل، وإنشاء قيود اليومية المزدوجة التلقائية فور اعتماد مسيرات الرواتب أو صرف السُلف، مع حماية الفترات المحاسبية المغلقة من التعديل (Accounting Periods).
* **الأمان وسجل التدقيق:** نظام صلاحيات محكم (RBAC)، حظر هجمات Brute Force للتحقق البيومتري، وسجل تدقيق شامل (Audit Logs) يسجل كل عملية تعديل أو حذف في النظام.

---

## 2. هيكل المشروع والشجرة التنظيمية

يتكون المشروع من ثلاثة مشاريع فرعية (Microservices Architecture / Modular Monolith):

```text
hr-system/
├── erb/                         # Backend Service (Node.js / Express 5 / TypeScript / Sequelize)
│   ├── database/                # إعدادات قاعدة البيانات والموديلات
│   │   ├── Models/              # 31 Sequelize Models + relations.ts
│   │   ├── scripts/             # سكريبتات الـ Seeding والترحيل وإعادة التحديث
│   │   └── db.connection.ts     # الاتصال بـ PostgreSQL و Sequelize Sync
│   ├── src/
│   │   ├── events/              # Event-Driven Architecture (المحاسبة والتنبيهات)
│   │   │   ├── accounting.listeners.ts
│   │   │   └── notification.listeners.ts
│   │   ├── middleware/          # JWT, Auth, RBAC, Validation, Rate Limiter, Error Handler
│   │   ├── modules/             # 31 Module (Controller, Routes, Validation, Services)
│   │   ├── services/            # Business Logic Services (Payroll Engine, Absence Scheduler, Biometric)
│   │   ├── types/               # TypeScript Enums & Interfaces
│   │   └── utils/               # AppError, AsyncHandler, Cloudinary, Mailer
│   ├── openapi.yaml             # توثيق Swagger/OpenAPI 3.0 الكامل
│   ├── server.ts                # نقطة الانطلاق وبدء الخادم
│   └── package.json
│
├── newerp/                      # Frontend Web Application (Next.js 16 / React 19 / Tailwind 4)
│   ├── app/                     # Next.js App Router ([locale] routing للـ i18n)
│   │   ├── [locale]/            # الصفحات المترجمة (Dashboard, Employees, Attendance, etc.)
│   │   └── api/                 # Proxy API Handlers
│   ├── components/              # Reusable UI Components (Tables, Modals, Forms, GPS Map)
│   ├── lib/                     # Axios Client, Store (Zustand), Cookies, Auth Helpers
│   ├── messages/                # ملفات الترجمة (ar.json, en.json)
│   ├── proxy.ts                 # Proxy Server Route Rewrites
│   └── package.json
│
├── face-service/                # Python Facial Recognition Microservice (FastAPI / face_recognition)
│   ├── main.py                  # API endpoints (/health, /encode, /verify)
│   ├── requirements.txt         # FastAPI, dlib, face_recognition, Pillow, NumPy
│   └── Dockerfile
│
├── scripts/                     # سكريبتات النشر والتشغيل للمستضيف (EC2, PM2, Nginx)
│   ├── deploy-ec2-linux.sh
│   ├── deploy-ec2-windows.ps1
│   ├── ecosystem.config.cjs     # PM2 Ecosystem configuration
│   └── nginx-erb.conf           # Nginx Reverse Proxy configuration
│
├── BIOMETRIC_ATTENDANCE_DOCS.md # توثيق نظام الحضور البيومتري
├── LIVENESS_ARCHITECTURE.md     # معماري التحقق من كشف التزييف الحفزي
├── PROGRESS_REPORT.md           # تقرير تقييم التقدم والأخطاء
├── PROJECT_DETAILS.md           # تفاصيل وظائف وتدفقات النظام
└── PROJECT_OVERVIEW.md          # المرجع التقني الداخلي للفريق
```

---

## 3. قائمة الـ Features والخصائص الرئيسية

### 1. نظام الحسابات وإدارة الصلاحيات (Auth & RBAC)
* **الوظيفة:** تسجيل الدخول، إنشاء الجلسات (JWT Tokens)، إعادة تعيين كلمة المرور، وتحديد الأدوار والصلاحيات.
* **كيفية العمل:**
  - يتم تشفير كلمة المرور بـ `bcrypt`.
  - توليد `JWT Token` يحتوي على `userId` و `role` و `employeeId`.
  - التحقق عبر Middleware: `protectedRoutes` للتحقق من التوكن، و `allowedTo(...)` أو `allowedToOrLinkedEmployee(...)` لتقييد وصول الأدوار (`SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE`).
  - دعم إجبار الموظف على تغيير كلمة المرور عند أول دخول (`force_reset_password`).
* **الملفات المرتبطة:**
  - [`erb/src/modules/auth/auth.routes.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/auth/auth.routes.ts)
  - [`erb/src/modules/auth/auth.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/auth/auth.controller.ts)
  - [`erb/src/modules/user/user.routes.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/user/user.routes.ts)

---

### 2. إدارة الشركات وأماكن العمل المحددة بنطاق جغرافي (Companies & Work Locations)
* **الوظيفة:** إدارة متعددة الشركات ومواقع العمل الرسمية المزودة بنطاق جغرافي (Geofencing).
* **كيفية العمل:**
  - تسجيل الموقع بـ `latitude`, `longitude`, و `radius_meters`.
  - عند قيام الموظف بتسجيل الحضور، يقوم الخادم بحساب المسافة الجغرافية بين موقعه الحقيقي وموقع العمل المعتمد (Haversine formula). إذا كان الموظف خارج النطاق المسموح يتم رفض التسجيل.
* **الملفات المرتبطة:**
  - [`erb/src/modules/company/company.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/company/company.controller.ts)
  - [`erb/database/Models/work_location.model.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/database/Models/work_location.model.ts)
  - [`erb/src/services/attendance/attendance.service.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/services/attendance/attendance.service.ts)

---

### 3. إدارة الهيكل التنظيمي والورديات (Departments & Shifts)
* **الوظيفة:** تنظيم الأقسام الإدارية والورديات اليومية وشروط الحضور.
* **كيفية العمل:**
  - تحديد وقت بداية ونهاية الوردية (`start_time`, `end_time`).
  - تحديد فترة السماح بالتأخير (`grace_period_minutes`).
  - حساب التأخيرات والوقت الإضافي آلياً بناءً على مواعيد الوردية المرتبطة بعقد الموظف.
* **الملفات المرتبطة:**
  - [`erb/src/modules/department/department.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/department/department.controller.ts)
  - [`erb/src/modules/shift/shift.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/shift/shift.controller.ts)

---

### 4. إدارة الموظفين والعقود والبيانات الشخصية (Employees & Contracts)
* **الوظيفة:** إدارة سجّلات الموظفين، مستنداتهم الرسمية، الأقارب في الطوارئ، والخبرات، بالإضافة إلى العقود المالية.
* **كيفية العمل:**
  - العقد يحدد: الراتب الأساسي، البدلات الثابتة (سكن، مواصلات، إلخ)، شريحة التأمين الاجتماعي، الوردية، والرصيد السنوي للإجازات.
  - إنشاء حساب موظف مرتبط تلقائياً ببيانات دخول Portal الموظفين.
* **الملفات المرتبطة:**
  - [`erb/src/modules/employees/employee.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/employees/employee.controller.ts)
  - [`erb/src/modules/contracts/contracts.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/contracts/contracts.controller.ts)
  - [`erb/database/Models/employee.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/database/Models/employee.ts)

---

### 5. محرك الحضور والتحقق البيومتري الذكي (Smart & Biometric Attendance Engine)
* **الوظيفة:** التقاط حضور الموظف عبر صورة Selfie والتحقق من وجهه وموقعه الجغرافي.
* **كيفية العمل:**
  1. التسجيل البيومتري الأول (Enrollment): يتم إرسال صورة مرجعية لـ `/encode` في `face-service` واستخراج المتجه البيومتري (128 رقم float) وتخزينه في جدول `employee_biometrics`.
  2. تسجيل الحضور اليومي: يرسل الموظف صورة Selfie مع إحداثيات GPS.
  3. يتم التحقق من الموقع أولاً.
  4. ترسل الصورة مع المتجه المرجعي المخزن إلى `/verify` في `face-service`.
  5. تقوم مكتبة `face_recognition` بالبايثون بتقدير المسافة الإقليدية (Euclidean Distance). إذا كانت أقل من العتبة (`FACE_MATCH_THRESHOLD` default 0.5) يعتبر الوجه مطابقاً.
  6. تطبيق حظر تتابع المحاولات الخاطئة (`biometricRateLimiter`).
* **الملفات المرتبطة:**
  - [`face-service/main.py`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/face-service/main.py)
  - [`erb/src/services/biometric/biometric.service.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/services/biometric/biometric.service.ts)
  - [`erb/src/modules/attendance/attendance.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/attendance/attendance.controller.ts)

---

### 6. إدارة الإجازات والغياب ومجدول الغياب الآلي (Leaves & Absences Scheduler)
* **الوظيفة:** تقديم طلبات الإجازات، خصم الأرصدة، وتوليد سجلات الغياب الآلية.
* **كيفية العمل:**
  - دورة اعتمادات الطلب: `PENDING` -> `APPROVED` / `REJECTED`. عند الاعتماد يتم تحديث جدول `contract_leaves`.
  - مجدول آلي (`AbsenceSchedulerJob`): يعمل يومياً عند منتصف الليل عبر Cron Task ليعالج اليوم السابق، ويتحقق من الموظفين الذين لم يسجلوا حضوراً ولم يكونوا في إجازة معتمدة أو عطلة رسمية، فيسجلهم غياباً آلياً في جدول `absences`.
* **الملفات المرتبطة:**
  - [`erb/src/modules/leave_requests/leave_requests.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/leave_requests/leave_requests.controller.ts)
  - [`erb/src/services/absence/absenceScheduler.job.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/services/absence/absenceScheduler.job.ts)

---

### 7. السُلف والمكافآت والخصومات والتنقل بالعُهد (Loans, Bonuses, Deductions & Custody)
* **الوظيفة:** إدارة المبالغ المالية الطارئة والمكافآت المباشرة أو المؤجلة والعهد العينية.
* **كيفية العمل:**
  - السُلف (`employee_loans`): تحديد القيمة الكلية وعدد الأقساط والقسط الشهري وتحديث حالة الموافقة.
  - المكافآت (`employee_bonuses`): خيار الدفع الفوري المباشر أو ترحيلها لتنزل مع مسير الرواتب الشهرية.
  - الخصومات (`employee_deductions`): استقطاعات إدارية تضاف مباشرة على حساب مسير الراتب.
  - نقل العهد (`custody`): نقل ملكية الأصل أو الجهاز من موظف لآخر مع الاحتفاظ بسجل العمليات.
* **الملفات المرتبطة:**
  - [`erb/src/modules/employee_loans/employee_loans.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/employee_loans/employee_loans.controller.ts)
  - [`erb/src/modules/employee_bonuses/employee_bonuses.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/employee_bonuses/employee_bonuses.controller.ts)
  - [`erb/src/modules/custody/custody.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/custody/custody.controller.ts)

---

### 8. محرك مسيرات الرواتب (Payroll Calculation Engine)
* **الوظيفة:** توليد واحتساب رواتب الموظفين لشهر محدد بدقة كاملة.
* **كيفية العمل:**
  - عند فتح مسير مسودة (`DRAFT`):
    1. الراتب الأساسي + البدلات المستحقة من العقد.
    2. حساب التأمينات: خصم نسبة الموظف وحساب حصة الشركة بناءً على إعدادات `insurance_settings`.
    3. حساب غياب أيام الشهر والاستقطاعات الناتجة.
    4. خصم قسط السُلفة المستحق للشهر.
    5. إضافة المكافآت المؤجلة المعتمدة للراتب.
    6. حساب صافي الراتب النهائي (`net_salary`).
  - عند اعتماد المسير (`CONFIRMED`): يتم إطلاق حدث `payroll.confirmed` لتوليد القيود المحاسبية التلقائية.
* **الملفات المرتبطة:**
  - [`erb/src/services/payroll/payrollEngine.service.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/services/payroll/payrollEngine.service.ts)
  - [`erb/src/modules/payroll_runs/payroll_runs.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/payroll_runs/payroll_runs.controller.ts)

---

### 9. الدليل المحاسبي والقيود الآلية (Chart of Accounts & Event-Driven GL)
* **الوظيفة:** ربط كافة الحركات المالية في نظام الموارد البشرية بالنظام المحاسبي العام.
* **كيفية العمل:**
  - شجرة حسابات هرمية (`accounts` table): الأصول، الالتزامات، المصروفات، والإيرادات.
  - محرك الأحداث (`accounting.listeners.ts`): يستمع للأحداث مثل اعتماد الراتب، فيقوم آلياً بإجراء قيود مزدوجة (Debit / Credit) تتوزع بين: حسابات مصروف الرواتب، حساب التأمينات الاجتماعية، حساب السُلف، وحساب الرواتب المستحقة.
* **الملفات المرتبطة:**
  - [`erb/src/events/accounting.listeners.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/events/accounting.listeners.ts)
  - [`erb/src/modules/journal_entries/journal_entries.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/journal_entries/journal_entries.controller.ts)
  - [`erb/database/Models/Account.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/database/Models/Account.ts)

---

### 10. الفترات المحاسبية والسجلات الأمنية (Accounting Periods & Audit Logs)
* **الوظيفة:** منع التغييرات على البيانات المالية للفترات المغلقة وتسجيل النشاطات الحساسة.
* **كيفية العمل:**
  - إغلاق الفترة المحاسبية عبر `accounting_periods` يجعل أي محاولة لتسجيل قيد أو تعديل مسير في هذه الفترة تثير خطأ أمني لمنع التلاعب.
  - تسجيل التغييرات آلياً في `audit_logs` مع تخزين `user_id`, `action`, `entity`, `ip_address`, `old_values`, `new_values`.
* **الملفات المرتبطة:**
  - [`erb/src/modules/accounting_periods/accounting_periods.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/accounting_periods/accounting_periods.controller.ts)
  - [`erb/src/modules/audit_logs/audit_logs.controller.ts`](file:///c:/Users/Ahmed%20Hossam/Desktop/erp-production/hr-system/erb/src/modules/audit_logs/audit_logs.controller.ts)

---

## 4. التقنيات والمكتبات المستخدمة (Dependencies)

### أ) الباك إند (`erb/package.json`)
| المكتبة | الإصدار | الوظيفة / الاستخدام |
| :--- | :--- | :--- |
| **express** | `^5.2.1` | خادم الـ Web API الرئيسي (Express 5) |
| **typescript** | `^6.0.2` | لغة التطوير الأساسية ذات الأنواع المحددة |
| **sequelize** | `^6.37.8` | محرك ORM لإدارة قواعد البيانات وتوليد الاستعلامات |
| **pg** | `^8.20.0` | تعريف المشغل الخاص بـ PostgreSQL |
| **bcrypt** | `^6.0.0` | تشفير وتأمين كلمات المرور |
| **jsonwebtoken** | `^9.0.3` | إصدار والتحقق من التوكينات للمستخدمين |
| **joi** | `^18.1.1` | التحقق من صحة المدخلات والبيانات المرسلة للـ APIs |
| **helmet** | `^8.1.0` | تأمين رأسيات HTTP الحساسة |
| **express-xss-sanitizer** / **xss** | `^2.0.2` / `^1.0.15` | الوقاية من هجمات XSS |
| **hpp** | `^0.2.3` | الوقاية من هجمات HTTP Parameter Pollution |
| **nodemailer** | `^8.0.4` | إرسال إيميلات استعادة كلمة المرور والتنبيهات |
| **cloudinary** | `^2.10.0` | رفع وتخزين صور الموظفين والمستندات سحابياً |
| **dotenv** | `^17.4.0` | تحميل متغيرات البيئة من ملف `.env` |
| **ts-node-dev** | `^2.0.0` | تشغيل السيرفر محلياً مع التحديث اللحظي عند التعديل |

---

### ب) الفرونت إند (`newerp/package.json`)
| المكتبة | الإصدار | الوظيفة / الاستخدام |
| :--- | :--- | :--- |
| **next** | `16.2.4` | إطار عمل Next.js (App Router Architecture) |
| **react** / **react-dom** | `19.2.4` | مكتبة واجهات المستخدم |
| **tailwindcss** / **@tailwindcss/postcss**| `^4` | إطار تنسيق الواجهات وبنائها |
| **@heroui/react** | `^3.0.3` | مكونات UI جاهزة (NextUI/HeroUI v3) |
| **next-intl** / **i18next** | `^4.9.1` / `^26.0.6` | دعم تعدد اللغات (العربية والإنجليزية) |
| **zustand** | `^5.0.14` | إدارة حالة التطبيق (State Management) |
| **react-hook-form** / **zod** | `^7.73.1` / `^4.3.6` | إدارة النماذج والتحقق من البيانات |
| **axios** | `^1.15.2` | إرسال واستقبال طلبات الـ HTTP للباك إند |
| **framer-motion** | `^12.38.0` | إضافة الحركات والتأثيرات التفاعلية |
| **html5-qrcode** / **react-qr-code** | `^2.3.8` / `^2.2.0` | مسح وقراءة أكواد الـ QR كود للحضور |
| **recharts** | `^3.8.1` | عرض الرسوم البيانية والإحصائيات باللوحات |
| **jspdf** / **html2canvas** / **xlsx** | `^4.2.1` / `^1.4.1` / `^0.18.5` | تصدير التقارير والرواتب لملفات PDF و Excel |
| **sonner** | `^2.0.7` | عرض التنبيهات والرسائل العائمة (Toast notifications) |

---

### ج) خدمة التعرف على الوجه (`face-service/requirements.txt`)
| المكتبة | الاصدار | الوظيفة / الاستخدام |
| :--- | :--- | :--- |
| **fastapi** | `>=0.100.0` | إطار عمل الـ Microservice فائق السرعة بالبايثون |
| **uvicorn** | `>=0.22.0` | خادم ASGI لتشغيل مشروع FastAPI |
| **face-recognition** | `>=1.3.0` | استخراج وتحديد ملامح الوجه وتحويلها لمتجه 128 أبعاد (dlib) |
| **numpy** | `>=1.24.0` | إجراء العمليات الحسابية والمسافات الإقليدية على المتجهات |
| **Pillow** | `>=9.5.0` | قراءة ومعالجة وتدوير الصور المرفوعة |
| **pydantic** | `>=2.0.0` | التحقق من صحة بيانيات الإدخال في بايثون |

---

## 5. طريقة تشغيل المشروع محلياً (Setup & Installation)

### 📌 المتطلبات الأساسية
* **Node.js:** إصدار `v18.0.0` أو أعلى (يُفضل LTS v20).
* **PostgreSQL:** إصدار `14` أو أعلى.
* **Python:** إصدار `3.10` أو أعلى مع تثبيت أدوات بناء C++ (CMake & Visual Studio C++ Build Tools للتكامل مع `dlib`).

---

### 🚀 خطوات التشغيل

#### 1️⃣ تشغيل قاعدة البيانات (PostgreSQL)
أنشئ قاعدة بيانات باسم `erb`:
```sql
CREATE DATABASE erb;
```

---

#### 2️⃣ تشغيل خدمة التعرف على الوجه (Face Microservice)
```bash
cd hr-system/face-service

# إنشاء البيئة الافتراضية للبايثون
python -m venv venv

# تفعيل البيئة (Windows PowerShell)
.\venv\Scripts\Activate.ps1
# أو في Linux/macOS: source venv/bin/activate

# تثبيت المكتبات
pip install -r requirements.txt

# تشغيل الخدمة على منفذ 8000
python main.py
# ستعمل الخدمة على http://127.0.0.1:8000
```

---

#### 3️⃣ تشغيل الباك إند (`erb`)
```bash
cd hr-system/erb

# تثبيت الحزم والمكتبات
npm install

# إعداد ملف البيئة
cp .env.example .env
# تأكد من تعديل DATABASE_URL و JWT_KEY في ملف .env

# تشغيل سكريبتات التهيئة وحساب الآدمن (إذا لزم الأمر)
npm run seed

# تشغيل خادم التطوير (Dev Server)
npm run dev
# سيعمل الخادم على http://localhost:5000
```

---

#### 4️⃣ تشغيل الفرونت إند (`newerp`)
```bash
cd hr-system/newerp

# تثبيت الحزم
npm install

# إعداد ملف البيئة المحلي
cp .env.example .env.local

# تشغيل خادم التطوير
npm run dev
# سيعمل تطبيق Next.js على http://localhost:3000
```

---

## 6. متغيرات البيئة وملفات الإعدادات (Environment Variables)

### أ) ملف `.env` الخاص بالباك إند (`erb/.env`)
```env
# Server Configuration
PORT=5000
NODE_ENV=development

# JWT Authentication Secret Key (Required)
JWT_KEY=super_secret_jwt_key_here_change_in_production

# PostgreSQL Database Connection URL (Required)
DATABASE_URL=postgresql://postgres:password@localhost:5432/erb

# Set to false for local PostgreSQL without SSL
DB_SSL=false
DB_LOGGING=false
DB_SYNC=false

# Chart of Accounts Root Code Customization
ACCOUNT_CASH_BANK=1101
ACCOUNT_LOANS_ROOT=1210
ACCOUNT_PAYABLES_ROOT=2100
ACCOUNT_SALARY_EXPENSE=51001
ACCOUNT_BONUS_EXPENSE=52001
ACCOUNT_INSURANCE_EXPENSE=53001
ACCOUNT_INSURANCE_COMPANY_PAYABLE=22001
ACCOUNT_INSURANCE_EMPLOYEE_ROOT=2200
ACCOUNT_ABSENCE_REVENUE=41001

# SMTP Email Configuration (Password Reset)
EMAIL_USER=your_email@domain.com
EMAIL_PASS=your_email_password

# Face Microservice URL
FACE_SERVICE_URL=http://127.0.0.1:8000
```

---

### ب) ملف `.env` الخاص بخدمة الوجه (`face-service/.env`)
```env
PORT=8000
FACE_MATCH_THRESHOLD=0.5
MAX_UPLOAD_SIZE_BYTES=10485760
INTERNAL_SERVICE_SECRET=optional_internal_secret_key
ENABLE_LIVENESS_CHECK=false
```

---

### ج) ملف `.env.local` الخاص بالفرونت إند (`newerp/.env.local`)
```env
# Client Side API URL
NEXT_PUBLIC_API_URL=/api/v1

# Backend Internal Base URL (Server Side Route Handlers)
BACKEND_INTERNAL_URL=http://localhost:5000/api/v1

# Default Locale
NEXT_PUBLIC_DEFAULT_LOCALE=ar
```

---

## 7. مرجع الـ API Endpoints الشامل

النظام يقدم **150+ endpoint** منظمة تحت الـ Prefix الرئيسي `/api/v1`:

| Module | HTTP Method | Endpoint Path | الوصف الوظيفي | الصلاحية (RBAC) |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/api/v1/auth/login` | تسجيل الدخول وتوليد JWT Token | العامة |
| | `POST` | `/api/v1/auth/forgetPassword` | طلب كود إعادت كلمة المرور عبر الإيميل | العامة |
| | `POST` | `/api/v1/auth/verifyResetCode` | التحقق من كود الاستعادة | العامة |
| | `PATCH` | `/api/v1/auth/resetPassword` | ضبط كلمة مرور جديدة | العامة |
| | `PATCH` | `/api/v1/auth/changePassword` | تغيير كلمة المرور للمستخدم الحالي | محمي (كل الأدوار) |
| | `POST` | `/api/v1/auth/logout` | تسجل الخروج وإبطال التوكن | محمي (كل الأدوار) |
| **User** | `GET` / `POST` | `/api/v1/user` | جلب قائمة المستخدمين / إنشاء مستخدم جديد | ADMIN, HR |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/user/:id` | جلب / تعديل / حذف بيانات مستخدم | ADMIN, HR |
| | `POST` | `/api/v1/user/:id/resetPassword` | إرجاع كلمة سر عشوائية لمستخدم | ADMIN, HR |
| **Company** | `GET` / `POST` | `/api/v1/company` | عرض الشركات / إضافة شركة جديدة | ADMIN, HR |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/company/:id` | عرض تفاصيل / تعديل / حذف شركة | ADMIN, HR |
| **Department** | `GET` / `POST` | `/api/v1/department` | استعراض / إضافة قسم إداري | ADMIN, HR |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/department/:id` | استعراض / تعديل / حذف قسم | ADMIN, HR |
| **Shift** | `GET` / `POST` | `/api/v1/shift` | عرض الورديات / إضافة وردية عمل جديدة | ADMIN, HR |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/shift/:id` | عرض / تعديل / حذف وردية | ADMIN, HR |
| **Employees** | `GET` / `POST` | `/api/v1/employee` | عرض كل الموظفين / إضافة موظف جديد | ADMIN, HR, ACCOUNTING |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/employee/:id` | جلب تفاصيل / تعديل / حذف موظف | ADMIN, HR |
| | `GET` | `/api/v1/employee/me` | جلب الملف الشخصي للموظف الحالي | الموظف المرتبط |
| | `GET` | `/api/v1/employee/me/summary` | ملخص رصيد وحالة الموظف الحالي | الموظف المرتبط |
| | `POST` | `/api/v1/employee/:id/create-user-account` | إنشاء حساب دخول للنظام للموظف | ADMIN, HR |
| | `POST` | `/api/v1/employee/:id/biometric` | تسجيل النمط البيومتري للوجه للموظف | الموظف أو ADMIN/HR |
| | `GET` | `/api/v1/employee/:id/biometric` | التحقق من وجود بصمة وجه تسجيلية | ADMIN, HR, الموظف |
| **Contracts** | `GET` / `POST` | `/api/v1/contract` | عرض العقود / إنشاء عقد وظيفي جديد | ADMIN, HR |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/contract/:id` | عرض / تعديل / إنهاء عقد | ADMIN, HR |
| **Attendance**| `POST` | `/api/v1/attendance/selfie` | تسجيل حضور/انصراف ذكي بصورة وجه و GPS | الموظف / ADMIN/HR |
| | `GET` / `POST` | `/api/v1/attendance` | عرض سجلات الحضور / تسجيل يدوي | ADMIN, HR, ACCOUNTING |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/attendance/:id` | عرض / تعديل / حذف سجل حضور | ADMIN, HR |
| **Leaves** | `GET` / `POST` | `/api/v1/leaveRequest` | عرض الطلبات / تقديم طلب إجازة | كل الأدوار |
| | `PATCH` | `/api/v1/leaveRequest/:id/status` | اعتماد أو رفض طلب الإجازة | ADMIN, HR |
| **Loans** | `GET` / `POST` | `/api/v1/employeeLoan` | عرض السُلف / تقديم طلب سُلفة | كل الأدوار |
| | `PATCH` | `/api/v1/employeeLoan/:id/status` | اعتماد / رفض طلب السُلفة | ADMIN, HR, ACCOUNTING |
| **Payroll** | `GET` / `POST` | `/api/v1/payrollRun` | عرض مسيرات الرواتب / إنشاء مسير جديد | ADMIN, HR, ACCOUNTING |
| | `GET` / `PATCH` / `DELETE` | `/api/v1/payrollRun/:id` | عرض تفاصيل / اعتماد / حذف مسير | ADMIN, HR, ACCOUNTING |
| | `POST` | `/api/v1/payrollRun/:id/recalculate` | إعادة احتساب مسير رواتب مسودة | ADMIN, HR, ACCOUNTING |
| **Accounting**| `GET` / `POST` | `/api/v1/account` | عرض شجرة الحسابات / إضافة حساب | ADMIN, ACCOUNTING |
| | `GET` / `POST` | `/api/v1/journalEntry` | استعراض القيود المحاسبية / إضافة قيد | ADMIN, ACCOUNTING |
| | `PATCH` | `/api/v1/journalEntry/:id` | تعديل حالة القيد (Draft -> Posted) | ADMIN, ACCOUNTING |
| | `GET` / `POST` | `/api/v1/accountingPeriod` | استعراض / فتح أو إغلاق فترة محاسبية | ADMIN, ACCOUNTING |
| **Audit Logs**| `GET` | `/api/v1/auditLog` | استعراض سجلات التدقيق الأمني | ADMIN |

---

## 8. تصميم قاعدة البيانات والعلاقات (Database Schema & Models)

يتضمن النظام **31 جدولاً** مبنياً بواسطة Sequelize ORM:

```mermaid
erDiagram
    Company ||--o{ Department : has
    Company ||--o{ WorkLocation : has
    Department ||--o{ Employee : employs
    Employee ||--o| User : account
    Employee ||--o{ EmployeeContract : signs
    EmployeeContract ||--o{ ContractAllowance : includes
    EmployeeContract ||--o{ EmployeeLeaveBalance : maintains
    Employee ||--o{ Attendance : records
    Employee ||--o{ LeaveRequest : requests
    Employee ||--o{ EmployeeAbsence : incurs
    Employee ||--o{ EmployeeAdvanceLoan : borrows
    Employee ||--o{ EmployeeBonus : receives
    Employee ||--o{ EmployeeDeduction : penalized
    Employee ||--o| EmployeeBiometrics : registers
    PayrollRun ||--o{ PayrollDetail : contains
    PayrollRun ||--o{ JournalEntry : triggers
    JournalEntry ||--o{ JournalLine : contains
    Account ||--o{ JournalLine : references
    Account ||--o{ Account : parent_of
```

### 📌 ملخص الجداول الرئيسية والـ Models
1. **`users` (`user.model.ts`):** بيانات الدخول والبريد والرمز المشفر والدور (`role`) وحالة ريست الباسورد.
2. **`companies` (`company.model.ts`):** بيانات الشركات الرسمية ورقم السجل والتأمين وإحداثيات GPS.
3. **`departments` (`department.model.ts`):** الأقسام الهيكلية داخل الشركة.
4. **`work_locations` (`work_location.model.ts`):** مواقع العمل التابعة للشركات والأقسام مع تحديد `latitude`, `longitude`, و `radius_meters`.
5. **`employees` (`employee.ts`):** البيانات الشخصية للموظفين (الاسم، الرقم القومي، الهاتف، الوظيفة، القسم).
6. **`employee_contracts` (`contracts.ts`):** تفاصيل العقد (الراتب الأساسي، تاريخ البداية والنهاية، الوردية، شريحة التأمينات).
7. **`contract_allowances` (`contract_allowances.ts`):** البدلات المحددة المربوطة بعقد الموظف وقيمها.
8. **`employee_biometrics` (`employee_biometrics.ts`):** المتجه البيومتري المرجعي المكون من 128 رقم float للتعرف على الوجه.
9. **`attendance` (`attendance.ts`):** سجلات الحضور والانصراف (وقت الدخول/الخروج، التأخيرات، الإضافي، إحداثيات GPS، ونسبة مطابقة الوجه).
10. **`absences` (`absences.ts`):** حالات الغياب المسجلة يدوياً أو عبر مجدول الغياب الآلي.
11. **`leave_requests` (`leave_requests.ts`):** طلبات الإجازات وحالتها (`PENDING`, `APPROVED`, `REJECTED`).
12. **`employee_loans` (`employee_loans.ts`):** السُلف المستحقة وتفاصيل الأقساط والمبالغ المسددة.
13. **`employee_bonuses` (`employee_bonuses.ts`):** المكافآت المستحقة للموظف ونوع ترحيلها (فوري / مع الراتب).
14. **`employee_deductions` (`employee_deductions.ts`):** الخصومات الجزائية الإدارية.
15. **`payroll_runs` (`payroll_runs.ts`):** مسير الرواتب الشهرية وحالته (`DRAFT`, `CONFIRMED`, `PAID`).
16. **`payroll_details` (`payroll_details.ts`):** مفردات مرطب كل موظف داخل المسير (الراتب الأساسي، البدلات، التأمينات، الاستقطاعات، الخصومات، الصافي).
17. **`accounts` (`Account.ts`):** شجرة الدليل المحاسبي العام (GL Accounts).
18. **`journal_entries` (`journal_entries.ts`):** رأس القيد المحاسبي اليومي.
19. **`journal_lines` (`journal_lines.ts`):** أطراف القيد المحاسبي (مدين / دائن).
20. **`accounting_periods` (`accounting_periods.ts`):** الفترات المالية وحالة فتحها أو إغلاقها.
21. **`audit_logs` (`audit_logs.ts`):** سجل العمليات والتعديلات الأمنية للنظام.

---

## 9. السكريبتات والأوامر المهمة (Scripts & Deployment Commands)

### أ) سكريبتات npm في الباك إند (`erb/package.json`)
* **`npm run dev`:** تشغيل الباك إند بنمط التطوير التفاعلي عبر `ts-node-dev`.
* **`npm run build`:** تجميع وتخريج كود TypeScript إلى JavaScript داخل مجلد `dist/`.
* **`npm run start`:** تشغيل الباك إند للإنتاج المجمع عبر `node dist/server.js`.
* **`npm run seed`:** تشغيل سكريبت `database/scripts/seed-all-data.ts` لملء البيانات الأولية التجريبية.
* **`npm run setup:gl`:** تجهيز وإنشاء حسابات الدليل المحاسبي الشجري الرئيسي تلقائياً.
* **`npm run test:biometric`:** اختبار الاتصال وتقييم دقة خادم البصمة البيومترية.
* **`npm run seed:biometric`:** تسجيل بيانات بيومترية تجريبية للموظفين الاختباريين.

---

### ب) سكريبتات npm في الفرونت إند (`newerp/package.json`)
* **`npm run dev`:** تشغيل تطبيق Next.js التفاعلي للمطور محلياً.
* **`npm run build`:** تجميع حزمة الإنتاج الخاصة بـ Next.js.
* **`npm run start`:** تشغيل خادم الإنتاج الخاص بـ Next.js.
* **`npm run lint`:** فحص جودة الكود والأخطاء البرمجية بـ ESLint.

---

### ج) سكريبتات وإعدادات النشر الاستضافي (`scripts/`)
* **`deploy-ec2-linux.sh`:** سكريبت بش آلية لتهيئة واستضافة المشروع على خوادم Linux EC2 (تثبيت Node.js, PostgreSQL, Python, PM2, Nginx).
* **`deploy-ec2-windows.ps1`:** سكريبت باور شيل لتهيئة واستضافة المشروع على خوادم Windows Server EC2.
* **`ecosystem.config.cjs`:** ملف إعدادات PM2 لإدارة وتثبيت تشغيل الخدمات الثلاثة في الخلفية (ERB Backend, Next.js Frontend, Python Face Service).
* **`nginx-erb.conf`:** ملف إعدادات Nginx Reverse Proxy لتوجيه النطاقات وحماية منافذ الخوادم.

---

## 10. المشاكل المعروفة والـ TODOs والـ Bugs

بناءً على التقييم الميداني للكود والوثائق المتوفرة بالمرجع:

### ⚠️ الأخطاء والمشاكل المعروفة (Known Bugs & Issues)
1. **مشكلة التحقق في حذف القسم (`department` DELETE validation bug):**
   - ينفذ دالة التقييم باستخدام مخطط (Schema) خاطئ أثناء محاولة حذف قسم إداري، مما قد يسبب خطأ validation في حال طلب الحذف.
2. **سجلات التطوير والطباعة في الإنتاج (`console.log` leftovers):**
   - يوجد العديد من أطباع `console.log` المتروكة في ملفات الفرونت إند مثل `lib/axios.ts` وميدلوير الموجهات `proxy.ts` والتي يجب تنظيفها لمنع تسريب التفاصيل بالإنتاج.
3. **عدم كفاية بيانات البذر التجريبية (Seed Data Limitations):**
   - سكريبت Seed الحالي يغطي حساب المستخدم الآدمن الرئيسي فقط، ولا يوجد سكريبت شامل ينشئ بيانات متكاملة لـ 25 جدولاً لغرض التجربة الفورية السريعة.
4. **الغياب التام للاختبارات التلقائية (0% Test Coverage):**
   - لا توجد اختبارات وحدة (Unit Tests) أو اختبارات تكاملية (Integration Tests) مفعلة للباك إند أو الفرونت إند (`npm test` يعطي placeholder فقط).

---

### 📝 المهام المتبقية ولائحة الـ TODOs
* **استكمال شاشات المحاسبة والرواتب في الفرونت إند:**
  - واجهات مسيرات الرواتب واحتسابها (`Payroll UI`).
  - واجهات القيود المحاسبية وتصفح شجرة الحسابات (`GL & Journal Entries UI`).
  - واجهات إغلاق وفتح الفترات المحاسبية (`Accounting Periods UI`).
  - واجهات استعراض سجل التدقيق الأمني (`Audit Logs UI`).
  - شاشة إدارة المستخدمين وإعادة تعيين كلمات المرور (`User Management UI`).
* **ترقية نموذج كشف التزييف البيومتري (V2 Anti-Spoofing Model):**
  - نموذج البصمة البيومترية حالياً يركز على مقارنة المتجه 128-d (V1) بينما واجهة `evaluate_liveness_v2_stub` مجهزة لتطوير نموذج الذكاء الاصطناعي لكشف الصور الثابتة والشاشات المزيفة (Anti-Spoofing/Liveness Detection).

---

## 11. توصيات واقتراحات لتحسين وتطوير المشروع

1. **التحول إلى ملفات الترحيل المعتمدة (Sequelize Migrations Strategy):**
   - حالياً يعتمد الباك إند على `sequelize.sync()` لإنشاء وتحديث الجداول. يُوصى بشدة بالانتقال الكامل لملفات Sequelize Migration مؤرخة للتحكم الدقيق بتحديث قاعدة بيانات الإنتاج وتجنب فقدان البيانات أثناء الـ Deploy.
2. **تطبيق إطار اختبارات تلقائي (Testing Framework):**
   - إدخال **Jest** و **Supertest** لاختبار كافة مسارات الـ REST APIs وحالات الحافة (Edge Cases) لـ Payroll Engine و Biometric Attendance.
   - إدخال **Playwright** أو **Cypress** لاختبار سيناريوهات المستخدم الرئيسية على الفرونت إند.
3. **تحسين الأداء والتخزين المؤقت (Redis Caching Layer):**
   - إدخال **Redis** لـ:
     - التخزين المؤقت لشجرة الدليل المحاسبي وحسابات الشركة ذات الاستعلامات المتكررة.
     - إدارة جلسات التوكينات وإبطالها بشكل فوري عند تسجيل الخروج (`Token Blacklisting`).
     - إدارة الـ Rate Limiter للتحقق البيومتري بكفاءة عالية.
4. **تأمين وتحسين معمارية النشر (Docker & CI/CD Pipelines):**
   - بناء Dockerfiles ذات مراحل متعددة (Multi-stage Docker builds) لتقليل حجم الحاويات في الإنتاج.
   - إنشاء خَط تدفق آلي عبر **GitHub Actions** لتشغيل الاختبارات والفحص الآلي (Linter) قبل الدمج والنشر على خوادم AWS EC2.
