// 🎬 /ytnollywood-movies — tabs, filters and "What should I watch tonight?" (data is in the page; links open YouTube)
(function () {
  'use strict';
  var el = document.getElementById('nd'); if (!el) return;
  var D = {}; try { D = JSON.parse(el.textContent); } catch (e) { return; }
  var F = D.films || [], BY = {}; F.forEach(function (f) { BY[f.id] = f; });
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var TAB = 'trending', SHOW = 24;
  var MOOD = { laugh: ['Comedy'], love: ['Romance'], cry: ['Drama', 'Family'], suspense: ['Thriller', 'Crime'], faith: ['Faith'], epic: ['Epic', 'Action'] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { v = v || 0; return v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v); }
  function len(s) { var h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? h + 'h ' + (m < 10 ? '0' : '') + m + 'm' : m + 'm'; }
  function ago(d) { var x = Math.round((Date.now() - Date.parse(d + 'T12:00:00Z')) / 864e5); return x <= 0 ? 'today' : x === 1 ? 'yesterday' : x < 30 ? x + ' days ago' : new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); }
  function fitsTime(f, t) { return !t || t === 'any' || (t === 'short' ? f.s < 5400 : t === 'mid' ? f.s >= 5400 && f.s <= 9000 : f.s > 9000); }
  function card(f, rank) {
    return '<a class="nm" href="https://www.youtube.com/watch?v=' + encodeURIComponent(f.id) + '" target="_blank" rel="noopener"><span class="nmi"><img src="' + esc(f.img) + '" alt="" loading="lazy"><i>' + esc(len(f.s)) + '</i>' + (rank ? '<i class="rk">#' + rank + '</i>' : '') + '</span>' +
      '<span class="nmb"><b>' + esc(f.t) + '</b><small>' + esc(f.c) + ' · ' + esc(ago(f.at)) + '</small><span class="nms">👁 ' + n(f.v) + ' views' + (f.l != null ? ' · 👍 ' + n(f.l) : '') + '</span>' +
      ((f.g && f.g.length) || f.lang ? '<span class="nmt">' + (f.g || []).map(function (g) { return '<em>' + esc(g) + '</em>'; }).join('') + (f.lang ? '<em>' + esc(f.lang) + '</em>' : '') + '</span>' : '') +
      (f.a && f.a.length ? '<small>⭐ ' + esc(f.a.join(', ')) + '</small>' : '') + '<span class="nmw">▶ Watch on YouTube</span></span></a>';
  }
  function list() {
    var q = ($('#fq').value || '').trim().toLowerCase(), g = $('#fg').value, la = $('#fla').value, t = $('#ft').value;
    var base = TAB === 'all' ? F.slice().sort(function (a, b) { return b.v - a.v; }) : (D.lists[TAB] || []).map(function (id) { return BY[id]; }).filter(Boolean);
    if (q || g || la || t) { base = (TAB === 'all' ? base : F.slice().sort(TAB === 'fresh' ? function (a, b) { return String(b.at).localeCompare(String(a.at)); } : TAB === 'loved' ? function (a, b) { return (b.l || 0) - (a.l || 0); } : function (a, b) { return b.v - a.v; })).filter(function (f) {
      return (!q || (f.t + ' ' + f.c + ' ' + (f.a || []).join(' ')).toLowerCase().indexOf(q) >= 0) && (!g || (f.g || []).indexOf(g) >= 0) && (!la || f.lang === la) && fitsTime(f, t);
    }); }
    return base;
  }
  function draw() {
    var l = list(), grid = $('#grid'), e = $('#empty');
    if (e) e.remove();
    grid.innerHTML = l.slice(0, SHOW).map(function (f, i) { return card(f, TAB === 'trending' || TAB === 'top' ? i + 1 : 0); }).join('') || '<div class="empty" style="grid-column:1/-1">No films match — try another filter.</div>';
    var m = $('#more'); if (m) m.remove();
    if (l.length > SHOW) { var b = document.createElement('button'); b.className = 'more'; b.id = 'more'; b.textContent = 'Show more films'; b.onclick = function () { SHOW += 24; draw(); }; grid.insertAdjacentElement('afterend', b); }
  }
  $$('#tabs button').forEach(function (b) { b.onclick = function () { TAB = b.dataset.t; SHOW = 24; $$('#tabs button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw(); }; });
  ['#fq', '#fg', '#fla', '#ft'].forEach(function (s) { var x = $(s); x[s === '#fq' ? 'oninput' : 'onchange'] = function () { SHOW = 24; draw(); }; });
  // 🎯 the picker
  var P = { mood: 'any', lang: 'any', time: 'any' };
  $$('#pk .ch').forEach(function (row) { $$('button', row).forEach(function (b) { b.onclick = function () { P[row.dataset.k] = b.dataset.v; $$('button', row).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; }); });
  $('#pkGo').onclick = function () {
    var want = MOOD[P.mood];
    var pool = F.filter(function (f) { return (!want || (f.g || []).some(function (g) { return want.indexOf(g) >= 0; })) && (P.lang === 'any' || f.lang === P.lang) && fitsTime(f, P.time); }).sort(function (a, b) { return b.v - a.v; }).slice(0, 18);
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), k = pool[i]; pool[i] = pool[j]; pool[j] = k; }
    var out = $('#pkOut');
    out.innerHTML = pool.length ? '<div class="q" style="font-size:13px;font-weight:800;color:#5B6474;margin:16px 0 8px">🍿 Tonight’s picks — tap again for different ones</div><div class="grid picks">' + pool.slice(0, 3).map(function (f) { return card(f); }).join('') + '</div>'
      : '<p style="margin:14px 0 0;color:#5B6474">No films match all of those yet — try “Any” for language or time.</p>';
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  if (F.length) draw();
})();
