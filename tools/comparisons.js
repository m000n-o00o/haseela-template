// Build the course's comparisons sheet (every "X vs Y" of the course, one table each).
// Usage (repo root): COURSE=DEMO node tools/comparisons.js   -> content/<COURSE>/<COURSE>-Comparisons.pdf
// Source: work/<COURSE>/tidy/comparisons.md, in the syntax of tools/tidy_summary.js, plus:
//   "مصدر: 28, 30-32"   on the line after "### EN | AR": the slide numbers
//   "! English :: Arabic"  the line to remember, under its table
// The index on the first page is made from the "####" chapters and "###" titles.
const fs = require('fs');
const path = require('path');
const { build, body } = require('./tidy_summary');
const { md } = require('./lib');
const { isoBidi } = require('./bidi');
const { ROOT, WORK, COURSE } = require('./config');

const inl = t => md(t.trim(), { inline: true });
const src = fs.readFileSync(path.join(WORK, 'tidy', 'comparisons.md'), 'utf8').replace(/\r/g, '');
const t = src.match(/^# (.+)$/m)[1], a = src.match(/^## (.+)$/m)[1];

const chapters = src.split(/^#### /m).slice(1).map(p => {
  const nl = p.indexOf('\n'), [n, e, ar] = p.slice(0, nl).split(' | ').map(x => x.trim());
  return { n, e, ar, items: p.slice(nl + 1).split(/^### /m).slice(1).map(s => {
    const [head, ...rest] = s.split('\n'), [en, arT] = head.split(' | ').map(x => x.trim());
    let slides = '', key = '', main = [];
    for (const l of rest) {
      if (l.startsWith('مصدر:')) slides = l.slice(5).trim();
      else if (l.startsWith('! ')) key += l.slice(2) + '\n';
      else main.push(l);
    }
    return { en, ar: arT, slides, key: key.trim(), main: main.join('\n').trim() };
  }) };
});
let k = 0;
for (const c of chapters) for (const x of c.items) x.k = ++k;

const css = `<style>
.ix{columns:3;column-gap:6mm;margin:3mm 0 0;direction:ltr}
.ix section{margin:0 0 2.6mm}
.ix h3{margin:0 0 .8mm;font:600 8.3pt/1.35 var(--font-sans);break-after:avoid;color:var(--brand);border-bottom:1.5px solid var(--brand-soft);padding-bottom:.6mm}
.ix a{display:grid;grid-template-columns:6mm 1fr;color:inherit;text-decoration:none;font:400 7.7pt/1.42 var(--font-sans)}
.ix a i{font-style:normal;color:var(--ink-muted)}
.intro{direction:rtl;text-align:right;font-family:var(--font-arabic);margin:2.5mm 0 0;font-size:9.6pt}
.ix+.chap{break-before:page;margin-top:0}
.cmp{break-inside:avoid;margin:0 0 4.2mm}
.cmp.long{break-inside:auto}
.cmp .sec{margin:4.2mm 0 1.8mm;align-items:center}
.cmp .cn{font:600 8pt/5.4mm var(--font-sans);min-width:5.4mm;height:5.4mm;padding:0 1.2mm;box-sizing:border-box;border-radius:99px;background:var(--brand);color:#fff;text-align:center}
.cmp .sec h2.en{flex:1}
.cmp .sl{font:400 7.6pt var(--font-sans);color:var(--ink-muted);white-space:nowrap}
.cmp .tb{margin-bottom:1.6mm}
.cmp .tb table{table-layout:auto}
.cmp td{vertical-align:top}
.cmp td:nth-child(n+2):not(.r){min-width:26mm}
.cmp .tb:not(.defs) th.r:last-child{width:25%}
.cmp .w5 td,.cmp .w5 th,.cmp .w6 td,.cmp .w6 th{padding-inline:1.8mm;font-size:8.8pt}
.cmp .tb:not(.defs).w5 th.r:last-child{width:19%}
.cmp .tb:not(.defs).w6 th.r:last-child{width:17%}
.cmp .w5 td:nth-child(n+2):not(.r),.cmp .w6 td:nth-child(n+2):not(.r){min-width:0}
.cmp .w6 td:first-child .en{min-width:0}
.cmp .key{display:grid;grid-template-columns:1.6fr 1fr;gap:7mm;align-items:center;background:#f3f8f5;border-radius:6px;padding:1.5mm 3mm}
.cmp .key .ar{text-align:right}
.cmp .trap{margin-bottom:0}
</style>`;

const ix = `<p class="intro">${isoBidi(inl(`جداول المقارنات مرتّبة على الشباتر، وعددها ${k}. العمود الأيمن يوضّح الفرق بالعربي، والسطر الأخضر هو الخلاصة. ورقم السلايد بجانب كل عنوان.`))}</p><div class="ix">${chapters.map(c => `<section><h3>${/^\d+$/.test(c.n) ? `Chapter ${c.n} · ` : ''}${inl(c.e)}</h3>${c.items.map(x => `<a href="#c${x.k}"><i>${x.k}</i><span>${inl(x.en)}</span></a>`).join('')}</section>`).join('')}</div>`;

const one = x => {
  const cols = (x.main.split('\n').find(l => l.startsWith('|')) || '').split('|').length - 2, rows = (x.main.match(/^\|/gm) || []).length;
  const html = body(x.main, 0).replace(/<a href="[^"]*"[^>]*>([^<]*)<\/a>/g, '$1').replace(/class="tb/g, `class="tb w${cols}`);
  const parts = html.split(/(?=<div class="trap">)/);
  const key = x.key.split('\n').filter(Boolean).map(l => { const [e, r] = l.split(' :: '); return `<div class="key"><span class="en" dir="ltr">${inl(e)}</span><span class="ar" dir="rtl">${isoBidi(inl(r))}</span></div>`; }).join('');
  return `<div class="cmp${rows > 14 ? ' long' : ''}" id="c${x.k}"><div class="sec"><span class="cn">${x.k}</span><h2 class="en" dir="ltr">${inl(x.en)}</h2>${x.slides ? `<span class="sl" dir="ltr">${/[,-]/.test(x.slides) ? "Slides" : "Slide"} ${x.slides}</span>` : ''}<h2 class="ar" dir="rtl">${isoBidi(inl(x.ar))}</h2></div>${parts[0]}${key}${parts.slice(1).join('')}</div>`;
};
const html = css + ix + chapters.map(c => `<div class="chap"><span class="en" dir="ltr">${/^\d+$/.test(c.n) ? `Chapter ${c.n} · ` : ''}${inl(c.e)}</span><span class="ar" dir="rtl">${isoBidi(inl(c.ar))}</span></div>` + c.items.map(one).join('')).join('');

(async () => {
  await build({ t, a, html }, process.env.OUT || path.join(ROOT, 'content', COURSE, `${COURSE}-Comparisons.pdf`), 'Comparisons', 'كل الشباتر', 'ملف المقارنات');
  console.log(k + ' comparisons');
  process.exit(0);
})();
