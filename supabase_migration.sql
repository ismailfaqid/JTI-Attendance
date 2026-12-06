-- ============================================================================
-- JTI Attendance Management System - Supabase PostgreSQL Migration
-- Safe, idempotent migration:
--   - Uses CREATE TABLE IF NOT EXISTS (will not fail or overwrite existing data)
--   - Leaves existing tables (such as public.notes) untouched
--   - Enables Row Level Security (RLS) with explicit policies
-- ============================================================================

-- 1. Departments
CREATE TABLE IF NOT EXISTS public.departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_somali TEXT DEFAULT '',
  head TEXT DEFAULT '',
  admin_username TEXT NOT NULL UNIQUE,
  admin_password TEXT NOT NULL,
  icon TEXT DEFAULT '',
  theme_color TEXT DEFAULT '#0284c7',
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Classes
CREATE TABLE IF NOT EXISTS public.classes (
  id TEXT PRIMARY KEY,
  department_id TEXT NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  department_name TEXT DEFAULT '',
  name TEXT NOT NULL,
  students_count INTEGER NOT NULL DEFAULT 0,
  form_master TEXT DEFAULT 'None',
  room TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Teachers (Department Faculty & Login Credentials)
CREATE TABLE IF NOT EXISTS public.teachers (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL DEFAULT 'password123',
  department_id TEXT NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT DEFAULT 'Instructor',
  form_master_of TEXT DEFAULT 'None',
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Active',
  attendance_submitted_today INTEGER NOT NULL DEFAULT 0,
  last_active TEXT DEFAULT 'Just registered',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Students
CREATE TABLE IF NOT EXISTS public.students (
  id BIGINT PRIMARY KEY,
  department_id TEXT NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  name TEXT NOT NULL,
  emis TEXT NOT NULL UNIQUE,
  gender TEXT NOT NULL DEFAULT 'Male',
  guardian TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  attendance TEXT DEFAULT '100%',
  days INTEGER NOT NULL DEFAULT 1,
  absent INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Attendance Records (mirrors attendance.json keyed by `${dept}_${class}_${period}_${date}`)
CREATE TABLE IF NOT EXISTS public.attendance_records (
  record_key TEXT PRIMARY KEY,
  department_id TEXT NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL,
  period TEXT NOT NULL,
  attendance_date TEXT NOT NULL,
  teacher_name TEXT DEFAULT '',
  present_count INTEGER NOT NULL DEFAULT 0,
  absent_count INTEGER NOT NULL DEFAULT 0,
  late_count INTEGER NOT NULL DEFAULT 0,
  marks JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Attendance History (daily class summary)
CREATE TABLE IF NOT EXISTS public.attendance_history (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class_id TEXT NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  present INTEGER NOT NULL DEFAULT 0,
  absent INTEGER NOT NULL DEFAULT 0,
  sick INTEGER NOT NULL DEFAULT 0,
  late INTEGER NOT NULL DEFAULT 0,
  rate TEXT DEFAULT '100%',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Teacher Activity Log
CREATE TABLE IF NOT EXISTS public.teacher_activity (
  id TEXT PRIMARY KEY,
  teacher_id TEXT REFERENCES public.teachers(id) ON DELETE SET NULL,
  teacher_name TEXT NOT NULL,
  department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
  department_name TEXT DEFAULT '',
  action TEXT DEFAULT '',
  class_name TEXT DEFAULT '',
  period TEXT DEFAULT '',
  present INTEGER NOT NULL DEFAULT 0,
  absent INTEGER NOT NULL DEFAULT 0,
  sick INTEGER NOT NULL DEFAULT 0,
  late INTEGER NOT NULL DEFAULT 0,
  time TEXT DEFAULT '',
  activity_date TEXT DEFAULT '',
  status TEXT DEFAULT 'Completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Student Reports
CREATE TABLE IF NOT EXISTS public.student_reports (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT REFERENCES public.students(id) ON DELETE CASCADE,
  student_emis TEXT DEFAULT '',
  class_name TEXT DEFAULT '',
  date_range JSONB NOT NULL DEFAULT '{}'::jsonb,
  guardian JSONB NOT NULL DEFAULT '{}'::jsonb,
  attendance TEXT DEFAULT '100%',
  days_recorded INTEGER NOT NULL DEFAULT 0,
  present_days INTEGER NOT NULL DEFAULT 0,
  absent_days INTEGER NOT NULL DEFAULT 0,
  sick_days INTEGER NOT NULL DEFAULT 0,
  late_periods INTEGER NOT NULL DEFAULT 0,
  monthly JSONB NOT NULL DEFAULT '[]'::jsonb,
  day_by_day JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Student Follow-Ups
CREATE TABLE IF NOT EXISTS public.student_followups (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT REFERENCES public.students(id) ON DELETE CASCADE,
  student_emis TEXT DEFAULT '',
  followup_date TEXT DEFAULT '',
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Exam Results
CREATE TABLE IF NOT EXISTS public.exam_results (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id BIGINT REFERENCES public.students(id) ON DELETE CASCADE,
  student_emis TEXT DEFAULT '',
  class_name TEXT DEFAULT '',
  exam TEXT DEFAULT '',
  academic_year TEXT DEFAULT '',
  form_master TEXT DEFAULT '',
  subjects JSONB NOT NULL DEFAULT '{}'::jsonb,
  total NUMERIC NOT NULL DEFAULT 0,
  percentage NUMERIC,
  rank INTEGER,
  remarks TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Indexes for fast lookups
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_classes_dept ON public.classes(department_id);
CREATE INDEX IF NOT EXISTS idx_teachers_dept ON public.teachers(department_id);
CREATE INDEX IF NOT EXISTS idx_students_dept_class ON public.students(department_id, class_id);
CREATE INDEX IF NOT EXISTS idx_attendance_dept_date ON public.attendance_records(department_id, attendance_date);
CREATE INDEX IF NOT EXISTS idx_history_class ON public.attendance_history(class_id);
CREATE INDEX IF NOT EXISTS idx_activity_dept ON public.teacher_activity(department_id);
CREATE INDEX IF NOT EXISTS idx_reports_student ON public.student_reports(student_id);
CREATE INDEX IF NOT EXISTS idx_followups_student ON public.student_followups(student_id);
CREATE INDEX IF NOT EXISTS idx_exams_student ON public.exam_results(student_id);

-- ============================================================================
-- Row Level Security (RLS)
-- Note: Your Node.js API uses SUPABASE_SERVICE_ROLE_KEY, which bypasses RLS.
-- Enabling RLS + restricting public/anon access prevents direct unauthenticated
-- browser writes to your tables via the public anon key.
-- ============================================================================
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_results ENABLE ROW LEVEL SECURITY;

-- Service role & authenticated policies (created only if missing, no DROP statements)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT unnest(ARRAY[
      'departments',
      'classes',
      'teachers',
      'students',
      'attendance_records',
      'attendance_history',
      'teacher_activity',
      'student_reports',
      'student_followups',
      'exam_results'
    ])
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND policyname = 'service_role_all_' || tbl
    ) THEN
      EXECUTE format(
        'CREATE POLICY "service_role_all_%s" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true);',
        tbl, tbl
      );
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND policyname = 'authenticated_read_' || tbl
    ) THEN
      EXECUTE format(
        'CREATE POLICY "authenticated_read_%s" ON public.%I FOR SELECT TO authenticated USING (true);',
        tbl, tbl
      );
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- Schema & Table Privileges + PostgREST Schema Cache Reload
-- Ensures PostgREST exposes public tables to service_role and authenticated
-- without relaxing anon RLS protections.
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;

NOTIFY pgrst, 'reload schema';
