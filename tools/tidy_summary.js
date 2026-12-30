// Build tidy summaries (tables / equations / solved problems each in their own place).
// Usage (repo root): COURSE=DEMO node tools/tidy_summary.js 1,2   -> content/<COURSE>/chNN/<COURSE>-ChNN-Summary.pdf
// Source: work/<COURSE>/tidy/chN.md
//   "# EN title", "## AR title", "### Section EN | Section AR"
//   | markdown | table |      Arabic-only cells are set right-to-left; "^caption" on the line before a table = its caption
//   - English :: Arabic        one bilingual row (consecutive rows form one block)
//   A → B → C                  steps in order
//   [eq] Name EN | Name AR     then $$..$$ lines, "- $x$ :: معنى الرمز" symbol lines, "ع: note"
//                              ([eq*] = full width; the others sit two in a row)
//   [calc] Name EN | Name AR   then "? given", "Label :: working" steps, "= answer", "ع: note"
//   [trap] English :: Arabic
//   @defs                      the chapter's terms from glossary.yaml ("@defs N", "@defs except: A; B", "@defs only: A; B")
//   @include file.md           another tidy file's blocks (without its titles)
//   in [eq]: "طريقة: ..." how to use it,  "مصدر: ..." slide reference, "دك: ..." what was said about it in the review, "Label :: working" example steps, "= answer"
// A chapter with no tidy/chN.md is laid out from the reviewed chN_summary.md as it is (same words, split into short points).
// COURSE=DEMO node tools/tidy_summary.js all           -> the comprehensive summary (comprehensive.md, or tidy/comprehensive.md)
// COURSE=DEMO node tools/tidy_summary.js formulas     -> the equations sheet (tidy/formulas.md)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { md, page, DISCLAIMER, LOGO } = require('./lib');
const { isoBidi } = require('./bidi');
const yaml = require('js-yaml');
const summary = require('./summary');
const { ROOT, WORK, COURSE } = require('./config');
const TIDY = path.join(WORK, 'tidy');

const AR = /[\u0600-\u06FF]/;
const pad = n => String(n).padStart(2, '0');
const pair = s => { const i = s.indexOf(' :: '); return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i + 4).trim()]; };
const en = t => `<span class="en" dir="ltr">${md(t, { inline: true })}</span>`;
const ar = t => ((t = t.replace(/المظلَّلة|المظللة/g, 'الملوّنة')), `<span class="ar" dir="rtl">${isoBidi(md(t, { inline: true }))}</span>`);
const auto = t => (AR.test(t) ? ar(t) : en(t));

