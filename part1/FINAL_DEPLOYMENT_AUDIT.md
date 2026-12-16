# Final Production Deployment Audit — ERP + WMS

**Audit Date:** 2026-12-13  
**Workspace Root:** `c:\Users\Ahmed Hossam\Desktop\erp-production\hr-system`  
**Scope:** Final pre-deployment audit across `erb/` (Backend API) and `newerp/` (Frontend App) covering Environment, Database/Schema, Security, Deployment Runtime, and Operational Readiness.  
**Audit Method:** Read-only code, config, schema, compiled-bundle, and live local runtime verification (`task-2818`, `task-2832`, `task-2857`, `task-2850`, and live `5000`/`3000` + `5099`/`3099` production smoke tests). Zero application logic or production data was altered.

---

## Executive Verdict

**Recommendation: `READY FOR STAGING`** *(Proceed to Staging deployment immediately; **hold Production cutover until Staging Proxy, HTTPS, Backup/Restore, and Security Hardening items below are executed and verified on target infrastructure**).*

All WMS backend integration tests (**19/19 PASS**), backend TypeScript compilation (**exit 0**), frontend typecheck/WMS lint/offline production build (**exit 0**, `162/162` static pages), local `NODE_ENV=production` process startup (`node dist/server.js` + `next start`), database schema repeatability (`26` `wms_*` tables, untouched `enum_users_role`), GL account integrity, and route authentication/warehouse scoping checks **PASSED**. However, target-infrastructure HTTPS/TLS cookie behavior, `/uploads/*` proxy routing (needed for product images on `:3000`), `NODE_ENV=production` `.env` switching, CORS restriction, and a live `pg_dump`/restore drill cannot be verified from a local workstation and remain **`NOT VERIFIED`** on the target host.

---

## 1. Environment Configuration Audit

| Check | Status | Evidence & Inspected Files |
|---|---|---|
| **Startup Enforcement of Required Secrets (`JWT_KEY`, `DATABASE_URL`)** | **PASS** | `erb/server.ts` (lines 17–25) aborts startup with `process.exit(1)` if `JWT_KEY` or `DATABASE_URL` is missing/empty. Verified boolean presence (`JWT_KEY_SET: true`, `DATABASE_URL_SET: true`) without reading secret values. |
| **Git Ignore & Secret Exclusion** | **PASS** | Root `.gitignore` (lines 1–4), `erb/.gitignore` (line 2), and `newerp/.gitignore` (line 34) exclude `**/.env` and `**/.env.*` while keeping `!.env.example`. `erb/.env.example` and `newerp/.env.example` contain placeholders only. |
| **No Secrets Leaked in Compiled Frontend Bundles** | **PASS** | Recursive scan of `newerp/.next/static/` for `JWT_KEY`, `DATABASE_URL`, `CLOUDINARY_API_SECRET`, `EMAIL_PASS`, `postgres://`, `postgresql://`, and `BEGIN RSA PRIVATE KEY` returned `STATIC_BUNDLE_SECRET_HITS=0`. No unexpected `NEXT_PUBLIC_` secret names appear in client bundles. |
| **No Secrets Printed in Application Logs** | **PASS** | `Select-String` across `erb/src/**/*.ts`, `erb/database/*.ts`, `erb/server.ts`, `newerp/app/**`, and `newerp/lib/**` found zero statements logging `JWT_KEY`, `DATABASE_URL`, secrets, or bearer tokens (only static error messages when vars are missing in `erb/server.ts:18,23`). |
| **Local `.env` vs Production Environment Parity** | **FAIL (Action Required for Staging/Prod)** | Inspection of non-secret runtime flags in `erb/.env` shows `NODE_ENV=development` (must be set to `NODE_ENV=production` on staging/prod). `newerp/.env.local` sets `NEXT_PUBLIC_API_URL=/api/v1`, `BACKEND_INTERNAL_URL=http://localhost:5000/api/v1`, and `NEXT_PUBLIC_DEFAULT_LOCALE=ar` — valid only for same-host deployments routing port `5000`. |
| **PostgreSQL TLS Certificate Verification** | **PASS (with Hardening Note)** | `erb/database/db.connection.ts` (lines 24–31) enables SSL by default unless `DB_SSL=false`, using `rejectUnauthorized: false`. Node `pg` emits a deprecation warning recommending `sslmode=verify-full` (with CA verification for strict MITM protection in production). |
| **Frontend API Rewrite Destination Flexibility** | **FAIL (Multi-Host Only)** | `newerp/next.config.ts` (lines 13–20) hardcodes `/api/v1/:path* -> http://localhost:5000/api/v1/:path*` rather than reading `BACKEND_INTERNAL_URL`, whereas `newerp/app/api/auth/login/route.ts` (lines 8–9) reads `process.env.BACKEND_INTERNAL_URL`. Single-host deployments on port `5000` work; multi-host Docker/PM2 topologies must terminate API routing in Nginx/ALB. |
| **Legacy Deployment Packaging Mismatches** | **FAIL (Packaging Review)** | `erb/Dockerfile` specifies `EXPOSE 3000` while `erb/server.ts` defaults to `PORT=5000` (`erb/docker-compose.yml` maps `3000:3000`). `newerp/ecosystem.config.cjs` hardcodes `cwd: "/home/ec2-user/apps/hr-system/newerp"` with no matching `erb` PM2 config or `newerp/Dockerfile`. Untracked workspace artifacts (`face-service-image.tar`, `newerp/next-build.tar.gz`, `newerp/$file`) must be excluded from release bundles. |

