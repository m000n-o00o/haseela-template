// A question set of its own, kept apart from the chapter questions (another section's midterm, questions on an outside summary...).
// Source: work/<COURSE>/<id>_questions.yaml, MCQ and true/false only. Either { <chapter>: [questions] }, or a flat list in the
// order of the original paper, where each question carries its own "chapter".
// Usage (repo root): SET=practice1 COURSE=DEMO node tools/question_set.js  -> content/<COURSE>/<id>-questions.json
// Then list the set in the course's question_sets in data/courses.json: { "id": "practice1", "title": "...", "sub": "..." }
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { md, plain } = require('./lib');
const { ROOT, WORK, COURSE } = require('./config');

const SET = process.env.SET;
if (!/^[\w-]+$/.test(SET || '')) throw new Error('SET=<id> is required (letters, digits, - and _)');
let src = yaml.load(fs.readFileSync(path.join(WORK, `${SET}_questions.yaml`), 'utf8'));
const flat = Array.isArray(src); // a flat list keeps the order of the original paper
if (flat) src = { 0: src };
const items = [];
for (const ch of Object.keys(src).map(Number).sort((a, b) => a - b)) {
  for (const q of src[ch]) {
    if (q.type !== 'mcq' && q.type !== 'tf') throw new Error(`only mcq/tf allowed: ${q.id}`);
    if (q.type === 'mcq' && !(q.choices.length === 4 && q.answer >= 0 && q.answer < 4)) throw new Error(`bad answer ${q.id}`);
    if (q.type === 'tf' && typeof q.answer !== 'boolean') throw new Error(`bad answer ${q.id}`);
    if (!q.explain_en || !q.explain_ar) throw new Error(`missing explanation ${q.id}`);
    items.push({
      ...q, chapter: flat ? q.chapter : ch, source: 'extra', origin: SET, slides: q.slides || [],
      q_html: md(q.q, { inline: true }),
      q_plain_html: md(plain(q.q), { inline: true }),
      choices_html: q.choices ? q.choices.map(c => md(String(c), { inline: true })) : undefined,
      explain_en_html: md(q.explain_en, { inline: true }),
      explain_ar_html: md(q.explain_ar, { inline: true }),
    });
  }
}
if (new Set(items.map(q => q.id)).size !== items.length) throw new Error('duplicate ids');
const out = path.join(ROOT, 'content', COURSE, `${SET}-questions.json`);
fs.writeFileSync(out, JSON.stringify({ course: COURSE, questions: items }, null, 1));
console.log(`${items.length} questions -> ${path.relative(ROOT, out)}`);
