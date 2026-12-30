/* حصيلة — reels player.
   A reel page holds <section class="scene"> blocks. Each scene has an SVG (.vis) and spoken lines (.subs p).
   Timing comes from the lines: each line lasts as long as it takes to say it (or data-d ms), so the
   on-screen text doubles as the narration script. Drawing parts appear with data-on="k" (line k of the
   scene starts), optional data-delay="ms" after that, data-off="k" (hide, optional data-off-delay="ms"), data-hl="k" (highlight),
   data-dim="k" (fade back). The player adds the label, progress bar, speed, share and the closing logo.
   Inside the reels feed (an iframe) the feed sends {reel:'play'|'pause'|'speed'|'saved'|'toast'} and gets {reel:'ready'|'ended'|'share'|'save'|'speed'}.
   Optional narration: reels/audio/<COURSE>-chNN.mp3 (or .m4a) plays in sync when present. */
(function () {
  'use strict';
  var SPEEDS = [1, 1.25, 1.5, 2, 0.75];
  var SPEED_KEY = 'haseela.reelSpeed';
  var OUTRO = 3200;
  var LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="34" height="42" rx="7" fill="#c9a6d8"/><rect x="14" y="11" width="34" height="42" rx="7" fill="#8a5a9c"/><rect x="8" y="16" width="36" height="44" rx="7" fill="#5b3768"/><rect x="14" y="27" width="24" height="7" rx="2.5" fill="#f2dc8a"/><rect x="14" y="39" width="24" height="4" rx="2" fill="#fbf9f4"/><rect x="14" y="48" width="16" height="4" rx="2" fill="#fbf9f4"/></svg>';
  var ICON_PLAY = '<svg width="30" height="30" viewBox="0 0 24 24" fill="#e9e5db" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var ICON_SAVE = '<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';
  var ICON_SHARE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8"/></svg>';
  var inFeed = window.top !== window;
  var B = document.body, frame = document.getElementById('frame');
  var course = B.getAttribute('data-course') || '', ch = B.getAttribute('data-ch') || '', title = B.getAttribute('data-title') || '';
  var id = course + '-' + ch;
  if (!inFeed) B.classList.add('alone');

  // ---------- chrome ----------
  var AR_DIGITS = function (n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
  frame.insertAdjacentHTML('afterbegin', '<div class="r-top"><span class="c">' + course + '</span><span class="t">الشابتر ' + AR_DIGITS(ch) + ' · ' + title + '</span></div>');
  frame.insertAdjacentHTML('beforeend',
    '<section class="scene outro" aria-hidden="true"><div class="logo">' + LOGO + '</div><div class="name">حصيلة</div><div class="tag">من الدفعة للدفعة</div>' +
    '<div class="again"><button type="button" data-act="replay">إعادة المقطع</button><a href="../chapter.html?c=' + course + '&amp;ch=' + ch + '" target="_top">افتح الشابتر للتفاصيل</a></div></section>' +
    '<div class="r-tap">' + ICON_PLAY + '</div>' +
    '<div class="r-ctl"><button type="button" data-act="speed" aria-label="سرعة التشغيل"></button><button type="button" data-act="save" aria-label="حفظ المقطع" aria-pressed="false">' + ICON_SAVE + '</button><button type="button" data-act="share" aria-label="مشاركة الرابط">' + ICON_SHARE + '</button><button type="button" data-act="sound" style="display:none"></button></div>' +
    '<div class="r-fast" aria-hidden="true">2x <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor"><path d="M0 0l7 6-7 6zM8 0l7 6-7 6z"/></svg></div><div class="r-time"></div><div class="r-bar" role="slider" aria-label="موضع المقطع" tabindex="0"><i><b></b></i></div><div class="r-toast" role="status"></div>');
  function fit() { var s = Math.min(innerWidth / 360, innerHeight / 640); frame.style.transform = 'scale(' + s + ')'; }
  addEventListener('resize', fit); fit();

  // ---------- timeline ----------
  function lineMs(p) { var d = +p.getAttribute('data-d'); return d || Math.max(1500, 550 + 66 * p.textContent.trim().length); }
  var scenes = [].slice.call(frame.querySelectorAll('.scene')), total = 0;
  var S = scenes.map(function (sc) {
    var lines = [].slice.call(sc.querySelectorAll('.subs p')), starts = [], acc = 0;
    lines.forEach(function (p) {
      starts.push(acc); acc += lineMs(p);
      // split each line into words that light up as they are "said"
      var parts = [];
      [].slice.call(p.childNodes).forEach(function (n) {
        if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(function (w) { if (w) parts.push(/^\s+$/.test(w) ? document.createTextNode(w) : wrap(document.createTextNode(w))); });
        else parts.push(wrap(n));
      });
      p.textContent = ''; parts.forEach(function (x) { p.appendChild(x); });
    });
    var dur = sc.classList.contains('outro') ? OUTRO : (+sc.getAttribute('data-d') || acc);
    var items = [].slice.call(sc.querySelectorAll('[data-on],[data-off],[data-hl],[data-dim]')).map(function (el) {
      var at = function (a) { if (!el.hasAttribute(a)) return null; var k = +el.getAttribute(a); return (starts[k] != null ? starts[k] : dur) + (a === 'data-on' ? +(el.getAttribute('data-delay') || 0) : a === 'data-off' ? +(el.getAttribute('data-off-delay') || 0) : 0); };
      return { el: el, on: at('data-on'), off: at('data-off'), hl: at('data-hl'), dim: at('data-dim'), st: '' };
    });
    var o = { el: sc, start: total, dur: dur, lines: lines, starts: starts, items: items, vis: sc.querySelector('.vis') };
    total += dur;
    return o;
  });
  function wrap(n) { var s = document.createElement('span'); s.className = 'w'; s.appendChild(n); return s; }

  var t = 0, last = null, playing = false, raf = 0, ended = false;
  var speed = +(localStorage.getItem(SPEED_KEY) || 1); if (SPEEDS.indexOf(speed) < 0) speed = 1;
  var $ = function (s) { return frame.querySelector(s); };
  var bar = $('.r-bar b'), time = $('.r-time'), spBtn = $('[data-act="speed"]');
  function setSpeed(v, tell) {
    speed = v; document.documentElement.style.setProperty('--sp', v);
    spBtn.textContent = v + 'x';
    try { localStorage.setItem(SPEED_KEY, v); } catch (e) {}
    if (tell && inFeed) parent.postMessage({ reel: 'speed', v: v }, '*');
  }
  setSpeed(speed);
  function fmt(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function cls(el, c, on) { if (el.classList.contains(c) !== on) el.classList.toggle(c, on); }

  function paint() {
    var cur = 0;
    S.forEach(function (s, i) { if (t >= s.start) cur = i; });
    S.forEach(function (s, i) {
      cls(s.el, 'on', i === cur); cls(s.el, 'past', i < cur);
      var local = Math.max(-1, Math.min(t - s.start, s.dur));
      s.items.forEach(function (it) {
        if (it.on != null) cls(it.el, 'show', local >= it.on);
        if (it.off != null) cls(it.el, 'off', local >= it.off);
        if (it.hl != null) cls(it.el, 'hl', local >= it.hl);
        if (it.dim != null) cls(it.el, 'dim', local >= it.dim);
      });
      // spoken lines: the current one shows, its words light up as they are said
      s.lines.forEach(function (p, k) {
        var a = s.starts[k], b = k + 1 < s.lines.length ? s.starts[k + 1] : s.dur;
        var isCur = i === cur && local >= a && (local < b || k === s.lines.length - 1);
        cls(p, 'cur', isCur);
        // with a recorded voice, data-v is how long the line is actually spoken; words light in step with their length
        var v = +p.getAttribute('data-v') || (b - a) * 0.7;
        var ws = p.querySelectorAll('.w'), f = isCur ? Math.min(1, (local - a) / v) : (local >= b ? 1 : 0);
        if (!p._cw) { var c = 0; p._cw = [].map.call(ws, function (w) { var s = c; c += w.textContent.length; return s; }); p._cw.push(c); }
        for (var j = 0; j < ws.length; j++) cls(ws[j], 'said', f >= 1 || (f > 0 && p._cw[j] <= f * p._cw[ws.length]));
      });
      // slow camera push across each scene, so it never sits still
      if (s.vis && i === cur) s.vis.style.transform = 'scale(' + (1 + 0.035 * Math.max(0, local) / s.dur).toFixed(4) + ')';
    });
    bar.style.width = (t / total * 100) + '%';
    time.textContent = fmt(t) + ' / ' + fmt(total);
  }
  function tick(now) {
    if (!playing) return;
    if (last !== null) t += (now - last) * speed;
    last = now;
    if (t >= total) { t = total; paint(); stop(); ended = true; frame.classList.add('ended'); if (inFeed) parent.postMessage({ reel: 'ended', id: id }, '*'); return; }
    paint(); syncAudio();
    raf = requestAnimationFrame(tick);
  }
  function play() { if (playing) return; if (ended || t >= total) { t = 0; ended = false; frame.classList.remove('ended'); } frame.classList.remove('paused'); playing = true; last = null; raf = requestAnimationFrame(tick); }
  function stop() { playing = false; cancelAnimationFrame(raf); if (audio && !audio.paused) audio.pause(); }
  function pause() { if (!playing) return; stop(); frame.classList.add('paused'); }
  function restart() { t = 0; ended = false; frame.classList.remove('ended'); paint(); play(); }

  // ---------- narration (optional) ----------
  // A recorded voice at reels/audio/<COURSE>-chNN.mp3 (or .m4a) follows the clip's own clock, speed and seeking.
  // No file → no sound button, and the clip stays silent as before.
  var ICON_SOUND = '<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
  var ICON_MUTE = '<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  var SOUND_KEY = 'haseela.reelSound', snd = $('[data-act="sound"]'), audio = null;
  var soundOn = localStorage.getItem(SOUND_KEY) !== '0';
  var blocked = false; // the phone refused to start the voice without a tap
  function showSound() { var on = soundOn && !blocked; snd.innerHTML = on ? ICON_SOUND : ICON_MUTE; snd.setAttribute('aria-label', on ? 'كتم الصوت' : 'تشغيل الصوت'); }
  var starting = false, lastSeek = 0;
  function syncAudio(force) {
    if (!audio) return;
    audio.muted = !soundOn || blocked;
    var at = t / 1000;
    if (!playing || at >= (audio.duration || Infinity)) { if (!audio.paused) audio.pause(); return; }
    var now = Date.now(), diff = at - audio.currentTime, ready = audio.readyState >= 1 && !audio.seeking;
    // a big gap (start, tapping the bar) jumps the voice; iPhone ignores seeks before the file's length is known
    if (ready && (force || (Math.abs(diff) > 1.5 && now - lastSeek > 400))) { lastSeek = now; diff = 0; try { audio.currentTime = at; } catch (e) {} }
    // small gaps are closed by playing a little faster or slower: seeking would cut the voice, most of all at 2x
    var rate = speed;
    if (ready && Math.abs(diff) > 0.08) rate = speed * (1 + Math.max(-0.08, Math.min(0.08, diff * 0.4)));
    rate = Math.round(rate * 50) / 50;
    if (Math.abs(audio.playbackRate - rate) > 0.001) audio.playbackRate = rate;
    if (audio.paused && !starting) {
      starting = true;
      var pr = audio.play();
      if (pr && pr.then) pr.then(function () { starting = false; }, function () { starting = false; blocked = true; showSound(); audio.muted = true; });
      else starting = false;
    }
  }
  function toggleSound() {
    if (blocked) { blocked = false; soundOn = true; } else soundOn = !soundOn;
    showSound();
    try { localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0'); } catch (e) {}
    unlock();
    syncAudio(true);
  }
  // a tap is the only moment iPhone lets the voice start: start it right inside the tap, even if the clip is paused
  function unlock() {
    if (!audio || !soundOn) return;
    blocked = false; audio.muted = false; showSound();
    if (audio.paused) { var pr = audio.play(); if (pr && pr.then) pr.then(function () { if (!playing) audio.pause(); }, function () {}); }
  }
  // the first tap on a blocked clip only turns the voice on, so the clip keeps playing instead of pausing
  document.addEventListener('click', function (e) {
    if (!blocked || e.target.closest('[data-act="sound"]')) return;
    unlock();
    if (!e.target.closest('button')) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  // ?debug in the reel's address shows what the voice is doing (for checking on a phone)
  function debugAudio(a, src) {
    var box = document.createElement('pre'), log = [];
    box.style.cssText = 'position:fixed;left:4px;right:4px;top:40px;z-index:99;margin:0;padding:6px;background:rgba(0,0,0,.8);color:#0f0;font:11px/1.35 monospace;direction:ltr;text-align:left;white-space:pre-wrap;pointer-events:none';
    document.body.appendChild(box);
    function add(m) { log.push(((t / 1000).toFixed(1)) + 's ' + m); if (log.length > 8) log.shift(); }
    ['play', 'playing', 'pause', 'waiting', 'stalled', 'seeking', 'seeked', 'loadedmetadata', 'canplay', 'ended'].forEach(function (ev) { a.addEventListener(ev, function () { add(ev); }); });
    a.addEventListener('error', function () { add('ERROR ' + (a.error ? a.error.code + ' ' + (a.error.message || '') : '')); });
    var p0 = a.play; a.play = function () { var pr = p0.call(a); if (pr && pr.catch) pr.catch(function (e) { add('play refused: ' + (e && e.name)); }); return pr; };
    var sw = navigator.serviceWorker && navigator.serviceWorker.controller ? navigator.serviceWorker.controller.scriptURL.split('/').pop() : 'none';
    var ver = (document.querySelector('script[src*="player.js"]') || {}).src || '';
    setInterval(function () {
      box.textContent = 'player ' + ver.split('?')[1] + ' | sw ' + sw + '\n' + src + '\nstate ' + a.readyState + ' paused ' + a.paused + ' muted ' + a.muted + ' blocked ' + blocked + ' sound ' + soundOn +
        '\naudio ' + a.currentTime.toFixed(1) + ' / clip ' + (t / 1000).toFixed(1) + ' dur ' + (a.duration || 0).toFixed(1) + '\n' + log.join('\n');
    }, 300);
  }
  // iPhone Safari loads no audio data until the first tap, so check the file exists instead of waiting for it to load
  (function loadAudio(exts) {
    if (!exts.length) return;
    var src = 'audio/' + course + '-ch' + ('0' + ch).slice(-2) + exts[0];
    fetch(src, { method: 'HEAD', cache: 'no-cache' }).then(function (r) {
      if (!r.ok) return loadAudio(exts.slice(1));
      var a = new Audio(); a.preload = 'auto'; a.setAttribute('playsinline', ''); a.src = src;
      if (/[?&]debug/.test(location.search)) debugAudio(a, src);
      a.addEventListener('loadedmetadata', function () { syncAudio(true); });
      audio = a; snd.style.display = ''; showSound(); syncAudio(true);
    }).catch(function () {});
  })(['.mp3', '.m4a']);

  var toastT = 0;
  function toast(msg) { var el = $('.r-toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 1800); }
  function share() {
    if (inFeed) { parent.postMessage({ reel: 'share', id: id }, '*'); return; }
    var url = location.href.split('#')[0];
    if (navigator.share) navigator.share({ title: 'حصيلة · ' + title, url: url }).catch(function () {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('نُسخ الرابط'); });
  }

  // Save for later: kept on this device with the rest of the student's progress (no account)
  var STORE_KEY = 'haseela.v1:' + new URL('..', location.href).pathname, // the same key as assets/app.js
      saveBtn = $('[data-act="save"]');
  function showSaved(on) { saveBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); saveBtn.setAttribute('aria-label', on ? 'إلغاء الحفظ' : 'حفظ المقطع'); }
  function readSaved() { try { return (JSON.parse(localStorage.getItem(STORE_KEY) || '{}').reelSaved || []); } catch (e) { return []; } }
  function toggleSave() {
    if (inFeed) { parent.postMessage({ reel: 'save', id: id }, '*'); return; }
    var d = {}; try { d = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (e) {}
    var list = d.reelSaved || [], k = list.indexOf(id);
    if (k < 0) list.push(id); else list.splice(k, 1);
    d.reelSaved = list; try { localStorage.setItem(STORE_KEY, JSON.stringify(d)); } catch (e) {}
    showSaved(k < 0); toast(k < 0 ? 'حُفظ في «المحفوظة»' : 'أُلغي الحفظ');
  }
  showSaved(readSaved().indexOf(id) >= 0);

  // Press and hold on either side of the clip plays it at 2x, like social apps; letting go goes back
  var holdT = 0, holding = false, holdX = 0, holdY = 0, skipClick = false, badge = $('.r-fast');
  function endHold() {
    clearTimeout(holdT);
    if (!holding) return;
    holding = false; skipClick = true; badge.classList.remove('show');
    setSpeed(heldFrom);
  }
  var heldFrom = 1;
  frame.addEventListener('pointerdown', function (e) {
    if (e.target.closest('[data-act], a, .r-bar') || ended) return;
    var r = frame.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (x > 0.3 && x < 0.7) return;
    holdX = e.clientX; holdY = e.clientY;
    holdT = setTimeout(function () {
      holding = true; heldFrom = speed; badge.classList.add('show');
      document.documentElement.style.setProperty('--sp', 2); speed = 2;
      if (!playing) play();
    }, 350);
  });
  frame.addEventListener('pointermove', function (e) { if (!holding && (Math.abs(e.clientX - holdX) > 10 || Math.abs(e.clientY - holdY) > 10)) clearTimeout(holdT); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { frame.addEventListener(ev, endHold); });
  frame.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  frame.addEventListener('click', function (e) {
    if (skipClick) { skipClick = false; return; }
    if (e.target.closest('a') || e.target.closest('.r-bar')) return;
    var act = e.target.closest('[data-act]');
    if (act) {
      var a = act.getAttribute('data-act');
      if (a === 'speed') { setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length], true); toast('السرعة ' + speed + 'x'); }
      else if (a === 'save') toggleSave();
      else if (a === 'share') share();
      else if (a === 'sound') toggleSound();
      else if (a === 'replay') restart();
      return;
    }
    if (ended) return;
    playing ? pause() : play();
  });
  // Seek by tapping or dragging the progress bar
  var barEl = $('.r-bar');
  function seek(e) { var r = barEl.querySelector('i').getBoundingClientRect(); t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * total; if (t < total) { ended = false; frame.classList.remove('ended'); } paint(); }
  barEl.addEventListener('pointerdown', function (e) { barEl.setPointerCapture(e.pointerId); barEl.classList.add('drag'); seek(e); });
  barEl.addEventListener('pointermove', function (e) { if (barEl.classList.contains('drag')) seek(e); });
  barEl.addEventListener('pointerup', function () { barEl.classList.remove('drag'); });
  barEl.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { t = Math.max(0, Math.min(total - 1, t + (e.key === 'ArrowRight' ? 5000 : -5000))); paint(); } });
  document.addEventListener('keydown', function (e) { if (e.key === ' ' && e.target === document.body) { e.preventDefault(); ended ? restart() : (playing ? pause() : play()); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
  addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.reel === 'play') { if (d.restart) restart(); else play(); }
    else if (d.reel === 'pause') pause();
    else if (d.reel === 'saved') { showSaved(!!d.on); if (d.toast) toast(d.on ? 'حُفظ في «المحفوظة»' : 'أُلغي الحفظ'); }
    else if (d.reel === 'toast') toast(d.text);
    else if (d.reel === 'speed' && SPEEDS.indexOf(+d.v) >= 0) setSpeed(+d.v);
  });
  // Narration script, timed to the reel (open the console and run reelScript() to get it as subtitles)
  window.reelScript = function () {
    var n = 0, f = function (ms) { var d = new Date(Math.round(ms)); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2) + ':' + ('0' + d.getUTCSeconds()).slice(-2) + ',' + ('00' + d.getUTCMilliseconds()).slice(-3); };
    return S.map(function (s) { return s.lines.map(function (p, k) { var a = s.start + s.starts[k], b = s.start + (k + 1 < s.lines.length ? s.starts[k + 1] : s.dur); return (++n) + '\n' + f(a) + ' --> ' + f(b) + '\n' + p.textContent.replace(/\s+/g, ' ').trim() + '\n'; }).join('\n'); }).filter(Boolean).join('\n');
  };
  window.reelTotal = total;
  window.reelSeek = function (ms) { t = ms; paint(); };
  paint();
  if (inFeed) { frame.classList.add('paused'); parent.postMessage({ reel: 'ready', id: id }, '*'); } else play();
})();
