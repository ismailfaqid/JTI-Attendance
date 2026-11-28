// add_template_data.js – populate each student with sample report, follow‑up, and exam result objects
const fs = require('fs');
const path = require('path');
const dataPath = path.join(__dirname, 'data', 'students.json');
let data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));

for (const classKey of Object.keys(data.students)) {
  const students = data.students[classKey];
  for (const student of students) {
    // Ensure arrays exist
    student.reports = student.reports || [];
    student.followUps = student.followUps || [];
    student.examResults = student.examResults || [];

    // Add a sample report if empty
    if (student.reports.length === 0) {
      student.reports.push({
        date: new Date().toISOString().split('T')[0],
        teacher: "Template Teacher",
        comment: "Student performance satisfactory.",
        attendance: student.attendance || "100%"
      });
    }

    // Add a sample follow‑up if empty
    if (student.followUps.length === 0) {
      student.followUps.push({
        date: new Date().toISOString().split('T')[0],
        action: "Schedule parent‑teacher meeting",
        status: "Pending"
      });
    }

    // Add a sample exam result if empty
    if (student.examResults.length === 0) {
      student.examResults.push({
        subject: "General Studies",
        exam: "Midterm",
        date: new Date().toISOString().split('T')[0],
        score: 85,
        grade: "B"
      });
    }
  }
}

fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf-8');
console.log('Populated students.json with template data');

