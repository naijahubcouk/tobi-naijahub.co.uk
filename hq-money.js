/*
 * Auntie Tobi HQ — 🔒 Personal → 💷 My money 2027 (private to the admin's own login).
 * Paid every 4 weeks: pay calendar, bank statements (CSV read right here; PDF / screenshots read by the AI), every
 * transaction sorted into a group, bills by pay period, a 4-week budget ("what's left to spend a week") and savings goals.
 * Only the transactions are saved — never the statement file.
 *
 *   HQMoney.init({ api, toast, esc })   HQMoney.view()
 */
(function () {
  'use strict';
  var X = null, D = null, TAB = 'home', FP = '', FC = '', BUSY = '', saveT = null;
  var DAYMS = 864e5;
  var SKIP = { 'Salary & income': 1, 'Transfers between my accounts': 1, 'Savings & investments': 1 };   // not "spending"
  var ICON = { 'Salary & income': '💼', 'Rent / mortgage': '🏠', 'Council tax': '🏛️', 'Energy & water': '💡', 'Phone & internet': '📱', 'Food & groceries': '🛒', 'Eating out & takeaways': '🍔',
    'Transport & fuel': '🚗', 'Children & school': '🎒', 'Church & giving': '⛪', 'Sending money home': '🇳🇬', 'Subscriptions': '🔁', 'Shopping & clothes': '🛍️', 'Hair, beauty & health': '💇🏾‍♀️',
    'Insurance': '🛡️', 'Loans & credit cards': '💳', 'Savings & investments': '🐷', 'Transfers between my accounts': '🔄', 'Cash': '💵', 'Bank fees': '🏦', 'Business (Auntie Tobi)': '💚', 'Other': '📦' };
  var EVERY = { week: 'Every week', '4weeks': 'Every 4 weeks', month: 'Every month', quarter: 'Every 3 months', year: 'Every year' };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function gbp(n, dp) { n = Number(n) || 0; var s = Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: dp === 0 ? 0 : 2, maximumFractionDigits: dp === 0 ? 0 : 2 }); return (n < 0 ? '−£' : '£') + s; }
  function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
  function dt(s) { return new Date(s + 'T12:00:00'); }
  function add(s, n) { return iso(new Date(dt(s).getTime() + n * DAYMS)); }
  function addM(s, n) { var d = dt(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return iso(d); }
  function nice(s, y) { return dt(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: y ? 'numeric' : undefined }); }
  function today() { return iso(new Date()); }
  function days(a, b) { return Math.round((dt(b) - dt(a)) / DAYMS); }

  // ── paydays: every 28 days from the first one (or monthly), each can be moved (e.g. bank holidays) ──
  function paydays() {
    var p = D.pay, out = [], d = p.first, k = 0;
    while (d <= '2028-02-29' && k++ < 200) { out.push({ orig: d, d: (p.moved || {})[d] || d }); d = p.every >= 30 ? addM(p.first, k) : add(d, p.every || 28); }
    return out;
  }
  function periods() {
    var pd = paydays(); return pd.slice(0, -1).map(function (x, i) { return { start: x.d, end: add(pd[i + 1].d, -1), next: pd[i + 1].d, orig: x.orig, i: i }; });
  }
  function periodFor(day) { var ps = periods(); for (var i = ps.length - 1; i >= 0; i--) if (ps[i].start <= day) return ps[i]; return ps[0]; }
  function spending(list) { return list.filter(function (t) { return t.amt < 0 && !SKIP[t.cat]; }); }
  function sum(list) { return list.reduce(function (s, t) { return s + t.amt; }, 0); }
  function txIn(p) { return D.tx.filter(function (t) { return t.d >= p.start && t.d <= p.end; }); }

  // bills: the dates each one leaves in a period
  function stepBill(b, s, dir) { var n = dir || 1; return b.every === 'week' ? add(s, 7 * n) : b.every === '4weeks' ? add(s, 28 * n) : b.every === 'quarter' ? addM(s, 3 * n) : b.every === 'year' ? addM(s, 12 * n) : addM(s, n); }
  function billDates(b, from, to) {
    if (!b.next) return []; var d = b.next, k = 0, out = [];
    while (d > from && k++ < 200) d = stepBill(b, d, -1);
    k = 0; while (d <= to && k++ < 400) { if (d >= from) out.push(d); d = stepBill(b, d, 1); }
    return out;
  }
  function billsIn(p) { var out = []; D.bills.forEach(function (b) { billDates(b, p.start, p.end).forEach(function (d) { out.push({ b: b, d: d }); }); }); return out.sort(function (a, b) { return a.d < b.d ? -1 : 1; }); }

  // average spent per 4 weeks, per group, across everything uploaded
  function averages() {
    if (!D.tx.length) return {};
    var ds = D.tx.map(function (t) { return t.d; }).sort(), span = Math.max(1, days(ds[0], ds[ds.length - 1]) + 1), o = {};
    if (span < 14) return {};
    D.tx.forEach(function (t) { if (t.amt < 0 && t.cat) o[t.cat] = (o[t.cat] || 0) - t.amt; });
    Object.keys(o).forEach(function (k) { o[k] = o[k] * 28 / span; });
    return o;
  }
  function payAmount() { return D.pay.amount || guessPay(); }
  function guessPay() {
    var s = D.tx.filter(function (t) { return t.cat === 'Salary & income' && t.amt >= 300; }).sort(function (a, b) { return a.d < b.d ? 1 : -1; });
    return s.length ? s[0].amt : 0;
  }

  // ── CSV statements: read right here (no AI) ──
  function csvRows(text) {
    var rows = [], row = [], f = '', q = false, i, c;
    text = String(text).replace(/^\uFEFF/, '');
    var sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; } else if (c !== '\r') f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function pDate(s) {
    s = String(s || '').trim(); var m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
    if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(s))) { var y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
    if ((m = /^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{2,4})/.exec(s)) && MON[m[2].toLowerCase()]) { var yy = m[3].length === 2 ? '20' + m[3] : m[3]; return yy + '-' + ('0' + MON[m[2].toLowerCase()]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
    return '';
  }
  function pMoney(s) { s = String(s || '').trim(); if (!s) return NaN; var neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /\bDR\b/i.test(s); var n = parseFloat(s.replace(/[^0-9.]/g, '')); return isNaN(n) ? NaN : neg ? -n : n; }
  function readCsv(text) {
    var rows = csvRows(text), h = -1, col = {}, i;
    for (i = 0; i < Math.min(rows.length, 15); i++) {
      var r = rows[i].map(function (x) { return x.trim().toLowerCase(); });
      if (r.some(function (x) { return /date/.test(x); }) && r.some(function (x) { return /amount|paid|money|debit|credit|value|in|out/.test(x); })) { h = i; break; }
    }
    if (h >= 0) {
      rows[h].forEach(function (x, j) {
        x = x.trim().toLowerCase();
        if (col.d == null && /date/.test(x)) col.d = j;
        else if (col.desc == null && /desc|detail|narrat|merchant|payee|name|memo|particular|transaction$/.test(x)) col.desc = j;
        else if (col.ref == null && /reference|notes?$/.test(x)) col.ref = j;
        if (/^(amount|value)|amount \(|^amount/.test(x) && col.amt == null) col.amt = j;
        if (/paid in|money in|^credit|^in$|credit amount/.test(x)) col.inn = j;
        if (/paid out|money out|^debit|^out$|debit amount/.test(x)) col.out = j;
        if (/^type$|transaction type|^dr\/cr|^cr\/dr/.test(x)) col.type = j;
      });
    } else {   // no headings (e.g. HSBC): date, description, amount
      col = { d: 0, desc: 1, amt: rows[0] ? rows[0].length - 1 : 2 }; h = -1;
    }
    if (col.d == null || (col.amt == null && col.inn == null && col.out == null)) return [];
    if (col.desc == null) col.desc = col.ref != null ? col.ref : (col.d === 0 ? 1 : 0);
    var out = [];
    rows.slice(h + 1).forEach(function (r) {
      var d = pDate(r[col.d]); if (!d) return;
      var amt = NaN;
      if (col.inn != null || col.out != null) { var a = pMoney(r[col.inn]), b = pMoney(r[col.out]); amt = (isNaN(a) ? 0 : Math.abs(a)) - (isNaN(b) ? 0 : Math.abs(b)); if (!amt) amt = NaN; }
      if (isNaN(amt) && col.amt != null) { amt = pMoney(r[col.amt]); if (col.type != null && /debit|^dr|payment|out/i.test(String(r[col.type]).trim()) && amt > 0) amt = -amt; }
      if (isNaN(amt) || !amt) return;
      var desc = [r[col.desc], col.ref != null && col.ref !== col.desc ? r[col.ref] : ''].filter(function (x) { return x && x.trim(); }).join(' · ').trim();
      if (desc) out.push({ d: d, desc: desc.slice(0, 140), amt: Math.round(amt * 100) / 100 });
    });
    return out;
  }

  // ── uploads ──
  function readFile(f, how) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; how === 'text' ? r.readAsText(f) : r.readAsDataURL(f); }); }
  function shrink(f) {
    return readFile(f).then(function (u) { return new Promise(function (ok) { var im = new Image(); im.onload = function () { var m = 1700, s = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.85)); }; im.onerror = function () { ok(u); }; im.src = u; }); });
  }
  function busy(t) { BUSY = t; var el = $('#mnBusy'); if (el) { el.textContent = t; el.classList.toggle('hidden', !t); } }
  async function upload(files) {
    files = [].slice.call(files || []); if (!files.length) return;
    var all = [], i, f;
    try {
      for (i = 0; i < files.length; i++) {
        f = files[i]; var nm = f.name.toLowerCase();
        if (/\.csv$|\.txt$/.test(nm) || /csv/.test(f.type)) {
          busy('📄 Reading ' + f.name + '…'); var rows = readCsv(await readFile(f, 'text'));
          if (!rows.length) X.toast('⚠️ Couldn’t find dates and amounts in ' + f.name + ' — try the PDF instead');
          all = all.concat(rows);
        } else if (/\.pdf$/.test(nm) || /pdf/.test(f.type)) {
          if (f.size > 5.5 * 1024 * 1024) { X.toast('⚠️ ' + f.name + ' is too big (over 5MB) — try a shorter period'); continue; }
          busy('📄 Opening ' + f.name + '…');
          var t = (await X.api('mn-pdf', { dataUrl: await readFile(f) })).text;
          var yr = (t.match(/20[2-3]\d/g) || []).sort().reverse()[0] || new Date().getFullYear();
          var parts = [], cur = '';
          t.split('\n').forEach(function (l) { if (cur.length + l.length > 6500) { parts.push(cur); cur = ''; } cur += l + '\n'; }); if (cur.trim()) parts.push(cur);
          for (var j = 0; j < parts.length; j++) { busy('🤖 Reading ' + f.name + ' — part ' + (j + 1) + ' of ' + parts.length + '…'); all = all.concat((await X.api('mn-read', { text: parts[j], year: yr })).tx || []); }
        } else if (/^image\//.test(f.type)) {
          busy('🤖 Reading screenshot ' + (i + 1) + ' of ' + files.length + '…');
          all = all.concat((await X.api('mn-read', { image: await shrink(f), year: new Date().getFullYear() })).tx || []);
        } else X.toast('⚠️ ' + f.name + ': please use a CSV, PDF or screenshot');
      }
      if (!all.length) { busy(''); X.toast('No transactions found'); return; }
      var added = 0;
      for (i = 0; i < all.length; i += 800) { busy('💾 Saving transactions…'); added += (await X.api('mn-add', { tx: all.slice(i, i + 800) })).added; }
      var left = 1, rounds = 0;
      while (left && rounds++ < 8) { busy('🏷️ Sorting into groups…'); var r = await X.api('mn-sort', {}); left = r.left; if (!r.sorted) break; }
      busy(''); X.toast('✅ ' + added + ' new transactions added' + (all.length - added ? ' (' + (all.length - added) + ' already here)' : ''));
      await load(); if (!D.bills.length) findBills(true);
    } catch (e) { busy(''); X.toast('⚠️ ' + (e.message || 'Something went wrong')); load(); }
  }

  // ── bills found in the statements: same payee, similar amount, at least twice, regular gaps ──
  function mkey(desc) { return String(desc || '').toLowerCase().replace(/\b(card payment|contactless|debit card|visa|pos|purchase|faster payment|fpo|fpi|dd|so|bgc|tfr|direct debit|standing order|to|from|ref|on)\b/g, ' ').replace(/[0-9]{2,}[\w\/.-]*/g, ' ').replace(/[*#:]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' '); }
  function findBills(quiet) {
    var NOT = { 'Food & groceries': 1, 'Eating out & takeaways': 1, 'Shopping & clothes': 1, 'Cash': 1, 'Transfers between my accounts': 1, 'Salary & income': 1, 'Transport & fuel': 1 };
    var g = {};
    D.tx.forEach(function (t) { if (t.amt < 0 && !NOT[t.cat]) { var k = mkey(t.desc); (g[k] = g[k] || []).push(t); } });
    var have = {}; D.bills.forEach(function (b) { have[b.name.toLowerCase()] = 1; });
    var found = 0;
    Object.keys(g).forEach(function (k) {
      var l = g[k].slice().sort(function (a, b) { return a.d < b.d ? -1 : 1; }); if (l.length < 2 || !k) return;
      var amts = l.map(function (t) { return -t.amt; }).sort(function (a, b) { return a - b; }), med = amts[Math.floor(amts.length / 2)];
      var near = l.filter(function (t) { return Math.abs(-t.amt - med) <= Math.max(2, med * 0.2); }); if (near.length < 2) return;
      var gaps = near.slice(1).map(function (t, i) { return days(near[i].d, t.d); }).sort(function (a, b) { return a - b; }), gm = gaps[Math.floor(gaps.length / 2)];
      var every = gm >= 6 && gm <= 8 ? 'week' : gm >= 27 && gm <= 29 && gaps.every(function (x) { return x === 28; }) ? '4weeks' : gm >= 26 && gm <= 35 ? 'month' : gm >= 85 && gm <= 98 ? 'quarter' : gm >= 350 && gm <= 380 ? 'year' : '';
      if (!every) return;
      var name = k.replace(/\b\w/g, function (m) { return m.toUpperCase(); }).slice(0, 40); if (have[name.toLowerCase()]) return;
      var b = { name: name, amt: Math.round(med * 100) / 100, every: every, next: near[near.length - 1].d, cat: near[near.length - 1].cat || 'Other', auto: true };
      var k2 = 0; while (b.next < today() && k2++ < 60) b.next = stepBill(b, b.next, 1);
      D.bills.push(b); have[name.toLowerCase()] = 1; found++;
    });
    D.bills.sort(function (a, b) { return b.amt - a.amt; });
    if (found) { save(true); if (!quiet) X.toast('🔍 Found ' + found + ' regular payment' + (found > 1 ? 's' : '') + ' — check them below'); }
    else if (!quiet) X.toast('No new regular payments found');
    draw();
  }

  // ── saving ──
  function save(now) {
    clearTimeout(saveT);
    var go = function () { X.api('mn-save', { data: { pay: D.pay, budget: D.budget, save: D.save, bills: D.bills, goals: D.goals } }).then(function (r) { D.bills = r.bills; D.goals = r.goals; }).catch(function (e) { X.toast('⚠️ ' + e.message); }); };
    if (now) go(); else saveT = setTimeout(go, 700);
  }
  function load() { return X.api('mn-get', {}).then(function (r) { D = r; draw(); }).catch(function (e) { $('#view').innerHTML = '<div class="err">' + esc(e.message) + '</div>'; }); }

  // ── drawing ──
  function css() {
    if ($('#mnCss')) return; var s = document.createElement('style'); s.id = 'mnCss';
    s.textContent = '.mn{max-width:1100px}.mntabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}.mntabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer}.mntabs button.on{background:#102A43;color:#fff;border-color:#102A43}' +
      '.mng{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}.mnc{border:1px solid var(--line);border-radius:16px;background:#fff;padding:16px}.mnc h3{margin:0 0 8px;font-size:16px}' +
      '.mnhero{background:linear-gradient(135deg,#102A43,#065F46);color:#fff;border:0}.mnhero h3{color:#D4AF37}.mnbig{font-size:34px;font-weight:900;letter-spacing:-.02em}.mnmut{color:var(--muted);font-size:13px}.mnhero .mnmut{color:#BCCCDC}' +
      '.mnrow{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px dashed #EEF2F6;font-size:14px}.mnrow:last-child{border-bottom:0}.mnrow b{white-space:nowrap}' +
      '.mnbar{height:8px;border-radius:999px;background:#F1F5F9;overflow:hidden;margin:4px 0 10px}.mnbar i{display:block;height:100%;border-radius:999px}' +
      '.mnpd{display:flex;flex-wrap:wrap;gap:6px}.mnpd span{border:1px solid var(--line);border-radius:10px;padding:6px 10px;font-size:13px;background:#fff}.mnpd .past{opacity:.45}.mnpd .nx{background:#D4AF37;border-color:#D4AF37;font-weight:800}.mnpd .xt{border-color:#057A44;color:#057A44;font-weight:700}' +
      '.mntx{width:100%;border-collapse:collapse;font-size:13.5px}.mntx td,.mntx th{padding:7px 6px;border-bottom:1px solid #F1F5F9;text-align:left;vertical-align:middle}.mntx th{font-size:12px;color:var(--muted)}.mntx .am{text-align:right;font-weight:700;white-space:nowrap}.mntx .in{color:#057A44}.mntx select{max-width:190px;font-size:12.5px;padding:4px}' +
      '.mnin{border:1.5px solid var(--line);border-radius:10px;padding:7px 9px;font:inherit;font-size:14px;width:100%;box-sizing:border-box}.mnin.sm{width:110px}' +
      '.mnup{border:2px dashed #A7F3D0;background:#F0FDF4;border-radius:16px;padding:18px;text-align:center}.mnup label{display:inline-block;margin-top:8px}' +
      '#mnBusy{position:sticky;top:8px;z-index:5;background:#102A43;color:#fff;border-radius:12px;padding:10px 14px;font-weight:700;margin-bottom:10px}' +
      '.mnbill{display:grid;grid-template-columns:1.4fr .7fr 1fr 1fr 1.2fr auto;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid #F1F5F9}.mnbill input,.mnbill select{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:6px;font:inherit;font-size:13px}' +
      '.mnbud{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #F1F5F9;font-size:14px}' +
      '.mnx{border:0;background:none;color:#B42318;cursor:pointer;font-size:15px}' +
      '@media(max-width:760px){.mnbill,.mnbud{grid-template-columns:1fr 1fr}.mntx .ds{max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}}';
    document.head.appendChild(s);
  }
  function tabs() { return '<div class="mntabs">' + [['home', '🏠 Overview'], ['tx', '📤 Statements'], ['bills', '🧾 Bills'], ['budget', '💷 4-week budget'], ['goals', '🎯 Savings goals'], ['set', '⚙️ Paydays & settings']].map(function (t) { return '<button data-tab="' + t[0] + '"' + (TAB === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>'; }
  function draw() {
    if (!D) return;
    var h = '<div class="mn"><div id="mnBusy" class="' + (BUSY ? '' : 'hidden') + '">' + esc(BUSY) + '</div>' + tabs();
    h += TAB === 'tx' ? vTx() : TAB === 'bills' ? vBills() : TAB === 'budget' ? vBudget() : TAB === 'goals' ? vGoals() : TAB === 'set' ? vSet() : vHome();
    $('#view').innerHTML = h + '<p class="mnmut" style="margin-top:18px">🔒 Private to your own login. Only the transactions are kept — never the statement files. Statements sent as PDFs or screenshots are read by the AI.</p></div>';
  }

  function vHome() {
    var t = today(), p = periodFor(t), pay = payAmount(), bl = billsIn(p), billT = bl.reduce(function (s, x) { return s + x.b.amt; }, 0);
    var bk = {}; D.bills.forEach(function (b) { bk[mkey(b.name)] = 1; });
    var daily = spending(txIn(p)).filter(function (x) { return !bk[mkey(x.desc)]; }), spent = -sum(daily);   // everyday spending (bills counted above)
    var pot = pay - billT - (D.save || 0), left = pot - spent, wk = Math.max(1, Math.ceil((days(t, p.next)) / 7));
    var budT = Object.keys(D.budget).reduce(function (s, k) { return s + (D.budget[k] || 0); }, 0);
    var h = '<div class="mng"><div class="mnc mnhero"><h3>💼 Next payday</h3><div class="mnbig">' + nice(p.next) + '</div><div class="mnmut">' + (days(t, p.next) === 0 ? 'Today! 🎉' : 'in ' + days(t, p.next) + ' day' + (days(t, p.next) === 1 ? '' : 's')) + ' · this pay period: ' + nice(p.start) + ' – ' + nice(p.end) + '</div></div>';
    h += '<div class="mnc"><h3>💷 This pay period</h3>' +
      '<div class="mnrow"><span>Pay in</span><b>' + (pay ? gbp(pay) : '<a href="#" data-tab="budget">add your pay</a>') + '</b></div>' +
      '<div class="mnrow"><span>Bills this pay period</span><b>' + gbp(-billT) + '</b></div>' +
      '<div class="mnrow"><span>Savings</span><b>' + gbp(-(D.save || 0)) + '</b></div>' +
      '<div class="mnrow"><span>Everyday spending so far</span><b>' + gbp(-spent) + '</b></div>' +
      '<div class="mnrow"><span><b>Left to spend</b></span><b style="color:' + (left < 0 ? '#B42318' : '#057A44') + '">' + gbp(left) + '</b></div>' +
      '<div class="mnmut">' + (left > 0 ? '≈ <b>' + gbp(left / wk, 0) + ' a week</b> for the ' + wk + ' week' + (wk > 1 ? 's' : '') + ' until payday' : '⚠️ You’ve gone past this pay period’s spending money') + '</div></div>';
    h += '<div class="mnc"><h3>🧾 Bills this pay period</h3>' + (bl.length ? bl.slice(0, 8).map(function (x) { var gone = x.d < t; return '<div class="mnrow"' + (gone ? ' style="opacity:.55"' : '') + '><span>' + (gone ? '✓ ' : '') + nice(x.d) + ' · ' + esc(x.b.name) + '</span><b>' + gbp(x.b.amt) + '</b></div>'; }).join('') + (bl.length > 8 ? '<div class="mnmut">+ ' + (bl.length - 8) + ' more</div>' : '') : '<p class="mnmut">No bills yet — upload a statement and press 🔍 Find my bills.</p>') + '</div></div>';
    // spending vs plan this period
    var by = {}; spending(txIn(p)).forEach(function (x) { by[x.cat || 'Other'] = (by[x.cat || 'Other'] || 0) - x.amt; });
    var cats = Object.keys(by).concat(Object.keys(D.budget).filter(function (k) { return D.budget[k] && !by[k]; })).filter(function (k, i, a) { return a.indexOf(k) === i && !SKIP[k]; }).sort(function (a, b) { return (by[b] || 0) - (by[a] || 0); });
    h += '<div class="mnc" style="margin-top:12px"><h3>📊 Spending this pay period vs your plan</h3>' + (cats.length ? cats.map(function (k) {
      var s = by[k] || 0, b = D.budget[k] || 0, pc = b ? Math.min(100, s / b * 100) : 100, over = b && s > b;
      return '<div style="display:flex;justify-content:space-between;font-size:14px"><span>' + (ICON[k] || '📦') + ' ' + esc(k) + '</span><span><b>' + gbp(s, 0) + '</b>' + (b ? ' <span class="mnmut">of ' + gbp(b, 0) + '</span>' : '') + (over ? ' <b style="color:#B42318">over by ' + gbp(s - b, 0) + '</b>' : '') + '</span></div><div class="mnbar"><i style="width:' + pc + '%;background:' + (over ? '#DC2626' : b ? '#057A44' : '#94A3B8') + '"></i></div>';
    }).join('') : '<p class="mnmut">Nothing spent yet this pay period — or no statement for these dates yet. <a href="#" data-tab="tx">Upload a statement →</a></p>') + (budT ? '' : '<p class="mnmut">Tip: set your plan in <a href="#" data-tab="budget">💷 4-week budget</a> to see how you’re doing.</p>') + '</div>';
    // subscriptions
    var subs = D.bills.filter(function (b) { return b.cat === 'Subscriptions'; });
    if (subs.length) h += '<div class="mnc" style="margin-top:12px"><h3>🔁 Subscriptions</h3><p class="mnmut" style="margin-top:0">' + subs.length + ' subscriptions, about ' + gbp(subs.reduce(function (s, b) { return s + (b.every === 'year' ? b.amt / 13 : b.every === 'week' ? b.amt * 4 : b.amt); }, 0), 0) + ' every 4 weeks. Still using them all?</p>' + subs.map(function (b) { return '<div class="mnrow"><span>' + esc(b.name) + '</span><b>' + gbp(b.amt) + ' · ' + esc(EVERY[b.every]) + '</b></div>'; }).join('') + '</div>';
    h += '<div class="mnc" style="margin-top:12px"><h3>📅 Your 2027 paydays</h3>' + payChips() + '</div>';
    return h;
  }
  function payChips() {
    var t = today(), pd = paydays().filter(function (x) { return x.d.slice(0, 4) === '2027'; }), months = {};
    pd.forEach(function (x) { var m = x.d.slice(0, 7); months[m] = (months[m] || 0) + 1; });
    var seen = {}, nx = paydays().filter(function (x) { return x.d >= t; })[0];
    return '<div class="mnpd">' + pd.map(function (x) { var m = x.d.slice(0, 7), extra = months[m] > 1 && seen[m]; seen[m] = 1; return '<span class="' + (x.d < t ? 'past' : nx && x.d === nx.d ? 'nx' : extra ? 'xt' : '') + '">' + nice(x.d) + (extra ? ' ⭐ extra' : '') + '</span>'; }).join('') + '</div>' +
      '<p class="mnmut" style="margin-bottom:0">' + pd.length + ' paydays in 2027' + (pd.length > 12 ? ' — ' + (pd.length - 12) + ' more than a monthly salary. ⭐ The extra pays are a great chance to save.' : '') + '</p>';
  }

  function vTx() {
    var ps = periods().filter(function (p) { return D.tx.some(function (t) { return t.d >= p.start && t.d <= p.end; }); }).reverse();
    if (FP && !ps.some(function (p) { return p.start === FP; })) FP = '';
    var p = ps.filter(function (x) { return x.start === FP; })[0], list = D.tx.filter(function (t) { return (!p || (t.d >= p.start && t.d <= p.end)) && (!FC || (FC === '?' ? !t.cat : t.cat === FC)); });
    var h = '<div class="mnup"><b style="font-size:16px">📤 Upload a bank statement</b><div class="mnmut">CSV from your banking app works best (no AI needed). PDFs and screenshots work too. You can pick several files.</div><label class="btn primary">Choose files<input type="file" id="mnFile" accept=".csv,.txt,.pdf,image/*,text/csv,application/pdf" multiple hidden></label></div>';
    if (!D.tx.length) return h + '<p class="mnmut" style="margin-top:14px">No transactions yet.</p>';
    var inn = sum(list.filter(function (t) { return t.amt > 0; })), out = -sum(spending(list));
    h += '<div class="mnc" style="margin-top:12px"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px"><select id="mnFp" class="mnin" style="width:auto"><option value="">All dates (' + D.tx.length + ')</option>' + ps.map(function (x) { return '<option value="' + x.start + '"' + (FP === x.start ? ' selected' : '') + '>Pay period ' + nice(x.start) + ' – ' + nice(x.end) + '</option>'; }).join('') + '</select>' +
      '<select id="mnFc" class="mnin" style="width:auto"><option value="">All groups</option><option value="?"' + (FC === '?' ? ' selected' : '') + '>❓ Not sorted</option>' + D.cats.map(function (c) { return '<option' + (FC === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      (D.tx.some(function (t) { return !t.cat; }) ? '<button class="btn ghost sm" data-act="sort">🏷️ Sort the rest</button>' : '') + '<span style="margin-left:auto" class="mnmut">In <b class="in" style="color:#057A44">' + gbp(inn, 0) + '</b> · Spent <b>' + gbp(out, 0) + '</b></span></div>' +
      '<label class="mnmut" style="display:flex;gap:8px;align-items:center;margin:0 0 6px;font-weight:600"><input type="checkbox" id="mnAll" checked style="width:auto;margin:0"> When I change a group, change it for everything from the same place (now and in future)</label>' +
      '<div style="overflow:auto"><table class="mntx"><thead><tr><th>Date</th><th>Description</th><th style="text-align:right">Amount</th><th>Group</th><th></th></tr></thead><tbody>' +
      list.slice(0, 400).map(function (t) { return '<tr><td style="white-space:nowrap">' + nice(t.d) + '</td><td class="ds">' + esc(t.desc) + '</td><td class="am' + (t.amt > 0 ? ' in' : '') + '">' + gbp(t.amt) + '</td><td><select data-cat="' + t.id + '">' + (t.cat ? '' : '<option value="">❓ Not sorted</option>') + D.cats.map(function (c) { return '<option' + (t.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></td><td><button class="mnx" data-del="' + t.id + '" title="Remove">✕</button></td></tr>'; }).join('') +
      '</tbody></table></div>' + (list.length > 400 ? '<p class="mnmut">Showing 400 of ' + list.length + ' — pick a pay period to see the rest.</p>' : '') + '</div>';
    return h;
  }

  function vBills() {
    var opts = function (sel, map) { return Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); };
    var catOpts = function (sel) { return D.cats.map(function (c) { return '<option' + (c === sel ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join(''); };
    var h = '<div class="mnc"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">🧾 Regular bills & payments</h3><span style="flex:1"></span><button class="btn ghost sm" data-act="find">🔍 Find my bills from statements</button><button class="btn primary sm" data-act="addbill">➕ Add a bill</button></div>' +
      '<p class="mnmut">Rent, council tax, energy, phone, subscriptions, childcare… Set how often each one leaves and the next date — the overview then shows what’s due before each payday.</p>' +
      (D.bills.length ? '<div class="mnbill mnmut" style="font-weight:700"><span>Name</span><span>Amount £</span><span>How often</span><span>Next date</span><span>Group</span><span></span></div>' + D.bills.map(function (b, i) {
        return '<div class="mnbill" data-bi="' + i + '"><input data-bf="name" value="' + esc(b.name) + '"><input data-bf="amt" type="number" step="0.01" value="' + b.amt + '"><select data-bf="every">' + opts(b.every, EVERY) + '</select><input data-bf="next" type="date" value="' + esc(b.next) + '"><select data-bf="cat">' + catOpts(b.cat) + '</select><button class="mnx" data-delbill="' + i + '" title="Remove">✕</button></div>';
      }).join('') : '<p>No bills yet.</p>') + '</div>';
    // by pay period
    var t = today(), ps = periods().filter(function (p) { return p.end >= t; }).slice(0, 4);
    h += '<div class="mng" style="margin-top:12px">' + ps.map(function (p) { var bl = billsIn(p), tot = bl.reduce(function (s, x) { return s + x.b.amt; }, 0); return '<div class="mnc"><h3>💼 Pay on ' + nice(p.start) + '</h3><div class="mnmut" style="margin-bottom:6px">Bills until ' + nice(p.end) + ': <b>' + gbp(tot, 0) + '</b></div>' + (bl.map(function (x) { return '<div class="mnrow"><span>' + nice(x.d) + ' · ' + esc(x.b.name) + '</span><b>' + gbp(x.b.amt) + '</b></div>'; }).join('') || '<p class="mnmut">None</p>') + '</div>'; }).join('') + '</div>';
    return h;
  }

  function vBudget() {
    var avg = averages(), pay = payAmount(), g = guessPay();
    var cats = D.cats.filter(function (c) { return !SKIP[c]; });
    var billBy = {}; D.bills.forEach(function (b) { billBy[b.cat] = (billBy[b.cat] || 0) + (b.every === 'week' ? b.amt * 4 : b.every === 'quarter' ? b.amt / 3 : b.every === 'year' ? b.amt / 13 : b.amt); });
    var planT = cats.reduce(function (s, c) { return s + (D.budget[c] || 0); }, 0), left = pay - planT - (D.save || 0);
    var h = '<div class="mng"><div class="mnc"><h3>💼 Your pay (after tax)</h3><input class="mnin" id="mnPay" type="number" step="0.01" value="' + (D.pay.amount || '') + '" placeholder="' + (g ? g : 'e.g. 2150') + '">' + (g && !D.pay.amount ? '<div class="mnmut" style="margin-top:6px">Last pay in your statements: <b>' + gbp(g) + '</b> <button class="btn ghost sm" data-act="usepay">Use this</button></div>' : '') + '</div>' +
      '<div class="mnc"><h3>🐷 Save every payday</h3><input class="mnin" id="mnSave" type="number" step="0.01" value="' + (D.save || '') + '" placeholder="e.g. 200"><div class="mnmut" style="margin-top:6px">Move it to savings on payday, before you spend.</div></div>' +
      '<div class="mnc ' + (left < 0 ? '' : 'mnhero') + '"><h3>' + (left < 0 ? '⚠️ Over your pay by' : '✅ Not planned yet') + '</h3><div class="mnbig" style="color:' + (left < 0 ? '#B42318' : '#fff') + '">' + gbp(Math.abs(left), 0) + '</div><div class="mnmut">Pay ' + gbp(pay, 0) + ' − plan ' + gbp(planT, 0) + ' − savings ' + gbp(D.save || 0, 0) + '</div></div></div>';
    h += '<div class="mnc" style="margin-top:12px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">💷 Plan for every 4 weeks</h3><span style="flex:1"></span>' + (Object.keys(avg).length ? '<button class="btn ghost sm" data-act="fill">✨ Fill from my spending</button>' : '') + '</div>' +
      '<div class="mnbud mnmut" style="font-weight:700"><span>Group</span><span>Usually spend*</span><span>Bills set</span><span>My plan £</span></div>' +
      cats.map(function (c) { return '<div class="mnbud"><span>' + (ICON[c] || '📦') + ' ' + esc(c) + '</span><span class="mnmut">' + (avg[c] ? gbp(avg[c], 0) : '–') + '</span><span class="mnmut">' + (billBy[c] ? gbp(billBy[c], 0) : '–') + '</span><input class="mnin sm" data-bud="' + esc(c) + '" type="number" step="1" value="' + (D.budget[c] || '') + '"></div>'; }).join('') +
      '<p class="mnmut">* averaged from your uploaded statements, per 4 weeks. Bills set = your 🧾 bills in that group.</p></div>';
    return h;
  }

  function vGoals() {
    var t = today(), pd = paydays().filter(function (x) { return x.d >= t; });
    var xt = (function () { var m = {}, s = {}, o = []; paydays().forEach(function (x) { var k = x.d.slice(0, 7); m[k] = (m[k] || 0) + 1; }); paydays().forEach(function (x) { var k = x.d.slice(0, 7); if (m[k] > 1 && s[k] && x.d >= t && x.d < '2028') o.push(x.d); s[k] = 1; }); return o; })();
    var h = '<div class="mnc" style="margin-bottom:12px"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0">🎯 Savings goals</h3><span style="flex:1"></span><button class="btn primary sm" data-act="addgoal">➕ Add a goal</button></div>' +
      (xt.length ? '<p class="mnmut">⭐ Extra paydays coming: <b>' + xt.map(function (d) { return nice(d); }).join(', ') + '</b>. Putting most of an extra pay into a goal is the easiest way to get ahead.</p>' : '') + '</div>';
    if (!D.goals.length) return h + '<p class="mnmut">Ideas: 🆘 Emergency fund (3 months of bills) · ✈️ Nigeria trip · 🎄 Christmas 2027 · 🛂 Visa/ILR fees · 🎓 Children.</p>';
    return h + '<div class="mng">' + D.goals.map(function (g, i) {
      var pc = g.target ? Math.min(100, g.saved / g.target * 100) : 0, n = pd.filter(function (x) { return !g.by || x.d <= g.by; }).length, need = g.target > g.saved && n ? (g.target - g.saved) / n : 0;
      return '<div class="mnc" data-gi="' + i + '"><div style="display:flex;gap:6px"><input class="mnin" data-gf="emoji" value="' + esc(g.emoji) + '" style="width:52px"><input class="mnin" data-gf="name" value="' + esc(g.name) + '"><button class="mnx" data-delgoal="' + i + '">✕</button></div>' +
        '<div class="mnbar" style="height:12px;margin-top:10px"><i style="width:' + pc + '%;background:#D4AF37"></i></div><div class="mnmut">' + gbp(g.saved, 0) + ' of ' + gbp(g.target, 0) + ' · ' + Math.round(pc) + '%</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px"><label class="mnmut">Target £<input class="mnin" data-gf="target" type="number" value="' + (g.target || '') + '"></label><label class="mnmut">Saved £<input class="mnin" data-gf="saved" type="number" value="' + (g.saved || '') + '"></label><label class="mnmut">By<input class="mnin" data-gf="by" type="date" value="' + esc(g.by) + '"></label></div>' +
        (need ? '<p style="margin:8px 0 0;font-size:14px">👉 Save <b>' + gbp(need, 0) + '</b> each payday (' + n + ' paydays' + (g.by ? ' before ' + nice(g.by) : '') + ')</p>' : g.target && g.saved >= g.target ? '<p style="margin:8px 0 0">🎉 Reached!</p>' : '') + '</div>';
    }).join('') + '</div>';
  }

  function vSet() {
    var pd = paydays().filter(function (x) { return x.d >= '2026-12-01' && x.d < '2028-01-01'; });
    return '<div class="mng"><div class="mnc"><h3>💼 How you’re paid</h3><label class="mnmut">A payday I know<input class="mnin" type="date" id="mnFirst" value="' + esc(D.pay.first) + '"></label><label class="mnmut" style="display:block;margin-top:8px">How often<select class="mnin" id="mnEvery"><option value="28"' + (D.pay.every === 28 ? ' selected' : '') + '>Every 4 weeks</option><option value="14"' + (D.pay.every === 14 ? ' selected' : '') + '>Every 2 weeks</option><option value="7"' + (D.pay.every === 7 ? ' selected' : '') + '>Every week</option><option value="30"' + (D.pay.every >= 30 ? ' selected' : '') + '>Monthly (same date)</option></select></label></div>' +
      '<div class="mnc"><h3>🗑️ Delete my money data</h3><p class="mnmut">Removes every transaction, bill, budget and goal. This can’t be undone.</p><button class="btn ghost sm" data-act="wipe" style="color:#B42318">Delete everything</button></div></div>' +
      '<div class="mnc" style="margin-top:12px"><h3>📅 Paydays</h3><p class="mnmut" style="margin-top:0">If a payday moves (bank holidays — e.g. Fri 1 Jan 2027 is New Year’s Day, so you may be paid on 31 Dec), change its date here.</p>' +
      pd.map(function (x) { return '<div class="mnrow"><span>' + nice(x.orig, 1) + (x.d !== x.orig ? ' <span class="mnmut">→ moved</span>' : '') + '</span><input type="date" class="mnin sm" style="width:160px" data-mv="' + x.orig + '" value="' + x.d + '"></div>'; }).join('') + '</div>';
  }

  // ── events ──
  function bind() {
    var v = $('#view');
    v.addEventListener('click', async function (e) {
      if (!$('.mn')) return;
      var tb = e.target.closest('[data-tab]'); if (tb) { e.preventDefault(); TAB = tb.dataset.tab; draw(); return; }
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.del) { D.tx = D.tx.filter(function (t) { return t.id !== b.dataset.del; }); draw(); X.api('mn-del', { ids: [b.dataset.del] }).catch(function (er) { X.toast(er.message); }); return; }
      if (b.dataset.delbill != null) { D.bills.splice(+b.dataset.delbill, 1); save(); draw(); return; }
      if (b.dataset.delgoal != null) { if (!confirm('Remove this goal?')) return; D.goals.splice(+b.dataset.delgoal, 1); save(); draw(); return; }
      var a = b.dataset.act;
      if (a === 'find') findBills();
      if (a === 'addbill') { D.bills.unshift({ name: '', amt: 0, every: 'month', next: today(), cat: 'Other' }); draw(); var f = $('[data-bi="0"] [data-bf="name"]'); if (f) f.focus(); }
      if (a === 'addgoal') { D.goals.push({ name: 'Emergency fund', emoji: '🆘', target: 1000, saved: 0, by: '2027-12-31' }); save(true); draw(); }
      if (a === 'usepay') { D.pay.amount = guessPay(); save(); draw(); }
      if (a === 'fill') { var av = averages(); Object.keys(av).forEach(function (k) { if (!SKIP[k]) D.budget[k] = Math.round(av[k] / 5) * 5; }); save(); draw(); X.toast('✨ Filled from your spending — adjust any amount'); }
      if (a === 'sort') { b.disabled = true; busy('🏷️ Sorting into groups…'); try { var r = await X.api('mn-sort', {}); busy(''); X.toast('🏷️ Sorted ' + r.sorted + (r.left ? ' · ' + r.left + ' left' : '')); load(); } catch (er) { busy(''); X.toast(er.message); } }
      if (a === 'wipe') { if (!confirm('Delete ALL your money data — transactions, bills, budget and goals? This can’t be undone.')) return; D = await X.api('mn-wipe', {}); TAB = 'home'; draw(); X.toast('🗑️ Deleted'); }
    });
    v.addEventListener('change', function (e) {
      if (!$('.mn')) return; var el = e.target, d = el.dataset;
      if (el.id === 'mnFile') { upload(el.files); el.value = ''; return; }
      if (el.id === 'mnFp') { FP = el.value; draw(); return; }
      if (el.id === 'mnFc') { FC = el.value; draw(); return; }
      if (d.cat) { var all = $('#mnAll') && $('#mnAll').checked, t = D.tx.filter(function (x) { return x.id === d.cat; })[0]; if (!t) return; X.api('mn-cat', { id: d.cat, cat: el.value, all: all }).then(function () { if (all) load(); else t.cat = el.value; }).catch(function (er) { X.toast(er.message); }); return; }
      if (d.mv) { D.pay.moved = D.pay.moved || {}; if (el.value && el.value !== d.mv) D.pay.moved[d.mv] = el.value; else delete D.pay.moved[d.mv]; save(); draw(); return; }
      if (el.id === 'mnFirst' || el.id === 'mnEvery') { D.pay.first = $('#mnFirst').value || D.pay.first; D.pay.every = +$('#mnEvery').value; D.pay.moved = {}; save(); draw(); return; }
      if (d.bf) { var bi = +el.closest('[data-bi]').dataset.bi, bill = D.bills[bi]; bill[d.bf] = d.bf === 'amt' ? +el.value || 0 : el.value; bill.auto = false; save(); if (d.bf !== 'name') draw(); return; }
      if (d.gf) { var gi = +el.closest('[data-gi]').dataset.gi, g = D.goals[gi]; g[d.gf] = d.gf === 'target' || d.gf === 'saved' ? +el.value || 0 : el.value; save(); draw(); return; }
      if (d.bud) { D.budget[d.bud] = +el.value || 0; save(); draw(); return; }
      if (el.id === 'mnPay') { D.pay.amount = +el.value || 0; save(); draw(); return; }
      if (el.id === 'mnSave') { D.save = +el.value || 0; save(); draw(); }
    });
  }

  var bound = false;
  function view() {
    css(); $('#ttl').textContent = '💷 My money 2027'; $('#topRight').innerHTML = '';
    if (!bound) { bound = true; bind(); }
    $('#view').innerHTML = '<div class="muted">Opening…</div>';
    load();
  }
  function init(x) { X = x; }
  window.HQMoney = { init: init, view: view, _t: { readCsv: readCsv, pDate: pDate } };
})();
