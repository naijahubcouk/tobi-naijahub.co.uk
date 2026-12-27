/*
 * Auntie Tobi HQ — ✅ My HQ routine (🔒 Personal, private to Seun's own admin login).
 * Morning / midday / evening to-dos that start fresh each day, this week's tasks (fresh each Monday, today's day highlighted),
 * this month's tasks, and what to hand to my assistant. Each task can open its HQ page.
 *   HQRoutine.init({ api, toast, esc })   HQRoutine.view()
 */
(function () {
  'use strict';
  var X = null, R = null, TMR = null;
  // [id, task, detail, HQ page to open]
  var DAY = [
    ['🌅 Morning', 'about 20 minutes', [
      ['m1', 'Personal first', 'Today’s chapter and family prayers in My faith, then the daily habits in My marriage.', 'faith'],
      ['m2', 'Check HQ Today', 'Look at the daily goal: 1 event, 1 news, 1 blog, 1 Instagram post. Anything red is today’s to-do.', 'today'],
      ['m3', 'Approve today’s SEO blog', 'Read it, tweak if needed, approve.', 'seo'],
      ['m4', 'Approve today’s UK news', '', 'news'],
      ['m5', 'Approve events', 'New submissions and the Event Finder’s picks.', 'subs'],
      ['m6', 'Check alerts', 'Refunds, payment problems, Pass Pack sales, anything flagged.', 'today']]],
    ['☀️ Midday', 'about 10 minutes', [
      ['d1', 'Make and schedule today’s Instagram post', 'Pick from Weekly ideas, make it in Carousel Studio (or a finished video), then 📅 Send to Schedule.', 'ideas'],
      ['d2', 'Mark it ✅ Posted', 'So it counts on HQ Today.', 'tcars'],
      ['d3', 'Reply to comments', 'App and website comments.', 'cm'],
      ['d4', 'Instagram comments', 'Work towards 10 meaningful comments with the Comment Assistant.', 'igc']]],
    ['🌙 Evening', 'about 15 minutes', [
      ['e1', 'Approve new businesses', 'Business Finder and Add your business — about 10 a day for 50 a week.', 'find'],
      ['e2', 'Check Club invite replies', '', 'dir'],
      ['e3', 'Member blog posts and DMs', 'Review what’s waiting; note who the marketing pages messaged.', 'mblog'],
      ['e4', 'Before 6pm: all four tiles green?', 'If one is still red, fill it before the 6pm reminder.', 'today']]]];
  // weekday 1 = Monday … 7 = Sunday
  var WEEK = [
    [1, 'w1', 'Fill the Weekly ideas pool and plan the Board', 'ideas'], [1, 'w2', 'Check the Job Hunter’s matches', 'jobs'],
    [3, 'w3', 'Business Club: check member delivery targets', 'club'],
    [5, 'w4', 'Followers tracker, analytics and Pass Pack sales — what worked?', 'fol'],
    [6, 'w5', 'Review and approve the Sunday Update newsletter', 'sun'],
    [7, 'w6', 'Bookkeeping: upload the Zempler statement', 'books'], [7, 'w7', 'My money 2027', 'money'], [7, 'w8', 'Tick the weekly marriage habits', 'marriage']];
  var MONTH = [
    ['n1', 'Write the monthly reflections', 'My 2027 plan, My faith 2027 and My marriage 2027.', 'life'],
    ['n2', 'Check the rolling 12-month turnover', 'Against the £90,000 VAT threshold.', 'books'],
    ['n3', 'Review what’s earning', 'Business Club, Business Studio-Booking, Pass Pack — pick one thing to push next month.', 'goals']];
  var GIVE = ['Making carousels and videos from Weekly ideas, ready for me to approve', 'Business Finder research and directory listings', 'Comment Assistant comments and manual DMs from the marketing pages', 'First drafts of event and news posts'];
  var RULES = ['Approve, don’t create — the automations do the first draft.', 'HQ Today is home — all four tiles green means the content day is done.', 'Personal before work — faith and marriage first.'];
  var WD = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function dayAdd(d, n) { var t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
  function wday(d) { return (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7 + 1; }
  function monday(d) { return dayAdd(d, -(wday(d) - 1)); }
  function keyOf(scope) { var t = R.today; return scope === 'days' ? t : scope === 'weeks' ? monday(t) : t.slice(0, 7); }
  function has(scope, id) { return ((R[scope] || {})[keyOf(scope)] || []).indexOf(id) >= 0; }
  function save() {
    clearTimeout(TMR);
    TMR = setTimeout(function () { X.api('rt-save', { doc: R }).then(function (d) { R = d; var s = $('#rtSaved'); if (s) { s.textContent = '✓ Saved'; setTimeout(function () { if (s) s.textContent = ''; }, 1500); } }).catch(function (e) { X.toast(e.message || 'Couldn’t save'); }); }, 500);
  }
  function css() {
    return '<style>.rtw{max-width:820px}.rth{background:linear-gradient(135deg,#0B3B2E,#127A57);color:#fff;border-radius:18px;padding:16px 20px;margin-bottom:12px}.rth h2{margin:0 0 4px;font-size:22px}.rth p{margin:0;opacity:.92;font-size:14.5px}' +
      '.rtc{background:#fff;border:1px solid var(--line,#EEE9DD);border-radius:14px;padding:14px 15px;margin-bottom:10px}.rtc h3{margin:0;font-size:16px;display:flex;justify-content:space-between;gap:8px;align-items:baseline}.rtc h3 small{font-weight:600;color:#6B7280;font-size:13px}' +
      '.rtbar{height:8px;border-radius:6px;background:#E7F2EC;overflow:hidden;margin:8px 0 6px}.rtbar i{display:block;height:100%;background:#127A57}' +
      '.rti{display:flex;gap:10px;align-items:flex-start;padding:8px 6px;border-radius:10px}.rti:hover{background:#F6FBF8}.rti input{width:20px;height:20px;margin-top:2px;accent-color:#127A57;flex:none}.rti .tx{flex:1;min-width:0}.rti .tx b{font-size:15px;display:block}.rti .tx small{color:#52606D;font-size:13px;line-height:1.45;display:block}.rti.done .tx b{color:#6B7280;text-decoration:line-through}' +
      '.rtgo{background:none;border:1px solid #D7E8DF;border-radius:999px;color:#0B5E43;font-weight:600;font-size:12.5px;font-family:inherit;padding:5px 10px;cursor:pointer;white-space:nowrap;flex:none}.rtgo:hover{background:#EEF7F2}' +
      '.rtday{font-size:12px;font-weight:800;color:#127A57;letter-spacing:.3px;margin:10px 0 0}.rtday.now{color:#0B3B2E}.rtday.now:after{content:" · TODAY";color:#B7791F}.rtc ul{margin:6px 0 0;padding-left:20px;line-height:1.65;font-size:14.5px}.rtall{background:#ECFDF3;border-color:#B7E4C7}</style>';
  }
  function item(scope, it, sub) {
    var on = has(scope, it[0]);
    return '<label class="rti' + (on ? ' done' : '') + '"><input type="checkbox" data-rt="' + scope + ':' + it[0] + '"' + (on ? ' checked' : '') + '><span class="tx"><b>' + esc(it[1]) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' +
      (it[3] ? '<button type="button" class="rtgo" data-rtgo="' + it[3] + '">Open →</button>' : '') + '</label>';
  }
  function bar(n, of) { return '<div class="rtbar"><i style="width:' + Math.round(n / Math.max(1, of) * 100) + '%"></i></div>'; }
  function paint() {
    var t = R.today, wdn = wday(t), allDay = [].concat.apply([], DAY.map(function (b) { return b[2]; })), dn = allDay.filter(function (i) { return has('days', i[0]); }).length;
    var wn = WEEK.filter(function (w) { return has('weeks', w[1]); }).length, mn = MONTH.filter(function (m) { return has('months', m[0]); }).length;
    var html = css() + '<div class="wrap rtw"><div class="rth"><h2>✅ My HQ routine</h2><p>' + esc(WD[wdn - 1]) + ' ' + esc(new Date(t + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })) + ' · about 45–60 minutes a day in three short blocks. Daily ticks start fresh each morning, weekly ones each Monday.</p></div>' +
      '<div class="muted" style="font-size:12.5px;margin:-4px 0 10px">🔒 Only you can see this page. <span id="rtSaved" style="color:#057A44;font-weight:700"></span></div>' +
      '<div class="rtc' + (dn === allDay.length ? ' rtall' : '') + '"><h3>Today<small>' + dn + ' of ' + allDay.length + (dn === allDay.length ? ' · 🎉 all done' : '') + '</small></h3>' + bar(dn, allDay.length) +
      DAY.map(function (b) { var n = b[2].filter(function (i) { return has('days', i[0]); }).length; return '<div class="rtday">' + esc(b[0].toUpperCase()) + ' · ' + esc(b[1]) + ' · ' + n + '/' + b[2].length + '</div>' + b[2].map(function (i) { return item('days', i, i[2]); }).join(''); }).join('') + '</div>' +
      '<div class="rtc"><h3>This week<small>' + wn + ' of ' + WEEK.length + '</small></h3>' + bar(wn, WEEK.length) +
      [1, 3, 5, 6, 7].map(function (d) { return '<div class="rtday' + (d === wdn ? ' now' : '') + '">' + WD[d - 1].toUpperCase() + '</div>' + WEEK.filter(function (w) { return w[0] === d; }).map(function (w) { return item('weeks', [w[1], w[2], '', w[3]]); }).join(''); }).join('') + '</div>' +
      '<div class="rtc"><h3>This month<small>' + mn + ' of ' + MONTH.length + ' · best on the first Sunday</small></h3>' + bar(mn, MONTH.length) + MONTH.map(function (m) { return item('months', m, m[2]); }).join('') + '</div>' +
      '<div class="rtc"><h3>Give to my assistant</h3><ul>' + GIVE.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul><div class="muted" style="font-size:13px;margin-top:6px">Then I spend my time approving and posting, not making everything.</div></div>' +
      '<div class="rtc"><h3>Three rules</h3><ul>' + RULES.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div></div>';
    var v = $('#view'); v.innerHTML = html;
    $$('[data-rt]', v).forEach(function (c) {
      c.onchange = function () {
        var p = c.dataset.rt.split(':'), scope = p[0], k = keyOf(scope); R[scope] = R[scope] || {};
        var l = (R[scope][k] || []).filter(function (x) { return x !== p[1]; }); if (c.checked) l.push(p[1]); R[scope][k] = l;
        save(); paint();
        if (scope === 'days' && c.checked && allDay.every(function (i) { return has('days', i[0]); })) X.toast('🎉 Today’s HQ routine is done — well done!');
      };
    });
    $$('[data-rtgo]', v).forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var n = document.querySelector('.side-nav [data-nav="' + b.dataset.rtgo + '"]'); if (n) n.click(); else location.hash = '#' + b.dataset.rtgo; };
    });
  }
  function view() {
    document.getElementById('ttl').textContent = '✅ My HQ routine';
    document.getElementById('topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap"><div class="card"><p class="muted">Loading…</p></div></div>';
    X.api('rt-get', {}).then(function (d) { R = d; paint(); }).catch(function (e) { $('#view').innerHTML = '<div class="wrap"><div class="card err">' + esc(e.message) + '</div></div>'; });
  }
  window.HQRoutine = { init: function (x) { X = x; }, view: view };
})();
