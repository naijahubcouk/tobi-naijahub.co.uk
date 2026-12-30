/*
 * ✨ HQ → Weekly ideas (admin only): a few post ideas a day from Auntie Tobi's own weekly themes, built on this week's
 * real events, businesses, marketplace items, UK posts and dates. Never repeats what's posted or planned.
 * ✅ Keep puts it on the Board and the Calendar for that day. Nothing is posted for you.
 */
(function () {
  'use strict';
  var X = null, W = null, week = '', day = '', busy = false, B = null, MODE = 'board', Q = '', F = '', SDAY = '';
  try { MODE = localStorage.getItem('hq-ideas-mode') || 'board'; } catch (e) {}
  var DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], DN = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
  var FMT = { post: '🖼️ Post', reel: '🎬 Reel', carousel: '🗂️ Carousel', story: '📱 Story', blog: '✍️ Blog' };
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return X.esc(s == null ? '' : String(s)); };
  var nice = function (d, long) { var t = new Date(d + 'T12:00:00Z'); return t.toLocaleDateString('en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
  function wd(d) { if (!d) return ''; if (d === new Date().toISOString().slice(0, 10)) return 'today'; return DN[DAYS[(new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7]]; }
  function todayKey() { var d = new Date(), i = (d.getDay() + 6) % 7; return DAYS[i]; }
  function shift(mon, n) { var t = new Date(mon + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }

  async function load(w) { W = await X.api('ideas-week', { week: w || week }); week = W.monday; if (!day) day = todayKey(); }
  async function view() {
    $('#ttl').textContent = 'Weekly ideas';
    $('#topRight').innerHTML = '<button class="btn ghost" id="idCfg">⚙️ Themes</button>';
    $('#idCfg').onclick = themes;
    if (!W) $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    try { await load(); if (MODE === 'board') B = await X.api('ideas-board', { week: week }); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    draw();
  }

  // 📌 pinned first, in the order they were pinned
  function pinFirst(l) { return l.filter(function (i) { return i.pin; }).sort(function (a, b) { return a.pin < b.pin ? -1 : a.pin > b.pin ? 1 : 0; }).concat(l.filter(function (i) { return !i.pin; })); }
  function pinHead(n) { return '<div class="bser pinh">📌 Post these first <span class="muted">· ' + n + '</span></div>'; }
  function pinBtn(attr, it) { return '<button class="btn ' + (it.pin ? 'pinon' : 'ghost') + ' sm" ' + attr + '="' + it.id + '" data-on="' + (it.pin ? '' : '1') + '">' + (it.pin ? '📌 Unpin' : '📌 Pin') + '</button>'; }
  function badge(l, n) { var p = l.filter(function (i) { return i.pin; }).length; return l.length ? '<i>' + (p ? '📌' : '') + n + '</i>' : ''; }
  function keptLabel(it) {
    var b = it.board || {};
    if (b.gone) return '✓ Kept (removed from the Board)';
    if (b.status === 'posted') return '✅ Posted';
    if (b.carriedFrom && b.planDate) return '↪️ Not posted yet — moved to ' + wd(b.planDate) + ' on your Board';
    return '✓ On your Board and Calendar · ' + esc(wd(b.planDate || W.dates[day]));
  }
  function card(it, dk) {
    var kept = it.state === 'kept', cap = it.caption || '';
    return '<div class="idc' + (kept ? ' kept' : '') + (it.pin ? ' pinned' : '') + '" data-d="' + (dk || day) + '">' +
      '<div class="idtop">' + (it.mine ? '<span class="idfmt" style="background:#FFF4D6;color:#8A5A00">✍️ Mine</span>' : '') + (it.series ? '<span class="idser">' + esc(it.series) + '</span>' : '') + '<span class="idfmt">' + (FMT[it.format] || it.format) + '</span>' + (window.HQPillars ? window.HQPillars.chip(window.HQPillars.of(it), true) : '') + '</div>' +
      '<h3>' + esc(it.title) + '</h3>' +
      (it.hook ? '<div class="idhook">“' + esc(it.hook) + '”</div>' : '') +
      (it.slides ? '<ol class="idsl">' + it.slides.split('\n').filter(Boolean).map(function (l) { return '<li>' + esc(l.replace(/^\s*(\d+[.)]|[-•])\s*/, '')) + '</li>'; }).join('') + '</ol>' : '') +
      (cap ? '<div class="idcap">' + esc(cap) + '</div>' : '') +
      (it.why ? '<div class="idwhy">💡 ' + esc(it.why) + '</div>' : '') +
      (it.uses ? '<div class="idwhy">📌 Built on: ' + esc(it.uses) + '</div>' : '') +
      (it.mine ? '' : '<div class="idnow"><button class="btn primary sm" data-pnow="' + it.id + '">📸 Post now</button><button class="btn primary sm" data-snow="' + it.id + '" style="background:#7C3AED;border-color:#7C3AED">📱 Story now</button></div>') +
      '<div class="idbtns">' + (kept ? '<span class="idok">' + keptLabel(it) + '</span>' + (it.cardId ? (window.HQPub ? '<button class="btn ghost sm" data-isched="' + it.cardId + '" data-idate="' + esc((it.board && it.board.planDate) || (W.dates && W.dates[dk || day]) || '') + '">' + ((it.board && it.board.status) === 'scheduled' ? '📤 Publish details' : '📅 Send to Schedule') + '</button>' : '') + '<button class="btn ghost sm" data-iopen="' + it.cardId + '">✏️ Edit</button>' : '') + pinBtn('data-pin', it) + '<button class="btn ghost sm" data-copy="' + it.id + '">📋 Copy caption</button><button class="btn ghost sm" data-posted="' + it.id + '">📲 Posted</button>' + (it.mine ? moveSel(it.id, dk || day) + '<button class="btn ghost sm" data-delmine="' + it.id + '">🗑 Delete</button>' : '')
        : '<button class="btn primary sm" data-keep="' + it.id + '">✅ Keep</button><button class="btn ghost sm" data-iedit="' + it.id + '">✏️ Edit</button>' + pinBtn('data-pin', it) + moveSel(it.id, dk || day) + '<button class="btn ghost sm" data-swap="' + it.id + '">🔄 Swap</button><button class="btn ghost sm" data-copy="' + it.id + '">📋 Copy caption</button><button class="btn ghost sm" data-posted="' + it.id + '">📲 Posted</button><button class="btn ghost sm" data-skip="' + it.id + '" title="Not for me — remove it">🗑 Delete</button>') + '</div></div>';
  }

  // ✏️ change an idea's words before keeping it
  function editIdea(id) {
    var it = (W.days[day] || []).filter(function (i) { return i.id === id; })[0]; if (!it) return;
    var s = X.sheet('<h3 style="margin-top:0">✏️ Edit idea</h3><label>Title</label><input id="ieT" value="' + esc(it.title) + '"><label>Hook</label><textarea id="ieH" rows="2">' + esc(it.hook) + '</textarea>' +
      (it.slides != null && it.slides !== '' ? '<label>Slides (one per line)</label><textarea id="ieS" rows="5">' + esc(it.slides) + '</textarea>' : '') +
      '<label>Caption</label><textarea id="ieC" rows="7">' + esc(it.caption || '') + '</textarea><label>Format</label><select id="ieF" style="width:auto">' + Object.keys(FMT).map(function (k) { return '<option value="' + k + '"' + (it.format === k ? ' selected' : '') + '>' + FMT[k] + '</option>'; }).join('') + '</select>' +
      (window.HQPillars ? '<label>Pillar</label><select id="ieP" style="width:auto">' + window.HQPillars.options(window.HQPillars.of(it)) + '</select>' : '') +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="ieGo">Save</button><button class="btn ghost" id="ieNo">Cancel</button></div>');
    $('#ieNo', s).onclick = function () { s.remove(); };
    $('#ieGo', s).onclick = async function () {
      this.disabled = true;
      try { W = await X.api('ideas-edit', { week: week, day: day, id: id, idea: { title: $('#ieT', s).value, hook: $('#ieH', s).value, caption: $('#ieC', s).value, slides: $('#ieS', s) ? $('#ieS', s).value : undefined, format: $('#ieF', s).value, pillar: $('#ieP', s) ? $('#ieP', s).value : undefined } }); s.remove(); X.toast('✏️ Saved'); draw(); }
      catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }
  // ➕ my own post(s) → straight onto the Board + Calendar for the day picked, shown on that day here (✍️ Mine)
  function addMine(paste) {
    var opt = function (o, v) { return o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); };
    var serOpts = function (dk) { return opt([['', '— No series —']].concat(((W.cfg.days[dk] || {}).series || []).map(function (x) { return [x, x]; })), ''); };
    var dt = function (k) { return MODE === 'board' ? shift(week, DAYS.indexOf(k)) : (W.dates && W.dates[k]) || ''; }, tk = new Date().toISOString().slice(0, 10);
    var dayOpts = opt(DAYS.map(function (k) { var d = dt(k); return [k, DN[k] + (d ? ' ' + nice(d) : '') + (d === tk ? ' (today)' : d && d < tk ? ' (passed)' : '')]; }), day);
    var s = X.sheet('<h3 style="margin-top:0">' + (paste ? '📋 Paste several posts' : '➕ Add my own post') + '</h3>' +
      '<label>Day</label><select id="amD" style="width:auto">' + dayOpts + '</select>' +
      (paste ? '<label>Your posts — one per line</label><textarea id="amL" rows="8" placeholder="5 things to know before renting in the UK\nWhere to buy fresh ugu in Manchester\nMeet this week’s Business of the Week"></textarea><div class="muted" style="font-size:12.5px">Each line becomes its own post. You can add the caption to each one afterwards with ✏️ Edit.</div>'
        : '<label>Title</label><input id="amT" placeholder="What’s the post about?"><label>Hook <span class="muted" style="font-weight:400">(optional)</span></label><textarea id="amH" rows="2" placeholder="The first line people see"></textarea>' +
          '<label>Slides <span class="muted" style="font-weight:400">(optional — one per line, for carousels)</span></label><textarea id="amS" rows="4"></textarea><label>Caption <span class="muted" style="font-weight:400">(optional)</span></label><textarea id="amC" rows="5"></textarea>') +
      '<div class="row" style="gap:10px;flex-wrap:wrap"><div><label>Format</label><select id="amF" style="width:auto">' + opt(Object.keys(FMT).map(function (k) { return [k, FMT[k]]; }), 'post') + '</select></div>' +
      (window.HQPillars ? '<div><label>Pillar</label><select id="amP" style="width:auto"><option value="">✨ Pick for me</option>' + window.HQPillars.options('') + '</select></div>' : '') + '</div>' +
      '<label>Series</label><select id="amR" style="max-width:100%">' + serOpts(day) + '</select>' +
      '<div class="muted" style="font-size:12.5px;margin-top:8px">It goes straight onto your Board and Calendar for that day — the AI never swaps or replaces your own posts.</div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="amGo">' + (paste ? '➕ Add them' : '➕ Add post') + '</button><button class="btn ghost" id="amNo">Cancel</button></div>');
    $('#amD', s).onchange = function () { $('#amR', s).innerHTML = serOpts(this.value); };
    $('#amNo', s).onclick = function () { s.remove(); };
    $('#amGo', s).onclick = async function () {
      var dk = $('#amD', s).value, base = { format: $('#amF', s).value, pillar: $('#amP', s) ? $('#amP', s).value : '', series: $('#amR', s).value }, items;
      if (paste) items = $('#amL', s).value.split('\n').map(function (l) { return l.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim(); }).filter(Boolean).map(function (t) { return Object.assign({ title: t }, base); });
      else items = [Object.assign({ title: $('#amT', s).value.trim(), hook: $('#amH', s).value, slides: $('#amS', s).value, caption: $('#amC', s).value }, base)];
      if (!items.length || !items[0].title) return X.toast(paste ? 'Paste at least one post, one per line.' : 'Give your post a title.');
      if (items.length > 30) return X.toast('Up to 30 at a time, please.');
      this.disabled = true; this.textContent = '➕ Adding…';
      try { var r = await X.api('ideas-mine', { week: week, day: dk, items: items, board: MODE === 'board' }); W = r.week; if (MODE === 'board') B = r.board; else B = null; day = dk; s.remove(); X.toast('✍️ ' + (r.added === 1 ? 'Added' : r.added + ' posts added') + ' to ' + DN[dk] + ' — on your Board and Calendar'); MIXAT = 0; draw(); }
      catch (e) { this.disabled = false; this.textContent = paste ? '➕ Add them' : '➕ Add post'; X.toast(e.message); }
    };
  }
  function moveSel(id, dk) { return '<select data-imove="' + id + '" style="width:auto;font-size:13px;padding:5px 8px"><option value="">📅 Move to…</option>' + DAYS.filter(function (d) { return d !== (dk || day); }).map(function (d) { return '<option value="' + d + '">' + DN[d] + '</option>'; }).join('') + '</select>'; }
  function aiBody() {
    if (searching()) return results(DAYS.map(function (k) { return { k: k, l: (W.days[k] || []).filter(function (it) { return hit(it.format, [it.title, it.hook, it.caption, it.slides, it.series, it.why]); }) }; }), card);
    var d = W.cfg.days[day] || { theme: '', series: [] }, list = W.days[day] || [];
    return '<div class="idtabs">' + DAYS.map(function (k) { var n = (W.days[k] || []).length, kn = (W.days[k] || []).filter(function (i) { return i.state === 'kept'; }).length; return '<button data-day="' + k + '" class="' + (k === day ? 'on' : '') + '">' + DN[k].slice(0, 3) + (k === todayKey() ? '<small>today</small>' : '') + badge(W.days[k] || [], kn ? kn + '✓' : n) + '</button>'; }).join('') + '</div>' +
      '<div class="idday"><div style="flex:1"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><b style="font-size:17px">' + DN[day] + ' — ' + esc(d.theme) + '</b><button class="btn ghost sm" data-dayedit="' + day + '" title="Edit ' + DN[day] + '’s theme and series">✏️ Edit</button></div><div class="muted" style="font-size:12.5px;margin-top:3px">' + esc(d.series.join(' · ')) + '</div></div>' +
      '</div>' + askBox(d, list) + '<div class="row" style="gap:8px;margin:0 0 12px;flex-wrap:wrap"><button class="btn primary sm" data-addmine="1">➕ Add my own post</button><button class="btn ghost sm" data-addmine="paste">📋 Paste several</button></div>' +
      (list.length ? (function () { var pl = pinFirst(newestFirst(list)), np = list.filter(function (i) { return i.pin; }).length; return pl.map(function (it, ix) { return (np && ix === 0 ? pinHead(np) : '') + (np && ix === np ? '<div class="bser">Everything else <span class="muted">· ' + (list.length - np) + '</span></div>' : '') + card(it); }).join(''); })() : '<div class="card" style="text-align:center;padding:26px"><div style="font-size:34px">💡</div><b>No ideas for ' + DN[day] + ' yet</b><p class="muted" style="margin:4px 0 0">Tap <b>✨ Get 6 ideas</b> — 6 ideas for ' + esc(d.theme) + ', spread across its series (or pick one series above).</p></div>');
  }
  // ✨ ask for ideas: all of the day's series, or one; an optional steer; 6 at a time
  var ASK = {};
  function askOf() { return ASK[day] || (ASK[day] = { series: '', steer: '' }); }
  function newestFirst(list) { return list.map(function (it, i) { return [it, i]; }).sort(function (a, b) { return String(b[0].asked || '').localeCompare(String(a[0].asked || '')) || a[1] - b[1]; }).map(function (x) { return x[0]; }); }
  function askBox(d, list) {
    var a = askOf(), on = (d.series || []).filter(function (x) { return (W.cfg.off || []).indexOf(x) < 0; });
    if (a.series && on.indexOf(a.series) < 0) a.series = '';
    var chip = function (v, label) { return '<button class="btn sm ' + (a.series === v ? 'primary' : 'ghost') + '" data-askser="' + esc(v) + '" style="margin:0 6px 6px 0">' + esc(label) + '</button>'; };
    return '<div class="idask"><div style="font-weight:800;font-size:14px;margin-bottom:6px">✨ Ask for ideas — 6 at a time</div>' +
      '<div style="font-size:12.5px;margin-bottom:4px" class="muted">From which series?</div><div>' + chip('', '🎲 A mix of ' + DN[day] + '’s series') + on.map(function (x) { return chip(x, x); }).join('') + '</div>' +
      '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px"><input id="idSteer" value="' + esc(a.steer) + '" maxlength="200" placeholder="Anything in mind? (optional) — e.g. Christmas, Leeds, January money worries" style="flex:1;min-width:220px">' +
      '<button class="btn primary" id="idMore">' + (list.length ? '➕ 6 more ideas' : '✨ Get 6 ideas') + '</button></div></div>';
  }
  async function askMore(btn) {
    if (busy) return; busy = true; btn.disabled = true; var a = askOf();
    btn.textContent = '✨ Thinking up 6 ideas…';
    try { W = await X.api('ideas-more', { week: week, day: day, series: a.series, steer: a.steer }); X.toast('✨ ' + (W.added || 6) + ' new ideas for ' + DN[day] + ' — at the top'); }
    catch (e) { X.toast(e.message); }
    busy = false; draw();
  }
  function draw() {
    if (MODE === 'board') return drawBoard();
    if (MODE === 'plan') {   // 🗓️ the weekly posting planner (hq-planner.js): 3 a day to her pillar mix
      $('#view').innerHTML = '<div class="wrap" style="max-width:1040px">' + css() + modeTabs() + '<div id="pnBody"></div></div>';
      bindCommon(); if (window.HQPlanner) window.HQPlanner.view($('#pnBody'), X); else $('#pnBody').innerHTML = '<p class="muted">Refresh the page to load the planner.</p>';
      return;
    }
    if (MODE === 'stories') {   // 📱 the daily Story schedule (hq-stories.js)
      $('#view').innerHTML = '<div class="wrap" style="max-width:920px">' + css() + modeTabs() + '<div id="stBody"></div></div>';
      bindCommon(); if (window.HQStories) window.HQStories.view($('#stBody'), X); else $('#stBody').innerHTML = '<p class="muted">Refresh the page to load Stories.</p>';
      return;
    }
    var d = W.cfg.days[day] || { theme: '', series: [] }, list = W.days[day] || [];
    var thisMon = shift(new Date().toISOString().slice(0, 10), -((new Date().getDay() + 6) % 7));
    var wkLabel = week === thisMon ? 'This week' : week === shift(thisMon, 7) ? 'Next week' : week === shift(thisMon, -7) ? 'Last week' : 'Week of ' + nice(week);
    var total = DAYS.reduce(function (a, k) { return a + (W.days[k] || []).length; }, 0);
    var h = '<div class="wrap" style="max-width:920px">' + css() + modeTabs() +
      '<p class="muted" style="margin:0 0 12px">Post ideas for each day of the week, built on your weekly themes and what’s happening on Auntie Tobi. <b>Ideas stay on their day until you use, swap, remove or move them.</b> <b>✅ Keep</b> puts one on your Board and Calendar for that day; once it’s posted it leaves this list. Nothing is posted for you.</p>' +
      autoBar() +
      '<div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><b style="font-size:15px">Monday to Sunday</b>' +
      '</div>' +
      searchBar() + '<div id="idBody">' + aiBody() + '</div></div>';
    $('#view').innerHTML = h;

    bindCommon(); bindAi();
  }
  // ✨ ideas are written only when she asks (6 at a time) + 🔌 switches
  function autoBar() {
    var c = W.cfg, all = [].concat.apply([], DAYS.map(function (k) { return (c.days[k] || {}).series || []; })), on = all.filter(function (x) { return (c.off || []).indexOf(x) < 0; }).length;
    return '<div class="idauto"><div style="flex:1;min-width:220px"><b>✨ Ideas on request</b><div class="muted" style="font-size:13px">Nothing is written by itself. Pick a day, tap <b>✨ Get 6 ideas</b>, and <b>➕ 6 more</b> as often as you like (about 2–3p each time) · ' + on + ' of ' + all.length + ' series on</div></div>' +
      '<button class="btn ghost sm" id="idSw">🔌 Series on/off</button></div>';
  }
  function switches() {
    var c = W.cfg, off = c.off || [], about = c.about || {};
    var s = X.sheet('<h2 style="margin-top:0">🔌 Series on/off</h2><p class="muted" style="margin:4px 0 10px">Switched-off series are never written when you ask for ideas — so they cost nothing. Switch them back on any time.</p>' +
      '<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn ghost sm" data-swall="1">All on</button><button class="btn ghost sm" data-swall="0">All off</button></div>' +
      DAYS.map(function (k) { var d = c.days[k] || { theme: '', series: [] }; return '<div style="margin-bottom:12px"><b>' + DN[k] + '</b> <span class="muted" style="font-size:13px">· ' + esc(d.theme) + '</span>' + d.series.map(function (x) { var on = off.indexOf(x) < 0; return '<label class="idsw"><input type="checkbox" data-sw="' + esc(x) + '"' + (on ? ' checked' : '') + '><span><b>' + esc(x) + '</b>' + (about[x] ? '<small>' + esc(about[x]) + '</small>' : '') + '</span></label>'; }).join('') + '</div>'; }).join('') +
      '<div class="row" style="justify-content:flex-end"><button class="btn primary" data-swdone>Done</button></div>');
    var box = s.querySelector('.sheet') || s;
    $$('[data-sw]', box).forEach(function (cb) { cb.onchange = async function () { cb.disabled = true; try { W = Object.assign(W, await X.api('ideas-switch', { what: 'series', series: cb.dataset.sw, on: cb.checked, week: week })); } catch (e) { cb.checked = !cb.checked; X.toast(e.message); } cb.disabled = false; }; });
    $$('[data-swall]', box).forEach(function (b) { b.onclick = async function () { var on = b.dataset.swall === '1'; if (!on && !confirm('Switch every series off? Nothing will be written until you switch some back on.')) return; try { W = Object.assign(W, await X.api('ideas-switch', { what: 'all', on: on, week: week })); s.remove(); switches(); } catch (e) { X.toast(e.message); } }; });
    $('[data-swdone]', box).onclick = function () { s.remove(); draw(); };
  }
  // 📸 Post now → 🎠 Carousel Studio with the post written; review, then 📅 Send to Schedule there
  async function postNow(b, id) {
    if (!window.HQTpl || !window.HQTpl.fromIdea) return X.toast('Refresh the page to load Carousel Studio.');
    var lab = b.textContent; b.disabled = true; b.textContent = '✍️ Writing…';
    try { var r = await X.api('ideas-post', { day: day, id: id, week: week }); window.HQTpl.fromIdea(r); }
    catch (e) { X.toast(e.message || 'Couldn’t write it — try again'); b.disabled = false; b.textContent = lab; }
  }
  // 📱 Story now → 2–4 Story pictures (1080×1920) from the idea, ready to save and share
  function storyFrames(it) {
    var f = [it.hook || it.title], sl = String(it.slides || '').split('\n').map(function (l) { return l.replace(/^\s*(\d+[.)]|[-•])\s*/, '').trim(); }).filter(Boolean);
    sl.slice(0, 2).forEach(function (l) { f.push(l); });
    var q = String(it.caption || '').split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return /\?$/.test(l); }).pop();
    f.push(q || 'Tell us in the poll 👇🏾');
    return f.slice(0, 4);
  }
  function wrapLines(g, text, maxW) { var words = String(text).split(/\s+/), lines = [], cur = ''; words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }
  function storyPng(text, i, n, last) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1920; var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 1920); gr.addColorStop(0, '#0B3B2E'); gr.addColorStop(1, '#127A57'); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1920);
    g.fillStyle = '#FFFFFF'; g.globalAlpha = .1; g.beginPath(); g.arc(940, 260, 260, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#F6C744'; g.font = '700 40px Inter, Arial, sans-serif'; g.fillText('AUNTIE TOBI', 90, 300);
    var size = text.length > 120 ? 62 : text.length > 70 ? 76 : 92; g.font = '800 ' + size + 'px Inter, Arial, sans-serif'; g.fillStyle = '#FFFFFF';
    var lines = wrapLines(g, text, 900), y = 960 - (lines.length * size * 1.18) / 2; lines.forEach(function (l) { g.fillText(l, 90, y); y += size * 1.18; });
    if (last) { g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.roundRect ? g.roundRect(90, y + 60, 900, 220, 36) : g.rect(90, y + 60, 900, 220); g.fill(); g.fillStyle = '#FFFFFF'; g.font = '600 40px Inter, Arial, sans-serif'; g.fillText('Add a poll or question sticker here', 140, y + 185); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 36px Inter, Arial, sans-serif'; g.fillText('@auntietobi_uk', 90, 1700); g.fillText(i + ' / ' + n, 890, 1700);
    return c;
  }
  function storyNow(id) {
    var it = (W.days[day] || []).filter(function (i) { return i.id === id; })[0]; if (!it) return;
    var fr = storyFrames(it);
    if (window.HQStory) { window.HQStory.init(X); return window.HQStory.open({ frames: fr, caption: [it.hook, it.caption].filter(Boolean).join('\n\n') }); }
    var s = X.sheet('<h2 style="margin-top:0">📱 Story now</h2><p class="muted" style="margin:4px 0 10px">Change any words, then save the pictures and post them as Stories. On the last one, add a poll or question sticker in Instagram. Nothing is posted for you.</p>' +
      fr.map(function (t, i) { return '<label style="font-weight:700">Story ' + (i + 1) + '</label><textarea data-sf="' + i + '" rows="2" style="width:100%">' + esc(t) + '</textarea>'; }).join('') +
      '<div id="sPrev" style="display:flex;gap:8px;overflow-x:auto;margin:10px 0"></div>' +
      '<div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn ghost" data-scap>📋 Copy caption</button><button class="btn primary" data-ssave>⬇️ Save Story pictures</button></div>');
    var box = s.querySelector('.sheet') || s;
    var texts = function () { return $$('[data-sf]', box).map(function (t) { return t.value.trim(); }).filter(Boolean); };
    var paint = function () { var p = $('#sPrev', box); p.innerHTML = ''; var l = texts(); l.forEach(function (t, i) { var c = storyPng(t, i + 1, l.length, i === l.length - 1); c.style.width = '108px'; c.style.height = '192px'; c.style.borderRadius = '10px'; c.style.flex = 'none'; p.appendChild(c); }); };
    $$('[data-sf]', box).forEach(function (t) { t.oninput = paint; }); paint();
    $('[data-scap]', box).onclick = function () { var t = [it.hook, it.caption].filter(Boolean).join('\n\n'); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('📋 Caption copied'); }).catch(function () { prompt('Copy this:', t); }); };
    $('[data-ssave]', box).onclick = async function () {
      var l = texts(), blobs = await Promise.all(l.map(function (t, i) { return new Promise(function (res) { storyPng(t, i + 1, l.length, i === l.length - 1).toBlob(res, 'image/png'); }); }));
      var files = blobs.map(function (b, i) { return new File([b], 'auntie-tobi-story-' + (i + 1) + '.png', { type: 'image/png' }); });
      if (navigator.canShare && navigator.canShare({ files: files })) { try { await navigator.share({ files: files }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      files.forEach(function (f) { var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); });
      X.toast('⬇️ ' + files.length + ' Story pictures saved');
    };
  }
  function bindAi() {
    if ($('#idSw')) $('#idSw').onclick = switches;
    $$('[data-pnow]').forEach(function (b) { b.onclick = function () { postNow(b, b.dataset.pnow); }; });
    $$('[data-snow]').forEach(function (b) { b.onclick = function () { storyNow(b.dataset.snow); }; });
    if ($('#idMore')) $('#idMore').onclick = function () { askMore(this); };
    if ($('#idSteer')) $('#idSteer').oninput = function () { askOf().steer = this.value; };
    if ($('#idSteer')) $('#idSteer').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); askMore($('#idMore')); } };
    $$('[data-askser]').forEach(function (b) { b.onclick = function () { askOf().series = b.dataset.askser; draw(); }; });
    $$('[data-keep]').forEach(function (b) { b.onclick = function () { act(b, 'ideas-act', { id: b.dataset.keep, what: 'keep' }, '✅ On your Board and Calendar for ' + (day === todayKey() ? 'today' : DN[day])); }; });
    $$('[data-iopen]').forEach(function (b) { b.onclick = function () { if (X.open) X.open(b.dataset.iopen); }; });
    bindSched();
    $$('[data-pin]').forEach(function (b) { b.onclick = function () { var on = !!b.dataset.on; act(b, 'ideas-pin', { id: b.dataset.pin, on: on }, on ? '📌 Pinned to the top of ' + DN[day] : 'Unpinned'); }; });
    $$('[data-iedit]').forEach(function (b) { b.onclick = function () { editIdea(b.dataset.iedit); }; });
    $$('[data-posted]').forEach(function (b) { b.onclick = function () { act(b, 'ideas-posted', { id: b.dataset.posted }, '📲 Marked as posted — it’s in Posted and off this list'); }; });
    $$('[data-imove]').forEach(function (x) { x.onchange = function () { if (!x.value) return; var to = x.value; act(x, 'ideas-move', { id: x.dataset.imove, to: to }, '📅 Moved to ' + DN[to]); }; });
    $$('[data-delmine]').forEach(function (b) { b.onclick = function () { if (confirm('Delete this post? It comes off your Board too (it’s in the Bin if you change your mind).')) act(b, 'ideas-delmine', { id: b.dataset.delmine }, '🗑 Deleted'); }; });
    $$('[data-skip]').forEach(function (b) { b.onclick = function () { act(b, 'ideas-act', { id: b.dataset.skip, what: 'skip' }, '🗑 Deleted — noted that one wasn’t for you'); }; });
    $$('[data-swap]').forEach(function (b) { b.onclick = function () { b.textContent = '🔄 Finding a better one…'; act(b, 'ideas-swap', { id: b.dataset.swap }, '🔄 Swapped'); }; });
    $$('[data-copy]').forEach(function (b) { b.onclick = function () { var it = (W.days[day] || []).filter(function (i) { return i.id === b.dataset.copy; })[0]; if (!it) return; var t = [it.hook, it.caption].filter(Boolean).join('\n\n'); try { navigator.clipboard.writeText(t); X.toast('Caption copied'); } catch (e) { X.toast('Couldn’t copy'); } }; });
  }

  // ───── 📋 My Board, arranged by weekly topic — the Board itself is never changed ─────
  var STAT = { idea: '💡 Idea', drafting: '✍️ Draft', ready: '✅ Ready', scheduled: '📅 Scheduled' };
  // 🔎 search across the whole week — by words and by type
  function searching() { return !!(Q.trim() || F); }
  function words() { return Q.toLowerCase().split(/\s+/).filter(Boolean); }
  function hit(fmt, fields, ignoreF) {
    if (!ignoreF && F && fmt !== F) return false;
    var hay = fields.filter(Boolean).join(' ').toLowerCase();
    return words().every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function pool() {
    if (MODE === 'board') { var b = B || { days: {}, none: [] }, a = []; DAYS.forEach(function (k) { a = a.concat(b.days[k] || []); }); return a.concat(b.none).map(function (k) { return { f: k.type, t: [k.title, k.script, k.caption, k.series] }; }); }
    var r = []; DAYS.forEach(function (k) { (W.days[k] || []).forEach(function (it) { r.push({ f: it.format, t: [it.title, it.hook, it.caption, it.slides, it.series, it.why] }); }); }); return r;
  }
  function chips() {
    var p = pool().filter(function (x) { return hit(x.f, x.t, true); });
    return '<button data-fmt="" class="' + (F ? '' : 'on') + '">All · ' + p.length + '</button>' + Object.keys(FMT).map(function (k) { var n = p.filter(function (x) { return x.f === k; }).length; return '<button data-fmt="' + k + '" class="' + (F === k ? 'on' : '') + '"' + (n || F === k ? '' : ' disabled') + '>' + FMT[k] + ' · ' + n + '</button>'; }).join('');
  }
  function searchBar() {
    return '<div class="idsrch"><div class="idsin"><input id="idQ" type="text" enterkeyhint="search" placeholder="🔎 Search ideas — words in the title, hook, caption or series" value="' + esc(Q) + '" autocomplete="off">' + (searching() ? '<button id="idQx" title="Clear">✕</button>' : '') + '</div><div class="idchips" id="idChips">' + chips() + '</div></div>';
  }
  function results(groups, render) {
    groups = groups.filter(function (g) { return g.l.length; });
    var n = groups.reduce(function (a, g) { return a + g.l.length; }, 0);
    var what = (F ? FMT[F] + 's' : 'ideas') + (Q.trim() ? ' matching “' + esc(Q.trim()) + '”' : '');
    if (!n) return '<div class="card" style="text-align:center;padding:24px"><div style="font-size:30px">🔎</div><b>Nothing found</b><p class="muted" style="margin:4px 0 0">No ' + what + ' this week. Try another word or type.</p></div>';
    return '<p class="muted" style="margin:4px 0 6px;font-weight:700">' + n + ' found across the week · ' + what + '</p>' + groups.map(function (g) { return '<div class="sday">' + (g.k === 'none' ? '🤷🏾 Didn’t fit a topic' : DN[g.k] + (g.k === todayKey() ? ' (today)' : '')) + ' <span class="muted">· ' + g.l.length + '</span></div>' + pinFirst(g.l).map(function (it) { return render(it, g.k); }).join(''); }).join('');
  }
  function refresh() {
    var was = searching();
    $('#idBody').innerHTML = MODE === 'board' ? boardBody(B || { days: {}, none: [], waiting: 0, total: 0 }) : aiBody();
    $('#idChips').innerHTML = chips();
    var sin = $('.idsin'); if (sin && !!$('#idQx') !== was) { var x = $('#idQx'); if (x) x.remove(); if (was) { sin.insertAdjacentHTML('beforeend', '<button id="idQx" title="Clear">✕</button>'); } }
    bindSearch(); bindCommon(); if (MODE === 'board') bindBoard(); else bindAi();
  }
  function setSearch(q, f) {
    if (!searching() && (q.trim() || f)) SDAY = day;
    Q = q; F = f;
    if (!searching() && SDAY) { day = SDAY; SDAY = ''; }
  }
  function bindSearch() {
    var q = $('#idQ'); if (!q) return;
    q.oninput = function () { setSearch(q.value, F); refresh(); };
    q.onkeydown = function (e) { if (e.key === 'Escape') { q.value = ''; setSearch('', F); refresh(); } };
    if ($('#idQx')) $('#idQx').onclick = function () { q.value = ''; setSearch('', ''); refresh(); };
    $$('[data-fmt]').forEach(function (b) { b.onclick = function () { setSearch(Q, F === b.dataset.fmt ? '' : b.dataset.fmt); refresh(); }; });
    var body = $('#idBody');
    if (body && !body._dset) { body._dset = true; var pick = function (e) { var c = e.target.closest && e.target.closest('[data-d]'); if (c && searching() && c.dataset.d !== 'none') day = c.dataset.d; }; body.addEventListener('click', pick, true); body.addEventListener('change', pick, true); }
  }
  function modeTabs() {
    return '<div class="idmode"><button data-mode="board" class="' + (MODE === 'board' ? 'on' : '') + '">📋 From my Board</button><button data-mode="ai" class="' + (MODE === 'ai' ? 'on' : '') + '">✨ AI ideas</button><button data-mode="stories" class="' + (MODE === 'stories' ? 'on' : '') + '">📅 Daily routine</button><button data-mode="plan" class="' + (MODE === 'plan' ? 'on' : '') + '">🗓️ Weekly planner</button></div><div id="plMix"></div>';
  }
  function weekBar(right) {
    var thisMon = shift(new Date().toISOString().slice(0, 10), -((new Date().getDay() + 6) % 7));
    var wkLabel = week === thisMon ? 'This week' : week === shift(thisMon, 7) ? 'Next week' : week === shift(thisMon, -7) ? 'Last week' : 'Week of ' + nice(week);
    return '<div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><b style="font-size:15px">Monday to Sunday</b>' + right + '</div>';
  }
  // 🏛️ this week's pillar mix (kept for 20 seconds so typing in search doesn't keep asking)
  var MIX = null, MIXAT = 0;
  function showMix() {
    var el = $('#plMix'); if (!el || !window.HQPillars) return;
    var paint = function () { el.innerHTML = window.HQPillars.mixBar(MIX); var b = el.querySelector('[data-plcfg]'); if (b) b.onclick = function () { window.HQPillars.targets(X, MIX, function (r) { MIX = r; MIXAT = Date.now(); paint(); }); }; };
    if (MIX && Date.now() - MIXAT < 20000) return paint();
    X.api('pl-mix', { week: week }).then(function (r) { MIX = r; MIXAT = Date.now(); paint(); }).catch(function () {});
  }
  function bindCommon() {
    showMix();
    $$('[data-dayedit]').forEach(function (b) { b.onclick = function () { dayEdit(b.dataset.dayedit); }; });
    $$('[data-addmine]').forEach(function (b) { b.onclick = function () { addMine(b.dataset.addmine === 'paste'); }; });
    bindSearch();
    $$('[data-day]').forEach(function (b) { b.onclick = function () { day = b.dataset.day; draw(); }; });
    $$('[data-mode]').forEach(function (b) { b.onclick = async function () { MODE = b.dataset.mode; try { localStorage.setItem('hq-ideas-mode', MODE); } catch (e) {} if (MODE === 'board' && !B) { try { B = await X.api('ideas-board', { week: week }); } catch (e) { X.toast(e.message); } } draw(); }; });
  }
  // 📅 Send to Schedule → the card goes to 📅 Scheduled and the 📤 publish details open (pictures/video + ✅ for Muse)
  function bindSched() {
    $$('[data-isched]').forEach(function (b) { b.onclick = function () {
      var id = b.dataset.isched, done = async function () { try { if (MODE === 'board') B = await X.api('ideas-board', { week: week }); else await load(); } catch (e) {} draw(); };
      if (/Publish details/.test(b.textContent)) window.HQPub.open(id, done); else window.HQPub.scheduleCard(id, b.dataset.idate, done);
    }; });
  }
  function bcard(k, dayKey) {
    var lines = String(k.script || k.caption || '').split('\n').filter(function (l) { return l.trim(); });
    var hook = (lines[0] || '').replace(/^HOOK:\s*/i, ''), rest = k.script ? k.caption : lines.slice(1).join('\n');
    return '<div class="idc bc' + (k.pin ? ' pinned' : '') + '" data-d="' + dayKey + '"><div class="idtop">' + (k.mine ? '<span class="idfmt" style="background:#FFF4D6;color:#8A5A00">✍️ Mine</span>' : '') + (k.series ? '<span class="idser">' + esc(k.series) + '</span>' : '') + '<span class="idfmt">' + (FMT[k.type] || esc(k.type)) + '</span>' + (window.HQPillars ? window.HQPillars.chip(window.HQPillars.of(k), true) : '') + '<span class="idfmt">' + (STAT[k.status] || '') + (k.planDate ? ' · ' + wd(k.planDate) : '') + '</span></div>' +
      '<h3>' + esc(k.title) + '</h3>' + (hook ? '<div class="idhook">' + esc(hook) + '</div>' : '') + (rest ? '<div class="idcap">' + esc(rest) + '</div>' : '') +
      '<div class="idbtns">' + (window.HQPub ? '<button class="btn ghost sm" data-isched="' + k.id + '" data-idate="' + esc(k.planDate || (W.dates && W.dates[dayKey]) || '') + '">' + (k.status === 'scheduled' ? '📤 Publish details' : '📅 Send to Schedule') + '</button>' : '') + '<button class="btn ghost sm" data-bcopy="' + k.id + '">📋 Copy caption</button><button class="btn primary sm" data-bopen="' + k.id + '">✏️ Edit</button>' + pinBtn('data-bpin', k) + '<button class="btn ghost sm" data-bposted="' + k.id + '">📲 Posted</button>' +
      '<select data-bmove="' + k.id + '" style="width:auto;font-size:13px;padding:5px 8px"><option value="">📅 Move to…</option>' + DAYS.filter(function (d) { return d !== dayKey; }).map(function (d) { return '<option value="' + d + '">' + DN[d] + '</option>'; }).join('') + (dayKey !== 'none' ? '<option value="none">Didn’t fit a topic</option>' : '') + '</select><button class="btn ghost sm" data-bdel="' + k.id + '" title="Delete this card">🗑 Delete</button></div></div>';
  }
  function drawBoard() {
    var b = B || { days: {}, none: [], waiting: 0, total: 0 }, d = W.cfg.days[day] || { theme: '', series: [] }, list = (b.days[day] || []);
    var placedN = DAYS.reduce(function (a, k) { return a + (b.days[k] || []).length; }, 0) + b.none.length;
    var h = '<div class="wrap" style="max-width:920px">' + css() + modeTabs() +
      '<p class="muted" style="margin:0 0 12px">Your Board cards (ideas, drafts, ready and planned — not posted) arranged under each day’s theme and series. <b>Your Board isn’t changed</b> — this only shows where each card fits. Moving a card here doesn’t move it on the Board. <b>Cards stay on their day every week</b> until you move, post or delete them — only new cards need arranging.</p>' +
      weekBar('<div class="row" style="gap:6px">' + (placedN ? '<button class="btn ghost" id="bFresh" title="Sort everything again from scratch">↺ Start again</button>' : '') + '<button class="btn ' + (b.waiting ? 'primary' : 'ghost') + '" id="bArr">' + (!placedN ? '📥 Arrange my Board' : b.waiting ? '📥 Arrange ' + b.waiting + ' new card' + (b.waiting === 1 ? '' : 's') : '↻ Check for new cards') + '</button></div>') +
      searchBar() + '<div id="idBody">' + boardBody(b) + '</div></div>';
    $('#view').innerHTML = h;
    bindCommon(); bindBoard();
  }
  function boardBody(b) {
    var d = W.cfg.days[day] || { theme: '', series: [] }, list = (b.days[day] || []);
    var placedN = DAYS.reduce(function (a, k) { return a + (b.days[k] || []).length; }, 0) + b.none.length;
    if (searching()) { var f = function (k) { return hit(k.type, [k.title, k.script, k.caption, k.series]); }; return results(DAYS.map(function (k) { return { k: k, l: (b.days[k] || []).filter(f) }; }).concat([{ k: 'none', l: b.none.filter(f) }]), bcard); }
    var h = '<div class="idtabs">' + DAYS.map(function (k) { var n = (b.days[k] || []).length; return '<button data-day="' + k + '" class="' + (k === day ? 'on' : '') + '">' + DN[k].slice(0, 3) + (k === todayKey() ? '<small>today</small>' : '') + badge(b.days[k] || [], n) + '</button>'; }).join('') + '</div>' +
      '<div class="idday"><div style="flex:1"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><b style="font-size:17px">' + DN[day] + ' — ' + esc(d.theme) + '</b><button class="btn ghost sm" data-dayedit="' + day + '" title="Edit ' + DN[day] + '’s theme and series">✏️ Edit</button></div><div class="muted" style="font-size:12.5px;margin-top:3px">' + esc(d.series.join(' · ')) + '</div><div class="muted" style="font-size:12.5px;margin-top:3px;font-weight:700">' + list.length + ' card' + (list.length === 1 ? '' : 's') + ' from your Board</div></div></div>' + '<div class="row" style="gap:8px;margin:0 0 12px;flex-wrap:wrap"><button class="btn primary sm" data-addmine="1">➕ Add my own post</button><button class="btn ghost sm" data-addmine="paste">📋 Paste several</button></div>';
    if (!placedN) h += '<div class="card" style="text-align:center;padding:26px"><div style="font-size:34px">📥</div><b>' + (b.total ? b.total + ' cards on your Board to arrange' : 'Nothing on your Board for this week yet') + '</b><p class="muted" style="margin:4px 0 0">' + (b.total ? 'Tap “Arrange my Board” — each card is placed under the day and series it fits best.' : 'Paste ideas from ChatGPT or add cards to the Board first.') + '</p></div>';
    else if (!list.length) h += '<div class="card" style="text-align:center;padding:22px"><b>No Board cards fit ' + DN[day] + ' yet</b><p class="muted" style="margin:4px 0 0">Move one here from another day, or switch to ✨ AI ideas for fresh ones.</p></div>';
    else {
      // grouped by series, in the order of the day's series
      var pins = pinFirst(list.filter(function (k) { return k.pin; })); if (pins.length) h += pinHead(pins.length) + pins.map(function (k) { return bcard(k, day); }).join('');
      list = list.filter(function (k) { return !k.pin; });
      var order = d.series.concat(['']), groups = order.map(function (sr) { return { sr: sr, l: list.filter(function (k) { return (k.series || '') === sr || (sr === '' && order.indexOf(k.series || '') < 0); }) }; }).filter(function (g) { return g.l.length; });
      h += groups.map(function (g) { return '<div class="bser">' + (g.sr ? esc(g.sr) : 'Also fits ' + DN[day]) + ' <span class="muted">· ' + g.l.length + '</span></div>' + g.l.map(function (k) { return bcard(k, day); }).join(''); }).join('');
    }
    if (b.none.length) h += '<details class="bnone"><summary>🤷🏾 Didn’t fit a topic (' + b.none.length + ')</summary>' + pinFirst(b.none).map(function (k) { return bcard(k, 'none'); }).join('') + '</details>';
    return h;
  }
  function bindBoard() {
    var b = B || { days: {}, none: [] };
    if ($('#bArr')) $('#bArr').onclick = function () { arrange(false, this); };
    if ($('#bFresh')) $('#bFresh').onclick = function () { if (confirm('Sort all your Board cards again from scratch? Any moves you made here will be undone. (Your Board isn’t changed.)')) arrange(true, this); };
    var all = function () { var a = []; DAYS.forEach(function (k) { a = a.concat(b.days[k] || []); }); return a.concat(b.none); };
    $$('[data-bcopy]').forEach(function (x) { x.onclick = function () { var k = all().filter(function (c) { return c.id === x.dataset.bcopy; })[0]; if (!k) return; try { navigator.clipboard.writeText(k.caption || k.script || ''); X.toast('Caption copied'); } catch (e) { X.toast('Couldn’t copy'); } }; });
    $$('[data-bposted]').forEach(function (x) { x.onclick = async function () { if (busy) return; busy = true; x.disabled = true; try { B = await X.api('ideas-bposted', { week: week, id: x.dataset.bposted }); X.toast('📲 Marked as posted — it’s in Posted and off this list'); drawBoard(); } catch (e) { X.toast(e.message); x.disabled = false; } busy = false; }; });
    $$('[data-bdel]').forEach(function (x) { x.onclick = async function () { if (busy) return; busy = true; x.disabled = true; try { await X.api('delete', { id: x.dataset.bdel }); B = await X.api('ideas-board', { week: week }); X.toast('🗑 Deleted — it’s in the Bin if you change your mind'); drawBoard(); } catch (e) { X.toast(e.message); x.disabled = false; } busy = false; }; });
    $$('[data-bpin]').forEach(function (x) { x.onclick = async function () { if (busy) return; busy = true; x.disabled = true; var on = !!x.dataset.on; try { B = await X.api('ideas-bpin', { week: week, id: x.dataset.bpin, on: on }); X.toast(on ? '📌 Pinned to the top' : 'Unpinned'); } catch (e) { X.toast(e.message); } busy = false; drawBoard(); }; });
    $$('[data-bopen]').forEach(function (x) { x.onclick = function () { if (X.open) X.open(x.dataset.bopen); }; });
    bindSched();
    $$('[data-bmove]').forEach(function (x) { x.onchange = async function () { if (!x.value || busy) return; busy = true; var to = x.value; try { B = await X.api('ideas-bmove', { week: week, id: x.dataset.bmove, day: to }); X.toast(to === 'none' ? 'Moved to “Didn’t fit a topic”' : '📅 Now showing on ' + DN[to] + ' (your Board isn’t changed)'); } catch (e) { X.toast(e.message); } busy = false; drawBoard(); }; });
  }
  async function arrange(fresh, btn) {
    if (busy) return; busy = true; btn.disabled = true;
    try {
      for (var part = 0; part < 30; part++) {
        btn.textContent = '📥 Arranging your Board…' + (B && B.total ? ' (' + (B.total - B.waiting) + '/' + B.total + ')' : '');
        B = await X.api('ideas-arrange', { week: week, fresh: fresh && part === 0 });
        if (B.done) break;
      }
      X.toast('📥 Board arranged by weekly topic');
    } catch (e) { X.toast(e.message); }
    busy = false; drawBoard();
  }
  async function go(w) { try { day = ''; await load(w); B = MODE === 'board' ? await X.api('ideas-board', { week: week }) : null; draw(); } catch (e) { X.toast(e.message); } }
  async function act(b, action, extra, msg) {
    if (busy) return; busy = true; b.disabled = true;
    try { W = await X.api(action, Object.assign({ week: week, day: day }, extra)); X.toast(msg); MIXAT = 0; draw(); } catch (e) { X.toast(e.message); b.disabled = false; }
    busy = false;
  }
  async function make(days, btn) {
    if (busy) return; if (!days.length) { X.toast('Every day already has ideas'); return; }
    busy = true; btn.disabled = true;
    for (var i = 0; i < days.length; i++) {
      btn.textContent = '✨ Thinking up ' + DN[days[i]] + '’s ideas…' + (days.length > 1 ? ' (' + (i + 1) + '/' + days.length + ')' : '');
      // a day is made in parts (a few series at a time) so nothing times out
      for (var part = 0; part < 12; part++) {
        try { W = await X.api('ideas-make', { week: week, day: days[i], part: part }); } catch (e) { X.toast(DN[days[i]] + ': ' + e.message); break; }
        if (W.done) break;
        btn.textContent = '✨ ' + DN[days[i]] + ': ' + (W.days[days[i]] || []).length + ' ideas so far…' + (days.length > 1 ? ' (' + (i + 1) + '/' + days.length + ')' : '');
        if (days[i] === day && $('#view .idc') === null) { /* keep the button text */ }
      }
    }
    busy = false; if (days.length === 1) day = days[0]; draw();
  }

  // ✏️ one day's theme and series: reword, reorder (↑ ↓), delete or add
  function dayEdit(k) {
    var c = W.cfg, items = (c.days[k].series || []).slice();
    var s = X.sheet('<h2>✏️ ' + DN[k] + '</h2><label style="font-weight:800">Theme</label><input id="deT" value="' + esc(c.days[k].theme) + '" style="width:100%;margin:4px 0 12px" placeholder="e.g. Weekend">' +
      '<label style="font-weight:800">Series <span class="muted" style="font-weight:500">· ideas and Board cards are grouped under these</span></label><div id="deL" style="margin-top:6px"></div><button class="btn ghost sm" id="deA">＋ Add a series</button>' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn ghost" id="deX">Cancel</button><button class="btn primary" id="deS">Save</button></div>');
    var paint = function () {
      $('#deL', s).innerHTML = items.map(function (t, i) { return '<div class="row" style="gap:6px;margin-bottom:6px;align-items:center;flex-wrap:nowrap"><input data-di="' + i + '" value="' + esc(t) + '" style="flex:1;min-width:0"><button class="btn ghost sm" data-du="' + i + '"' + (i ? '' : ' disabled') + ' title="Move up">↑</button><button class="btn ghost sm" data-dd="' + i + '"' + (i < items.length - 1 ? '' : ' disabled') + ' title="Move down">↓</button><button class="btn ghost sm" data-dx="' + i + '" title="Delete">🗑</button></div>'; }).join('') || '<p class="muted">No series yet — add one.</p>';
      $$('[data-di]', s).forEach(function (x) { x.oninput = function () { items[+x.dataset.di] = x.value; }; });
      $$('[data-du]', s).forEach(function (b) { b.onclick = function () { var i = +b.dataset.du, t = items[i]; items[i] = items[i - 1]; items[i - 1] = t; paint(); }; });
      $$('[data-dd]', s).forEach(function (b) { b.onclick = function () { var i = +b.dataset.dd, t = items[i]; items[i] = items[i + 1]; items[i + 1] = t; paint(); }; });
      $$('[data-dx]', s).forEach(function (b) { b.onclick = function () { items.splice(+b.dataset.dx, 1); paint(); }; });
    };
    paint();
    $('#deA', s).onclick = function () { items.push(''); paint(); var l = $$('[data-di]', s); if (l.length) l[l.length - 1].focus(); };
    $('#deX', s).onclick = function () { s.remove(); };
    $('#deS', s).onclick = async function () {
      var cfg = { perDay: c.perDay || 0, news: c.news || '', days: {} };
      DAYS.forEach(function (d) { cfg.days[d] = { theme: c.days[d].theme, series: c.days[d].series.slice() }; });
      cfg.days[k] = { theme: $('#deT', s).value, series: items.map(function (t) { return t.trim(); }).filter(Boolean) };
      this.disabled = true;
      try { W = await X.api('ideas-cfg', { week: week, cfg: cfg }); s.remove(); X.toast('✏️ ' + DN[k] + ' saved'); draw(); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }
  function themes() {
    var c = W.cfg;
    var s = X.sheet('<h2>⚙️ Your weekly themes</h2><p class="muted" style="margin:4px 0 12px">One series per line. Each day, ideas come from a few different series, taking turns so all of them get used. Ones starting with ✨ were added as suggestions — delete any you don’t want. The last one each day promotes Auntie Tobi itself.</p>' +
      '<label style="display:flex;align-items:center;gap:8px;font-weight:700;margin-bottom:12px">Ideas per day <select id="idPer" style="width:auto">' + [[0, 'One for every series (recommended)'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === (c.perDay || 0) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<div style="margin-bottom:16px"><label style="font-weight:800">📣 About Auntie Tobi — what’s new</label><div class="muted" style="font-size:12.5px;margin:2px 0 6px">The facts used for posts promoting the app, My Plan, Business Club, Marketplace and new features. Add each new feature here (one per line) so the ideas can talk about it.</div><textarea id="idNews" rows="7" style="width:100%;font-size:13px">' + esc(c.news || '') + '</textarea></div>' +
      DAYS.map(function (k) { return '<div style="margin-bottom:14px"><label style="font-weight:800">' + DN[k] + '</label><input id="idT_' + k + '" value="' + esc(c.days[k].theme) + '" style="width:100%;margin:4px 0 6px" placeholder="Theme"><textarea id="idS_' + k + '" rows="6" style="width:100%;font-size:13.5px">' + esc(c.days[k].series.join('\n')) + '</textarea></div>'; }).join('') +
      '<div class="row" style="justify-content:flex-end;gap:8px"><button class="btn ghost" id="idX">Cancel</button><button class="btn primary" id="idSave">Save</button></div>');
    $('#idX', s).onclick = function () { s.remove(); };
    $('#idSave', s).onclick = async function () {
      var cfg = { perDay: +$('#idPer', s).value, news: $('#idNews', s).value, days: {} };
      DAYS.forEach(function (k) { cfg.days[k] = { theme: $('#idT_' + k, s).value, series: $('#idS_' + k, s).value.split('\n') }; });
      this.disabled = true;
      try { W = await X.api('ideas-cfg', { week: week, cfg: cfg }); s.remove(); X.toast('Themes saved'); draw(); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }

  function css() {
    return '<style>.idask{background:#fff;border:1.5px solid #CFE3D8;border-radius:14px;padding:12px 14px;margin:0 0 12px}.idauto{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:#F3FAF6;border:1px solid #CFE3D8;border-radius:14px;padding:10px 12px;margin:0 0 12px}.idnow{display:flex;gap:6px;margin:10px 0 2px;flex-wrap:wrap}.idsw{display:flex;gap:10px;align-items:flex-start;padding:6px 4px;border-top:1px solid #F3F1EC}.idsw input{width:18px;height:18px;margin-top:2px;flex:none;accent-color:#127A57}.idsw small{display:block;color:#6B7280;font-size:12.5px;line-height:1.4}</style>' + '<style>.idmode{display:inline-flex;background:#ECEDF1;border-radius:12px;padding:3px;margin-bottom:12px}.idmode button{border:0;background:none;font:inherit;font-weight:800;font-size:14px;padding:8px 14px;border-radius:9px;cursor:pointer;color:#4B5563;min-height:0}.idmode button.on{background:#0F1E36;color:#FFB81C}' +
      '.idsrch{margin:4px 0 6px}.idsin{position:relative}.idsin input{width:100%;box-sizing:border-box;padding:11px 40px 11px 14px;border:1px solid #D9DCE3;border-radius:12px;font:inherit;font-size:15px;background:#fff}.idsin button{position:absolute;right:6px;top:50%;transform:translateY(-50%);border:0;background:#F3F4F6;border-radius:9px;width:30px;height:30px;cursor:pointer;font-weight:800;min-height:0}' +
      '.idchips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.idchips button{border:1px solid #ECEDF1;background:#fff;border-radius:20px;padding:6px 12px;font:inherit;font-weight:700;font-size:13px;cursor:pointer;color:#0F1E36;min-height:0}.idchips button.on{background:#0F1E36;border-color:#0F1E36;color:#FFB81C}.idchips button:disabled{opacity:.4;cursor:default}.sday{font-weight:800;font-size:15px;margin:16px 0 8px;padding-bottom:4px;border-bottom:2px solid #FFB81C;color:#0F1E36}' +
      '.idc.pinned{border:2px solid #FFB81C;background:#FFFBF0}.btn.pinon{background:#FFB81C;color:#0F1E36;border-color:#FFB81C}.bser.pinh{color:#B7791F}' +
      '.bser{font-weight:800;font-size:14px;margin:16px 0 8px;color:#0F1E36}.bnone{margin-top:18px}.bnone summary{cursor:pointer;font-weight:800;font-size:15px;margin-bottom:10px}' +
      '.idtabs{display:flex;gap:6px;margin:14px 0 12px;scrollbar-width:none;padding-top:8px;overflow-x:auto}.idtabs button{flex:1;min-width:64px;border:1px solid #ECEDF1;background:#fff;border-radius:12px;padding:7px 4px;font:inherit;font-weight:800;font-size:13px;color:#0F1E36;cursor:pointer;position:relative;min-height:0}' +
      '.idtabs small{display:block;font-weight:600;font-size:11.5px;color:#6B7280}.idtabs button.on{background:#0F1E36;border-color:#0F1E36;color:#FFB81C}.idtabs button.on small{color:#fff}' +
      '.idtabs i{position:absolute;top:-6px;right:-4px;font-style:normal;background:#FFB81C;color:#0F1E36;font-size:10.5px;font-weight:800;border-radius:9px;padding:1px 6px}' +
      '.idday{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px;flex-wrap:wrap}.idday>div{flex:1;min-width:240px}' +
      '.idc{background:#fff;border:1px solid #ECEDF1;border-radius:16px;padding:14px 16px;margin-bottom:12px}.idc.kept{border:2px solid #057A44;background:#F6FBF8}' +
      '.idtop{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.idser{background:#0F1E36;color:#FFB81C;font-size:12px;font-weight:800;border-radius:10px;padding:3px 9px}.idfmt{background:#F3F4F6;font-size:12px;font-weight:700;border-radius:10px;padding:3px 9px}' +
      '.idc h3{margin:9px 0 6px;font-size:17px}.idhook{font-size:15px;font-weight:700;color:#057A44;margin-bottom:8px}' +
      '.idsl{margin:0 0 8px 20px;padding:0;font-size:13.5px;line-height:1.55}.idcap{white-space:pre-wrap;font-size:13.5px;line-height:1.5;background:#FAFAF7;border-radius:10px;padding:9px 11px;margin-bottom:8px;max-height:150px;overflow:auto}' +
      '.idwhy{font-size:12.5px;color:#4B5563;margin-top:3px}.idbtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:11px;align-items:center}.idok{color:#057A44;font-weight:800;font-size:13.5px;margin-right:6px}</style>';
  }

  window.HQIdeas = { init: function (x) { X = x; }, view: view, mode: function (m) { MODE = m; } };
})();
