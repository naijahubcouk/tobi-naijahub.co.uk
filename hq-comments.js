/*
 * Auntie Tobi HQ — 💬 Comments on articles and news (website + app).
 * New comments are live straight away; ones with links, phone numbers or rude words are held here first.
 * Keep / Hide / Show / Delete / Reply as Auntie Tobi / Approve. 🔔 phone alerts for each new comment (OneSignal, this phone).
 * HQ calls HQCm.init({ api, toast, esc }) once; HQCm.view() draws the #cm page; HQCm.today() fills #todayCm; HQCm.badge() updates #nCm.
 */
(function () {
  'use strict';
  var X = null, D = null, TAB = 'new', OPEN = {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function ago(iso) {
    var s = (Date.now() - new Date(iso)) / 1000;
    if (s < 3600) return Math.max(1, Math.floor(s / 60)) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function css() {
    return '<style>.cmw{max-width:900px}.cmc{background:#fff;border:1px solid #ECEDF1;border-radius:14px;padding:12px 14px;margin-bottom:10px}.cmc.held{border-color:#FCD34D;background:#FFFBEB}.cmc.hidden{opacity:.65}' +
      '.cmh{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.cmh b{color:#0F1E36}.cmh small{color:#6B7280;font-weight:600}.cmt{margin:6px 0 8px;white-space:pre-line;line-height:1.5;color:#1F2937}' +
      '.cma{font-size:12.5px;color:#057A44;font-weight:700;text-decoration:none}.cmb{display:flex;gap:6px;flex-wrap:wrap}.cmpill{font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 9px}' +
      '.cmpill.new{background:#DBEAFE;color:#1E40AF}.cmpill.held{background:#FEF3C7;color:#92400E}.cmpill.hidden{background:#F1F5F9;color:#475569}.cmrep{margin:8px 0 6px 10px;border-left:3px solid #57C88C;background:#F3FAF6;border-radius:0 10px 10px 0;padding:6px 10px;font-size:14px}' +
      '.cmtabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.cmtabs button{border:1.5px solid #DDD6C6;background:#fff;border-radius:999px;padding:6px 13px;font:inherit;font-weight:800;font-size:13.5px;cursor:pointer}.cmtabs button.on{background:#0F1E36;color:#FFB81C;border-color:#0F1E36}' +
      '.cmalert{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:12px;padding:10px 12px;margin-bottom:12px}</style>';
  }
  async function load() { D = await X.api('cm-get', {}); badge(D); return D; }
  function badge(d) { var n = document.getElementById('nCm'); if (n) n.textContent = (d && d.toReview) || ''; }
  async function view() {
    $('#ttl').textContent = 'Comments'; $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap cmw">' + css() + '<p class="muted">Loading…</p></div>';
    try { await load(); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    draw();
  }
  function lists() {
    var it = D.items || [];
    return { new: it.filter(function (c) { return !c.reviewed && c.status !== 'hidden'; }).sort(function (a, b) { return (b.status === 'held') - (a.status === 'held'); }), all: it, hidden: it.filter(function (c) { return c.status === 'hidden'; }) };
  }
  function row(c) {
    var pill = c.status === 'held' ? '<span class="cmpill held">⏳ Waiting — not live yet</span>' : c.status === 'hidden' ? '<span class="cmpill hidden">🙈 Hidden</span>' : !c.reviewed ? '<span class="cmpill new">New · live</span>' : '';
    return '<div class="cmc ' + c.status + '"><div class="cmh"><b>' + esc(c.name) + '</b><small>' + esc(ago(c.at)) + '</small>' + pill + '</div>' +
      '<a class="cma" href="/articles/' + encodeURIComponent(c.slug) + '#comments" target="_blank" rel="noopener">on “' + esc(c.title) + '” ↗</a><div class="cmt">' + esc(c.text) + '</div>' +
      (c.reply ? '<div class="cmrep"><b>💚 Your reply:</b> ' + esc(c.reply.text) + '</div>' : '') +
      (OPEN[c.id] ? '<div style="display:grid;gap:6px;margin:6px 0"><textarea data-cmr="' + c.id + '" rows="3" maxlength="1000" placeholder="Reply as Auntie Tobi…">' + esc(c.reply ? c.reply.text : '') + '</textarea><div class="cmb"><button class="btn primary sm" type="button" data-cm="reply" data-id="' + c.id + '">💚 Post reply</button><button class="btn ghost sm" type="button" data-cmopen="' + c.id + '">Cancel</button></div></div>' : '') +
      '<div class="cmb">' + (c.status === 'held' ? '<button class="btn primary sm" type="button" data-cm="approve" data-id="' + c.id + '">✅ Approve — make it live</button>' : '') +
      (c.status === 'live' && !c.reviewed ? '<button class="btn primary sm" type="button" data-cm="keep" data-id="' + c.id + '">✅ Keep</button>' : '') +
      (c.status === 'hidden' ? '<button class="btn ghost sm" type="button" data-cm="show" data-id="' + c.id + '">👁 Show again</button>' : '<button class="btn ghost sm" type="button" data-cm="hide" data-id="' + c.id + '">🙈 Hide</button>') +
      (OPEN[c.id] ? '' : '<button class="btn ghost sm" type="button" data-cmopen="' + c.id + '">💬 ' + (c.reply ? 'Edit reply' : 'Reply') + '</button>') +
      '<button class="btn ghost sm" type="button" data-cm="delete" data-id="' + c.id + '" style="color:#B91C1C">🗑️ Delete</button></div></div>';
  }
  function draw() {
    var L = lists(), list = L[TAB] || [];
    var alert = '<div class="cmalert"><span style="font-size:20px">🔔</span><div class="grow" style="flex:1"><b>Phone alerts</b><div class="muted" style="font-size:13px">' + (D.alertsOn ? 'On — this account gets a notification for every new comment.' : 'Get a notification on this phone or computer for every new comment.') + '</div></div>' +
      (D.alertsOn ? '<button class="btn ghost sm" type="button" data-cmal="test">Send a test</button><button class="btn ghost sm" type="button" data-cmal="off">Turn off</button>' : '<button class="btn primary sm" type="button" data-cmal="on">🔔 Turn on alerts</button>') + '</div>';
    $('#view').innerHTML = '<div class="wrap cmw">' + css() +
      '<div class="card" style="margin-bottom:12px"><h3 style="margin-top:0">💬 Comments on articles &amp; news</h3><p class="sub" style="margin-bottom:0">Comments go live straight away. Ones with links, phone numbers or rude words wait here first (⏳). Keep the good ones, hide or delete the rest, or reply as Auntie Tobi.</p></div>' + alert +
      '<div class="cmtabs">' + [['new', '🔔 To review', L.new.length], ['all', '💬 All', L.all.length], ['hidden', '🙈 Hidden', L.hidden.length]].map(function (t) { return '<button type="button" data-cmtab="' + t[0] + '" class="' + (TAB === t[0] ? 'on' : '') + '">' + t[1] + ' (' + t[2] + ')</button>'; }).join('') +
      (TAB === 'new' && L.new.some(function (c) { return c.status === 'live'; }) ? '<button type="button" data-cm="all-keep" data-id="*" style="margin-left:auto">✅ Keep all live ones</button>' : '') + '</div>' +
      (list.length ? list.map(row).join('') : '<p class="muted">' + (TAB === 'new' ? 'All caught up — no new comments. 💚' : 'Nothing here yet.') + '</p>') + '</div>';
  }
  async function act(id, op, text) {
    try { D = await X.api('cm-act', { id: id, op: op, text: text || '' }); badge(D); delete OPEN[id]; draw(); X.toast({ keep: '✅ Kept', approve: '✅ It’s live', hide: '🙈 Hidden from the article', show: '👁 Showing again', delete: '🗑️ Deleted', reply: '💚 Reply posted', 'all-keep': '✅ All kept' }[op] || 'Done'); }
    catch (e) { X.toast(e.message); }
  }
  // 🔔 this phone/computer gets a push for every new comment (OneSignal — same set-up as Business Studio reminders)
  var OSP = null;
  function os() {
    if (OSP) return OSP;
    OSP = new Promise(function (resolve, reject) {
      var t = setTimeout(function () { OSP = null; reject(new Error('Alerts couldn’t start here. They work on the live auntietobi.co.uk site in a browser that allows notifications (on iPhone: add HQ to your home screen first).')); }, 15000);
      window.OneSignalDeferred = window.OneSignalDeferred || [];
      window.OneSignalDeferred.push(async function (O) { try { await O.init({ appId: '34d14bd0-a5fe-40c4-9b8e-56c1f178cebe', serviceWorkerPath: 'sw.js', serviceWorkerParam: { scope: '/' }, notifyButton: { enable: false } }); clearTimeout(t); resolve(O); } catch (e) { clearTimeout(t); OSP = null; reject(new Error('Alerts only work on the live Auntie Tobi site.')); } });
      var s = document.createElement('script'); s.src = 'https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js'; s.defer = true; s.onerror = function () { clearTimeout(t); OSP = null; reject(new Error('Couldn’t load notifications. Check your connection.')); }; document.head.appendChild(s);
    });
    return OSP;
  }
  async function alerts(op) {
    try {
      if (op === 'on') {
        if (!('Notification' in window)) throw new Error('This browser can’t show notifications. On iPhone, add HQ to your home screen first, then turn alerts on from there.');
        var O = await os(); await O.Notifications.requestPermission();
        if (!O.Notifications.permission) throw new Error('Notifications are blocked for this site — allow them in your browser settings, then try again.');
        await O.login(D.pushId);
      }
      D = await X.api('cm-alerts', { op: op }); draw();
      X.toast(op === 'on' ? '🔔 Alerts on — you’ll get a notification for each new comment' : op === 'test' ? '🔔 Test sent — it should arrive in a few seconds' : 'Alerts off');
    } catch (e) { X.toast(e.message); }
  }
  document.addEventListener('click', function (e) {
    if (!X || !e.target.closest) return;
    var g = e.target.closest('[data-cmgo]'); if (g) { var nv = document.querySelector('.side-nav [data-nav="cm"]'); if (nv) nv.click(); return; }
    var t = e.target.closest('[data-cmtab]'); if (t) { TAB = t.dataset.cmtab; draw(); return; }
    var o = e.target.closest('[data-cmopen]'); if (o) { var id = o.dataset.cmopen; OPEN[id] = !OPEN[id]; draw(); var ta = document.querySelector('[data-cmr="' + id + '"]'); if (ta) ta.focus(); return; }
    var al = e.target.closest('[data-cmal]'); if (al) { alerts(al.dataset.cmal); return; }
    var b = e.target.closest('[data-cm]'); if (!b) return;
    var op = b.dataset.cm, cid = b.dataset.id;
    if (op === 'delete' && !confirm('Delete this comment for good?')) return;
    if (op === 'reply') { var r = document.querySelector('[data-cmr="' + cid + '"]'); return act(cid, 'reply', r ? r.value : ''); }
    act(cid, op);
  });
  // 🏠 Today: "3 new comments to review"
  async function today() {
    var el = document.getElementById('todayCm'); if (!el) return;
    try { var c = await X.api('cm-count', {}); badge(c); var n = c.toReview || 0;
      el.innerHTML = n ? '<div class="evfnote"><span style="font-size:22px">💬</span><div class="grow"><b>' + n + ' new comment' + (n > 1 ? 's' : '') + ' to review</b>' + (c.held ? ' — ' + c.held + ' waiting before going live' : '') + '</div><button class="btn primary sm" type="button" data-cmgo="1">Check comments</button></div>' : '';
    } catch (e) { el.innerHTML = ''; }
  }
  window.HQCm = { init: function (x) { X = x; }, view: view, today: today, badge: function () { X.api('cm-count', {}).then(badge).catch(function () {}); } };
})();
