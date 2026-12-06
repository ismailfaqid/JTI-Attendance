-- ============================================================================
-- JTI Attendance Management System - Non-Destructive Remaining Data Seed
-- Tables: teacher_activity, attendance_history, student_reports,
--         student_followups, exam_results
-- Safe & idempotent: checks FKs and existing rows before inserting.
-- ============================================================================

CREATE TEMP TABLE _remaining_import_report (
  table_name TEXT,
  total_records INTEGER,
  imported_records INTEGER,
  skipped_records INTEGER
) ON COMMIT DROP;

DO $$
DECLARE
  v_total INTEGER;
  v_imported INTEGER;
  v_skipped INTEGER;
  v_rows INTEGER;
  v_student_id BIGINT;
  rec RECORD;
BEGIN
  -- 1. teacher_activity
  v_total := 0; v_imported := 0; v_skipped := 0;
  FOR rec IN SELECT * FROM (VALUES
    ('ACT-SEED-01', 'T01', 'Jibril Mohamed Sheikh', 'energy', 'Renewable Energy', 'Marked Attendance', 'Level 2', 'P3', 6, 0, 0, 0, '10 mins ago', '', 'Completed'),
    ('ACT-SEED-02', 'T02', 'Saed Abdi Mohamed', 'energy', 'Renewable Energy', 'Marked Attendance', 'Form 1', 'P2', 5, 1, 0, 0, '30 mins ago', '', 'Completed'),
    ('ACT-SEED-03', 'T03', 'Abdullahi Farax Guled', 'agri', 'Agriculture', 'Marked Attendance', 'Form 1', 'P1', 5, 0, 0, 0, '1 hour ago', '', 'Completed'),
    ('ACT-SEED-04', 'T04', 'Xawo Aden Shire', 'agri', 'Agriculture', 'Marked Attendance', 'Level 2', 'P2', 5, 0, 0, 0, '45 mins ago', '', 'Completed')
  ) AS t(id, teacher_id, teacher_name, department_id, department_name, action, class_name, period, present, absent, sick, late, time, activity_date, status)
  LOOP
    v_total := v_total + 1;
    INSERT INTO public.teacher_activity (id, teacher_id, teacher_name, department_id, department_name, action, class_name, period, present, absent, sick, late, time, activity_date, status)
    VALUES (
      rec.id,
      CASE WHEN EXISTS (SELECT 1 FROM public.teachers WHERE id = rec.teacher_id) THEN rec.teacher_id ELSE NULL END,
      rec.teacher_name,
      CASE WHEN EXISTS (SELECT 1 FROM public.departments WHERE id = rec.department_id) THEN rec.department_id ELSE NULL END,
      rec.department_name, rec.action, rec.class_name, rec.period, rec.present, rec.absent, rec.sick, rec.late, rec.time, rec.activity_date, rec.status
    )
    ON CONFLICT (id) DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    IF v_rows > 0 THEN v_imported := v_imported + 1; ELSE v_skipped := v_skipped + 1; END IF;
  END LOOP;
  INSERT INTO _remaining_import_report VALUES ('teacher_activity', v_total, v_imported, v_skipped);

  -- 2. attendance_history
  v_total := 0; v_imported := 0; v_skipped := 0;
  FOR rec IN SELECT * FROM (VALUES
    ('RE-F1', '18/11/2026', 5, 1, 0, 0, '83.3%'),
    ('RE-F1', '17/11/2026', 6, 0, 0, 0, '100%'),
    ('RE-L2', '18/11/2026', 6, 0, 0, 0, '100%'),
    ('RE-L2', '17/11/2026', 5, 1, 0, 0, '83.3%'),
    ('AG-F1', '18/11/2026', 5, 0, 0, 0, '100%'),
    ('AG-F1', '17/11/2026', 4, 1, 0, 0, '80%'),
    ('AG-L2', '18/11/2026', 5, 0, 0, 0, '100%'),
    ('AG-L2', '17/11/2026', 5, 0, 0, 0, '100%')
  ) AS t(class_id, date, present, absent, sick, late, rate)
  LOOP
    v_total := v_total + 1;
    IF NOT EXISTS (SELECT 1 FROM public.classes WHERE id = rec.class_id)
       OR EXISTS (SELECT 1 FROM public.attendance_history WHERE class_id = rec.class_id AND date = rec.date) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;
    INSERT INTO public.attendance_history (class_id, date, present, absent, sick, late, rate)
    VALUES (rec.class_id, rec.date, rec.present, rec.absent, rec.sick, rec.late, rec.rate);
    v_imported := v_imported + 1;
  END LOOP;
  INSERT INTO _remaining_import_report VALUES ('attendance_history', v_total, v_imported, v_skipped);

  -- 3. student_reports
  v_total := 0; v_imported := 0; v_skipped := 0;
  FOR rec IN SELECT * FROM (VALUES
    (101, 'jubaland-101', 'Form 1', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"ahmed mohamed","phone":"615482910"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (102, 'jubaland-102', 'Form 1', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"ahmed yacqub","phone":"618392014"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (103, 'jubaland-103', 'Form 1', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"abdiwali hassan","phone":"617204918"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (104, 'jubaland-104', 'Form 1', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"ali salah","phone":"615920184"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (105, 'jubaland-105', 'Form 1', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"maxamed sahal","phone":"618291047"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (106, 'jubaland-106', 'Form 1', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"maxamed shire","phone":"616201948"}'::jsonb, '85.7%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (201, 'jubaland-201', 'Level 2', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"maymuun cabdi","phone":"618027634"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (202, 'jubaland-202', 'Level 2', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"fadumo salah","phone":"615116781"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (203, 'jubaland-203', 'Level 2', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"makko mohamed","phone":"615939744"}'::jsonb, '71.4%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (204, 'jubaland-204', 'Level 2', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"siyaado axmed","phone":"618187732"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (205, 'jubaland-205', 'Level 2', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"xawo mohamed","phone":"619178360"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (206, 'jubaland-206', 'Level 2', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"khadijo abukar","phone":"615261942"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (211, 'jubaland-211', 'Level 3', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"axmed cismaan","phone":"615772819"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (212, 'jubaland-212', 'Level 3', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"cali maxamuud","phone":"618334412"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (213, 'jubaland-213', 'Level 3', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"cabdi warsame","phone":"619223311"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (214, 'jubaland-214', 'Level 3', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"maxamed cali","phone":"617889922"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (215, 'jubaland-215', 'Level 3', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"yasin nuur","phone":"616554433"}'::jsonb, '85.7%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (221, 'jubaland-221', 'Level 4', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"cabdullaahi xuseen","phone":"615667788"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (222, 'jubaland-222', 'Level 4', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"aadan warsame","phone":"618112233"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (223, 'jubaland-223', 'Level 4', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"cismaan faarax","phone":"617334455"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (224, 'jubaland-224', 'Level 4', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"saalax cabdi","phone":"619445566"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb),
    (424, 'jubaland-424', 'Form 1', '{"from":"2026-10-21","to":"2026-11-19"}'::jsonb, '{"name":"xuseen shire","phone":"619447700"}'::jsonb, '100%', 7, 7, 0, 0, 0, '[]'::jsonb, '[]'::jsonb)
  ) AS t(student_id, student_emis, class_name, date_range, guardian, attendance, days_recorded, present_days, absent_days, sick_days, late_periods, monthly, day_by_day)
  LOOP
    v_total := v_total + 1;
    SELECT id INTO v_student_id FROM public.students WHERE id = rec.student_id OR emis = rec.student_emis LIMIT 1;
    IF v_student_id IS NULL
       OR EXISTS (SELECT 1 FROM public.student_reports WHERE student_id = v_student_id AND class_name = rec.class_name AND date_range = rec.date_range) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;
    INSERT INTO public.student_reports (student_id, student_emis, class_name, date_range, guardian, attendance, days_recorded, present_days, absent_days, sick_days, late_periods, monthly, day_by_day)
    VALUES (v_student_id, rec.student_emis, rec.class_name, rec.date_range, rec.guardian, rec.attendance, rec.days_recorded, rec.present_days, rec.absent_days, rec.sick_days, rec.late_periods, rec.monthly, rec.day_by_day);
    v_imported := v_imported + 1;
  END LOOP;
  INSERT INTO _remaining_import_report VALUES ('student_reports', v_total, v_imported, v_skipped);

  -- 4. student_followups
  v_total := 0; v_imported := 0; v_skipped := 0;
  FOR rec IN SELECT * FROM (VALUES
    (101, 'jubaland-101', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (102, 'jubaland-102', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (103, 'jubaland-103', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (104, 'jubaland-104', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (105, 'jubaland-105', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (106, 'jubaland-106', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (201, 'jubaland-201', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (202, 'jubaland-202', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (203, 'jubaland-203', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (204, 'jubaland-204', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (205, 'jubaland-205', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (206, 'jubaland-206', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (211, 'jubaland-211', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (212, 'jubaland-212', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (213, 'jubaland-213', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (214, 'jubaland-214', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (215, 'jubaland-215', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (221, 'jubaland-221', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (222, 'jubaland-222', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (223, 'jubaland-223', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (224, 'jubaland-224', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', ''),
    (424, 'jubaland-424', '2026-11-19', 'Contact guardian for attendance issue', 'Pending', '')
  ) AS t(student_id, student_emis, followup_date, action, status, notes)
  LOOP
    v_total := v_total + 1;
    SELECT id INTO v_student_id FROM public.students WHERE id = rec.student_id OR emis = rec.student_emis LIMIT 1;
    IF v_student_id IS NULL
       OR EXISTS (SELECT 1 FROM public.student_followups WHERE student_id = v_student_id AND followup_date = rec.followup_date AND action = rec.action) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;
    INSERT INTO public.student_followups (student_id, student_emis, followup_date, action, status, notes)
    VALUES (v_student_id, rec.student_emis, rec.followup_date, rec.action, rec.status, rec.notes);
    v_imported := v_imported + 1;
  END LOOP;
  INSERT INTO _remaining_import_report VALUES ('student_followups', v_total, v_imported, v_skipped);

  -- 5. exam_results
  v_total := 0; v_imported := 0; v_skipped := 0;
  FOR rec IN SELECT * FROM (VALUES
    (101, 'jubaland-101', 'Form 1', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (102, 'jubaland-102', 'Form 1', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (103, 'jubaland-103', 'Form 1', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (104, 'jubaland-104', 'Form 1', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (105, 'jubaland-105', 'Form 1', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (106, 'jubaland-106', 'Form 1', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (201, 'jubaland-201', 'Level 2', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (202, 'jubaland-202', 'Level 2', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (203, 'jubaland-203', 'Level 2', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (204, 'jubaland-204', 'Level 2', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (205, 'jubaland-205', 'Level 2', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (206, 'jubaland-206', 'Level 2', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (211, 'jubaland-211', 'Level 3', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (212, 'jubaland-212', 'Level 3', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (213, 'jubaland-213', 'Level 3', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (214, 'jubaland-214', 'Level 3', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (215, 'jubaland-215', 'Level 3', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (221, 'jubaland-221', 'Level 4', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (222, 'jubaland-222', 'Level 4', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (223, 'jubaland-223', 'Level 4', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (224, 'jubaland-224', 'Level 4', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page'),
    (424, 'jubaland-424', 'Form 1', 'Midterm', '2026/2027', 'Jibril Mohamed Sheikh', '{"CARABI":null,"CILMIBULSHO":null,"ENGLISH":null,"SAYNIS":null,"SOOMALI":null,"TARBIYO":null,"XISAAB":null}'::jsonb, 0, NULL::numeric, NULL::integer, 'Result data as displayed in the class results page')
  ) AS t(student_id, student_emis, class_name, exam, academic_year, form_master, subjects, total, percentage, rank, remarks)
  LOOP
    v_total := v_total + 1;
    SELECT id INTO v_student_id FROM public.students WHERE id = rec.student_id OR emis = rec.student_emis LIMIT 1;
    IF v_student_id IS NULL
       OR EXISTS (SELECT 1 FROM public.exam_results WHERE student_id = v_student_id AND exam = rec.exam AND academic_year = rec.academic_year) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;
    INSERT INTO public.exam_results (student_id, student_emis, class_name, exam, academic_year, form_master, subjects, total, percentage, rank, remarks)
    VALUES (v_student_id, rec.student_emis, rec.class_name, rec.exam, rec.academic_year, rec.form_master, rec.subjects, rec.total, rec.percentage, rec.rank, rec.remarks);
    v_imported := v_imported + 1;
  END LOOP;
  INSERT INTO _remaining_import_report VALUES ('exam_results', v_total, v_imported, v_skipped);
END $$;

SELECT * FROM _remaining_import_report;