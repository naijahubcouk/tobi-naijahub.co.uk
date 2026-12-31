/*
 * Auntie Tobi HQ — 🎬 Nollywood (the public page /ytnollywood-movies): pick the official channels to follow (from the
 * suggestions or any YouTube link), switch them on/off, and check YouTube now. The page updates itself every morning.
 */
(function () {
  'use strict';
  var X = null, D = null, R = null, G = null, GP = { period: 'week', kind: 'trending' }, GT = null, FOUND = null, FQ = '';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function n(v) { v = v || 0; return v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v); }
  function when(s) { if (!s) return 'never'; var d = new Date(s); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  var CSS = '<style>.nl .card{background:#fff;border:1px solid var(--line,#E6E2D8);border-radius:14px;padding:14px 16px;margin:0 0 14px}.nl h3{margin:0 0 4px}.nl .sub{color:#5B6474;font-size:13.5px;margin:0 0 10px}' +
    '.nlrow{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #F1EEE6}.nlrow img{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#eee}.nlrow .nlt{flex:1;min-width:0}.nlrow .nlt b{display:block}.nlrow .nlt small{color:#5B6474}' +
    '.nlsug{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}.nlsug .s{border:1px solid #EEE9DF;border-radius:12px;padding:10px 12px;display:flex;justify-content:space-between;gap:8px;align-items:center}.nlsug .s small{display:block;color:#5B6474;font-size:12px}' +
    '.nlcm{border-top:1px solid #F1EEE6;padding:8px 0;display:flex;gap:10px;align-items:flex-start}.nlcm .nlt{flex:1;min-width:0}.nlcm small{color:#5B6474}.nlhold{background:#FFF4D6;border-radius:6px;padding:1px 6px;font-size:12px;font-weight:800}' +
    '.nlch{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px}.nlch button{border:1.5px solid #E6E2D8;background:#fff;border-radius:999px;padding:6px 13px;font:inherit;font-weight:700;cursor:pointer}.nlch button[aria-pressed=true]{background:#0F1E36;border-color:#0F1E36;color:#fff}.nlq{font-size:12px;font-weight:800;color:#5B6474;text-transform:uppercase;letter-spacing:.04em}' +
    '.nlkey{background:#FFF4D6;border:1.5px solid #FFB81C;border-radius:14px;padding:14px 16px;margin:0 0 14px}.nlkey ol{margin:6px 0 0 18px;padding:0}.nlkey li{margin:3px 0}</style>';
  async function view() {
    $('#ttl').textContent = '🎬 Nollywood'; $('#topRight').innerHTML = '<a class="btn ghost" href="/ytnollywood-movies" target="_blank" rel="noopener">Open the page ↗</a>';
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    try { D = await X.api('nl-get', {}); R = await X.api('nl-rates', {}).catch(function () { return null; }); G = await X.api('nl-guides', {}).catch(function () { return null; }); } catch (e) { $('#view').innerHTML = '<div class="wrap"><p style="color:#B42318;font-weight:700">' + esc(e.message) + '</p></div>'; return; }
    draw();
  }
  function keyCard() {
    if (D.key) return '';
    return '<div class="nlkey"><b>🔑 One-off setup: your free YouTube key</b><div style="font-size:13.5px;margin-top:4px">The page reads YouTube with a free key from Google. You only do this once:</div><ol style="font-size:13.5px">' +
      '<li>Go to <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">Google Cloud → YouTube Data API v3</a>, sign in, create a project (e.g. “Auntie Tobi”) and press <b>Enable</b>.</li>' +
      '<li>Go to <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Credentials</a> → <b>Create credentials → API key</b>. Under “API restrictions”, pick <b>YouTube Data API v3</b>.</li>' +
      '<li>In Netlify: <b>Site configuration → Environment variables → Add a variable</b>, key <code>YOUTUBE_API_KEY</code>, paste the key, save — then redeploy.</li></ol>' +
      '<div style="font-size:12.5px;margin-top:6px;color:#5B6474">It’s free — HQ uses a tiny part of YouTube’s daily allowance. Don’t paste the key in chat.</div></div>';
  }
  var PL = { week: 'This week', month: 'This month', year: 'This year', all: 'All time' }, KL = { trending: '🔥 Trending', top: '🏆 Most watched', choice: '⭐ Viewers’ choice', watched: '🔥 Trending' }, KT = { trending: 'Trending Nollywood Movies on YouTube', top: 'Most Watched Nollywood Movies on YouTube', choice: 'Trending Nollywood Movies on YouTube', watched: 'Trending Nollywood Movies on YouTube' };
  function guideCard() {
    if (!G) return '';
    var ch = function (k, map) { return '<div class="nlch">' + Object.keys(map).map(function (v) { return '<button data-gp="' + k + '" data-v="' + v + '" aria-pressed="' + (GP[k] === v) + '">' + map[v] + '</button>'; }).join('') + '</div>'; };
    var st = function (g) {
      if (g.status === 'writing') return '<span class="muted">⏳ Writing… (about a minute)</span>';
      if (g.status === 'error') return '<span style="color:#B42318">⚠️ ' + esc(g.error || 'Didn’t work') + '</span>';
      if (g.status === 'gone') return '<span class="muted">Deleted</span>';
      if (g.live) return '<a class="btn ghost small" href="/articles/' + encodeURIComponent(g.slug) + '" target="_blank" rel="noopener">✅ Live — open ↗</a>';
      return '<button class="btn ghost small" data-gopen="1">👀 Check it in 📝 SEO Blog</button><button class="btn primary small" data-gpub="' + esc(g.post) + '">🚀 Publish to website + app</button>';
    };
    return '<div class="card"><h3>📝 Nollywood Movies on YouTube — blogs</h3><p class="sub">Pick the ranking (and the period), and HQ writes the blog — “🔥 Trending Nollywood Movies on YouTube — This Week”, “🏆 Most Watched Nollywood Movies on YouTube — This Month” (or All Time) or “⭐ … Viewers’ Choice” — from your page’s real films (YouTube links, channels, genres and viewers’ scores — nothing made up), with a cover in your style. It waits for you to check and publish.</p>' +
      '<div class="nlq">Ranking</div>' + ch('kind', { trending: KL.trending, top: KL.top, choice: KL.choice }) + '<div class="nlq">Period</div>' + ch('period', GP.kind === 'top' ? PL : { week: PL.week, month: PL.month, year: PL.year }) + (GP.kind === 'top' ? '<p class="sub" style="margin:0 0 10px">🏆 Shows each film’s YouTube picture and its live view count (updated daily).</p>' : '') +
      '<button class="btn primary" id="nlGw"' + (D.films ? '' : ' disabled') + '>✍️ Write it</button>' +
      ((G.guides || []).length ? '<div style="margin-top:12px">' + G.guides.slice(0, 8).map(function (g) { return '<div class="nlcm"><div class="nlt"><b>' + esc(g.title || ((KT[g.kind] || KT.trending) + ' — ' + (g.kind === 'choice' ? 'Viewers’ Choice, ' : '') + g.label)) + '</b><small> · ' + esc(KL[g.kind] || '') + ' · ' + esc(when(g.at)) + '</small></div>' + st(g) + '</div>'; }).join('') + '</div>' : '') + '</div>';
  }
  function rateCards() {
    if (!R) return '';
    var t = R.top10, held = R.comments.filter(function (c) { return c.st === 'held'; });
    var h = '<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><h3>🏆 Weekly Top 10 carousel</h3><p class="sub" style="margin:0">Every Monday morning HQ makes “Top 10 Nollywood movies this week” in 🎠 Carousel Studio — the month’s most-watched, nudged by viewers’ ratings. It waits for you: nothing is posted by itself.</p></div>' +
      '<button class="btn ghost" id="nlTop"' + (D.films ? '' : ' disabled') + '>🏆 Make this week’s now</button></div>' +
      (t ? '<p class="sub" style="margin:10px 0 0">Latest: <b>' + esc(when(t.at)) + '</b> — ' + t.films.map(function (f) { return '#' + f.rank + ' ' + esc(f.name); }).join(' · ') + '<br>Open <b>🎠 Carousel Studio</b> to check it and post it. Keep <code>#AuntieTobiTop10</code> in the caption — that’s how HQ knows to count the “#3 8” comments as ratings.</p>' : '<p class="sub" style="margin:10px 0 0">None yet — the first one arrives next Monday, or tap the button.</p>') + '</div>';
    h += '<div class="card"><h3>⭐ Auntie Tobi viewers’ ratings</h3><p class="sub">' + R.ratings + ' rating' + (R.ratings === 1 ? '' : 's') + ' on ' + R.films + ' film' + (R.films === 1 ? '' : 's') + ' · ' + R.shown + ' film' + (R.shown === 1 ? ' has' : 's have') + ' the 5 ratings needed to show a score. Ratings come from the page/app and from comments on your Top 10 posts. They’re kept separate from YouTube’s numbers.</p>' +
      '<div style="font-weight:800;margin-top:6px">💬 Comments' + (held.length ? ' · <span class="nlhold">' + held.length + ' waiting for you</span>' : '') + '</div>' +
      (R.comments.length ? R.comments.map(function (c) { return '<div class="nlcm"><div class="nlt"><b>' + esc(c.name) + '</b> · ' + (c.s ? c.s + '/10 · ' : '') + '<small>' + esc((c.title || '').slice(0, 70)) + ' · ' + esc(when(c.at)) + '</small>' + (c.st === 'held' ? ' <span class="nlhold">⏸ waiting — has a link, number or rude word</span>' : '') + '<div>' + esc(c.text) + '</div></div>' +
        (c.st === 'held' ? '<button class="btn primary small" data-cm="show" data-f="' + esc(c.film) + '" data-i="' + esc(c.id) + '">✅ Show</button>' : '') + '<button class="btn link" data-cm="del" data-f="' + esc(c.film) + '" data-i="' + esc(c.id) + '" title="Delete">🗑</button></div>'; }).join('') : '<p class="muted" style="margin:6px 0">No comments yet.</p>') +
      '<div style="font-weight:800;margin-top:12px">📸 Ratings HQ read from your Instagram comments</div>' +
      (R.ig.length ? R.ig.map(function (g) { return '<div class="nlcm"><div class="nlt"><b>@' + esc(g.user || 'someone') + '</b> gave <b>' + esc(g.title) + '</b> ' + g.s + '/10 <small>· ' + esc(when(g.at)) + '</small><div><small>“' + esc(g.text) + '”</small></div></div><button class="btn link" data-ig="' + esc(g.id) + '" title="Remove this rating">🗑</button></div>'; }).join('') : '<p class="muted" style="margin:6px 0">None yet — they appear when people comment “#3 8” on a Top 10 post (needs Instagram connected in ⚡ Auto-replies).</p>') + '</div>';
    return h;
  }
  function starter() { return D.suggest.map(function (s) { return '<div class="s"><div><b>' + esc(s.name) + '</b><small>' + esc(s.why) + '</small></div>' + (s.have ? '<span class="muted">✓</span>' : '<button class="btn ghost small" data-sug="' + esc(s.name) + '"' + (D.key ? '' : ' disabled') + '>Find</button>') + '</div>'; }).join(''); }
  function draw() {
    var on = D.channels.filter(function (c) { return c.on !== false; }).length;
    var h = CSS + '<div class="wrap nl" style="max-width:980px">' + keyCard() +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><h3>🎬 Your Nollywood page</h3><p class="sub" style="margin:0">' + D.films + ' films from ' + on + ' channel' + (on === 1 ? '' : 's') + ' · last YouTube check ' + esc(when(D.at)) + (D.day && D.day.note ? ' · ' + esc(D.day.note) : '') + '</p></div>' +
      '<button class="btn primary" id="nlRun"' + (!D.key || !on || (D.day && D.day.running) ? ' disabled' : '') + '>' + (D.day && D.day.running ? '⏳ Checking YouTube…' : '🔄 Check YouTube now') + '</button></div>' +
      '<p class="sub" style="margin:8px 0 0">HQ checks your channels every morning by itself: new full films (45+ minutes, no trailers), fresh views and likes, and genre/language tags. Every film on the page opens on YouTube.</p></div>' +
      guideCard() + rateCards() +
      '<div class="card"><h3>📺 Channels you follow</h3><p class="sub">Only follow a film’s official channel — the producer’s or actor’s own channel is safest. Untick to hide its films; 🗑 removes it.</p>' +
      (D.channels.length ? D.channels.map(function (c) {
        return '<div class="nlrow">' + (c.thumb ? '<img src="' + esc(c.thumb) + '" alt="">' : '<img alt="">') + '<div class="nlt"><b>' + esc(c.title) + '</b><small>' + (c.subs != null ? n(c.subs) + ' subscribers · ' : '') + c.films + ' film' + (c.films === 1 ? '' : 's') + ' on the page' + (c.checkedAt ? '' : ' · waiting for the first check') + '</small></div>' +
          '<label class="chk"><input type="checkbox" data-on="' + esc(c.id) + '"' + (c.on !== false ? ' checked' : '') + '> Show</label><button class="btn link" data-del="' + esc(c.id) + '" title="Remove">🗑</button></div>';
      }).join('') : '<p class="muted" style="margin:6px 0">None yet — pick from the suggestions below, or add any channel.</p>') + '</div>' +
      '<div class="card"><h3>➕ Add a channel</h3><p class="sub">Paste its YouTube link (or @handle), or type its name — then check it’s the right one before adding.</p>' +
      '<div class="row" style="gap:8px"><input id="nlQ" value="' + esc(FQ) + '" placeholder="e.g. https://www.youtube.com/@ChannelName or Omoni Oboli TV" style="flex:1"><button class="btn primary" id="nlFind"' + (D.key ? '' : ' disabled title="Add the YouTube key first"') + '>🔎 Find</button></div>' +
      (FOUND ? '<div style="margin-top:8px">' + (FOUND.length ? FOUND.map(function (c) {
        var have = D.channels.some(function (x) { return x.id === c.id; });
        return '<div class="nlrow">' + (c.thumb ? '<img src="' + esc(c.thumb) + '" alt="">' : '<img alt="">') + '<div class="nlt"><b>' + esc(c.title) + '</b><small>' + esc(c.handle || '') + (c.subs != null ? ' · ' + n(c.subs) + ' subscribers' : '') + ' · ' + n(c.videos) + ' videos</small>' + (c.about ? '<small style="display:block">' + esc(c.about.slice(0, 140)) + '</small>' : '') + '</div>' +
          (have ? '<span class="muted">✓ Following</span>' : '<button class="btn primary small" data-add="' + esc(c.id) + '">✅ Follow this one</button>') + '</div>';
      }).join('') : '<p class="muted">No channel found — try its YouTube link.</p>') + '</div>' : '') + '</div>' +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">💡 Suggestions</h3><button class="btn ghost" id="nlSugNew"' + (D.key ? '' : ' disabled title="Add the YouTube key first"') + '>🔄 New suggestions</button></div>' +
      '<p class="sub" style="margin-top:6px">Popular Nollywood channels to pick from. 🔄 finds new ones on YouTube each time. Check it’s the film’s official channel (the producer’s or actor’s own), then follow it.</p>' +
      ((D.fresh || []).length ? '<div class="nlsug">' + D.fresh.map(function (c) {
        return '<div class="s" style="align-items:flex-start"><div style="display:flex;gap:8px;min-width:0">' + (c.thumb ? '<img src="' + esc(c.thumb) + '" alt="" style="width:38px;height:38px;border-radius:50%;object-fit:cover;flex:none">' : '') + '<div style="min-width:0"><b>' + esc(c.title) + '</b><small>' + (c.subs != null ? n(c.subs) + ' subscribers · ' : '') + n(c.videos) + ' videos · <a href="https://www.youtube.com/channel/' + encodeURIComponent(c.id) + '" target="_blank" rel="noopener">View ↗</a></small>' + (c.about ? '<small>' + esc(c.about.slice(0, 90)) + '</small>' : '') + '</div></div>' +
          '<div style="display:flex;flex-direction:column;gap:4px;flex:none"><button class="btn primary small" data-add="' + esc(c.id) + '">✅ Follow</button><button class="btn link small" data-sughide="' + esc(c.id) + '" title="Don’t suggest again">✖ Not for me</button></div></div>';
      }).join('') + '</div><details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">📋 Starter list</summary><div class="nlsug" style="margin-top:8px">' + starter() + '</div></details>' : '<div class="nlsug">' + starter() + '</div>') + '</div></div>';
    $('#view').innerHTML = h; bind();
  }
  function busy(b, t) { if (b) { b.disabled = true; b.textContent = t; } }
  function find(q, b) { FQ = q; busy(b, 'Finding…'); X.api('nl-find', { q: q }).then(function (r) { FOUND = r.found || []; draw(); setTimeout(function () { var f = $('[data-add]'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); }).catch(function (e) { X.toast(e.message); draw(); }); }
  function bind() {
    if ($('#nlFind')) $('#nlFind').onclick = function () { var q = $('#nlQ').value.trim(); if (q) find(q, this); };
    if ($('#nlQ')) $('#nlQ').onkeydown = function (e) { if (e.key === 'Enter' && this.value.trim()) find(this.value.trim(), $('#nlFind')); };
    $$('[data-sug]').forEach(function (b) { b.onclick = function () { find(b.dataset.sug, b); }; });
    $$('[data-add]').forEach(function (b) { b.onclick = function () { busy(b, 'Adding…'); X.api('nl-add', { id: b.dataset.add }).then(function (d) { D = d; FOUND = null; FQ = ''; X.toast(d.added === 'have' ? 'Already following' : '✅ Following — its films appear after the next check'); draw(); }).catch(function (e) { X.toast(e.message); draw(); }); }; });
    $$('[data-on]').forEach(function (c) { c.onchange = function () { X.api('nl-on', { id: c.dataset.on, on: c.checked }).then(function (d) { D = d; draw(); }).catch(function (e) { X.toast(e.message); }); }; });
    $$('[data-del]').forEach(function (b) { b.onclick = function () { var c = D.channels.filter(function (x) { return x.id === b.dataset.del; })[0] || {}; if (!confirm('Stop following ' + (c.title || 'this channel') + '? Its films leave the page.')) return; X.api('nl-del', { id: b.dataset.del }).then(function (d) { D = d; draw(); }).catch(function (e) { X.toast(e.message); }); }; });
    $$('[data-gp]').forEach(function (b) { b.onclick = function () { GP[b.dataset.gp] = b.dataset.v; if (GP.kind !== 'top' && GP.period === 'all') GP.period = 'week'; draw(); }; });
    if ($('#nlGw')) $('#nlGw').onclick = function () { busy(this, '⏳ Starting…'); X.api('nl-guide', GP.kind !== 'top' && GP.period === 'all' ? { period: 'year', kind: GP.kind } : GP).then(function (r) { G = r; X.toast('✍️ Writing — about a minute'); draw(); }).catch(function (e) { X.toast(e.message); draw(); }); };
    $$('[data-gopen]').forEach(function (b) { b.onclick = function () { var n = document.querySelector('[data-nav="seo"]'); if (n) n.click(); }; });
    $$('[data-gpub]').forEach(function (b) { b.onclick = function () { if (!confirm('Publish this guide to the website and the app?')) return; busy(b, 'Publishing…'); X.api('seo-publish', { id: b.dataset.gpub }).then(function () { return X.api('nl-guides', {}); }).then(function (r) { G = r; X.toast('🚀 Live on the website and the app'); draw(); }).catch(function (e) { X.toast(e.message); draw(); }); }; });
    clearTimeout(GT); if (G && (G.guides || []).some(function (g) { return g.status === 'writing'; })) GT = setTimeout(function () { if (!$('#nlGw')) return; X.api('nl-guides', {}).then(function (r) { G = r; draw(); }).catch(function () {}); }, 20000);
    if ($('#nlTop')) $('#nlTop').onclick = function () { busy(this, '⏳ Making the Top 10… (about 30 seconds)'); X.api('nl-top10', {}).then(function (r) { R = r; X.toast('🏆 Ready in 🎠 Carousel Studio'); draw(); }).catch(function (e) { X.toast(e.message); draw(); }); };
    $$('[data-cm]').forEach(function (b) { b.onclick = function () { if (b.dataset.cm === 'del' && !confirm('Delete this comment?')) return; X.api('nl-cm', { film: b.dataset.f, id: b.dataset.i, op: b.dataset.cm }).then(function (r) { R = r; draw(); }).catch(function (e) { X.toast(e.message); }); }; });
    $$('[data-ig]').forEach(function (b) { b.onclick = function () { if (!confirm('Remove this Instagram rating?')) return; X.api('nl-igdel', { id: b.dataset.ig }).then(function (r) { R = r; draw(); }).catch(function (e) { X.toast(e.message); }); }; });
    if ($('#nlSugNew')) $('#nlSugNew').onclick = function () { busy(this, '🔎 Looking on YouTube…'); X.api('nl-sugnew', {}).then(function (d) { D = d; X.toast(d.newSug ? '💡 ' + d.newSug + ' new suggestion' + (d.newSug === 1 ? '' : 's') : 'No new ones this time — try again for a different search'); draw(); }).catch(function (e) { X.toast(e.message); draw(); }); };
    $$('[data-sughide]').forEach(function (b) { b.onclick = function () { X.api('nl-sughide', { id: b.dataset.sughide }).then(function (d) { D = d; draw(); }).catch(function (e) { X.toast(e.message); }); }; });
    if ($('#nlRun')) $('#nlRun').onclick = function () { busy(this, '⏳ Checking YouTube…'); X.api('nl-run', {}).then(function (d) { D = d; X.toast('🔄 Checking YouTube — about a minute'); draw(); setTimeout(view, 70000); }).catch(function (e) { X.toast(e.message); draw(); }); };
  }
  window.HQNolly = { init: function (x) { X = x; }, view: view };
})();
