/*
 * Auntie Tobi HQ — 📝 SEO Blog: one evergreen, search-friendly article a day for www.auntietobi.co.uk/articles
 *  • ⚙️ daily writer: on/off, how many a day, from what time, approval first or publish automatically
 *  • ✅ waiting for approval: read, edit (incl. Google title + description), publish or discard
 *  • 🗂️ topic bank: queue (in order), ideas (AI suggests), published (re-check every 6 months), skipped
 *   HQSeo.init({ api, toast, esc })   HQSeo.view()
 */
(function () {
  'use strict';
  var X = null, D = null, TAB = 'queue', OPEN = {}, POLL = null;
  // 📅 dated topics: written on their day (UK), ahead of the rest; never before
  function ukDay() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function niceDue(d) { var t = new Date(d + 'T12:00:00Z'); return t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function nextUp(list) { var d = ukDay(), q = list.filter(function (t) { return t.status === 'queued'; }); return q.filter(function (t) { return t.due && t.due <= d; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; })[0] || q.filter(function (t) { return !t.due; })[0]; }
  document.addEventListener('change', function (e) { var el = e.target.closest && e.target.closest('[data-due]'); if (!el) return; call('seo-topic', { id: el.dataset.due, op: 'edit', topic: { due: el.value || '' } }, el.value ? '📅 It goes out on ' + niceDue(el.value) : 'Date removed'); });
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function css() {
    if ($('#seoCss')) return;
    var st = document.createElement('style'); st.id = 'seoCss';
    st.textContent = '.seo{display:grid;gap:16px;max-width:980px}.seo h3{margin:0 0 4px;font-size:17px}.seo .sub{color:var(--muted);font-size:13.5px;margin:0 0 12px}' +
      '.seost{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.seost .big{font-size:15px;flex:1;min-width:220px}.seost .big b{color:#047857}' +
      '.seoset{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}.seoset label{font-size:12.5px;font-weight:700;color:var(--muted);display:block;margin-bottom:4px}' +
      '.seotog{display:flex !important;gap:8px;align-items:center;font-weight:600;margin:0}.seotog input{width:18px !important;height:18px;margin:0;flex:none}' +
      '.seod{border:1px solid var(--line);border-radius:14px;margin-bottom:10px;background:#fff;overflow:hidden}.seodh{display:flex;gap:12px;padding:10px;align-items:center;flex-wrap:wrap}.seodh img,.seodh .ph{width:84px;height:84px;border-radius:10px;object-fit:cover;flex:none;background:#ECFDF5;display:flex;align-items:center;justify-content:center;font-size:30px}' +
      '.seodh .nm{flex:1;min-width:200px}.seodh .nm b{display:block;font-size:15px}.seodh .nm small{display:block;color:var(--muted);font-size:13px;margin-top:2px}' +
      '.seoed{display:grid;gap:8px;padding:12px;border-top:1px dashed var(--line);background:#FAFBFC}.seoed label{font-size:12.5px;font-weight:700;color:var(--muted);margin:0;display:flex;justify-content:space-between}.seoed textarea{min-height:360px;font-size:14px;line-height:1.5}' +
      '.seoed .cnt.bad{color:#B91C1C}.gsn{border:1px solid var(--line);border-radius:10px;padding:12px 14px;background:#fff;font-family:Arial,sans-serif}.gsn i{display:block;font-style:normal;color:#202124;font-size:12px}.gsn b{display:block;color:#1A0DAB;font-size:18px;font-weight:400;margin:2px 0;line-height:1.3}.gsn span{color:#4D5156;font-size:13.5px;line-height:1.5}' +
      '.seotabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.seotabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 14px;cursor:pointer;font:inherit;font-size:13.5px;font-weight:700}.seotabs button.on{background:#102A43;color:#fff;border-color:#102A43}' +
      '.seot{display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:12px;margin-bottom:6px;background:#fff;flex-wrap:wrap}.seot .nm{flex:1;min-width:200px}.seot .nm b{display:block;font-size:14.5px}.seot .nm small{display:block;color:var(--muted);font-size:12.5px}' +
      '.seot .n{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--gold);color:#102A43;font-weight:800;font-size:13px;flex:none}' +
      '.seoic{border:1px solid var(--line);background:#fff;border-radius:8px;min-width:34px;height:34px;padding:0 8px;cursor:pointer;font-size:14px;flex:none}.seoic:disabled{opacity:.35;cursor:default}' +
      '.seopill{display:inline-block;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:#F1F5F9;color:#475569;margin-left:6px;vertical-align:middle}.seopill.w{background:#FEF3C7;color:#92400E}.seopill.r{background:#FEE2E2;color:#991B1B}.seopill.g{background:#DCFCE7;color:#166534}' +
      '.seoup{display:inline-flex !important;align-items:center;gap:6px;border:1.5px dashed #059669;color:#047857;background:#F0FDF4;border-radius:10px;padding:8px 12px;font-weight:700;font-size:13.5px;cursor:pointer;margin:0 !important}.seoup input{display:none}' +
      '.seosh{position:fixed;inset:0;z-index:300;background:rgba(2,8,23,.45);display:flex;align-items:center;justify-content:center;padding:16px}.seoshb{background:#fff;border-radius:16px;padding:20px;width:min(620px,100%);max-height:92vh;overflow:auto;box-shadow:0 30px 60px -20px rgba(2,8,23,.5)}.seoshb label{display:block;font-size:12.5px;font-weight:700;color:var(--muted);margin:8px 0 4px}' +
      '.seogal{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}.seogi img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;border:1px solid var(--line);display:block}.seogi{position:relative}.seogt{position:absolute;top:4px;right:4px;display:flex;gap:4px}.seogt .seoic{min-width:28px;height:28px;padding:0 6px;background:rgba(255,255,255,.92)}.seogi input{margin-top:4px;font-size:12.5px;padding:6px 8px}' +
      '.seosend{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-top:1px dashed var(--line);background:#FFFBEB;font-size:13.5px}' +
      '.seoadd{display:grid;grid-template-columns:2fr 1fr 1fr auto;gap:8px;margin-top:10px}@media(max-width:760px){.seoadd{grid-template-columns:1fr}}';
    document.head.appendChild(st);
  }
  function imgOf(p) { return p.imgId ? '/.netlify/functions/app-content?img=' + encodeURIComponent(p.imgId) : ''; }
  function catName(slug) { var c = (D.dirCats || []).filter(function (x) { return x.slug === slug; })[0]; return c ? c.name : ''; }
  function count(st) { return D.topics.filter(function (t) { return st.indexOf(t.status) >= 0; }).length; }
  function day(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }

  function statusCard() {
    var s = D.settings, next = nextUp(D.topics), writing = D.topics.filter(function (t) { return t.status === 'writing'; })[0];
    var line = !s.on ? '⏸️ The daily writer is <b>off</b>.' : writing ? '⏳ Writing now: <b>' + esc(writing.phrase) + '</b> — this takes a couple of minutes.' :
      'Today: <b>' + D.today.n + ' of ' + s.perDay + '</b> written. ' + (next ? 'Next: <b>' + esc(next.phrase) + '</b>' + (D.today.n < s.perDay ? ' — from ' + s.hour + ':00 (UK time).' : ' — tomorrow from ' + s.hour + ':00.') : '<span style="color:#B91C1C">The queue is empty — add or suggest topics below.</span>');
    return '<div class="card"><div class="seost"><div class="big">' + line + '</div><button class="btn primary" type="button" data-act="write"' + (next && !writing ? '' : ' disabled') + '>✍️ Write the next one now</button></div>' +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Each article checks GOV.UK, NHS, Citizens Advice and MoneyHelper, gets a cover picture, and ' + (s.auto ? 'goes live straight away.' : 'waits for you below — you get an email when it’s ready.') + '</p></div>';
  }
  function settingsCard() {
    var s = D.settings, hours = []; for (var h = 5; h <= 20; h++) hours.push(h);
    return '<div class="card"><h3>⚙️ Daily writer</h3><p class="sub">2 a day, each with its own cover picture, posted by themselves to the website and the app. Check them under Live — you can edit any article or its picture.</p><div class="seoset">' +
      '<div><label>Daily writer</label><label class="seotog"><input type="checkbox" data-s="on"' + (s.on ? ' checked' : '') + '> Write articles every day</label></div>' +
      '<div><label>Articles a day</label><select data-s="perDay">' + [1, 2, 3].map(function (n) { return '<option value="' + n + '"' + (s.perDay === n ? ' selected' : '') + '>' + n + ' a day' + (n === 2 ? ' (recommended)' : '') + '</option>'; }).join('') + '</select></div>' +
      '<div><label>Start writing from</label><select data-s="hour">' + hours.map(function (n) { return '<option value="' + n + '"' + (s.hour === n ? ' selected' : '') + '>' + (n < 10 ? '0' : '') + n + ':00 (UK)</option>'; }).join('') + '</select></div>' +
      '<div><label>When it’s written</label><select data-s="auto"><option value="0"' + (s.auto ? '' : ' selected') + '>✅ Wait for my approval</option><option value="1"' + (s.auto ? ' selected' : '') + '>🚀 Publish automatically</option></select></div></div></div>';
  }
  // 📋 business blog extras from the Spotlight writer: keywords, picture text, link ideas, Instagram caption, missing details
  function bizExtras(p) {
    var x = (D.bizx || {})[p.id]; if (!x) return '';
    var li = function (a) { return a && a.length ? '<ul style="margin:4px 0 8px;padding-left:20px">' + a.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '<p class="muted" style="margin:4px 0 8px">—</p>'; };
    return '<details class="seox" style="margin:6px 10px 10px;border:1px solid var(--line);border-radius:12px;padding:8px 12px;background:#FCFCFD"><summary style="cursor:pointer;font-weight:800">📋 Keywords, Instagram caption &amp; ' + (x.kind === 'moving' ? 'fact-check' : 'missing details') + (x.kind !== 'moving' && x.missing && x.missing.length ? ' <span class="seopill" style="background:#FEF3C7;color:#92400E">⚠️ ' + x.missing.length + ' missing</span>' : '') + '</summary>' +
      '<div style="font-size:14px;margin-top:8px"><b>🔑 Main keyword:</b> ' + esc(x.keyword || '—') + '<br><b>Other keywords:</b> ' + esc((x.keywords || []).join(' · ') || '—') +
      '<br><b>🖼️ Picture text (alt):</b> ' + esc(x.alt || '—') +
      '<div style="margin-top:8px"><b>🔗 Internal link ideas</b>' + li(x.links) + '</div>' +
      (x.kind === 'moving' ? '<div><b>🔍 Left out — couldn’t be checked online</b><div class="muted" style="font-size:13px">If you know one is real, add it yourself before approving.</div>' + li(x.missing) + '</div>' : '<div><b>⚠️ Missing details to ask the owner for</b>' + li(x.missing) + '</div>') +
      '<div><b>📸 Instagram caption</b><textarea readonly rows="5" style="width:100%;margin:4px 0;font-size:13.5px">' + esc(x.caption || '') + '</textarea><button class="btn ghost sm" type="button" data-copytxt="' + esc(x.caption || '') + '">📋 Copy caption</button></div></div></details>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-copytxt]'); if (!b) return;
    var t = b.getAttribute('data-copytxt'), done = function () { X.toast('📋 Copied'); };
    try { navigator.clipboard.writeText(t).then(done, function () { var ta = b.previousElementSibling; if (ta && ta.select) { ta.removeAttribute('readonly'); ta.select(); document.execCommand('copy'); ta.setAttribute('readonly', ''); done(); } }); } catch (x) {}
  });
  // 🗓️ drafts with a publish time
  function schedCard() {
    var SC = (D.sched && D.sched.by) || {}, list = D.review.filter(function (p) { return SC[p.id]; }).sort(function (a, b) { return SC[a.id].at.localeCompare(SC[b.id].at); });
    var bad = window.HQSched ? window.HQSched.failed(D.sched && D.sched.failed) : '';
    if (!list.length && !bad) return '';
    return '<div class="card"><h3>🗓️ Scheduled (' + list.length + ')</h3><p class="sub">These go live by themselves at their time (UK time). Edit and 💾 Save before then to change what goes out.</p>' + bad + list.map(function (p) {
      var img = imgOf(p);
      return '<div class="seod"><div class="seodh">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<span class="ph">📝</span>') + '<div class="nm"><b>' + esc(p.title) + '</b><small>🔎 ' + esc((p.seo || {}).phrase || '') + ' · ' + esc(p.category) + '</small></div>' +
        '<button class="btn ghost" type="button" data-act="preview" data-id="' + p.id + '">👁 Preview</button><button class="btn ghost" type="button" data-pubedit="' + p.id + '">✏️ Edit</button>' + (window.HQOpen ? window.HQOpen.btn(p.id) : '') + (window.HQSched ? window.HQSched.btns(p.id, 'seo', SC[p.id]) : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function reviewCard() {
    var SC = (D.sched && D.sched.by) || {}, all = D, sc = schedCard();
    D = Object.assign({}, D, { review: D.review.filter(function (p) { return !SC[p.id]; }) });   // scheduled drafts have their own card
    try { return sc + reviewCardInner(); } finally { D = all; }
  }
  function reviewCardInner() {
    if (!D.review.length) return '<div class="card"><h3>✅ Waiting for your approval</h3><p class="muted" style="margin:0">Nothing waiting. New drafts appear here (and as a number on 📝 SEO Blog).</p></div>';
    return '<div class="card"><h3>✅ Waiting for your approval (' + D.review.length + ')</h3><p class="sub">Read it, add anything from your own experience, then publish — now, or 🗓️ at a time you choose. It goes on the website and in the app.</p>' + (window.HQSched ? '<div style="margin:-4px 0 10px">' + window.HQSched.spreadBtn('seo', D.review.map(function (p) { return p.id; })) + '</div>' : '') + D.review.map(function (p) {
      var sv = p.seo || {}, img = imgOf(p), open = OPEN[p.id], mt = sv.metaTitle || p.title, md = sv.metaDesc || p.summary;
      return '<div class="seod"><div class="seodh">' + (img ? '<img src="' + esc(img) + '" alt="">' : '<span class="ph">📝</span>') + '<div class="nm"><b>' + esc(p.title) + '</b><small>🔎 ' + esc(sv.phrase || '') + (sv.dirCat ? ' · 🏪 ' + esc(catName(sv.dirCat) || sv.dirCat) : '') + ' · ' + esc(p.category) + '</small><small>' + esc(p.summary) + '</small></div>' +
        '<button class="btn ghost" type="button" data-act="cvopen" data-id="' + p.id + '">' + (OPEN['cv' + p.id] ? 'Close picture' : '🖼️ Cover picture') + '</button><button class="btn ghost" type="button" data-act="preview" data-id="' + p.id + '">👁 Preview</button>' + (window.HQOpen ? window.HQOpen.btn(p.id) : '') + '<button class="btn ghost" type="button" data-act="open" data-id="' + p.id + '">' + (open ? 'Close' : '✏️ Edit') + '</button>' + whereSel(p.id) + '<button class="btn primary" type="button" data-act="publish" data-id="' + p.id + '">✅ Publish</button>' + (window.HQSched ? window.HQSched.btns(p.id, 'seo', null, !!WHERE[p.id]) : '') + '<button class="btn ghost" type="button" data-act="discard" data-id="' + p.id + '" style="color:#B91C1C" title="Delete this draft">🗑️ Delete</button></div>' +
        (sv.biz ? sendRow(p) + bizExtras(p) : sv.series ? bizExtras(p) : '') + (OPEN['cv' + p.id] && !open && window.HQCover ? '<div style="padding:0 10px">' + window.HQCover.box(p, function () { load(); }) + '</div>' : '') +
        (open ? '<div class="seoed" data-ed="' + p.id + '">' +
          '<label>Cover picture</label><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' + (img ? '<img src="' + esc(img) + '" alt="" style="width:120px;height:90px;object-fit:cover;border-radius:10px;border:1px solid var(--line)">' : '<span class="muted">No picture — the article shows a coloured header.</span>') +
            '<label class="seoup">🖼️ ' + (img ? 'Change picture' : 'Upload my own picture') + '<input type="file" accept="image/*" data-img="' + p.id + '"></label>' + (img ? '<button class="seoic" type="button" data-act="noimg" data-id="' + p.id + '">✕ Remove</button>' : '') + '</div>' +
          galBox(p) +
          '<label>Title on the page</label><input data-e="title" value="' + esc(p.title) + '" maxlength="160">' +
          '<label>Category</label><select data-e="category">' + (D.allCats || D.cats || []).map(function (c) { return '<option' + (c === p.category ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + ((D.allCats || D.cats || []).indexOf(p.category) < 0 && p.category ? '<option selected>' + esc(p.category) + '</option>' : '') + '</select>' +
          '<label>Google title <span class="cnt" data-c="metaTitle"></span></label><input data-e="metaTitle" value="' + esc(mt) + '" maxlength="70">' +
          '<label>Google description <span class="cnt" data-c="metaDesc"></span></label><textarea data-e="metaDesc" rows="2" maxlength="170" style="min-height:0">' + esc(md) + '</textarea>' +
          '<div class="gsn"><i>www.auntietobi.co.uk › articles</i><b data-g="t">' + esc(mt) + ' — Auntie Tobi</b><span data-g="d">' + esc(md) + '</span></div>' +
          '<label>Summary (on cards and in the app)</label><textarea data-e="summary" rows="2" style="min-height:0" maxlength="400">' + esc(p.summary) + '</textarea>' +
          '<label>Article <span class="muted" style="font-weight:500">same format as Publish to App</span></label><textarea data-e="body">' + esc(p.body) + '</textarea>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' + whereSel(p.id) + '<button class="btn primary" type="button" data-act="publish" data-id="' + p.id + '">✅ Publish</button><button class="btn ghost" type="button" data-act="save" data-id="' + p.id + '">💾 Save, publish later</button><button class="btn ghost" type="button" data-act="discard" data-id="' + p.id + '" style="color:#B91C1C">🗑️ Delete</button></div></div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  // 📤 business blogs: send to the business to approve or edit themselves (it goes live when they do)
  function sendRow(p) {
    var r = (D.revs || {})[p.id], c = (D.contacts || {})[p.id] || {}, row = '<div class="seosend">';
    var btns = function (lbl) {
      return '<button class="seoic" type="button" data-act="send" data-via="email" data-id="' + p.id + '"' + (c.email ? '' : ' disabled title="No email on their listing"') + '>✉️ ' + lbl + ' by email</button>' +
        '<button class="seoic" type="button" data-act="send" data-via="wa" data-id="' + p.id + '"' + (c.wa ? '' : ' disabled title="No WhatsApp on their listing"') + '>💬 ' + lbl + ' on WhatsApp</button>';
    };
    if (!r) return row + '<span>📤 <b>Send to ' + esc(c.name || 'the business') + '</b> to approve or edit — it goes live when they do. <span class="muted">Or ✅ Publish it now and tell them afterwards — they can edit it in Business Studio.</span></span>' + btns('Send') + '</div>';
    var days = Math.floor((Date.now() - Date.parse(r.lastSent || r.sentAt)) / 864e5);
    return row + '<span class="seopill' + (days >= 3 ? ' w' : '') + '">📤 Sent ' + (r.via === 'email' ? 'by email' : 'on WhatsApp') + ' ' + day(r.lastSent || r.sentAt) + (r.reminders ? ' · ' + r.reminders + ' reminder' + (r.reminders > 1 ? 's' : '') : '') + '</span>' +
      (days >= 3 ? '<span>⏳ No reply yet</span>' + btns('🔁 Remind') : '<span class="muted">Waiting for them — you can still publish it yourself.</span>') + '</div>';
  }
  // 📣 a LIVE business blog: tell the owner it's live; they edit it any time in Business Studio
  function tellRow(p) {
    var r = (D.revs || {})[p.id], c = (D.contacts || {})[p.id] || {};
    var b = function (lbl) { return '<button class="seoic" type="button" data-act="send" data-via="email" data-id="' + p.id + '"' + (c.email ? '' : ' disabled title="No email on their listing"') + '>✉️ ' + lbl + ' by email</button><button class="seoic" type="button" data-act="send" data-via="wa" data-id="' + p.id + '"' + (c.wa ? '' : ' disabled title="No WhatsApp on their listing"') + '>💬 ' + lbl + ' on WhatsApp</button>'; };
    return '<div class="seosend" style="margin-top:6px">' + (r && r.state === 'told' ? '<span class="seopill g">📣 Told ' + (r.via === 'email' ? 'by email' : 'on WhatsApp') + ' ' + day(r.lastSent || r.sentAt) + '</span>' + b('Send again') : '<span>📣 <b>Tell ' + esc(c.name || 'them') + ' it’s live</b> — they can edit it in Business Studio:</span>' + b('Tell them')) + '</div>';
  }
  // ✉️ / 💬 see (and change) exactly what the business gets before it goes
  function sendSheet(id, via, pv) {
    var old = $('#seoSheet'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'seoSheet';
    el.innerHTML = '<div class="seosh"><div class="seoshb" role="dialog" aria-label="Check the message"><h3>' + (via === 'email' ? '✉️ Email to ' : '💬 WhatsApp to ') + esc(pv.name) + '</h3>' +
      '<p class="sub" style="margin:0 0 10px">' + (via === 'email' ? 'To: <b>' + esc(pv.email || 'no email on their listing') + '</b> · you get a copy' : 'WhatsApp opens with this message — you press send.') + '</p>' +
      (via === 'email' ? '<label>Subject</label><input id="shS" maxlength="150" value="' + esc(pv.subject) + '">' : '') +
      '<label>Message</label><textarea id="shT" rows="11">' + esc(pv.text) + '</textarea>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0 8px">' + (pv.live ? 'The article link is in the message — if you delete it, HQ adds it back at the end. {studio} is their Business Studio link.' : 'Their private link is in the message — if you delete it, HQ adds it back at the end.') + '</p>' +
      '<label class="seotog" style="margin:0 0 12px"><input type="checkbox" id="shK"> 💾 Save as my standard message (their name and link are filled in each time)</label>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" id="shGo">' + (via === 'email' ? '✉️ Send now' : '💬 Open WhatsApp') + '</button><button class="btn ghost" type="button" id="shX">Cancel</button></div></div></div>';
    document.body.appendChild(el);
    $('#shX').onclick = function () { el.remove(); };
    el.firstChild.onclick = function (e) { if (e.target === el.firstChild) el.remove(); };
    $('#shGo').onclick = async function () {
      var go = this; go.disabled = true;
      try {
        var r = await X.api('seo-send', { id: id, via: via, subject: via === 'email' ? $('#shS').value : '', text: $('#shT').value, saveTpl: $('#shK').checked });
        el.remove(); D = Object.assign(D, r); draw();
        if (via === 'wa') window.open('https://wa.me/' + encodeURIComponent(r.sent.wa) + '?text=' + encodeURIComponent(r.sent.text), '_blank', 'noopener');
        X.toast(via === 'email' ? '✉️ Sent to ' + r.sent.name + ' — a copy is in your inbox' : '💬 WhatsApp opened — press send');
      } catch (er) { X.toast(er.message); go.disabled = false; }
    };
  }
  // 📷 the photo gallery in the editor (up to 6)
  function galBox(p) {
    var g = p.gallery || [], img = function (x) { return '/.netlify/functions/app-content?img=' + encodeURIComponent(x.imgId); };
    return '<label>More photos <span class="muted" style="font-weight:500">' + g.length + ' / 6 — shown as a gallery on the article</span></label><div class="seogal">' + g.map(function (x, i) {
      return '<div class="seogi"><img src="' + esc(img(x)) + '" alt=""><div class="seogt">' + (i ? '<button class="seoic" type="button" data-act="gfirst" data-id="' + p.id + '" data-img="' + esc(x.imgId) + '" title="Move left">←</button>' : '') +
        '<button class="seoic" type="button" data-act="gdel" data-id="' + p.id + '" data-img="' + esc(x.imgId) + '" title="Remove">✕</button></div><input data-gcap="' + p.id + '" data-img="' + esc(x.imgId) + '" value="' + esc(x.cap || '') + '" placeholder="Caption (optional)" maxlength="120"></div>';
    }).join('') + '</div>' + (g.length < 6 ? '<label class="seoup">➕ Add photos<input type="file" accept="image/*" multiple data-gadd="' + p.id + '"></label>' : '');
  }
  // 📱 where a blog goes when it's published (website only unless you choose the app too)
  var WHERE = {};
  // ✋ drag a queued topic by its ⠿ handle (mouse or finger) to change the order
  function dragQueue() {
    if (!$('#seoDragCss')) { var st = document.createElement('style'); st.id = 'seoDragCss'; st.textContent = '.seodrag{cursor:grab;touch-action:none;user-select:none;font-size:20px;color:#9CA3AF;padding:4px 6px;margin-right:2px;line-height:1}.seodrag:hover{color:#057A44}.seot.dragging{opacity:.92;box-shadow:0 10px 26px rgba(15,30,54,.18);position:relative;z-index:5;background:#fff;cursor:grabbing}.seot.dropgap{outline:2px dashed #057A44;outline-offset:2px}'; document.head.appendChild(st); }
    $$('.seodrag').forEach(function (h) {
      h.onpointerdown = function (e) {
        e.preventDefault();
        var row = h.closest('.seot'), list = row.parentNode, startY = e.clientY, moved = false;
        h.setPointerCapture(e.pointerId); row.classList.add('dragging');
        var rows = function () { return [].slice.call(list.querySelectorAll('.seot[data-qid]')); };
        h.onpointermove = function (ev) {
          var dy = ev.clientY - startY; row.style.transform = 'translateY(' + dy + 'px)';
          var others = rows().filter(function (r) { return r !== row; }), mid = row.getBoundingClientRect().top + row.offsetHeight / 2;
          for (var k = 0; k < others.length; k++) {
            var r = others[k].getBoundingClientRect();
            if (mid < r.top + r.height / 2) { if (others[k] !== row.nextElementSibling) { var before = row.getBoundingClientRect().top; list.insertBefore(row, others[k]); startY += row.getBoundingClientRect().top - before; row.style.transform = 'translateY(' + (ev.clientY - startY) + 'px)'; moved = true; } return; }
          }
          var lastQ = others[others.length - 1];
          if (lastQ && row.previousElementSibling !== lastQ) { var b2 = row.getBoundingClientRect().top; list.insertBefore(row, lastQ.nextSibling); startY += row.getBoundingClientRect().top - b2; row.style.transform = 'translateY(' + (ev.clientY - startY) + 'px)'; moved = true; }
        };
        h.onpointerup = h.onpointercancel = function () {
          h.onpointermove = h.onpointerup = h.onpointercancel = null; row.classList.remove('dragging'); row.style.transform = '';
          if (!moved) return;
          var nx = row.nextElementSibling; while (nx && !nx.dataset.qid) nx = nx.nextElementSibling;
          rows().forEach(function (r, k) { var n = r.querySelector('.n'); if (n) n.textContent = k + 1; });
          call('seo-topic', { id: row.dataset.qid, op: 'moveTo', topic: { before: nx ? nx.dataset.qid : '' } }, '✋ Order saved');
        };
      };
    });
  }
  function whereSel(id) { return '<select data-where="' + id + '" aria-label="Where it goes" style="width:auto"><option value="0"' + (WHERE[id] ? '' : ' selected') + '>🌐 Website only</option><option value="1"' + (WHERE[id] ? ' selected' : '') + '>🌐📱 Website + app</option></select>'; }
  // 📍 "Moving to <town> as a Nigerian" series — one checked guide per UK city/town
  // 🏷️ the one-off category check: what moved where (until she taps OK)
  function recatCard() {
    var r = D.recat; if (!r) return '';
    return '<div class="card" style="border:2px solid #1FA463"><h3>🏷️ Blog categories checked</h3><p class="sub">' + (r.changes.length ? r.changes.length + ' blog' + (r.changes.length === 1 ? '' : 's') + ' moved to the category that fits ' + (r.changes.length === 1 ? 'its' : 'their') + ' topic. Change any of them in Publish to App if you’d like.' : 'Every blog was already in the right category.') + '</p>' +
      (r.changes.length ? '<details><summary style="cursor:pointer;font-weight:700">See the changes</summary><ul style="margin:8px 0 0;padding-left:18px">' + r.changes.map(function (c) { return '<li style="margin:3px 0">' + X.esc(c.title) + ' — <span class="muted">' + X.esc(c.from || '—') + '</span> → <b>' + X.esc(c.to) + '</b></li>'; }).join('') + '</ul></details>' : '') +
      '<div style="margin-top:10px"><button class="btn ghost small" id="recatOk">OK, got it</button></div></div>';
  }
  function seriesCard() {
    var m = D.series && D.series.moving; if (!m) return '';
    var made = m.review + m.published, started = m.queued + made + m.failed;
    return '<div class="card" style="margin-bottom:12px"><div class="row" style="justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><b style="font-size:16px">📍 “Moving to… as a Nigerian” series</b><div class="muted" style="font-size:13.5px;margin-top:2px">One guide per UK city/town (' + m.total + ' places), same 8 sections as Southport. Every group, church and shop is checked online before it goes in — anything that can’t be checked is left out and listed for you.</div>' +
      (started ? '<div style="font-size:13.5px;margin-top:6px">📋 ' + m.queued + ' in the queue · ✅ ' + m.published + ' published · 👀 ' + m.review + ' waiting for you' + (m.failed ? ' · ⚠️ ' + m.failed + ' didn’t work' : '') + '</div>' : '') + '</div>' +
      '<div class="row" style="gap:8px">' + '<a class="btn ghost small" href="/articles/moving-to" target="_blank" rel="noopener">Series page ↗</a>' + (m.left ? '<button class="btn primary small" data-act="series">' + (started ? '➕ Add the other ' + m.left + ' towns' : '📍 Add the series to the queue') + '</button>' : '') + '</div></div></div>';
  }
  function topicsCard() {
    var tabs = [['queue', '📋 Queue', count(['queued', 'writing', 'failed'])], ['ideas', '💡 Ideas', count(['idea'])], ['done', '✅ Published', D.live.length], ['skip', '🙈 Skipped', count(['skipped'])]];
    var body = '';
    if (TAB === 'queue') {
      var q = D.topics.filter(function (t) { return t.status === 'queued' || t.status === 'writing' || t.status === 'failed'; });
      body = (q.length ? q.map(function (t, i) {
        var pill = t.status === 'writing' ? '<span class="seopill w">⏳ writing</span>' : t.status === 'failed' ? '<span class="seopill r">⚠️ didn’t work</span>' : '';
        return '<div class="seot"' + (t.status === 'queued' ? ' data-qid="' + t.id + '"' : '') + '>' + (t.status === 'queued' ? '<span class="seodrag" title="Drag to move" aria-label="Drag to move">⠿</span>' : '') + '<span class="n">' + (i + 1) + '</span><div class="nm"><b>' + (t.pin ? '<span class="seopill" style="background:#FEF3C7;color:#92400E;margin:0 6px 0 0">📌 pinned</span>' : '') + esc(t.phrase) + pill + (t.due ? '<span class="seopill" style="background:#E0F2FE;color:#075985;margin-left:6px">📅 ' + esc(niceDue(t.due)) + '</span>' : '') + '</b><small>' + esc(t.title || '') + (t.title ? ' · ' : '') + esc(t.cat) + (t.dir ? ' · 🏪 ' + esc(catName(t.dir) || t.dir) : '') + '</small>' + (t.error ? '<small style="color:#B91C1C">' + esc(t.error) + '</small>' : '') + (t.status === 'queued' ? '<label class="muted" style="font-size:12px;display:inline-flex;gap:6px;align-items:center;margin-top:4px">📅 Go out on <input type="date" data-due="' + t.id + '" value="' + esc(t.due || '') + '" style="width:auto;padding:3px 6px;font-size:12.5px;min-height:0"></label>' : '') + '</div>' +
          (t.status === 'failed' ? '<button class="seoic" type="button" data-t="queue" data-id="' + t.id + '">↻ Try again</button>' : t.status === 'queued' ? '<button class="seoic" type="button" data-t="' + (t.pin ? 'unpin' : 'pin') + '" data-id="' + t.id + '" title="' + (t.pin ? 'Unpin' : 'Pin to the top — written next') + '"' + (t.pin ? ' style="background:#FEF3C7"' : '') + '>📌</button><button class="seoic" type="button" data-t="up" data-id="' + t.id + '" title="Move up"' + (i && (t.pin || !(q[i - 1] && q[i - 1].pin)) ? '' : ' disabled') + '>↑</button><button class="seoic" type="button" data-t="down" data-id="' + t.id + '" title="Move down">↓</button><button class="seoic" type="button" data-act="write" data-id="' + t.id + '" title="Write this one now">✍️</button>' : '') +
          (t.status !== 'writing' ? '<button class="seoic" type="button" data-t="idea" data-id="' + t.id + '" title="Back to ideas">✕</button>' : '') + '</div>';
      }).join('') : '<p class="muted">The queue is empty. Tick topics in 💡 Ideas, or add your own below.</p>') +
        '<div class="seoadd"><input id="seoP" placeholder="Add your own search phrase — e.g. how to find a nigerian caterer in leeds" maxlength="120"><select id="seoC">' + D.cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select>' +
        '<select id="seoDc"><option value="">No directory link</option>' + (D.dirCats || []).map(function (c) { return '<option value="' + esc(c.slug) + '">🏪 ' + esc(c.name) + '</option>'; }).join('') + '</select><button class="btn primary" type="button" data-act="add">➕ Add</button></div>' +
        '<div style="margin-top:8px"><button class="btn link" type="button" data-act="manyopen">📋 Add many topics at once</button> · <button class="btn link" type="button" data-act="mix" title="Old and new topics take turns: old, new, old, new…">🔀 Mix new and old</button>' + (OPEN.many ? '<div class="seoadd" style="display:block;margin-top:6px"><textarea id="seoMany" rows="8" style="width:100%" placeholder="One search phrase per line, e.g.\nhow to find a nigerian caterer in leeds\nbest nigerian churches in manchester\nhow to send money to nigeria cheaply"></textarea><div class="muted" style="font-size:12.5px;margin:4px 0">They use the category and directory link chosen above. Up to 100 at a time; duplicates are skipped. New topics take turns with the ones already waiting.</div><button class="btn primary" type="button" data-act="addmany">➕ Add all to the queue</button></div>' : '') + '</div>';
    } else if (TAB === 'ideas') {
      var ideas = D.topics.filter(function (t) { return t.status === 'idea'; });
      body = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><button class="btn primary" type="button" data-act="suggest">✨ Suggest 30 more topics</button>' + (ideas.length ? '<button class="btn ghost" type="button" data-act="queueall">✓ Add all ' + ideas.length + ' to the queue</button>' : '') + '</div>' +
        (ideas.length ? ideas.map(function (t) {
          return '<div class="seot"><div class="nm"><b>' + esc(t.phrase) + '</b><small>' + esc(t.title || '') + ' · ' + esc(t.theme) + ' · ' + esc(t.cat) + (t.dir ? ' · 🏪 ' + esc(catName(t.dir) || t.dir) : '') + '</small></div><button class="seoic" type="button" data-t="queue" data-id="' + t.id + '">✓ Queue</button><button class="seoic" type="button" data-t="skip" data-id="' + t.id + '" title="Not for us">✕</button></div>';
        }).join('') : '<p class="muted">No ideas waiting. Press ✨ to get 30 evergreen topics people search for.</p>');
    } else if (TAB === 'done') {
      body = D.live.length ? D.live.map(function (p) {
        var due = D.due.indexOf(p.id) >= 0;
        return '<div class="seot"><div class="nm"><b><a href="/articles/' + encodeURIComponent(p.slug) + '" target="_blank" rel="noopener">' + esc(p.title) + ' ↗</a>' + (p.biz ? '<span class="seopill g">🏪 business blog</span>' + (p.edited ? '<span class="seopill">✏️ Edited by the business ' + day(p.edited) + '</span>' : '') : '') + (due && !p.biz ? '<span class="seopill w">🔁 due for a re-check</span>' : '') + (p.rv ? '' : '<span class="seopill w">Not reviewed</span>') + '</b><small>🔎 ' + esc(p.phrase || '') + ' · published ' + day(p.publishedAt) + (p.checkedAt ? ' · last checked ' + day(p.checkedAt + 'T12:00:00Z') : '') + '</small></div>' +
          (window.HQEvf ? window.HQEvf.rvBtn({ id: p.id, rv: p.rv }) : '') + '<button class="seoic" type="button" data-act="app" data-id="' + p.id + '" data-on="' + (p.app ? '0' : '1') + '" title="' + (p.app ? 'Take it out of the app (it stays on the website)' : 'Also show it in the app') + '">' + (p.app ? '📱 In the app ✓' : '🌐 Website only · ➕ app') + '</button>' +
          (p.biz ? '' : '<button class="seoic" type="button" data-act="recheck" data-id="' + p.id + '" title="Check it against today’s official pages">🔁 Re-check</button>') + '<button class="seoic" type="button" data-pubedit="' + p.id + '">✏️ Edit</button>' + (window.HQOpen ? window.HQOpen.btn(p.id, 'seoic') : '') + '<button class="seoic" type="button" data-tomake="carousel" data-id="' + p.id + '">🎠 Carousel</button><button class="seoic" type="button" data-tomake="post" data-id="' + p.id + '">📸 Post</button>' + (!p.biz ? '<button class="seoic" type="button" data-act="cvopen" data-id="' + p.id + '">' + (OPEN['cv' + p.id] ? 'Close' : p.imgId ? '🖼️ Cover picture' : '🖼️ Add picture') + '</button>' : '') + '</div>' + (p.biz ? tellRow(p) : '') + (OPEN['cv' + p.id] && window.HQCover ? window.HQCover.box(p, function () { load(); }) : '');
      }).join('') : '<p class="muted">Nothing published yet.</p>';
    } else {
      var sk = D.topics.filter(function (t) { return t.status === 'skipped'; });
      body = sk.length ? sk.map(function (t) { return '<div class="seot"><div class="nm"><b>' + esc(t.phrase) + '</b><small>' + esc(t.title || '') + '</small></div><button class="seoic" type="button" data-t="idea" data-id="' + t.id + '">↩ Back to ideas</button><button class="seoic" type="button" data-t="del" data-id="' + t.id + '" title="Delete">🗑️</button></div>'; }).join('') : '<p class="muted">Nothing skipped.</p>';
    }
    return '<div class="card"><h3>🗂️ Topic bank</h3><p class="sub">Evergreen topics Nigerians in the UK search for all year. The writer takes them from the top of the queue.</p><div class="seotabs">' +
      tabs.map(function (t) { return '<button type="button" data-tab="' + t[0] + '"' + (TAB === t[0] ? ' class="on"' : '') + '>' + t[1] + ' (' + t[2] + ')</button>'; }).join('') + '</div>' + body + '</div>';
  }
  function draw() {
    var y = window.scrollY;
    $('#view').innerHTML = '<div class="seo">' + recatCard() + statusCard() + reviewCard() + seriesCard() + topicsCard() + settingsCard() + '</div>';
    counters(); window.scrollTo(0, y); dragQueue();
    if ($('#recatOk')) $('#recatOk').onclick = function () { this.disabled = true; X.api('seo-recat-ok', {}).then(function (d) { D = d; draw(); }).catch(function (e) { X.toast(e.message); }); };
    if (window.HQCover) window.HQCover.hydrate();
  }
  function counters() {
    $$('.seoed').forEach(function (ed) {
      var t = $('[data-e="metaTitle"]', ed), d = $('[data-e="metaDesc"]', ed);
      function upd() {
        var tc = $('[data-c="metaTitle"]', ed), dc = $('[data-c="metaDesc"]', ed);
        tc.textContent = t.value.length + ' / 58'; tc.className = 'cnt' + (t.value.length > 60 || t.value.length < 30 ? ' bad' : '');
        dc.textContent = d.value.length + ' / 155'; dc.className = 'cnt' + (d.value.length > 160 || d.value.length < 100 ? ' bad' : '');
        $('[data-g="t"]', ed).textContent = t.value + ' — Auntie Tobi'; $('[data-g="d"]', ed).textContent = d.value;
      }
      t.oninput = d.oninput = upd; upd();
    });
  }
  // pictures are made smaller in the browser first (max 1600px, JPEG)
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var r = new FileReader(); r.onerror = bad;
      r.onload = function () { var im = new Image(); im.onerror = function () { bad(new Error('That file isn’t a picture.')); }; im.onload = function () { var m = 1600, sc = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.86)); }; im.src = r.result; };
      r.readAsDataURL(file);
    });
  }
  function edits(id) { var ed = $('[data-ed="' + id + '"]'), o = {}; if (!ed) return null; $$('[data-e]', ed).forEach(function (el) { o[el.dataset.e] = el.value; }); return o; }
  async function call(action, data, msg) {
    try { D = Object.assign(D, await X.api(action, data || {})); if (msg) X.toast(msg); draw(); return true; }
    catch (e) { X.toast(e.message); return false; }
  }
  var COVER = {};   // post id → cover job being made
  function poll(job) {
    clearInterval(POLL); var n = 0;
    POLL = setInterval(async function () {
      if (!$('.seo') || ++n > 100) { clearInterval(POLL); return; }
      try {
        var r = await X.api('seo-job', { job: job });
        if (r.status === 'done' || r.status === 'error') { clearInterval(POLL); var cv = Object.keys(COVER).filter(function (k) { return COVER[k] === job; })[0]; if (cv) delete COVER[cv]; X.toast(r.status === 'done' ? (cv ? '🎨 New cover ready' : '✅ The article is ready') : '⚠️ ' + r.error); load(); }
      } catch (e) { clearInterval(POLL); }
    }, 8000);
  }
  async function onClick(e) {
    var tb = e.target.closest('[data-tab]'); if (tb) { TAB = tb.dataset.tab; draw(); return; }
    if (e.target.closest('[data-due]')) return;
    var t = e.target.closest('[data-t]'); if (t) { call('seo-topic', { id: t.dataset.id, op: t.dataset.t }); return; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act, id = b.dataset.id;
    if (a === 'open') { OPEN[id] = !OPEN[id]; draw(); return; }
    if (a === 'preview') { var pe = edits(id); window.HQCover.preview(id, pe ? async function () { D = Object.assign(D, await X.api('seo-save', { id: id, edits: pe })); } : null); return; }
    if (a === 'cvopen') { OPEN['cv' + id] = !OPEN['cv' + id]; draw(); return; }
    if (a === 'write') { b.disabled = true; try { var r = await X.api('seo-write', { id: id || '' }); X.toast('✍️ Writing “' + r.topic + '” — about 2 minutes. You can leave this page.'); await load(); poll(r.job); } catch (er) { X.toast(er.message); b.disabled = false; } return; }
    if (a === 'series') { if (!confirm('Add one “Moving to…” guide for every town not done yet? They take turns with the topics already waiting, and each one waits for your approval.')) return; b.disabled = true; X.api('seo-series', { series: 'moving' }).then(function (r) { D = r; var ad = r.series_added || {}; X.toast('📍 ' + (ad.added || 0) + ' town guides added to the queue'); draw(); }, function (e) { b.disabled = false; X.toast(e.message); }); return; }
    if (a === 'mix') { b.disabled = true; X.api('seo-mix', {}).then(function (r) { D = r; X.toast(r.mixed ? '🔀 Queue mixed — old and new take turns' : 'Not enough old and new topics to mix yet'); draw(); }, function (e) { b.disabled = false; X.toast(e.message); }); return; }
    if (a === 'manyopen') { OPEN.many = !OPEN.many; draw(); var mt = $('#seoMany'); if (mt) mt.focus(); return; }
    if (a === 'addmany') { var lines = ($('#seoMany').value || '').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean); if (!lines.length) return X.toast('Type one topic per line first.'); b.disabled = true;
      X.api('seo-add-many', { lines: lines, topic: { cat: $('#seoC').value, dir: $('#seoDc').value } }).then(function (r) { D = r; OPEN.many = false; var ad = r.added || {}; X.toast('➕ ' + (ad.added || 0) + ' added' + (ad.dup ? ' · ' + ad.dup + ' already there' : '') + (ad.short ? ' · ' + ad.short + ' too short' : '')); draw(); }, function (e) { b.disabled = false; X.toast(e.message); }); return; }
    if (a === 'add') { var ph = $('#seoP').value.trim(); if (!ph) return; call('seo-add', { topic: { phrase: ph, cat: $('#seoC').value, dir: $('#seoDc').value } }, '➕ Added to the queue'); return; }
    if (a === 'suggest') { b.disabled = true; b.textContent = '✨ Thinking of topics… (about 30 seconds)'; var ok = await call('seo-suggest', { n: 30 }); if (ok) X.toast('💡 ' + (D.added || 0) + ' new topic ideas'); return; }
    if (a === 'queueall') { call('seo-topic', { id: '*', op: 'queue' }, '✓ All ideas are in the queue'); return; }
    if (a === 'publish') { var app = !!WHERE[id]; if (!confirm(app ? 'Publish this article on the website and in the app?' : 'Publish this article on the website (not in the app)?')) return; b.disabled = true; var ed = edits(id) || {}; ed.app = app; call('seo-publish', { id: id, edits: ed }, app ? '✅ Published on the website and in the app' : '✅ Published on the website'); return; }
    if (a === 'cover') { if (COVER[id]) return; if (!confirm('Make a new cover picture in the Auntie Tobi blog style? It replaces the current cover and takes about a minute.')) return; b.disabled = true; try { var rc = await X.api('seo-cover', { id: id }); COVER[id] = rc.job; draw(); X.toast('🎨 Making the cover — about a minute. You can leave this page.'); poll(rc.job); } catch (er) { b.disabled = false; X.toast(er.message); } return; }
    if (a === 'noimg') { if (!confirm('Remove the cover picture?')) return; call('seo-img', { id: id, dataUrl: '' }, '🖼️ Picture removed'); return; }
    if (a === 'send') {
      b.disabled = true;
      try { var pv = await X.api('seo-sendprep', { id: id }); b.disabled = false; sendSheet(id, b.dataset.via, pv); }
      catch (er) { X.toast(er.message); b.disabled = false; }
      return;
    }
    if (a === 'gdel') { if (!confirm('Remove this photo?')) return; call('seo-gal', { id: id, op: 'del', imgId: b.dataset.img }, '📷 Photo removed'); return; }
    if (a === 'gfirst') { call('seo-gal', { id: id, op: 'up', imgId: b.dataset.img }); return; }
    if (a === 'app') { call('seo-app', { id: id, on: b.dataset.on === '1' }, b.dataset.on === '1' ? '📱 Now in the app too' : '🌐 Taken out of the app — still on the website'); return; }
    if (a === 'save') { call('seo-save', { id: id, edits: edits(id) || {} }, '💾 Saved'); return; }
    if (a === 'discard') { if (!confirm('Delete this draft? It can’t be brought back. Its topic moves to 🙈 Skipped, so you can queue it again to get a fresh draft.')) return; call('seo-discard', { id: id }, '🗑️ Draft deleted'); return; }
    if (a === 'recheck') { if (!confirm('Re-check this article against today’s official pages and update it? It keeps its title and link. Takes about a minute.')) return; b.disabled = true; b.textContent = '⏳ Checking…'; call('seo-recheck', { id: id }, '🔁 Re-checked and updated'); return; }
  }
  function onChange(e) {
    var el = e.target;
    if (el.dataset.img && el.files && el.files[0]) { var pid = el.dataset.img; X.toast('Uploading the picture…'); shrink(el.files[0]).then(function (d) { return call('seo-img', { id: pid, dataUrl: d }, '🖼️ Picture changed'); }).catch(function (er) { X.toast(er.message || 'That file isn’t a picture.'); }); return; }
    if (el.dataset.gadd && el.files && el.files.length) {
      var gid = el.dataset.gadd, fs = [].slice.call(el.files), n = 0;
      (async function next() {
        if (!fs.length) { X.toast('📷 ' + n + ' photo' + (n === 1 ? '' : 's') + ' added'); return; }
        try { X.toast('Uploading photo ' + (n + 1) + '…'); var d = await shrink(fs.shift()); D = Object.assign(D, await X.api('seo-gal', { id: gid, op: 'add', dataUrl: d })); n++; draw(); next(); }
        catch (er) { X.toast(er.message); draw(); }
      })();
      return;
    }
    if (el.dataset.gcap) { call('seo-gal', { id: el.dataset.gcap, op: 'cap', imgId: el.dataset.img, cap: el.value }, '✅ Caption saved'); return; }
    if (el.dataset.where) { WHERE[el.dataset.where] = el.value === '1'; $$('[data-where="' + el.dataset.where + '"]').forEach(function (x) { x.value = el.value; }); return; }
    if (!el.dataset.s) return;
    var s = Object.assign({}, D.settings); s[el.dataset.s] = el.type === 'checkbox' ? el.checked : el.dataset.s === 'auto' ? el.value === '1' : +el.value;
    call('seo-settings', { settings: s }, '✅ Saved');
  }
  async function load() { try { D = await X.api('seo-get', {}); draw(); } catch (e) { $('#view').innerHTML = '<p class="err">' + esc(e.message) + '</p>'; } }
  async function view() {
    css();
    $('#ttl').textContent = '📝 SEO Blog'; $('#topRight').innerHTML = '<a class="btn ghost" href="/articles" target="_blank" rel="noopener">Open the blog ↗</a>';
    $('#view').innerHTML = '<div class="empty">Loading…</div>';
    var v = $('#view'); if (!v.dataset.seo) { v.dataset.seo = '1'; v.addEventListener('click', function (e) { if ($('.seo')) onClick(e); }); v.addEventListener('change', function (e) { if ($('.seo')) onChange(e); }); }
    await load();
    var w = D.topics.filter(function (t) { return t.status === 'writing' && t.job; })[0]; if (w) poll(w.job);
  }
  window.HQSeo = { init: function (x) { X = x; }, view: view };
})();