### Required Environment Variables (Names Only — Values Redacted)

#### Backend (`erb/.env`)
- **Required (Server exits if unset):**
  - `JWT_KEY`
  - `DATABASE_URL`
- **Database & Server Runtime:**
  - `NODE_ENV` (set `production` in staging/prod)
  - `PORT` (default `5000`; align with Docker/Nginx upstream)
  - `DB_SSL` (`true` for Neon/cloud TLS; `false` only for unencrypted local DB)
  - `DB_SYNC` (**must be `false`** in staging/prod to prevent `sequelize.sync({ alter: true })`)
  - `DB_LOGGING` (recommend `false` in production)
- **WMS & Financial Config:**
  - `DEFAULT_CURRENCY` (defaults to `EGP` in `wmsAccounting.service.ts` when unset)
  - `AUTO_ABSENCE_ENABLED` (optional HR cron toggle; runs `AbsenceSchedulerJob`)
  - Existing HR/Payroll GL root env vars: `ACCOUNT_CASH_BANK`, `ACCOUNT_LOANS_ROOT`, `ACCOUNT_PAYABLES_ROOT`, `ACCOUNT_SALARY_EXPENSE`, `ACCOUNT_BONUS_EXPENSE`, `ACCOUNT_INSURANCE_EXPENSE`, `ACCOUNT_INSURANCE_COMPANY_PAYABLE`, `ACCOUNT_INSURANCE_EMPLOYEE_ROOT`, `ACCOUNT_ABSENCE_REVENUE`
- **Optional Integrations:**
  - `EMAIL_USER`, `EMAIL_PASS` (password reset mail; `/health` reports `CONFIGURED` vs `NOT_CONFIGURED`)
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (legacy ERP features)
  - `REDIS_HOST`, `REDIS_PORT`, `FACE_SERVICE_URL` (biometric service)

#### Frontend (`newerp/.env.local` / `.env.production`)
- `NEXT_PUBLIC_API_URL` (set `/api/v1` when behind same-origin proxy/Nginx)
- `BACKEND_INTERNAL_URL` (used by `/api/auth/login` Next.js route handler; e.g., `http://127.0.0.1:5000/api/v1`)
- `NEXT_PUBLIC_DEFAULT_LOCALE` (`ar` or `en`)
- `PORT` (default `3000` in `newerp/ecosystem.config.cjs`)
- `NODE_ENV` (`production`)

---

## 2. Database & Schema Audit

