-- ============================================================================
-- JTI Attendance Management System - Non-Destructive Teacher Seed Script
-- Source: data/students.json (5 teachers)
-- Safe & idempotent:
--   - Uses ON CONFLICT DO NOTHING (preserves existing records)
--   - Validates required fields and foreign keys (departments)
--   - Stores salted scrypt password hashes (no plain-text passwords)
--   - Keeps teacher profile records in public.teachers separate from auth.users
-- ============================================================================

-- Step 1: Ensure parent departments exist (required by FK teachers.department_id)
INSERT INTO public.departments (id, name, name_somali, head, admin_username, admin_password, icon, theme_color, description)
VALUES
  ('energy', 'Renewable Energy Department', 'Waaxda Tamarta La Cusboonaysiin Karo', 'Eng. Hassan Aden Shire', 'admin.energy', 'scrypt$a9afa1478b1c10f9c523b24d1207de88$d94e47b25bbd0277802972bb9aed0df62ae2e25f3d05db8439b5fa32a6934bcc', '⚡', '#0284c7', 'Solar PV installations, Wind energy, Power grids & Electrical technology'),
  ('agri', 'Agriculture Department', 'Waaxda Beeraha & Tiknoolajiyada Beeraha', 'Dr. Maryan Abdi Warsame', 'admin.agri', 'scrypt$9d1709f4bdfb0fac77020b74b094ddb9$6276cc2ff4af7055e271d8fa344ed4a4ab19b30ef8778f8fb0a44e8d7c336cf9', '🌱', '#16a34a', 'Modern irrigation, Agronomy, Soil science, Greenhouse farming & Agribusiness')
ON CONFLICT (id) DO NOTHING;

-- Step 2: Validate, check FKs, and import teachers non-destructively
CREATE TEMP TABLE _teacher_import_report (
  total_records INTEGER,
  imported_records INTEGER,
  skipped_records INTEGER
) ON COMMIT DROP;

DO $$
DECLARE
  v_total INTEGER := 0;
  v_imported INTEGER := 0;
  v_skipped INTEGER := 0;
  v_rows INTEGER := 0;
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT * FROM (VALUES
      ('T01', 'jibril', 'scrypt$fb235db8a502afca8be46e2ae3f7c1bc$a26e93672190efa308a5a7fc4036eeb651f2ef37259e679ff1940da19f02f7fb', 'energy', 'Jibril Mohamed Sheikh', 'Electrical Systems & Solar', 'Level 2', '+252 61 545 0101', 'jibril@jubalandtech.edu.so', 'Active', 1, '10 minutes ago'),
      ('T02', 'saed', 'scrypt$7808273950fde84d8d4bac2ddc886c00$a84dc599a89cd800b0f62b18797d72554d54c3fa5f7a4839798c76387e4658c9', 'energy', 'Saed Abdi Mohamed', 'Solar PV Installation', 'Form 1', '+252 61 839 2011', 'saed.abdi@jubalandtech.edu.so', 'Active', 2, '30 minutes ago'),
      ('T03', 'ali', 'scrypt$0147827822b35ae28de4cc248cdd7bb7$eb8790a38fb5605f9b57047b9a037adfa6fe0961c66940e721b04a31c006f04a', 'agri', 'Ali Gama', 'soil science', 'Form 1', '+252 61 720 9182', 'abdullahi@jubalandtech.edu.so', 'Active', 1, '1 hour ago'),
      ('T04', 'abdirizak', 'scrypt$f00440d7a9f165abb165c869cc15acab$ed3b8138a7caedbefba2530941534070599fb252429d72ca9b36cf33aa394df4', 'agri', 'Abdirizak madey', 'Crop Production & Greenhouse', 'Level 2', '+252 61 930 1827', 'xawo.aden@jubalandtech.edu.so', 'Active', 2, '45 minutes ago'),
      ('T5233', 'ismail5', 'scrypt$2521b8e977cb747d90e0dd5a2d3bf180$8eb06d88fcd2da8d0678b8b5111f2fabe15b7820f0c4c869b145d1dca21cea2e', 'energy', 'ismail ali', 'Crop Production & Greenhouse', 'None', '+252 61 930 1827', 'xawo.aden@jubalandtech.edu.so', 'Active', 0, 'Just registered')
    ) AS t(id, username, password, department_id, name, subject, form_master_of, phone, email, status, attendance_submitted_today, last_active)
  LOOP
    v_total := v_total + 1;

    -- Validate required fields & ensure password is not plain text
    IF coalesce(trim(rec.id), '') = ''
       OR coalesce(trim(rec.username), '') = ''
       OR coalesce(trim(rec.name), '') = ''
       OR coalesce(trim(rec.department_id), '') = ''
       OR rec.password NOT LIKE 'scrypt$%$%' THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    -- Check foreign key relationship before importing
    IF NOT EXISTS (SELECT 1 FROM public.departments WHERE id = rec.department_id) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    -- Insert non-destructively (avoid duplicate id or username)
    INSERT INTO public.teachers (id, username, password, department_id, name, subject, form_master_of, phone, email, status, attendance_submitted_today, last_active)
    VALUES (rec.id, rec.username, rec.password, rec.department_id, rec.name, rec.subject, rec.form_master_of, rec.phone, rec.email, rec.status, rec.attendance_submitted_today, rec.last_active)
    ON CONFLICT DO NOTHING;

    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN
      v_imported := v_imported + 1;
    ELSE
      v_skipped := v_skipped + 1;
    END IF;
  END LOOP;

  INSERT INTO _teacher_import_report (total_records, imported_records, skipped_records)
  VALUES (v_total, v_imported, v_skipped);
END $$;

SELECT * FROM _teacher_import_report;