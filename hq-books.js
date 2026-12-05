/*
 * Auntie Tobi HQ — 💷 Bookkeeping (Auntie Tobi only).
 * Upload the Zempler statement (CSV) → every payment is sorted into a category (learns from your changes),
 * Stripe payouts show what they were made of, receipts can be attached, and the tax year (6 April → 5 April)
 * is totalled up. 📤 Export for my accountant gives a spreadsheet. Nothing is linked to the bank.
 * HQ calls HQBooks.init({ api, sheet, toast, esc }) once, then HQBooks.view() for the #books page.
 */
(function () {
  'use strict';
  var X = null, D = null, Y = 0, MONTH = '', SHOW = 'all', Q = '', busy = false, MODE = 'pay', YE = null, YI = '';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function gbp(p, sign) { var v = Math.abs(p) / 100; return (sign && p < 0 ? '−' : sign && p > 0 ? '+' : '') + '£' + v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function gbp0(p) { return (p < 0 ? '−' : '') + '£' + Math.round(Math.abs(p) / 100).toLocaleString('en-GB'); }
  function nice(d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function mName(m, long) { return new Date(m + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }); }
  function cat(id) { return (D.cats || []).filter(function (c) { return c.id === id; })[0]; }
  function kindOf(t) { var c = cat(t.cat); return c ? c.kind : ''; }
  function thisTaxYear() { var d = new Date().toISOString().slice(0, 10), y = +d.slice(0, 4); return d >= y + '-04-06' ? y : y - 1; }
  function months() { var a = []; for (var i = 0; i < 12; i++) { var m = 4 + i, y = Y + Math.floor((m - 1) / 12); a.push(y + '-' + String(((m - 1) % 12) + 1).padStart(2, '0')); } return a; }
  // which month a date belongs to in the summary (5 April counts as March — the tax year starts on the 6th)
  function bucket(d) { var m = d.slice(0, 7); if (d.slice(5, 7) === '04' && d.slice(8) <= '05') { var y = +d.slice(0, 4); return y + '-03'; } return m; }

  async function view() {
    $('#ttl').textContent = 'Bookkeeping';
    $('#topRight').innerHTML = '<button class="btn primary" id="bkUp">📥 Upload statement</button>';
    $('#bkUp').onclick = upload;
    if (!Y) Y = thisTaxYear();
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    if (MODE === 'ye') return loadYe();
    await load();
  }
  function modeTabs() { return '<div class="bk-chips" style="margin:0 0 14px"><button data-mode="pay" class="' + (MODE === 'pay' ? 'on' : '') + '">📒 Payments</button><button data-mode="ye" class="' + (MODE === 'ye' ? 'on' : '') + '">🏢 Year-end pack</button></div>'; }
  function bindModes() { $$('[data-mode]').forEach(function (b) { b.onclick = function () { MODE = b.dataset.mode; view(); }; }); }
  async function load() {
    try { D = await X.api('bk-year', { year: Y }); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    draw();
  }

  function totals(list) {
    var t = { in: 0, out: 0, other: 0, sort: 0 };
    list.forEach(function (x) { var k = kindOf(x); if (k === 'in') t.in += x.amt; else if (k === 'out') t.out += x.amt; else if (k === 'other') t.other += x.amt; else t.sort++; });
    return t;
  }
  function shown() {
    var q = Q.toLowerCase().split(/\s+/).filter(Boolean);
    return D.items.filter(function (t) {
      if (MONTH && bucket(t.d) !== MONTH) return false;
      if (SHOW === 'sort' && t.cat) return false;
      if (SHOW === 'in' && !(t.amt > 0)) return false;
      if (SHOW === 'out' && !(t.amt < 0)) return false;
      if (SHOW === 'norc' && !(kindOf(t) === 'out' && !t.rc)) return false;
      if (SHOW.indexOf('c:') === 0 && t.cat !== SHOW.slice(2)) return false;
      if (q.length) { var h = (t.desc + ' ' + (t.note || '') + ' ' + ((cat(t.cat) || {}).name || '') + ' ' + (Math.abs(t.amt) / 100).toFixed(2)).toLowerCase(); if (!q.every(function (w) { return h.indexOf(w) >= 0; })) return false; }
      return true;
    });
  }

  function draw() {
    var all = D.items, scope = MONTH ? all.filter(function (t) { return bucket(t.d) === MONTH; }) : all, T = totals(scope), profit = T.in + T.out;
    var yrs = D.years.indexOf(Y) < 0 ? D.years.concat([Y]).sort(function (a, b) { return b - a; }) : D.years;
    var h = '<div class="wrap" style="max-width:980px">' + css() + modeTabs();
    if (!all.length && !(D.imports || []).length) h += empty();
    if (all.length > 5 && !all.some(function (t) { return t.amt < 0; })) h += '<div class="card" style="border:2px solid #FFB81C;background:#FFFBF0;margin-bottom:12px"><b>⚠️ Every payment is showing as money in.</b><p style="margin:4px 0 0">Your statement gives amounts without minus signs, and an older version of this page read them all as money in. Open <b>📥 Statements uploaded</b> at the bottom, tap <b>↩️ Remove this upload</b>, then upload the same file again — money out will now be read correctly.</p></div>';
    h += '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><label style="font-weight:800;margin:0">Tax year</label><select id="bkY" style="width:auto">' + yrs.map(function (y) { return '<option value="' + y + '"' + (y === Y ? ' selected' : '') + '>' + y + '/' + String(y + 1).slice(2) + ' (6 Apr ' + y + ' – 5 Apr ' + (y + 1) + ')</option>'; }).join('') + '</select>' +
      '<select id="bkM" style="width:auto"><option value="">All months</option>' + months().map(function (m) { return '<option value="' + m + '"' + (m === MONTH ? ' selected' : '') + '>' + mName(m, true) + '</option>'; }).join('') + '</select>' +
      '<span style="flex:1"></span><button class="btn ghost" id="bkEx"' + (all.length ? '' : ' disabled') + '>📤 Export for my accountant</button></div>';
    // the numbers
    h += '<div class="bk-tiles">' +
      tile('Money in', gbp0(T.in), 'Sales and other income', 'in') + tile('Business costs', gbp0(-T.out), 'Everything spent running the business', 'out') +
      tile(profit >= 0 ? 'Profit' : 'Loss', gbp0(profit), 'Money in minus business costs', profit >= 0 ? 'pos' : 'neg') +
      '<button class="bk-tile sortt' + (T.sort ? ' warn' : '') + '" id="bkSortT"><span>To sort</span><b>' + T.sort + '</b><small>' + (T.sort ? 'Payments that need a category' : 'All sorted ✓') + '</small></button></div>';
    if (T.other) h += '<p class="muted" style="font-size:12.5px;margin:-4px 0 12px">Not counted in profit: transfers, money you took out or put in, and HMRC tax payments (' + gbp(T.other, true) + ').</p>';
    if (!MONTH && all.length) h += chart();
    if (scope.length) h += breakdown(scope);
    // the payments
    var list = shown();
    h += '<div class="bk-list"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin:4px 0 8px"><b style="font-size:16px">Payments' + (MONTH ? ' in ' + mName(MONTH, true) : '') + '</b><span class="muted">· ' + list.length + '</span></div>' +
      '<input id="bkQ" type="text" placeholder="🔎 Search payments — a name, note or amount" value="' + esc(Q) + '" autocomplete="off">' +
      '<div class="bk-chips">' + [['all', 'All'], ['sort', '❓ To sort'], ['in', 'Money in'], ['out', 'Money out'], ['norc', '📎 Costs without a receipt']].map(function (c) { return '<button data-show="' + c[0] + '" class="' + (SHOW === c[0] ? 'on' : '') + '">' + c[1] + '</button>'; }).join('') +
      (SHOW.indexOf('c:') === 0 ? '<button data-show="all" class="on">' + esc((cat(SHOW.slice(2)) || {}).name || '') + ' ✕</button>' : '') + '</div>' +
      '<div id="bkRows">' + rows(list) + '</div></div>';
    if ((D.imports || []).length) h += '<details class="bk-imp"><summary>📥 Statements uploaded (' + D.imports.length + ')</summary>' + D.imports.map(function (i) { return '<div class="bk-improw"><div><b>' + esc(i.file) + '</b><div class="muted" style="font-size:12.5px">' + nice(i.from) + ' – ' + nice(i.to) + ' · ' + i.added + ' added' + (i.skipped ? ', ' + i.skipped + ' already here' : '') + ' · uploaded ' + new Date(i.at).toLocaleDateString('en-GB') + '</div></div><button class="btn ghost sm" data-undo="' + i.id + '">↩️ Remove this upload</button></div>'; }).join('') + '</details>';
    h += '<p class="muted" style="font-size:12px;margin-top:18px">🔒 Only you can see this page. HQ isn’t linked to your bank — it only reads the statements you upload. I’m not an accountant: use this to keep on top of things and give your accountant the export.</p></div>';
    $('#view').innerHTML = h;
    bind();
  }
  function tile(l, v, s, cls) { return '<div class="bk-tile ' + cls + '"><span>' + l + '</span><b>' + v + '</b><small>' + s + '</small></div>'; }
  function empty() {
    return '<div class="card" style="margin-bottom:14px"><h2 style="margin-top:0">💷 Your bookkeeping</h2><p>Upload your <b>Zempler</b> business statement and HQ sorts every payment for you — sales, AI tools, software, hosting, adverts, fees — and adds up the tax year.</p>' +
      '<ol class="bk-steps"><li>In the <b>Zempler app</b> or <b>Online Banking</b>, open your business account’s <b>statements</b>.</li><li>Pick the dates (a month, a quarter or since 6 April) and download it as <b>CSV</b> (not PDF).</li><li>Tap <b>📥 Upload statement</b> and choose the file. Uploading the same dates twice is fine — nothing is counted twice.</li></ol>' +
      '<button class="btn primary" id="bkUp2">📥 Upload statement</button></div>';
  }
  function chart() {
    var ms = months(), data = ms.map(function (m) { var l = D.items.filter(function (t) { return bucket(t.d) === m; }), t = totals(l); return { m: m, i: t.in, o: -t.out }; });
    var max = Math.max.apply(null, data.map(function (x) { return Math.max(x.i, x.o); }).concat([1]));
    var W = 900, H = 200, pad = 26, bw = (W - 20) / 12, bar = Math.min(18, bw / 3);
    var s = '<svg viewBox="0 0 ' + W + ' ' + (H + 34) + '" class="bk-chart" role="img" aria-label="Money in and business costs by month">';
    [0.5, 1].forEach(function (f) { var y = H - (H - pad) * f; s += '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="var(--bk-grid)" stroke-width="1"/><text x="2" y="' + (y - 4) + '" class="bk-ax">' + gbp0(max * f) + '</text>'; });
    s += '<line x1="0" x2="' + W + '" y1="' + H + '" y2="' + H + '" stroke="var(--bk-axis)" stroke-width="1"/>';
    data.forEach(function (d, i) {
      var cx = 10 + bw * i + bw / 2, hi = (H - pad) * d.i / max, ho = (H - pad) * d.o / max;
      s += '<g class="bk-bar" data-m="' + d.m + '"><rect x="' + (cx - bw / 2) + '" y="0" width="' + bw + '" height="' + (H + 30) + '" fill="transparent"/>' +
        (d.i ? '<path d="' + rbar(cx - bar - 1, H, bar, hi) + '" fill="var(--bk-in)"/>' : '') + (d.o ? '<path d="' + rbar(cx + 1, H, bar, ho) + '" fill="var(--bk-out)"/>' : '') +
        '<text x="' + cx + '" y="' + (H + 18) + '" text-anchor="middle" class="bk-ax">' + mName(d.m) + '</text><title>' + mName(d.m, true) + ': in ' + gbp(d.i) + ', costs ' + gbp(d.o) + '</title></g>';
    });
    s += '</svg>';
    return '<div class="card bk-chartcard"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><b>Each month</b><span class="bk-leg"><i style="background:var(--bk-in)"></i>Money in <i style="background:var(--bk-out)"></i>Business costs</span></div>' + s + '<div class="muted" style="font-size:12px">Tap a month to see just that month.</div></div>';
  }
  function rbar(x, base, w, h) { if (h < 1) h = 1; var r = Math.min(4, w / 2, h); return 'M' + x + ',' + base + 'V' + (base - h + r) + 'Q' + x + ',' + (base - h) + ' ' + (x + r) + ',' + (base - h) + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + (base - h) + ' ' + (x + w) + ',' + (base - h + r) + 'V' + base + 'Z'; }
  function breakdown(list) {
    var by = {}; list.forEach(function (t) { if (!t.cat) return; by[t.cat] = by[t.cat] || { n: 0, amt: 0 }; by[t.cat].n++; by[t.cat].amt += t.amt; });
    var sec = function (kind, title) {
      var cs = D.cats.filter(function (c) { return c.kind === kind && by[c.id]; }).sort(function (a, b) { return Math.abs(by[b.id].amt) - Math.abs(by[a.id].amt); });
      if (!cs.length) return '';
      var tot = cs.reduce(function (a, c) { return a + Math.abs(by[c.id].amt); }, 0);
      return '<div class="bk-sec"><b>' + title + '</b>' + cs.map(function (c) { var v = Math.abs(by[c.id].amt); return '<button class="bk-cat" data-show="c:' + c.id + '"><span>' + esc(c.name) + ' <small class="muted">· ' + by[c.id].n + '</small></span><span class="bk-catbar"><i style="width:' + Math.max(2, v / tot * 100) + '%" class="' + kind + '"></i></span><b>' + gbp(by[c.id].amt, kind === 'other') + '</b></button>'; }).join('') + '</div>';
    };
    var h = sec('in', 'Money in') + sec('out', 'Business costs') + sec('other', 'Not counted in profit');
    return h ? '<div class="card bk-break">' + h + '</div>' : '';
  }
  function catSel(t) {
    // every category is always there — the usual ones for money in / money out come first
    var opts = function (kind, label) { return '<optgroup label="' + label + '">' + D.cats.filter(function (c) { return c.kind === kind; }).map(function (c) { return '<option value="' + c.id + '"' + (t.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</optgroup>'; };
    var groups = t.amt > 0 ? opts('in', 'Money in') + opts('out', 'Business costs (e.g. a refund from a supplier)') : opts('out', 'Business costs') + opts('in', 'Money in');
    return '<select class="bk-sel' + (t.cat ? '' : ' need') + '" data-cat="' + t.id + '" data-d="' + t.d + '"><option value="">❓ Choose a category…</option>' + groups + opts('other', 'Not counted in profit') + '</select>';
  }
  function rows(list) {
    if (!list.length) return '<div class="card" style="text-align:center;padding:22px"><b>' + (D.items.length ? 'Nothing here' : 'No payments yet') + '</b><p class="muted" style="margin:4px 0 0">' + (D.items.length ? 'Try another filter or search.' : 'Upload a statement to get started.') + '</p></div>';
    return list.slice(0, 400).map(function (t) {
      var how = t.how === 'ai' ? '✨ sorted by Auntie Tobi' : t.how === 'rule' ? '↻ like before' : t.how === 'auto' ? '✓ known' : '';
      return '<div class="bk-row' + (t.cat ? '' : ' need') + '"><div class="bk-d">' + nice(t.d) + '</div><div class="bk-main"><div class="bk-desc">' + esc(t.desc) + '</div>' +
        '<div class="bk-ctl">' + catSel(t) + (how ? '<span class="bk-how">' + how + '</span>' : '') + '</div>' +
        (t.note ? '<div class="bk-note">📝 ' + esc(t.note) + '</div>' : '') + '</div>' +
        '<div class="bk-r"><div class="bk-amt ' + (t.amt > 0 ? 'in' : 'out') + '">' + gbp(t.amt, true) + '</div><div class="bk-btns">' +
        (t.amt > 0 && /stripe/i.test(t.desc) ? '<button class="btn ghost sm" data-sp="' + t.id + '" data-d="' + t.d + '" title="What was this payout made of?">💳 What’s in it</button>' : '') +
        '<button class="btn ' + (t.rc ? 'pinon' : 'ghost') + ' sm" data-rc="' + t.id + '" data-d="' + t.d + '" data-has="' + (t.rc ? 1 : '') + '">' + (t.rc ? '📎 Receipt' : '📎 Add receipt') + '</button>' +
        '<button class="btn ghost sm" data-note="' + t.id + '" data-d="' + t.d + '" title="Add a note">📝</button></div></div></div>';
    }).join('') + (list.length > 400 ? '<p class="muted">Showing the latest 400 — pick a month or search to see the rest.</p>' : '');
  }
  function find(id) { return D.items.filter(function (t) { return t.id === id; })[0]; }

  function bind() {
    bindModes();
    if ($('#bkUp2')) $('#bkUp2').onclick = upload;
    $('#bkY').onchange = function () { Y = +this.value; MONTH = ''; load(); };
    $('#bkM').onchange = function () { MONTH = this.value; draw(); };
    $('#bkEx').onclick = exportCsv;
    $('#bkSortT').onclick = sortTile;
    $$('.bk-bar').forEach(function (g) { g.onclick = function () { MONTH = g.dataset.m; draw(); }; });
    var q = $('#bkQ'); q.oninput = function () { Q = q.value; $('#bkRows').innerHTML = rows(shown()); bindRows(); };
    $$('[data-show]').forEach(function (b) { b.onclick = function () { SHOW = b.dataset.show; draw(); var l = $('.bk-list'); if (l && b.classList.contains('bk-cat')) l.scrollIntoView({ behavior: 'smooth' }); }; });
    $$('[data-undo]').forEach(function (b) { b.onclick = async function () { if (!confirm('Remove every payment that came from this upload? (You can upload the file again any time.)')) return; try { var r = await X.api('bk-undo', { id: b.dataset.undo }); X.toast('↩️ Removed ' + r.gone + ' payments'); load(); } catch (e) { X.toast(e.message); } }; });
    bindRows();
  }
  function bindRows() {
    $$('[data-cat]').forEach(function (s) { s.onchange = function () { setCat(s.dataset.cat, s.dataset.d, s.value); }; });
    $$('[data-rc]').forEach(function (b) { b.onclick = function () { receipt(b.dataset.rc, b.dataset.d, !!b.dataset.has); }; });
    $$('[data-note]').forEach(function (b) { b.onclick = function () { note(b.dataset.note, b.dataset.d); }; });
    $$('[data-sp]').forEach(function (b) { b.onclick = function () { stripe(b.dataset.sp, b.dataset.d, b); }; });
  }

  async function setCat(id, d, c) {
    var t = find(id); if (!t) return;
    var same = { n: 0 };
    if (c) { try { same = await X.api('bk-same', { id: id, d: d }); } catch (e) {} }
    var save = async function (all) {
      try { var r = await X.api('bk-set', { id: id, d: d, cat: c, all: all }); X.toast(r.also ? '✅ Saved — and ' + r.also + ' more from the same place' : '✅ Saved'); } catch (e) { X.toast(e.message); }
      load();
    };
    if (!same.n) return save(false);
    var s = X.sheet('<h3 style="margin-top:0">Same for the others?</h3><p>There ' + (same.n === 1 ? 'is 1 more payment' : 'are ' + same.n + ' more payments') + ' that look like <b>' + esc(t.desc) + '</b>.</p><p>Put them under <b>' + esc((cat(c) || {}).name) + '</b> too, and remember it for future statements?</p>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" id="bkAll">Yes, all of them</button><button class="btn ghost" id="bkOne">Just this one</button></div>');
    $('#bkAll', s).onclick = function () { s.remove(); save(true); };
    $('#bkOne', s).onclick = function () { s.remove(); save(false); };
  }
  function note(id, d) {
    var t = find(id); if (!t) return;
    var s = X.sheet('<h3 style="margin-top:0">📝 Note</h3><p class="muted" style="margin-top:0">' + esc(t.desc) + ' · ' + gbp(t.amt, true) + '</p><textarea id="bkN" rows="3" placeholder="e.g. Canva Pro for the year, Business Club flyers">' + esc(t.note || '') + '</textarea>' +
      '<div class="row" style="gap:8px;margin-top:10px"><button class="btn primary" id="bkNs">Save</button><button class="btn ghost" id="bkNx">Cancel</button></div>');
    $('#bkNx', s).onclick = function () { s.remove(); };
    $('#bkNs', s).onclick = async function () { try { await X.api('bk-set', { id: id, d: d, note: $('#bkN', s).value }); s.remove(); X.toast('📝 Saved'); load(); } catch (e) { X.toast(e.message); } };
  }
  function receipt(id, d, has) {
    var t = find(id); if (!t) return;
    var s = X.sheet('<h3 style="margin-top:0">📎 Receipt</h3><p class="muted" style="margin-top:0">' + esc(t.desc) + ' · ' + gbp(t.amt, true) + ' · ' + nice(t.d) + '</p>' +
      (has ? '<div id="bkRv" class="muted">Loading…</div><div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn ghost" id="bkRr">🔁 Replace</button><button class="btn ghost danger" id="bkRd">🗑 Remove</button><button class="btn ghost" id="bkRx">Close</button></div>'
        : '<p>Add a photo of the receipt or the PDF invoice (from your email).</p><input type="file" id="bkRf" accept="image/*,application/pdf"><div class="row" style="gap:8px;margin-top:10px"><button class="btn ghost" id="bkRx">Cancel</button></div>') +
      '<input type="file" id="bkRf2" accept="image/*,application/pdf" style="display:none">');
    $('#bkRx', s).onclick = function () { s.remove(); };
    var put = async function (f) {
      if (!f) return;
      try { X.toast('📎 Saving…'); var url = await fileData(f); await X.api('bk-rc-put', { id: id, d: d, file: { name: f.name, dataUrl: url } }); s.remove(); X.toast('📎 Receipt saved'); load(); } catch (e) { X.toast(e.message || 'Couldn’t save that file'); }
    };
    if (!has) { $('#bkRf', s).onchange = function () { put(this.files[0]); }; return; }
    $('#bkRr', s).onclick = function () { $('#bkRf2', s).click(); };
    $('#bkRf2', s).onchange = function () { put(this.files[0]); };
    $('#bkRd', s).onclick = async function () { if (!confirm('Remove this receipt?')) return; try { await X.api('bk-rc-del', { id: id, d: d }); s.remove(); X.toast('Removed'); load(); } catch (e) { X.toast(e.message); } };
    X.api('bk-rc-get', { id: id }).then(function (r) {
      var v = $('#bkRv', s); if (!v) return;
      if (/^image\//.test(r.type)) v.innerHTML = '<img src="' + r.dataUrl + '" alt="Receipt" style="max-width:100%;max-height:60vh;border-radius:10px;display:block">';
      else v.innerHTML = '<a class="btn ghost" id="bkRo" href="#">📄 Open ' + esc(r.name) + '</a>';
      var o = $('#bkRo', s); if (o) o.onclick = function (e) { e.preventDefault(); var b = dataBlob(r.dataUrl); window.open(URL.createObjectURL(b), '_blank'); };
    }).catch(function (e) { var v = $('#bkRv', s); if (v) v.textContent = e.message; });
  }
  function dataBlob(u) { var m = /^data:([^;]+);base64,(.*)$/.exec(u), bin = atob(m[2]), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: m[1] }); }
  // photos are made smaller (max 1600px) so they upload quickly; PDFs go as they are
  function fileData(f) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onerror = function () { no(new Error('Couldn’t read that file')); };
      if (f.type === 'application/pdf') { if (f.size > 4 * 1024 * 1024) return no(new Error('That PDF is too big (max 4 MB).')); r.onload = function () { ok(r.result); }; return r.readAsDataURL(f); }
      if (!/^image\//.test(f.type)) return no(new Error('Add a photo or a PDF.'));
      r.onload = function () {
        var img = new Image(); img.onerror = function () { no(new Error('Couldn’t open that photo — try a JPG or PNG.')); };
        img.onload = function () { var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.82)); };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    });
  }
  async function stripe(id, d, b) {
    var t = find(id); if (!t) return;
    var was = b.textContent; b.textContent = '💳 Checking Stripe…'; b.disabled = true;
    try {
      var r = await X.api('bk-stripe', { id: id, d: d });
      if (!r.found) { X.sheet('<h3 style="margin-top:0">💳 Stripe payout</h3><p>I couldn’t find a Stripe payout of exactly ' + gbp(t.amt) + ' around ' + nice(t.d) + '. It may have come from a different Stripe account.</p><button class="btn ghost" onclick="this.closest(\'.scrim\').remove()">Close</button>'); }
      else X.sheet('<h3 style="margin-top:0">💳 What was in this payout</h3><p class="muted" style="margin-top:0">' + nice(t.d) + ' · ' + gbp(r.total) + ' paid into Zempler · ' + r.n + ' payment' + (r.n === 1 ? '' : 's') + '</p>' +
        '<table class="bk-sp">' + r.lines.map(function (l) { return '<tr><td>' + esc(l.name) + (l.n > 1 ? ' <span class="muted">× ' + l.n + '</span>' : '') + '</td><td>' + gbp(l.amt) + '</td></tr>'; }).join('') +
        (r.refunds ? '<tr><td>Refunds</td><td>' + gbp(r.refunds, true) + '</td></tr>' : '') + '<tr><td>Stripe fees</td><td>' + gbp(r.fees, true) + '</td></tr><tr class="tot"><td>Paid into Zempler</td><td>' + gbp(r.total) + '</td></tr></table>' +
        '<p class="muted" style="font-size:12.5px">Your accountant may want the sales before fees: ' + gbp(r.total - r.fees - r.refunds) + ' in sales, ' + gbp(-r.fees) + ' Stripe fees.</p><button class="btn ghost" onclick="this.closest(\'.scrim\').remove()">Close</button>');
    } catch (e) { X.toast(e.message); }
    b.textContent = was; b.disabled = false;
  }
  async function sortTile() {
    var n = D.items.filter(function (t) { return !t.cat; }).length;
    if (!n) { SHOW = 'all'; return draw(); }
    SHOW = 'sort'; MONTH = ''; draw();
    if (D.items.some(function (t) { return !t.cat && !t.tried && t.how !== 'you'; }) && confirm('Ask Auntie Tobi to sort the ' + n + ' payment' + (n === 1 ? '' : 's') + ' left? You can change any of them after.')) {
      try { X.toast('✨ Sorting…'); var r = await X.api('bk-sort', { year: Y }); X.toast(r.sorted ? '✨ Sorted ' + r.sorted + ' — check them over' : 'These need you — choose a category for each one'); load(); } catch (e) { X.toast(e.message); }
    }
  }

  // ── 📥 upload ──
  function upload() {
    var s = X.sheet('<h3 style="margin-top:0">📥 Upload your Zempler statement</h3><ol class="bk-steps" style="margin-top:0"><li>In the Zempler app or Online Banking, open your business account’s <b>statements</b>.</li><li>Choose the dates and download it as <b>CSV</b>.</li><li>Choose the file here.</li></ol>' +
      '<input type="file" id="bkF" accept=".csv,text/csv"><p class="muted" style="font-size:12.5px">Uploading the same dates twice is fine — payments already here are skipped.</p><div id="bkFs"></div><div class="row" style="gap:8px;margin-top:8px"><button class="btn ghost" id="bkFx">Close</button></div>');
    $('#bkFx', s).onclick = function () { s.remove(); };
    $('#bkF', s).onchange = function () {
      var f = this.files[0]; if (!f || busy) return;
      if (f.size > 3 * 1024 * 1024) { $('#bkFs', s).innerHTML = '<div class="err">That file is too big — download a shorter date range.</div>'; return; }
      var r = new FileReader();
      r.onload = async function () {
        busy = true; $('#bkFs', s).innerHTML = '<p><b>Reading and sorting your payments…</b> (a few seconds)</p>';
        try {
          var x = await X.api('bk-import', { csv: r.result, file: f.name });
          $('#bkFs', s).innerHTML = '<div class="card" style="background:#F6FBF8;border-color:#057A44"><b>✅ ' + x.added + ' payment' + (x.added === 1 ? '' : 's') + ' added</b> · ' + nice(x.from) + ' – ' + nice(x.to) + (x.skipped ? '<div class="muted">' + x.skipped + ' were already here, so they were skipped.</div>' : '') + (!x.added ? '<div style="margin-top:4px">Nothing new in this file.</div>' : x.toSort ? '<div style="margin-top:4px">❓ ' + x.toSort + ' need you to choose a category.</div>' : '<div style="margin-top:4px">Everything was sorted — have a quick look over.</div>') + '</div>';
          Y = x.year; MONTH = ''; SHOW = x.toSort ? 'sort' : 'all'; load();
        } catch (e) { $('#bkFs', s).innerHTML = '<div class="err">' + esc(e.message) + '</div>'; }
        busy = false;
      };
      r.readAsText(f);
    };
  }

  // ── 📤 export ──
  function exportCsv() {
    var list = (MONTH ? D.items.filter(function (t) { return bucket(t.d) === MONTH; }) : D.items).slice().sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    var q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var kindName = { in: 'Income', out: 'Business cost', other: 'Not income or a cost' };
    var lines = [['Date', 'Description', 'Money in', 'Money out', 'Category', 'Type', 'Note', 'Receipt kept', 'Stripe breakdown'].join(',')];
    list.forEach(function (t) {
      var c = cat(t.cat), sp = t.sp && t.sp.found ? t.sp.lines.map(function (l) { return l.name + ' ' + (l.amt / 100).toFixed(2); }).join('; ') + '; Stripe fees ' + (t.sp.fees / 100).toFixed(2) : '';
      lines.push([t.d.split('-').reverse().join('/'), t.desc, t.amt > 0 ? (t.amt / 100).toFixed(2) : '', t.amt < 0 ? (-t.amt / 100).toFixed(2) : '', c ? c.name.replace(/^\S+\s/, '') : 'Not sorted yet', c ? kindName[c.kind] : '', t.note || '', t.rc ? 'Yes' : '', sp].map(q).join(','));
    });
    // totals underneath
    var T = totals(list); lines.push(''); lines.push(['', 'Total money in', (T.in / 100).toFixed(2)].map(q).join(',')); lines.push(['', 'Total business costs', '', (-T.out / 100).toFixed(2)].map(q).join(',')); lines.push(['', 'Profit', ((T.in + T.out) / 100).toFixed(2)].map(q).join(','));
    var by = {}; list.forEach(function (t) { if (t.cat) by[t.cat] = (by[t.cat] || 0) + t.amt; });
    lines.push(''); lines.push('Category,Total'); D.cats.forEach(function (c) { if (by[c.id]) lines.push([c.name.replace(/^\S+\s/, ''), (by[c.id] / 100).toFixed(2)].map(q).join(',')); });
    var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'Auntie Tobi bookkeeping ' + (MONTH ? mName(MONTH, true) : Y + '-' + String(Y + 1).slice(2)) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    X.toast('📤 Downloaded — opens in Excel or Google Sheets');
  }

  function css() {
    return '<style>:root{--bk-in:#057A44;--bk-out:#C2410C;--bk-grid:#ECEDF1;--bk-axis:#C9CDD6}' +
      '.bk-tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:12px}@media(max-width:720px){.bk-tiles{grid-template-columns:repeat(2,1fr)}}' +
      '.bk-tile{background:#fff;border:1px solid #ECEDF1;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:2px;text-align:left;font:inherit;color:#0F1E36}.bk-tile span{font-size:13px;font-weight:700;color:#4B5563}.bk-tile b{font-size:24px}.bk-tile small{font-size:12px;color:#6B7280}' +
      '.bk-tile.in b{color:#057A44}.bk-tile.out b{color:#C2410C}.bk-tile.pos{background:#F6FBF8;border-color:#BFE3CF}.bk-tile.neg{background:#FFF5F0;border-color:#F5C9B3}.bk-tile.sortt{cursor:pointer;min-height:0}.bk-tile.warn{background:#FFFBF0;border:2px solid #FFB81C}' +
      '.bk-chartcard{margin-bottom:12px}.bk-chart{width:100%;height:auto;display:block;margin-top:6px}.bk-ax{font-size:11px;fill:#6B7280}.bk-bar{cursor:pointer}.bk-bar:hover rect:first-child{fill:rgba(15,30,54,.05)}.bk-leg{font-size:12.5px;color:#4B5563}.bk-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px 0 10px;vertical-align:-1px}' +
      '.bk-break{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-bottom:14px}.bk-sec>b{display:block;margin-bottom:6px}.bk-cat{display:grid;grid-template-columns:1fr 70px auto;gap:8px;align-items:center;width:100%;border:0;background:none;font:inherit;font-size:13.5px;padding:5px 2px;cursor:pointer;text-align:left;color:#0F1E36;min-height:0;border-radius:8px}.bk-cat:hover{background:#F7F7F4}' +
      '.bk-catbar{height:6px;background:#F3F4F6;border-radius:3px;overflow:hidden}.bk-catbar i{display:block;height:100%;border-radius:3px;background:#9CA3AF}.bk-catbar i.in{background:var(--bk-in)}.bk-catbar i.out{background:var(--bk-out)}' +
      '#bkQ{width:100%;box-sizing:border-box;padding:10px 14px;border:1px solid #D9DCE3;border-radius:12px;font:inherit;font-size:15px;background:#fff}.bk-chips{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 10px}.bk-chips button{border:1px solid #ECEDF1;background:#fff;border-radius:20px;padding:6px 12px;font:inherit;font-weight:700;font-size:13px;cursor:pointer;color:#0F1E36;min-height:0}.bk-chips button.on{background:#0F1E36;border-color:#0F1E36;color:#FFB81C}' +
      '.bk-row{display:grid;grid-template-columns:62px 1fr auto;gap:10px;background:#fff;border:1px solid #ECEDF1;border-radius:12px;padding:10px 12px;margin-bottom:6px;align-items:start}.bk-row.need{border:2px solid #FFB81C;background:#FFFBF0}' +
      '@media(max-width:640px){.bk-row{grid-template-columns:1fr auto}.bk-d{grid-column:1/-1;margin-bottom:-6px}}' +
      '.bk-d{font-size:13px;font-weight:700;color:#4B5563;padding-top:2px}.bk-desc{font-weight:700;font-size:14px;word-break:break-word}.bk-ctl{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px}.bk-sel{width:auto;max-width:100%;font-size:13px;padding:5px 8px}.bk-sel.need{border-color:#FFB81C;font-weight:700}.bk-how{font-size:11.5px;color:#6B7280}.bk-note{font-size:12.5px;color:#4B5563;margin-top:5px}' +
      '.bk-r{text-align:right}.bk-amt{font-weight:800;font-size:15px;white-space:nowrap}.bk-amt.in{color:#057A44}.bk-amt.out{color:#0F1E36}.bk-btns{display:flex;gap:4px;justify-content:flex-end;flex-wrap:wrap;margin-top:6px}.btn.pinon{background:#FFB81C;color:#0F1E36;border-color:#FFB81C}' +
      '.bk-imp{margin-top:16px}.bk-imp summary{cursor:pointer;font-weight:800}.bk-improw{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #ECEDF1;flex-wrap:wrap}' +
      '.bk-steps{padding-left:20px;line-height:1.6}.bk-sp{width:100%;border-collapse:collapse;margin:6px 0 10px;font-size:14px}.bk-sp td{padding:6px 4px;border-bottom:1px solid #ECEDF1}.bk-sp td:last-child{text-align:right;white-space:nowrap}.bk-sp tr.tot td{font-weight:800;border-bottom:0}</style>';
  }

  // ══ 🏢 Year-end pack (limited company) ══
  var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function ld(d, wd) { return d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: wd ? 'short' : undefined, day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—'; }
  function daysTo(d) { var t = new Date(); t = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()); return Math.round((Date.parse(d + 'T00:00:00Z') - t) / 864e5); }
  function gbpR(p) { return (p < 0 ? '(' : '') + '£' + Math.round(Math.abs(p) / 100).toLocaleString('en-GB') + (p < 0 ? ')' : ''); }
  async function loadYe() {
    try { YE = await X.api('bk-ye', { idx: YI }); } catch (e) { $('#view').innerHTML = '<div class="wrap">' + modeTabs() + '<div class="err">' + esc(e.message) + '</div></div>'; bindModes(); return; }
    drawYe();
  }
  function due(x) {
    var n = daysTo(x.due), cls = n < 0 ? 'late' : n <= 30 ? 'soon' : '', txt = n < 0 ? Math.abs(n) + ' days overdue' : n === 0 ? 'today' : n + ' days to go';
    return '<div class="ye-due ' + cls + '"><div><b>' + esc(x.name) + '</b><div class="muted" style="font-size:13px">Due ' + ld(x.due, true) + '</div></div><div style="text-align:right"><span class="ye-pill ' + cls + '">' + txt + '</span><div><a href="' + x.link + '" target="_blank" rel="noopener" style="font-size:13px">How to file →</a></div></div></div>';
  }
  function row(label, val, help, strong) { return '<tr' + (strong ? ' class="tot"' : '') + '><td>' + label + (help ? '<div class="muted" style="font-size:12px;font-weight:400">' + help + '</div>' : '') + '</td><td>' + val + '</td></tr>'; }
  function drawYe() {
    var R = YE, c = R.company, p = R.period, S = R.sums, L = R.loan, M = R.micro;
    var h = '<div class="wrap" style="max-width:900px">' + css() + yeCss() + modeTabs();
    h += '<div class="card"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap"><div><h2 style="margin:0">🏢 ' + esc(c.name) + '</h2><div class="muted" style="font-size:13px">Company number ' + esc(c.number || '—') + ' · set up ' + ld(c.inc) + ' · year ends ' + MN[c.yeMonth - 1] + '</div></div><button class="btn ghost sm" id="yeCo">⚙️ Company details</button></div>' +
      '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px"><label style="margin:0;font-weight:800">Accounts year</label><select id="yeP" style="width:auto">' + R.periods.map(function (q) { return '<option value="' + q.k + '"' + (q.k === R.idx ? ' selected' : '') + '>' + ld(q.start) + ' – ' + ld(q.end) + (q.k === 0 ? ' (first year)' : '') + '</option>'; }).join('') + '</select></div></div>';
    if (S.unsortedN) h += '<div class="card" style="border:2px solid #FFB81C;background:#FFFBF0"><b>⚠️ ' + S.unsortedN + ' payments in this year still need a category.</b> The figures below leave them out until you sort them in 📒 Payments.</div>';
    if (!S.n) h += '<div class="card" style="border:2px solid #FFB81C;background:#FFFBF0"><b>No payments for this year yet.</b> Upload your Zempler statements from ' + ld(p.start) + ' to ' + ld(p.end) + ' in 📒 Payments.</div>';
    else if (S.first > p.start.slice(0, 8) + '28' && S.first.slice(0, 7) > p.start.slice(0, 7)) h += '<div class="card" style="border:2px solid #FFB81C;background:#FFFBF0"><b>⚠️ Your statements start on ' + ld(S.first) + '.</b> Upload anything from ' + ld(p.start) + ' too, so nothing is missed.</div>';
    // deadlines
    h += '<div class="ye-h">📅 Deadlines</div>' + R.deadlines.filter(function (x) { return x.due; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; }).map(due).join('');
    // director's loan
    h += '<div class="ye-h">💰 Director’s loan account</div><div class="card"><table class="ye-t">' + row('Owed to you at the start', gbpR(L.open)) + row('Money you put in', gbpR(L.in), 'Payments sorted as 💰 Money I put in') + row('Money you took out', gbpR(-L.out), 'Payments sorted as 👛 Money I took out') +
      row(L.close >= 0 ? 'The company owes you' : 'You owe the company', gbpR(Math.abs(L.close)), L.close >= 0 ? 'You can take this back tax-free when the company has the cash' : '⚠️ If you still owe it 9 months after the year end, the company pays extra tax (s455) — ask an accountant', true) + '</table></div>';
    // profit and loss
    var byCat = Object.keys(S.by).filter(function (k) { var cc = cat(k); return cc && (cc.kind === 'in' || cc.kind === 'out'); }).sort(function (a, b) { return S.by[b] - S.by[a]; });
    h += '<div class="ye-h">📊 Profit and loss · ' + ld(p.start) + ' – ' + ld(p.end) + '</div><div class="card"><table class="ye-t">' + row('Turnover (sales)', gbpR(S.turnover)) + (S.otherIn ? row('Other income', gbpR(S.otherIn)) : '') +
      byCat.filter(function (k) { return cat(k).kind === 'out'; }).map(function (k) { return row('&nbsp;&nbsp;' + esc(cat(k).name), gbpR(S.by[k])); }).join('') +
      row('Total costs', gbpR(-S.costs)) + row(S.profit >= 0 ? 'Profit' : 'Loss', gbpR(S.profit), '', true) + (S.dividends ? row('Dividends paid', gbpR(-S.dividends)) : '') + '</table></div>';
    // micro-entity accounts
    h += '<div class="ye-h">📄 Your accounts for Companies House <span class="muted" style="font-size:13px;font-weight:600">· micro-entity, the same order as the online form</span></div><div class="card"><table class="ye-t">' +
      row('A. Called up share capital not paid', gbpR(M.calledUpUnpaid), c.sharesPaid ? 'Your shares are paid for' : 'Shares you haven’t paid the company for yet (change in ⚙️ Company details)') +
      row('B. Fixed assets', gbpR(M.fixedAssets), 'Equipment is counted as a cost here (simplest for a small company). Bigger items may need to go here — check with the software') +
      row('C. Current assets', gbpR(M.currentAssets), 'Cash in the bank on ' + ld(p.end) + (M.cashFromStatement ? ' (from your statement)' : ' (worked out from your payments)') + (L.close < 0 ? ' + money you owe the company' : '')) +
      row('D. Prepayments and accrued income', gbpR(0)) + row('E. Creditors: due within one year', gbpR(M.creditorsWithin), 'Director’s loan owed to you' + (R.ctDue ? ' + corporation tax' : '')) +
      row('F. Net current assets (liabilities)', gbpR(M.netCurrent), 'C + D − E') + row('G. Total assets less current liabilities', gbpR(M.totalLessCurrent), 'A + B + F') +
      row('H. Creditors: due after more than one year', gbpR(0)) + row('I. Provisions for liabilities', gbpR(0)) + row('J. Accruals and deferred income', gbpR(0)) +
      row('K. Net assets (liabilities)', gbpR(M.netAssets), 'G − H − I − J', true) + row('L. Capital and reserves', gbpR(M.capitalReserves), 'Share capital ' + gbpR(M.shareCapital) + ' + profit and loss reserve ' + gbpR(M.reserves), true) +
      row('Average number of employees', String(M.employees), 'Directors count — usually 1 for a company run by you alone') + '</table>' +
      (Math.abs(M.check) > 100 ? '<p class="err" style="margin-top:10px">⚠️ The balance sheet is ' + gbpR(M.check) + ' out. Usually a payment is unsorted or a statement is missing — check 📒 Payments.</p>' + whyBox(R.why || []) : '<p class="muted" style="font-size:13px;margin-top:8px">✓ The balance sheet adds up.</p>') + '</div>';
    // CT600
    R.ct.forEach(function (q, k) {
      h += '<div class="ye-h">🏛️ Corporation tax return' + (R.ct.length > 1 ? ' ' + (k + 1) + ' of ' + R.ct.length : '') + ' · ' + ld(q.start) + ' – ' + ld(q.end) + '</div><div class="card"><table class="ye-t">' +
        row('Turnover', gbpR(q.turnover)) + (q.otherIn ? row('Other income', gbpR(q.otherIn)) : '') + row('Costs', gbpR(-q.costs), q.pre ? 'Includes ' + gbpR(q.pre) + ' paid before trading started — HMRC counts it as spent on the first trading day' : '') + row(q.profit >= 0 ? 'Profit in the accounts' : 'Loss in the accounts', gbpR(q.profit)) +
        row('Add back: costs HMRC doesn’t allow', gbpR(q.notAllowed), 'Client entertaining and fines') + (q.equipment ? row('Equipment (Annual Investment Allowance)', gbpR(q.equipment), 'Already counted in costs — claim it as AIA in the software') : '') +
        row('Trading profit (loss) for tax', gbpR(q.adjusted), '', true) + row('Losses brought forward', gbpR(q.lossBf)) + row('Taxable profit', gbpR(q.taxable)) +
        row('Corporation tax (estimate, 19%)', gbpR(q.tax), q.tax ? 'Pay by ' + ld(q.payBy) : 'Nothing to pay', true) + row('Loss carried forward', gbpR(q.lossCf), q.lossCf ? 'Reduces your tax in future years — make sure it’s on the return' : '') + '</table>' +
        '<p class="muted" style="font-size:12.5px;margin-top:8px">File by ' + ld(q.fileBy) + ' using HMRC-recognised software (e.g. a pay-per-file service). It asks for these figures and makes the computation for you.</p></div>';
    });
    var c0 = R.company;
    if (c0.trading && R.period.first && c0.trading > R.period.start) h += '<p class="muted" style="font-size:13px">The company was dormant until ' + ld(c0.trading) + ', so corporation tax starts then — one tax return from that date to the year end. Your accounts for Companies House still cover the whole period from ' + ld(R.period.start) + '. They can’t be dormant accounts, because the company traded during the year.</p>';
    else if (R.ct.length > 1) h += '<p class="muted" style="font-size:13px">Why two tax returns? Your first accounts cover more than 12 months, and a tax return can only cover 12. If the business started trading later than it was set up, add the date in ⚙️ Company details.</p>';
    h += '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn primary" id="yeX">📤 Download year-end pack</button><button class="btn ghost" id="yeR">📎 Download all receipts</button></div>';
    h += '<p class="muted" style="font-size:12px;margin-top:16px">I’m not an accountant: these figures come from how your payments are sorted. Check them before you file, and get help if something doesn’t look right.</p></div>';
    $('#view').innerHTML = h; bindModes();
    $('#yeP').onchange = function () { YI = this.value; loadYe(); };
    $('#yeCo').onclick = coSheet; $('#yeX').onclick = yeCsv; $('#yeR').onclick = receiptsZip;
    if ($('#yeCo2')) $('#yeCo2').onclick = coSheet;
    $$('[data-yefix]').forEach(function (b) { b.onclick = function () { MODE = 'pay'; SHOW = b.dataset.yefix; Q = ''; MONTH = ''; if (b.dataset.ty) Y = +b.dataset.ty; view(); }; });
  }
  function coSheet() {
    var c = YE.company;
    var s = X.sheet('<h3 style="margin-top:0">⚙️ Company details</h3><label>Company name</label><input id="ycN" value="' + esc(c.name) + '"><label>Company number</label><input id="ycNo" value="' + esc(c.number) + '">' +
      '<label>Set up on (incorporation date)</label><input id="ycI" type="date" value="' + c.inc + '"><label>Year-end month</label><select id="ycM">' + MN.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (c.yeMonth === i + 1 ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>' +
      '<label>Started trading on <span class="muted">(leave empty if from the start)</span></label><input id="ycT" type="date" value="' + (c.trading || '') + '">' +
      '<div class="row" style="gap:10px"><div style="flex:1"><label>Number of £1 shares</label><input id="ycS" type="number" min="0" value="' + c.shares + '"></div><div style="flex:1"><label>Paid for?</label><select id="ycSP"><option value="0"' + (c.sharesPaid ? '' : ' selected') + '>Not yet</option><option value="1"' + (c.sharesPaid ? ' selected' : '') + '>Yes</option></select></div></div>' +
      '<label>Next confirmation statement due</label><input id="ycC" type="date" value="' + (c.csDue || '') + '"><div class="muted" style="font-size:12px">On your Companies House page, under “Confirmation statement → due by”.</div>' +
      '<label>Average number of employees (including you)</label><input id="ycE" type="number" min="0" value="' + c.employees + '">' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="ycSv">Save</button><button class="btn ghost" id="ycX">Cancel</button></div>');
    $('#ycX', s).onclick = function () { s.remove(); };
    $('#ycSv', s).onclick = async function () {
      var v = function (id) { return $(id, s).value; };
      try { await X.api('bk-co', { co: { name: v('#ycN'), number: v('#ycNo'), inc: v('#ycI'), yeMonth: v('#ycM'), trading: v('#ycT'), shares: v('#ycS'), sharesPaid: v('#ycSP') === '1', csDue: v('#ycC'), employees: v('#ycE') } }); s.remove(); X.toast('Saved'); loadYe(); } catch (e) { X.toast(e.message); }
    };
  }
  function yeCsv() {
    var R = YE, p = R.period, M = R.micro, q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }, n = function (x) { return (x / 100).toFixed(2); }, L = [];
    var add = function () { L.push([].slice.call(arguments).map(q).join(',')); };
    add(R.company.name + ' — year-end pack'); add('Company number', R.company.number); add('Accounts year', p.start, p.end); add('');
    add('DEADLINES'); R.deadlines.forEach(function (x) { add(x.name, x.due); }); add('');
    add('DIRECTOR\'S LOAN'); add('Owed to you at the start', n(R.loan.open)); add('Money you put in', n(R.loan.in)); add('Money you took out', n(R.loan.out)); add('Owed to you at the end (negative = you owe the company)', n(R.loan.close)); add('');
    add('PROFIT AND LOSS'); add('Turnover', n(R.sums.turnover)); add('Other income', n(R.sums.otherIn)); Object.keys(R.sums.by).forEach(function (k) { var c = cat(k); if (c && c.kind === 'out') add(c.name.replace(/^\S+\s/, ''), n(-R.sums.by[k])); }); add('Total costs', n(R.sums.costs)); add('Profit (loss)', n(R.sums.profit)); add('Dividends', n(R.sums.dividends)); add('');
    add('MICRO-ENTITY ACCOUNTS (Companies House)'); [['A. Called up share capital not paid', M.calledUpUnpaid], ['B. Fixed assets', 0], ['C. Current assets', M.currentAssets], ['D. Prepayments and accrued income', 0], ['E. Creditors: due within one year', M.creditorsWithin], ['F. Net current assets (liabilities)', M.netCurrent], ['G. Total assets less current liabilities', M.totalLessCurrent], ['H. Creditors: due after more than one year', 0], ['I. Provisions for liabilities', 0], ['J. Accruals and deferred income', 0], ['K. Net assets (liabilities)', M.netAssets], ['L. Capital and reserves', M.capitalReserves]].forEach(function (r) { add(r[0], n(r[1])); });
    add('Average number of employees', M.employees); add('');
    R.ct.forEach(function (c, k) { add('CORPORATION TAX RETURN ' + (k + 1), c.start, c.end); add('Turnover', n(c.turnover)); add('Other income', n(c.otherIn)); add('Costs', n(c.costs)); add('Profit (loss) in accounts', n(c.profit)); add('Costs not allowed (added back)', n(c.notAllowed)); add('Equipment (AIA)', n(c.equipment)); add('Trading profit (loss) for tax', n(c.adjusted)); add('Losses brought forward', n(c.lossBf)); add('Taxable profit', n(c.taxable)); add('Corporation tax estimate (19%)', n(c.tax)); add('Loss carried forward', n(c.lossCf)); add('File by', c.fileBy); add('Pay by', c.payBy); add(''); });
    X.api('bk-year', { year: +p.start.slice(0, 4) - (p.start.slice(5) < '04-06' ? 1 : 0) }).then(async function () {
      // every payment in the period
      var all = []; for (var y = +p.start.slice(0, 4) - 1; y <= +p.end.slice(0, 4); y++) { try { var r = await X.api('bk-year', { year: y }); all = all.concat(r.items); } catch (e) {} }
      var seen = {}; all = all.filter(function (t) { if (seen[t.id] || t.d < p.start || t.d > p.end) return false; seen[t.id] = 1; return true; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
      add('PAYMENTS'); add('Date', 'Description', 'Money in', 'Money out', 'Category', 'Note', 'Receipt kept');
      all.forEach(function (t) { var c = cat(t.cat); add(t.d, t.desc, t.amt > 0 ? n(t.amt) : '', t.amt < 0 ? n(-t.amt) : '', c ? c.name.replace(/^\S+\s/, '') : 'Not sorted', t.note || '', t.rc ? 'Yes' : ''); });
      var blob = new Blob(['﻿' + L.join('\r\n')], { type: 'text/csv;charset=utf-8' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = R.company.name + ' year-end pack ' + p.start + ' to ' + p.end + '.csv'; document.body.appendChild(a); a.click(); a.remove(); X.toast('📤 Downloaded — opens in Excel or Google Sheets');
    });
  }
  // 📎 every receipt in the period, in one .zip (made here, no extra tools)
  async function receiptsZip() {
    var p = YE.period, all = [];
    X.toast('📎 Gathering receipts…');
    for (var y = +p.start.slice(0, 4) - 1; y <= +p.end.slice(0, 4); y++) { try { var r = await X.api('bk-year', { year: y }); all = all.concat(r.items); } catch (e) {} }
    var seen = {}; all = all.filter(function (t) { if (!t.rc || seen[t.id] || t.d < p.start || t.d > p.end) return false; seen[t.id] = 1; return true; });
    if (!all.length) return X.toast('No receipts attached in this year yet');
    var files = [];
    for (var i = 0; i < all.length; i++) {
      try {
        var rc = await X.api('bk-rc-get', { id: all[i].id }), m = /^data:([^;]+);base64,(.*)$/.exec(rc.dataUrl), bin = atob(m[2]), u = new Uint8Array(bin.length);
        for (var j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
        var ext = /pdf/.test(m[1]) ? 'pdf' : /png/.test(m[1]) ? 'png' : 'jpg';
        files.push({ name: all[i].d + ' ' + all[i].desc.replace(/[^\w £.-]+/g, ' ').slice(0, 40).trim() + ' ' + (Math.abs(all[i].amt) / 100).toFixed(2) + '.' + ext, data: u });
      } catch (e) {}
    }
    var blob = zip(files), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Receipts ' + p.start + ' to ' + p.end + '.zip'; document.body.appendChild(a); a.click(); a.remove();
    X.toast('📎 ' + files.length + ' receipts downloaded');
  }
  var CRC = null; function crc32(u) { if (!CRC) { CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var x = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) x = CRC[(x ^ u[i]) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var parts = [], cen = [], off = 0, enc = new TextEncoder();
    var h16 = function (v) { return [v & 255, (v >> 8) & 255]; }, h32 = function (v) { return [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]; };
    files.forEach(function (f) {
      var nm = enc.encode(f.name), c = crc32(f.data), sz = f.data.length;
      var loc = new Uint8Array([].concat([0x50, 0x4b, 3, 4], h16(20), h16(0x800), h16(0), h16(0), h16(0x21), h32(c), h32(sz), h32(sz), h16(nm.length), h16(0)));
      parts.push(loc, nm, f.data);
      cen.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], h16(20), h16(20), h16(0x800), h16(0), h16(0), h16(0x21), h32(c), h32(sz), h32(sz), h16(nm.length), h16(0), h16(0), h16(0), h16(0), h32(0), h32(off))), nm);
      off += loc.length + nm.length + sz;
    });
    var cl = cen.reduce(function (a, x) { return a + x.length; }, 0);
    var end = new Uint8Array([].concat([0x50, 0x4b, 5, 6], h16(0), h16(0), h16(files.length), h16(files.length), h32(cl), h32(off), h16(0)));
    return new Blob(parts.concat(cen, [end]), { type: 'application/zip' });
  }
  // the card on 🏠 Today: deadlines in the next 30 days or overdue
  async function dueBox(el) {
    try {
      var r = await X.api('bk-due', {}); if (!r.items.length) { el.innerHTML = ''; return; }
      el.innerHTML = css() + yeCss() + '<div class="ye-tbox"><b>🏢 Company deadlines</b>' + r.items.map(function (x) { return due(x); }).join('') + '<button class="btn ghost sm" id="yeGo" style="margin-top:6px">Open the year-end pack →</button></div>';
      $('#yeGo', el).onclick = function () { MODE = 'ye'; if (X.go) X.go('books'); else location.hash = 'books'; };
    } catch (e) { el.innerHTML = ''; }
  }
  // 🔍 why the balance sheet doesn't add up — each cause, how much, and a button to the payments
  function whyBox(why) {
    if (!why.length) return '';
    var btn = { sort: ['sort', '❓ Show unsorted payments'], transfer: ['c:transfer', '🔁 Show the transfers'], gap: ['all', '📒 Open Payments'], open: ['all', '📒 Open Payments'] };
    return '<div class="ye-why"><b>🔍 Why it doesn’t add up</b>' + why.map(function (w) {
      var b2 = btn[w.k];
      return '<div class="ye-wrow"><div class="ye-wamt">' + gbpR(w.amt) + '</div><div style="flex:1;min-width:0"><div>' + esc(w.txt) + '</div><div class="muted" style="font-size:13px;margin-top:2px">👉 ' + esc(w.fix) + '</div>' +
        (b2 ? '<button class="btn ghost sm" style="margin-top:6px" data-yefix="' + b2[0] + '"' + (w.ty ? ' data-ty="' + w.ty + '"' : '') + '>' + b2[1] + '</button>' : '') +
        (w.k === 'share' ? '<button class="btn ghost sm" style="margin-top:6px" id="yeCo2">⚙️ Company details</button>' : '') + '</div></div>';
    }).join('') + '<div class="muted" style="font-size:12.5px;margin-top:6px">Fix the biggest one first — the figures update as you sort.</div></div>';
  }
  function yeCss() {
    return '<style>.ye-why{margin-top:10px;background:#FFF8EC;border:1px solid #F3D9A4;border-radius:14px;padding:12px 14px}.ye-wrow{display:flex;gap:12px;padding:10px 0;border-top:1px solid #F1E3C4}.ye-wrow:first-of-type{border-top:0}.ye-wamt{font-weight:800;min-width:74px;white-space:nowrap}' +
      '.ye-h{font-weight:800;font-size:16px;margin:20px 0 8px;color:#0F1E36}.ye-due{display:flex;justify-content:space-between;gap:10px;align-items:center;background:#fff;border:1px solid #ECEDF1;border-radius:12px;padding:10px 12px;margin-bottom:6px}.ye-due.soon{border:2px solid #FFB81C;background:#FFFBF0}.ye-due.late{border:2px solid #F04438;background:#FFF5F4}' +
      '.ye-pill{display:inline-block;font-size:12px;font-weight:800;padding:3px 9px;border-radius:20px;background:#EEF0F3;color:#0F1E36;white-space:nowrap}.ye-pill.soon{background:#FFB81C}.ye-pill.late{background:#F04438;color:#fff}' +
      '.ye-t{width:100%;border-collapse:collapse;font-size:14px}.ye-t td{padding:8px 4px;border-bottom:1px solid #ECEDF1;vertical-align:top}.ye-t td:last-child{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700}.ye-t tr.tot td{font-weight:800;border-bottom:2px solid #0F1E36}.ye-tbox{border:1.5px solid #F2D58A;background:#FFFBF0;border-radius:14px;padding:12px 14px;margin-bottom:14px}.ye-tbox .ye-due{margin-top:8px}</style>';
  }

  window.HQBooks = { init: function (x) { X = x; }, view: view, dueBox: dueBox };
})();
