/*
 * Auntie Tobi Business Studio — ✍️ Write for the Auntie Tobi blog (Business Club members).
 * Members write a post, preview it exactly as it will look, and send it to Auntie Tobi for review.
 * One post a month. Auntie Tobi publishes it on the blog and in the app with a "Written by" box linking to their business.
 *   StudioBlog.show({ api, app, esc, toast, setChrome, back })
 */
(function () {
  'use strict';
  var C = null, D = null, E = null, DIRTY = false;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return C.esc(s); }
  function words(s) { return String(s || '').replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length; }
  function imgSrc(id) { return '/.netlify/functions/app-content?img=' + encodeURIComponent(id); }
  var CSS = '<style>.sb-pill{display:inline-block;font-size:13px;font-weight:700;padding:3px 10px;border-radius:999px;background:#ECEDF0}.sb-pill.review{background:#FFF1C9;color:#7A5300}.sb-pill.changes{background:#FDE8E1;color:#9A3412}.sb-pill.published{background:#E3F4EA;color:#05663A}.sb-pill.declined{background:#ECEDF0;color:#52606D}' +
    '.sb-tools{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.sb-tools button{border:1px solid #DDD6C6;background:#fff;border-radius:9px;padding:6px 11px;font-weight:700;cursor:pointer;font-size:14px}' +
    '#sbBody{min-height:340px;font-size:16px;line-height:1.55}.sb-img{width:100%;max-height:240px;object-fit:cover;border-radius:12px;display:block}' +
    '.sb-art{font-size:17px;line-height:1.65}.sb-art h3{margin:18px 0 6px}.sb-art .at-call{border-radius:12px;padding:10px 12px;margin:12px 0;border-left:5px solid #1F8A55;background:#EEF7F1}.sb-art .at-says{background:#E8F5EE;border-radius:14px;padding:4px 14px;margin:14px 0}.sb-art hr{border:0;border-top:1px solid #E6E1D3;margin:20px 0}.sb-art a{color:#05663A;font-weight:700}</style>';

  function show(ctx) { C = ctx; list(); }
  async function list() {
    C.setChrome({ tabs: true, tab: 'home', back: C.back });
    C.app.innerHTML = '<main>' + CSS + '<h1 style="font-size:23px">✍️ Write for the Auntie Tobi blog</h1><div class="empty"><div class="typing"><i></i><i></i><i></i></div></div></main>';
    try { D = await C.api('studio-extras', 'blog-mine', {}); } catch (x) { C.app.innerHTML = '<main><h1 style="font-size:23px">✍️ Write for the Auntie Tobi blog</h1><div class="err">' + esc(x.message) + '</div></main>'; return; }
    var drafts = D.items.filter(function (p) { return p.status === 'draft' || p.status === 'changes'; });
    C.app.innerHTML = '<main>' + CSS + '<h1 style="font-size:23px">✍️ Write for the Auntie Tobi blog</h1>' +
      '<p class="sub" style="margin:6px 0 14px">Share what you know with Nigerians across the UK. Auntie Tobi publishes your post on the Auntie Tobi blog and in the app, with a <b>“Written by”</b> box that links to your business.</p>' +
      '<div class="card stack"><b>How it works</b><div class="hint" style="margin:0">1. Write your post and preview it.<br>2. Send it to Auntie Tobi — she reads every post before it goes live.<br>3. You’ll see here when it’s published (or if anything needs changing).</div>' +
      '<b style="margin-top:6px">Good posts</b><div class="hint" style="margin:0">• ' + D.minWords + '–1,200 words, in your own words<br>• Useful to Nigerians in the UK — tips, how-tos, lessons from your business<br>• Not just an advert: one mention of your business is fine; the “Written by” box does the rest<br>• Only use pictures you own or have permission to use</div>' +
      '<div class="hint" style="margin:4px 0 0"><b>One post a month.</b> ' + (D.canSubmit ? 'You can send one this month.' : 'You’ve sent this month’s post — you can send the next one in ' + esc(D.nextMonth) + '. You can still write a draft.') + '</div></div>' +
      '<button class="btn primary block" id="sbNew" style="margin:14px 0">+ Write a new post</button>' +
      (D.items.length ? '<h2>My posts</h2>' + D.items.map(function (p) {
        return '<div class="card stack" style="margin-bottom:10px"><div class="row" style="justify-content:space-between;gap:8px;align-items:center"><b>' + esc(p.title || 'Untitled') + '</b><span class="sb-pill ' + p.status + '">' + esc(p.statusText) + '</span></div>' +
          (p.status === 'changes' && p.note ? '<div class="note" style="margin:0"><b>Auntie Tobi’s note:</b> ' + esc(p.note) + '</div>' : '') +
          (p.status === 'declined' && p.note ? '<div class="hint" style="margin:0">' + esc(p.note) + '</div>' : '') +
          '<div class="hint" style="margin:0">' + words(p.body) + ' words · ' + esc(p.category) + '</div>' +
          '<div class="row" style="gap:8px;flex-wrap:wrap">' +
          (p.status === 'draft' || p.status === 'changes' ? '<button class="btn primary small" data-ed="' + p.id + '">' + (p.status === 'changes' ? 'Make the changes' : 'Keep writing') + '</button>' : '') +
          (p.status === 'published' && p.link ? '<a class="btn primary small" href="' + esc(p.link) + '" target="_blank" rel="noopener">Read it on the blog</a><button class="btn ghost small" data-sh="' + esc(p.link) + '">Copy the link</button>' : '') +
          (p.status !== 'draft' && p.status !== 'changes' ? '<button class="btn ghost small" data-vw="' + p.id + '">View</button>' : '') +
          (p.status === 'draft' ? '<button class="btn ghost small" data-del="' + p.id + '">Delete</button>' : '') + '</div></div>';
      }).join('') : '') + '</main>';
    $('#sbNew').onclick = function () { if (drafts.length >= 5) return C.toast('You have 5 drafts — finish or delete one first'); edit(null); };
    $$('[data-ed]').forEach(function (b) { b.onclick = function () { edit(D.items.filter(function (p) { return p.id === b.dataset.ed; })[0]); }; });
    $$('[data-vw]').forEach(function (b) { b.onclick = function () { preview(D.items.filter(function (p) { return p.id === b.dataset.vw; })[0]); }; });
    $$('[data-sh]').forEach(function (b) { b.onclick = function () { try { navigator.clipboard.writeText(b.dataset.sh).then(function () { C.toast('Link copied — share it with your customers 💚'); }); } catch (e) { prompt('Copy this link:', b.dataset.sh); } }; });
    $$('[data-del]').forEach(function (b) { b.onclick = async function () { if (!confirm('Delete this draft?')) return; try { await C.api('studio-extras', 'blog-delete', { id: b.dataset.del }); C.toast('Draft deleted'); list(); } catch (x) { C.toast(x.message); } }; });
  }

  function edit(p) {
    E = p ? JSON.parse(JSON.stringify(p)) : { id: '', title: '', category: 'Business', body: '', imgId: '', author: { name: D.author.name, about: '', link: D.author.link } };
    if (!E.author) E.author = { name: D.author.name, about: '', link: D.author.link };
    DIRTY = false;
    C.setChrome({ tabs: false, back: function () { if (DIRTY && !confirm('You have changes that aren’t saved. Leave without saving?')) return; list(); } });
    C.app.innerHTML = '<main>' + CSS + '<h1 style="font-size:23px">' + (E.id ? 'Your blog post' : 'New blog post') + '</h1>' +
      (E.status === 'changes' && E.note ? '<div class="note"><b>Auntie Tobi’s note:</b> ' + esc(E.note) + '</div>' : '') +
      '<div class="card stack"><label class="f" for="sbT">Title</label><input id="sbT" maxlength="120" placeholder="e.g. 5 things I wish I knew before opening my bakery in the UK" value="' + esc(E.title) + '">' +
      '<label class="f" for="sbC">Category</label><select id="sbC">' + D.categories.map(function (c) { return '<option' + (c === E.category ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<label class="f">Picture (optional)</label><div id="sbImg"></div><input type="file" id="sbFile" accept="image/jpeg,image/png,image/webp" class="hidden">' +
      '<div class="row" style="gap:8px"><button class="btn ghost small" id="sbPick">📷 ' + (E.imgId ? 'Change picture' : 'Add a picture') + '</button>' + (E.imgId ? '<button class="btn ghost small" id="sbNoImg">Remove</button>' : '') + '</div></div>' +
      '<div class="card stack" style="margin-top:12px"><label class="f" for="sbBody">Your post</label>' +
      '<div class="sb-tools"><button type="button" data-tl="h">Heading</button><button type="button" data-tl="b"><b>B</b> Bold</button><button type="button" data-tl="l">• List</button><button type="button" data-tl="n">1. Steps</button></div>' +
      '<textarea id="sbBody" placeholder="Start with a short introduction. Then use headings to break your post into sections.">' + esc(E.body) + '</textarea>' +
      '<div class="hint" style="margin:0" id="sbWc"></div>' +
      '<div class="hint" style="margin:0">Tip: a short line ending with a colon (e.g. <i>Why pricing matters:</i>) becomes a heading. Leave an empty line between paragraphs.</div></div>' +
      '<div class="card stack" style="margin-top:12px"><b>✍️ “Written by” box</b><div class="hint" style="margin:0">Shown at the end of your post.</div>' +
      '<label class="f" for="sbAn">Business name</label><input id="sbAn" maxlength="80" value="' + esc(E.author.name) + '">' +
      '<label class="f" for="sbAa">About your business (1–2 sentences)</label><textarea id="sbAa" maxlength="240" rows="2" placeholder="e.g. Ada’s Kitchen makes Nigerian party trays in Manchester.">' + esc(E.author.about) + '</textarea>' +
      '<label class="f" for="sbAl">Link</label><input id="sbAl" maxlength="300" placeholder="Your Auntie Tobi business page or website" value="' + esc(E.author.link) + '"></div>' +
      '<div class="err hidden" id="sbErr"></div>' +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn ghost" id="sbSave" style="flex:1">Save draft</button><button class="btn ghost" id="sbPrev" style="flex:1">👀 Preview</button></div>' +
      '<button class="btn primary block" id="sbSend" style="margin-top:10px">Send to Auntie Tobi</button>' +
      '<p class="hint" style="text-align:center">' + (E.status === 'changes' ? 'Sending it again doesn’t use up another month.' : D.canSubmit ? 'One post a month — this will be this month’s post.' : 'You’ve already sent this month’s post — save this as a draft and send it in ' + esc(D.nextMonth) + '.') + '</p></main>';
    drawImg();
    var body = $('#sbBody');
    var wc = function () { var n = words(body.value); $('#sbWc').textContent = n + ' words' + (n < D.minWords ? ' — at least ' + D.minWords + ' to send' : n > 1200 ? ' — a bit long; aim for 1,200 or fewer' : ' ✓'); };
    wc();
    var fit = function () { body.style.height = 'auto'; body.style.height = Math.max(340, body.scrollHeight + 4) + 'px'; }; fit();
    body.oninput = function () { wc(); fit(); DIRTY = true; };
    ['#sbT', '#sbC', '#sbAn', '#sbAa', '#sbAl'].forEach(function (s) { $(s).addEventListener('input', function () { DIRTY = true; }); });
    $$('[data-tl]').forEach(function (b) { b.onclick = function () { tool(b.dataset.tl); body.oninput(); }; });
    $('#sbPick').onclick = function () { $('#sbFile').click(); };
    $('#sbFile').onchange = pickImg;
    if ($('#sbNoImg')) $('#sbNoImg').onclick = function () { E.imgId = ''; DIRTY = true; edit(Object.assign(collect(), { status: E.status, note: E.note })); DIRTY = true; };
    $('#sbSave').onclick = function () { save().then(function (ok) { if (ok) C.toast('Draft saved'); }); };
    $('#sbPrev').onclick = function () { preview(collect(), true); };
    $('#sbSend').onclick = send;
  }
  function collect() {
    return { id: E.id, title: $('#sbT').value, category: $('#sbC').value, body: $('#sbBody').value, imgId: E.imgId || '', author: { name: $('#sbAn').value, about: $('#sbAa').value, link: $('#sbAl').value }, status: E.status, note: E.note };
  }
  function drawImg() { var b = $('#sbImg'); if (b) b.innerHTML = E.imgId ? '<img class="sb-img" src="' + imgSrc(E.imgId) + '" alt="">' : ''; }
  function tool(k) {
    var t = $('#sbBody'), a = t.selectionStart, z = t.selectionEnd, v = t.value, sel = v.slice(a, z);
    var put = function (txt, cur) { t.value = v.slice(0, a) + txt + v.slice(z); t.focus(); t.selectionStart = t.selectionEnd = a + (cur == null ? txt.length : cur); };
    if (k === 'b') return put('**' + (sel || 'bold words') + '**', sel ? null : 2);
    if (k === 'h') { var h = (sel || 'Your heading').replace(/[:\s]+$/, '') + ':'; return put((a && v[a - 1] !== '\n' ? '\n\n' : '') + h + '\n', null); }
    var lines = (sel || 'First point\nSecond point').split('\n');
    put((a && v[a - 1] !== '\n' ? '\n' : '') + lines.map(function (l, i) { return (k === 'n' ? (i + 1) + '. ' : '- ') + l.replace(/^([-•*]|\d+[.)])\s+/, ''); }).join('\n') + '\n');
  }
  function pickImg() {
    var f = this.files && this.files[0]; if (!f) return;
    var img = new Image(), rd = new FileReader();
    img.onload = async function () {
      var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      $('#sbImg').innerHTML = '<div class="hint">Uploading…</div>';
      try { var r = await C.api('studio-extras', 'blog-img', { dataUrl: c.toDataURL('image/jpeg', 0.85) }); E.imgId = r.imgId; DIRTY = true; var keep = collect(); edit(keep); DIRTY = true; }
      catch (x) { C.toast(x.message); drawImg(); }
    };
    img.onerror = function () { C.toast('That picture couldn’t be opened — try a JPG or PNG'); };
    rd.onload = function () { img.src = rd.result; }; rd.readAsDataURL(f);
  }
  async function save() {
    var p = collect(), e = $('#sbErr'); e.classList.add('hidden');
    try { var r = await C.api('studio-extras', 'blog-save', { post: p }); E = Object.assign(r.item, { note: E.note }); DIRTY = false; return true; }
    catch (x) { e.textContent = x.message; e.classList.remove('hidden'); return false; }
  }
  async function send() {
    var p = collect(), n = words(p.body);
    if (n < D.minWords) return C.toast('Please write at least ' + D.minWords + ' words (you have ' + n + ')');
    if (!p.author.name.trim()) return C.toast('Add your business name in the “Written by” box');
    if (!confirm('Send “' + (p.title || 'your post') + '” to Auntie Tobi for review? You won’t be able to change it while it’s being reviewed.')) return;
    var b = $('#sbSend'); b.disabled = true;
    if (!(await save())) { b.disabled = false; return; }
    try { await C.api('studio-extras', 'blog-submit', { id: E.id }); C.toast('Sent to Auntie Tobi 💚 You’ll see here when it’s published'); list(); }
    catch (x) { $('#sbErr').textContent = x.message; $('#sbErr').classList.remove('hidden'); b.disabled = false; }
  }
  async function preview(p, fromEdit) {
    var s = document.createElement('div'); s.className = 'scrim';
    s.innerHTML = '<div class="sheet stack" role="dialog" aria-modal="true" style="max-height:88vh;overflow:auto">' + CSS + '<div class="row" style="justify-content:space-between;align-items:center"><span class="hint" style="margin:0">' + (fromEdit ? 'Preview — how your post will look' : esc(p.statusText || '')) + '</span><button class="btn ghost small" id="sbX">Close</button></div>' +
      (p.imgId ? '<img class="sb-img" src="' + imgSrc(p.imgId) + '" alt="">' : '') + '<div class="hint" style="margin:0">' + esc(p.category) + '</div><h2 style="margin:0">' + esc(p.title || 'Untitled') + '</h2><div class="sb-art" id="sbArt"><div class="typing"><i></i><i></i><i></i></div></div></div>';
    document.body.appendChild(s);
    s.addEventListener('click', function (e) { if (e.target === s) s.remove(); });
    $('#sbX', s).onclick = function () { s.remove(); };
    try { var r = await C.api('studio-extras', 'blog-preview', { post: p }); $('#sbArt', s).innerHTML = r.html; }
    catch (x) { $('#sbArt', s).innerHTML = '<div class="err">' + esc(x.message) + '</div>'; }
  }
  window.StudioBlog = { show: show };
})();
