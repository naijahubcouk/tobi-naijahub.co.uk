/*
 * Auntie Tobi Business Studio — 📝 Articles about my business.
 * Articles Auntie Tobi has written about the owner's business (SEO Blog → business blogs). The owner can change the
 * words, the cover picture and up to 6 photos any time — changes go live straight away. New web links can't be added.
 * "Undo my last change" puts the previous version back. Auntie Tobi gets an email copy of every change.
 *   StudioBizArt.show({ api, app, esc, toast, setChrome, back })
 */
(function () {
  'use strict';
  var C = null, D = null, CUR = null, DIRTY = false;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return C.esc(s == null ? '' : String(s)); }
  function img(id) { return '/.netlify/functions/app-content?img=' + encodeURIComponent(id); }
  function nice(d) { var x = new Date(d); return isNaN(x) ? '' : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  var CSS = '<style>.ba-card{display:flex;gap:12px;align-items:center;text-align:left;width:100%;cursor:pointer}.ba-card img,.ba-ph{width:74px;height:74px;border-radius:12px;object-fit:cover;flex:none;background:#EEF7F1;display:flex;align-items:center;justify-content:center;font-size:30px}' +
    '.ba-lbl{display:block;font-weight:700;font-size:14px;margin:12px 0 4px}.ba-in{width:100%;border:1.5px solid #DDD6C6;border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;background:#fff}.ba-in:focus{outline:none;border-color:#1F8A55}' +
    '#baBody{min-height:360px;line-height:1.55;resize:vertical}.ba-cover{width:100%;max-height:220px;object-fit:cover;border-radius:12px;display:block;margin-bottom:8px}' +
    '.ba-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.ba-g{border:1px solid #E6E0D2;border-radius:12px;overflow:hidden;background:#fff}.ba-g img{width:100%;height:100px;object-fit:cover;display:block}.ba-g input{width:100%;border:0;border-top:1px solid #EEE;padding:7px 8px;font:inherit;font-size:13px}.ba-g .r{display:flex;justify-content:space-between;padding:4px 6px}.ba-g .r button{border:0;background:none;cursor:pointer;font-size:14px}' +
    '.ba-sticky{position:sticky;bottom:10px;display:flex;gap:8px;background:#fff;border:1px solid #E6E0D2;border-radius:14px;padding:10px;box-shadow:0 10px 24px -12px rgba(0,0,0,.25);margin-top:14px}.ba-sticky .btn{flex:1}' +
    '.ba-note{background:#FFF8E6;border:1px solid #F2D58A;border-radius:12px;padding:10px 12px;font-size:14px}</style>';

  function show(ctx) { C = ctx; list(); }
  async function list() {
    C.setChrome({ tabs: true, tab: 'home', back: C.back });
    C.app.innerHTML = '<main>' + CSS + '<h1 style="font-size:23px">📝 Articles about my business</h1><div class="empty"><div class="typing"><i></i><i></i><i></i></div></div></main>';
    try { D = await C.api('studio-extras', 'bizart-list', {}); } catch (x) { C.app.innerHTML = '<main><h1 style="font-size:23px">📝 Articles about my business</h1><div class="err">' + esc(x.message) + '</div></main>'; return; }
    var h = '<main>' + CSS + '<h1 style="font-size:23px">📝 Articles about my business</h1><p class="sub" style="margin:6px 0 14px">Articles Auntie Tobi has written about your business on <b>auntietobi.co.uk</b>. You can change the words and pictures any time — your changes go live straight away.</p>';
    if (!D.linked) h += '<div class="card stack"><b>Link your business first</b><div class="hint" style="margin:0">Articles show here once your Auntie Tobi listing is linked to this account. Sign in with the email address on your listing, or tap “This is my business” on your listing in My Account.</div></div>';
    else if (!D.items.length) h += '<div class="card stack"><b>No articles yet</b><div class="hint" style="margin:0">When Auntie Tobi writes about your business, it will appear here for you to check and change.</div></div>';
    else h += D.items.map(function (a) {
      return '<button class="card ba-card" data-ba="' + a.id + '">' + (a.imgId ? '<img src="' + img(a.imgId) + '" alt="">' : '<span class="ba-ph">📝</span>') + '<span style="flex:1;min-width:0"><b style="display:block;font-size:16px">' + esc(a.title) + '</b><span class="hint" style="margin:0">Live since ' + esc(nice(a.publishedAt)) + (a.editedAt ? ' · ✏️ you edited it ' + esc(nice(a.editedAt)) : '') + '</span><span style="color:#057A44;font-weight:700;font-size:14px">✏️ Edit →</span></span></button>';
    }).join('');
    C.app.innerHTML = h + '</main>';
    $$('[data-ba]').forEach(function (b) { b.onclick = function () { edit(b.dataset.ba); }; });
  }

  function edit(id) {
    CUR = D.items.filter(function (a) { return a.id === id; })[0]; if (!CUR) return list(); DIRTY = false;
    C.setChrome({ tabs: false, back: function () { if (DIRTY && !confirm('You have changes that aren’t saved. Leave without saving?')) return; list(); } });
    var a = CUR;
    C.app.innerHTML = '<main>' + CSS + '<h1 style="font-size:21px">✏️ Edit your article</h1>' +
      '<div class="row" style="gap:8px;margin:6px 0 10px;flex-wrap:wrap"><a class="btn ghost" href="' + esc(a.url) + '" target="_blank" rel="noopener">👁️ See it live</a>' + (a.canUndo ? '<button class="btn ghost" id="baUndo">↩️ Undo my last change</button>' : '') + '</div>' +
      '<div class="ba-note">Changes go live as soon as you save. Keep it true and helpful — new web links can’t be added (your own links already in the article stay).</div>' +
      '<div class="card stack" style="margin-top:12px"><b>🖼️ Cover picture</b>' + (a.imgId ? '<img class="ba-cover" src="' + img(a.imgId) + '" alt="">' : '<div class="hint" style="margin:0">No cover picture.</div>') +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><label class="btn ghost" style="cursor:pointer">📷 Change picture<input type="file" accept="image/*" id="baCov" hidden></label>' + (a.imgId ? '<button class="btn ghost" id="baCovX">✕ Remove</button>' : '') + '</div></div>' +
      '<div class="card stack"><label class="ba-lbl" for="baT">Title</label><input class="ba-in" id="baT" maxlength="160" value="' + esc(a.title) + '">' +
      '<label class="ba-lbl" for="baS">Short summary <span class="hint" style="font-weight:400">(shows on Google and in article lists)</span></label><textarea class="ba-in" id="baS" maxlength="400" rows="3">' + esc(a.summary) + '</textarea>' +
      '<label class="ba-lbl" for="baBody">The article</label><div class="hint" style="margin:0 0 6px">Headings on their own line. <b>**bold**</b> with two stars. Lists start with • or 1.</div><textarea class="ba-in" id="baBody">' + esc(a.body) + '</textarea></div>' +
      '<div class="card stack"><b>📷 Photos (' + a.gallery.length + ' of 6)</b><div class="hint" style="margin:0">Your own photos of your work, shown in the article. Add a short caption to each.</div>' +
      (a.gallery.length ? '<div class="ba-gal">' + a.gallery.map(function (g, i) { return '<div class="ba-g"><img src="' + img(g.imgId) + '" alt=""><input data-cap="' + esc(g.imgId) + '" maxlength="120" placeholder="Caption" value="' + esc(g.cap || '') + '"><div class="r">' + (i ? '<button data-up="' + esc(g.imgId) + '" title="Move earlier">⬅️</button>' : '<span></span>') + '<button data-del="' + esc(g.imgId) + '" title="Remove">🗑️</button></div></div>'; }).join('') + '</div>' : '') +
      (a.gallery.length < 6 ? '<label class="btn ghost" style="cursor:pointer;margin-top:6px">➕ Add a photo<input type="file" accept="image/*" id="baAdd" hidden></label>' : '') + '</div>' +
      '<div class="ba-sticky"><button class="btn ghost" id="baCancel">Cancel</button><button class="btn primary" id="baSave">💾 Save — goes live</button></div></main>';
    ['baT', 'baS', 'baBody'].forEach(function (k) { $('#' + k).addEventListener('input', function () { DIRTY = true; }); });
    $('#baCancel').onclick = function () { if (DIRTY && !confirm('Leave without saving?')) return; list(); };
    $('#baSave').onclick = save;
    if ($('#baUndo')) $('#baUndo').onclick = undo;
    $('#baCov').onchange = function () { pic(this.files[0], function (u) { return C.api('studio-extras', 'bizart-img', { id: a.id, dataUrl: u }); }, '🖼️ Cover changed — it’s live'); };
    if ($('#baCovX')) $('#baCovX').onclick = function () { if (!confirm('Remove the cover picture?')) return; run(C.api('studio-extras', 'bizart-img', { id: a.id, dataUrl: '' }), 'Cover removed'); };
    if ($('#baAdd')) $('#baAdd').onchange = function () { pic(this.files[0], function (u) { return C.api('studio-extras', 'bizart-gal', { id: a.id, op: 'add', raw: { dataUrl: u, cap: '' } }); }, '📷 Photo added — it’s live'); };
    $$('[data-del]').forEach(function (b) { b.onclick = function () { if (!confirm('Remove this photo?')) return; run(C.api('studio-extras', 'bizart-gal', { id: a.id, op: 'del', raw: { imgId: b.dataset.del } }), 'Photo removed'); }; });
    $$('[data-up]').forEach(function (b) { b.onclick = function () { run(C.api('studio-extras', 'bizart-gal', { id: a.id, op: 'up', raw: { imgId: b.dataset.up } }), 'Moved'); }; });
    $$('[data-cap]').forEach(function (inp) { inp.onchange = function () { C.api('studio-extras', 'bizart-gal', { id: a.id, op: 'cap', raw: { imgId: inp.dataset.cap, cap: inp.value } }).then(function (r) { D = r; C.toast('Caption saved'); }).catch(function (x) { C.toast(x.message); }); }; });
  }
  // keep typed words when a picture changes the page
  function keep() { return CUR && $('#baT') ? { title: $('#baT').value, summary: $('#baS').value, body: $('#baBody').value, dirty: DIRTY } : null; }
  function restore(k) { if (!k || !k.dirty) return; $('#baT').value = k.title; $('#baS').value = k.summary; $('#baBody').value = k.body; DIRTY = true; }
  function run(pr, msg) {
    var k = keep();
    return pr.then(function (r) { D = r; C.toast(msg); var id = CUR.id; edit(id); restore(k); }).catch(function (x) { C.toast(x.message); });
  }
  function pic(f, send, msg) {
    if (!f) return; if (!/^image\//.test(f.type)) return C.toast('Please choose a picture');
    C.toast('Uploading…');
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () { var m = 1200, s = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); run(send(c.toDataURL('image/jpeg', 0.8)), msg); };
      im.onerror = function () { C.toast('That picture couldn’t be opened'); };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  }
  async function save() {
    var b = $('#baSave'); b.disabled = true; b.textContent = 'Saving…';
    try { D = await C.api('studio-extras', 'bizart-save', { id: CUR.id, post: { title: $('#baT').value, summary: $('#baS').value, body: $('#baBody').value } }); DIRTY = false; C.toast('✅ Saved — your article is updated'); edit(CUR.id); }
    catch (x) { b.disabled = false; b.textContent = '💾 Save — goes live'; C.toast(x.message); }
  }
  async function undo() {
    if (!confirm('Put back the version before your last change?')) return;
    try { D = await C.api('studio-extras', 'bizart-undo', { id: CUR.id }); DIRTY = false; C.toast('↩️ Undone'); edit(CUR.id); } catch (x) { C.toast(x.message); }
  }
  window.StudioBizArt = { show: show };
})();
