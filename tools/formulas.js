// Build a course's equations sheet (ملف المعادلات) from work/<COURSE>/tidy/formulas.md in the tidy layout.
// Usage (repo root): COURSE=DEMO node tools/formulas.js  ->  content/<COURSE>/<COURSE>-Formulas.pdf
require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'tidy_summary.js'), 'formulas'], { stdio: 'inherit' });
