/*
 * Auntie Tobi HQ — 🇬🇧 Life in the UK question review.
 * The app's practice questions (/lifeuk-q.json) each have a status: ✅ Verified (used in the app), 🔎 Needs review, 🕒 Outdated, ♊ Duplicate.
 * Here you can check the flagged ones, verify them, fix the wording or answers, or take a question out of the app.
 * Changes are saved in HQ and show in the app within a few minutes — no code change needed.
 * HQ calls HQLuq.init({ api, sheet, toast, esc }) once, then HQLuq.view() for the #luq page.
 */
(function () {
  'use strict';
  var X = null, BK = 'lifeuk', BANKS = {}, BANK = null, FIX = {}, F = { s: 'flag', c: 0, q: '' }, SHOW = 40;
  var SRC = { lifeuk: { name: '🇬🇧 Life in the UK', file: '/lifeuk-q.json', app: '/?lifeuk=1', cName: 'Chapter' }, drive: { name: '🚗 Driving Theory', file: '/drive-q.json', app: '/?drive=1', cName: 'Topic' } };
  var TOPICS = ['', 'Alertness', 'Attitude', 'Safety and your vehicle', 'Safety margins', 'Hazard awareness', 'Vulnerable road users', 'Other types of vehicle', 'Vehicle handling', 'Motorway rules', 'Rules of the road', 'Road and traffic signs', 'Essential documents', 'Incidents, accidents and emergencies', 'Vehicle loading'];
  function chN() { return BK === 'drive' ? TOPICS : CH; }
  var CH = ['', 'Values and principles', 'What is the UK?', 'History', 'Modern society', 'Government and law'];
  var ST = { v: ['✅', 'Verified', '#E3F2EA', '#05502E'], r: ['🔎', 'Needs review', '#FFF4DC', '#7A4B00'], o: ['🕒', 'Outdated', '#FDECEA', '#7A1A12'], d: ['♊', 'Duplicate', '#EEF0F3', '#3E4C59'] };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s); }
  function merged(q) { var f = FIX[q.id]; return f ? Object.assign({}, q, f) : q; }
  function stOf(q) { return (BK === 'drive' ? q.st : q.s) || 'v'; }
  function load() {
    return Promise.all([BANKS[BK] ? Promise.resolve(BANKS[BK]) : fetch(SRC[BK].file + '?v=' + Date.now()).then(function (r) { return r.json(); }), X.api('lq-fixes', { bank: BK })]).then(function (x) { BANKS[BK] = BANK = x[0]; FIX = x[1].fix || {}; });
  }
  function view() {
    $('#ttl').textContent = 'Quiz question review';
    $('#topRight').innerHTML = '<a class="btn ghost" href="' + SRC[BK].app + '" target="_blank" rel="noopener">👀 Open in the app</a>';
    $('#view').innerHTML = '<div class="card" style="max-width:980px"><div class="muted">Loading…</div></div>';
    load().then(draw).catch(function (e) { $('#view').innerHTML = '<div class="err">' + esc(e.message || 'Couldn’t load the questions.') + '</div>'; });
  }
  function list() {
    var q = F.q.trim().toLowerCase();
    return BANK.map(merged).filter(function (x) {
      var s = stOf(x);
      if (F.s === 'flag' && s === 'v') return false;
      if (F.s === 'changed' && !FIX[x.id]) return false;
      if (F.s === 'more' && !(x.m && x.ms !== 'v')) return false;
      if (F.s === 'moreok' && x.ms !== 'v') return false;
      if (ST[F.s] && s !== F.s) return false;
      if (F.c && x.c !== F.c) return false;
      if (q && (x.q + ' ' + (x.o || []).join(' ') + ' ' + x.e + ' ' + (x.m || '') + ' #' + x.id).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function ans(x) { return x.t === 't' ? (x.a ? 'True' : 'False') : x.t === '2' ? x.o[0] + ' + ' + x.o[1] : x.o[0]; }
  function chip(s) { var t = ST[s]; return '<span style="display:inline-block;font-size:12px;font-weight:800;border-radius:8px;padding:2px 8px;background:' + t[2] + ';color:' + t[3] + '">' + t[0] + ' ' + t[1] + '</span>'; }
  function draw() {
    var all = BANK.map(merged), cnt = { v: 0, r: 0, o: 0, d: 0 }; all.forEach(function (x) { cnt[stOf(x)]++; });
    var L = list(), more = L.length > SHOW;
    $('#view').innerHTML = '<div style="max-width:1020px"><style>#luqR .card{margin-bottom:12px}#luqR .lq{border-top:1px solid #EEE9DD;padding:12px 0}#luqR .lq:first-child{border-top:0}</style><div id="luqR">' +
      '<div class="row" style="gap:8px;margin-bottom:12px">' + Object.keys(SRC).map(function (k) { return '<button class="btn ' + (k === BK ? 'primary' : 'ghost') + '" data-bk="' + k + '">' + SRC[k].name + '</button>'; }).join('') + '</div>' +
      '<div class="card"><div class="row" style="gap:8px">' + ['v', 'r', 'o', 'd'].map(function (s) { return '<button class="btn ghost sm" data-fs="' + s + '">' + ST[s][0] + ' ' + ST[s][1] + ' <b>' + cnt[s] + '</b></button>'; }).join('') + '</div>' +
      '<div class="muted" style="font-size:13px;margin-top:8px">Only ✅ Verified questions are used in the app (practice, mock exams and quiz videos). The others are kept here until someone checks them against ' + (BK === 'drive' ? 'The Highway Code, Know your traffic signs or GOV.UK' : 'the handbook or GOV.UK') + '. ' + Object.keys(FIX).length + ' question' + (Object.keys(FIX).length === 1 ? ' has' : 's have') + ' HQ changes.</div>' + moreBar(all) + '<div id="lqLa"></div><div id="lqPass"></div></div>' +
      '<div class="card"><div class="row" style="gap:8px">' +
      '<select id="lqS" style="width:auto"><option value="flag"' + (F.s === 'flag' ? ' selected' : '') + '>Flagged (not verified)</option><option value="all"' + (F.s === 'all' ? ' selected' : '') + '>All questions</option><option value="changed"' + (F.s === 'changed' ? ' selected' : '') + '>Changed in HQ</option>' + (BK === 'lifeuk' ? '<option value="more"' + (F.s === 'more' ? ' selected' : '') + '>📖 Read more to check</option><option value="moreok"' + (F.s === 'moreok' ? ' selected' : '') + '>📖 Read more checked</option>' : '') + '' + ['v', 'r', 'o', 'd'].map(function (s) { return '<option value="' + s + '"' + (F.s === s ? ' selected' : '') + '>' + ST[s][1] + '</option>'; }).join('') + '</select>' +
      '<select id="lqC" style="width:auto"><option value="0">All ' + SRC[BK].cName.toLowerCase() + 's</option>' + chN().slice(1).map(function (n, i) { var c = i + 1; return '<option value="' + c + '"' + (F.c === c ? ' selected' : '') + '>' + c + '. ' + n + '</option>'; }).join('') + '</select>' +
      '<input id="lqQ" placeholder="Search words or #number" value="' + esc(F.q) + '" style="flex:1;min-width:180px"></div>' +
      '<div style="margin-top:6px">' + (L.length ? L.slice(0, SHOW).map(row).join('') : '<div class="muted" style="padding:10px 0">' + (F.s === 'flag' ? '🎉 Nothing flagged — every question is verified.' : 'No questions match.') + '</div>') + '</div>' +
      (more ? '<button class="btn ghost" id="lqMore">Show more (' + (L.length - SHOW) + ' more)</button>' : '') + '</div></div></div>';
    $$('[data-bk]').forEach(function (b) { b.onclick = function () { if (BK === b.dataset.bk) return; BK = b.dataset.bk; F = { s: 'flag', c: 0, q: '' }; SHOW = 40; view(); }; });
    $$('[data-fs]').forEach(function (b) { b.onclick = function () { F.s = b.dataset.fs; SHOW = 40; draw(); }; });
    $('#lqS').onchange = function () { F.s = this.value; SHOW = 40; draw(); };
    $('#lqC').onchange = function () { F.c = +this.value; SHOW = 40; draw(); };
    $('#lqQ').oninput = function () { F.q = this.value; clearTimeout(window.__lqT); window.__lqT = setTimeout(function () { var p = $('#lqQ').selectionStart; draw(); var i = $('#lqQ'); i.focus(); i.setSelectionRange(p, p); }, 250); };
    if ($('#lqCopy')) $('#lqCopy').onclick = copyCheck;
    laCard(); passCard();
    if ($('#lqToCheck')) $('#lqToCheck').onclick = function () { F.s = 'more'; SHOW = 40; draw(); };
    $$('[data-mok]').forEach(function (b) { b.onclick = function () { set(+b.dataset.mok, { ms: 'v' }, '📖 Read more checked — it now shows in the app'); }; });
    if ($('#lqMore')) $('#lqMore').onclick = function () { SHOW += 40; draw(); };
    $$('[data-ok]').forEach(function (b) { b.onclick = function () { set(+b.dataset.ok, { s: 'v' }, '✅ Verified — it’s now used in the app'); }; });
    $$('[data-ed]').forEach(function (b) { b.onclick = function () { edit(+b.dataset.ed); }; });
    $$('[data-st]').forEach(function (s) { s.onchange = function () { set(+s.dataset.st, { s: s.value }, 'Status saved'); }; });
    $$('[data-rs]').forEach(function (b) { b.onclick = function () { if (confirm('Undo all HQ changes to question #' + b.dataset.rs + '?')) X.api('lq-set', { bank: BK, id: +b.dataset.rs, reset: true }).then(function () { delete FIX[b.dataset.rs]; draw(); X.toast('↩️ Back to the original'); }).catch(function (e) { X.toast(e.message); }); }; });
  }
  function row(x) {
    var s = stOf(x), opts = x.t === 't' ? '<b style="color:#057A44">✓ ' + (x.a ? 'True' : 'False') + '</b>' : x.o.map(function (o, i) { return (x.t === '2' ? i < 2 : i === 0) ? '<b style="color:#057A44">✓ ' + esc(o) + '</b>' : esc(o); }).join(' · ');
    return '<div class="lq"><div class="row" style="gap:6px;align-items:center"><b class="muted" style="font-size:12.5px">#' + x.id + ' · ' + (BK === 'drive' ? 'Topic ' + x.c + ' ' + chN()[x.c] : 'Ch ' + x.c) + ' · ' + (x.t === 't' ? 'True/False' : x.t === '2' ? 'Choose two' : 'Choose one') + (x.g ? ' · 🛑 sign: ' + esc(x.g) : '') + (x.rv ? ' · checked ' + esc(x.rv) : '') + '</b>' + chip(s) + (FIX[x.id] ? '<span class="muted" style="font-size:12px">✏️ changed in HQ</span>' : '') + '</div>' +
      '<div style="font-weight:700;margin-top:4px">' + esc(x.q) + '</div><div style="font-size:13.5px;margin-top:3px">' + opts + '</div>' +
      '<div class="muted" style="font-size:13px;margin-top:3px">' + esc(x.e) + (x.x ? ' <span style="color:#7A5300">🕒 ' + esc(x.x) + '</span>' : '') + '</div>' +
      (x.m ? '<div style="font-size:13px;margin-top:5px;background:' + (x.ms === 'v' ? '#EEF7F1' : '#FFF8E6') + ';border-radius:8px;padding:6px 9px"><b>📖 Read more ' + (x.ms === 'v' ? '✅ checked, shown in the app' : '⏳ not checked yet, hidden') + ':</b> ' + esc(x.m) + '</div>' : '') +
      '<div class="row" style="gap:6px;margin-top:6px">' + (s !== 'v' ? '<button class="btn primary sm" data-ok="' + x.id + '">✅ Verify</button>' : '') + (x.m && x.ms !== 'v' ? '<button class="btn ghost sm" data-mok="' + x.id + '">📖 Read more is right</button>' : '') + '<button class="btn ghost sm" data-ed="' + x.id + '">✏️ Edit</button>' +
      '<select data-st="' + x.id + '" style="width:auto;padding:5px 8px;font-size:13px">' + ['v', 'r', 'o', 'd'].map(function (k) { return '<option value="' + k + '"' + (k === s ? ' selected' : '') + '>' + ST[k][0] + ' ' + ST[k][1] + '</option>'; }).join('') + '</select>' +
      (FIX[x.id] ? '<button class="btn ghost sm" data-rs="' + x.id + '">↩️ Undo HQ changes</button>' : '') + '</div></div>';
  }
  function set(id, patch, msg) { return X.api('lq-set', { bank: BK, id: id, patch: patch }).then(function (r) { FIX[id] = r.fix; draw(); X.toast(msg); }).catch(function (e) { X.toast(e.message); }); }
  function edit(id) {
    var x = merged(BANK.filter(function (q) { return q.id === id; })[0]);
    var lab = x.t === '2' ? ['Correct answer 1', 'Correct answer 2', 'Wrong answer', 'Wrong answer'] : ['Correct answer', 'Wrong answer', 'Wrong answer', 'Wrong answer'];
    var s = X.sheet('<h3 style="margin:0 0 8px">✏️ Question #' + id + '</h3>' +
      '<label>Question</label><textarea id="eQ" rows="3">' + esc(x.q) + '</textarea>' +
      (x.t === 't' ? '<label>Answer</label><select id="eA"><option value="1"' + (x.a ? ' selected' : '') + '>True</option><option value="0"' + (x.a ? '' : ' selected') + '>False</option></select>'
        : x.o.map(function (o, i) { return '<label>' + lab[i] + '</label><input data-eo="' + i + '" value="' + esc(o) + '">'; }).join('') + '<div class="muted" style="font-size:12.5px;margin-top:4px">Keep the correct answer about the same length as the others, and make the wrong answers believable.</div>') +
      '<label>Explanation (shown after answering)</label><textarea id="eE" rows="2">' + esc(x.e) + '</textarea>' +
      (BK === 'lifeuk' ? '<label>📖 Read more (extra background, only from the handbook)</label><textarea id="eM" rows="4">' + esc(x.m || '') + '</textarea><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="eMs" style="width:auto"' + (x.ms === 'v' ? ' checked' : '') + '> Checked against the handbook — show it in the app</label>' : '') +
      '<label>“Now” note (optional — if things have changed since the handbook)</label><input id="eX" value="' + esc(x.x || '') + '">' +
      '<div class="row" style="gap:8px"><div><label>' + SRC[BK].cName + '</label><select id="eC">' + chN().slice(1).map(function (n, i) { var c = i + 1; return '<option value="' + c + '"' + (c === x.c ? ' selected' : '') + '>' + c + '. ' + n + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Status</label><select id="eS">' + ['v', 'r', 'o', 'd'].map(function (k) { return '<option value="' + k + '"' + (k === stOf(x) ? ' selected' : '') + '>' + ST[k][0] + ' ' + ST[k][1] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="eOk">Save</button><button class="btn ghost" id="eX2">Cancel</button></div>');
    $('#eX2', s).onclick = function () { s.remove(); };
    $('#eOk', s).onclick = function () {
      var p = { q: $('#eQ', s).value, e: $('#eE', s).value, x: $('#eX', s).value, c: +$('#eC', s).value, s: $('#eS', s).value };
      if ($('#eM', s)) { p.m = $('#eM', s).value; p.ms = $('#eMs', s).checked ? 'v' : 'n'; }
      if (x.t === 't') p.a = $('#eA', s).value === '1'; else p.o = $$('[data-eo]', s).map(function (i) { return i.value; });
      X.api('lq-set', { bank: BK, id: id, patch: p }).then(function (r) { FIX[id] = r.fix; s.remove(); draw(); X.toast('Saved — the app updates within a few minutes'); }).catch(function (e) { X.toast(e.message); });
    };
  }
  // 📖 Read more: copy the next 50 unchecked ones (with their questions) to paste into a fact-check
  function moreBar(all) {
    if (BK !== 'lifeuk') return '';
    var has = all.filter(function (x) { return x.m && stOf(x) === 'v'; }), ok = has.filter(function (x) { return x.ms === 'v'; }).length;
    if (!has.length) return '';
    return '<div class="row" style="gap:8px;align-items:center;margin-top:10px;border-top:1px solid #EEE9DD;padding-top:10px"><b>📖 Read more</b><span class="muted" style="font-size:13px">' + ok + ' checked and shown in the app · ' + (has.length - ok) + ' waiting to be checked</span>' +
      (has.length - ok ? '<button class="btn ghost sm" id="lqToCheck">See the ones to check</button><button class="btn primary sm" id="lqCopy">📋 Copy 50 to check' + (F.c ? ' (Chapter ' + F.c + ')' : '') + '</button>' : '') + '</div>';
  }
  function copyCheck() {
    var todo = BANK.map(merged).filter(function (x) { return x.m && x.ms !== 'v' && stOf(x) === 'v' && (!F.c || x.c === F.c); }).slice(0, 50);
    if (!todo.length) return X.toast('Nothing left to check 🎉');
    var t = 'Please fact-check these Life in the UK practice questions and their "Read more" notes against the official handbook, Life in the United Kingdom: A Guide for New Residents (3rd edition).\n' +
      'GOV.UK confirms that candidates are tested only on information contained in the official handbook, so the answer, the explanation and the Read more must only contain facts that are in the handbook.\n' +
      'For each one, tell me: ✅ correct as written, or ✏️ what to change (and why). Flag anything that is not in the handbook, even if it is true. Keep my #numbers.\n\n' +
      todo.map(function (x) { return '#' + x.id + ' (Chapter ' + x.c + ': ' + CH[x.c] + ')\nQ: ' + x.q + '\nAnswer: ' + ans(x) + '\nExplanation: ' + x.e + '\nRead more: ' + x.m; }).join('\n\n');
    var done = function () { X.toast('📋 Copied ' + todo.length + ' — paste them into your fact-check, then send me the results'); };
    try { navigator.clipboard.writeText(t).then(done, function () { prompt('Copy this:', t); }); } catch (e) { prompt('Copy this:', t); }
  }
  // ───── 🎧 Listen mode audio: each checked question recorded once with the Quiz video voice ─────
  var LA = null, LASTOP = false, LABUSY = false;
  var LET = ['A', 'B', 'C', 'D'];
  // options in a fixed mixed-up order per question (the correct one is first in the file, so it mustn't always be A)
  function laOrder(x) { var o = x.o.map(function (t, i) { return { t: t, i: i }; }), seed = x.id * 9301 + 49297; for (var i = o.length - 1; i > 0; i--) { seed = (seed * 9301 + 49297) % 233280; var j = Math.floor(seed / 233280 * (i + 1)); var tmp = o[i]; o[i] = o[j]; o[j] = tmp; } return o; }
  function dot(t) { t = String(t || '').trim(); return /[.?!…]$/.test(t) ? t : t + '.'; }
  function laScript(x) {
    if (x.t === 't') return { q: 'True or false? ' + dot(x.q), a: (x.a ? 'That’s true. ' : 'That’s false. ') + String(x.e || '').replace(/^\s*(true|false)[.!,:]?\s*/i, ''), m: x.m && x.ms === 'v' ? 'Read more. ' + x.m : '' };
    var o = laOrder(x), list = o.map(function (y, k) { return LET[k] + ': ' + y.t.replace(/[.]$/, ''); }).join('. ');
    var right = o.map(function (y, k) { return { k: k, y: y }; }).filter(function (z) { return z.y.i === 0 || (x.t === '2' && z.y.i === 1); });
    var q = dot(x.q) + (x.t === '2' ? ' Choose two answers. ' : ' ') + list + '.';
    var a = (x.t === '2' ? 'The answers are ' + right.map(function (z) { return LET[z.k]; }).join(' and ') + ': ' + right.map(function (z) { return z.y.t.replace(/[.]$/, ''); }).join(', and ') + '. ' : 'The answer is ' + LET[right[0].k] + ': ' + dot(right[0].y.t) + ' ') + (x.e || '');
    return { q: q, a: a, m: x.m && x.ms === 'v' ? 'Read more. ' + x.m : '' };
  }
  function laFp(sc) { var s = sc.q + '|' + sc.a + '|' + sc.m, h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length.toString(36); }
  // a question that needs its road sign picture can't be listened to
  // ⭐ Pass Pack (both tests): the limits switch, the two Stripe Payment Links, and sales
  var PASS = null, PSALES = null;
  function passCard() {
    var box = $('#lqPass'); if (!box) return;
    var site = BK === 'drive' ? 'https://ukdrivingtheorytest.auntietobi.co.uk/' : 'https://lifeinuktest.auntietobi.co.uk/';
    var money = function (p) { return '£' + (p / 100).toFixed(2); };
    var paint = function () {
      if (!PASS) { box.innerHTML = '<div class="muted" style="font-size:13px;margin-top:10px">⭐ Checking the Pass Pack…</div>'; return; }
      var L = PASS.links || {}, ready = !!(L.lifeuk && L.lifeuk.url && L.drive && L.drive.url);
      var row = function (b, label) { var l = L[b] || {}; return '<label style="display:block;font-size:13px;font-weight:700;margin:8px 0 3px">' + label + '</label><div class="row" style="gap:6px"><input id="lqPL_' + b + '" value="' + esc(l.url || '') + '" placeholder="https://buy.stripe.com/…" style="flex:1;min-width:0">' + (l.url ? (l.id ? '<span title="Found in your Stripe account" style="align-self:center;font-size:13px;color:#05502E">✓ linked</span>' : '<span title="Payments from this link are recognised by the tag the site adds" style="align-self:center;font-size:13px;color:#7A5A00">✓ saved</span>') : '') + '</div>'; };
      var S = PSALES;
      box.innerHTML = '<div style="margin-top:10px;border-top:1px solid #EEE9DD;padding-top:10px">' +
        '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>⭐ Pass Pack</b>' +
        '<span style="border-radius:999px;padding:3px 10px;font-size:13px;font-weight:700;background:' + (PASS.on ? '#E3F2EA;color:#05502E' : '#EEF0F3;color:#3E4C59') + '">' + (PASS.on ? 'Limits on' : 'Limits off — everything free') + '</span>' +
        '<button class="btn ' + (PASS.on ? 'ghost' : 'primary') + ' sm" id="lqPassT"' + (!PASS.on && !ready ? ' disabled title="Paste both Payment Links first"' : '') + '>' + (PASS.on ? 'Switch limits off' : 'Switch limits on') + '</button>' +
        '<a class="btn ghost sm" href="' + site + '?passpreview=1" target="_blank" rel="noopener">👀 Preview the limits</a></div>' +
        '<div class="muted" style="font-size:13px;margin-top:6px">When on, both tests (websites and app) give 20 free practice questions a day and 1 free mock test; the Pass Pack (£4.99, 6 months) unlocks the rest. Saved progress, the study plan, Listen mode and video quizzes stay free.</div>' +
        '<details style="margin-top:8px"' + (ready ? '' : ' open') + '><summary style="cursor:pointer;font-weight:700;font-size:14px">💳 Stripe Payment Links' + (ready ? ' ✓' : ' — paste them here') + '</summary>' +
        '<div class="muted" style="font-size:13px;margin:6px 0">In Stripe: one Payment Link per test, £4.99 one-off. <b>After payment</b> → redirect to<br><code>https://lifeinuktest.auntietobi.co.uk/practice?paid={CHECKOUT_SESSION_ID}</code><br><code>https://ukdrivingtheorytest.auntietobi.co.uk/practice?paid={CHECKOUT_SESSION_ID}</code><br>and tick “Require customers to accept your terms of service”.</div>' +
        row('lifeuk', '🇬🇧 Life in the UK Pass Pack link') + row('drive', '🚗 Driving Theory Pass Pack link') +
        '<button class="btn primary sm" id="lqPLsave" style="margin-top:8px">Save links</button></details>' +
        (S ? '<div style="margin-top:10px;font-size:13.5px"><b>Sales</b> · today ' + (S.today.lifeuk + S.today.drive) + ' · this month ' + (S.month.lifeuk + S.month.drive) + ' (' + money(S.takingsMonth) + ') · packs running: 🇬🇧 ' + S.running.lifeuk + ' · 🚗 ' + S.running.drive +
          (S.recent.length ? '<details style="margin-top:4px"><summary style="cursor:pointer">Latest ' + S.recent.length + '</summary><div style="margin-top:4px">' + S.recent.map(function (x) { return '<div style="padding:3px 0;border-bottom:1px solid #F1EEE6">' + esc(new Date(x.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + ' · ' + (x.bank === 'drive' ? '🚗' : '🇬🇧') + ' ' + esc(x.email) + ' · ' + money(x.amount || 0) + (x.refunded ? ' · <b style="color:#B42318">refunded</b>' : '') + '</div>'; }).join('') + '</div></details>' : '') + '</div>' : '') +
        '</div>';
      $('#lqPassT', box).onclick = function () {
        var on = !PASS.on;
        if (on && !confirm('Switch the Pass Pack limits on for everyone? Free users will get 20 practice questions a day and 1 mock test.')) return;
        X.api('lq-pass-save', { on: on }).then(function (c) { PASS = c; X.toast(on ? '⭐ Pass Pack limits are on' : 'Pass Pack limits are off — everything is free'); paint(); }).catch(function (e) { X.toast(e.message || 'Couldn’t save'); });
      };
      $('#lqPLsave', box).onclick = function () {
        var b = this; b.disabled = true;
        X.api('lq-pass-save', { links: { lifeuk: $('#lqPL_lifeuk', box).value.trim(), drive: $('#lqPL_drive', box).value.trim() } })
          .then(function (c) { PASS = c; X.toast('💳 Payment Links saved'); paint(); }).catch(function (e) { b.disabled = false; X.toast(e.message || 'Couldn’t save'); });
      };
    };
    paint();
    if (!PASS) X.api('lq-pass-get', {}).then(function (c) { PASS = c; paint(); }).catch(function (e) { box.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
    if (!PSALES) X.api('lq-pass-sales', {}).then(function (c) { PSALES = c; paint(); }).catch(function () {});
  }
  function laOk(x) { return !(x.g && /this sign|this road marking|this marking|this picture|shown|these signs/i.test(x.q)); }
  function laTodo() {
    var all = BANK.map(merged).filter(function (x) { return stOf(x) === 'v' && laOk(x); }), todo = [];
    all.forEach(function (x) { var sc = laScript(x), fp = laFp(sc); if (!LA || LA.items[x.id] !== fp) todo.push({ id: x.id, t: fp, q: sc.q, a: sc.a, m: sc.m }); });
    return { all: all.length, todo: todo };
  }
  function laCard() {
    var box = $('#lqLa'); if (!box) return;
    var paint = function () {
      if (!LA) { box.innerHTML = '<div class="muted" style="font-size:13px;margin-top:10px">🎧 Checking Listen mode audio…</div>'; return; }
      var t = laTodo(), done = t.all - t.todo.length, V = (LA.voices && LA.voices.voices) || [], cr = LA.voices && LA.voices.credits;
      var chars = t.todo.reduce(function (a, x) { return a + x.q.length + x.a.length + x.m.length; }, 0);
      box.innerHTML = '<div style="margin-top:10px;border-top:1px solid #EEE9DD;padding-top:10px"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>🎧 Listen mode audio</b><span class="muted" style="font-size:13px">' + done + ' of ' + t.all + ' questions recorded' + (t.todo.length ? ' · ' + t.todo.length + ' to record (about ' + Math.round(chars / 1000) + 'k ElevenLabs characters' + (cr ? ', ' + Math.round(cr.left / 1000) + 'k left this month' : '') + ')' : ' ✅') + '</span></div>' +
        (LA.voices && LA.voices.ready ? '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px"><select id="laV" style="width:auto">' + V.map(function (v) { return '<option value="' + esc(v.id) + '"' + (v.id === LA.voice ? ' selected' : '') + '>' + esc(v.name + (v.accent ? ' · ' + v.accent : '')) + '</option>'; }).join('') + '</select>' +
          '<select id="laM" style="width:auto"><option value="flash"' + (LA.model !== 'natural' ? ' selected' : '') + '>Quick voice (fewer credits)</option><option value="natural"' + (LA.model === 'natural' ? ' selected' : '') + '>Most natural</option></select>' +
          (t.todo.length ? '<button class="btn primary sm" id="laGo">' + (LABUSY ? '⏸ Stop recording' : '🎙️ Record ' + t.todo.length + ' question' + (t.todo.length === 1 ? '' : 's')) + '</button>' : '') + '<span class="muted" id="laMsg" style="font-size:13px"></span></div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:4px">Uses the same voice as your Quiz videos. Only ✅ Verified questions' + (BK === 'lifeuk' ? ' (and checked 📖 Read mores)' : ' (not the ones that need a road sign picture)') + ' are recorded; a question you change here is recorded again. Changing the voice records everything again.</div>'
          : '<div class="muted" style="font-size:13px;margin-top:6px">The ElevenLabs voice isn’t set up — see ⚙️ in Quiz videos.</div>') + '</div>';
      var g = $('#laGo'); if (g) g.onclick = function () { if (LABUSY) { LASTOP = true; g.textContent = 'Stopping…'; return; } record(); };
      var v = $('#laV'); if (v) v.onchange = function () { if (LA.items && Object.keys(LA.items).length && !confirm('Use this voice for Listen mode? Every question will need recording again.')) { v.value = LA.voice; return; } LA.voice = v.value; LA.items = {}; paint(); };
      var m = $('#laM'); if (m) m.onchange = function () { LA.model = m.value; LA.items = {}; paint(); };
    };
    async function record() {
      LABUSY = true; LASTOP = false; paint();
      var t = laTodo().todo, n = 0, fail = '';
      for (var i = 0; i < t.length && !LASTOP; i += 3) {
        try { var r = await X.api('la-make', { bank: BK, items: t.slice(i, i + 3), voice: LA.voice, model: LA.model }); LA.items = r.items; n += r.made; }
        catch (e) { fail = e.message; break; }
        var msg = $('#laMsg'); if (msg) msg.textContent = '🎙️ ' + n + ' of ' + t.length + ' recorded…';
      }
      LABUSY = false; paint();
      X.toast(fail ? '⚠️ ' + fail : LASTOP ? '⏸ Stopped — ' + n + ' recorded' : '🎧 ' + n + ' question' + (n === 1 ? '' : 's') + ' recorded for Listen mode');
    }
    if (LA && LA.bank === BK) return paint();
    LA = null; paint();
    var bk0 = BK;
    Promise.all([X.api('la-status', { bank: BK }), X.api('qv-prefs').catch(function () { return {}; })]).then(function (r) {
      if (bk0 !== BK) return;
      LA = r[0]; LA.bank = BK;
      if (!LA.voice) { var p = r[1] && r[1].prefs && r[1].prefs.byBank && (r[1].prefs.byBank[BK] || r[1].prefs.byBank.lifeuk); LA.voice = (p && p.voice) || (LA.voices.voices && LA.voices.voices[0] && LA.voices.voices[0].id) || ''; LA.model = (p && p.model) || 'flash'; }
      paint();
    }).catch(function (e) { box.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; });
  }
  function init(x) { X = x; }
  window.HQLuq = { init: init, view: view };
})();