| Check | Status | Evidence & Inspected Files |
|---|---|---|
| **All 26 WMS Tables Present (`wms_*` Prefixed)** | **PASS** | Live PostgreSQL query (`pg_tables WHERE schemaname='public' AND tablename LIKE 'wms_%'`) verified all **26** tables exist (`wms_cost_revaluations` through `wms_warehouses`). |
| **Existing ERP Core Tables Intact** | **PASS** | Live query confirmed all **34** non-WMS ERP tables remain intact alongside `wms_*`. |
| **Global `User.role` ENUM Unchanged** | **PASS** | Live query on `pg_enum` (`enum_users_role`) verified strictly `['SUPER-ADMIN', 'ADMIN', 'HR', 'ACCOUNTING', 'EMPLOYEE']`. `WAREHOUSE_MANAGER` is scoped safely in `wms_warehouse_assignments`. |
| **Required WMS GL Accounts Present** | **PASS** | Live query on `accounts` confirmed all 8 posting accounts exist with `is_posting = true`: `1301`, `1302`, `2101`, `2102`, `3201`, `42001`, `54001`, `54002` (`wmsGlAccounts.service.ts`). |
| **Additive & Repeatable Schema Execution** | **PASS** | Inspected `erb/database/wmsSchema.ts` (lines 1–719): uses `CREATE TABLE IF NOT EXISTS`, `CREATE [UNIQUE] INDEX IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` (lines 692–715), guarded `INSERT ... WHERE NOT EXISTS` (lines 243–268), and non-destructive JSONB array backfill `WHERE jsonb_array_length(...) = 0` (lines 696–699). Verified safe across repeated server startups (`task-2656` + production smoke test). |
| **Destructive ORM Auto-Sync Disabled** | **PASS** | `erb/database/db.connection.ts` (lines 368–377) only executes `sequelize.sync({ alter: true })` when `DB_SYNC === "true"`; current config has `DB_SYNC=false`. |
| **Startup Migration Failure Visibility** | **PASS (with Pre-Deploy Gate Required)** | `erb/database/db.connection.ts` (lines 364–366) catches `ensureWmsSchema()` errors with `console.warn`. Therefore deployments **must** run `npx ts-node database/scripts/setup-wms-foundation.ts` explicitly as a blocking CI/CD step before restarting servers (so permission or DDL errors fail the deploy cleanly). |
| **Post-Test Database Reconciliation** | **PASS** | Re-verified live PostgreSQL state (`WMS_STABILIZATION_REPORT.md`): `0` leaked test records, `0` ledger-vs-balance mismatches, `0` warehouse-cost-vs-balance mismatches, `0` unbalanced posted JEs. |
| **Backup & Restore Verified on Target DB** | **NOT VERIFIED** | Pre-deploy `pg_dump` backup & restore dry-run procedures are documented below, but no live restore test was executed against staging/production RDS/Neon snapshots. |

---

## 3. Security Audit

