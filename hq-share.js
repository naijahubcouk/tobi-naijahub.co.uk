/*
 * Auntie Tobi HQ — 📤 Share to followers.
 * Instagram doesn't let apps message followers, so Seun sends each post herself from Instagram's ✈️ Share sheet.
 * HQ remembers who's had what: for each post it gives the next 20 followers who haven't had a share this round
 * (never the same post twice); once everyone's had one, a new round starts. Nothing is sent from HQ.
 *
 *   HQShare.init({ api, toast, esc, shrink })   HQShare.view()
 */
(function () {
  'use strict';
  var X = null, V = null, B = null, TAB = 'file', SHOTS = [], PL = null, Q = '', DONE = {}, LV = '', PREFER = true, SEL = {};
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function copy(t, msg) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('📋 ' + (msg || 'Copied')); }, function () { window.prompt('Copy this:', t); }); }
  // 💬 friendly notes to send with the post — 🔄 swaps, ✏️ edits (kept for that post), ⭐ saves one as her own
  var NOTES = [
    'Hi! 👋🏾 Thought you’d find this useful 💚',
    'Saw this and thought of you — have a look 👀',
    'This one’s for you 💚 Let me know what you think!',
    'Quick one — I think you’ll like this 😊',
    'Abeg check this out when you have a minute 🙏🏾',
    'Sharing this with my Naija family in the UK 🇳🇬💚',
    'You might find this helpful — save it for later 📌',
    'Hello! Thought this might come in handy 💡',
    'Don’t miss this one 👀 Tell me what you think!',
    'For you, my person 💚 Hope it helps!',
    'Just posted this — would love to hear your thoughts 😊',
    'This might help you or someone you know — feel free to share 🤝🏾',
  ];
  var LSN = 'hq-share-notes', LSP = 'hq-share-postnote', NI = 0, EDN = false;
  function ls(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function allNotes() { return ls(LSN, []).concat(NOTES); }
  function codeOf(u) { var m = String(u || '').match(/\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/); return m ? m[2] : ''; }
  // 💬 her saved versions (server) — each name gets the next one in turn; ✏️ edit, ✨ remix, 🗑️ delete
  var NT = { items: [], link: true }, NEDIT = -1, REMIX = null;
  function versions() { return NT.items.length ? NT.items : NOTES; }
  function msgFor(u) { var l = versions(), i = Math.max(0, B.batch.indexOf(u)); return l[(i + NI) % l.length] + (NT.link ? '\n\n' + B.post.url : ''); }
  function verNo(u) { var l = versions(), i = Math.max(0, B.batch.indexOf(u)); return (i + NI) % l.length + 1; }
  async function loadNotes() {
    try { NT = await X.api('sh-notes', {}); } catch (e) { return; }
    var old = ls(LSN, []);   // notes saved on this phone before → move them to the server once
    if (!NT.items.length && old.length) { try { NT = await X.api('sh-notes-save', { items: old, link: NT.link }); lsSet(LSN, []); } catch (e) {} }
  }
  async function saveNT(items, msg) { try { NT = await X.api('sh-notes-save', { items: items, link: NT.link }); NEDIT = -1; draw(); if (msg) X.toast(msg); } catch (e) { X.toast(e.message); } }
  function notesBox() {
    var mine = NT.items.length, l = versions();
    var item = function (t, k, ed) {
      if (ed) return '<div style="border-top:1px solid #EEE9DD;padding:8px 0"><textarea id="ntE" rows="4" maxlength="600">' + esc(t) + '</textarea><div class="row" style="gap:6px;margin-top:6px"><button class="btn primary" id="ntSv" style="padding:5px 12px;font-size:12.5px">💾 Save</button><button class="btn ghost" id="ntCx" style="padding:5px 12px;font-size:12.5px">Cancel</button></div></div>';
      return '<div style="border-top:1px solid #EEE9DD;padding:8px 0;display:flex;gap:8px;align-items:flex-start"><span class="muted" style="font-size:12px;min-width:20px">#' + (k + 1) + '</span><div style="flex:1;white-space:pre-wrap;font-size:13.5px;word-break:break-word">' + esc(t) + '</div>' +
        '<div class="row" style="gap:2px;flex-wrap:wrap;justify-content:flex-end">' + (mine ? '<button class="btn ghost" data-nte="' + k + '" title="Edit" style="padding:3px 7px">✏️</button>' : '') + '<button class="btn ghost" data-ntr="' + k + '" title="Remix into new versions" style="padding:3px 7px">✨</button>' + (mine ? '<button class="btn ghost" data-ntd="' + k + '" title="Delete" style="padding:3px 7px">🗑️</button>' : '') + '</div></div>';
    };
    return '<div style="margin-top:10px;border:1px solid #EEE9DD;border-radius:12px;padding:10px 12px;background:#FAF8F3"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:13.5px">💬 ' + (mine ? 'Your messages (' + mine + ')' : 'Auntie Tobi’s built-in messages (' + l.length + ')') + '</b>' +
        '<label class="chk" style="margin:0;font-size:12.5px"><input type="checkbox" id="ntL"' + (NT.link ? ' checked' : '') + '> Add the post link</label></div>' +
      '<div class="muted" style="font-size:12px;margin-top:2px">Each name gets the next message in turn' + (mine ? '' : ' — add your own or ✨ remix one to make it yours') + '. Tap ✨ on any message to get fresh versions of it.</div>' +
      (REMIX ? '<div style="border:1px solid #F2D58A;background:#FFF8E6;border-radius:10px;padding:8px 10px;margin-top:8px"><b style="font-size:13px">✨ Remixed from #' + (REMIX.k + 1) + ' — tick the ones to keep</b>' + (REMIX.busy ? '<p class="muted" style="margin:6px 0">Writing new versions…</p>' : REMIX.v.map(function (t, j) { return '<label style="display:flex;gap:8px;align-items:flex-start;margin-top:6px;font-size:13.5px"><input type="checkbox" data-rmx="' + j + '" checked style="width:auto;margin-top:3px"><span style="white-space:pre-wrap">' + esc(t) + '</span></label>'; }).join('') +
        '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn primary" id="rmxS" style="padding:5px 12px;font-size:12.5px">⭐ Save ticked</button><button class="btn ghost" id="rmxM" style="padding:5px 12px;font-size:12.5px">✨ More</button><button class="btn ghost" id="rmxX" style="padding:5px 12px;font-size:12.5px">Close</button></div>') + '</div>' : '') +
      '<div style="margin-top:6px;max-height:340px;overflow:auto">' + l.map(function (t, k) { return item(t, k, mine && NEDIT === k); }).join('') + (NEDIT === mine ? item('', mine, true) : '') + '</div>' +
      '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn ghost" id="ntAdd" style="padding:5px 12px;font-size:12.5px">＋ Add a message</button><button class="btn ghost" id="ntNext" style="padding:5px 12px;font-size:12.5px">🔄 Start from a different one</button><button class="btn ghost" id="shNote" style="padding:5px 12px;font-size:12.5px">📋 Copy #' + ((NI % l.length) + 1) + '</button></div></div>';
  }
  function bindNotes() {
    if ($('#ntL')) $('#ntL').onchange = function () { NT.link = this.checked; saveNT(NT.items, this.checked ? '🔗 Post link added to messages' : 'Messages without the link'); };
    $$('[data-nte]').forEach(function (b) { b.onclick = function () { NEDIT = +b.dataset.nte; draw(); }; });
    $$('[data-ntd]').forEach(function (b) { b.onclick = function () { if (!window.confirm('Delete message #' + (+b.dataset.ntd + 1) + '?')) return; var l = NT.items.slice(); l.splice(+b.dataset.ntd, 1); saveNT(l, '🗑️ Deleted'); }; });
    if ($('#ntSv')) $('#ntSv').onclick = function () { var t = $('#ntE').value.trim(); if (t.length < 3) return X.toast('Write the message first.'); var l = NT.items.slice(); l[NEDIT] = t; saveNT(l, '💾 Saved'); };
    if ($('#ntCx')) $('#ntCx').onclick = function () { NEDIT = -1; draw(); };
    if ($('#ntAdd')) $('#ntAdd').onclick = function () { if (!NT.items.length) { NT.items = []; } NEDIT = NT.items.length; draw(); var e = $('#ntE'); if (e) e.focus(); };
    if ($('#ntNext')) $('#ntNext').onclick = function () { NI++; draw(); };
    var remix = async function (k, more) {
      var src = versions()[k]; REMIX = { k: k, v: more ? REMIX.v : [], busy: true }; draw();
      try { var r = await X.api('sh-remix', { text: src, n: 5 }); REMIX = { k: k, v: (more ? REMIX.v : []).concat(r.versions), busy: false }; } catch (e) { REMIX = null; X.toast(e.message); }
      draw();
    };
    $$('[data-ntr]').forEach(function (b) { b.onclick = function () { remix(+b.dataset.ntr); }; });
    if ($('#rmxM')) $('#rmxM').onclick = function () { remix(REMIX.k, true); };
    if ($('#rmxX')) $('#rmxX').onclick = function () { REMIX = null; draw(); };
    if ($('#rmxS')) $('#rmxS').onclick = function () {
      var keep = $$('[data-rmx]').filter(function (c) { return c.checked; }).map(function (c) { return REMIX.v[+c.dataset.rmx]; });
      if (!keep.length) return X.toast('Tick at least one.');
      var base = NT.items.length ? NT.items.slice() : [versions()[REMIX.k]];   // remixing a built-in one keeps that one too
      REMIX = null; saveNT(base.concat(keep), '⭐ ' + keep.length + ' new version' + (keep.length > 1 ? 's' : '') + ' saved');
    };
  }
  function noteFor(post) { var own = ls(LSP, {})[codeOf(post.url)]; if (own) return own; var l = allNotes(); return l[NI % l.length] + '\n\n' + post.url; }
  function setPostNote(post, t) { var o = ls(LSP, {}); o[codeOf(post.url)] = t; var ks = Object.keys(o); if (ks.length > 60) delete o[ks[0]]; lsSet(LSP, o); }

  // 📒 message history (shared with DM Outreach)
  function when(iso) { var d = new Date(iso), days = Math.floor((Date.now() - d) / 864e5); return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? days + ' days ago' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function whatShort(e) { var w = String(e.what || ''); var m = w.match(/instagram\.com\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/); return m ? (m[1] === 'p' ? 'post ' : 'reel ') + m[2].slice(0, 8) + '…' : (e.via === 'fu' ? 'follow-up: ' : 'DM: ') + '“' + w.slice(0, 26) + (w.length > 26 ? '…' : '') + '”'; }
  function histLine(h) {
    if (!h) return '';
    if (h.dnc) return '<div style="font-size:11.5px;color:#B42318">🚫 Don’t contact</div>';
    if (!h.last) return '<div style="font-size:11.5px;color:#9CA3AF">Never messaged</div>';
    return '<div style="font-size:11.5px;color:' + (h.n30 >= 3 ? '#B42318' : '#6B7280') + '">' + (h.n30 >= 3 ? '⚠️ ' + h.n30 + ' in 30 days · ' : '') + 'Last: ' + when(h.last.at) + ' · ' + esc(whatShort(h.last)) + ' · ' + esc(h.last.from) + '</div>';
  }
  // 🟢🟡⚪ how active someone is (signs HQ can see — comments on your posts, follow date, DM replies)
  var ACT = { g: ['🟢', '#057A44'], y: ['🟡', '#8A5A00'], u: ['⚪', '#9CA3AF'] };
  function actLine(a) { if (!a) return ''; var c = ACT[a.lv] || ACT.u; return '<div style="font-size:11.5px;color:' + c[1] + '">' + c[0] + ' ' + esc(a.why) + '</div>'; }
  async function history(u) {
    var r; try { r = await X.api('ml-get', { u: u }); } catch (e) { return X.toast(e.message); }
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    var icon = { share: '📤', dm: '📨', fu: '🔁', welcome: '💚' };
    ov.innerHTML = '<div style="background:#fff;width:100%;max-width:520px;max-height:85vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 16px 26px"><div class="row" style="justify-content:space-between;align-items:center"><b style="font-size:16px">📒 @' + esc(r.u) + '</b><a href="https://www.instagram.com/' + esc(r.u) + '/" target="_blank" rel="noopener" style="font-size:13px">Open profile ↗</a></div>' +
      (r.act ? actLine(r.act) : '') + '<div class="muted" style="font-size:12.5px;margin:4px 0 10px">' + r.n + ' message' + (r.n === 1 ? '' : 's') + ' in total · ' + r.n30 + ' in the last 30 days' + (r.dnc ? ' · <b style="color:#B42318">🚫 Don’t contact</b>' : r.resting ? ' · ⏸️ resting until ' + new Date(r.until + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : r.last ? ' · ✅ free to message' : '') +
        (r.onDm && r.dmStage ? ' · DM Outreach: ' + esc(r.dmStage) : '') + '</div>' +
      (r.timeline.length ? r.timeline.map(function (e) { var link = /^https:\/\//.test(e.what); return '<div style="display:flex;gap:10px;padding:8px 0;border-top:1px solid #F0EDE6"><span style="font-size:18px">' + (icon[e.via] || '💬') + '</span><div style="flex:1;min-width:0"><div style="font-size:12.5px;color:#6B7280">' + new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · from ' + esc(e.from) + '</div><div style="font-size:13.5px;white-space:pre-wrap;word-break:break-word">' + (link ? '<a href="' + esc(e.what) + '" target="_blank" rel="noopener">' + esc(e.what) + '</a>' : esc(e.what)) + '</div></div></div>'; }).join('') : '<p class="muted">Nothing sent to this person yet.</p>') +
      (r.dmNotes ? '<div style="font-size:13px;background:#FAF8F3;border-radius:8px;padding:8px;margin-top:8px">📝 ' + esc(r.dmNotes) + '</div>' : '') +
      '<button class="btn ghost" id="mlX" style="margin-top:12px">Close</button></div>';
    document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    ov.querySelector('#mlX').onclick = function () { ov.remove(); };
  }
  function lookupHtml(rest, prefer) {
    if (prefer === undefined) prefer = PREFER;
    return '<div class="card" style="padding:12px 14px;margin-top:10px"><b>📒 Message history</b><div class="muted" style="font-size:12.5px">Every share and DM — from @auntietobi_uk and your marketing pages — is recorded per person. Nobody is offered again until <b>' + rest + ' day' + (rest === 1 ? '' : 's') + '</b> after their last message.</div>' +
      '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><input id="mlU" placeholder="Look up a username" style="flex:1;min-width:180px"><button class="btn ghost" id="mlGo">🔎 Look up</button></div>' +
      '<div class="row" style="gap:6px;margin-top:8px;align-items:center;font-size:13px">Rest gap <input id="mlR" type="number" min="0" max="90" value="' + rest + '" style="width:70px"> days <button class="btn ghost" id="mlRs" style="padding:4px 10px;font-size:12.5px">Save</button></div>' +
      '<label class="chk" style="margin-top:8px;font-size:13px"><input type="checkbox" id="mlP"' + (prefer ? ' checked' : '') + '> 🟢 Most active people first <span class="muted">(commented on your posts, replied to a DM or followed you recently)</span></label></div>';
  }
  function bindLookup(after) {
    var go = function () { var u = $('#mlU').value.trim(); if (u) history(u); };
    if ($('#mlGo')) { $('#mlGo').onclick = go; $('#mlU').onkeydown = function (e) { if (e.key === 'Enter') go(); }; }
    if ($('#mlP')) $('#mlP').onchange = async function () { try { var r = await X.api('ml-cfg', { prefer: this.checked }); PREFER = r.prefer; X.toast(r.prefer ? '🟢 Most active first' : 'Plain rotation'); } catch (e) { X.toast(e.message); } };
    if ($('#mlRs')) $('#mlRs').onclick = async function () { try { var r = await X.api('ml-cfg', { rest: +$('#mlR').value }); X.toast('⏸️ Rest gap: ' + r.rest + ' days'); if (after) after(r.rest); } catch (e) { X.toast(e.message); } };
  }
  var REST = 7;
  async function view() {
    $('#ttl').textContent = '📤 Share to followers';
    $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap" style="max-width:820px"><p class="muted">Loading…</p></div>';
    try { V = await X.api('sh-view', {}); await loadNotes(); try { var c = await X.api('ml-cfg', {}); REST = c.rest; PREFER = c.prefer !== false; } catch (e) {} if (MODE === 'welcome') { try { W = await X.api('wl-view', {}); } catch (e) {} } draw(); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; }
  }
  // 📤 / 💚 the two modes of this page
  var MODE = 'share', W = null, WN = {}, WSHOTS = [], WEDIT = false, WREC = [];
  try { MODE = localStorage.getItem('hq-share-mode') || 'share'; } catch (e) {}
  function modeBar() { return '<div class="chipbar" style="margin-bottom:10px">' + [['share', '📤 Share a post'], ['welcome', '💚 Welcome & nurture']].map(function (m) { return '<button class="chip" data-shmode="' + m[0] + '" aria-pressed="' + (MODE === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div>'; }
  function bindMode() { $$('[data-shmode]').forEach(function (b) { b.onclick = async function () { MODE = b.dataset.shmode; try { localStorage.setItem('hq-share-mode', MODE); } catch (e) {} if (MODE === 'welcome' && !W) { try { W = await X.api('wl-view', {}); } catch (e) { X.toast(e.message); } } draw(); }; }); }
  var STEPN = { 1: ['💚 Step 1 · Welcome', 'New followers — thank them and say what we do'], 2: ['💡 Step 2 · Something useful', 'A week after the welcome'], 3: ['👋🏾 Step 3 · Check-in', 'A month after the welcome'] };
  function drawWelcome() {
    var st = W.stats;
    var tile = function (x, step) {
      var m = WN[x.u + step] || x.msg;
      return '<div class="card" style="padding:10px 12px;margin-bottom:8px"><div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:wrap"><div style="min-width:0;flex:1"><b>@' + esc(x.u) + '</b> <button data-mlh="' + esc(x.u) + '" title="Message history" style="background:none;border:none;cursor:pointer;padding:0">📒</button>' +
        '<div style="font-size:11.5px;color:#6B7280">Followed ' + when(x.fAt) + (x.src ? ' · from ' + esc(x.src) : '') + (x.city ? ' · 📍 ' + esc(x.city) : '') + '</div>' + actLine(x.act) + '</div>' +
        '<div class="row" style="gap:4px;flex-wrap:wrap"><button class="btn primary" data-wlgo="' + esc(x.u) + '" data-st="' + step + '" style="padding:5px 10px;font-size:12.5px">💬 Open, copy &amp; mark sent</button></div></div>' +
        '<div style="font-size:13px;white-space:pre-wrap;background:#FAF8F3;border-radius:8px;padding:8px;margin-top:6px">' + esc(m.text) + '</div>' +
        '<div class="row" style="gap:10px;margin-top:6px;font-size:12.5px;flex-wrap:wrap"><a href="#" data-wlalt="' + esc(x.u) + '" data-st="' + step + '">🔄 Another wording</a><a href="#" data-wlrep="' + esc(x.u) + '">↩️ They replied</a><a href="#" data-wlstop="' + esc(x.u) + '">🚫 Stop the series</a><a href="#" data-wlout="' + esc(x.u) + '" style="color:#B42318">🙅🏾 Not my audience</a></div></div>';
    };
    var T = W.tpl, steps = [1, 2, 3].filter(function (k) { return W.due[k].length; });
    $('#view').innerHTML = '<div class="wrap" style="max-width:820px">' + modeBar() +
      '<div class="card" style="padding:12px 14px"><b>💚 Welcome & nurture</b><div style="display:flex;gap:18px;flex-wrap:wrap;margin-top:6px;font-size:13.5px"><span>Welcomed this week: <b>' + st.thisWeek + '</b></span><span>Replied: <b>' + st.rate + '%</b> (' + st.replied + ' of ' + st.welcomed + ')</span><span>Came back to comment: <b>' + st.cameBack + '</b></span><span>Waiting today: <b>' + st.waiting + '</b></span></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:6px">From @auntietobi_uk. Tap <b>💬 Open, copy &amp; mark sent</b> → paste in their chat → send. It’s recorded straight away — tap <b>↩️ Not sent</b> if you didn’t send it after all. The series stops when they reply or you stop it. Keep it to about 20–30 a day.' + (W.resting ? ' ⏸️ ' + W.resting + ' resting (messaged in the last ' + REST + ' days).' : '') + '</div></div>' +
      (WREC.length ? '<div class="card" style="padding:10px 14px;margin-top:10px;border-color:#BFE3CF;background:#F3FAF6"><b style="font-size:13.5px">✅ Sent just now</b>' + WREC.map(function (r) { return '<div class="row" style="justify-content:space-between;gap:8px;padding:5px 0;border-top:1px solid #DCEFE4;font-size:13.5px"><span>@' + esc(r.u) + ' · ' + STEPN[r.st][0].replace(/^\S+ /, '') + '</span><a href="#" data-wlun="' + esc(r.u) + '" data-st="' + r.st + '" style="color:#B42318;font-size:12.5px">↩️ Not sent</a></div>'; }).join('') + '</div>' : '') +
      '<div class="card" style="padding:12px 14px;margin-top:10px"><b>➕ New followers</b><div class="muted" style="font-size:12.5px;margin-top:2px">Screenshot your Instagram notifications (“… started following you”) and upload them — up to 8 at a time. People who followed in the last 30 days also come in from your monthly followers download.</div>' +
        '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center"><input type="file" id="wlF" accept="image/*" multiple style="flex:1;min-width:200px"><button class="btn primary" id="wlFgo">➕ Add from screenshots</button></div><div class="muted" id="wlFn" style="font-size:12.5px;margin-top:4px">' + (WSHOTS.length ? WSHOTS.length + ' screenshot(s) ready' : '') + '</div>' +
        '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="wlT" placeholder="Or type names: @name1 @name2" style="flex:1;min-width:200px"><button class="btn ghost" id="wlTgo">Add</button></div></div>' +
      (steps.length ? steps.map(function (k) { return '<div class="h2">' + STEPN[k][0] + ' <span class="muted" style="font-size:13px;font-weight:500">· ' + W.due[k].length + ' due · ' + STEPN[k][1] + '</span></div>' + W.due[k].map(function (x) { return tile(x, k); }).join(''); }).join('')
        : '<div class="card" style="padding:16px;margin-top:10px;text-align:center"><div style="font-size:26px">🎉</div><b>Nobody is due right now</b><p class="muted" style="margin:4px 0 0">Add today’s new followers above, or come back tomorrow for the next steps.</p></div>') +
      '<div class="h2">✏️ Messages</div><div class="card" style="padding:12px 14px">' + (WEDIT ?
        [1, 2, 3].map(function (k) { return '<label style="font-weight:700">' + STEPN[k][0] + '</label><div class="muted" style="font-size:12px">One version per paragraph (blank line between). {name} = their name' + (k === 2 ? ', {link} = the right Auntie Tobi link' : '') + '.</div><textarea id="wlS' + k + '" rows="6" style="margin:4px 0 10px">' + esc(T['s' + k].join('\n\n')) + '</textarea>'; }).join('') +
        '<div class="row" style="gap:8px;align-items:center;font-size:13px;flex-wrap:wrap">Step 2 after <input id="wlG2" type="number" min="1" max="60" value="' + W.gaps.s2 + '" style="width:64px"> days · Step 3 after <input id="wlG3" type="number" min="8" max="120" value="' + W.gaps.s3 + '" style="width:64px"> days</div>' +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="wlTs">💾 Save messages</button><button class="btn ghost" id="wlTx">Cancel</button>' + (W.custom ? '<button class="btn link" id="wlTr">↺ Back to the original messages</button>' : '') + '</div>'
        : '<div class="muted" style="font-size:13px">' + T.s1.length + ' welcome, ' + T.s2.length + ' “something useful” and ' + T.s3.length + ' check-in versions · step 2 after ' + W.gaps.s2 + ' days, step 3 after ' + W.gaps.s3 + '.</div><button class="btn ghost" id="wlTe" style="margin-top:8px">✏️ Edit the messages</button>') + '</div></div>';
    bindMode(); bindWelcome();
  }
  function bindWelcome() {
    $$('[data-mlh]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); history(b.dataset.mlh); }; });
    var find = function (u, st) { var l = W.due[st] || []; for (var i = 0; i < l.length; i++) if (l[i].u === u) return l[i]; return null; };
    $$('[data-wlgo]').forEach(function (b) { b.onclick = function () { var u = b.dataset.wlgo, st = b.dataset.st, x = find(u, st), m = WN[u + st] || x.msg; try { if (navigator.clipboard) navigator.clipboard.writeText(m.text).catch(function () {}); } catch (e) {} window.open('https://ig.me/m/' + encodeURIComponent(u), '_blank', 'noopener'); X.toast('📋 Copied — paste it in @' + u + '’s chat and send. Recorded as sent ✅');
      b.disabled = true; X.api('wl-sent', { u: u, step: +st, text: m.text }).then(function (r) { W = r; WREC.unshift({ u: u, st: +st }); WREC = WREC.slice(0, 30); draw(); }).catch(function (e) { b.disabled = false; X.toast('⚠️ Couldn’t record @' + u + ' — ' + e.message); }); }; });
    $$('[data-wlun]').forEach(function (a) { a.onclick = async function (e) { e.preventDefault(); var u = a.dataset.wlun, st = +a.dataset.st; try { W = await X.api('wl-unsend', { u: u, step: st }); WREC = WREC.filter(function (r) { return !(r.u === u && r.st === st); }); draw(); X.toast('↩️ @' + u + ' is back on the list'); } catch (x) { X.toast(x.message); } }; });
    $$('[data-wlsent]').forEach(function (b) { b.onclick = async function () { var u = b.dataset.wlsent, st = b.dataset.st, x = find(u, st), m = WN[u + st] || x.msg; b.disabled = true; try { W = await X.api('wl-sent', { u: u, step: +st, text: m.text }); draw(); X.toast('✓ Recorded'); } catch (e) { b.disabled = false; X.toast(e.message); } }; });
    $$('[data-wlalt]').forEach(function (a) { a.onclick = async function (e) { e.preventDefault(); var k = a.dataset.wlalt + a.dataset.st, cur = WN[k] || find(a.dataset.wlalt, a.dataset.st).msg; try { WN[k] = await X.api('wl-another', { u: a.dataset.wlalt, step: +a.dataset.st, n: (cur.n || 0) + 1 }); WN[k].n = (cur.n || 0) + 1; draw(); } catch (x) { X.toast(x.message); } }; });
    $$('[data-wlrep]').forEach(function (a) { a.onclick = async function (e) { e.preventDefault(); var c = window.prompt('Nice! Which city did @' + a.dataset.wlrep + ' say? (optional)', ''); if (c === null) return; try { W = await X.api('wl-mark', { u: a.dataset.wlrep, what: 'replied', city: c }); draw(); X.toast('↩️ Replied — series stopped'); } catch (x) { X.toast(x.message); } }; });
    $$('[data-wlout]').forEach(function (a) { a.onclick = async function (e) { e.preventDefault(); var u = a.dataset.wlout; if (!window.confirm('Remove @' + u + ' as not your audience?\n\nThey won’t get welcome messages, shares or DMs — and won’t come back when you import again. You can put them back from 📤 Share → Your list → 🙅🏾 Removed.')) return; try { W = await X.api('wl-mark', { u: u, what: 'out' }); PL = null; draw(); X.toast('🙅🏾 @' + u + ' removed from all your lists'); } catch (x) { X.toast(x.message); } }; });
    $$('[data-wlstop]').forEach(function (a) { a.onclick = async function (e) { e.preventDefault(); try { W = await X.api('wl-mark', { u: a.dataset.wlstop, what: 'stop' }); draw(); X.toast('🚫 Series stopped for @' + a.dataset.wlstop); } catch (x) { X.toast(x.message); } }; });
    $('#wlF').onchange = async function () { var fs = [].slice.call(this.files || []); for (var i = 0; i < fs.length && WSHOTS.length < 8; i++) { try { WSHOTS.push(await X.shrink(fs[i], 1100)); } catch (e) { X.toast(e.message); } } $('#wlFn').textContent = WSHOTS.length + ' screenshot(s) ready'; };
    var added = function (r) { W = r; WSHOTS = []; draw(); X.toast('➕ ' + r.added + ' new follower' + (r.added === 1 ? '' : 's') + ' added' + (r.found > r.added ? ' (' + (r.found - r.added) + ' already on the list)' : '')); };
    $('#wlFgo').onclick = async function () { if (!WSHOTS.length) return X.toast('Add a screenshot first.'); var b = this; b.disabled = true; b.textContent = '⏳ Reading…'; try { added(await X.api('wl-img', { images: WSHOTS })); } catch (e) { b.disabled = false; b.textContent = '➕ Add from screenshots'; X.toast(e.message); } };
    $('#wlTgo').onclick = async function () { var t = $('#wlT').value.trim(); if (!t) return; try { added(await X.api('wl-text', { text: t.split(/[\s,]+/).map(function (w) { return w.charAt(0) === '@' ? w : '@' + w; }).join(' ') })); } catch (e) { X.toast(e.message); } };
    if ($('#wlTe')) $('#wlTe').onclick = function () { WEDIT = true; draw(); };
    if ($('#wlTx')) $('#wlTx').onclick = function () { WEDIT = false; draw(); };
    if ($('#wlTr')) $('#wlTr').onclick = async function () { if (!window.confirm('Go back to the original messages?')) return; try { W = await X.api('wl-tpl', { reset: true, gaps: W.gaps }); WEDIT = false; WN = {}; draw(); } catch (e) { X.toast(e.message); } };
    if ($('#wlTs')) $('#wlTs').onclick = async function () { try { W = await X.api('wl-tpl', { s1: $('#wlS1').value, s2: $('#wlS2').value, s3: $('#wlS3').value, gaps: { s2: +$('#wlG2').value, s3: +$('#wlG3').value } }); WEDIT = false; WN = {}; draw(); X.toast('💾 Messages saved'); } catch (e) { X.toast(e.message); } };
  }
  function draw() {
    if (MODE === 'welcome' && W) return drawWelcome();
    var pct = V.total ? Math.round(V.reached / V.total * 100) : 0;
    $('#view').innerHTML = '<div class="wrap" style="max-width:820px">' + modeBar() + '<style>.shn{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #EEE9DD;border-radius:10px;background:#fff;cursor:pointer}.shn.ok{background:#E8F5EE;border-color:#BFE3CF}.shn b{font-size:14px;word-break:break-all}.shg{display:grid;grid-template-columns:repeat(auto-fill,minmax(185px,1fr));gap:6px;margin:10px 0}</style>' +
      '<div class="card" style="padding:12px 14px"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>🔁 Round ' + V.round + ' · ' + V.reached + ' of ' + V.total + ' followers reached</b><span class="muted" style="font-size:12.5px">' + (V.skipped ? '🚫 ' + V.skipped + ' never sent' : '') + '</span></div>' +
        '<div style="height:8px;border-radius:999px;background:#F1EFEA;overflow:hidden;margin-top:8px"><i style="display:block;height:100%;width:' + pct + '%;background:#057A44"></i></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:6px">Each post goes to the next 20 who haven’t had one this round. When everyone has, a new round starts. Nothing is sent from HQ — you send them in Instagram.</div></div>' + lookupHtml(REST) +
      '<div class="card" style="padding:12px 14px;margin-top:10px"><b>1. Paste your post link</b><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="shU" placeholder="https://www.instagram.com/p/…" inputmode="url" style="flex:1;min-width:220px"><button class="btn primary" id="shGo">📤 Get my next 20</button></div>' +
        (B ? batchHtml() : '') + '</div>' +
      (V.posts.length ? '<div class="h2">Recent posts</div><div class="card" style="padding:4px 14px">' + V.posts.map(function (p) { return '<div class="row" style="justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #F3F1EC;flex-wrap:wrap"><a href="' + esc(p.url) + '" target="_blank" rel="noopener" style="font-size:13.5px">' + esc(p.url.replace('https://www.instagram.com', '')) + '</a><span class="muted" style="font-size:12.5px">' + p.sent + ' sent' + (p.open.length ? ' · <a href="#" data-shres="' + esc(p.url) + '">20 waiting — open</a>' : '') + ' · <a href="#" data-shmore="' + esc(p.url) + '">＋ 20 more</a></span></div>'; }).join('') + '</div>' : '') +
      '<div class="h2">Add followers</div><div class="card" style="padding:12px 14px"><div class="chipbar">' + [['file', '📥 Instagram file'], ['shots', '📸 Screenshots'], ['paste', '📋 Paste'], ['type', '⌨️ Type names'], ['comm', '💬 My commenters']].map(function (t) { return '<button class="chip" data-shtab="' + t[0] + '" aria-pressed="' + (TAB === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div><div id="shAdd" style="margin-top:10px">' + addHtml() + '</div></div>' +
      '<div class="h2">Your list <span class="muted" style="font-size:13px;font-weight:500">· ' + (V.total + V.skipped) + ' people' + (V.removed ? ' · 🙅🏾 ' + V.removed + ' removed' : '') + '</span></div><div class="card" style="padding:10px 14px"><button class="btn ghost" id="shPl">' + (PL ? '🔄 Refresh the list' : '👀 Show everyone') + '</button>' + (PL ? peopleHtml() : '') + '</div></div>';
    bind();
  }
  function batchHtml() {
    var n = B.batch.filter(function (u) { return DONE[u]; }).length;
    return '<div style="margin-top:12px;border-top:1px solid #F0EDE6;padding-top:10px">' + (B.newRound ? '<div style="font-size:13px;color:#057A44;font-weight:700;margin-bottom:6px">🎉 Everyone had a share — round ' + V.round + ' has started.</div>' : '') +
      '<b>2. Send it to these ' + B.batch.length + '</b> <span class="muted" style="font-size:12.5px">· <span id="shTk">' + n + '</span> sent</span>' +
      '<div class="muted" style="font-size:12.5px;margin-top:2px"><b>Tap a name</b> → your note (with the post link) is copied and their Instagram chat opens → <b>paste and send</b> → come back for the next one. Each name you tap is <b>recorded as sent</b> straight away (✅) — tap ↩️ Not sent if you didn’t send it after all. <span style="opacity:.8">Or send them all from the post’s ✈️ button in Instagram with 📋 Copy all names.</span></div>' +
      (B.resting ? '<div class="muted" style="font-size:12.5px;margin-top:4px">⏸️ ' + B.resting + ' people skipped — messaged in the last ' + REST + ' days, or marked 🚫.</div>' : '') +
      '<div class="shg">' + B.batch.map(function (u) { var h = B.hist && B.hist[u]; return '<div class="shn' + (DONE[u] ? ' ok' : '') + '" data-shu="' + esc(u) + '"><span>' + (DONE[u] ? '✅' : '💬') + '</span><div style="flex:1;min-width:0"><b>@' + esc(u) + '</b>' + (DONE[u] ? '<div style="font-size:11.5px;color:#057A44;font-weight:700">✅ Sent ' + when(DONE[u]) + ' · <a href="#" data-shun="' + esc(u) + '" style="color:#B42318">↩️ Not sent</a></div>' : actLine(B.act && B.act[u]) + histLine(h)) + '</div><button class="nb" data-mlh="' + esc(u) + '" title="Message history" style="background:none;border:none;cursor:pointer;font-size:15px;padding:0 2px">📒</button>' + (DONE[u] ? '' : '<button class="nb" data-shout="' + esc(u) + '" title="Not my audience — remove" style="background:none;border:none;cursor:pointer;font-size:15px;padding:0 2px">🙅🏾</button>') + '</div>'; }).join('') + '</div>' +
      '<div style="margin-top:6px"><button class="btn ghost" id="shAll">📋 Copy all names</button> <span class="muted" style="font-size:12px">· 🙅🏾 = not my audience (removes them for good)</span></div>' +
      notesBox() +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center"><button class="btn primary" id="shFin">✅ Finish this batch</button><span class="muted" style="font-size:12.5px">The ' + Object.keys(DONE).length + ' you sent stay recorded; anyone you didn’t message goes back for the next post.</span></div></div>';
  }
  function addHtml() {
    if (TAB === 'file') return '<div style="font-size:13px;line-height:1.55"><b>Your whole followers list, straight from Instagram</b><ol style="margin:6px 0 0;padding-left:20px">' +
      '<li>Instagram app → <b>Settings</b> → <b>Accounts Centre</b> → <b>Your information and permissions</b> → <b>Download your information</b></li>' +
      '<li>Choose <b>Some of your information</b> → tick <b>Followers and following</b> → <b>Download to device</b></li>' +
      '<li>Date range: <b>All time</b> · Format: <b>JSON</b> → <b>Create files</b></li><li>Instagram emails you when it’s ready — download the zip, then upload it here.</li></ol>' +
      '<div class="muted" style="font-size:12.5px;margin-top:4px">Do it again each month — new followers are added, everyone already here is kept, 🚫 Don’t-send people stay skipped and 🙅🏾 removed people stay out. Commenters on your posts are also added by themselves every night.</div></div>' +
      '<input type="file" id="shZ" accept=".zip,.json,.html,application/zip,application/json,text/html" style="margin-top:10px"><div class="muted" id="shZn" style="font-size:12.5px;margin-top:4px"></div>';
    if (TAB === 'shots') return '<div class="muted" style="font-size:12.5px">On Instagram: your profile → Followers → screenshot the list as you scroll (up to 8 at a time). We read the usernames.</div><input type="file" id="shF" accept="image/*" multiple style="margin-top:8px"><div class="muted" id="shFn" style="font-size:12.5px;margin-top:4px">' + (SHOTS.length ? SHOTS.length + ' screenshot(s) ready' : '') + '</div><button class="btn primary" id="shAddGo" style="margin-top:8px">➕ Add these followers</button>';
    if (TAB === 'paste') return '<div class="muted" style="font-size:12.5px">Paste text that has usernames in it — a copied followers list, comments, or @mentions.</div><textarea id="shT" rows="5" style="margin-top:6px"></textarea><button class="btn primary" id="shAddGo" style="margin-top:8px">➕ Add these followers</button>';
    if (TAB === 'type') return '<div class="muted" style="font-size:12.5px">Usernames separated by commas or spaces.</div><textarea id="shT" rows="3" placeholder="@name1, @name2" style="margin-top:6px"></textarea><button class="btn primary" id="shAddGo" style="margin-top:8px">➕ Add</button>';
    return '<div class="muted" style="font-size:12.5px">Adds everyone who commented on your last 12 posts — through your Instagram connection. Your most engaged followers.</div><button class="btn primary" id="shAddGo" style="margin-top:8px">💬 Add my commenters</button>';
  }
  function peopleHtml() {
    var IN = PL.people.filter(function (p) { return !p.out; }), OUT = PL.people.filter(function (p) { return p.out; });
    var q = Q.trim().toLowerCase(), l = (LV === 'out' ? OUT : IN).filter(function (p) { return (!q || p.u.indexOf(q.replace(/^@/, '')) >= 0) && (!LV || LV === 'out' || (p.act && p.act.lv) === LV); });
    var cnt = function (v) { return IN.filter(function (p) { return p.act && p.act.lv === v; }).length; };
    var nSel = Object.keys(SEL).length;
    return '<div class="chipbar" style="margin-top:8px">' + [['', 'All (' + IN.length + ')'], ['g', '🟢 Active (' + cnt('g') + ')'], ['y', '🟡 Recent (' + cnt('y') + ')'], ['u', '⚪ No signs (' + cnt('u') + ')'], ['out', '🙅🏾 Removed (' + OUT.length + ')']].map(function (c) { return '<button class="chip" data-shlv="' + c[0] + '" aria-pressed="' + (LV === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<input id="shQ" placeholder="Search a username" value="' + esc(Q) + '" style="margin-top:8px">' +
      (LV === 'out' ? '<div class="muted" style="font-size:12.5px;margin-top:6px">Not your audience — they get no shares, welcome messages or DMs, and stay out when you import again. Tap ↩️ Put back if you change your mind.</div>'
        : '<div class="row" style="gap:8px;margin-top:6px;align-items:center;flex-wrap:wrap"><span class="muted" style="font-size:12.5px">Tick people who aren’t your audience, then</span><button class="btn ghost" id="shOutSel" style="padding:4px 10px;font-size:12.5px;color:#B42318"' + (nSel ? '' : ' disabled') + '>🙅🏾 Remove ' + (nSel || '') + ' selected</button>' + (nSel ? '<a href="#" id="shSelClr" style="font-size:12.5px">Clear</a>' : '') + '</div>') +
      '<div style="max-height:420px;overflow:auto;margin-top:6px">' + l.slice(0, 400).map(function (p) {
      if (p.out) return '<div class="row" style="gap:6px;padding:6px 0;border-top:1px solid #F3F1EC;align-items:center"><span style="flex:1;font-size:13.5px;min-width:0;color:#6B7280">🙅🏾 @' + esc(p.u) + ' <span class="muted" style="font-size:11.5px">· ' + esc(p.src) + '</span></span><button class="btn ghost" data-shback="' + esc(p.u) + '" style="padding:3px 8px;font-size:12px">↩️ Put back</button></div>';
      return '<div class="row" style="gap:6px;padding:6px 0;border-top:1px solid #F3F1EC;align-items:center"><input type="checkbox" data-shsel="' + esc(p.u) + '"' + (SEL[p.u] ? ' checked' : '') + ' style="width:18px;height:18px;flex:none;margin:0"><span style="flex:1;font-size:13.5px;min-width:0"><span style="' + (p.skip ? 'color:#9CA3AF;text-decoration:line-through' : '') + '">@' + esc(p.u) + '</span> <span class="muted" style="font-size:11.5px">· ' + esc(p.src) + (p.got ? ' · ✅ this round' : '') + '</span>' + actLine(p.act) + histLine(p.hist) + '</span><button class="btn ghost" data-mlh="' + esc(p.u) + '" style="padding:3px 8px;font-size:12px">📒</button>' +
        '<button class="btn ghost" data-shskip="' + esc(p.u) + '" data-on="' + (p.skip ? '' : '1') + '" style="padding:3px 8px;font-size:12px">' + (p.skip ? '↩️ Send again' : '🚫 Don’t send') + '</button><button class="btn ghost" data-shrm="' + esc(p.u) + '" title="Not my audience — remove" style="padding:3px 8px;font-size:12px;color:#B42318">🙅🏾</button></div>';
    }).join('') + (l.length > 400 ? '<div class="muted" style="font-size:12px;padding:6px 0">Showing 400 — search to find others.</div>' : '') + '</div>';
  }
  function bind() {
    $('#shGo').onclick = function () { go($('#shU').value.trim(), this); };
    $('#shU').onkeydown = function (e) { if (e.key === 'Enter') $('#shGo').click(); };
    $$('[data-shres]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); go(a.dataset.shres); }; });
    $$('[data-shmore]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); go(a.dataset.shmore); }; });
    $$('[data-shtab]').forEach(function (b) { b.onclick = function () { TAB = b.dataset.shtab; draw(); }; });
    bindMode(); bindLookup(function (r) { REST = r; });
    $$('[data-mlh]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); history(b.dataset.mlh); }; });
    $$('[data-shlv]').forEach(function (b) { b.onclick = function () { LV = b.dataset.shlv; draw(); }; });
    // tap a name → the note (with the post link) is copied and their Instagram DM opens — just paste and send
    $$('[data-shu]').forEach(function (d) { d.onclick = function () { var u = d.dataset.shu, t = msgFor(u);
      try { if (navigator.clipboard) navigator.clipboard.writeText(t).catch(function () {}); } catch (e) {}
      window.open('https://ig.me/m/' + encodeURIComponent(u), '_blank', 'noopener');
      X.toast('📋 Message #' + verNo(u) + ' copied — paste it in @' + u + '’s DM and send. Recorded as sent ✅');
      if (DONE[u]) return;
      DONE[u] = new Date().toISOString(); draw();
      X.api('sh-one', { id: B.post.id, u: u, text: t }).then(function (r) { DONE = r.done || DONE; V = r; draw(); }).catch(function (e) { delete DONE[u]; draw(); X.toast('⚠️ Couldn’t record @' + u + ' — ' + e.message); });
    }; });
    $$('[data-shun]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); e.stopPropagation(); var u = a.dataset.shun; delete DONE[u]; draw();
      X.api('sh-unone', { id: B.post.id, u: u }).then(function (r) { DONE = r.done || {}; V = r; draw(); X.toast('↩️ @' + u + ' marked not sent'); }).catch(function (x) { X.toast(x.message); }); }; });
    if ($('#shAll')) $('#shAll').onclick = function () { copy(B.batch.map(function (u) { return '@' + u; }).join(' '), 'All ' + B.batch.length + ' names copied'); };
    if ($('#shNote')) $('#shNote').onclick = function () { var l = versions(); copy(l[NI % l.length] + (NT.link ? '\n\n' + B.post.url : ''), 'Message copied'); };
    bindNotes();
    if ($('#shFin')) $('#shFin').onclick = async function () { var n = Object.keys(DONE).length; if (!n && !window.confirm('You haven’t sent to anyone in this batch. Finish and give them all back?')) return; this.disabled = true; try { V = await X.api('sh-finish', { id: B.post.id }); B = null; DONE = {}; draw(); X.toast('✅ ' + n + ' sent' + (V.back ? ' · ' + V.back + ' back in the queue' : '')); } catch (e) { this.disabled = false; X.toast(e.message); } };
    if ($('#shBack')) $('#shBack').onclick = async function () { this.disabled = true; try { V = await X.api('sh-back', { id: B.post.id }); B = null; DONE = {}; draw(); X.toast('↩️ Given back to the round'); } catch (e) { this.disabled = false; X.toast(e.message); } };
    if ($('#shZ')) $('#shZ').onchange = function () { var f = this.files && this.files[0]; this.value = ''; if (f) importFile(f); };
    if ($('#shF')) $('#shF').onchange = async function () { var fs = [].slice.call(this.files || []); for (var i = 0; i < fs.length && SHOTS.length < 8; i++) { try { SHOTS.push(await X.shrink(fs[i], 1100)); } catch (e) { X.toast(e.message); } } $('#shFn').textContent = SHOTS.length + ' screenshot(s) ready'; };
    if ($('#shAddGo')) $('#shAddGo').onclick = async function () {
      var b = this, a, body;
      if (TAB === 'shots') { if (!SHOTS.length) return X.toast('Add a screenshot first.'); a = 'sh-img'; body = { images: SHOTS }; }
      else if (TAB === 'paste' || TAB === 'type') { var t = $('#shT').value.trim(); if (!t) return X.toast('Paste or type some usernames first.'); a = TAB === 'paste' ? 'sh-text' : 'sh-typed'; body = { text: t }; }
      else { a = 'sh-comm'; body = { n: 12 }; }
      b.disabled = true; var lb = b.textContent; b.textContent = '⏳ Adding…';
      try { var r = await X.api(a, body); V = r; SHOTS = []; PL = null; draw(); X.toast('➕ ' + r.added + ' new follower' + (r.added === 1 ? '' : 's') + ' added' + (r.found > r.added ? ' (' + (r.found - r.added) + ' already on your list)' : '')); }
      catch (e) { b.disabled = false; b.textContent = lb; X.toast(e.message); }
    };
    $('#shPl').onclick = async function () { try { PL = await X.api('sh-list', {}); draw(); } catch (e) { X.toast(e.message); } };
    if ($('#shQ')) $('#shQ').oninput = function () { Q = this.value; var pos = this.selectionStart; draw(); var q = $('#shQ'); q.focus(); q.setSelectionRange(pos, pos); };
    $$('[data-shskip]').forEach(function (b) { b.onclick = async function () { try { PL = await X.api('sh-person', { u: b.dataset.shskip, f: { skip: !!b.dataset.on } }); V = await X.api('sh-view', {}); draw(); } catch (e) { X.toast(e.message); } }; });
    var outDo = async function (users, on) { try { PL = await X.api('sh-out', { users: users, on: on }); V = await X.api('sh-view', {}); users.forEach(function (u) { delete SEL[u]; }); if (on && B) { B.batch = B.batch.filter(function (u) { return users.indexOf(u) < 0 || DONE[u]; }); } draw(); X.toast(on ? '🙅🏾 ' + (users.length === 1 ? '@' + users[0] : users.length + ' people') + ' removed — they won’t be messaged or come back on import' : '↩️ @' + users[0] + ' is back on your list'); } catch (e) { X.toast(e.message); } };
    $$('[data-shrm]').forEach(function (b) { b.onclick = function () { if (window.confirm('Remove @' + b.dataset.shrm + ' — not your audience?\n\nNo shares, welcome messages or DMs, and they won’t come back when you import again. You can put them back later.')) outDo([b.dataset.shrm], true); }; });
    $$('[data-shout]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); if (window.confirm('Remove @' + b.dataset.shout + ' — not your audience?\n\nThey’ll leave this batch and all your lists for good (you can put them back from Your list → 🙅🏾 Removed).')) outDo([b.dataset.shout], true); }; });
    $$('[data-shback]').forEach(function (b) { b.onclick = function () { outDo([b.dataset.shback], false); }; });
    $$('[data-shsel]').forEach(function (c) { c.onchange = function () { if (c.checked) SEL[c.dataset.shsel] = 1; else delete SEL[c.dataset.shsel]; var n = Object.keys(SEL).length, bt = $('#shOutSel'); if (bt) { bt.disabled = !n; bt.textContent = '🙅🏾 Remove ' + (n || '') + ' selected'; } }; });
    if ($('#shOutSel')) $('#shOutSel').onclick = function () { var us = Object.keys(SEL); if (us.length && window.confirm('Remove ' + us.length + ' people — not your audience?\n\nNo shares, welcome messages or DMs, and they won’t come back when you import again.')) outDo(us, true); };
    if ($('#shSelClr')) $('#shSelClr').onclick = function (e) { e.preventDefault(); SEL = {}; draw(); };
  }
  // 📥 Instagram's own data download: pull every follower's username out of the zip (or the followers file inside it)
  function namesFrom(text, isJson) {
    var out = [];
    if (isJson) {
      try {
        var walk = function (o) {
          if (Array.isArray(o)) return o.forEach(walk);
          if (!o || typeof o !== 'object') return;
          if (Array.isArray(o.string_list_data)) { o.string_list_data.forEach(function (d) { var u = d.value || d.href || o.title; if (u) out.push({ u: u, t: d.timestamp || 0 }); }); return; }
          Object.keys(o).forEach(function (k) { if (/following/i.test(k) && !/followers/i.test(k)) return; walk(o[k]); });
        };
        walk(JSON.parse(text));
      } catch (e) { throw new Error('That file couldn’t be read — upload the zip Instagram sent you.'); }
    } else { var re = /href="https?:\/\/(?:www\.)?instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{2,30})\/?"/g, m; while ((m = re.exec(text))) out.push(m[1]); }
    return out.map(function (x) { var o = typeof x === 'object' ? x : { u: x, t: 0 }; return { u: String(o.u).replace(/^https?:\/\/(www\.)?instagram\.com\/(_u\/)?/, '').replace(/[\/?#].*$/, '').replace(/^@/, '').toLowerCase(), t: o.t || 0 }; }).filter(function (o) { return /^[a-z0-9._]{2,30}$/.test(o.u); });
  }
  async function needZip() { if (window.JSZip) return; await new Promise(function (ok, bad) { var t = document.createElement('script'); t.src = '/vendor/jszip-3.10.2.min.js'; t.onload = ok; t.onerror = function () { bad(new Error('Couldn’t open the zip — try again.')); }; document.head.appendChild(t); }); }
  async function importFile(f) {
    var n = $('#shZn'), say = function (t) { if (n) n.textContent = t; };
    try {
      say('⏳ Reading ' + f.name + '…');
      var names = [];
      if (/\.zip$/i.test(f.name) || /zip/.test(f.type)) {
        await needZip(); var z = await JSZip.loadAsync(f);
        var files = Object.keys(z.files).filter(function (p) { var b = p.split('/').pop(); return /^followers(_\d+)?\.(json|html)$/i.test(b); });
        if (!files.length) throw new Error('No followers file in that zip — make sure you ticked “Followers and following”.');
        for (var i = 0; i < files.length; i++) names = names.concat(namesFrom(await z.file(files[i]).async('string'), /\.json$/i.test(files[i])));
      } else {
        if (/following/i.test(f.name) && !/followers/i.test(f.name)) throw new Error('That’s the “following” file — upload followers_1 (or the whole zip).');
        names = namesFrom(await f.text(), /\.json$/i.test(f.name) || /json/.test(f.type));
      }
      var seenU = {}; names = names.filter(function (o) { if (seenU[o.u]) return false; seenU[o.u] = 1; return true; });
      var dated = names.filter(function (o) { return o.t; }).length;
      if (!names.length) throw new Error('No usernames found in that file.');
      say('⏳ Adding ' + names.length.toLocaleString('en-GB') + ' followers…');
      var added = 0, r = null;
      for (var k = 0; k < names.length; k += 3000) { r = await X.api('sh-import', { names: names.slice(k, k + 3000) }); added += r.added; say('⏳ Adding… ' + Math.min(k + 3000, names.length).toLocaleString('en-GB') + ' of ' + names.length.toLocaleString('en-GB')); }
      V = r; PL = null; draw();
      X.toast('📥 ' + names.length.toLocaleString('en-GB') + ' followers found · ' + added.toLocaleString('en-GB') + ' new added' + (dated ? '' : ' · tip: the JSON download also brings the date each person followed you'));
    } catch (e) { say('⚠️ ' + (e.message || 'Couldn’t read that file.')); X.toast(e.message || 'Couldn’t read that file.'); }
  }
  async function go(url, btn) {
    if (!/instagram\.com\/.+\/?(p|reel|reels|tv)\//i.test(url) && !/instagram\.com\/(p|reel|reels|tv)\//i.test(url)) return X.toast('Paste the link to one of your Instagram posts or Reels.');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Picking 20…'; }
    try { var r = await X.api('sh-next', { url: url }); V = r; B = r; DONE = r.done || {}; EDN = false; NI = Math.floor(Math.random() * versions().length); REMIX = null; NEDIT = -1; draw(); $('#shU').value = r.post.url; }
    catch (e) { if (btn) { btn.disabled = false; btn.textContent = '📤 Get my next 20'; } X.toast(e.message); }
  }

  window.HQShare = { init: function (x) { X = x; }, view: view, history: function (u) { return history(u); }, histLine: function (h) { return histLine(h); }, actLine: function (a) { return actLine(a); }, lookupHtml: function (r, p) { return lookupHtml(r, p); }, bindLookup: bindLookup };
})();
