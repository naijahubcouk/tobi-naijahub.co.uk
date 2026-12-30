/*
 * Auntie Tobi HQ — 📅 Weekly posting planner (inside ✨ Weekly ideas).
 * 3 posts a day, Monday to Sunday, laid out to her pillar mix. For each slot: ✨ Get 6 ideas (that slot's series,
 * pillar and what it is) or 📋 choose from the day's ideas → it goes on the Board and Calendar for that day and time
 * (so the weekly mix fills in) → ✅ Posted when it's out. ✏️ change any slot's time, pillar, series or words.
 * Nothing is written or posted by itself.
 */
(function () {
  'use strict';
  var DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], DN = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
  var FMT = { carousel: '🎠 Carousel', post: '🖼️ Post', reel: '🎬 Reel', story: '📱 Story', blog: '📝 Blog' };
  var X = null, EL = null, D = null, MIX = null, IW = null, busy = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $$(s, r) { return Array.prototype.slice.call((r || EL).querySelectorAll(s)); }
  function PL() { return window.HQPillars; }
  function chip(k) { return PL() ? PL().chip(k, true) : esc(k); }
  function niceDate(d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function time12(t) { var h = Number(t.slice(0, 2)), m = t.slice(3); return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? 'am' : 'pm'); }
  function css() {
    return '<style>.pnhead{background:#fff;border:1.5px solid #CFE3D8;border-radius:14px;padding:12px 14px;margin:0 0 12px}.pnday{background:#fff;border:1px solid #E7E2D8;border-radius:14px;padding:12px;margin:0 0 12px}' +
      '.pnday.today{border:2px solid #1FA463}.pnslots{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;margin-top:8px}' +
      '.pnslot{border-radius:12px;padding:10px 12px;border:1px solid #EEE9DF;border-left:5px solid #ccc;background:#FCFBF8;display:flex;flex-direction:column;gap:6px}' +
      '.pnslot.done{background:#F1FAF4}.pnslot .what{font-size:13px;color:#3d3d3d}.pnslot .ser{font-size:11.5px;color:#777}.pnslot .pick{background:#fff;border:1px solid #E7E2D8;border-radius:10px;padding:8px 10px;font-size:13.5px;font-weight:700}' +
      '.pnslot .acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto}.pnbar{display:flex;height:10px;border-radius:999px;overflow:hidden;background:#F1EFEA;gap:2px;margin:8px 0}' +
      '.pnidea{border:1px solid #E7E2D8;border-radius:12px;padding:10px 12px;margin:0 0 8px}</style>';
  }
  async function load() { var r = await Promise.all([X.api('ideas-plan', {}), MIX ? Promise.resolve(MIX) : X.api('pl-mix', {}).catch(function () { return null; })]); D = r[0]; MIX = r[1]; }
  async function view(el, x) {
    X = x; EL = el; el.innerHTML = '<p class="muted" style="padding:16px 0">Loading your planner…</p>';
    try { await load(); } catch (e) { el.innerHTML = '<p style="color:#B42318;font-weight:700">' + esc(e.message) + '</p>'; return; }
    draw();
  }
  function head() {
    var P = PL(), L = P ? P.LIST : ['inform', 'help', 'show', 'entertain', 'connect'], tot = D.total || 1, aim = (MIX && MIX.mix) || { inform: 25, help: 25, show: 20, entertain: 15, connect: 15 };
    var at = L.reduce(function (a, k) { return a + (aim[k] || 0); }, 0) || 100;
    return '<div class="pnhead"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b style="font-size:15px">📅 Weekly planner — ' + D.total + ' posts, Monday to Sunday</b>' +
      '<div class="muted" style="font-size:12.5px">For each post: ✨ get 6 ideas, pick one — it goes on your Board and Calendar for that day and time. Then ✅ when it’s posted. Nothing is posted for you.</div></div>' +
      '<div style="font-size:13px;white-space:nowrap"><b>' + D.filled + '</b> of ' + D.total + ' picked · <b>' + D.posted + '</b> posted</div></div>' +
      '<div class="pnbar">' + L.map(function (k) { return D.plan[k] ? '<div style="flex:' + D.plan[k] + ';background:' + (P ? P.P[k].c : '#999') + '"></div>' : ''; }).join('') + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px"><span class="muted">Your plan:</span>' + L.map(function (k) { return '<span>' + chip(k) + ' <b>' + (D.plan[k] || 0) + '</b> (' + Math.round((D.plan[k] || 0) / tot * 100) + '%) <span class="muted">aim ' + Math.round((aim[k] || 0) / at * 100) + '%</span></span>'; }).join('') + '</div></div>';
  }
  function slotHtml(d, s, i) {
    var P = PL(), col = P && P.P[s.pillar] ? P.P[s.pillar].c : '#ccc', p = s.pick;
    return '<div class="pnslot' + (p && p.posted ? ' done' : '') + '" style="border-left-color:' + col + '">' +
      '<div class="row" style="justify-content:space-between;align-items:center;gap:6px"><b style="font-size:13.5px">🕗 ' + time12(s.time) + ' ' + chip(s.pillar) + '</b><button class="btn link" data-pnedit="' + d + ':' + i + '" title="Change this slot">✏️</button></div>' +
      '<div class="what">' + esc(s.what || '—') + '</div>' + (s.series ? '<div class="ser">' + esc(s.series) + '</div>' : '') +
      (p ? '<div class="pick">' + esc(p.title) + (p.format ? ' <span class="muted" style="font-weight:500;font-size:12px">· ' + (FMT[p.format] || esc(p.format)) + '</span>' : '') + '</div>' +
        '<div class="acts"><label class="chk" style="font-size:13px;font-weight:700"><input type="checkbox" data-pntick="' + d + ':' + i + '"' + (p.posted ? ' checked' : '') + '> ✅ Posted</label><button class="btn link" data-pnclear="' + d + ':' + i + '">↩️ Pick another</button></div>'
        : '<div class="acts"><button class="btn primary sm" data-pnask="' + d + ':' + i + '">✨ Get 6 ideas</button><button class="btn ghost sm" data-pnchoose="' + d + ':' + i + '">📋 From ' + DN[d] + '’s ideas</button></div>') + '</div>';
  }
  function draw() {
    var order = DAYS.slice().sort(function (a, b) { return D.days[a].date.localeCompare(D.days[b].date); });   // starts from today
    var h = css() + head() + order.map(function (d) {
      var x = D.days[d];
      return '<div class="pnday' + (x.date === D.today ? ' today' : '') + '"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><b style="font-size:15px">' + DN[d] + ' <span class="muted" style="font-weight:500;font-size:13px">· ' + niceDate(x.date) + (x.date === D.today ? ' · today' : '') + '</span></b>' +
        (x.slots.length < 6 ? '<button class="btn link" data-pnadd="' + d + '">＋ Add a post</button>' : '') + '</div><div class="pnslots">' + x.slots.map(function (s, i) { return slotHtml(d, s, i); }).join('') + '</div></div>';
    }).join('') + (D.custom ? '<p style="text-align:center"><button class="btn link" id="pnReset">↺ Back to the 21-post plan</button></p>' : '');
    EL.innerHTML = h; bind();
  }
  function ds(v) { var a = v.split(':'); return { day: a[0], slot: Number(a[1]) }; }
  async function run(fn, b) { if (busy) return; busy = true; if (b) b.disabled = true; try { await fn(); } catch (e) { X.toast(e.message); } busy = false; draw(); }
  function bind() {
    $$('[data-pnask]').forEach(function (b) { b.onclick = function () { ask(ds(b.dataset.pnask), b); }; });
    $$('[data-pnchoose]').forEach(function (b) { b.onclick = function () { choose(ds(b.dataset.pnchoose)); }; });
    $$('[data-pnedit]').forEach(function (b) { b.onclick = function () { edit(ds(b.dataset.pnedit)); }; });
    $$('[data-pnadd]').forEach(function (b) { b.onclick = function () { run(async function () { D = await X.api('ideas-plan-slot', { day: b.dataset.pnadd, slotData: { add: true, time: '21:00', pillar: 'connect', what: 'Another post' } }); X.toast('＋ Added — ✏️ change its time and pillar'); }, b); }; });
    $$('[data-pntick]').forEach(function (c) { c.onchange = function () { var v = ds(c.dataset.pntick); run(async function () { D = await X.api('ideas-plan-tick', { day: v.day, slot: v.slot, on: c.checked }); X.toast(c.checked ? '✅ Posted — nice one' : 'Back to planned'); }); }; });
    $$('[data-pnclear]').forEach(function (b) { b.onclick = function () { var v = ds(b.dataset.pnclear); run(async function () { D = await X.api('ideas-plan-clear', { day: v.day, slot: v.slot }); X.toast('↩️ Slot cleared — the idea stays on your Board'); }, b); }; });
    var r = EL.querySelector('#pnReset'); if (r) r.onclick = function () { if (!confirm('Put every day back to the 21-post plan? Your picks stay.')) return; run(async function () { D = await X.api('ideas-plan-reset', {}); }); };
  }
  function ideaCard(it) {
    return '<div class="pnidea"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px">' + (PL() ? chip(PL().of(it)) : '') + (it.format ? '<span class="muted" style="font-size:12px">' + (FMT[it.format] || esc(it.format)) + '</span>' : '') + (it.series ? '<span class="muted" style="font-size:11.5px">· ' + esc(it.series) + '</span>' : '') + '</div>' +
      '<b>' + esc(it.title) + '</b>' + (it.hook ? '<div class="muted" style="font-size:13px;margin-top:2px">' + esc(it.hook) + '</div>' : '') +
      '<div style="margin-top:8px"><button class="btn primary sm" data-pnuse="' + esc(it.id) + '">✅ Use this</button></div></div>';
  }
  function chooser(v, title, list, more) {
    var s = X.sheet('<h2 style="margin-top:0">' + title + '</h2><p class="muted" style="margin:0 0 10px">' + DN[v.day] + ' · ' + time12(D.days[v.day].slots[v.slot].time) + ' · ' + chip(D.days[v.day].slots[v.slot].pillar) + ' — the ones you don’t use stay in ✨ AI ideas for ' + DN[v.day] + '.</p>' +
      (list.length ? list.map(ideaCard).join('') : '<p class="muted">No ideas for ' + DN[v.day] + ' yet — tap ✨ Get 6 ideas.</p>') +
      '<div class="row" style="gap:8px;justify-content:flex-end;margin-top:6px">' + (more ? '<button class="btn ghost" data-pnmore>➕ 6 more</button>' : '<button class="btn ghost" data-pnmore>✨ Get 6 ideas</button>') + '<button class="btn ghost" data-pnx>Close</button></div>');
    var box = s.querySelector('.sheet') || s;
    box.querySelector('[data-pnx]').onclick = function () { s.remove(); };
    box.querySelector('[data-pnmore]').onclick = function () { s.remove(); ask(v, null); };
    Array.prototype.forEach.call(box.querySelectorAll('[data-pnuse]'), function (b) { b.onclick = async function () { b.disabled = true; b.textContent = 'Adding…'; try { D = await X.api('ideas-plan-pick', { day: v.day, slot: v.slot, id: b.dataset.pnuse }); s.remove(); X.toast('📅 On your Board and Calendar for ' + DN[v.day] + ' at ' + time12(D.days[v.day].slots[v.slot].time)); draw(); } catch (e) { b.disabled = false; b.textContent = '✅ Use this'; X.toast(e.message); } }; });
  }
  async function ask(v, b) {
    if (busy) return; busy = true; if (b) { b.disabled = true; b.textContent = '✨ Thinking up 6…'; } else X.toast('✨ Thinking up 6 ideas…');
    try { var r = await X.api('ideas-plan-ask', { day: v.day, slot: v.slot }); IW = r.week; var fresh = (r.week.days[v.day] || []).filter(function (it) { return r.fresh.indexOf(it.id) >= 0; }); busy = false; draw(); chooser(v, '✨ 6 ideas for this post', fresh, true); }
    catch (e) { busy = false; X.toast(e.message); draw(); }
  }
  async function choose(v) {
    try { IW = await X.api('ideas-week', {}); } catch (e) { return X.toast(e.message); }
    var used = {}; DAYS.forEach(function (d) { D.days[d].slots.forEach(function (s) { if (s.pick) used[s.pick.ideaId] = 1; }); });
    var want = D.days[v.day].slots[v.slot].pillar, list = (IW.days[v.day] || []).filter(function (it) { return !used[it.id] && it.state !== 'posted'; });
    list.sort(function (a, b) { var pa = PL() ? PL().of(a) : '', pb = PL() ? PL().of(b) : ''; return (pb === want) - (pa === want); });
    chooser(v, '📋 Choose from ' + DN[v.day] + '’s ideas', list, false);
  }
  function edit(v) {
    var s0 = D.days[v.day].slots[v.slot], P = PL(), series = ((IW && IW.cfg && IW.cfg.days[v.day]) || {}).series;
    var open = function (ser) {
      var s = X.sheet('<h2 style="margin-top:0">✏️ ' + DN[v.day] + ' · post ' + (v.slot + 1) + '</h2>' +
        '<label>Time</label><input type="time" id="peT" value="' + s0.time + '" style="width:auto">' +
        '<label>Pillar</label><select id="peP">' + (P ? P.options(s0.pillar) : '') + '</select>' +
        '<label>Series <span class="muted" style="font-weight:400">(from ' + DN[v.day] + '’s series — or a mix)</span></label><select id="peS"><option value="">🎲 A mix of ' + DN[v.day] + '’s series</option>' + (ser || []).map(function (x) { return '<option' + (x === s0.series ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + (s0.series && (ser || []).indexOf(s0.series) < 0 ? '<option selected>' + esc(s0.series) + '</option>' : '') + '</select>' +
        '<label>What it is</label><input id="peW" maxlength="160" value="' + esc(s0.what) + '" placeholder="e.g. A money value post — saving, bills, benefits">' +
        '<div class="row" style="gap:8px;margin-top:14px;justify-content:space-between"><button class="btn link" id="peDel" style="color:#B42318">🗑 Remove this post</button><span class="row" style="gap:8px"><button class="btn ghost" id="peX">Cancel</button><button class="btn primary" id="peOk">💾 Save</button></span></div>');
      var box = s.querySelector('.sheet') || s, q = function (k) { return box.querySelector(k); };
      q('#peX').onclick = function () { s.remove(); };
      q('#peOk').onclick = function () { var b = this; run(async function () { D = await X.api('ideas-plan-slot', { day: v.day, slot: v.slot, slotData: { time: q('#peT').value, pillar: q('#peP').value, series: q('#peS').value, what: q('#peW').value } }); s.remove(); X.toast('💾 Saved — every ' + DN[v.day] + ' from now on'); }, b); };
      q('#peDel').onclick = function () { if (!confirm('Remove this post from every ' + DN[v.day] + '?')) return; var b = this; run(async function () { D = await X.api('ideas-plan-slot', { day: v.day, slot: v.slot, slotData: { remove: true } }); s.remove(); X.toast('🗑 Removed'); }, b); };
    };
    if (series) return open(series);
    X.api('ideas-week', {}).then(function (w) { IW = w; open(((w.cfg && w.cfg.days[v.day]) || {}).series || []); }).catch(function (e) { X.toast(e.message); });
  }
  window.HQPlanner = { view: view };
})();
