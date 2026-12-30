// Same rules as isoBidi() in assets/app.js (the site applies it when it shows a slide); keep the two in step.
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
if (typeof module !== 'undefined') module.exports = { isoBidi: isoBidi };
