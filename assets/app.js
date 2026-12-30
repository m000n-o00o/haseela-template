/* حصيلة — site logic. Plain JavaScript, no build step: GitHub Pages serves these files as they are. */
(function () {
  'use strict';

  // ---------- settings ----------
  // "Report an error" Google Form (optional). Leave REPORT_FORM empty to hide the button.
  // Get the entry numbers from the form's "Get pre-filled link"; the fields are filled in from the page the student is on.
  var REPORT_FORM = '';
  var REPORT_FIELDS = { course: 'entry.0', chapter: 'entry.0', section: 'entry.0', item: 'entry.0', link: 'entry.0' };
  // Course dropdown options exactly as written in the form, by course code (a value that does not match an option is ignored by Google Forms).
  var REPORT_COURSE_LABELS = {};
  // Arabic course names ("name_ar"), colours and drawings come from data/courses.json (filled in by courses() below).
  var CNAME = {};
  function cname(code) { return CNAME[code] || code; }
  // Progress and plan are kept per site folder: every site of one GitHub account shares the same browser storage (name.github.io).
  var OLD_KEY = 'haseela.v1', STORE_KEY = OLD_KEY + ':' + new URL('.', document.baseURI).pathname;
  var SOURCES = { quiz: 'الكويزات', midterm: 'ميد', extra: 'أسئلة إضافية' };
  function srcKey(s) { return /^quiz/.test(s || '') ? 'quiz' : (s || 'extra'); }
  // Every question carries the name of the exam it came in (ميد / كويز 1...), and those come first in every list: midterm, then quizzes, then the rest.
  // q.also: a second exam the same question came in (midterm + quiz 1). q.came_in: exam name for an extra question whose text differs a little.
  // q.seen: set by withSeen() on a file/extra question whose text is the same as a midterm or quiz question of the course.
  function examOf(q) { return srcKey(q.source) !== 'extra' ? q.source : (q.seen || ''); }
  function examName(src) { return src === 'midterm' ? 'ميد' : /^quiz\d/.test(src) ? 'كويز ' + src.slice(4) : 'كويز'; }
  function examBadge(src) { return '<span class="hs-badge hs-badge--' + srcKey(src) + '">' + examName(src) + '</span>'; }
  function srcBadge(q) {
    var ex = examOf(q), own = srcKey(q.source) !== 'extra';
    return (ex ? examBadge(ex) + (q.also ? examBadge(q.also) : '') : '') + (own ? '' : q.origin === 'practice' ? '<span class="hs-badge hs-badge--source">تدريبية</span>' : q.setTitle ? '<span class="hs-badge hs-badge--source">' + esc(q.setTitle) + '</span>' : ex ? '' : '<span class="hs-badge hs-badge--source">أسئلة إضافية</span>');
  }
  function stemKey(t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); }
  function withSeen(list) {
    var m = {}, also = {};
    list.forEach(function (q) { var k = q.course + stemKey(q.q); if (srcKey(q.source) !== 'extra' && m[k] !== 'midterm') { m[k] = q.source; also[k] = q.also; } });
    list.forEach(function (q) { var k = q.course + stemKey(q.q); if (srcKey(q.source) === 'extra' && !q.procs) { q.seen = m[k] || q.came_in || ''; q.also = also[k]; } });
    return list;
  }
  function examRank(q) { var e = examOf(q); return e === 'midterm' ? 0 : e ? 1 : 2; }
  function examFirst(list) { return [0, 1, 2].reduce(function (out, k) { return out.concat(list.filter(function (q) { return examRank(q) === k; })); }, []); }
  var STATUS = { 'new': 'ما بدأت', studying: 'أذاكر', mastered: 'أتقنت' };
  var REVIEW_DAYS = [0, 1, 3, 7, 14]; // spaced repetition: days until a question comes back, by box

  // ---------- helpers ----------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // Keep English runs and number ranges whole inside Arabic text: each becomes a left-to-right
  // island (<bdi dir="ltr">), so brackets, colons and dashes around it land in the right place.
  // "(English term)" goes in whole, brackets included. Text inside math, .num, code and existing
  // bdi is left alone. Tables get a wrapper that scrolls sideways on phones.
  function isoBidi(html) {
    if (!html || !/[\u0600-\u06FF]/.test(html)) return html;
    // Numbers with a unit ("100 m", "2.4 / 5 GHz") or glued to letters ("802.11n", "1A-2F") read left-to-right as one piece.
    var NUM = '\\d[\\d.,]*(?:[ \\u00A0]?[\\/×–−-][ \\u00A0]?\\d[\\d.,]*)*';
    var UNIT = '(?:[KMGTPEZY]i?[Bb](?:\\/s|ps)?|[KMGT]?bps|[kKMGT]?Hz|[kcmnµμ]?m|[mnµμ]?s|[Bb]its?|[Bb]ytes?|[bB](?:\\/s)?|rpm|RPM|MIPS|IOPS|k?W|V)(?![A-Za-z0-9])';
    var NUMRUN = NUM + '(?:[ \\u00A0]?' + UNIT + "|[A-Za-z][A-Za-z0-9'’.&+#_\\/-]*(?:(?:[ \\u00A0]*[-–\\/&,+:][ \\u00A0]*|[ \\u00A0]+)[A-Za-z0-9][A-Za-z0-9'’.&+#_\\/-]*)*)";
    // An arithmetic span (added by the build) that touches Latin text joins it: "<span>2.4 / 5</span> GHz", "1A<span>-2</span>F".
    html = html.replace(new RegExp("(?:\\d+:|[A-Za-z0-9][A-Za-z0-9'’.-]*[ \\u00A0]?)?(?:<span dir=\"ltr\" class=\"num\">[^<]*<\\/span>(?::\\d+|[ \\u00A0]?" + UNIT + "|-?[A-Za-z][A-Za-z0-9'’.-]*)?)+", 'g'), function (r) {
      var t = r.replace(/<[^>]+>/g, ''), glued = /[A-Za-z0-9.:-]<span/.test(r) || new RegExp('<\\/span>(?:-?[A-Za-z]|[ \\u00A0]' + UNIT + ')').test(r);
      return glued && /[A-Za-z:]/.test(t) && !/\n/.test(t) ? '<bdi dir="ltr">' + t + '</bdi>' : r;
    });
    var RUN = new RegExp(NUMRUN + '|' + /[A-Za-z][A-Za-z0-9'’.&+#_\/-]*(?:(?:[ \u00A0]*[-–\/&,+:][ \u00A0]*|[ \u00A0]+)[A-Za-z0-9][A-Za-z0-9'’.&+#_\/-]*)*|\d+(?:[.,]\d+)?%?[ \u00A0]*[–−-][ \u00A0]*\d+(?:[.,]\d+)?%?/.source, 'g');
    function runs(seg) {
      return seg.replace(RUN, function (r) {
        var t = r.replace(/[.,:]+$/, ''), tail = r.slice(t.length), en = /[A-Za-z]/.test(t);
        if (!en && !/\d[ \u00A0]*[–−-][ \u00A0]*\d/.test(t)) return r;
        return '<bdi dir="ltr"' + (en ? '' : ' class="rng"') + '>' + t + '</bdi>' + tail;
      });
    }
    function text(s) {
      if (/^\d(?!\d*\. )[^\u0600-\u06FF]*[A-Za-z]/.test(s) && !/[\u0600-\u06FF]/.test(s)) return '<bdi dir="ltr">' + s + '</bdi>'; // "404 Not Found" alone in a cell
      var ents = []; // keep &lt; &amp; ... whole
      s = s.replace(/&[#a-z0-9]+;/gi, function (e) { ents.push(e); return '\uE000' + (ents.length - 1) + '\uE001'; });
      return s.replace(/\(([^()]*)\)|[^()]+|[()]/g, function (seg, inner) {
        if (inner !== undefined && /^\s*\d*[A-Za-z]/.test(inner) && !/[\u0600-\u06FF]/.test(inner)) return '<bdi dir="ltr">' + seg + '</bdi>';
        return runs(seg);
      }).replace(/\uE000(\d+)\uE001/g, function (_, i) { return ents[+i]; });
    }
    var out = '', skip = 0, stack = [], re = /(<[^>]+>)|([^<]+)/g, m;
    while ((m = re.exec(html))) {
      if (m[1]) {
        var tag = m[1], close = /^<\//.test(tag), name = ((tag.match(/^<\/?([a-z0-9]+)/i) || [])[1] || '').toLowerCase();
        if (/^(span|code|pre|bdi|kbd|math|svg)$/.test(name) && !/\/>$/.test(tag)) {
          if (close) { if (stack.pop()) skip--; }
          else { var s = name !== 'span' || /class="[^"]*(math|num|katex)|dir="ltr"/.test(tag); stack.push(s); if (s) skip++; }
        }
        out += tag;
      } else out += skip ? m[2] : text(m[2]);
    }
    // A formula between pieces ("WT = TAT − BT", "WT = 10 − 6 = 4 ms") becomes one left-to-right piece.
    var ISL = '(?:[\u0391-\u03C9]|<bdi dir="ltr"[^>]*>[^<]*<\\/bdi>|<span dir="ltr" class="num">[^<]*<\\/span>|\\d+(?:[.,:]\\d+)*%?(?: <bdi dir="ltr">[^<]*<\\/bdi>)?)';
    out = out.replace(new RegExp(ISL + '(?: ?[=+−×÷*\/] ?' + ISL + ')+', 'g'), function (r) {
      return /<bdi/.test(r) ? '<bdi dir="ltr">' + r.replace(/<[^>]+>/g, '') + '</bdi>' : r;
    });
    return /tbl-x/.test(out) ? out : out.replace(/<table>/g, '<div class="tbl-x"><table>').replace(/<\/table>/g, '</table></div>');
  }

  function qs(name) { try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; } }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysUntil(iso) { return Math.round((new Date(iso + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5); }
  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function examDay(iso) { var d = new Date(iso + 'T12:00:00'); return WEEKDAYS[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
  // A course's dates for the whole semester: "exams" in data/courses.json, each { type: quiz | midterm | final, title, date, end, chapters: [1, 2] }.
  // "exam" and "exam_end" are a short way to write the final alone. No dates at all is fine: the site then follows the chapters.
  // An exam is over at its "end" time (in the university's time zone, "utc_offset" there, whatever the device's own), or when its day is over.
  var UTC_OFFSET = '+03:00', EXAM_NAME = { quiz: 'كويز', midterm: 'الميد', final: 'الفاينل' };
  function setExams(c) {
    var day = function (v) { return /^[+-]\d+$/.test(v || '') ? addDays(today(), +v) : v; }; // "+14" / "-3" = always that many days from today (the sample courses)
    var L = (c.exams || []).map(function (x) { return { type: x.type || 'quiz', title: x.title || EXAM_NAME[x.type || 'quiz'] || 'اختبار', date: day(x.date), end: x.end, chapters: x.chapters }; });
    if (c.exam && !L.some(function (x) { return x.type === 'final'; })) L.push({ type: 'final', title: EXAM_NAME.final, date: day(c.exam), end: c.exam_end });
    c.exams = L.filter(function (x) { return /^\d{4}-\d\d-\d\d$/.test(x.date || ''); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var f = c.exams.filter(function (x) { return x.type === 'final'; }).pop();
    c.exam = f && f.date; c.exam_end = f && f.end;
  }
  // Days left until an exam: 0 on its day, -1 from the minute it ends.
  function daysLeft(x) { return Date.now() >= Date.parse(x.date + 'T' + (x.end || '23:59') + ':00' + UTC_OFFSET) ? -1 : Math.max(0, daysUntil(x.date)); }
  function nextExam(c) { return c.exams.filter(function (x) { return daysLeft(x) >= 0; })[0] || null; }
  // A course is over once its final has passed.
  function isOver(c) { return c.exams.some(function (x) { return x.type === 'final'; }) && !nextExam(c); }
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function inDays(n) { return n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : 'بعد ' + countAr(n, 'يوم', 'يومين', 'أيام', 'يومًا'); }
  // Nearest date first, then the courses without a coming date, then the finished ones.
  function byExam(cs) {
    var key = function (c) { var x = nextExam(c); return x ? '0' + x.date : isOver(c) ? '2' : '1'; };
    return cs.slice().sort(function (a, b) { var ka = key(a), kb = key(b); return ka < kb ? -1 : ka > kb ? 1 : 0; });
  }
  function countAr(n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? n + ' ' + few : n + ' ' + many); }
  function getJSON(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }); }
  var ORD = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر'];
  // A course can end with an item that is not a numbered chapter (chapters.json "review": true, e.g. a final review): it shows by its own name.
  var REVIEW = {};
  function chapterName(n, code) { return REVIEW[code + '/' + n] || 'الشابتر ' + (ORD[n] || n); }
  function chLabel(code, n) { return REVIEW[code + '/' + n] || 'الشابتر ' + n; }
  function realChapters(c) { return c.chapters.filter(function (ch) { return !ch.review; }); }
  var PEN = '<svg class="hs-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l3.8-1 11-11-2.8-2.8-11 11L3 21zM16.5 4.7l2.8 2.8 1.4-1.4a1 1 0 000-1.4l-1.4-1.4a1 1 0 00-1.4 0l-1.4 1.4z"/></svg>';
  var STAR = '<svg class="hs-star" viewBox="0 0 24 24" role="img" aria-label="نقطة مهمة"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>';
  var LOGO = '<svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="34" height="42" rx="7" fill="#c9a6d8"></rect><rect x="14" y="11" width="34" height="42" rx="7" fill="#8a5a9c"></rect><rect x="8" y="16" width="36" height="44" rx="7" fill="#5b3768"></rect><rect x="14" y="27" width="24" height="7" rx="2.5" fill="#f2dc8a"></rect><rect x="14" y="39" width="24" height="4" rx="2" fill="#fbf9f4"></rect><rect x="14" y="48" width="16" height="4" rx="2" fill="#fbf9f4"></rect></svg>';

  // ---------- progress store (this device only; export/import moves it between devices) ----------
  var store = (function () {
    var data = { v: 1, theme: '', status: {}, answers: {}, planner: {} };
    try { var raw = localStorage.getItem(STORE_KEY); if (raw) data = Object.assign(data, JSON.parse(raw)); } catch (e) {}
    function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) {} }
    return {
      data: data, save: save,
      status: function (key) { return data.status[key] || 'new'; },
      setStatus: function (key, s) { data.status[key] = s; save(); },
      answer: function (id) { return data.answers[id]; },
      record: function (id, ok) {
        var a = data.answers[id] || { box: 0 };
        a.box = ok ? Math.min((a.box || 0) + 1, REVIEW_DAYS.length - 1) : 0;
        a.last = ok ? 'right' : 'wrong';
        a.due = ok ? (a.everWrong ? addDays(today(), REVIEW_DAYS[a.box]) : null) : today();
        if (!ok) a.everWrong = true;
        a.at = Date.now();
        data.answers[id] = a; save();
      },
      due: function (id) { var a = data.answers[id]; return !!(a && a.due && a.due <= today()); },
      replace: function (obj) { Object.keys(data).forEach(function (k) { delete data[k]; }); Object.assign(data, { v: 1, theme: '', status: {}, answers: {}, planner: {} }, obj); save(); }
    };
  })();

  // ---------- theme ----------
  function applyTheme() {
    var t = store.data.theme;
    if (t !== 'light' && t !== 'dark') t = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    paintBar();
    return t;
  }
  applyTheme();

  // ---------- data ----------
  var COURSES = null, SITE = {};
  function courses() {
    if (COURSES) return Promise.resolve(COURSES);
    // Course list in data/courses.json; each course's chapters in content/<code>/chapters.json (one file per course, so teams never overwrite each other).
    return getJSON('data/courses.json').then(function (d) {
      SITE = d;
      if (/^[+-]\d\d:\d\d$/.test(d.utc_offset || '')) UTC_OFFSET = d.utc_offset;
      d.courses.forEach(function (c) {
        if (c.name_ar) CNAME[c.code] = c.name_ar;
        setExams(c);
      });
      paintCovers(d.courses);
      return Promise.all(d.courses.map(function (c) {
        return getJSON('content/' + c.code + '/chapters.json').then(function (x) { c.chapters = x.chapters || []; c.chapters.forEach(function (ch) { if (ch.review) REVIEW[c.code + '/' + ch.n] = ch.label_ar || 'مراجعة شاملة'; }); }).catch(function () { c.chapters = c.chapters || []; });
      })).then(function () {
        COURSES = d.courses;
        var mine = {}; COURSES.forEach(function (c) { mine[c.code] = 1; });
        // Up to 2.1.0 the storage was shared. Take the old progress over once, but only when all of it is about this site's courses.
        try {
          var old = !localStorage.getItem(STORE_KEY) && JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
          if (old) {
            var codes = Object.keys(old.status || {}).map(function (k) { return k.split('/')[0]; });
            ((old.planner || {}).plan || []).forEach(function (x) { x.tasks.forEach(function (t) { codes.push(t.c); }); });
            if (codes.length && codes.every(function (k) { return mine[k]; })) { store.replace(old); applyTheme(); }
          }
        } catch (e) {}
        // A saved plan with a course that is no longer on the site is dropped, so it can be made again.
        var P = store.data.planner;
        if ((P.plan || []).some(function (x) { return x.tasks.some(function (t) { return !mine[t.c]; }); })) { delete P.plan; delete P.meta; store.save(); }
        return COURSES;
      });
    });
  }
  function chapterPath(code, n) { return 'content/' + code + '/ch' + pad(n) + '/'; }
  function chKey(code, n) { return code + '/' + n; }
  function allQuestions(code) { // code: one course only
    return courses().then(function (cs) {
      var jobs = [];
      if (code) cs = cs.filter(function (c) { return c.code === code; });
      cs.forEach(function (c) { c.chapters.forEach(function (ch) {
        if (ch.has.indexOf('questions') === -1) return;
        jobs.push(getJSON(chapterPath(c.code, ch.n) + 'questions.json').then(function (d) {
          return d.questions.map(function (q) { return Object.assign({}, q, { course: c.code, chapter: ch.n, chapterTitle: ch.title_en }); });
        }).catch(function () { return []; }));
      }); });
      return Promise.all(jobs).then(function (lists) { return withSeen([].concat.apply([], lists)); });
    });
  }

  // ---------- course covers ----------
  // Each course has one colour ("color") and one drawing ("art") in data/courses.json; both follow the student through all its pages.
  // A course without them takes the next colour of COLORS and the book.
  var COLORS = ['#ffcf3f', '#8fd0ff', '#cfaaff', '#7fdcb2', '#ff9d84', '#ffa6cf'];
  var ART = {
    book: '<path d="M80 40C62 26 38 22 14 24v98c24-2 48 2 66 16 18-14 42-18 66-16V24c-24-2-48 2-66 16zM74 118c-14-8-30-12-46-12V38c17 0 33 4 46 13zM86 118V51c13-9 29-13 46-13v68c-16 0-32 4-46 12z" fill-rule="evenodd"/>',
    chart: '<path d="M14 94h24v66H14zM48 52h24v108H48zM82 74h24v86H82zM116 18h24v142h-24z"/>', database: '<ellipse cx="80" cy="34" rx="60" ry="20"/><path d="M20 52v24c0 11 27 20 60 20s60-9 60-20V52c-9 12-33 18-60 18S29 64 20 52zM20 96v24c0 11 27 20 60 20s60-9 60-20V96c-9 12-33 18-60 18S29 108 20 96z"/>', network: '<path d="M26 46L82 24M26 46L82 80M26 46L82 136M26 114L82 24M26 114L82 80M26 114L82 136M82 24L138 80M82 80h56M82 136L138 80" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="26" cy="46" r="14"/><circle cx="26" cy="114" r="14"/><circle cx="82" cy="24" r="14"/><circle cx="82" cy="80" r="14"/><circle cx="82" cy="136" r="14"/><circle cx="138" cy="80" r="14"/>', chip: '<path d="M44 44h72v72H44zM56 14h10v22H56zM75 14h10v22H75zM94 14h10v22H94zM56 124h10v22H56zM75 124h10v22H75zM94 124h10v22H94zM14 56h22v10H14zM14 75h22v10H14zM14 94h22v10H14zM124 56h22v10h-22zM124 75h22v10h-22zM124 94h22v10h-22z"/>', flow: '<path d="M18 16h54v36H18zM88 62h54v36H88zM18 108h54v36H18z"/><path d="M72 34h43v28M115 98v28H72" fill="none" stroke="currentColor" stroke-width="7"/>', lock: '<path d="M46 70V50a34 34 0 0 1 68 0v20" fill="none" stroke="currentColor" stroke-width="14"/><path fill-rule="evenodd" d="M28 70h104v76H28zM80 92a11 11 0 0 0-6 20v16h12v-16a11 11 0 0 0-6-20z"/>',
    flask: '<path d="M58 14h44v12h-6v34l40 70c5 9-1 20-12 20H36c-11 0-17-11-12-20l40-70V26h-6zM52 104h56L86 66V26H74v40z" fill-rule="evenodd"/>',
    math: '<path d="M22 38h20V18h12v20h20v12H54v20H42V50H22zM88 38h52v12H88zM30 96l14 14 14-14 9 9-14 14 14 14-9 9-14-14-14 14-9-9 14-14-14-14zM88 104h52v12H88zM88 124h52v12H88z"/>',
    code: '<path d="M54 38L14 80l40 42 12-12-28-30 28-30zM106 38L94 50l28 30-28 30 12 12 40-42z"/>'
  };
  var LOOK = {};
  function paintCovers(cs) {
    var css = cs.map(function (c, i) {
      LOOK[c.code] = ART[c.art] ? c.art : 'book';
      return '[data-course="' + String(c.code).replace(/[^\w-]/g, '') + '"]{--c0:' + (/^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : COLORS[i % COLORS.length]) + '}';
    }).join('');
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  }
  function art(code) { return LOOK[code] ? '<svg class="art" viewBox="0 0 160 160" fill="currentColor" aria-hidden="true">' + ART[LOOK[code]] + '</svg>' : ''; }
  // Colours the page (header, tabs, highlights) with one course's colour; an empty code returns to the site's own colour.
  function paintCourse(code) { if (code && LOOK[code]) document.body.dataset.course = code; else delete document.body.dataset.course; paintBar(); }
  // Phones colour their status bar from theme-color: keep it equal to whatever is at the top of the page.
  function paintBar() {
    var m = $('meta[name="theme-color"]'), b = document.body; if (!m || !b) return;
    var t = document.createElement('i'); t.style.cssText = 'display:none;color:' + (b.dataset.course ? 'var(--c)' : b.classList.contains('reels-page') ? '#0b0d0e' : 'var(--surface)');
    b.appendChild(t);
    // color-mix() computes to "color(srgb r g b)", which not every browser accepts in the meta tag.
    m.content = getComputedStyle(t).color.replace(/^color\(srgb (\S+) (\S+) (\S+)\)$/, function (x, r, g, bl) { return 'rgb(' + [r, g, bl].map(function (v) { return Math.round(v * 255); }).join(', ') + ')'; });
    t.remove();
  }
  function icon(d) { return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICO = {
    today: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', courses: '<path d="M4 4h4.5v16H4zM8.500 4H13v16H8.500zM14.500 5.200l3.900-1L22 18.700l-3.900 1z"/>',
    bank: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M9 10.500l2 2 4-4"/>', reels: '<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M10.500 9l4 3-4 3z"/>',
    planner: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', glossary: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>',
    play: '<path d="M8 5.500v13l10-6.500z"/>', go: '<path d="M15 5l-7 7 7 7"/>', down: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>'
  };

  // ---------- short explanation (data/study) ----------
  // One HTML fragment per chapter (data/study/COURSE-N.html, chapters listed in index.json). Quick questions: .st-q[data-a] holds the right option's index.
  function getStudy(code, n) {
    return getJSON('data/study/index.json').then(function (x) {
      if ((x[code] || []).indexOf(n) < 0) return null;
      return fetch('data/study/' + code + '-' + n + '.html', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : null; });
    }).catch(function () { return null; });
  }
  // Quick questions marked «جا قبل» get the exam's own name when the bank has the same question.
  function nameStudy(p, list) {
    var m = {};
    list.forEach(function (q) { var e = examOf(q), k = stemKey(q.q); if (e && m[k] !== 'midterm') m[k] = e; });
    p.querySelectorAll('.st-q').forEach(function (d) {
      var t = d.querySelector('p').cloneNode(true), b = d.querySelector('p .st-quiz'), x = t.querySelector('.st-quiz');
      if (x) x.remove();
      var e = m[stemKey(t.textContent)];
      if (e && b) b.textContent = examName(e);
    });
  }
  function bindStudy(p) {
    p.querySelectorAll('.st-q').forEach(function (q) {
      var opts = [].slice.call(q.querySelectorAll('.st-opts button')), right = +q.dataset.a, why = q.querySelector('.st-why');
      opts.forEach(function (b, i) {
        b.onclick = function () {
          opts.forEach(function (o, k) { o.disabled = true; if (k === right) o.classList.add('is-right'); else if (k === i) o.classList.add('is-wrong'); });
          why.querySelector('b').textContent = i === right ? 'صح.' : 'خطأ.';
          why.querySelector('span').hidden = false; why.classList.add('is-on');
        };
      });
    });
  }

  // ---------- shell: header, footer, dialogs ----------
  var NAV = [['today', 'index.html', 'اليوم'], ['courses', 'course.html', 'المواد'], ['bank', 'bank.html', 'الأسئلة'], ['reels', 'reels.html', 'ريلز'], ['planner', 'planner.html', 'المخطط'], ['glossary', 'glossary.html', 'القاموس']];
  function shell(active) {
    var head = document.createElement('header');
    head.className = 'site-header';
    head.innerHTML = '<div class="site-header__in"><a class="brand" href="index.html">' + LOGO + '<span>حصيلة</span></a>' +
      '<nav class="site-nav" aria-label="القائمة الرئيسية">' + NAV.map(function (n) {
        return '<a href="' + n[1] + '"' + (n[0] === active ? ' aria-current="page"' : '') + ' data-nav="' + n[0] + '">' + icon(ICO[n[0]]) + '<span>' + n[2] + '</span></a>';
      }).join('') + '</nav>' +
      '<div class="site-tools"><a class="hs-btn hs-btn--secondary tool-gl" href="glossary.html" aria-label="القاموس"' + (active === 'glossary' ? ' aria-current="page"' : '') + '>' + icon(ICO.glossary) + '</a>' +
      '<button class="hs-btn hs-btn--secondary" id="btn-theme" type="button" aria-label="تبديل الوضع الداكن"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg></button></div></div>';
    document.body.insertBefore(head, document.body.firstChild);
    // The reels link leaves the menu when data/reels.json is missing or has no clips.
    getJSON('data/reels.json').then(function (d) { return (d.reels || []).length; }).catch(function () { return 0; }).then(function (n) { var a = $('[data-nav="reels"]'); if (!n && a) a.remove(); });
    var foot = document.createElement('footer');
    foot.className = 'site-footer';
    // The notes and the thanks list live on the home page; every other page keeps one short line.
    foot.innerHTML = (active === 'today' ? '<p class="foot-note">تقدّمك محفوظ في هذا الجهاز فقط، ولنقله إلى جهاز آخر استخدم «حفظ التقدم». المحتوى اجتهاد من الطلاب، والمرجع الأول هو السلايدات وشرح الدكتور/ة.</p>' : '') +
      '<div id="foot-team" data-full="' + (active === 'today' ? 1 : '') + '"></div><button type="button" class="foot-btn" id="btn-progress">حفظ التقدم</button>';
    document.body.appendChild(foot);
    renderTeam();
    $('#btn-theme').addEventListener('click', function () {
      var now = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      store.data.theme = now; store.save(); applyTheme();
      document.querySelectorAll('iframe.viz-frame').forEach(function (f) { f.src = f.src.replace(/theme=\w+/, 'theme=' + now); });
    });
    $('#btn-progress').addEventListener('click', openProgress);
  }

  var ICON_IN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.2 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4z"/></svg>';
  var ICON_X = '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>';
  function personHTML(m) {
    var li = /^https:\/\/([a-z]+\.)?linkedin\.com\//i.test(m.linkedin || '') ? m.linkedin : '';
    var x = /^https:\/\/(www\.)?(x|twitter)\.com\//i.test(m.x || '') ? m.x : '';
    var a = function (href, icon, label) { return '<a class="foot-icon" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" aria-label="' + label + ': ' + esc(m.name) + '">' + icon + '</a>'; };
    return '<span class="foot-person">' + esc(m.name) + (li ? a(li, ICON_IN, 'LinkedIn') : '') + (x ? a(x, ICON_X, 'X') : '') + '</span>';
  }
  function renderTeam() {
    var host = document.getElementById('foot-team');
    if (!host) return;
    getJSON('data/team.json').then(function (t) {
      var members = (t.members || []).filter(function (m) { return m && m.name; });
      var year = new Date().getFullYear();
      host.innerHTML = (members.length && host.dataset.full ? '<p class="foot-title">شكر وتقدير</p><p class="foot-team">' + members.map(personHTML).join('') + '</p>' : '') +
        '<p class="foot-rights">© ' + year + ' حصيلة. جميع الحقوق محفوظة.' + (t.owner && t.owner.name ? ' فكرة المنصة وإدارتها: ' + personHTML(t.owner) : '') + '</p>';
    }).catch(function () {});
  }

  function dialog(html) {
    var d = document.createElement('dialog');
    d.innerHTML = html;
    document.body.appendChild(d);
    d.addEventListener('close', function () { d.remove(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    return d;
  }

  function openProgress() {
    var d = dialog('<h2>حفظ التقدم</h2><p class="small muted" style="margin:0 0 16px">يُحفظ تقدّمك تلقائيًا في هذا المتصفح. ولنقله إلى جهاز آخر نزّل ملف التقدم، ثم افتحه من الجهاز الآخر.</p>' +
      '<div class="stack"><button class="hs-btn hs-btn--primary" id="p-export" type="button">تنزيل ملف التقدم</button>' +
      '<label class="hs-btn hs-btn--secondary" style="cursor:pointer">استرجاع من ملف<input type="file" id="p-import" accept="application/json,.json" class="sr-only"></label>' +
      '<p id="p-msg" class="small" role="status" style="margin:0"></p><button class="hs-btn hs-btn--quiet" type="button" id="p-close" style="color:var(--ink-muted)">إغلاق</button></div>');
    $('#p-close', d).onclick = function () { d.close(); };
    $('#p-export', d).onclick = function () {
      var blob = new Blob([JSON.stringify(store.data, null, 1)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'haseela-progress-' + today() + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      $('#p-msg', d).textContent = 'نُزّل الملف.';
    };
    $('#p-import', d).onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var obj = JSON.parse(r.result);
          if (!obj || typeof obj !== 'object' || !obj.answers || !obj.status) throw new Error('bad');
          store.replace(obj); applyTheme();
          $('#p-msg', d).textContent = 'استُرجع التقدم. ستُحدَّث الصفحة.';
          setTimeout(function () { location.reload(); }, 900);
        } catch (err) { $('#p-msg', d).textContent = 'الملف غير صالح. اختر ملف تقدم نزّلته من حصيلة.'; }
      };
      r.readAsText(f);
    };
  }

  function reportUrl(ctx) {
    var params = ['usp=pp_url'];
    function add(k, v) { if (v != null && v !== '') params.push(REPORT_FIELDS[k] + '=' + encodeURIComponent(v)); }
    add('course', REPORT_COURSE_LABELS[ctx.course]);
    add('chapter', ctx.chapter);
    add('section', ctx.section);
    add('item', ctx.item);
    add('link', location.href);
    return REPORT_FORM + '?' + params.join('&');
  }
  function openReport(ctx) { window.open(reportUrl(ctx), '_blank', 'noopener'); }

  // ---------- page: today ----------
  // The chapter to open next in a course: the one being studied, else the first not mastered yet (null when all are mastered).
  function nextChapter(c) {
    var L = c.chapters.slice().sort(function (a, b) { return a.n - b.n; }), st = function (ch) { return store.status(chKey(c.code, ch.n)); };
    return L.filter(function (ch) { return st(ch) === 'studying'; })[0] || L.filter(function (ch) { return st(ch) !== 'mastered'; })[0] || null;
  }
  function doneOf(c) {
    var r = realChapters(c), d = r.filter(function (ch) { return store.status(chKey(c.code, ch.n)) === 'mastered'; }).length;
    return { done: d, total: r.length, txt: r.length ? 'أتقنت ' + d + ' من ' + r.length : 'يُضاف محتواها قريبًا' };
  }
  function shortDay(iso) { var d = new Date(iso + 'T12:00:00'); return WEEKDAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function pageToday(root) {
    courses().then(function (cs) {
      // The big card: an exam that is a week away or less counts down. Any other day it is the next chapter to study.
      var L = byExam(cs), near = L.filter(function (c) { var x = nextExam(c); return x && daysLeft(x) <= 7; })[0];
      var open = L.filter(function (c) { return !isOver(c) && nextChapter(c); });
      var hero = near || open.filter(function (c) { return store.status(chKey(c.code, nextChapter(c).n)) === 'studying'; })[0] || open[0], rest = L.filter(function (c) { return c !== hero; });
      var weak = [];
      cs.forEach(function (c) { c.chapters.forEach(function (ch) { var s = store.status(chKey(c.code, ch.n)); if (s === 'studying') weak.push({ c: c, ch: ch }); }); });
      var rank = {}; L.forEach(function (c, i) { rank[c.code] = i; });
      weak.sort(function (a, b) { return (rank[a.c.code] - rank[b.c.code]) || (a.ch.n - b.ch.n); });
      function heroHtml(c) {
        var x = nextExam(c), n = x ? daysLeft(x) : 0, nx = nextChapter(c), st = nx && store.status(chKey(c.code, nx.n));
        return '<section class="cover hero" data-course="' + c.code + '" aria-labelledby="hero-t">' + art(c.code) +
          (c !== near ? '<p class="hero__k">' + (st === 'studying' ? 'الشابتر الحالي' : 'الشابتر التالي') + '</p>' + (nx.review ? '<p class="hero__n hero__n--txt">مراجعة</p>' : '<p class="hero__n">' + nx.n + '</p><p class="hero__k ltr">' + esc(nx.title_en) + '</p>')
            : n > 0 ? '<p class="hero__k">باقي على ' + esc(x.title) + '</p><p class="hero__n">' + n + '</p><p class="hero__k">' + (n === 1 ? 'يوم' : n === 2 ? 'يومان' : n <= 10 ? 'أيام' : 'يومًا') + '</p>'
            : '<p class="hero__k">' + esc(x.title) + '</p><p class="hero__n hero__n--txt">اليوم</p>') +
          '<h2 id="hero-t"><a href="course.html?c=' + c.code + '">' + cname(c.code) + '</a></h2><p class="hero__w">' + (x ? (c === near ? '' : esc(x.title) + ' ') + shortDay(x.date) + '، ' : '') + doneOf(c).txt + '</p>' +
          '<a class="hs-btn hs-btn--primary" href="' + (nx ? 'chapter.html?c=' + c.code + '&ch=' + nx.n : 'course.html?c=' + c.code) + '">' + (nx ? (st === 'studying' ? 'أكمل ' : 'ابدأ ') + chLabel(c.code, nx.n) : 'راجع المادة') + icon(ICO.go) + '</a></section>';
      }
      root.innerHTML = '<h1 class="sr-only">اليوم</h1>' + (hero ? '' : '<p class="lead">أنهيت كل الشباتر. راجع من بنك الأسئلة متى شئت.</p>') +
        '<div class="home">' + (hero ? heroHtml(hero) : '') + '<nav class="shelf" aria-label="بقية المواد">' + rest.map(function (c) {
          // The number is days to the next date; without a date it is the next chapter.
          var d = doneOf(c), x = nextExam(c), n = x && daysLeft(x), nx = nextChapter(c), over = isOver(c);
          var big = over ? 'انتهت' : x ? (n ? [n, n === 1 ? 'يوم' : n === 2 ? 'يومان' : n <= 10 ? 'أيام' : 'يومًا'] : 'اليوم') : nx && !nx.review ? [nx.n, 'الشابتر'] : 'مراجعة';
          var sub = over ? 'انتهى الفاينل' : x ? esc(x.title) + '، ' + shortDay(x.date) : nx ? 'التالي في المذاكرة' : d.total ? 'أتقنت كل الشباتر' : d.txt;
          return '<a class="cover shelf__i' + (over ? ' is-past' : '') + '" data-course="' + c.code + '" href="course.html?c=' + c.code + '"><span class="shelf__n' + (big.push ? '">' + big[0] + '<small>' + big[1] + '</small>' : ' shelf__n--txt">' + big) + '</span>' +
            '<span class="shelf__b"><b>' + cname(c.code) + '</b><span>' + sub + '</span></span><span class="shelf__p">' + d.done + ' من ' + d.total + '</span></a>';
        }).join('') + '</nav></div>' +
        '<div class="home2"><section id="due" aria-label="راجع أخطاءك" hidden></section>' +
        (weak.length ? '<section aria-labelledby="weak"><h2 id="weak">شباتر تذاكرها الآن</h2><div class="ch-list">' + weak.slice(0, 5).map(function (w) { return chapterRow(w.c, w.ch, cname(w.c.code)); }).join('') + '</div></section>' : '') + '</div>';
      // Which questions are due needs every question file, so this part fills in after the page is already up.
      return allQuestions().then(function (Q) {
        var due = Q.filter(function (q) { return store.due(q.id); }).length;
        if (!due) return;
        $('#due').hidden = false;
        $('#due').innerHTML = '<h2>راجع أخطاءك</h2><a class="tile-row" href="bank.html?review=1"><span class="tile">' + due + '</span><span><b>' + countAr(due, 'سؤال واحد أخطأت فيه سابقًا', 'سؤالان أخطأت فيهما سابقًا', 'أسئلة أخطأت فيها سابقًا', 'سؤالًا أخطأت فيها سابقًا').replace(/^\d+ /, '') + '</b><span>تعود لك حتى تتقنها</span></span>' + icon(ICO.go) + '</a>';
      });
    }).catch(fail(root));
  }
  // One chapter in a list: number tile (filled when mastered, dark while studying), title, status. `sub` replaces the status line.
  function chapterRow(c, ch, sub) {
    var s = store.status(chKey(c.code, ch.n));
    return '<a class="ch-row is-' + s + '" data-course="' + c.code + '" href="chapter.html?c=' + c.code + '&ch=' + ch.n + '"><span class="tile">' + (ch.review ? '★' : ch.n) + '</span>' +
      '<span class="ch-row__b"><span class="ch-row__t ltr">' + esc(ch.title_en) + '</span><span class="ch-row__s">' + (sub || STATUS[s]) + '</span></span>' + icon(s === 'mastered' && !sub ? ICO.check : ICO.go) + '</a>';
  }

  // ---------- page: course(s) ----------
  function pageCourse(root) {
    courses().then(function (cs) {
      var code = qs('c'), c = cs.filter(function (x) { return x.code === code; })[0];
      if (!c) {
        document.title = 'حصيلة - المواد';
        root.innerHTML = '<h1>المواد</h1><div class="covers">' +
          byExam(cs).map(function (x) {
            var e = nextExam(x);
            return '<a class="cover covers__i" data-course="' + x.code + '" href="course.html?c=' + x.code + '">' + art(x.code) + '<b>' + cname(x.code) + '</b><span class="ltr">' + esc(x.name || '') + '</span>' +
              '<span class="covers__f"><span class="tagc">' + (x.chapters.length ? countAr(realChapters(x).length, 'شابتر واحد', 'شابتران', 'شباتر', 'شابترًا') : 'قريبًا') + '</span>' +
              (e || isOver(x) ? '<span class="tagc">' + (e ? esc(e.title) + ' ' + shortDay(e.date) : 'انتهت المادة') + '</span>' : '') + '</span></a>';
          }).join('') + '</div>';
        return;
      }
      document.title = 'حصيلة - ' + cname(c.code);
      paintCourse(c.code);
      var d = doneOf(c), next = nextExam(c);
      var rv = c.chapters.filter(function (ch) { return ch.review; })[0];
      var when = next ? esc(next.title) + ' ' + inDays(daysLeft(next)) + (daysLeft(next) ? '، ' + shortDay(next.date) : '') : isOver(c) ? 'انتهت المادة' : '';
      // Every date of the semester, with the chapters each one covers.
      function dates() {
        return !c.exams.length ? '' : '<section class="dates" aria-labelledby="dates"><h2 id="dates">المواعيد</h2><ul>' + c.exams.map(function (x) {
          var n = daysLeft(x), chs = x.chapters || [];
          return '<li class="' + (n < 0 ? 'is-past' : x === next ? 'is-next' : '') + '"><b>' + esc(x.title) + '</b><span>' + shortDay(x.date) + (chs.length ? ' · ' + (chs.length === 1 ? 'الشابتر ' : 'الشباتر ') + chs.join('، ') : '') + '</span><span class="dates__n">' + (n < 0 ? 'انتهى' : inDays(n)) + '</span></li>';
        }).join('') + '</ul></section>';
      }
      // One row per thing to open: what it is, one short line, and an arrow (page) or a download mark (PDF).
      function res(t, sub, href, pdf) {
        return '<a class="ch-row res" href="' + href + '"' + (pdf ? ' target="_blank" rel="noopener"' : '') + '><span class="ch-row__b"><b>' + t + '</b><span class="ch-row__s">' + sub + '</span></span>' + icon(pdf ? ICO.down : ICO.go) + '</a>';
      }
      function file(f) { return 'content/' + c.code + '/' + encodeURI(f); }
      root.innerHTML = '<header class="cover phead">' + art(c.code) + '<nav class="path" aria-label="المسار"><a href="course.html">المواد</a><span class="sep" aria-hidden="true">›</span><span aria-current="page">' + cname(c.code) + '</span></nav>' +
        '<h1>' + cname(c.code) + '</h1><p class="phead__en ltr">' + esc([c.id, c.name].filter(Boolean).join(' · ')) + '</p>' +
        '<div class="row">' + (when ? '<span class="tagc">' + when + '</span>' : '') + '<span class="tagc">' + d.txt + '</span></div>' +
        '<div class="hs-progress"><span style="width:' + (d.total ? Math.round(d.done / d.total * 100) : 0) + '%"></span></div></header>' +
        '<div class="tabs tabs--two" role="tablist" aria-label="أقسام المادة"><button type="button" role="tab" data-p="chapters" aria-selected="true">الشباتر</button><button type="button" role="tab" data-p="res" aria-selected="false">المراجعة والملفات</button></div>' +
        '<div class="course" data-show="chapters"><section class="course__ch" aria-labelledby="chapters"><h2 id="chapters">الشباتر</h2><div class="ch-list">' +
        c.chapters.map(function (ch) { return chapterRow(c, ch); }).join('') + '</div>' + (c.complete ? '' : '<p class="muted">بقية الشباتر تُضاف عند تجهيزها.</p>') + dates() + '</section>' +
        '<aside class="course__res" aria-label="المراجعة والملفات">' +
        '<h2 class="course__h">المراجعة والملفات</h2><div class="ch-list">' +
        (rv ? res(esc(chapterName(rv.n, c.code)), 'سلايدات مختارة مع ترجمتها وأسئلتها', 'chapter.html?c=' + c.code + '&ch=' + rv.n) : '') +
        (c.exam_sim ? res('محاكي الاختبار', 'اختبار كامل، والإجابات بعد التسليم', 'bank.html?c=' + c.code + '&set=sim') : '') +
        (c.question_sets || []).map(function (x) { return res(esc(x.title), esc(x.sub || 'أسئلة مع الإجابات والشرح'), 'bank.html?c=' + c.code + '&set=q-' + encodeURIComponent(x.id)); }).join('') +
        res('أسئلة المادة', 'الكويزات والميد والأسئلة الإضافية', 'bank.html?c=' + c.code) +
        (c.exam_files ? res('ملفات الميد والكويزات', 'ملفات PDF للطباعة، بحلول وبدون حلول', 'bank.html?c=' + c.code + '&set=files') : '') +
        (c.summary_group ? res(esc(c.summary_group.title), esc(c.summary_group.sub), 'bank.html?c=' + c.code + '&set=summaries') :
          c.comprehensive ? res('الملخص الشامل', 'المادة كلها في ملف PDF واحد', file(c.comprehensive), 1) : '') +
        (c.formulas ? res('ملف المعادلات', 'معادلات المادة كلها مع معنى الرموز، ملف PDF', file(c.formulas), 1) : '') +
        (c.extra_group ? res(esc(c.extra_group.title), esc(c.extra_group.sub), 'bank.html?c=' + c.code + '&set=sheets') :
          (c.extra_files || []).map(function (f) { return res(esc(f.title), esc(f.sub), file(f.file), 1); }).join('')) +
        '</div>' +
        '</aside></div>';
      root.querySelectorAll('.tabs--two button').forEach(function (b) { b.onclick = function () {
        root.querySelectorAll('.tabs--two button').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
        $('.course', root).dataset.show = b.dataset.p;
      }; });
    }).catch(fail(root));
  }

  // ---------- question card (chapter tab and question bank) ----------
  // Process table and Gantt chart for CPU-scheduling calculation questions (q.procs: [name, arrival, burst, priority?]; q.gantt: [name, start, end]).
  function calcBlock(q, solved) {
    if (!q.procs) return '';
    var pr = q.procs[0].length > 3;
    var h = '<div class="q-calc"><table class="q-proc"><thead><tr><th>Process</th><th>Arrival Time</th><th>Burst Time</th>' + (pr ? '<th>Priority</th>' : '') + '</tr></thead><tbody>' +
      q.procs.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td>' + (pr ? '<td>' + r[3] + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table>';
    if (q.gantt) {
      var end = q.gantt[q.gantt.length - 1][2];
      h += '<details class="q-gantt-d"' + (solved ? ' open' : '') + '><summary>رسمة Gantt</summary><div class="q-gantt" role="img" aria-label="Gantt chart: ' +
        esc(q.gantt.map(function (g) { return g[0] + ' ' + g[1] + '-' + g[2]; }).join(', ')) + '"><div class="q-gantt__bar">' +
        q.gantt.map(function (g) { return '<span style="flex:' + (g[2] - g[1]) + ' 1 0"><b>' + esc(g[0]) + '</b><i>' + g[1] + '</i></span>'; }).join('') +
        '</div><i class="q-gantt__end">' + end + '</i></div></details>';
    }
    return h + '</div>';
  }
  function questionRunner(host, list, opts) {
    var i = Math.max(0, Math.min(opts.start || 0, list.length - 1)), answered = {};
    function explain(q) {
      return '<div class="hs-q__explain"><p class="hs-q__why">السبب</p><div class="hs-en rich">' + (q.explain_en_html || esc(q.explain_en)) + '</div>' +
        (q.explain_ar_html || q.explain_ar ? '<details class="hs-drawer"><summary>بالعربية</summary><div class="hs-drawer__body hs-ar rich">' + (q.explain_ar_html || esc(q.explain_ar)) + '</div></details>' : '') +
        (q.slides && q.slides.length ? '<p class="small muted q-ref" style="margin:8px 0 0;direction:rtl;text-align:right">مرجعه في السلايدات: ' + q.slides.map(function (s) { return slideLink(q, s, 'السلايد ' + s); }).join('، ') + (q.more || []).map(function (m) { return '، <a href="' + slideHref({ course: q.course, chapter: m[0] }, m[1]) + '" target="_blank" rel="noopener">الشابتر ' + m[0] + ' · السلايد ' + m[1] + '</a>'; }).join('') + '</p>' : '') + '</div>'; // q.more = [[chapter, slide]]: slides of other chapters that state the rule
    }
    // A link to the question's slide on the chapter page (#slides-N). In the chapter itself it opens the slides tab in place; from the bank it opens a new tab so the run is kept.
    function slideHref(q, s) { return 'chapter.html?c=' + (q.course || opts.c) + '&ch=' + (q.chapter || opts.n) + '#slides-' + s + '-1'; } // slide numbers in questions refer to version 1
    // The final review also runs questions of other chapters: their slide links name the chapter and open it in a new tab.
    function away(q) { return !opts.bank && !!opts.n && !!q.chapter && q.chapter !== opts.n; }
    function slideLink(q, s, label, cls) {
      if (away(q)) return '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + slideHref(q, s) + '" target="_blank" rel="noopener">' + (cls ? '' : chLabel(q.course, q.chapter) + ' · ') + label + '</a>';
      return '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + slideHref(q, s) + '" data-slide="' + s + '"' + (opts.onSlide ? '' : ' target="_blank" rel="noopener"') + '>' + label + '</a>';
    }
    // Progress: one piece per question in short sets (green right, red wrong), one filling bar in long ones.
    function bar() {
      if (list.length > 24) return '<div class="hs-progress quiz__bar"><span style="width:' + ((i + 1) / list.length * 100) + '%"></span></div>';
      return '<div class="quiz__seg" aria-hidden="true">' + list.map(function (q, k) { var a = answered[q.id], st = a && store.answer(q.id); return '<i class="' + (k === i ? 'now' : '') + (st ? ' ' + st.last : '') + '"></i>'; }).join('') + '</div>';
    }
    function render() {
      if (!list.length) { host.innerHTML = '<p class="empty">لا توجد أسئلة هنا بعد.</p>'; return; }
      var q = list[i], a = answered[q.id], body = '';
      var stem = a ? (q.q_html || esc(q.q)) : (q.q_plain_html || q.q_html || esc(q.q));
      if (q.type === 'mcq' || q.type === 'tf') {
        var choices = q.type === 'tf' ? ['True', 'False'] : (q.choices_html || q.choices.map(esc));
        var correct = q.type === 'tf' ? (q.answer ? 0 : 1) : q.answer;
        body = '<div class="hs-opts">' + choices.map(function (c, k) {
          var cls = 'hs-opt q-btn', verdict = '';
          if (a) { if (k === correct) { cls += ' hs-opt--correct'; verdict = '<span class="hs-opt__verdict" lang="ar">الصحيحة</span>'; } else if (k === a.pick) { cls += ' hs-opt--wrong'; verdict = '<span class="hs-opt__verdict" lang="ar">إجابتك</span>'; } }
          return '<button type="button" class="' + cls + '" data-k="' + k + '"' + (a ? ' disabled' : '') + '><span class="hs-opt__key">' + (q.type === 'tf' ? (k ? 'F' : 'T') : 'ABCDEF'[k]) + '</span><span class="rich">' + c + '</span>' + verdict + '</button>';
        }).join('') + '</div>';
      } else {
        body = a ? '<div class="q-answer hs-en"><strong>Answer:</strong> ' + esc(q.answer) + '</div>' +
          (a.self ? '' : '<div class="row" style="margin-top:12px;direction:rtl"><span class="small muted">هل كانت إجابتك صحيحة؟</span><button type="button" class="hs-btn hs-btn--secondary" data-self="1">أصبت</button><button type="button" class="hs-btn hs-btn--secondary" data-self="0">أخطأت</button></div>')
          : '<textarea aria-label="إجابتك" placeholder="اكتب إجابتك هنا (اختياري)" class="ltr" style="text-align:left"></textarea><div style="margin-top:12px;direction:rtl"><button type="button" class="hs-btn hs-btn--primary" data-show="1">إظهار الإجابة</button></div>';
      }
      var prev = store.answer(q.id);
      host.innerHTML = '<div class="quiz"' + (q.course ? ' data-course="' + q.course + '"' : '') + '>' + bar() + '<div class="hs-q__meta">' + srcBadge(q) +
        (opts.bank || away(q) ? (q.slides && q.slides.length ? slideLink(q, q.slides[0], (opts.bank ? cname(q.course) + ' · ' : '') + chLabel(q.course, q.chapter) + ' · سلايد ' + q.slides[0] + ' ↗', 'hs-badge hs-badge--source q-slide-link') : '<span class="hs-badge hs-badge--source">' + cname(q.course) + ' · ' + chLabel(q.course, q.chapter) + '</span>') : '') +
        (prev && !a ? '<span class="small" style="color:' + (prev.last === 'right' ? 'var(--example)' : 'var(--warning)') + '">' + (prev.last === 'right' ? 'أصبت فيه سابقًا' : 'أخطأت فيه سابقًا') + '</span>' : '') +
        '<label class="small muted q-pos" style="margin-inline-start:auto">سؤال <input id="q-num" class="q-num" type="number" inputmode="numeric" min="1" max="' + list.length + '" value="' + (i + 1) + '" aria-label="رقم السؤال، اكتب رقمًا للانتقال إليه"> من ' + list.length + '</label></div>' +
        '<div dir="ltr"><div class="hs-q__stem hs-en rich">' + stem + '</div>' + calcBlock(q, !!a) + body + (a ? explain(q) : '') + '</div>' +
        '<div class="quiz__nav"><button type="button" class="hs-btn hs-btn--secondary" data-nav="-1"' + (i === 0 ? ' disabled style="opacity:.5"' : '') + '>السابق</button>' +
        '<button type="button" class="hs-btn hs-btn--primary" data-nav="1">' + (i === list.length - 1 ? 'إنهاء' : 'السؤال التالي') + '</button></div></div>';
      if (opts.onMove) opts.onMove(i);
    }
    function jump(e) {
      var t = e.target; if (t.id !== 'q-num') return;
      if (e.type === 'keydown' && e.key !== 'Enter') return;
      if (e.type === 'keydown') e.preventDefault();
      var n = Math.round(+t.value);
      if (!(n >= 1)) { t.value = i + 1; return; }
      n = Math.min(n, list.length) - 1;
      if (n !== i) { i = n; render(); var f = $('#q-num', host); if (f) f.focus(); } else t.value = i + 1;
    }
    host.addEventListener('change', jump);
    host.addEventListener('keydown', jump);
    host.addEventListener('click', function (e) {
      var l = e.target.closest('a[data-slide]');
      if (l && opts.onSlide) { e.preventDefault(); opts.onSlide(+l.dataset.slide); return; }
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      var q = list[i];
      if (b.dataset.k != null) {
        var k = +b.dataset.k, correct = q.type === 'tf' ? (q.answer ? 0 : 1) : q.answer;
        answered[q.id] = { pick: k }; store.record(q.id, k === correct); render();
      } else if (b.dataset.show) { answered[q.id] = {}; render(); }
      else if (b.dataset.self != null) { answered[q.id].self = true; store.record(q.id, b.dataset.self === '1'); render(); }
      else if (b.dataset.nav) {
        var n = i + (+b.dataset.nav);
        if (n >= list.length) { summary(); return; }
        i = Math.max(0, n); render(); host.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
    function summary() {
      var ids = list.map(function (q) { return q.id; }), right = 0, wrong = 0, wrongQs = [];
      list.forEach(function (q) { var a = store.answer(q.id); if (a && answered[q.id]) { if (a.last === 'right') right++; else { wrong++; wrongQs.push(q); } } });
      // Same part = same chapter, a slide the wrong question cites (or the slide next to it); the wrong questions themselves are left out.
      var near = [], seen = {};
      wrongQs.forEach(function (q) { seen[q.id] = 1; });
      [0, 1].forEach(function (d) {
        wrongQs.forEach(function (w) {
          var got = 0;
          (opts.pool || []).forEach(function (q) {
            if (seen[q.id] || got >= 3 || q.course !== w.course || q.chapter !== w.chapter || !q.slides) return;
            if (q.slides.some(function (s) { return w.slides.some(function (t) { return Math.abs(s - t) === d; }); })) { seen[q.id] = 1; near.push(q); got++; }
          });
        });
      });
      near = near.slice(0, 30);
      function rightAns(q) { return q.type === 'tf' ? (q.answer ? 'True' : 'False') : q.type === 'mcq' ? ((q.choices_html || [])[q.answer] || esc(q.choices[q.answer])) : esc(q.answer); }
      host.innerHTML = '<div class="hs-card stack" style="gap:12px"><h3 style="font-size:20px">انتهت الأسئلة</h3><p style="margin:0">صحيحة: <strong>' + right + '</strong> · خاطئة: <strong>' + wrong + '</strong> · بلا إجابة: <strong>' + (ids.length - right - wrong) + '</strong></p>' +
        (wrong && !opts.noReview ? '<p class="small muted" style="margin:0">الأسئلة الخاطئة تعود إليك في «أسئلة للمراجعة اليوم» حتى تُتقَن.</p>' : '') +
        '<div class="row">' + (wrong ? '<button type="button" class="hs-btn hs-btn--primary" id="q-wrong-again">حل الأخطاء مرة ثانية (' + wrong + ')</button>' : '') +
        (near.length ? '<button type="button" class="hs-btn hs-btn--' + (wrong ? 'secondary' : 'primary') + '" id="q-near">أسئلة على نفس الجزئية (' + near.length + ')</button>' : '') +
        '<button type="button" class="hs-btn hs-btn--' + (wrong ? 'secondary' : 'primary') + '" id="q-again">إعادة الأسئلة</button>' + (opts.onDone ? '<button type="button" class="hs-btn hs-btn--secondary" id="q-back">رجوع</button>' : '') + '</div>' +
        (wrong ? '<details class="q-wrong" open><summary>الأسئلة التي أخطأت فيها (' + wrong + ')</summary><ol class="q-wrong__list">' + wrongQs.map(function (q) {
            return '<li>' + (examOf(q) ? '<div>' + examBadge(examOf(q)) + '</div>' : '') + '<div class="hs-en rich" dir="ltr">' + (q.q_plain_html || esc(q.q)) + '</div><div class="small hs-en" dir="ltr"><strong>Answer:</strong> ' + rightAns(q) + '</div>' +
              (q.slides && q.slides.length ? '<div class="small muted">مرجعه: ' + q.slides.map(function (s) { return slideLink(q, s, 'السلايد ' + s); }).join('، ') + (opts.bank ? ' (' + cname(q.course) + ' · ' + chLabel(q.course, q.chapter) + ')' : '') + '</div>' : '') + '</li>';
          }).join('') + '</ol></details>' : '') + '</div>';
      // A follow-up run goes in its own box inside this one; its events stop there so this run's handlers don't act on them.
      function sub(L) {
        host.innerHTML = '<div class="q-sub"></div>';
        var h = host.firstChild;
        ['click', 'change', 'keydown'].forEach(function (t) { h.addEventListener(t, function (e) { e.stopPropagation(); }); });
        questionRunner(h, L, { bank: opts.bank, pool: opts.pool, c: opts.c, n: opts.n, onSlide: opts.onSlide, noReview: opts.noReview, onDone: summary });
        host.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
      if (wrong) $('#q-wrong-again', host).onclick = function () { sub(wrongQs); };
      if (near.length) $('#q-near', host).onclick = function () { sub(near); };
      $('#q-again', host).onclick = function () { if (opts.onAgain) { opts.onAgain(); return; } i = 0; answered = {}; render(); };
      if (opts.onDone) $('#q-back', host).onclick = opts.onDone;
    }
    render();
  }

  // ---------- page: chapter ----------
  // Four tabs. Two of them hold a second view: the interactive lesson opens from الشرح, and التعاريف / الملفات share the last tab.
  // Every view keeps its own link (#interactive, #terms, #files).
  var TABS = [['explain', 'الشرح'], ['slides', 'السلايدات'], ['questions', 'الأسئلة'], ['terms', 'التعاريف والملفات']];
  var VIEW_TAB = { interactive: 'explain', files: 'terms' }, VIEW_NAME = { explain: 'الشرح', slides: 'السلايدات', interactive: 'العرض التفاعلي', terms: 'التعاريف', questions: 'الأسئلة', files: 'الملفات' };
  function pageChapter(root) {
    courses().then(function (cs) {
      var code = qs('c'), n = +qs('ch');
      var c = cs.filter(function (x) { return x.code === code; })[0];
      var ch = c && c.chapters.filter(function (x) { return x.n === n; })[0];
      if (!ch) { root.innerHTML = '<p class="empty">هذا الشابتر غير موجود. <a href="course.html">العودة إلى المواد</a></p>'; return; }
      document.title = 'حصيلة - ' + cname(c.code) + ' ' + chapterName(n, c.code);
      paintCourse(c.code);
      var base = chapterPath(c.code, n), key = chKey(c.code, n), cache = {};
      // Chapters whose teacher gave a summary (ch.brief): one switch «الملخص / الشابتر كامل» above the tabs. In الملخص the slides, terms,
      // questions and files all come from brief/ and الشرح shows only the short explanation; الشابتر كامل is the chapter as before. The choice is kept per course
      // on this device (الملخص by default). Links from the bank carry full-chapter slide numbers (#slides-N-1), so they open الشابتر كامل for that visit.
      var hp = (location.hash || '').slice(1).split('-'), forceV1 = hp[0] === 'slides' && hp[2] === '1';
      var isBrief = false;
      if (ch.brief && !forceV1) { isBrief = true; try { isBrief = localStorage.getItem('hs-mode:' + c.code) !== 'full'; } catch (e) {} }
      var briefChs = c.chapters.filter(function (x) { return x.brief; }).map(function (x) { return x.n; });
      var hasViz = !!(ch.viz && ch.viz.length), tabs = TABS;
      var start = hp[0];
      if (!tabs.some(function (t) { return t[0] === (VIEW_TAB[start] || start); }) || (start === 'interactive' && !hasViz)) start = tabs[0][0];
      var chList = c.chapters.slice().sort(function (a, b) { return a.n - b.n; }).map(function (x) {
        return '<a role="menuitem" href="chapter.html?c=' + c.code + '&ch=' + x.n + '"' + (x.n === n ? ' aria-current="page"' : '') + '><b>' + chapterName(x.n, c.code) + '</b><span class="ltr">' + esc(x.title_en) + '</span></a>';
      }).join('');
      root.innerHTML = '<header class="cover phead phead--ch">' + art(c.code) + '<nav class="path" aria-label="المسار"><a href="course.html">المواد</a><span class="sep" aria-hidden="true">›</span>' +
        '<a href="course.html?c=' + c.code + '">' + cname(c.code) + '</a><span class="sep" aria-hidden="true">›</span>' +
        '<details class="path-menu"><summary>' + chapterName(n, c.code) + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></summary><div class="path-list" role="menu">' + chList + '</div></details></nav>' +
        '<h1 class="ltr">' + esc(ch.title_en) + '</h1><p class="phead__en">' + esc(ch.title_ar) + '</p>' +
        (ch.review ? '<p class="small muted" style="margin:0">' + ch.slides + ' سلايدًا مختارة من كل الشباتر، وعلى كل سلايد رقم شابتره وسلايده الأصلي.</p>' : '') +
        (ch.brief ? '<div class="stack ch-mode" style="gap:6px"><div class="seg" role="group" aria-label="طريقة المذاكرة" id="ch-mode" style="align-self:flex-start;width:fit-content"><button type="button" data-m="brief" aria-pressed="' + isBrief + '">الملخص</button><button type="button" data-m="full" aria-pressed="' + !isBrief + '">الشابتر كامل</button></div>' +
          '<p class="small muted" style="margin:0">' + (isBrief ? 'الملخص المطلوب للاختبار، ويغطي ' + (briefChs.length > 1 ? 'الشابترين ' + briefChs.join(' و') + ' معًا' : 'الشابتر كله') + '.' : 'كل سلايدات الشابتر وأسئلته كما هي.') + '</p></div>' : '') +
        '<label class="row status-chips"><span class="small muted">الحالة:</span><select id="ch-status" class="hs-chip st-sel">' +
        ['new', 'studying', 'mastered'].map(function (s) { return '<option value="' + s + '">' + STATUS[s] + '</option>'; }).join('') + '</select></label></header>' +
        '<div class="tabs" role="tablist" aria-label="أقسام الشابتر">' + tabs.map(function (t) { return '<button type="button" role="tab" id="tab-' + t[0] + '" aria-controls="panel" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        '<section id="panel" role="tabpanel" class="stack"></section>' +
        (REPORT_FORM ? '<div><button type="button" class="hs-btn hs-btn--quiet" id="btn-report">الإبلاغ عن خطأ في هذا الشابتر</button></div>' : '');
      function paintStatus() { var s = store.status(key), sel = $('#ch-status'); sel.value = s; sel.className = 'hs-chip st-sel hs-chip--' + s; }
      paintStatus();
      $('#ch-status').onchange = function (e) { store.setStatus(key, e.target.value); paintStatus(); };
      root.querySelectorAll('#ch-mode button').forEach(function (b) {
        b.onclick = function () {
          if ((b.dataset.m === 'brief') === isBrief) return;
          try { localStorage.setItem('hs-mode:' + c.code, b.dataset.m); } catch (e) {}
          var t = root.querySelector('[aria-selected="true"]');
          try { history.replaceState(null, '', '#' + (t ? panel.dataset.tab : '')); } catch (e) {}
          location.reload();
        };
      });
      if (REPORT_FORM) $('#btn-report').onclick = function () {
        var tab = panel.dataset.tab || '';
        var item = '';
        if (tab === 'slides') { var j = $('#s-jump'); if (j) item = 'Slide ' + (+j.value + 1); }
        if (tab === 'questions') { var qn = $('#q-num'); item = qn ? 'سؤال ' + qn.value + ($('#q-sets [aria-pressed="true"]') ? ' (' + $('#q-sets [aria-pressed="true"]').dataset.label + ')' : '') : ''; }
        openReport({ course: c.code, chapter: n, section: VIEW_NAME[tab] || '', item: item });
      };
      var panel = $('#panel');
      function load(name) { return cache[name] || (cache[name] = getJSON(base + name + '.json')); }
      // Some chapters have a second slide set (ch.v2: another section's slides with their own translation and highlights).
      // The student's choice is kept per course on this device; summary, questions and the rest stay shared.
      // Question links give version-1 slide numbers: open version 1 for that visit without changing the saved choice.
      // Final review slides carry their source in title_en ("Ch 3 · Slide 38 · ..."): show it as a link to that slide in its chapter.
      function srcLine(sl) {
        var m = ch.review && /^Ch (\d+) · Slide (\d+)/.exec(sl.title_en || '');
        return m ? '<p class="small muted" style="margin:0 0 6px">من <a href="chapter.html?c=' + c.code + '&ch=' + m[1] + '#slides-' + m[2] + '-1">الشابتر ' + m[1] + ' · السلايد ' + m[2] + '</a></p>' : '';
      }
      function ver() { var v = 1; if (ch.v2) try { v = +localStorage.getItem('hs-ver:' + c.code) || 1; } catch (e) {} return v === 2 ? 2 : 1; }
      function loadB(name) { return cache['b:' + name] || (cache['b:' + name] = getJSON(base + 'brief/' + name + '.json')); }
      function data(name) { return isBrief ? loadB(name) : load(name); }
      function slideSet() {
        if (isBrief) return { brief: true, dir: base + 'brief/', ink: 'haseela-ink:' + key + ':brief', tr: loadB('translation'), td: Promise.resolve(null) };
        var v2 = ver() === 2 && !forceV1;
        return { v2: v2, dir: base + (v2 ? 'v2/' : ''), ink: 'haseela-ink:' + key + (v2 ? ':v2' : ''),
          tr: v2 ? (cache.tr2 || (cache.tr2 = getJSON(base + 'v2/translation.json'))) : load('translation'),
          td: (v2 ? (cache.td2 || (cache.td2 = getJSON(base + 'v2/tahdeed.json'))) : load('tahdeed')).catch(function () { return null; }) };
      }
      function show(tab, sub) {
        var main = VIEW_TAB[tab] || tab;
        root.querySelectorAll('[role="tab"]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.tab === main ? 'true' : 'false'); });
        var at = $('#tab-' + main), bar = at && at.parentNode;
        if (bar && bar.scrollWidth > bar.clientWidth) { var br = bar.getBoundingClientRect(), r = at.getBoundingClientRect(); if (r.left < br.left) bar.scrollLeft -= br.left - r.left + 12; else if (r.right > br.right) bar.scrollLeft += r.right - br.right + 12; }
        panel.setAttribute('aria-labelledby', 'tab-' + main); panel.dataset.tab = tab;
        try { history.replaceState(null, '', '#' + tab + (sub ? '-' + sub : '')); } catch (e) {}
        panel.innerHTML = '<p class="muted">جارٍ التحميل…</p>';
        var fn = { explain: tabExplain, slides: tabSlides, interactive: tabInteractive, terms: tabTerms, questions: tabQuestions, files: tabFiles }[tab];
        Promise.resolve(fn(panel, sub)).then(function () {
          if (panel.dataset.tab !== tab) return;
          if (main === 'terms') {
            panel.insertAdjacentHTML('afterbegin', '<div class="seg view-seg" role="group" aria-label="التعاريف أو الملفات">' + ['terms', 'files'].map(function (v) { return '<button type="button" data-view="' + v + '" aria-pressed="' + (v === tab) + '">' + VIEW_NAME[v] + '</button>'; }).join('') + '</div>');
          }
          if (tab === 'interactive') panel.insertAdjacentHTML('afterbegin', '<div><button type="button" class="hs-btn hs-btn--secondary" data-view="explain">ارجع للشرح</button></div>');
          panel.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { if (b.dataset.view !== tab) show(b.dataset.view); }; });
        }).catch(fail(panel));
      }
      root.querySelector('.tabs').addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) show(b.dataset.tab); });
      root.querySelector('.tabs').addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        var ids = tabs.map(function (t) { return t[0]; }), cur = ids.indexOf(e.target.dataset.tab);
        var nx = (cur + (e.key === 'ArrowLeft' ? 1 : -1) + ids.length) % ids.length;
        show(ids[nx]); $('#tab-' + ids[nx]).focus();
      });

      function tabExplain(p) {
        // Explanation videos (data/videos.json: course -> chapter -> [{section, title, id, tall}]). Chapters that have videos get one switch,
        // نص / فيديو: the text never shows videos, and the video view lists them under the section each one names (no "section" = whole chapter).
        // Text is the default; the choice is kept on this device. The Drive player loads only when the student opens a video.
        return Promise.all([load('explanation'), getJSON('data/videos.json').catch(function () { return {}; }),
          getStudy(c.code, n)]).then(function (r) {
          var study = r[2], full = false, d = r[0], vids = (r[1][c.code] || {})[n] || [];
          function vidsHtml(title) {
            return vids.filter(function (v) { return (v.section || '') === title; }).map(function (v) {
              var url = 'https://drive.google.com/file/d/' + encodeURIComponent(v.id);
              return '<div class="ex-video' + (v.tall ? ' ex-video--tall' : '') + '"><button type="button" class="ex-video__open" aria-expanded="false" data-src="' + url + '/preview" data-title="' + esc(v.title) + '">' +
                '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg><span>' + esc(v.title) + '</span></button><div class="ex-video__box" hidden></div>' +
                '<a class="ex-video__drive" href="' + url + '/view" target="_blank" rel="noopener" aria-label="فتح في الدرايف: ' + esc(v.title) + '">فتح في الدرايف</a></div>';
            }).join('');
          }
          var LBL = { def: 'تعريف', ex: 'مثال', warn: 'خطأ شائع' };
          var video = false;
          if (vids.length) try { video = localStorage.getItem('hs-explain') === 'video'; } catch (e) {}
          function sw() { return vids.length ? '<div class="seg ex-mode" role="group" aria-label="طريقة الشرح" id="ex-mode"><button type="button" data-m="text" aria-pressed="' + !video + '">نص</button><button type="button" data-m="video" aria-pressed="' + video + '">فيديو</button></div>' : ''; }
          function head(right) { return (vids.length || hasViz || right ? '<div class="row ex-head"><h2 class="sr-only">الشرح</h2>' + sw() + (hasViz ? '<button type="button" class="td-chip" id="ex-viz">' + icon(ICO.play) + 'العرض التفاعلي</button>' : '') + right + '</div>' : ''); }
          function onMode() {
            var vz = $('#ex-viz', p); if (vz) vz.onclick = function () { show('interactive'); };
            p.querySelectorAll('#ex-mode button').forEach(function (b) {
              b.onclick = function () {
                if ((b.dataset.m === 'video') === video) return;
                try { localStorage.setItem('hs-explain', b.dataset.m); } catch (e) {}
                video = !video; render(); $('#ex-mode [aria-pressed="true"]', p).focus();
              };
            });
          }
          function renderVideos() {
            var whole = vidsHtml(''), some = !whole && d.sections.some(function (s) { return !vidsHtml(s.title); });
            p.innerHTML = head('') + (some ? '<p class="small muted" style="margin:0">الفيديوهات تشرح أجزاء من الشابتر، والشرح الكامل في النص.</p>' : '') + whole +
              d.sections.map(function (s) {
                var h = vidsHtml(s.title);
                return h && '<section class="ex-section hs-card"><div class="ex-section__head"><h2>' + (s.title_html || esc(s.title)) + '</h2><span>' + esc(s.title_ar) + '</span></div>' + h + '</section>';
              }).join('');
            p.querySelectorAll('.ex-video__open').forEach(function (b) {
              b.onclick = function () {
                var box = b.nextElementSibling, open = box.hidden;
                box.innerHTML = open ? '<iframe src="' + b.dataset.src + '" title="' + esc(b.dataset.title) + '" allow="autoplay; fullscreen" allowfullscreen></iframe>' : '';
                box.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false');
              };
            });
          }
          // Chapters with a short explanation open on it; the full one from the slides stays one tap below.
          function renderStudy() {
            p.innerHTML = head('') + '<article class="study">' + study + '</article>' +
              '<div class="row"><button type="button" class="hs-btn hs-btn--primary" id="st-q">' + (ch.review ? 'حل أسئلة المراجعة' : 'حل أسئلة الشابتر') + '</button>' + (isBrief ? '' : '<button type="button" class="hs-btn hs-btn--secondary" id="st-full">الشرح المفصّل من السلايدات</button>') + '</div>';
            bindStudy(p);
            (ch.review ? allQuestions(c.code) : data('questions').then(function (d) { return d.questions; })).then(function (L) { nameStudy(p, L); }).catch(function () {});
            $('#st-q', p).onclick = function () { show('questions'); window.scrollTo(0, 0); };
            if (!isBrief) $('#st-full', p).onclick = function () { full = true; render(); window.scrollTo(0, 0); };
          }
          function renderText() {
          p.innerHTML = head('<label class="ar-all"><input type="checkbox" id="ar-all"> إظهار العربي للكل</label>') +
            d.sections.map(function (s) {
              return '<section class="ex-section hs-card"><div class="ex-section__head"><h2>' + (s.title_html || esc(s.title)) + '</h2><span>' + esc(s.title_ar) + '</span></div>' +
                s.points.map(function (pt) {
                  var ar = pt.ar_html ? '<details class="hs-drawer"><summary>بالعربية</summary><div class="hs-drawer__body hs-ar rich">' + pt.ar_html + '</div></details>' : '';
                  var star = pt.star ? STAR : '';
                  if (pt.kind === 'table') return '<div dir="ltr"><div class="tbl rich hs-en">' + pt.en_html + '</div>' + ar + '</div>';
                  if (LBL[pt.kind]) return '<div class="hs-block hs-block--' + pt.kind + ' hs-en" dir="ltr"><p class="hs-block__label">' + LBL[pt.kind] + '</p><div class="rich">' + star + pt.en_html + '</div>' + ar + '</div>';
                  if (pt.kind === 'must') return '<div class="ex-must hs-en" dir="ltr"><div class="ex-label"><span class="hs-badge hs-badge--must">مهم</span>' + star + '</div><div class="rich">' + pt.en_html + '</div>' + ar + '</div>';
                  return '<div class="ex-plain hs-en" dir="ltr"><div class="rich">' + star + pt.en_html + '</div>' + ar + '</div>';
                }).join('') + '</section>';
            }).join('');
          if (study) { p.insertAdjacentHTML('beforeend', '<div><button type="button" class="hs-btn hs-btn--secondary" id="st-short">ارجع للشرح المختصر</button></div>'); $('#st-short', p).onclick = function () { full = false; render(); window.scrollTo(0, 0); }; }
          $('#ar-all', p).onchange = function (e) { p.querySelectorAll('details.hs-drawer').forEach(function (x) { x.open = e.target.checked; }); };
          }
          function render() { if (video) renderVideos(); else if (study && !full) renderStudy(); else renderText(); onMode(); }
          render();
        });
      }

      // ---- Pen notes: drawing + "download with my notes" PDF (built in the browser, no library) ----
      function drawInk(g, S, W, H) {
        (S || []).forEach(function (s) {
          var P = s.p; g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = s.c;
          g.globalAlpha = s.t === 'hl' ? 0.35 : 1; g.lineWidth = (s.t === 'hl' ? 0.024 : 0.004) * W;
          g.beginPath(); g.moveTo(P[0] * W / 1000, P[1] * H / 1000);
          if (P.length < 4) g.lineTo(P[0] * W / 1000 + 0.1, P[1] * H / 1000);
          for (var i = 2; i < P.length; i += 2) g.lineTo(P[i] * W / 1000, P[i + 1] * H / 1000);
          g.stroke(); g.restore();
        });
      }
      function pdfFromJpegs(pages) { // pages: [{b: Uint8Array (JPEG), w, h}] -> Blob, one page per image
        var enc = new TextEncoder(), parts = [], off = 0, xref = [];
        function add(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); off += b.length; }
        function obj(id, body) { xref[id] = off; add(id + ' 0 obj\n'); body(); add('\nendobj\n'); }
        add('%PDF-1.4\n%âã\n');
        obj(1, function () { add('<</Type/Catalog/Pages 2 0 R>>'); });
        obj(2, function () { add('<</Type/Pages/Count ' + pages.length + '/Kids [' + pages.map(function (pg, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + ']>>'); });
        pages.forEach(function (pg, i) {
          var id = 3 + i * 3, pw = 842, ph = Math.round(842 * pg.h / pg.w), cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
          obj(id, function () { add('<</Type/Page/Parent 2 0 R/MediaBox [0 0 ' + pw + ' ' + ph + ']/Resources <</XObject <</Im0 ' + (id + 2) + ' 0 R>>>>/Contents ' + (id + 1) + ' 0 R>>'); });
          obj(id + 1, function () { add('<</Length ' + cs.length + '>>stream\n' + cs + '\nendstream'); });
          obj(id + 2, function () { add('<</Type/XObject/Subtype/Image/Width ' + pg.w + '/Height ' + pg.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + pg.b.length + '>>stream\n'); add(pg.b); add('\nendstream'); });
        });
        var n = 3 + pages.length * 3, x = off;
        add('xref\n0 ' + n + '\n0000000000 65535 f \n');
        for (var i = 1; i < n; i++) add(('0000000000' + xref[i]).slice(-10) + ' 00000 n \n');
        add('trailer\n<</Size ' + n + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF');
        return new Blob(parts, { type: 'application/pdf' });
      }
      function inkPdf(btn, set) { // the chapter's slides (current version: original or highlighted) with this device's pen notes on top
        if (btn.disabled) return;
        var label = btn.textContent, ink = {}, view = 'marked', S = set || slideSet();
        try { ink = JSON.parse(localStorage.getItem(S.ink) || '{}') || {}; view = localStorage.getItem('hs-tahdeed-view') || 'marked'; } catch (e) {}
        btn.disabled = true; btn.textContent = 'جارٍ التجهيز…';
        Promise.all([S.tr, S.td]).then(function (r) {
          var d = r[0], T = (r[1] && r[1].slides) || {}, out = [], k = 0;
          function next() {
            if (k >= d.slides.length) return Promise.resolve();
            var t = T[k + 1], src = t && t.image && view === 'marked' ? S.dir + t.image : S.dir + d.slides[k].image;
            btn.textContent = 'جارٍ التجهيز ' + (k + 1) + ' / ' + d.slides.length;
            return page(src, ink[k + 1]).then(function () { // extra pages of the highlighted copy follow their slide
              return (view === 'marked' && t && t.extra || []).reduce(function (q, x) { return q.then(function () { return page(S.dir + x); }); }, Promise.resolve());
            }).then(function () { k++; return next(); });
          }
          function page(src, strokes) {
            return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = src; }).then(function (im) {
              var s = Math.min(1, 1600 / im.naturalWidth), W = Math.round(im.naturalWidth * s), H = Math.round(im.naturalHeight * s);
              var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d');
              g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H); drawInk(g, strokes, W, H);
              return new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.82); }).then(function (b) { return b.arrayBuffer(); }).then(function (a) { out.push({ b: new Uint8Array(a), w: W, h: H }); });
            });
          }
          return next().then(function () {
            var url = URL.createObjectURL(pdfFromJpegs(out)), a = document.createElement('a');
            a.href = url; a.download = c.code + '-Ch' + pad(n) + (S.brief ? '-Summary-My-Notes' : '-Slides-My-Notes') + (S.v2 ? '-V2' : '') + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
            btn.textContent = label; btn.disabled = false;
          });
        }).catch(function () { btn.textContent = 'تعذّر التحميل، حاول مرة ثانية'; btn.disabled = false; setTimeout(function () { btn.textContent = label; }, 3000); });
      }

      function tabSlides(p, sub) {
        // Always look for tahdeed.json: a chapters.json rebuilt elsewhere may not list it yet
        var S = slideSet(); forceV1 = false;
        return Promise.all([S.tr, S.td]).then(function (r) {
          var d = r[0], T = (r[1] && r[1].slides) || {}, starLab = (r[1] && r[1].label) || ''; // label: what the stars mean, e.g. 'مهم للميد'
          var total = d.slides.length, idx = Math.min(Math.max((+sub || 1) - 1, 0), total - 1);
          // Teacher's highlights: T[slideNumber] = { image: 'tahdeed/s08.webp', star: true, extra: ['tahdeed/s08-2.webp'], note: '...' } (extra: added pages shown under the slide; note: what a pasted snippet refers to)
          var starred = d.slides.map(function (s, k) { return k; }).filter(function (k) { return T[k + 1] && T[k + 1].star; });
          var anyT = Object.keys(T).some(function (k) { return T[k].image; }), view = 'marked', onlyStar = false; // stars alone (final-review slides) need no الأصلي/المحدد switch
          try { view = localStorage.getItem('hs-tahdeed-view') || 'marked'; } catch (e) {}
          function list() { return onlyStar && starred.length ? starred : d.slides.map(function (s, k) { return k; }); }
          var showTr = true; try { showTr = localStorage.getItem('hs-slides-tr') !== 'off'; } catch (e) {}
          function src(k) { var t = T[k + 1]; return t && t.image && view === 'marked' ? S.dir + t.image : S.dir + d.slides[k].image; }
          // All slides in one vertical list: students zoom in on a phone and keep swiping down, no buttons needed.
          p.innerHTML = '<h2 class="sr-only">' + (S.brief ? 'الملخص مع ترجمته' : 'السلايدات') + '</h2>' +
            '<div class="sl-bar">' +
            (starred.length ? '<button type="button" class="td-chip" id="td-star" aria-pressed="false">' + STAR + (starLab ? 'ال' + starLab : 'المهم فقط') + ' (' + starred.length + ')</button>' : '') +
            '<button type="button" class="td-chip" id="ink-on" aria-pressed="false">' + PEN + 'قلم</button>' +
            '<details class="sl-more"><summary class="td-chip" aria-label="خيارات العرض"><span class="no-phone">خيارات</span>العرض</summary><div class="sl-more__box">' +
            (ch.v2 ? '<div class="row sl-ver"><span class="small muted">نسخة السلايدات:</span><div class="seg" role="group" aria-label="نسخة السلايدات" id="sl-ver"><button type="button" data-v="1" aria-pressed="' + !S.v2 + '">النسخة 1</button><button type="button" data-v="2" aria-pressed="' + S.v2 + '">النسخة 2</button></div></div>' : '') +
            (anyT ? '<div class="seg" role="group" aria-label="نسخة السلايد" id="td-view"><button type="button" data-v="orig">الأصلي</button><button type="button" data-v="marked">المحدد</button></div>' : '') +
            '<button type="button" class="td-chip" id="tr-on" aria-pressed="' + showTr + '">الترجمة</button>' +
            '</div></details>' +
            '<label class="small muted ltr sl-jump"><span class="sl-jl">Slide </span><select id="s-jump" aria-label="الانتقال إلى سلايد"></select><span class="sl-jl"> / ' + total + '</span></label>' +
            '<div class="ink-tools" id="ink-tools" role="group" aria-label="أدوات الكتابة" hidden>' +
              '<button type="button" data-t="pen" data-c="#d32f2f" aria-label="قلم أحمر" title="قلم أحمر"><i style="background:#d32f2f"></i></button>' +
              '<button type="button" data-t="pen" data-c="#1565c0" aria-label="قلم أزرق" title="قلم أزرق"><i style="background:#1565c0"></i></button>' +
              '<button type="button" data-t="hl" data-c="#ffd400" aria-label="تظليل" title="تظليل"><i class="hl" style="background:#ffd400"></i></button>' +
              '<button type="button" data-t="er" aria-label="ممحاة" title="ممحاة"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.2 3.6l4.2 4.2a1.5 1.5 0 010 2.1L11.3 19H20v2H8.5l-5-5a1.5 1.5 0 010-2.1L14.1 3.6a1.5 1.5 0 012.1 0zM5.6 15l3.6 3.6h0l2-2L7.6 13z"/></svg></button>' +
              '<button type="button" id="ink-undo" aria-label="تراجع" title="تراجع" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 8c-2.65 0-5.05 1-6.9 2.6L2 7v9h9l-3.62-3.62A7.96 7.96 0 0112.5 10.5c3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button></div></div>' +
            '<div class="sl-list' + (showTr ? '' : ' no-tr') + '">' + d.slides.map(function (s, k) {
              var t = T[k + 1], useT = t && t.image && view === 'marked';
              var notes = (s.notes || []).filter(function (x) { return x.type === 'note'; });
              return '<article class="hs-card sl-item" id="sl-' + (k + 1) + '" data-k="' + k + '" aria-label="السلايد ' + (k + 1) + ' من ' + total + '">' +
                '<div class="hs-slidepair' + (t && t.extra ? ' has-extra' : '') + '" dir="ltr"><div class="hs-slidepair__slide td-wrap">' +
                '<span class="sl-num">' + (k + 1) + '</span>' + (t && t.star ? '<span class="td-badge">' + STAR + (starLab || 'مهم') + '</span>' : '') +
                '<img class="slide-img" src="' + src(k) + '" alt="السلايد ' + (k + 1) + (useT ? ' (نسخة التحديد)' : '') + '" draggable="false" loading="' + (Math.abs(k - idx) < 3 ? 'eager' : 'lazy') + '" decoding="async"></div>' +
                (t && t.extra || []).map(function (x) { return '<img class="td-extra" src="' + S.dir + x + '" alt="تكملة السلايد ' + (k + 1) + ' (نسخة التحديد)" draggable="false" loading="lazy" decoding="async"' + (useT ? '' : ' hidden') + '>'; }).join('') +
                '<div class="hs-slidepair__tr hs-ar rich">' + srcLine(s) + isoBidi(s.ar_html) + notes.map(function (x) { return '<div class="note">ملاحظة: ' + isoBidi(x.html) + '</div>'; }).join('') + '</div>' +
                (t && t.note ? '<div class="note td-note hs-ar" dir="rtl"' + (useT ? '' : ' hidden') + '><strong>توضيح التحديد:</strong> ' + isoBidi(t.note) + '</div>' : '') + '</div></article>';
            }).join('') + '</div>' +
            '<div class="sl-pdf"><button type="button" class="hs-btn hs-btn--secondary" id="ink-pdf">تنزيل السلايدات مع ملاحظاتي (PDF)</button></div>';
          $('#ink-pdf', p).onclick = function () { inkPdf(this, S); };
          p.querySelectorAll('#sl-ver button').forEach(function (b) {
            b.onclick = function () { if ((b.dataset.v === '2') === S.v2) return; try { localStorage.setItem('hs-ver:' + c.code, b.dataset.v); } catch (e) {} show('slides'); };
          });
          var jump = $('#s-jump', p), items = [].slice.call(p.querySelectorAll('.sl-item'));
          $('.sl-list', p).addEventListener('load', function (e) { var im = e.target; if (im.naturalWidth && im.classList.contains('slide-img')) im.parentNode.style.aspectRatio = im.naturalWidth + ' / ' + im.naturalHeight; }, true);
          function fillJump() {
            jump.innerHTML = list().map(function (k) { return '<option value="' + k + '">' + (k + 1) + (T[k + 1] && T[k + 1].star ? ' ★' : '') + '</option>'; }).join('');
            jump.value = idx;
          }
          function mark(k) { // the slide being read now: keep the jump box and the link in step
            if (k === idx) return; idx = k; jump.value = k;
            try { history.replaceState(null, '', '#slides-' + (k + 1)); } catch (e) {}
          }
          function go(k) { mark(k); items[k].scrollIntoView({ block: 'start' }); }
          function barH() { var b = $('.sl-bar', p); if (b) p.style.setProperty('--sl-bar', b.offsetHeight + 'px'); } // slides stop just under the sticky bar

          function paintView() {
            p.querySelectorAll('#td-view button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === view)); });
            items.forEach(function (el, k) { var im = el.querySelector('img'), s = src(k); if (im.getAttribute('src') !== s) im.setAttribute('src', s); el.querySelectorAll('.td-extra, .td-note').forEach(function (x) { x.hidden = view !== 'marked'; }); });
          }
          function filter() { items.forEach(function (el, k) { el.hidden = onlyStar && starred.indexOf(k) === -1; }); }
          if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (es) {
              if (!p.contains(items[0])) { io.disconnect(); return; }
              es.forEach(function (e) { if (e.isIntersecting) mark(+e.target.dataset.k); });
            }, { rootMargin: '-20% 0px -75% 0px' });
            items.forEach(function (el) { io.observe(el); });
          }
          jump.onchange = function (e) { go(+e.target.value); };
          p.querySelectorAll('#td-view button').forEach(function (b) {
            b.onclick = function () { view = b.dataset.v; try { localStorage.setItem('hs-tahdeed-view', view); } catch (e) {} paintView(); };
          });
          var sb = $('#td-star', p);
          if (sb) sb.onclick = function () {
            onlyStar = !onlyStar; sb.setAttribute('aria-pressed', String(onlyStar)); filter();
            var k = idx; if (onlyStar && starred.indexOf(k) === -1) k = starred.filter(function (x) { return x > idx; })[0]; if (k === undefined) k = starred[0];
            idx = -1; fillJump(); go(k);
          };
          p.addEventListener('contextmenu', function (e) { if (e.target.closest('.hs-slidepair__slide, .td-extra')) e.preventDefault(); });
          p.tabIndex = -1;
          p.onkeydown = function (e) {
            if (e.target.tagName === 'SELECT' || !p.contains(jump)) return;
            var L = list(), at = L.indexOf(idx), dir = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
            if (dir && L[at + dir] !== undefined) { e.preventDefault(); go(L[at + dir]); }
          };
          // Pen notes on slides: strokes kept per chapter on this device only (localStorage), in 0-1000 units so they fit any screen size.
          var INK = S.ink, ink = {}, inkOn = false, tool = { t: 'pen', c: '#d32f2f' }, hist = [], cur = null, curK = -1, pid = null, ro = null;
          try { ink = JSON.parse(localStorage.getItem(INK) || '{}') || {}; } catch (e) { ink = {}; }
          function saveInk() { try { localStorage.setItem(INK, JSON.stringify(ink)); } catch (e) {} }
          function boxOf(k) { return items[k].querySelector('.hs-slidepair__slide'); }
          function fit(cv) { var r = cv.parentNode.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr)); }
          function canvasOf(k, make) {
            var box = boxOf(k), cv = box.querySelector('canvas.ink');
            if (!cv && make) {
              cv = document.createElement('canvas'); cv.className = 'ink'; cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv); fit(cv);
              var del = document.createElement('button'); del.type = 'button'; del.className = 'ink-clear'; del.textContent = 'مسح كتابتي'; del.setAttribute('aria-label', 'مسح الكتابة على السلايد ' + (k + 1)); box.appendChild(del);
              if (!ro && 'ResizeObserver' in window) ro = new ResizeObserver(function (es) { es.forEach(function (e) { var c = e.target.querySelector('canvas.ink'); if (c) { fit(c); draw(+e.target.closest('.sl-item').dataset.k); } }); });
              if (ro) ro.observe(box);
            }
            return cv;
          }
          function draw(k) {
            var S = ink[k + 1] || [], cv = canvasOf(k, S.length > 0); if (!cv) return;
            boxOf(k).classList.toggle('has-ink', S.length > 0);
            var g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); drawInk(g, S, cv.width, cv.height);
          }
          function at(e, box) { var r = box.getBoundingClientRect(); return [Math.round(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * 1000), Math.round(Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1) * 1000)]; }
          function snap(k) { hist.push({ k: k, s: JSON.stringify(ink[k + 1] || []) }); if (hist.length > 50) hist.shift(); paintTools(); }
          function erase(k, q) {
            var box = boxOf(k), r = box.getBoundingClientRect(), rad = 22, S = ink[k + 1] || [];
            var keep = S.filter(function (s) { for (var i = 0; i < s.p.length; i += 2) { var dx = (s.p[i] - q[0]) * r.width / 1000, dy = (s.p[i + 1] - q[1]) * r.height / 1000; if (dx * dx + dy * dy < rad * rad) return false; } return true; });
            if (keep.length !== S.length) { if (keep.length) ink[k + 1] = keep; else delete ink[k + 1]; draw(k); }
          }
          var listEl = $('.sl-list', p);
          listEl.addEventListener('pointerdown', function (e) {
            if (!inkOn || pid !== null || Object.keys(fingers).length > 1) return;
            var box = e.target.closest('.hs-slidepair__slide'); if (!box || e.target.closest('.ink-clear')) return;
            e.preventDefault(); pid = e.pointerId; curK = +box.closest('.sl-item').dataset.k;
            try { box.setPointerCapture(pid); } catch (x) {}
            snap(curK); canvasOf(curK, true);
            var q = at(e, box);
            if (tool.t === 'er') { cur = null; erase(curK, q); }
            else { cur = { t: tool.t, c: tool.c, p: q }; (ink[curK + 1] = ink[curK + 1] || []).push(cur); draw(curK); }
          });
          listEl.addEventListener('pointermove', function (e) {
            if (e.pointerId !== pid) return; e.preventDefault();
            var box = boxOf(curK), evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
            if (!evs.length) evs = [e];
            evs.forEach(function (ev) { var q = at(ev, box); if (cur) { var P = cur.p; if (Math.abs(P[P.length - 2] - q[0]) + Math.abs(P[P.length - 1] - q[1]) > 2) P.push(q[0], q[1]); } else erase(curK, q); });
            if (cur) draw(curK);
          });
          function cancel() { // a second finger (pinch to zoom) or the browser took over: drop the stroke just started
            var h = hist.pop(); if (h) { var S = JSON.parse(h.s); if (S.length) ink[h.k + 1] = S; else delete ink[h.k + 1]; }
            pid = null; cur = null; draw(curK); paintTools();
          }
          listEl.addEventListener('pointercancel', function (e) { if (e.pointerId === pid) cancel(); });
          var fingers = {}; // touches on the list now: two or more means pinch, never a stroke
          listEl.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch') return; fingers[e.pointerId] = 1; if (inkOn && pid !== null && Object.keys(fingers).length > 1) cancel(); }, true);
          ['pointerup', 'pointercancel'].forEach(function (t) { listEl.addEventListener(t, function (e) { delete fingers[e.pointerId]; }, true); });
          function end(e) { if (e.pointerId !== pid) return; pid = null; cur = null; draw(curK); var h = hist[hist.length - 1]; if (h && h.s === JSON.stringify(ink[curK + 1] || [])) { hist.pop(); paintTools(); } saveInk(); }
          listEl.addEventListener('pointerup', end);
          listEl.addEventListener('click', function (e) {
            var b = e.target.closest('.ink-clear'); if (!b) return;
            var k = +b.closest('.sl-item').dataset.k; snap(k); delete ink[k + 1]; saveInk(); draw(k);
          });
          function paintTools() {
            var u = $('#ink-undo', p); if (u) u.disabled = !hist.length;
            p.querySelectorAll('#ink-tools [data-t]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.t === tool.t && (b.dataset.c || '') === (tool.t === 'er' ? '' : tool.c))); });
          }
          $('#tr-on', p).onclick = function () { // translation on/off under every slide, remembered on this device
            showTr = !showTr; this.setAttribute('aria-pressed', String(showTr)); listEl.classList.toggle('no-tr', !showTr);
            try { localStorage.setItem('hs-slides-tr', showTr ? 'on' : 'off'); } catch (e) {}
            barH(); if (idx >= 0) items[idx].scrollIntoView({ block: 'start' });
          };
          $('#ink-on', p).onclick = function () {
            inkOn = !inkOn; this.setAttribute('aria-pressed', String(inkOn)); this.lastChild.textContent = inkOn ? 'تم' : 'قلم';
            $('.sl-bar', p).classList.toggle('inking', inkOn);
            $('#ink-tools', p).hidden = !inkOn; listEl.classList.toggle('inking', inkOn); paintTools(); barH();
          };
          p.querySelectorAll('#ink-tools [data-t]').forEach(function (b) { b.onclick = function () { tool = { t: b.dataset.t, c: b.dataset.c || tool.c }; paintTools(); }; });
          $('#ink-undo', p).onclick = function () {
            var h = hist.pop(); if (!h) return; var S = JSON.parse(h.s);
            if (S.length) ink[h.k + 1] = S; else delete ink[h.k + 1]; saveInk(); draw(h.k); paintTools();
            if (!items[h.k].hidden) { var r = items[h.k].getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) go(h.k); }
          };
          Object.keys(ink).forEach(function (n) { if (items[n - 1]) draw(n - 1); });
          paintView(); fillJump(); barH(); window.addEventListener('resize', barH);
          if (idx > 0) requestAnimationFrame(function () { items[idx].scrollIntoView({ block: 'start' }); });
        });
      }

      function tabInteractive(p, sub) {
        if (!ch.viz.length) { p.innerHTML = '<h2>العرض التفاعلي</h2><p class="empty">لا يوجد عرض تفاعلي لهذا الشابتر.</p>'; return; }
        var k = Math.min(Math.max(+sub || 0, 0), ch.viz.length - 1);
        var theme = document.documentElement.getAttribute('data-theme');
        p.innerHTML = '<h2 class="sr-only">العرض التفاعلي</h2>' + (ch.viz.length > 1 ? '<div class="pills" role="group" aria-label="اختيار العرض">' + ch.viz.map(function (v, j) { return '<button type="button" data-v="' + j + '" aria-pressed="' + (j === k) + '" style="font-family:var(--font-arabic)">' + esc(v.title) + '</button>'; }).join('') + '</div>' : '') +
          '<iframe class="viz-frame" title="' + esc(ch.viz[k].title) + '" src="' + base + ch.viz[k].file + '?theme=' + theme + '"></iframe>';
        p.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { show('interactive', b.dataset.v); }; });
        var fr = $('iframe', p);
        fr.addEventListener('load', function fit() {
          // The frame takes the lesson's real height, and only grows while a step is open so the buttons don't jump up and down.
          try {
            // The lessons carry their own copy of the old colours: hand them the page's current ones.
            var cs = getComputedStyle(document.documentElement), skin = fr.contentDocument.createElement('style');
            skin.textContent = 'html:root{' + ['surface', 'surface-raised', 'surface-sunken', 'ink', 'ink-muted', 'line', 'brand', 'brand-soft', 'on-brand', 'example', 'example-soft', 'warning', 'warning-soft', 'must-know', 'must-know-soft'].map(function (k) { return '--' + k + ':' + cs.getPropertyValue('--' + k); }).join(';') + '}';
            fr.contentDocument.head.appendChild(skin);
            var b = fr.contentDocument.body, top = 0, w = 0;
            var set = function () {
              if (fr.clientWidth !== w) { w = fr.clientWidth; top = 0; }
              var h = Math.ceil(b.getBoundingClientRect().height); if (h > 200 && h > top) { top = h; fr.style.height = (h + 8) + 'px'; }
            };
            set(); if (window.ResizeObserver) new ResizeObserver(set).observe(b);
          } catch (e) {}
        });
      }

      function tabTerms(p) {
        return data('glossary').then(function (d) {
          // Read right to left like the rest of the site; the English text keeps its own direction inside each cell.
          p.innerHTML = '<h2 class="sr-only">التعاريف والكلمات المفتاحية</h2><div class="hs-card" style="padding:0;overflow:hidden"><div class="tbl" style="border:none;border-radius:0" dir="rtl"><table class="terms-tbl"><thead><tr><th style="width:24%">المصطلح</th><th style="width:48%">التعريف</th><th>الكلمات المفتاحية</th></tr></thead><tbody>' +
            d.terms.map(function (t) {
              return '<tr><td><strong class="hs-en" dir="ltr">' + esc(t.term) + '</strong><span class="ar-sub">' + esc(t.ar) + '</span></td><td><div class="rich hs-en" dir="ltr">' + (t.def_en_html || esc(t.def_en)) + '</div>' +
                '<details class="hs-drawer"><summary>بالعربية</summary><div class="hs-drawer__body hs-ar rich">' + (t.def_ar_html || esc(t.def_ar)) + '</div></details></td>' +
                '<td>' + ((t.keywords || []).length ? '<span class="hs-en" dir="ltr">' + t.keywords.map(function (k) { return '<span class="hs-key">' + esc(k) + '</span>'; }).join(', ') + '</span>' : '') + '</td></tr>';
            }).join('') + '</tbody></table></div></div>';
        });
      }

      // Two sets when a chapter has practice questions: "اختبر نفسك" and "أسئلة تدريبية". The final review opens on the course's own midterm and quiz
      // questions, collected from its chapters, then its own set. Midterm and quiz questions lead every set and every sample; any set over 20 questions gets a 20/40/all count picker.
      // The set, the drawn sample and the last question reached are remembered per chapter, so leaving the tab and coming back resumes there.
      function tabQuestions(p) {
        return Promise.all([data('questions'), ch.review ? allQuestions(c.code) : []]).then(function (r) {
          var own = r[0].questions.map(function (q) { return Object.assign({}, q, { course: c.code, chapter: n }); });
          var came = r[1].filter(function (q) { return q.chapter !== n && srcKey(q.source) !== 'extra'; }), had = {};
          came.forEach(function (q) { had[stemKey(q.q)] = 1; });
          var all = examFirst(withSeen(came.concat(own.filter(function (q) { return !had[stemKey(q.q)]; }))));
          function isCame(q) { return !!ch.review && srcKey(q.source) !== 'extra'; }
          var sets = { came: all.filter(isCame), self: all.filter(function (q) { return !isCame(q) && q.origin !== 'practice'; }), practice: all.filter(function (q) { return !isCame(q) && q.origin === 'practice'; }) };
          var LABEL = { came: sets.came.some(function (q) { return srcKey(q.source) === 'quiz'; }) ? 'ميد وكويزات' : 'أسئلة الميد', self: ch.review ? 'أسئلة المراجعة' : 'اختبر نفسك', practice: 'أسئلة تدريبية' };
          var KINDS = ['came', 'self', 'practice'].filter(function (k) { return sets[k].length; });
          var pkey = 'haseela-q:' + key + (isBrief ? ':brief' : ''), sv = {};
          try { sv = JSON.parse(localStorage.getItem(pkey)) || {}; } catch (e) {}
          if (sv.v !== 2) sv = { v: 2, counts: sv.counts, set: ch.review ? '' : sv.set }; // an older order: its positions and samples point at other questions
          sv.pos = sv.pos || {};
          function persist() { try { localStorage.setItem(pkey, JSON.stringify(sv)); } catch (e) {} }
          if (!sets[sv.set] || !sets[sv.set].length) sv.set = KINDS[0] || 'self';
          function paint() {
            var set = sv.set, src = sets[set], both = KINDS.length > 1;
            var counts = src.length > 20 ? [20].concat(src.length > 40 ? [40] : []).concat(['all']) : null;
            sv.counts = sv.counts || {}; sv.samples = sv.samples || {};
            var cnt = counts && counts.indexOf(sv.counts[set]) !== -1 ? sv.counts[set] : 'all', list = src, smp = sv.samples[set];
            if (cnt !== 'all') {
              var byId = {}; src.forEach(function (q) { byId[q.id] = q; });
              var ok = smp && smp.count === cnt && smp.ids.every(function (id) { return byId[id]; });
              if (!ok) {
                var pool = src.slice();
                for (var k = pool.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), t = pool[k]; pool[k] = pool[r]; pool[r] = t; }
                var pick = {}; examFirst(pool).slice(0, cnt).forEach(function (q) { pick[q.id] = 1; });
                smp = sv.samples[set] = { count: cnt, ids: src.filter(function (q) { return pick[q.id]; }).map(function (q) { return q.id; }) };
                sv.pos[set] = 0; persist();
              }
              list = smp.ids.map(function (id) { return byId[id]; });
            }
            w.innerHTML = '<h2 class="sr-only">الأسئلة</h2><div class="row q-top">' +
              (both ? '<div class="pills" role="group" aria-label="نوع الأسئلة" id="q-sets">' + KINDS.map(function (k) { return '<button type="button" data-set="' + k + '" data-label="' + LABEL[k] + '" aria-pressed="' + (k === set) + '">' + LABEL[k] + ' (' + sets[k].length + ')</button>'; }).join('') + '</div>' +
                '' : '') +
              (counts ? '<label class="row q-count" style="gap:8px"><span class="small muted">عدد الأسئلة:</span><select class="q-count-sel" id="q-count">' + counts.map(function (k) { return '<option value="' + k + '"' + (k === cnt ? ' selected' : '') + '>' + (k === 'all' ? 'الكل (' + src.length + ')' : k + ' سؤالًا') + '</option>'; }).join('') + '</select></label>' : '') +
              '</div><div id="q-host"></div>';
            questionRunner($('#q-host', w), list, {
              start: sv.pos[set] || 0,
              onMove: function (i) { sv.pos[set] = i; persist(); },
              c: c.code, n: n, pool: all, noReview: isBrief, // summary questions stay out of the bank and the daily review
              onSlide: function (k) { if (!isBrief) forceV1 = true; show('slides', k); window.scrollTo(0, 0); },
              onAgain: function () { if (cnt !== 'all') delete sv.samples[set]; sv.pos[set] = 0; persist(); paint(); }
            });
          }
          p.innerHTML = '<div class="stack" id="q-wrap"></div>';
          var w = $('#q-wrap', p);
          w.addEventListener('click', function (e) {
            var b = e.target.closest('[data-set]'); if (!b || b.dataset.set === sv.set) return;
            sv.set = b.dataset.set; persist(); paint();
          });
          w.addEventListener('change', function (e) {
            if (e.target.id !== 'q-count') return;
            var v = e.target.value === 'all' ? 'all' : +e.target.value; sv.counts = sv.counts || {}; if (v === sv.counts[sv.set]) return;
            sv.counts[sv.set] = v; if (sv.samples) delete sv.samples[sv.set]; sv.pos[sv.set] = 0; persist(); paint();
          });
          paint();
        });
      }

      function tabFiles(p) {
        if (isBrief) {
          var B = ch.brief.files || {}, BF = [['slides', 'الملخص مع ترجمته', 'كل جزء من الملخص وبجانبه ترجمته كاملة'], ['definitions', 'التعاريف والكلمات المفتاحية', 'تعاريف الملخص مع كلماتها المفتاحية'], ['questions', 'الأسئلة', 'أسئلة الملخص في ملف، والإجابات في آخره']];
          p.innerHTML = '<h2 class="sr-only">الملفات</h2><div class="grid-cards">' + BF.filter(function (f) { return B[f[0]]; }).map(function (f) {
            return '<div class="hs-card file-card"><p class="file-card__t">' + f[1] + '</p><p class="file-card__d small muted">' + f[2] + '</p>' +
              '<a class="hs-btn hs-btn--secondary" href="' + base + 'brief/' + encodeURIComponent(B[f[0]]) + '" download>تحميل PDF</a></div>';
          }).join('') + '<div class="hs-card file-card"><p class="file-card__t">الملخص مع ملاحظاتي</p><p class="file-card__d small muted">الملخص وعليه كتابتك وتظليلك بالقلم من هذا الجهاز</p>' +
            '<button type="button" class="hs-btn hs-btn--secondary" id="f-ink">تحميل PDF</button></div></div>';
          $('#f-ink', p).onclick = function () { inkPdf(this); };
          return;
        }
        var F = [['summary', 'ملخص الشابتر', 'التعاريف والجداول والمعادلات مرتّبة، بالإنجليزي والعربي'], ['slides', 'السلايدات مع ترجمتها', 'السلايد الأصلي وبجانبه ترجمته كاملة'],
                 ['definitions', 'التعاريف والكلمات المفتاحية', 'كل تعريف مع كلماته المفتاحية'], ['questions', 'الأسئلة', 'الأسئلة نفسها في ملف، والإجابات في آخره']];
        p.innerHTML = '<h2 class="sr-only">الملفات</h2><div class="grid-cards">' + F.filter(function (f) { return ch.files[f[0]]; }).map(function (f) {
          var file = ch.files[f[0]];
          if (f[0] === 'slides' && file) f = f.concat('data-slides');
          if (f[0] === 'slides' && ch.v2) f = [f[0], f[1] + ' (النسخة 1)'].concat(f.slice(2));
          return '<div class="hs-card file-card"' + (f[3] ? ' id="f-slides"' : '') + '><p class="file-card__t">' + f[1] + '</p><p class="file-card__d small muted">' + f[2] + '</p>' +
            (file ? '<a class="hs-btn hs-btn--secondary" href="' + base + encodeURIComponent(file) + '" download>تحميل PDF</a>' : '<button class="hs-btn hs-btn--secondary" disabled style="opacity:.6" type="button">لم يُجهَّز بعد</button>') + '</div>';
        }).join('') + '<div class="hs-card file-card"><p class="file-card__t">السلايدات مع ملاحظاتي</p><p class="file-card__d small muted">كل سلايدات الشابتر وعليها كتابتك وتظليلك بالقلم من هذا الجهاز</p>' +
          '<button type="button" class="hs-btn hs-btn--secondary" id="f-ink">تحميل PDF</button></div>' +
          (ch.files.practice ? '<div class="hs-card file-card"><p class="file-card__t">الأسئلة التدريبية</p><p class="file-card__d small muted">مجموعة تدريب إضافية للشابتر، والإجابات مع الشرح في آخرها</p>' +
          '<a class="hs-btn hs-btn--secondary" href="' + base + encodeURIComponent(ch.files.practice) + '" download>تحميل PDF</a></div>' : '') + '</div>';
        if (ch.v2 && ch.v2.files && ch.v2.files.slides) $('#f-slides', p).insertAdjacentHTML('afterend', '<div class="hs-card file-card"><p class="file-card__t">السلايدات مع ترجمتها (النسخة 2)</p><p class="file-card__d small muted">سلايدات النسخة 2 وبجانب كل سلايد ترجمته كاملة</p>' +
          '<a class="hs-btn hs-btn--secondary" href="' + base + 'v2/' + encodeURIComponent(ch.v2.files.slides) + '" download>تحميل PDF</a></div>' +
          (ch.v2.files.marked ? '<div class="hs-card file-card"><p class="file-card__t">السلايدات المحددة مع ترجمتها (النسخة 2)</p><p class="file-card__d small muted">نسخة التحديد من سلايدات النسخة 2 وبجانب كل سلايد ترجمته</p>' +
          '<a class="hs-btn hs-btn--secondary" href="' + base + 'v2/' + encodeURIComponent(ch.v2.files.marked) + '" download>تحميل PDF</a></div>' : ''));
        $('#f-ink', p).onclick = function () { inkPdf(this); };
        load('tahdeed').then(function (t) {
          var c = $('#f-slides', p), any = t && t.slides && Object.keys(t.slides).some(function (k) { return t.slides[k].image; });
          if (!c || !any) return;
          var file = ch.files.slides.replace(/\.pdf$/, '-Marked.pdf');
          c.insertAdjacentHTML('afterend', '<div class="hs-card file-card"><p class="file-card__t">السلايدات المحددة مع ترجمتها' + (ch.v2 ? ' (النسخة 1)' : '') + '</p><p class="file-card__d small muted">نسخة التحديد من كل سلايد وبجانبها ترجمته كاملة' + (t.label ? '، وعلامات الأهمية فيها: ' + t.label : '') + '</p>' +
            '<a class="hs-btn hs-btn--secondary" href="' + base + encodeURIComponent(file) + '" download>تحميل PDF</a></div>');
        }).catch(function () {});
      }

      var sub = (location.hash || '').slice(1).split('-')[1];
      show(start, sub);
    }).catch(fail(root));
  }

  // ---------- page: question bank ----------
  // The printable midterm and quiz files (bank.html?c=DEMO&set=files): each set without and with answers.
  // Listed in the course's exam_files in data/courses.json: file "X" means content/<code>/X-No-Answers.pdf and X-With-Answers.pdf.
  function pageFiles(root) {
    courses().then(function (cs) {
      var c = cs.filter(function (x) { return x.code === qs('c'); })[0], name = 'ملفات الميد والكويزات';
      if (!c || !c.exam_files) { location.replace('course.html'); return; }
      document.title = 'حصيلة - ' + name;
      paintCourse(c.code);
      root.innerHTML = '<header class="cover phead">' + art(c.code) + '<nav class="path" aria-label="المسار"><a href="course.html">المواد</a><span class="sep" aria-hidden="true">›</span><a href="course.html?c=' + c.code + '">' + cname(c.code) + '</a><span class="sep" aria-hidden="true">›</span><span aria-current="page">' + name + '</span></nav>' +
        '<h1>' + name + '</h1><p style="margin:0">ملفات PDF للطباعة أو الحل على الآيباد</p></header><div class="stack" style="gap:24px">' +
        c.exam_files.map(function (s) {
          return '<section><h2>' + esc(s.title) + '</h2><p class="muted" style="margin:0">' + esc(s.note) + '</p><div class="ch-list">' +
            [['No', 'بدون حلول', 'للتدريب قبل رؤية الإجابات'], ['With', 'مع الحلول', 'الإجابة والشرح تحت كل سؤال']].map(function (f) {
              return '<a class="ch-row" href="content/' + c.code + '/' + encodeURI(s.file) + '-' + f[0] + '-Answers.pdf" target="_blank" rel="noopener"><span class="ch-row__b"><b>' + f[1] + '</b><span class="ch-row__s">' + f[2] + '</span></span>' + icon(ICO.down) + '</a>';
            }).join('') + '</div></section>';
        }).join('') + '</div>';
    }).catch(fail(root));
  }

  // The course's extra study sheets in one page (bank.html?c=DEMO&set=sheets): its extra_files, grouped under extra_group.title in data/courses.json.
  // A course without extra_group lists its extra_files on the course page itself.
  // set=summaries: the same page for the course's summaries (summary_group + summary_files, each with a line on how it differs).
  function pageSheets(root, k) {
    courses().then(function (cs) {
      var c = cs.filter(function (x) { return x.code === qs('c'); })[0];
      var g = c && c[k + '_group'], fs = c && c[k + '_files'];
      if (!g || !fs) { location.replace('course.html'); return; }
      var name = esc(g.title);
      document.title = 'حصيلة - ' + g.title;
      paintCourse(c.code);
      root.innerHTML = '<header class="cover phead">' + art(c.code) + '<nav class="path" aria-label="المسار"><a href="course.html">المواد</a><span class="sep" aria-hidden="true">›</span><a href="course.html?c=' + c.code + '">' + cname(c.code) + '</a><span class="sep" aria-hidden="true">›</span><span aria-current="page">' + name + '</span></nav>' +
        '<h1>' + name + '</h1><p style="margin:0">ملفات PDF، اختر منها ما تحتاجه</p></header><div class="ch-list">' +
        fs.map(function (f) {
          return '<a class="ch-row" href="content/' + c.code + '/' + encodeURI(f.file) + '" target="_blank" rel="noopener"><span class="ch-row__b"><b>' + esc(f.title) + '</b><span class="ch-row__s">' + esc(f.sub) + '</span></span>' + icon(ICO.down) + '</a>';
        }).join('') + '</div>';
    }).catch(fail(root));
  }

  // A question set of its own (bank.html?c=DEMO&set=q-<id>), kept out of the chapters, the bank list and the daily review: another section's midterm,
  // questions on an outside summary... Listed in the course's question_sets in data/courses.json: { id, title, sub, files: [{ title, sub, file }] }.
  // Questions: content/<code>/<id>-questions.json (tools/question_set.js). files = PDFs shown above the questions.
  // Up to 20 questions start right away; a longer set asks for the count first, and a smaller count draws a random sample.
  function pageSet(root, id) {
    courses().then(function (cs) {
      var c = cs.filter(function (x) { return x.code === qs('c'); })[0];
      var S = c && (c.question_sets || []).filter(function (x) { return x.id === id; })[0];
      if (!S) { location.replace('course.html'); return; }
      return getJSON('content/' + c.code + '/' + encodeURIComponent(S.id) + '-questions.json').then(function (d) {
        var all = d.questions.map(function (q) { return Object.assign({}, q, { course: c.code, setTitle: S.title }); }), name = esc(S.title);
        var pick = all.length > 20, counts = [20, 40, 60].filter(function (k) { return k < all.length; }).concat(['all']), cnt = 'all';
        document.title = 'حصيلة - ' + S.title;
        paintCourse(c.code);
        root.innerHTML = '<header class="cover phead">' + art(c.code) + '<nav class="path" aria-label="المسار"><a href="course.html">المواد</a><span class="sep" aria-hidden="true">›</span><a href="course.html?c=' + c.code + '">' + cname(c.code) + '</a><span class="sep" aria-hidden="true">›</span><span aria-current="page">' + name + '</span></nav>' +
          '<h1>' + name + '</h1><p style="margin:0">' + countAr(all.length, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا') + ' مع الإجابات والشرح</p></header><div class="stack" style="gap:24px">' +
          ((S.files || []).length ? '<section><h2>ملفات PDF</h2><div class="ch-list">' + S.files.map(function (f) {
            return '<a class="ch-row" href="content/' + c.code + '/' + encodeURI(f.file) + '" target="_blank" rel="noopener"><span class="ch-row__b"><b>' + esc(f.title) + '</b><span class="ch-row__s">' + esc(f.sub || '') + '</span></span>' + icon(ICO.down) + '</a>';
          }).join('') + '</div></section>' : '') +
          (pick ? '<section><h2>الأسئلة</h2><label class="row q-count" style="gap:8px"><span class="small muted">عدد الأسئلة:</span><select class="q-count-sel" id="x-count"><option value="" selected disabled>اختر العدد</option>' +
          counts.map(function (k) { return '<option value="' + k + '">' + (k === 'all' ? 'الكل (' + all.length + ')' : k + ' سؤالًا') + '</option>'; }).join('') + '</select></label></section>' : '') + '</div><div id="x-host"></div>';
        function draw() {
          if (cnt === 'all') return all;
          var pool = all.slice();
          for (var k = pool.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), t = pool[k]; pool[k] = pool[r]; pool[r] = t; }
          var on = {}; pool.slice(0, cnt).forEach(function (q) { on[q.id] = 1; });
          return all.filter(function (q) { return on[q.id]; });
        }
        // A fresh box for every run, so an earlier run's handlers don't act on the new one.
        function run() {
          $('#x-host').innerHTML = '<div></div>';
          questionRunner($('#x-host').firstChild, draw(), { bank: true, pool: [], noReview: true, onAgain: run,
            onDone: function () { location.href = 'course.html?c=' + c.code; } });
        }
        if (pick) $('#x-count').addEventListener('change', function (e) { cnt = e.target.value === 'all' ? 'all' : +e.target.value; run(); }); else run();
      });
    }).catch(fail(root));
  }

  // The course's exam simulator (bank.html?c=DEMO&set=sim): an exam run. Answers and explanations show only after handing it in.
  // Without &v= the page lists the versions; &v=v1 / v2 runs one.
  // Questions: content/<code>/exam-sim.json (tools/exam_sim.js). The run is saved on the device, so closing the page doesn't lose it.
  function pageSim(root) {
    courses().then(function (cs) {
      var c = cs.filter(function (x) { return x.code === qs('c'); })[0];
      if (!c || !c.exam_sim) { location.replace('course.html'); return; }
      return getJSON('content/' + c.code + '/exam-sim.json').then(function (d) {
        var saved = store.data.sim = store.data.sim || {}, NAMES = {}, one = d.sets.length === 1, anyPdf = d.sets.some(function (x) { return x.pdf; });
        d.sets.forEach(function (x, k) { // "النسخة 1: اختياري كله"
          var tf = x.questions.filter(function (q) { return q.type === 'tf'; }).length;
          NAMES[x.v] = (x.title ? esc(x.title) : one ? 'الاختبار' : 'النسخة ' + (k + 1)) + ': ' + (!tf ? 'اختياري كله' : tf === x.questions.length ? 'صح وخطأ كله' : 'اختياري وصح وخطأ');
        });
        var set = d.sets.filter(function (x) { return x.v === qs('v'); })[0], home = 'bank.html?c=' + c.code + '&set=sim';
        document.title = 'حصيلة - محاكي الاختبار';
        paintCourse(c.code);
        function crumb(t, h) { return '<span class="sep" aria-hidden="true">›</span>' + (h ? '<a href="' + h + '">' + t + '</a>' : '<span aria-current="page">' + t + '</span>'); }
        root.innerHTML = '<header class="cover phead">' + art(c.code) + '<nav class="path" aria-label="المسار"><a href="course.html">المواد</a>' + crumb(cname(c.code), 'course.html?c=' + c.code) + (set ? crumb('محاكي الاختبار', home) + crumb(NAMES[set.v].split(':')[0]) : crumb('محاكي الاختبار')) + '</nav>' +
          '<h1>محاكي الاختبار</h1><p style="margin:0">' + (set ? (one ? NAMES[set.v].split(': ')[1] : NAMES[set.v]) : 'أسئلة على نمط اختبارات المادة') + '</p></header><div id="x-host"></div>';
        var host = $('#x-host');
        // A saved run counts only while the version still has the same questions.
        function savedRun(x) {
          var r = saved[c.code + '/' + x.v];
          return r && r.order.length === x.questions.length && x.questions.every(function (q) { return r.order.indexOf(q.id) !== -1; }) ? r : null;
        }
        function rightIn(q, r) { return r.picks[q.id] === (q.type === 'tf' ? (q.answer ? 0 : 1) : q.answer); }
        // The printable files, when the course has them (set.pdf, from tools/exam_sim.js).
        function pdfs() {
          var rows = d.sets.filter(function (x) { return x.pdf; }).map(function (x) {
            return [['No', 'بدون حلول', 'للحل على الورق أو الآيباد'], ['With', 'مع الحلول', 'الإجابة والشرح تحت كل سؤال']].map(function (f) {
              return '<a class="ch-row" href="content/' + c.code + '/' + c.code + '-Exam-Simulator-' + x.v.toUpperCase() + '-' + f[0] + '-Answers.pdf" target="_blank" rel="noopener"><span class="ch-row__b"><b>' + (one ? 'المحاكي' : NAMES[x.v].split(':')[0]) + '، ' + f[1] + '</b><span class="ch-row__s">' + f[2] + '</span></span>' + icon(ICO.down) + '</a>';
            }).join('');
          }).join('');
          return rows && '<section><h2>ملفات PDF</h2><div class="ch-list">' + rows + '</div></section>';
        }
        if (!set) {
          host.innerHTML = '<div class="stack" style="gap:24px"><section><h2>' + (one ? 'ابدأ الاختبار' : 'اختر النسخة') + '</h2><div class="ch-list">' + d.sets.map(function (x, k) {
            var r = savedRun(x), m = x.questions.filter(function (q) { return q.type === 'mcq'; }).length, n = x.questions.length;
            var what = m === n ? countAr(n, 'سؤال اختياري واحد', 'سؤالان اختياريان', 'أسئلة اختيارية', 'سؤالًا اختياريًا') : m + ' اختياري و' + (n - m) + ' صح وخطأ';
            var state = !r ? '' : r.done ? ' · آخر نتيجة: ' + x.questions.filter(function (q) { return rightIn(q, r); }).length + ' من ' + n : ' · أجبت عن ' + Object.keys(r.picks).length + ' من ' + n;
            return '<a class="ch-row" href="' + home + '&v=' + x.v + '"><span class="tile">' + (k + 1) + '</span><span class="ch-row__b"><b>' + (one ? NAMES[x.v].split(': ')[1] : NAMES[x.v]) + '</b><span class="ch-row__s">' + what + state + '</span></span>' + icon(ICO.go) + '</a>';
          }).join('') + '</div></section>' + pdfs() + '<section><h2>قبل أن تبدأ</h2><ul class="sim-facts"><li>' + (one ? 'الأسئلة جديدة' : 'الأسئلة جديدة ومختلفة بين النسخ') + '، وليست أسئلة الاختبار نفسها.</li><li>الإجابات والشرح تظهر بعد التسليم، وتقدّمك محفوظ لو خرجت.</li></ul></section></div>';
          return;
        }
        var byId = {}, all = set.questions, run = savedRun(set), onlyWrong = true, asking = false;
        all.forEach(function (q) { byId[q.id] = q; });

        function shuffle(a) { for (var k = a.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), t = a[k]; a[k] = a[r]; a[r] = t; } return a; }
        function ids(type) { return shuffle(all.filter(function (q) { return q.type === type; }).map(function (q) { return q.id; })); }
        function begin() { run = { order: ids('mcq').concat(ids('tf')), picks: {}, i: 0, t: 0, done: false }; keep(); show(); }
        function keep() { saved[c.code + '/' + set.v] = run; store.save(); }
        function clock(s) { return Math.floor(s / 60) + ':' + pad(s % 60); }
        function correct(q) { return q.type === 'tf' ? (q.answer ? 0 : 1) : q.answer; }
        function right(id) { return rightIn(byId[id], run); }
        function left() { return run.order.filter(function (id) { return run.picks[id] == null; }); }
        function show() { host.innerHTML = run.done ? result() : question(); }
        function top() { host.scrollIntoView({ block: 'start', behavior: 'smooth' }); }

        function options(q, after) {
          var pick = run.picks[q.id], ok = correct(q), list = q.type === 'tf' ? ['True', 'False'] : q.choices_html;
          return '<div class="hs-opts">' + list.map(function (t, k) {
            var cls = 'hs-opt q-btn', verdict = '';
            if (after && k === ok) { cls += ' hs-opt--correct'; verdict = '<span class="hs-opt__verdict" lang="ar">' + (k === pick ? 'إجابتك صحيحة' : 'الصحيحة') + '</span>'; }
            else if (after && k === pick) { cls += ' hs-opt--wrong'; verdict = '<span class="hs-opt__verdict" lang="ar">إجابتك</span>'; }
            var inner = '<span class="hs-opt__key">' + (q.type === 'tf' ? 'TF'[k] : 'ABCD'[k]) + '</span><span class="rich">' + t + '</span>' + verdict;
            return after ? '<div class="' + cls + '">' + inner + '</div>' : '<button type="button" class="' + cls + '" data-k="' + k + '" aria-pressed="' + (k === pick) + '">' + inner + '</button>';
          }).join('') + '</div>';
        }
        function question() {
          var q = byId[run.order[run.i]], n = run.order.length, gone = left().length, last = run.i === n - 1;
          return '<div class="quiz"><div class="hs-progress quiz__bar"><span style="width:' + ((n - gone) / n * 100) + '%"></span></div>' +
            '<div class="hs-q__meta"><b>سؤال ' + (run.i + 1) + ' من ' + n + '</b><span class="small muted">' + (q.type === 'tf' ? 'صح وخطأ' : 'اختياري') + '</span><span class="small muted sim-clock" id="sim-clock" aria-label="الوقت المنقضي">' + clock(run.t) + '</span></div>' +
            '<div dir="ltr"><div class="hs-q__stem hs-en rich">' + q.q_plain_html + '</div>' + (q.fig_html || '') + options(q) + '</div>' +
            '<div class="quiz__nav"><button type="button" class="hs-btn hs-btn--secondary" data-go="' + (run.i - 1) + '"' + (run.i ? '' : ' disabled') + '>السابق</button>' +
            (last ? '<button type="button" class="hs-btn hs-btn--primary" data-act="ask">تسليم الاختبار</button>' : '<button type="button" class="hs-btn hs-btn--primary" data-go="' + (run.i + 1) + '">السؤال التالي</button>') + '</div>' +
            (asking ? '<div class="sim-ask" role="alert"><b>' + (gone ? 'باقي ' + countAr(gone, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا') + ' بلا إجابة.' : 'أجبت عن كل الأسئلة.') + '</b><div class="row"><button type="button" class="hs-btn hs-btn--primary" data-act="submit">تأكيد التسليم</button>' +
              (gone ? '<button type="button" class="hs-btn hs-btn--secondary" data-act="gap">العودة إلى أول سؤال بلا إجابة</button>' : '<button type="button" class="hs-btn hs-btn--secondary" data-act="cancel">متابعة المراجعة</button>') + '</div></div>' : '') +
            '<details class="sim-map"' + (run.map ? ' open' : '') + '><summary>كل الأسئلة (أجبت عن ' + (n - gone) + ')</summary><div class="sim-map__g">' + run.order.map(function (id, k) {
              return '<button type="button" data-go="' + k + '" class="' + (run.picks[id] != null ? 'is-done' : '') + '"' + (k === run.i ? ' aria-current="true"' : '') + ' aria-label="السؤال ' + (k + 1) + (run.picks[id] != null ? '، أجبت عنه' : '، بلا إجابة') + '">' + (k + 1) + '</button>';
            }).join('') + '</div>' + (last ? '' : '<button type="button" class="hs-btn hs-btn--secondary" data-act="ask">تسليم الاختبار الآن</button>') + '</details></div>';
        }
        function href(ch, s) { return 'chapter.html?c=' + c.code + '&ch=' + ch + '#slides-' + s + '-1'; }
        function result() {
          var n = run.order.length, good = run.order.filter(right).length, miss = {};
          function part(type) { var L = run.order.filter(function (id) { return byId[id].type === type; }); return L.filter(right).length + ' من ' + L.length; }
          run.order.forEach(function (id) { if (!right(id)) { var ch = byId[id].chapter; miss[ch] = (miss[ch] || 0) + 1; } });
          var weak = Object.keys(miss).sort(function (a, b) { return miss[b] - miss[a] || a - b; });
          var list = run.order.map(function (id, k) { return [byId[id], k + 1]; }).filter(function (x) { return !onlyWrong || !right(x[0].id); });
          return '<div class="stack" style="gap:28px"><section class="sim-score"><p class="sim-score__n"><b>' + good + '</b> من ' + n + '</p><p>' + (all.some(function (q) { return q.type === 'tf'; }) ? 'الاختياري: ' + part('mcq') + ' · صح وخطأ: ' + part('tf') + ' · ' : '') + 'الوقت: <span class="sim-clock">' + clock(run.t) + '</span></p>' +
            '<div class="row"><button type="button" class="hs-btn hs-btn--primary" data-act="begin">إعادة الاختبار</button><a class="hs-btn hs-btn--secondary" href="' + home + '">' + (!one ? 'النسخ الأخرى' : anyPdf ? 'ملفات PDF' : 'صفحة المحاكي') + '</a></div></section>' +
            (weak.length ? '<section><h2>راجع هذه الشباتر</h2><div class="ch-list">' + weak.map(function (ch) {
              var t = (c.chapters.filter(function (x) { return x.n === +ch; })[0] || {}).title_en || '';
              return '<a class="ch-row" href="chapter.html?c=' + c.code + '&ch=' + ch + '"><span class="tile">' + ch + '</span><span class="ch-row__b"><span class="ch-row__t ltr">' + esc(t) + '</span><span class="ch-row__s">' + countAr(miss[ch], 'خطأ واحد', 'خطآن', 'أخطاء', 'خطأً') + '</span></span>' + icon(ICO.go) + '</a>';
            }).join('') + '</div></section>' : '') +
            '<section><div class="row" style="justify-content:space-between"><h2>الأسئلة وشرحها</h2>' + (good < n ? '<div class="seg" role="group" aria-label="عرض الأسئلة"><button type="button" data-act="wrong" aria-pressed="' + onlyWrong + '">الأخطاء (' + (n - good) + ')</button><button type="button" data-act="all" aria-pressed="' + !onlyWrong + '">الكل (' + n + ')</button></div>' : '') + '</div>' +
            list.map(function (x) {
              var q = x[0], refs = q.slides.map(function (s) { return [q.chapter, s]; }).concat(q.more || []);
              return '<article class="quiz sim-item"><div class="hs-q__meta"><b>سؤال ' + x[1] + '</b><span class="small muted">' + (run.picks[q.id] == null ? 'بلا إجابة' : right(q.id) ? 'إجابة صحيحة' : 'إجابة خاطئة') + '</span></div>' +
                '<div dir="ltr"><div class="hs-q__stem hs-en rich">' + q.q_html + '</div>' + (q.fig_html || '') + options(q, true) +
                '<div class="hs-q__explain"><p class="hs-q__why">السبب</p><div class="hs-en rich">' + q.explain_en_html + '</div><details class="hs-drawer"><summary>بالعربية</summary><div class="hs-drawer__body hs-ar rich">' + isoBidi(q.explain_ar_html) + '</div></details>' +
                '<p class="small muted q-ref" style="margin:8px 0 0;direction:rtl;text-align:right">مرجعه في السلايدات: ' + refs.map(function (r) { return '<a href="' + href(r[0], r[1]) + '" target="_blank" rel="noopener">الشابتر ' + r[0] + ' · السلايد ' + r[1] + '</a>'; }).join('، ') + '</p></div></div></article>';
            }).join('') + '</section></div>';
        }

        host.addEventListener('toggle', function (e) { if (e.target.classList.contains('sim-map')) run.map = e.target.open; }, true);
        host.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b || b.disabled) return;
          var act = b.dataset.act, y = window.scrollY;
          if (b.dataset.k != null) { run.picks[run.order[run.i]] = +b.dataset.k; asking = false; keep(); show(); $('[data-k="' + b.dataset.k + '"]', host).focus({ preventScroll: true }); window.scrollTo(0, y); return; }
          if (b.dataset.go != null) { run.i = +b.dataset.go; asking = false; keep(); show(); top(); return; }
          if (act === 'begin') { onlyWrong = true; asking = false; begin(); top(); }
          else if (act === 'ask') { asking = true; show(); $('.sim-ask', host).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
          else if (act === 'cancel') { asking = false; show(); }
          else if (act === 'gap') { run.i = run.order.indexOf(left()[0]); asking = false; keep(); show(); top(); }
          else if (act === 'submit') { run.done = true; run.map = false; asking = false; onlyWrong = run.order.some(function (id) { return !right(id); }); keep(); show(); top(); }
          else if (act === 'wrong' || act === 'all') { onlyWrong = act === 'wrong'; show(); window.scrollTo(0, y); }
        });
        // Time counts only while the exam is on screen; saved every 5 seconds.
        setInterval(function () {
          if (run.done || document.hidden) return;
          run.t++; var k = $('#sim-clock'); if (k) k.textContent = clock(run.t);
          if (run.t % 5 === 0) keep();
        }, 1000);
        if (!run) begin();
        else { if (run.done) onlyWrong = run.order.some(function (id) { return !right(id); }); show(); }
      });
    }).catch(fail(root));
  }

  // Long lists (bank, glossary) show 50 rows at a time with a «عرض المزيد» button, so the page opens fast and its end is reachable.
  function pagedList(host, list, row) {
    var STEP = 50, n = 0;
    host.innerHTML = '<div></div><div class="more-row" hidden><button type="button" class="hs-btn hs-btn--secondary"></button></div>';
    var box = host.firstChild, bar = host.lastChild, btn = bar.firstChild;
    function add() {
      box.insertAdjacentHTML('beforeend', list.slice(n, n + STEP).map(row).join(''));
      n = Math.min(list.length, n + STEP);
      bar.hidden = n >= list.length;
      btn.textContent = 'عرض المزيد (باقي ' + (list.length - n) + ')';
    }
    btn.onclick = add; add();
  }
  function pageBank(root) {
    if (/^q-/.test(qs('set') || '')) { pageSet(root, qs('set').slice(2)); return; }
    if (qs('set') === 'sim') { pageSim(root); return; }
    if (qs('set') === 'files') { pageFiles(root); return; }
    if (qs('set') === 'sheets') { pageSheets(root, 'extra'); return; }
    if (qs('set') === 'summaries') { pageSheets(root, 'summary'); return; }
    Promise.all([courses(), allQuestions()]).then(function (r) {
      var cs = r[0], all = r[1];
      var st = { course: qs('c') || 'all', chapter: 'all', source: 'all', state: qs('review') ? 'due' : 'all' };
      root.innerHTML = '<section class="row" style="justify-content:space-between;align-items:flex-end;gap:16px"><div><h1>بنك الأسئلة</h1><p class="muted" style="margin:0">أسئلة الكويزات والميد، والأسئلة الإضافية التي أعدّتها الدفعة، لجميع المواد في مكان واحد.</p></div>' +
        '<div class="row"><a class="hs-btn hs-btn--secondary" id="b-pdf" href="#" aria-disabled="true">تحميل أسئلة الشابتر PDF</a><button type="button" class="hs-btn hs-btn--primary" id="b-run">حل الأسئلة المختارة</button></div></section>' +
        '<section class="hs-card b-filters" aria-label="فلترة الأسئلة"><label class="field">المادة<select id="b-courses"></select></label>' +
        '<label class="field">الشابتر<select id="b-ch"></select></label>' +
        '<details class="b-more"' + (st.state !== 'all' ? ' open' : '') + '><summary>فلترة أكثر</summary><div class="b-filters__in"><label class="field">المصدر<select id="b-src"><option value="all">الكل</option>' + Object.keys(SOURCES).map(function (k) { return '<option value="' + k + '">' + SOURCES[k] + '</option>'; }).join('') + '</select></label>' +
        '<label class="field">الحالة<select id="b-state"><option value="all">الكل</option><option value="due">للمراجعة اليوم</option><option value="wrong">أخطأتُ فيها</option><option value="new">لم أحلّها</option></select></label></div></details></section>' +
        '<div id="b-run-host"></div><section class="hs-card" style="padding:8px 24px" id="b-list-wrap" aria-label="الأسئلة"><p class="small muted" style="margin:12px 0 4px" id="b-count"></p><div id="b-list"></div></section>';
      var codes = ['all'].concat(cs.map(function (c) { return c.code; }));
      function filtered() {
        var out = all.filter(function (q) {
          if (st.course !== 'all' && q.course !== st.course) return false;
          if (st.chapter !== 'all' && q.chapter !== +st.chapter) return false;
          if (st.source !== 'all' && srcKey(q.source) !== st.source && !(srcKey(q.source) !== 'extra' && q.also && srcKey(q.also) === st.source)) return false;
          var a = store.answer(q.id);
          if (st.state === 'due' && !store.due(q.id)) return false;
          if (st.state === 'wrong' && !(a && a.last === 'wrong')) return false;
          if (st.state === 'new' && a) return false;
          return true;
        });
        return cs.reduce(function (L, c) { return L.concat(examFirst(out.filter(function (q) { return q.course === c.code; }))); }, []); // course by course, midterm and quizzes first
      }
      function paint() {
        $('#b-courses').innerHTML = codes.map(function (c) { return '<option value="' + c + '">' + (c === 'all' ? 'كل المواد' : cname(c)) + '</option>'; }).join(''); $('#b-courses').value = st.course;
        var course = cs.filter(function (c) { return c.code === st.course; })[0];
        $('#b-ch').innerHTML = '<option value="all">كل الشباتر</option>' + (course ? course.chapters.map(function (ch) { return '<option value="' + ch.n + '">' + (ch.review ? '' : ch.n + '. ') + esc(ch.title_en) + '</option>'; }).join('') : '');
        $('#b-ch').value = st.chapter; $('#b-ch').disabled = !course;
        $('#b-src').value = st.source; $('#b-state').value = st.state;
        var ch = course && course.chapters.filter(function (x) { return x.n === +st.chapter; })[0];
        var pdf = $('#b-pdf');
        if (ch && ch.files.questions) { pdf.href = chapterPath(course.code, ch.n) + encodeURIComponent(ch.files.questions); pdf.removeAttribute('aria-disabled'); pdf.style.display = ''; pdf.setAttribute('download', ''); }
        else { pdf.href = '#'; pdf.setAttribute('aria-disabled', 'true'); pdf.style.display = 'none'; pdf.removeAttribute('download'); }
        var list = filtered();
        $('#b-count').textContent = list.length ? countAr(list.length, 'سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا') : 'لا توجد أسئلة بهذه الفلترة.';
        var colors = { wrong: 'var(--warning)', right: 'var(--example)' };
        pagedList($('#b-list'), list, function (q) {
          var a = store.answer(q.id), stt = a ? a.last : 'new';
          return '<div class="q-list-row" data-course="' + q.course + '"><span class="code">' + (st.course === 'all' ? cname(q.course) : chLabel(q.course, q.chapter)) + '</span><div class="stem hs-en rich" dir="ltr">' + (q.q_plain_html || esc(q.q)) + '</div><span class="row q-src" style="gap:6px">' + srcBadge(q) + '</span>' +
            '<span class="state" style="color:' + (colors[stt] || 'var(--ink-muted)') + '">' + (stt === 'wrong' ? 'أخطأتُ فيها' : stt === 'right' ? 'أصبتُ فيها' : '') + '</span></div>';
        });
      }
      $('#b-courses').onchange = function (e) { st.course = e.target.value; st.chapter = 'all'; paint(); };
      $('#b-ch').onchange = function (e) { st.chapter = e.target.value; paint(); };
      $('#b-src').onchange = function (e) { st.source = e.target.value; paint(); };
      $('#b-state').onchange = function (e) { st.state = e.target.value; paint(); };
      $('#b-pdf').addEventListener('click', function (e) { if (this.getAttribute('aria-disabled')) e.preventDefault(); });
      $('#b-run').onclick = function () {
        var list = filtered(); if (!list.length) return;
        $('#b-list-wrap').hidden = true;
        questionRunner($('#b-run-host'), list, { bank: true, pool: all, onDone: function () { $('#b-run-host').innerHTML = ''; $('#b-list-wrap').hidden = false; paint(); } });
        $('#b-run-host').scrollIntoView({ block: 'start' });
      };
      paint();
      if (qs('review') && filtered().length) $('#b-run').click();
    }).catch(fail(root));
  }

  // ---------- page: planner ----------
  function pagePlanner(root) {
    courses().then(function (cs) {
      var P = store.data.planner; P.hours = P.hours || 3; P.done = P.done || {};
      if (P.split !== 'hours') P.split = 'ch';
      P.cpd = Math.min(6, Math.max(1, Math.round(P.cpd) || 2));
      if (['final', 'seq', 'par'].indexOf(P.order) === -1) P.order = 'final';
      if (!Array.isArray(P.rest)) P.rest = { fri: [5], frisat: [5, 6] }[P.rest] || [];
      var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      var ORDER = {
        final: ['حسب أقرب موعد', 'تبدأ بما يدخل في أقرب كويز أو اختبار، وما ليس له موعد يأتي بعده.'],
        seq: ['مادة مادة', 'تخلّص المادة كاملة ثم تبدأ بالتي بعدها. اسحب المادة لتغيير ترتيبها.'],
        par: ['بالتوازي', 'كل يوم فيه أكثر من مادة، والأقرب موعدها تأخذ نصيبًا أكبر.']
      };
      var t0 = today(), NOEXAM = '9999-12-31';
      var live = cs.filter(function (c) { return c.chapters.length && !(c.exam && c.exam <= t0); }); // finished courses have nothing left to plan
      // What each chapter is due for: the first coming exam that covers it ("chapters" of the exam; without them it covers all).
      function dueOf(c, n) { var x = c.exams.filter(function (x) { return x.date > t0 && (!x.chapters || x.chapters.indexOf(n) !== -1); })[0]; return x ? x.date : NOEXAM; }
      function firstOf(c) { var x = c.exams.filter(function (x) { return x.date > t0; })[0]; return x ? x.date : NOEXAM; }
      var byExam = live.slice().sort(function (a, b) { var x = firstOf(a), y = firstOf(b); return x < y ? -1 : x > y ? 1 : 0; }).map(function (c) { return c.code; });
      // Saved custom order: drop finished courses, add new ones at the end.
      P.seq = (Array.isArray(P.seq) ? P.seq : []).filter(function (k) { return byExam.indexOf(k) !== -1; });
      byExam.forEach(function (k) { if (P.seq.indexOf(k) === -1) P.seq.push(k); });
      // Courses left out of the plan (new courses join by default).
      P.skip = (Array.isArray(P.skip) ? P.skip : []).filter(function (k) { return byExam.indexOf(k) !== -1; });
      if (P.skip.length >= byExam.length) P.skip = [];
      var isIn = function (k) { return P.skip.indexOf(k) === -1; };
      function hoursAr(h) { var w = Math.floor(h), half = h - w >= 0.5;
        if (w === 0) return 'نصف ساعة';
        var base = w === 1 ? 'ساعة' : w === 2 ? 'ساعتان' : countAr(w, '', '', 'ساعات', 'ساعة');
        return half ? base + ' ونصف' : (w === 1 ? 'ساعة واحدة' : base); }
      function chAr(n) { return countAr(n, 'شابتر واحد', 'شابتران', 'شباتر', 'شابتر'); }
      root.innerHTML = '<section><h1>مخطط المذاكرة</h1><p class="muted" style="margin:0">خطة يومية من أول الترم إلى آخره. تبدأ بالشباتر التي تحتاج إلى مذاكرة، وتنهي ما يدخل في كل كويز أو اختبار قبل موعده.</p></section>' +
        '<div class="split"><aside class="hs-card side no-print" aria-labelledby="setup"><h2 id="setup" style="font-size:18px">إعداد الخطة</h2>' +
        '<div class="field"><span id="pl-cl">المواد</span><details class="multi" id="pl-cd"><summary aria-labelledby="pl-cl" id="pl-cs"></summary><div id="pl-c" class="multi-list">' + byExam.map(function (k) { return '<label><input type="checkbox" value="' + esc(k) + '">' + esc(cname(k)) + '</label>'; }).join('') + '</div></details><p id="pl-cn" class="small" style="margin:6px 0 0;color:var(--must-know)" hidden>لازم تبقى مادة واحدة على الأقل.</p></div>' +
        '<div class="field"><span id="pl-sl">طريقة التقسيم</span><div class="seg pl-seg" role="group" aria-labelledby="pl-sl"><button type="button" data-split="ch">بعدد الشباتر</button><button type="button" data-split="hours">بالساعات</button></div></div>' +
        '<div class="field"><span id="pl-hl"></span><div class="stepper" role="group" aria-labelledby="pl-hl"><button type="button" id="pl-hm">−</button><label class="step-val"><input id="pl-h" type="text" inputmode="decimal" dir="ltr" aria-labelledby="pl-hl"><span id="pl-hu"></span></label><button type="button" id="pl-hp">+</button></div><span class="small muted" id="pl-hn"></span></div>' +
        '<div class="field"><span id="pl-ol">ترتيب المواد</span><select id="pl-order" class="pl-select" aria-labelledby="pl-ol">' + Object.keys(ORDER).map(function (k) { return '<option value="' + k + '">' + ORDER[k][0] + '</option>'; }).join('') + '</select><span class="small muted" id="pl-on"></span><ol id="pl-seq" class="pl-seq" aria-labelledby="pl-ol" hidden></ol></div>' +
        '<div class="field"><span id="pl-rl">أيام الراحة</span><details class="multi" id="pl-rd"><summary aria-labelledby="pl-rl" id="pl-rs"></summary><div id="pl-r" class="multi-list">' + DAYS.map(function (d, i) { return '<label><input type="checkbox" value="' + i + '">' + d + '</label>'; }).join('') + '</div></details><p id="pl-rn" class="small" style="margin:6px 0 0;color:var(--must-know)" hidden>لازم يبقى يوم واحد على الأقل للمذاكرة.</p></div>' +
        '<button type="button" class="hs-btn hs-btn--primary" id="pl-make" style="align-self:flex-start">إنشاء الخطة</button><p class="small muted" id="pl-live" style="margin:0" hidden>الخطة تتحدّث مباشرة مع أي تغيير في الإعداد.</p></aside>' +
        '<section class="main stack" aria-labelledby="week"><div class="row" style="justify-content:space-between;gap:8px"><h2 id="week">الأيام القادمة</h2><div class="row no-print" style="gap:8px"><button type="button" class="hs-btn hs-btn--secondary" id="pl-cal" style="padding:8px 12px;font-size:14px">أضف للتقويم</button><button type="button" class="hs-btn hs-btn--secondary" id="pl-print" style="padding:8px 12px;font-size:14px">تحميل الخطة PDF</button></div></div>' +
        '<p class="small muted no-print" id="pl-sum" style="margin:0" hidden></p><div class="pl-short no-print" id="pl-short" hidden></div>' +
        '<div class="hs-card pl-cal no-print" id="pl-calhelp" hidden><p style="margin:0;font-weight:600">تم تنزيل ملف الخطة. لإضافتها إلى تقويمك:</p><ul>' +
        '<li><b>قوقل كالندر:</b> افتح <a href="https://calendar.google.com/calendar/r/settings/export" target="_blank" rel="noopener">صفحة الاستيراد</a>، اختر الملف ثم «استيراد». من الجوال افتحها بوضع «إصدار سطح المكتب» في المتصفح.</li>' +
        '<li><b>آيفون وأوتلوك:</b> افتح الملف وتنضاف الأيام مباشرة.</li></ul>' +
        '<p class="small muted" style="margin:0">كل يوم يظهر حدثًا واحدًا طوال اليوم، فتبان الخطة مرتبة في عرض الشهر. لو غيّرت الخطة لاحقًا، احذف الأحداث القديمة واستورد الملف الجديد.</p>' +
        '<button type="button" class="hs-btn hs-btn--secondary" id="pl-calx" style="align-self:flex-start;padding:6px 14px;font-size:14px">تم</button></div>' +
        '<div id="pl-days" class="stack"></div></section></div><div id="pl-sheet" class="print-sheet" dir="rtl"></div>';
      function showH() {
        var ch = P.split === 'ch', v = ch ? P.cpd : P.hours;
        $('#pl-hl').textContent = ch ? 'عدد الشباتر في اليوم' : 'ساعات المذاكرة في اليوم';
        $('#pl-hu').textContent = ch ? 'شابتر' : 'ساعة';
        $('#pl-hn').textContent = ch ? 'من شابتر واحد إلى 6 شباتر' : 'من نصف ساعة إلى 12 ساعة';
        $('#pl-hm').setAttribute('aria-label', ch ? 'أنقص شابترًا' : 'أنقص نصف ساعة');
        $('#pl-hp').setAttribute('aria-label', ch ? 'زد شابترًا' : 'زد نصف ساعة');
        $('#pl-h').value = v % 1 ? v.toFixed(1) : String(v);
        $('#pl-hm').disabled = ch ? v <= 1 : v <= 0.5; $('#pl-hp').disabled = ch ? v >= 6 : v >= 12;
        Array.prototype.slice.call(document.querySelectorAll('[data-split]')).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.split === P.split)); });
      }
      function showO(focusK) {
        $('#pl-order').value = P.order;
        $('#pl-on').textContent = ORDER[P.order][1];
        var list = $('#pl-seq'), vis = P.seq.filter(isIn); list.hidden = P.order !== 'seq' || vis.length < 2;
        list.innerHTML = vis.map(function (k, i) {
          return '<li tabindex="0" data-k="' + esc(k) + '" aria-label="' + esc(cname(k)) + '، رقم ' + (i + 1) + '. استخدم الأسهم للتحريك"><span class="n">' + (i + 1) + '</span><span class="t">' + esc(cname(k)) + '</span><span class="h" aria-hidden="true">⋮⋮</span></li>';
        }).join('');
        if (focusK) { var f = list.querySelector('[data-k="' + focusK + '"]'); if (f) f.focus(); }
      }
      function showC() {
        var on = byExam.filter(isIn);
        $('#pl-cs').textContent = on.length === byExam.length ? 'كل المواد' : on.length <= 2 ? on.map(cname).join('، ') : countAr(on.length, 'مادة واحدة', 'مادتان', 'مواد', 'مادة');
        Array.prototype.slice.call(document.querySelectorAll('#pl-c input')).forEach(function (cb) { cb.checked = isIn(cb.value); });
      }
      function showR() { $('#pl-rs').textContent = P.rest.length ? P.rest.slice().sort().map(function (i) { return DAYS[i]; }).join('، ') : 'لا يوجد'; }
      showH(); showO(); showR(); showC();
      Array.prototype.slice.call(document.querySelectorAll('#pl-r input')).forEach(function (cb) { cb.checked = P.rest.indexOf(+cb.value) !== -1; });
      var KIND = { 'شرح': 'background:var(--brand-soft);color:var(--brand)', 'أسئلة': 'background:var(--must-know-soft);color:var(--must-know)', 'مراجعة': 'background:var(--example-soft);color:var(--example)' };
      var EXAM = {};
      live.forEach(function (c) { c.exams.forEach(function (x) { (EXAM[x.date] = EXAM[x.date] || []).push({ c: c.code, t: x.title }); }); }); // date -> what is on that day
      var rest = function () { return P.rest.length >= 7 ? [] : P.rest; };
      var isRest = function (iso) { return rest().indexOf(new Date(iso + 'T12:00:00').getDay()) !== -1; };
      var studyDays = function (from, to) { var k = 0; for (var x = from; x < to; x = addDays(x, 1)) if (!isRest(x)) k++; return k; };
      function make() {
        var st = { 'new': 0, studying: 1, mastered: 2 }, items = [], ch = P.split === 'ch';
        live.filter(function (c) { return isIn(c.code); }).forEach(function (c) {
          c.chapters.forEach(function (chp) { items.push({ c: c.code, n: chp.n, t: chp.title_en, s: store.status(chKey(c.code, chp.n)), e: dueOf(c, chp.n) }); });
        });
        // Inside each course: chapters not started first, then those being studied, then a review of the mastered ones.
        var byStatus = function (a, b) { return st[a.s] - st[b.s]; };
        if (P.order === 'seq') items.sort(function (a, b) { return P.seq.indexOf(a.c) - P.seq.indexOf(b.c) || (a.e < b.e ? -1 : a.e > b.e ? 1 : byStatus(a, b)); });
        else items.sort(function (a, b) { return a.e < b.e ? -1 : a.e > b.e ? 1 : a.c < b.c ? -1 : a.c > b.c ? 1 : byStatus(a, b); });
        // A unit is what one "slot" of the day holds: a whole chapter (split by chapters) or one task (split by hours).
        var units = items.map(function (it) {
          var mk = function (k) { return { c: it.c, n: it.n, t: it.t, k: k }; };
          return { e: it.e, c: it.c, tasks: it.s === 'new' ? [mk('شرح'), mk('أسئلة')] : it.s === 'studying' ? [mk('أسئلة')] : [mk('مراجعة')] };
        });
        if (!ch) units = [].concat.apply([], units.map(function (u) { return u.tasks.map(function (t) { return { e: u.e, c: u.c, tasks: [t] }; }); }));
        if (P.order === 'par') {
          // Spread what each exam covers evenly over the days before it (after the course's previous exam), then interleave the courses by that pace.
          var count = {}, seen = {}, room = {}, from = {}, end = {};
          units.forEach(function (u) { var g = u.c + u.e; count[g] = (count[g] || 0) + 1; });
          units.forEach(function (u) {
            var g = u.c + u.e;
            if (!(g in room)) { from[g] = end[u.c] || 0; end[u.c] = Math.max(from[g] + 1, u.e === NOEXAM ? from[g] + 7 * count[g] : studyDays(t0, u.e)); room[g] = end[u.c] - from[g]; }
            seen[g] = (seen[g] || 0) + 1; u.key = from[g] + seen[g] / count[g] * room[g];
          });
          units.sort(function (a, b) { return a.key - b.key || (a.e < b.e ? -1 : a.e > b.e ? 1 : 0); });
        }
        var per = ch ? P.cpd : Math.max(1, Math.round(P.hours / 1.5));
        var exams = Object.keys(EXAM).filter(function (x) { return x > t0 && EXAM[x].some(function (y) { return isIn(y.c); }); }).sort();
        // Never more than the chosen load a day. What cannot fit before its exam is listed instead of overloading the days.
        function sched(queue, per) {
          var days = [], d = t0, pulled = false, left = [];
          while (queue.length) {
            queue = queue.filter(function (u) { if (u.e <= d) { left.push(u); return false; } return true; });
            if (!queue.length) break;
            if (!isRest(d)) {
              // First what a close exam needs, then the next units in the chosen order.
              var pick = [];
              exams.forEach(function (x) {
                var mine = queue.filter(function (u) { return u.e <= x; }), must = mine.length - (studyDays(d, x) - 1) * per;
                var have = pick.filter(function (u) { return u.e <= x; }).length;
                mine.forEach(function (u) { if (have < must && pick.length < per && pick.indexOf(u) === -1) { pick.push(u); have++; } });
              });
              queue.forEach(function (u) { if (pick.length < per && pick.indexOf(u) === -1) pick.push(u); });
              if (pick.some(function (u) { return queue.indexOf(u) >= per; })) pulled = true;
              pick.sort(function (a, b) { return queue.indexOf(a) - queue.indexOf(b); });
              queue = queue.filter(function (u) { return pick.indexOf(u) === -1; });
              days.push({ date: d, tasks: [].concat.apply([], pick.map(function (u) { return u.tasks; })) });
            }
            d = addDays(d, 1);
          }
          return { days: days, pulled: pulled, left: left };
        }
        var res = sched(units.slice(), per), days = res.days, short = null;
        if (res.left.length) {
          // How much is left out per course, and the smallest daily load that fits everything.
          var by = {}, seenCh = {};
          res.left.forEach(function (u) { u.tasks.forEach(function (t) { var k = t.c + '/' + t.n; if (!seenCh[k]) { seenCh[k] = 1; by[t.c] = (by[t.c] || 0) + 1; } }); });
          var need = 0;
          for (var q = per + 1; q <= (ch ? 6 : 8); q++) if (!sched(units.slice(), q).left.length) { need = q; break; }
          short = { by: by, need: need ? (ch ? need : need * 1.5) : 0 };
        }
        var dayOf = function (iso) { var x = days.filter(function (y) { return y.date === iso; })[0]; if (!x) { x = { date: iso, tasks: [] }; days.push(x); } return x; };
        exams.forEach(function (ex) {
          dayOf(ex);
          // A quick review on the last study day before each exam.
          var r = addDays(ex, -1);
          while (r >= t0 && isRest(r)) r = addDays(r, -1);
          if (r < t0) return;
          var day = dayOf(r);
          EXAM[ex].forEach(function (y) { if (isIn(y.c)) day.tasks.push({ c: y.c, n: 0, t: 'Review', x: y.t, k: 'مراجعة' }); });
        });
        days.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        P.plan = days; // ticks are kept by task, so they survive a rebuilt plan
        P.meta = { split: P.split, v: ch ? P.cpd : P.hours, order: P.order, skip: P.skip.slice(), short: short, pulled: res.pulled && P.order === 'seq' };
        store.save(); paint();
      }
      function exOn(iso) { var sk = meta().skip || []; return (EXAM[iso] || []).filter(function (y) { return sk.indexOf(y.c) === -1; }); }
      function exTxt(iso) { return exOn(iso).map(function (y) { return esc(y.t + ' ' + cname(y.c)); }).join(' و'); }
      function taskId(t) { return t.c + '/' + (t.x ? '0-' + t.x : t.n) + '/' + t.k; }
      function revTxt(t) { return 'مراجعة قبل ' + (t.x || 'الاختبار'); }
      // Once a plan exists, every settings change rebuilds it right away.
      function regen() { if (P.plan && P.plan.length) make(); }
      function meta() { return P.meta || { split: 'hours', v: P.hours, order: 'final' }; }
      function loadTxt(m) { return m.split === 'ch' ? chAr(m.v) + ' في اليوم' : hoursAr(m.v) + ' يوميًا'; }
      function dayLoad(day) {
        var m = meta();
        if (m.split === 'ch') { var k = {}; day.tasks.forEach(function (t) { if (t.n) k[t.c + '/' + t.n] = 1; }); var n = Object.keys(k).length; return n ? chAr(n) : ''; }
        var per = Math.max(1, Math.round(m.v / 1.5)); return day.tasks.length ? hoursAr(day.tasks.length > per ? day.tasks.length * 1.5 : m.v) : '';
      }
      function paint() {
        var host = $('#pl-days'), sum = $('#pl-sum');
        $('#pl-make').hidden = !!(P.plan && P.plan.length); $('#pl-live').hidden = !$('#pl-make').hidden; $('#pl-cal').hidden = $('#pl-print').hidden = !$('#pl-make').hidden; $('#pl-short').hidden = true;
        root.querySelector('.split').classList.toggle('has-plan', !!(P.plan && P.plan.length)); // phones: the plan comes first, its settings open from «تعديل»
        if (!P.plan || !P.plan.length) { sum.hidden = true; host.innerHTML = '<div class="hs-card empty">اختر الإعدادات ثم «إنشاء الخطة».</div>'; return; }
        var m = meta();
        sum.hidden = false;
        var nIn = byExam.filter(function (k) { return (m.skip || []).indexOf(k) === -1; }).length;
        sum.innerHTML = esc((nIn < byExam.length ? countAr(nIn, 'مادة واحدة', 'مادتان', 'مواد', 'مادة') + ' · ' : '') + loadTxt(m) + ' · ' + ORDER[m.order][0]) + ' · <button type="button" class="linkish" id="pl-edit">تعديل</button>' +
          (m.pulled ? '<br>قدّمنا بعض الشباتر على ترتيبك حتى تخلص كل مادة قبل موعدها.' : '');
        $('#pl-edit').onclick = function () { root.querySelector('.split').classList.toggle('is-editing'); $('#setup').scrollIntoView({ block: 'center' }); };
        if (m.short) {
          var tot = 0, parts = Object.keys(m.short.by).map(function (k) { tot += m.short.by[k]; return cname(k) + ' (' + m.short.by[k] + ')'; });
          var needTxt = m.split === 'ch' ? chAr(m.short.need) + ' في اليوم' : hoursAr(m.short.need) + ' يوميًا';
          $('#pl-short').innerHTML = '<p style="margin:0"><b>الوقت ما يكفي بهذا الإعداد:</b> ' + chAr(tot) + ' بدون مكان قبل موعدها (' + esc(parts.join('، ')) + ').</p>' +
            (m.short.need ? '<p style="margin:0">تحتاج ' + needTxt + ' على الأقل حتى تخلص كل شي.</p><button type="button" class="hs-btn hs-btn--secondary" id="pl-need" style="align-self:flex-start;padding:6px 14px;font-size:14px">اعتمد ' + needTxt + '</button>'
              : '<p style="margin:0">حتى أعلى إعداد ما يكفي، فجرّب مواد أقل أو أيام راحة أقل.</p>');
          $('#pl-short').hidden = false;
          var nb = $('#pl-need'); if (nb) nb.onclick = function () { if (P.split === 'ch') P.cpd = m.short.need; else P.hours = m.short.need; showH(); store.save(); make(); };
        }
        var fmt = function (iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) { return iso; } };
        host.innerHTML = P.plan.map(function (day, di) {
          var ex = exTxt(day.date), load = dayLoad(day);
          return '<div class="hs-card" style="padding:16px 20px' + (ex ? ';border-color:var(--brand)' : '') + '"><div class="row" style="justify-content:space-between;margin-bottom:8px;gap:8px"><p style="margin:0;font-weight:600">' + fmt(day.date) + '</p>' +
            (ex ? '<span style="font-size:13px;font-weight:600;padding:2px 10px;border-radius:999px;background:var(--brand);color:var(--on-brand)">' + ex + '</span>' : '') +
            (load ? '<p class="small muted" style="margin:0' + (ex ? '' : ';margin-inline-start:auto') + '">' + load + '</p>' : '') + '</div>' +
            day.tasks.map(function (t, ti) {
              var id = esc(taskId(t));
              return '<label data-course="' + t.c + '" class="pl-task' + (P.done[taskId(t)] ? ' is-done' : '') + '"><input type="checkbox" data-id="' + id + '"' + (P.done[taskId(t)] ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--brand)">' +
                '<span class="pl-task__c">' + cname(t.c) + '</span>' + (t.n ? '<a dir="ltr" class="hs-en pl-task__t" href="chapter.html?c=' + t.c + '&ch=' + t.n + (t.k === 'أسئلة' ? '#questions' : '') + '">' + esc(t.t) + '</a>'
                  : '<a class="pl-task__t" style="font-weight:600" href="course.html?c=' + t.c + '">' + esc(revTxt(t)) + '</a>') +
                '<span class="pl-task__k" style="' + KIND[t.k] + '">' + t.k + '</span></label>';
            }).join('') + '</div>';
        }).join('');
        sheet(fmt);
      }
      function sheet(fmt) {
        var LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="34" height="42" rx="7" fill="#c9a6d8"/><rect x="14" y="11" width="34" height="42" rx="7" fill="#8a5a9c"/><rect x="8" y="16" width="36" height="44" rx="7" fill="#5b3768"/><rect x="14" y="27" width="24" height="7" rx="2.5" fill="#f2dc8a"/><rect x="14" y="39" width="24" height="4" rx="2" fill="#fbf9f4"/><rect x="14" y="48" width="16" height="4" rx="2" fill="#fbf9f4"/></svg>';
        var plan = P.plan, first = plan[0].date, last = plan[plan.length - 1].date, m = meta();
        var restTxt = P.rest.length ? P.rest.slice().sort().map(function (i) { return DAYS[i]; }).join('، ') : 'لا يوجد';
        var nTasks = plan.reduce(function (a, d) { return a + d.tasks.length; }, 0), nDays = plan.filter(function (d) { return d.tasks.length; }).length;
        var EN = { 'شرح': 'Explanation', 'أسئلة': 'Questions', 'مراجعة': 'Review' }, CLS = { 'شرح': 'k-a', 'أسئلة': 'k-b', 'مراجعة': 'k-c' };
        var html = '<div class="ps-cover">' + LOGO + '<div class="t"><p class="kind">مخطط المذاكرة · خطة يومية</p><h1>Study Plan</h1></div>' +
          '<div class="meta"><b>' + nDays + '</b>أيام المذاكرة<br>' + countAr(nTasks, 'مهمة واحدة', 'مهمتان', 'مهام', 'مهمة') + '</div></div>' +
          '<div class="ps-how"><p>من ' + fmt(first) + ' إلى ' + fmt(last) + ' · ' + loadTxt(m) + ' · ترتيب المواد: ' + ORDER[m.order][0] + ' · أيام الراحة: ' + restTxt + '</p>' +
          '<p class="ps-legend"><span><i style="background:#5b3768"></i>شرح: اقرأ شرح الشابتر وملخصه</span><span><i style="background:#c46a1b"></i>أسئلة: حلّ أسئلة الشابتر</span><span><i style="background:#4a6626"></i>مراجعة: راجع الملخص والتعاريف</span></p></div>' +
          '<h2>الأيام</h2>';
        plan.forEach(function (day, di) {
          var ex = exTxt(day.date);
          html += '<div class="ps-day"><div class="ps-head"><span class="num">' + (di + 1) + '</span><span class="src">' + fmt(day.date) + '</span>' + (ex ? '<span class="src" style="background:#5b3768;color:#fbf9f4">' + ex + '</span>' : '') + '<span class="hrs">' + dayLoad(day) + '</span></div><ul class="ps-tasks">' +
            day.tasks.map(function (t, ti) {
              return '<li><span class="box' + (P.done[taskId(t)] ? ' on' : '') + '"></span><span class="code">' + cname(t.c) + '</span><span class="en">' + (t.n ? (REVIEW[t.c + '/' + t.n] ? '<b>' + esc(t.t) + '</b>' : '<b>Ch ' + t.n + '</b> · ' + esc(t.t)) : '<b>Review</b> · ' + esc(revTxt(t))) + '</span><span class="kind ' + CLS[t.k] + '">' + t.k + ' <i>' + EN[t.k] + '</i></span></li>';
            }).join('') + '</ul></div>';
        });
        html += '<div class="ps-notice"><p>المحتوى اجتهاد من الطلاب، والمرجع الأول هو السلايدات وشرح الدكتور/ة.</p><p>حصيلة · مخطط المذاكرة</p></div>' +
          '<style>@media print{@page{size:A4;margin:20mm 16mm 22mm;@top-right{content:"حصيلة";font:600 8.5pt "IBM Plex Sans Arabic";color:#5b3768}@top-left{content:"Study Plan";font:400 8.5pt "IBM Plex Sans";color:#566064}@bottom-center{content:"صفحة " counter(page) " من " counter(pages);font:400 8.5pt "IBM Plex Sans Arabic";color:#566064}}@page :first{@top-right{content:none}@top-left{content:none}}}</style>';
        $('#pl-sheet').innerHTML = html;
      }
      // Calendar file (.ics): one all-day event per study day, so the plan reads well in the month view.
      function ics() {
        var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Haseela//Study Plan//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:حصيلة - خطة المذاكرة'];
        var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
        var tx = function (s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); };
        var ev = function (iso, uid, title, desc) {
          L.push('BEGIN:VEVENT', 'UID:' + uid + '@haseela', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + iso.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + addDays(iso, 1).replace(/-/g, ''), 'SUMMARY:' + tx(title), 'TRANSP:TRANSPARENT');
          if (desc) L.push('DESCRIPTION:' + tx(desc));
          L.push('END:VEVENT');
        };
        var link = location.origin + location.pathname;
        P.plan.forEach(function (day) {
          exOn(day.date).forEach(function (y, k) { ev(day.date, 'exam-' + y.c + '-' + day.date + (k || ''), y.t + ' ' + cname(y.c), link); });
          if (!day.tasks.length) return;
          // Short title for the month view, e.g. "MATH ch1, ch2 · مراجعة PHYS"; the details list one line per chapter.
          var g = {}, keys = [], lines = [], at = {};
          day.tasks.forEach(function (t) {
            if (!g[t.c]) { g[t.c] = { ch: [], rev: false }; keys.push(t.c); }
            if (t.n) { var cl = REVIEW[t.c + '/' + t.n] ? 'review' : 'ch' + t.n; if (g[t.c].ch.indexOf(cl) === -1) g[t.c].ch.push(cl); } else g[t.c].rev = true;
            var key = t.c + '/' + (t.x || t.n);
            if (key in at) lines[at[key]].k.push(t.k);
            else { at[key] = lines.length; lines.push({ c: t.c, n: t.n, t: t.t, x: t.x, k: [t.k] }); }
          });
          var title = keys.map(function (k) { var x = g[k]; return x.ch.length ? k + ' ' + x.ch.join(', ') + (x.rev ? ' + مراجعة' : '') : 'مراجعة ' + k; }).join(' · ');
          var desc = lines.map(function (l) { return '• ' + cname(l.c) + ': ' + (l.n ? (REVIEW[l.c + '/' + l.n] ? l.t : 'Ch ' + l.n + ' ' + l.t) : revTxt(l)) + (l.n ? ' (' + l.k.join(' + ') + ')' : ''); }).join('\n') + '\n\n' + link;
          ev(day.date, 'plan-' + day.date, title, desc);
        });
        L.push('END:VCALENDAR');
        // Fold lines longer than 75 bytes, as calendar apps expect.
        var fold = function (s) { var out = '', n = 0; for (var i = 0; i < s.length; i++) { var c = s[i], u = s.charCodeAt(i);
          if (u >= 0xD800 && u <= 0xDBFF) { c = s.slice(i, i + 2); i++; }
          var b = unescape(encodeURIComponent(c)).length; if (n + b > 74) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
        return L.map(fold).join('\r\n') + '\r\n';
      }
      $('#pl-days').addEventListener('change', function (e) { if (e.target.dataset.id) { P.done[e.target.dataset.id] = e.target.checked; store.save(); paint(); } });
      Array.prototype.slice.call(document.querySelectorAll('[data-split]')).forEach(function (b) { b.onclick = function () { P.split = b.dataset.split; showH(); store.save(); regen(); }; });
      $('#pl-order').onchange = function (e) { P.order = e.target.value; showO(); store.save(); regen(); };
      $('#pl-hm').onclick = function () { if (P.split === 'ch') P.cpd = Math.max(1, P.cpd - 1); else P.hours = Math.max(0.5, P.hours - 0.5); showH(); store.save(); regen(); };
      $('#pl-hp').onclick = function () { if (P.split === 'ch') P.cpd = Math.min(6, P.cpd + 1); else P.hours = Math.min(12, P.hours + 0.5); showH(); store.save(); regen(); };
      $('#pl-h').onchange = function (e) { var v = parseFloat(String(e.target.value).replace('٫', '.').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }));
        if (P.split === 'ch') { if (!isFinite(v)) v = P.cpd; P.cpd = Math.min(6, Math.max(1, Math.round(v))); }
        else { if (!isFinite(v)) v = P.hours; P.hours = Math.min(12, Math.max(0.5, Math.round(v * 2) / 2)); }
        showH(); store.save(); regen(); };
      $('#pl-h').onkeydown = function (e) { if (e.key === 'Enter') e.target.blur(); };
      $('#pl-h').onfocus = function (e) { e.target.select(); };
      // Custom order: drag by the handle (mouse or touch), or focus a course and use the arrow keys.
      var seqEl = $('#pl-seq'), drag = null;
      var readSeq = function () { P.seq = Array.prototype.slice.call(seqEl.children).map(function (li) { return li.dataset.k; }).concat(P.seq.filter(function (k) { return !isIn(k); })); store.save(); regen(); };
      seqEl.addEventListener('pointerdown', function (e) {
        var h = e.target.closest('.h'); if (!h) return;
        drag = h.closest('li'); drag.classList.add('dragging'); h.setPointerCapture(e.pointerId); e.preventDefault();
      });
      seqEl.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var over = document.elementFromPoint(e.clientX, e.clientY); over = over && over.closest('#pl-seq li');
        if (!over || over === drag) return;
        var items = Array.prototype.slice.call(seqEl.children);
        seqEl.insertBefore(drag, items.indexOf(over) < items.indexOf(drag) ? over : over.nextSibling);
      });
      var endDrag = function () { if (!drag) return; var k = drag.dataset.k; drag = null; readSeq(); showO(k); };
      seqEl.addEventListener('pointerup', endDrag); seqEl.addEventListener('pointercancel', endDrag);
      seqEl.addEventListener('keydown', function (e) {
        var li = e.target.closest('li'); if (!li || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
        e.preventDefault();
        var vis = P.seq.filter(isIn), i = vis.indexOf(li.dataset.k), j = e.key === 'ArrowUp' ? i - 1 : i + 1;
        if (j < 0 || j >= vis.length) return;
        vis.splice(j, 0, vis.splice(i, 1)[0]); P.seq = vis.concat(P.seq.filter(function (k) { return !isIn(k); })); store.save(); showO(li.dataset.k); regen();
      });
      document.addEventListener('click', function (e) { ['#pl-rd', '#pl-cd'].forEach(function (id) { var d = $(id); if (d && d.open && !d.contains(e.target)) d.open = false; }); });
      $('#pl-r').onchange = function (e) { var sel = Array.prototype.slice.call(document.querySelectorAll('#pl-r input')).filter(function (cb) { return cb.checked; }).map(function (cb) { return +cb.value; });
        if (sel.length >= 7) { e.target.checked = false; $('#pl-rn').hidden = false; return; }
        $('#pl-rn').hidden = true; P.rest = sel; showR(); store.save(); regen(); };
      $('#pl-c').onchange = function (e) { var on = Array.prototype.slice.call(document.querySelectorAll('#pl-c input')).filter(function (cb) { return cb.checked; }).map(function (cb) { return cb.value; });
        if (!on.length) { e.target.checked = true; $('#pl-cn').hidden = false; return; }
        $('#pl-cn').hidden = true; P.skip = byExam.filter(function (k) { return on.indexOf(k) === -1; }); showC(); showO(); store.save(); regen(); };
      $('#pl-make').onclick = make;
      $('#pl-print').onclick = function () { window.print(); };
      $('#pl-cal').onclick = function () {
        if (!P.plan || !P.plan.length) make();
        var url = URL.createObjectURL(new Blob([ics()], { type: 'text/calendar;charset=utf-8' }));
        var a = document.createElement('a'); a.href = url; a.download = 'Haseela-Study-Plan.ics'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        $('#pl-calhelp').hidden = false;
      };
      $('#pl-calx').onclick = function () { $('#pl-calhelp').hidden = true; };
      paint();
    }).catch(fail(root));
  }

  // ---------- page: glossary ----------
  function pageGlossary(root) {
    courses().then(function (cs) {
      var jobs = [];
      cs.forEach(function (c) { c.chapters.forEach(function (ch) {
        if (ch.has.indexOf('glossary') !== -1 && !ch.review) jobs.push(getJSON(chapterPath(c.code, ch.n) + 'glossary.json').then(function (d) { return d.terms.map(function (t) { return Object.assign({ course: c.code, n: ch.n }, t); }); }).catch(function () { return []; }));
      }); });
      return Promise.all(jobs).then(function (l) { return [].concat.apply([], l); });
    }).then(function (terms) {
      terms.sort(function (a, b) { return a.term.localeCompare(b.term, 'en'); });
      root.innerHTML = '<section class="row" style="justify-content:space-between;align-items:flex-end;gap:16px"><div><h1>القاموس</h1><p class="muted" style="margin:0">المصطلحات الصعبة في جميع المواد، مع ترجمتها ومعناها.</p></div>' +
        '<label class="field" style="flex:1 1 260px;max-width:360px">البحث بالإنجليزية أو بالعربية<input type="search" id="g-q" placeholder="مثال: Perceptron أو الانحياز"></label></section>' +
        '<section class="hs-card" aria-label="المصطلحات" style="padding:0;overflow:hidden"><div dir="ltr"><div class="gl-row gl-head"><span>Term</span><span style="font-family:var(--font-arabic);text-align:right">الترجمة</span><span>Meaning</span><span>Course</span></div><div id="g-list"></div></div></section>';
      var norm = function (s) { return String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); };
      function paint() {
        var q = norm($('#g-q').value.trim());
        var list = terms.filter(function (t) { return !q || norm(t.term + ' ' + t.ar + ' ' + t.def_en + ' ' + (t.keywords || []).join(' ')).indexOf(q) !== -1; });
        if (!list.length) { $('#g-list').innerHTML = '<p class="empty">لا توجد نتائج.</p>'; return; }
        pagedList($('#g-list'), list, function (t) {
          return '<div class="gl-row" data-course="' + t.course + '"><span class="hs-en" style="font-weight:600">' + esc(t.term) + '</span><span class="hs-ar">' + esc(t.ar) + '</span>' +
            '<span class="hs-en gl-meaning rich" style="color:var(--ink-muted);font-size:15px">' + (t.def_en_html || esc(t.def_en)) + '</span>' +
            '<a class="gl-src" href="chapter.html?c=' + t.course + '&ch=' + t.n + '#terms">' + cname(t.course) + ' · الشابتر ' + t.n + '</a></div>';
        });
      }
      $('#g-q').oninput = paint; paint();
    }).catch(fail(root));
  }

  function fail(host) {
    return function (err) {
      if (window.console) console.error(err);
      host.innerHTML = '<div class="hs-card empty">تعذّر تحميل المحتوى. تأكد من الاتصال بالإنترنت ثم حدّث الصفحة.</div>';
    };
  }

  // ---------- reels: short vertical clips with the big idea of each chapter, scrolled like Explore ----------
  // A finished clip stays on its closing card (logo + replay) until the student swipes to the next one.
  function pageReels(root) {
    document.body.classList.add('reels-page');
    var want = new URLSearchParams(location.search).get('r');
    var SPEED_KEY = 'haseela.reelSpeed';
    Promise.all([courses(), getJSON('data/reels.json')]).then(function (res) {
      var cs = res[0], all = res[1].reels || [];
      var order = cs.map(function (c) { return c.code; });
      all.sort(function (a, b) { return (order.indexOf(a.course) - order.indexOf(b.course)) || (a.chapter - b.chapter); });
      var mode = 'all';
      function picked() { var p = store.data.reelCourses; return Array.isArray(p) ? p : order.slice(); }
      function saved() { return store.data.reelSaved || []; }
      root.innerHTML = '<div class="reels-bar"><div class="seg" role="tablist" aria-label="عرض الريلز">' +
        '<button type="button" role="tab" data-mode="all" aria-selected="true">الكل</button><button type="button" role="tab" data-mode="saved" aria-selected="false">المحفوظة <span id="r-sc"></span></button></div>' +
        '<button type="button" class="hs-btn hs-btn--secondary" id="r-pick">المواد <span id="r-pc"></span></button></div><div class="reel-feed" id="r-feed" tabindex="-1"></div>';
      var feed = $('#r-feed'), items = [], cur = -1;
      function size() {
        var top = feed.getBoundingClientRect().top;
        var nav = document.querySelector('.site-nav'), low = nav && getComputedStyle(nav).position === 'fixed' ? nav.offsetHeight : 0; // phones: the menu bar sits at the bottom
        feed.style.height = Math.max(320, window.innerHeight - top - low) + 'px';
      }
      addEventListener('resize', size);
      function counts() {
        $('#r-sc').textContent = saved().length ? '(' + saved().length + ')' : '';
        var p = picked();
        $('#r-pc').textContent = p.length === order.length ? '' : '(' + p.length + ')';
      }
      function list() {
        if (mode === 'saved') return all.filter(function (r) { return saved().indexOf(r.id) !== -1; });
        var p = picked();
        return all.filter(function (r) { return p.indexOf(r.course) !== -1 || r.id === want; });
      }
      function build() {
        counts();
        var l = list();
        cur = -1;
        if (!l.length) {
          feed.innerHTML = '<div class="reel-empty">' + (mode === 'saved' ? '<p>لا توجد مقاطع محفوظة بعد.</p><p class="small">اضغط زر الحفظ في أي مقطع ليظهر هنا.</p>' :
            picked().length ? '<p>لا توجد ريلز للمواد المختارة بعد.</p><p class="small">تُضاف قريبًا.</p>' : '<p>اختر مادة واحدة على الأقل من «المواد».</p>') + '</div>';
          items = []; return;
        }
        feed.innerHTML = l.map(function (r) {
          return '<section class="reel-item" data-id="' + esc(r.id) + '" aria-label="' + esc(cname(r.course) + ' · ' + chapterName(r.chapter, r.course)) + '"><iframe class="reel-frame" title="' + esc(r.title) + '" data-src="' + esc(r.file) + '" allow="autoplay; clipboard-write; web-share"></iframe></section>';
        }).join('');
        items = [].slice.call(feed.querySelectorAll('.reel-item'));
        items.forEach(function (it) { io.observe(it); });
        var start = want ? Math.max(0, l.findIndex(function (r) { return r.id === want; })) : 0;
        want = null;
        feed.scrollTop = start * feed.clientHeight;
        activate(start);
      }
      function frameOf(i) { return items[i] && items[i].querySelector('iframe'); }
      function send(i, msg) { var f = frameOf(i); if (f && f.contentWindow && f.src) f.contentWindow.postMessage(msg, '*'); }
      function load(i) { var f = frameOf(i); if (f && !f.getAttribute('src')) f.setAttribute('src', f.getAttribute('data-src')); }
      function activate(i) {
        if (i === cur || !items[i]) return;
        if (cur >= 0) send(cur, { reel: 'pause' });
        cur = i;
        load(i); load(i + 1); load(i - 1);
        // unload clips far away so a long feed stays light on phones
        items.forEach(function (it, k) { if (Math.abs(k - i) > 2) { var f = frameOf(k); if (f.getAttribute('src')) f.removeAttribute('src'); } });
        send(i, { reel: 'play', restart: true });
        var id = items[i].getAttribute('data-id');
        if (id !== 'BREAK') history.replaceState(null, '', 'reels.html?r=' + encodeURIComponent(id));
        countSeen(id);
      }
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting && e.intersectionRatio >= 0.6) activate(items.indexOf(e.target)); });
      }, { root: feed, threshold: [0.6] });
      // Brain break: after every 5 new clips, slip one puzzle card in right after the current clip.
      var BREAK_EVERY = 5, CKEY = 'haseela.reelCount', brk = null;
      function countSeen(id) {
        if (!brk) { brk = { n: 0, seen: {} }; try { var o = JSON.parse(sessionStorage.getItem(CKEY) || 'null'); if (o) brk = o; } catch (e) {} }
        if (id === 'BREAK' || brk.seen[id]) return;
        brk.seen[id] = 1; brk.n++;
        if (brk.n >= BREAK_EVERY) { brk.n = 0; addBreak(); }
        try { sessionStorage.setItem(CKEY, JSON.stringify(brk)); } catch (e) {}
      }
      function addBreak() {
        var nx = items[cur + 1];
        if ((nx && nx.getAttribute('data-id') === 'BREAK') || items[cur].getAttribute('data-id') === 'BREAK') return;
        var s = document.createElement('section');
        s.className = 'reel-item'; s.setAttribute('data-id', 'BREAK'); s.setAttribute('aria-label', 'استراحة ذهنية');
        s.innerHTML = '<iframe class="reel-frame" title="استراحة ذهنية" data-src="reels/break.html"></iframe>';
        items[cur].parentNode.insertBefore(s, items[cur].nextSibling);
        items = [].slice.call(feed.querySelectorAll('.reel-item'));
        io.observe(s); load(cur + 1);
      }
      function indexOfWin(w) { for (var k = 0; k < items.length; k++) { var f = frameOf(k); if (f && f.contentWindow === w) return k; } return -1; }
      function reelUrl(id) { return new URL('reels.html?r=' + encodeURIComponent(id), location.href).href; }
      window.addEventListener('message', function (e) {
        if (e.origin !== location.origin) return;
        var d = e.data || {}, k = indexOfWin(e.source);
        if (k < 0) return;
        if (d.reel === 'ready') {
          send(k, { reel: 'speed', v: +(localStorage.getItem(SPEED_KEY) || 1) });
          send(k, { reel: 'saved', on: saved().indexOf(d.id) !== -1 });
          if (k === cur) send(k, { reel: 'play', restart: true });
        } else if (d.reel === 'speed') {
          items.forEach(function (it, j) { if (j !== k) send(j, { reel: 'speed', v: d.v }); });
        } else if (d.reel === 'save') {
          var s = saved().slice(), p = s.indexOf(d.id);
          if (p === -1) s.push(d.id); else s.splice(p, 1);
          store.data.reelSaved = s; store.save(); counts();
          send(k, { reel: 'saved', on: p === -1, toast: true });
        } else if (d.reel === 'share') {
          var r = all.filter(function (x) { return x.id === d.id; })[0], url = reelUrl(d.id);
          var title = 'حصيلة · ' + cname(r.course) + ' · ' + chapterName(r.chapter, r.course);
          if (navigator.share) navigator.share({ title: title, text: r.title, url: url }).catch(function () {});
          else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { send(k, { reel: 'toast', text: 'نُسخ الرابط' }); }).catch(function () {});
        }
      });
      root.querySelectorAll('[data-mode]').forEach(function (b) {
        b.onclick = function () {
          mode = b.getAttribute('data-mode');
          root.querySelectorAll('[data-mode]').forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
          if (cur >= 0) send(cur, { reel: 'pause' });
          build();
        };
      });
      $('#r-pick').onclick = function () {
        var p = picked();
        var d = dialog('<h2>المواد في الريلز</h2><p class="small muted" style="margin:0 0 12px">اختر المواد التي تريد مراجعتها، وتظهر مقاطعها فقط.</p>' +
          '<div class="reel-pick">' + cs.map(function (c) {
            var n = all.filter(function (r) { return r.course === c.code; }).length;
            return '<label><input type="checkbox" value="' + c.code + '"' + (p.indexOf(c.code) !== -1 ? ' checked' : '') + '><span>' + esc(cname(c.code)) + '</span><span class="small muted">' + (n ? n + ' مقاطع' : 'قريبًا') + '</span></label>';
          }).join('') + '</div><div class="row" style="gap:8px;margin-top:16px"><button class="hs-btn hs-btn--primary" type="button" id="rp-ok">حفظ</button><button class="hs-btn hs-btn--quiet" type="button" id="rp-x">إلغاء</button></div>');
        $('#rp-x', d).onclick = function () { d.close(); };
        $('#rp-ok', d).onclick = function () {
          store.data.reelCourses = [].slice.call(d.querySelectorAll('input:checked')).map(function (i) { return i.value; });
          store.save(); d.close();
          if (cur >= 0) send(cur, { reel: 'pause' });
          build();
        };
      };
      size(); build();
    }).catch(fail(root));
  }

  // ---------- boot ----------
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  // Close the chapter list in the page path when clicking elsewhere or pressing Escape
  document.addEventListener('click', function (e) { document.querySelectorAll('details.path-menu[open]').forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute('open'); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelectorAll('details.path-menu[open]').forEach(function (d) { d.removeAttribute('open'); }); });
  // iPhone/iPad Safari clears a site's saved data after about a week without visits, unless it was added to
  // the home screen. Show a one-time tip there (hidden once dismissed or when opened from the home screen).
  (function iosTip() {
    var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var standalone = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    var seen = false; try { seen = localStorage.getItem('hs-ios-tip') === '1'; } catch (e) {}
    if (!ios || standalone || seen) return;
    var bar = document.createElement('div');
    bar.className = 'ios-tip'; bar.setAttribute('role', 'note');
    bar.innerHTML = '<p>حتى لا يُمسح تقدمك، يُنصح بإضافة الموقع إلى الشاشة الرئيسية من زر المشاركة <svg viewBox="0 0 24 24" aria-label="مشاركة"><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> ثم فتحه من أيقونته.</p><button type="button" aria-label="إخفاء التنبيه">حسنًا</button>';
    bar.querySelector('button').onclick = function () { try { localStorage.setItem('hs-ios-tip', '1'); } catch (e) {} bar.remove(); };
    var main = document.getElementById('app');
    if (main) main.parentNode.insertBefore(bar, main);
  })();
  // Ask the browser to keep this site's saved progress instead of clearing it after a while without visits
  if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(function (ok) { if (!ok) navigator.storage.persist(); }).catch(function () {});
  function pageNotFound(root) {
    root.innerHTML = '<div class="hs-card stack" style="gap:12px;align-items:flex-start"><h1>الصفحة غير موجودة</h1><p class="muted" style="margin:0">ربما تغيّر الرابط أو حُذفت الصفحة.</p><a class="hs-btn hs-btn--primary" href="index.html">العودة إلى اليوم</a></div>';
  }
  var page = document.body.getAttribute('data-page');
  var active = { today: 'today', course: 'courses', chapter: 'courses', bank: 'bank', planner: 'planner', glossary: 'glossary', reels: 'reels' }[page];
  shell(active);
  var root = document.getElementById('app');
  ({ notfound: pageNotFound, today: pageToday, course: pageCourse, chapter: pageChapter, bank: pageBank, planner: pagePlanner, glossary: pageGlossary, reels: pageReels }[page] || pageToday)(root);
  // A home or course page left open repaints by itself when an exam ends or a new day starts (also when the phone wakes up).
  if (page === 'today' || page === 'course') setTimeout(function () { courses().then(function (cs) {
    var state = function () { return today() + cs.map(function (c) { var x = nextExam(c); return x ? x.title + daysLeft(x) : ''; }).join(); }, seen = state();
    var check = function () { if (!document.hidden && state() !== seen) { seen = state(); (page === 'today' ? pageToday : pageCourse)(root); } };
    setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
  }).catch(function () {}); }, 3000);
  // ---------- celebration before the last final ----------
  // Off until data/courses.json has "celebrate": { "title": "...", "text": "..." } (the message card; a new line in text starts a new line) and two courses with finals.
  // From the afternoon of the second-to-last final's day (its "celebrate_from" in data/courses.json, default 16:00)
  // until the evening of the last final's day (its "celebrate_until", default 21:00): on the home page
  // (and on the exam day also the last course's page and chapters, sparkles only):
  // fireworks the evening before, soft falling sparkles in the background on the exam day, and one message card
  // in the middle of the screen, shown only once per device.
  // It never blocks the page (the fireworks ignore taps) and closes with one tap.
  // Preview any time: ?celebrate=1 (the evening before) or ?celebrate=2 (the exam day).
  (function celebrate() {
    // home page; on the exam day also the last course's page and its chapters (sparkles only)
    if (page !== 'today' && page !== 'course' && page !== 'chapter') return;
    var force = qs('celebrate');
    courses().then(function (list) {
      if (!SITE.celebrate) return;
      var cs = list.filter(function (c) { return c.exam; }).sort(function (a, b) { return a.exam < b.exam ? -1 : a.exam > b.exam ? 1 : 0; });
      if (cs.length < 2) return;
      var last = cs[cs.length - 1], prev = cs[cs.length - 2];
      if (page !== 'today' && qs('c') !== last.code) return;
      var start = Date.parse(prev.exam + 'T' + (prev.celebrate_from || '16:00') + ':00' + UTC_OFFSET);
      var end = Date.parse(last.exam + 'T' + (last.celebrate_until || '21:00') + ':00' + UTC_OFFSET);
      var lastDay = Date.parse(last.exam + 'T00:00:00' + UTC_OFFSET);
      var now = Date.now();
      if (force !== '1' && force !== '2' && (now < start || now > end)) return;
      // The evening before: fireworks once. The last exam day: soft sparkles falling in the background
      // (behind the cards, like the snow effect on websites) on every visit, until the end time.
      var examDay = force ? force === '2' : now >= lastDay;
      var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (page !== 'today') { if (examDay && !reduce) sparkles(end); return; }
      // The message shows only once on a device, ever, and only the evening before (not on the exam day).
      var msgKey = 'hs-celebrate-msg-' + last.exam, fwKey = 'hs-celebrate-fw-' + last.exam, showMsg = !examDay, showFw = !examDay;
      if (!force) {
        try {
          if (showMsg) { showMsg = !localStorage.getItem(msgKey); localStorage.setItem(msgKey, '1'); }
          if (showFw) { showFw = !localStorage.getItem(fwKey); localStorage.setItem(fwKey, '1'); }
        } catch (e) {}
      }
      if (reduce) showFw = false;
      if (examDay && !reduce) sparkles(end);
      if (!showMsg && !showFw) return;
      var fw = null;
      if (showMsg) {
        // the message card (the site owner's own words)
        var card = document.createElement('div');
        card.className = 'celebrate-card'; card.setAttribute('role', 'status');
        card.innerHTML = '<button type="button" class="celebrate-x" aria-label="إغلاق">×</button>' +
          '<p class="celebrate-title">' + esc(SITE.celebrate.title) + '</p>' +
          '<p class="celebrate-line">' + esc(SITE.celebrate.text).replace(/\n/g, '<br>') + '</p>';
        document.body.appendChild(card);
        requestAnimationFrame(function () { card.classList.add('show'); });
        var close = function () { if (fw) fw.stop(); card.classList.remove('show'); setTimeout(function () { card.remove(); }, 300); };
        card.querySelector('.celebrate-x').onclick = close;
        document.addEventListener('keydown', function esck(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esck); } });
      }
      if (!showFw) return;
      fw = fireworks(6000);
    }).catch(function () {});

    // Background sparkles for the exam day: a few slow falling dots behind the page content (z-index -1),
    // so cards and text stay on top and nothing can be tapped by mistake.
    function sparkles(end) {
      var cv = document.createElement('canvas'); cv.className = 'celebrate-bg'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv);
      var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), W, H, raf;
      function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      size(); window.addEventListener('resize', size);
      var COLORS = ['#c9a6d8', '#e5ae4f', '#e8628f', '#9b59b6', '#f2c14e'];
      var n = W < 600 ? 28 : 55, flakes = [];
      function flake(top) { return { x: Math.random() * W, y: top ? -10 : Math.random() * H, r: 1.5 + Math.random() * 2.5, v: 0.35 + Math.random() * 0.6, ph: Math.random() * 6.3, c: COLORS[Math.floor(Math.random() * COLORS.length)] }; }
      for (var i = 0; i < n; i++) flakes.push(flake(false));
      function frame(t) {
        ctx.clearRect(0, 0, W, H);
        flakes.forEach(function (f, i) {
          f.y += f.v; f.x += Math.sin(t / 1400 + f.ph) * 0.35;
          if (f.y > H + 10) flakes[i] = f = flake(true);
          ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t / 500 + f.ph); ctx.fillStyle = f.c;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill();
        });
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(frame);
      }
      document.addEventListener('visibilitychange', function () { if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(frame); });
      raf = requestAnimationFrame(frame);
      // stop at the end time even if the page stays open
      var left = end - Date.now();
      if (left > 0 && left < 864e5 && !force) setTimeout(function () { cancelAnimationFrame(raf); cv.remove(); }, left);
    }

    // Canvas fireworks: light (few particles, pixel ratio capped), pauses when the tab is hidden, removes itself when done.
    function fireworks(ms) {
      var cv = document.createElement('canvas'); cv.className = 'celebrate-fx'; cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv);
      var ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2), W, H;
      function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      size(); window.addEventListener('resize', size);
      var COLORS = ['#9b59b6', '#e5a23a', '#e8628f', '#2fae8f', '#c9a6d8', '#f2c14e', '#7a4a8c'];
      var small = W < 600, per = small ? 34 : 56, rockets = [], sparks = [], t0 = performance.now(), nextAt = 0, raf, stopped = false;
      function launch() {
        rockets.push({ x: W * (0.15 + Math.random() * 0.7), y: H, vx: (Math.random() - 0.5) * 1.2, vy: -(H * 0.011 + Math.random() * 3.5), ty: H * (0.18 + Math.random() * 0.3), c: COLORS[Math.floor(Math.random() * COLORS.length)] });
      }
      function burst(r) {
        for (var i = 0; i < per; i++) {
          var a = (i / per) * Math.PI * 2, s = 1.5 + Math.random() * 2.8;
          sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, c: Math.random() < 0.2 ? '#f2c14e' : r.c });
        }
      }
      function frame(now) {
        if (stopped) return;
        var t = now - t0;
        if (t < ms && t >= nextAt) { launch(); if (Math.random() < 0.35) launch(); nextAt = t + 450 + Math.random() * 450; }
        ctx.clearRect(0, 0, W, H);
        rockets = rockets.filter(function (r) {
          r.x += r.vx; r.y += r.vy; r.vy += 0.05;
          ctx.fillStyle = r.c; ctx.beginPath(); ctx.arc(r.x, r.y, 2.6, 0, 7); ctx.fill();
          if (r.y <= r.ty || r.vy >= 0) { burst(r); return false; } return true;
        });
        sparks = sparks.filter(function (p) {
          p.x += p.vx; p.y += p.vy; p.vx *= 0.98; p.vy = p.vy * 0.98 + 0.04; p.life -= 0.013;
          if (p.life <= 0) return false;
          ctx.globalAlpha = p.life; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 1 + 2 * p.life, 0, 7); ctx.fill();
          return true;
        });
        ctx.globalAlpha = 1;
        if (t > ms && !rockets.length && !sparks.length) return stop();
        raf = requestAnimationFrame(frame);
      }
      function onVis() { if (document.hidden) cancelAnimationFrame(raf); else if (!stopped) raf = requestAnimationFrame(frame); }
      document.addEventListener('visibilitychange', onVis);
      function stop() { stopped = true; cancelAnimationFrame(raf); window.removeEventListener('resize', size); document.removeEventListener('visibilitychange', onVis); cv.remove(); }
      raf = requestAnimationFrame(frame);
      return { stop: stop };
    }
  })();
})();
