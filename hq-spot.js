/*
 * ⭐ HQ → Spotlight (admin only): one place to make businesses Featured, Verified and show them on Home & Links.
 * Ticks made here stick — the website sync won't undo them. Changes reach the app on its normal refresh.
 */
(function () {
  'use strict';
  var X = null, L = null, q = '', CD = null, CDTXT = {}, CDNOTE = true, BLOG = {}, BPOLL = null;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return X.esc(s == null ? '' : String(s)); };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
  var photo = function (b) { return b.carImg || b.img; };

  async function view() {
    $('#ttl').textContent = 'Spotlight'; $('#topRight').innerHTML = '';
    if (!L) $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    X.api('cd-get').then(function (r) { CD = r; if (L) draw(); }).catch(function (e) { CD = { err: e.message }; if (L) draw(); });
    var bl = loadBlogs();
    try { L = (await X.api('spot-list')).items; await bl; } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    draw();
  }

  function sw(b, k, on, label, off) {
    return '<button class="spsw' + (on ? ' on' : '') + '" data-k="' + k + '" data-s="' + esc(b.slug) + '" aria-pressed="' + on + '"' + (off ? ' disabled title="' + esc(off) + '"' : '') + '>' + label + '</button>';
  }
  // ✅ what was checked for a Verified business — shown in the navy trust strip on its page in the app
  var VCHK = [['ch', 'Registered with Companies House', 'limited companies — status Active on Companies House'], ['sole', 'Sole trader', 'the owner says they run it as a sole trader — shown in the app as information, without a tick'], ['council', 'Registered with the council', 'food businesses'], ['trading', 'Trading now', 'recent posts, sales or replies'], ['contact', 'Contact confirmed', 'phone, WhatsApp or email answered']];
  function when(d) { return d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }) : ''; }
  function yearOn(d) { var y = new Date(d + 'T12:00:00Z'); y.setUTCFullYear(y.getUTCFullYear() + 1); return y; }
  function due(d) { return d && Date.now() >= yearOn(d).getTime(); }   // a year after the check — same rule as the app and the directory
  function checksLine(b) {
    if (!b.verified) return '';
    var v = b.vchk || {}, got = VCHK.filter(function (c) { return v[c[0]]; });
    return '<div class="spchk' + (got.length ? '' : ' none') + '">' + (got.length ? '✓ ' + got.map(function (c) { return esc(c[1]); }).join(' · ') + (b.vAt ? ' · <b>Last checked ' + esc(when(b.vAt)) + '</b> <span class="muted">' + (due(b.vAt) ? '(app &amp; directory now show the real date)' : '(app &amp; directory show this month until ' + esc(when(yearOn(b.vAt).toISOString().slice(0, 10))) + ')') + '</span>' + (due(b.vAt) ? ' <span style="background:#FFF4D6;color:#8A5A00;border-radius:6px;padding:1px 6px;font-weight:700">⏰ A year since the check — re-check now</span>' : '') : '') : '⚠️ No checks recorded — the app just says “Verified by Auntie Tobi”.') +
      ' <button class="link" data-chk="' + esc(b.slug) + '">' + (got.length ? '✏️ Edit checks' : '➕ Add checks') + '</button></div>';
  }
  function checksSheet(slug) {
    var b = L.filter(function (x) { return x.slug === slug; })[0]; if (!b) return;
    var v = b.vchk || {}, d = new Date(), today = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    var sh = X.sheet('<h2>✅ What did you check?</h2><p class="muted" style="margin:4px 0 12px">' + esc(b.name) + ' — only what you tick shows on its page in the app.</p>' +
      VCHK.map(function (c) { return '<label class="row" style="gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid #EEE;cursor:pointer"><input type="checkbox" data-c="' + c[0] + '"' + (v[c[0]] ? ' checked' : '') + ' style="width:20px;height:20px;margin-top:2px"><span><b>' + esc(c[1]) + '</b><br><span class="muted" style="font-size:12.5px">' + esc(c[2]) + '</span></span></label>'; }).join('') +
      '<label class="lbl" style="margin-top:10px">Date you checked</label><input type="date" id="vcD" value="' + esc(b.vAt || today) + '" max="' + today + '">' +
      '<div class="row" style="gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="vcX">Cancel</button><button class="btn primary" id="vcS">Save</button></div>');
    // a business is either on Companies House or a sole trader, not both
    var one = function (a, b) { var x = sh.querySelector('[data-c="' + a + '"]'); x.onchange = function () { if (x.checked) sh.querySelector('[data-c="' + b + '"]').checked = false; }; };
    one('ch', 'sole'); one('sole', 'ch');
    sh.querySelector('#vcX').onclick = function () { sh.remove(); };
    sh.querySelector('#vcS').onclick = async function () {
      var set = { vchk: {}, vAt: sh.querySelector('#vcD').value || '' };
      sh.querySelectorAll('[data-c]').forEach(function (i) { set.vchk[i.dataset.c] = i.checked; });
      this.disabled = true;
      try { L = (await X.api('spot-set', { slug: slug, set: set })).items; sh.remove(); X.toast('✅ Checks saved'); draw(); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }
  function row(b, opt) {
    opt = opt || {};
    var car = b.featured && b.home, warn = car && !photo(b);
    return '<div class="sprow">' +
      (photo(b) ? '<img src="' + esc(photo(b)) + '" alt="" loading="lazy">' : '<div class="spnoimg">🏪</div>') +
      '<div class="spmain"><div class="spname">' + esc(b.name) + (b.hidden ? ' <span class="muted" style="font-size:12px">· 🙈 hidden</span>' : '') + '</div>' +
      '<div class="muted" style="font-size:12.5px">' + esc([b.cat, (b.loc || '').split(',')[0]].filter(Boolean).join(' · ')) + '</div>' +
      (warn ? '<div class="spwarn">⚠️ No photo, so it won’t show in the carousel. <button class="link" data-photo="' + esc(b.slug) + '">Add a picture</button></div>' : '') +
      '<div class="spsws">' + sw(b, 'featured', b.featured, '⭐ Featured') + sw(b, 'verified', b.verified, '✅ Verified') +
      sw(b, 'home', car, '🏠 Home & Links', b.featured ? '' : 'Make it Featured first') +
      (car ? sw(b, 'pin', b.rank > 0, '📌 Pin first') : '') + (window.HQMkt && window.HQMkt.fromBiz ? '<button class="spmk" data-mkbiz="' + esc(b.slug) + '" title="Add a Marketplace listing filled in from their directory listing">🛍️ Create product</button>' : '') + '</div>' + checksLine(b) + blogLine(b) + '</div>' +
      (opt.move ? '<div class="spmv"><button data-up="' + esc(b.slug) + '" aria-label="Move up"' + (opt.first ? ' disabled' : '') + '>⬆️</button><button data-dn="' + esc(b.slug) + '" aria-label="Move down"' + (opt.last ? ' disabled' : '') + '>⬇️</button></div>' : '') +
      '</div>';
  }
  // 📝 a "meet the business" blog for Business Club members (goes to HQ → 📝 SEO Blog for approval)
  function blogLine(b) {
    if (!b.featured) return '';
    var s = BLOG[b.slug] || {}, w = '<div class="spblog">';
    if (s.status === 'writing') return w + '⏳ Writing their blog post… about 2 minutes.</div>';
    if (s.status === 'review') return w + '📝 Blog waiting for your approval — <a href="#" data-goseo="1">open 📝 SEO Blog</a></div>';
    if (s.status === 'live') return w + '📝 Blog live ✓ ' + new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' · <a href="' + esc(s.url) + '" target="_blank" rel="noopener">View ↗</a> · ' +
      (s.wa ? '<a href="#" data-tell="wa" data-slug="' + esc(b.slug) + '">💬 Tell them on WhatsApp</a> · ' : '') + (s.email ? '<a href="#" data-tell="em" data-slug="' + esc(b.slug) + '">✉️ Email them</a> · ' : '') +
      '<button class="link" data-blog="' + esc(b.slug) + '">✍️ Write another</button></div>';
    return w + (s.status === 'failed' ? '<span style="color:#B91C1C">⚠️ ' + esc(s.error || 'The blog didn’t work.') + '</span> ' : '') + '<button class="btn ghost" style="padding:6px 12px;font-size:13px" data-blog="' + esc(b.slug) + '">📝 ' + (s.status === 'failed' ? 'Try again' : 'Write a blog post') + '</button></div>';
  }
  function tellText(s) { return 'Hi ' + s.name + ' 💚 Auntie Tobi has written a blog post about your business: ' + s.url + ' — feel free to share it with your customers!'; }
  function loadBlogs() { return X.api('seo-bizstate').then(function (r) { BLOG = r.blogs || {}; }).catch(function () {}); }
  function pollBlog(job) {
    clearInterval(BPOLL); var n = 0;
    BPOLL = setInterval(async function () {
      if (++n > 100) { clearInterval(BPOLL); return; }
      try { var r = await X.api('seo-job', { job: job }); if (r.status === 'done' || r.status === 'error') { clearInterval(BPOLL); X.toast(r.status === 'done' ? '📝 The blog is ready — check it in 📝 SEO Blog' : '⚠️ ' + r.error); await loadBlogs(); if ($('#spQ')) draw(); } } catch (e) { clearInterval(BPOLL); }
    }, 8000);
  }
  function list(title, sub, items, opt) {
    return '<h2 style="margin:22px 0 4px">' + title + ' <span class="muted" style="font-weight:600">(' + items.length + ')</span></h2>' + (sub ? '<p class="muted" style="margin:0 0 8px;font-size:13.5px">' + sub + '</p>' : '') +
      (items.length ? '<div class="card" style="padding:4px 14px">' + items.map(function (b, i) { return row(b, opt ? { move: true, first: i === 0, last: i === items.length - 1 } : null); }).join('') + '</div>' : '<p class="muted" style="font-size:13.5px">None yet.</p>');
  }

  // ── 📅 Today's Club actions: Business Club members to post / story today ──
  function capFor(c) {
    var k = c.kind + ':' + c.email; if (CDTXT[k] != null) return CDTXT[k];
    var at = c.ig ? '@' + c.ig : c.name, where = [c.cat, c.loc ? 'in ' + c.loc : ''].filter(Boolean).join(' ');
    return c.kind === 'post' ? 'Support a Nigerian business 💚\n\n' + c.name + (where ? ' — ' + where : '') + '\n\nFollow ' + at + ' and show them some love 🇳🇬✨\n\n#NigeriansInUK #SupportNigerianBusiness #AuntieTobi'
      : 'Support a Nigerian business 💚 ' + at;
  }
  function cdCard(c) {
    var k = c.kind + ':' + c.email, ago = c.last ? Math.round((Date.parse(CD.day) - Date.parse(c.last)) / 864e5) : null;
    return '<div class="cdc' + (c.done ? ' ok' : '') + '"><div class="row" style="gap:12px;align-items:center">' + (c.img ? '<img src="' + esc(c.img) + '" alt="" style="width:64px;height:64px;border-radius:14px;object-fit:cover;flex:none">' : '<div style="width:64px;height:64px;border-radius:14px;background:#DDF5E8;display:flex;align-items:center;justify-content:center;font-size:26px;flex:none">💼</div>') +
      '<div style="flex:1;min-width:0"><b style="font-size:15.5px">' + esc(c.name) + '</b><div class="muted" style="font-size:12.5px">' + esc([c.cat, c.loc].filter(Boolean).join(' · ')) + (c.ig ? ' · @' + esc(c.ig) : ' · <span style="color:#B3261E">no Instagram on their listing</span>') + '</div>' +
      '<div style="font-size:12.5px;margin-top:2px">' + c.n + ' of ' + c.target + ' this week' + (ago != null ? ' · last shared ' + (ago === 0 ? 'today' : ago + ' day' + (ago === 1 ? '' : 's') + ' ago') : ' · not shared yet') + '</div></div></div>' +
      (c.done ? '<div class="row" style="gap:8px;margin-top:8px;align-items:center"><b style="color:#057A44">✅ Done</b><span class="muted" style="font-size:12.5px">— logged in their Club benefits</span><button class="btn link" data-cdundo="' + esc(k) + '">↩️ Not done</button></div>'
        : '<textarea data-cdtxt="' + esc(k) + '" rows="' + (c.kind === 'post' ? 6 : 2) + '" style="margin-top:8px;font-size:13.5px">' + esc(capFor(c)) + '</textarea>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + (c.ig ? '<a class="btn ghost sm" href="https://www.instagram.com/' + encodeURIComponent(c.ig) + '/" target="_blank" rel="noopener">📷 Open their Instagram</a>' : '') +
          '<button class="btn ghost sm" data-cdcopy="' + esc(k) + '">📋 Copy</button><button class="btn primary sm" data-cddone="' + esc(k) + '">✅ Done</button><button class="btn link" data-cdanother="' + esc(k) + '">🔄 Pick another</button></div>') + '</div>';
  }
  function cdHtml() {
    var head = '<h2 style="margin:0 0 4px">📅 Today’s Club actions</h2>';
    if (!CD) return '<div class="card cdbox">' + head + '<p class="muted" style="margin:0">Picking today’s businesses…</p></div>';
    if (CD.err) return '<div class="card cdbox">' + head + '<p class="err" style="margin:0">' + esc(CD.err) + '</p></div>';
    if (!CD.members) return '<div class="card cdbox">' + head + '<p class="muted" style="margin:0">No Business Club members yet — when someone joins, they’ll show up here.</p></div>';
    var all = CD.post.concat(CD.story), dn = all.filter(function (c) { return c.done; }).length;
    var sel = function (kind) { var set = (CD.set || {})[kind] || 'auto', a = (CD.auto || {})[kind] || 1, o = '<option value="auto"' + (set === 'auto' ? ' selected' : '') + '>Auto (' + a + ' today)</option>';
      for (var i = 1; i <= 10; i++) o += '<option value="' + i + '"' + (set === i ? ' selected' : '') + '>' + i + ' a day</option>'; return '<select class="cdn" data-cdn="' + kind + '" title="How many a day">' + o + '</select>'; };
    var sec = function (t, sub, l, kind) { return '<div class="lbl" style="margin:12px 0 6px;font-weight:800;font-size:14px;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span>' + t + ' <span class="muted" style="font-weight:500">' + sub + '</span></span>' + sel(kind) + '</div><div class="cdg">' + l.map(cdCard).join('') + '</div>'; };
    return '<div class="card cdbox">' + head + '<p class="muted" style="margin:0 0 2px;font-size:13px">' + dn + ' of ' + all.length + ' done today · ' + CD.members + ' Club member' + (CD.members === 1 ? '' : 's') + ' · each gets ' + CD.targets.story + ' stories + ' + CD.targets.post + ' reposts a week' +
        (CD.owed.post + CD.owed.story ? ' · still owed this week: ' + CD.owed.post + ' repost' + (CD.owed.post === 1 ? '' : 's') + ', ' + CD.owed.story + ' stor' + (CD.owed.story === 1 ? 'y' : 'ies') : ' · everyone’s had theirs this week 🎉') + '</p>' +
      sec('📲 Business to post', '— repost their post or Reel on our feed', CD.post, 'post') + sec('⭕ Business for story', '— share them on our Story', CD.story, 'story') +
      '<label class="chk" style="margin-top:10px"><input type="checkbox" id="cdNote"' + (CDNOTE ? ' checked' : '') + '> 🔔 Tell the member when I tap ✅ Done</label>' +
      (CD.recent && CD.recent.length ? '<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700;font-size:13.5px">🗓️ Last 7 days</summary>' + CD.recent.map(function (d) { var nm = function (l) { return l.map(function (x) { return (x.done ? '✅ ' : '⏭️ ') + esc(x.name); }).join(', ') || '—'; };
        return '<div style="font-size:13px;padding:4px 0;border-top:1px solid #E5E7EB"><b>' + new Date(d.day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + '</b> · 📲 ' + nm(d.post) + ' · ⭕ ' + nm(d.story) + '</div>'; }).join('') + '</details>' : '') + '</div>';
  }
  function cdFind(k) { var p = k.split(':'), l = CD[p[0]] || []; return l.filter(function (c) { return c.email === p.slice(1).join(':'); })[0]; }
  function cdBind() {
    if (!CD || !CD.post) return;
    $$('[data-cdtxt]').forEach(function (t) { t.oninput = function () { CDTXT[t.dataset.cdtxt] = t.value; }; });
    if ($('#cdNote')) $('#cdNote').onchange = function () { CDNOTE = this.checked; };
    $$('[data-cdcopy]').forEach(function (b) { b.onclick = function () { var c = cdFind(b.dataset.cdcopy), t = capFor(c); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('📋 Copied'); }, function () { X.toast('Couldn’t copy — select the text and copy it'); }); }; });
    var run = async function (b, action, body, msg) { b.disabled = true; try { var r = await X.api(action, body); r.recent = CD.recent; CD = r; draw(); if (msg) X.toast(msg); } catch (e) { b.disabled = false; X.toast(e.message); } };
    $$('[data-cddone]').forEach(function (b) { b.onclick = function () { var c = cdFind(b.dataset.cddone); run(b, 'cd-done', { kind: c.kind, email: c.email, on: true, notify: CDNOTE }, '✅ Logged in ' + c.name + '’s Club benefits' + (CDNOTE ? ' — they’ve been told' : '')); }; });
    $$('[data-cdundo]').forEach(function (b) { b.onclick = function () { var c = cdFind(b.dataset.cdundo); run(b, 'cd-done', { kind: c.kind, email: c.email, on: false }, '↩️ Taken back off their benefits'); }; });
    $$('[data-cdn]').forEach(function (sl) { sl.onchange = function () { var v = sl.value; run(sl, 'cd-count', { kind: sl.dataset.cdn, n: v === 'auto' ? 'auto' : +v }, v === 'auto' ? '⚙️ Back to Auto — it adds more when members are behind' : '⚙️ ' + v + ' a day from now on'); }; });
    $$('[data-cdanother]').forEach(function (b) { b.onclick = function () { var c = cdFind(b.dataset.cdanother); run(b, 'cd-another', { kind: c.kind, email: c.email }, '🔄 Picked another business'); }; });
  }
  function draw() {
    var vis = L.filter(function (b) { return !b.hidden; });
    var car = vis.filter(function (b) { return b.featured && b.home; });
    var pinned = car.filter(function (b) { return b.rank > 0; }).sort(function (a, b) { return a.rank - b.rank; });
    var turns = car.filter(function (b) { return !(b.rank > 0); });
    var live = pinned.concat(turns).filter(photo);
    var featOff = L.filter(function (b) { return b.featured && !b.home; });
    var ver = L.filter(function (b) { return b.verified; });
    var found = q ? L.filter(function (b) { return norm(b.name).indexOf(norm(q)) > -1 || norm(b.slug).indexOf(norm(q)) > -1; }).slice(0, 8) : [];

    var h = '<div class="wrap" style="max-width:900px">' + css() + cdHtml() +
      '<p class="muted" style="margin:0 0 12px">Make a business <b>Featured</b>, <b>Verified</b> or show it in the <b>Home & Links</b> carousel. Your choices stick, even when the website syncs. The app picks them up within a few minutes.</p>' +
      '<div class="card" style="padding:12px 14px"><input id="spQ" type="search" placeholder="🔎 Find a business by name…" value="' + esc(q) + '" style="width:100%" autocomplete="off">' +
      (q ? (found.length ? found.map(function (b) { return row(b); }).join('') : '<p class="muted" style="margin:10px 0 2px">No business called that — check the spelling.</p>') : '') + '</div>' +
      '<h2 style="margin:22px 0 8px">👀 Preview <span class="muted" style="font-weight:600;font-size:14px">— the Home & Links carousel, in order</span></h2>' +
      (live.length ? '<div class="spprev">' + live.map(function (b, i) { return '<div class="spcard"><img src="' + esc(photo(b)) + '" alt=""><div><b>' + esc(b.name) + '</b><span>' + (b.rank > 0 ? '📌 ' + (i + 1) : '🔀 takes turns') + '</span></div></div>'; }).join('') + '</div>' : '<p class="muted">Nothing in the carousel yet.</p>') +
      list('📌 Pinned to the front', 'Always shown first, in this order. Use ⬆️ ⬇️ to change it.', pinned, true) +
      list('🔀 On Home & Links, taking turns', 'Shown after the pinned ones, in a new order each time so everyone gets seen.', turns) +
      list('⭐ Featured, not on Home & Links', 'Still Featured everywhere else in the app (gold card, full details, photos).', featOff) +
      list('✅ Verified', '', ver) + '</div>';
    $('#view').innerHTML = h;
    cdBind();
    $$('[data-mkbiz]').forEach(function (bt) { bt.onclick = function () { window.HQMkt.fromBiz(bt.dataset.mkbiz, bt); }; });
    $$('[data-blog]').forEach(function (bt) {
      bt.onclick = async function () {
        var sl = bt.dataset.blog, s = BLOG[sl] || {};
        if (!confirm((s.status === 'live' ? 'Write another blog post about this business? ' : 'Write a blog post about this business? ') + 'It uses only the facts in their listing and waits in 📝 SEO Blog for your approval.')) return;
        bt.disabled = true;
        try { var r = await X.api('seo-biz', { slug: sl }); BLOG[sl] = Object.assign({}, s, { status: 'writing' }); X.toast('✍️ Writing a blog about ' + r.topic + ' — about 2 minutes'); draw(); pollBlog(r.job); }
        catch (e) { X.toast(e.message); bt.disabled = false; }
      };
    });
    $$('[data-tell]').forEach(function (a) {
      a.onclick = function (ev) {
        ev.preventDefault(); var s = BLOG[a.dataset.slug] || {}, t = tellText(s);
        if (a.dataset.tell === 'wa') window.open('https://wa.me/' + encodeURIComponent(s.wa) + '?text=' + encodeURIComponent(t), '_blank', 'noopener');
        else location.href = 'mailto:' + encodeURIComponent(s.email) + '?subject=' + encodeURIComponent('Your business on the Auntie Tobi blog 💚') + '&body=' + encodeURIComponent(t + '\n\nAuntie Tobi');
      };
    });
    $$('[data-goseo]').forEach(function (a) { a.onclick = function (ev) { ev.preventDefault(); var n = document.querySelector('[data-nav="seo"]'); if (n) n.click(); }; });

    var qi = $('#spQ'); qi.oninput = function () { q = qi.value; var p = qi.selectionStart; draw(); var n = $('#spQ'); n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} };
    $$('.spsw').forEach(function (b) {
      b.onclick = async function () {
        if (b.disabled) return;
        var set = {}; set[b.dataset.k] = b.getAttribute('aria-pressed') !== 'true';
        if (b.dataset.k === 'home' && set.home === false && !confirm('Take it off the Home & Links carousel? It stays Featured.')) return;
        if (b.dataset.k === 'featured' && set.featured === false && !confirm('Remove Featured? It also comes off the Home & Links carousel.')) return;
        b.disabled = true;
        try { L = (await X.api('spot-set', { slug: b.dataset.s, set: set })).items; X.toast(msg(b.dataset.k, set[b.dataset.k])); draw(); if (b.dataset.k === 'verified' && set.verified) checksSheet(b.dataset.s); }
        catch (e) { b.disabled = false; X.toast(e.message); }
      };
    });
    var move = async function (slug, d) {
      var order = pinned.map(function (b) { return b.slug; }), i = order.indexOf(slug), j = i + d;
      if (i < 0 || j < 0 || j >= order.length) return;
      order[i] = order[j]; order[j] = slug;
      try { L = (await X.api('spot-order', { slugs: order })).items; draw(); } catch (e) { X.toast(e.message); }
    };
    $$('[data-up]').forEach(function (b) { b.onclick = function () { move(b.dataset.up, -1); }; });
    $$('[data-dn]').forEach(function (b) { b.onclick = function () { move(b.dataset.dn, 1); }; });
    $$('[data-chk]').forEach(function (b) { b.onclick = function () { checksSheet(b.dataset.chk); }; });
    $$('[data-photo]').forEach(function (b) { b.onclick = function () { if (window.HQOpenBiz) window.HQOpenBiz(b.dataset.photo, function () { L = null; view(); }); }; });
  }
  function msg(k, on) {
    return { featured: on ? '⭐ Featured' : 'No longer Featured', verified: on ? '✅ Verified' : 'Verified badge removed', home: on ? '🏠 Added to Home & Links' : 'Taken off Home & Links', pin: on ? '📌 Pinned to the front' : 'Unpinned — it takes turns now' }[k];
  }
  function css() {
    return '<style>.cdbox{padding:14px 16px;margin-bottom:16px;border:2px solid #DDF5E8}.cdg{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}.cdc{border:1px solid #E5E7EB;border-radius:14px;padding:12px;background:#fff}.cdc.ok{background:#F2FBF6;border-color:#DDF5E8}.cdn{width:auto!important;flex:0 0 auto;min-width:0;font:inherit;font-size:13px;font-weight:700;padding:4px 8px;border:1px solid #DDF5E8;border-radius:999px;background:#F2FBF6;color:#057A44;text-transform:none;letter-spacing:0}.sprow{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line,#ECE7DC)}.card>.sprow:first-child,.card input+.sprow{border-top:0}.card input+.sprow{margin-top:8px}' +
      '.sprow img,.spnoimg{width:56px;height:56px;border-radius:10px;object-fit:cover;flex-shrink:0;background:#F1EEE6}.spnoimg{display:flex;align-items:center;justify-content:center;font-size:24px}' +
      '.spblog{margin-top:8px;font-size:13px;display:flex;gap:4px;align-items:center;flex-wrap:wrap}.spmain{flex:1;min-width:0}.spname{font-weight:800;font-size:15px}.spsws{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
      '.spmk{border:1.5px dashed #057A44;background:#F2FAF5;color:#057A44;border-radius:20px;padding:6px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:0}.spmk:disabled{opacity:.6}' +
      '.spsw{border:1.5px solid #D9D3C5;background:#fff;color:#4B5563;border-radius:20px;padding:6px 12px;font:inherit;font-size:13px;font-weight:700;cursor:pointer;min-height:0}' +
      '.spsw.on{background:#057A44;border-color:#057A44;color:#fff}.spsw[data-k=featured].on{background:#0F1E36;border-color:#0F1E36;color:#FFB81C}.spsw[data-k=pin].on{background:#FFB81C;border-color:#FFB81C;color:#0F1E36}.spsw:disabled{opacity:.45;cursor:not-allowed}' +
      '.spchk{margin-top:8px;font-size:12.5px;background:#F0F7F3;color:#0F1E36;border-radius:8px;padding:6px 9px}.spchk.none{background:#FFF4D6;color:#7A5300}.spchk .link{font-weight:800;color:#057A44;background:none;border:0;padding:0;cursor:pointer;font:inherit;margin-left:4px}.spwarn{margin-top:6px;font-size:13px;background:#FFF4D6;color:#7A5300;border-radius:8px;padding:6px 9px}.spwarn .link{font-weight:800;color:#7A5300;text-decoration:underline;background:none;border:0;padding:0;cursor:pointer;font:inherit}' +
      '.spmv{display:flex;flex-direction:column;gap:4px}.spmv button{border:1px solid #E2DDD0;background:#fff;border-radius:8px;padding:4px 7px;cursor:pointer;min-height:0}.spmv button:disabled{opacity:.3}' +
      '.spprev{display:flex;gap:10px;overflow-x:auto;padding-bottom:6px}.spcard{flex:0 0 150px;background:#fff;border:1.5px solid #FFB81C;border-radius:12px;overflow:hidden}.spcard img{width:100%;height:110px;object-fit:cover;display:block;background:#0F1E36}' +
      '.spcard div{padding:7px 9px}.spcard b{display:block;font-size:13px;line-height:1.25}.spcard span{font-size:11.5px;color:#6B7280}</style>';
  }

  window.HQSpot = { init: function (x) { X = x; }, view: view };
})();
