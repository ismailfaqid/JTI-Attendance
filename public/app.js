/**
 * JUBALAND TECHNICAL SECONDARY SCHOOL
 * Attendance Management & Multi-Department System
 * Clean Classes: CLASS 1, CLASS 2
 * Department Admin Feature: Assign Login Credentials & Form Master Roles to Teachers
 */

// --- Somali / English Translations ---
const i18n = {
  en: {
    schoolName: "JUBALAND TECHNICAL INSTITUTE",
    schoolInstitute: "JUBBALAND TECHNICAL INSTITUTE",
    schoolMotto: "UNLEASHING YOUTH POTENTIALS",
    schoolSomali: "DUGSIGA FAARSAMADA GACANTA EE JUBALAND",
    schoolSub: "Technical Secondary School · Kismayo, Somalia",
    schoolSystem: "School Management System",
    teacher: "Teacher",
    admin: "Admin",
    dashboard: "Dashboard",
    myClass: "My class",
    attendance: "Attendance",
    studentsDirectory: "Students Management",
    teachersActivity: "Teachers & Credentials",
    attendanceMonitor: "Attendance Monitor",
    registerStudent: "Register New Student",
    assignTeacher: "Assign Teacher Credentials",
    logout: "Log out",
    takeAttendance: "Take attendance",
    greeting: "subax wanaagsan",
    greetingSub: "Here is your department dashboard for 2026/2027.",
    myClassLabel: "My class",
    classesITeach: "Department Classes",
    studentsITeach: "Students I Teach",
    presentToday: "Present today",
    absentSickToday: "Absent / sick today",
    officeReminder: "The office reminds you to enter missing marks",
    formMasterNotice: "You are the form master of",
    formMasterSub: "Periods recorded across class today",
    openMyClass: "Open my class",
    absentOrSickTitle: "Absent or sick today in my class",
    noAbsences: "No absences recorded today in this class.",
    signInTitle: "Sign in",
    signInSub: "Soo gal · Select your department and your user account to proceed.",
    username: "Username",
    password: "Password",
    signInBtn: "Sign in to Portal",
    allPresent: "All present",
    allAbsent: "All absent",
    saveAttendance: "Save attendance",
    recentDaysTitle: "Recent days this class, all periods",
    print: "Print",
    excel: "Excel",
    editStudent: "Edit Student",
    deleteStudent: "Remove Student",
    confirmDelete: "Are you sure you want to remove this record?"
  },
  so: {
    schoolName: "DUGSIGA SARE EE FAARSAMADA GACANTA JUBALAND",
    schoolInstitute: "MACHADKA FARSAMADA GACANTA JUBALAND (JTI)",
    schoolMotto: "KALA SOO SAARIDDA KARTIIDA DHALLINYARADA",
    schoolSomali: "JUBALAND TECHNICAL SECONDARY SCHOOL",
    schoolSub: "Dugsiga Sare ee Farsamada · Kismaayo, Soomaaliya",
    schoolSystem: "Nidaamka Maamulka Dugsiga",
    teacher: "Macallin",
    admin: "Maamule (Admin)",
    dashboard: "Bogga Hore",
    myClass: "Fasalkayga",
    attendance: "Xaadirinta",
    studentsDirectory: "Maamulka Ardayda",
    teachersActivity: "Macallimiinta & Akoonnada",
    attendanceMonitor: "Kormeerka Xaadirinta",
    registerStudent: "Diiwaangeli Arday Cusub",
    assignTeacher: "Sii Akoon Macallin Cusub",
    logout: "Ka bax",
    takeAttendance: "Qaado Xaadirin",
    greeting: "Fiid wanaagsan",
    greetingSub: "Kani waa xarunta waxdhigista ee waaxdaada 2026/2027.",
    myClassLabel: "Fasalkayga",
    classesITeach: "Fasallada Waaxda",
    studentsITeach: "Ardayda aan wax baro",
    presentToday: "Jooga maanta",
    absentSickToday: "Maqan / Xanuun",
    officeReminder: "Xafiisku wuxuu ku xusuusinayaa inaad galiso dhibcaha maqan",
    formMasterNotice: "Waxaad tahay hormuudka",
    formMasterSub: "Xiisadaha la qaatay fasalka maanta",
    openMyClass: "Fur fasalkayga",
    absentOrSickTitle: "Ardayda maqan ama xanuunsan fasalka",
    noAbsences: "Ma jiraan arday maqan ama xanuunsan fasalka maanta.",
    signInTitle: "Soo Gal",
    signInSub: "Dooro waaxdaada iyo akoonkaaga si aad u gasho.",
    username: "Magaca Isticmaalaha",
    password: "Erayga Sirta ah",
    signInBtn: "Gal Nidaamka",
    allPresent: "Dhammaan Jooga",
    allAbsent: "Dhammaan Maqan",
    saveAttendance: "Keydi Xaadirinta",
    recentDaysTitle: "Maalmihii ugu dambeeyay fasalkan, dhammaan xiisadaha",
    print: "Daabac",
    excel: "Soo deji Excel",
    editStudent: "Wax ka baddal Ardayga",
    deleteStudent: "Ka saar Ardayga",
    confirmDelete: "Ma hubtaa inaad ka saareyso liiska?"
  }
};

let currentLang = 'en';

// Current Logged In User State
let currentUser = {
  role: 'admin', // 'admin' or 'teacher'
  departmentId: 'energy', // 'energy' or 'agri'
  username: "admin.energy",
  name: "Eng. ISMAIL ALI MOHAMUD",
  title: "Head of Renewable Energy Department",
  classMaster: null,
  subject: "Renewable Energy"
};

let appState = {
  view: 'signin', // 'signin' | 'dashboard' | 'my-class' | 'attendance' | 'admin-dashboard' | 'admin-students' | 'admin-teachers' | 'admin-monitor'
  selectedClass: 'CLASS 1',
  selectedPeriod: 'P3',
  selectedDate: '2026-11-18',
  departments: [],
  classes: [],
  students: {},
  teachers: [],
  teacherActivity: [],
  history: {},
  currentMarks: {},
  searchQuery: '',
  activeTab: 'today',
  activeClassFilter: 'ALL',

  // Sign-in UI state
  loginRole: 'admin', // 'admin' | 'teacher'
  loginDept: 'energy', // 'energy' | 'agri'

  // Modals state
  showRegisterModal: false,
  showEditModal: false,
  studentToEdit: null,
  studentToDelete: null,

  // Teacher credentials modal state
  showTeacherModal: false,
  teacherToEdit: null,
  teacherToDelete: null,

  // Follow-up modal state
  showFollowUpModal: false,
  followUpStudent: null,

  // Mobile navigation drawer state
  mobileMenuOpen: false
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// --------------------------------------------------------------------------
// Initialization
// --------------------------------------------------------------------------
async function initApp() {
  await loadServerData();

  // Load saved attendance marks (keep server records authoritative when present)
  const savedMarks = localStorage.getItem('jubaland_attendance_marks');
  if (savedMarks) {
    try {
      const parsed = JSON.parse(savedMarks);
      if (parsed && typeof parsed === 'object') {
        appState.currentMarks = { ...parsed, ...appState.currentMarks };
      }
    } catch (e) { }
  }

  // Check login session
  const session = localStorage.getItem('jubaland_session');
  const savedUser = localStorage.getItem('jubaland_user');

  if (session && savedUser) {
    try {
      currentUser = JSON.parse(savedUser);
      if (currentUser.role === 'admin') {
        appState.view = 'admin-dashboard';
      } else {
        appState.view = 'dashboard';
        const tClasses = getTeacherClasses();
        if (tClasses.length > 0) {
          appState.selectedClass = currentUser.classMaster || tClasses[0].name;
        }
      }
    } catch (e) {
      appState.view = 'signin';
    }
  } else {
    appState.view = 'signin';
  }

  initDefaultMarks(appState.selectedClass, 'P3');
  renderApp();
}

const LOCAL_STORAGE_KEY = 'jti_school_data_v1';
const LOCAL_MUTATION_FLAG = 'jti_has_local_mutations';

function syncCurrentUserWithTeachers() {
  if (!currentUser || currentUser.role !== 'teacher' || !Array.isArray(appState.teachers) || appState.teachers.length === 0) {
    return;
  }
  const matched = appState.teachers.find(t =>
    String(t.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase() &&
    t.departmentId === currentUser.departmentId
  ) || appState.teachers.find(t =>
    String(t.username || '').toLowerCase() === String(currentUser.username || '').toLowerCase()
  );
  if (matched) {
    currentUser.departmentId = matched.departmentId;
    currentUser.name = matched.name;
    currentUser.subject = matched.subject || 'Instructor';
    currentUser.title = `Instructor · ${currentUser.subject}`;
    currentUser.classMaster = matched.formMasterOf && matched.formMasterOf !== 'None' ? matched.formMasterOf : null;
    try {
      localStorage.setItem('jubaland_user', JSON.stringify(currentUser));
    } catch (e) { }
  }
}

function applySchoolData(data, persistLocally = false) {
  if (!data || typeof data !== 'object') return;
  if (data.departments) appState.departments = data.departments;
  if (data.classes) appState.classes = data.classes;
  if (data.students) appState.students = data.students;
  if (data.teachers) appState.teachers = data.teachers;
  if (data.teacherActivity) appState.teacherActivity = data.teacherActivity;
  if (data.history) appState.history = data.history;
  if (data.attendanceRecords && typeof data.attendanceRecords === 'object') {
    appState.currentMarks = { ...appState.currentMarks, ...data.attendanceRecords };
  }

  // Keep class formMaster aligned with teacher assignments
  (appState.classes || []).forEach(c => {
    if (!c.formMaster || c.formMaster === 'None' || c.formMaster === 'Pending Assignment') {
      const assigned = (appState.teachers || []).find(t =>
        t.departmentId === c.departmentId &&
        String(t.formMasterOf || '').toLowerCase() === String(c.name || '').toLowerCase()
      );
      if (assigned) c.formMaster = assigned.name;
    }
  });

  syncCurrentUserWithTeachers();

  if (persistLocally) {
    try {
      localStorage.setItem(LOCAL_MUTATION_FLAG, '1');
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({
        departments: appState.departments,
        classes: appState.classes,
        students: appState.students,
        teachers: appState.teachers,
        teacherActivity: appState.teacherActivity,
        history: appState.history,
        attendanceRecords: appState.currentMarks
      }));
    } catch (e) {
      console.warn('Could not persist to localStorage', e);
    }
  }
}

async function loadServerData() {
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';

  try {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (res.ok) {
      const backend = res.headers.get('X-Storage-Backend');
      const data = await res.json();
      if (backend === 'supabase' || backend === 'supabase-postgres' || isLocal) {
        try { localStorage.removeItem(LOCAL_MUTATION_FLAG); } catch (e) { }
        applySchoolData(data, false);
        return;
      }
      // Ephemeral /tmp fallback: prefer localStorage only if user saved changes in this browser
      try {
        const hasMutations = localStorage.getItem(LOCAL_MUTATION_FLAG) === '1';
        const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (hasMutations && cached) {
          applySchoolData(JSON.parse(cached), false);
          return;
        }
      } catch (e) {
        console.warn('Could not read localStorage cache', e);
      }
      applySchoolData(data, false);
      return;
    }
  } catch (err) {
    console.warn("Could not load /api/data", err);
  }

  if (!isLocal) {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) applySchoolData(JSON.parse(cached), false);
    } catch (e) { }
  }
}

function initDefaultMarks(classId, periodId) {
  const key = `${currentUser.departmentId}_${classId}_${periodId}_${appState.selectedDate}`;
  if (!appState.currentMarks[key]) {
    appState.currentMarks[key] = {};
    const matchingClass = appState.classes.find(c => c.name === classId && c.departmentId === currentUser.departmentId);
    if (matchingClass) {
      const students = appState.students[matchingClass.id] || [];
      students.forEach(s => {
        appState.currentMarks[key][s.id] = 'present';
      });
    }
  }
}

function setLanguage(lang) {
  currentLang = lang;
  renderApp();
}

function toggleMobileMenu() {
  appState.mobileMenuOpen = !appState.mobileMenuOpen;
  renderApp();
}

function closeMobileMenu() {
  if (appState.mobileMenuOpen) {
    appState.mobileMenuOpen = false;
    renderApp();
  }
}

