// Shared paths. Run tools from the repo root: COURSE=DEMO node tools/build.js 1,2,3
const path = require('path');
const ROOT = process.env.HASEELA_ROOT || path.resolve(__dirname, '..');
const COURSE = process.env.COURSE || 'DEMO';
// VARIANT=v2: a second slide set for the same chapters (slides + translation only): work/<COURSE>/v2, .build/*/<COURSE>/v2
const VARIANT = process.env.VARIANT || '';
module.exports = {
  ROOT, COURSE, VARIANT,
  WORK: path.join(ROOT, 'work', COURSE, VARIANT),            // translation/summary/explain md, glossary.yaml, questions.yaml, viz/chN/*.html
  SHARED: path.join(ROOT, 'work', '_shared'),       // print tokens, viz style
  SRC: path.join(ROOT, '.build', 'src', COURSE, VARIANT),    // prepared slides: chN.pdf, txtN/, webpN/, jpgN/ (not committed)
  OUT: path.join(ROOT, '.build', 'out', COURSE, VARIANT),    // built chapter folders chNN/ (not committed)
};