function table(lines, cap) {
  const rows = lines.filter(r => !/^\|\s*:?-{2,}/.test(r)).map(r => r.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|')));
  const [head, ...body] = rows;
  const rtl = head.map((_, i) => body.filter(r => AR.test(r[i] || '')).length > body.length / 2);
  const cell = (t, c, i) => `<${t}${rtl[i] ? ' class="r"' : ''}>${c ? auto(c) : ''}</${t}>`;
  return `<div class="tb${body.length > 10 ? ' long' : ''}">${cap ? `<p class="cap">${auto(cap)}</p>` : ''}<table><thead><tr>${head.map((c, i) => cell('th', c, i)).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map((c, i) => cell('td', c, i)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const title = (cls, tag, l) => { const [e, a] = l.split(' | '); return `<div class="hd ${cls}"><span class="tag">${tag}</span><b class="en" dir="ltr">${md(e, { inline: true })}</b>${a ? `<b class="ar" dir="rtl">${isoBidi(md(a, { inline: true }))}</b>` : ''}</div>`; };

function eq(lines) {
  let h = '', sy = [], nt = '', st = '', an = '', src = '';
  for (const l of lines.slice(1)) {
    if (l.startsWith('$$')) h += `<div class="f">${md(l, { inline: true })}</div>`;
    else if (l.startsWith('- ')) sy.push(pair(l.slice(2)));
    else if (l.startsWith('ع:')) nt += `<p class="nt">${ar(l.slice(2).trim())}</p>`;
    else if (l.startsWith('طريقة:')) nt += `<p class="nt"><b class="lb2">الطريقة</b>${ar(l.slice(6).trim())}</p>`;
    else if (l.startsWith('دك:')) nt += `<p class="nt dr"><b class="lb2">من المراجعة</b>${ar(l.slice(3).trim())}</p>`;
    else if (l.startsWith('مصدر:')) src = l.slice(5).trim();
    else if (l.startsWith('= ')) an += `<div class="an"><span class="k">الناتج</span>${en(l.slice(2))}</div>`;
    else if (l.includes(' :: ')) { const [a, b] = pair(l); st += `<li><span class="lb">${auto(a)}</span><span class="wk">${en(b)}</span></li>`; }
    else throw new Error('eq line? ' + l);
  }
  const s = sy.length ? `<div class="sy">${sy.map(([a, b]) => `<div>${auto(a)}${ar(b)}</div>`).join('')}</div>` : '';
  const ex = st || an ? `<div class="ex"><b class="lb2" dir="rtl">مثال</b>${st ? `<ol dir="ltr">${st}</ol>` : ''}${an}</div>` : '';
  return `<div class="box eq${lines[0].startsWith('[eq*]') ? ' wide' : ''}">${title('', 'معادلة', lines[0].replace(/^\[eq\*?\] /, ''))}${h}${s}${nt}${ex}${src ? `<div class="src" dir="ltr">${src}</div>` : ''}</div>`;
}
function calc(lines) {
  let g = '', st = '', an = '', nt = '';
  for (const l of lines.slice(1)) {
    if (l.startsWith('? ')) g += `<div class="gv"><span class="k">المعطيات</span>${en(l.slice(2))}</div>`;
    else if (l.startsWith('= ')) an += `<div class="an"><span class="k">الناتج</span>${en(l.slice(2))}</div>`;
    else if (l.startsWith('ع:')) nt += `<p class="nt">${ar(l.slice(2).trim())}</p>`;
    else { const [a, b] = pair(l); st += `<li><span class="lb">${auto(a)}</span><span class="wk">${en(b)}</span></li>`; }
  }
  return `<div class="box calc">${title('', 'مسألة', lines[0].replace('[calc] ', ''))}${g}${st ? `<ol dir="ltr">${st}</ol>` : ''}${an}${nt}</div>`;
}
let GL = null;
function defs(n, arg) {
  GL = GL || yaml.load(fs.readFileSync(path.join(WORK, 'glossary.yaml'), 'utf8'));
  let t = (GL[n] || { terms: [] }).terms;
  const m = arg.match(/^(except|only):\s*(.*)$/);
  if (m) {
    const list = m[2].split(';').map(x => x.trim());
    for (const x of list) if (!t.some(y => y.term === x)) throw new Error(`no term "${x}" in ${COURSE} ${n}`);
    t = m[1] === 'only' ? list.map(x => t.find(y => y.term === x)) : t.filter(y => !list.includes(y.term));
  }
  const up = x => String(x || '').trim();
  return `<div class="tb defs"><table><thead><tr><th><span class="en" dir="ltr">Term</span></th><th><span class="en" dir="ltr">Definition</span></th><th class="r"><span class="ar" dir="rtl">التعريف</span></th></tr></thead><tbody>${t.map(x => `<tr><td>${en(x.term)}${x.ar ? `<span class="ar ta" dir="rtl">${isoBidi(x.ar)}</span>` : ''}</td><td>${en(up(x.def_en))}</td><td class="r">${ar(up(x.def_ar))}</td></tr>`).join('')}</tbody></table></div>`;
}

// ---------- layout straight from the reviewed summary source ----------
const calm = t => t.replace(/\*{3,}(?=[\w@.])/g, m => '\uE010'.repeat(m.length)).replace(/\*\*([^*]*==[^*]*)\*\*/g, (_, x) => `**${x.replace(/==/g, '')}**`).replace(/==\s*(\S(?:[^=]|=(?!=))*?)==/g, (_, x) => `**${x.replace(/\*\*/g, '')}**`).replace(/\*\*([^*]*)\*\*\*\*([^*]*)\*\*/g, '**$1$2**');
function split(t) {
  // Split at "; ", " · " and sentence ends, never inside brackets, quotes, bold text or math.
  const out = []; let d = 0, b = false, m = false, q = false, cur = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i], two = t.slice(i, i + 2);
    if (two === '**') { b = !b; cur += two; i++; continue; }
    if (c === '$') m = !m;
    if (!m) { if ('([{'.includes(c)) d++; if (')]}'.includes(c)) d = Math.max(0, d - 1); if (c === '“') q = true; if (c === '”') q = false; }
    if (!d && !b && !m && !q) {
      if (/\s/.test(c) && cur.trim() && /^\s(?:\*\*)?\d{1,2}[.)] (?=\S)/.test(t.slice(i, i + 9)) && /[.;,)\w*]$/.test(cur)) { out.push(cur.replace(/[;,]$/, '')); cur = ''; continue; }
      if (two === '; ') { out.push(cur); cur = ''; i++; continue; }
      if (t.slice(i, i + 3) === ' · ') { out.push(cur); cur = ''; i += 2; continue; }
      if (two === '. ' && !/(?:^|[\s*(])[1-9]\d?$/.test(cur) && /^[A-Z*$“(→\d]/.test(t.slice(i + 2)) && (t.slice(i + 2, i + 4) === '**' ? !/\b(?:vs|e\.g|i\.e)$/.test(cur) : !/(?:\b(?:vs|e\.g|i\.e|etc|al|No|Dr|St)|\b[A-Z])$/.test(cur))) { out.push(cur); cur = ''; i++; continue; }
    }
    cur += c;
  }
  out.push(cur);
  return out.map(x => x.trim().replace(/\.$/, '')).filter(Boolean);
}
// ", **next**" outside brackets
function commas(t) {
  const out = []; let d = 0, cur = '';
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '(') d++; if (t[i] === ')') d--;
    const m = !d && t.slice(i).match(/^, (?:and )?(?=\*\*)/);
    if (m && (cur.match(/\*\*/g) || []).length % 2 === 0) { out.push(cur); cur = ''; i += m[0].length - 1; continue; }
    cur += t[i];
  }
  return [...out, cur];
}
function points(t) {
  t = calm(t);
  let ps = split(t).flatMap(p => {
    // "Label: **A** (..), **B** (..), **C** (..)" -> label + one point each
    const m = p.match(/^(.{3,60}?:(?:\*\*)?)\s+(.+)$/);
    const bits = commas(m ? m[2] : p);
    if (bits.length >= 3 && bits.every(x => /^(\d\) )?\*\*/.test(x) && (x.match(/\*\*/g) || []).length % 2 === 0 && x.split('(').length === x.split(')').length)) return [...(m ? [{ h: m[1] }] : []), ...bits];
    return [p];
  });
  // "**Label:** text" (colon inside the bold) opens a group when more than one point follows it before the next label;
  // "**Term**: text" stays a point, except a lone leading one that names the whole block.
  const lab = x => typeof x === 'string' && x.match(/^(\*\*[^*]{2,60}:\*\*)\s+(.+)$/);
  if (ps.length > 1) {
    const at = ps.map((x, i) => (lab(x) || x.h ? i : -1)).filter(i => i >= 0);
    ps = ps.flatMap((x, i) => { const m = lab(x); if (!m) return [x]; const nx = at.find(j => j > i) ?? ps.length; return nx - i > 1 ? [{ h: m[1] }, m[2]] : [x]; });
    const m = typeof ps[0] === 'string' && ps[0].match(/^(\*\*[^*]{2,60}\*\*:)\s+(.+)$/);
    if (m && !ps.slice(1).some(x => x.h || /^\*\*[^*]+(?::\*\*|\*\*(?: \([^)]*\))?\s*[:=])/.test(x))) ps = [{ h: m[1] }, m[2], ...ps.slice(1)];
  }
  const cap1 = x => x.replace(/^(\*\*)?([a-z])(?=[a-z]+(?:[\s,)*:]|$))/, (_, a, c) => (a || '') + c.toUpperCase());
  if (ps.length === 1) return `<span class="en" dir="ltr">${md(ps[0], { inline: true })}</span>`;
  let h = '', open = false;
  for (const p of ps) {
    if (p.h) { if (open) { h += '</ul>'; open = false; } h += `<p class="ph">${md(p.h, { inline: true })}</p>`; continue; }
    if (!open) { h += '<ul>'; open = true; }
    h += `<li>${md(cap1(p), { inline: true })}</li>`;
  }
  return `<div class="en pts" dir="ltr">${h}${open ? '</ul>' : ''}</div>`;
}
const TAG = { ex: ['مثال', 'g'], warn: ['انتبه', 'w'] };
function autoTable(src, note) {
  const rs = src.trim().split('\n').filter(r => !/^\|\s*:?-{2,}/.test(r)).map(r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => {
    const m = c.match(/<ar>([\s\S]*?)<\/ar>/);
    return { e: calm(c.replace(/<ar>[\s\S]*?<\/ar>/, '').trim().replace(/\\\|/g, '|')), a: m ? m[1].trim() : '' };
  }));
  const [head, ...body] = rs, w = head.length;
  const has = body.some(r => r.some(c => c.a));
  // Arabic of the whole row goes in one column at the right: "الاسم: المعنى · ...".
  const arOf = r => { const f = w > 1 ? r[0].a : '', rest = (w > 1 ? r.slice(1) : r).map(c => c.a).filter(Boolean).join(' · '); return f && rest ? `**${f}:** ${rest}` : f || rest; };
  const wide = w >= 4 && has;
  if (wide) return `<div class="tb under"><table><thead><tr>${head.map(c => `<th>${en(c.e)}${c.a ? `<span class="ar ta" dir="rtl">${isoBidi(c.a)}</span>` : ''}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${en(c.e)}${c.a ? `<span class="ar ta" dir="rtl">${isoBidi(c.a)}</span>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table>${note ? `<p class="nt">${ar(note)}</p>` : ''}</div>`;
  return `<div class="tb c${w}${body.length > 10 ? ' long' : ''}"><table><thead><tr>${head.map(c => `<th>${en(c.e)}${c.a ? `<span class="ar ta" dir="rtl">${isoBidi(c.a)}</span>` : ''}</th>`).join('')}${has ? '<th class="r"><span class="ar" dir="rtl">بالعربية</span></th>' : ''}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${c.e ? en(c.e) : ''}</td>`).join('')}${has ? `<td class="r">${arOf(r) ? ar(arOf(r)) : ''}</td>` : ''}</tr>`).join('')}</tbody></table>${note ? `<p class="nt">${ar(note)}</p>` : ''}</div>`;
}
const band = (n, e, a) => `<div class="chap"><span class="en" dir="ltr">${/^\d+$/.test(n) ? `Chapter ${n} · ` : ''}${e}</span><span class="ar" dir="rtl">${isoBidi(a)}</span></div>`;
const sec = (e, a) => `<div class="sec"><h2 class="en" dir="ltr">${md(e, { inline: true })}</h2><h2 class="ar" dir="rtl">${isoBidi(a || '')}</h2></div>`;
function autoBody(src) {
  let h = '';
  for (const s of summary.parse(src.replace(/\r/g, '')).sections) {
    h += sec(s.title, s.title_ar);
    let buf = '';
    const flush = () => { if (buf) h += `<div class="rows">${buf}</div>`; buf = ''; };
    for (const b of s.blocks) {
      if (b.kind === 'table') { flush(); h += autoTable(b.en, b.ar); continue; }
      if (!b.ar && / → /.test(b.en)) { flush(); h += flow(b.en); continue; }
      if (/\$\$/.test(b.en)) {
        flush();
        const q = b.en.split(/\$\$([\s\S]+?)\$\$/);
        h += `<div class="box eq auto">${q.map((x, i) => (i % 2 ? `<div class="f">${md('$$' + x + '$$', { inline: true })}</div>` : x.replace(/^[\s.;,]+/, '').trim() ? points(x.replace(/^[\s.;,]+/, '').trim()) : '')).join('')}${b.ar ? `<p class="nt">${ar(b.ar)}</p>` : ''}</div>`;
        continue;
      }
      const t = TAG[b.kind];
      buf += `<div class="row ${t ? t[1] : ''}">${t ? `<span class="tag ${t[1]}">${t[0]}</span>` : ''}${points(b.en)}${ar(b.ar || '')}</div>`;
    }
    flush();
  }
  return h;
}
const flow = l => `<div class="flow" dir="ltr">${l.split(' → ').map((x, i) => `<span class="s"><i>${i + 1}</i>${md(x.trim(), { inline: true })}</span>`).join('<span class="ar-r">→</span>')}</div>`;
// No definitions table in the summaries: the terms have their own file (@defs stays available for hand-written files).
function chapterBody(n) {
  const f = path.join(TIDY, `ch${n}.md`);
  if (fs.existsSync(f)) return body(fs.readFileSync(f, 'utf8'), n);
  return autoBody(fs.readFileSync(path.join(WORK, `ch${n}_summary.md`), 'utf8'));
}

const rows = ls => `<div class="rows">${ls.map(l => { const [a, b] = pair(l.slice(2)); return `<div class="row">${en(a)}${ar(b)}</div>`; }).join('')}</div>`;

function body(src, num) {
  let h = '', cap = '';
  const paras = src.replace(/\r/g, '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  for (const p of paras) {
    let ls = p.split('\n').map(l => l.trim());
    if (ls[0].startsWith('# ') || ls[0].startsWith('## ')) continue;
    if (ls[0].startsWith('#### ')) { h += band(...ls[0].slice(5).split(' | ')); continue; }
    if (ls[0].startsWith('### ')) { h += sec(...ls[0].slice(4).split(' | ')); ls = ls.slice(1); if (!ls.length) continue; }
    if (ls[0].startsWith('@include ')) { h += body(fs.readFileSync(path.join(TIDY, ls[0].slice(9).trim()), 'utf8'), num); continue; }
    if (ls[0].startsWith('@defs')) { const m = ls[0].match(/^@defs(?:\s+(\d+))?\s*(.*)$/); h += defs(+(m[1] || num), m[2]); continue; }
    if (ls[0].startsWith('^')) { cap = ls[0].slice(1).trim(); ls = ls.slice(1); }
    if (ls[0].startsWith('|')) { h += table(ls, cap); cap = ''; }
    else if (/^\[eq\*?\]/.test(ls[0])) h = h.endsWith('<!--/eqs--></div>') ? h.slice(0, -17) + eq(ls) + '<!--/eqs--></div>' : h + `<div class="eqs" dir="ltr">${eq(ls)}<!--/eqs--></div>`;
    else if (ls[0].startsWith('[calc]')) h += calc(ls);
    else if (ls[0].startsWith('[trap]')) h += `<div class="trap"><span class="tag">انتبه</span>${rows(ls.map(l => '- ' + l.replace('[trap] ', '')))}</div>`;
    else if (ls[0].startsWith('- ')) h += rows(ls);
    else if (/ → /.test(ls[0])) { if (cap) { h += `<p class="cap">${auto(cap)}</p>`; cap = ''; } h += flow(ls[0]); }
    else throw new Error('unknown block: ' + ls[0]);
  }
  return h;
}

const css = `
@page{size:A4;margin:9mm 11mm 12mm}
html,body{background:#fff!important}
body{font-size:9.6pt;line-height:1.5;color:#23202a}
.en{font-family:var(--font-sans);direction:ltr;unicode-bidi:isolate}
.ar{font-family:var(--font-arabic);direction:rtl;unicode-bidi:isolate}
strong{font-weight:600;color:var(--brand)}
.hs-key{background:#fbeeb8;padding:0 3px}
.top{display:flex;align-items:center;gap:12px;padding-bottom:3mm;border-bottom:2.5px solid var(--brand);margin-bottom:2mm}
.top svg{width:36px;height:36px}
.top .m{flex:1}
.top h1{margin:0;font:600 17pt/1.25 var(--font-sans);color:var(--brand)}
.top .a{font:600 12pt/1.5 var(--font-arabic);text-align:right;color:var(--ink)}
.top .k{font:400 8.5pt var(--font-arabic);color:var(--ink-muted);display:block}
.chap{display:flex;justify-content:space-between;align-items:baseline;background:var(--brand);color:#fff;border-radius:8px;padding:2.4mm 4mm;margin:7mm 0 0;font-weight:600;font-size:13pt;break-after:avoid}
.sec{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:6.5mm 0 2.5mm;padding-bottom:1.2mm;border-bottom:1.5px solid var(--brand-soft);break-after:avoid}
.sec h2{margin:0;font-size:12.5pt;font-weight:600;color:var(--brand)}
.tb+.rows{margin-top:-1mm}
.tb{margin:0 0 4mm;break-inside:avoid}
.cap{break-after:avoid;margin:0 0 1mm;font-weight:600;font-size:9.4pt}.cap .ar{display:block;text-align:right}
table{width:100%;border-collapse:collapse;direction:ltr}
th{background:var(--brand-soft);color:var(--brand);font-weight:600;font-size:8.8pt;text-align:left;padding:1.5mm 2.5mm}
td{padding:1.35mm 2.5mm;border-bottom:1px solid #e6e1ea;vertical-align:middle;text-align:left}
th.r,td.r{text-align:right}
th.r:nth-child(3):last-child{width:36%}
td:first-child .en{display:inline-block;min-width:22mm}
td:first-child{font-weight:600}
td.r{font-size:9.4pt}
td.r{min-width:20mm}
.rows{margin:0 0 4mm}
.eq.auto{direction:ltr}.eq.auto>.en{display:block}
.row{display:grid;grid-template-columns:1.6fr 1fr;gap:7mm;padding:1.4mm 2.5mm;border-bottom:1px solid #e6e1ea;break-inside:avoid;align-items:center}
.row .ar{text-align:right}
.tag{font:600 8pt/1.7 var(--font-arabic);color:#fff;background:var(--brand);border-radius:99px;padding:0 9px;white-space:nowrap}
.hd{display:flex;align-items:center;gap:8px;margin-bottom:2mm}
.hd b{font-weight:600}.hd b.ar{margin-left:auto;text-align:right}
.box{border:1px solid #dcd5e2;border-radius:8px;padding:3mm 4mm;margin:0 0 3.5mm;break-inside:avoid}
.eqs{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm;margin-bottom:4mm}
.eqs .box{margin:0}.eqs .wide{grid-column:1/-1}
.eq:not(.wide) .sy{grid-template-columns:1fr}
.f{text-align:center;font-size:12.5pt;margin:2.5mm 0 3mm;direction:ltr}
.f .katex-display{margin:0}
.sy{display:grid;grid-template-columns:1fr 1fr;gap:0 9mm;border-top:1px solid #e6e1ea;padding-top:1.5mm;direction:ltr}
.sy div{display:grid;grid-template-columns:17mm 1fr;gap:3mm;padding:.7mm 0;align-items:baseline}.sy .ar{text-align:left}
.nt{margin:1.8mm 0 0;text-align:right;color:#3f3a48}
.calc .tag{background:#2f6b4f}
.k{font:600 8pt var(--font-arabic);color:var(--ink-muted);min-width:15mm;display:inline-block;text-align:left}
.gv{display:flex;gap:8px;align-items:baseline;direction:ltr;padding-bottom:1.5mm}
.calc ol{list-style:none;counter-reset:s;margin:0;padding:0;border-top:1px solid #e6e1ea}
.calc li{counter-increment:s;display:grid;grid-template-columns:7mm 52mm 1fr;align-items:center;padding:1.4mm 0;border-bottom:1px solid #eeebf1;break-inside:avoid}
.calc li:before{content:counter(s);width:5mm;height:5mm;border-radius:50%;background:#e3f0e9;color:#2f6b4f;font:600 7.5pt/5mm var(--font-sans);text-align:center}
.lb{font-weight:600}
.an{display:flex;gap:8px;align-items:baseline;direction:ltr;margin-top:2mm;background:#e3f0e9;border-radius:6px;padding:1.4mm 3mm;font-weight:600}
.an .k{color:#2f6b4f}
.trap{border-right:3.5px solid #b4472f;background:#fcf3f0;border-radius:6px 0 0 6px;padding:2mm 3mm 1mm;margin:0 0 4mm;break-inside:avoid;direction:rtl}
.trap .tag{background:#b4472f}
.trap .rows{margin:.5mm 0 0;direction:ltr}.trap .row{border-bottom-color:#f0dcd5;padding-inline:0}.trap .row:last-child{border:0}
.flow{display:flex;flex-wrap:wrap;gap:2mm 1.8mm;align-items:center;margin:0 0 4mm;break-inside:avoid}
.flow .s{border:1px solid #cdbfd6;border-radius:99px;padding:.8mm 3.2mm .8mm 1.2mm;font-size:9pt;font-weight:600;display:inline-flex;align-items:center;gap:5px}
.flow i{font:600 7.5pt/4.6mm var(--font-sans);width:4.6mm;height:4.6mm;border-radius:50%;background:var(--brand-soft);color:var(--brand);text-align:center}
.ar-r{color:#9a8ca5}
.ta{display:block;text-align:left;font-weight:400;font-size:8.8pt;color:var(--ink-muted)}
.under .ta{text-align:left}
.defs{break-inside:auto}.defs tr{break-inside:avoid}.defs thead{display:table-header-group}
.defs td:first-child{width:23%}.defs td.r{width:33%}
.long{break-inside:auto}.long thead{display:table-header-group}
.tb:not(.defs) th.r:last-child{width:34%}.tb.c3 th.r:last-child{width:30%}.tb.c2 td:first-child{width:22%}
.tb tr{break-inside:avoid}
.row{position:relative}
.pts ul{margin:0;padding-left:4.5mm}.pts li{margin:.4mm 0;padding-left:0}.pts li::marker{color:var(--brand)}
.ph{margin:0 0 .5mm}
.row.g,.row.w{padding-top:6mm}.row.w{background:#fcf3f0}.row.g{background:#f3f8f5}
.row>.tag{position:absolute;top:1.4mm;right:2.5mm;font-size:7.4pt}
.tag.g{background:#2f6b4f}.tag.w{background:#b4472f}
.lb2{font:600 8pt var(--font-arabic);color:var(--brand);background:var(--brand-soft);border-radius:4px;padding:0 6px;margin-left:6px;display:inline-block}
.nt .ar{display:inline}.nt{direction:rtl}
.nt.dr .lb2{color:#7a4a0c;background:#f6e5c3}
.ex{margin-top:2mm;border-top:1px solid #e6e1ea;padding-top:1.5mm;direction:rtl;text-align:right}
.ex .lb2{color:#2f6b4f;background:#e3f0e9}
.ex ol{list-style:none;counter-reset:s;margin:1mm 0 0;padding:0;text-align:left}
.ex li{display:grid;grid-template-columns:42mm 1fr;padding:.9mm 0;border-bottom:1px solid #eeebf1}
.ex .an{text-align:left}.eq:not(.wide) .ex li{grid-template-columns:32mm 1fr}
.src{margin-top:1.8mm;font-size:7.8pt;color:var(--ink-muted);text-align:left}
.disc{margin-top:6mm;padding-top:2mm;border-top:1px solid #e6e1ea;font-size:7.5pt;color:var(--ink-muted);text-align:center}
.disc p{margin:0}
`;

let BR = null;
async function build(file, out, label, labelAr, kindAr) {
  const { t, a, html: content } = file;
  const head = `<div class="top">${LOGO}<div class="m"><span class="k" dir="rtl" style="text-align:left">${kindAr} · ${labelAr} · <bdi dir="ltr">${COURSE}</bdi></span><h1>${t}</h1></div><div class="a" dir="rtl">${isoBidi(a)}</div></div>`;
  const html = page({ title: `${COURSE} ${label} Summary`, body: (head + content + DISCLAIMER).replace(/\uE010/g, '*'), extraCss: css });
  const tmp = path.join(require('os').tmpdir(), `tidy-${process.pid}.html`);
  fs.writeFileSync(tmp, html);
  if (process.env.TIDY_DUMP) fs.writeFileSync(path.join(process.env.TIDY_DUMP, `${COURSE}-${label.replace(/\W+/g, '')}.html`), content);
  BR = BR || await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox'] });
  const p = await BR.newPage();
  await p.goto('file://' + tmp);
  await p.evaluate(() => document.fonts.ready);
  const foot = `<div style="width:100%;font:7.5pt sans-serif;color:#777;padding:0 13mm;display:flex;justify-content:space-between"><span>Haseela · ${COURSE} · ${label}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // Shrink a little only when that saves a page (no nearly empty last page).
  const make = async scale => { const buf = await p.pdf({ scale, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: foot }); return { buf, n: (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length }; };
  let best = await make(1);
  for (const z of [0.97, 0.94, 0.91]) { const r = await make(z); if (r.n < best.n) { best = r; break; } }
  fs.writeFileSync(out, best.buf);
  await p.close();
  console.log('wrote', path.relative(ROOT, out));
}
module.exports = { build, body };

const titles = src => ({ t: (src.match(/^# (.+)$/m) || [])[1].replace(/^Chapter \d+ — /, '').replace(/ — Comprehensive Summary$/, ''), a: (src.match(/^## (.+)$/m) || [])[1].replace(/: الملخص الشامل$/, '') });
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '');
function comprehensive() {
  // Same chapters as comprehensive.md: a numbered chapter with a tidy file uses it, the rest keep their reviewed text.
  const [head, ...parts] = read(path.join(WORK, 'comprehensive.md')).split(/^#### /m);
  let html = '';
  for (const p of parts) {
    const nl = p.indexOf('\n'), [n, e, a] = p.slice(0, nl).split(' | ').map(x => x.trim());
    html += band(n, e, a);
    if (/^\d+$/.test(n)) {
      // the fuller of the two texts: the chapter's own summary or its part of comprehensive.md
      const own = read(path.join(WORK, `ch${n}_summary.md`)), part = p.slice(nl + 1), words = x => x.split(/\s+/).length;
      html += fs.existsSync(path.join(TIDY, `ch${n}.md`)) ? chapterBody(n) : autoBody(words(own) > words(part) * 1.05 ? own : part);
    }
    else if (/Final Review/.test(e) && fs.existsSync(path.join(TIDY, 'review.md'))) html += body(read(path.join(TIDY, 'review.md')), 0);
    else html += autoBody(p.slice(nl + 1));
  }
  return { ...titles(head), html };
}

if (require.main === module) (async () => {
  for (const n of (process.argv[2] || '').split(',').filter(Boolean)) {
    if (n === 'all') { await build(comprehensive(), path.join(ROOT, 'content', COURSE, `${COURSE}-Comprehensive-Summary.pdf`), 'Comprehensive Summary', 'كل الشباتر', 'الملخص الشامل'); continue; }
    if (n === 'formulas') { const s = read(path.join(TIDY, 'formulas.md')); await build({ ...titles(s), html: body(s, 0) }, path.join(ROOT, 'content', COURSE, `${COURSE}-Formulas.pdf`), 'Equations', 'كل الشباتر', 'ملف المعادلات'); continue; }
    const f = path.join(TIDY, `ch${n}.md`), src = read(fs.existsSync(f) ? f : path.join(WORK, `ch${n}_summary.md`));
    const idx = path.join(ROOT, 'content', COURSE, 'chapters.json'); // not there yet when a new course is built for the first time
    const m = (fs.existsSync(idx) ? JSON.parse(read(idx)).chapters.find(c => c.n === +n) : null) || {};
    await build({ ...titles(src), html: chapterBody(+n) }, process.env.TIDY_OUT || path.join(ROOT, 'content', COURSE, `ch${pad(n)}`, `${COURSE}-Ch${pad(n)}-Summary.pdf`), m.review ? 'Final Review' : `Chapter ${n}`, m.review ? 'كل الشباتر' : `الشابتر ${n}`, 'ملخص');
  }
  if (BR) await BR.close();
})();
