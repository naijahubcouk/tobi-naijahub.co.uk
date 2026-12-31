// 🎬 /ytnollywood-movies — tabs, filters, "What should I watch tonight?", 🔖 Watch later and ⭐ Auntie Tobi ratings (links open YouTube)
(function () {
  'use strict';
  var el = document.getElementById('nd'); if (!el) return;
  var D = {}; try { D = JSON.parse(el.textContent); } catch (e) { return; }
  var F = D.films || [], BY = {}; F.forEach(function (f) { BY[f.id] = f; });
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var TAB = 'trending', SHOW = 24, PER = 'month', PKEY = { week: 'week', month: 'trending', year: 'year' };
  var MOOD = { laugh: ['Comedy'], love: ['Romance'], cry: ['Drama', 'Family'], suspense: ['Thriller', 'Crime'], faith: ['Faith'], epic: ['Epic', 'Action'] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function n(v) { v = v || 0; return v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v); }
  function len(s) { var h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? h + 'h ' + (m < 10 ? '0' : '') + m + 'm' : m + 'm'; }
  function ago(d) { var x = Math.round((Date.now() - Date.parse(d + 'T12:00:00Z')) / 864e5); return x <= 0 ? 'today' : x === 1 ? 'yesterday' : x < 30 ? x + ' days ago' : new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); }
  function fitsTime(f, t) { return !t || t === 'any' || (t === 'short' ? f.s < 5400 : t === 'mid' ? f.s >= 5400 && f.s <= 9000 : f.s > 9000); }

  // 📱 this phone: a random id (for one rating per film) and the 🔖 list — nothing personal
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } return v; }
  var DEV = store('nlv'); if (!/^[a-f0-9]{24}$/.test(DEV || '')) { DEV = ''; var a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); a.forEach(function (b) { DEV += (b < 16 ? '0' : '') + b.toString(16); }); store('nlv', DEV); }
  var LATER = []; try { LATER = JSON.parse(store('nlLater') || '[]') || []; } catch (e) { LATER = []; }
  function saveLater() { store('nlLater', JSON.stringify(LATER.slice(0, 200))); }
  function later(id) { return LATER.indexOf(id) >= 0; }

  function card(f, rank) {
    return '<div class="nm"><a class="nml" href="https://www.youtube.com/watch?v=' + encodeURIComponent(f.id) + '" target="_blank" rel="noopener"><span class="nmi"><img src="' + esc(f.img) + '" alt="" loading="lazy"><i>' + esc(len(f.s)) + '</i>' + (rank ? '<i class="rk">#' + rank + '</i>' : '') + '</span>' +
      '<span class="nmb"><b>' + esc(f.t) + '</b><small>' + esc(f.c) + ' · ' + esc(ago(f.at)) + '</small><span class="nms">👁 ' + n(f.v) + ' views' + (f.l != null ? ' · 👍 ' + n(f.l) : '') + '</span>' +
      (f.r ? '<span class="nmr">⭐ ' + esc(f.r[1]) + '/10 · ' + f.r[0] + ' Auntie Tobi ratings</span>' : '') +
      ((f.g && f.g.length) || f.lang ? '<span class="nmt">' + (f.g || []).map(function (g) { return '<em>' + esc(g) + '</em>'; }).join('') + (f.lang ? '<em>' + esc(f.lang) + '</em>' : '') + '</span>' : '') +
      (f.a && f.a.length ? '<small>⭐ ' + esc(f.a.join(', ')) + '</small>' : '') + '<span class="nmw">▶ Watch on YouTube</span></span></a>' +
      '<div class="nma"><button type="button" data-later="' + esc(f.id) + '" aria-pressed="' + later(f.id) + '">' + (later(f.id) ? '✅ Saved' : '🔖 Watch later') + '</button><button type="button" data-rate="' + esc(f.id) + '">⭐ Rate</button></div></div>';
  }
  function sorter() {
    return TAB === 'fresh' ? function (a, b) { return String(b.at).localeCompare(String(a.at)); } : TAB === 'loved' ? function (a, b) { return (b.l || 0) - (a.l || 0); }
      : TAB === 'fav' ? function (a, b) { return (b.r ? b.r[1] : 0) - (a.r ? a.r[1] : 0); } : function (a, b) { return b.v - a.v; };
  }
  function list() {
    var q = ($('#fq').value || '').trim().toLowerCase(), g = $('#fg').value, la = $('#fla').value, t = $('#ft').value;
    var base = TAB === 'all' ? F.slice().sort(sorter()) : TAB === 'mine' ? LATER.map(function (id) { return BY[id]; }).filter(Boolean) : (D.lists[TAB === 'trending' ? PKEY[PER] : TAB] || []).map(function (id) { return BY[id]; }).filter(Boolean);
    if (q || g || la || t) {
      if (TAB !== 'all' && TAB !== 'mine') base = F.slice().filter(function (f) { return TAB !== 'fav' || f.r; }).sort(sorter());
      base = base.filter(function (f) { return (!q || (f.t + ' ' + f.c + ' ' + (f.a || []).join(' ')).toLowerCase().indexOf(q) >= 0) && (!g || (f.g || []).indexOf(g) >= 0) && (!la || f.lang === la) && fitsTime(f, t); });
    }
    return base;
  }
  function emptyText() {
    if (TAB === 'mine') return '🔖 Nothing saved yet — tap “Watch later” on any film and it waits for you here (on this phone).';
    if (TAB === 'fav') return '⭐ No film has 5 ratings yet — rate the films you’ve watched and the favourites list starts here.';
    if (TAB === 'trending' && PER === 'week') return '🆕 No new films this week yet — try Month or Year.';
    return 'No films match — try another filter.';
  }
  function draw() {
    var pr = $('#per'); if (pr) pr.hidden = TAB !== 'trending';
    var l = list(), grid = $('#grid'), e = $('#empty');
    if (e) e.remove();
    grid.innerHTML = l.slice(0, SHOW).map(function (f, i) { return card(f, TAB === 'trending' || TAB === 'top' || TAB === 'fav' ? i + 1 : 0); }).join('') || '<div class="empty" style="grid-column:1/-1">' + emptyText() + '</div>';
    var m = $('#more'); if (m) m.remove();
    if (l.length > SHOW) { var b = document.createElement('button'); b.className = 'more'; b.id = 'more'; b.textContent = 'Show more films'; b.onclick = function () { SHOW += 24; draw(); }; grid.insertAdjacentElement('afterend', b); }
  }
  function mineCount() { var b = $('#tabs [data-t="mine"]'); if (b) b.textContent = '🔖 My list' + (LATER.length ? ' (' + LATER.length + ')' : ''); }
  $$('#tabs button').forEach(function (b) { b.onclick = function () { TAB = b.dataset.t; SHOW = 24; $$('#tabs button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw(); }; });
  $$('#per button').forEach(function (b) { b.onclick = function () { PER = b.dataset.p; SHOW = 24; $$('#per button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw(); }; });
  ['#fq', '#fg', '#fla', '#ft'].forEach(function (s) { var x = $(s); x[s === '#fq' ? 'oninput' : 'onchange'] = function () { SHOW = 24; draw(); }; });

  // 🎯 the picker (well-rated films get a nudge)
  var P = { mood: 'any', lang: 'any', time: 'any' };
  $$('#pk .ch').forEach(function (row) { $$('button', row).forEach(function (b) { b.onclick = function () { P[row.dataset.k] = b.dataset.v; $$('button', row).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; }); });
  function pickScore(f) { return f.v * (f.r ? Math.max(0.5, 1 + (f.r[1] - 6.5) / 5) : 1); }
  $('#pkGo').onclick = function () {
    var want = MOOD[P.mood];
    var pool = F.filter(function (f) { return (!want || (f.g || []).some(function (g) { return want.indexOf(g) >= 0; })) && (P.lang === 'any' || f.lang === P.lang) && fitsTime(f, P.time); }).sort(function (a, b) { return pickScore(b) - pickScore(a); }).slice(0, 18);
    for (var i = pool.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), k = pool[i]; pool[i] = pool[j]; pool[j] = k; }
    var out = $('#pkOut');
    out.innerHTML = pool.length ? '<div class="q" style="font-size:13px;font-weight:800;color:#5B6474;margin:16px 0 8px">🍿 Tonight’s picks — tap again for different ones</div><div class="grid picks">' + pool.slice(0, 3).map(function (f) { return card(f); }).join('') + '</div>'
      : '<p style="margin:14px 0 0;color:#5B6474">No films match all of those yet — try “Any” for language or time.</p>';
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // ⭐ the rating panel
  var RV = null;
  function closeRv() { if (RV) { RV.remove(); RV = null; document.body.style.overflow = ''; } }
  function scoreLine(r) { return r.avg != null ? '⭐ Auntie Tobi viewers: <b>' + esc(r.avg) + '/10</b> · ' + r.n + ' ratings' : '⭐ ' + (r.n ? r.n + ' rating' + (r.n === 1 ? '' : 's') + ' so far — the score shows after ' + (r.n + r.need) : 'No ratings yet — be the first'); }
  function comments(r) { return (r.comments || []).length ? '<div style="margin-top:12px;font-weight:800">💬 What viewers said</div>' + r.comments.map(function (c) { return '<div class="rvc"><b>' + esc(c.name) + '</b>' + (c.s ? ' · ' + c.s + '/10' : '') + '<div>' + esc(c.text) + '</div></div>'; }).join('') : ''; }
  function openRv(id) {
    var f = BY[id]; if (!f) return; closeRv();
    var pick = 0;
    RV = document.createElement('div'); RV.className = 'rv'; RV.setAttribute('role', 'dialog'); RV.setAttribute('aria-modal', 'true');
    RV.innerHTML = '<div class="rvb"><button class="rvx" type="button" aria-label="Close">✕</button><h3>' + esc(f.t) + '</h3><small style="color:#5B6474">' + esc(f.c) + ' on YouTube</small>' +
      '<div class="rvsc" id="rvSc">Loading…</div><div style="margin-top:14px;font-weight:800">Your score out of 10</div><div class="rvs" id="rvS">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (x) { return '<button type="button" data-s="' + x + '">' + x + '</button>'; }).join('') + '</div>' +
      '<textarea id="rvT" maxlength="280" placeholder="What did you think? (optional, one line)"></textarea><input id="rvN" maxlength="40" placeholder="Your first name (only if you write a comment)" autocomplete="given-name"><span class="hp"><input id="rvW" tabindex="-1" autocomplete="off"></span>' +
      '<button class="go" id="rvGo" type="button" style="width:100%">Save my rating</button><div id="rvMsg" style="font-size:13.5px;color:#5B6474;margin-top:8px">One rating per film on this phone — you can change it any time. Comments with links or rude words wait for a check.</div><div id="rvC"></div></div>';
    document.body.appendChild(RV); document.body.style.overflow = 'hidden';
    RV.onclick = function (e) { if (e.target === RV || e.target.closest('.rvx')) closeRv(); };
    $$('#rvS button', RV).forEach(function (b) { b.onclick = function () { pick = Number(b.dataset.s); $$('#rvS button', RV).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }; });
    function show(r) { $('#rvSc', RV).innerHTML = scoreLine(r); $('#rvC', RV).innerHTML = comments(r); if (r.mine && !pick) { pick = r.mine; var b = $('#rvS [data-s="' + r.mine + '"]', RV); if (b) b.setAttribute('aria-pressed', 'true'); $('#rvGo', RV).textContent = 'Update my rating'; } }
    fetch('/.netlify/functions/nolly-rate?id=' + encodeURIComponent(id) + '&v=' + DEV).then(function (r) { return r.json(); }).then(function (r) { if (RV && r && r.id) show(r); else if (RV) $('#rvSc', RV).textContent = '⭐ Rate it below'; }).catch(function () { if (RV) $('#rvSc', RV).textContent = '⭐ Rate it below'; });
    $('#rvGo', RV).onclick = function () {
      var msg = $('#rvMsg', RV), btn = this;
      if (!pick) { msg.textContent = 'Tap a score from 1 to 10 first.'; msg.style.color = '#B42318'; return; }
      btn.disabled = true; btn.textContent = 'Saving…';
      fetch('/.netlify/functions/nolly-rate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify({ id: id, s: pick, text: $('#rvT', RV).value, name: $('#rvN', RV).value, website: $('#rvW', RV).value, v: DEV }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && (j.message || (j.error && j.error.message))) || 'Something went wrong — please try again.'); return j; }); })
        .then(function (r) { if (!RV) return; show(r); btn.textContent = '✅ Saved — thank you!'; msg.style.color = '#057A44'; msg.textContent = r.held ? 'Thanks! Your comment shows once Auntie Tobi has had a look.' : 'Thanks for rating! 🎬'; setTimeout(closeRv, 1600); })
        .catch(function (e) { btn.disabled = false; btn.textContent = 'Save my rating'; msg.style.color = '#B42318'; msg.textContent = e.message; });
    };
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeRv(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-later],[data-rate]'); if (!b) return;
    e.preventDefault();
    if (b.dataset.rate) return openRv(b.dataset.rate);
    var id = b.dataset.later, i = LATER.indexOf(id);
    if (i >= 0) LATER.splice(i, 1); else LATER.unshift(id);
    saveLater(); mineCount();
    $$('[data-later="' + id + '"]').forEach(function (x) { x.setAttribute('aria-pressed', String(later(id))); x.textContent = later(id) ? '✅ Saved' : '🔖 Watch later'; });
    if (TAB === 'mine') draw();
  });
  mineCount();
  if (F.length) draw();
})();
