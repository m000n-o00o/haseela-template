// Exam simulator questions: work/<COURSE>/exam_sim.yaml -> content/<COURSE>/exam-sim.json
// Run: COURSE=DEMO node tools/exam_sim.js
// The page is bank.html?c=<COURSE>&set=sim (pageSim in assets/app.js); it shows when the course has "exam_sim": true in data/courses.json.
// The yaml holds one or more versions: v1: [questions], v2: [questions]. Printable files: tools/exam_pdf.js.
const fs = require('fs'), path = require('path'), yaml = require('js-yaml');
const ROOT = path.join(__dirname, '..'), COURSE = process.env.COURSE || 'DEMO';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mark = (s) => esc(s).replace(/==(.+?)==/g, '<span class="hs-key">$1</span>');
const plain = (s) => String(s).replace(/==(.+?)==/g, '$1');

// ---------- drawings ----------
// fig: loss  ->  work/<COURSE>/figs/loss.svg, placed under the question. Draw with currentColor so it works in light and dark.
const figFile = (name) => path.join(ROOT, 'work', COURSE, 'figs', path.basename(String(name)) + '.svg');
const figure = (name) => fs.readFileSync(figFile(name), 'utf8').replace(/<\?xml.*?\?>|<!DOCTYPE[^>]*>|<!--[\s\S]*?-->|<script[\s\S]*?<\/script>/gi, '').replace(/<svg/, '<svg class="sim-fig"').trim();

// ---------- build ----------
const sets = yaml.load(fs.readFileSync(path.join(ROOT, 'work', COURSE, 'exam_sim.yaml'), 'utf8'));
const titles = sets.titles || {}; delete sets.titles; // titles: {v1: الميد, v2: الفاينل} names the versions; without it they are النسخة 1, 2...
const ids = new Set();
const build = (q) => {
  const bad = (m) => { throw new Error(q.id + ': ' + m); };
  if (ids.has(q.id)) bad('duplicate id'); ids.add(q.id);
  if (!q.ch || !q.slides || !q.slides.length) bad('chapter and slides are required');
  if (q.type === 'mcq' ? !(q.choices.length === 4 && new Set(q.choices).size === 4 && q.choices[q.answer] !== undefined) : !(q.type === 'tf' && typeof q.answer === 'boolean')) bad('choices/answer');
  if (q.fig && !fs.existsSync(figFile(q.fig))) bad('missing drawing work/' + COURSE + '/figs/' + q.fig + '.svg');
  const o = { id: q.id, type: q.type, chapter: q.ch, slides: q.slides, q: plain(q.q), q_html: mark(q.q), q_plain_html: esc(plain(q.q)) };
  if (q.choices) { o.choices = q.choices; o.choices_html = q.choices.map(esc); }
  Object.assign(o, { answer: q.answer, explain_en: plain(q.explain_en), explain_en_html: mark(q.explain_en), explain_ar: q.explain_ar, explain_ar_html: esc(q.explain_ar) });
  if (q.more) o.more = q.more;
  if (q.fig) o.fig_html = figure(q.fig);
  return o;
};
// pdf: the version has printable files, content/<code>/<code>-Exam-Simulator-V1-No-Answers.pdf and -With-Answers.pdf
const hasPdf = (v) => ['No', 'With'].every((x) => fs.existsSync(path.join(ROOT, 'content', COURSE, `${COURSE}-Exam-Simulator-${v.toUpperCase()}-${x}-Answers.pdf`)));
const out = { course: COURSE, sets: Object.keys(sets).map((v) => ({ v, ...(titles[v] && { title: titles[v] }), ...(hasPdf(v) && { pdf: true }), questions: sets[v].map(build) })) }; // v1, v2...: the versions of the exam
fs.writeFileSync(path.join(ROOT, 'content', COURSE, 'exam-sim.json'), JSON.stringify(out, null, 1) + '\n');
for (const x of out.sets) console.log(COURSE + ' simulator ' + x.v + ': ' + x.questions.length + ' questions (' + x.questions.filter((q) => q.type === 'mcq').length + ' MCQ)');