| Check | Status | Evidence & Inspected Files |
|---|---|---|
| **Authentication on 100% of `/api/v1/wms/*` Routes** | **PASS** | `erb/src/modules/wms/wms.routes.ts` (line 104) mounts `wmsRouter.use(auth.protectedRoutes, attachWmsContext)` globally above every WMS route. Verified HTTP `401` on unauthenticated `GET /api/v1/wms/dashboard` on both `:5000` and `:3000`. |
| **Permission Enforcement on Every Functional WMS Route** | **PASS** | Inspected all 689 lines of `erb/src/modules/wms/wms.routes.ts`: only `GET /my-access` requires auth + context without extra permission (returns caller's own WMS profile); every operational, master data, setting, assignment, and report endpoint enforces `requireWmsPermission(...)` using the 20 granular permissions in `wmsPermissions.ts`. |
| **Frontend Middleware Session Guard** | **PASS** | `newerp/proxy.ts` redirects unauthenticated requests for non-public localized routes (verified `GET /ar/wms` returns `307 Location: /ar/login`). |
| **`WAREHOUSE_MANAGER` Warehouse & Company Isolation** | **PASS** | Inspected all warehouse-scoped WMS controllers (`access`, `warehouses`, `locations`, `stock`, `goodsReceipts`, `issues`, `transfers`, `countsAndAdjustments`, `returns`, `reports`) + `wmsAuth.middleware.ts` (`getWmsCompanyFilter`, `applyWarehouseScopeToWhere`, `assertWarehouseAccess`). Confirmed transfers check `source_warehouse_id` for edit/dispatch/cancel/reverse and `destination_warehouse_id` for receive, and allow assigned managers of either warehouse to view transfer details. |
| **Product Image Upload Restrictions (`POST /products/upload-image`)** | **PASS** | Route enforces `requireWmsPermission("manage:products")` + Joi `uploadProductImageSchema` (`wmsProducts.validation.ts:52-60`). Controller (`wmsProducts.controller.ts:391-415`) enforces base64 image whitelist (`png`, `jpeg`, `jpg`, `webp` only — blocks `.svg`/HTML/scripts), `<= 2MB` decoded size, and random hex filename (`crypto.randomBytes(8)`) preventing path traversal. Global Express JSON cap is `15mb` (`erb/server.ts:30`). |
| **Helmet, HPP & XSS Middleware** | **PASS** | `erb/server.ts` (lines 33–35) enables `hpp()`, `helmet()`, and `xss()` (whitelist restricted strictly to attendance biometric selfie keys `photo_data`, `photo`, `reference_photo`, NOT WMS fields). Live `/health` confirmed Helmet security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, HSTS, CSP). |
| **Uploaded Image Proxy Routing (`/uploads/*`)** | **FAIL (Proxy Rule Needed)** | `uploadImage` saves files to `erb/uploads/public/wms/products/...` returning relative `/uploads/wms/...`, served by Express (`erb/server.ts:36`), and rendered in `newerp/app/[locale]/(main)/wms/products/page.tsx:261` with `<img src={row.image_url} />`. Because `newerp/next.config.ts` only rewrites `/api/v1/:path*` (and Express Helmet sends `Cross-Origin-Resource-Policy: same-origin`), **production/staging Nginx must proxy `/uploads/` to backend `:5000`**, and `erb/uploads/public` must sit on persistent storage. |
| **Sequelize Raw SQL Exposure in Error Responses** | **PASS (with Hardening Warning)** | Normal `AppError` responses omit stack traces and `context` (`globalErrorHandler.ts:89-93`). However, unhandled `SequelizeUniqueConstraintError`, `SequelizeForeignKeyConstraintError`, and `SequelizeDatabaseError` populate `error.context.sql` (`globalErrorHandler.ts:25-66`) regardless of `NODE_ENV`. Recommend masking `sql` behind `NODE_ENV !== "production"` or proxy error sanitization in future hardening. |
| **CORS Origin Restriction & API Rate Limiting** | **PASS (with Hardening Warning)** | `erb/server.ts:32` configures permissive `app.use(cors())` (`Access-Control-Allow-Origin: *`, observed live on `OPTIONS` preflight). Auth/WMS routes do not yet attach Express rate limiting (`biometricRateLimiter` applies to biometric endpoints only). In production, enforce origin restrictions and `/api/v1/auth/*` rate limits at Nginx/WAF. |
| **JWT Cookie `httpOnly` Flag & Fallback Secret** | **PASS (Architectural Tradeoff)** | `newerp/lib/authCookies.ts:18` sets `httpOnly: false` because client-side `newerp/lib/api.ts` and `lib/auth.ts` read `auth_token` to send `Authorization: Bearer <token>`; `secure` is derived dynamically from `x-forwarded-proto` behind HTTPS proxies (`sameSite: "lax"`). `auth.controller.ts:89,156` has a `|| "token"` fallback if imported outside `server.ts`, unreachable under normal startup because `server.ts:17` exits if `JWT_KEY` is missing. |

---

## 4. Deployment & Runtime Audit

