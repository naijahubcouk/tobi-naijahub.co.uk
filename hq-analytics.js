/*
 * Auntie Tobi HQ — 📊 App analytics (Google Analytics, read-only).
 * Visitors, page views, most-visited pages, what people tap, where visitors come from, cities, devices,
 * and the app vs the two test websites. Connected once with a Google service account (Viewer on the GA property).
 * HQ calls HQGa.init({ api, sheet, toast, esc }) once, then HQGa.view() for the #ga page.
 */
(function () {
  'use strict';
  var X = null, ST = null, D = null, RANGE = '7', SITE = 'all', busy = false;
  try { RANGE = localStorage.getItem('hq-ga-range') || '7'; SITE = localStorage.getItem('hq-ga-site') || 'all'; } catch (e) {}
  var RANGES = [['today', 'Today'], ['7', '7 days'], ['28', '28 days'], ['90', '90 days']];
  var SITES = [['all', 'Everything'], ['website', '🌐 Website'], ['app', '📱 App'], ['lifeuk', 'Life in the UK test site'], ['driving', 'Driving test site']];
  // friendlier names for the app's own tracked actions
  var EV = { open_app: '📱 Website → app clicks', contact_click: '📞 Business contact taps (website)', message_sent: '💬 Questions asked to Auntie Tobi', business_search: '🔎 Business searches', pill_click: '👆 Quick-question taps', exam_question: '📝 Practice questions answered', sunday_card_click: '📰 Sunday Update card taps',
    pwa_installed: '📲 App installed', pwa_install_prompt_shown: '📲 Install prompt shown', pwa_install_accepted: '📲 Install accepted', pwa_install_dismissed: '📲 Install dismissed', biz_book: '📅 Book taps on businesses',
    test_welcome: '🎓 Test welcome page opened', test_welcome_go: '🎓 Started practice from welcome', page_view: 'Page views', session_start: 'Visits started', first_visit: 'First visits', user_engagement: 'Engaged moments', scroll: 'Scrolled to the bottom', click: 'Outbound link clicks' };
  var CH = { 'Organic Social': '📸 Social media (free)', 'Paid Social': '📣 Social media (ads)', 'Direct': '🔗 Direct / apps', 'Organic Search': '🔎 Google & search', 'Referral': '🌐 Other websites', 'Unassigned': '❓ Not known', 'Email': '✉️ Email', 'Organic Shopping': '🛍️ Shopping' };
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function n(v) { return Math.round(v).toLocaleString('en-GB'); }
  function evName(k) { return EV[k] || k.replace(/_/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); }
  function mins(sec) { sec = Math.round(sec); return sec < 60 ? sec + 's' : Math.floor(sec / 60) + 'm ' + String(sec % 60).padStart(2, '0') + 's'; }
  function delta(a, b, pct) {
    if (!b) return '<span class="ga-d">' + (a ? 'new' : '—') + '</span>';
    var ch = pct ? (a - b) : (a - b) / b * 100, up = ch >= 0;
    return '<span class="ga-d ' + (up ? 'up' : 'down') + '">' + (up ? '▲ ' : '▼ ') + Math.abs(ch).toFixed(pct ? 1 : 0) + (pct ? ' pts' : '%') + '</span>';
  }
  function aiName(s) { var m = { 'chatgpt.com': 'ChatGPT', 'chat.openai.com': 'ChatGPT', 'perplexity.ai': 'Perplexity', 'www.perplexity.ai': 'Perplexity', 'copilot.microsoft.com': 'Microsoft Copilot', 'gemini.google.com': 'Google Gemini', 'claude.ai': 'Claude' }; return m[s] || s; }
  function pageName(p) {
    var path = p.path || '/';
    var map = { '/': '🏠 Home', '/business-club': '💚 Business Club page', '/business-studio': '💻 Business Studio page', '/articles': '✍️ Blog', '/marketplace': '🛍️ Marketplace', '/sunday-update': '📰 Sunday Update sign-up', '/add-business': '➕ Add your business', '/instagram-check': '📸 Instagram check' };
    if (map[path]) return map[path];
    if (/^\/biz\//.test(path)) return '🏢 Business: ' + (p.title || path.slice(5)).replace(/\s*[|·–-]\s*Auntie Tobi.*$/i, '');
    if (/^\/articles\//.test(path)) return '✍️ ' + (p.title || path).replace(/\s*[|·–-]\s*Auntie Tobi.*$/i, '');
    if (/^\/booking\//.test(path)) return '📅 Booking page: ' + path.slice(9);
    return (p.title || path).replace(/\s*[|·–-]\s*Auntie Tobi.*$/i, '') || path;
  }

  async function view() {
    $('#ttl').textContent = 'Website & app analytics';
    $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    try { ST = await X.api('ga-status', {}); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    if (!ST.connected) return setup();
    load();
  }

  // ── first time: connect Google Analytics ──
  function setup(err) {
    $('#view').innerHTML = '<div class="wrap" style="max-width:760px">' + css() +
      '<div class="card"><h2 style="margin-top:0">📊 Connect Google Analytics</h2><p class="muted">A one-time set-up (about 10 minutes) so HQ can <b>read</b> your app’s numbers. HQ never changes anything in Google Analytics.</p>' +
      '<ol class="ga-steps">' +
      '<li>Open <a href="https://console.cloud.google.com/" target="_blank" rel="noopener">console.cloud.google.com</a> (same Google account as Analytics). At the top, pick a project or click <b>New project</b> → name it <i>Auntie Tobi HQ</i> → Create.</li>' +
      '<li>Search the top bar for <b>Google Analytics Data API</b> → open it → <b>Enable</b>.</li>' +
      '<li>Search for <b>Service accounts</b> → <b>+ Create service account</b> → name it <i>hq-analytics</i> → <b>Done</b> (skip the optional steps).</li>' +
      '<li>Click the new service account → <b>Keys</b> tab → <b>Add key</b> → <b>Create new key</b> → <b>JSON</b> → Create. A file downloads — keep it private.</li>' +
      '<li>Copy the service account’s email (ends in <i>.iam.gserviceaccount.com</i>). In <a href="https://analytics.google.com/" target="_blank" rel="noopener">Google Analytics</a> → ⚙️ <b>Admin</b> → <b>Property access management</b> → <b>+</b> → Add users → paste the email → role <b>Viewer</b> → untick “Notify” → Add.</li>' +
      '<li>Still in Admin → <b>Property details</b> → copy the <b>Property ID</b> (a number like 412345678 — not the G-… code).</li>' +
      '<li>Fill in below and tap <b>Connect</b>.</li></ol></div>' +
      '<div class="card stack" style="margin-top:12px"><label>Property ID</label><input id="gaP" inputmode="numeric" placeholder="e.g. 412345678" value="' + esc(ST && ST.propertyId || '') + '">' +
      '<label>Key file (the JSON you downloaded)</label><input type="file" id="gaF" accept=".json,application/json"><div class="muted" style="font-size:12.5px" id="gaFn">Or paste its contents:</div><textarea id="gaK" rows="4" placeholder="{ &quot;type&quot;: &quot;service_account&quot;, … }"></textarea>' +
      (err ? '<div class="err">' + esc(err) + '</div>' : '') +
      '<button class="btn primary" id="gaGo">Connect</button><div class="muted" style="font-size:12.5px">The key is stored privately on the server and is never shown again.</div></div></div>';
    $('#gaF').onchange = function () { var f = this.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { $('#gaK').value = r.result; $('#gaFn').textContent = '✓ ' + f.name + ' loaded'; }; r.readAsText(f); };
    $('#gaGo').onclick = async function () {
      var b = this; b.disabled = true; b.textContent = 'Checking with Google…';
      try { ST = await X.api('ga-connect', { propertyId: $('#gaP').value, keyJson: $('#gaK').value }); X.toast('📊 Google Analytics connected'); load(); }
      catch (e) { setup(e.message); }
    };
  }

  async function load(fresh) {
    if (busy) return; busy = true;
    var box = $('#gaBody');
    if (!box) { $('#view').innerHTML = '<div class="wrap" style="max-width:1000px">' + css() + bar() + '<div id="gaBody"><p class="muted">Fetching your numbers…</p></div></div>'; bindBar(); box = $('#gaBody'); }
    else box.style.opacity = '.5';
    try { D = await X.api('ga-report', { range: RANGE, site: SITE, fresh: !!fresh }); draw(); }
    catch (e) { box.style.opacity = ''; box.innerHTML = '<div class="err">' + esc(e.message) + '</div>' + (/connect|access|property|key/i.test(e.message) ? '<button class="btn ghost sm" id="gaRe" style="margin-top:8px">Re-connect Google Analytics</button>' : ''); var r = $('#gaRe'); if (r) r.onclick = function () { setup(); }; }
    busy = false;
  }
  function bar() {
    return '<div class="ga-bar"><div class="ga-seg">' + RANGES.map(function (r) { return '<button data-r="' + r[0] + '" class="' + (RANGE === r[0] ? 'on' : '') + '">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<select id="gaSite">' + SITES.map(function (s) { return '<option value="' + s[0] + '"' + (SITE === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select><span style="flex:1"></span>' +
      '<span class="muted" id="gaAt" style="font-size:12.5px"></span><button class="btn ghost sm" id="gaMenu" title="Settings">⚙️</button></div>';
  }
  function bindBar() {
    $$('[data-r]').forEach(function (b) { b.onclick = function () { RANGE = b.dataset.r; try { localStorage.setItem('hq-ga-range', RANGE); } catch (e) {} $$('[data-r]').forEach(function (x) { x.classList.toggle('on', x === b); }); load(); }; });
    $('#gaSite').onchange = function () { SITE = this.value; try { localStorage.setItem('hq-ga-site', SITE); } catch (e) {} load(); };
    $('#gaMenu').onclick = function () {
      var s = X.sheet('<h3 style="margin-top:0">📊 Google Analytics</h3><p class="muted">Connected to property <b>' + esc(ST.propertyId) + '</b> using <span style="word-break:break-all">' + esc(ST.email) + '</span>.</p>' +
        '<div class="row" style="gap:8px"><button class="btn ghost" id="gaDis">Disconnect</button><button class="btn primary" id="gaOk">Close</button></div>');
      $('#gaOk', s).onclick = function () { s.remove(); };
      $('#gaDis', s).onclick = async function () { if (!confirm('Disconnect Google Analytics from HQ?')) return; await X.api('ga-disconnect', {}); s.remove(); ST = { connected: false }; setup(); };
    };
  }

  function tile(label, v, prev, fmt, pct) { return '<div class="ga-t"><span>' + label + '</span><b>' + (fmt ? fmt(v) : n(v)) + '</b>' + delta(v, prev, pct) + '</div>'; }
  function table(title, rows, cols, empty) {
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    return '<div class="card ga-tb"><h3>' + title + '</h3>' + (rows.length ? '<table>' + rows.map(function (r) {
      return '<tr><td><div class="ga-nm" title="' + esc(r[2] || r[0]) + '">' + r[0] + '</div><div class="ga-bg"><i style="width:' + Math.max(2, r[1] / max * 100) + '%"></i></div></td><td class="ga-v">' + n(r[1]) + (cols ? '<small>' + cols + '</small>' : '') + '</td></tr>';
    }).join('') + '</table>' : '<p class="muted">' + (empty || 'Nothing yet.') + '</p>') + '</div>';
  }
  function chart(daily) {
    if (!daily.length) return '';
    var W = 900, H = 170, pad = 26, max = Math.max.apply(null, daily.map(function (d) { return d.users; }).concat([1]));
    var step = (W - pad) / daily.length, bw = Math.max(3, Math.min(22, step - 3));
    var nice = function (d) { return new Date(d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6) + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
    var bars = daily.map(function (d, i) {
      var h = Math.max(2, d.users / max * (H - 24)), x = pad + i * step + (step - bw) / 2, y = H - h;
      return '<g class="ga-b"><rect x="' + (pad + i * step) + '" y="0" width="' + step + '" height="' + H + '" fill="transparent"></rect><path d="M' + x + ',' + H + 'V' + (y + 4) + 'q0,-4 4,-4h' + (bw - 8) + 'q4,0 4,4V' + H + 'z" fill="#057A44"></path><title>' + nice(d.date) + ': ' + n(d.users) + ' visitors · ' + n(d.views) + ' page views</title></g>';
    }).join('');
    var lab = [0, Math.floor(daily.length / 2), daily.length - 1].map(function (i, k) { return '<text x="' + (k === 0 ? pad + i * step : k === 2 ? pad + (i + 1) * step : pad + i * step + step / 2) + '" y="' + (H + 16) + '" text-anchor="' + ['start', 'middle', 'end'][k] + '">' + nice(daily[i].date).replace(/^\w+ /, '') + '</text>'; }).join('');
    return '<div class="card"><h3 style="margin:0 0 8px">Visitors each day <span class="muted" style="font-weight:500;font-size:13px">· last ' + daily.length + ' days · hover a bar</span></h3>' +
      '<svg viewBox="0 0 ' + W + ' ' + (H + 22) + '" class="ga-ch" role="img" aria-label="Visitors each day"><line x1="' + pad + '" y1="' + H + '" x2="' + W + '" y2="' + H + '" stroke="#D9DDE3"></line><text x="0" y="12">' + n(max) + '</text><text x="0" y="' + H + '">0</text>' + bars + lab + '</svg></div>';
  }
  function draw() {
    var box = $('#gaBody'); box.style.opacity = '';
    var t = D.totals, rl = { today: 'vs yesterday', '7': 'vs the 7 days before', '28': 'vs the 28 days before', '90': 'vs the 90 days before' }[D.range];
    $('#gaAt').textContent = 'Updated ' + new Date(D.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    var actions = D.actions.map(function (e) { return [esc(evName(e.name)), e.count, e.name]; });
    box.innerHTML =
      '<div class="ga-tiles">' + tile('Visitors', t.users[0], t.users[1]) + tile('New visitors', t.newUsers[0], t.newUsers[1]) + tile('Page views', t.views[0], t.views[1]) + tile('Visits', t.sessions[0], t.sessions[1]) +
      tile('Avg. time per visit', t.avgTime[0], t.avgTime[1], mins) + tile('Engaged visits', t.engaged[0] * 100, t.engaged[1] * 100, function (v) { return Math.round(v) + '%'; }, true) + '</div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 14px">▲▼ ' + rl + '. Google Analytics can take a few hours to show the latest visits.' + (SITE === 'website' || SITE === 'all' ? ' Website visits are counted from 19 Dec 2026, only for visitors who tap OK on the cookie bar.' : '') + '</p>' +
      chart(D.daily) +
      '<div class="ga-grid">' +
      table('📄 Most-visited pages', D.pages.map(function (p) { return [esc(pageName(p)), p.views, p.path]; }), ' views') +
      table('👆 What people tap', actions, '', 'No tracked actions in this period.') +
      table('🧭 How visitors arrive', D.channels.map(function (c) { return [esc(CH[c.name] || c.name), c.sessions]; }), ' visits') +
      table('🔗 Top sources', D.sources.map(function (c) { return [esc(c.name === '(direct)' ? 'Direct / apps (e.g. WhatsApp, Instagram app)' : c.name), c.sessions]; }), ' visits') +
      table('📍 Cities', D.cities.map(function (c) { return [esc(c.name === '(not set)' ? 'Not known' : c.name), c.users]; })) +
      table('🌍 Countries', D.countries.map(function (c) { return [esc(c.name), c.users]; })) +
      table('📱 Devices', D.devices.map(function (c) { return [esc({ mobile: '📱 Phone', desktop: '💻 Computer', tablet: '📲 Tablet' }[c.name] || c.name), c.users]; })) +
      (SITE === 'all' ? table('🌐 Website vs app', [['🌐 Website', (D.split || {}).website ? D.split.website.users : 0], ['📱 App', (D.split || {}).app ? D.split.app.users : 0]].concat(D.hosts.filter(function (h) { return !/^(www\.)?auntietobi\.co\.uk$/.test(h.name); }).map(function (h) { return [esc(/lifeinuktest/.test(h.name) ? 'Life in the UK test site' : /ukdrivingtheory/.test(h.name) ? 'Driving test site' : h.name), h.users, h.name]; })), ' visitors') : '') +
      (SITE === 'all' || SITE === 'website' ? table('🤖 From AI assistants', (D.ai || []).map(function (c) { return [esc(aiName(c.name)), c.sessions, c.name]; }), ' visits', 'No visits from ChatGPT, Copilot, Perplexity or Gemini yet.') +
        table('✍️ Top articles & news', (D.topArticles || []).map(function (p) { return [esc(pageName(p)), p.views, p.path]; }), ' views', 'No article views yet.') +
        table('🏢 Top business pages', (D.topBiz || []).map(function (p) { return [esc(pageName(p)), p.views, p.path]; }), ' views', 'No business page views yet.') +
        table('🎟️ Top events', (D.topEvents || []).map(function (p) { return [esc((p.title || p.path).replace(/\s*[|·–-]\s*Auntie Tobi.*$/i, '')), p.views, p.path]; }), ' views', 'No event views yet.') : '') +
      '</div>' +
      (D.autoEvents.length ? '<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">Google’s automatic counts</summary><table style="margin-top:8px;width:100%">' + D.autoEvents.map(function (e) { return '<tr><td>' + esc(evName(e.name)) + '</td><td class="ga-v">' + n(e.count) + '</td></tr>'; }).join('') + '</table></details>' : '');
  }
  function css() {
    return '<style>.ga-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:14px}.ga-seg{display:inline-flex;background:#ECEDF1;border-radius:12px;padding:3px}.ga-seg button{border:0;background:none;font:inherit;font-weight:800;font-size:13.5px;padding:7px 12px;border-radius:9px;cursor:pointer;color:#4B5563}.ga-seg button.on{background:#0F1E36;color:#FFB81C}.ga-bar select{width:auto;font-size:14px;padding:7px 10px}' +
      '.ga-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.ga-t{background:#fff;border:1px solid #ECEDF1;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}.ga-t span{font-size:12.5px;color:#6B7280;font-weight:700}.ga-t b{font-size:26px;color:#0F1E36;line-height:1.15}' +
      '.ga-d{font-size:12.5px;font-weight:700;color:#6B7280}.ga-d.up{color:#05663A}.ga-d.down{color:#B42318}' +
      '.ga-ch{width:100%;height:auto;display:block}.ga-ch text{font-size:11px;fill:#6B7280;font-family:inherit}.ga-b:hover path{fill:#0F1E36}' +
      '.ga-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;margin-top:12px}.ga-tb h3{margin:0 0 8px;font-size:15px}.ga-tb table{width:100%;border-collapse:collapse}.ga-tb td{padding:5px 0;vertical-align:top;font-size:13.5px}' +
      '.ga-nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}.ga-bg{height:4px;background:#F1F3F5;border-radius:3px;margin-top:3px}.ga-bg i{display:block;height:4px;background:#057A44;border-radius:3px}.ga-v{text-align:right;font-weight:800;white-space:nowrap;padding-left:10px !important}.ga-v small{font-weight:500;color:#6B7280}' +
      '.ga-steps{padding-left:20px;line-height:1.6}.ga-steps li{margin-bottom:6px}</style>';
  }
  window.HQGa = { init: function (x) { X = x; }, view: view };
})();
