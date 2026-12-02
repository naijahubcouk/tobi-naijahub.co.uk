/*
 * Auntie Tobi HQ — ✅ Monthly plan. A month's goals, daily routine, weekly jobs, day-by-day jobs and scoreboard,
 * ticked off and edited in HQ. HQ calls HQPlan.init({ api, sheet, toast, esc, me, names, team, isAdmin, go }) then
 * HQPlan.view() for the #plan page and HQPlan.todayBox() for the card on 🏠 Today.
 */
(function () {
  'use strict';
  var X = null, P = null, M = '', TAB = 'today', MINE = false, OPEN = {}, busy = false;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], DN = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dt(d) { return new Date(d + 'T12:00:00Z'); }
  function wk(d) { return DAYS[(dt(d).getUTCDay() + 6) % 7]; }
  function nice(d, long) { return dt(d).toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' }); }
  function mName(m) { return dt(m + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  function addMonth(m, n) { var y = +m.slice(0, 4), mm = +m.slice(5) + n; while (mm > 12) { mm -= 12; y++; } while (mm < 1) { mm += 12; y--; } return y + '-' + String(mm).padStart(2, '0'); }
  function daysOf(m) { var y = +m.slice(0, 4), mm = +m.slice(5), n = new Date(Date.UTC(y, mm, 0)).getUTCDate(), a = []; for (var i = 1; i <= n; i++) a.push(m + '-' + String(i).padStart(2, '0')); return a; }
  function who(e) { if (!e) return ''; var n = (X.names && X.names[e]) || (X.team && X.team.names && X.team.names[e]) || e.split('@')[0]; return n; }
  function people() { var l = [X.me].concat((X.team && X.team.emails) || []); return l.filter(function (e, i) { return e && l.indexOf(e) === i; }); }
  function mine(j) { return !MINE || !j.who || j.who === X.me; }

  async function view() {
    $('#ttl').textContent = 'Monthly plan';
    $('#topRight').innerHTML = '';
    if (!M) M = todayKey().slice(0, 7);
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    await load();
  }
  async function load() {
    try { var r = await X.api('pl-get', { month: M }); P = r.plan; P0prev = r.prev; } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    draw();
  }
  var P0prev = '';
  async function change(op, args, msg) {
    if (busy) return; busy = true;
    try { var r = await X.api('pl-change', { month: M, op: op, args: args }); P = r.plan; if (msg) X.toast(msg); } catch (e) { X.toast(e.message); }
    busy = false;
    if (!$('#plBody') && BOX && document.body.contains(BOX)) renderBox(); else draw();
  }

  function head() {
    return css() + '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><button class="btn ghost sm" id="plPrev" title="Previous month">‹</button><b style="font-size:18px;min-width:150px;text-align:center">' + mName(M) + '</b><button class="btn ghost sm" id="plNext" title="Next month">›</button>' +
      (M !== todayKey().slice(0, 7) ? '<button class="btn ghost sm" id="plNow">This month</button>' : '') + '</div>';
  }
  function draw() {
    var h = '<div class="wrap" style="max-width:920px">' + head();
    if (!P) {
      h += '<div class="card" style="text-align:center;padding:26px"><div style="font-size:34px">🗓️</div><h2 style="margin:6px 0">No plan for ' + mName(M) + ' yet</h2>' +
        (P0prev ? '<p class="muted">Copies the daily routine, weekly jobs, goal names and scoreboard rows from ' + mName(P0prev) + '. Jobs not done there come across to the 1st.</p><button class="btn primary" id="plStart">🗓️ Start ' + mName(M).split(' ')[0] + ' plan</button>'
          : '<p class="muted">Start an empty plan, then add your goals, routine and jobs.</p><button class="btn primary" id="plStart">🗓️ Start ' + mName(M).split(' ')[0] + ' plan</button>') + '</div></div>';
      $('#view').innerHTML = h; bindHead();
      $('#plStart').onclick = async function () { this.disabled = true; try { var r = await X.api('pl-start', { month: M, from: P0prev }); P = r.plan; X.toast('🗓️ ' + mName(M) + ' plan started'); } catch (e) { X.toast(e.message); } draw(); };
      return;
    }
    var isNow = M === todayKey().slice(0, 7);
    if (!isNow && TAB === 'today') TAB = 'month';
    h += '<div class="pl-tabs">' + (isNow ? tb('today', '☀️ Today') : '') + tb('month', '🗓️ The month') + tb('goals', '🎯 Goals & scoreboard') + tb('routine', '🔁 Weekly plan') + '</div>';
    h += '<div id="plBody">' + (TAB === 'today' ? vToday() : TAB === 'month' ? vMonth() : TAB === 'goals' ? vGoals() : vRoutine()) + '</div></div>';
    $('#view').innerHTML = h;
    bindHead(); bind();
  }
  function tb(k, l) { return '<button data-tab="' + k + '" class="' + (TAB === k ? 'on' : '') + '">' + l + '</button>'; }
  function bindHead() {
    $('#plPrev').onclick = function () { M = addMonth(M, -1); load(); };
    $('#plNext').onclick = function () { M = addMonth(M, 1); load(); };
    if ($('#plNow')) $('#plNow').onclick = function () { M = todayKey().slice(0, 7); TAB = 'today'; load(); };
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { TAB = b.dataset.tab; draw(); }; });
  }

  // ── a job row ──
  function job(j, showDate) {
    var late = !j.done && j.d < todayKey();
    return '<div class="pl-job' + (j.done ? ' done' : '') + (late ? ' late' : '') + '">' +
      '<button class="pl-tick" data-jt="' + j.id + '" data-on="' + (j.done ? '' : '1') + '" aria-label="' + (j.done ? 'Mark not done' : 'Mark done') + '">' + (j.done ? '✓' : '') + '</button>' +
      '<div class="pl-jm">' + (showDate || late ? '<span class="pl-date' + (late ? ' late' : '') + '">' + nice(j.d) + '</span>' : '') + (j.focus ? '<span class="pl-focus">' + esc(j.focus) + '</span>' : '') + (j.who ? '<span class="pl-who">👤 ' + esc(who(j.who)) + '</span>' : '') +
      '<div class="pl-text">' + esc(j.text) + '</div>' + (j.note ? '<div class="pl-note">📝 ' + esc(j.note) + '</div>' : '') + (j.done && j.doneBy && j.doneBy !== X.me ? '<div class="pl-note">✓ by ' + esc(who(j.doneBy)) + '</div>' : '') + '</div>' +
      '<div class="pl-jb"><button class="btn ghost sm" data-je="' + j.id + '" title="Edit, move, assign or add a note">✏️</button><button class="btn ghost sm" data-jd="' + j.id + '" title="Delete">🗑</button></div></div>';
  }
  function routineRows(d) {
    var t = (P.ticks || {})[d] || {}, wd = wk(d), w = (P.weekly || {})[wd] || [];
    var row = function (r, tag) { var on = !!t[r.id]; return '<div class="pl-job' + (on ? ' done' : '') + '"><button class="pl-tick" data-rt="' + r.id + '" data-d="' + d + '" data-on="' + (on ? '' : '1') + '">' + (on ? '✓' : '') + '</button><div class="pl-jm">' + (tag ? '<span class="pl-focus">' + tag + '</span>' : '') + '<div class="pl-text">' + esc(r.text) + '</div></div></div>'; };
    return { html: (P.routine || []).map(function (r) { return row(r, ''); }).join('') + w.map(function (r) { return row(r, DN[wd] + ' job'); }).join(''), n: (P.routine || []).length + w.length, done: (P.routine || []).concat(w).filter(function (r) { return t[r.id]; }).length };
  }
  function streak() {
    var n = 0, d = new Date(todayKey() + 'T12:00:00Z'), ids = (P.routine || []).map(function (r) { return r.id; });
    if (!ids.length) return 0;
    var full = function (k) { var t = (P.ticks || {})[k] || {}; return ids.every(function (id) { return t[id]; }); };
    var k = d.toISOString().slice(0, 10); if (!full(k)) d.setUTCDate(d.getUTCDate() - 1);   // today still going: count from yesterday
    for (;;) { k = d.toISOString().slice(0, 10); if (k.slice(0, 7) !== M || !full(k)) break; n++; d.setUTCDate(d.getUTCDate() - 1); }
    return n;
  }

  // ── ☀️ Today ──
  function vToday() {
    var d = todayKey(), jobs = P.jobs.filter(function (j) { return j.d === d && mine(j); }), late = P.jobs.filter(function (j) { return j.d < d && !j.done && mine(j); }).sort(by);
    var R = routineRows(d), all = jobs.length + R.n, done = jobs.filter(function (j) { return j.done; }).length + R.done, st = streak();
    var h = '<div class="pl-hero"><div><div class="muted" style="font-weight:700">' + nice(d, true) + '</div><b>' + done + ' of ' + all + ' done today</b></div>' + bar(done, all) + (st ? '<div class="pl-streak">🔥 ' + st + '-day routine streak</div>' : '') + '</div>';
    h += mineToggle();
    h += '<div class="pl-h">📌 Today’s jobs</div>' + (jobs.length ? jobs.map(function (j) { return job(j); }).join('') : '<div class="card muted" style="padding:12px 14px">No one-off jobs today — just the routine.</div>');
    h += '<button class="btn ghost sm" data-add="' + d + '" style="margin:6px 0 0">＋ Add a job for today</button>';
    h += '<div class="pl-h">🔁 Routine <span class="muted" style="font-weight:600;font-size:13px">· clears every morning</span></div>' + (R.n ? R.html : '<div class="card muted" style="padding:12px 14px">No routine yet — add it under 🔁 Weekly plan.</div>');
    if (late.length) h += '<div class="pl-h" style="color:#B42318">⚠️ Not done from earlier (' + late.length + ')</div>' + late.map(function (j) { return job(j, true); }).join('');
    var next = P.jobs.filter(function (j) { return j.d > d && mine(j); }).sort(by).slice(0, 4);
    if (next.length) h += '<div class="pl-h">Coming up</div>' + next.map(function (j) { return job(j, true); }).join('');
    return h;
  }
  function by(a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }
  function bar(n, of) { var p = of ? Math.round(n / of * 100) : 0; return '<div class="pl-bar" title="' + p + '%"><i style="width:' + p + '%"></i></div>'; }
  function mineToggle() { return (X.team && X.team.emails && X.team.emails.length) || P.jobs.some(function (j) { return j.who; }) ? '<div class="pl-chips"><button data-mine="" class="' + (MINE ? '' : 'on') + '">Everyone’s jobs</button><button data-mine="1" class="' + (MINE ? 'on' : '') + '">👤 Only mine</button></div>' : ''; }

  // ── 🗓️ The month ──
  function vMonth() {
    var ds = daysOf(M), d0 = todayKey(), jobs = P.jobs.filter(mine), weeks = [], cur = null;
    ds.forEach(function (d) { if (!cur || wk(d) === 'mon') { cur = { days: [] }; weeks.push(cur); } cur.days.push(d); });
    var tot = jobs.length, dn = jobs.filter(function (j) { return j.done; }).length;
    var h = '<div class="pl-hero"><div><b>' + dn + ' of ' + tot + ' jobs done this month</b><div class="muted" style="font-size:13px">Tap a week to open it. The routine and weekly jobs are ticked on ☀️ Today.</div></div>' + bar(dn, tot) + '</div>' + mineToggle();
    weeks.forEach(function (w, i) {
      var js = jobs.filter(function (j) { return w.days.indexOf(j.d) >= 0; }), wd = js.filter(function (j) { return j.done; }).length;
      var key = w.days[0], open = OPEN[key] != null ? OPEN[key] : (w.days.indexOf(d0) >= 0 || (d0.slice(0, 7) !== M && i === 0));
      h += '<details class="pl-week"' + (open ? ' open' : '') + ' data-wk="' + key + '"><summary><b>Week ' + (i + 1) + '</b> <span class="muted">' + nice(w.days[0]) + ' – ' + nice(w.days[w.days.length - 1]) + '</span><span class="pl-wn">' + wd + ' / ' + js.length + '</span>' + bar(wd, js.length) + '</summary>';
      w.days.forEach(function (d) {
        var dj = js.filter(function (j) { return j.d === d; });
        h += '<div class="pl-day' + (d === d0 ? ' now' : '') + '"><div class="pl-dh"><b>' + nice(d, true) + (d === d0 ? ' · today' : '') + '</b><button class="btn link sm" data-add="' + d + '">＋ Add</button></div>' + (dj.length ? dj.map(function (j) { return job(j); }).join('') : '<div class="muted" style="font-size:13px;padding:2px 0 6px">Routine only.</div>') + '</div>';
      });
      h += '</details>';
    });
    return h;
  }

  // ── 🎯 Goals & scoreboard ──
  function vGoals() {
    var h = '<div class="pl-h" style="margin-top:0">🎯 Goals</div>';
    h += (P.goals || []).map(function (g) {
      var pct = g.target ? Math.min(100, Math.round(g.now / g.target * 100)) : 0;
      return '<div class="card pl-goal"><div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start"><b style="flex:1">' + esc(g.name) + '</b><button class="btn ghost sm" data-ge="' + g.id + '">✏️</button></div>' +
        '<div class="row" style="gap:10px;align-items:center;margin-top:8px"><button class="btn ghost sm" data-gm="' + g.id + '" data-v="-1">−</button><b style="font-size:22px;min-width:44px;text-align:center">' + g.now + '</b><button class="btn ghost sm" data-gm="' + g.id + '" data-v="1">＋</button><span class="muted">of ' + g.target + '</span><div style="flex:1;min-width:120px">' + bar(g.now, g.target) + '</div><b>' + pct + '%</b></div></div>';
    }).join('') + '<button class="btn ghost sm" id="plGAdd">＋ Add a goal</button>';
    var S = P.score || { rows: [], cols: [], cells: {} };
    h += '<div class="pl-h">📊 Scoreboard <span class="muted" style="font-weight:600;font-size:13px">· fill in each Sunday — tap a box to type</span></div><div class="pl-scw"><table class="pl-sc"><thead><tr><th>Measure</th>' + S.cols.map(function (c) { return '<th>' + nice(c) + '</th>'; }).join('') + '<th>Target</th><th></th></tr></thead><tbody>' +
      S.rows.map(function (r) { var c = S.cells[r.id] || {}; return '<tr><td><b>' + esc(r.name) + '</b></td>' + S.cols.map(function (col) { return '<td><input class="pl-cell" data-sr="' + r.id + '" data-sc="' + col + '" value="' + esc(c[col] || '') + '" inputmode="text"></td>'; }).join('') + '<td class="muted">' + esc(r.target || '—') + '</td><td><button class="btn link sm" data-sre="' + r.id + '">✏️</button></td></tr>'; }).join('') +
      '</tbody></table></div><button class="btn ghost sm" id="plSAdd" style="margin-top:8px">＋ Add a measure</button>';
    return h;
  }

  // ── 🔁 Routine & weekly jobs ──
  function vRoutine() {
    var ed = function (key, title, sub, items) {
      return '<div class="card" style="margin-bottom:12px"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div><b>' + title + '</b>' + (sub ? '<div class="muted" style="font-size:13px">' + sub + '</div>' : '') + '</div><button class="btn ghost sm" data-led="' + key + '">✏️ Edit</button></div>' +
        (items.length ? '<ol class="pl-ol">' + items.map(function (i) { return '<li>' + esc(i.text) + '</li>'; }).join('') + '</ol>' : '<p class="muted" style="margin:6px 0 0">Nothing yet.</p>') + '</div>';
    };
    return '<p class="muted" style="margin-top:0"><b>Repeats every week.</b> The daily routine shows on ☀️ Today every day; each weekday’s jobs show on that day. Tick them on ☀️ Today — they clear for the next day. Starting next month’s plan copies all of this across.</p>' +
      ed('routine', '🔁 Every day', 'Daily routine', P.routine || []) + DAYS.map(function (d) { return ed(d, '📅 Every ' + DN[d], ((P.weekly || {})[d] || []).length + ' jobs', (P.weekly || {})[d] || []); }).join('');
  }

  // ── actions ──
  function bind() {
    $$('[data-jt]').forEach(function (b) { b.onclick = function () { var on = !!b.dataset.on; change('job-tick', { id: b.dataset.jt, on: on }, on ? '✅ Done' : ''); }; });
    $$('[data-rt]').forEach(function (b) { b.onclick = function () { change('tick', { d: b.dataset.d, id: b.dataset.rt, on: !!b.dataset.on }); }; });
    $$('[data-jd]').forEach(function (b) { b.onclick = function () { var j = find(b.dataset.jd); if (j && confirm('Delete “' + j.text.slice(0, 60) + '”?')) change('job-del', { id: j.id }, '🗑 Deleted'); }; });
    $$('[data-je]').forEach(function (b) { b.onclick = function () { jobSheet(find(b.dataset.je)); }; });
    $$('[data-add]').forEach(function (b) { b.onclick = function () { jobSheet(null, b.dataset.add); }; });
    $$('[data-mine]').forEach(function (b) { b.onclick = function () { MINE = !!b.dataset.mine; draw(); }; });
    $$('details.pl-week').forEach(function (d) { d.ontoggle = function () { OPEN[d.dataset.wk] = d.open; }; });
    $$('[data-gm]').forEach(function (b) { b.onclick = function () { var g = goal(b.dataset.gm); change('goal-set', { id: g.id, now: Math.max(0, g.now + +b.dataset.v) }); }; });
    $$('[data-ge]').forEach(function (b) { b.onclick = function () { goalSheet(goal(b.dataset.ge)); }; });
    if ($('#plGAdd')) $('#plGAdd').onclick = function () { goalSheet(null); };
    $$('.pl-cell').forEach(function (i) { i.onchange = function () { change('score-set', { row: i.dataset.sr, col: i.dataset.sc, val: i.value }, 'Saved'); }; });
    $$('[data-sre]').forEach(function (b) { b.onclick = function () { rowSheet(row(b.dataset.sre)); }; });
    if ($('#plSAdd')) $('#plSAdd').onclick = function () { rowSheet(null); };
    $$('[data-led]').forEach(function (b) { b.onclick = function () { listSheet(b.dataset.led); }; });
  }
  function find(id) { return P.jobs.filter(function (j) { return j.id === id; })[0]; }
  function goal(id) { return P.goals.filter(function (g) { return g.id === id; })[0]; }
  function row(id) { return P.score.rows.filter(function (r) { return r.id === id; })[0]; }

  function jobSheet(j, d) {
    var ds = daysOf(M);
    var s = X.sheet('<h3 style="margin-top:0">' + (j ? '✏️ Edit job' : '＋ Add a job') + '</h3>' +
      '<label>Day</label><select id="pjD">' + ds.map(function (x) { return '<option value="' + x + '"' + (x === (j ? j.d : d) ? ' selected' : '') + '>' + nice(x, true) + '</option>'; }).join('') + '</select>' +
      '<label>Focus <span class="muted">(a few words)</span></label><input id="pjF" maxlength="60" value="' + esc(j ? j.focus : '') + '" placeholder="e.g. Club email">' +
      '<label>Job</label><textarea id="pjT" rows="3" placeholder="What needs doing">' + esc(j ? j.text : '') + '</textarea>' +
      '<label>Note <span class="muted">(optional)</span></label><textarea id="pjN" rows="2" placeholder="e.g. emailed 40 so far">' + esc(j ? j.note : '') + '</textarea>' +
      '<label>Who does it</label><select id="pjW"><option value="">Anyone</option>' + people().map(function (e) { return '<option value="' + esc(e) + '"' + (j && j.who === e ? ' selected' : '') + '>' + esc(who(e)) + (e === X.me ? ' (me)' : '') + '</option>'; }).join('') + '</select>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="pjS">Save</button><button class="btn ghost" id="pjX">Cancel</button></div>');
    $('#pjX', s).onclick = function () { s.remove(); };
    $('#pjS', s).onclick = function () {
      var a = { d: $('#pjD', s).value, focus: $('#pjF', s).value, text: $('#pjT', s).value, note: $('#pjN', s).value, who: $('#pjW', s).value };
      if (!a.text.trim()) { X.toast('Write the job'); return; }
      s.remove();
      if (j) { a.id = j.id; change('job-edit', a, a.d !== j.d ? '📅 Moved to ' + nice(a.d, true) : '✏️ Saved'); } else change('job-add', a, '＋ Added to ' + nice(a.d, true));
    };
  }
  function goalSheet(g) {
    var s = X.sheet('<h3 style="margin-top:0">' + (g ? '✏️ Edit goal' : '＋ Add a goal') + '</h3><label>Goal</label><input id="pgN" maxlength="120" value="' + esc(g ? g.name : '') + '" placeholder="e.g. New Business Club members">' +
      '<div class="row" style="gap:10px"><div style="flex:1"><label>Done so far</label><input id="pgV" type="number" min="0" value="' + (g ? g.now : 0) + '"></div><div style="flex:1"><label>Target</label><input id="pgT" type="number" min="0" value="' + (g ? g.target : '') + '"></div></div>' +
      '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn primary" id="pgS">Save</button><button class="btn ghost" id="pgX">Cancel</button>' + (g ? '<span style="flex:1"></span><button class="btn ghost danger" id="pgD">🗑 Delete</button>' : '') + '</div>');
    $('#pgX', s).onclick = function () { s.remove(); };
    if (g) $('#pgD', s).onclick = function () { if (confirm('Delete this goal?')) { s.remove(); change('goal-del', { id: g.id }, '🗑 Deleted'); } };
    $('#pgS', s).onclick = async function () {
      var n = $('#pgN', s).value.trim(); if (!n) return X.toast('Name the goal');
      s.remove();
      if (g) change('goal-set', { id: g.id, name: n, now: +$('#pgV', s).value || 0, target: +$('#pgT', s).value || 0 }, 'Saved');
      else { await change('goal-add', { name: n, target: +$('#pgT', s).value || 0 }); var ng = P.goals[P.goals.length - 1], v = +$('#pgV', s).value || 0; if (ng && v) change('goal-set', { id: ng.id, now: v }); }
    };
  }
  function rowSheet(r) {
    var s = X.sheet('<h3 style="margin-top:0">' + (r ? '✏️ Edit measure' : '＋ Add a measure') + '</h3><label>Measure</label><input id="prN" maxlength="80" value="' + esc(r ? r.name : '') + '" placeholder="e.g. Instagram posts"><label>Target <span class="muted">(optional)</span></label><input id="prT" maxlength="40" value="' + esc(r ? r.target : '') + '">' +
      '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn primary" id="prS">Save</button><button class="btn ghost" id="prX">Cancel</button>' + (r ? '<span style="flex:1"></span><button class="btn ghost danger" id="prD">🗑 Delete</button>' : '') + '</div>');
    $('#prX', s).onclick = function () { s.remove(); };
    if (r) $('#prD', s).onclick = function () { if (confirm('Delete this row and its numbers?')) { s.remove(); change('score-row', { id: r.id, del: true }, '🗑 Deleted'); } };
    $('#prS', s).onclick = function () { var n = $('#prN', s).value.trim(); if (!n) return X.toast('Name the measure'); s.remove(); change('score-row', { id: r ? r.id : '', name: n, target: $('#prT', s).value }, 'Saved'); };
  }
  // edit a list (routine or one weekday's jobs): one line each, drag-free — reorder with ↑ ↓
  function listSheet(key) {
    var items = (key === 'routine' ? P.routine : (P.weekly || {})[key] || []).map(function (i) { return { id: i.id, text: i.text }; });
    var s = X.sheet('<h3 style="margin-top:0">✏️ ' + (key === 'routine' ? 'Daily routine' : DN[key] + ' — weekly jobs') + '</h3><div id="plL"></div><button class="btn ghost sm" id="plLA">＋ Add a line</button>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="plLS">Save</button><button class="btn ghost" id="plLX">Cancel</button></div>');
    var paint = function () {
      $('#plL', s).innerHTML = items.map(function (it, i) { return '<div class="row" style="gap:6px;margin-bottom:6px;align-items:flex-start"><textarea rows="2" data-li="' + i + '" style="flex:1">' + esc(it.text) + '</textarea><div style="display:flex;flex-direction:column;gap:2px"><button class="btn ghost sm" data-lu="' + i + '"' + (i ? '' : ' disabled') + '>↑</button><button class="btn ghost sm" data-ld="' + i + '"' + (i < items.length - 1 ? '' : ' disabled') + '>↓</button></div><button class="btn ghost sm" data-lx="' + i + '">🗑</button></div>'; }).join('') || '<p class="muted">Nothing yet — add a line.</p>';
      $$('[data-li]', s).forEach(function (t) { t.oninput = function () { items[+t.dataset.li].text = t.value; }; });
      $$('[data-lu]', s).forEach(function (b) { b.onclick = function () { var i = +b.dataset.lu, x = items[i]; items[i] = items[i - 1]; items[i - 1] = x; paint(); }; });
      $$('[data-ld]', s).forEach(function (b) { b.onclick = function () { var i = +b.dataset.ld, x = items[i]; items[i] = items[i + 1]; items[i + 1] = x; paint(); }; });
      $$('[data-lx]', s).forEach(function (b) { b.onclick = function () { items.splice(+b.dataset.lx, 1); paint(); }; });
    };
    paint();
    $('#plLA', s).onclick = function () { items.push({ text: '' }); paint(); var t = $$('[data-li]', s); if (t.length) t[t.length - 1].focus(); };
    $('#plLX', s).onclick = function () { s.remove(); };
    $('#plLS', s).onclick = function () { s.remove(); if (key === 'routine') change('routine', { items: items }, 'Saved'); else change('weekly', { day: key, items: items }, 'Saved'); };
  }

  // ── the list on 🏠 Today: today's jobs, the routine and this weekday's jobs, ticked right there ──
  var BOX = null;
  async function todayInto(el) {
    BOX = el; M = todayKey().slice(0, 7);
    try { var r = await X.api('pl-get', { month: M }); P = r.plan; P0prev = r.prev; } catch (e) { P = null; }
    renderBox();
  }
  function renderBox() {
    if (!BOX) return;
    if (!P) { BOX.innerHTML = ''; return; }
    var d = todayKey(), me = X.isAdmin ? null : X.me, mineT = function (j) { return !me || !j.who || j.who === me; };
    var jobs = P.jobs.filter(function (j) { return j.d === d && mineT(j); }), late = P.jobs.filter(function (j) { return j.d < d && !j.done && mineT(j); });
    var R = routineRows(d), all = jobs.length + R.n, done = jobs.filter(function (j) { return j.done; }).length + R.done, st = streak();
    BOX.innerHTML = css() + '<div class="pl-tbox"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b style="font-size:16px">✅ Today’s plan</b><div class="muted" style="font-size:13px">' + done + ' of ' + all + ' done' + (st ? ' · 🔥 ' + st + '-day streak' : '') + '</div></div><button class="btn ghost sm" data-plgo="1">Open the plan →</button></div>' +
      '<div class="pl-bar" style="margin:8px 0 10px"><i style="width:' + (all ? Math.round(done / all * 100) : 0) + '%"></i></div>' +
      (jobs.length ? '<div class="pl-h" style="margin-top:4px">📌 Today’s jobs</div>' + jobs.map(function (j) { return job(j); }).join('') : '') +
      (R.n ? '<div class="pl-h">🔁 Every day and every ' + DN[wk(d)] + '</div>' + R.html : '') +
      (late.length ? '<button class="btn ghost sm" data-plgo="1" style="margin-top:6px;color:#B42318;border-color:#F2B8B3">⚠️ ' + late.length + ' not done from earlier →</button>' : '') + '</div>';
    bind();
    $$('[data-plgo]', BOX).forEach(function (b) { b.onclick = function () { TAB = 'today'; if (X.go) X.go('plan'); else location.hash = 'plan'; }; });
  }

  // ── the card on 🏠 Today ──
  async function todayBox() {
    try {
      var r = await X.api('pl-today', { day: todayKey() });
      if (!r.has) return '';
      var p = r.total ? Math.round(r.done / r.total * 100) : 0;
      return css() + '<div class="pl-tbox"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><div><b>✅ Today’s plan</b><div class="muted" style="font-size:13px">' + r.done + ' of ' + r.total + ' done' + (r.late ? ' · <span style="color:#B42318;font-weight:700">' + r.late + ' not done from earlier</span>' : '') + '</div></div><button class="btn primary sm" data-plgo="1">Open →</button></div>' +
        '<div class="pl-bar" style="margin-top:8px"><i style="width:' + p + '%"></i></div></div>';
    } catch (e) { return ''; }
  }

  function css() {
    return '<style>.pl-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.pl-tabs button,.pl-chips button{border:1px solid #ECEDF1;background:#fff;border-radius:20px;padding:7px 13px;font:inherit;font-weight:700;font-size:13.5px;cursor:pointer;color:#0F1E36;min-height:0}.pl-tabs button.on,.pl-chips button.on{background:#0F1E36;border-color:#0F1E36;color:#FFB81C}.pl-chips{display:flex;gap:6px;margin:0 0 6px}' +
      '.pl-hero{background:#fff;border:1px solid #ECEDF1;border-radius:14px;padding:12px 14px;display:grid;grid-template-columns:1fr;gap:8px;margin-bottom:10px}.pl-hero b{font-size:17px}.pl-streak{font-weight:700;color:#B7791F;font-size:14px}' +
      '.pl-bar{height:8px;background:#EEF0F3;border-radius:4px;overflow:hidden}.pl-bar i{display:block;height:100%;background:#057A44;border-radius:4px}.pl-h{font-weight:800;font-size:15.5px;margin:18px 0 8px;color:#0F1E36}' +
      '.pl-job{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #ECEDF1;border-radius:12px;padding:10px 12px;margin-bottom:6px}.pl-job.late{border-color:#F2B8B3;background:#FFF8F7}.pl-job.done .pl-text{text-decoration:line-through;color:#9CA3AF}' +
      '.pl-tick{width:28px;height:28px;flex-shrink:0;border-radius:8px;border:2px solid #C9CDD6;background:#fff;font-weight:900;color:#fff;font-size:16px;cursor:pointer;min-height:0;padding:0;line-height:1}.pl-job.done .pl-tick{background:#057A44;border-color:#057A44}' +
      '.pl-jm{flex:1;min-width:0}.pl-text{font-size:14.5px;line-height:1.4;word-break:break-word}.pl-focus{display:inline-block;font-size:11.5px;font-weight:800;color:#0F1E36;background:#FFF4D6;border-radius:6px;padding:1px 7px;margin:0 6px 3px 0}.pl-date{display:inline-block;font-size:11.5px;font-weight:800;color:#4B5563;margin-right:6px}.pl-date.late{color:#B42318}.pl-who{display:inline-block;font-size:11.5px;font-weight:700;color:#057A44;margin-right:6px}.pl-note{font-size:12.5px;color:#4B5563;margin-top:4px}' +
      '.pl-jb{display:flex;gap:2px;flex-shrink:0}.pl-week{background:#F7F7F4;border:1px solid #ECEDF1;border-radius:14px;padding:4px 12px;margin-bottom:10px}.pl-week summary{cursor:pointer;display:grid;grid-template-columns:auto 1fr auto 90px;gap:8px;align-items:center;padding:8px 0;list-style:none}.pl-week summary::-webkit-details-marker{display:none}.pl-wn{font-weight:800;font-size:13px}' +
      '@media(max-width:560px){.pl-week summary{grid-template-columns:auto 1fr auto}.pl-week summary .pl-bar{grid-column:1/-1}}.pl-day{padding:6px 0 4px;border-top:1px solid #E5E7EB}.pl-day.now{background:#FFFBF0;margin:0 -12px;padding:6px 12px 4px}.pl-dh{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-size:14px}' +
      '.pl-goal{margin-bottom:8px;padding:12px 14px}.pl-scw{overflow-x:auto;background:#fff;border:1px solid #ECEDF1;border-radius:12px}.pl-sc{border-collapse:collapse;width:100%;font-size:13.5px}.pl-sc th,.pl-sc td{padding:6px 8px;border-bottom:1px solid #ECEDF1;text-align:left;white-space:nowrap}.pl-sc td:first-child{white-space:normal;min-width:160px}.pl-cell{width:72px;padding:5px 6px;border:1px solid #D9DCE3;border-radius:8px;font:inherit;font-size:13.5px;text-align:center}' +
      '.pl-ol{margin:8px 0 0;padding-left:20px;line-height:1.5;font-size:14px}.pl-tbox{border:1.5px solid #F2D58A;background:#FFFBF0;border-radius:14px;padding:12px 14px;margin-bottom:14px}</style>';
  }

  window.HQMonthPlan = { init: function (x) { X = x; }, view: view, todayBox: todayBox, todayInto: todayInto };
})();
