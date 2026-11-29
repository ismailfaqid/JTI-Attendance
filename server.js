// server.js - Pure Node.js Web & API Server
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const os = require('os');
const { AsyncLocalStorage, AsyncResource } = require('async_hooks');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const BUNDLED_DATA_DIR = path.join(__dirname, 'data');
const TMP_DATA_DIR = path.join(os.tmpdir(), 'jubaland-attendance-data');
let activeDataDir = (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)
  ? TMP_DATA_DIR
  : BUNDLED_DATA_DIR;

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';
const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || 'jubaland-data';
let supabaseBucketReady = false;
const syncStorage = new AsyncLocalStorage();

function hasSupabase() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY);
}

async function ensureSupabaseBucket() {
  if (supabaseBucketReady || !hasSupabase()) return;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ id: SUPABASE_BUCKET, name: SUPABASE_BUCKET, public: false })
  });
  if (res.ok || res.status === 409) {
    supabaseBucketReady = true;
    return;
  }
  const text = await res.text().catch(() => '');
  if (text.toLowerCase().includes('already exists') || text.toLowerCase().includes('duplicate')) {
    supabaseBucketReady = true;
    return;
  }
  throw new Error(`Supabase bucket init failed (${res.status}): ${text}`);
}

async function pushToSupabase(fileName, jsonString) {
  if (!hasSupabase()) return;
  await ensureSupabaseBucket();
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${encodeURIComponent(fileName)}`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'x-upsert': 'true'
    },
    body: jsonString
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase write failed (${res.status}): ${errText}`);
  }
}

async function pullFromSupabase(fileName) {
  if (!hasSupabase()) return false;
  await ensureSupabaseBucket();
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${encodeURIComponent(fileName)}`, {
    method: 'GET',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`
    }
  });
  if (res.ok) {
    const text = await res.text();
    const targetPath = resolveDataPath(path.join(BUNDLED_DATA_DIR, fileName));
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, text, 'utf-8');
    return true;
  }
  if (res.status === 404 || res.status === 400) {
    const bundledPath = path.join(BUNDLED_DATA_DIR, fileName);
    if (fs.existsSync(bundledPath)) {
      const seedText = fs.readFileSync(bundledPath, 'utf-8');
      await pushToSupabase(fileName, seedText);
    }
    return false;
  }
  const errText = await res.text().catch(() => '');
  throw new Error(`Supabase read failed (${res.status}): ${errText}`);
}

const DATA_FILE = path.join(BUNDLED_DATA_DIR, 'students.json');
const ATTENDANCE_FILE = path.join(BUNDLED_DATA_DIR, 'attendance.json');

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
  const store = syncStorage.getStore();
  if (store) {
    store.writes.push({ fileName: path.basename(filePath), payload });
  }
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

async function handleRequest(req, res) {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (pathname.startsWith('/api/') && req.method !== 'OPTIONS') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('X-Storage-Backend', hasSupabase() ? 'supabase' : (activeDataDir === TMP_DATA_DIR ? 'tmp' : 'local'));

    if (hasSupabase()) {
      try {
        await pullFromSupabase('students.json');
        if (pathname === '/api/attendance') await pullFromSupabase('attendance.json');
        else if (pathname === '/api/reports') await pullFromSupabase('reports.json');
        else if (pathname === '/api/followups') await pullFromSupabase('followup.json');
        else if (pathname.startsWith('/api/exam')) await pullFromSupabase('exam_results.json');
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
        return;
      }

      const store = { writes: [] };
      const origWriteHead = res.writeHead.bind(res);
      const origEnd = res.end.bind(res);
      let pendingHeadArgs = null;

      res.writeHead = (...args) => {
        pendingHeadArgs = args;
        return res;
      };

      res.end = (...args) => {
        if (store.writes.length === 0) {
          if (pendingHeadArgs) origWriteHead(...pendingHeadArgs);
          return origEnd(...args);
        }
        Promise.all(store.writes.map(w => pushToSupabase(w.fileName, w.payload)))
          .then(() => {
            if (pendingHeadArgs) origWriteHead(...pendingHeadArgs);
            origEnd(...args);
          })
          .catch(err => {
            origWriteHead(500, { 'Content-Type': 'application/json' });
            origEnd(JSON.stringify({ error: err.message }));
          });
        return res;
      };

      const origOn = req.on.bind(req);
      req.on = (ev, fn) => origOn(ev, typeof fn === 'function' ? AsyncResource.bind(fn) : fn);
      const origOnce = req.once.bind(req);
      req.once = (ev, fn) => origOnce(ev, typeof fn === 'function' ? AsyncResource.bind(fn) : fn);

      return syncStorage.run(store, () => routeRequest(req, res, parsedUrl, pathname));
    }
  }

  return routeRequest(req, res, parsedUrl, pathname);
}

