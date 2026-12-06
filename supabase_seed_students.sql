-- ============================================================================
-- JTI Attendance Management System - Non-Destructive Student Seed Script
-- Source: data/students.json (2 departments, 8 classes, 22 students)
-- Safe & idempotent: uses ON CONFLICT DO NOTHING, validates fields & FKs.
-- ============================================================================

-- Step 1: Ensure parent departments exist (required by FK students.department_id)
INSERT INTO public.departments (id, name, name_somali, head, admin_username, admin_password, icon, theme_color, description)
VALUES
  ('energy', 'Renewable Energy Department', 'Waaxda Tamarta La Cusboonaysiin Karo', 'Eng. Hassan Aden Shire', 'admin.energy', 'password123', '⚡', '#0284c7', 'Solar PV installations, Wind energy, Power grids & Electrical technology'),
  ('agri', 'Agriculture Department', 'Waaxda Beeraha & Tiknoolajiyada Beeraha', 'Dr. Maryan Abdi Warsame', 'admin.agri', 'password123', '🌱', '#16a34a', 'Modern irrigation, Agronomy, Soil science, Greenhouse farming & Agribusiness')
ON CONFLICT (id) DO NOTHING;

-- Step 2: Ensure parent classes exist (required by FK students.class_id)
INSERT INTO public.classes (id, department_id, department_name, name, students_count, form_master, room)
VALUES
  ('RE-F1', 'energy', 'Renewable Energy', 'Form 1', 6, 'Saed Abdi Mohamed', 'Energy Lab 1'),
  ('RE-L2', 'energy', 'Renewable Energy', 'Level 2', 6, 'Jibril Mohamed Sheikh', 'Workshop 2'),
  ('RE-L3', 'energy', 'Renewable Energy', 'Level 3', 5, 'None', 'Power Systems Lab'),
  ('RE-L4', 'energy', 'Renewable Energy', 'Level 4', 4, 'None', 'Turbine Tech Hub'),
  ('AG-F1', 'agri', 'Agriculture', 'Form 1', 1, 'Ali Gama', 'Agronomy Lab'),
  ('AG-L2', 'agri', 'Agriculture', 'Level 2', 0, 'Abdirizak madey', 'Demonstration Field'),
  ('AG-L3', 'agri', 'Agriculture', 'Level 3', 0, 'None', 'Greenhouse Complex'),
  ('AG-L4', 'agri', 'Agriculture', 'Level 4', 0, 'None', 'Irrigation & Soil Lab')
ON CONFLICT (id) DO NOTHING;