function navigateTo(view, classId) {
  appState.view = view;
  appState.mobileMenuOpen = false;
  if (classId) {
    appState.selectedClass = classId;
    initDefaultMarks(classId, appState.selectedPeriod);
  } else if (view === 'my-class' && currentUser.role === 'teacher' && currentUser.classMaster) {
    appState.selectedClass = currentUser.classMaster;
    initDefaultMarks(currentUser.classMaster, appState.selectedPeriod);
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
  renderApp();
}

// --------------------------------------------------------------------------
// Scoped Queries (Strict Department Isolation)
// --------------------------------------------------------------------------
function getDepartmentClasses() {
  const deptId = currentUser.departmentId || 'energy';
  const filtered = appState.classes.filter(c => c.departmentId === deptId);
  if (filtered.length > 0) return filtered;

  const prefix = deptId === 'agri' ? 'AG' : 'RE';
  const deptName = deptId === 'agri' ? 'Agriculture' : 'Renewable Energy';
  return [
    { id: `${prefix}-F1`, departmentId: deptId, departmentName: deptName, name: 'Form 1' },
    { id: `${prefix}-L2`, departmentId: deptId, departmentName: deptName, name: 'Level 2' },
    { id: `${prefix}-L3`, departmentId: deptId, departmentName: deptName, name: 'Level 3' },
    { id: `${prefix}-L4`, departmentId: deptId, departmentName: deptName, name: 'Level 4' }
  ];
}

function getTeacherClasses() {
  const filtered = appState.classes.filter(c => c.departmentId === currentUser.departmentId);
  return filtered.length > 0 ? filtered : getDepartmentClasses();
}

function getDepartmentTeachers() {
  return appState.teachers.filter(t => t.departmentId === currentUser.departmentId);
}

function getDepartmentStudents() {
  const deptClasses = getDepartmentClasses();
  let list = [];
  deptClasses.forEach(cls => {
    const arr = appState.students[cls.id] || [];
    arr.forEach(s => {
      list.push({ ...s, classKey: cls.id, className: cls.name || s.class || 'Form 1' });
    });
  });
  return list;
}

function getDepartmentActivity() {
  return appState.teacherActivity.filter(act => act.departmentId === currentUser.departmentId);
}

// --------------------------------------------------------------------------
// Authentication & Role Pickers
// --------------------------------------------------------------------------
function setLoginRoleAndDept(role, deptId) {
  appState.loginRole = role;
  appState.loginDept = deptId;
  const uInput = document.getElementById('loginUsername');

  if (role === 'admin') {
    if (deptId === 'energy') {
      if (uInput) uInput.value = 'admin.energy';
    } else {
      if (uInput) uInput.value = 'admin.agri';
    }
  } else if (role === 'teacher') {
    const deptTeachers = appState.teachers.filter(t => t.departmentId === deptId);
    if (deptTeachers.length > 0 && uInput) {
      uInput.value = deptTeachers[0].username || deptTeachers[0].id;
    }
  }
  renderApp();
}

function pickTeacherAccount(username, deptId) {
  const teacher = appState.teachers.find(t => (t.username === username || t.id === username) && t.departmentId === deptId);
  if (!teacher) return;

  const uInput = document.getElementById('loginUsername');
  const pInput = document.getElementById('loginPassword');
  if (uInput) uInput.value = teacher.username || teacher.id;
  if (pInput) pInput.value = teacher.password || 'password123';

  currentUser = {
    role: 'teacher',
    departmentId: teacher.departmentId,
    username: teacher.username || teacher.id,
    name: teacher.name,
    title: `Instructor · ${teacher.subject}`,
    classMaster: teacher.formMasterOf !== 'None' ? teacher.formMasterOf : null,
    subject: teacher.subject
  };

  appState.loginRole = 'teacher';
  appState.loginDept = deptId;
  renderApp();
}

function pickAdminAccount(deptId) {
  appState.loginRole = 'admin';
  appState.loginDept = deptId;

  if (deptId === 'energy') {
    currentUser = {
      role: 'admin',
      departmentId: 'energy',
      username: 'admin.energy',
      name: 'Eng. ISMAIL ALI MOHAMUD',
      title: 'Head of Renewable Energy Department',
      classMaster: null,
      subject: 'Renewable Energy'
    };
  } else {
    currentUser = {
      role: 'admin',
      departmentId: 'agri',
      username: 'admin.agri',
      name: 'Mr. JIBRIL MOHAMED',
      title: 'Head of Agriculture Department',
      classMaster: null,
      subject: 'Agriculture'
    };
  }

  const uInput = document.getElementById('loginUsername');
  const pInput = document.getElementById('loginPassword');
  if (uInput) uInput.value = currentUser.username;
  if (pInput) pInput.value = 'password123';
  renderApp();
}

async function handleLogin(e) {
  if (e) e.preventDefault();
  const username = (document.getElementById('loginUsername') ? document.getElementById('loginUsername').value : '').trim().toLowerCase();
  const password = (document.getElementById('loginPassword') ? document.getElementById('loginPassword').value : '').trim();
  const deptId = appState.loginDept;

  let authenticatedUser = null;
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, departmentId: deptId, role: appState.loginRole })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.user) authenticatedUser = data.user;
    } else if (res.status === 400 || res.status === 401 || res.status === 403) {
      const errData = await res.json().catch(() => ({}));
      showToast(errData.error || 'Invalid username or password');
      return;
    }
  } catch (err) {
    console.warn('Login API unavailable, falling back to local check', err);
  }

  if (authenticatedUser) {
    currentUser = authenticatedUser;
  } else {
    // Offline fallback against locally loaded data
    const matchedTeacher = appState.teachers.find(t =>
      (String(t.username || '').toLowerCase() === username || String(t.name || '').toLowerCase() === username) &&
      t.departmentId === deptId
    ) || appState.teachers.find(t => String(t.username || '').toLowerCase() === username);

    const matchedDept = (appState.departments || []).find(d =>
      String(d.adminUsername || '').toLowerCase() === username
    );

    if (matchedTeacher && (!matchedDept || appState.loginRole === 'teacher')) {
      if (matchedTeacher.password && !String(matchedTeacher.password).startsWith('scrypt$') && matchedTeacher.password !== password) {
        showToast('Invalid username or password');
        return;
      }
      currentUser = {
        role: 'teacher',
        departmentId: matchedTeacher.departmentId,
        username: matchedTeacher.username,
        name: matchedTeacher.name,
        title: `Instructor · ${matchedTeacher.subject}`,
        classMaster: matchedTeacher.formMasterOf !== 'None' ? matchedTeacher.formMasterOf : null,
        subject: matchedTeacher.subject
      };
    } else if (username.includes('admin') || appState.loginRole === 'admin') {
      if (matchedDept && matchedDept.adminPassword && !String(matchedDept.adminPassword).startsWith('scrypt$') && matchedDept.adminPassword !== password) {
        showToast('Invalid username or password');
        return;
      }
      pickAdminAccount(matchedDept ? matchedDept.id : deptId);
    } else {
      showToast('Invalid username or password');
      return;
    }
  }

  localStorage.setItem('jubaland_session', 'active');
  localStorage.setItem('jubaland_role', currentUser.role);
  localStorage.setItem('jubaland_dept', currentUser.departmentId);
  localStorage.setItem('jubaland_user', JSON.stringify(currentUser));

  const deptLabel = currentUser.departmentId === 'energy' ? '⚡ Renewable Energy' : '🌱 Agriculture';
  showToast(`Welcome ${currentUser.name} (${deptLabel})`);

  if (currentUser.role === 'admin') {
    navigateTo('admin-dashboard');
  } else {
    const tClasses = getTeacherClasses();
    appState.selectedClass = currentUser.classMaster || (tClasses.length > 0 ? tClasses[0].name : 'Form 1');
    navigateTo('dashboard');
  }
}

function handleLogout() {
  localStorage.removeItem('jubaland_session');
  localStorage.removeItem('jubaland_role');
  localStorage.removeItem('jubaland_dept');
  localStorage.removeItem('jubaland_user');
  navigateTo('signin');
}

// --------------------------------------------------------------------------
// Core Views Rendering
// --------------------------------------------------------------------------
function renderApp() {
  const root = document.getElementById('app');
  if (!root) return;

  const t = i18n[currentLang];

  if (appState.view === 'signin') {
    root.innerHTML = renderSignInView(t);
    return;
  }

  root.innerHTML = `
    <div class="app-container">
      ${appState.mobileMenuOpen ? '<div class="sidebar-backdrop" onclick="closeMobileMenu()"></div>' : ''}
      ${renderSidebar(t)}
      <div class="main-wrapper">
        ${renderTopBar(t)}
        <div class="content-area">
          ${appState.view === 'admin-dashboard' ? renderAdminDashboardView(t) : ''}
          ${appState.view === 'admin-students' ? renderAdminStudentsView(t) : ''}
          ${appState.view === 'admin-teachers' ? renderAdminTeachersView(t) : ''}
          ${appState.view === 'admin-monitor' ? renderAdminMonitorView(t) : ''}
          ${appState.view === 'dashboard' ? renderDashboardView(t) : ''}
          ${appState.view === 'my-class' ? renderMyClassView(t) : ''}
          ${appState.view === 'attendance' ? renderAttendanceView(t) : ''}
        </div>
      </div>
    </div>

    <!-- Modals Container -->
    ${appState.showRegisterModal ? renderRegisterStudentModal(t) : ''}
    ${appState.showEditModal ? renderEditStudentModal(t) : ''}
    ${appState.studentToDelete ? renderDeleteConfirmModal(t) : ''}
    ${appState.showTeacherModal ? renderTeacherModal(t) : ''}
    ${appState.teacherToDelete ? renderDeleteTeacherModal(t) : ''}
    ${appState.showFollowUpModal ? renderFollowUpModal(t) : ''}
  `;
}

