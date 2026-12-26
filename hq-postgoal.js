/*
 * Auntie Tobi HQ — 🎯 Daily posting goal on Today: at least 1 🎉 event, 1 📰 news and 1 ✍️ blog live every day.
 * Today's score, a 14-day strip (red = a day that missed the goal), your streak, and quick links to post what's missing.
 *   HQPostGoal.init({ api, toast, esc, go })   HQPostGoal.into(el)
 */
(function () {
  'use strict';
  var X = null;
  var K = [['event', '🎉', 'Event', 'subs'], ['news', '📰', 'News', 'news'], ['blog', '✍️', 'Blog', 'seo'], ['insta', '📸', 'Instagram', 'board']];
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function dname(d, today) { if (d === today) return 'Today'; var x = new Date(d + 'T12:00:00Z'); return x.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }) + ' ' + x.getUTCDate(); }
  function css() {
    return '<style>.pgw{background:#fff;border:1px solid var(--line,#EEE9DD);border-radius:16px;padding:14px 16px;margin:0 0 14px}.pgw.miss{border:2px solid #F04438;background:#FFF8F7}.pgw.ok{border:2px solid #12B76A;background:#F6FEF9}' +
      '.pgh{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}.pgh b{font-size:16px}.pgt{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}' +
      '.pgk{border-radius:12px;padding:10px;text-align:center;border:1px solid #E5E7EB;background:#fff}.pgk .n{font-size:24px;font-weight:900}.pgk.ok{background:#ECFDF3;border-color:#ABEFC6;color:#05603A}.pgk.no{background:#FEF3F2;border-color:#FECDCA;color:#B42318}' +
      '.pgk .l{font-size:13px;font-weight:800}.pgk button{margin-top:6px;border:0;border-radius:999px;padding:5px 10px;font-weight:800;font-size:12.5px;cursor:pointer;background:#B42318;color:#fff}' +
      '.pgs{display:grid;grid-template-columns:repeat(14,1fr);gap:4px;margin-top:12px}.pgd{border-radius:8px;padding:5px 2px;text-align:center;font-size:10.5px;font-weight:700;border:1px solid #E5E7EB;background:#fff;cursor:default}' +
      '.pgd.met{background:#ECFDF3;border-color:#ABEFC6}.pgd.miss{background:#FEF3F2;border-color:#F04438}.pgd.today{outline:2px solid #0F1E36;outline-offset:1px}.pgd i{display:block;font-style:normal;font-size:11px;letter-spacing:1px}' +
      '@media(max-width:640px){.pgs{grid-template-columns:repeat(7,1fr)}.pgt{grid-template-columns:repeat(2,1fr)}}</style>';
  }
  function html(s) {
    var t = s.days[s.days.length - 1], G = s.goals;
    var box = '<div class="pgw ' + (t.met ? 'ok' : 'miss') + '">' + css() +
      '<div class="pgh"><b>' + (t.met ? '✅ Today’s posting goal done' : '⚠️ Not posted yet today: ' + esc(t.missing.map(function (k) { return K.filter(function (x) { return x[0] === k; })[0][2].toLowerCase(); }).join(', '))) + '</b>' +
      '<span class="muted" style="font-size:13px">' + (s.streak ? '🔥 ' + s.streak + ' day' + (s.streak === 1 ? '' : 's') + ' in a row · ' : '') + s.metDays + ' of the last ' + s.pastDays + ' days hit the goal</span></div>' +
      '<div class="pgt">' + K.map(function (k) { var n = t.counts[k[0]], g = G[k[0]], ok = n >= g; return '<div class="pgk ' + (g ? (ok ? 'ok' : 'no') : '') + '"><div class="n">' + n + '<span style="font-size:14px;font-weight:700"> / ' + g + '</span></div><div class="l">' + k[1] + ' ' + k[2] + '</div>' + (g && !ok ? '<button data-pggo="' + k[3] + '">' + (k[0] === 'insta' ? 'Open Board' : 'Post ' + k[2].toLowerCase()) + ' →</button>' : '') + '</div>'; }).join('') + '</div>' +
      '<div class="pgs">' + s.days.map(function (d) { var tip = K.map(function (k) { return k[1] + ' ' + d.counts[k[0]]; }).join('  ') + (d.items ? '\n' + ['event', 'news', 'blog', 'insta'].map(function (k) { return (d.items[k] || []).map(function (x) { return '• ' + x.title; }).join('\n'); }).filter(Boolean).join('\n') : '');
        return '<div class="pgd ' + (d.date === s.today ? 'today ' : '') + (d.met ? 'met' : d.date === s.today ? '' : 'miss') + '" title="' + esc(tip) + '">' + esc(dname(d.date, s.today)) + '<i>' + K.map(function (k) { return d.counts[k[0]] >= (G[k[0]] || 0) ? '●' : '○'; }).join('') + '</i></div>'; }).join('') + '</div>' +
      '<div class="muted" style="font-size:12px;margin-top:6px">● done ○ missing — order: event · news · blog · Instagram. Counts what went live on the app + website that day (UK time), and Board cards marked ✅ Posted for Instagram.' + (X.isAdmin ? ' <a href="#" data-pgset>Change the goal</a>' : '') + '</div></div>';
    return box;
  }
  function into(el) {
    if (!el) return;
    X.api('pg-get', { days: 14 }).then(function (s) {
      el.innerHTML = html(s);
      Array.prototype.forEach.call(el.querySelectorAll('[data-pggo]'), function (b) { b.onclick = function () { X.go(b.dataset.pggo); }; });
      var set = el.querySelector('[data-pgset]'); if (set) set.onclick = function (e) {
        e.preventDefault(); var g = s.goals, v = prompt('Posts a day — event, news, blog, Instagram (e.g. 1,1,1,1):', [g.event, g.news, g.blog, g.insta].join(','));
        if (v == null) return; var a = v.split(/[,\s]+/).map(function (x) { return parseInt(x, 10) || 0; });
        X.api('pg-save', { goals: { event: a[0], news: a[1], blog: a[2], insta: a[3] } }).then(function () { X.toast('🎯 Goal saved'); into(el); }).catch(function (e2) { X.toast(e2.message); });
      };
    }).catch(function () { el.innerHTML = ''; });
  }
  window.HQPostGoal = { init: function (x) { X = x; }, into: into, html: html };
})();
