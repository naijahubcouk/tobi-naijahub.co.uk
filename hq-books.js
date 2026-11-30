/*
 * Auntie Tobi HQ — 💷 Bookkeeping (Auntie Tobi only).
 * Upload the Zempler statement (CSV) → every payment is sorted into a category (learns from your changes),
 * Stripe payouts show what they were made of, receipts can be attached, and the tax year (6 April → 5 April)
 * is totalled up. 📤 Export for my accountant gives a spreadsheet. Nothing is linked to the bank.
 * HQ calls HQBooks.init({ api, sheet, toast, esc }) once, then HQBooks.view() for the #books page.
 */
(function () {
  'use strict';
  var X = null, D = null, Y = 0, MONTH = '', SHOW = 'all', Q = '', busy = false;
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
    await load();
  }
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
    var h = '<div class="wrap" style="max-width:980px">' + css();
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

  window.HQBooks = { init: function (x) { X = x; }, view: view };
})();
