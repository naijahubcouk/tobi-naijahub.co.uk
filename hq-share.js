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
  var X = null, V = null, B = null, TAB = 'file', SHOTS = [], PL = null, Q = '', DONE = {};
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
  function noteFor(post) { var own = ls(LSP, {})[codeOf(post.url)]; if (own) return own; var l = allNotes(); return l[NI % l.length] + '\n\n' + post.url; }
  function setPostNote(post, t) { var o = ls(LSP, {}); o[codeOf(post.url)] = t; var ks = Object.keys(o); if (ks.length > 60) delete o[ks[0]]; lsSet(LSP, o); }

  async function view() {
    $('#ttl').textContent = '📤 Share to followers';
    $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap" style="max-width:820px"><p class="muted">Loading…</p></div>';
    try { V = await X.api('sh-view', {}); draw(); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; }
  }
  function draw() {
    var pct = V.total ? Math.round(V.reached / V.total * 100) : 0;
    $('#view').innerHTML = '<div class="wrap" style="max-width:820px"><style>.shn{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #EEE9DD;border-radius:10px;background:#fff;cursor:pointer}.shn.ok{background:#E8F5EE;border-color:#BFE3CF}.shn b{flex:1;font-size:14px;word-break:break-all}.shg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin:10px 0}</style>' +
      '<div class="card" style="padding:12px 14px"><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>🔁 Round ' + V.round + ' · ' + V.reached + ' of ' + V.total + ' followers reached</b><span class="muted" style="font-size:12.5px">' + (V.skipped ? '🚫 ' + V.skipped + ' never sent' : '') + '</span></div>' +
        '<div style="height:8px;border-radius:999px;background:#F1EFEA;overflow:hidden;margin-top:8px"><i style="display:block;height:100%;width:' + pct + '%;background:#057A44"></i></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:6px">Each post goes to the next 20 who haven’t had one this round. When everyone has, a new round starts. Nothing is sent from HQ — you send them in Instagram.</div></div>' +
      '<div class="card" style="padding:12px 14px;margin-top:10px"><b>1. Paste your post link</b><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="shU" placeholder="https://www.instagram.com/p/…" inputmode="url" style="flex:1;min-width:220px"><button class="btn primary" id="shGo">📤 Get my next 20</button></div>' +
        (B ? batchHtml() : '') + '</div>' +
      (V.posts.length ? '<div class="h2">Recent posts</div><div class="card" style="padding:4px 14px">' + V.posts.map(function (p) { return '<div class="row" style="justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #F3F1EC;flex-wrap:wrap"><a href="' + esc(p.url) + '" target="_blank" rel="noopener" style="font-size:13.5px">' + esc(p.url.replace('https://www.instagram.com', '')) + '</a><span class="muted" style="font-size:12.5px">' + p.sent + ' sent' + (p.open.length ? ' · <a href="#" data-shres="' + esc(p.url) + '">20 waiting — open</a>' : '') + ' · <a href="#" data-shmore="' + esc(p.url) + '">＋ 20 more</a></span></div>'; }).join('') + '</div>' : '') +
      '<div class="h2">Add followers</div><div class="card" style="padding:12px 14px"><div class="chipbar">' + [['file', '📥 Instagram file'], ['shots', '📸 Screenshots'], ['paste', '📋 Paste'], ['type', '⌨️ Type names'], ['comm', '💬 My commenters']].map(function (t) { return '<button class="chip" data-shtab="' + t[0] + '" aria-pressed="' + (TAB === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div><div id="shAdd" style="margin-top:10px">' + addHtml() + '</div></div>' +
      '<div class="h2">Your list <span class="muted" style="font-size:13px;font-weight:500">· ' + (V.total + V.skipped) + ' people</span></div><div class="card" style="padding:10px 14px"><button class="btn ghost" id="shPl">' + (PL ? '🔄 Refresh the list' : '👀 Show everyone') + '</button>' + (PL ? peopleHtml() : '') + '</div></div>';
    bind();
  }
  function batchHtml() {
    var n = B.batch.filter(function (u) { return DONE[u]; }).length;
    return '<div style="margin-top:12px;border-top:1px solid #F0EDE6;padding-top:10px">' + (B.newRound ? '<div style="font-size:13px;color:#057A44;font-weight:700;margin-bottom:6px">🎉 Everyone had a share — round ' + V.round + ' has started.</div>' : '') +
      '<b>2. Send it to these ' + B.batch.length + '</b> <span class="muted" style="font-size:12.5px">· <span id="shTk">' + n + '</span> ticked</span>' +
      '<div class="muted" style="font-size:12.5px;margin-top:2px">In Instagram: open <a href="' + esc(B.post.url) + '" target="_blank" rel="noopener">the post ↗</a> → tap ✈️ → search each name and select them → paste your note (below) → Send. Tap a name here to copy it and tick it off. If Instagram won’t let you pick ' + B.batch.length + ' at once, send in two goes.</div>' +
      '<div class="shg">' + B.batch.map(function (u) { return '<div class="shn' + (DONE[u] ? ' ok' : '') + '" data-shu="' + esc(u) + '"><span>' + (DONE[u] ? '✅' : '📋') + '</span><b>@' + esc(u) + '</b></div>'; }).join('') + '</div>' +
      '<div style="margin-top:6px"><button class="btn ghost" id="shAll">📋 Copy all names</button></div>' +
      '<div style="margin-top:10px;border:1px solid #EEE9DD;border-radius:12px;padding:10px 12px;background:#FAF8F3"><b style="font-size:13.5px">💬 Your note (with the link)</b>' +
        (EDN ? '<textarea id="shNt" rows="4" maxlength="600" style="margin-top:6px">' + esc(noteFor(B.post)) + '</textarea><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn primary" id="shNs">💾 Use this</button><button class="btn ghost" id="shNfav">⭐ Save as one of my notes</button><button class="btn ghost" id="shNx">Cancel</button></div>'
          : '<div style="white-space:pre-wrap;font-size:14px;margin-top:6px;word-break:break-word">' + esc(noteFor(B.post)) + '</div><div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn primary" id="shNote">📋 Copy note</button><button class="btn ghost" id="shNsw">🔄 Another one</button><button class="btn ghost" id="shNe">✏️ Edit</button></div>') + '</div>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="shSent">✅ Sent to these ' + B.batch.length + '</button><button class="btn ghost" id="shBack">↩️ Didn’t send — give them back</button></div></div>';
  }
  function addHtml() {
    if (TAB === 'file') return '<div style="font-size:13px;line-height:1.55"><b>Your whole followers list, straight from Instagram</b><ol style="margin:6px 0 0;padding-left:20px">' +
      '<li>Instagram app → <b>Settings</b> → <b>Accounts Centre</b> → <b>Your information and permissions</b> → <b>Download your information</b></li>' +
      '<li>Choose <b>Some of your information</b> → tick <b>Followers and following</b> → <b>Download to device</b></li>' +
      '<li>Date range: <b>All time</b> · Format: <b>JSON</b> → <b>Create files</b></li><li>Instagram emails you when it’s ready — download the zip, then upload it here.</li></ol>' +
      '<div class="muted" style="font-size:12.5px;margin-top:4px">Do it again each month — new followers are added, everyone already here is kept, and 🚫 Don’t-send people stay skipped. Commenters on your posts are also added by themselves every night.</div></div>' +
      '<input type="file" id="shZ" accept=".zip,.json,.html,application/zip,application/json,text/html" style="margin-top:10px"><div class="muted" id="shZn" style="font-size:12.5px;margin-top:4px"></div>';
    if (TAB === 'shots') return '<div class="muted" style="font-size:12.5px">On Instagram: your profile → Followers → screenshot the list as you scroll (up to 8 at a time). We read the usernames.</div><input type="file" id="shF" accept="image/*" multiple style="margin-top:8px"><div class="muted" id="shFn" style="font-size:12.5px;margin-top:4px">' + (SHOTS.length ? SHOTS.length + ' screenshot(s) ready' : '') + '</div><button class="btn primary" id="shAddGo" style="margin-top:8px">➕ Add these followers</button>';
    if (TAB === 'paste') return '<div class="muted" style="font-size:12.5px">Paste text that has usernames in it — a copied followers list, comments, or @mentions.</div><textarea id="shT" rows="5" style="margin-top:6px"></textarea><button class="btn primary" id="shAddGo" style="margin-top:8px">➕ Add these followers</button>';
    if (TAB === 'type') return '<div class="muted" style="font-size:12.5px">Usernames separated by commas or spaces.</div><textarea id="shT" rows="3" placeholder="@name1, @name2" style="margin-top:6px"></textarea><button class="btn primary" id="shAddGo" style="margin-top:8px">➕ Add</button>';
    return '<div class="muted" style="font-size:12.5px">Adds everyone who commented on your last 12 posts — through your Instagram connection. Your most engaged followers.</div><button class="btn primary" id="shAddGo" style="margin-top:8px">💬 Add my commenters</button>';
  }
  function peopleHtml() {
    var q = Q.trim().toLowerCase(), l = PL.people.filter(function (p) { return !q || p.u.indexOf(q.replace(/^@/, '')) >= 0; });
    return '<input id="shQ" placeholder="Search a username" value="' + esc(Q) + '" style="margin-top:8px"><div style="max-height:420px;overflow:auto;margin-top:6px">' + l.slice(0, 400).map(function (p) {
      return '<div class="row" style="gap:6px;padding:6px 0;border-top:1px solid #F3F1EC;align-items:center"><span style="flex:1;font-size:13.5px;' + (p.skip ? 'color:#9CA3AF;text-decoration:line-through' : '') + '">@' + esc(p.u) + ' <span class="muted" style="font-size:11.5px">· ' + esc(p.src) + (p.got ? ' · ✅ this round' : '') + '</span></span>' +
        '<button class="btn ghost" data-shskip="' + esc(p.u) + '" data-on="' + (p.skip ? '' : '1') + '" style="padding:3px 8px;font-size:12px">' + (p.skip ? '↩️ Send again' : '🚫 Don’t send') + '</button><button class="btn ghost" data-shrm="' + esc(p.u) + '" style="padding:3px 8px;font-size:12px">✕</button></div>';
    }).join('') + (l.length > 400 ? '<div class="muted" style="font-size:12px;padding:6px 0">Showing 400 — search to find others.</div>' : '') + '</div>';
  }
  function bind() {
    $('#shGo').onclick = function () { go($('#shU').value.trim(), this); };
    $('#shU').onkeydown = function (e) { if (e.key === 'Enter') $('#shGo').click(); };
    $$('[data-shres]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); go(a.dataset.shres); }; });
    $$('[data-shmore]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); go(a.dataset.shmore); }; });
    $$('[data-shtab]').forEach(function (b) { b.onclick = function () { TAB = b.dataset.shtab; draw(); }; });
    $$('[data-shu]').forEach(function (d) { d.onclick = function () { var u = d.dataset.shu; copy(u, '@' + u + ' copied'); DONE[u] = true; d.classList.add('ok'); d.querySelector('span').textContent = '✅'; var k = $('#shTk'); if (k) k.textContent = B.batch.filter(function (x) { return DONE[x]; }).length; }; });
    if ($('#shAll')) $('#shAll').onclick = function () { copy(B.batch.map(function (u) { return '@' + u; }).join(' '), 'All ' + B.batch.length + ' names copied'); };
    if ($('#shNote')) $('#shNote').onclick = function () { copy(noteFor(B.post), 'Note copied — paste it in the message box'); };
    if ($('#shNsw')) $('#shNsw').onclick = function () { var o = ls(LSP, {}); delete o[codeOf(B.post.url)]; lsSet(LSP, o); NI++; draw(); };
    if ($('#shNe')) $('#shNe').onclick = function () { EDN = true; draw(); var t = $('#shNt'); if (t) t.focus(); };
    if ($('#shNx')) $('#shNx').onclick = function () { EDN = false; draw(); };
    if ($('#shNs')) $('#shNs').onclick = function () { var t = $('#shNt').value.trim(); if (!t) return X.toast('Write a note first.'); setPostNote(B.post, t); EDN = false; draw(); X.toast('💾 Note kept for this post'); };
    if ($('#shNfav')) $('#shNfav').onclick = function () {
      var t = $('#shNt').value.trim().replace(B.post.url, '').trim(); if (!t) return X.toast('Write a note first.');
      var l = ls(LSN, []).filter(function (x) { return x !== t; }); l.unshift(t); lsSet(LSN, l.slice(0, 20)); NI = 0; setPostNote(B.post, $('#shNt').value.trim()); EDN = false; draw(); X.toast('⭐ Saved — it’ll come up first next time');
    };
    if ($('#shSent')) $('#shSent').onclick = async function () { this.disabled = true; try { V = await X.api('sh-sent', { id: B.post.id }); B = null; DONE = {}; draw(); X.toast('✅ Marked sent — the next post gets the next 20'); } catch (e) { this.disabled = false; X.toast(e.message); } };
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
    $$('[data-shrm]').forEach(function (b) { b.onclick = async function () { if (!window.confirm('Take @' + b.dataset.shrm + ' off your list?')) return; try { PL = await X.api('sh-person', { u: b.dataset.shrm, f: { remove: true } }); V = await X.api('sh-view', {}); draw(); } catch (e) { X.toast(e.message); } }; });
  }
  // 📥 Instagram's own data download: pull every follower's username out of the zip (or the followers file inside it)
  function namesFrom(text, isJson) {
    var out = [];
    if (isJson) {
      try {
        var walk = function (o) {
          if (Array.isArray(o)) return o.forEach(walk);
          if (!o || typeof o !== 'object') return;
          if (Array.isArray(o.string_list_data)) { o.string_list_data.forEach(function (d) { if (d.value) out.push(d.value); else if (d.href) out.push(d.href); }); if (o.title) out.push(o.title); return; }
          Object.keys(o).forEach(function (k) { if (/following/i.test(k) && !/followers/i.test(k)) return; walk(o[k]); });
        };
        walk(JSON.parse(text));
      } catch (e) { throw new Error('That file couldn’t be read — upload the zip Instagram sent you.'); }
    } else { var re = /href="https?:\/\/(?:www\.)?instagram\.com\/(?:_u\/)?([A-Za-z0-9._]{2,30})\/?"/g, m; while ((m = re.exec(text))) out.push(m[1]); }
    return out.map(function (u) { return String(u).replace(/^https?:\/\/(www\.)?instagram\.com\/(_u\/)?/, '').replace(/[\/?#].*$/, '').replace(/^@/, '').toLowerCase(); }).filter(function (u) { return /^[a-z0-9._]{2,30}$/.test(u); });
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
      names = names.filter(function (u, i, a) { return a.indexOf(u) === i; });
      if (!names.length) throw new Error('No usernames found in that file.');
      say('⏳ Adding ' + names.length.toLocaleString('en-GB') + ' followers…');
      var added = 0, r = null;
      for (var k = 0; k < names.length; k += 3000) { r = await X.api('sh-import', { names: names.slice(k, k + 3000) }); added += r.added; say('⏳ Adding… ' + Math.min(k + 3000, names.length).toLocaleString('en-GB') + ' of ' + names.length.toLocaleString('en-GB')); }
      V = r; PL = null; draw();
      X.toast('📥 ' + names.length.toLocaleString('en-GB') + ' followers found · ' + added.toLocaleString('en-GB') + ' new added');
    } catch (e) { say('⚠️ ' + (e.message || 'Couldn’t read that file.')); X.toast(e.message || 'Couldn’t read that file.'); }
  }
  async function go(url, btn) {
    if (!/instagram\.com\/.+\/?(p|reel|reels|tv)\//i.test(url) && !/instagram\.com\/(p|reel|reels|tv)\//i.test(url)) return X.toast('Paste the link to one of your Instagram posts or Reels.');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Picking 20…'; }
    try { var r = await X.api('sh-next', { url: url }); V = r; B = r; DONE = {}; EDN = false; NI = Math.floor(Math.random() * allNotes().length); draw(); $('#shU').value = r.post.url; }
    catch (e) { if (btn) { btn.disabled = false; btn.textContent = '📤 Get my next 20'; } X.toast(e.message); }
  }

  window.HQShare = { init: function (x) { X = x; }, view: view };
})();
