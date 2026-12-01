# HR & Payroll System (ERB)

Full-stack HR, attendance, payroll and accounting system for companies. Arabic and English, with role-based access and QR attendance.

*Live demo:* https://erb-hr-web.onrender.com

> The demo runs as two free Render services (web and API) that sleep when idle. The first visit after a quiet period can take about a minute while both wake up. After that it is fast.

## Features

- Employees, departments, shifts and contracts (allowances, leave balances, insurance settings)
- Attendance with QR scan: check-in and check-out, late hours, overtime, working hours
- Leave requests with approval, absences and absence types, official holidays
- Bonuses, loans and advances, custody, employee documents, experience, relatives
- Payroll: monthly summaries are updated on every attendance scan, then payroll runs and per-employee payroll details are generated
- Accounting: chart of accounts, journal entries created automatically from HR events, accounting periods that can be opened and locked
- Audit log and reports
- Email notifications and password reset
- Employee self-service portal (/my): attendance, leave requests, loans, profile
- PDF and Excel export
- Arabic and English UI

## Roles

SUPER-ADMIN, ADMIN, HR, ACCOUNTING, EMPLOYEE

## Tech Stack

| Layer | Tech |
|-------|------|
| Backend (erb/) | Node.js, TypeScript, Express 5, Sequelize 6, PostgreSQL, JWT, bcrypt, Joi, helmet, hpp, XSS sanitizer, Nodemailer |
| Frontend (newerp/) | Next.js 16 (App Router), React 19, Tailwind CSS 4, HeroUI, next-intl, react-hook-form + Zod, Zustand, Recharts, Axios |
| Extras | QR scan and QR cards, jsPDF, xlsx |
| Deploy | Docker, nginx, PM2, EC2 deploy scripts |

## Project Structure


erb/       Backend API (port 5000): src/modules/*, database/Models, database/scripts
newerp/    Next.js frontend (port 3000)
scripts/   Deployment scripts


More detail: PROJECT_OVERVIEW.md, erb/API_REFERENCE.md, erb/openapi.yaml.

## Getting Started

Requirements: Node.js 18+, PostgreSQL (local or a hosted one such as Neon).

bash
# Backend
cd erb
npm install
cp .env.example .env     # fill in DATABASE_URL and JWT_KEY
npm run dev              # http://localhost:5000

# Frontend (new terminal)
cd newerp
npm install
npm run dev              # http://localhost:3000


Load sample data from erb/:

bash
npm run seed
npm run setup:gl         # chart of accounts


### Point the frontend at your backend

The frontend proxies /api/v1 and /api/auth to the backend through rewrites in newerp/next.config.ts. Change the destination URLs there to your own backend address before running or deploying.

## Environment (backend)

| Variable | Description |
|----------|-------------|
| DATABASE_URL | PostgreSQL connection string (required) |
| JWT_KEY | JWT signing key (required) |
| PORT | API port (default 5000) |
| DB_SSL | false for local Postgres without SSL |
| DB_SYNC | Run sequelize.sync() on startup (off by default) |
| ACCOUNT_* | Root account codes for the chart of accounts |
| EMAIL_USER, EMAIL_PASS | Email for password reset |

Never commit a real .env or put real credentials in .env.example.

## Docker

erb/docker-compose.yml and erb/README_DOCKER.md cover the backend container.

## Author

Ahmed Mostafa - [GitHub](https://github.com/ahmedmostafaax)
