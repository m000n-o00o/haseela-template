// Build a course's comprehensive summary (الملخص الشامل) from work/<COURSE>/comprehensive.md.
// Usage (repo root): COURSE=DEMO node tools/comprehensive.js  (same as: COURSE=DEMO node tools/tidy_summary.js all)
require('child_process').execFileSync('node', [require('path').join(__dirname, 'tidy_summary.js'), 'all'], { stdio: 'inherit' });
