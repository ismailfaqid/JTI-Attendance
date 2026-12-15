// server.js - Pure Node.js Web & API Server (Supabase Postgres + Local JSON fallback)
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const BUNDLED_DATA_DIR = path.join(__dirname, 'data');
const TMP_DATA_DIR = path.join(os.tmpdir(), 'jubaland-attendance-data');
let activeDataDir = (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)
  ? TMP_DATA_DIR
  : BUNDLED_DATA_DIR;

function cleanEnvVal(val) {
  return String(val || '').trim().replace(/^["']|["']$/g, '').trim();
}

const SUPABASE_URL_CANDIDATES = [
  ['SUPABASE_URL', process.env.SUPABASE_URL],
  ['NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL],
  ['NEXT_PUBLIC_URL', /\.supabase\.co/i.test(cleanEnvVal(process.env.NEXT_PUBLIC_URL)) ? process.env.NEXT_PUBLIC_URL : '']
];
const matchedUrlEntry = SUPABASE_URL_CANDIDATES.find(([, v]) => cleanEnvVal(v));
const SUPABASE_URL_SOURCE = matchedUrlEntry ? matchedUrlEntry[0] : 'none';
const SUPABASE_URL = (matchedUrlEntry ? cleanEnvVal(matchedUrlEntry[1]) : '').replace(/\/+$/, '');

const SUPABASE_KEY_CANDIDATES = [
  ['SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY],
  ['SUPABASE_SECRET_KEY', process.env.SUPABASE_SECRET_KEY],
  ['NEXT_PUBLIC_SERVICE_ROLE_KEY', process.env.NEXT_PUBLIC_SERVICE_ROLE_KEY],
  ['SUPABASE_KEY', process.env.SUPABASE_KEY],
  ['SUPABASE_ANON_KEY', process.env.SUPABASE_ANON_KEY],
  ['NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY],
  ['NEXT_PUBLIC_ANON_KEY', process.env.NEXT_PUBLIC_ANON_KEY]
];
const matchedKeyEntry = SUPABASE_KEY_CANDIDATES.find(([, v]) => cleanEnvVal(v));
const SUPABASE_KEY_SOURCE = matchedKeyEntry ? matchedKeyEntry[0] : 'none';
const SUPABASE_KEY = matchedKeyEntry ? cleanEnvVal(matchedKeyEntry[1]) : '';

function isJwtApiKey(key) {
  return Boolean(key) && !key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_') && key.split('.').length === 3;
}

function getSupabaseHost() {
  if (!SUPABASE_URL) return '';
  try { return new URL(SUPABASE_URL).host; } catch (e) { return SUPABASE_URL; }
}

const DATA_FILE = path.join(BUNDLED_DATA_DIR, 'students.json');
const ATTENDANCE_FILE = path.join(BUNDLED_DATA_DIR, 'attendance.json');
const REPORTS_FILE = path.join(BUNDLED_DATA_DIR, 'reports.json');
const FOLLOWUP_FILE = path.join(BUNDLED_DATA_DIR, 'followup.json');
const EXAMS_FILE = path.join(BUNDLED_DATA_DIR, 'exam_results.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ico': 'image/x-icon'
};

function hasSupabase() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plain || 'password123'), salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plain, stored) {
  const candidate = String(plain || '');
  const saved = String(stored || '');
  if (!saved) return false;
  if (saved.startsWith('scrypt$')) {
    const parts = saved.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    try {
      const derived = crypto.scryptSync(candidate, salt, 32);
      const expected = Buffer.from(expectedHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch (e) {
      return false;
    }
  }
  return candidate === saved;
}

function resolveDataPath(filePath) {
  const fileName = path.basename(filePath);
  const targetPath = path.join(activeDataDir, fileName);

  if (activeDataDir !== BUNDLED_DATA_DIR && !fs.existsSync(targetPath)) {
    fs.mkdirSync(activeDataDir, { recursive: true });
    const bundledPath = path.join(BUNDLED_DATA_DIR, fileName);
    if (fs.existsSync(bundledPath)) {
      fs.copyFileSync(bundledPath, targetPath);
    }
  }
  return targetPath;
}

function readJsonFile(filePath, fallback = {}) {
  try {
    const resolved = resolveDataPath(filePath);
    if (!fs.existsSync(resolved)) return fallback;
    return JSON.parse(fs.readFileSync(resolved, 'utf-8'));
  } catch (err) {
    return fallback;
  }
}

function writeJsonFile(filePath, data) {
  const payload = JSON.stringify(data, null, 2);
  try {
    const resolved = resolveDataPath(filePath);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, payload, 'utf-8');
  } catch (err) {
    if ((err.code === 'EROFS' || err.code === 'EACCES' || err.code === 'EPERM') && activeDataDir !== TMP_DATA_DIR) {
      activeDataDir = TMP_DATA_DIR;
      const fallbackPath = resolveDataPath(filePath);
      fs.mkdirSync(path.dirname(fallbackPath), { recursive: true });
      fs.writeFileSync(fallbackPath, payload, 'utf-8');
      return;
    }
    throw err;
  }
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    if (req.readableEnded && req.body !== undefined) {
      if (typeof req.body === 'string') {
        try { return resolve(req.body ? JSON.parse(req.body) : {}); } catch (e) { return reject(e); }
      }
      if (Buffer.isBuffer(req.body)) {
        try { return resolve(JSON.parse(req.body.toString('utf-8') || '{}')); } catch (e) { return reject(e); }
      }
      if (typeof req.body === 'object' && req.body !== null) {
        return resolve(req.body);
      }
    }
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

// ============================================================================
// Supabase PostgREST Helpers
// ============================================================================
function buildSupabaseHeaders({ method = 'GET', prefer = '' } = {}) {
  const headers = {
    'apikey': SUPABASE_KEY,
    'Content-Type': 'application/json'
  };
  // New sb_secret_ / sb_publishable_ keys are not JWTs; sending them in
  // Authorization: Bearer causes Supabase's gateway to return 401 Invalid API key.
  if (isJwtApiKey(SUPABASE_KEY)) {
    headers['Authorization'] = `Bearer ${SUPABASE_KEY}`;
  }
  const upperMethod = String(method || 'GET').toUpperCase();
  if (upperMethod === 'GET' || upperMethod === 'HEAD') {
    headers['Accept-Profile'] = 'public';
  } else {
    headers['Content-Profile'] = 'public';
  }
  if (prefer) headers['Prefer'] = prefer;
  return headers;
}

async function pgRequest(table, { method = 'GET', query = '', body = undefined, prefer = '' } = {}) {
  const host = getSupabaseHost();
  if (!/^https?:\/\//i.test(SUPABASE_URL)) {
    throw new Error(
      `Invalid ${SUPABASE_URL_SOURCE}="${host || '(empty)'}" — must be your Supabase HTTPS Project URL (https://<project-ref>.supabase.co), not a postgres:// string or bare domain`
    );
  }
  if (/^db\.[^.]+\.supabase\.co$/i.test(host)) {
    throw new Error(
      `Invalid ${SUPABASE_URL_SOURCE} host "${host}" — use the API URL "https://${host.slice(3)}" instead of the direct DB host "db.*"`
    );
  }

  const urlStr = `${SUPABASE_URL}/rest/v1/${table}${query ? '?' + query : ''}`;
  const headers = buildSupabaseHeaders({ method, prefer });

  let res;
  try {
    res = await fetch(urlStr, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    const causeCode = err && err.cause && (err.cause.code || err.cause.errno) ? String(err.cause.code || err.cause.errno) : '';
    const causeMsg = err && err.cause && err.cause.message ? err.cause.message : '';
    const detail = [causeCode, causeMsg].filter(Boolean).join(': ') || (err && err.message) || 'network error';
    throw new Error(
      `Supabase network error calling ${method} ${table} [host=${host}, urlSource=${SUPABASE_URL_SOURCE}, keySource=${SUPABASE_KEY_SOURCE}]: ${detail}`
    );
  }

  const text = await res.text();
  if (!res.ok) {
    const hint = res.status === 404 && text.includes('PGRST205')
      ? ` [host=${host}, keySource=${SUPABASE_KEY_SOURCE}; verify SUPABASE_URL matches the project where supabase_migration.sql ran and public schema is exposed with GRANTs]`
      : res.status === 401
        ? ` [host=${host}, keySource=${SUPABASE_KEY_SOURCE}; verify SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY]`
        : '';
    throw new Error(`Supabase Postgres ${method} ${table} failed (${res.status}): ${text}${hint}`);
  }
  return text ? JSON.parse(text) : null;
}

function mapStudentRow(s, reports = [], followUps = [], examResults = []) {
  return {
    id: Number(s.id),
    departmentId: s.department_id,
    name: s.name,
    emis: s.emis,
    gender: s.gender || 'Male',
    guardian: s.guardian || '',
    phone: s.phone || '',
    class: s.class_name,
    attendance: s.attendance || '100%',
    days: Number(s.days ?? 1),
    absent: Number(s.absent ?? 0),
    reports,
    followUps,
    examResults
  };
}

function mapTeacherRow(t) {
  return {
    id: t.id,
    username: t.username,
    password: t.password && String(t.password).startsWith('scrypt$') ? '' : (t.password || ''),
    departmentId: t.department_id,
    name: t.name,
    subject: t.subject || 'Instructor',
    formMasterOf: t.form_master_of || 'None',
    phone: t.phone || '',
    email: t.email || '',
    status: t.status || 'Active',
    attendanceSubmittedToday: Number(t.attendance_submitted_today ?? 0),
    lastActive: t.last_active || 'Just registered'
  };
}

function mapFollowUpRow(f) {
  const rawNotes = String(f.notes || '');
  let contactMethod = '';
  let contactPerson = '';
  let teacher = '';
  const remainingParts = [];

  for (const part of rawNotes.split(' · ')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('Method: ')) contactMethod = trimmed.slice(8).trim();
    else if (trimmed.startsWith('Contact: ')) contactPerson = trimmed.slice(9).trim();
    else if (trimmed.startsWith('By: ')) teacher = trimmed.slice(4).trim();
    else remainingParts.push(trimmed);
  }

  const status = f.status || 'Pending';
  return {
    id: f.id,
    date: f.followup_date || '',
    action: f.action || '',
    outcome: f.action || '',
    status,
    resolved: status.toLowerCase() === 'resolved',
    contactMethod: contactMethod || 'Phone Call',
    contactPerson,
    teacher,
    notes: remainingParts.join(' · ')
  };
}

async function fetchAllSchoolDataFromPg() {
  const [
    deptRows,
    classRows,
    teacherRows,
    studentRows,
    activityRows,
    historyRows,
    reportRows,
    followUpRows,
    examRows,
    attendanceRows
  ] = await Promise.all([
    pgRequest('departments', { query: 'select=*&order=id.asc' }),
    pgRequest('classes', { query: 'select=*&order=id.asc' }),
    pgRequest('teachers', { query: 'select=*&order=id.asc' }),
    pgRequest('students', { query: 'select=*&order=id.asc' }),
    pgRequest('teacher_activity', { query: 'select=*&order=created_at.desc&limit=100' }),
    pgRequest('attendance_history', { query: 'select=*&order=id.asc' }),
    pgRequest('student_reports', { query: 'select=*&order=id.asc' }),
    pgRequest('student_followups', { query: 'select=*&order=id.asc' }),
    pgRequest('exam_results', { query: 'select=*&order=id.asc' }),
    pgRequest('attendance_records', { query: 'select=record_key,marks' })
  ]);

  const departments = (deptRows || []).map(dep => ({
    id: dep.id,
    name: dep.name,
    nameSomali: dep.name_somali || '',
    head: dep.head || '',
    adminUsername: dep.admin_username,
    adminPassword: dep.admin_password && String(dep.admin_password).startsWith('scrypt$') ? '' : (dep.admin_password || ''),
    icon: dep.icon || '',
    themeColor: dep.theme_color || '#0284c7',
    description: dep.description || ''
  }));

  const classes = (classRows || []).map(c => ({
    id: c.id,
    departmentId: c.department_id,
    departmentName: c.department_name || '',
    name: c.name,
    studentsCount: Number(c.students_count ?? 0),
    formMaster: c.form_master || 'None',
    room: c.room || ''
  }));

  const teachers = (teacherRows || []).map(mapTeacherRow);

  const reportsByStu = new Map();
  for (const r of reportRows || []) {
    const key = String(r.student_id || r.student_emis);
    if (!reportsByStu.has(key)) reportsByStu.set(key, []);
    reportsByStu.get(key).push({
      id: r.id,
      studentId: r.student_emis || r.student_id,
      class: r.class_name,
      dateRange: r.date_range || {},
      guardian: r.guardian || {},
      attendance: r.attendance || '100%',
      daysRecorded: r.days_recorded ?? 0,
      presentDays: r.present_days ?? 0,
      absentDays: r.absent_days ?? 0,
      sickDays: r.sick_days ?? 0,
      latePeriods: r.late_periods ?? 0,
      monthly: r.monthly || [],
      dayByDay: r.day_by_day || []
    });
  }

  const followUpsByStu = new Map();
  for (const f of followUpRows || []) {
    const key = String(f.student_id || f.student_emis);
    if (!followUpsByStu.has(key)) followUpsByStu.set(key, []);
    followUpsByStu.get(key).push(mapFollowUpRow(f));
  }

  const examsByStu = new Map();
  for (const ex of examRows || []) {
    const key = String(ex.student_id || ex.student_emis);
    if (!examsByStu.has(key)) examsByStu.set(key, []);
    examsByStu.get(key).push({
      id: ex.id,
      studentId: ex.student_emis || ex.student_id,
      class: ex.class_name || '',
      exam: ex.exam || '',
      year: ex.academic_year || '',
      formMaster: ex.form_master || '',
      subjects: ex.subjects || {},
      total: ex.total ?? 0,
      percentage: ex.percentage,
      rank: ex.rank,
      remarks: ex.remarks || ''
    });
  }

  const students = {};
  for (const c of classes) {
    students[c.id] = [];
  }
  for (const s of studentRows || []) {
    const matchedClass = classes.find(
      c => c.id === s.class_id ||
        (c.departmentId === s.department_id &&
          c.name.toLowerCase() === String(s.class_name || s.class_id || '').toLowerCase())
    );
    const bucketId = matchedClass ? matchedClass.id : s.class_id;
    if (!students[bucketId]) students[bucketId] = [];
    const stuKey = String(s.id);
    const emisKey = s.emis ? String(s.emis) : '';
    const stuReports = reportsByStu.get(stuKey) || (emisKey ? reportsByStu.get(emisKey) : null) || [];
    const stuFollowUps = followUpsByStu.get(stuKey) || (emisKey ? followUpsByStu.get(emisKey) : null) || [];
    const stuExams = examsByStu.get(stuKey) || (emisKey ? examsByStu.get(emisKey) : null) || [];
    const mapped = mapStudentRow(s, stuReports, stuFollowUps, stuExams);
    if (matchedClass) mapped.class = matchedClass.name;
    students[bucketId].push(mapped);
  }

  // Ensure class counts and formMaster assignments reflect actual records
  for (const c of classes) {
    c.studentsCount = (students[c.id] || []).length;
    if (!c.formMaster || c.formMaster === 'None' || c.formMaster === 'Pending Assignment') {
      const assignedTeacher = teachers.find(
        t => t.departmentId === c.departmentId &&
          String(t.formMasterOf || '').toLowerCase() === c.name.toLowerCase()
      );
      if (assignedTeacher) c.formMaster = assignedTeacher.name;
    }
  }

  const teacherActivity = (activityRows || []).map(a => ({
    id: a.id,
    teacherName: a.teacher_name,
    teacher: a.teacher_name,
    teacherId: a.teacher_id || '',
    departmentId: a.department_id || '',
    departmentName: a.department_name || '',
    action: a.action || 'Marked Attendance',
    class: a.class_name || '',
    period: a.period || '',
    present: Number(a.present ?? 0),
    absent: Number(a.absent ?? 0),
    sick: Number(a.sick ?? 0),
    late: Number(a.late ?? 0),
    time: a.time || '',
    date: a.activity_date || '',
    status: a.status || 'Completed'
  }));

  const history = {};
  for (const h of historyRows || []) {
    if (!history[h.class_id]) history[h.class_id] = [];
    history[h.class_id].push({
      date: h.date,
      present: Number(h.present ?? 0),
      absent: Number(h.absent ?? 0),
      sick: Number(h.sick ?? 0),
      late: Number(h.late ?? 0),
      rate: h.rate || '100%'
    });
  }

  const attendanceRecords = {};
  for (const ar of attendanceRows || []) {
    if (ar.record_key) {
      attendanceRecords[ar.record_key] = ar.marks || {};
    }
  }

  return { departments, classes, teachers, students, teacherActivity, history, attendanceRecords };
}

async function resolveStudentInPg(studentIdOrEmis) {
  const raw = String(studentIdOrEmis || '').trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) {
    const byId = await pgRequest('students', { query: `id=eq.${encodeURIComponent(raw)}&limit=1` });
    if (byId && byId[0]) return byId[0];
  }
  const byEmis = await pgRequest('students', { query: `emis=eq.${encodeURIComponent(raw)}&limit=1` });
  return (byEmis && byEmis[0]) || null;
}

async function syncClassStudentCountPg(classId) {
  if (!classId) return;
  const rows = await pgRequest('students', { query: `select=id&class_id=eq.${encodeURIComponent(classId)}` });
  await pgRequest('classes', {
    method: 'PATCH',
    query: `id=eq.${encodeURIComponent(classId)}`,
    body: { students_count: (rows || []).length }
  });
}

// ============================================================================
// Local JSON Helpers
// ============================================================================
function findStudentInJson(data, studentId) {
  if (!data.students) return null;
  for (const classKey of Object.keys(data.students)) {
    const stu = data.students[classKey].find(s => s.emis === studentId || String(s.id) === String(studentId));
    if (stu) return { student: stu, classKey };
  }
  return null;
}

// ============================================================================
// Main Request Handler
// ============================================================================
async function handleRequest(req, res) {
  const whatwgUrl = new URL(req.url || '/', 'http://localhost');
  const pathname = whatwgUrl.pathname;
  const parsedUrl = {
    pathname,
    query: Object.fromEntries(whatwgUrl.searchParams.entries())
  };

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Storage-Backend', hasSupabase() ? 'supabase-postgres' : (activeDataDir === TMP_DATA_DIR ? 'tmp' : 'local'));

    try {
      return await handleApiRequest(req, res, parsedUrl, pathname);
    } catch (err) {
      const cause = err && err.cause && (err.cause.code || err.cause.message);
      const msg = cause && !String(err.message || '').includes(String(cause))
        ? `${err.message} (${cause})`
        : err.message;
      return sendJson(res, 500, { error: msg });
    }
  }

  // --- Static File Serving ---
  let safePath = '/';
  try {
    safePath = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  } catch (e) {
    safePath = '/index.html';
  }
  const publicRoot = path.resolve(PUBLIC_DIR);
  let filePath = path.resolve(publicRoot, safePath.replace(/^\/+/, ''));
  if (!filePath.startsWith(publicRoot + path.sep) && filePath !== publicRoot) {
    filePath = path.join(publicRoot, 'index.html');
  }
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      filePath = path.join(publicRoot, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    });
  });
}

