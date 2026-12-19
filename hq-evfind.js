/*
 * Auntie Tobi HQ — 🔎 Daily Event Finder (inside 🎉 Events) + ✅ "reviewed" ticks on events and SEO Blog articles
 *  • every morning Auntie Tobi finds new Nigerian events in the UK → waiting here (Publish / Skip), or posted automatically
 *  • no emails: a number on 🎉 Events, a note on Today, and not-reviewed posts in 🎯 2027 goals → ✅ To review
 *  • editing a post in HQ counts as reviewing it
 *   HQEvf.init({ api, toast, esc, sheet, S, rerender, go })   HQEvf.load()   HQEvf.html()   HQEvf.bind()
 *   HQEvf.unreviewed()   HQEvf.rvBtn(post)   HQEvf.todayNote()   HQEvf.reviewCard()
 */
(function () {
  'use strict';
  var X = null, OPEN = {}, POLL = null, SHOW = 'new';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function today() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' }); }
  function fmt(d) { if (!d) return ''; var x = new Date(d + 'T12:00:00Z'); return x.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function ago(iso) { var t = Date.parse(iso); if (!t) return ''; var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function img(id) { return '/.netlify/functions/app-content?img=' + encodeURIComponent(id); }
  function css() {
    if ($('#evfCss')) return;
    var st = document.createElement('style'); st.id = 'evfCss';
    st.textContent = '.evf{display:grid;gap:14px;max-width:980px}.evf h3{margin:0 0 4px;font-size:17px}.evf .sub{color:var(--muted);font-size:13.5px;margin:0 0 10px}' +
      '.evfst{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.evfst .big{flex:1;min-width:220px;font-size:14.5px}.evfst .big b{color:#047857}' +
      '.evfset{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;margin-top:10px}.evftog{display:flex !important;gap:8px;align-items:center}.evftog input{width:18px !important;height:18px;margin:0;flex:none}.evfset label{font-size:12.5px;font-weight:700;color:var(--muted);display:block;margin-bottom:4px}' +
      '.evfmode{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}.evfmode button{text-align:left;border:2px solid var(--line);background:#fff;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit}.evfmode button b{display:block;font-size:14.5px}.evfmode button span{font-size:12.5px;color:var(--muted)}.evfmode button[aria-pressed="true"]{border-color:#057A44;background:#ECFDF3}' +
      '.evfc{display:flex;gap:12px;border:1px solid var(--line);border-radius:14px;padding:10px;background:#fff;margin-bottom:10px}.evfc .fl{width:92px;height:116px;border-radius:10px;object-fit:cover;background:#F1EFEA;flex:none;display:flex;align-items:center;justify-content:center;font-size:30px}' +
      '.evfc .tx{flex:1;min-width:0}.evfc .tx b{font-size:15.5px}.evfc .m{font-size:13px;color:var(--muted);margin-top:2px}.evfc .bt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.evfc .bt .btn{padding:5px 10px;font-size:12.5px}' +
      '.evfed{display:grid;gap:6px;margin-top:8px}.evfed .r{display:grid;grid-template-columns:1fr 1fr;gap:6px}.evfed textarea{min-height:90px}' +
      '.rvp{display:inline-block;font-size:11.5px;font-weight:800;border-radius:999px;padding:1px 8px;white-space:nowrap}.rvp.no{background:#FEF3C7;color:#92400E}.rvp.ok{background:#DCFCE7;color:#166534}' +
      '.rvb{border:1px solid var(--line);background:#fff;border-radius:999px;padding:4px 10px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}.rvb.ok{background:#DCFCE7;border-color:#86EFAC;color:#166534}' +
      '.evfnote{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#FFF8E6;border:1px solid #F2D58A;border-radius:14px;padding:10px 14px;margin:0 0 12px}.evfnote b{font-size:14.5px}.evfnote .grow{flex:1;min-width:200px}' +
      '.rvl{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid #F0EDE6}.rvl:first-child{border-top:0}.rvl .tx{flex:1;min-width:0}.rvl .tx b{font-size:14px}.rvl .w{font-size:12.5px;color:var(--muted)}' +
      '@media(max-width:600px){.evfmode{grid-template-columns:1fr}.evfed .r{grid-template-columns:1fr}.evfc .fl{width:70px;height:90px}}';
    document.head.appendChild(st);
  }

  // ── ✅ reviewed ──
  function needsReview(p) { var t = today(); return p.status !== 'hidden' && !p.rv && ((p.kind === 'event' && (p.eventDate || '') >= t) || (p.kind === 'article' && (!!p.seo || p.src === 'uk-news'))); }
  function seoWaiting() { return (X.S.app || []).filter(function (p) { return p.kind === 'article' && p.seo && p.status === 'hidden'; }); }
  function newsWaiting() { return (X.S.app || []).filter(function (p) { return p.kind === 'article' && p.src === 'uk-news' && p.status === 'hidden'; }); }
  function unreviewed() { return (X.S.app || []).filter(needsReview); }
  function rvBtn(p) {
    if (!p) return '';
    return p.rv ? '<button class="rvb ok" type="button" data-rvset="' + esc(p.id) + '" data-on="0" title="Reviewed ' + esc(ago(p.rv)) + ' — tap to mark as not reviewed">✅ Reviewed</button>'
      : '<button class="rvb" type="button" data-rvset="' + esc(p.id) + '" data-on="1" title="Mark as checked">☐ Mark reviewed</button>';
  }
  function rvPill(p) { return p && !p.rv ? '<span class="rvp no">Not reviewed</span>' : ''; }
  async function setRv(id, on) {
    var r = await X.api('rv-set', { id: id, on: on });
    var a = X.S.app || [], i = a.findIndex(function (p) { return p.id === r.item.id; }); if (i >= 0) a[i] = r.item; else a.push(r.item);
    X.toast(on ? '✅ Marked as reviewed' : 'Marked as not reviewed'); badge();
    return r;
  }
  // one listener for every ✅ button in HQ (events, SEO Blog, 2027 goals, finder)
  document.addEventListener('click', async function (e) {
    var b = e.target.closest && e.target.closest('[data-rvset]'); if (!b || !X) return;
    e.preventDefault(); b.disabled = true;
    try { await setRv(b.dataset.rvset, b.dataset.on === '1'); if (X.S.view === 'seo' && window.HQSeo) window.HQSeo.view(); else X.rerender(); }
    catch (er) { b.disabled = false; X.toast(er.message); }
  });

  function badge() {
    var n = document.getElementById('nSubs'); if (n && X.subsNew) n.textContent = (X.subsNew().length + ((X.S.evf && X.S.evf.waiting) || 0)) || '';
    var g = document.getElementById('nToday'); if (g) g.textContent = unreviewed().length || '';
    var nw = document.getElementById('nNews'); if (nw) nw.textContent = newsWaiting().length || '';
    var sb = document.getElementById('nSeo'); if (sb) sb.textContent = seoWaiting().length || '';
  }
  async function load() {
    try { X.S.evf = await X.api('evf-get', {}); } catch (e) { X.S.evf = X.S.evf || null; }
    badge(); return X.S.evf;
  }

  // 🏠 Today: one line when something needs her
  function todayNote() {
    var w = (X.S.evf && X.S.evf.waiting) || 0, u = unreviewed(), auto = X.S.evf && X.S.evf.settings && X.S.evf.settings.auto, sw = seoWaiting().length, nw = newsWaiting().length;
    if (!w && !u.length && !sw && !nw) return '';
    var ev = u.filter(function (p) { return p.kind === 'event'; }).length, bl = u.length - ev;
    var parts = [];
    if (w) parts.push('<b>🔎 ' + w + ' new event' + (w > 1 ? 's' : '') + ' found</b> — waiting for you to publish');
    if (nw) parts.push('<b>📰 ' + nw + ' UK news article' + (nw > 1 ? 's' : '') + ' waiting</b> for your approval');
    if (sw) parts.push('<b>📝 ' + sw + ' blog article' + (sw > 1 ? 's' : '') + ' waiting</b> for your approval in SEO Blog');
    if (u.length) parts.push('<b>✅ ' + u.length + ' not reviewed</b> (' + [ev ? ev + ' event' + (ev > 1 ? 's' : '') : '', bl ? bl + ' article' + (bl > 1 ? 's' : '') : ''].filter(Boolean).join(', ') + ')' + (auto ? ' — posted automatically' : ''));
    return '<div class="evfnote"><span style="font-size:22px">🔔</span><div class="grow">' + parts.join('<br>') + '</div>' +
      (w ? '<button class="btn primary sm" type="button" data-evfgo="find">Check events</button>' : '') + (nw ? '<button class="btn ghost sm" type="button" data-evfgo="news">Check news</button>' : '') + (sw ? '<button class="btn ghost sm" type="button" data-evfgo="seo">Check blogs</button>' : '') + (u.length ? '<button class="btn ghost sm" type="button" data-evfgo="review">See the list ↓</button>' : '') + '</div>';
  }
  // ✏️ edit a published blog or news article in the full article editor (editing marks it ✅ reviewed)
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pubedit]'); if (!b || !X || !X.appEditor) return;
    e.preventDefault();
    var p = (X.S.app || []).filter(function (x) { return x.id === b.dataset.pubedit; })[0];
    if (!p) { X.toast('That article isn’t loaded — refresh HQ and try again.'); return; }
    X.appEditor(p);
  });
  // 👁 hidden events in 🎉 Events → preview the website page
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-evprev]'); if (!b || !X || !window.HQCover) return;
    e.preventDefault(); window.HQCover.preview(b.dataset.evprev, null, { action: 'evf-preview' });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-evfgo]'); if (!b || !X) return;
    var g = b.dataset.evfgo;
    if (g === 'find') { X.S.evTab = 'find'; X.go('subs'); } else if (g === 'review') { var el = document.getElementById('todayReview'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } else X.go(g);
  });

  // 🎯 2027 goals → ✅ To review (the to-do list)
  function reviewCard(onToday) {
    css();
    var u = unreviewed().sort(function (a, b) { return String(b.updatedAt || b.publishedAt).localeCompare(String(a.updatedAt || a.publishedAt)); });
    var who = function (p) { return /@/.test(p.by || '') ? 'not checked yet' : /^business:/.test(p.by || '') ? '✏️ edited by the business' : p.by === 'event-finder' ? '🔎 posted automatically' : p.by === 'uk-news' ? '📰 written automatically' : /seo|disc/.test(p.by || '') ? '📝 written automatically' : 'not checked yet'; };
    var link = function (p) { return p.kind === 'event' ? '/events/' + encodeURIComponent(p.slug) : '/articles/' + encodeURIComponent(p.slug); };
    if (onToday && !u.length) return '';
    return '<div class="h2" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">✅ To review <span class="muted" style="font-size:13px;font-weight:600">' + (u.length ? u.length + ' live post' + (u.length > 1 ? 's' : '') + ' not checked yet' : 'all checked') + '</span></div>' +
      '<p class="muted" style="margin:-4px 0 8px">Events, SEO Blog and UK News articles that went live without you checking them. Open it, then tick ✅ — or edit it in HQ and it’s ticked for you.</p>' +
      '<div class="card" style="padding:4px 14px;margin-bottom:22px">' + (u.length ? u.slice(0, 40).map(function (p) {
        return '<div class="rvl"><span style="font-size:20px">' + (p.kind === 'event' ? '🎉' : p.src === 'uk-news' ? '📰' : '📝') + '</span><div class="tx"><b>' + esc(p.title) + '</b><div class="w">' + (p.kind === 'event' ? '🗓 ' + esc(fmt(p.eventDate)) + ' · ' : p.src === 'uk-news' ? 'News · ' : 'Blog · ') + esc(who(p)) + ' · ' + esc(ago(p.updatedAt || p.publishedAt)) + '</div></div>' +
          '<a class="btn ghost sm" href="' + link(p) + '" target="_blank" rel="noopener">👀 Open</a>' + rvBtn(p) + '</div>';
      }).join('') + (u.length > 40 ? '<p class="muted" style="font-size:12.5px">…and ' + (u.length - 40) + ' more</p>' : '') : '<p class="muted" style="margin:10px 0">🎉 Nothing to review — every live event and blog has been checked.</p>') + '</div>';
  }

  // ── 🔎 the finder tab ──
  function html() {
    css();
    var D = X.S.evf;
    if (!D) return '<div class="evf"><p class="muted">Loading the event finder…</p></div>';
    var s = D.settings, t = today();
    var nw = D.items.filter(function (x) { return x.status === 'new' && x.eventDate >= t; }), pub = D.items.filter(function (x) { return x.status === 'published'; }), sk = D.items.filter(function (x) { return x.status === 'skipped' || (x.status === 'new' && x.eventDate < t); });
    var hours = []; for (var h = 5; h <= 20; h++) hours.push(h);
    var status = '<div class="card"><div class="evfst"><div class="big">' + (D.running ? '⏳ <b>Looking for events now…</b> this takes a few minutes — you can leave this page.' : s.on ? '🔎 Every day from <b>' + (s.hour < 10 ? '0' : '') + s.hour + ':00</b>, Auntie Tobi looks for up to <b>' + s.perDay + '</b> new Nigerian events in the UK — ' + (s.auto ? '<b>posted automatically</b> (marked not reviewed until you check them).' : 'they <b>wait here</b> for you to publish.') : '⏸️ The daily finder is <b>off</b>.') +
      (D.lastRun ? '<div class="muted" style="font-size:12.5px;margin-top:4px">Last look: ' + esc(ago(D.lastRun)) + ' · ' + esc(D.lastNote) + '</div>' : '') + '</div>' +
      '<button class="btn primary" type="button" data-evf="find"' + (D.running ? ' disabled' : '') + '>🔎 Find events now</button></div></div>';
    var settings = '<div class="card"><h3>⚙️ Settings</h3><div class="evfmode"><button type="button" data-evfmode="0" aria-pressed="' + !s.auto + '"><b>✋ Wait for me</b><span>New events wait here until you tap ✅ Publish.</span></button><button type="button" data-evfmode="1" aria-pressed="' + !!s.auto + '"><b>⚡ Post automatically</b><span>New events go live in the app and on the website straight away. You check them later.</span></button></div>' +
      '<div class="evfset"><div><label>Events a day</label><select data-evfs="perDay">' + [1, 2, 3, 5, 7, 10].map(function (n) { return '<option value="' + n + '"' + (s.perDay === n ? ' selected' : '') + '>Up to ' + n + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Look from</label><select data-evfs="hour">' + hours.map(function (n) { return '<option value="' + n + '"' + (s.hour === n ? ' selected' : '') + '>' + (n < 10 ? '0' : '') + n + ':00</option>'; }).join('') + '</select></div>' +
      '<div><label>Daily finder</label><label class="evftog" style="margin-top:8px;font-weight:600;color:inherit"><input type="checkbox" data-evfs="on"' + (s.on ? ' checked' : '') + '> On</label></div>' +
      '<div><label>Thursday blog</label><label class="evftog" style="margin-top:8px;font-weight:600;color:inherit"><input type="checkbox" data-evfs="roundup"' + (s.roundup ? ' checked' : '') + '> “Events this weekend”</label></div></div>' +
      '<p class="muted" style="font-size:12.5px;margin:10px 0 0">Every Thursday, a <b>“Nigerian events in the UK this weekend”</b> article is made from the live events and goes to 📝 SEO Blog ' + (s.auto ? '(live straight away, not reviewed).' : '(waiting for your approval).') + ' <button class="link" type="button" data-evf="roundup">Make this week’s now</button></p></div>';
    var tabs = [['new', '⏳ Waiting (' + nw.length + ')'], ['pub', '● Posted (' + pub.length + ')'], ['skip', '🙈 Skipped & passed (' + sk.length + ')']];
    var list = SHOW === 'new' ? nw : SHOW === 'pub' ? pub : sk;
    var card = function (x) {
      var open = OPEN[x.id], post = x.appId ? (X.S.app || []).filter(function (p) { return p.id === x.appId; })[0] : null;
      return '<div class="evfc">' + (x.imgId ? '<img class="fl" src="' + esc(img(x.imgId)) + '" alt="Flyer" data-zoom>' : '<div class="fl">🎉</div>') + '<div class="tx">' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><b>' + esc(x.title) + '</b>' + (x.auto ? '<span class="rvp" style="background:#E0F2FE;color:#075985">⚡ posted automatically</span>' : '') + (post ? rvPill(post) : '') + '</div>' +
        '<div class="m">🗓 ' + esc(fmt(x.eventDate)) + (x.eventTime ? ' · 🕒 ' + esc(x.eventTime) : '') + (x.location ? ' · 📍 ' + esc(x.location) : '') + '</div>' +
        '<div class="m">🔗 <a href="' + esc(x.link) + '" target="_blank" rel="noopener">' + esc(String(x.link).replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)) + '</a>' + (x.why ? ' · Why: ' + esc(x.why) : '') + ' · found ' + esc(ago(x.foundAt)) + '</div>' +
        (open && x.status !== 'published' ? '<div class="evfed" data-evfed="' + x.id + '"><input data-e="title" value="' + esc(x.title) + '" maxlength="160" placeholder="Event name"><div class="r"><input type="date" data-e="eventDate" value="' + esc(x.eventDate) + '"><input data-e="eventTime" value="' + esc(x.eventTime || '') + '" placeholder="Time (e.g. 7pm – late)"></div><div class="r"><input data-e="location" value="' + esc(x.location || '') + '" placeholder="Venue, town"><input data-e="link" value="' + esc(x.link || '') + '" placeholder="Tickets link"></div><textarea data-e="body" placeholder="About the event">' + esc(x.body || '') + '</textarea></div>' : (open ? '<p class="m" style="white-space:pre-wrap">' + esc(x.body || '') + '</p>' : '')) +
        '<div class="bt">' + (x.status === 'new' ? '<button class="btn primary" type="button" data-evf="pub" data-id="' + x.id + '">✅ Publish</button><button class="btn ghost" type="button" data-evf="preview" data-id="' + x.id + '">👁 Preview</button><button class="btn ghost" type="button" data-evf="open" data-id="' + x.id + '">' + (open ? 'Close' : '✏️ Edit first') + '</button><button class="btn ghost" type="button" data-evf="skip" data-id="' + x.id + '">🙈 Skip</button>'
          : x.status === 'published' ? (post ? '<a class="btn ghost" href="/events/' + encodeURIComponent(post.slug) + '" target="_blank" rel="noopener">👀 View</a>' + rvBtn(post) + '<button class="btn ghost" type="button" data-evf="edit" data-id="' + esc(post.id) + '">✏️ Edit</button>' : '<span class="muted" style="font-size:12.5px">Deleted from the app</span>') + '<button class="btn ghost" type="button" data-evf="tell" data-id="' + x.id + '">📣 Tell the organiser</button>'
          : (x.eventDate >= t ? '<button class="btn ghost" type="button" data-evf="unskip" data-id="' + x.id + '">↩ Back to waiting</button>' : '<span class="muted" style="font-size:12.5px">Date has passed</span>')) + '</div></div></div>';
    };
    var body = '<div class="card"><h3>🔎 Found events</h3><p class="sub">Found on event pages across the web (Eventbrite, Fatsoma, organisers’ sites…). Check the date and venue before publishing — details online can be wrong.</p>' +
      '<div class="chipbar" style="margin-bottom:10px">' + tabs.map(function (x) { return '<button class="chip" type="button" data-evft="' + x[0] + '" aria-pressed="' + (SHOW === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (list.length ? list.map(card).join('') : '<p class="muted">' + (SHOW === 'new' ? 'Nothing waiting. Tap 🔎 Find events now, or wait for tomorrow morning.' : 'Nothing here.') + '</p>') + '</div>';
    return '<div class="evf">' + status + body + settings + '</div>';
  }
  function poll(job) {
    clearInterval(POLL); var n = 0;
    POLL = setInterval(async function () {
      if (++n > 120) { clearInterval(POLL); return; }
      try {
        var r = await X.api('evf-job', { job: job });
        if (r.status === 'done' || r.status === 'error') { clearInterval(POLL); X.toast(r.status === 'done' ? (r.found ? '🔎 ' + r.found + ' new event' + (r.found > 1 ? 's' : '') + ' found' + (r.posted ? ' and posted' : '') : 'No new events this time — try again tomorrow') : r.error); await refreshApp(); await load(); if (X.S.view === 'subs') X.rerender(); }
      } catch (e) { clearInterval(POLL); }
    }, 10000);
  }
  async function refreshApp() { try { var r = await X.api('boot'); X.S.app = r.app || X.S.app; } catch (e) { /* keep what we have */ } }
  function edits(id) { var ed = $('[data-evfed="' + id + '"]'), o = {}; if (!ed) return null; $$('[data-e]', ed).forEach(function (el) { o[el.dataset.e] = el.value; }); return o; }
  async function saveSettings(patch) {
    var s = Object.assign({}, X.S.evf.settings, patch);
    try { X.S.evf = await X.api('evf-settings', { settings: s }); X.toast('⚙️ Saved'); X.rerender(); } catch (e) { X.toast(e.message); }
  }
  function tellSheet(r) {
    var s = X.sheet('<h2>📣 Tell the organiser</h2><p class="muted" style="margin:4px 0 10px">Copy this and send it yourself — by email, Instagram DM or WhatsApp. Nothing is sent by HQ.</p>' +
      '<textarea id="evfT" style="min-height:170px">' + esc(r.text) + '</textarea>' + (r.link ? '<p class="muted" style="font-size:12.5px">Their event page (for their contact details): <a href="' + esc(r.link) + '" target="_blank" rel="noopener">' + esc(r.link.replace(/^https?:\/\//, '').slice(0, 70)) + '</a></p>' : '') +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px"><button class="btn ghost" id="evfX">Close</button><button class="btn primary" id="evfC">📋 Copy message</button></div>');
    $('#evfX', s).onclick = function () { s.remove(); };
    $('#evfC', s).onclick = function () { var v = $('#evfT', s).value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { X.toast('📋 Copied — paste it to the organiser'); }, function () { $('#evfT', s).select(); }); };
  }
  function bind() {
    $$('[data-evft]').forEach(function (b) { b.onclick = function () { SHOW = b.dataset.evft; X.rerender(); }; });
    $$('[data-evfmode]').forEach(function (b) { b.onclick = function () { var on = b.dataset.evfmode === '1'; if (on && !confirm('Post found events automatically? They go live in the app and on the website straight away, marked “not reviewed” until you check them.')) return; saveSettings({ auto: on }); }; });
    $$('[data-evfs]').forEach(function (el) { el.onchange = function () { var p = {}; p[el.dataset.evfs] = el.type === 'checkbox' ? el.checked : +el.value; saveSettings(p); }; });
    $$('[data-evf]').forEach(function (b) {
      b.onclick = async function () {
        var a = b.dataset.evf, id = b.dataset.id;
        if (a === 'open') { OPEN[id] = !OPEN[id]; X.rerender(); return; }
        if (a === 'preview') { if (window.HQCover) window.HQCover.preview(id, null, { action: 'evf-preview', data: { edits: edits(id) || {} } }); return; }
        if (a === 'edit') { var p = (X.S.app || []).filter(function (q) { return q.id === id; })[0]; if (p && X.appEditor) X.appEditor(p); return; }
        b.disabled = true;
        try {
          if (a === 'find') { var r = await X.api('evf-find', {}); X.S.evf.running = true; X.toast('🔎 Looking for Nigerian events — a few minutes. You can leave this page.'); X.rerender(); poll(r.job); return; }
          if (a === 'pub') { var ed = edits(id); var r2 = await X.api('evf-publish', { id: id, edits: ed || {} }); X.S.evf = r2; (X.S.app = X.S.app || []).push(r2.item); delete OPEN[id]; X.toast('✅ Live in the app and on the website'); badge(); X.rerender(); return; }
          if (a === 'skip' || a === 'unskip') { X.S.evf = await X.api('evf-' + a, { id: id }); badge(); X.rerender(); return; }
          if (a === 'tell') { b.disabled = false; tellSheet(await X.api('evf-tell', { id: id })); return; }
          if (a === 'roundup') { var r3 = await X.api('evf-roundup', {}); X.S.evf = r3; X.toast(r3.roundup && r3.roundup.roundup === 'published' ? '📝 This weekend’s events article is live' : '📝 This weekend’s events article is waiting in 📝 SEO Blog'); await refreshApp(); X.rerender(); return; }
        } catch (e) { b.disabled = false; X.toast(e.message); }
      };
    });
    $$('.evf [data-zoom]').forEach(function (im) { im.onclick = function () { window.open(im.src, '_blank'); }; });
  }
  window.HQEvf = { init: function (x) { X = x; css(); }, load: load, html: html, bind: bind, unreviewed: unreviewed, rvBtn: rvBtn, rvPill: rvPill, todayNote: todayNote, reviewCard: reviewCard, badge: badge };
})();
