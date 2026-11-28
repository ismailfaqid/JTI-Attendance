// populate_initial_data.js – add a sample report, follow‑up, and exam result for each student
const fs = require('fs');
const path = require('path');
const dataPath = path.join(__dirname, 'data', 'students.json');
let data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

for (const classKey of Object.keys(data.students)) {
  const students = data.students[classKey];
  for (const s of students) {
    // ensure arrays exist
    s.reports = s.reports || [];
    s.followUps = s.followUps || [];
    s.examResults = s.examResults || [];

    // Sample report (attendance)
    if (s.reports.length === 0) {
      s.reports.push({
        studentId: s.emis || s.id,
        class: s.class,
        dateRange: { from: '2026-10-21', to: '2026-11-19' },
        guardian: { name: s.guardian || '', phone: s.phone || '' },
        attendance: s.attendance || '100%',
        daysRecorded: 7,
        presentDays: 7,
        absentDays: 0,
        sickDays: 0,
        latePeriods: 0,
        monthly: [],
        dayByDay: []
      });
    }

    // Sample follow‑up (low attendance placeholder)
    if (s.followUps.length === 0) {
      s.followUps.push({
        date: new Date().toISOString().split('T')[0],
        action: 'Contact guardian for attendance issue',
        status: 'Pending',
        notes: ''
      });
    }

    // Sample exam result
    if (s.examResults.length === 0) {
      s.examResults.push({
        studentId: s.emis || s.id,
        class: s.class,
        exam: 'Midterm',
        year: '2026/2027',
        formMaster: 'Jibril Mohamed Sheikh',
        subjects: {
          CARABI: null,
          CILMIBULSHO: null,
          ENGLISH: null,
          SAYNIS: null,
          SOOMALI: null,
          TARBIYO: null,
          XISAAB: null
        },
        total: 0,
        percentage: null,
        rank: null,
        remarks: 'Result data as displayed in the class results page'
      });
    }
  }
}

fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf-8');
console.log('Initial data populated');