function routeRequest(req, res, parsedUrl, pathname) {

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // --- API Endpoints ---

  // 1. GET /api/data - Fetch school data (classes, students, teachers, activity, history)
  if (pathname === '/api/data' && req.method === 'GET') {
    try {
      const data = readJsonFile(DATA_FILE, {});
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 2. POST /api/students - Register a new student
  if (pathname === '/api/students' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const rawClassId = (payload.classId || 'Form 1').trim();
        const deptId = payload.departmentId || 'energy';

        // Find matching class
        let targetClass = data.classes.find(c => c.id === rawClassId);
        if (!targetClass) {
          targetClass = data.classes.find(c => c.departmentId === deptId && c.name.toLowerCase() === rawClassId.toLowerCase());
        }
        if (!targetClass) {
          targetClass = data.classes.find(c => c.name.toLowerCase() === rawClassId.toLowerCase());
        }

        const classKey = targetClass ? targetClass.id : rawClassId;
        const resolvedClassName = targetClass ? targetClass.name : rawClassId;
        const resolvedDeptId = targetClass ? targetClass.departmentId : deptId;

        if (!data.students[classKey]) {
          data.students[classKey] = [];
        }

        const newStudent = {
          id: Date.now(),
          departmentId: resolvedDeptId,
          name: payload.name.trim().toLowerCase(),
          emis: payload.emis ? payload.emis.trim() : `jubaland-${Math.random().toString(36).substring(2, 7)}`,
          gender: payload.gender || 'Male',
          guardian: payload.guardian ? payload.guardian.trim().toLowerCase() : '',
          phone: payload.phone ? payload.phone.trim() : '',
          class: resolvedClassName,
          attendance: "100%",
          days: 1,
          absent: 0
        };

        data.students[classKey].push(newStudent);

        // Update class count
        if (targetClass) {
          targetClass.studentsCount = data.students[classKey].length;
        }

        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, student: newStudent, data }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 3. PUT /api/students - Update / Edit a student or change class
  if (pathname === '/api/students' && req.method === 'PUT') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const findClassKey = (val) => {
          if (!val) return null;
          if (data.students[val]) return val;
          const found = data.classes.find(c => c.id === val || c.name.toLowerCase() === val.toLowerCase());
          return found ? found.id : val;
        };

        const oldClassKey = findClassKey(payload.oldClassId || payload.classId);
        const newClassKey = findClassKey(payload.classId || payload.oldClassId);

        let foundIndex = -1;
        let student = null;

        if (oldClassKey && data.students[oldClassKey]) {
          foundIndex = data.students[oldClassKey].findIndex(s => s.id === payload.id);
          if (foundIndex !== -1) {
            student = data.students[oldClassKey][foundIndex];
          }
        }

        if (!student) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Student not found' }));
          return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
        }

        // Update fields
        student.name = payload.name.trim().toLowerCase();
        student.emis = payload.emis.trim();
        student.gender = payload.gender;
        student.guardian = payload.guardian.trim().toLowerCase();
        student.phone = payload.phone.trim();
        student.class = payload.className || payload.classId;

        // If class changed, move student
        if (oldClassKey !== newClassKey) {
          data.students[oldClassKey].splice(foundIndex, 1);
          if (!data.students[newClassKey]) data.students[newClassKey] = [];
          data.students[newClassKey].push(student);

          // Update counts
          const oldC = data.classes.find(c => c.id === oldClassKey);
          const newC = data.classes.find(c => c.id === newClassKey);
          if (oldC) oldC.studentsCount = data.students[oldClassKey].length;
          if (newC) newC.studentsCount = data.students[newClassKey].length;
        }

        writeJsonFile(DATA_FILE, data);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, student, data }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 4. DELETE /api/students - Remove a student from class list
  if (pathname === '/api/students' && req.method === 'DELETE') {
    const studentId = parseInt(parsedUrl.query.id, 10);
    const classKey = (parsedUrl.query.classId || '').replace(/\s+/g, '');
    const data = readJsonFile(DATA_FILE, {});

    let removed = false;
    for (const key of Object.keys(data.students)) {
      if (!classKey || classKey === key) {
        const initialLength = data.students[key].length;
        data.students[key] = data.students[key].filter(s => s.id !== studentId);
        if (data.students[key].length < initialLength) {
          removed = true;
          const targetC = data.classes.find(c => c.id === key);
          if (targetC) targetC.studentsCount = data.students[key].length;
        }
      }
    }

    if (removed) {
      writeJsonFile(DATA_FILE, data);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, id: studentId, data }));
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Student not found to delete' }));
    }
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 4B. POST /api/teachers - Create / assign login credentials for a new teacher
  if (pathname === '/api/teachers' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        if (!data.teachers) data.teachers = [];

        const newTeacher = {
          id: `T${Date.now().toString().slice(-4)}`,
          username: (payload.username || payload.name.split(' ')[0]).toLowerCase().replace(/[^a-z0-9_.]/g, ''),
          password: payload.password || 'password123',
          departmentId: payload.departmentId || 'energy',
          name: payload.name.trim(),
          subject: payload.subject ? payload.subject.trim() : 'Instructor',
          formMasterOf: payload.formMasterOf || 'None',
          phone: payload.phone ? payload.phone.trim() : '',
          email: payload.email ? payload.email.trim() : '',
          status: 'Active',
          attendanceSubmittedToday: 0,
          lastActive: 'Just registered'
        };

        data.teachers.push(newTeacher);

        // If assigned as Form Master, update class
        if (newTeacher.formMasterOf && newTeacher.formMasterOf !== 'None') {
          const targetClass = data.classes.find(c => c.name === newTeacher.formMasterOf && c.departmentId === newTeacher.departmentId);
          if (targetClass) {
            targetClass.formMaster = newTeacher.name;
          }
        }

        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, teacher: newTeacher, data }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 4C. PUT /api/teachers - Update teacher credentials or form master assignment
  if (pathname === '/api/teachers' && req.method === 'PUT') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        if (!data.teachers) data.teachers = [];

        const teacher = data.teachers.find(t => t.id === payload.id);
        if (!teacher) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Teacher not found' }));
          return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
        }

        const oldFormMasterOf = teacher.formMasterOf;
        const oldDeptId = teacher.departmentId;

        teacher.name = payload.name.trim();
        teacher.username = payload.username.toLowerCase().trim();
        if (payload.password) teacher.password = payload.password.trim();
        teacher.departmentId = payload.departmentId || teacher.departmentId;
        teacher.subject = payload.subject ? payload.subject.trim() : teacher.subject;
        teacher.formMasterOf = payload.formMasterOf || 'None';
        teacher.phone = payload.phone ? payload.phone.trim() : teacher.phone;
        teacher.email = payload.email ? payload.email.trim() : teacher.email;

        // Update class form master assignment
        if (oldFormMasterOf && oldFormMasterOf !== 'None' && oldFormMasterOf !== teacher.formMasterOf) {
          const oldClass = data.classes.find(c => c.name === oldFormMasterOf && c.departmentId === oldDeptId);
          if (oldClass && oldClass.formMaster === teacher.name) {
            oldClass.formMaster = 'Pending Assignment';
          }
        }

        if (teacher.formMasterOf && teacher.formMasterOf !== 'None') {
          const newClass = data.classes.find(c => c.name === teacher.formMasterOf && c.departmentId === teacher.departmentId);
          if (newClass) {
            newClass.formMaster = teacher.name;
          }
        }

        writeJsonFile(DATA_FILE, data);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, teacher, data }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 4D. DELETE /api/teachers - Remove a teacher
  if (pathname === '/api/teachers' && req.method === 'DELETE') {
    const teacherId = parsedUrl.query.id;
    const data = readJsonFile(DATA_FILE, {});
    if (!data.teachers) data.teachers = [];

    const teacher = data.teachers.find(t => t.id === teacherId);
    if (teacher) {
      if (teacher.formMasterOf && teacher.formMasterOf !== 'None') {
        const cls = data.classes.find(c => c.name === teacher.formMasterOf && c.departmentId === teacher.departmentId);
        if (cls && cls.formMaster === teacher.name) cls.formMaster = 'Pending Assignment';
      }
      data.teachers = data.teachers.filter(t => t.id !== teacherId);
      writeJsonFile(DATA_FILE, data);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, id: teacherId, data }));
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Teacher not found to delete' }));
    }
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 5. POST /api/attendance - Record / save attendance
  if (pathname === '/api/attendance' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        let records = readJsonFile(ATTENDANCE_FILE, {});
        records[payload.key] = payload;
        writeJsonFile(ATTENDANCE_FILE, records);

        // Also append to teacher activity log in students.json
        const data = readJsonFile(DATA_FILE, {});
        if (!data.teacherActivity) data.teacherActivity = [];
        data.teacherActivity.unshift({
          id: `ACT-${Date.now()}`,
          teacher: payload.teacherName || "Admin / Teacher",
          class: payload.classId,
          period: payload.period,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          date: payload.date || '18 Nov 2026',
          present: payload.presentCount || 0,
          absent: payload.absentCount || 0,
          late: payload.lateCount || 0,
          status: "Completed"
        });
        writeJsonFile(DATA_FILE, data);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, saved: payload.key }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 6. POST /api/teachers/remind - Send alert to teacher
  if (pathname === '/api/teachers/remind' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: `Reminder successfully sent to ${payload.teacherName}` }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 7. POST /api/reports - Add a student report
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const reports = readJsonFile(path.join(__dirname, 'data', 'reports.json'), []);
        reports.push({
          id: Date.now(),
          studentId: payload.studentId,
          report: payload.report,
          date: payload.date || new Date().toISOString()
        });
        writeJsonFile(path.join(__dirname, 'data', 'reports.json'), reports);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 8. GET /api/reports - Retrieve reports (optional studentId filter)
  if (pathname.startsWith('/api/reports') && req.method === 'GET') {
    const query = url.parse(req.url, true).query;
    const all = readJsonFile(path.join(__dirname, 'data', 'reports.json'), []);
    const filtered = query.studentId ? all.filter(r => r.studentId == query.studentId) : all;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(filtered));
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 9. POST /api/followups - Add a follow‑up entry
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const followups = readJsonFile(path.join(__dirname, 'data', 'followup.json'), []);
        followups.push({
          id: Date.now(),
          studentId: payload.studentId,
          note: payload.note,
          dueDate: payload.dueDate
        });
        writeJsonFile(path.join(__dirname, 'data', 'followup.json'), followups);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 10. GET /api/followups - List follow‑ups (optional studentId)
  if (pathname.startsWith('/api/followups') && req.method === 'GET') {
    const query = url.parse(req.url, true).query;
    const all = readJsonFile(path.join(__dirname, 'data', 'followup.json'), []);
    const filtered = query.studentId ? all.filter(f => f.studentId == query.studentId) : all;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(filtered));
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 11. POST /api/exams - Record exam result
  if (pathname === '/api/exams' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const exams = readJsonFile(path.join(__dirname, 'data', 'exam_results.json'), []);
        exams.push({
          id: Date.now(),
          studentId: payload.studentId,
          subject: payload.subject,
          score: payload.score,
          date: payload.date || new Date().toISOString()
        });
        writeJsonFile(path.join(__dirname, 'data', 'exam_results.json'), exams);
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // 12. GET /api/exams - Retrieve exam results (optional studentId)
  if (pathname.startsWith('/api/exams') && req.method === 'GET') {
    const query = url.parse(req.url, true).query;
    const all = readJsonFile(path.join(__dirname, 'data', 'exam_results.json'), []);
    const filtered = query.studentId ? all.filter(e => e.studentId == query.studentId) : all;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(filtered));
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  // --- Static File Serving ---
  let safePath = pathname === '/' ? '/index.html' : pathname;
  let filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      filePath = path.join(PUBLIC_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(500);
        res.end('Server Error');
        return;

  // ----- New API endpoints for reports, follow‑ups, exam results -----

  // Helper to locate a student record by emis or id
  function findStudent(data, studentId) {
    for (const classKey of Object.keys(data.students)) {
      const stu = data.students[classKey].find(s => s.emis === studentId || s.id === studentId);
      if (stu) return { student: stu, classKey };
    }
    return null;
  }

  // ----- Reports -----
  // GET /api/reports?studentId=horseed-92k66
  if (pathname === '/api/reports' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.reports || []));
    return;
  }

  // POST /api/reports  { studentId, report: {...} }
  if (pathname === '/api/reports' && req.method === 'POST') {
    let body='';
    req.on('data',chunk=>{body+=chunk});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.reports)) found.student.reports = [];
        found.student.reports.push(payload.report);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, reports:found.student.reports}));
      } catch (err) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error: err.message}));
      }
    });
    return;
  }

  // ----- Follow‑ups -----
  // GET /api/followups?studentId=...
  if (pathname === '/api/followups' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.followUps || []));
    return;
  }

  // POST /api/followups { studentId, followUp: {...} }
  if (pathname === '/api/followups' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.followUps)) found.student.followUps = [];
        found.student.followUps.push(payload.followUp);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, followUps:found.student.followUps}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- Exam Results -----
  // GET /api/examResults?studentId=...
  if (pathname === '/api/examResults' && req.method === 'GET') {
    const studentId = parsedUrl.query.studentId;
    const data = readJsonFile(DATA_FILE, {});
    const found = findStudent(data, studentId);
    if (!found) {
      res.writeHead(404, {'Content-Type':'application/json'});
      res.end(JSON.stringify({error:'Student not found'}));
      return;
    }
    res.writeHead(200, {'Content-Type':'application/json'});
    res.end(JSON.stringify(found.student.examResults || []));
    return;
  }

  // POST /api/examResults { studentId, examResult: {...} }
  if (pathname === '/api/examResults' && req.method === 'POST') {
    let body='';
    req.on('data',c=>{body+=c});
    req.on('end',()=>{
      try {
        const payload = JSON.parse(body);
        const data = readJsonFile(DATA_FILE, {});
        const found = findStudent(data, payload.studentId);
        if (!found) throw new Error('Student not found');
        if (!Array.isArray(found.student.examResults)) found.student.examResults = [];
        found.student.examResults.push(payload.examResult);
        writeJsonFile(DATA_FILE, data);
        res.writeHead(201, {'Content-Type':'application/json'});
        res.end(JSON.stringify({success:true, examResults:found.student.examResults}));
      } catch (e) {
        res.writeHead(400, {'Content-Type':'application/json'});
        res.end(JSON.stringify({error:e.message}));
      }
    });
    return;
  }

  // ----- CSV Export for Exam Results -----
  // GET /api/export/examResults?classId=RE-F1
  if (pathname === '/api/export/examResults' && req.method === 'GET') {
    const classId = parsedUrl.query.classId;
    const data = readJsonFile(DATA_FILE, {});
    const students = data.students[classId] || [];
    const header = ['studentId','class','exam','year','formMaster','subjects','total','percentage','rank'];
    let csv = header.join(',') + '\n';
    for (const s of students) {
      for (const er of s.examResults || []) {
        const row = [
          s.emis || s.id,
          s.class,
          er.exam || '',
          er.year || '',
          er.formMaster || '',
          JSON.stringify(er.subjects||{}).replace(/"/g,'""'),
          er.total || '',
          er.percentage || '',
          er.rank || ''
        ];
        csv += row.map(v=>`"${v}"`).join(',') + '\n';
      }
    }
    res.writeHead(200, {'Content-Type':'text/csv','Content-Disposition':'attachment; filename="exam_results.csv"'});
    res.end(csv);
    return;
  }
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    });
  });
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`=====================================================`);
    console.log(`JUBALAND TECHNICAL SECONDARY SCHOOL - ATTENDANCE APP`);
    console.log(`Server is running at: http://localhost:${PORT}`);
    console.log(`Network access at:    http://127.0.0.1:${PORT}`);
    console.log(`=====================================================`);
  });
}

module.exports = handleRequest;
module.exports.server = server;