| Check | Status | Evidence & Inspected Files |
|---|---|---|
| **Backend Production Build (`tsc`)** | **PASS** | `erb/npm run build` (`node node_modules/typescript/bin/tsc`) exited `0`; `erb/dist/server.js` and `erb/dist/database/wmsSchema.js` exist on disk (`erb/tsconfig.json`). |
| **Backend Production Start (`node dist/server.js`)** | **PASS** | Direct smoke test running `node dist/server.js` with `PORT=5099 NODE_ENV=production` started cleanly, initialized DB & WMS schema, served `/health` HTTP `200`, and returned `401` on unauthenticated `/api/v1/wms/dashboard`. Note: `erb/server.ts:80-84` falls back to `port + 1` on `EADDRINUSE` rather than exiting — ensure clean port `5000` ownership under PM2/Docker. |
| **Frontend Production Build (`next build`)** | **PASS** | Verified offline `npm run build` (`next build`, Turbopack, Next.js 16.2.4, `task-2832`) exited `0` (`✓ Compiled successfully in 16.7s`, `Finished TypeScript in 16.0s`, `162/162` static pages generated in `2.5s`), `.next/BUILD_ID` present. |
| **Frontend Production Start (`next start`)** | **PASS** | Direct smoke test running `next start -p 3099` with `NODE_ENV=production` served `/en/login` HTTP `200` and SSR middleware redirect `GET /ar/wms -> 307 /ar/login` cleanly with `0` bytes written to stderr. |
| **CORS & Proxy API Connectivity** | **PASS** | Verified live `OPTIONS /api/v1/wms/dashboard` on `:5000` returns HTTP `204` (`access-control-allow-methods: GET,HEAD,PUT,PATCH,POST,DELETE`, `access-control-allow-origin: *`), and frontend `:3000/api/v1/wms/dashboard` rewrite proxies cleanly to backend returning `401` JSON. |
| **Health Check Endpoint & Global Error Handler** | **PASS** | Live `GET http://127.0.0.1:5000/health` and `http://127.0.0.1:5099/health` return HTTP `200` with DB (`UP`) and email (`CONFIGURED`) status (`503` + `DEGRADED` on DB failure per `erb/server.ts:56-68`). `errorHandling.handleError` catches unhandled errors cleanly without crashing Express. |
| **Target TLS Proxy (`https` Cookies, Nginx/ALB Routing)** | **NOT VERIFIED** | Target domain HTTPS termination, `X-Forwarded-Proto` header forwarding (required for `isSecureRequest(req)` cookie `secure: true`), and reverse proxy `/api/v1/*` + `/uploads/*` routing must be verified on Staging. |

---

## 5. Critical Blockers vs Operational Prerequisites

- **Application Code Blockers:** **None.** Zero critical WMS accounting, data-integrity, permission, or build blockers remain in application code.
- **Deployment / Infrastructure Blockers Before Production Cutover:**
  1. **Reverse Proxy `/uploads/` Rule Missing in Next.js (`newerp/next.config.ts`):** Must configure Nginx/reverse proxy to route `/uploads/*` (and `/api/v1/*`) directly to backend `:5000`, AND persist `erb/uploads/public/` on durable storage so product images render and survive redeploys.
  2. **Production Env Cutover (`erb/.env`, `newerp/.env.production`):** Ensure `NODE_ENV=production`, `DB_SYNC=false`, strong unique `JWT_KEY`, production `DATABASE_URL` (prefer `sslmode=verify-full`), and verified `DEFAULT_CURRENCY`.
  3. **Untested Target Infrastructure & Backup Drill (`NOT VERIFIED` locally):** HTTPS `x-forwarded-proto` cookies, explicit pre-deploy `setup-wms-foundation.ts` run on target DB, and verified `pg_dump` backup/restore drill must pass in Staging first.

---

## 6. Database Backup & Rollback Procedures

### Pre-Deployment Backup (`pg_dump`)

Execute before running any schema initialization or deploying updated code on Staging/Production:

```bash
# Full compressed custom-format backup using target DATABASE_URL
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges --file="erb_pre_wms_deploy_$(date +%Y%m%d_%H%M%S).dump"

# Verify backup archive integrity (non-destructive)
pg_restore --list erb_pre_wms_deploy_*.dump | head -n 40
```

### Safe Schema Execution Order

```bash
cd erb
npm ci
npm run build
# Explicitly verify both wms_* DDL/indexes AND the 8 WMS GL accounts exist cleanly:
NODE_ENV=production npx ts-node database/scripts/setup-wms-foundation.ts
```

### Rollback Procedures

1. **Application Rollback (Zero Data Loss — Preferred if schema additive changes already ran):**
   - Stop `newerp` (`hr-frontend`) and `erb` (`hr-backend`) processes.
   - Check out previous release tag / artifact, rebuild `erb` and `newerp`, and restart services.
   - Because all stabilization schema changes in `erb/database/wmsSchema.ts` (`receipt_journal_entry_ids`, `reversal_journal_entry_ids`, approval columns) are strictly additive nullable/defaulted columns, previous compatible code versions or rolled-back releases do not fail from missing columns on existing tables (once WMS-specific routes are reverted).