// --------------------------------------------------------------------------
// View: Sign In Screen (Clean Department & Teacher Picker)
// --------------------------------------------------------------------------
function renderSignInView(t) {
  const isEnergy = appState.loginDept === 'energy';
  const currentDeptTeachers = appState.teachers.filter(teacher => teacher.departmentId === appState.loginDept);

  return `
    <div class="signin-page">
      <!-- Left Column (Royal Navy Blue with watermark) -->
      <div class="signin-left">
        <div class="signin-system-tag">
          <span>🏫</span> ${t.schoolSystem}
        </div>

        <div class="signin-hero">
          <img src="/logo.jpg" alt="School Crest" class="signin-hero-logo" />
          <h1 class="signin-school-title">JUBALAND TECHNICAL INSTITUTE</h1>
          <div class="signin-school-somali">${t.schoolSomali}</div>
          <div class="signin-school-motto">★ ${t.schoolMotto} ★</div>
          <div class="signin-school-sub">
            ⚡ Renewable Energy Department &nbsp;|&nbsp; 🌱 Agriculture Department
          </div>
        </div>

        <div class="signin-left-footer">
          kismayo-technical · info@jubalandtech.edu.so · +252 61 0667835
        </div>
      </div>

      <!-- Right Column -->
      <div class="signin-right">
        <div class="signin-top-nav">
          <select class="lang-select" onchange="setLanguage(this.value)" style="color: #1e293b; border-color: #cbd5e1; background: #ffffff;">
            <option value="en" ${currentLang === 'en' ? 'selected' : ''}>English ▾</option>
            <option value="so" ${currentLang === 'so' ? 'selected' : ''}>Af-Soomaali ▾</option>
          </select>
        </div>

        <div class="signin-card" style="max-width: 480px;">
          <h2 class="signin-title">${t.signInTitle}</h2>
          <div class="signin-sub">Select your department and log in using your assigned credentials.</div>

          <!-- Step 1: Department Selector -->
          <div style="margin-bottom: 16px;">
            <label class="input-label" style="font-weight: 700; color: #1e293b;">1. Choose Department:</label>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
              <button type="button" 
                      class="dept-switch-btn ${isEnergy ? 'dept-energy' : ''}" 
                      style="justify-content: center; padding: 10px; border-width: 2px; ${isEnergy ? 'border-color: #0284c7; font-weight: 800;' : ''}"
                      onclick="setLoginRoleAndDept('${appState.loginRole}', 'energy')">
                <span style="font-size: 16px;">⚡</span>
                <span>Renewable Energy</span>
              </button>

              <button type="button" 
                      class="dept-switch-btn ${!isEnergy ? 'dept-agri' : ''}" 
                      style="justify-content: center; padding: 10px; border-width: 2px; ${!isEnergy ? 'border-color: #16a34a; font-weight: 800;' : ''}"
                      onclick="setLoginRoleAndDept('${appState.loginRole}', 'agri')">
                <span style="font-size: 16px;">🌱</span>
                <span>Agriculture</span>
              </button>
            
           </div>
          </div>

          <!-- Step 2: Role Selector -->
          <div style="margin-bottom: 16px;">
            <label class="input-label" style="font-weight: 700; color: #1e293b;">2. Account Type:</label>
            <div style="display: flex; gap: 8px;">
              <button type="button" 
                      class="tab-btn ${appState.loginRole === 'admin' ? 'active' : ''}" 
                      style="flex: 1; justify-content: center; padding: 8px;"
                      onclick="pickAdminAccount('${appState.loginDept}')">
                👑 Department Admin
              </button>
              <button type="button" 
                      class="tab-btn ${appState.loginRole === 'teacher' ? 'active' : ''}" 
                      style="flex: 1; justify-content: center; padding: 8px;"
                      onclick="setLoginRoleAndDept('teacher', '${appState.loginDept}')">
                👨‍🏫 Department Teacher
              </button>
            
           </div>
          </div>

          <!-- Step 3: Fast Switcher for Teachers in THIS Department ONLY -->
          ${appState.loginRole === 'teacher' ? `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 18px;">
              <div style="font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase; margin-bottom: 8px;">
                ${isEnergy ? '⚡ Instructors in Renewable Energy' : '🌱 Instructors in Agriculture'}:
              
           </div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                ${currentDeptTeachers.map(tch => `
                  <button type="button" 
                          class="role-pill-btn" 
                          style="text-align: left; justify-content: flex-start; padding: 7px 10px; border: 1px solid #cbd5e1; background: #ffffff;"
                          onclick="pickTeacherAccount('${tch.username}', '${tch.departmentId}')">
                    <span style="font-weight: 700; color: #0f172a;">${tch.name}</span>
                    <span style="font-size: 11px; color: #64748b; margin-left: 6px;">
                      (${tch.formMasterOf !== 'None' ? `Form Master: ${tch.formMasterOf}` : tch.subject})
                    </span>
                  </button>
                `).join('')}
              
           </div>
            
           </div>
          ` : `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 18px;">
              <div style="font-size: 11.5px; font-weight: 700; color: #475569; text-transform: uppercase;">
                ${isEnergy ? '⚡ Administrator: Eng. Ismail Ali Mohamud' : '🌱 Administrator: Mr. Jibril Mohamed Sheikh'}
              
           </div>
              <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
                Can assign login credentials for teachers and assign Form Master classes.
              
           </div>
            
           </div>
          `}

          <!-- Sign-In Form -->
          <form onsubmit="handleLogin(event)">
            <div>
              <label class="input-label">${t.username}</label>
              <div class="input-with-icon">
                <span class="input-icon">👤</span>
                <input type="text" id="loginUsername" class="custom-input" value="${currentUser.username}" required />
              
           </div>
            
           </div>

            <div>
              <label class="input-label">${t.password}</label>
              <div class="input-with-icon">
                <span class="input-icon">🔒</span>
                <input type="password" id="loginPassword" class="custom-input" value="password123" required />
                <span style="position: absolute; right: 14px; cursor: pointer; color: #94a3b8;" onclick="togglePasswordVisibility()">👁</span>
              
           </div>
            
           </div>

            <button type="submit" class="btn-signin">
              <span>➜]</span> ${t.signInBtn}
            </button>
          </form>

          <div class="signin-footnote">
            © 2026 JUBALAND TECHNICAL SECONDARY SCHOOL · Clean Department Portal
          </div>
        </div>

        <div class="dev-footer">
          <div>System developed by <strong>ENG.ISMAIL ALI</strong></div>
          <div style="margin-top: 4px; color: #94a3b8;">
            📞 +252610667835 &nbsp;|&nbsp; ✉ info@jtiict.com &nbsp;|&nbsp; 🌐 JTIict.com
          </div>
        </div>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// Sidebar Component
// --------------------------------------------------------------------------
function renderSidebar(t) {
  const isAdmin = currentUser.role === 'admin';
  const isEnergy = currentUser.departmentId === 'energy';

  return `
    <aside class="sidebar ${appState.mobileMenuOpen ? 'open' : ''}">
      <div class="sidebar-header">
        <img src="/logo.jpg" alt="Crest" class="sidebar-logo" />
        <div class="sidebar-school-info">
          <div class="sidebar-school-name">JUBALAND TECHNICAL</div>
          <div class="sidebar-school-sub">${t.schoolMotto}</div>
        </div>
        <button type="button" class="sidebar-close-btn" onclick="closeMobileMenu()" aria-label="Close menu">✕</button>
      </div>

      <!-- Department Identification Badge -->
      <div style="padding: 12px 14px; background: rgba(0,0,0,0.22); border-bottom: 1px solid rgba(255,255,255,0.08);">
        <div style="font-size: 9.5px; color: #cbd5e1; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">
          ${isAdmin ? '👑 ADMIN DEPARTMENT:' : '👨‍🏫 INSTRUCTOR DEPARTMENT:'}
        </div>
        <div style="margin-top: 5px;">
          <span class="dept-pill ${isEnergy ? 'dept-energy' : 'dept-agri'}" style="font-size: 11px;">
            ${isEnergy ? '⚡ Renewable Energy' : '🌱 Agriculture'}
          </span>
        </div>
      </div>

      <div class="sidebar-nav-section-title">
        ${isAdmin ? 'ADMIN CONTROL' : 'TEACHER MENU'}
      </div>

      <nav class="sidebar-nav">
        ${isAdmin ? `
          <div class="nav-link ${appState.view === 'admin-dashboard' ? 'active' : ''}" onclick="navigateTo('admin-dashboard')">
            <span class="nav-icon">📊</span>
            <span>Department Dashboard</span>
          </div>
          <div class="nav-link ${appState.view === 'admin-students' ? 'active' : ''}" onclick="navigateTo('admin-students')">
            <span class="nav-icon">👥</span>
            <span>Students Directory</span>
          </div>
          <div class="nav-link ${appState.view === 'admin-teachers' ? 'active' : ''}" onclick="navigateTo('admin-teachers')">
            <span class="nav-icon">👨‍🏫</span>
            <span>Teachers & Credentials</span>
          </div>
          <div class="nav-link ${appState.view === 'admin-monitor' ? 'active' : ''}" onclick="navigateTo('admin-monitor')">
            <span class="nav-icon">📈</span>
            <span>Attendance Monitor</span>
          </div>
          <div class="nav-link ${appState.view === 'attendance' ? 'active' : ''}" onclick="navigateTo('attendance')">
            <span class="nav-icon">📝</span>
            <span>Take/Override Attendance</span>
          </div>
        ` : `
          <div class="nav-link ${appState.view === 'dashboard' ? 'active' : ''}" onclick="navigateTo('dashboard')">
            <span class="nav-icon">📊</span>
            <span>${t.dashboard}</span>
          </div>
          <div class="nav-link ${appState.view === 'my-class' ? 'active' : ''}" onclick="navigateTo('my-class')">
            <span class="nav-icon">🏫</span>
            <span>${t.myClass}</span>
          </div>
          <div class="nav-link ${appState.view === 'attendance' ? 'active' : ''}" onclick="navigateTo('attendance')">
            <span class="nav-icon">📝</span>
            <span>${t.attendance}</span>
          </div>
        `}
      </nav>

      <div class="sidebar-footer">
        <div class="user-profile-widget">
          <div class="user-avatar">${isEnergy ? '⚡' : '🌱'}</div>
          <div class="user-details">
            <div class="user-name">${currentUser.name}</div>
            <div class="user-role">${currentUser.title}</div>
          </div>
        </div>

        <div class="sidebar-actions">
          <select class="lang-select" onchange="setLanguage(this.value)">
            <option value="en" ${currentLang === 'en' ? 'selected' : ''}>English ▾</option>
            <option value="so" ${currentLang === 'so' ? 'selected' : ''}>Soomaali ▾</option>
          </select>
          <button class="btn-logout" onclick="handleLogout()">
            <span>[→</span> ${t.logout}
          </button>
        </div>
      </div>
    </aside>
  `;
}

// --------------------------------------------------------------------------
// Top Bar Component
// --------------------------------------------------------------------------
function renderTopBar(t) {
  const isAdmin = currentUser.role === 'admin';
  const isEnergy = currentUser.departmentId === 'energy';

  return `
    <header class="top-bar">
      <div class="top-bar-left">
        <button type="button" class="mobile-menu-btn" onclick="toggleMobileMenu()" aria-label="Open navigation menu">
          ☰
        </button>
        <div class="mobile-brand">
          <img src="/logo.jpg" alt="JTI" class="mobile-brand-logo" />
          <span class="mobile-brand-name">JTI</span>
        </div>
        <div class="top-bar-title-group">
          <div class="breadcrumbs">
            <span>${isAdmin ? 'Department Admin' : 'Department Instructor'}</span>
            <span>/</span>
            <span class="dept-pill ${isEnergy ? 'dept-energy' : 'dept-agri'}">
              ${isEnergy ? '⚡ Renewable Energy' : '🌱 Agriculture'}
            </span>
          </div>
          <div class="breadcrumb-active">
            <span>${currentUser.name}</span>
            <span class="breadcrumb-role-sub">
              (${currentUser.classMaster ? `Form Master of ${currentUser.classMaster}` : (currentUser.subject || currentUser.title)})
            </span>
          </div>
        </div>
      </div>

      <div class="top-bar-right">
        <div class="pill-badge">
          <span>📅</span> 2026/2027
        </div>
        <div class="pill-badge">
          <span>🕒</span> Wed, 18 Nov 2026
        </div>

        ${isAdmin ? `
          <button class="btn-blue" style="background-color: #047857;" onclick="openRegisterModal()">
            <span>➕</span> ${t.registerStudent}
          </button>
          <button class="btn-dark" onclick="openTeacherModal()">
            <span>👨‍🏫</span> ${t.assignTeacher}
          </button>
        ` : `
          <button class="btn-blue" style="background-color: #047857;" onclick="openRegisterModal()">
            <span>➕</span> ${t.registerStudent}
          </button>
          <button class="btn-blue" onclick="navigateTo('attendance')">
            <span>📝</span> ${t.takeAttendance}
          </button>
        `}
      </div>
    </header>
  `;
}

// --------------------------------------------------------------------------
// View: TEACHER DASHBOARD (Clean Classes: CLASS 1 & CLASS 2)
// --------------------------------------------------------------------------
function renderDashboardView(t) {
  const isEnergy = currentUser.departmentId === 'energy';
  const myClasses = getTeacherClasses();
  const deptStudents = getDepartmentStudents();
  const totalStudents = deptStudents.length;
  const myClassObj = myClasses.find(c => c.name === currentUser.classMaster) || myClasses[0];
  const myClassStudents = myClassObj ? (appState.students[myClassObj.id] || []) : [];

  // Compute present / absent / sick from currentMarks for selectedDate + selectedPeriod
  const activeKey = myClassObj
    ? `${currentUser.departmentId}_${myClassObj.name}_${appState.selectedPeriod}_${appState.selectedDate}`
    : '';
  const marks = (activeKey && appState.currentMarks[activeKey]) || {};
  let presentToday = 0;
  const absentOrSickList = [];
  myClassStudents.forEach(s => {
    const status = marks[s.id] || 'present';
    if (status === 'present' || status === 'late') presentToday++;
    else absentOrSickList.push({ ...s, status });
  });

  return `
    <div>
      <h2 class="greeting-title">${t.greeting}, ${escapeHtml(currentUser.name)}</h2>
      <div class="greeting-sub">
        ${isEnergy ? '⚡ Renewable Energy Department' : '🌱 Agriculture Department'} · ${escapeHtml(currentUser.subject)}
      </div>

      <!-- 5 Stat Cards -->
      <div class="stat-cards-grid">
        <div class="stat-card" onclick="navigateTo('my-class')" style="cursor: pointer;">
          <div class="stat-card-header">
            <span>My Class (${escapeHtml(currentUser.classMaster || (myClassObj ? myClassObj.name : 'Form 1'))})</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value">${currentUser.classMaster ? myClassStudents.length : '—'}</div>
        </div>

        <div class="stat-card">
          <div class="stat-card-header">
            <span>${t.classesITeach}</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value">${myClasses.length}</div>
        </div>

        <div class="stat-card">
          <div class="stat-card-header">
            <span>${t.studentsITeach}</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value">${totalStudents}</div>
        </div>

        <div class="stat-card">
          <div class="stat-card-header">
            <span>${t.presentToday}</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value" style="color: #137333;">${presentToday}</div>
        </div>

        <div class="stat-card">
          <div class="stat-card-header">
            <span>${t.absentSickToday}</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value" style="color: ${absentOrSickList.length > 0 ? '#c5221f' : '#6b7280'};">${absentOrSickList.length}</div>
        </div>
      </div>

      <!-- Form Master Card -->
      ${currentUser.classMaster ? `
        <div class="form-master-banner">
          <div class="form-master-info">
            <div class="form-master-icon">🏫</div>
            <div>
              <div class="form-master-title">You are the Form Master of ${escapeHtml(currentUser.classMaster)}</div>
              <div class="form-master-sub">${isEnergy ? 'Renewable Energy Department' : 'Agriculture Department'} · Manage students, attendance &amp; follow-ups for your class</div>
            </div>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button class="btn-blue" style="background-color: #047857;" onclick="openRegisterModal('${myClassObj ? escapeHtml(myClassObj.id) : ''}')">➕ Register Student</button>
            <button class="btn-dark" onclick="navigateTo('my-class', '${escapeHtml(currentUser.classMaster)}')">${t.openMyClass}</button>
          </div>
        </div>
      ` : ''}

      <!-- Clean Classes Grid -->
      <div class="section-title">Classes Assigned in Your Department</div>
      <div class="classes-grid classes-grid-auto" style="margin-bottom: 24px;">
        ${[...myClasses].sort((a, b) => (a.name === currentUser.classMaster ? -1 : b.name === currentUser.classMaster ? 1 : 0)).map(c => {
    const count = (appState.students[c.id] || []).length;
    const isMyFormMaster = currentUser.classMaster && c.name === currentUser.classMaster;
    return `
            <div class="class-card" style="${isMyFormMaster ? `border: 2px solid ${isEnergy ? '#0284c7' : '#16a34a'}; background: #f8fafc;` : ''}">
              <div class="class-card-top">
                <span class="class-card-name">${escapeHtml(c.name)} ${isMyFormMaster ? '<span class="count-pill" style="background:#fef3c7;color:#92400e;font-size:10px;margin-left:4px;">👑 Form Master</span>' : ''}</span>
                <span class="count-pill">${count} students</span>
              </div>
              <div style="font-size: 12.5px; color: #64748b; margin-top: 6px;">
                Form Master: <strong>${escapeHtml(c.formMaster || 'Pending Assignment')}</strong>
              </div>
              <div class="class-card-status">
                <span>Room: ${escapeHtml(c.room || '—')}</span>
                <span class="status-taken">${isMyFormMaster ? 'My Class' : 'Department'}</span>
              </div>
              <div style="display: flex; gap: 6px;">
                <button class="btn-outline" style="flex: 1;" onclick="navigateTo('my-class', '${escapeHtml(c.name)}')">
                  <span>👥</span> View Class
                </button>
                <button class="btn-outline" style="flex: 1;" onclick="navigateTo('attendance', '${escapeHtml(c.name)}')">
                  <span>📝</span> Attendance
                </button>
              </div>
            </div>
          `;
  }).join('')}
      </div>

      <!-- Absent / Sick Today Table -->
      <div class="card-panel">
        <div class="card-panel-header">
          <div class="card-panel-title">${t.absentOrSickTitle}</div>
          <div class="card-panel-count">${absentOrSickList.length} student(s)</div>
        </div>

        ${absentOrSickList.length === 0 ? `
          <div class="empty-state">
            <div class="empty-state-icon">📋</div>
            <div>${t.noAbsences}</div>
          </div>
        ` : `
          <table class="custom-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Student Name</th>
                <th>EMIS</th>
                <th>Status</th>
                <th>Guardian</th>
                <th>Phone</th>
              </tr>
            </thead>
            <tbody>
              ${absentOrSickList.map((s, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td style="font-weight: 600; text-transform: capitalize;">${escapeHtml(s.name)}</td>
                  <td style="font-family: monospace;">${escapeHtml(s.emis)}</td>
                  <td><span class="pct-badge ${s.status === 'absent' ? 'pct-low' : 'pct-mid'}" style="text-transform: capitalize;">${escapeHtml(s.status)}</span></td>
                  <td style="text-transform: capitalize;">${escapeHtml(s.guardian || '—')}</td>
                  <td>${escapeHtml(s.phone || '—')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `}
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// View: MY CLASS (Clean Classes)
// --------------------------------------------------------------------------
function renderMyClassView(t) {
  const myClasses = getTeacherClasses();
  let defaultClass = myClasses.find(c => c.name === currentUser.classMaster) || myClasses[0] || appState.classes[0];
  const targetClass = myClasses.find(c => c.name === appState.selectedClass) || defaultClass || { id: '', name: 'Form 1', formMaster: 'None' };
  const students = (targetClass && targetClass.id ? appState.students[targetClass.id] : []) || [];

  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(appState.searchQuery.toLowerCase()) ||
    s.emis.toLowerCase().includes(appState.searchQuery.toLowerCase()) ||
    (s.guardian && s.guardian.toLowerCase().includes(appState.searchQuery.toLowerCase()))
  );

  // Students needing follow-up: attendance < 85%
  const needsFollowUp = students.filter(s => parseFloat(s.attendance || '100%') < 85);

  const avgRate = students.length > 0
    ? (students.reduce((acc, s) => acc + parseFloat(s.attendance || '100%'), 0) / students.length).toFixed(1)
    : '100.0';
  const totalAbsentDays = students.reduce((acc, s) => acc + Number(s.absent || 0), 0);

  const canManageClass = currentUser.role === 'admin' ||
    (currentUser.role === 'teacher' && (!currentUser.classMaster || currentUser.classMaster === targetClass.name));

  return `
    <div>
      <div style="font-size: 13.5px; color: #4b5563; margin-bottom: 14px;">
        Attendance register for <strong>${escapeHtml(targetClass.name)}</strong> (${currentUser.departmentId === 'energy' ? 'Renewable Energy' : 'Agriculture'}).
        ${currentUser.classMaster === targetClass.name ? '<span class="count-pill" style="background:#fef3c7;color:#92400e;font-weight:700;margin-left:8px;">👑 Your Form Master Class</span>' : ''}
      </div>

      <!-- Sub Navigation Tabs -->
      <div class="subnav-tabs">
        <div class="tabs-group">
          <button class="tab-btn ${appState.activeTab === 'today' ? 'active' : ''}" onclick="setTab('today')">📅 Today</button>
          <button class="tab-btn ${appState.activeTab === 'monthly' ? 'active' : ''}" onclick="setTab('monthly')">🗓️ Monthly register</button>
          <button class="tab-btn ${appState.activeTab === 'class-report' ? 'active' : ''}" onclick="setTab('class-report')">📊 Class report</button>
          <button class="tab-btn followup-tab-btn ${appState.activeTab === 'follow-up' ? 'active' : ''}" onclick="setTab('follow-up')">
            📞 Follow-up
            ${needsFollowUp.length > 0 ? `<span class="followup-badge">${needsFollowUp.length}</span>` : ''}
          </button>
        </div>

        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          ${canManageClass ? `
            <button class="btn-blue" style="background-color: #047857;" onclick="openRegisterModal('${escapeHtml(targetClass.id)}')">
              <span>➕</span> Register Student
            </button>
          ` : ''}
          <button class="btn-blue" onclick="navigateTo('attendance', '${escapeHtml(targetClass.name)}')">
            <span>📝</span> Take / correct attendance
          </button>
        </div>
      </div>

      <!-- Tab Content -->
      ${appState.activeTab === 'follow-up' ? renderFollowUpTabContent(needsFollowUp, students, targetClass) : appState.activeTab === 'class-report' ? `
      <div class="followup-summary-bar" style="margin-bottom: 18px;">
        <div class="followup-summary-stat">
          <span class="followup-stat-number">${students.length}</span>
          <span class="followup-stat-label">Total Students<br><small>${escapeHtml(targetClass.name)}</small></span>
        </div>
        <div class="followup-summary-stat">
          <span class="followup-stat-number followup-stat-green">${avgRate}%</span>
          <span class="followup-stat-label">Average Attendance<br><small>Class Standing</small></span>
        </div>
        <div class="followup-summary-stat">
          <span class="followup-stat-number followup-stat-red">${totalAbsentDays}</span>
          <span class="followup-stat-label">Total Absent Days<br><small>Recorded Term Days</small></span>
        </div>
        <div class="followup-summary-stat">
          <span class="followup-stat-number followup-stat-orange">${needsFollowUp.length}</span>
          <span class="followup-stat-label">Below 85%<br><small>Needs Follow-up</small></span>
        </div>
      </div>

      <div class="table-container">
        <div class="table-toolbar">
          <div style="font-weight: 700; color: #0f172a;">📊 ${escapeHtml(targetClass.name)} — Attendance &amp; Exam Summary</div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-outline" onclick="window.print()">🖨️ ${t.print}</button>
            <button class="btn-outline" onclick="exportToExcel()">📊 ${t.excel}</button>
          </div>
        </div>
        <table class="custom-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Student Name</th>
              <th>EMIS</th>
              <th>Days Recorded</th>
              <th>Present Days</th>
              <th>Absent Days</th>
              <th>Attendance %</th>
              <th>Follow-ups</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map((s, idx) => {
              const days = Number(s.days || 7);
              const absent = Number(s.absent || 0);
              const present = Math.max(0, days - absent);
              const pct = parseFloat(s.attendance || '100%');
              const badgeClass = pct >= 85 ? 'pct-100' : pct >= 60 ? 'pct-mid' : 'pct-low';
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td style="font-weight: 600; text-transform: capitalize;">${escapeHtml(s.name)}</td>
                  <td style="font-family: monospace;">${escapeHtml(s.emis)}</td>
                  <td>${days}</td>
                  <td style="color: #15803d; font-weight: 600;">${present}</td>
                  <td style="color: ${absent > 0 ? '#c5221f' : '#64748b'}; font-weight: 600;">${absent}</td>
                  <td><span class="pct-badge ${badgeClass}">${escapeHtml(s.attendance || '100%')}</span></td>
                  <td>${(s.followUps || []).length}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      ` : `
      <!-- Class Header -->
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
        <div>
          <h2 style="font-size: 22px; font-weight: 700; color: #111827;">${escapeHtml(targetClass.name)} — ${appState.activeTab === 'monthly' ? 'Monthly Attendance Register' : 'Student Attendance Register'}</h2>
          <div style="font-size: 13px; color: #6b7280; margin-top: 4px;">Form Master: <strong>${escapeHtml(targetClass.formMaster || 'None')}</strong> · ${escapeHtml(appState.selectedDate)}</div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn-outline" onclick="window.print()">🖨️ ${t.print}</button>
          <button class="btn-outline" onclick="exportToExcel()">📊 ${t.excel}</button>
        </div>
      </div>

      <!-- Class List Attendance -->
      <div class="table-container">
        <div class="table-toolbar">
          <div>
            <select class="select-input" style="min-width: 140px;" onchange="changeClass(this.value)">
              ${myClasses.map(c => `
                <option value="${escapeHtml(c.name)}" ${targetClass.name === c.name ? 'selected' : ''}>${escapeHtml(c.name)}</option>
              `).join('')}
            </select>
          </div>
          <div>
            <input type="text" placeholder="🔍 Search student name..." class="table-search-input"
                   value="${escapeHtml(appState.searchQuery)}" oninput="handleSearch(this.value)" />
          </div>
        </div>

        <table class="custom-table" id="myClassTable">
          <thead>
            <tr>
              <th>#</th>
              <th>Student Name</th>
              <th>EMIS / Reg. ID</th>
              <th>Gender</th>
              <th>Days</th>
              <th>Absent</th>
              <th>Attendance</th>
              <th>Guardian</th>
              <th>Phone</th>
              ${canManageClass ? '<th style="text-align: right; padding-right: 14px;">Actions</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0 ? `
              <tr><td colspan="${canManageClass ? 10 : 9}" style="text-align: center; padding: 32px; color: #94a3b8;">No students registered in ${escapeHtml(targetClass.name)} yet.</td></tr>
            ` : filtered.map((s, idx) => {
              let pct = parseFloat(s.attendance || '100%');
              let badgeClass = pct >= 85 ? 'pct-100' : pct >= 60 ? 'pct-mid' : 'pct-low';
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td style="font-weight: 600; text-transform: capitalize;">${escapeHtml(s.name)}</td>
                  <td style="font-family: monospace; color: #4b5563;">${escapeHtml(s.emis)}</td>
                  <td>${escapeHtml(s.gender)}</td>
                  <td>${s.days || 7}</td>
                  <td>${s.absent > 0 ? `<span style="color: #c5221f; font-weight: 700;">${s.absent}</span>` : '0'}</td>
                  <td><span class="pct-badge ${badgeClass}">${escapeHtml(s.attendance || '100%')}</span></td>
                  <td style="text-transform: capitalize;">${escapeHtml(s.guardian || '-')}</td>
                  <td>${escapeHtml(s.phone || '-')}</td>
                  ${canManageClass ? `
                    <td style="text-align: right; padding-right: 12px;">
                      <div style="display: inline-flex; gap: 4px;">
                        <button class="action-btn edit" title="Edit Student" onclick="openEditModal(${s.id})">✏️</button>
                        <button class="action-btn delete" title="Remove Student" onclick="openDeleteModal(${s.id})">🗑️</button>
                      </div>
                    </td>
                  ` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      `}
    </div>
  `;
}

// --------------------------------------------------------------------------
// Follow-Up Tab Content
// --------------------------------------------------------------------------
function renderFollowUpTabContent(needsFollowUp, allStudents, targetClass) {
  const totalStudents = allStudents.length;
  const goodStudents = allStudents.filter(s => parseFloat(s.attendance || '100%') >= 85);

  return `
    <div>
      <!-- Summary banner -->
      <div class="followup-summary-bar">
        <div class="followup-summary-stat">
          <span class="followup-stat-number followup-stat-red">${needsFollowUp.length}</span>
          <span class="followup-stat-label">Need Follow-up<br><small>Below 85% attendance</small></span>
        </div>
        <div class="followup-summary-stat">
          <span class="followup-stat-number followup-stat-green">${goodStudents.length}</span>
          <span class="followup-stat-label">Good Standing<br><small>85% and above</small></span>
        </div>
        <div class="followup-summary-stat">
          <span class="followup-stat-number">${totalStudents}</span>
          <span class="followup-stat-label">Total Students<br><small>${targetClass.name}</small></span>
        </div>
        <div class="followup-summary-stat">
          <span class="followup-stat-number followup-stat-orange">${needsFollowUp.filter(s => (s.followUps || []).length > 0).length}</span>
          <span class="followup-stat-label">Already Contacted<br><small>Follow-up logged</small></span>
        </div>
      </div>

      ${needsFollowUp.length === 0 ? `
        <div class="followup-empty">
          <div style="font-size: 48px; margin-bottom: 12px;">🎉</div>
          <div style="font-size: 17px; font-weight: 700; color: #15803d; margin-bottom: 6px;">All students are on track!</div>
          <div style="font-size: 13.5px; color: #64748b;">No students in <strong>${targetClass.name}</strong> have attendance below 85%.</div>
        </div>
      ` : `
        <!-- Students Needing Follow-up Table -->
        <div class="table-container">
          <div class="table-toolbar">
            <div style="font-size: 13px; font-weight: 700; color: #991b1b;">
              ⚠️ ${needsFollowUp.length} student(s) with poor attendance — contact their guardians
            </div>
          </div>

          <table class="custom-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Student Name</th>
                <th>EMIS</th>
                <th>Attendance</th>
                <th>Absent Days</th>
                <th>Guardian</th>
                <th>Phone</th>
                <th>Last Follow-up</th>
                <th style="text-align: right; padding-right: 18px;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${needsFollowUp.map((s, idx) => {
                const pct = parseFloat(s.attendance || '100%');
                const badgeClass = pct >= 60 ? 'pct-mid' : 'pct-low';
                const followUps = s.followUps || [];
                const lastFU = followUps[followUps.length - 1];
                const hasFollowUp = followUps.length > 0;
                return `
                  <tr class="followup-row ${pct < 60 ? 'followup-row-critical' : 'followup-row-warning'}">
                    <td>${idx + 1}</td>
                    <td>
                      <div style="font-weight: 700; text-transform: capitalize; color: #0f172a;">${s.name}</div>
                      <div style="font-size: 11px; color: #64748b;">${s.gender}</div>
                    </td>
                    <td style="font-family: monospace; color: #64748b; font-size: 12px;">${s.emis}</td>
                    <td>
                      <span class="pct-badge ${badgeClass}">${s.attendance || '100%'}</span>
                      ${pct < 60 ? '<span class="followup-critical-tag">⚠️ Critical</span>' : ''}
                    </td>
                    <td style="color: #c5221f; font-weight: 700;">${s.absent || 0} days</td>
                    <td style="text-transform: capitalize; font-weight: 500;">${s.guardian || '—'}</td>
                    <td>
                      ${s.phone ? `<a href="tel:${s.phone}" class="phone-link">📞 ${s.phone}</a>` : '<span style="color: #94a3b8;">—</span>'}
                    </td>
                    <td>
                      ${hasFollowUp ? `
                        <div class="last-followup-cell">
                          <div style="font-size: 11.5px; font-weight: 600; color: #1d4ed8;">${lastFU.contactMethod || 'Call'}</div>
                          <div style="font-size: 11px; color: #64748b;">${lastFU.date || ''}</div>
                          <div style="font-size: 11px; color: ${lastFU.resolved ? '#15803d' : '#d97706'}; font-weight: 600;">
                            ${lastFU.resolved ? '✅ Resolved' : '🔄 Ongoing'}
                          </div>
                          <div style="font-size: 11px; color: #64748b;">${followUps.length} contact(s) total</div>
                        </div>
                      ` : '<span style="font-size: 12px; color: #94a3b8;">Not contacted yet</span>'}
                    </td>
                    <td style="text-align: right; padding-right: 14px;">
                      <button class="btn-followup" onclick="openFollowUpModal(${s.id})">
                        📞 Log Follow-up
                      </button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <!-- Follow-up Log History -->
        ${needsFollowUp.some(s => (s.followUps || []).length > 0) ? `
          <div style="margin-top: 24px;">
            <div class="section-title">📋 Follow-up History</div>
            <div style="display: flex; flex-direction: column; gap: 12px;">
              ${needsFollowUp
                .filter(s => (s.followUps || []).length > 0)
                .map(s => `
                  <div class="followup-history-card">
                    <div class="followup-history-header">
                      <div style="font-weight: 700; text-transform: capitalize; color: #0f172a;">${s.name}</div>
                      <span class="pct-badge ${parseFloat(s.attendance || '100%') >= 60 ? 'pct-mid' : 'pct-low'}">${s.attendance || '100%'}</span>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px;">
                      ${(s.followUps || []).slice().reverse().map((fu, fi) => `
                        <div class="followup-log-entry">
                          <div class="followup-log-meta">
                            <span class="followup-method-pill ${fu.contactMethod === 'Phone Call' ? 'method-call' : fu.contactMethod === 'SMS' ? 'method-sms' : fu.contactMethod === 'Home Visit' ? 'method-visit' : 'method-other'}">
                              ${fu.contactMethod === 'Phone Call' ? '📞' : fu.contactMethod === 'SMS' ? '💬' : fu.contactMethod === 'Home Visit' ? '🏠' : '📝'} ${fu.contactMethod || 'Contact'}
                            </span>
                            <span style="font-size: 11.5px; color: #64748b;">${fu.date || ''}</span>
                            <span style="font-size: 11.5px; color: #64748b;">by ${fu.teacher || currentUser.name}</span>
                            <span class="followup-resolved-badge ${fu.resolved ? 'resolved-yes' : 'resolved-no'}">
                              ${fu.resolved ? '✅ Resolved' : '🔄 Ongoing'}
                            </span>
                          </div>
                          ${fu.outcome ? `<div style="font-size: 12.5px; color: #374151; margin-top: 4px;"><strong>Outcome:</strong> ${fu.outcome}</div>` : ''}
                          ${fu.notes ? `<div style="font-size: 12px; color: #64748b; margin-top: 2px; font-style: italic;">"${fu.notes}"</div>` : ''}
                        </div>
                      `).join('')}
                    </div>
                  </div>
                `).join('')}
            </div>
          </div>
        ` : ''}
      `}
    </div>
  `;
}

// --------------------------------------------------------------------------
// MODAL: LOG FOLLOW-UP
// --------------------------------------------------------------------------
function renderFollowUpModal(t) {
  const s = appState.followUpStudent;
  if (!s) return '';
  const today = new Date().toISOString().split('T')[0];

  return `
    <div class="modal-backdrop" onclick="closeFollowUpModal(event)">
      <div class="modal-window" style="max-width: 540px;" onclick="event.stopPropagation()">
        <div class="modal-header" style="background: linear-gradient(135deg, #1e40af 0%, #132770 100%);">
          <div class="modal-title">
            <span>📞</span> Log Follow-up: <span style="font-weight: 800; text-transform: capitalize;">${s.name}</span>
          </div>
          <button class="modal-close-btn" onclick="closeFollowUpModal()">✕</button>
        </div>

        <!-- Student Info Strip -->
        <div class="followup-modal-student-strip">
          <div class="followup-modal-stu-info">
            <span class="pct-badge ${parseFloat(s.attendance || '100%') >= 60 ? 'pct-mid' : 'pct-low'}">${s.attendance || '?'}</span>
            <span style="font-size: 13px; color: #334155;">Absent <strong style="color: #c5221f;">${s.absent || 0} days</strong></span>
            <span style="font-size: 13px; color: #334155;">Guardian: <strong style="text-transform: capitalize;">${s.guardian || '—'}</strong></span>
            ${s.phone ? `<a href="tel:${s.phone}" class="phone-link" style="font-size: 13px;">📞 ${s.phone}</a>` : ''}
          </div>
        </div>

        <form onsubmit="handleFollowUpSubmit(event)">
          <div class="modal-body">
            <input type="hidden" id="fuStudentId" value="${s.id}" />
            <input type="hidden" id="fuStudentEmis" value="${s.emis}" />

            <div class="form-grid">
              <div>
                <label class="form-label">Date of Contact *</label>
                <input type="date" id="fuDate" class="form-control" value="${today}" required />
              </div>

              <div>
                <label class="form-label">Contact Method *</label>
                <select id="fuMethod" class="form-control" required>
                  <option value="Phone Call">📞 Phone Call</option>
                  <option value="SMS">💬 SMS / WhatsApp</option>
                  <option value="Home Visit">🏠 Home Visit</option>
                  <option value="Meeting">🤝 Meeting at School</option>
                  <option value="Letter">📄 Written Letter</option>
                </select>
              </div>

              <div>
                <label class="form-label">Contact Person *</label>
                <select id="fuContactPerson" class="form-control" required>
                  <option value="Parent / Guardian">Parent / Guardian</option>
                  <option value="Student">Student Directly</option>
                  <option value="Other Family">Other Family Member</option>
                </select>
              </div>

              <div>
                <label class="form-label">Outcome *</label>
                <select id="fuOutcome" class="form-control" required>
                  <option value="">— Select outcome —</option>
                  <option value="Guardian acknowledged, will improve">Guardian acknowledged, will improve</option>
                  <option value="Student was sick, now recovered">Student was sick, now recovered</option>
                  <option value="Family emergency, resolved">Family emergency, resolved</option>
                  <option value="No answer / Not reachable">No answer / Not reachable</option>
                  <option value="Will visit school next week">Will visit school next week</option>
                  <option value="Student dropped out">Student dropped out</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div class="form-group-full">
                <label class="form-label">Notes / Details</label>
                <textarea id="fuNotes" class="form-control" rows="3"
                  placeholder="Add any additional notes about this follow-up contact..."
                  style="resize: vertical; min-height: 72px;"></textarea>
              </div>

              <div class="form-group-full">
                <label class="followup-resolved-label">
                  <input type="checkbox" id="fuResolved" style="width: 16px; height: 16px; accent-color: #15803d; cursor: pointer;" />
                  <span style="font-weight: 600; color: #15803d;">✅ Mark as Resolved</span>
                  <span style="font-size: 12px; color: #64748b;"> — attendance issue has been addressed</span>
                </label>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-outline" onclick="closeFollowUpModal()">Cancel</button>
            <button type="submit" class="btn-blue" style="background-color: #1d4ed8; padding: 10px 24px;">
              💾 Save Follow-up Log
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// View: TAKE ATTENDANCE (Clean Class Names)
// --------------------------------------------------------------------------
function renderAttendanceView(t) {
  const allowedClasses = getDepartmentClasses();

  if (!allowedClasses.some(c => c.name === appState.selectedClass)) {
    if (allowedClasses.length > 0) appState.selectedClass = allowedClasses[0].name;
  }

  const targetClass = allowedClasses.find(c => c.name === appState.selectedClass) || allowedClasses[0];
  const students = appState.students[targetClass ? targetClass.id : 'RE-C1'] || [];
  const currentKey = `${currentUser.departmentId}_${appState.selectedClass}_${appState.selectedPeriod}_${appState.selectedDate}`;
  const marks = appState.currentMarks[currentKey] || {};

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let sickCount = 0;

  students.forEach(s => {
    const status = marks[s.id] || 'present';
    if (status === 'present') presentCount++;
    else if (status === 'absent') absentCount++;
    else if (status === 'late') lateCount++;
    else if (status === 'sick') sickCount++;
  });

  return `
    <div>
      <div style="font-size: 13.5px; color: #6b7280; margin-bottom: 16px;">
        Choose class and period to record attendance for your department.
      </div>

      <!-- Filters & Period Bar -->
      <div class="filter-bar">
        <div class="filter-row">
          <div class="filter-group">
            <label class="filter-label">Class</label>
            <select class="select-input" onchange="changeClass(this.value)">
              ${allowedClasses.map(c => `
                <option value="${c.name}" ${appState.selectedClass === c.name ? 'selected' : ''}>
                  ${c.name}
                </option>
              `).join('')}
            </select>
          </div>

          <div class="filter-group">
            <label class="filter-label">Date</label>
            <input type="date" class="date-input" value="${appState.selectedDate}" onchange="changeDate(this.value)" />
          </div>
        </div>

        <div class="filter-group">
          <label class="filter-label">Period</label>
          <div class="period-pills-row">
            ${['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map(p => {
              const pKey = `${currentUser.departmentId}_${appState.selectedClass}_${p}_${appState.selectedDate}`;
              const isTaken = Boolean(appState.currentMarks[pKey] && Object.keys(appState.currentMarks[pKey]).length > 0) || p === 'P1' || p === 'P2';
              const isActive = appState.selectedPeriod === p;
              return `<button class="period-pill ${isTaken ? 'taken' : ''} ${isActive ? 'active' : ''}" onclick="changePeriod('${p}')">${p} ${isTaken ? '✓' : 'free'}</button>`;
            }).join('')}
          </div>
        </div>
      </div>

      <!-- Header & Bulk Action Buttons -->
      <div class="attendance-header-row">
        <h3 style="font-size: 17px; font-weight: 700; color: #111827;">
          ${escapeHtml(appState.selectedClass)} · ${escapeHtml(appState.selectedPeriod)} · ${escapeHtml(appState.selectedDate)}
        </h3>
        <div class="attendance-bulk-actions">
          <button class="btn-outline" style="border-color: #a7f3d0; color: #065f46; background: #ecfdf5;" onclick="markAll('present')">
            ✓ ${t.allPresent}
          </button>
          <button class="btn-outline" style="border-color: #fecaca; color: #991b1b; background: #fef2f2;" onclick="markAll('absent')">
            ✕ ${t.allAbsent}
          </button>
        </div>
      </div>

      <!-- Student Attendance Roster Table -->
      <div class="table-container" style="margin-bottom: 30px;">
        <table class="custom-table">
          <thead>
            <tr>
              <th style="width: 48px;">#</th>
              <th>Student Name</th>
              <th>Reg. Number</th>
              <th style="text-align: right; padding-right: 24px;">Status</th>
            </tr>
          </thead>
          <tbody>
            ${students.map((s, idx) => {
    const currentStatus = marks[s.id] || 'present';
    return `
                <tr>
                  <td>${idx + 1}</td>
                  <td style="font-weight: 600; text-transform: capitalize;">${s.name}</td>
                  <td style="font-family: monospace; color: #6b7280;">${s.emis}</td>
                  <td style="text-align: right; padding-right: 24px;">
                    <div class="status-pill-group" style="justify-content: flex-end;">
                      <button class="status-btn present ${currentStatus === 'present' ? 'active' : ''}" 
                              onclick="setStudentMark(${s.id}, 'present')">Present</button>
                      <button class="status-btn absent ${currentStatus === 'absent' ? 'active' : ''}" 
                              onclick="setStudentMark(${s.id}, 'absent')">Absent</button>
                      <button class="status-btn late ${currentStatus === 'late' ? 'active' : ''}" 
                              onclick="setStudentMark(${s.id}, 'late')">Late</button>
                      <button class="status-btn sick ${currentStatus === 'sick' ? 'active' : ''}" 
                              onclick="setStudentMark(${s.id}, 'sick')">Sick</button>
                    
           </div>
                  </td>
                </tr>
              `;
  }).join('')}
          </tbody>
        </table>
      </div>

      <!-- Sticky Save Bar -->
      <div class="sticky-action-bar">
        <div class="counter-pills-row">
          <span class="counter-pill counter-present">${presentCount} present</span>
          <span class="counter-pill counter-absent">${absentCount} absent</span>
          <span class="counter-pill counter-late">${lateCount} late</span>
          <span class="counter-pill counter-sick">${sickCount} sick</span>
        </div>
        <button class="btn-blue" style="padding: 10px 24px; font-size: 14px;" onclick="saveCurrentAttendance()">
          💾 ${t.saveAttendance}
        </button>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// View: ADMIN TEACHERS & CREDENTIALS MANAGEMENT
// --------------------------------------------------------------------------
function renderAdminTeachersView(t) {
  const isEnergy = currentUser.departmentId === 'energy';
  const deptTeachers = getDepartmentTeachers();
  const deptClasses = getDepartmentClasses();

  return `
    <div>
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
        <div>
          <h2 style="font-size: 22px; font-weight: 800; color: #0f172a;">
            ${isEnergy ? '⚡ Renewable Energy' : '🌱 Agriculture'} Faculty & Login Credentials
          </h2>
          <div style="font-size: 13.5px; color: #64748b; margin-top: 4px;">
            Create and assign login credentials for department teachers, assign their Form Master classes, or reset passwords.
          </div>
        </div>
        <button class="btn-blue" style="background-color: #047857;" onclick="openTeacherModal()">
          <span>➕</span> Assign New Teacher Credentials
        </button>
      </div>

      <!-- Teachers Credentials Roster Table -->
      <div class="card-panel" style="margin-bottom: 24px;">
        <div class="card-panel-header">
          <div class="card-panel-title">👨‍🏫 Department Faculty Credentials (${deptTeachers.length} Active)</div>
          <div style="font-size: 12px; color: #64748b;">Give these usernames & passwords to your teachers</div>
        </div>

        <table class="custom-table">
          <thead>
            <tr>
              <th>Teacher Full Name</th>
              <th>Login Username</th>
              <th>Login Password</th>
              <th>Assigned Form Master Class</th>
              <th>Specialization / Subject</th>
              <th>Contact Phone</th>
              <th style="text-align: right; padding-right: 18px;">Admin Actions</th>
            </tr>
          </thead>
          <tbody>
            ${deptTeachers.map(tch => `
              <tr>
                <td style="font-weight: 700; color: #0f172a;">${tch.name}</td>
                <td>
                  <span class="count-pill" style="font-family: monospace; background: #e0f2fe; color: #0369a1; font-weight: 700;">
                    ${tch.username}
                  </span>
                </td>
                <td>
                  <span style="font-family: monospace; background: #f1f5f9; padding: 3px 8px; border-radius: 4px; border: 1px solid #cbd5e1; font-weight: 600;">
                    ${tch.password && !String(tch.password).startsWith('scrypt$') ? tch.password : '••••••••'}
                  </span>
                </td>
                <td>
                  ${tch.formMasterOf && tch.formMasterOf !== 'None' ? `
                    <span class="count-pill" style="background: #fef3c7; color: #92400e; font-weight: 800;">
                      Form Master of ${tch.formMasterOf}
                    </span>
                  ` : `
                    <span style="color: #94a3b8; font-size: 12px;">Not Assigned</span>
                  `}
                </td>
                <td>${tch.subject}</td>
                <td style="font-family: monospace;">${tch.phone || '—'}</td>
                <td style="text-align: right; padding-right: 14px;">
                  <div style="display: inline-flex; gap: 4px;">
                    <button class="action-btn edit" title="Edit Teacher & Reset Password" onclick="openEditTeacherModal('${tch.id}')">
                      ✏️ Edit
                    </button>
                    <button class="action-btn delete" title="Remove Teacher" onclick="openDeleteTeacherModal('${tch.id}')">
                      🗑️ Delete
                    </button>
                  
           </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <!-- Quick Guidance Banner -->
      <div class="alert-card" style="background: #f0fdf4; border-color: #bbf7d0; border-left-color: #16a34a;">
        <div class="alert-header" style="color: #15803d;">
          <span>💡</span> Administrator Guidance: Teacher Credential Assignment
        </div>
        <div style="font-size: 13px; color: #166534; line-height: 1.6;">
          When you create a teacher account above, the system automatically assigns them to 
          <strong>${isEnergy ? 'Renewable Energy Department' : 'Agriculture Department'}</strong>. 
          When that teacher logs in using their username and password, they will only see this department's classes 
          (<strong>${deptClasses.map(c => c.name).join(' & ')}</strong>) and can take attendance for their assigned Form Master class.
        </div>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// View: ADMIN DASHBOARD (Clean Overview)
// --------------------------------------------------------------------------
function renderAdminDashboardView(t) {
  const isEnergy = currentUser.departmentId === 'energy';
  const deptClasses = getDepartmentClasses();
  const deptStudents = getDepartmentStudents();
  const deptTeachers = getDepartmentTeachers();
  const deptAvgRate = deptStudents.length > 0
    ? (deptStudents.reduce((acc, s) => acc + parseFloat(s.attendance || '100%'), 0) / deptStudents.length).toFixed(1)
    : '100.0';

  return `
    <div>
      <div class="dept-banner ${isEnergy ? 'energy' : 'agri'}">
        <div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span style="font-size: 24px;">${isEnergy ? '⚡' : '🌱'}</span>
            <h2 style="font-size: 20px; font-weight: 800; color: #0f172a;">
              ${isEnergy ? 'Renewable Energy Department' : 'Agriculture Department'}
            </h2>
          </div>
          <div style="font-size: 13.5px; color: #334155; margin-top: 4px;">
            Administrator: <strong>${currentUser.name}</strong> · Complete management of faculty, student enrollment, and attendance.
          </div>
        </div>

        <div style="display: flex; gap: 8px;">
          <button class="btn-dark" onclick="openTeacherModal()">➕ Assign Teacher</button>
          <button class="btn-blue" style="background-color: #047857;" onclick="openRegisterModal()">➕ Register Student</button>
        </div>
      </div>

      <!-- Stat Cards -->
      <div class="stat-cards-grid stat-cards-grid-4" style="margin-bottom: 24px;">
        <div class="stat-card" onclick="navigateTo('admin-students')" style="cursor: pointer;">
          <div class="stat-card-header">
            <span>Enrolled Students</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value">${deptStudents.length}</div>
          <div style="font-size: 11.5px; color: #16a34a; font-weight: 600; margin-top: 6px;">
            Across ${deptClasses.length} Department Classes
          </div>
        </div>

        <div class="stat-card" onclick="navigateTo('admin-teachers')" style="cursor: pointer;">
          <div class="stat-card-header">
            <span>Assigned Teachers</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value">${deptTeachers.length}</div>
          <div style="font-size: 11.5px; color: #2563eb; font-weight: 600; margin-top: 6px;">With Login Credentials</div>
        </div>

        <div class="stat-card" onclick="navigateTo('admin-monitor')" style="cursor: pointer;">
          <div class="stat-card-header">
            <span>Attendance Rate</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value" style="color: #137333;">${deptAvgRate}%</div>
          <div style="font-size: 11.5px; color: #64748b; margin-top: 6px;">Date: ${escapeHtml(appState.selectedDate)}</div>
        </div>

        <div class="stat-card" onclick="navigateTo('admin-teachers')" style="cursor: pointer;">
          <div class="stat-card-header">
            <span>Form Master Roles</span>
            <span class="stat-card-icon">↗</span>
          </div>
          <div class="stat-card-value" style="color: #d97706;">${deptClasses.filter(c => c.formMaster && c.formMaster !== 'None' && c.formMaster !== 'Pending Assignment').length} / ${deptClasses.length}</div>
          <div style="font-size: 11.5px; color: #d97706; font-weight: 600; margin-top: 6px;">Assigned to Classes</div>
        </div>
      </div>

      <!-- Classes in Department -->
      <div class="section-title">Department Classes & Form Masters</div>
      <div class="classes-grid classes-grid-auto" style="margin-bottom: 24px;">
        ${deptClasses.map(c => {
    const count = (appState.students[c.id] || []).length;
    return `
            <div class="class-card" style="border-top: 3px solid ${isEnergy ? '#0284c7' : '#16a34a'};">
              <div class="class-card-top">
                <span class="class-card-name">${c.name}</span>
                <span class="count-pill">${count} students</span>
              
           </div>
              <div style="font-size: 13px; color: #475569; margin-top: 6px;">
                Form Master: <strong>${c.formMaster}</strong>
              
           </div>
              <div class="class-card-status">
                <span>Room: ${c.room}</span>
                <span class="status-taken">Active</span>
              
           </div>
              <div style="display: flex; gap: 8px;">
                <button class="btn-outline" style="flex: 1;" onclick="navigateTo('admin-students')">👥 Students</button>
                <button class="btn-outline" style="flex: 1;" onclick="navigateTo('attendance', '${c.name}')">📝 Attendance</button>
              
           </div>
            
           </div>
          `;
  }).join('')}
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// View: ADMIN STUDENTS MANAGEMENT
// --------------------------------------------------------------------------
function renderAdminStudentsView(t) {
  const isEnergy = currentUser.departmentId === 'energy';
  const deptStudents = getDepartmentStudents();
  const activeClass = appState.activeClassFilter;
  const deptClasses = getDepartmentClasses();

  const filtered = deptStudents.filter(s => {
    const matchesClass = activeClass === 'ALL' || s.className === activeClass || s.classKey === activeClass;
    const q = appState.searchQuery.toLowerCase();
    const matchesSearch = !q || s.name.toLowerCase().includes(q) || s.emis.toLowerCase().includes(q) || (s.guardian && s.guardian.toLowerCase().includes(q));
    return matchesClass && matchesSearch;
  });

  return `
    <div>
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
        <div>
          <h2 style="font-size: 22px; font-weight: 800; color: #0f172a;">
            ${isEnergy ? '⚡ Renewable Energy' : '🌱 Agriculture'} Students
          </h2>
          <div style="font-size: 13.5px; color: #64748b; margin-top: 4px;">
            Enroll students into CLASS 1 or CLASS 2, edit records, or remove students.
          </div>
        </div>
        <button class="btn-blue" style="background-color: #047857;" onclick="openRegisterModal()">
          <span>➕</span> Register Student
        </button>
      </div>

      <!-- Tabs -->
      <div class="subnav-tabs" style="margin-bottom: 16px;">
        <div class="tabs-group">
          <button class="tab-btn ${activeClass === 'ALL' ? 'active' : ''}" onclick="setClassFilter('ALL')">
            All Department Students (${deptStudents.length})
          </button>
          ${deptClasses.map(c => `
            <button class="tab-btn ${activeClass === c.name ? 'active' : ''}" onclick="setClassFilter('${c.name}')">
              ${c.name} (${(appState.students[c.id] || []).length})
            </button>
          `).join('')}
        </div>

        <button class="btn-outline" onclick="exportToExcel()">📊 Export to Excel</button>
      </div>

      <!-- Students Table -->
      <div class="table-container">
        <div class="table-toolbar">
          <div style="font-size: 13px; color: #475569; font-weight: 600;">
            Showing ${filtered.length} students
          </div>
          <div>
            <input type="text" placeholder="🔍 Search name, EMIS..." class="table-search-input" 
                   value="${appState.searchQuery}" oninput="handleSearch(this.value)" />
          </div>
        </div>

        <table class="custom-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Student Full Name</th>
              <th>Class</th>
              <th>EMIS / Reg ID</th>
              <th>Gender</th>
              <th>Attendance</th>
              <th>Guardian Name</th>
              <th>Guardian Phone</th>
              <th style="text-align: right; padding-right: 18px;">Admin Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0 ? `
              <tr><td colspan="9" style="text-align: center; padding: 40px; color: #94a3b8;">No students found.</td></tr>
            ` : filtered.map((s, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td style="font-weight: 700; text-transform: capitalize; color: #0f172a;">${s.name}</td>
                <td><span class="count-pill">${s.className}</span></td>
                <td style="font-family: monospace; color: #475569;">${s.emis}</td>
                <td>${s.gender}</td>
                <td><span class="pct-badge pct-100">${s.attendance || '100%'}</span></td>
                <td style="text-transform: capitalize;">${s.guardian || '-'}</td>
                <td>${s.phone || '-'}</td>
                <td style="text-align: right; padding-right: 14px;">
                  <div style="display: inline-flex; gap: 4px;">
                    <button class="action-btn edit" title="Edit Student" onclick="openEditModal(${s.id})">✏️ Edit</button>
                    <button class="action-btn delete" title="Remove Student" onclick="openDeleteModal(${s.id})">🗑️ Delete</button>
                  
           </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// View: ADMIN ATTENDANCE MONITOR
// --------------------------------------------------------------------------
function renderAdminMonitorView(t) {
  const isEnergy = currentUser.departmentId === 'energy';
  const deptStudents = getDepartmentStudents();
  const deptClasses = getDepartmentClasses();

  return `
    <div>
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px;">
        <div>
          <h2 style="font-size: 22px; font-weight: 800; color: #0f172a;">
            ${isEnergy ? '⚡ Renewable Energy' : '🌱 Agriculture'} Attendance Monitor
          </h2>
          <div style="font-size: 13.5px; color: #64748b; margin-top: 4px;">
            Attendance compliance across ${deptClasses.map(c => c.name).join(' and ')}.
          </div>
        </div>
        <button class="btn-outline" onclick="window.print()">🖨️ Print Monitor Report</button>
      </div>

      <div class="card-panel">
        <table class="custom-table">
          <thead>
            <tr>
              <th>Class</th>
              <th>Form Master Assigned</th>
              <th>Facility</th>
              <th>Enrolled Students</th>
              <th>Attendance Rate</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${deptClasses.map(c => {
    const classStudents = appState.students[c.id] || [];
    const count = classStudents.length;
    const classRate = count > 0
      ? (classStudents.reduce((acc, s) => acc + parseFloat(s.attendance || '100%'), 0) / count).toFixed(1)
      : '100.0';
    const rateBadge = parseFloat(classRate) >= 85 ? 'pct-100' : parseFloat(classRate) >= 60 ? 'pct-mid' : 'pct-low';
    return `
                <tr>
                  <td><strong>${escapeHtml(c.name)}</strong></td>
                  <td><strong>${escapeHtml(c.formMaster)}</strong></td>
                  <td>${escapeHtml(c.room)}</td>
                  <td>${count} students</td>
                  <td><span class="pct-badge ${rateBadge}">${classRate}%</span></td>
                  <td>
                    <button class="btn-outline" style="font-size: 11.5px; padding: 3px 10px;" onclick="navigateTo('attendance', '${escapeHtml(c.name)}')">
                      Take / Override
                    </button>
                  </td>
                </tr>
              `;
  }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// MODAL: ASSIGN TEACHER CREDENTIALS & FORM MASTER CLASS
// --------------------------------------------------------------------------
function renderTeacherModal(t) {
  const isEnergy = currentUser.departmentId === 'energy';
  const deptClasses = getDepartmentClasses();
  const isEditing = !!appState.teacherToEdit;
  const tch = appState.teacherToEdit || {};

  return `
    <div class="modal-backdrop" onclick="closeModals(event)">
      <div class="modal-window" style="max-width: 520px;" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title">
            <span>👨‍🏫</span> ${isEditing ? 'Edit Teacher Credentials' : 'Assign New Teacher Credentials'}
          </div>
          <button class="modal-close-btn" onclick="closeModals()">✕</button>
        </div>

        <form onsubmit="handleTeacherSubmit(event)">
          <div class="modal-body">
            <input type="hidden" id="tchId" value="${tch.id || ''}" />

            <div class="form-grid">
              <div class="form-group-full">
                <label class="form-label">Teacher Full Name *</label>
                <input type="text" id="tchName" class="form-control" placeholder="e.g. Saed Abdi Mohamed" value="${tch.name || ''}" required />
              
           </div>

              <div>
                <label class="form-label">Login Username *</label>
                <input type="text" id="tchUsername" class="form-control" placeholder="e.g. saed.abdi" value="${tch.username || ''}" required />
              
           </div>

              <div>
                <label class="form-label">Login Password ${isEditing ? '(Optional)' : '*'}</label>
                <input type="text" id="tchPassword" class="form-control" placeholder="${isEditing ? 'Leave blank to keep current password' : 'e.g. password123'}" value="${isEditing ? (tch.password && !String(tch.password).startsWith('scrypt$') ? tch.password : '') : 'password123'}" ${isEditing ? '' : 'required'} />
              
           </div>

              <div>
                <label class="form-label">Assign Department *</label>
                <select id="tchDept" class="form-control" required disabled>
                  <option value="${currentUser.departmentId}">
                    ${isEnergy ? '⚡ Renewable Energy' : '🌱 Agriculture'}
                  </option>
                </select>
              
           </div>

              <div>
                <label class="form-label">Assign as Form Master for Class</label>
                <select id="tchFormMaster" class="form-control">
                  <option value="None" ${!tch.formMasterOf || tch.formMasterOf === 'None' ? 'selected' : ''}>None (Subject Instructor only)</option>
                  ${deptClasses.map(c => `
                    <option value="${c.name}" ${tch.formMasterOf === c.name ? 'selected' : ''}>
                      Form Master of ${c.name}
                    </option>
                  `).join('')}
                </select>
              
           </div>

              <div class="form-group-full">
                <label class="form-label">Subject / Technical Course Specialization (Optional)</label>
                <input type="text" id="tchSubject" class="form-control" placeholder="e.g. Solar PV Systems or Soil Science" value="${tch.subject || ''}" />
              
           </div>

              <div>
                <label class="form-label">Phone Number (Optional)</label>
                <input type="text" id="tchPhone" class="form-control" placeholder="+252 61 ..." value="${tch.phone || ''}" />
              
           </div>

              <div>
                <label class="form-label">Email Address (Optional)</label>
                <input type="email" id="tchEmail" class="form-control" placeholder="teacher@jubalandtech.edu.so" value="${tch.email || ''}" />
              
           </div>
            
           </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-outline" onclick="closeModals()">Cancel</button>
            <button type="submit" class="btn-blue" style="background-color: #047857;">
              ✓ ${isEditing ? 'Save Credentials' : 'Assign Login Credentials'}
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// MODAL: DELETE TEACHER CONFIRMATION
// --------------------------------------------------------------------------
function renderDeleteTeacherModal(t) {
  const tch = appState.teacherToDelete;
  if (!tch) return '';

  return `
    <div class="modal-backdrop" onclick="closeModals(event)">
      <div class="modal-window" style="max-width: 440px;" onclick="event.stopPropagation()">
        <div class="modal-header" style="background: #991b1b; border-bottom-color: #ef4444;">
          <div class="modal-title">
            <span>⚠️</span> Remove Teacher Credentials
          </div>
          <button class="modal-close-btn" onclick="closeModals()">✕</button>
        </div>

        <div class="modal-body" style="font-size: 14px; color: #334155; line-height: 1.5;">
          Are you sure you want to remove login credentials for <strong>${tch.name}</strong> (${tch.username})?
          ${tch.formMasterOf !== 'None' ? `
            <div style="margin-top: 8px; color: #d97706; font-weight: 600;">
              Note: This teacher is currently Form Master of ${tch.formMasterOf}.
            
           </div>
          ` : ''}
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-outline" onclick="closeModals()">Cancel</button>
          <button type="button" class="btn-dark" style="background-color: #dc2626;" onclick="confirmDeleteTeacher()">
            🗑️ Remove Credentials
          </button>
        </div>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// MODAL: REGISTER STUDENT
// --------------------------------------------------------------------------
function renderRegisterStudentModal(t) {
  const isEnergy = currentUser.departmentId === 'energy';
  const deptClasses = getDepartmentClasses();
  const preferredClassId = appState.registerDefaultClassId ||
    (currentUser.classMaster && (deptClasses.find(c => c.name === currentUser.classMaster) || {}).id) ||
    (deptClasses[0] && deptClasses[0].id) || '';

  return `
    <div class="modal-backdrop" onclick="closeModals(event)">
      <div class="modal-window" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title">
            <span>➕</span> Register Student to ${isEnergy ? '⚡ Renewable Energy' : '🌱 Agriculture'}
          </div>
          <button class="modal-close-btn" onclick="closeModals()">✕</button>
        </div>

        <form onsubmit="handleRegisterSubmit(event)">
          <div class="modal-body">
            <div class="form-grid">
              <div class="form-group-full">
                <label class="form-label">Student Full Name *</label>
                <input type="text" id="regName" class="form-control" placeholder="e.g. Warsame Cabdi Maxamed" required />
              
           </div>

              <div>
                <label class="form-label">Assign Class *</label>
                <select id="regClass" class="form-control" required>
                  ${deptClasses.map(c => `
                    <option value="${c.id}" ${c.id === preferredClassId ? 'selected' : ''}>${escapeHtml(c.name)} (${(appState.students[c.id] || []).length} students)</option>
                  `).join('')}
                </select>
              
           </div>

              <div>
                <label class="form-label">Gender *</label>
                <select id="regGender" class="form-control" required>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              
           </div>

              <div class="form-group-full">
                <label class="form-label">EMIS / Reg. ID (Leave blank to auto-generate)</label>
                <input type="text" id="regEmis" class="form-control" placeholder="jubaland-..." />
              
           </div>

              <div>
                <label class="form-label">Guardian / Parent Name *</label>
                <input type="text" id="regGuardian" class="form-control" placeholder="Parent full name" required />
              
           </div>

              <div>
                <label class="form-label">Guardian Phone Number *</label>
                <input type="text" id="regPhone" class="form-control" placeholder="e.g. 618402914" required />
              
           </div>
            
           </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-outline" onclick="closeModals()">Cancel</button>
            <button type="submit" class="btn-blue" style="background-color: #047857;">
              ✓ Complete Registration
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// MODAL: EDIT STUDENT DETAILS
// --------------------------------------------------------------------------
function renderEditStudentModal(t) {
  const s = appState.studentToEdit;
  if (!s) return '';
  const deptClasses = getDepartmentClasses();

  return `
    <div class="modal-backdrop" onclick="closeModals(event)">
      <div class="modal-window" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title">
            <span>✏️</span> Edit Student: ${s.name}
          </div>
          <button class="modal-close-btn" onclick="closeModals()">✕</button>
        </div>

        <form onsubmit="handleEditSubmit(event)">
          <div class="modal-body">
            <input type="hidden" id="editId" value="${s.id}" />
            <input type="hidden" id="editOldClass" value="${s.classKey}" />

            <div class="form-grid">
              <div class="form-group-full">
                <label class="form-label">Student Full Name</label>
                <input type="text" id="editName" class="form-control" value="${s.name}" required />
              
           </div>

              <div>
                <label class="form-label">Class Placement</label>
                <select id="editClass" class="form-control" required>
                  ${deptClasses.map(c => `
                    <option value="${c.id}" ${s.classKey === c.id || s.className === c.name ? 'selected' : ''}>
                      ${c.name}
                    </option>
                  `).join('')}
                </select>
              
           </div>

              <div>
                <label class="form-label">Gender</label>
                <select id="editGender" class="form-control" required>
                  <option value="Male" ${s.gender === 'Male' ? 'selected' : ''}>Male</option>
                  <option value="Female" ${s.gender === 'Female' ? 'selected' : ''}>Female</option>
                </select>
              
           </div>

              <div class="form-group-full">
                <label class="form-label">EMIS / Reg. ID</label>
                <input type="text" id="editEmis" class="form-control" value="${s.emis}" required />
              
           </div>

              <div>
                <label class="form-label">Guardian / Parent Name</label>
                <input type="text" id="editGuardian" class="form-control" value="${s.guardian || ''}" required />
              
           </div>

              <div>
                <label class="form-label">Guardian Phone Number</label>
                <input type="text" id="editPhone" class="form-control" value="${s.phone || ''}" required />
              
           </div>
            
           </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-outline" onclick="closeModals()">Cancel</button>
            <button type="submit" class="btn-blue">
              💾 Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// MODAL: DELETE STUDENT CONFIRMATION
// --------------------------------------------------------------------------
function renderDeleteConfirmModal(t) {
  const s = appState.studentToDelete;
  if (!s) return '';

  return `
    <div class="modal-backdrop" onclick="closeModals(event)">
      <div class="modal-window" style="max-width: 440px;" onclick="event.stopPropagation()">
        <div class="modal-header" style="background: #991b1b; border-bottom-color: #ef4444;">
          <div class="modal-title">
            <span>⚠️</span> Remove Student from Registry
          </div>
          <button class="modal-close-btn" onclick="closeModals()">✕</button>
        </div>

        <div class="modal-body" style="font-size: 14px; color: #334155; line-height: 1.5;">
          Are you sure you want to permanently remove <strong>${s.name.toUpperCase()}</strong> (${s.emis}) from <strong>${s.className}</strong>?
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-outline" onclick="closeModals()">Cancel</button>
          <button type="button" class="btn-dark" style="background-color: #dc2626;" onclick="confirmDeleteStudent()">
            🗑️ Delete Student
          </button>
        </div>
      </div>
    </div>
  `;
}

// --------------------------------------------------------------------------
// Handlers & API Calls
// --------------------------------------------------------------------------
// --------------------------------------------------------------------------
// Follow-Up Modal Handlers
// --------------------------------------------------------------------------
function openFollowUpModal(studentId) {
  // Find the student from all loaded class data
  let found = null;
  for (const classKey of Object.keys(appState.students)) {
    const s = appState.students[classKey].find(st => st.id === studentId);
    if (s) { found = s; break; }
  }
  if (!found) return;
  appState.followUpStudent = found;
  appState.showFollowUpModal = true;
  renderApp();
}

function closeFollowUpModal(e) {
  if (e) e.stopPropagation();
  appState.showFollowUpModal = false;
  appState.followUpStudent = null;
  renderApp();
}

async function handleFollowUpSubmit(e) {
  e.preventDefault();
  const studentId = document.getElementById('fuStudentId').value;
  const emis = document.getElementById('fuStudentEmis').value;
  const date = document.getElementById('fuDate').value;
  const contactMethod = document.getElementById('fuMethod').value;
  const contactPerson = document.getElementById('fuContactPerson').value;
  const outcome = document.getElementById('fuOutcome').value;
  const notes = document.getElementById('fuNotes').value;
  const resolved = document.getElementById('fuResolved').checked;

  const followUp = {
    date,
    contactMethod,
    contactPerson,
    outcome,
    notes,
    resolved,
    teacher: currentUser.name,
    createdAt: new Date().toISOString()
  };

  try {
    const res = await fetch('/api/followups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: parseInt(studentId, 10) || emis, followUp })
    });

    if (res.ok) {
      const resData = await res.json().catch(() => ({}));
      const studentName = appState.followUpStudent ? appState.followUpStudent.name : 'student';
      if (resData.data) {
        applySchoolData(resData.data, true);
      } else {
        await loadServerData();
      }
      closeFollowUpModal();
      showToast(`✓ Follow-up logged for ${studentName}`);
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast(`Error saving follow-up (${res.status}: ${errData.error || res.statusText || 'Failed'}).`);
    }
  } catch (err) {
    console.error(err);
    showToast('Network error saving follow-up.');
  }
}

function openTeacherModal() {
  appState.teacherToEdit = null;
  appState.showTeacherModal = true;
  renderApp();
}

function openEditTeacherModal(tchId) {
  const tch = appState.teachers.find(t => t.id === tchId);
  if (tch) {
    appState.teacherToEdit = tch;
    appState.showTeacherModal = true;
    renderApp();
  }
}

function openDeleteTeacherModal(tchId) {
  const tch = appState.teachers.find(t => t.id === tchId);
  if (tch) {
    appState.teacherToDelete = tch;
    renderApp();
  }
}

async function handleTeacherSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('tchId').value;
  const name = document.getElementById('tchName').value;
  const username = document.getElementById('tchUsername').value;
  const password = document.getElementById('tchPassword').value;
  const formMasterOf = document.getElementById('tchFormMaster').value;
  const subject = document.getElementById('tchSubject').value;
  const phone = document.getElementById('tchPhone').value;
  const email = document.getElementById('tchEmail').value;
  const departmentId = currentUser.departmentId;

  const isEditing = !!id;
  const method = isEditing ? 'PUT' : 'POST';

  try {
    const res = await fetch('/api/teachers', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name, username, password, departmentId, formMasterOf, subject, phone, email })
    });

    if (res.ok) {
      const resData = await res.json().catch(() => ({}));
      if (resData.data) {
        applySchoolData(resData.data, true);
      } else {
        await loadServerData();
      }
      closeModals();
      showToast(`Credentials assigned for ${name} (Username: ${username})`);
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast(`Error saving teacher credentials (${res.status}: ${errData.error || res.statusText || 'Failed'}).`);
    }
  } catch (err) {
    console.error(err);
    showToast("Network error.");
  }
}

async function confirmDeleteTeacher() {
  const tch = appState.teacherToDelete;
  if (!tch) return;

  try {
    const res = await fetch(`/api/teachers?id=${tch.id}`, { method: 'DELETE' });
    if (res.ok) {
      const resData = await res.json().catch(() => ({}));
      if (resData.data) {
        applySchoolData(resData.data, true);
      } else {
        await loadServerData();
      }
      closeModals();
      showToast(`Teacher credentials for ${tch.name} removed.`);
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast(`Error removing teacher (${res.status}: ${errData.error || res.statusText || 'Failed'}).`);
    }
  } catch (err) {
    console.error(err);
    showToast("Network error.");
  }
}

function openRegisterModal(defaultClassId = '') {
  const deptClasses = getDepartmentClasses();
  if (defaultClassId) {
    appState.registerDefaultClassId = defaultClassId;
  } else if (appState.view === 'my-class' || appState.view === 'attendance') {
    const matched = deptClasses.find(c => c.name === appState.selectedClass || c.id === appState.selectedClass);
    appState.registerDefaultClassId = matched ? matched.id : '';
  } else if (appState.view === 'admin-students' && appState.activeClassFilter !== 'ALL') {
    const matched = deptClasses.find(c => c.name === appState.activeClassFilter || c.id === appState.activeClassFilter);
    appState.registerDefaultClassId = matched ? matched.id : '';
  } else {
    appState.registerDefaultClassId = '';
  }
  appState.showRegisterModal = true;
  renderApp();
}

function openEditModal(studentId) {
  const all = getDepartmentStudents();
  const s = all.find(item => item.id === studentId);
  if (s) {
    appState.studentToEdit = s;
    appState.showEditModal = true;
    renderApp();
  }
}

function openDeleteModal(studentId) {
  const all = getDepartmentStudents();
  const s = all.find(item => item.id === studentId);
  if (s) {
    appState.studentToDelete = s;
    renderApp();
  }
}

function closeModals(e) {
  if (e) e.stopPropagation();
  appState.showRegisterModal = false;
  appState.showEditModal = false;
  appState.studentToEdit = null;
  appState.studentToDelete = null;
  appState.showTeacherModal = false;
  appState.teacherToEdit = null;
  appState.teacherToDelete = null;
  renderApp();
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const name = document.getElementById('regName').value;
  const classId = document.getElementById('regClass').value;
  const gender = document.getElementById('regGender').value;
  const emis = document.getElementById('regEmis').value;
  const guardian = document.getElementById('regGuardian').value;
  const phone = document.getElementById('regPhone').value;

  try {
    const res = await fetch('/api/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        classId,
        gender,
        emis,
        guardian,
        phone,
        departmentId: currentUser.departmentId
      })
    });

    if (res.ok) {
      const resData = await res.json().catch(() => ({}));
      if (resData.data) {
        applySchoolData(resData.data, true);
      } else {
        await loadServerData();
      }
      const regClassObj = getDepartmentClasses().find(c => c.id === classId || c.name === classId);
      if (regClassObj && (appState.view === 'my-class' || appState.view === 'attendance')) {
        appState.selectedClass = regClassObj.name;
      }
      appState.activeClassFilter = 'ALL';
      appState.searchQuery = '';
      closeModals();
      showToast(`Student ${name} registered to ${regClassObj ? regClassObj.name : classId}!`);
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast(`Error registering student (${res.status}: ${errData.error || res.statusText || 'Failed'}).`);
    }
  } catch (err) {
    console.error(err);
    showToast("Network error.");
  }
}

async function handleEditSubmit(e) {
  e.preventDefault();
  const id = parseInt(document.getElementById('editId').value, 10);
  const oldClassId = document.getElementById('editOldClass').value;
  const classId = document.getElementById('editClass').value;
  const name = document.getElementById('editName').value;
  const gender = document.getElementById('editGender').value;
  const emis = document.getElementById('editEmis').value;
  const guardian = document.getElementById('editGuardian').value;
  const phone = document.getElementById('editPhone').value;

  try {
    const res = await fetch('/api/students', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, oldClassId, classId, name, gender, emis, guardian, phone })
    });

    if (res.ok) {
      const resData = await res.json().catch(() => ({}));
      if (resData.data) {
        applySchoolData(resData.data, true);
      } else {
        await loadServerData();
      }
      closeModals();
      showToast(`Student record for ${name} updated!`);
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast(`Error updating student (${res.status}: ${errData.error || res.statusText || 'Failed'}).`);
    }
  } catch (err) {
    console.error(err);
    showToast("Network error.");
  }
}

async function confirmDeleteStudent() {
  const s = appState.studentToDelete;
  if (!s) return;

  try {
    const res = await fetch(`/api/students?id=${encodeURIComponent(s.id)}&classId=${encodeURIComponent(s.classKey)}`, {
      method: 'DELETE'
    });

    if (res.ok) {
      const resData = await res.json().catch(() => ({}));
      if (resData.data) {
        applySchoolData(resData.data, true);
      } else {
        await loadServerData();
      }
      closeModals();
      showToast(`Student ${s.name} was removed.`);
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast(`Error removing student (${res.status}: ${errData.error || res.statusText || 'Failed'}).`);
    }
  } catch (err) {
    console.error(err);
    showToast("Network error.");
  }
}

function setClassFilter(className) {
  appState.activeClassFilter = className;
  renderApp();
}

function changeClass(classId) {
  appState.selectedClass = classId;
  initDefaultMarks(classId, appState.selectedPeriod);
  renderApp();
}

function changePeriod(period) {
  appState.selectedPeriod = period;
  initDefaultMarks(appState.selectedClass, period);
  renderApp();
}

function changeDate(date) {
  appState.selectedDate = date;
  initDefaultMarks(appState.selectedClass, appState.selectedPeriod);
  renderApp();
}

function setStudentMark(studentId, mark) {
  const currentKey = `${currentUser.departmentId}_${appState.selectedClass}_${appState.selectedPeriod}_${appState.selectedDate}`;
  if (!appState.currentMarks[currentKey]) {
    appState.currentMarks[currentKey] = {};
  }
  appState.currentMarks[currentKey][studentId] = mark;
  renderApp();
}

function markAll(status) {
  const currentKey = `${currentUser.departmentId}_${appState.selectedClass}_${appState.selectedPeriod}_${appState.selectedDate}`;
  if (!appState.currentMarks[currentKey]) {
    appState.currentMarks[currentKey] = {};
  }
  const matchingClass = appState.classes.find(c => c.name === appState.selectedClass && c.departmentId === currentUser.departmentId);
  const students = matchingClass ? (appState.students[matchingClass.id] || []) : [];
  students.forEach(s => {
    appState.currentMarks[currentKey][s.id] = status;
  });
  renderApp();
}

async function saveCurrentAttendance() {
  const currentKey = `${currentUser.departmentId}_${appState.selectedClass}_${appState.selectedPeriod}_${appState.selectedDate}`;
  const marks = appState.currentMarks[currentKey] || {};

  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let sickCount = 0;

  Object.values(marks).forEach(m => {
    if (m === 'present') presentCount++;
    else if (m === 'absent') absentCount++;
    else if (m === 'late') lateCount++;
    else if (m === 'sick') sickCount++;
  });

  localStorage.setItem('jubaland_attendance_marks', JSON.stringify(appState.currentMarks));

  try {
    const res = await fetch('/api/attendance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: currentKey,
        departmentId: currentUser.departmentId,
        classId: appState.selectedClass,
        period: appState.selectedPeriod,
        date: appState.selectedDate,
        teacherName: currentUser.name,
        presentCount,
        absentCount,
        lateCount,
        sickCount,
        marks
      })
    });
    if (res.ok) {
      const resData = await res.json().catch(() => ({}));
      if (resData.data) {
        applySchoolData(resData.data, true);
      } else {
        applySchoolData(appState, true);
      }
      showToast(`Attendance saved for ${appState.selectedClass} · ${appState.selectedPeriod}!`);
    } else {
      const errData = await res.json().catch(() => ({}));
      showToast(`Error saving attendance (${res.status}: ${errData.error || 'Failed'}).`);
    }
  } catch (e) {
    console.error(e);
    showToast(`Attendance cached locally (offline) for ${appState.selectedClass} · ${appState.selectedPeriod}.`);
  }
}

function handleSearch(query) {
  appState.searchQuery = query;
  renderApp();
}

function setTab(tab) {
  appState.activeTab = tab;
  renderApp();
}

function exportToExcel() {
  const students = getDepartmentStudents();
  let csv = "ID,Student Name,Class,EMIS,Gender,Days,Absent,Attendance %,Guardian,Phone\n";
  students.forEach(s => {
    csv += `"${s.id}","${s.name}","${s.className}","${s.emis}","${s.gender}","${s.days || 7}","${s.absent || 0}","${s.attendance || '100%'}","${s.guardian || ''}","${s.phone || ''}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const deptName = currentUser.departmentId === 'energy' ? 'Renewable_Energy' : 'Agriculture';
  a.download = `Jubaland_${deptName}_${appState.selectedDate}.csv`;
  a.click();
  showToast("Excel export downloaded!");
}

function togglePasswordVisibility() {
  const pInput = document.getElementById('loginPassword');
  if (pInput) {
    pInput.type = pInput.type === 'password' ? 'text' : 'password';
  }
}

function showToast(msg) {
  const existing = document.querySelector('.toast-msg');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast-msg';
  toast.innerHTML = `<span>✓</span> <span>${msg}</span>`;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3500);
}

// Start
window.addEventListener('DOMContentLoaded', () => {
  initApp();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('Service worker registration skipped:', err);
    });
  }
});
