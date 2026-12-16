# ERB — Enterprise HR, Payroll, Biometric Attendance & Financial Accounting System
## Master Technical Architecture & Integration Documentation

**Document Purpose:** Complete technical blueprint of the existing ERB ERP system, verified directly against the repository source code (`erb/`, `newerp/`, `face-service/`, `scripts/`), prepared to guide future development and non-destructive integration of a **Warehouse Management System (WMS)** module.  
**Repository Root:** `hr-system/`  
**Inspection Mode:** Read-only full-codebase inspection (no application code was modified for this documentation).  
**Security Note:** Sensitive environment values, credentials, passwords, API keys, JWT secrets, and database connection URLs are intentionally redacted; only environment variable names are documented.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Project Overview](#2-project-overview)
3. [Technology Stack](#3-technology-stack)
4. [Repository Structure](#4-repository-structure)
5. [System Architecture](#5-system-architecture)
6. [Backend Architecture](#6-backend-architecture)
7. [Backend Modules](#7-backend-modules)
8. [API Reference](#8-api-reference)
9. [Database Architecture](#9-database-architecture)
10. [Complete Models and Relationships](#10-complete-models-and-relationships)
11. [Authentication and Authorization](#11-authentication-and-authorization)
12. [Frontend Architecture](#12-frontend-architecture)
13. [Frontend Pages and Components](#13-frontend-pages-and-components)
14. [API Integration](#14-api-integration)
15. [Localization and UI Design](#15-localization-and-ui-design)
16. [Existing Business Workflows](#16-existing-business-workflows)
17. [Accounting System](#17-accounting-system)
18. [Events and Audit Logs](#18-events-and-audit-logs)
19. [External Integrations](#19-external-integrations)
20. [Infrastructure and Deployment](#20-infrastructure-and-deployment)
21. [Testing and Code Quality](#21-testing-and-code-quality)
22. [Project Status and Technical Debt](#22-project-status-and-technical-debt)
23. [Development Conventions](#23-development-conventions)
24. [Existing Inventory-Related Functionality](#24-existing-inventory-related-functionality)
25. [WMS Integration Points](#25-wms-integration-points)
26. [Non-Destructive Integration Strategy](#26-non-destructive-integration-strategy)
27. [Preliminary WMS Development Phases](#27-preliminary-wms-development-phases)
28. [Complete File Inventory](#28-complete-file-inventory)
29. [Missing Information and Unverified Areas](#29-missing-information-and-unverified-areas)
30. [Final Architectural Assessment](#30-final-architectural-assessment)

---

## 1. Executive Summary

**ERB** is a multi-tier Human Resources, Payroll, Biometric Attendance, and General Ledger (GL) Accounting ERP application built with a **TypeScript/Express 5** backend (`erb/`), a **Next.js 16 / React 19** bilingual (Arabic RTL / English LTR) frontend (`newerp/`), a **Python FastAPI** facial recognition microservice (`face-service/`), and a **PostgreSQL** database accessed through **Sequelize 6** (`erb/database/`).

### Key Architectural Takeaways

- **Implemented Domain Scope:** The codebase thoroughly implements HR core entities (Companies, Work Locations, Departments, Shifts, Employees, Documents, Relatives, Experiences, Contracts, Allowances, Leave Balances), Attendance (manual, QR code scanning, and Face-Recognition Selfie + GPS Geofencing), Automatic Daily Absence Detection (`AbsenceSchedulerJob`), Multi-stage Leave & Loan Approvals, Payroll Processing Engine, and an automated Double-Entry General Ledger Accounting Engine (`AccountingPostingEngine` + `ReversalEngineService` + `AccountingPeriod` locks).
- **Zero Existing Inventory/WMS Domain:** Aside from a lightweight employee-to-employee item handover tracker (`CustodyTransfer` / `/api/v1/custody`) and a nullable `cost_center_id` column on `journal_lines`, there are **no** warehouse, inventory, stock, product/SKU, unit-of-measure, supplier, purchasing, sales, invoicing, or inventory valuation modules anywhere in the repository.
- **Strong Accounting Foundation for Future Extensions:** The backend already provides a reusable, transaction-aware, advisory-locked double-entry posting engine (`AccountingPostingEngine`), hierarchical Chart of Accounts (`Account`), and closed-period guard (`AccountingPeriod` + `assertPeriodOpenForDate`) that a future WMS can integrate with cleanly once inventory GL accounts and posting handlers are designed.
- **Architectural Quirks & Technical Debt to Note:**
  - Database schema changes are **not** managed via Sequelize CLI migrations (`erb/migrations/20260620123038-add-new-fields.js` is empty); instead, `erb/database/db.connection.ts` executes idempotent raw SQL `DO $$ ... END $$;` blocks on every startup alongside standalone scripts in `erb/database/scripts/`.
  - `newerp/` contains a few duplicate/legacy artifacts (4 identical dashboard route files, unused `lib/axios.ts`, unused `lib/validations/schemas.ts`, legacy `app/i18n/` alongside `next-intl`, and unused UI components).
  - Existing markdown docs (`PROJECT_DOCS.md`, `PROGRESS_REPORT.md`, `openapi.yaml`, `API_REFERENCE.md`) contain stale claims or discrepancies compared to actual code (documented in Section 22).

---

## 2. Project Overview

| Attribute | Verified Fact from Codebase |
|---|---|
| **Project Name** | **ERB** (Frontend package `"dashbord"` v0.1.0; UI brand `"ERBPayroll"` / `"ERB"`; Backend package `"my-app"` v1.0.0) |
| **Business Domain** | Human Resources Management (HRM), Time & Biometric Attendance, Payroll Engine, and Double-Entry Financial Accounting (GL) |
| **Primary Users / Roles** | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE` (Self-Service Portal) |
| **Languages** | Arabic (`ar`, default, RTL) and English (`en`, LTR) |
| **Currency** | `EGP` (default on `Account`, `JournalEntry`, `JournalLine`, and frontend formatting `EGP` / `ج.م`) |
| **Backend** | Node.js (v22 in deployment scripts, v20-alpine in Dockerfile), Express `^5.2.1`, TypeScript `^6.0.2`, Sequelize `^6.37.8`, Joi `^18.1.1` |
| **Frontend** | Next.js `16.2.4` (App Router + Turbopack), React `19.2.4`, Tailwind CSS `^4`, `next-intl` `^4.9.1`, Zustand `^5.0.14`, Recharts `^3.8.1` |
| **Biometric Microservice** | Python `3.11`, FastAPI (`>=0.100.0`), Uvicorn, `face-recognition` (dlib 128-dim encodings), Pillow, NumPy |
| **Database** | PostgreSQL (`pg ^8.20.0`), SSL-enabled (configured for Neon Cloud Postgres or local Postgres) |
| **Auth Approach** | Stateless JWT (`jsonwebtoken`, 7-day login expiry) + `bcrypt` password hashing + Role-Based Access Control (RBAC) + Next.js cookie gate (`proxy.ts`) |
| **External Integrations** | Python `face-service`, Cloudinary (image storage with local disk fallback), Gmail SMTP via Nodemailer, Leaflet + OpenStreetMap Nominatim (geofence map picker) |
| **Deployment Setup** | PM2 (`scripts/ecosystem.config.cjs`), Nginx (`scripts/nginx-erb.conf`), EC2 Linux/Windows scripts, Dockerfiles for `erb` and `face-service` |
| **Current Development Status** | Core HR, Attendance, Biometric Selfie/QR, Auto-Absence, Payroll, GL Accounting, Reports, Audit Logs, and Employee Portal are **implemented and functional**; V2 Liveness Anti-Spoofing is a **stub**; automated unit/CI test suite is **not present** (only standalone integration/test scripts exist). |

---

## 3. Technology Stack

### 3.1 Backend (`erb/package.json`)
- **Runtime & Language:** Node.js, TypeScript (`^6.0.2`), `ts-node-dev` (`^2.0.0`, dev)
- **Web Framework:** Express (`^5.2.1`)
- **ORM & Database:** Sequelize (`^6.37.8`), `pg` (`^8.20.0`)
- **Validation:** Joi (`^18.1.1`)
- **Security Middleware:** `helmet` (`^8.1.0`), `cors` (`^2.8.6`), `hpp` (`^0.2.3`), `express-xss-sanitizer` (`^2.0.2`), `xss` (`^1.0.15`)
- **Auth & Crypto:** `jsonwebtoken` (`^9.0.3`), `bcrypt` (`^6.0.0`), Node `crypto`
- **External Integrations:** `cloudinary` (`^2.10.0`), `nodemailer` (`^8.0.4`), native `fetch` / `FormData` / `Blob` (for `face-service`)
- **Configuration:** `dotenv` (`^17.4.0`)

### 3.2 Frontend (`newerp/package.json`)
- **Framework & Language:** Next.js (`16.2.4`), React (`19.2.4`), React DOM (`19.2.4`), TypeScript (`^5`)
- **Styling:** Tailwind CSS (`^4`), `@tailwindcss/postcss` (`^4`), `globals.css` custom CSS variables & light/dark rules
- **Routing & i18n:** `next-intl` (`^4.9.1`) — plus legacy `i18next` (`^26.0.6`), `react-i18next` (`^17.0.4`) used partially by `LanguageToggle.tsx`
- **State & Data Fetching:** Zustand (`^5.0.14`), Axios (`^1.15.2`), `js-cookie` (`^3.0.5`)
- **Forms & Validation:** `react-hook-form` (`^7.73.1`), `@hookform/resolvers` (`^5.2.2`), `zod` (`^4.3.6`)
- **UI, Charts, Maps & Export:** `lucide-react` (`^1.8.0`), `sonner` (`^2.0.7`), `framer-motion` (`^12.38.0`), `recharts` (`^3.8.1`), `html5-qrcode` (`^2.3.8`), `react-qr-code` (`^2.2.0`), `xlsx` (`^0.18.5`), `html2canvas` (`^1.4.1`), `jspdf` (`^4.2.1`), Leaflet `1.9.4` (loaded dynamically from `unpkg.com` CDN)
- **Unused / Redundant Dependencies in `newerp/package.json`:** `@heroui/react` (`^3.0.3`, 0 imports), `next-themes` (`^0.4.6`, custom `ThemeProvider` used instead)

### 3.3 Biometric Face Microservice (`face-service/requirements.txt`)
- **Framework:** FastAPI (`>=0.100.0`), Uvicorn (`>=0.22.0`), `python-multipart` (`>=0.0.6`), Pydantic (`>=2.0.0`)
- **Vision / Math:** `face-recognition` (`>=1.3.0`, dlib ResNet 128-d face encoding), `numpy` (`>=1.24.0`), `Pillow` (`>=9.5.0`)
- **Config:** `python-dotenv` (`>=1.0.0`)

---

## 4. Repository Structure

### 4.1 Directory Tree (Source Files Only)

> **Excluded generated/vendor/build directories & large binaries:**
> - `erb/node_modules/`, `newerp/node_modules/` (npm dependencies)
> - `erb/dist/` (when built — TypeScript compiled output)
> - `newerp/.next/` (Next.js build/dev cache)
> - `face-service/venv/`, `face-service/__pycache__/` (Python virtual environment & bytecode)
> - `face-service-image.tar` (~401 MB Docker image archive at repo root)
> - `newerp/next-build.tar.gz` (~631 MB build archive inside `newerp/`)

```text
hr-system/
├── .gitignore
├── BIOMETRIC_ATTENDANCE_DOCS.md          # Biometric attendance & face-service specification
├── LIVENESS_ARCHITECTURE.md              # V1 face verification & V2 liveness stub design
├── PROGRESS_REPORT.md                    # Historical progress snapshot (20 Jun 2026)
├── PROJECT_DETAILS.md                    # High-level Arabic functional overview
├── PROJECT_DOCS.md                       # Extended Arabic technical documentation (contains some stale sections)
├── PROJECT_OVERVIEW.md                   # July 2026 technical overview
├── README.md                             # Root Arabic README
│
├── erb/                                  # Express 5 + TypeScript + Sequelize Backend
│   ├── .dockerignore
│   ├── .env                              # Local backend secrets (excluded from docs)
│   ├── .env.example                      # Documented backend env vars (incomplete vs actual code)
│   ├── .gitignore
│   ├── API_REFERENCE.md                  # Static Markdown API docs (partially out of sync with code)
│   ├── PROJECT_DOCUMENTATION.md          # Backend-specific docs
│   ├── README_DOCKER.md
│   ├── Dockerfile                        # Node 20 Alpine multi-stage build (exposes 3000)
│   ├── docker-compose.yml
│   ├── check-locks.js                    # Diagnostic PostgreSQL lock/activity query script
│   ├── db-sync-test.ts                   # DB connection test entrypoint
│   ├── openapi.yaml                      # OpenAPI 3.0 spec (missing newer modules/endpoints)
│   ├── package.json
│   ├── tsconfig.json
│   ├── server.ts                         # Main Express entry point & startup sequence
│   ├── migrations/
│   │   └── 20260620123038-add-new-fields.js   # Empty Sequelize CLI boilerplate
│   ├── scripts/
│   │   ├── list-tables.ts                # Lists public schema tables and row counts
│   │   └── sync-loans.ts                 # Backfills loan_grant JEs for approved loans
│   ├── database/
│   │   ├── db.connection.ts              # Sequelize singleton + startup raw SQL DDL migrations
│   │   ├── Models/                       # 35 model files (36 model classes) + relations.ts
│   │   └── scripts/                      # 23 CLI seeding, schema migration, and test scripts
│   └── src/
│       ├── events/                       # ERPEmitter, EVENTS constants, accounting & notification listeners
│       ├── middleware/                   # validation, chickiItemFound, biometricRateLimiter, globalErrorHandler
│       ├── modules/                      # 32 routed modules + payroll_summary service module + bootstrap.ts
│       ├── service/                      # Accounting GL helpers, audit, email, leaveContract, employeeUser/Summary
│       ├── services/                     # Absence detection engine/scheduler, face client, posting engine, storage
│       ├── types/                        # express.d.ts Request augmentation
│       └── utils/                        # AppError, ApiFeatures, periodFilter, periodGuard, geofence, imageValidator, etc.
│
├── face-service/                         # Python FastAPI Face Recognition Microservice
│   ├── .env                              # Local service config
│   ├── .env.example
│   ├── Dockerfile                        # python:3.11-slim + cmake/dlib build
│   ├── main.py                           # /health, /encode, /verify + V2 liveness stub
│   └── requirements.txt
│
├── newerp/                               # Next.js 16 + React 19 Frontend
│   ├── $file                             # Stray 5-byte artifact
│   ├── .env.example
│   ├── .env.local
│   ├── .gitignore
│   ├── AGENTS.md / CLAUDE.md
│   ├── README.md
│   ├── ecosystem.config.cjs              # Linux EC2 path PM2 config
│   ├── eslint.config.mjs
│   ├── i18n.routing.ts                   # next-intl locales (["en", "ar"], default "ar")
│   ├── i18n.ts                           # next-intl request config
│   ├── next.config.ts                    # next-intl plugin + /api/v1/* rewrite to localhost:5000
│   ├── package.json
│   ├── postcss.config.mjs
│   ├── proxy.ts                          # Next.js 16 auth cookie gate + i18n routing middleware
│   ├── tsconfig.json
│   ├── app/
│   │   ├── globals.css                   # Tailwind v4 + light/dark CSS overrides
│   │   ├── page.tsx                      # Redirects / -> /ar/landing
│   │   ├── api/auth/{login,logout}/route.ts   # Cookie-setting auth proxy routes
│   │   ├── i18n/{client,index,settings}.ts    # Legacy i18next setup
│   │   └── [locale]/
│   │       ├── layout.tsx / error.tsx / not-found.tsx
│   │       ├── page.tsx + 11 marketing pages (about, blog, contact, demo, faq, features, landing, modules, pricing, services, solutions)
│   │       ├── (auth)/                   # login, forgot-password, verify-code, reset-password, change-password
│   │       └── (main)/                   # 60 ERP application pages + 27 local service.ts wrappers
│   ├── components/                       # 77 React components (shared, sidebar, ui, attendance, auth, journal, map, payroll, marketing)
│   ├── lib/                              # api, auth, permissions, store, menu, hooks, services (35), utils, validations (28)
│   ├── messages/                         # ar.json, en.json (835 keys each)
│   ├── public/locales/{ar,en}/common.json
│   └── scripts/                          # 11 one-off .mjs refactoring codemod scripts
│
└── scripts/                              # Root Deployment & Operations Scripts
    ├── DEPLOY.md
    ├── deploy-ec2-linux.sh
    ├── deploy-ec2-windows.ps1
    ├── ecosystem.config.cjs
    ├── nginx-erb.conf
    └── package-for-deploy.ps1
```

### 4.2 Directory Responsibilities & Interconnections

- **`erb/src/modules/`** receives HTTP requests via `bootstrap.ts`, validates via `src/middleware/validation.ts`, checks auth via `src/modules/auth/auth.controller.ts`, orchestrates DB models (`erb/database/Models/`) and business services (`src/service/`, `src/services/`), emits domain events (`src/events/`), and writes audit entries (`src/service/audit/`).
- **`erb/database/`** owns PostgreSQL connectivity (`db.connection.ts`), 36 Sequelize models (`Models/`), all model associations (`Models/relations.ts`), and 23 CLI migration/seed/test scripts (`database/scripts/`).
- **`face-service/`** runs independently on port `8000` and is invoked strictly by `erb/src/services/face/faceService.ts` over HTTP `multipart/form-data`.
- **`newerp/app/`** implements Next.js App Router pages across three route groups: marketing pages (`[locale]/*`), authentication (`[locale]/(auth)/*`), and the authenticated ERP (`[locale]/(main)/*`). API calls from the browser hit `/api/v1/*` on port `3000`, which `next.config.ts` rewrites to `http://localhost:5000/api/v1/*` (except login/logout, which use Next.js route handlers in `app/api/auth/` to manage cookies alongside `localStorage`).
- **`newerp/lib/`** centralizes Axios setup (`api.ts`), RBAC permissions (`permissions.ts`), sidebar menu (`menu.ts`), Zustand lookup cache (`store.ts`), custom hooks (`hooks/`), typed CRUD services (`services/`), and Zod schemas (`validations/`).

---

## 5. System Architecture

### 5.1 High-Level Runtime Topology

```mermaid
flowchart LR
    Browser["User Browser<br/>(Arabic RTL / English LTR)"]
    Next["Next.js 16 Frontend<br/>(newerp :3000)<br/>proxy.ts + App Router"]
    NextAuth["Next.js Auth Route Handlers<br/>/api/auth/login & /logout"]
    Express["Express 5 API Server<br/>(erb :5000)<br/>32 /api/v1/* Modules + Cron Job"]
    Face["Python FastAPI Service<br/>(face-service :8000)<br/>dlib 128-d Face Recognition"]
    PG[("PostgreSQL Database<br/>(Neon Cloud / Local)<br/>35 Tables via Sequelize 6")]
    Cloud["Cloudinary Storage<br/>(with Local Disk Fallback)"]
    SMTP["Gmail SMTP<br/>(Nodemailer)"]

    Browser -->|UI & Client Requests| Next
    Browser -->|Login/Logout Cookies| NextAuth
    NextAuth -->|POST /api/v1/auth/login| Express
    Next -->|"Rewrite /api/v1/* -> :5000/api/v1/*"| Express
    Express -->|Sequelize ORM + Advisory Locks| PG
    Express -->|POST /encode & /verify| Face
    Express -->|Upload/Read Biometric & Selfie Photos| Cloud
    Express -->|Async Email Notifications| SMTP
```

### 5.2 Core Architectural Patterns

1. **Modular Monolith Backend + Dedicated ML Microservice:** All HR, Payroll, Attendance, and GL Accounting business logic lives in one Express TypeScript process, while CPU-intensive Python/dlib facial encoding/matching is isolated in `face-service`.
2. **Next.js Reverse Proxy Rewrite:** Client components call relative `/api/v1/*` via Axios (`newerp/lib/api.ts`), avoiding browser CORS issues in production and behind Nginx/ngrok.
3. **Dual Synchronous & Event-Driven Side Effects:** Critical accounting invariants (such as Payroll confirmation JEs) execute synchronously inside the caller's Sequelize transaction, whereas secondary accounting and email notifications dispatch asynchronously via `erpEmitter` (`erb/src/events/`).
4. **PostgreSQL Advisory Locks for Concurrency Safety:** Both `AccountingPostingEngine` (`PostingLockService`) and `AbsenceDetectionEngine` (`AbsenceLockService`) use PostgreSQL `pg_try_advisory_lock` to prevent double posting or duplicate auto-absence runs.

---

## 6. Backend Architecture

### 6.1 Application Entry Point & Server Initialization (`erb/server.ts`)
Startup sequence in `startServer()`:
1. `dotenv.config()` loads `.env`.
2. Validates `process.env.JWT_KEY` and `process.env.DATABASE_URL` (calls `process.exit(1)` if either is missing).
3. Side-effect imports execute at module load:
   - `./database/Models/relations` registers all Sequelize associations.
   - `./src/events/accounting.listeners` registers 9 GL event listeners on `erpEmitter`.
   - `./src/events/notification.listeners` registers 5 email notification listeners on `erpEmitter`.
4. Registers global Express middleware in strict order:
   1. `express.json({ limit: "15mb" })`
   2. `express.urlencoded({ extended: true, limit: "15mb" })`
   3. `cors()`
   4. `hpp()`
   5. `helmet()`
   6. `xss({ allowedKeys: ["photo_data", "photo", "reference_photo"] })`
   7. `express.static("uploads/public")` at `/uploads`
5. Mounts `GET /` and `GET /health` (tests `sequelize.authenticate()` and checks `EMAIL_USER`/`EMAIL_PASS` presence; returns HTTP `200` `"UP"` or `503` `"DEGRADED"`).
6. Calls `await dataBase.connectionDB()` (authenticates PostgreSQL, runs idempotent `DO $$` column/table/index checks, optionally runs `sequelize.sync({ alter: true })` if `DB_SYNC === "true"`).
7. Calls `bootstrap.mainBootstrap(app)` to mount all 32 module routers under `/api/v1/*`.
8. Registers `app.use(errorHandling.handleError)` after all routes.
9. Starts HTTP server on `PORT || 5000` with automatic `EADDRINUSE` fallback (`port + 1`).
10. Calls `AbsenceSchedulerJob.init()` (starts 60-second polling interval for daily auto-absence detection).

### 6.2 Request / Response / Error Lifecycle
- **Authentication (`auth.protectedRoutes`):** Extracts `Bearer <token>` from `Authorization` header, verifies via `jwt.verify(token, JWT_KEY)`, loads `User.findByPk(decoded.userId)`, checks `passwordChangedAt > decoded.iat`, and populates `req.user` (`erb/src/types/express.d.ts`). *(Note: `is_deleted`, `isActive`, and `isBlock` are not re-checked inside `protectedRoutes`.)*
- **Authorization (`auth.allowedTo`, `auth.allowedToOrLinkedEmployee`):** Route-level role guards returning `403` when unauthorized.
- **Rate Limiting (`biometricRateLimiter`):** Applied on `POST /api/v1/attendance/selfie`; allows 6 requests per 60 seconds in-memory per user (or per `user_{id}_emp_{employee_id}` in kiosk mode).
- **Validation (`validationMiddleware.validate(schema)`):** Merges `{ ...req.params, ...req.body, ...req.query }` and validates with Joi (`abortEarly: false`), throwing `AppError(..., 400)`.
- **Pagination / Filtering / Search (`ApiFeatures`):** Standardized query builder supporting `page` (default `1`), `limit` (default `20`), `keyword` (`iLike` across configured fields), `sort`, `fields` exclusion, and `gt`/`gte`/`lt`/`lte` operators.
- **Standard JSON Response (`formatResponse`):**
  ```json
  {
    "meta": { "status": 200, "success": true, "message": "...", "pagination": { ... } },
    "data": { ... }
  }
  ```
- **Global Error Handler (`errorHandling.handleError`):** Maps `SequelizeUniqueConstraintError`, `SequelizeForeignKeyConstraintError`, `SequelizeValidationError`, `SequelizeDatabaseError` (`400`), `SequelizeConnectionError` (`503`), `JsonWebTokenError`/`TokenExpiredError` (`401`), `entity.too.large` (`413`), `AppError` (custom status/message), and fallback `500` (`"Internal server error"`).

---

## 7. Backend Modules

The backend contains **32 routed modules** mounted in `erb/src/modules/bootstrap.ts` plus **1 internal service-only module** (`payroll_summary`):

| # | Module (`erb/src/modules/`) | Mount Path | Business Purpose | Models Touched | Status |
|---|---|---|---|---|---|
| 1 | `auth` | `/api/v1/auth` | Login, password reset OTP, password change, audit logout | `User`, `AuditLog` | Implemented |
| 2 | `user` | `/api/v1/user` | Staff & employee user accounts, password reset, employee sync | `User`, `Employee`, `Department` | Implemented |
| 3 | `company` | `/api/v1/company` | Company/branch registry & GPS geofence coordinates | `Company`, `User` | Implemented |
| 4 | `department` | `/api/v1/department` | Organizational departments (`parent_id` tree metadata) | `Department`, `User` | Implemented (non-cascading delete) |
| 5 | `shift` | `/api/v1/shift` | Work schedules, start/end times, grace minutes, salary basis days | `Shift` | Implemented |
| 6 | `employees` | `/api/v1/employee` | Employee CRUD, auto user provisioning, `/me` self-service, biometric enrollment | `Employee`, `User`, `EmployeeBiometrics`, `EmployeeContract`, `Department`, `AuditLog` | Implemented |
| 7 | `employee_documents` | `/api/v1/employeeDocument` | Employee official document path metadata | `EmployeeDocument`, `Employee` | Implemented (hard delete; minor update bug) |
| 8 | `employee_relatives` | `/api/v1/employeeRelative` | Emergency contacts & relatives | `EmployeeContact`, `Employee` | Implemented |
| 9 | `employee_experience` | `/api/v1/employeeExperience` | Prior employment history | `EmployeeExperience`, `Employee` | Implemented |
| 10 | `contracts` | `/api/v1/contract` | Employment contracts, salary, shift, single-active-contract rule | `EmployeeContract`, `Employee`, `Department`, `Shift`, `ContractAllowance`, `EmployeeLeaveBalance`, `CustodyTransfer`, `AuditLog` | Implemented |
| 11 | `contract_allowances` | `/api/v1/contractAllowance` | Allowances attached to contracts | `ContractAllowance`, `EmployeeContract`, `Allowance` | Implemented |
| 12 | `contract_leaves` | `/api/v1/contractLeave` | Annual leave balance usage tracking per contract/year | `EmployeeLeaveBalance`, `EmployeeContract`, `LeaveType` | Implemented |
| 13 | `allowance_types` | `/api/v1/allowanceType` | Allowance catalog linked to GL `Account.code` | `Allowance`, `Account` | Implemented |
| 14 | `leave_types` | `/api/v1/leaveType` | Leave types, annual allowance days, deduction flag | `LeaveType` | Implemented |
| 15 | `absence_types` | `/api/v1/absenceType` | Absence types and `deduct_days` multiplier | `AbsenceType` | Implemented |
| 16 | `official_holidays` | `/api/v1/officialHoliday` | Public holidays used by auto-absence engine | `Holiday` | Implemented |
| 17 | `attendance` | `/api/v1/attendance` | Manual/QR check-in/out & Selfie+GPS biometric check-in/out, late/overtime engine | `Attendance`, `Employee`, `EmployeeContract`, `Shift`, `WorkLocation`, `Company`, `EmployeeBiometrics`, `EmployeeMonthlyPayrollSummary`, `AuditLog` | Implemented |
| 18 | `absences` | `/api/v1/absence` | Manual absence CRUD (auto-absences created by background job) | `EmployeeAbsence`, `Employee`, `AbsenceType` | Implemented |
| 19 | `leave_requests` | `/api/v1/leaveRequest` | Leave requests, dual HR+Manager approval, balance deduction/restoration | `LeaveRequest`, `Employee`, `LeaveType`, `EmployeeContract`, `EmployeeLeaveBalance`, `EmployeeMonthlyPayrollSummary`, `AuditLog` | Implemented |
| 20 | `custody` | `/api/v1/custody` | Employee-to-employee physical item handover/transfer log | `CustodyTransfer`, `Employee` | Implemented |
| 21 | `account` | `/api/v1/account` | Hierarchical Chart of Accounts CRUD | `Account`, `Allowance` | Implemented |
| 22 | `accounting_periods` | `/api/v1/accountingPeriod` | Monthly fiscal period open/close locking | `AccountingPeriod`, `User` | Implemented |
| 23 | `journal_entries` | `/api/v1/journalEntry` | Manual JE posting (via `AccountingPostingEngine`), list/view/status/delete | `JournalEntry`, `JournalLine`, `Account`, `AccountingPeriod`, `AuditLog` | Implemented |
| 24 | `bonus_types` | `/api/v1/bonusType` | Bonus categories (`cash` vs `deferred`) | `BonusType` | Implemented |
| 25 | `employee_bonuses` | `/api/v1/employeeBonus` | Employee bonus grants, approval, GL event emission | `EmployeeBonus`, `Employee`, `BonusType`, `AuditLog` | Implemented |
| 26 | `employee_deductions` | `/api/v1/employeeDeduction` | Manual employee deductions, approval, payroll deduction integration | `EmployeeDeduction`, `Employee`, `AuditLog` | Implemented |
| 27 | `employee_loans` | `/api/v1/employeeLoan` | Advances & loans, self-service creation, dual HR+Manager approval, GL posting | `EmployeeAdvanceLoan`, `Employee`, `EmployeeMonthlyPayrollSummary`, `AuditLog` | Implemented |
| 28 | `insurance_settings` | `/api/v1/insuranceSettings` | Historical employee/company social insurance rates | `InsuranceRate` | Implemented |
| 29 | `payroll_runs` | `/api/v1/payrollRun` | Payroll cycle creation, draft recalculation, confirmation (GL accrual), payment (GL payment) | `PayrollRun`, `PayrollDetail`, `EmployeeContract`, `EmployeeMonthlyPayrollSummary`, `JournalEntry`, `AuditLog` | Implemented |
| 30 | `payroll_details` | `/api/v1/payrollDetail` | Per-run & per-employee payroll calculation engine & payslip queries | `PayrollDetail`, `PayrollRun`, `EmployeeContract`, `Shift`, `InsuranceRate`, `ContractAllowance`, `EmployeeBonus`, `EmployeeDeduction`, `EmployeeAbsence`, `EmployeeAdvanceLoan`, `LeaveRequest` | Implemented |
| 31 | `payroll_summary` | *(internal only)* | Monthly accumulator, authoritative source fetcher, reconciliation helpers | `EmployeeMonthlyPayrollSummary`, `Attendance`, `EmployeeAbsence`, `EmployeeAdvanceLoan`, `EmployeeBonus`, `EmployeeDeduction`, `ContractAllowance`, `LeaveRequest` | Partially active (`PayrollReconciliationService` unused/stale SQL) |
| 32 | `reports` | `/api/v1/reports` | Payroll cost, active loans, deductions, monthly/yearly KPIs, HR analytics | `PayrollDetail`, `Employee`, `Department`, `EmployeeAdvanceLoan`, `EmployeeContract`, `EmployeeAbsence`, `LeaveRequest`, `EmployeeExperience` | Implemented |
| 33 | `audit_logs` | `/api/v1/auditLog` | Read-only filterable audit trail | `AuditLog`, `User` | Implemented |

---

## 8. API Reference

All backend API routes are prefixed with `/api/v1` (except `GET /` and `GET /health`).  
Authentication legend: **Public** = no token; **Auth** = `auth.protectedRoutes` (any valid JWT); **Staff / Roles** = `auth.allowedTo(...)`; **Staff or Linked Emp** = `auth.allowedToOrLinkedEmployee(...)`.

### 8.1 Complete Endpoint Inventory

#### System, Health & Next.js Auth Cookie Proxies
| Method | Endpoint | Module / Handler | Auth | Roles / Permission | Purpose |
|---|---|---|---|---|---|
| `GET` | `/` | `erb/server.ts` | Public | — | Server sanity text response |
| `GET` | `/health` | `erb/server.ts` | Public | — | DB connectivity (`UP`/`DEGRADED`) & email config check |
| `POST` | `/api/auth/login` | `newerp/app/api/auth/login/route.ts` | Public | — | Proxies to backend `/api/v1/auth/login` & sets `auth_token` / `force_reset` cookies |
| `POST` | `/api/auth/logout` | `newerp/app/api/auth/logout/route.ts` | Public | — | Clears `auth_token` and `force_reset` cookies |

#### Auth (`/api/v1/auth`)
| Method | Endpoint | Controller | Auth | Validation / Key Fields | Purpose |
|---|---|---|---|---|---|
| `POST` | `/api/v1/auth/login` | `auth.signin` | Public | `identifier` (email or Egyptian phone), `password` (min 6) | Authenticate user, return 7d JWT + user |
| `POST` | `/api/v1/auth/forgetPassword` | `auth.forgetPassword` | Public | `email` | Generate 6-digit OTP & send reset email |
| `POST` | `/api/v1/auth/verifyResetCode` | `auth.verifyResetCode` | Public | `code` (6 digits) | Verify OTP before password reset |
| `PATCH` | `/api/v1/auth/resetPassword` | `auth.resetPassword` | Public | `email`, `newPassword` (min 6) | Reset password via verified `resetCode` |
| `PATCH` | `/api/v1/auth/changePassword` | `auth.changePassword` | Auth | `password`, `newPassword` (min 6) | Change password & clear `force_reset_password` |
| `POST` | `/api/v1/auth/logout` | `auth.logout` | Auth | None | Record `LOGOUT` audit log |

#### Users (`/api/v1/user`)
| Method | Endpoint | Controller | Auth | Roles | Purpose |
|---|---|---|---|---|---|
| `POST` | `/api/v1/user` | `userController.createUser` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Create user linked to `employee_id`, return random temp password |
| `GET` | `/api/v1/user` | `userController.getAllUsers` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Paginated user list (`?employees_only=true` supported) |
| `GET` | `/api/v1/user/:id` | `userController.getSingleUser` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Get single user with `departments` & `employee` |
| `POST` | `/api/v1/user/:id/resetPassword` | `userController.resetPassword` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Reset user password, set `force_reset_password: true`, return temp password |
| `PATCH` | `/api/v1/user/:id` | `userController.updateUser` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Update user & sync changes to linked `Employee` |
| `DELETE` | `/api/v1/user/:id` | `userController.deleteUser` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Toggle `is_deleted`/`isActive` & sync to linked `Employee` |

#### Companies, Departments & Shifts
| Method | Endpoint | Controller | Auth | Roles | Purpose |
|---|---|---|---|---|---|
| `POST` | `/api/v1/company` | `companyLogic.createCompany` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Create company/branch with GPS geofence |
| `GET` | `/api/v1/company` | `companyLogic.allCompanies` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE` | List active companies |
| `GET` | `/api/v1/company/:id` | `companyLogic.singleCompany` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE` | Get company details |
| `PATCH` / `PUT` | `/api/v1/company/:id` | `companyLogic.updateCompany` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Update company details & geofence |
| `DELETE` | `/api/v1/company/:id` | `companyLogic.deleteCompany` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Soft-delete company |
| `POST` | `/api/v1/department` | `departmentLogic.createDepartment` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Create department |
| `GET` | `/api/v1/department` | `departmentLogic.allDepartment` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | List departments |
| `GET` | `/api/v1/department/:id` | `departmentLogic.singleDepartment` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Get single department |
| `PATCH` | `/api/v1/department/:id` | `departmentLogic.updateDepartment` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Update department |
| `DELETE` | `/api/v1/department/:id` | `departmentLogic.deleteDepartment` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Toggle `isActive` & `is_deleted` |
| `POST` | `/api/v1/shift` | `shiftLogic.createShift` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Create shift schedule |
| `GET` | `/api/v1/shift` | `shiftLogic.allShift` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | List shifts |
| `GET` | `/api/v1/shift/:id` | `shiftLogic.singleShift` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Get single shift |
| `PATCH` | `/api/v1/shift/:id` | `shiftLogic.updateShift` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Update shift (`type` Joi only allows `morning\|evening`) |
| `DELETE` | `/api/v1/shift/:id` | `shiftLogic.deleteShift` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Toggle `is_deleted` |

#### Employees & Sub-Entities
| Method | Endpoint | Controller | Auth | Roles | Purpose |
|---|---|---|---|---|---|
| `GET` | `/api/v1/employee/me/summary` | `employeeLogic.myEmployeeSummary` | Linked | `EMPLOYEE` (+ staff) | Monthly self-service employee 360° summary |
| `GET` | `/api/v1/employee/me` | `employeeLogic.myEmployee` | Linked | `EMPLOYEE` (+ staff) | Linked employee profile + active contract |
| `POST` | `/api/v1/employee` | `employeeLogic.createEmployee` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Create employee & auto-provision `User` account |
| `GET` | `/api/v1/employee` | `employeeLogic.allEmployee` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | List employees with age/salary/dept/contract/exp filters |
| `POST` | `/api/v1/employee/:id/create-user-account` | `employeeLogic.createEmployeeUserAccount` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Create `EMPLOYEE` portal user for existing employee |
| `POST` | `/api/v1/employee/:id/reset-user-password` | `employeeLogic.resetEmployeeUserPassword` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Reset linked employee user password |
| `POST` | `/api/v1/employee/:id/biometric` | `employeeLogic.registerBiometric` | Linked | `EMPLOYEE`, `SUPER-ADMIN`, `ADMIN`, `HR` (+ staff) | Encode face via `face-service`, store ref photo & 128-d vector |
| `GET` | `/api/v1/employee/:id/biometric` | `employeeLogic.getBiometricStatus` | Linked | `EMPLOYEE`, `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Check enrollment status & ref photo URL |
| `GET` | `/api/v1/employee/:id` | `employeeLogic.singleEmployee` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Get employee + docs, relatives, experiences, loans, bonuses, absences, leaves, attendance, biometrics |
| `PATCH` | `/api/v1/employee/:id` | `employeeLogic.updateEmployee` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Update employee & sync linked `User` |
| `DELETE` | `/api/v1/employee/:id` | `employeeLogic.deleteEmployee` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Toggle `is_deleted`/`is_active` & cascade delete child profiles |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/employeeDocument` | `employeeDocumentLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD employee documents (`DELETE` hard-deletes) |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/employeeRelative` | `employeeRelativeLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD employee relatives/contacts |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/employeeExperience` | `employeeExperienceLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD employee prior experiences (`from_year`/`to_year` filters) |

#### Contracts, Allowances, Leave Balances, Types & Holidays
| Method | Endpoint | Controller | Auth | Roles | Purpose |
|---|---|---|---|---|---|
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/contract` | `contractLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD employment contracts (1 active per employee; `DELETE` cascades allowances, leave balances & custody) |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/contractAllowance` | `contractAllowancesLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD allowances attached to contracts |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/contractLeave` | `contractLeavesLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD contract leave balances |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/allowanceType` | `allowanceController.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD allowance types linked to `Account.code` |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/leaveType` | `leaveTypes.*` | Roles | List: `+ACCOUNTING, EMPLOYEE`; Single: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD leave types |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/absenceType` | `absenceTypeController.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD absence types & deduction multipliers |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/officialHoliday` | `officialHolidays.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD official holidays |

#### Attendance, Absences, Leaves & Custody
| Method | Endpoint | Controller | Auth | Roles | Purpose |
|---|---|---|---|---|---|
| `POST` | `/api/v1/attendance/selfie` | `attendanceLogic.selfieAttendance` | Linked + RateLimit | `EMPLOYEE`, `SUPER-ADMIN`, `ADMIN`, `HR` (+ staff) | Face verification + GPS geofence attendance (supports kiosk `employee_id` for `SUPER-ADMIN`/`ADMIN`/`HR`) |
| `POST` | `/api/v1/attendance` | `attendanceLogic.createAttendance` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Record check-in or check-out (`auto`/`check_in`/`check_out`), late/overtime calculation |
| `GET` | `/api/v1/attendance` | `attendanceLogic.allAttendance` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | List attendance (supports `period` & `payroll_run_id` filters) |
| `GET` | `/api/v1/attendance/:id` | `attendanceLogic.singleAttendance` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Single attendance record |
| `PATCH` | `/api/v1/attendance/:id` | `attendanceLogic.updateAttendance` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Update attendance, recalculate metrics, reconcile payroll summary |
| `DELETE` | `/api/v1/attendance/:id` | `attendanceLogic.deleteAttendance` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Toggle `is_deleted` & reconcile payroll summary |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/absence` | `absencesLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD absences (checks `assertPeriodOpenForDate`) |
| `POST` | `/api/v1/leaveRequest` | `leaveRequestsLogic.createLeaveRequest` | Linked | `SUPER-ADMIN`, `ADMIN`, `HR`, `EMPLOYEE` (+ staff) | Create leave request (self-service forced `pending`) |
| `GET` / `GET:id` | `/api/v1/leaveRequest` | `leaveRequestsLogic.allLeaveRequests` / `singleLeaveRequest` | Linked | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE` | List/view leaves (`EMPLOYEE` scoped to own `employee_id`) |
| `PATCH` / `DELETE` | `/api/v1/leaveRequest/:id` | `leaveRequestsLogic.updateLeaveRequest` / `deleteLeaveRequest` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Dual HR/Manager approval, leave balance & payroll summary sync |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/custody` | `custodyLogic.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD employee custody transfers |

#### Financial, Loans, Bonuses, Deductions, Insurance, Payroll, GL & Reports
| Method | Endpoint | Controller | Auth | Roles | Purpose |
|---|---|---|---|---|---|
| `POST` | `/api/v1/employeeLoan` | `employeeLoansLogic.createLoan` | Linked | `SUPER-ADMIN`, `ADMIN`, `HR`, `EMPLOYEE` (+ staff) | Create advance/loan (period guard checked) |
| `GET` / `GET:id` | `/api/v1/employeeLoan` | `employeeLoansLogic.allLoans` / `singleLoan` | Linked | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE` | List/view loans (`EMPLOYEE` scoped to own `employee_id`) |
| `PATCH` | `/api/v1/employeeLoan/:id` | `employeeLoansLogic.updateLoan` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Update / dual-approve (`HR` + `ADMIN` or `SUPER-ADMIN`) & emit GL events |
| `DELETE` | `/api/v1/employeeLoan/:id` | `employeeLoansLogic.deleteLoan` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR` | Soft-delete loan & emit reversal event |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/bonusType` | `bonusTypesController.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD bonus types (`cash`/`deferred`) |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/employeeBonus` | `employeeBonusesLogic.*` | Roles | Read/Patch: `+ACCOUNTING`; Create/Delete: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD & approve/reject bonuses (emits GL events) |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/employeeDeduction` | `employeeDeductionsLogic.*` | Roles | Read/Patch: `+ACCOUNTING`; Create/Delete: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD & approve/reject manual deductions (blocks delete if `is_deducted`) |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/insuranceSettings` | `insuranceSettingsController.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD effective-dated insurance rates |
| `POST` | `/api/v1/payrollRun` | `payrollRunsLogic.createPayrollRun` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Create payroll cycle (optional `auto_process=true`) |
| `GET` / `GET:id` | `/api/v1/payrollRun` | `payrollRunsLogic.allPayrollRuns` / `singlePayrollRun` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | List/get payroll runs |
| `PATCH` / `DELETE` | `/api/v1/payrollRun/:id` | `payrollRunsLogic.updatePayrollRun` / `deletePayrollRun` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Confirm (`draft->confirmed`), pay (`confirmed->paid`), or soft-delete & reverse JEs |
| `POST` | `/api/v1/payrollRun/:id/recalculate` | `payrollRunsLogic.recalculatePayroll` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Recalculate `draft` payroll run details |
| `GET` | `/api/v1/payrollDetail/:id` | `payrollDetailsController.getPayrollByRunId` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Get aggregated summary + employee lines for a run |
| `GET` | `/api/v1/payrollDetail/:employee_id/:payroll_run_id` | `payrollDetailsController.getEmployeePayroll` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Get single employee payslip details |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/account` | `account.*` | Roles | Read: `+ACCOUNTING`; Write: `SUPER-ADMIN`, `ADMIN`, `HR` | CRUD Chart of Accounts (`is_posting` & `balance_type` auto-derived) |
| `POST/GET/GET:id/PATCH:id` | `/api/v1/accountingPeriod` | `accountingPeriodsController.*` | Roles | Read: `+HR`; Create/Patch: `SUPER-ADMIN`, `ADMIN`, `ACCOUNTING` | Create & open/close monthly accounting periods |
| `POST/GET/GET:id/PATCH:id/DELETE:id` | `/api/v1/journalEntry` | `journalEntriesController.*` | Roles | `SUPER-ADMIN`, `ADMIN`, `ACCOUNTING` | Post balanced manual JEs (`AccountingPostingEngine`), list/view/status/soft-delete |
| `GET` | `/api/v1/reports/payrollCost/:payroll_run_id` | `reportsController.getPayrollCostReport` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Department-grouped payroll cost |
| `GET` | `/api/v1/reports/loans` | `reportsController.getLoansReport` | Roles | `SUPER-ADMIN`, `ADMIN`, `ACCOUNTING` | Active loan remaining balances by employee |
| `GET` | `/api/v1/reports/deductions/:payroll_run_id` | `reportsController.getDeductionsAnalysis` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Deductions breakdown (absence, loan, insurance) |
| `GET` | `/api/v1/reports/kpis/:payroll_run_id` | `reportsController.getMonthlyKPIs` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Monthly HR/payroll KPIs |
| `GET` | `/api/v1/reports/yearly-kpis` | `reportsController.getYearlyKPIs` | Roles | `SUPER-ADMIN`, `ADMIN`, `ACCOUNTING` | Overall KPIs across all payroll details |
| `GET` | `/api/v1/reports/hr-stats` | `reportsController.getHrStats` | Roles | `SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING` | Employee demographics, salary/age/tenure stats, leaves/absences |
| `GET` | `/api/v1/auditLog/` | `auditLogsController.getAllAuditLogs` | Roles | `SUPER-ADMIN`, `ADMIN` | Filterable, paginated audit trail (`created_at DESC`) |

#### Python Face Microservice (`face-service`, Port `8000`)
| Method | Endpoint | Auth | Request | Response |
|---|---|---|---|---|
| `GET` | `/health` | None | — | `{ status, service, threshold, face_recognition_available }` |
| `POST` | `/encode` | Optional `X-Internal-Secret` | `file` (`UploadFile`) | `{ success, descriptor: float[128], liveness }` or `{ success: false, reason }` |
| `POST` | `/verify` | Optional `X-Internal-Secret` | `selfie` (`UploadFile`), `reference_descriptor` (JSON string) | `{ success, match, distance, threshold, liveness }` |

---

## 9. Database Architecture

### 9.1 Engine, Connection & Pool (`erb/database/db.connection.ts`)
- **Database Engine:** PostgreSQL (`dialect: "postgres"` via `pg ^8.20.0`).
- **ORM:** Sequelize `^6.37.8`, instantiated as a singleton using `process.env.DATABASE_URL`.
- **SSL Configuration:** Enabled by default (`ssl: { require: true, rejectUnauthorized: false }`) for Neon Cloud Postgres; disabled only when `DB_SSL === "false"`.
- **Connection Pool:** Not explicitly overridden (defaults to Sequelize standard pool: `max: 5, min: 0, acquire: 60000, idle: 10000`).

### 9.2 Migration & Seeding Strategy
- **Sequelize CLI Migrations (`erb/migrations/`):** Contains only one empty placeholder file (`20260620123038-add-new-fields.js`). **Sequelize CLI migrations are not actively used.**
- **Actual Schema Evolution Mechanism:**
  1. **Startup DDL (`db.connection.ts`):** Every call to `dataBase.connectionDB()` executes a `DO $$ BEGIN ... END $$;` PostgreSQL block creating missing tables (`employee_deductions`, `companies`, `employee_biometrics`, `work_locations`), adding newer columns (`payroll_runs.cutoff_day/start_date/end_date`, `employee_bonuses.payment_method`, `employee_absences.source/created_by_system/execution_id`, `journal_entries.*`, `journal_lines.*`, `attendance.*`, `leave_requests.*`, `employee_advances_loans.*`, `employees.work_location_id`, `companies.geofence_radius_meters`), and creating partial unique/performance indexes (`idx_employee_absence_unique`, `idx_attendance_date_emp`, `idx_leave_req_dates_emp`, `idx_doc_posting_unique`).
  2. **Optional `DB_SYNC`:** Runs `sequelize.sync({ alter: true })` when `DB_SYNC === "true"`.
  3. **Standalone Scripts (`erb/database/scripts/`):** 23 scripts for seeding (`seed-all-data.ts`), GL initialization (`setup-gl-accounts.ts`), portal setup (`setup-employee-portal.ts`), and one-off schema migrations.
- **Database Naming & Design Rules:**
  - **Primary Keys:** Auto-incrementing `INTEGER` (`SERIAL` in Postgres) named `id` across all 36 models.
  - **Table Names:** Plural snake_case (`employees`, `payroll_runs`, `journal_entries`, etc.).
  - **Monetary / Decimal Fields:** `DECIMAL(12, 2)` or `DECIMAL(10, 2)` (`DECIMAL(14, 2)` on `journal_entries` and `journal_lines`), `DECIMAL(12, 6)` for `exchange_rate`, `DECIMAL(10, 8)` / `DECIMAL(11, 8)` for GPS coordinates.
  - **Timestamps:** `timestamps: true` (`"createdAt"`, `"updatedAt"`) on 35 models; `AuditLog` uses `timestamps: false` with explicit `created_at`.
  - **Soft-Delete Convention:** `is_deleted: BOOLEAN` (`defaultValue: false`) on 32 models (absent on `AuditLog`, `EmployeeBiometrics`, `EmployeeMonthlyPayrollSummary`, `JournalLine`, `JournalTemplateLine`).
  - **Transaction Handling:** Uses Sequelize managed/unmanaged transactions (`sequelize.transaction`) in `AccountingPostingEngine`, `ReversalEngineService`, `AbsenceCreationService`, `PayrollDetailsServices`, `createEmployee`, `registerBiometric`, `leaveRequestsLogic`, and `handlePayrollPaid`.

---

## 10. Complete Models and Relationships

The system defines **36 Sequelize model classes** across 35 model files in `erb/database/Models/`, with all associations centralized in `erb/database/Models/relations.ts`.

### 10.1 Complete Model Inventory

| # | Model Class | Table Name | File Path | Key Fields & Constraints | Soft-Delete / Hooks / Special Notes |
|---|---|---|---|---|---|
| 1 | `User` | `users` | `user.model.ts` | `id` PK, `name`, `email` (unique), `password`, `role` ENUM(`SUPER-ADMIN`,`ADMIN`,`HR`,`ACCOUNTING`,`EMPLOYEE`), `employee_id` (unique FK -> `employees.id`), `isActive`, `isBlock`, `force_reset_password`, reset OTP fields | `is_deleted`; Indexes on `createdAt`, `(is_deleted, isBlock)`, `role`, `name`; Hook `beforeCreate` hashes password (bcrypt 8); `beforeUpdate` commented out |
| 2 | `Company` | `companies` | `company.model.ts` | `id` PK, `name`, `address`, `latitude` (`DECIMAL(10,8)`), `longitude` (`DECIMAL(11,8)`), `geofence_radius_meters` (`500`), `phone`, `email`, `commercial_register`, `tax_number`, `website`, `notes`, `isActive`, `created_by` | `is_deleted`; float getters on lat/lng |
| 3 | `WorkLocation` | `work_locations` | `work_location.model.ts` | `id` PK, `company_id`, `department_id`, `name`, `latitude`, `longitude`, `radius_meters` (`500`), `is_active` | `is_deleted`; float getters on lat/lng |
| 4 | `Department` | `departments` | `department.model.ts` | `id` PK, `parent_id`, `name`, `type`, `created_by`, `create_at`, `isActive` | `is_deleted` (`parent` self-association commented out in `relations.ts`) |
| 5 | `Shift` | `shifts` | `shift.model.ts` | `id` PK, `name`, `type`, `work_days` (`JSONB`), `start_time` (`TIME`), `end_time` (`TIME`), `grace_minutes`, `deduct_grace`, `salary_basis_days` (`26`) | `is_deleted` |
| 6 | `Employee` | `employees` | `employee.ts` | `id` PK, `code` (unique `STRING(20)`), `full_name`, `birth_date`, `phone_number`, `gender` ENUM(`M`,`F`), `national_id` (unique `STRING(14)`), `email`, `marital_status` ENUM, `bank_name`, `bank_account`, `department_id`, `age`, `is_active`, `created_by`/`updated_by`/`deleted_by` | `is_deleted`; note `work_location_id` added via `db.connection.ts` & used in `relations.ts` but omitted from `employee.ts` attributes |
| 7 | `EmployeeBiometrics` | `employee_biometrics` | `employee_biometrics.ts` | `id` PK, `employee_id` (FK -> `employees.id` ON DELETE CASCADE), `reference_photo_url`, `face_descriptor` (`JSONB`), `face_model_version` (`"facenet_v1"`), `is_active` | No `is_deleted` (uses `is_active`) |
| 8 | `EmployeeDocument` | `employee_documents` | `employee_documents.ts` | `id` PK, `employee_id`, `doc_name`, `file_path`, `uploaded_at`, `employee_code` | `is_deleted` (controller `DELETE` hard-deletes) |
| 9 | `EmployeeContact` | `employee_contacts` | `employee_relatives.ts` | `id` PK, `employee_id`, `relation`, `name`, `phone`, `employee_code` | `is_deleted` |
| 10 | `EmployeeExperience` | `employee_experiences` | `employee_experience.ts` | `id` PK, `employee_id`, `company_name`, `position`, `from_date`, `to_date`, `employee_code` | `is_deleted` |
| 11 | `EmployeeContract` | `employee_contracts` | `contracts.ts` | `id` PK, `employee_id`, `department_id`, `job_title`, `start_date`, `duration_years`, `end_date`, `base_salary` (`DECIMAL(12,2)`), `shift_id`, `status` ENUM(`active`,`suspended`,`resigned`,`dismissed`), `overtime_enabled`, `insurance_setting_id`, `is_active` | `is_deleted` |
| 12 | `Allowance` | `allowances` | `allowance_types.ts` | `id` PK, `name`, `default_amount` (`DECIMAL(10,2)`), `is_part_of_salary`, `account_code` (linked to `accounts.code`) | `is_deleted` |
| 13 | `ContractAllowance` | `contract_allowances` | `contract_allowances.ts` | `id` PK, `contract_id`, `allowance_type_id`, `amount` (`DECIMAL(10,2)`) | `is_deleted` |
| 14 | `LeaveType` | `leave_types` | `leaveType.model.ts` | `id` PK, `name`, `annual_balance` (`INTEGER`), `affects_deduction` | `is_deleted` |
| 15 | `EmployeeLeaveBalance` | `employee_leave_balances` | `contract_leaves.ts` | `id` PK, `contract_id`, `leave_type_id`, `used_days` (`DECIMAL(5,1)`), `year` | `is_deleted` |
| 16 | `LeaveRequest` | `leave_requests` | `leave_requests.ts` | `id` PK, `employee_id`, `leave_type_id`, `start_date`, `end_date`, `days_count`, `status` ENUM(`pending`,`approved`,`rejected`), `approved_by`, `rejected_by`, `hr_approved`, `manager_approved`, `hr_approved_by`, `manager_approved_by`, `reason` | `is_deleted`; DB index `idx_leave_req_dates_emp` |
| 17 | `AbsenceType` | `absence_types` | `absence_type.ts` | `id` PK, `name`, `deduct_days` (`DECIMAL(3,1)`), `requires_permission` | `is_deleted` |
| 18 | `EmployeeAbsence` | `employee_absences` | `absences.ts` | `id` PK, `employee_id`, `absence_type_id`, `absence_date`, `deduction_days`, `notes`, `source` ENUM(`MANUAL`,`AUTO`), `created_by_system`, `execution_id` | `is_deleted`; partial unique index `idx_employee_absence_unique` |
| 19 | `Holiday` | `holidays` | `official_holiday.ts` | `id` PK, `name`, `start_date`, `days_count` | `is_deleted` |
| 20 | `Attendance` | `attendance` | `attendance.ts` | `id` PK, `employee_id`, `department_id`, `work_date`, `check_in`, `check_out`, `late_hours` (`DECIMAL(6,2)`), `overtime_hours`, `working_hours`, `photo_url`, `latitude`, `longitude`, `location_verified`, `face_verified`, `face_distance`, `attendance_method` (`"QR"`) | `is_deleted`; DB index `idx_attendance_date_emp` |
| 21 | `CustodyTransfer` | `custody_transfers` | `custody.ts` | `id` PK, `from_employee_id` (nullable), `to_employee_id`, `item_name`, `transfer_type` ENUM(`handover`,`receive`,`transfer`), `transfer_date`, `notes` | `is_deleted` |
| 22 | `BonusType` | `bonus_types` | `bonus_types.ts` | `id` PK, `name`, `payment_type` ENUM(`cash`,`deferred`), `default_amount`, `editable_amount` | `is_deleted` |
| 23 | `EmployeeBonus` | `employee_bonuses` | `employee_bonuses.ts` | `id` PK, `employee_id`, `bonus_type_id`, `amount`, `grant_date`, `payment_method` ENUM(`payroll`,`cash`), `is_paid`, `payment_month`, `payment_year`, `approval_status` ENUM(`pending`,`approved`,`rejected`), `approved_by`, `approved_at`, `rejection_reason` | `is_deleted` |
| 24 | `EmployeeDeduction` | `employee_deductions` | `employee_deductions.ts` | `id` PK, `employee_id`, `reason`, `amount`, `deduction_date`, `is_deducted`, `payment_month`, `payment_year`, `approval_status` ENUM(`pending`,`approved`,`rejected`), `approved_by`, `approved_at`, `rejection_reason` | `is_deleted` |
| 25 | `EmployeeAdvanceLoan` | `employee_advances_loans` | `employee_loans.ts` | `id` PK, `employee_id`, `type` ENUM(`advance`,`loan`), `amount`, `grant_date`, `installment_amount`, `paid_amount`, `status` ENUM(`active`,`settled`), `approval_status` ENUM, `hr_approved`, `manager_approved`, `approved_by`, `rejection_reason` | `is_deleted` |
| 26 | `InsuranceRate` | `insurance_rates` | `insurance_settings.ts` | `id` PK, `employee_rate` (`DECIMAL(5,2)`), `company_rate` (`DECIMAL(5,2)`), `effective_from` | `is_deleted` |
| 27 | `EmployeeMonthlyPayrollSummary` | `employee_monthly_payroll_summaries` | `employee_monthly_payroll_summary.ts` | `id` PK, `company_id`, `branch_id`, `employee_id`, `month`, `year`, `attended_days`, `absence_days`, `paid_leave_days`, `unpaid_leave_days`, `overtime_hours`, `total_bonus`, `total_allowances`, `total_deductions`, `loan_deductions`, `gross_salary`, `net_salary`, `version` | No `is_deleted`; optimistic locking `version: true`; unique `(employee_id, month, year)` |
| 28 | `PayrollRun` | `payroll_runs` | `payroll_runs.ts` | `id` PK, `month`, `year`, `cutoff_day` (`26`), `start_date`, `end_date`, `status` ENUM(`draft`,`confirmed`,`paid`), `processed_at`, `processed_by`, `created_by` | `is_deleted` |
| 29 | `PayrollDetail` | `payroll_details` | `payroll_details.ts` | `id` PK, `payroll_run_id` (FK CASCADE), `employee_id` (FK CASCADE), `base_salary`, `overtime_pay`, `total_allowances`, `total_bonuses`, `total_earnings`, `insurance_employee`, `insurance_company`, `loan_deduction`, `absence_deduction`, `absence_days`, `total_deductions`, `net_salary` | `is_deleted` |
| 30 | `Account` | `accounts` | `Account.ts` | `id` PK, `name`, `code` (unique), `type` ENUM(`asset`,`liability`,`equity`,`revenue`,`expense`), `parent_id`, `level` (`1`), `is_posting`, `description`, `currency` (`"EGP"`), `balance_type` ENUM(`debit`,`credit`) | `is_deleted`; self-FK tree |
| 31 | `AccountingPeriod` | `accounting_periods` | `accounting_periods.ts` | `id` PK, `month` (1..12), `year`, `status` ENUM(`open`,`closed`), `closed_by` (FK `users.id`), `closed_at`, `created_by` (FK `users.id`) | `is_deleted`; unique `(month, year)` |
| 32 | `JournalEntry` | `journal_entries` | `journal_entries.ts` | `id` PK, `posting_number`, `reference_type`, `reference_id`, `payroll_run_id` (FK `payroll_runs.id`), `document_type`, `fiscal_period_id` (FK `accounting_periods.id`), `entry_type`, `posting_date`, `description`, `total_debit`, `total_credit`, `status` ENUM(`draft`,`posted`,`cancelled`), `execution_id`, `created_by`, `posted_by`, `posted_at`, `currency`, `exchange_rate` | `is_deleted`; partial unique index `idx_doc_posting_unique` |
| 33 | `JournalLine` | `journal_lines` | `journal_lines.ts` | `id` PK, `journal_entry_id` (FK CASCADE), `account_id` (FK `accounts.id`), `account_code`, `account_name`, `debit`, `credit`, `description`, `employee_id` (FK `employees.id`), `department_id`, `branch_id`, `cost_center_id`, `currency`, `exchange_rate`, `memo` | No `is_deleted` |
| 34 | `JournalTemplate` | `journal_templates` | `journal_templates.ts` | `id` PK, `code` (unique), `name`, `document_type`, `description`, `is_active` | `is_deleted`; **unused** |
| 35 | `JournalTemplateLine` | `journal_template_lines` | `journal_templates.ts` | `id` PK, `template_id` (FK CASCADE -> `journal_templates.id`), `side` ENUM(`debit`,`credit`), `account_code`, `description_pattern`, `formula` | No `is_deleted`; **unused** |
| 36 | `AuditLog` | `audit_logs` | `audit_logs.ts` | `id` PK, `user_id` (FK `users.id`), `user_name`, `user_role`, `action` ENUM(`CREATE`,`UPDATE`,`DELETE`,`LOGIN`,`LOGOUT`,`APPROVE`,`REJECT`), `entity_type`, `entity_id`, `old_values` (`JSONB`), `new_values` (`JSONB`), `ip_address`, `created_at` | No `is_deleted`; `timestamps: false` |

### 10.2 Entity-Relationship Diagrams (Split into Logical Domains)

#### Domain A: Core HR, Organization, Contracts & Custody

```mermaid
erDiagram
    users ||--o| employees : "employee_id (1:1)"
    users ||--o{ companies : "created_by"
    users ||--o{ departments : "created_by"
    users ||--o{ employee_contracts : "created_by / updated_by"
    companies ||--o{ work_locations : "company_id"
    departments ||--o{ work_locations : "department_id"
    work_locations ||--o{ employees : "work_location_id"
    departments ||--o{ employees : "department_id"
    departments ||--o{ employee_contracts : "department_id"
    shifts ||--o{ employee_contracts : "shift_id"
    insurance_rates ||--o{ employee_contracts : "insurance_setting_id"
    employees ||--o{ employee_contracts : "employee_id"
    employees ||--o{ employee_documents : "employee_id"
    employees ||--o{ employee_contacts : "employee_id"
    employees ||--o{ employee_experiences : "employee_id"
    employees ||--o{ custody_transfers : "from_employee_id / to_employee_id"
    employee_contracts ||--o{ contract_allowances : "contract_id"
    allowances ||--o{ contract_allowances : "allowance_type_id"
    employee_contracts ||--o{ employee_leave_balances : "contract_id"
    leave_types ||--o{ employee_leave_balances : "leave_type_id"
```

#### Domain B: Attendance, Biometrics, Leaves, Absences, Bonuses & Loans

```mermaid
erDiagram
    employees ||--o{ employee_biometrics : "employee_id (1:1 & 1:N)"
    employees ||--o{ attendance : "employee_id"
    departments ||--o{ attendance : "department_id"
    employees ||--o{ leave_requests : "employee_id"
    leave_types ||--o{ leave_requests : "leave_type_id"
    employees ||--o{ employee_absences : "employee_id"
    absence_types ||--o{ employee_absences : "absence_type_id"
    employees ||--o{ employee_bonuses : "employee_id"
    bonus_types ||--o{ employee_bonuses : "bonus_type_id"
    employees ||--o{ employee_deductions : "employee_id"
    employees ||--o{ employee_advances_loans : "employee_id"
    users ||--o{ employee_bonuses : "approved_by"
    users ||--o{ employee_deductions : "approved_by"
    users ||--o{ employee_advances_loans : "approved_by"
```

#### Domain C: Payroll, General Ledger Accounting & Audit Trail

```mermaid
erDiagram
    employees ||--o{ employee_monthly_payroll_summaries : "employee_id"
    payroll_runs ||--o{ payroll_details : "payroll_run_id"
    employees ||--o{ payroll_details : "employee_id"
    payroll_runs ||--o{ journal_entries : "payroll_run_id"
    journal_entries ||--o{ journal_lines : "journal_entry_id"
    accounts ||--o{ accounts : "parent_id (tree)"
    accounts ||--o{ journal_lines : "account_id"
    accounts ||--o{ allowances : "code -> account_code"
    employees ||--o{ journal_lines : "employee_id"
    accounting_periods ||--o{ journal_entries : "fiscal_period_id (FK column)"
    users ||--o{ accounting_periods : "created_by / closed_by"
    users ||--o{ audit_logs : "user_id"
    journal_templates ||--o{ journal_template_lines : "template_id (unused)"
```

*(Note: No Many-to-Many junction associations exist in `relations.ts`.)*

---
## 11. Authentication and Authorization

### 11.1 Authentication Flow (`erb/src/modules/auth/` & `newerp/`)
1. **Login (`POST /api/auth/login` -> `POST /api/v1/auth/login`):**
   - User submits `{ identifier, password }` (`identifier` accepts email or Egyptian mobile regex `^01[0125][0-9]{8}$`).
   - `auth.signin` queries `User` (`bcrypt.compare`), checks `userData.isActive` (`403` if inactive; note: `is_deleted` and `isBlock` are not explicitly checked in `signin`), signs a 7-day JWT with `JWT_KEY` containing `{ userId, role, name, isActive, uniqueCode, employee_id }`, logs `AuditLog` (`LOGIN`), and returns `{ token, user: { id, name, role, force_reset_password } }`.
   - Next.js route handler `newerp/app/api/auth/login/route.ts` forwards to `BACKEND_INTERNAL_URL`, sets `auth_token` (7d, `httpOnly: false` so client Axios can also read it) and `force_reset` (`"1"` or `"0"`) cookies, while client `LoginForm` persists `auth_token` and `user_data` to `localStorage` + `js-cookie` (`saveAuth`).
2. **Registration:** There is **no public registration endpoint**. Accounts are created either automatically on employee creation (`POST /api/v1/employee` -> `createEmployeeUser`), via `POST /api/v1/employee/:id/create-user-account`, or via `POST /api/v1/user`. All newly created or reset accounts receive a random 16-char hex password with `force_reset_password: true`.
3. **Password Hashing:** `bcrypt` with cost factor `8` (`User` `beforeCreate` hook hashes automatically; `beforeUpdate` is commented out, so password updates in `resetPassword` and `changePassword` hash explicitly).
4. **Forced Password Reset & OTP Reset:**
   - `proxy.ts` and `AppInitializer.tsx` redirect any user with `force_reset=1` / `force_reset_password=true` to `/${locale}/change-password`.
   - Forgot-password flow uses 6-digit `crypto.randomInt(100000, 999999)` stored in `passwordResetToken` (10-minute expiration) emailed via Gmail SMTP.
5. **JWT Middleware (`auth.protectedRoutes`):**
   - Verifies `Bearer <token>` header, fetches `User.findByPk(decoded.userId)`, checks `passwordChangedAt > decoded.iat` (`401` if password changed after token issued), and attaches `req.user` + `req.userRole`.
6. **Logout:** `logoutUser()` calls `POST /api/auth/logout` (clears cookies) and `POST /api/v1/auth/logout` (records `LOGOUT` audit log; JWT remains stateless until expiry).

### 11.2 Role-Based Access Control (RBAC)

Five roles exist in `User.role` ENUM and `newerp/lib/auth.ts`:
`SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE`.

#### Backend vs. Frontend Access Matrix

| Domain / Capability | `SUPER-ADMIN` | `ADMIN` | `HR` | `ACCOUNTING` | `EMPLOYEE` |
|---|---|---|---|---|---|
| **Users (`manage:users`)** | Full CRUD + Reset PW | Full CRUD + Reset PW (cannot touch `SUPER-ADMIN`) | Backend allows CRUD/Reset PW; **Frontend hides `/users`** | Denied | Denied |
| **Audit Logs (`read:auditLog`)** | Read | Read | Denied | Denied | Denied |
| **Companies, Depts, Shifts, Holidays, Types** | Read & Write | Read & Write | Read & Write | Read only | Company read only (`GET /company`) |
| **Employees, Contracts, Custody** | Read & Write | Read & Write | Read & Write | Read only | Self-only (`/employee/me*`) |
| **Attendance & Biometric Selfie** | Read, Write, Selfie (Kiosk + Self) | Read, Write, Selfie (Kiosk + Self) | Read, Write, Selfie (Kiosk + Self) | Read attendance + Biometric status | Biometric enroll & Selfie (Self-only) |
| **Leave Requests** | Full (single-step final approve) | Approve (Manager step) | Approve (HR step) | Read only | Create & Read own |
| **Employee Loans** | Full (single-step final approve) | Approve (Manager step) | Approve (HR step) | Allowed in route/guard, no approval branch | Create & Read own |
| **Bonuses & Deductions** | Read & Write & Approve | Read & Write & Approve | Read & Write & Approve | Approve/Patch only | Denied |
| **Payroll Runs & Details** | Read & Write & Confirm & Pay | Read & Write & Confirm & Pay | Read & Write & Confirm & Pay | Read & Write & Confirm & Pay | Denied (own payslips via `/me/summary`) |
| **Chart of Accounts (`/account`)** | Read & Write | Read & Write | Backend allows Write; **Frontend hides `manage:accounts`? No, UI grants `HR` `manage:accounts`!** | Backend Read only; **Frontend grants `ACCOUNTING` `read:settings` (no `manage:accounts`)** | Denied |
| **Journal Entries & Periods** | Read & Write | Read & Write | Periods Read only | Read & Write | Denied |
| **Reports** | All 6 reports | All 6 reports | PayrollCost, Deductions, MonthlyKPIs, HRStats | All 6 reports | Denied |
| **Self-Service Portal (`/my/*`)** | Excluded in `can()` (`SELF_PROFILE_PERMISSIONS`) | Allowed (`read:selfProfile`, etc.) | Allowed | Allowed | Allowed (Primary portal) |

*(Notice the documented discrepancies: Backend allows `HR` on `/api/v1/user` while Frontend `permissions.ts` omits `HR` from `manage:users`; Backend restricts `/api/v1/account` writes to `SUPER-ADMIN`, `ADMIN`, `HR` while Frontend `manage:accounts` also includes `HR` and excludes `ACCOUNTING`.)*

### 11.3 How a Future WMS Module Should Add Permissions Safely
1. **Do NOT alter existing role ENUMs or remove/modify existing permission keys** in `newerp/lib/permissions.ts` or backend `auth.allowedTo(...)` calls.
2. **Additive Frontend Permissions:** Append new namespaced permission keys to `Permission` union and `PERMISSIONS` map in `newerp/lib/permissions.ts` (e.g., `"read:warehouses"`, `"manage:warehouses"`, `"read:stock"`, `"manage:stockMovements"`, `"approve:stockAdjustments"`, `"read:wmsReports"`), mapping initially to appropriate existing roles (`SUPER-ADMIN`, `ADMIN`, and selectively `ACCOUNTING` for valuation/reports — `SUPER-ADMIN` automatically passes non-self-service permissions in `can()`).
3. **Backend Route Guards:** Use existing `auth.protectedRoutes` and `auth.allowedTo(...)` on all new `/api/v1/wms/*` routers (or introduce an additive `auth.allowedPermissions` middleware only for new WMS routes if finer granularity than the 5 roles is needed, keeping `User.role` untouched).

---

## 12. Frontend Architecture

- **Framework:** Next.js `16.2.4` (App Router with Turbopack) + React `19.2.4`.
- **Entry & Middleware (`newerp/proxy.ts`):** Next.js 16 uses `proxy.ts` instead of `middleware.ts`. Combines `next-intl/middleware` (`locales: ["en", "ar"]`, `defaultLocale: "ar"`, `localePrefix: "always"`) with cookie-based route gating (`auth_token`, `force_reset`).
- **Layout Hierarchy:**
  - `newerp/app/page.tsx` -> redirects `/` to `/ar/landing`.
  - `newerp/app/[locale]/layout.tsx` -> validates locale, sets `<html lang dir>`, mounts `NextIntlClientProvider`, `ThemeProvider`, `AppInitializer`, and Sonner `<Toaster />`.
  - `newerp/app/[locale]/(auth)/layout.tsx` -> auth pages wrapper with `<LanguageToggle />`.
  - `newerp/app/[locale]/(main)/layout.tsx` -> authenticated shell with `<AppSidebar />` and `sessionStorage` scroll restoration (`main_scroll_${pathname}`).
- **Global State (`newerp/lib/store.ts`):** Zustand store `useLookupStore` loads and caches 7 reference datasets (`departments`, `shifts`, `leaveTypes`, `absenceTypes`, `bonusTypes`, `allowanceTypes`, `insuranceSettings`) once upon login via `AppInitializer`.
- **Forms & Validation:**
  - List/Create/Edit modals use `FormModal` + `react-hook-form` + `zodResolver` + 26 Zod schema files in `newerp/lib/validations/`.
  - Detail pages (`[id]/page.tsx`) mostly use `DynamicForm` (controlled state without `react-hook-form`/Zod).
- **Notifications:** `sonner` wrapped by `newerp/lib/toast.ts` (`notify.success`, `notify.error`, `notify.handleApiError` with 403 locked-period detection).
- **Charts & Maps:** `recharts` (`^3.8.1`) for dashboard & reports (`BarChart`, `LineChart`); Leaflet `1.9.4` (CDN) + OpenStreetMap Nominatim in `MapPicker` / `CompanyMapModal` for company GPS geofencing.

---

## 13. Frontend Pages and Components

### 13.1 Pages & Routes Inventory (`newerp/app/`)

- **API Route Handlers (2):**
  - `POST /api/auth/login` (`app/api/auth/login/route.ts`)
  - `POST /api/auth/logout` (`app/api/auth/logout/route.ts`)
- **Public / Marketing Pages (12):** `/[locale]`, `/[locale]/landing`, `/[locale]/about`, `/[locale]/blog` (static), `/[locale]/contact` (local state only, no backend POST), `/[locale]/demo`, `/[locale]/faq`, `/[locale]/features`, `/[locale]/modules`, `/[locale]/pricing`, `/[locale]/services`, `/[locale]/solutions`.
- **Auth Pages (5):** `/[locale]/login`, `/[locale]/forgot-password`, `/[locale]/verify-code`, `/[locale]/reset-password`, `/[locale]/change-password`.
- **Main Authenticated ERP Pages (60 `page.tsx` files across 36 features):**
  - **Dashboards (4 identical copies):** `(main)/page.tsx` (collides with marketing `app/[locale]/page.tsx`), `(main)/dashboard/page.tsx`, `(main)/dashbord/page.tsx`, `(main)/dashpord/page.tsx` (active route used by `menu.ts`, `proxy.ts`, `LoginForm.tsx`). Guarded by `read:dashboard`; displays PayrollRunStepper, KPI cards, HR & Payroll Recharts, GL journal count banner, pending loans/leaves approvals, QR & Selfie Camera popup triggers.
  - **HR & Organization:** `/employees`, `/employees/[id]` (360° profile + 7 collapsible sections + biometric + user account reset), `/employeeDocument` & `[id]`, `/employeeRelative` & `[id]`, `/employeeExperience` & `[id]`, `/contracts` & `[id]`, `/contract_allowances` & `[id]`, `/contract_leaves` & `[id]`.
  - **Attendance & Leaves:** `/attendance` (QR scanner, Selfie camera, `PeriodFilter`, `useAttendanceLiveRefresh` 5s polling, selfie lightbox), `/leave_requests` & `[id]`, `/absences` & `[id]`.
  - **Financial & Payroll:** `/custody` & `[id]`, `/employeeLoan` & `[id]`, `/employeeBonus` & `[id]`, `/employeeDeduction`, `/payroll`, `/payroll/[id]`, `/payroll/[id]/[employeeId]` (printable payslip).
  - **Accounting & Reports:** `/account` & `[id]`, `/journalEntries` (`ManualJournalModal` + view modal), `/accountingPeriods`, `/reports` (6 tabs: Payroll Cost, Loans, Deductions, Monthly KPIs, Yearly KPIs, Audit Logs).
  - **Settings & Admin:** `/companies` (custom table + `MapPicker`/`CompanyMapModal`), `/departments` & `[id]`, `/shifts` & `[id]`, `/leaveTypes` & `[id]`, `/officialHolidays` & `[id]`, `/allowanceTypes` & `[id]`, `/absence_types` & `[id]`, `/bonus_types` & `[id]`, `/insurance_settings` & `[id]`, `/users` (`UserPortfolioModal` + `CredentialsModal`), `/auditLog` (`AuditValuesPanel` diff viewer).
  - **Employee Self-Service Portal:** `/my/profile`, `/my/attendance` (`EnrollBiometricButton`, `SelfieAttendanceButton`, `EmployeeQrCard`), `/my/leave-requests`, `/my/loans`.

### 13.2 Reusable Components (`newerp/components/`)

Total **77 component files** grouped by purpose:
- **Layout & Navigation:** `AppSidebar.tsx` (role-filtered `menuGroups`, collapsible, mobile drawer, scroll persistence), `sidebar/Icons.tsx`, `ThemeProvider.tsx`, `AppInitializer.tsx`, `LanguageToggle.tsx`.
- **Core Shared CRUD & UI Kit (`components/shared/` & `components/ui/`):**
  - `DataTable.tsx` — skeleton loading, debounced search, sorting, pagination footer, permission-gated `RowAction[]`, built-in Excel export (`exportTableToExcel`).
  - `FormModal.tsx` — Zod-validated `react-hook-form` create/edit modal supporting 10+ field types (`SearchableSelect`, `work_days`, `minFromField`, `actionButton`, password toggle).
  - `PageHeader.tsx`, `ListFilters.tsx`, `PeriodFilter.tsx`, `PeriodLockedBanner.tsx`, `RoleGuard.tsx`, `ConfirmDialog.tsx`, `ApprovalBadge.tsx`, `StatusBadge.tsx`, `CredentialsModal.tsx`, `UserPortfolioModal.tsx`, `ErrorPage.tsx`, `LoadingPage.tsx`.
  - `Modal.tsx`, `SearchableSelect.tsx`, `DynamicForm.tsx`, `EditButton.tsx`, `SaveButton.tsx`, `Loading.tsx`, `deleteButtom.tsx` *(filename typo)*.
- **Domain Widgets:** `AttendanceQrScanner.tsx`, `SelfieAttendanceModal.tsx` (supports `button` and `icon` variants + manager kiosk employee selector), `EnrollBiometricModal.tsx`, `EmployeeQrCard.tsx`, `ManualJournalModal.tsx`, `CompanyMapModal.tsx`, `MapPicker.tsx`, `PayrollRunActions.tsx`, `PayrollRunStepper.tsx`, `AuthShell.tsx`, `LoginForm.tsx`.
- **Marketing & Unused Components:** Marketing components (`hero/`, `home/`, `about/`, `features/`, `solutions/`, `layout/`, `sections/`) plus **11 unused files** (`ui/DynamicTable.tsx`, `ui/Pagination.tsx`, `ui/SearchInput.tsx`, `ui/StatsCard.tsx`, `ui/AddButton.tsx`, and `sections/{About,Architecture,Features,Security,TechStack,Testimonials}.tsx`).

> **Guidance for Future Modules:** Reuse `RoleGuard`, `PageHeader`, `DataTable`, `FormModal`, `ListFilters`, `PeriodFilter`, `ConfirmDialog`, `SearchableSelect`, `StatusBadge`, and `Modal` directly; avoid duplicating or modifying them.

---

## 14. API Integration

- **HTTP Client (`newerp/lib/api.ts`):**
  - Axios instance with `baseURL: process.env.NEXT_PUBLIC_API_URL || "/api/v1"`, `timeout: 30000`, `Content-Type: application/json`.
  - Request interceptor attaches `Authorization: Bearer <token>` (from `localStorage`/`js-cookie` via `getToken()`) and `ngrok-skip-browser-warning: "true"`.
  - Response interceptor extracts `error.response?.data?.error?.message || meta?.message || error.message`, clears auth and redirects to `/${locale}/login` on `401` (except `/auth/changePassword`), and rejects with `{ status, message, data }`.
  - *(Note: `newerp/lib/axios.ts` is an unused duplicate left in the repo.)*
- **Next.js Proxy (`newerp/next.config.ts`):** Rewrites `/api/v1/:path*` to `http://localhost:5000/api/v1/:path*`.
- **Service Factory (`newerp/lib/services/createCrudService.ts` & `serviceUtils.ts`):**
  - `createCrudService<T>(basePath)` provides standard `getAll(params)`, `getById(id)`, `create(data)`, `update(id, data)`, `delete(id)` methods, unwrapping `response.data.data` and normalizing errors via `normalizeServiceError` / `toServiceError`.
  - All 31 domain services + `entities.ts` + `types.ts` are barrel-exported from `newerp/lib/services/index.ts`.
  - **Convention for Adding a New Module Service:** Define the entity interface in `lib/services/entities.ts`, create `lib/services/<entity>Service.ts` using `createCrudService<Entity>("/<endpoint>")` (plus any custom action methods with extended timeouts if needed), and export it from `lib/services/index.ts`.

---

## 15. Localization and UI Design

### 15.1 Localization (`next-intl` + Legacy `i18next`)
- **Supported Locales:** `ar` (default, `dir="rtl"`) and `en` (`dir="ltr"`), enforced via `next-intl` (`i18n.routing.ts` with `localePrefix: "always"`).
- **Translation Files:** `newerp/messages/ar.json` and `newerp/messages/en.json` — 24 namespaces, 835 leaf keys each (100% key parity between AR and EN).
- **Known i18n Quirks:**
  - `newerp/app/i18n/{client,index,settings}.ts` + `public/locales/{ar,en}/common.json` belong to a legacy `i18next` setup still imported only by `LanguageToggle.tsx`.
  - `leave_requests/[id]/page.tsx:37` calls `useTranslations("leaves")`, a namespace missing from `messages/*.json`.
  - Several redundant namespaces exist in `messages/*.json` (`account` vs `accounts`, `allowanceTypes` vs `allowances`, `officialHolidays` vs `holidays`, `bonus` vs `bonuses`, unused `landing` and `contractAllowances`).
- **Adding New Translations (e.g., for WMS):** Add matching top-level namespaces (e.g., `"wms"`, `"warehouses"`, `"stockMovements"`) and menu item keys under `sidebar.items.*` / `sidebar.groups.*` to **both** `newerp/messages/ar.json` and `newerp/messages/en.json`, then consume via `useTranslations("...")` from `next-intl`.

### 15.2 UI Design System & Theme Caveats
- **Typography:** `Cairo` (applied on `<body>` for Arabic/Latin), `Geist` (`--font-geist-sans`), `Geist_Mono` (`--font-geist-mono`).
- **Styling Stack:** Tailwind CSS v4 + `newerp/app/globals.css`.
- **Authenticated App (`(main)/layout.tsx`) Palette:** Crisp light surfaces (`bg-white`, `bg-slate-50/60`, `border-slate-100`/`slate-200`, `text-slate-900`/`slate-800`/`slate-500`) with **Indigo (`indigo-600`, `indigo-50`, `border-indigo-200`)** as primary brand accent, **Emerald** for success/check-in, **Rose** for errors/rejections/check-out, and **Amber** for warnings/pending states.
- **Important `globals.css` Caveat:** `ThemeProvider` toggles `html.light` / `html.dark`. When `html.light` is active, `globals.css` forcefully remaps `.bg-slate-950/900/800` to light backgrounds and `.text-white` to `#0f172a` (while explicitly preserving `#ffffff` on `.text-white` inside solid colored buttons like `.bg-indigo-600`, `.bg-emerald-600`, `.bg-rose-600`, etc.). New `(main)` ERP modules should **avoid** dark `bg-slate-900`/`slate-800` containers and always build with light `bg-white` / `bg-slate-50` / `bg-indigo-50` surfaces and dark text (`text-slate-900`, `text-slate-700`).

---

## 16. Existing Business Workflows

1. **Employee Onboarding & Portal Provisioning:**
   `POST /api/v1/employee` creates `Employee` (computing `age`), auto-creates a linked `User` (`force_reset_password: true`, random 16-char password), and returns credentials for `CredentialsModal`. On first login, `proxy.ts` / `AppInitializer` forces password change at `/change-password`.
2. **Contract, Allowances & Leave Balance Assignment:**
   `POST /api/v1/contract` validates `Employee`, `Department`, `Shift`, enforces max 1 `active` contract per employee, and attaches `ContractAllowance` (linked to `Allowance.account_code`) and `EmployeeLeaveBalance` rows.
3. **Biometric Enrollment & Selfie / QR Attendance:**
   - Enrollment (`POST /api/v1/employee/:id/biometric`): validates JPEG/PNG/WEBP magic bytes, calls `face-service /encode` for 128-d face vector, uploads photo via `StorageService`, activates single `EmployeeBiometrics` row.
   - Selfie Attendance (`POST /api/v1/attendance/selfie`): verifies GPS geofence (`WorkLocation` -> fallback `Company`, bypassed only in Manager/Admin/HR kiosk mode when `employee_id` is selected), calls `face-service /verify` (threshold `0.5`), stores selfie, delegates to `createAttendance` (`attendance_method = "SELFIE"`).
   - QR Attendance (`POST /api/v1/attendance`): `AttendanceQrScannerButton` scans employee QR JSON and submits `check_in`/`check_out`/`auto`.
   - Time Math (`attendanceTime.utils.ts`): handles regular & overnight (`end_time <= start_time`) shifts; calculates `late_hours` (respecting `grace_minutes`), `working_hours`, and `overtime_hours` (requires `contract.overtime_enabled`, full shift duration completed, and checkout past shift end); updates `EmployeeMonthlyPayrollSummary`.
4. **Automatic Daily Absence Detection (`AbsenceSchedulerJob`):**
   Polls every 60s; triggers once daily at configured `HH:MM`, acquires PG advisory lock, iterates active contracts in batches of 500, skips holidays / non-working shift days / attended days / approved leaves, and creates `EmployeeAbsence` (`source: "AUTO"`, unique per `(employee_id, absence_date)`).
5. **Leave Request Dual Approval:**
   Employee submits (`pending`) -> HR approves (`hr_approved = true`) + Admin/Manager approves (`manager_approved = true`) [or `SUPER-ADMIN` approves both at once] -> inside transaction deducts `EmployeeLeaveBalance.used_days` (auto-creating minimal contract if missing) and increments `EmployeeMonthlyPayrollSummary.paid_leave_days` -> emails employee + HR/Accounting.
6. **Loans, Bonuses & Deductions:**
   - Loans/Advances support dual HR+Manager approval; approval emits `LOAN_CREATED` (posts `loan_grant` JE) + `LOAN_APPROVED` (email).
   - Bonuses support `cash` or `deferred` (`BonusType.payment_type`); approval emits `BONUS_CREATED` (posts `bonus_cash` or `bonus_deferred` JE) + `BONUS_APPROVED` (email).
   - Deductions (`EmployeeDeduction`) require approval (`pending -> approved`) and are picked up by the payroll engine.
7. **Payroll Run Lifecycle (`draft` -> `confirmed` -> `paid`):**
   - Create (`POST /api/v1/payrollRun`) with `cutoff_day` (default `26`) and optional `auto_process=true`.
   - Draft runs can be recalculated (`POST /api/v1/payrollRun/:id/recalculate`).
   - Confirmation (`status: "confirmed"`) computes net salaries, saves `PayrollDetail` rows, marks bonuses `is_paid=true` & deductions `is_deducted=true` (in `confirmPayrollRun`/`processPayrollWithAccounting`), and posts accrual, company insurance, and settlement JEs in the same transaction.
   - Payment (`status: "paid"`) emits `PAYROLL_PAID` -> posts consolidated `PAYROLL_PAYMENT` JE and emails payslip notifications.

---

## 17. Accounting System

> **Special Focus for Future WMS Integration:** Every inventory receipt, issue, adjustment, COGS recognition, and supplier payable will ultimately need clean General Ledger integration. Below is the verified architecture currently implemented.

### 17.1 Chart of Accounts (`Account` / `accounts`)
- **Structure:** Self-referential tree (`parent_id`), `level` (1+), unique `code`, `type` (`asset`, `liability`, `equity`, `revenue`, `expense`), `balance_type` (`debit` for `asset`/`expense`, `credit` for `liability`/`equity`/`revenue`), `is_posting` (auto-set to `level >= 3` via API, or explicitly set by `defaultChartOfAccounts.service.ts`), `currency` (default `"EGP"`). **No `opening_balance` field or ledger/trial-balance report exists.**
- **Existing System GL Root Codes (`erb/src/service/accounting/accountCodes.ts` & `.env.example`):**
  - `ACCOUNT_CASH_BANK` (`"1101"`) — Posting Asset
  - `ACCOUNT_LOANS_ROOT` (`"1210"`) — Header Asset (`1210.{deptId}.{empCode}`)
  - `ACCOUNT_PAYABLES_ROOT` (`"2100"`) — Header Liability (`2100.{deptId}.{empCode}`)
  - `ACCOUNT_INSURANCE_EMPLOYEE_ROOT` (`"2200"`) — Header Liability (`2200.{deptId}.{empCode}`)
  - `ACCOUNT_INSURANCE_COMPANY_PAYABLE` (`"22001"`) — Posting Liability
  - `ACCOUNT_ABSENCE_REVENUE` (`"41001"`) — Posting Revenue
  - `ACCOUNT_SALARY_EXPENSE` (`"51001"`) — Posting Expense
  - `ACCOUNT_BONUS_EXPENSE` (`"52001"`) — Posting Expense
  - `ACCOUNT_INSURANCE_EXPENSE` (`"53001"`) — Posting Expense
- **Existing Inventory-Related GL Accounts:** **None.** There are currently no Inventory Asset (`13xx`/`14xx`), Goods Received Not Invoiced (GRNI), COGS (`5xxx`), Inventory Adjustment, or Supplier AP accounts seeded or referenced in `accountCodes.ts`.

### 17.2 Accounting Periods (`AccountingPeriod` & `periodGuard.ts`)
- Monthly periods `(month, year)` with `status: "open" | "closed"`, `closed_by`, `closed_at`.
- `assertPeriodOpenForDate(date)` throws HTTP `403` whenever a closed period exists for that date's month/year. Used across `journal_entries`, `payroll_runs`, `employee_bonuses`, `employee_deductions`, `employee_loans`, `attendance`, `absences`, and `leave_requests`.

### 17.3 Double-Entry Posting & Reversal Engine (`erb/src/services/posting/`)
- **`AccountingPostingEngine.post(doc, externalTransaction?)`:**
  1. Acquires PG advisory lock on `(reference_type, reference_id)` (`409` on contention).
  2. Opens a DB transaction if `externalTransaction` is not provided.
  3. Validates via `PostingValidatorService`: `>= 2` lines, single-sided non-negative lines, balanced `|sum(debit) - sum(credit)| <= 0.001`, every account exists (`!is_deleted`) and has `is_posting === true`, period for `posting_date` is not `"closed"`, and no existing non-reversal `posted` JE exists for `(reference_type, reference_id)` (`idx_doc_posting_unique`).
  4. Writes immutable `JournalEntry` (`status: "posted"`, `posting_number: POST-YYYYMMDD-NNNNNN`, `execution_id`) and `JournalLine` rows (supporting `employee_id`, `department_id`, `branch_id`, `cost_center_id`, `currency`, `exchange_rate`, `memo`).
- **`AccountingPostingEngine.reverse(referenceType, referenceId, reason, userId?, transaction?)`:**
  Marks original JE `status = "cancelled"`, swaps `debit`/`credit` on all lines, and posts a new reversal entry (`${document_type}_REVERSAL`).
- **Important Caveat:** `JournalTemplate` / `JournalTemplateLine` models and `JournalTemplateEngine` (`journalTemplate.service.ts`) exist in the repo but are unused; also `PATCH`/`DELETE` in `journal_entries.controller.ts` directly mutate `status`/`is_deleted` rather than calling `AccountingPostingEngine.reverse`.

### 17.4 How a Future WMS Can Integrate with Accounting (Non-Destructively)
- Reuse **`AccountingPostingEngine.post(doc, transaction)`** and **`AccountingPostingEngine.reverse(...)`** directly inside WMS document transactions (Goods Receipt, Stock Issue, Stock Adjustment, Purchase Return, etc.) using distinct `reference_type` values (e.g., `"wms_goods_receipt"`, `"wms_stock_issue"`, `"wms_stock_adjustment"`).
- Reuse **`assertPeriodOpenForDate(docDate)`** before any stock movement that affects GL valuation.
- Add new WMS GL root account codes via **new additive env vars / constants** (e.g., `ACCOUNT_INVENTORY_ASSET`, `ACCOUNT_COGS`, `ACCOUNT_GRNI`, `ACCOUNT_INVENTORY_ADJ`) and an additive seeding helper without modifying existing HR/payroll GL codes (`1101`, `1210`, `2100`, `2200`, `41001`, `51001–53001`) or `payrollAccounting.service.ts`.
- Utilize existing nullable `department_id`, `branch_id`, and `cost_center_id` columns already present on `journal_lines` for warehouse/department cost attribution.

---

## 18. Events and Audit Logs

### 18.1 Domain Event Bus (`erb/src/events/`)
`erpEmitter` (Node `EventEmitter` singleton) dispatches 13 `EVENTS` constants:
- **Loans:** `LOAN_CREATED` (`"LOAN_CREATED"`), `LOAN_UPDATED` (`"loan.updated"`), `LOAN_DELETED` (`"loan.deleted"`), `LOAN_APPROVED` (`"loan.approved"`)
- **Bonuses:** `BONUS_CREATED` (`"BONUS_CREATED"`), `BONUS_UPDATED` (`"bonus.updated"`), `BONUS_DELETED` (`"bonus.deleted"`), `BONUS_APPROVED` (`"bonus.approved"`)
- **Leaves:** `LEAVE_APPROVED` (`"leave.approved"`), `LEAVE_REJECTED` (`"leave.rejected"`)
- **Payroll:** `PAYROLL_CONFIRMED` (`"PAYROLL_CONFIRMED"`), `PAYROLL_PAID` (`"payroll.paid"`), `PAYROLL_DELETED` (`"PAYROLL_DELETED"`)

Two listener modules register at startup (`erb/server.ts`):
1. `accounting.listeners.ts` — handles 9 events (loan/bonus/payroll GL postings and reversals).
2. `notification.listeners.ts` — handles 5 events (sends HTML emails via Nodemailer to employee + active `HR`/`ACCOUNTING` staff).

### 18.2 Audit Logging (`erb/src/service/audit/`)
- **`AuditService.log(input)`** writes to `audit_logs` (`user_id`, `user_name`, `user_role`, `action` ENUM `CREATE|UPDATE|DELETE|LOGIN|LOGOUT|APPROVE|REJECT`, `entity_type`, `entity_id`, `old_values`, `new_values`, `ip_address`, `created_at`) and swallows errors so audit failures never crash requests.
- **`auditHelpers.ts`** provides `auditFromRequest(req, params)` and `toAuditSnapshot(record)`, automatically stripping sensitive keys (`password`, `passwordResetToken`, `resetCode`, `face_descriptor`, `photo_data`, `rawPhoto`, `selfie`, `photo`, `reference_photo`).
- **Currently Audited Entities:** `User` (login/logout/password change), `Employee`, `EmployeeBiometrics`, `AttendanceFailure` (geofence/biometric failures), `Contract`, `LeaveRequest`, `EmployeeBonus`, `EmployeeDeduction`, `EmployeeAdvanceLoan`, `PayrollRun`, `JournalEntry`. *(Settings CRUD modules, `custody`, `absences`, and `user` CRUD do not currently emit audit logs.)*

---
## 19. External Integrations

| Integration | Purpose | Implementation Files | Env Variables (Names Only) | Error Handling & Current Status |
|---|---|---|---|---|
| **Python Face Service** | 128-d dlib face vector encoding & Euclidean similarity verification (default threshold `0.5`) | `face-service/main.py`, `erb/src/services/face/faceService.ts` | `FACE_SERVICE_URL`, `PORT`, `FACE_MATCH_THRESHOLD`, `MAX_UPLOAD_SIZE_BYTES`, `INTERNAL_SERVICE_SECRET`, `ENABLE_LIVENESS_CHECK` | 10s `AbortController` timeout; fails closed (`503`) if `face_recognition` unavailable. **V1 active; V2 Liveness Anti-Spoofing is a stub (`is_live: true`)**. |
| **Cloudinary Storage** | Stores biometric reference faces & selfie attendance images | `erb/src/services/storage/storageService.ts` | `STORAGE_DRIVER`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Uploads to `hr_system/{category}/{employeeId}`; falls back to `LocalStorageDriver` on error. *(Technical debt: `storageService.ts` contains hardcoded fallback defaults.)* |
| **Gmail SMTP (Nodemailer)** | Password reset OTP & HR/Payroll approval email notifications | `erb/src/service/email/sendEmail.ts`, `erb/src/service/email/emailTemplate.ts` | `EMAIL_USER`, `EMAIL_PASS` | Throws on SMTP failure in password reset; caught in `notification.listeners.ts`. *(Branding in template still says `"لاميع"` / `"Lame3"`.)* |
| **Leaflet + OpenStreetMap Nominatim** | Interactive GPS map picker & reverse geocoding for Company geofencing | `newerp/components/map/MapPicker.tsx`, `newerp/components/map/CompanyMapModal.tsx` | None | Dynamically loads Leaflet `1.9.4` CSS/JS from `unpkg.com` CDN and calls Nominatim API. |
| **Neon / Cloud PostgreSQL** | Managed PostgreSQL hosting with SSL | `erb/database/db.connection.ts` | `DATABASE_URL`, `DB_SSL`, `DB_LOGGING`, `DB_SYNC` | Fails startup (`process.exit(1)`) if `DATABASE_URL` missing. Active. |

---

## 20. Infrastructure and Deployment

### 20.1 Local Development & Build Commands
- **Backend (`erb/`):**
  - Dev: `npm run dev` (`ts-node-dev --respawn --transpile-only server.ts`, port `5000`)
  - Build: `npm run build` (`tsc` -> `erb/dist/`)
  - Start: `npm start` (`node dist/server.js`)
- **Frontend (`newerp/`):**
  - Dev: `npm run dev` (`next dev`, port `3000`)
  - Build: `npm run build` (`next build`)
  - Start: `npm start` (`next start`)
  - Lint: `npm run lint` (`eslint`)
- **Face Microservice (`face-service/`):**
  - Local: `uvicorn main:app --host 0.0.0.0 --port 8000` (inside `face-service/venv/`)
  - Docker: `face-service/Dockerfile` (`python:3.11-slim` + `cmake`/`build-essential`/`dlib`)

### 20.2 Production Deployment Assets (`scripts/` & Docker)
- **PM2 Process Config (`scripts/ecosystem.config.cjs`):** Runs `erb-api` (`./erb/dist/server.js`, port `5000`) and `erb-web` (`./newerp`, `npm start -- -p 3000`). *(Note: `newerp/ecosystem.config.cjs` is an EC2-specific duplicate targeting `/home/ec2-user/apps/hr-system/newerp`.)*
- **Nginx Reverse Proxy (`scripts/nginx-erb.conf`):** Listens on port `80` (HTTP only); routes `/health` & `/api/v1/` -> `127.0.0.1:5000`, `/api/auth/` & `/` -> `127.0.0.1:3000`.
- **EC2 Scripts (`scripts/deploy-ec2-linux.sh`, `scripts/deploy-ec2-windows.ps1`, `scripts/package-for-deploy.ps1`, `scripts/DEPLOY.md`):** Automate Node 22 + PM2 setup and builds.
- **Deployment Gaps Identified:**
  1. None of `scripts/deploy-ec2-linux.sh`, `scripts/deploy-ec2-windows.ps1`, `scripts/ecosystem.config.cjs`, or `scripts/package-for-deploy.ps1` deploy or run `face-service` (despite `PROJECT_DOCS.md` claiming they do).
  2. `scripts/nginx-erb.conf` lacks HTTPS/SSL (port `443`), which modern browsers require for `getUserMedia` camera & `navigator.geolocation` on non-localhost origins.
  3. `erb/Dockerfile` and `erb/docker-compose.yml` expose port `3000`, conflicting with `server.ts` / `.env.example` / `nginx-erb.conf` expecting port `5000`.
  4. `erb/.env.example` omits `AUTO_ABSENCE_*`, `STORAGE_DRIVER`, `CLOUDINARY_*`, and `SEED_MIN_RECORDS` variables; `face-service/.env.example` omits `INTERNAL_SERVICE_SECRET` and `ENABLE_LIVENESS_CHECK`.

---

## 21. Testing and Code Quality

### 21.1 Automated Tests Status
- **No unit/E2E test runner** (Jest, Vitest, Mocha, Playwright, Cypress) is installed or configured in `erb/package.json` or `newerp/package.json`.
- **Standalone Verification Scripts (`erb/database/scripts/`):**
  - `test-biometric-attendance.ts` (`npm run test:biometric`): Runs 16 unit/mocked assertion scenarios covering `validateAndDecodeImage`, `verifyGeofence`, and mocked biometric rules.
  - `test-auto-absence.ts`: Runs `AbsenceDetectionEngine.runEngine` twice against PostgreSQL to verify idempotency.
  - `test-posting-engine.ts`: Tests `AccountingPostingEngine` balanced post, unbalanced rejection, duplicate `409`, and reversal against PostgreSQL.
  - `test-payroll-integration.ts`: Executes payroll detail calculation, confirmation, and payment posting on `PayrollRun` `8/2026` against PostgreSQL.
  - *(Note: These scripts mutate live DB rows when executed and were not run during this read-only audit.)*

### 21.2 Type Checking & Linting Status
- TypeScript `tsc --noEmit` was verified passing (`exit code 0`) for both `erb` and `newerp` prior to this documentation task; `newerp` ESLint (`npm run lint`) was **not** executed during this read-only audit.
- Note on `erb/tsconfig.json`: Uses `"target": "ES6"` (with `ts-node-dev --transpile-only` in dev); running `ts-node -e` without `--project` may fail on ES2017 methods like `.padStart()` unless `--transpile-only` or `tsconfig.json` is resolved.

---

## 22. Project Status and Technical Debt

### 22.1 Git History Summary (`git log`)
1. `d327435` (2026-07-17) — `first commit`
2. `b490387` (2026-07-28) — `feat: complete ERB Cloud SaaS redesign, light/dark mode, product features, and i18n`
3. `30015f2` (2026-08-06) — `feat: Add Double-Entry Accounting Posting Engine, Employee Deductions, Automatic Absence Detection, and Payroll Accounting integration`
4. `cd09b69` (2026-08-08) — `feat: add biometric attendance, face recognition, company management, and system updates`
5. `08a3fbe` (2026-08-09) — `Add face verification service with Docker`
6. `2ed1686` (2026-08-19) — `fix: update API baseURL, enlarge face oval overlay, add password visibility toggle eye button`

### 22.2 Documentation vs. Implementation Discrepancies
- **`PROGRESS_REPORT.md` (20 Jun 2026)** & **`PROJECT_DOCS.md` Section 10:** Claim Payroll UI, Accounting/GL UI, Audit Logs UI, Users UI, `lib/api.ts`, `lib/permissions.ts`, and Sonner notifications are unbuilt — **all are implemented** in `newerp/`.
- **`PROJECT_DOCS.md` Section 9c:** Claims `scripts/` deploys `face-service` via Python & PM2 — **not present** in `scripts/`.
- **`erb/openapi.yaml` & `erb/API_REFERENCE.md`:** Missing `/api/v1/auth/logout`, `/api/v1/company` (in OpenAPI), `/api/v1/employee/me*`, `/api/v1/employee/:id/biometric`, `/api/v1/employee/:id/create-user-account`, `/api/v1/employee/:id/reset-user-password`, `/api/v1/attendance/selfie`; also differ on `user` roles/fields, `shift` update enum, `attendance` `late_hours` vs `late_minutes`, and `department` delete cascade.

### 22.3 Known Bugs, Incomplete Features & Technical Debt
1. **Empty Sequelize Migrations:** `erb/migrations/20260620123038-add-new-fields.js` is empty; DDL relies on `db.connection.ts` startup queries.
2. **Unmounted Biometric Photo Route:** `LocalStorageDriver` emits `/api/v1/employee/:id/biometric/photo`, which is not mounted in `employee.routes.ts`.
3. **Payroll Flag & Loan Balance Sync Gaps:**
   - `createAndProcessPayrollWithAccounting` (`POST /payrollRun` with `auto_process=true`) does not mark `EmployeeBonus.is_paid = true` or `EmployeeDeduction.is_deducted = true` (only `confirmPayrollRun` / `processPayrollWithAccounting` do).
   - No payroll confirmation/payment path updates `EmployeeAdvanceLoan.paid_amount` or transitions loans to `status: "settled"`.
   - `PayrollReconciliationService` references non-existent legacy columns and is unwired.
4. **Partial Approval Event/Audit Bug (`leave_requests.controller.ts`):** `PATCH /leaveRequest/:id` checks `req.body.status !== oldStatus` instead of `effectiveStatus !== oldStatus`, so a single HR or Manager approval can emit `LEAVE_APPROVED` and `APPROVE` audit while `status` remains `"pending"`.
5. **Transaction Propagation (`payrollAccounting.service.ts`):** `getSystemAccount`, `resolveEmployeeAccount`, and `resolveAllowanceAccount` inside `createJournalEntriesForPayroll` omit the active Sequelize `transaction` argument.
6. **Journal Entry Direct Mutation:** `PATCH`/`DELETE /api/v1/journalEntry/:id` mutate `status` / `is_deleted` directly instead of reversing via `AccountingPostingEngine.reverse()`.
7. **Unused / Legacy Code:** `JournalTemplateEngine` (`journalTemplate.service.ts`), `PermissionValidationService` (stub), `newerp/lib/axios.ts`, `newerp/lib/validations/schemas.ts`, `newerp/app/i18n/`, 11 unused UI/section components in `newerp/components/`, `@heroui/react` dependency, and 4 identical dashboard routes (`(main)/page.tsx` colliding with marketing `app/[locale]/page.tsx`, `dashboard`, `dashbord`, `dashpord`).
8. **Frontend Route / UI Bugs:**
   - Broken links omitting `/${locale}` in `employeeDocument/[id]`, `employeeRelative/[id]` (uses `/employee/...`), `employeeExperience/[id]`, `contract_allowances/[id]`, `contract_leaves/[id]`.
   - `leave_requests/[id]/page.tsx` calls missing translation namespace `"leaves"`.
   - `reports/page.tsx` Loans tab renders hardcoded `"—"` for loan Amount and Paid columns.
   - `employeeLoan/[id]` and `employeeBonus/[id]` show Approve/Reject buttons without UI permission checks.
9. **Scheduler Timezone & Midnight Bug (`AbsenceSchedulerJob`):** Uses server local time ignoring `AUTO_ABSENCE_TIMEZONE` and `Number("0") || 4` treats hour `0` as `4`.
10. **Soft-Delete Inconsistency:** Many `GET` list endpoints omit default `is_deleted: false`, and `DELETE /:id` toggles using `checkItemFound` cannot restore soft-deleted rows because `checkItemFound` enforces `is_deleted: false` (404).
11. **Missing `work_location_id` Attribute in `Employee` Model:** Column exists in DB (`db.connection.ts`) and association in `relations.ts`, but is omitted from `erb/database/Models/employee.ts`.

---

## 23. Development Conventions

When adding any new module (including WMS), follow these verified repository patterns:

1. **Backend Module Structure (`erb/src/modules/<module_name>/`):**
   - `<module>.validation.ts`: Joi schemas (`create*`, `update*`, `idParam`).
   - `<module>.controller.ts`: Class exporting singleton instance; uses `checkItemFound.checkItem`, `ApiFeatures`, `formatResponse`, `AppError`, `assertPeriodOpenForDate`, and `auditFromRequest`.
   - `<module>.service.ts` (when complex): Encapsulates transactions and business rules.
   - `<module>.routes.ts`: Express `Router` chaining `auth.protectedRoutes`, `auth.allowedTo(...)`, `validationMiddleware.validate(...)`, and controller method; mounted in `erb/src/modules/bootstrap.ts` under `/api/v1/<camelCaseName>`.
2. **Database Models (`erb/database/Models/`):**
   - `id: INTEGER AUTO_INCREMENT PK`, `is_deleted: BOOLEAN defaultValue false`, `timestamps: true`, `DECIMAL(12, 2)` or `DECIMAL(14, 2)` for money, `DATEONLY` for dates.
   - Register all associations centrally in `erb/database/Models/relations.ts`.
   - Follow additive DDL via `erb/migrations/` (or additive script in `erb/database/scripts/` / `db.connection.ts`).
3. **Frontend Module Structure (`newerp/`):**
   - Types & CRUD service: `lib/services/entities.ts` + `lib/services/<name>Service.ts` (`createCrudService`) + export in `lib/services/index.ts`.
   - Zod schema: `lib/validations/<name>.schema.ts`.
   - RBAC & Navigation: Add permissions in `lib/permissions.ts` and menu entry in `lib/menu.ts`.
   - Translations: Add namespaces & `sidebar.*` keys to both `messages/ar.json` and `messages/en.json`.
   - Pages: `app/[locale]/(main)/<route>/page.tsx` wrapped in `<RoleGuard>` using `PageHeader`, `ListFilters`, `DataTable`, `FormModal`, `ConfirmDialog`, `notify`, and light `bg-white` / `bg-indigo-50` / `text-slate-900` styling.

---

## 24. Existing Inventory-Related Functionality

A repository-wide search across all `.ts`, `.tsx`, `.js`, `.json`, and `.sql` files for `inventory`, `warehouse`, `stock`, `product`, `item`, `sku`, `quantity`, `unit`, `supplier`, `purchase`, `sales`, `invoice`, `goods`, `transfer`, `returns`, `cost`, `valuation`, and `custody` confirms:

1. **No WMS / Inventory / Supply-Chain Modules Exist:** There are **zero** models, routes, controllers, services, or pages for warehouses, storage bins/locations, products/SKUs, categories, units of measure, stock balances, stock movements, goods receipts, goods issues, inter-warehouse transfers, stock adjustments, purchase orders, suppliers, sales orders, customers, invoices, or inventory costing/valuation (FIFO/Weighted Avg).
2. **Existing Related Touchpoints Only:**
   - **Employee Custody (`CustodyTransfer` / `custody_transfers`):** Tracks free-text `item_name` handovers between employees (`from_employee_id`, `to_employee_id`, `transfer_type`, `transfer_date`, `notes`) via `/api/v1/custody` and `newerp` `/custody` pages. It has no quantities, SKUs, warehouses, or GL postings, and is cascade soft-deleted when an employee's contract is deleted.
   - **`cost_center_id` on `JournalLine`:** Nullable `INTEGER` column already present on `journal_lines` and accepted by `AccountingPostingEngine` and `/api/v1/journalEntry`, though no `CostCenter` model exists yet.
   - **Work Locations & Companies (`Company`, `WorkLocation`):** Physical company branches and GPS work locations exist for geofencing, not warehouse/bin storage.

---

## 25. WMS Integration Points

| Existing ERP Subsystem | Key Files / Models | Available Integration Mechanism | Risks / Missing Pieces |
|---|---|---|---|
| **Authentication & Users** | `erb/src/modules/auth/auth.controller.ts`, `User` (`users`) | Reuse `auth.protectedRoutes`, `auth.allowedTo(...)`, `req.user` (`id`, `role`, `name`, `employee_id`). | `User.role` only has 5 fixed roles (`SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE`); no warehouse-specific role exists yet unless mapped to existing roles or extended carefully. |
| **RBAC Permissions** | `newerp/lib/permissions.ts`, `newerp/lib/menu.ts`, `RoleGuard.tsx` | Add new permission keys to `Permission` & `PERMISSIONS`, plus `menuGroups` entry in `menu.ts`. | Keep backend `auth.allowedTo` & frontend `PERMISSIONS` strictly aligned (avoid current `HR`/`ACCOUNTING` mismatches). |
| **General Ledger Accounting** | `AccountingPostingEngine`, `ReversalEngineService`, `Account`, `JournalEntry`, `JournalLine`, `accountCodes.ts` | Post balanced inventory JEs (Receipt/GRNI, Issue/COGS, Adjustment, Return) inside WMS transactions via `AccountingPostingEngine.post(doc, tx)` and reverse via `.reverse(...)`. | No Inventory Asset, GRNI, COGS, or Supplier AP GL accounts exist yet in `accountCodes.ts` / `defaultChartOfAccounts.service.ts`. |
| **Accounting Periods** | `AccountingPeriod`, `erb/src/utils/periodGuard.ts` | Call `assertPeriodOpenForDate(movementDate)` before committing stock movements affecting GL. | Uncreated periods are treated as open (`isPeriodClosed` returns `false`). |
| **Employees / Departments / Companies** | `Employee`, `Department`, `Company`, `WorkLocation` | Link warehouse managers/custodians to `Employee.id`, warehouses/cost attribution to `Company.id` / `Department.id` (`JournalLine.branch_id` / `department_id`). | `Company` & `Department` have no strict hierarchy validation in controllers. |
| **Custody (`CustodyTransfer`)** | `erb/database/Models/custody.ts`, `/api/v1/custody` | Keep employee custody separate for non-destroying compatibility; optionally cross-reference issued internal assets in future without altering `custody_transfers`. | `contracts.controller.ts` soft-deletes `custody_transfers` on contract delete — WMS must **not** store inventory movements in `custody_transfers`. |
| **Audit Logs** | `AuditService`, `auditHelpers.ts` (`auditFromRequest`), `AuditLog` | Call `auditFromRequest(req, { action, entityType, entityId, oldValues, newValues })` on all WMS mutations. | `AuditLog.action` ENUM is fixed to `CREATE|UPDATE|DELETE|LOGIN|LOGOUT|APPROVE|REJECT` (sufficient for WMS without altering ENUM). |
| **Events & Notifications** | `erpEmitter`, `EVENTS`, `sendEmail.ts` | Add additive `EVENTS.WMS_*` constants and isolated `wms.listeners.ts` imported in `server.ts` if async emails/hooks are needed. | Email branding in `emailTemplate.ts` is hardcoded to `"لاميع"` / `"Lame3"`. |
| **Reporting & Dashboard** | `erb/src/modules/reports/`, `newerp/app/[locale]/(main)/reports/`, `dashpord/page.tsx` | Mount additive `/api/v1/wms/reports/*` endpoints and a dedicated WMS dashboard/report tab rather than altering HR/Payroll report queries. | `reports.controller.ts` lacks Joi validation middleware. |

---

## 26. Non-Destructive Integration Strategy

### 26.1 Mandatory Isolation Constraints
1. **Zero breaking changes** to existing 36 Sequelize models, 32 mounted `/api/v1/*` routers, `payrollAccounting.service.ts`, `AbsenceSchedulerJob`, `face-service`, or existing `newerp` HR/Payroll/Accounting pages.
2. **Namespace all WMS artifacts cleanly:**
   - Backend modules under `erb/src/modules/wms/` (or `wms_*` folders) mounted under `/api/v1/wms/*`.
   - Database tables prefixed with `wms_` (e.g., `wms_warehouses`, `wms_locations`, `wms_products`, `wms_units`, `wms_stock_balances`, `wms_stock_movements`, `wms_suppliers`, etc.).
   - Frontend routes under `newerp/app/[locale]/(main)/wms/*`, services under `newerp/lib/services/wms*`, schemas under `newerp/lib/validations/wms*`, and translation namespaces `"wms"` in `messages/{ar,en}.json`.

### 26.2 Central Files Requiring Minimal Additive Registration

| Central File | Additive Change Required | Risk if Modified Carelessly & Mitigation |
|---|---|---|
| `erb/src/modules/bootstrap.ts` | Import & mount `/api/v1/wms/*` routers inside `initRoutes(app)`. | **Risk:** Route collision or breaking existing `/api/v1/*` paths. **Mitigation:** Mount exclusively under `/api/v1/wms/...` after existing mounts. |
| `erb/database/Models/relations.ts` | Import WMS models and define WMS-to-WMS + read-only `belongsTo` links to `User`, `Employee`, `Company`, `Department`, `JournalEntry`. | **Risk:** Alias collision on existing `Employee`/`User` associations. **Mitigation:** Use unique `wms*` aliases (`as: "wmsMovements"`) and never alter existing `Employee`/`User` association aliases. |
| `erb/server.ts` | Optionally import `./src/events/wms.listeners` if WMS uses async events. | **Risk:** Listener uncaught rejection or startup delay. **Mitigation:** Wrap all listeners with `.catch()` just like `accounting.listeners.ts`. |
| `erb/src/events/eventEmitter.ts` | Append `WMS_*` constants to `EVENTS` if needed. | **Risk:** Duplicate event string values. **Mitigation:** Prefix all values with `"wms."`. |
| `erb/src/service/accounting/accountCodes.ts` & `defaultChartOfAccounts.service.ts` | Add additive WMS GL root codes (`ACCOUNT_INVENTORY_*`) and an optional `ensureWmsGlAccounts()` helper. | **Risk:** Mutating `ACCOUNT_CODES` existing keys or `ensureSystemGlAccounts()` could affect payroll JEs. **Mitigation:** Keep existing keys untouched; isolate WMS GL seeding in a separate function. |
| `newerp/lib/permissions.ts` & `newerp/lib/menu.ts` | Append WMS `Permission` keys and a new `"wms"` `MenuGroupDef`. | **Risk:** Breaking `can()` or hiding existing menu groups. **Mitigation:** Append-only entries; never modify existing `PERMISSIONS` keys or `SELF_PROFILE_PERMISSIONS`. |
| `newerp/lib/services/index.ts` | Export new WMS services. | **Risk:** Export name clashes. **Mitigation:** Prefix with `wms` (e.g., `wmsWarehouseService`). |
| `newerp/messages/ar.json` & `newerp/messages/en.json` | Add `"wms"` namespace & `sidebar.groups.wms` / `sidebar.items.wms*` keys. | **Risk:** Key mismatch causing `next-intl` runtime errors. **Mitigation:** Always update both `ar.json` and `en.json` symmetrically. |

---

## 27. Preliminary WMS Development Phases

> **Planning Only:** Adapted strictly to what already exists in ERB (since no inventory, supplier, purchasing, sales, or invoicing modules exist today).

| Phase | Proposed Scope & Objective | Dependencies | Existing Files to Reuse / Inspect | Likely New Backend & Frontend Artifacts | Additive Changes & Risks | Acceptance Criteria |
|---|---|---|---|---|---|---|
| **1. WMS Architecture, GL Setup & Core Schema** | Define `wms_*` tables, additive migrations (avoiding empty CLI gap), RBAC keys, and WMS GL account codes (`Inventory`, `GRNI`, `COGS`, `Adjustment`, `Supplier AP`). | None | `db.connection.ts`, `relations.ts`, `accountCodes.ts`, `permissions.ts` | `erb/database/Models/wms_*.ts`, `erb/src/service/accounting/wmsGl.service.ts`, proper migration scripts | Register in `relations.ts`, `permissions.ts`, `messages/*.json`. Risk: `DB_SYNC=true` altering existing tables; test via isolated migration scripts. | Clean DDL migration runs idempotently; WMS GL accounts seed cleanly without touching existing GL accounts. |
| **2. Warehouses & Storage Locations / Bins** | Manage physical warehouses, zones/aisles/bins, and optional link to `Company`/`Department`/`Employee` manager. | Phase 1 | `Company`, `Department`, `Employee`, `DataTable`, `FormModal` | `erb/src/modules/wms_warehouses/*`, `newerp/app/[locale]/(main)/wms/warehouses/*` | Mount `/api/v1/wms/warehouses` in `bootstrap.ts`; add sidebar group in `menu.ts`. | CRUD + soft-delete + validation + `auditFromRequest` working end-to-end. |
| **3. Units of Measurement & Products / SKUs** | Implement UoM (with conversion factors) and Product/SKU master catalog (barcode/SKU, category, costing method, reorder level). *(Required because no product/UoM models exist.)* | Phase 1 | `ApiFeatures`, `createCrudService`, `SearchableSelect` | `erb/src/modules/wms_units/*`, `erb/src/modules/wms_products/*`, `newerp/.../wms/products/*`, `wms/units/*` | Mount routes; enforce unique SKU/barcode constraints. | Products & UoMs created, searched, filtered, and soft-deleted cleanly. |
| **4. Suppliers & Purchasing Receipts (Inbound)** | Manage Suppliers and Goods Receipt Notes (GRN) to receive stock into warehouses/bins. *(Scoping decision needed: full PO workflow vs direct GRN first.)* | Phases 2, 3 | `assertPeriodOpenForDate`, `PeriodFilter`, `AuditService` | `erb/src/modules/wms_suppliers/*`, `wms_receipts/*`, `newerp/.../wms/suppliers/*`, `wms/receipts/*` | High-risk integration: must keep suppliers separate from `users`/`employees`. | Confirmed GRN atomically updates stock balances & logs immutable movement. |
| **5. Stock Balances & Movement Ledger Engine** | Central transactional ledger (`wms_stock_movements` + `wms_stock_balances` with row-level `LOCK.UPDATE` / PG advisory locks) preventing negative stock unless configured. | Phases 2, 3 | `PostingLockService` (pattern), `sequelize.transaction` | `erb/src/services/wms/stockEngine.service.ts`, `wms_stock/*` | Concurrency risk on simultaneous stock deductions; enforce DB transactions + row locks. | Every stock change produces an immutable movement + accurate on-hand/reserved balance. |
| **6. Stock Issues, Inter-Warehouse Transfers, Adjustments & Returns** | Handle stock issues (to departments/cost centers or future sales), transfers between warehouses/bins, cycle-count adjustments, and purchase/issue returns. | Phases 4, 5 | `Department`, `Employee`, `ConfirmDialog`, `ApprovalBadge` | `erb/src/modules/wms_issues/*`, `wms_transfers/*`, `wms_adjustments/*`, `wms_returns/*` | Transfer/adjustment approvals should follow `ApprovalBadge` & `auditFromRequest` conventions. | Source/destination balances update atomically; reversals create compensating movements. |
| **7. Stock Valuation & GL Accounting Integration** | Compute inventory valuation (Weighted Average or FIFO) and post balanced JEs on GRN confirmation, Stock Issue (COGS), Adjustment, and Return via `AccountingPostingEngine`. | Phases 4, 5, 6 | `AccountingPostingEngine`, `ReversalEngineService`, `assertPeriodOpenForDate` | `erb/src/services/wms/wmsAccounting.service.ts` | **Highest risk:** Must pass active `transaction` to `AccountingPostingEngine.post(doc, tx)` and lock closed periods; never alter `payrollAccounting.service.ts`. | Every posted inventory doc creates an idempotent balanced JE (`POST-*`) and supports clean reversal. |
| **8. WMS Reports, Dashboard, Permissions & QA** | Stock valuation, low-stock alerts, movement history, aging reports, WMS dashboard widget/route, and end-to-end integration tests. | Phases 5, 6, 7 | `reports/*`, `Recharts`, `exportTableToExcel`, `RoleGuard` | `erb/src/modules/wms_reports/*`, `newerp/app/[locale]/(main)/wms/page.tsx`, `wms/reports/*`, `erb/database/scripts/test-wms-*.ts` | Ensure `Recharts` `ResponsiveContainer` sets `minWidth={0}` + `initialDimension` and uses light theme CSS. | Reports export to Excel cleanly; all `tsc --noEmit` & integration tests pass with zero regression on HR/Payroll. |

*(Note: Sales & Invoice integration from the candidate list is deferred/optional unless a Sales/AR module is also commissioned, as no Customers, Sales Orders, or Invoices currently exist in ERB.)*

---

## 28. Complete File Inventory

### 28.1 Backend Core, Middleware, Events, Services & Utils (`erb/`)
| File Path | Layer | Responsibility | Important Dependencies | Status |
|---|---|---|---|---|
| `erb/server.ts` | Backend Entry | Express app bootstrap, middleware, `/health`, DB init, cron start | `express`, `cors`, `hpp`, `helmet`, `express-xss-sanitizer`, `bootstrap`, `dataBase` | Active |
| `erb/src/modules/bootstrap.ts` | Backend Routing | Mounts all 32 `/api/v1/*` routers | All 32 module `.routes.ts` files | Active |
| `erb/src/types/express.d.ts` | Types | Augments `Express.Request` with `user` & `userRole` | `express` | Active |
| `erb/src/middleware/validation.ts` | Middleware | Joi schema validation over params/body/query | `joi`, `AppError` | Active |
| `erb/src/middleware/chickiItemFound.ts` | Middleware | Generic PK lookup enforcing `is_deleted: false` | `sequelize`, `AppError` | Active |
| `erb/src/middleware/globalErrorHandler.ts` | Middleware | Centralized Sequelize, JWT, 413 & `AppError` JSON error formatter | `express`, `AppError` | Active |
| `erb/src/middleware/biometricRateLimiter.ts` | Middleware | In-memory 6 req/min rate limiter for biometric endpoints | `AppError` | Active |
| `erb/src/events/eventEmitter.ts` | Events | Singleton `ERPEmitter` & 13 `EVENTS` constants | Node `events` | Active |
| `erb/src/events/accounting.listeners.ts` | Events | Listens to 9 loan/bonus/payroll events for GL posting/reversal | `erpEmitter`, `AccountingPostingEngine`, `payrollAccounting` | Active |
| `erb/src/events/notification.listeners.ts` | Events | Listens to 5 approval/payroll-paid events to send emails | `erpEmitter`, `sendEmail`, `emailTemplate` | Active |
| `erb/src/service/accounting/accountCodes.ts` | Service | GL root account code env mappings & category helper | `process.env` | Active |
| `erb/src/service/accounting/accountResolver.service.ts` | Service | Resolves/creates system & 3-tier employee GL accounts | `Account`, `Employee`, `Department`, `accountCodes` | Active |
| `erb/src/service/accounting/defaultChartOfAccounts.service.ts` | Service | Idempotent seeding of system & employee GL hierarchy | `Account`, `Employee`, `EmployeeContract`, `Department` | Active |
| `erb/src/service/accounting/payrollAccounting.service.ts` | Service | Accrual, company insurance, settlement & payment JEs for payroll | `journalEntryService`, `accountResolver`, `PayrollRun`, `PayrollDetail` | Active |
| `erb/src/service/audit/audit.service.ts` | Service | Non-throwing persistence to `audit_logs` | `AuditLog` | Active |
| `erb/src/service/audit/auditHelpers.ts` | Service | Actor/IP extraction & secret-redacted audit snapshots | `AuditService` | Active |
| `erb/src/service/email/sendEmail.ts` | Service | Gmail SMTP transport via Nodemailer | `nodemailer`, `emailTemplate` | Active |
| `erb/src/service/email/emailTemplate.ts` | Service | HTML email layout & AR/EN templates (`emailTampelet`) | None | Active |
| `erb/src/service/employeeUser.service.ts` | Service | Creates/resets portal `User` linked to `Employee` | `bcrypt`, `crypto`, `User` | Active |
| `erb/src/service/employeeMySummary.service.ts` | Service | Aggregates self-service monthly employee summary | All employee-related models | Active |
| `erb/src/service/leave/leaveContract.service.ts` | Service | Finds active contract or auto-provisions fallback contract for leaves | `EmployeeContract`, `Shift`, `InsuranceRate` | Active |
| `erb/src/services/posting/postingEngine.service.ts` | Service | Centralized double-entry posting & reversal orchestrator | `PostingLockService`, `PostingValidatorService`, `ReversalEngineService` | Active |
| `erb/src/services/posting/postingLock.service.ts` | Service | PG advisory lock per `(reference_type, reference_id)` | `sequelize` | Active |
| `erb/src/services/posting/postingValidator.service.ts` | Service | Enforces balance, posting accounts, open period & idempotency | `Account`, `AccountingPeriod`, `JournalEntry` | Active |
| `erb/src/services/posting/reversalEngine.service.ts` | Service | Cancels original JE & creates swapped-line reversal JE | `JournalEntry`, `JournalLine` | Active |
| `erb/src/services/posting/journalTemplate.service.ts` | Service | Template-based JE lookup engine | `JournalTemplate`, `JournalTemplateLine` | **Unused** |
| `erb/src/services/absence/config.ts` | Service | Reads `AUTO_ABSENCE_*` config | `dotenv` | Active |
| `erb/src/services/absence/absenceScheduler.job.ts` | Job | 60s interval job triggering daily auto-absence engine | `AbsenceDetectionEngine` | Active |
| `erb/src/services/absence/absenceDetectionEngine.service.ts` | Service | Batch auto-absence detection orchestrator | All absence services, `EmployeeContract`, `Shift` | Active |
| `erb/src/services/absence/absenceLock.service.ts` | Service | PG advisory lock for auto-absence job | `sequelize` | Active |
| `erb/src/services/absence/shiftValidation.service.ts` | Service | Holiday & `shift.work_days` evaluation | `Holiday` | Active |
| `erb/src/services/absence/attendanceValidation.service.ts` | Service | Batch lookup of attended employees on date | `Attendance` | Active |
| `erb/src/services/absence/leaveValidation.service.ts` | Service | Batch lookup of approved leave requests on date | `LeaveRequest` | Active |
| `erb/src/services/absence/permissionValidation.service.ts` | Service | Future permission/WFH check | None | **Stub** |
| `erb/src/services/absence/absenceCreation.service.ts` | Service | Transactional `AUTO` absence insertion | `EmployeeAbsence`, `AbsenceType` | Active |
| `erb/src/services/face/faceService.ts` | Integration | HTTP client to Python `face-service` (`/encode`, `/verify`) | `fetch`, `FormData`, `Blob` | Active |
| `erb/src/services/storage/storageService.ts` | Integration | Cloudinary & Local disk image storage driver | `cloudinary`, `fs`, `path` | Active |
| `erb/src/utils/*.ts` (11 files) | Utils | `AppError`, `ApiFeatures`, `responseFormatter`, `periodFilter`, `periodGuard`, `approvalGuard`, `ageUtils`, `listQueryHelpers`, `payrollSearchKeyword`, `geofence.utils`, `imageValidator.utils` | `sequelize`, `AccountingPeriod` | Active |

### 28.2 Backend Modules (`erb/src/modules/`)
32 routed modules (each containing `*.routes.ts`, `*.controller.ts`, `*.validation.ts`) + `attendance/attendanceTime.utils.ts`, `journal_entries/journalEntry.service.ts`, `payroll_details/payroll_details.services.ts`, `reports/reports.services.ts`, and internal `payroll_summary/{payroll_accumulator,payroll_reconciliation,payroll_source}.service.ts`. All 32 routed modules are active (`payroll_details.validation.ts` is commented out; `payroll_reconciliation.service.ts` is unwired).

### 28.3 Database (`erb/database/` & `erb/migrations/`)
- `erb/database/db.connection.ts`: Sequelize instance & startup DDL migration runner (Active).
- `erb/database/Models/*.ts` (35 files, 36 classes + `relations.ts`): Core schema & associations (34 active models; `JournalTemplate` & `JournalTemplateLine` unused).
- `erb/migrations/20260620123038-add-new-fields.js`: Empty Sequelize CLI migration template (Unused).
- `erb/database/scripts/` (23 files) & `erb/scripts/` (2 files): Seeding (`seed-all-data.ts`), schema migrations, GL/portal setup, and 4 integration test scripts.

### 28.4 Face Verification Microservice (`face-service/`)
- `face-service/main.py`: FastAPI `/health`, `/encode`, `/verify`, `evaluate_liveness_v2_stub` (Active V1; Liveness V2 is stub).
- `face-service/requirements.txt`, `Dockerfile`, `.env.example`: Service deps & containerization.

### 28.5 Frontend (`newerp/`)
- **Config & Routing:** `package.json`, `next.config.ts`, `proxy.ts`, `i18n.ts`, `i18n.routing.ts`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `ecosystem.config.cjs`, `app/globals.css`.
- **Auth & API Layer (`app/api/`, `lib/`):** `api/auth/{login,logout}/route.ts`, `lib/api.ts`, `lib/auth.ts`, `lib/authCookies.ts`, `lib/permissions.ts`, `lib/menu.ts`, `lib/store.ts`, `lib/toast.ts`, `lib/userRoles.ts`, `lib/rolePortfolio.ts`, `lib/credentialsExport.ts`, `lib/axios.ts` (**unused**), `lib/services/*` (35 files), `lib/validations/*` (28 files, `schemas.ts` **unused**), `lib/hooks/*` (6 files), `lib/utils/*` (7 files), `lib/attendance/attendanceLive.ts`, `lib/constants/*` (3 files), `lib/types/employeeMySummary.ts`.
- **Pages (`app/`):** 1 root redirect, 12 marketing pages, 5 auth pages, 60 `(main)` pages + 27 local `service.ts` wrappers, plus legacy `app/i18n/*`.
- **Components (`components/`):** 77 files across `shared/` (14), `ui/` (18, 5 unused), `sidebar/` (2), `attendance/` (3), `employee/` (1), `auth/` (2), `journal/` (1), `map/` (2), `payroll/` (2), `layout/` (2), `hero/` (3), `home/` (4), `about/` (2), `features/` (1), `solutions/` (1), `sections/` (15, 6 unused), and root (`AppInitializer`, `LanguageToggle`, `ThemeProvider`).
- **Localization (`messages/`, `public/locales/`):** `messages/{ar,en}.json` (active, 835 keys each), `public/locales/{ar,en}/common.json` (legacy).
- **Codemod Scripts (`newerp/scripts/`):** 11 `.mjs` one-off migration/cleanup scripts.

### 28.6 Infrastructure, Scripts & Documentation
- **Infrastructure (`scripts/`, `erb/`):** `scripts/{deploy-ec2-linux.sh,deploy-ec2-windows.ps1,DEPLOY.md,ecosystem.config.cjs,nginx-erb.conf,package-for-deploy.ps1}`, `erb/{Dockerfile,docker-compose.yml,README_DOCKER.md}`.
- **Root Documentation:** `README.md`, `PROJECT_DETAILS.md`, `PROJECT_OVERVIEW.md`, `PROJECT_DOCS.md`, `PROGRESS_REPORT.md`, `BIOMETRIC_ATTENDANCE_DOCS.md`, `LIVENESS_ARCHITECTURE.md`, `erb/PROJECT_DOCUMENTATION.md`, `erb/API_REFERENCE.md`, `erb/openapi.yaml`, `newerp/AGENTS.md`, `newerp/CLAUDE.md`, `newerp/README.md`.

---

## 29. Missing Information and Unverified Areas

1. **Live Production Infrastructure State:** Actual AWS EC2 / Neon PostgreSQL / Nginx / PM2 / Cloudinary production configurations outside repository files cannot be inspected from the repo.
2. **Runtime Execution of Test & Seed Scripts:** Because this task is strictly read-only, none of the 23 database scripts (`seed-all-data.ts`, `test-auto-absence.ts`, `test-posting-engine.ts`, `test-payroll-integration.ts`, `test-biometric-attendance.ts`) or `npm run lint` / production builds (`npm run build`) were executed during this audit.
3. **Cloudinary Hardcoded Fallbacks & `.env` Secrets:** Secret values in `.env` files and hardcoded fallback credentials in `storageService.ts` were intentionally redacted and not verified against external providers.
4. **Stray / Binary Artifacts:** `face-service-image.tar` (~401 MB), `newerp/next-build.tar.gz` (~631 MB), `erb/package-lock.json`, and `newerp/package-lock.json` were excluded from line-by-line reading as generated/binary/lock files; `newerp/$file` (5 bytes containing `$text`) is an unreferenced stray file.

---

## 30. Final Architectural Assessment

- **Overall Readiness for WMS Addition:** **High, with disciplined additive boundaries.** The codebase follows clean, predictable patterns across both backend (`erb/src/modules/*`) and frontend (`newerp/app/[locale]/(main)/*` + `lib/services/` + `components/shared/`), making it straightforward for another AI software architect to design and implement a modular WMS extension.
- **Strongest Existing Building Blocks to Reuse:**
  1. `AccountingPostingEngine` + `ReversalEngineService` + `AccountingPeriod` (`assertPeriodOpenForDate`) — production-grade double-entry posting with PostgreSQL advisory locks, idempotency, and closed-period enforcement.
  2. `AuditService` / `auditFromRequest` — ready-made JSONB diff audit trail.
  3. Frontend CRUD toolkit (`DataTable`, `FormModal`, `ListFilters`, `RoleGuard`, `PageHeader`, `createCrudService`, `useListPage`) — enables rapid, consistent WMS UI delivery without duplicating components.
- **Pre-WMS Recommendations (Non-Blocking Observations):**
  - Adopt formal versioned Sequelize migrations for all new `wms_*` tables rather than appending more raw SQL to `erb/database/db.connection.ts`.
  - Keep all WMS routes (`/api/v1/wms/*`), tables (`wms_*`), GL accounts, permissions, and frontend routes (`/(main)/wms/*`) strictly isolated and additive so existing HR, Biometric Attendance, Payroll, and GL Accounting workflows remain untouched.
  - Address security/operational debt in parallel when deploying WMS (remove hardcoded fallback credentials in `storageService.ts`, add HTTPS/443 + `face-service` to `scripts/`, and resolve `HR`/`ACCOUNTING` permission mismatches).
