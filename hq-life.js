/*
 * Auntie Tobi HQ — 🔒 My 2027 plan (private to Seun's own admin login).
 * Track every goal (⬜ not started · 🔄 in progress · ✅ done), give it a target month and a note, follow up with a
 * monthly check-in and reflection, and edit anything (✏️ Edit plan). HQ Today shows a private check-in box.
 *
 *   HQLife.init({ api, toast, esc })   HQLife.view()   HQLife.todayBox() → Promise<html>   HQLife.bindToday(el, go)
 */
(function () {
  'use strict';
  var X = null, P = null, T = null, EDIT = false, E = null, OPEN = {};
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ST = { todo: '⬜', doing: '🔄', done: '✅' }, NEXT = { todo: 'doing', doing: 'done', done: 'todo' }, STN = { todo: 'Not started', doing: 'In progress', done: 'Done' };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function curMonth() { var d = new Date(); return d.getFullYear() < P.year ? 1 : d.getFullYear() > P.year ? 12 : d.getMonth() + 1; }
  function curQ() { return Math.floor((curMonth() - 1) / 3); }
  function prog(items) { var n = items.length, d = items.filter(function (i) { return i.status === 'done'; }).length, g = items.filter(function (i) { return i.status === 'doing'; }).length; return { n: n, d: d, g: g, p: n ? Math.round((d + g * 0.5) / n * 100) : 0 }; }
  function bar(p, c) { return '<div style="height:8px;border-radius:999px;background:#F1EFEA;overflow:hidden"><i style="display:block;height:100%;width:' + p + '%;background:' + (c || '#057A44') + ';border-radius:999px"></i></div>'; }
  function css() {
    return '<style>.lfw{max-width:860px}.lfh{background:#0F1E36;color:#fff;border-radius:18px;padding:16px 18px;margin-bottom:12px}.lfh h2{margin:0;color:#FFB81C;font-size:22px}.lfh .m{opacity:.85;font-size:13px}' +
      '.lfa{border:1px solid var(--line,#EEE9DD);border-radius:14px;background:#fff;margin-bottom:10px;overflow:hidden}.lfa>.hd{display:flex;gap:10px;align-items:center;padding:12px 14px;cursor:pointer}.lfa>.hd b{flex:1;font-size:15px}' +
      '.lfi{display:flex;gap:8px;align-items:flex-start;padding:8px 14px;border-top:1px solid #F3F1EC}.lfi .st{background:none;border:none;font-size:19px;cursor:pointer;padding:0;line-height:1.2}.lfi .tx{flex:1;min-width:0;font-size:14px}.lfi.done .tx{color:#6B7280;text-decoration:line-through}' +
      '.lfi .mo{font-size:11.5px;border:1px solid #E5E7EB;border-radius:6px;padding:1px 4px;background:#FAF8F3;width:auto}.lfi .nt{font-size:12.5px;color:#6B7280;margin-top:2px;white-space:pre-wrap}.lfi .nb{background:none;border:none;cursor:pointer;font-size:14px;padding:0 2px;opacity:.7}' +
      '.lfg{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}.lfq{border:1px solid #EEE9DD;border-radius:12px;padding:10px 12px;background:#fff;font-size:13px}.lfq.now{border-color:#057A44;box-shadow:0 0 0 2px #E6F4EC}' +
      '.lfe input,.lfe textarea,.lfe select{font-size:13.5px}.lfe .row{gap:6px;align-items:center}.lfsec{font-weight:800;font-size:15px;margin:18px 0 8px}</style>';
  }
  async function view() {
    $('#ttl').textContent = '🔒 My 2027 plan';
    $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap lfw"><p class="muted">Loading…</p></div>';
    try { var r = await Promise.all([X.api('lf-get', {}), X.api('lf-today', {})]); P = r[0]; T = r[1]; EDIT = false; draw(); }
    catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; }
  }
  async function refreshToday() { try { T = await X.api('lf-today', {}); } catch (e) {} }
  function draw() { if (EDIT) return drawEdit(); var y = window.scrollY;
    var track = P.areas.filter(function (a) { return a.kind === 'track'; }), score = P.areas.filter(function (a) { return a.kind === 'score'; }), lists = P.areas.filter(function (a) { return a.kind === 'list'; });
    var all = []; track.concat(score).forEach(function (a) { all = all.concat(a.items); });
    var g = prog(all), sc = prog([].concat.apply([], score.map(function (a) { return a.items; }))), m = curMonth(), q = curQ(), started = new Date().getFullYear() >= P.year;
    $('#topRight').innerHTML = '<button class="btn ghost" id="lfEd">✏️ Edit plan</button>';
    $('#view').innerHTML = '<div class="wrap lfw">' + css() +
      '<div class="lfh"><div class="m">🔒 Only you can see this · ' + P.year + '</div><h2>' + esc(P.theme || 'My ' + P.year + ' plan') + '</h2>' +
        '<div style="display:flex;gap:18px;flex-wrap:wrap;margin-top:10px;font-size:13px"><div style="flex:1;min-width:180px">Overall · <b>' + g.p + '%</b> (' + g.d + '/' + g.n + ' done)' + bar(g.p, '#FFB81C') + '</div><div style="flex:1;min-width:180px">🏆 Scorecard · <b>' + sc.d + '/' + sc.n + '</b>' + bar(sc.n ? Math.round(sc.d / sc.n * 100) : 0, '#FFB81C') + '</div></div>' +
        (P.declaration ? '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:13px;opacity:.9">📜 My declaration</summary><div style="font-size:14px;line-height:1.55;margin-top:6px;white-space:pre-wrap">' + esc(P.declaration) + '</div></details>' : '') + '</div>' +
      checkin(m, started) +
      (P.priorities.length ? '<div class="lfsec">🎯 Priorities</div><div class="lfg">' + P.priorities.map(function (p) { return '<div class="lfq"><b>' + esc(p.name) + '</b><div class="muted" style="font-size:12.5px">' + esc(p.goal) + '</div></div>'; }).join('') + '</div>' : '') +
      '<div class="lfsec">📋 My goals <span class="muted" style="font-weight:500;font-size:12.5px">· tap an area to open it</span></div>' + track.map(areaHtml).join('') +
      (score.length ? '<div class="lfsec">🏆 2027 scorecard · ' + sc.d + '/' + sc.n + '</div>' + score.map(areaHtml).join('') : '') +
      lists.map(function (a) { return '<div class="lfsec">' + esc(a.emoji) + ' ' + esc(a.name) + '</div><div class="card" style="padding:8px 14px"><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7">' + a.items.map(function (i) { return '<li>' + esc(i.text) + '</li>'; }).join('') + '</ul></div>'; }).join('') +
      '<div class="lfsec">🗺️ Quarterly roadmap</div><div class="lfg">' + P.roadmap.map(function (r, i) { return '<div class="lfq' + (i === q && started ? ' now' : '') + '"><b>' + r.q + ' · ' + esc(r.theme) + '</b>' + (i === q && started ? ' <span style="color:#057A44;font-weight:700">← now</span>' : '') + '<div class="muted" style="font-size:12.5px;margin-top:3px">' + esc(r.focus) + '</div></div>'; }).join('') + '</div>' +
      '<div class="lfsec">📅 Monthly focus</div><div class="lfg">' + P.months.map(function (x, i) { return '<div class="lfq' + (i + 1 === m && started ? ' now' : '') + '"><b>' + MON[i] + '</b> · ' + esc(x.personal) + '<div class="muted" style="font-size:12px">💚 ' + esc(x.business) + '</div></div>'; }).join('') + '</div>' +
      reflections() + '</div>';
    bind(); window.scrollTo(0, y);
  }
  function itemHtml(a, i) {
    var open = OPEN[i.id];
    return '<div class="lfi' + (i.status === 'done' ? ' done' : '') + '"><button class="st" data-lfst="' + a.id + '|' + i.id + '" title="' + STN[i.status] + ' — tap to change">' + ST[i.status] + '</button><div class="tx">' + esc(i.text) +
      (i.note && !open ? '<div class="nt">📝 ' + esc(i.note) + '</div>' : '') +
      (open ? '<textarea data-lfnote="' + a.id + '|' + i.id + '" rows="2" maxlength="600" style="width:100%;margin-top:4px;font-size:13px" placeholder="A note — what you did, who you spoke to, what’s next">' + esc(i.note) + '</textarea><div class="row" style="gap:6px;margin-top:4px"><button class="btn ghost" data-lfns="' + a.id + '|' + i.id + '" style="padding:3px 10px;font-size:12px">💾 Save note</button></div>' : '') + '</div>' +
      (a.kind !== 'score' ? '<select class="mo" data-lfmo="' + a.id + '|' + i.id + '" title="Target month"><option value="0">—</option>' + MON.map(function (n, k) { return '<option value="' + (k + 1) + '"' + (i.month === k + 1 ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' : '') +
      '<button class="nb" data-lfno="' + i.id + '" title="Note">📝</button></div>';
  }
  function areaHtml(a) {
    var g = prog(a.items), shut = OPEN['A' + a.id] !== true;   // areas start folded — tap one to open it
    return '<div class="lfa"><div class="hd" data-lfa="' + a.id + '"><span style="font-size:18px">' + esc(a.emoji) + '</span><b>' + esc(a.name) + '</b><span class="muted" style="font-size:12.5px">' + g.d + '/' + g.n + '</span><span style="width:70px">' + bar(g.p) + '</span><span class="muted">' + (shut ? '▸' : '▾') + '</span></div>' +
      (shut ? '' : (/^faith$/i.test(a.name) ? '<div class="lfi"><span>🙏🏾</span><span style="flex:1;font-size:13.5px">Your daily chapter, prayer list, fasts, church and gratitude live on their own page.</span><button class="btn primary sm" type="button" data-fagoto="1">Open My faith 2027</button></div>' : '') + (a.items.map(function (i) { return itemHtml(a, i); }).join('') || '<div class="lfi"><span class="muted" style="font-size:13px">No items yet — add some in ✏️ Edit plan.</span></div>')) + '</div>';
  }
  function checkin(m, started) {
    if (!T) return '';
    var f = P.months[m - 1] || {}, R = (P.reflections || {})[T.reflectMonth] || {};
    var li = function (i, late) { return '<div class="lfi"><button class="st" data-lfst="' + i.aid + '|' + i.id + '">' + ST[i.status] + '</button><div class="tx">' + esc(i.text) + ' <span class="muted" style="font-size:12px">· ' + esc(i.emoji) + ' ' + esc(i.area) + (late ? ' · was due ' + MON[i.month - 1] : '') + '</span></div></div>'; };
    return '<div class="card" style="padding:12px 0 6px;margin-bottom:10px"><div style="padding:0 14px"><b style="font-size:15px">🗓️ ' + (started ? 'This month: ' : 'Starting in ') + esc(T.monthName) + '</b><div class="muted" style="font-size:13px">Personal: <b>' + esc(f.personal) + '</b> · Business: ' + esc(f.business) + '</div></div>' +
      (T.overdue.length ? '<div style="padding:8px 14px 0;font-size:12.5px;font-weight:700;color:#B42318">⏰ Overdue</div>' + T.overdue.map(function (i) { return li(i, true); }).join('') : '') +
      '<div style="padding:8px 14px 0;font-size:12.5px;font-weight:700">Due in ' + esc(T.monthName) + '</div>' + (T.due.length ? T.due.map(function (i) { return li(i); }).join('') : '<div class="lfi"><span class="muted" style="font-size:13px">Nothing set for this month — give items a month below.</span></div>') +
      '<details style="padding:8px 14px"' + (started && !T.reflected ? '' : '') + '><summary style="cursor:pointer;font-size:13.5px;font-weight:700">✍️ ' + esc(T.monthName) + ' reflection' + (T.reflected ? ' ✓' : '') + '</summary>' +
        '<label style="font-size:12.5px;display:block;margin-top:8px">What went well?</label><textarea id="lfR1" rows="2" maxlength="1500" style="width:100%">' + esc(R.good) + '</textarea>' +
        '<label style="font-size:12.5px;display:block;margin-top:6px">What will I change?</label><textarea id="lfR2" rows="2" maxlength="1500" style="width:100%">' + esc(R.change) + '</textarea>' +
        '<label style="font-size:12.5px;display:block;margin-top:6px">What am I grateful for?</label><textarea id="lfR3" rows="2" maxlength="1500" style="width:100%">' + esc(R.grateful) + '</textarea>' +
        '<button class="btn primary" id="lfRs" style="margin-top:8px">💾 Save reflection</button></details></div>';
  }
  function reflections() {
    var ks = Object.keys(P.reflections || {}).sort().reverse(); if (!ks.length) return '';
    return '<div class="lfsec">📖 Past reflections</div>' + ks.map(function (k) { var r = P.reflections[k]; return '<details class="card" style="padding:10px 14px;margin-bottom:8px"><summary style="cursor:pointer;font-weight:700">' + new Date(k + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) + '</summary><div style="font-size:13.5px;white-space:pre-wrap;margin-top:6px">' +
      (r.good ? '<b>Went well:</b> ' + esc(r.good) + '\n' : '') + (r.change ? '<b>Change:</b> ' + esc(r.change) + '\n' : '') + (r.grateful ? '<b>Grateful for:</b> ' + esc(r.grateful) : '') + '</div></details>'; }).join('');
  }
  function find(key) { var p = key.split('|'), a = P.areas.filter(function (x) { return x.id === p[0]; })[0]; return { a: a, i: a && a.items.filter(function (x) { return x.id === p[1]; })[0], aid: p[0], tid: p[1] }; }
  async function upd(key, f, msg) {
    var r = find(key); if (!r.i) return;
    try { P = await X.api('lf-item', { aid: r.aid, tid: r.tid, f: f }); await refreshToday(); draw(); if (msg) X.toast(msg); } catch (e) { X.toast(e.message); }
  }
  function bind() {
    $('#lfEd').onclick = function () { EDIT = true; E = JSON.parse(JSON.stringify(P)); draw(); };
    $$('[data-lfst]').forEach(function (b) { b.onclick = function () { var r = find(b.dataset.lfst); if (!r.i) return; var n = NEXT[r.i.status]; upd(b.dataset.lfst, { status: n }, ST[n] + ' ' + STN[n]); }; });
    $$('[data-lfmo]').forEach(function (s) { s.onchange = function () { upd(s.dataset.lfmo, { month: +s.value }, s.value === '0' ? 'Month cleared' : '📅 Set for ' + MON[s.value - 1]); }; });
    $$('[data-lfno]').forEach(function (b) { b.onclick = function () { OPEN[b.dataset.lfno] = !OPEN[b.dataset.lfno]; draw(); }; });
    $$('[data-lfns]').forEach(function (b) { b.onclick = function () { var k = b.dataset.lfns, v = $('[data-lfnote="' + k + '"]').value; OPEN[k.split('|')[1]] = false; upd(k, { note: v }, '📝 Note saved'); }; });
    $$('[data-lfa]').forEach(function (h) { h.onclick = function () { var k = 'A' + h.dataset.lfa; OPEN[k] = OPEN[k] !== true; draw(); }; });
    if ($('#lfRs')) $('#lfRs').onclick = async function () {
      this.disabled = true;
      try { P = await X.api('lf-reflect', { month: T.reflectMonth, f: { good: $('#lfR1').value, change: $('#lfR2').value, grateful: $('#lfR3').value } }); await refreshToday(); draw(); X.toast('✍️ Reflection saved'); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }

  // ✏️ edit mode: everything is a field; Save sends the whole plan back
  function drawEdit() {
    var y = window.scrollY;
    $('#topRight').innerHTML = '<button class="btn ghost" id="lfCx">Cancel</button> <button class="btn primary" id="lfSv">💾 Save plan</button>';
    var mo = function (v) { return '<select data-f="month" style="width:auto"><option value="0">No month</option>' + MON.map(function (n, k) { return '<option value="' + (k + 1) + '"' + (v === k + 1 ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>'; };
    $('#view').innerHTML = '<div class="wrap lfw lfe">' + css() +
      '<div class="card" style="padding:12px 14px"><label>Theme</label><input id="eTh" value="' + esc(E.theme) + '" maxlength="120"><label style="margin-top:8px">Declaration</label><textarea id="eDe" rows="4" maxlength="1500">' + esc(E.declaration) + '</textarea></div>' +
      '<div class="lfsec">🎯 Priorities</div><div class="card" style="padding:8px 14px">' + E.priorities.map(function (p, k) { return '<div class="row" data-pr="' + k + '" style="margin:6px 0"><input data-f="name" value="' + esc(p.name) + '" maxlength="60" style="width:160px"><input data-f="goal" value="' + esc(p.goal) + '" maxlength="200" style="flex:1"><button class="btn ghost" data-prdel="' + k + '">✕</button></div>'; }).join('') + '<button class="btn ghost" id="prAdd" style="margin:6px 0">＋ Add a priority</button></div>' +
      '<div class="lfsec">📋 Areas and items</div>' + E.areas.map(function (a, k) {
        return '<div class="card" data-ar="' + k + '" style="padding:10px 14px;margin-bottom:10px"><div class="row" style="flex-wrap:wrap"><input data-f="emoji" value="' + esc(a.emoji) + '" maxlength="12" style="width:56px;text-align:center"><input data-f="name" value="' + esc(a.name) + '" maxlength="60" style="flex:1;min-width:160px;font-weight:700">' +
          '<select data-f="kind" style="width:auto"><option value="track"' + (a.kind === 'track' ? ' selected' : '') + '>📋 Goals to track</option><option value="score"' + (a.kind === 'score' ? ' selected' : '') + '>🏆 Scorecard</option><option value="list"' + (a.kind === 'list' ? ' selected' : '') + '>🛑 Simple list</option></select>' +
          '<button class="btn ghost" data-arup="' + k + '" title="Move up">↑</button><button class="btn ghost" data-ardn="' + k + '" title="Move down">↓</button><button class="btn ghost" data-ardel="' + k + '" title="Delete area">🗑️</button></div>' +
          a.items.map(function (i, j) { return '<div class="row" data-it="' + j + '" style="margin-top:6px;flex-wrap:wrap"><input data-f="text" value="' + esc(i.text) + '" maxlength="240" style="flex:1;min-width:200px">' + (a.kind === 'track' ? mo(i.month) : '') + '<button class="btn ghost" data-itup="' + k + '|' + j + '">↑</button><button class="btn ghost" data-itdel="' + k + '|' + j + '">✕</button></div>'; }).join('') +
          '<button class="btn ghost" data-itadd="' + k + '" style="margin-top:8px">＋ Add an item</button></div>';
      }).join('') + '<button class="btn ghost" id="arAdd">＋ Add an area</button>' +
      '<div class="lfsec">🗺️ Quarterly roadmap</div>' + E.roadmap.map(function (r, k) { return '<div class="card" data-rm="' + k + '" style="padding:8px 14px;margin-bottom:6px"><b>' + r.q + '</b><input data-f="theme" value="' + esc(r.theme) + '" maxlength="80" placeholder="Theme"><textarea data-f="focus" rows="2" maxlength="600" style="margin-top:4px">' + esc(r.focus) + '</textarea></div>'; }).join('') +
      '<div class="lfsec">📅 Monthly focus</div><div class="card" style="padding:8px 14px">' + E.months.map(function (x, k) { return '<div class="row" data-mn="' + k + '" style="margin:5px 0"><b style="width:40px">' + MON[k] + '</b><input data-f="personal" value="' + esc(x.personal) + '" maxlength="60" placeholder="Personal theme" style="flex:1"><input data-f="business" value="' + esc(x.business) + '" maxlength="80" placeholder="Business focus" style="flex:1"></div>'; }).join('') + '</div>' +
      '<div class="row" style="gap:8px;margin:16px 0 30px"><button class="btn primary" id="lfSv2">💾 Save plan</button><button class="btn ghost" id="lfCx2">Cancel</button></div></div>';
    bindEdit(); window.scrollTo(0, y);
  }
  function collect() {   // read every field back into E (so moving/adding keeps what was typed)
    E.theme = $('#eTh').value; E.declaration = $('#eDe').value;
    $$('[data-pr]').forEach(function (r) { var p = E.priorities[+r.dataset.pr]; p.name = $('[data-f="name"]', r).value; p.goal = $('[data-f="goal"]', r).value; });
    $$('[data-ar]').forEach(function (c) {
      var a = E.areas[+c.dataset.ar], hd = c.querySelector('.row'); a.emoji = $('[data-f="emoji"]', hd).value; a.name = $('[data-f="name"]', hd).value; a.kind = $('[data-f="kind"]', hd).value;
      $$('[data-it]', c).forEach(function (r) { var i = a.items[+r.dataset.it]; i.text = $('[data-f="text"]', r).value; var m = $('[data-f="month"]', r); if (m) i.month = +m.value; });
    });
    $$('[data-rm]').forEach(function (c) { var r = E.roadmap[+c.dataset.rm]; r.theme = $('[data-f="theme"]', c).value; r.focus = $('[data-f="focus"]', c).value; });
    $$('[data-mn]').forEach(function (c) { var x = E.months[+c.dataset.mn]; x.personal = $('[data-f="personal"]', c).value; x.business = $('[data-f="business"]', c).value; });
  }
  function bindEdit() {
    var swap = function (l, a, b) { if (b < 0 || b >= l.length) return; var t = l[a]; l[a] = l[b]; l[b] = t; };
    var re = function (fn) { return function () { collect(); fn(this); drawEdit(); }; };
    $('#lfCx').onclick = $('#lfCx2').onclick = function () { if (confirmLeave()) { EDIT = false; draw(); } };
    $('#lfSv').onclick = $('#lfSv2').onclick = save;
    $('#prAdd').onclick = re(function () { E.priorities.push({ name: '', goal: '' }); });
    $$('[data-prdel]').forEach(function (b) { b.onclick = re(function () { E.priorities.splice(+b.dataset.prdel, 1); }); });
    $('#arAdd').onclick = re(function () { E.areas.push({ name: 'New area', emoji: '🎯', kind: 'track', items: [] }); });
    $$('[data-ardel]').forEach(function (b) { b.onclick = function () { collect(); var a = E.areas[+b.dataset.ardel]; if (a.items.length && !window.confirm('Delete “' + a.name + '” and its ' + a.items.length + ' items?')) return; E.areas.splice(+b.dataset.ardel, 1); drawEdit(); }; });
    $$('[data-arup]').forEach(function (b) { b.onclick = re(function () { swap(E.areas, +b.dataset.arup, +b.dataset.arup - 1); }); });
    $$('[data-ardn]').forEach(function (b) { b.onclick = re(function () { swap(E.areas, +b.dataset.ardn, +b.dataset.ardn + 1); }); });
    $$('[data-itadd]').forEach(function (b) { b.onclick = re(function () { E.areas[+b.dataset.itadd].items.push({ text: '', status: 'todo', month: 0, note: '' }); }); });
    $$('[data-itdel]').forEach(function (b) { b.onclick = re(function () { var p = b.dataset.itdel.split('|'); E.areas[+p[0]].items.splice(+p[1], 1); }); });
    $$('[data-itup]').forEach(function (b) { b.onclick = re(function () { var p = b.dataset.itup.split('|'); swap(E.areas[+p[0]].items, +p[1], +p[1] - 1); }); });
  }
  function confirmLeave() { return window.confirm('Leave without saving your changes?'); }
  async function save() {
    collect();
    E.areas.forEach(function (a) { a.items = a.items.filter(function (i) { return String(i.text || '').trim(); }); });
    var b = $('#lfSv'); b.disabled = true;
    try { P = await X.api('lf-save', { plan: E }); EDIT = false; await refreshToday(); draw(); X.toast('💾 Plan saved'); } catch (e) { b.disabled = false; X.toast(e.message); }
  }

  // 🏠 a private check-in box on HQ Today
  async function todayBox() {
    var t; try { t = await X.api('lf-today', {}); } catch (e) { return ''; }
    var p = t.total ? Math.round(t.done / t.total * 100) : 0;
    return '<div class="card" style="margin:0 0 12px;padding:12px 14px"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><div><b>🔒 My ' + t.year + ' plan · ' + (t.started ? esc(t.monthName) : 'starts in January') + '</b><div class="muted" style="font-size:12.5px">' + esc(t.focus.personal || '') + (t.focus.business ? ' · 💚 ' + esc(t.focus.business) : '') + '</div></div><button class="btn ghost" data-lfopen style="padding:5px 10px;font-size:12.5px">Open my plan</button></div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:6px">' + t.done + '/' + t.total + ' done · 🏆 scorecard ' + t.score.d + '/' + t.score.n + ' · ' + t.due.length + ' due in ' + esc(t.monthName) + (t.overdue.length ? ' · <b style="color:#B42318">⏰ ' + t.overdue.length + ' overdue</b>' : '') + (t.started && !t.reflected && new Date().getDate() >= 25 ? ' · ✍️ time for this month’s reflection' : '') + '</div>' +
      '<div style="height:6px;border-radius:999px;background:#F1EFEA;overflow:hidden;margin-top:6px"><i style="display:block;height:100%;width:' + p + '%;background:#057A44"></i></div>' +
      (t.due.length ? '<div style="font-size:13px;margin-top:8px">' + t.due.slice(0, 3).map(function (i) { return (i.status === 'doing' ? '🔄 ' : '⬜ ') + esc(i.text); }).join('<br>') + (t.due.length > 3 ? '<br><span class="muted">+ ' + (t.due.length - 3) + ' more</span>' : '') + '</div>' : '') + '</div>';
  }
  function bindToday(el, go) { var b = el.querySelector('[data-lfopen]'); if (b) b.onclick = function () { go('life'); }; }

  window.HQLife = { init: function (x) { X = x; }, view: view, todayBox: todayBox, bindToday: bindToday };
})();