async function handleApiRequest(req, res, parsedUrl, pathname) {
  const usePg = hasSupabase();

  // 0. GET /api/health - Safe diagnostic info (never exposes API keys)
  if (pathname === '/api/health' && req.method === 'GET') {
    const keyFormat = !SUPABASE_KEY
      ? 'none'
      : SUPABASE_KEY.startsWith('sb_secret_')
        ? 'sb_secret'
        : SUPABASE_KEY.startsWith('sb_publishable_')
          ? 'sb_publishable'
          : isJwtApiKey(SUPABASE_KEY)
            ? 'jwt'
            : 'unknown';

    const report = {
      ok: true,
      storageBackend: usePg ? 'supabase-postgres' : 'local-json',
      supabaseHost: getSupabaseHost() || null,
      urlSource: SUPABASE_URL_SOURCE,
      keySource: SUPABASE_KEY_SOURCE,
      keyFormat,
      teachersCheck: null
    };

    if (usePg) {
      try {
        await pgRequest('teachers', { query: 'select=id&limit=1' });
        report.teachersCheck = { ok: true, status: 200 };
      } catch (err) {
        report.ok = false;
        report.teachersCheck = { ok: false, error: err.message };
      }
    }
    return sendJson(res, report.ok ? 200 : 500, report);
  }

  // 1. GET /api/data
  if (pathname === '/api/data' && req.method === 'GET') {
    if (usePg) {
      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 200, data);
    }
    const data = readJsonFile(DATA_FILE, {});
    const records = readJsonFile(ATTENDANCE_FILE, {});
    const attendanceRecords = {};
    for (const [k, rec] of Object.entries(records || {})) {
      attendanceRecords[k] = (rec && rec.marks) ? rec.marks : (rec || {});
    }
    return sendJson(res, 200, { ...data, attendanceRecords });
  }

  // 1B. POST /api/login - Verify admin or teacher credentials
  if (pathname === '/api/login' && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const username = String(payload.username || '').trim().toLowerCase();
    const password = String(payload.password || '').trim();
    const deptId = String(payload.departmentId || '').trim();

    if (!username || !password) {
      return sendJson(res, 400, { error: 'Username and password are required' });
    }

    if (usePg) {
      const [deptRows, teacherRows] = await Promise.all([
        pgRequest('departments', { query: 'select=*' }),
        pgRequest('teachers', { query: 'select=*' })
      ]);

      const dept = (deptRows || []).find(d =>
        String(d.admin_username || '').toLowerCase() === username &&
        (!deptId || d.id === deptId)
      );
      if (dept) {
        if (!verifyPassword(password, dept.admin_password)) {
          return sendJson(res, 401, { error: 'Invalid username or password' });
        }
        return sendJson(res, 200, {
          success: true,
          user: {
            role: 'admin',
            departmentId: dept.id,
            username: dept.admin_username,
            name: dept.head || dept.name,
            title: `Head of ${dept.name}`,
            classMaster: null,
            subject: dept.id === 'energy' ? 'Renewable Energy' : 'Agriculture'
          }
        });
      }

      const teacher = (teacherRows || []).find(t =>
        String(t.username || '').toLowerCase() === username &&
        (!deptId || t.department_id === deptId)
      ) || (teacherRows || []).find(t => String(t.username || '').toLowerCase() === username);

      if (teacher) {
        if (!verifyPassword(password, teacher.password)) {
          return sendJson(res, 401, { error: 'Invalid username or password' });
        }
        return sendJson(res, 200, {
          success: true,
          user: {
            role: 'teacher',
            departmentId: teacher.department_id,
            username: teacher.username,
            name: teacher.name,
            title: `Instructor · ${teacher.subject || 'Instructor'}`,
            classMaster: teacher.form_master_of && teacher.form_master_of !== 'None' ? teacher.form_master_of : null,
            subject: teacher.subject || 'Instructor'
          }
        });
      }

      return sendJson(res, 401, { error: 'Invalid username or password' });
    }

    const data = readJsonFile(DATA_FILE, {});
    const dept = (data.departments || []).find(d =>
      String(d.adminUsername || '').toLowerCase() === username &&
      (!deptId || d.id === deptId)
    );
    if (dept) {
      if (!verifyPassword(password, dept.adminPassword)) {
        return sendJson(res, 401, { error: 'Invalid username or password' });
      }
      return sendJson(res, 200, {
        success: true,
        user: {
          role: 'admin',
          departmentId: dept.id,
          username: dept.adminUsername,
          name: dept.head || dept.name,
          title: `Head of ${dept.name}`,
          classMaster: null,
          subject: dept.id === 'energy' ? 'Renewable Energy' : 'Agriculture'
        }
      });
    }

    const teachers = data.teachers || [];
    const teacher = teachers.find(t =>
      String(t.username || '').toLowerCase() === username &&
      (!deptId || t.departmentId === deptId)
    ) || teachers.find(t => String(t.username || '').toLowerCase() === username);

    if (teacher) {
      if (!verifyPassword(password, teacher.password)) {
        return sendJson(res, 401, { error: 'Invalid username or password' });
      }
      return sendJson(res, 200, {
        success: true,
        user: {
          role: 'teacher',
          departmentId: teacher.departmentId,
          username: teacher.username,
          name: teacher.name,
          title: `Instructor · ${teacher.subject || 'Instructor'}`,
          classMaster: teacher.formMasterOf && teacher.formMasterOf !== 'None' ? teacher.formMasterOf : null,
          subject: teacher.subject || 'Instructor'
        }
      });
    }

    return sendJson(res, 401, { error: 'Invalid username or password' });
  }

  // 2. POST /api/students - Register a new student
  if (pathname === '/api/students' && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const studentName = (payload.name || '').trim().toLowerCase();
    if (!studentName) return sendJson(res, 400, { error: 'Student name is required' });

    const rawClassId = (payload.classId || 'Form 1').trim();
    const deptId = payload.departmentId || 'energy';
    const emis = payload.emis ? payload.emis.trim() : `jubaland-${Math.random().toString(36).substring(2, 7)}`;

    if (usePg) {
      const existingEmis = await pgRequest('students', { query: `select=id&emis=eq.${encodeURIComponent(emis)}&limit=1` });
      if (existingEmis && existingEmis.length > 0) {
        return sendJson(res, 409, { error: `EMIS "${emis}" is already registered to another student` });
      }

      const allClasses = await pgRequest('classes', { query: 'select=*' });
      let targetClass =
        (allClasses || []).find(c => c.id === rawClassId) ||
        (allClasses || []).find(c => c.department_id === deptId && c.name.toLowerCase() === rawClassId.toLowerCase()) ||
        (allClasses || []).find(c => c.name.toLowerCase() === rawClassId.toLowerCase());

      const classKey = targetClass ? targetClass.id : rawClassId;
      const resolvedClassName = targetClass ? targetClass.name : rawClassId;
      const resolvedDeptId = targetClass ? targetClass.department_id : deptId;

      const row = {
        id: Date.now(),
        department_id: resolvedDeptId,
        class_id: classKey,
        class_name: resolvedClassName,
        name: studentName,
        emis,
        gender: payload.gender || 'Male',
        guardian: payload.guardian ? payload.guardian.trim().toLowerCase() : '',
        phone: payload.phone ? payload.phone.trim() : '',
        attendance: '100%',
        days: 1,
        absent: 0
      };

      const inserted = await pgRequest('students', {
        method: 'POST',
        prefer: 'return=representation',
        body: row
      });
      await syncClassStudentCountPg(classKey);
      const data = await fetchAllSchoolDataFromPg();
      const student = mapStudentRow((inserted && inserted[0]) || row);
      return sendJson(res, 201, { success: true, student, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    if (!data.students) data.students = {};
    if (!data.classes) data.classes = [];

    for (const arr of Object.values(data.students)) {
      if ((arr || []).some(s => String(s.emis || '').toLowerCase() === emis.toLowerCase())) {
        return sendJson(res, 409, { error: `EMIS "${emis}" is already registered to another student` });
      }
    }

    let targetClass = data.classes.find(c => c.id === rawClassId) ||
      data.classes.find(c => c.departmentId === deptId && c.name.toLowerCase() === rawClassId.toLowerCase()) ||
      data.classes.find(c => c.name.toLowerCase() === rawClassId.toLowerCase());

    const classKey = targetClass ? targetClass.id : rawClassId;
    const resolvedClassName = targetClass ? targetClass.name : rawClassId;
    const resolvedDeptId = targetClass ? targetClass.departmentId : deptId;

    if (!data.students[classKey]) data.students[classKey] = [];
    const newStudent = {
      id: Date.now(),
      departmentId: resolvedDeptId,
      name: studentName,
      emis,
      gender: payload.gender || 'Male',
      guardian: payload.guardian ? payload.guardian.trim().toLowerCase() : '',
      phone: payload.phone ? payload.phone.trim() : '',
      class: resolvedClassName,
      attendance: '100%',
      days: 1,
      absent: 0,
      reports: [],
      followUps: [],
      examResults: []
    };
    data.students[classKey].push(newStudent);
    if (targetClass) targetClass.studentsCount = data.students[classKey].length;
    writeJsonFile(DATA_FILE, data);
    return sendJson(res, 201, { success: true, student: newStudent, data });
  }

  // 3. PUT /api/students - Update / Edit a student or change class
  if (pathname === '/api/students' && req.method === 'PUT') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    if (!payload.id) return sendJson(res, 400, { error: 'Student id is required' });

    if (usePg) {
      const existing = await resolveStudentInPg(payload.id);
      if (!existing) return sendJson(res, 404, { error: 'Student not found' });

      const nextEmis = payload.emis ? payload.emis.trim() : existing.emis;
      if (nextEmis !== existing.emis) {
        const dup = await pgRequest('students', { query: `select=id&emis=eq.${encodeURIComponent(nextEmis)}&limit=1` });
        if (dup && dup[0] && String(dup[0].id) !== String(existing.id)) {
          return sendJson(res, 409, { error: `EMIS "${nextEmis}" is already assigned to another student` });
        }
      }

      const allClasses = await pgRequest('classes', { query: 'select=*' });
      const targetVal = payload.classId || payload.oldClassId || existing.class_id;
      const targetClass = (allClasses || []).find(
        c => c.id === targetVal || c.name.toLowerCase() === String(targetVal).toLowerCase()
      );

      const newClassKey = targetClass ? targetClass.id : existing.class_id;
      const newClassName = targetClass ? targetClass.name : (payload.classId || existing.class_name);
      const newDeptId = targetClass ? targetClass.department_id : existing.department_id;

      const updatedRows = await pgRequest('students', {
        method: 'PATCH',
        query: `id=eq.${encodeURIComponent(existing.id)}`,
        prefer: 'return=representation',
        body: {
          name: payload.name && payload.name.trim() ? payload.name.trim().toLowerCase() : existing.name,
          emis: nextEmis,
          gender: payload.gender || existing.gender,
          guardian: payload.guardian !== undefined ? payload.guardian.trim().toLowerCase() : existing.guardian,
          phone: payload.phone !== undefined ? payload.phone.trim() : existing.phone,
          class_id: newClassKey,
          class_name: newClassName,
          department_id: newDeptId
        }
      });

      if (existing.class_id !== newClassKey) {
        await syncClassStudentCountPg(existing.class_id);
        await syncClassStudentCountPg(newClassKey);
      }
      const data = await fetchAllSchoolDataFromPg();
      const student = mapStudentRow((updatedRows && updatedRows[0]) || existing);
      return sendJson(res, 200, { success: true, student, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    if (!data.students) data.students = {};
    if (!data.classes) data.classes = [];
    const findClassKey = (val) => {
      if (!val) return null;
      if (data.students[val]) return val;
      const found = data.classes.find(c => c.id === val || c.name.toLowerCase() === String(val).toLowerCase());
      return found ? found.id : val;
    };

    let oldClassKey = findClassKey(payload.oldClassId || payload.classId);
    let foundIndex = -1;
    let student = null;

    if (oldClassKey && data.students[oldClassKey]) {
      foundIndex = data.students[oldClassKey].findIndex(s => String(s.id) === String(payload.id) || s.emis === String(payload.id));
      if (foundIndex !== -1) student = data.students[oldClassKey][foundIndex];
    }
    if (!student) {
      for (const k of Object.keys(data.students)) {
        const idx = (data.students[k] || []).findIndex(s => String(s.id) === String(payload.id) || s.emis === String(payload.id));
        if (idx !== -1) {
          oldClassKey = k;
          foundIndex = idx;
          student = data.students[k][idx];
          break;
        }
      }
    }
    if (!student) return sendJson(res, 404, { error: 'Student not found' });

    const nextEmis = payload.emis ? payload.emis.trim() : student.emis;
    for (const arr of Object.values(data.students)) {
      if ((arr || []).some(s => String(s.id) !== String(student.id) && String(s.emis || '').toLowerCase() === nextEmis.toLowerCase())) {
        return sendJson(res, 409, { error: `EMIS "${nextEmis}" is already assigned to another student` });
      }
    }

    const newClassKey = findClassKey(payload.classId || oldClassKey);
    const newClassObj = data.classes.find(c => c.id === newClassKey);
    student.name = payload.name && payload.name.trim() ? payload.name.trim().toLowerCase() : student.name;
    student.emis = nextEmis;
    student.gender = payload.gender || student.gender;
    student.guardian = payload.guardian !== undefined ? payload.guardian.trim().toLowerCase() : student.guardian;
    student.phone = payload.phone !== undefined ? payload.phone.trim() : student.phone;
    student.class = newClassObj ? newClassObj.name : (payload.classId || student.class);

    if (oldClassKey !== newClassKey) {
      data.students[oldClassKey].splice(foundIndex, 1);
      if (!data.students[newClassKey]) data.students[newClassKey] = [];
      student.departmentId = newClassObj ? newClassObj.departmentId : student.departmentId;
      data.students[newClassKey].push(student);
      const oldC = data.classes.find(c => c.id === oldClassKey);
      const newC = data.classes.find(c => c.id === newClassKey);
      if (oldC) oldC.studentsCount = data.students[oldClassKey].length;
      if (newC) newC.studentsCount = data.students[newClassKey].length;
    }

    writeJsonFile(DATA_FILE, data);
    return sendJson(res, 200, { success: true, student, data });
  }

  // 4. DELETE /api/students
  if (pathname === '/api/students' && req.method === 'DELETE') {
    const rawStudentId = String(parsedUrl.query.id || '').trim();
    const classKey = String(parsedUrl.query.classId || '').trim();
    if (!rawStudentId) return sendJson(res, 400, { error: 'Student id is required' });

    if (usePg) {
      const existing = await resolveStudentInPg(rawStudentId);
      if (!existing) return sendJson(res, 404, { error: 'Student not found to delete' });

      await pgRequest('students', {
        method: 'DELETE',
        query: `id=eq.${encodeURIComponent(existing.id)}`
      });
      await syncClassStudentCountPg(existing.class_id);
      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 200, { success: true, id: existing.id, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    let removed = false;
    for (const key of Object.keys(data.students || {})) {
      if (!classKey || classKey === key) {
        const initialLength = data.students[key].length;
        data.students[key] = data.students[key].filter(
          s => String(s.id) !== rawStudentId && String(s.emis || '') !== rawStudentId
        );
        if (data.students[key].length < initialLength) {
          removed = true;
          const targetC = (data.classes || []).find(c => c.id === key);
          if (targetC) targetC.studentsCount = data.students[key].length;
        }
      }
    }
    if (!removed) return sendJson(res, 404, { error: 'Student not found to delete' });
    writeJsonFile(DATA_FILE, data);
    return sendJson(res, 200, { success: true, id: rawStudentId, data });
  }

  // 4B. POST /api/teachers - Create / assign login credentials for a new teacher
  if (pathname === '/api/teachers' && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    const teacherId = `T${Date.now().toString().slice(-6)}${crypto.randomInt(10, 99)}`;
    const name = (payload.name || '').trim();
    const rawUsername = (payload.username || (name || 'teacher').split(' ')[0]).toLowerCase().replace(/[^a-z0-9_.]/g, '');
    if (!name) return sendJson(res, 400, { error: 'Teacher name is required' });
    if (!rawUsername) return sendJson(res, 400, { error: 'Valid login username is required' });

    const username = rawUsername;
    const deptId = payload.departmentId || 'energy';
    const subject = payload.subject && payload.subject.trim() ? payload.subject.trim() : 'Instructor';
    const formMasterOf = payload.formMasterOf || 'None';
    const phone = payload.phone ? payload.phone.trim() : '';
    const email = payload.email ? payload.email.trim() : '';

    if (usePg) {
      const existingUser = await pgRequest('teachers', { query: `select=id&username=eq.${encodeURIComponent(username)}&limit=1` });
      if (existingUser && existingUser.length > 0) {
        return sendJson(res, 409, { error: `Username "${username}" is already taken` });
      }

      const row = {
        id: teacherId,
        username,
        password: hashPassword(payload.password || 'password123'),
        department_id: deptId,
        name,
        subject,
        form_master_of: formMasterOf,
        phone,
        email,
        status: 'Active',
        attendance_submitted_today: 0,
        last_active: 'Just registered'
      };

      const inserted = await pgRequest('teachers', {
        method: 'POST',
        prefer: 'return=representation',
        body: row
      });

      if (formMasterOf && formMasterOf !== 'None') {
        await pgRequest('classes', {
          method: 'PATCH',
          query: `name=eq.${encodeURIComponent(formMasterOf)}&department_id=eq.${encodeURIComponent(deptId)}`,
          body: { form_master: name }
        });
      }

      const data = await fetchAllSchoolDataFromPg();
      const teacher = mapTeacherRow((inserted && inserted[0]) || row);
      return sendJson(res, 201, { success: true, teacher, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    if (!data.teachers) data.teachers = [];
    if (data.teachers.some(t => String(t.username || '').toLowerCase() === username)) {
      return sendJson(res, 409, { error: `Username "${username}" is already taken` });
    }

    const newTeacher = {
      id: teacherId,
      username,
      password: payload.password ? payload.password.trim() : 'password123',
      departmentId: deptId,
      name,
      subject,
      formMasterOf,
      phone,
      email,
      status: 'Active',
      attendanceSubmittedToday: 0,
      lastActive: 'Just registered'
    };
    data.teachers.push(newTeacher);
    if (newTeacher.formMasterOf && newTeacher.formMasterOf !== 'None') {
      const targetClass = (data.classes || []).find(c => c.name === newTeacher.formMasterOf && c.departmentId === newTeacher.departmentId);
      if (targetClass) targetClass.formMaster = newTeacher.name;
    }
    writeJsonFile(DATA_FILE, data);
    return sendJson(res, 201, { success: true, teacher: newTeacher, data });
  }

  // 4C. PUT /api/teachers - Update teacher credentials or form master assignment
  if (pathname === '/api/teachers' && req.method === 'PUT') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    if (!payload.id) return sendJson(res, 400, { error: 'Teacher id is required' });

    if (usePg) {
      const found = await pgRequest('teachers', { query: `id=eq.${encodeURIComponent(payload.id)}&limit=1` });
      const teacher = found && found[0];
      if (!teacher) return sendJson(res, 404, { error: 'Teacher not found' });

      const nextUsername = payload.username ? payload.username.toLowerCase().trim() : teacher.username;
      if (nextUsername !== teacher.username) {
        const dup = await pgRequest('teachers', { query: `select=id&username=eq.${encodeURIComponent(nextUsername)}&limit=1` });
        if (dup && dup[0] && dup[0].id !== teacher.id) {
          return sendJson(res, 409, { error: `Username "${nextUsername}" is already taken` });
        }
      }

      const oldFormMasterOf = teacher.form_master_of;
      const oldDeptId = teacher.department_id;
      const nextName = payload.name && payload.name.trim() ? payload.name.trim() : teacher.name;
      const nextDeptId = payload.departmentId || teacher.department_id;
      const nextFormMasterOf = payload.formMasterOf || 'None';

      const updateBody = {
        name: nextName,
        username: nextUsername,
        department_id: nextDeptId,
        subject: payload.subject !== undefined ? (payload.subject.trim() || 'Instructor') : teacher.subject,
        form_master_of: nextFormMasterOf,
        phone: payload.phone !== undefined ? payload.phone.trim() : teacher.phone,
        email: payload.email !== undefined ? payload.email.trim() : teacher.email
      };
      if (payload.password && payload.password.trim() && !payload.password.startsWith('scrypt$')) {
        updateBody.password = hashPassword(payload.password.trim());
      }

      const updatedRows = await pgRequest('teachers', {
        method: 'PATCH',
        query: `id=eq.${encodeURIComponent(teacher.id)}`,
        prefer: 'return=representation',
        body: updateBody
      });

      if (oldFormMasterOf && oldFormMasterOf !== 'None' && oldFormMasterOf !== nextFormMasterOf) {
        await pgRequest('classes', {
          method: 'PATCH',
          query: `name=eq.${encodeURIComponent(oldFormMasterOf)}&department_id=eq.${encodeURIComponent(oldDeptId)}&form_master=eq.${encodeURIComponent(teacher.name)}`,
          body: { form_master: 'Pending Assignment' }
        });
      }
      if (nextFormMasterOf && nextFormMasterOf !== 'None') {
        await pgRequest('classes', {
          method: 'PATCH',
          query: `name=eq.${encodeURIComponent(nextFormMasterOf)}&department_id=eq.${encodeURIComponent(nextDeptId)}`,
          body: { form_master: nextName }
        });
      }

      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 200, { success: true, teacher: mapTeacherRow((updatedRows && updatedRows[0]) || teacher), data });
    }

    const data = readJsonFile(DATA_FILE, {});
    if (!data.teachers) data.teachers = [];
    const teacher = data.teachers.find(t => String(t.id) === String(payload.id));
    if (!teacher) return sendJson(res, 404, { error: 'Teacher not found' });

    const nextUsername = payload.username && payload.username.trim() ? payload.username.toLowerCase().trim() : teacher.username;
    if (data.teachers.some(t => t.id !== teacher.id && String(t.username || '').toLowerCase() === nextUsername)) {
      return sendJson(res, 409, { error: `Username "${nextUsername}" is already taken` });
    }

    const oldName = teacher.name;
    const oldFormMasterOf = teacher.formMasterOf;
    const oldDeptId = teacher.departmentId;
    teacher.name = payload.name && payload.name.trim() ? payload.name.trim() : teacher.name;
    teacher.username = nextUsername;
    if (payload.password && payload.password.trim()) teacher.password = payload.password.trim();
    teacher.departmentId = payload.departmentId || teacher.departmentId;
    teacher.subject = payload.subject !== undefined ? (payload.subject.trim() || 'Instructor') : teacher.subject;
    teacher.formMasterOf = payload.formMasterOf || 'None';
    teacher.phone = payload.phone !== undefined ? payload.phone.trim() : teacher.phone;
    teacher.email = payload.email !== undefined ? payload.email.trim() : teacher.email;

    if (oldFormMasterOf && oldFormMasterOf !== 'None' && oldFormMasterOf !== teacher.formMasterOf) {
      const oldClass = (data.classes || []).find(c => c.name === oldFormMasterOf && c.departmentId === oldDeptId);
      if (oldClass && oldClass.formMaster === oldName) oldClass.formMaster = 'Pending Assignment';
    }
    if (teacher.formMasterOf && teacher.formMasterOf !== 'None') {
      const newClass = (data.classes || []).find(c => c.name === teacher.formMasterOf && c.departmentId === teacher.departmentId);
      if (newClass) newClass.formMaster = teacher.name;
    }

    writeJsonFile(DATA_FILE, data);
    return sendJson(res, 200, { success: true, teacher, data });
  }

  // 4D. DELETE /api/teachers - Remove a teacher
  if (pathname === '/api/teachers' && req.method === 'DELETE') {
    const teacherId = String(parsedUrl.query.id || '').trim();
    if (!teacherId) return sendJson(res, 400, { error: 'Teacher id is required' });

    if (usePg) {
      const found = await pgRequest('teachers', { query: `id=eq.${encodeURIComponent(teacherId)}&limit=1` });
      const teacher = found && found[0];
      if (!teacher) return sendJson(res, 404, { error: 'Teacher not found to delete' });

      if (teacher.form_master_of && teacher.form_master_of !== 'None') {
        await pgRequest('classes', {
          method: 'PATCH',
          query: `name=eq.${encodeURIComponent(teacher.form_master_of)}&department_id=eq.${encodeURIComponent(teacher.department_id)}&form_master=eq.${encodeURIComponent(teacher.name)}`,
          body: { form_master: 'Pending Assignment' }
        });
      }
      await pgRequest('teachers', {
        method: 'DELETE',
        query: `id=eq.${encodeURIComponent(teacherId)}`
      });
      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 200, { success: true, id: teacherId, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    if (!data.teachers) data.teachers = [];
    const teacher = data.teachers.find(t => String(t.id) === teacherId);
    if (!teacher) return sendJson(res, 404, { error: 'Teacher not found to delete' });

    if (teacher.formMasterOf && teacher.formMasterOf !== 'None') {
      const cls = (data.classes || []).find(c => c.name === teacher.formMasterOf && c.departmentId === teacher.departmentId);
      if (cls && cls.formMaster === teacher.name) cls.formMaster = 'Pending Assignment';
    }
    data.teachers = data.teachers.filter(t => String(t.id) !== teacherId);
    writeJsonFile(DATA_FILE, data);
    return sendJson(res, 200, { success: true, id: teacherId, data });
  }

  // 5. POST /api/attendance - Record / save attendance
  if (pathname === '/api/attendance' && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    if (!payload.key) return sendJson(res, 400, { error: 'Attendance key is required' });

    const deptId = payload.departmentId || 'energy';
    const deptName = deptId === 'agri' ? 'Agriculture' : 'Renewable Energy';
    const presentCount = Number(payload.presentCount || 0);
    const absentCount = Number(payload.absentCount || 0);
    const lateCount = Number(payload.lateCount || 0);
    const sickCount = Number(payload.sickCount || 0);

    if (usePg) {
      await pgRequest('attendance_records', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          record_key: payload.key,
          department_id: deptId,
          class_id: payload.classId || '',
          period: payload.period || '',
          attendance_date: payload.date || '',
          teacher_name: payload.teacherName || 'Admin / Teacher',
          present_count: presentCount,
          absent_count: absentCount,
          late_count: lateCount,
          marks: payload.marks || {}
        }
      });

      await pgRequest('teacher_activity', {
        method: 'POST',
        body: {
          id: `ACT-${Date.now()}-${crypto.randomInt(10, 99)}`,
          teacher_name: payload.teacherName || 'Admin / Teacher',
          department_id: deptId,
          department_name: deptName,
          action: 'Marked Attendance',
          class_name: payload.classId || '',
          period: payload.period || '',
          present: presentCount,
          absent: absentCount,
          sick: sickCount,
          late: lateCount,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          activity_date: payload.date || '',
          status: 'Completed'
        }
      });

      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 200, { success: true, saved: payload.key, data });
    }

    const records = readJsonFile(ATTENDANCE_FILE, {});
    records[payload.key] = payload;
    writeJsonFile(ATTENDANCE_FILE, records);

    const data = readJsonFile(DATA_FILE, {});
    if (!data.teacherActivity) data.teacherActivity = [];
    data.teacherActivity.unshift({
      id: `ACT-${Date.now()}-${crypto.randomInt(10, 99)}`,
      teacher: payload.teacherName || 'Admin / Teacher',
      teacherName: payload.teacherName || 'Admin / Teacher',
      departmentId: deptId,
      departmentName: deptName,
      action: 'Marked Attendance',
      class: payload.classId,
      period: payload.period,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: payload.date || new Date().toISOString().slice(0, 10),
      present: presentCount,
      absent: absentCount,
      sick: sickCount,
      late: lateCount,
      status: 'Completed'
    });
    writeJsonFile(DATA_FILE, data);

    const attendanceRecords = {};
    for (const [k, rec] of Object.entries(records || {})) {
      attendanceRecords[k] = (rec && rec.marks) ? rec.marks : (rec || {});
    }
    return sendJson(res, 200, { success: true, saved: payload.key, data: { ...data, attendanceRecords } });
  }

  // 6. POST /api/teachers/remind - Send alert to teacher
  if (pathname === '/api/teachers/remind' && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    return sendJson(res, 200, { success: true, message: `Reminder successfully sent to ${payload.teacherName || 'teacher'}` });
  }

  // 7 & 8. /api/reports
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    if (usePg) {
      if (studentId) {
        const stu = await resolveStudentInPg(studentId);
        if (!stu) return sendJson(res, 404, { error: 'Student not found' });
        const rows = await pgRequest('student_reports', { query: `student_id=eq.${encodeURIComponent(stu.id)}&order=id.asc` });
        return sendJson(res, 200, rows || []);
      }
      const rows = await pgRequest('student_reports', { query: 'order=id.asc' });
      return sendJson(res, 200, rows || []);
    }

    const data = readJsonFile(DATA_FILE, {});
    if (studentId) {
      const found = findStudentInJson(data, studentId);
      if (found) return sendJson(res, 200, found.student.reports || []);
      const legacy = readJsonFile(REPORTS_FILE, []);
      return sendJson(res, 200, legacy.filter(r => String(r.studentId) === String(studentId)));
    }
    const allReports = [];
    for (const arr of Object.values(data.students || {})) {
      for (const s of arr || []) {
        for (const r of s.reports || []) allReports.push(r);
      }
    }
    const legacy = readJsonFile(REPORTS_FILE, []);
    return sendJson(res, 200, allReports.length > 0 ? allReports : legacy);
  }

  if (pathname === '/api/reports' && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }
    if (usePg) {
      const stu = await resolveStudentInPg(payload.studentId);
      if (!stu) return sendJson(res, 404, { error: 'Student not found' });
      const rep = payload.report || {};
      await pgRequest('student_reports', {
        method: 'POST',
        body: {
          student_id: stu.id,
          student_emis: stu.emis,
          class_name: rep.class || stu.class_name,
          date_range: rep.dateRange || {},
          guardian: rep.guardian || { name: stu.guardian, phone: stu.phone },
          attendance: rep.attendance || stu.attendance,
          days_recorded: Number(rep.daysRecorded ?? 0),
          present_days: Number(rep.presentDays ?? 0),
          absent_days: Number(rep.absentDays ?? 0),
          sick_days: Number(rep.sickDays ?? 0),
          late_periods: Number(rep.latePeriods ?? 0),
          monthly: rep.monthly || [],
          day_by_day: rep.dayByDay || []
        }
      });
      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 201, { success: true, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    const found = findStudentInJson(data, payload.studentId);
    if (found) {
      if (!Array.isArray(found.student.reports)) found.student.reports = [];
      const rep = payload.report || {};
      found.student.reports.push({
        id: Date.now(),
        studentId: found.student.emis || found.student.id,
        class: rep.class || found.student.class,
        ...rep
      });
      writeJsonFile(DATA_FILE, data);
      return sendJson(res, 201, { success: true, data });
    }
    const reports = readJsonFile(REPORTS_FILE, []);
    reports.push({
      id: Date.now(),
      studentId: payload.studentId,
      report: payload.report,
      date: payload.date || new Date().toISOString()
    });
    writeJsonFile(REPORTS_FILE, reports);
    return sendJson(res, 201, { success: true });
  }

  // 9 & 10. /api/followups
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    if (usePg) {
      if (studentId) {
        const stu = await resolveStudentInPg(studentId);
        if (!stu) return sendJson(res, 404, { error: 'Student not found' });
        const rows = await pgRequest('student_followups', { query: `student_id=eq.${encodeURIComponent(stu.id)}&order=id.asc` });
        return sendJson(res, 200, (rows || []).map(mapFollowUpRow));
      }
      const rows = await pgRequest('student_followups', { query: 'order=id.asc' });
      return sendJson(res, 200, (rows || []).map(mapFollowUpRow));
    }

    const data = readJsonFile(DATA_FILE, {});
    if (studentId) {
      const found = findStudentInJson(data, studentId);
      if (found) return sendJson(res, 200, found.student.followUps || []);
      const legacy = readJsonFile(FOLLOWUP_FILE, []);
      return sendJson(res, 200, legacy.filter(f => String(f.studentId) === String(studentId)));
    }
    const allFollowUps = [];
    for (const arr of Object.values(data.students || {})) {
      for (const s of arr || []) {
        for (const f of s.followUps || []) {
          allFollowUps.push({ studentId: s.id, studentEmis: s.emis, ...f });
        }
      }
    }
    const legacy = readJsonFile(FOLLOWUP_FILE, []);
    return sendJson(res, 200, allFollowUps.length > 0 ? allFollowUps : legacy);
  }

  if (pathname === '/api/followups' && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    if (usePg) {
      const stu = await resolveStudentInPg(payload.studentId);
      if (!stu) return sendJson(res, 404, { error: 'Student not found' });
      const fu = payload.followUp || {};
      const actionText = fu.outcome || fu.action || payload.note || 'Follow-up logged';
      const statusText = fu.resolved ? 'Resolved' : (fu.status || 'Pending');
      const notesDetail = [
        fu.contactMethod ? `Method: ${fu.contactMethod}` : '',
        fu.contactPerson ? `Contact: ${fu.contactPerson}` : '',
        fu.teacher ? `By: ${fu.teacher}` : '',
        fu.notes || payload.note || ''
      ].filter(Boolean).join(' · ');

      await pgRequest('student_followups', {
        method: 'POST',
        body: {
          student_id: stu.id,
          student_emis: stu.emis,
          followup_date: fu.date || payload.dueDate || new Date().toISOString().slice(0, 10),
          action: actionText,
          status: statusText,
          notes: notesDetail
        }
      });
      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 201, { success: true, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    const found = findStudentInJson(data, payload.studentId);
    if (found && payload.followUp) {
      if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
      found.student.followUps.push(payload.followUp);
      writeJsonFile(DATA_FILE, data);
      return sendJson(res, 201, { success: true, followUps: found.student.followUps, data });
    }
    const followups = readJsonFile(FOLLOWUP_FILE, []);
    followups.push({ id: Date.now(), studentId: payload.studentId, note: payload.note, dueDate: payload.dueDate });
    writeJsonFile(FOLLOWUP_FILE, followups);
    return sendJson(res, 201, { success: true });
  }

  // 11 & 12. /api/exams and /api/examResults
  if ((pathname === '/api/exams' || pathname === '/api/examResults') && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    if (usePg) {
      if (studentId) {
        const stu = await resolveStudentInPg(studentId);
        if (!stu) return sendJson(res, 404, { error: 'Student not found' });
        const rows = await pgRequest('exam_results', { query: `student_id=eq.${encodeURIComponent(stu.id)}&order=id.asc` });
        return sendJson(res, 200, rows || []);
      }
      const rows = await pgRequest('exam_results', { query: 'order=id.asc' });
      return sendJson(res, 200, rows || []);
    }

    const data = readJsonFile(DATA_FILE, {});
    if (studentId) {
      const found = findStudentInJson(data, studentId);
      if (found) return sendJson(res, 200, found.student.examResults || []);
      const legacy = readJsonFile(EXAMS_FILE, []);
      return sendJson(res, 200, legacy.filter(e => String(e.studentId) === String(studentId)));
    }
    const allExams = [];
    for (const arr of Object.values(data.students || {})) {
      for (const s of arr || []) {
        for (const er of s.examResults || []) allExams.push(er);
      }
    }
    const legacy = readJsonFile(EXAMS_FILE, []);
    return sendJson(res, 200, allExams.length > 0 ? allExams : legacy);
  }

  if ((pathname === '/api/exams' || pathname === '/api/examResults') && req.method === 'POST') {
    let payload;
    try { payload = await readRequestBody(req); } catch (e) { return sendJson(res, 400, { error: e.message }); }

    if (usePg) {
      const stu = await resolveStudentInPg(payload.studentId);
      if (!stu) return sendJson(res, 404, { error: 'Student not found' });
      const er = payload.examResult || {};
      await pgRequest('exam_results', {
        method: 'POST',
        body: {
          student_id: stu.id,
          student_emis: stu.emis,
          class_name: er.class || stu.class_name,
          exam: er.exam || payload.subject || 'Exam',
          academic_year: er.year || '2026/2027',
          form_master: er.formMaster || '',
          subjects: er.subjects || (payload.subject ? { [payload.subject]: payload.score } : {}),
          total: Number(er.total ?? payload.score ?? 0),
          percentage: er.percentage ?? null,
          rank: er.rank ?? null,
          remarks: er.remarks || ''
        }
      });
      const data = await fetchAllSchoolDataFromPg();
      return sendJson(res, 201, { success: true, data });
    }

    const data = readJsonFile(DATA_FILE, {});
    const found = findStudentInJson(data, payload.studentId);
    if (found) {
      if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
      const er = payload.examResult || {};
      found.student.examResults.push({
        id: Date.now(),
        studentId: found.student.emis || found.student.id,
        class: er.class || found.student.class,
        exam: er.exam || payload.subject || 'Exam',
        year: er.year || '2026/2027',
        formMaster: er.formMaster || '',
        subjects: er.subjects || (payload.subject ? { [payload.subject]: payload.score } : {}),
        total: Number(er.total ?? payload.score ?? 0),
        percentage: er.percentage ?? null,
        rank: er.rank ?? null,
        remarks: er.remarks || ''
      });
      writeJsonFile(DATA_FILE, data);
      return sendJson(res, 201, { success: true, data });
    }

    const exams = readJsonFile(EXAMS_FILE, []);
    exams.push({
      id: Date.now(),
      studentId: payload.studentId,
      subject: payload.subject,
      score: payload.score,
      date: payload.date || new Date().toISOString()
    });
    writeJsonFile(EXAMS_FILE, exams);
    return sendJson(res, 201, { success: true });
  }

  // CSV Export for Exam Results
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = usePg ? await fetchAllSchoolDataFromPg() : readJsonFile(DATA_FILE, {});
    let students = [];
    if (classId) {
      const matchedClass = (data.classes || []).find(
        c => c.id === classId || c.name.toLowerCase() === String(classId).toLowerCase()
      );
      const resolvedKey = matchedClass ? matchedClass.id : classId;
      students = (data.students && data.students[resolvedKey]) || [];
    } else {
      for (const arr of Object.values(data.students || {})) {
        students = students.concat(arr || []);
      }
    }
    const header = ['studentId', 'class', 'exam', 'year', 'formMaster', 'subjects', 'total', 'percentage', 'rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class || '',
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects || {}),
          er.total ?? '',
          er.percentage ?? '',
          er.rank ?? ''
        ];
        csv += row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="exam_results.csv"' });
    res.end(csv);
    return;
  }

  return sendJson(res, 404, { error: 'API endpoint not found' });
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`=====================================================`);
    console.log(`JUBALAND TECHNICAL SECONDARY SCHOOL - ATTENDANCE APP`);
    console.log(`Server is running at: http://localhost:${PORT}`);
    console.log(`Network access at:    http://127.0.0.1:${PORT}`);
    console.log(`Storage backend:      ${hasSupabase() ? 'Supabase Postgres' : 'Local JSON'}`);
    console.log(`=====================================================`);
  });
}

module.exports = handleRequest;
module.exports.server = server;
