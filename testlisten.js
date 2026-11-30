/*
 * 🎧 Listen mode for the practice tests (Life in the UK, Driving Theory): each question is read aloud, then a pause to think,
 * then the answer and explanation — learn on the go, with the screen locked. Recorded once in HQ with ElevenLabs.
 *   TestListen.open(rootEl, { bank, title, qs, chapters: [[n, name]], wrong: [ids], back, brand })
 */
(function () {
  'use strict';
  var KEY = 'tobi_listen_', CACHE = 'tobi-listen-v1', LET = ['A', 'B', 'C', 'D'];
  var O = null, IX = null, R = null, au = null, P = null, urls = [];
  var PREF = { pause: 4, speed: 1, more: true, sleep: 0 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function gt(e, p) { try { if (typeof gtag === 'function') gtag('event', e, Object.assign({ event_category: 'listen' }, p || {})); } catch (x) {} }
  function raw(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // same option order as the recordings (made in HQ)
  function order(x) { var o = x.o.map(function (t, i) { return { t: t, i: i }; }), seed = x.id * 9301 + 49297; for (var i = o.length - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; var j = Math.floor(seed / 233280 * (i + 1)); var tmp = o[i]; o[i] = o[j]; o[j] = tmp; } return o; }
  function clipUrl(h) { return '/.netlify/functions/app-content?la=' + h; }
  var CSS = '<style>.tl-h{font-size:21px;font-weight:800;margin:4px 0 4px}.tl-sub{color:#4B5563;font-size:15px;margin-bottom:12px}.tl-chips{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 10px}.tl-chips button{border:1.5px solid #E2DED3;background:#fff;border-radius:999px;padding:8px 13px;font:inherit;font-size:14.5px;font-weight:700;color:#0F1E36;cursor:pointer}.tl-chips button.on{background:#0F1E36;border-color:#0F1E36;color:#FFB81C}.tl-chips button small{font-weight:500;opacity:.8}' +
    '.tl-lbl{font-size:13px;font-weight:800;color:#6B7280;text-transform:uppercase;letter-spacing:.4px;margin-top:12px}.tl-go{display:block;width:100%;border:0;border-radius:14px;background:#057A44;color:#fff;font:inherit;font-weight:800;font-size:17px;padding:15px;margin-top:14px;cursor:pointer}.tl-go.ghost{background:#fff;color:#0F1E36;border:1.5px solid #E2DED3;font-size:15px;padding:12px;margin-top:8px}' +
    '.tl-pl{background:#0F1E36;color:#fff;border-radius:20px;padding:18px 16px;margin-top:6px}.tl-meta{font-size:13px;color:#FFB81C;font-weight:800;letter-spacing:.3px}.tl-q{font-size:18px;font-weight:700;line-height:1.4;margin:10px 0 8px}.tl-o{font-size:15px;line-height:1.5;color:#D6DCE5}.tl-o b{color:#fff}.tl-o .ok{color:#7EE2A8;font-weight:800}' +
    '.tl-ph{display:inline-block;margin-top:10px;font-size:13px;font-weight:800;background:rgba(255,255,255,.12);border-radius:999px;padding:4px 10px}.tl-ans{margin-top:10px;font-size:14.5px;line-height:1.5;color:#E8ECF2;border-top:1px solid rgba(255,255,255,.15);padding-top:10px}' +
    '.tl-bar{height:5px;background:rgba(255,255,255,.15);border-radius:4px;margin-top:14px;overflow:hidden}.tl-bar i{display:block;height:5px;background:#FFB81C}.tl-ctl{display:flex;justify-content:center;align-items:center;gap:18px;margin-top:14px}.tl-ctl button{border:0;background:rgba(255,255,255,.12);color:#fff;width:54px;height:54px;border-radius:50%;font-size:22px;cursor:pointer}.tl-ctl button.big{width:72px;height:72px;background:#FFB81C;color:#0F1E36;font-size:30px}' +
    '.tl-small{font-size:13px;color:#6B7280;margin-top:8px;line-height:1.5}</style>';

  function open(root, opts) {
    O = opts; R = root; PREF = Object.assign(PREF, raw(KEY + 'prefs') || {});
    R.innerHTML = CSS + '<button class="lu-back" id="tlBack">← Back</button><div class="lu-card" style="text-align:center;color:#6B7280">Loading Listen mode…</div>';
    $('#tlBack', R).onclick = close;
    fetch('/.netlify/functions/app-content?listen=' + O.bank).then(function (r) { return r.json(); }).then(function (j) { IX = j.items || {}; choose(); })
      .catch(function () { IX = null; offlineIndex(); });
  }
  function offlineIndex() { var c = raw(KEY + O.bank + '_ix'); if (c) { IX = c; choose(); } else R.innerHTML = CSS + '<button class="lu-back" id="tlBack">← Back</button><div class="lu-card">Couldn’t load Listen mode — check your connection.</div>', $('#tlBack', R).onclick = close; }
  function close() { stop(); O.back(); }
  function topicName(c) { var x = (O.chapters || []).filter(function (k) { return k[0] === c; })[0]; return x ? x[1] : ''; }
  function avail() { return O.qs.filter(function (q) { return IX[q.id]; }); }

  function choose() {
    put(KEY + O.bank + '_ix', IX);
    var A = avail(), saved = raw(KEY + O.bank), S = raw(KEY + O.bank + '_pick') || { mode: 'all', ch: 0, n: 20 };
    var wrong = (O.wrong || []).filter(function (id) { return IX[id]; });
    if (S.mode === 'wrong' && !wrong.length) S.mode = 'all';
    var chips = function (name, list, cur) { return '<div class="tl-chips">' + list.map(function (x) { return '<button data-' + name + '="' + x[0] + '" class="' + (String(cur) === String(x[0]) ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
    if (!A.length) { R.innerHTML = CSS + '<button class="lu-back" id="tlBack">← Back</button><div class="tl-h">🎧 Listen mode</div><div class="lu-card">The audio is being recorded — please check back soon. 💚</div>'; $('#tlBack', R).onclick = close; return; }
    var cnt = function (c) { return A.filter(function (q) { return q.c === c; }).length; };
    R.innerHTML = CSS + '<button class="lu-back" id="tlBack">← Back</button>' +
      '<div class="tl-h">🎧 Listen mode</div><div class="tl-sub">Each question is read aloud, then a pause to answer in your head, then the answer. Keeps playing with your screen locked — great for walks, the bus or the car.</div>' +
      (saved && saved.ids && saved.i < saved.ids.length ? '<button class="tl-go ghost" id="tlRes" style="margin-top:0">▶️ Continue where you stopped · question ' + (saved.i + 1) + ' of ' + saved.ids.length + '</button>' : '') +
      '<div class="tl-lbl">What to listen to</div>' + chips('m', [['all', O.unit === 'Topic' ? 'All topics, mixed' : 'All chapters, mixed']].concat(O.chapters.filter(function (c) { return cnt(c[0]); }).map(function (c) { return ['c' + c[0], (O.unit === 'Topic' ? '' : 'Ch ' + c[0] + ' · ') + esc(c[1]) + ' <small>' + cnt(c[0]) + '</small>']; })).concat(wrong.length ? [['wrong', '💪 My wrong answers <small>' + wrong.length + '</small>']] : []), S.mode === 'ch' ? 'c' + S.ch : S.mode) +
      '<div class="tl-lbl">How many</div>' + chips('n', [[20, '20'], [50, '50'], [100, '100'], [0, 'All']], S.n) +
      '<div class="tl-lbl">Pause to think</div>' + chips('p', [[2, '2 seconds'], [4, '4 seconds'], [8, '8 seconds']], PREF.pause) +
      '<div class="tl-lbl">Speed</div>' + chips('s', [[0.75, '0.75×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×']], PREF.speed) +
      '<div class="tl-lbl">📖 Read more after each answer</div>' + chips('r', [[1, 'On'], [0, 'Off']], PREF.more ? 1 : 0) +
      '<div class="tl-lbl">Sleep timer</div>' + chips('z', [[0, 'Off'], [15, '15 min'], [30, '30 min'], [60, '1 hour']], PREF.sleep) +
      '<button class="tl-go" id="tlGo">▶️ Start listening</button><button class="tl-go ghost" id="tlOff">⬇️ Save these for offline (no internet needed)</button>' +
      '<div class="tl-small">' + A.length + ' of ' + O.qs.length + ' questions have audio so far. Tip: plug in headphones or connect to your car — the play/pause buttons work from your lock screen.</div>';
    $('#tlBack', R).onclick = close;
    var setS = function (k, v) { S[k] = v; put(KEY + O.bank + '_pick', S); };
    $$('[data-m]', R).forEach(function (b) { b.onclick = function () { var v = b.dataset.m; if (v[0] === 'c' && v !== 'c0') { setS('mode', 'ch'); setS('ch', +v.slice(1)); } else setS('mode', v); choose(); }; });
    $$('[data-n]', R).forEach(function (b) { b.onclick = function () { setS('n', +b.dataset.n); choose(); }; });
    $$('[data-p]', R).forEach(function (b) { b.onclick = function () { PREF.pause = +b.dataset.p; savePref(); choose(); }; });
    $$('[data-s]', R).forEach(function (b) { b.onclick = function () { PREF.speed = +b.dataset.s; savePref(); choose(); }; });
    $$('[data-r]', R).forEach(function (b) { b.onclick = function () { PREF.more = b.dataset.r === '1'; savePref(); choose(); }; });
    $$('[data-z]', R).forEach(function (b) { b.onclick = function () { PREF.sleep = +b.dataset.z; savePref(); choose(); }; });
    var pick = function () {
      var list = S.mode === 'wrong' ? A.filter(function (q) { return wrong.indexOf(q.id) >= 0; }) : S.mode === 'ch' ? A.filter(function (q) { return q.c === S.ch; }) : A;
      list = shuffle(list); if (S.n) list = list.slice(0, S.n);
      return list.map(function (q) { return q.id; });
    };
    $('#tlGo', R).onclick = function () { var ids = pick(); put(KEY + O.bank, { ids: ids, i: 0 }); gt('listen_start', { label: S.mode + (S.mode === 'ch' ? S.ch : '') + '|' + ids.length }); play(ids, 0); };
    if ($('#tlRes', R)) $('#tlRes', R).onclick = function () { play(saved.ids, saved.i); };
    $('#tlOff', R).onclick = function () { offline(pick(), this); };
  }
  function savePref() { put(KEY + 'prefs', PREF); }

  // ── ⬇️ offline: keep every clip of this set on the phone ──
  async function offline(ids, btn) {
    if (!window.caches) { btn.textContent = 'Offline saving isn’t supported on this browser'; return; }
    var hs = []; ids.forEach(function (id) { var c = IX[id]; if (c) c.forEach(function (h, k) { if (h && (k < 2 || PREF.more)) hs.push(h); }); });
    var cache = await caches.open(CACHE), n = 0; btn.disabled = true;
    for (var i = 0; i < hs.length; i++) {
      try { if (!(await cache.match(clipUrl(hs[i])))) { var r = await fetch(clipUrl(hs[i])); if (r.ok) await cache.put(clipUrl(hs[i]), r); } n++; } catch (e) {}
      btn.textContent = '⬇️ Saving… ' + Math.round(n / hs.length * 100) + '%';
    }
    put(KEY + O.bank, { ids: ids, i: 0 });
    btn.textContent = '✅ Saved — these ' + ids.length + ' questions play without internet'; gt('listen_offline', { label: String(ids.length) });
  }

  // ── the player ──
  async function src(h) {
    var u = clipUrl(h);
    try { if (window.caches) { var c = await caches.open(CACHE), hit = await c.match(u); if (hit) { var b = URL.createObjectURL(await hit.blob()); urls.push(b); return b; } fetch(u).then(function (r) { if (r.ok) c.put(u, r); }).catch(function () {}); } } catch (e) {}
    return u;
  }
  function steps(id) {
    var c = IX[id] || [];
    var s = [{ k: 'q', h: c[0] }, { k: 'think', sil: PREF.pause }, { k: 'a', h: c[1] }];
    if (PREF.more && c[2]) s.push({ k: 'm', h: c[2] });
    s.push({ k: 'gap', sil: 1 });
    return s;
  }
  function play(ids, i) {
    stop(true);
    P = { ids: ids, i: Math.max(0, Math.min(i, ids.length - 1)), st: 0, on: true, sleepAt: PREF.sleep ? Date.now() + PREF.sleep * 60000 : 0 };
    au = new Audio(); au.preload = 'auto';
    au.addEventListener('ended', next);
    au.addEventListener('error', function () { if (P && P.on) next(); });
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', function () { resume(); });
        navigator.mediaSession.setActionHandler('pause', function () { pause(); });
        navigator.mediaSession.setActionHandler('nexttrack', function () { jump(1); });
        navigator.mediaSession.setActionHandler('previoustrack', function () { jump(-1); });
      } catch (e) {}
    }
    ui(); step();
  }
  function q() { var id = P.ids[P.i]; for (var k = 0; k < O.qs.length; k++) if (O.qs[k].id === id) return O.qs[k]; return null; }
  async function step() {
    if (!P || !P.on) return;
    if (P.sleepAt && Date.now() > P.sleepAt) { pause(); P.sleepAt = 0; return; }
    var s = steps(P.ids[P.i])[P.st];
    if (!s) return next();
    ui();
    try {
      au.src = s.sil ? '/audio/silence-' + (s.sil >= 8 ? 8 : s.sil >= 4 ? 4 : s.sil >= 2 ? 2 : 1) + 's.mp3' : await src(s.h);
      au.playbackRate = s.sil ? 1 : PREF.speed;
      await au.play();
    } catch (e) { if (P) { P.on = false; ui(); } }
    if ('mediaSession' in navigator) try {
      var x = q(); navigator.mediaSession.metadata = new MediaMetadata({ title: 'Question ' + (P.i + 1) + ' of ' + P.ids.length + (x ? ' · ' + (O.unit === 'Topic' ? topicName(x.c) : 'Chapter ' + x.c) : ''), artist: O.brand || 'Practice test', album: '🎧 Listen mode' });
      navigator.mediaSession.playbackState = 'playing';
    } catch (e) {}
  }
  function next() {
    if (!P) return;
    P.st++;
    if (P.st >= steps(P.ids[P.i]).length) { P.st = 0; P.i++; put(KEY + O.bank, { ids: P.ids, i: P.i }); }
    if (P.i >= P.ids.length) { P.on = false; put(KEY + O.bank, null); done(); return; }
    step();
  }
  function jump(d) { if (!P) return; P.i = Math.max(0, Math.min(P.ids.length - 1, P.i + d)); P.st = 0; P.on = true; put(KEY + O.bank, { ids: P.ids, i: P.i }); step(); }
  function pause() { if (!P) return; P.on = false; try { au.pause(); } catch (e) {} try { navigator.mediaSession.playbackState = 'paused'; } catch (e) {} ui(); }
  function resume() { if (!P) return; P.on = true; if (au && au.src && au.paused && au.currentTime > 0 && !au.ended) { au.play().catch(function () {}); try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {} ui(); } else step(); }
  function stop(keep) { if (au) { try { au.pause(); au.removeAttribute('src'); au.load(); } catch (e) {} } au = null; urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); urls = []; if (!keep) P = null; }
  function ui() {
    if (!R || !P) return;
    var x = q(), st = steps(P.ids[P.i])[P.st] || {}, reveal = st.k === 'a' || st.k === 'm' || st.k === 'gap';
    var ph = { q: '🔊 Listen to the question', think: '🤔 Answer in your head…', a: '✅ The answer', m: '📖 Read more', gap: '⏭ Next question' }[st.k] || '';
    var opts = '';
    if (x && x.t === 't') opts = '<div class="tl-o">True or false?' + (reveal ? ' <span class="ok">' + (x.a ? 'True' : 'False') + '</span>' : '') + '</div>';
    else if (x) opts = order(x).map(function (o, k) { var ok = o.i === 0 || (x.t === '2' && o.i === 1); return '<div class="tl-o"><b>' + LET[k] + '</b> ' + (reveal && ok ? '<span class="ok">' + esc(o.t) + ' ✓</span>' : esc(o.t)) + '</div>'; }).join('');
    R.innerHTML = CSS + '<button class="lu-back" id="tlBack">← Stop &amp; go back</button><div class="tl-h">🎧 Listen mode</div>' +
      '<div class="tl-pl"><div class="tl-meta">QUESTION ' + (P.i + 1) + ' OF ' + P.ids.length + (x ? ' · ' + (O.unit === 'Topic' ? esc(topicName(x.c)).toUpperCase() : 'CHAPTER ' + x.c) : '') + '</div>' +
      (x ? '<div class="tl-q">' + esc(x.q) + (x.t === '2' ? ' <span style="font-size:13px;color:#FFB81C">(choose two)</span>' : '') + '</div>' + opts : '') +
      '<span class="tl-ph">' + (P.on ? ph : '⏸ Paused') + '</span>' +
      (reveal && x && x.e ? '<div class="tl-ans">' + esc(x.e) + '</div>' : '') +
      '<div class="tl-bar"><i style="width:' + Math.round((P.i + (P.st ? 0.5 : 0)) / P.ids.length * 100) + '%"></i></div>' +
      '<div class="tl-ctl"><button id="tlPrev" aria-label="Previous question">⏮</button><button class="big" id="tlPP" aria-label="' + (P.on ? 'Pause' : 'Play') + '">' + (P.on ? '⏸' : '▶️') + '</button><button id="tlNext" aria-label="Next question">⏭</button></div></div>' +
      '<div class="tl-small" style="text-align:center">Speed ' + PREF.speed + '× · ' + PREF.pause + '-second pause' + (P.sleepAt ? ' · ⏰ stops at ' + new Date(P.sleepAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '') + '</div>';
    $('#tlBack', R).onclick = function () { stop(); choose(); };
    $('#tlPP', R).onclick = function () { if (P.on) pause(); else resume(); };
    $('#tlPrev', R).onclick = function () { jump(-1); };
    $('#tlNext', R).onclick = function () { jump(1); };
  }
  function done() {
    stop();
    R.innerHTML = CSS + '<div class="lu-card" style="text-align:center;padding:24px"><div style="font-size:44px">🎉</div><div class="tl-h">Well done!</div><div class="tl-sub">You listened to the whole set. Now try them for real in a practice test.</div><button class="tl-go" id="tlAgain">🎧 Listen to another set</button><button class="tl-go ghost" id="tlHome">← Back</button></div>';
    $('#tlAgain', R).onclick = choose; $('#tlHome', R).onclick = close;
    gt('listen_done');
  }
  window.TestListen = { open: open, stop: function () { stop(); } };
})();
