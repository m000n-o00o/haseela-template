// Printable exams, each in two files: X-No-Answers.pdf (for solving on paper) and X-With-Answers.pdf (answer + explanation + key).
// Usage (repo root), after the questions themselves are built:
//   KIND=sim      COURSE=DEMO node tools/exam_pdf.js   the exam simulator, one pair per version -> content/DEMO/DEMO-Exam-Simulator-V1-...
//                                                      (then run tools/exam_sim.js once more: it switches the download links on)
//   KIND=midterm  COURSE=DEMO node tools/exam_pdf.js   every question whose source is midterm        -> content/DEMO/DEMO-Midterm-...
//   KIND=quizzes  COURSE=DEMO node tools/exam_pdf.js   every question whose source is quiz1, quiz2.. -> content/DEMO/DEMO-Quizzes-...
//   KIND=set SET=practice1 COURSE=DEMO node tools/exam_pdf.js   a question set                       -> content/DEMO/DEMO-practice1-...
// Midterm and quizzes: list them in the course's "exam_files" in data/courses.json, { "title", "file": "DEMO-Midterm", "note" }.
// A question set: list the two files under the set's "files". TITLE="..." changes the heading. CHROME=/path/to/chrome uses an installed Chrome.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { page } = require('./lib');
const { isoBidi } = require('./bidi');
const { ROOT, COURSE } = require('./config');

const DIR = path.join(ROOT, 'content', COURSE);
const json = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const KIND = process.env.KIND || 'sim';
const info = json('../../data/courses.json').courses.find((c) => c.code === COURSE) || {};
const course = info.name_ar || info.name || COURSE;

function chapterQuestions(test) {
  return json('chapters.json').chapters.filter((c) => !c.review).sort((a, b) => a.n - b.n).flatMap((c) =>
    json(`ch${String(c.n).padStart(2, '0')}/questions.json`).questions.filter((q) => test(q.source || '') && (q.type === 'mcq' || q.type === 'tf')).map((q) => ({ ...q, chapter: c.n })));
}
const jobs = {
  sim: () => json('exam-sim.json').sets.map((s, i, all) => ({ file: `Exam-Simulator-${s.v.toUpperCase()}`, title: 'محاكي الاختبار' + (s.title ? `، ${s.title}` : all.length > 1 ? `، النسخة ${i + 1}` : ''), questions: s.questions })),
  midterm: () => [{ file: 'Midterm', title: 'أسئلة الميد', questions: chapterQuestions((s) => s === 'midterm') }],
  quizzes: () => [{ file: 'Quizzes', title: 'أسئلة الكويزات', questions: chapterQuestions((s) => /^quiz\d*$/.test(s)).sort((a, b) => a.source.localeCompare(b.source) || a.chapter - b.chapter), exam: true }],
  set: () => [{ file: process.env.SET, title: ((info.question_sets || []).find((x) => x.id === process.env.SET) || {}).title || 'أسئلة تدريبية', questions: json(`${process.env.SET}-questions.json`).questions }],
};
if (!jobs[KIND]) throw new Error('KIND must be one of: ' + Object.keys(jobs).join(', '));

const css = `@page{size:A4;margin:14mm 14mm 16mm}html,body{background:#fff!important}
body{margin:0;font-size:10.6pt;line-height:1.5;color:#22122e}
header{background:#5a2a7c;color:#fff;border-radius:12px;padding:14px 20px;margin-bottom:14px;direction:rtl;font-family:var(--font-arabic)}
header h1{margin:0;font:600 18pt/1.4 var(--font-arabic);color:#fff}header p{margin:2px 0 0;font-size:10.5pt}
.nm{direction:rtl;margin:0 0 12px;color:#655773;font-family:var(--font-arabic)}
.q{break-inside:avoid;border-bottom:1px solid #e6dfec;padding:10px 0 11px;direction:ltr}
.s{display:flex;gap:9px;font-weight:600;font-size:11.2pt}.n{color:#5a2a7c;min-width:24px}
.sim-fig{display:block;width:300px;margin:8px 0 4px 33px}
.ops{list-style:none;margin:6px 0 0 33px;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:3px 18px}.ops.long{grid-template-columns:1fr}
.ops li{padding:2px 8px;border-radius:6px}.ops b{margin-right:7px;color:#655773;font-weight:600}
.ops .ok{background:#dcf5e8;color:#0f5236;font-weight:600}.ops .ok b{color:#0f5236}
.e{margin:7px 0 0 33px;background:#f5f1f8;border-radius:8px;padding:7px 11px;font-size:9.8pt}.e p{margin:0}
.e .ar{direction:rtl;text-align:right;margin-top:3px;font-family:var(--font-arabic)}.e .r{color:#655773;font-size:8.8pt;margin-top:3px}
.k{break-before:page}.k h2{direction:rtl;text-align:right;font:600 14pt var(--font-arabic);color:#5a2a7c;margin:0 0 10px}
.kg{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;direction:ltr}.kg div{border:1px solid #e6dfec;border-radius:8px;padding:6px 10px}.kg b{float:right;color:#176544;font-weight:600}
.plain .hs-key{background:none;padding:0}`;

