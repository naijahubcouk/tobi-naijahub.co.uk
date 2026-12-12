/*
 * Auntie Tobi HQ — 🎯 2027 goals + 💡 Ideas for later (admin only).
 * The six 2027 targets with live progress (Instagram, directory, Google Analytics, Club and Bookkeeping fill in by
 * themselves; WhatsApp is typed in once a month), this quarter's and month's business focus, and a parking place for
 * new ideas that's reviewed once a quarter — so new ideas wait instead of being built straight away.
 *
 *   HQGoals.init({ api, toast, esc })   HQGoals.view()   HQGoals.todayBox() → Promise<html> (then HQGoals.bindToday(el))
 */
(function () {
  'use strict';
  var X = null, G = null, L = null, SHOW = 'later';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function num(v, money) { if (v == null) return '—'; return (money ? '£' : '') + Number(v).toLocaleString('en-GB'); }
  function pct(r) { return r.v == null ? 0 : Math.max(0, Math.min(100, Math.round(r.v / r.target * 100))); }
  function css() {
    return '<style>.glw{max-width:920px}.glq{background:#0F1E36;color:#fff;border-radius:16px;padding:14px 16px;margin-bottom:12px}.glq b{color:#FFB81C}.glq .m{opacity:.85;font-size:13px;margin-top:4px}' +
      '.glg{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}.glc{border:1px solid var(--line,#EEE9DD);border-radius:14px;padding:12px 14px;background:#fff}' +
      '.glc .glv{font-size:22px;font-weight:800;color:#0F1E36}.glc .gll{font-size:12.5px;color:#6B7280}.glbar{height:9px;border-radius:999px;background:#F1EFEA;overflow:hidden;margin:8px 0 6px}.glbar i{display:block;height:100%;background:#057A44;border-radius:999px}' +
      '.glsrc{font-size:11.5px;color:#9CA3AF}.gli{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid #F0EDE6}.gli .tx{flex:1;min-width:0}.gli .tx b{font-size:14px}.gli .w{font-size:12.5px;color:#6B7280}' +
      '.gli .bt{display:flex;gap:4px;flex-wrap:wrap}.gli .bt .btn{padding:4px 9px;font-size:12px}</style>';
  }
  async function view() {
    $('#ttl').textContent = '🎯 2027 goals';
    $('#topRight').innerHTML = '<button class="btn ghost" id="glT">🎯 Change targets</button>';
    $('#view').innerHTML = '<div class="wrap glw"><p class="muted">Loading…</p></div>';
    try { var r = await Promise.all([X.api('gl-view', {}), X.api('lt-list', {})]); G = r[0]; L = r[1]; draw(); }
    catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; }
    $('#glT').onclick = targets;
  }
  function trend(r) {
    var h = (G.hist || []).filter(function (x) { return x[r.k] != null; });
    if (h.length < 2) return '';
    var a = h[h.length - 2][r.k], b = h[h.length - 1][r.k], d = b - a;
    return ' · ' + (d >= 0 ? '↑ ' : '↓ ') + num(Math.abs(d), r.money) + ' since ' + new Date(h[h.length - 2].m + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  }
  function card(r, small) {
    var p = pct(r);
    return '<div class="glc"><div class="gll">' + r.e + ' ' + esc(r.name) + '</div><div class="glv">' + num(r.v, r.money) + ' <span class="gll" style="font-weight:600">/ ' + num(r.target, r.money) + '</span></div>' +
      '<div class="glbar"><i style="width:' + p + '%"></i></div><div class="glsrc">' + p + '% of the 2027 target' + (small ? '' : trend(r)) + '</div>' +
      (small ? '' : '<div class="glsrc" style="margin-top:4px">' + (r.src === 'auto' ? '🔄 ' + esc(r.note || r.how) : r.src === 'typed' ? '✏️ Typed in ' + esc(r.at) : '⚠️ ' + esc(r.how)) + '</div>' +
        (r.src !== 'auto' || r.k === 'whatsapp' ? '<div class="row" style="gap:6px;margin-top:6px"><input data-gln="' + r.k + '" inputmode="numeric" placeholder="Type this month’s number" style="flex:1;min-width:0;padding:6px 8px;font-size:13px"><button class="btn ghost" data-glsave="' + r.k + '" style="padding:5px 10px;font-size:12.5px">Save</button></div>' : '')) + '</div>';
  }
  function draw() {
    var items = L.items, by = function (s) { return items.filter(function (i) { return i.state === s; }); };
    var old = by('later').filter(function (i) { return (i.q || '') < L.q; });
    $('#view').innerHTML = '<div class="wrap glw">' + css() +
      '<div class="glq"><div>' + esc(G.year) + ' · <b>' + esc(G.quarter.q) + ' — ' + esc(G.quarter.theme) + '</b></div><div class="m">' + esc(G.quarter.focus) + '</div><div class="m">📅 ' + esc(G.month.name) + ' focus: <b style="color:#fff">' + esc(G.month.focus) + '</b></div></div>' +
      '<div class="glg">' + G.rows.map(function (r) { return card(r); }).join('') + '</div>' +
      '<p class="muted" style="font-size:12px;margin:6px 0 18px">Planning targets, not forecasts — review them each quarter. One snapshot is kept each month for the trend.</p>' +
      '<div class="h2">💡 Ideas for later</div>' +
      '<p class="muted" style="margin:-4px 0 8px">Park new ideas here instead of building them straight away. Once a quarter, decide: do it now, keep waiting, or drop it.</p>' +
      '<div class="card" style="padding:12px 14px"><input id="ltT" maxlength="300" placeholder="The idea (e.g. Auntie Tobi podcast)"><input id="ltW" maxlength="300" placeholder="Why it might be worth it (optional)" style="margin-top:6px"><button class="btn primary" id="ltAdd" style="margin-top:8px">💡 Park it</button></div>' +
      (L.review && old.length ? '<div class="card" style="margin-top:10px;background:#FFF8E6;border-color:#F2D58A"><b>🗓️ Quarterly review: ' + old.length + ' idea' + (old.length > 1 ? 's' : '') + ' from earlier quarters</b><div class="muted" style="font-size:12.5px">For each one: ▶️ do it now (it fits this quarter’s focus), ⏳ keep waiting, or 🗑️ drop it.</div>' +
        old.map(function (i) { return item(i, true); }).join('') + '<button class="btn ghost" id="ltDone" style="margin-top:8px">✅ Done reviewing for ' + esc(L.q.replace('-', ' ')) + '</button></div>' : '') +
      '<div class="chipbar" style="margin:12px 0 4px">' + [['later', '⏳ Parked'], ['doing', '▶️ Doing'], ['dropped', '🗑️ Dropped']].map(function (t) { return '<button class="chip" data-lts="' + t[0] + '" aria-pressed="' + (SHOW === t[0]) + '">' + t[1] + ' (' + by(t[0]).length + ')</button>'; }).join('') + '</div>' +
      '<div class="card" style="padding:4px 14px">' + (by(SHOW).length ? by(SHOW).map(function (i) { return item(i); }).join('') : '<p class="muted" style="margin:10px 0">Nothing here.</p>') + '</div></div>';
    bind();
  }
  function item(i, review) {
    return '<div class="gli"><div class="tx"><b>' + esc(i.text) + '</b>' + (i.why ? '<div class="w">' + esc(i.why) + '</div>' : '') + '<div class="w">Parked ' + new Date(i.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + '</div></div><div class="bt">' +
      (i.state !== 'doing' ? '<button class="btn ghost" data-lt="' + i.id + '" data-st="doing" title="Do it now">▶️</button>' : '') + (i.state !== 'later' || review ? '<button class="btn ghost" data-lt="' + i.id + '" data-st="later" title="Keep waiting">⏳</button>' : '') +
      (i.state !== 'dropped' ? '<button class="btn ghost" data-lt="' + i.id + '" data-st="dropped" title="Drop it">🗑️</button>' : '<button class="btn ghost" data-lt="' + i.id + '" data-st="deleted" title="Delete for good">✕</button>') + '</div></div>';
  }
  function bind() {
    $$('[data-glsave]').forEach(function (b) { b.onclick = async function () { var k = b.dataset.glsave, v = $('[data-gln="' + k + '"]').value.trim(); if (!v) return X.toast('Type the number first.'); b.disabled = true; try { G = await X.api('gl-num', { k: k, v: v }); draw(); X.toast('✏️ Saved'); } catch (e) { b.disabled = false; X.toast(e.message); } }; });
    $('#ltAdd').onclick = async function () { var t = $('#ltT').value.trim(); if (t.length < 3) return X.toast('Write the idea first.'); this.disabled = true; try { L = await X.api('lt-add', { text: t, why: $('#ltW').value }); SHOW = 'later'; draw(); X.toast('💡 Parked for later'); } catch (e) { this.disabled = false; X.toast(e.message); } };
    $$('[data-lt]').forEach(function (b) { b.onclick = async function () { b.disabled = true; try { L = await X.api('lt-set', { id: b.dataset.lt, state: b.dataset.st }); draw(); X.toast({ doing: '▶️ Marked as doing', later: '⏳ Parked again', dropped: '🗑️ Dropped', deleted: 'Deleted' }[b.dataset.st]); } catch (e) { b.disabled = false; X.toast(e.message); } }; });
    $$('[data-lts]').forEach(function (b) { b.onclick = function () { SHOW = b.dataset.lts; draw(); }; });
    if ($('#ltDone')) $('#ltDone').onclick = async function () { this.disabled = true; try { L = await X.api('lt-reviewed', {}); draw(); X.toast('✅ Review done'); } catch (e) { this.disabled = false; X.toast(e.message); } };
  }
  function targets() {
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div style="background:#fff;width:100%;max-width:480px;border-radius:18px 18px 0 0;padding:16px 16px 26px"><b>🎯 2027 targets</b><div class="muted" style="font-size:12.5px">Planning targets — change them as the year teaches you.</div>' +
      G.rows.map(function (r) { return '<div class="row" style="gap:8px;align-items:center;margin-top:8px"><span style="flex:1">' + r.e + ' ' + esc(r.name) + '</span>' + (r.money ? '£' : '') + '<input data-glt="' + r.k + '" inputmode="numeric" value="' + r.target + '" style="width:110px"></div>'; }).join('') +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" id="gtS">💾 Save</button><button class="btn ghost" id="gtX">Cancel</button></div></div>';
    document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    $('#gtX', ov).onclick = function () { ov.remove(); };
    $('#gtS', ov).onclick = async function () {
      var t = {}; $$('[data-glt]', ov).forEach(function (i) { t[i.dataset.glt] = Number(i.value.replace(/[£,\s]/g, '')); });
      this.disabled = true;
      try { G = await X.api('gl-targets', { targets: t }); ov.remove(); draw(); X.toast('🎯 Targets saved'); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }
  // 🏠 a compact box for the Today page
  async function todayBox() {
    var g; try { g = await X.api('gl-view', {}); } catch (e) { return ''; }
    return css() + '<div class="card" style="margin:0 0 12px;padding:12px 14px"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><div><b>🎯 ' + esc(g.year) + ' · ' + esc(g.quarter.q) + ' — ' + esc(g.quarter.theme) + '</b><div class="muted" style="font-size:12.5px">📅 ' + esc(g.month.name) + ': ' + esc(g.month.focus) + '</div></div><button class="btn ghost" data-glopen style="padding:5px 10px;font-size:12.5px">Open goals</button></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px 14px;margin-top:10px">' + g.rows.map(function (r) { var p = pct(r); return '<div><div style="font-size:12px;color:#6B7280">' + r.e + ' ' + esc(r.name) + '</div><div style="font-size:13.5px;font-weight:800">' + num(r.v, r.money) + ' <span style="font-weight:500;color:#9CA3AF;font-size:12px">/ ' + num(r.target, r.money) + '</span></div><div class="glbar" style="margin:3px 0 0;height:6px"><i style="width:' + p + '%"></i></div></div>'; }).join('') + '</div>' +
      (g.later.review ? '<div style="font-size:12.5px;margin-top:8px;color:#8A5A00">🗓️ Quarterly review due: ' + g.later.old + ' parked idea' + (g.later.old > 1 ? 's' : '') + ' to decide on.</div>' : '') +
      '<div class="row" style="gap:6px;margin-top:10px"><input data-ltq maxlength="300" placeholder="💡 New idea? Park it here instead of starting it" style="flex:1;min-width:0;padding:7px 9px;font-size:13px"><button class="btn ghost" data-ltqgo style="padding:5px 10px;font-size:12.5px">Park</button></div>' +
      '<div class="muted" style="font-size:11.5px;margin-top:4px">' + g.later.count + ' idea' + (g.later.count === 1 ? '' : 's') + ' parked for later</div></div>';
  }
  function bindToday(el, go) {
    var o = el.querySelector('[data-glopen]'); if (o) o.onclick = function () { go('goals'); };
    var b = el.querySelector('[data-ltqgo]'), i = el.querySelector('[data-ltq]');
    if (b) b.onclick = async function () { var t = i.value.trim(); if (t.length < 3) return X.toast('Write the idea first.'); b.disabled = true; try { await X.api('lt-add', { text: t }); i.value = ''; X.toast('💡 Parked in Ideas for later'); } catch (e) { X.toast(e.message); } b.disabled = false; };
    if (i) i.onkeydown = function (e) { if (e.key === 'Enter') b.click(); };
  }

  window.HQGoals = { init: function (x) { X = x; }, view: view, todayBox: todayBox, bindToday: bindToday };
})();