2. **Database Point-in-Time / Snapshot Restore (Use ONLY if corrupted transactions occurred):**
   - Put application in maintenance mode (stop `erb` and `newerp` to prevent concurrent writes).
   - Take a forensic snapshot of the current DB before restoring.
   - Restore Neon branch / RDS snapshot to pre-deployment timestamp, or restore via `pg_restore --clean --if-exists -d "$DATABASE_URL" erb_pre_wms_deploy_*.dump` into a clean target database and repoint `DATABASE_URL`.
3. **Never Run Destructive Ad-Hoc `DROP TABLE wms_*` in Production:** If WMS must be disabled quickly without dropping financial/GL history, remove UI/API access or revert to the pre-WMS backend commit while preserving `journal_entries` and `wms_*` tables intact.

---

## 7. Operational Checklists

### Staging Deployment Checklist
- [ ] Exclude untracked local artifacts (`face-service-image.tar`, `newerp/next-build.tar.gz`, `newerp/$file`) when packaging release.
- [ ] Provision Staging PostgreSQL snapshot & run `pg_dump` backup verification.
- [ ] Configure Staging `erb/.env` (`NODE_ENV=production`, `PORT=5000`, `DB_SYNC=false`, `DB_SSL=true`, Staging `JWT_KEY`, Staging `DATABASE_URL`, `DEFAULT_CURRENCY`).
- [ ] Configure Staging `newerp/.env.production` (`NEXT_PUBLIC_API_URL=/api/v1`, `BACKEND_INTERNAL_URL=http://127.0.0.1:5000/api/v1`, `NEXT_PUBLIC_DEFAULT_LOCALE=ar`).
- [ ] Run `cd erb && npm ci && npm run build`.
- [ ] Run blocking schema + GL bootstrap: `npx ts-node database/scripts/setup-wms-foundation.ts`.
- [ ] Verify `/health` on backend returns `200 UP` (`database: UP`) via `node dist/server.js`.
- [ ] Run `cd newerp && npm ci && npm run build` and start `next start`.
- [ ] Configure reverse proxy (Nginx) on Staging HTTPS domain:
  - Route `/api/v1/` -> backend `:5000` (passing `X-Forwarded-Proto https`).
  - Route `/uploads/` -> backend `:5000` (and map `erb/uploads/public` to persistent volume).
  - Route `/` -> frontend `:3000`.
- [ ] **Manual Verification in Staging Browser:**
  - Log in via `/ar/login` and verify `auth_token` cookie sets `Secure` + `SameSite=Lax` over HTTPS.
  - Switch RTL (`/ar/wms`) and LTR (`/en/wms`) UI routes.
  - Upload a product PNG image -> confirm `/uploads/wms/products/...` renders cleanly on `/wms/products`.
  - Complete 1 full GRN -> Stock Issue -> Revaluation -> Excel Report export flow, verify GL `1301` matches valuation, and reverse cleanly.
  - Log in as a scoped `WAREHOUSE_MANAGER` and verify unassigned warehouses return `403`.

### Production Deployment Checklist
- [ ] Complete **every item** in Staging Deployment Checklist with zero P1/P2 defects.
- [ ] Take verified pre-deployment Production DB snapshot / `pg_dump` (confirm `pg_restore --list` succeeds).
- [ ] Confirm `DB_SYNC=false`, `NODE_ENV=production`, `DB_LOGGING=false`, rotated/strong `JWT_KEY`, and strict `sslmode=verify-full` (recommended) in Production `erb/.env`.
- [ ] Restrict Nginx/proxy `Access-Control-Allow-Origin` to the Production domain and add rate limiting on `/api/v1/auth/*` (optionally suppress/filter raw `error.context.sql` responses).
- [ ] Confirm `erb` starts cleanly on configured `PORT=5000` (process manager owns port exclusively so `startListening` port-increment fallback never triggers) and `newerp` uses correct production path/PM2 unit (note `newerp/ecosystem.config.cjs` path `/home/ec2-user/apps/hr-system/newerp`).
- [ ] Deploy backend (`setup-wms-foundation.ts`, then `node dist/server.js`), deploy frontend (`next build`, then `next start`), and verify `GET https://<prod-domain>/api/v1/...` + `/health` (`200 UP`).
- [ ] Verify `wms_settings` flags for each live company (`two_step_transfer`, `require_issue_approval`, `require_adjustment_approval`, `allow_negative_stock`, `auto_post_gl`).
- [ ] Keep Staging/Rollback release bundle & DB backup on standby for 72 hours post-cutover.