-- Step 3: Validate, check FKs, and import students non-destructively
CREATE TEMP TABLE _student_import_report (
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
      (101, 'energy', 'RE-F1', 'Form 1', 'aaliyo ahmed mohamed', 'jubaland-101', 'Female', 'ahmed mohamed', '615482910', '100%', 7, 0),
      (102, 'energy', 'RE-F1', 'Form 1', 'abdifatax ahmed yacqub', 'jubaland-102', 'Male', 'ahmed yacqub', '618392014', '100%', 7, 0),
      (103, 'energy', 'RE-F1', 'Form 1', 'amin abdiwali hassan', 'jubaland-103', 'Male', 'abdiwali hassan', '617204918', '100%', 7, 0),
      (104, 'energy', 'RE-F1', 'Form 1', 'amino ali salah', 'jubaland-104', 'Female', 'ali salah', '615920184', '100%', 7, 0),
      (105, 'energy', 'RE-F1', 'Form 1', 'fardowso maxamed sahal', 'jubaland-105', 'Female', 'maxamed sahal', '618291047', '100%', 7, 0),
      (106, 'energy', 'RE-F1', 'Form 1', 'guuleed maxamed shire', 'jubaland-106', 'Male', 'maxamed shire', '616201948', '85.7%', 7, 1),
      (201, 'energy', 'RE-L2', 'Level 2', 'abdiraxman mohamed cusman', 'jubaland-201', 'Male', 'maymuun cabdi', '618027634', '100%', 7, 0),
      (202, 'energy', 'RE-L2', 'Level 2', 'abdullahi abdi ismacil', 'jubaland-202', 'Male', 'fadumo salah', '615116781', '100%', 7, 0),
      (203, 'energy', 'RE-L2', 'Level 2', 'ahmed mohamed abdi', 'jubaland-203', 'Male', 'makko mohamed', '615939744', '71.4%', 7, 2),
      (204, 'energy', 'RE-L2', 'Level 2', 'anfac adan abdikarim', 'jubaland-204', 'Female', 'siyaado axmed', '618187732', '100%', 7, 0),
      (205, 'energy', 'RE-L2', 'Level 2', 'fadumo yahye hussein', 'jubaland-205', 'Female', 'xawo mohamed', '619178360', '100%', 7, 0),
      (206, 'energy', 'RE-L2', 'Level 2', 'ibrahim abdiqadir abdi', 'jubaland-206', 'Male', 'khadijo abukar', '615261942', '100%', 7, 0),
      (211, 'energy', 'RE-L3', 'Level 3', 'bilal axmed cismaan', 'jubaland-211', 'Male', 'axmed cismaan', '615772819', '100%', 7, 0),
      (212, 'energy', 'RE-L3', 'Level 3', 'deeqo cali maxamuud', 'jubaland-212', 'Female', 'cali maxamuud', '618334412', '100%', 7, 0),
      (213, 'energy', 'RE-L3', 'Level 3', 'xasan cabdi warsame', 'jubaland-213', 'Male', 'cabdi warsame', '619223311', '100%', 7, 0),
      (214, 'energy', 'RE-L3', 'Level 3', 'sumayo maxamed cali', 'jubaland-214', 'Female', 'maxamed cali', '617889922', '100%', 7, 0),
      (215, 'energy', 'RE-L3', 'Level 3', 'mukhtaar yasin nuur', 'jubaland-215', 'Male', 'yasin nuur', '616554433', '85.7%', 7, 1),
      (221, 'energy', 'RE-L4', 'Level 4', 'maxamed cabdullaahi xuseen', 'jubaland-221', 'Male', 'cabdullaahi xuseen', '615667788', '100%', 7, 0),
      (222, 'energy', 'RE-L4', 'Level 4', 'safiyo aadan warsame', 'jubaland-222', 'Female', 'aadan warsame', '618112233', '100%', 7, 0),
      (223, 'energy', 'RE-L4', 'Level 4', 'khadar cismaan faarax', 'jubaland-223', 'Male', 'cismaan faarax', '617334455', '100%', 7, 0),
      (224, 'energy', 'RE-L4', 'Level 4', 'najmo saalax cabdi', 'jubaland-224', 'Female', 'saalax cabdi', '619445566', '100%', 7, 0),
      (424, 'agri', 'AG-F1', 'Form 1', 'khadro  xuseen shire', 'jubaland-424', 'Female', 'xuseen shire', '619447700', '100%', 7, 0)
    ) AS t(id, department_id, class_id, class_name, name, emis, gender, guardian, phone, attendance, days, absent)
  LOOP
    v_total := v_total + 1;

    -- Validate required fields
    IF rec.id IS NULL OR rec.id <= 0
       OR coalesce(trim(rec.name), '') = ''
       OR coalesce(trim(rec.emis), '') = ''
       OR coalesce(trim(rec.department_id), '') = ''
       OR coalesce(trim(rec.class_id), '') = ''
       OR coalesce(trim(rec.class_name), '') = '' THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    -- Check foreign key relationships before importing
    IF NOT EXISTS (SELECT 1 FROM public.departments WHERE id = rec.department_id)
       OR NOT EXISTS (SELECT 1 FROM public.classes WHERE id = rec.class_id) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    -- Insert non-destructively (avoid duplicate id or emis)
    INSERT INTO public.students (id, department_id, class_id, class_name, name, emis, gender, guardian, phone, attendance, days, absent)
    VALUES (rec.id, rec.department_id, rec.class_id, rec.class_name, rec.name, rec.emis, rec.gender, rec.guardian, rec.phone, rec.attendance, rec.days, rec.absent)
    ON CONFLICT DO NOTHING;

    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN
      v_imported := v_imported + 1;
    ELSE
      v_skipped := v_skipped + 1;
    END IF;
  END LOOP;

  INSERT INTO _student_import_report (total_records, imported_records, skipped_records)
  VALUES (v_total, v_imported, v_skipped);
END $$;

SELECT * FROM _student_import_report;