const count = (n) => (n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالان' : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? 'أسئلة' : 'سؤالًا'}`);
const examName = (s) => (s === 'midterm' ? 'Midterm' : 'Quiz ' + s.slice(4));
const right = (q) => (q.type === 'tf' ? (q.answer ? 0 : 1) : q.answer);
function render(job, solved) {
  const L = 'ABCD', N = job.questions.length;
  const one = (q, i) => {
    const ops = q.type === 'tf' ? ['True', 'False'] : q.choices_html, k = right(q);
    const long = q.type !== 'tf' && Math.max(...q.choices.map((x) => String(x).length)) > 44;
    return `<section class="q"><div class="s"><span class="n">${i + 1}</span><span>${solved ? q.q_html : q.q_plain_html || q.q_html}</span></div>${q.fig_html || ''}` +
      `<ol class="ops${long ? ' long' : ''}">${ops.map((x, j) => `<li${solved && j === k ? ' class="ok"' : ''}><b>${L[j]}.</b>${x}${solved && j === k ? ' ✓' : ''}</li>`).join('')}</ol>` +
      (solved ? `<div class="e"><p>${q.explain_en_html}</p><p class="ar">${isoBidi(q.explain_ar_html)}</p><p class="r">${job.exam ? examName(q.source) + ' · ' : ''}Chapter ${q.chapter}${(q.slides || []).length ? `, slide ${q.slides.join(', ')}` : ''}</p></div>` : '') + '</section>';
  };
  const key = solved ? `<div class="k"><h2>مفتاح الإجابات</h2><div class="kg">${job.questions.map((q, i) => `<div>${i + 1}<b>${q.type === 'tf' ? (q.answer ? 'True' : 'False') : L[q.answer]}</b></div>`).join('')}</div></div>` : '';
  const title = process.env.TITLE || `${job.title}: ${course}`;
  return page({ title, extraCss: css, body: `<div class="${solved ? '' : 'plain'}"><header><h1>${isoBidi(title)}</h1><p>${count(N)} · ${solved ? 'مع الحلول والشرح' : 'بدون حلول'}</p></header>${solved ? '' : `<div class="nm">الدرجة: ______ من ${N}</div>`}${job.questions.map(one).join('')}${key}</div>` });
}

(async () => {
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
  for (const job of jobs[KIND]()) {
    if (!job.questions.length) { console.log(`${COURSE}: no ${KIND} questions, nothing written`); continue; }
    for (const solved of [false, true]) {
      const tmp = path.join(require('os').tmpdir(), `exam-${process.pid}.html`), out = `${COURSE}-${job.file}-${solved ? 'With' : 'No'}-Answers.pdf`;
      fs.writeFileSync(tmp, render(job, solved));
      const p = await b.newPage();
      await p.goto('file://' + tmp);
      await p.evaluate(() => document.fonts.ready);
      await p.pdf({ path: path.join(DIR, out), preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<i></i>',
        footerTemplate: `<div style="width:100%;text-align:center;font-size:8px;color:#655773">Haseela · ${COURSE} · <span class="pageNumber"></span> / <span class="totalPages"></span></div>` });
      await p.close(); fs.unlinkSync(tmp);
      console.log(`wrote content/${COURSE}/${out} (${job.questions.length} questions)`);
    }
  }
  await b.close();
})();
