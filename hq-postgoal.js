/*
 * Auntie Tobi HQ — 🎯 Daily posting goal on Today, set up for the 📈 visitor plan (1,000 website visits a day):
 * 2 ✍️ blog guides · 1 🏪 directory listing or business blog · 1 🎉 event · 📰 news optional · 1 📸 Instagram · 1 💬 WhatsApp Channel message.
 * Sundays: 🔁 refresh 2 older posts instead of new blogs. Shows today's blog topic, the visitor stage + last 7 days' visits (Google Analytics),
 * directory listings this week, a 14-day strip (red = a day that missed the goal), your streak, and quick links to post what's missing.
 *   HQPostGoal.init({ api, toast, esc, go, allowed })   HQPostGoal.into(el)
 */
(function () {
  'use strict';
  var X = null;
  // [kind, emoji, name, HQ page to open, button text]
  var K = [['blog', '✍️', 'Blog guides', 'seo', 'Write'], ['dir', '🏪', 'Directory', 'dir', 'Add'], ['event', '🎉', 'Event', 'subs', 'Post'], ['news', '📰', 'News', 'news', 'Post'],
    ['insta', '📸', 'Instagram', 'board', 'Open Board'], ['wa', '💬', 'WhatsApp Channel', '', ''], ['refresh', '🔁', 'Refresh old posts', 'seo', 'Open SEO Blog']];
  var SHORT = { blog: 'blog', dir: 'directory', event: 'event', news: 'news', insta: 'Instagram', wa: 'WhatsApp', refresh: 'refresh' };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function dname(d, today) { if (d === today) return 'Today'; var x = new Date(d + 'T12:00:00Z'); return x.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }) + ' ' + x.getUTCDate(); }
  function css() {
    return '<style>.pgw{background:#fff;border:1px solid var(--line,#EEE9DD);border-radius:16px;padding:14px 16px;margin:0 0 14px}.pgw.miss{border:2px solid #F04438;background:#FFF8F7}.pgw.ok{border:2px solid #12B76A;background:#F6FEF9}' +
      '.pgh{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.pgh b{font-size:16px}.pgt{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px;margin-top:10px}' +
      '.pgk{border-radius:12px;padding:10px;text-align:center;border:1px solid #E5E7EB;background:#fff}.pgk .n{font-size:24px;font-weight:900}.pgk.ok{background:#ECFDF3;border-color:#ABEFC6;color:#05603A}.pgk.no{background:#FEF3F2;border-color:#FECDCA;color:#B42318}' +
      '.pgk .l{font-size:13px;font-weight:800}.pgk .o{font-size:11.5px;font-weight:700;color:#667085}.pgk button{margin-top:6px;border:0;border-radius:999px;padding:5px 10px;font-weight:800;font-size:12.5px;cursor:pointer;background:#B42318;color:#fff}' +
      '.pgk.ok button{background:#fff;color:#05603A;border:1px solid #ABEFC6}' +
      '.pgplan{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.pgp{border:1px solid #E5E7EB;border-radius:12px;padding:10px 12px;background:#fff;font-size:13px}.pgp b{display:block;font-size:14px;margin-bottom:2px}' +
      '.pgp .big{font-size:20px;font-weight:900}.pgp.good{background:#ECFDF3;border-color:#ABEFC6}.pgp.low{background:#FFFAEB;border-color:#FEDF89}.pgp a{font-weight:700}' +
      '.pgbar{height:8px;border-radius:99px;background:#EEF2F6;overflow:hidden;margin-top:6px}.pgbar i{display:block;height:100%;background:#12B76A;border-radius:99px}' +
      '.pgs{display:grid;grid-template-columns:repeat(14,1fr);gap:4px;margin-top:12px}.pgd{border-radius:8px;padding:5px 2px;text-align:center;font-size:10.5px;font-weight:700;border:1px solid #E5E7EB;background:#fff;cursor:default}' +
      '.pgd.met{background:#ECFDF3;border-color:#ABEFC6}.pgd.miss{background:#FEF3F2;border-color:#F04438}.pgd.today{outline:2px solid #0F1E36;outline-offset:1px}.pgd i{display:block;font-style:normal;font-size:10px;letter-spacing:0}' +
      '@media(max-width:640px){.pgs{grid-template-columns:repeat(7,1fr)}.pgt{grid-template-columns:repeat(2,1fr)}.pgplan{grid-template-columns:1fr}}</style>';
  }
  function card(k, t) {
    var n = t.counts[k[0]], g = t.goals[k[0]], ok = n >= g, kind = k[0];
    if (!g && kind !== 'news') return '';
    var btn = '';
    if (kind === 'wa') btn = '<button data-pgwa="' + (n ? '0' : '1') + '">' + (n ? '↺ Untick' : '✓ I sent it') + '</button>';
    else if (kind === 'insta') { var mine = ((t.items && t.items.insta) || []).filter(function (x) { return x.hand; }).length;
      btn = (!ok ? '<button data-pgig="1">✓ I sent it</button>' : '') + (mine ? '<button data-pgig="0">↺ Untick</button>' : '') + (g && !ok ? '<button data-pggo="' + k[3] + '">' + k[4] + '</button>' : ''); }
    else if (g && !ok) btn = '<button data-pggo="' + k[3] + '">' + k[4] + '</button>';
    return '<div class="pgk ' + (g ? (ok ? 'ok' : 'no') : '') + '"><div class="n">' + n + '<span style="font-size:14px;font-weight:700"> / ' + (g || 'any') + '</span></div><div class="l">' + k[1] + ' ' + k[2] + '</div>' +
      (kind === 'news' && !g ? '<div class="o">optional — only if it matters</div>' : '') + btn + '</div>';
  }
  function html(s) {
    var t = s.days[s.days.length - 1], P = s.plan || {}, st = P.stage || { from: 1, to: 3, lo: 20, hi: 100 };
    var missWords = t.missing.map(function (k) { return SHORT[k] || k; }).join(', ');
    var dw = P.dirWeek, dwg = P.dirWeekGoal || 7;
    return '<div class="pgw ' + (t.met ? 'ok' : 'miss') + '">' + css() +
      '<div class="pgh"><b>' + (t.met ? '✅ Today’s posting goal done' : '⚠️ Still to do today: ' + esc(missWords)) + '</b>' +
      '<span class="muted" style="font-size:13px">' + (s.streak ? '🔥 ' + s.streak + ' day' + (s.streak === 1 ? '' : 's') + ' in a row · ' : '') + s.metDays + ' of the last ' + s.pastDays + ' days hit the goal</span></div>' +
      (P.theme ? '<div style="margin-top:8px;font-size:14px"><b>Today’s blog topic:</b> ' + esc(P.theme) + ' <a href="#" data-pggo2="seo">Open SEO Blog →</a></div>' : '') +
      '<div class="pgt">' + K.map(function (k) { return card(k, t); }).join('') + '</div>' +
      '<div class="pgplan"><div class="pgp" id="pgVisits"><b>📈 Visitor goal — month ' + (P.month || 1) + '</b>Aim for months ' + st.from + '–' + st.to + ': <b style="display:inline">' + st.lo + '–' + st.hi.toLocaleString('en-GB') + ' website visits a day</b><div class="muted" style="margin-top:4px" id="pgVis">Checking Google Analytics…</div></div>' +
      '<div class="pgp ' + (dw == null ? '' : dw >= dwg ? 'good' : 'low') + '"><b>🏪 Directory this week</b><span class="big">' + (dw == null ? '–' : dw) + '</span> / ' + dwg + ' new listings or business blogs (Mon–Sun)<div class="pgbar"><i style="width:' + Math.min(100, Math.round(100 * (dw || 0) / dwg)) + '%"></i></div></div></div>' +
      '<div class="pgs">' + s.days.map(function (d) {
        var g = d.goals || s.goals, shown = K.filter(function (k) { return (g[k[0]] || 0) > 0; });
        var tip = K.map(function (k) { return k[1] + ' ' + d.counts[k[0]]; }).join('  ') + (d.items ? '\n' + K.map(function (k) { return (d.items[k[0]] || []).map(function (x) { return '• ' + x.title; }).join('\n'); }).filter(Boolean).join('\n') : '');
        return '<div class="pgd ' + (d.date === s.today ? 'today ' : '') + (d.met ? 'met' : d.date === s.today ? '' : 'miss') + '" title="' + esc(tip) + '">' + esc(dname(d.date, s.today)) + '<i>' + shown.map(function (k) { return d.counts[k[0]] >= g[k[0]] ? '●' : '○'; }).join('') + '</i></div>'; }).join('') + '</div>' +
      '<div class="muted" style="font-size:12px;margin-top:6px">● done ○ missing. Counts what went live on the website and app that day (UK time), directory listings the day they appear, and Board cards or carousels marked ✅ Posted. Business Spotlight blogs count as directory. Sundays swap new blogs for 🔁 refreshing 2 old posts.' + (X.isAdmin ? ' <a href="#" data-pgset>Change the goal</a>' : '') + '</div></div>';
  }
  function visits(el, s) {
    var box = el.querySelector('#pgVis'), wrap = el.querySelector('#pgVisits'); if (!box) return;
    var st = (s.plan && s.plan.stage) || { lo: 20, hi: 100 };
    if (X.allowed && !X.allowed('ga')) { box.textContent = 'Visits show here for people with access to 📊 analytics.'; return; }
    X.api('ga-report', { range: '7', site: 'website' }).then(function (r) {
      var daily = (r.daily || []).slice(-8, -1), sum = daily.reduce(function (a, d) { return a + (d.users || 0); }, 0), avg = daily.length ? Math.round(sum / daily.length) : Math.round(((r.totals && r.totals.users && r.totals.users[0]) || 0) / 7);
      var good = avg >= st.lo;
      wrap.className = 'pgp ' + (good ? 'good' : 'low');
      box.innerHTML = '<span class="big" style="color:#0F1E36">' + avg.toLocaleString('en-GB') + '</span> visitors a day (average, last 7 days) — ' + (avg >= st.hi ? '🚀 ahead of plan' : good ? '✅ on track' : '⏳ behind — keep the 2 guides a day going and share each one on Instagram and WhatsApp') +
        '<div class="pgbar"><i style="width:' + Math.min(100, Math.round(100 * avg / st.hi)) + '%"></i></div>';
    }).catch(function (e) {
      box.innerHTML = /connect/i.test(String(e && e.message)) ? 'Google Analytics isn’t connected yet. <a href="#" data-pggo2="ga">Connect it in 📊 analytics →</a>' : 'Couldn’t read visits just now. <a href="#" data-pggo2="ga">Open 📊 analytics →</a>';
      Array.prototype.forEach.call(box.querySelectorAll('[data-pggo2]'), function (a) { a.onclick = function (ev) { ev.preventDefault(); X.go(a.dataset.pggo2); }; });
    });
  }
  function into(el) {
    if (!el) return;
    X.api('pg-get', { days: 14 }).then(function (s) {
      el.innerHTML = html(s);
      Array.prototype.forEach.call(el.querySelectorAll('[data-pggo]'), function (b) { b.onclick = function () { X.go(b.dataset.pggo); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-pggo2]'), function (a) { a.onclick = function (e) { e.preventDefault(); X.go(a.dataset.pggo2); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-pgig]'), function (b) { b.onclick = function () { b.disabled = true; X.api('pg-ig', { day: s.today, on: b.dataset.pgig === '1' }).then(function () { X.toast(b.dataset.pgig === '1' ? '📸 Instagram post ticked for today' : 'Unticked'); into(el); }).catch(function (e) { b.disabled = false; X.toast(e.message); }); }; });
      var wa = el.querySelector('[data-pgwa]'); if (wa) wa.onclick = function () { wa.disabled = true; X.api('pg-wa', { day: s.today, on: wa.dataset.pgwa === '1' }).then(function () { X.toast(wa.dataset.pgwa === '1' ? '💬 WhatsApp Channel message ticked' : 'Unticked'); into(el); }).catch(function (e) { wa.disabled = false; X.toast(e.message); }); };
      visits(el, s);
      var set = el.querySelector('[data-pgset]'); if (set) set.onclick = function (e) {
        e.preventDefault(); var g = s.goals, v = prompt('Posts a day — blog guides, directory, event, news (0 = optional), Instagram, WhatsApp, Sunday refreshes (e.g. 2,1,1,0,1,1,2):', [g.blog, g.dir, g.event, g.news, g.insta, g.wa, g.refresh].join(','));
        if (v == null) return; var a = v.split(/[,\s]+/).map(function (x) { return parseInt(x, 10) || 0; });
        X.api('pg-save', { goals: { blog: a[0], dir: a[1], event: a[2], news: a[3], insta: a[4], wa: a[5], refresh: a[6] } }).then(function () { X.toast('🎯 Goal saved'); into(el); }).catch(function (e2) { X.toast(e2.message); });
      };
    }).catch(function () { el.innerHTML = ''; });
  }
  window.HQPostGoal = { init: function (x) { X = x; }, into: into, html: html };
})();
