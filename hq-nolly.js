/*
 * Auntie Tobi HQ — 🎬 Nollywood (the public page /ytnollywood-movies): pick the official channels to follow (from the
 * suggestions or any YouTube link), switch them on/off, and check YouTube now. The page updates itself every morning.
 */
(function () {
  'use strict';
  var X = null, D = null, FOUND = null, FQ = '';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function n(v) { v = v || 0; return v >= 1e6 ? (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v); }
  function when(s) { if (!s) return 'never'; var d = new Date(s); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  var CSS = '<style>.nl .card{background:#fff;border:1px solid var(--line,#E6E2D8);border-radius:14px;padding:14px 16px;margin:0 0 14px}.nl h3{margin:0 0 4px}.nl .sub{color:#5B6474;font-size:13.5px;margin:0 0 10px}' +
    '.nlrow{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #F1EEE6}.nlrow img{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#eee}.nlrow .nlt{flex:1;min-width:0}.nlrow .nlt b{display:block}.nlrow .nlt small{color:#5B6474}' +
    '.nlsug{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}.nlsug .s{border:1px solid #EEE9DF;border-radius:12px;padding:10px 12px;display:flex;justify-content:space-between;gap:8px;align-items:center}.nlsug .s small{display:block;color:#5B6474;font-size:12px}' +
    '.nlkey{background:#FFF4D6;border:1.5px solid #FFB81C;border-radius:14px;padding:14px 16px;margin:0 0 14px}.nlkey ol{margin:6px 0 0 18px;padding:0}.nlkey li{margin:3px 0}</style>';
  async function view() {
    $('#ttl').textContent = '🎬 Nollywood'; $('#topRight').innerHTML = '<a class="btn ghost" href="/ytnollywood-movies" target="_blank" rel="noopener">Open the page ↗</a>';
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    try { D = await X.api('nl-get', {}); } catch (e) { $('#view').innerHTML = '<div class="wrap"><p style="color:#B42318;font-weight:700">' + esc(e.message) + '</p></div>'; return; }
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
  function draw() {
    var on = D.channels.filter(function (c) { return c.on !== false; }).length;
    var h = CSS + '<div class="wrap nl" style="max-width:980px">' + keyCard() +
      '<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><h3>🎬 Your Nollywood page</h3><p class="sub" style="margin:0">' + D.films + ' films from ' + on + ' channel' + (on === 1 ? '' : 's') + ' · last YouTube check ' + esc(when(D.at)) + (D.day && D.day.note ? ' · ' + esc(D.day.note) : '') + '</p></div>' +
      '<button class="btn primary" id="nlRun"' + (!D.key || !on || (D.day && D.day.running) ? ' disabled' : '') + '>' + (D.day && D.day.running ? '⏳ Checking YouTube…' : '🔄 Check YouTube now') + '</button></div>' +
      '<p class="sub" style="margin:8px 0 0">HQ checks your channels every morning by itself: new full films (45+ minutes, no trailers), fresh views and likes, and genre/language tags. Every film on the page opens on YouTube.</p></div>' +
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
      '<div class="card"><h3>💡 Suggestions</h3><p class="sub">Popular Nollywood channels to pick from. Tap one to find it on YouTube, check it’s the official channel, then follow it.</p><div class="nlsug">' +
      D.suggest.map(function (s) { return '<div class="s"><div><b>' + esc(s.name) + '</b><small>' + esc(s.why) + '</small></div>' + (s.have ? '<span class="muted">✓</span>' : '<button class="btn ghost small" data-sug="' + esc(s.name) + '"' + (D.key ? '' : ' disabled') + '>Find</button>') + '</div>'; }).join('') + '</div></div></div>';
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
    if ($('#nlRun')) $('#nlRun').onclick = function () { busy(this, '⏳ Checking YouTube…'); X.api('nl-run', {}).then(function (d) { D = d; X.toast('🔄 Checking YouTube — about a minute'); draw(); setTimeout(view, 70000); }).catch(function (e) { X.toast(e.message); draw(); }); };
  }
  window.HQNolly = { init: function (x) { X = x; }, view: view };
})();
