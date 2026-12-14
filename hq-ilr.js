/*
 * Auntie Tobi HQ — 🔒 Personal → 🛂 ILR checklist (private to the admin's own login).
 * One tab per person (main applicant, partner, children), steps ticked with a date and a note, key dates with a
 * countdown, and a trips log that checks the 180-days-in-any-12-months rule for each person.
 *
 *   HQIlr.init({ api, toast, esc })   HQIlr.view()
 * Rules and fees change — every step says to check GOV.UK; nothing here is legal advice.
 */
(function () {
  'use strict';
  var X = null, D = null, TAB = 'all', OPEN = {}, saveT = null;
  var RULE_DAY = '2027-01-26';   // HC 791: applications made on or before this date are decided under the current rules
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function daysTo(d) { return Math.round((Date.parse(d + 'T12:00:00Z') - Date.parse(today() + 'T12:00:00Z')) / 864e5); }
  function nice(d) { if (!d) return ''; var t = new Date(d.length === 7 ? d + '-01T12:00:00Z' : d + 'T12:00:00Z'); return t.toLocaleDateString('en-GB', d.length === 7 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }); }
  var adult = function (p) { return p.role !== 'child' || p.over18; };
  // the steps — [key, section, text, who it's for, extra help]
  var STEPS = [
    ['e5', '1 · Am I eligible?', 'Work out the date I reach 5 years’ continuous residence (from my first visa start / arrival date)', null, 'Put the month in “5 years done” at the top of this tab.'],
    ['eabs', '1 · Am I eligible?', 'Check time outside the UK: no more than 180 days in any 12 months (log trips at the bottom)', null, 'The trips log works this out for each person.'],
    ['erule', '1 · Am I eligible?', 'Confirm whether we can apply on or before 26 January 2027 (current rules) or what the new rules mean for us', function (p) { return p.role === 'main'; }, 'HC 791: from 27 Jan 2027 most Skilled Worker settlement becomes 10 years. Speak to an OISC-registered adviser or immigration solicitor.'],
    ['esal', '1 · Am I eligible?', 'Salary still meets the settlement threshold, and my employer still needs me', function (p) { return p.role === 'main'; }, 'Ask HR for a letter confirming job, salary, start date and that they still need you.'],
    ['egood', '1 · Am I eligible?', 'No immigration breaches, unpaid NHS debts or criminal records to explain', null, ''],
    ['tbook', '2 · Life in the UK test', 'Book the Life in the UK test (£50 — book at least 3 days ahead)', adult, 'Book at gov.uk/life-in-the-uk-test. Use the same ID you’ll use on the day.'],
    ['tpass', '2 · Life in the UK test', 'Pass the test — keep the unique reference number', adult, 'Practise in the Auntie Tobi app (Life in the UK practice).'],
    ['eng', '3 · English', 'English requirement met (B1 speaking & listening — test, UK-recognised degree taught in English, or exempt) — keep the certificate', adult, 'Check the current level on GOV.UK before booking a test.'],
    ['dpass', '4 · Documents', 'Current passport + old passports used in the last 5 years', null, ''],
    ['devisa', '4 · Documents', 'UKVI account / eVisa working — share code saved; BRP if you still have one', null, ''],
    ['dvisa', '4 · Documents', 'All previous visa grant letters (and Certificate of Sponsorship numbers)', null, ''],
    ['dpay', '4 · Documents', 'Recent payslips, P60s and the employer letter', function (p) { return p.role === 'main'; }, ''],
    ['dmar', '4 · Documents', 'Marriage certificate + proof we live together (letters at the same address, spread over the last 2 years)', function (p) { return p.role === 'partner'; }, 'Council tax, bank statements, utility bills, GP letters — from different senders.'],
    ['dbirth', '4 · Documents', 'Full birth certificate showing both parents', function (p) { return p.role === 'child'; }, ''],
    ['dschool', '4 · Documents', 'School letter(s) showing the child lives with us in the UK', function (p) { return p.role === 'child' && !p.over18; }, ''],
    ['d18', '4 · Documents', '18 or over: proof they still live with us and rely on us (not living independently)', function (p) { return p.role === 'child' && p.over18; }, 'Extra rules apply once a child turns 18 — check GOV.UK.'],
    ['daddr', '4 · Documents', 'Proof of address (tenancy / mortgage, council tax)', function (p) { return p.role !== 'child'; }, ''],
    ['ftotal', '5 · Fees & form', 'Fee paid (£3,226 each from 8 April 2026 — check GOV.UK for the current fee)', null, 'Priority (+£500) or super priority (+£1,000) is optional.'],
    ['fform', '5 · Fees & form', 'Online settlement application filled in and submitted (family members added)', null, ''],
    ['fbio', '5 · Fees & form', 'Identity check done (UKVCAS appointment or the ID Check app) and documents uploaded', null, ''],
    ['adec', '6 · After you apply', 'Decision received', null, 'Don’t travel abroad while waiting unless you’ve checked it’s safe to.'],
    ['aevisa', '6 · After you apply', 'eVisa shows settled status — update share codes with employer / landlord', null, ''],
    ['acit', '6 · After you apply', 'Diary date: earliest British citizenship application (usually 12 months after ILR)', function (p) { return p.role !== 'child'; }, '']
  ];
  function stepsFor(p) { return STEPS.filter(function (s) { return !s[3] || s[3](p); }); }
  function prog(p) { var l = stepsFor(p), n = l.filter(function (s) { return p.done[s[0]]; }).length; return { n: n, of: l.length, pct: l.length ? Math.round(n * 100 / l.length) : 0 }; }
  // 180 days in any 12 months: whole days away for each trip, worst rolling 12-month window
  function absence(pid) {
    var ts = D.trips.filter(function (t) { return t.who.indexOf(pid) >= 0; }).map(function (t) { return { a: Date.parse(t.out + 'T12:00:00Z') / 864e5, b: Date.parse(t.back + 'T12:00:00Z') / 864e5 }; });
    var worst = 0, ends = ts.map(function (t) { return t.b; });
    ends.forEach(function (end) { var start = end - 365, sum = 0; ts.forEach(function (t) { var a = Math.max(t.a + 1, start), b = Math.min(t.b - 1, end); if (b >= a) sum += b - a + 1; }); worst = Math.max(worst, sum); });
    var all = ts.reduce(function (n, t) { return n + Math.max(0, t.b - t.a - 1); }, 0);
    return { worst: worst, all: all };
  }
  function bar(p) { return '<div style="height:8px;border-radius:999px;background:#F1EFEA;overflow:hidden"><i style="display:block;height:100%;width:' + p + '%;background:#057A44"></i></div>'; }
  function css() {
    return '<style>.ilw{max-width:880px}.ilh{background:#0F1E36;color:#fff;border-radius:18px;padding:16px 18px;margin-bottom:12px}.ilh h2{margin:0;color:#FFB81C;font-size:21px}.ilh .m{opacity:.85;font-size:13.5px;margin-top:4px}' +
      '.ilk{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;margin:10px 0}.ilk>div{background:rgba(255,255,255,.08);border-radius:12px;padding:10px 12px;font-size:13px}.ilk b{display:block;font-size:18px;color:#fff}' +
      '.ilt{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.ilsec{font-weight:800;font-size:14.5px;margin:16px 0 6px}.ili{display:flex;gap:10px;align-items:flex-start;padding:9px 12px;border:1px solid var(--line,#EEE9DD);border-radius:12px;background:#fff;margin-bottom:6px}' +
      '.ili.ok{background:#F2F8F4;border-color:#CFE6D8}.ili .bx{width:24px;height:24px;flex:none;margin:1px 0 0;accent-color:#057A44}.ili .tx{flex:1;min-width:0;font-size:14px;line-height:1.4}.ili .tx small{display:block;color:#6B7280;font-size:12.5px;margin-top:2px}' +
      '.ili .meta{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.ili .meta input{font-size:12.5px;padding:4px 6px;width:auto}.ilwarn{border-radius:12px;padding:10px 12px;font-size:13.5px;margin:8px 0}.ilp{border:1px solid var(--line,#EEE9DD);border-radius:14px;background:#fff;padding:12px 14px;margin-bottom:8px}</style>';
  }
  function save() {
    clearTimeout(saveT); saveT = setTimeout(function () { X.api('ilr-save', { data: D }).then(function (r) { D = r; }).catch(function (e) { X.toast(e.message || 'Couldn’t save — try again'); }); }, 500);
  }
  async function view() {
    $('#ttl').textContent = '🛂 ILR checklist'; $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="empty">Loading your checklist…</div>';
    try { D = await X.api('ilr-get', {}); } catch (e) { $('#view').innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; return; }
    draw();
  }
  function head() {
    var left = daysTo(RULE_DAY), fam = D.people.map(prog), n = fam.reduce(function (a, p) { return a + p.n; }, 0), of = fam.reduce(function (a, p) { return a + p.of; }, 0);
    var five = D.people.map(function (p) { return p.fiveYrs; }).filter(Boolean).sort()[0] || '', ends = D.people.map(function (p) { return p.visaEnd; }).filter(Boolean).sort()[0] || '';
    return '<div class="ilh"><h2>🛂 ILR — Indefinite Leave to Remain</h2><div class="m">The family’s settlement checklist · only you can see this</div>' +
      '<div class="ilk"><div>Family progress<b>' + n + ' / ' + of + ' steps</b>' + bar(of ? Math.round(n * 100 / of) : 0) + '</div>' +
      (left >= 0 ? '<div style="background:rgba(255,184,28,.18)">Apply under today’s rules by<b>26 Jan 2027</b>' + (left === 0 ? 'Today' : left + ' day' + (left === 1 ? '' : 's') + ' left') + '</div>' : '') +
      '<div>5 years done (earliest)<b>' + (five ? nice(five) : '—') + '</b>' + (five ? '' : 'Add it on each person’s tab') + '</div>' +
      '<div>Visa ends (earliest)<b>' + (ends ? nice(ends) : '—') + '</b>' + (ends ? daysTo(ends) + ' days' : 'Add it on each person’s tab') + '</div></div>' +
      '<div class="m">⚠️ Rules and fees change. From <b>27 January 2027</b> most Skilled Worker settlement moves to 10 years (HC 791); applications made on or before 26 January 2027 are decided under the current rules. Check GOV.UK and speak to an OISC-registered adviser before you apply.</div></div>';
  }
  function tabs() {
    return '<div class="ilt"><button class="chip" data-tab="all" aria-pressed="' + (TAB === 'all') + '">👨‍👩‍👧‍👦 Family</button>' + D.people.map(function (p) { var g = prog(p); return '<button class="chip" data-tab="' + p.id + '" aria-pressed="' + (TAB === p.id) + '">' + esc(p.name) + ' · ' + g.pct + '%</button>'; }).join('') +
      '<button class="chip" data-tab="trips" aria-pressed="' + (TAB === 'trips') + '">✈️ Trips</button></div>';
  }
  function family() {
    return D.people.map(function (p) { var g = prog(p), ab = absence(p.id), nxt = stepsFor(p).filter(function (s) { return !p.done[s[0]]; })[0];
      return '<div class="ilp"><div class="row" style="justify-content:space-between;align-items:center;gap:8px"><b style="font-size:15.5px">' + esc(p.name) + ' <span class="muted" style="font-weight:500;font-size:13px">· ' + ({ main: 'main applicant', partner: 'partner', child: p.over18 ? 'child (18+)' : 'child' })[p.role] + '</span></b><button class="btn ghost sm" data-tab="' + p.id + '">Open →</button></div>' +
        '<div style="margin:8px 0 6px">' + bar(g.pct) + '</div><div class="muted" style="font-size:13px">' + g.n + ' of ' + g.of + ' steps' + (p.fiveYrs ? ' · 5 years: ' + nice(p.fiveYrs) : '') + (p.visaEnd ? ' · visa ends ' + nice(p.visaEnd) : '') + ' · worst 12 months away: <b style="color:' + (ab.worst > 180 ? '#B3261E' : '#057A44') + '">' + ab.worst + ' days</b></div>' +
        (nxt ? '<div style="font-size:13.5px;margin-top:6px">Next: ' + esc(nxt[2]) + '</div>' : '<div style="font-size:13.5px;margin-top:6px">✅ All steps done</div>') + '</div>'; }).join('') +
      '<div class="ilp"><label>Our visa route / notes for the family</label><input id="ilRoute" value="' + esc(D.route) + '" placeholder="e.g. Seun — Skilled Worker (Health & Care), family as dependants"><textarea id="ilNotes" rows="4" style="margin-top:6px" placeholder="Adviser details, reference numbers, questions to ask…">' + esc(D.notes) + '</textarea></div>';
  }
  function person(p) {
    var secs = [], ab = absence(p.id);
    stepsFor(p).forEach(function (s) { if (secs.indexOf(s[1]) < 0) secs.push(s[1]); });
    return '<div class="ilp"><div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">' +
      '<div><label>Name</label><input data-pf="name" value="' + esc(p.name) + '" style="width:140px"></div>' +
      '<div><label>Role</label><select data-pf="role" style="width:auto"><option value="main"' + (p.role === 'main' ? ' selected' : '') + '>Main applicant</option><option value="partner"' + (p.role === 'partner' ? ' selected' : '') + '>Partner</option><option value="child"' + (p.role === 'child' ? ' selected' : '') + '>Child</option></select></div>' +
      (p.role === 'child' ? '<label class="chk" style="margin:0 0 8px"><input type="checkbox" data-pf="over18"' + (p.over18 ? ' checked' : '') + '> 18 or over when we apply</label>' : '') +
      '<div><label>5 years done (month)</label><input type="month" data-pf="fiveYrs" value="' + esc(p.fiveYrs) + '" style="width:auto"></div>' +
      '<div><label>Current visa ends</label><input type="date" data-pf="visaEnd" value="' + esc(p.visaEnd) + '" style="width:auto"></div></div>' +
      (ab.worst > 180 ? '<div class="ilwarn" style="background:#FCE8E6;color:#8A1C14">⚠️ ' + esc(p.name) + ' has ' + ab.worst + ' days outside the UK in one 12-month period — over 180. Get advice before applying.</div>' : '') + '</div>' +
      secs.map(function (sec) { return '<div class="ilsec">' + esc(sec) + '</div>' + stepsFor(p).filter(function (s) { return s[1] === sec; }).map(function (s) { var d = p.done[s[0]], o = OPEN[p.id + s[0]];
        return '<div class="ili' + (d ? ' ok' : '') + '"><input type="checkbox" class="bx" data-step="' + s[0] + '"' + (d ? ' checked' : '') + ' aria-label="Done"><div class="tx">' + esc(s[2]) + (s[4] ? '<small>' + esc(s[4]) + '</small>' : '') +
          (d ? '<div class="meta"><input type="date" data-sd="' + s[0] + '" value="' + esc(d.date) + '" title="Date done"><input data-sn="' + s[0] + '" value="' + esc(d.note) + '" placeholder="Note (reference number, where it’s kept…)" style="flex:1;min-width:160px"></div>' : '') + '</div></div>'; }).join(''); }).join('');
  }
  function trips() {
    var t = D.trips.slice().sort(function (a, b) { return b.out.localeCompare(a.out); });
    return '<div class="ilp"><b>✈️ Time outside the UK</b><div class="muted" style="font-size:13px;margin:4px 0 8px">Log every trip abroad in the last 5 years. Only whole days away count (the days you leave and come back don’t). HQ checks the worst 12 months for each person.</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end"><div><label>Left the UK</label><input type="date" id="trOut" style="width:auto"></div><div><label>Came back</label><input type="date" id="trBack" style="width:auto"></div><div style="flex:1;min-width:140px"><label>Where / why</label><input id="trWhere" placeholder="Lagos — family visit"></div></div>' +
      '<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px">' + D.people.map(function (p) { return '<label class="chk" style="margin:0"><input type="checkbox" data-trw="' + p.id + '" checked> ' + esc(p.name) + '</label>'; }).join('') + '<button class="btn primary sm" id="trAdd">＋ Add trip</button></div></div>' +
      '<div class="ilp">' + D.people.map(function (p) { var ab = absence(p.id); return '<div style="font-size:13.5px;padding:3px 0">' + esc(p.name) + ': worst 12 months <b style="color:' + (ab.worst > 180 ? '#B3261E' : '#057A44') + '">' + ab.worst + ' days</b> · all trips ' + ab.all + ' days</div>'; }).join('') + '</div>' +
      (t.length ? t.map(function (x) { var dd = Math.max(0, Math.round((Date.parse(x.back) - Date.parse(x.out)) / 864e5) - 1); return '<div class="ili"><div class="tx"><b>' + nice(x.out) + ' → ' + nice(x.back) + '</b> · ' + dd + ' day' + (dd === 1 ? '' : 's') + (x.where ? ' · ' + esc(x.where) : '') + '<small>' + D.people.filter(function (p) { return x.who.indexOf(p.id) >= 0; }).map(function (p) { return esc(p.name); }).join(', ') + '</small></div><button class="btn link" data-trdel="' + x.id + '">🗑</button></div>'; }).join('') : '<div class="muted" style="font-size:13.5px">No trips logged yet.</div>');
  }
  function draw() {
    var p = D.people.filter(function (x) { return x.id === TAB; })[0];
    if (TAB !== 'all' && TAB !== 'trips' && !p) TAB = 'all';
    $('#view').innerHTML = '<div class="wrap ilw">' + css() + head() + tabs() + (TAB === 'trips' ? trips() : p ? person(p) : family()) + '</div>';
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { TAB = b.dataset.tab; draw(); window.scrollTo(0, 0); }; });
    if ($('#ilRoute')) { $('#ilRoute').oninput = function () { D.route = this.value; save(); }; $('#ilNotes').oninput = function () { D.notes = this.value; save(); }; }
    if (p) {
      $$('[data-pf]').forEach(function (i) { i.onchange = function () { var k = i.dataset.pf; p[k] = i.type === 'checkbox' ? i.checked : i.value; save(); draw(); }; });
      $$('[data-step]').forEach(function (c) { c.onchange = function () { var k = c.dataset.step; if (c.checked) p.done[k] = { at: new Date().toISOString(), date: today(), note: '' }; else delete p.done[k]; save(); draw(); }; });
      $$('[data-sd]').forEach(function (i) { i.onchange = function () { p.done[i.dataset.sd].date = i.value; save(); }; });
      $$('[data-sn]').forEach(function (i) { i.oninput = function () { p.done[i.dataset.sn].note = i.value; save(); }; });
    }
    if ($('#trAdd')) $('#trAdd').onclick = function () {
      var o = $('#trOut').value, b = $('#trBack').value, who = $$('[data-trw]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.trw; });
      if (!o || !b) return X.toast('Add both dates'); if (b < o) return X.toast('“Came back” is before “Left”'); if (!who.length) return X.toast('Tick who travelled');
      D.trips.push({ id: 't' + Math.random().toString(16).slice(2, 10).padEnd(8, '0'), out: o, back: b, where: $('#trWhere').value, who: who }); save(); draw(); X.toast('Trip added');
    };
    $$('[data-trdel]').forEach(function (b) { b.onclick = function () { if (!confirm('Delete this trip?')) return; D.trips = D.trips.filter(function (t) { return t.id !== b.dataset.trdel; }); save(); draw(); }; });
  }
  window.HQIlr = { init: function (x) { X = x; }, view: view, _absence: function (d, id) { D = d; return absence(id); } };
})();
