/*
 * Auntie Tobi HQ — 📰 UK News: every morning Auntie Tobi reads the UK news, picks what matters to Nigerians in the UK
 * and writes it as a News article (same format as News written in HQ). Waits here for ✅ Publish, or posts automatically.
 *   HQNews.init({ api, toast, esc, S, rerender })   HQNews.view()
 */
(function () {
  'use strict';
  var X = null, D = null, OPEN = {}, POLL = null, TAB = 'wait', WHERE = {};
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function ago(iso) { var t = Date.parse(iso); if (!t) return ''; var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function img(id) { return '/.netlify/functions/app-content?img=' + encodeURIComponent(id); }
  function css() {
    if ($('#nwsCss')) return;
    var st = document.createElement('style'); st.id = 'nwsCss';
    st.textContent = '.nws{display:grid;gap:14px;max-width:980px}.nws h3{margin:0 0 4px;font-size:17px}.nws .sub{color:var(--muted);font-size:13.5px;margin:0 0 10px}' +
      '.nwsst{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.nwsst .big{flex:1;min-width:220px;font-size:14.5px}.nwsst .big b{color:#047857}' +
      '.nwsc{border:1px solid var(--line);border-radius:14px;background:#fff;margin-bottom:10px;overflow:hidden}.nwsh{display:flex;gap:12px;padding:10px;align-items:flex-start}.nwsh img,.nwsh .ph{width:110px;height:74px;border-radius:10px;object-fit:cover;flex:none;background:#EEF2FF;display:flex;align-items:center;justify-content:center;font-size:28px}' +
      '.nwsh .tx{flex:1;min-width:0}.nwsh .tx b{font-size:15.5px}.nwsh .m{font-size:12.5px;color:var(--muted);margin-top:3px}.nwsbt{display:flex;gap:6px;flex-wrap:wrap;padding:0 10px 10px}.nwsbt .btn{padding:5px 10px;font-size:12.5px}' +
      '.nwsed{display:grid;gap:6px;padding:0 10px 10px}.nwsed textarea{min-height:240px;font-size:14px;line-height:1.5}.nwsset{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin-top:10px}.nwsset label{font-size:12.5px;font-weight:700;color:var(--muted);display:block;margin-bottom:4px}' +
      '.nwstog{display:flex !important;gap:8px;align-items:center;font-weight:600 !important;color:inherit !important;margin:6px 0 0}.nwstog input{width:18px !important;height:18px;margin:0;flex:none}' +
      '.nwsmode{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}.nwsmode button{text-align:left;border:2px solid var(--line);background:#fff;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit}.nwsmode button b{display:block;font-size:14.5px}.nwsmode button span{font-size:12.5px;color:var(--muted)}.nwsmode button[aria-pressed="true"]{border-color:#057A44;background:#ECFDF3}' +
      '@media(max-width:600px){.nwsmode{grid-template-columns:1fr}.nwsh img,.nwsh .ph{width:76px;height:60px}}';
    document.head.appendChild(st);
  }
  async function view() {
    css();
    $('#ttl').textContent = '📰 UK News';
    $('#topRight').innerHTML = '<a class="btn ghost" href="/articles/category/news" target="_blank" rel="noopener">News on the website ↗</a>';
    if (!D) $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    try { D = await X.api('nws-get', {}); draw(); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; }
  }
  function card(p, live) {
    var open = OPEN[p.id], w = D.why[p.id] || {};
    return '<div class="nwsc"><div class="nwsh">' + (p.imgId ? '<img src="' + esc(img(p.imgId)) + '" alt="">' : '<div class="ph">📰</div>') + '<div class="tx"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><b>' + esc(p.title) + '</b>' + (live && window.HQEvf ? window.HQEvf.rvPill(p) : '') + '</div>' +
      '<div class="m">' + esc(p.summary || '') + '</div>' +
      '<div class="m">' + (w.source ? '📡 ' + esc((D.sources[w.source] || w.source).split(' (')[0]) + ' · ' : '') + (w.why ? '🇬🇧 ' + esc(w.why) + ' · ' : '') + esc(live ? 'published ' + ago(p.publishedAt) : 'written ' + ago(p.updatedAt)) + (w.url ? ' · <a href="' + esc(w.url) + '" target="_blank" rel="noopener">original story ↗</a>' : '') + '</div></div></div>' +
      ((open || OPEN['cv' + p.id]) && window.HQCover ? '<div style="padding:0 10px">' + window.HQCover.box(p, function () { view(); }) + '</div>' : '') +
      (open && !live ? '<div class="nwsed" data-ed="' + p.id + '"><input data-e="title" value="' + esc(p.title) + '" maxlength="160"><input data-e="summary" value="' + esc(p.summary || '') + '" maxlength="400" placeholder="Short summary"><textarea data-e="body">' + esc(p.body || '') + '</textarea></div>' : '') +
      '<div class="nwsbt">' + (live ? '<a class="btn ghost" href="/articles/' + encodeURIComponent(p.slug) + '" target="_blank" rel="noopener">👀 View</a>' + (window.HQEvf ? window.HQEvf.rvBtn(p) : '') + '<button class="btn ghost" type="button" data-pubedit="' + p.id + '">✏️ Edit</button>' + (window.HQOpen ? window.HQOpen.btn(p.id) : '') + '<button class="btn ghost" type="button" data-n="app" data-id="' + p.id + '" data-on="' + (p.app === false ? '1' : '0') + '">' + (p.app === false ? '🌐 Website only — add to app' : '📱 In the app ✓') + '</button><button class="btn ghost" type="button" data-tomake="carousel" data-id="' + p.id + '">🎠 Carousel</button><button class="btn ghost" type="button" data-tomake="post" data-id="' + p.id + '">📸 Post</button>' + '<button class="btn ghost" type="button" data-n="cvopen" data-id="' + p.id + '">' + (OPEN['cv' + p.id] ? 'Close' : p.imgId ? '🖼️ Cover picture' : '🖼️ Add picture') + '</button>'
        : '<select data-nwhere="' + p.id + '" aria-label="Where it goes" style="width:auto"><option value="1"' + (WHERE[p.id] === false ? '' : ' selected') + '>🌐📱 Website + app</option><option value="0"' + (WHERE[p.id] === false ? ' selected' : '') + '>🌐 Website only</option></select>' + ((D.sched && D.sched.by || {})[p.id] ? '' : '<button class="btn primary" type="button" data-n="pub" data-id="' + p.id + '">✅ Publish</button>') + (window.HQSched ? window.HQSched.btns(p.id, 'news', (D.sched && D.sched.by || {})[p.id], WHERE[p.id] !== false) : '') + '<button class="btn ghost" type="button" data-n="preview" data-id="' + p.id + '">👁 Preview</button>' + (window.HQOpen ? window.HQOpen.btn(p.id) : '') + '<button class="btn ghost" type="button" data-n="open" data-id="' + p.id + '">' + (open ? 'Close' : '✏️ Edit') + '</button>' + (open ? '<button class="btn ghost" type="button" data-n="save" data-id="' + p.id + '">💾 Save</button>' : '') + '<button class="btn ghost" type="button" data-n="cvopen" data-id="' + p.id + '">' + (OPEN['cv' + p.id] ? 'Close picture' : '🖼️ Cover picture') + '</button><button class="btn ghost" type="button" data-n="discard" data-id="' + p.id + '">🗑️ Discard</button>') + '</div></div>';
  }
  function draw() {
    var s = D.settings, y = window.scrollY, hours = []; for (var h = 5; h <= 20; h++) hours.push(h);
    var status = '<div class="card"><div class="nwsst"><div class="big">' + (D.running ? '⏳ <b>Writing today’s news now…</b> a few minutes — you can leave this page.' : s.on ? '📰 Every day from <b>' + (s.hour < 10 ? '0' : '') + s.hour + ':00</b>, Auntie Tobi reads the UK news and writes up to <b>' + s.perDay + '</b> stor' + (s.perDay > 1 ? 'ies' : 'y') + ' that matter to Nigerians in the UK — ' + (s.auto ? '<b>posted automatically</b> (marked not reviewed until you check them).' : 'they <b>wait here</b> for you to publish.') : '⏸️ The daily news writer is <b>off</b>.') +
      (D.lastRun ? '<div class="muted" style="font-size:12.5px;margin-top:4px">Last run: ' + esc(ago(D.lastRun)) + ' · ' + esc(D.lastNote) + '</div>' : '') + '</div><button class="btn primary" type="button" data-n="write"' + (D.running ? ' disabled' : '') + '>✍️ Write today’s news now</button></div></div>';
    var tabs = [['wait', '⏳ Waiting (' + D.waiting.length + ')'], ['live', '● Published (' + D.live.length + ')']];
    var list = TAB === 'wait' ? D.waiting : D.live;
    var body = '<div class="card"><h3>📰 News articles</h3><p class="sub">Written in the usual Auntie Tobi News format from today’s UK news. Check facts and dates before publishing — they go on the website’s News page and in the app’s 📰 News tab.</p>' +
      '<div class="chipbar" style="margin-bottom:10px">' + tabs.map(function (t) { return '<button class="chip" type="button" data-nt="' + t[0] + '" aria-pressed="' + (TAB === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      (TAB === 'wait' && window.HQSched ? window.HQSched.failed(D.sched && D.sched.failed) + (D.waiting.length ? '<div style="margin:-2px 0 10px">' + window.HQSched.spreadBtn('news', D.waiting.filter(function (p) { return !(D.sched && D.sched.by || {})[p.id]; }).map(function (p) { return p.id; })) + '</div>' : '') : '') +
      (list.length ? list.map(function (p) { return card(p, TAB === 'live'); }).join('') : '<p class="muted">' + (TAB === 'wait' ? 'Nothing waiting. Tap ✍️ Write today’s news now, or wait for tomorrow morning.' : 'Nothing published yet.') + '</p>') + '</div>';
    var settings = '<div class="card"><h3>⚙️ Settings</h3><div class="nwsmode"><button type="button" data-nm="0" aria-pressed="' + !s.auto + '"><b>✋ Wait for me</b><span>News articles wait here until you tap ✅ Publish.</span></button><button type="button" data-nm="1" aria-pressed="' + !!s.auto + '"><b>⚡ Post automatically</b><span>They go live on the website and in the app straight away. You check them later.</span></button></div>' +
      '<div class="nwsset"><div><label>Stories a day</label><select data-ns="perDay">' + [1, 2, 3].map(function (n) { return '<option value="' + n + '"' + (s.perDay === n ? ' selected' : '') + '>Up to ' + n + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Write from</label><select data-ns="hour">' + hours.map(function (n) { return '<option value="' + n + '"' + (s.hour === n ? ' selected' : '') + '>' + (n < 10 ? '0' : '') + n + ':00</option>'; }).join('') + '</select></div>' +
      '<div><label>Daily writer</label><label class="nwstog"><input type="checkbox" data-ns="on"' + (s.on ? ' checked' : '') + '> On</label></div></div>' +
      '<label style="font-size:12.5px;font-weight:700;color:var(--muted);display:block;margin-top:12px">News sources</label>' + Object.keys(D.sources).map(function (k) { return '<label class="nwstog"><input type="checkbox" data-nsrc="' + k + '"' + (s.sources[k] !== false ? ' checked' : '') + '> ' + esc(D.sources[k]) + '</label>'; }).join('') + '</div>';
    $('#view').innerHTML = '<div class="wrap"><div class="nws">' + status + body + settings + '</div></div>';
    bind(); window.scrollTo(0, y);
    if (window.HQCover) window.HQCover.hydrate();
  }
  function edits(id) { var ed = $('[data-ed="' + id + '"]'), o = {}; if (!ed) return {}; $$('[data-e]', ed).forEach(function (el) { o[el.dataset.e] = el.value; }); return o; }
  async function call(action, data, msg) { try { D = await X.api(action, data || {}); if (msg) X.toast(msg); draw(); return true; } catch (e) { X.toast(e.message); return false; } }
  async function refreshApp() { try { var r = await X.api('boot'); X.S.app = r.app || X.S.app; if (window.HQEvf) window.HQEvf.badge(); } catch (e) { /* keep */ } }
  function poll(job) {
    clearInterval(POLL); var n = 0;
    POLL = setInterval(async function () {
      if (++n > 120) { clearInterval(POLL); return; }
      try { var r = await X.api('nws-job', { job: job }); if (r.status === 'done' || r.status === 'error') { clearInterval(POLL); X.toast(r.status === 'done' ? (r.written ? '📰 ' + r.written + ' news article' + (r.written > 1 ? 's' : '') + ' ready' : 'Nothing important enough in today’s news') : r.error); await refreshApp(); if (X.S.view === 'news') view(); } } catch (e) { clearInterval(POLL); }
    }, 10000);
  }
  function settingsPatch(p) { call('nws-settings', { settings: Object.assign({}, D.settings, p, { sources: Object.assign({}, D.settings.sources, p.sources || {}) }) }, '⚙️ Saved'); }
  function bind() {
    $$('[data-nwhere]').forEach(function (el) { el.onchange = function () { WHERE[el.dataset.nwhere] = el.value === '1'; }; });
    $$('[data-nt]').forEach(function (b) { b.onclick = function () { TAB = b.dataset.nt; draw(); }; });
    $$('[data-nm]').forEach(function (b) { b.onclick = function () { var on = b.dataset.nm === '1'; if (on && !confirm('Post news automatically? Articles go live on the website and in the app straight away, marked “not reviewed” until you check them.')) return; settingsPatch({ auto: on }); }; });
    $$('[data-ns]').forEach(function (el) { el.onchange = function () { var p = {}; p[el.dataset.ns] = el.type === 'checkbox' ? el.checked : +el.value; settingsPatch(p); }; });
    $$('[data-nsrc]').forEach(function (el) { el.onchange = function () { var src = {}; src[el.dataset.nsrc] = el.checked; settingsPatch({ sources: src }); }; });
    $$('[data-n]').forEach(function (b) {
      b.onclick = async function () {
        var a = b.dataset.n, id = b.dataset.id;
        if (a === 'open') { OPEN[id] = !OPEN[id]; draw(); return; }
        if (a === 'preview') { var ne = $('[data-ed="' + id + '"]') ? edits(id) : null; window.HQCover.preview(id, ne ? async function () { D = await X.api('nws-save', { id: id, edits: ne }); } : null); return; }
        if (a === 'cvopen') { OPEN['cv' + id] = !OPEN['cv' + id]; draw(); return; }
        if (a === 'discard' && !confirm('Discard this news article?')) return;
        if (a === 'pub' && !confirm(WHERE[id] === false ? 'Publish this news article on the website only (not in the app)?' : 'Publish this news article on the website and in the app?')) return;
        b.disabled = true;
        if (a === 'write') { try { var r = await X.api('nws-write', {}); D.running = true; X.toast('✍️ Reading today’s UK news — a few minutes. You can leave this page.'); draw(); poll(r.job); } catch (e) { b.disabled = false; X.toast(e.message); } return; }
        if (a === 'app') { b.disabled = true; try { await X.api('seo-app', { id: id, on: b.dataset.on === '1' }); X.toast(b.dataset.on === '1' ? '📱 Now in the app too' : '🌐 Taken out of the app — still on the website'); await refreshApp(); view(); } catch (e) { b.disabled = false; X.toast(e.message); } return; }
        if (a === 'pub') { var ne2 = Object.assign(edits(id), { app: WHERE[id] !== false }); if (await call('nws-publish', { id: id, edits: ne2 }, WHERE[id] === false ? '✅ Live on the website' : '✅ Live on the website and in the app')) { delete OPEN[id]; refreshApp(); } return; }
        if (a === 'save') { call('nws-save', { id: id, edits: edits(id) }, '💾 Saved'); return; }
        if (a === 'discard') { if (await call('nws-discard', { id: id }, '🗑️ Discarded')) refreshApp(); return; }
      };
    });
  }
  window.HQNews = { init: function (x) { X = x; }, view: view };
})();
