import { Sequelize, Options } from "sequelize";
import dotenv from "dotenv";
import { ensureWmsSchema } from "./wmsSchema";

dotenv.config();

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not defined. Add it to your .env file (see .env.example)."
    );
  }
  return url;
}

function buildSequelizeOptions(): Options {
  const options: Options = {
    dialect: "postgres",
    logging: process.env.DB_LOGGING === "true",
  };

  // Neon/cloud Postgres needs SSL; set DB_SSL=false for local Postgres without SSL
  if (process.env.DB_SSL !== "false") {
    options.dialectOptions = {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    };
  }

  return options;
}

export const sequelize = new Sequelize(getDatabaseUrl(), buildSequelizeOptions());

class DataBase {
  private static instance: DataBase;

  private constructor() {}

  static getInstance(): DataBase {
    if (!DataBase.instance) {
      DataBase.instance = new DataBase();
    }
    return DataBase.instance;
  }

  async connectionDB(): Promise<void> {
    try {
      console.log("🔄 [DB] Authenticating connection to PostgreSQL...");
      await sequelize.authenticate();
      console.log("✅ [DB] Connection has been established successfully.");

      console.log("🔄 [DB] Ensuring new columns exist on payroll_runs...");
      await sequelize.query(`
        DO $$ 
        BEGIN 
          BEGIN
            ALTER TABLE payroll_runs ADD COLUMN cutoff_day INTEGER DEFAULT 26;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE payroll_runs ADD COLUMN start_date DATE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE payroll_runs ADD COLUMN end_date DATE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_bonuses ADD COLUMN payment_method VARCHAR(20) DEFAULT 'payroll';
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            CREATE TABLE IF NOT EXISTS employee_deductions (
              id SERIAL PRIMARY KEY,
              employee_id INTEGER NOT NULL,
              reason TEXT NOT NULL,
              amount NUMERIC(10,2) NOT NULL,
              deduction_date DATE NOT NULL,
              is_deducted BOOLEAN DEFAULT FALSE,
              payment_month INTEGER,
              payment_year INTEGER,
              approval_status VARCHAR(20) DEFAULT 'pending',
              approved_by INTEGER,
              approved_at TIMESTAMP WITH TIME ZONE,
              rejection_reason TEXT,
              is_deleted BOOLEAN DEFAULT FALSE,
              "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
              "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
            );
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            ALTER TABLE employee_absences ADD COLUMN source VARCHAR(20) DEFAULT 'MANUAL';
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_absences ADD COLUMN created_by_system BOOLEAN DEFAULT FALSE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_absences ADD COLUMN execution_id VARCHAR(100);
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            CREATE UNIQUE INDEX IF NOT EXISTS idx_employee_absence_unique 
            ON employee_absences (employee_id, absence_date) 
            WHERE is_deleted = false;
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            CREATE INDEX IF NOT EXISTS idx_attendance_date_emp 
            ON attendance (work_date, employee_id);
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            CREATE INDEX IF NOT EXISTS idx_leave_req_dates_emp 
            ON leave_requests (start_date, end_date, employee_id, status);
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN posting_number VARCHAR(100);
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN document_type VARCHAR(50);
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE companies ADD COLUMN geofence_radius_meters INTEGER DEFAULT 500;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN fiscal_period_id INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN execution_id VARCHAR(100);
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN posted_by INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN posted_at TIMESTAMP WITH TIME ZONE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN currency VARCHAR(10) DEFAULT 'EGP';
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN exchange_rate NUMERIC(12,6) DEFAULT 1.0;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_lines ADD COLUMN branch_id INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_lines ADD COLUMN department_id INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_lines ADD COLUMN currency VARCHAR(10) DEFAULT 'EGP';
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_lines ADD COLUMN exchange_rate NUMERIC(12,6) DEFAULT 1.0;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_lines ADD COLUMN memo TEXT;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            CREATE UNIQUE INDEX IF NOT EXISTS idx_doc_posting_unique 
            ON journal_entries (reference_type, reference_id) 
            WHERE is_deleted = false AND status = 'posted' AND entry_type NOT LIKE '%reversal%';
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            CREATE TABLE IF NOT EXISTS companies (
              id SERIAL PRIMARY KEY,
              name VARCHAR(255) NOT NULL,
              address TEXT,
              latitude NUMERIC(10, 8),
              longitude NUMERIC(11, 8),
              phone VARCHAR(50),
              email VARCHAR(100),
              commercial_register VARCHAR(100),
              tax_number VARCHAR(100),
              website VARCHAR(255),
              notes TEXT,
              "isActive" BOOLEAN DEFAULT TRUE,
              is_deleted BOOLEAN DEFAULT FALSE,
              created_by INTEGER,
              "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
              "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            CREATE TABLE IF NOT EXISTS employee_biometrics (
              id SERIAL PRIMARY KEY,
              employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
              reference_photo_url TEXT,
              face_descriptor JSONB,
              face_model_version VARCHAR(50) DEFAULT 'facenet_v1',
              is_active BOOLEAN DEFAULT TRUE,
              "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
              "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN photo_url TEXT;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN latitude NUMERIC(10, 8);
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN longitude NUMERIC(11, 8);
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN location_verified BOOLEAN;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN face_verified BOOLEAN;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN face_distance NUMERIC(6, 4);
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN attendance_method VARCHAR(20) DEFAULT 'QR';
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            CREATE TABLE IF NOT EXISTS work_locations (
              id SERIAL PRIMARY KEY,
              company_id INTEGER,
              department_id INTEGER,
              name VARCHAR(255) NOT NULL,
              latitude NUMERIC(10, 8) NOT NULL,
              longitude NUMERIC(11, 8) NOT NULL,
              radius_meters INTEGER DEFAULT 500,
              is_active BOOLEAN DEFAULT TRUE,
              is_deleted BOOLEAN DEFAULT FALSE,
              "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
              "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            ALTER TABLE leave_requests ADD COLUMN hr_approved BOOLEAN DEFAULT FALSE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE leave_requests ADD COLUMN manager_approved BOOLEAN DEFAULT FALSE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE leave_requests ADD COLUMN hr_approved_by INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE leave_requests ADD COLUMN manager_approved_by INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_advances_loans ADD COLUMN hr_approved BOOLEAN DEFAULT FALSE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_advances_loans ADD COLUMN manager_approved BOOLEAN DEFAULT FALSE;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_advances_loans ADD COLUMN hr_approved_by INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_advances_loans ADD COLUMN manager_approved_by INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employees ADD COLUMN work_location_id INTEGER;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE users ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employees ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE payroll_runs ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE attendance ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_absences ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE leave_requests ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_contracts ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE journal_entries ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_advances_loans ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_bonuses ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_deductions ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE custody_transfers ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_documents ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_contacts ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE employee_experiences ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            ALTER TABLE payroll_details ADD COLUMN company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL;
          EXCEPTION WHEN duplicate_column THEN END;
          BEGIN
            CREATE INDEX IF NOT EXISTS idx_users_company_id ON users (company_id);
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            CREATE INDEX IF NOT EXISTS idx_employees_company_id ON employees (company_id);
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            CREATE INDEX IF NOT EXISTS idx_payroll_runs_company_id ON payroll_runs (company_id);
          EXCEPTION WHEN OTHERS THEN END;
          BEGIN
            CREATE UNIQUE INDEX IF NOT EXISTS idx_payroll_runs_period_company
            ON payroll_runs (month, year, COALESCE(company_id, 0))
            WHERE is_deleted = false;
          EXCEPTION WHEN OTHERS THEN END;

          -- Backfill existing unassigned records to the primary company (leaving SUPER-ADMIN users unscoped)
          DECLARE
            default_comp_id INTEGER;
          BEGIN
            SELECT id INTO default_comp_id FROM companies WHERE is_deleted = false ORDER BY id ASC LIMIT 1;
            IF default_comp_id IS NOT NULL THEN
              UPDATE users SET company_id = default_comp_id WHERE company_id IS NULL AND role <> 'SUPER-ADMIN';
              UPDATE employees SET company_id = default_comp_id WHERE company_id IS NULL;
              UPDATE payroll_runs SET company_id = default_comp_id WHERE company_id IS NULL;
              UPDATE attendance a SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE a.employee_id = e.id AND a.company_id IS NULL;
              UPDATE employee_absences ab SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE ab.employee_id = e.id AND ab.company_id IS NULL;
              UPDATE leave_requests lr SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE lr.employee_id = e.id AND lr.company_id IS NULL;
              UPDATE employee_contracts ec SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE ec.employee_id = e.id AND ec.company_id IS NULL;
              UPDATE journal_entries je SET company_id = COALESCE(pr.company_id, default_comp_id)
                FROM payroll_runs pr WHERE je.payroll_run_id = pr.id AND je.company_id IS NULL;
              UPDATE journal_entries SET company_id = default_comp_id WHERE company_id IS NULL;
              UPDATE employee_advances_loans eal SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE eal.employee_id = e.id AND eal.company_id IS NULL;
              UPDATE employee_bonuses eb SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE eb.employee_id = e.id AND eb.company_id IS NULL;
              UPDATE employee_deductions ed SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE ed.employee_id = e.id AND ed.company_id IS NULL;
              UPDATE custody_transfers ct SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE ct.to_employee_id = e.id AND ct.company_id IS NULL;
              UPDATE employee_documents doc SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE doc.employee_id = e.id AND doc.company_id IS NULL;
              UPDATE employee_contacts ec SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE ec.employee_id = e.id AND ec.company_id IS NULL;
              UPDATE employee_experiences ee SET company_id = COALESCE(e.company_id, default_comp_id)
                FROM employees e WHERE ee.employee_id = e.id AND ee.company_id IS NULL;
              UPDATE payroll_details pd SET company_id = COALESCE(pr.company_id, e.company_id, default_comp_id)
                FROM payroll_runs pr, employees e
                WHERE pd.payroll_run_id = pr.id AND pd.employee_id = e.id AND pd.company_id IS NULL;
            END IF;
          EXCEPTION WHEN OTHERS THEN END;

        END $$;

      `).catch((err: any) => {
        console.warn("⚠️ Column migration warning:", err?.message);
      });

      await ensureWmsSchema().catch((err: any) => {
        console.warn("⚠️ WMS schema migration warning:", err?.message);
      });

      const shouldSync = process.env.DB_SYNC === "true";
      if (shouldSync) {
        console.log("🔄 [DB] Syncing database models...");
        await sequelize.sync({ alter: true });
        console.log("✅ [DB] Database models synced successfully.");
      } else {
        console.log(
          "⏭️ [DB] Skipping model sync (set DB_SYNC=true in .env to enable)."
        );
      }
    } catch (error) {
      console.error("❌ [DB] Unable to connect to the database:", error);
      throw error;
    }
  }
}

export const dataBase = DataBase.getInstance();
