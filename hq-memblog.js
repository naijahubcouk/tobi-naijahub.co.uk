/*
 * Auntie Tobi HQ — ✍️ Member blog posts.
 * Business Club members write blog posts in Business Studio. Here Auntie Tobi reads them, fixes anything,
 * and publishes them (as an article in Publish to App → the app and /articles), sends them back with a note, or declines.
 * The member is only emailed if you tick "Email the member" — and you can see the email first.
 * HQ calls HQMemBlog.init({ api, sheet, toast, esc }) once, then HQMemBlog.view() for the #mblog page.
 */
(function () {
  'use strict';
  var X = null, ITEMS = [], CATS = [], F = 'review';
  var TABS = [['review', '⏳ Waiting'], ['changes', '✏️ Sent back'], ['published', '✅ Published'], ['declined', '❌ Declined'], ['all', 'All']];
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s); }
  function day(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function badge(n) { var b = $('#nMblog'); if (b) b.textContent = n || ''; }
  function count() { X.api('mb-count', {}).then(function (r) { badge(r.n); }).catch(function () {}); }
  var CSS = '<style>.mb-art{font-size:16px;line-height:1.65;max-width:720px}.mb-art h3{margin:18px 0 6px}.mb-art .at-call{border-radius:12px;padding:10px 12px;margin:12px 0;border-left:5px solid #1F8A55;background:#EEF7F1}.mb-art hr{border:0;border-top:1px solid #E6E1D3;margin:20px 0}.mb-art a{color:#05663A;font-weight:700}.mb-img{width:100%;max-width:720px;max-height:300px;object-fit:cover;border-radius:12px;display:block;margin-bottom:10px}</style>';

  function view() {
    $('#ttl').textContent = 'Member blog posts';
    $('#topRight').innerHTML = '<a class="btn ghost" href="/articles" target="_blank" rel="noopener">👀 Open the blog</a>';
    $('#view').innerHTML = '<div class="card" style="max-width:900px"><div class="muted">Loading…</div></div>';
    X.api('mb-list', {}).then(function (r) { ITEMS = r.items; CATS = r.cats; badge(ITEMS.filter(function (p) { return p.status === 'review'; }).length); draw(); })
      .catch(function (e) { $('#view').innerHTML = '<div class="err">' + esc(e.message || 'Couldn’t load the posts.') + '</div>'; });
  }
  function draw() {
    var list = ITEMS.filter(function (p) { return F === 'all' || p.status === F; });
    $('#view').innerHTML = CSS + '<div class="card" style="max-width:900px">' +
      '<p class="muted" style="margin:0 0 10px">Business Club members can send one blog post a month from Business Studio. Read it, fix anything you like, then publish it — it goes on the blog and in the app with a “Written by” box linking to their business. Members are only emailed if you choose to.</p>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap">' + TABS.map(function (t) { var n = t[0] === 'all' ? ITEMS.length : ITEMS.filter(function (p) { return p.status === t[0]; }).length; return '<button class="btn ' + (F === t[0] ? 'primary' : 'ghost') + ' sm" data-f="' + t[0] + '">' + t[1] + ' ' + n + '</button>'; }).join('') + '</div></div>' +
      '<div style="max-width:900px">' + (list.length ? list.map(function (p) {
        return '<div class="card" style="margin-top:10px"><div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start"><div><b style="font-size:17px">' + esc(p.title) + '</b>' +
          '<div class="muted" style="font-size:13px">' + esc((p.author && p.author.name) || '') + ' · ' + esc(p.email) + ' · ' + esc(p.category) + ' · ' + p.words + ' words · sent ' + esc(day(p.submittedAt)) + '</div></div><span class="muted" style="font-weight:700;white-space:nowrap">' + esc(p.statusText) + '</span></div>' +
          (p.note && p.status !== 'published' ? '<div style="font-size:13px;margin-top:6px;background:#FFF8E6;border-radius:8px;padding:6px 9px"><b>Your note:</b> ' + esc(p.note) + '</div>' : '') +
          '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap"><button class="btn primary sm" data-open="' + p.id + '">Read' + (p.status === 'review' ? ' &amp; decide' : '') + '</button>' + (p.link ? '<a class="btn ghost sm" href="' + esc(p.link) + '" target="_blank" rel="noopener">Open on the blog</a>' : '') + '</div></div>';
      }).join('') : '<div class="card muted" style="margin-top:10px">' + (F === 'review' ? 'No posts waiting — all caught up 🎉' : 'Nothing here.') + '</div>') + '</div>';
    $$('[data-f]').forEach(function (b) { b.onclick = function () { F = b.dataset.f; draw(); }; });
    $$('[data-open]').forEach(function (b) { b.onclick = function () { open(b.dataset.open); }; });
  }
  function byId(id) { return ITEMS.filter(function (p) { return p.id === id; })[0]; }
  function replace(item) { ITEMS = ITEMS.map(function (p) { return p.id === item.id ? item : p; }); badge(ITEMS.filter(function (p) { return p.status === 'review'; }).length); }

  function open(id) {
    var p = byId(id); if (!p) return;
    $('#view').innerHTML = CSS + '<div style="max-width:900px"><button class="btn ghost sm" id="mbBack">← All member posts</button>' +
      '<div class="card" style="margin-top:10px"><div class="muted" style="font-size:13px">' + esc(p.statusText) + ' · ' + esc(p.email) + ' · ' + p.words + ' words · ' + esc(p.category) + '</div>' +
      '<div class="row" style="gap:6px;margin:10px 0;flex-wrap:wrap">' +
      (p.status !== 'published' ? '<button class="btn primary sm" data-do="published">✅ Publish</button>' : '<a class="btn primary sm" href="' + esc(p.link) + '" target="_blank" rel="noopener">Open on the blog</a>') +
      '<button class="btn ghost sm" id="mbEdit">✏️ Edit the text</button>' +
      (p.status !== 'changes' ? '<button class="btn ghost sm" data-do="changes">↩️ Send back with a note</button>' : '') +
      (p.status !== 'declined' ? '<button class="btn ghost sm" data-do="declined">' + (p.status === 'published' ? '🙈 Take it down' : '❌ Decline') + '</button>' : '') + '</div>' +
      '<p class="muted" style="font-size:13px;margin:0 0 10px">This is exactly how it will look on the blog' + (p.status === 'published' ? ' (it’s live — edits update the blog straight away)' : '') + '.</p>' +
      (p.imgId ? '<img class="mb-img" src="/.netlify/functions/app-content?img=' + encodeURIComponent(p.imgId) + '" alt="">' : '') +
      '<h2 style="margin:0 0 8px">' + esc(p.title) + '</h2><div class="mb-art">' + p.html + '</div></div></div>';
    $('#mbBack').onclick = draw;
    $('#mbEdit').onclick = function () { editor(p); };
    $$('[data-do]').forEach(function (b) { b.onclick = function () { decide(p, b.dataset.do); }; });
  }

  function editor(p) {
    var a = p.author || {};
    var s = X.sheet('<h3 style="margin-top:0">✏️ Edit “' + esc(p.title) + '”</h3>' +
      '<label>Title</label><input id="meT" maxlength="120" value="' + esc(p.title) + '">' +
      '<label>Category</label><select id="meC">' + CATS.map(function (c) { return '<option' + (c === p.category ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<label>Post</label><textarea id="meB" rows="14">' + esc(p.body) + '</textarea>' +
      '<label>“Written by” — business name</label><input id="meAn" maxlength="80" value="' + esc(a.name || '') + '">' +
      '<label>About the business</label><textarea id="meAa" rows="2" maxlength="240">' + esc(a.about || '') + '</textarea>' +
      '<label>Link</label><input id="meAl" maxlength="300" value="' + esc(a.link || '') + '">' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="meSave">Save</button><button class="btn ghost" id="meNo">Cancel</button></div>');
    $('#meNo', s).onclick = function () { s.remove(); };
    $('#meSave', s).onclick = function () {
      var b = this; b.disabled = true;
      var post = { title: $('#meT', s).value, category: $('#meC', s).value, body: $('#meB', s).value, imgId: p.imgId, author: { name: $('#meAn', s).value, about: $('#meAa', s).value, link: $('#meAl', s).value } };
      X.api('mb-edit', { id: p.id, post: post }).then(function (r) { s.remove(); replace(r.item); X.toast('Saved' + (r.item.status === 'published' ? ' — the blog is updated' : '')); open(p.id); })
        .catch(function (e) { b.disabled = false; X.toast(e.message || 'Couldn’t save'); });
    };
  }

  function decide(p, kind) {
    var T = { published: ['✅ Publish this post?', 'It goes on the Auntie Tobi blog and in the app straight away, with the “Written by” box.', 'Optional message for the member (added to the email)', 'Publish'],
      changes: ['↩️ Send it back with a note', 'The member sees your note in Business Studio, makes the changes and sends it again (it doesn’t use up another month).', 'What needs changing? (required)', 'Send back'],
      declined: [p.status === 'published' ? '🙈 Take this post down?' : '❌ Decline this post?', p.status === 'published' ? 'It’s hidden from the blog and the app.' : 'It won’t be published. The member can send a different post (this one doesn’t use up their month).', 'Reason (optional, shown to the member)', p.status === 'published' ? 'Take it down' : 'Decline'] }[kind];
    var s = X.sheet('<h3 style="margin-top:0">' + T[0] + '</h3><p class="muted">' + T[1] + '</p>' +
      '<label>' + T[2] + '</label><textarea id="mdN" rows="4"></textarea>' +
      '<label style="display:flex;gap:8px;align-items:center;font-weight:600;margin-top:10px"><input type="checkbox" id="mdE" style="width:auto"' + (kind === 'declined' && p.status === 'published' ? '' : ' checked') + '> Email the member (' + esc(p.email) + ')</label>' +
      '<button class="btn ghost sm" id="mdPrev" style="margin-top:6px">👀 See the email first</button><div id="mdMail"></div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="mdGo">' + T[3] + '</button><button class="btn ghost" id="mdNo">Cancel</button></div>');
    $('#mdNo', s).onclick = function () { s.remove(); };
    $('#mdPrev', s).onclick = function () {
      X.api('mb-mail', { id: p.id, kind: kind, note: $('#mdN', s).value }).then(function (m) {
        $('#mdMail', s).innerHTML = '<div style="margin-top:8px;border:1px solid #E6E1D3;border-radius:10px;padding:10px;background:#fff;font-size:14px;white-space:pre-wrap"><b>To:</b> ' + esc(m.to) + '\n<b>Subject:</b> ' + esc(m.subject) + '\n\n' + esc(m.text) + '</div>';
      }).catch(function (e) { X.toast(e.message); });
    };
    $('#mdGo', s).onclick = function () {
      var note = $('#mdN', s).value;
      if (kind === 'changes' && !note.trim()) return X.toast('Write what needs changing first');
      var b = this; b.disabled = true;
      X.api('mb-decide', { id: p.id, kind: kind, note: note, email: $('#mdE', s).checked }).then(function (r) {
        s.remove(); replace(r.item);
        X.toast({ published: '✅ Published', changes: '↩️ Sent back', declined: p.status === 'published' ? '🙈 Taken down' : '❌ Declined' }[kind] + (r.mailed ? ' — the member has been emailed' : ''));
        open(p.id);
      }).catch(function (e) { b.disabled = false; X.toast(e.message || 'Something went wrong'); });
    };
  }

  function init(x) { X = x; setTimeout(count, 1500); }
  window.HQMemBlog = { init: init, view: view };
})();
