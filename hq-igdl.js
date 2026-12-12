/*
 * Auntie Tobi HQ — 📥 Instagram download.
 * Paste a post / carousel / Reel link → every picture in it shows in a grid (plus the Reel's video when Instagram
 * shares it), with the account and caption → ⬇️ save one, ⬇️ save all (phone: share sheet → Save images; computer:
 * one zip), 📋 copy the credit / caption. The server reads the post and passes the pictures through.
 *
 * HQ calls HQIgdl.init({ api, toast, esc }) once, then HQIgdl.view() for the #igdl page.
 */
(function () {
  'use strict';
  var X = null, P = null, PICS = {}, LS = 'hq-igdl-recent';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s); }
  function recent() { try { var l = JSON.parse(localStorage.getItem(LS) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function remember(p) { try { var l = recent().filter(function (x) { return x.url !== p.url; }); l.unshift({ url: p.url, user: p.user, n: p.items.length }); localStorage.setItem(LS, JSON.stringify(l.slice(0, 8))); } catch (e) {} }
  function msg(t, bad) { var m = $('#igMsg'); if (m) { m.textContent = t || ''; m.style.color = bad ? '#B42318' : ''; m.classList.toggle('hidden', !t); } }

  function view() {
    $('#ttl').textContent = '📥 Instagram download';
    $('#topRight').innerHTML = '';
    draw();
  }
  function draw() {
    var r = recent();
    $('#view').innerHTML = '<div id="igRoot" style="max-width:900px"><style>' +
      '#igRoot .card{margin-bottom:12px}.ig-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-top:10px}' +
      '.ig-it{border:1px solid #EEE9DD;border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column}.ig-it .ph{aspect-ratio:4/5;background:#F3F1EC center/cover no-repeat;display:flex;align-items:center;justify-content:center;color:#999;font-size:13px;position:relative}' +
      '.ig-it .ph img{width:100%;height:100%;object-fit:cover;display:block}.ig-it .tag{position:absolute;top:6px;left:6px;background:rgba(0,0,0,.65);color:#fff;border-radius:999px;font-size:11.5px;padding:2px 8px;font-weight:700}' +
      '.ig-it .bt{display:flex;gap:6px;padding:8px}.ig-it .bt .btn{flex:1;justify-content:center;padding:7px 6px;font-size:13px}.ig-cap{white-space:pre-wrap;font-size:13.5px;line-height:1.5;max-height:150px;overflow:auto;background:#FAF8F3;border-radius:10px;padding:10px;margin-top:8px}</style>' +
      '<div class="card"><b>📥 Save the pictures from an Instagram post</b><div class="muted" style="font-size:13px;margin-top:4px">Paste the link to a post, carousel or Reel (Share → Copy link on Instagram). Works for public posts and your own.</div>' +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><input id="igU" style="flex:1;min-width:240px" placeholder="https://www.instagram.com/p/…" inputmode="url" value="' + esc(P ? P.url : '') + '"><button class="btn primary" id="igGo">📥 Get pictures</button></div>' +
        '<div id="igMsg" class="muted hidden" style="font-size:13px;margin-top:8px"></div>' +
        (r.length && !P ? '<div class="muted" style="font-size:12.5px;margin-top:10px">Recent: ' + r.map(function (x, i) { return '<a href="#" data-igr="' + i + '">' + esc(x.user ? '@' + x.user : x.url.replace(/^https:\/\/www\.instagram\.com/, '')) + '</a>'; }).join(' · ') + '</div>' : '') +
        '<div class="muted" style="font-size:12px;margin-top:8px">The pictures belong to whoever posted them — credit them (📋 Copy credit) or ask before you repost.</div></div>' +
      (P ? result() : '') + '</div>';
    $('#igGo').onclick = go;
    $('#igU').onkeydown = function (e) { if (e.key === 'Enter') go(); };
    $$('[data-igr]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); $('#igU').value = recent()[+a.dataset.igr].url; go(); }; });
    if (P) bindResult();
  }
  function result() {
    var imgs = P.items.filter(function (k) { return k.img; }).length, vids = P.items.filter(function (k) { return k.video; }).length;
    return '<div class="card"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b>' + (P.user ? '@' + esc(P.user) : 'Instagram post') + '</b> <span class="muted" style="font-size:13px">· ' + P.items.length + ' item' + (P.items.length > 1 ? 's' : '') +
        (P.date ? ' · ' + new Date(P.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '') + ' · <a href="' + esc(P.url) + '" target="_blank" rel="noopener">Open on Instagram ↗</a></span></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap">' + (imgs ? '<button class="btn primary" id="igAll">⬇️ Download all ' + imgs + ' picture' + (imgs > 1 ? 's' : '') + '</button>' : '') +
        (P.user ? '<button class="btn ghost" id="igCred">📋 Copy credit</button>' : '') + (P.caption ? '<button class="btn ghost" id="igCap">📋 Copy caption</button>' : '') + '</div></div>' +
      (P.partial ? '<div class="muted" style="font-size:12.5px;margin-top:6px;color:#8A5A00">⚠️ Instagram only showed us the first picture of this carousel. Open it on Instagram for the rest.</div>' : '') +
      (vids ? '<div class="muted" style="font-size:12.5px;margin-top:6px">🎬 For videos: press <b>Open video</b>, then save it from there (on a phone: press and hold → Save / Download).</div>' : '') +
      '<div class="ig-grid">' + P.items.map(function (k, i) {
        return '<div class="ig-it"><div class="ph" data-igph="' + i + '"><span>Loading…</span>' + (P.items.length > 1 || k.video ? '<span class="tag">' + (k.video ? '🎬 ' : '') + (i + 1) + '/' + P.items.length + '</span>' : '') + '</div>' +
          '<div class="bt">' + (k.img ? '<button class="btn ghost" data-igdl="' + i + '">⬇️ ' + (k.video ? 'Cover' : 'Save') + '</button>' : '') + (k.video ? '<a class="btn ghost" href="' + esc(k.video) + '" target="_blank" rel="noopener">🎬 Open video</a>' : '') + '</div></div>';
      }).join('') + '</div>' +
      (P.caption ? '<div class="ig-cap">' + esc(P.caption) + '</div>' : '') + '</div>';
  }
  function bindResult() {
    $$('[data-igdl]').forEach(function (b) { b.onclick = function () { saveOne(+b.dataset.igdl, b); }; });
    if ($('#igAll')) $('#igAll').onclick = saveAll;
    if ($('#igCred')) $('#igCred').onclick = function () { copy('📸 @' + P.user + ' on Instagram', 'Credit copied'); };
    if ($('#igCap')) $('#igCap').onclick = function () { copy(P.caption, 'Caption copied'); };
    loadPics();
  }
  function copy(t, ok) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('📋 ' + ok); }, function () { window.prompt('Copy this:', t); }); }

  async function go() {
    var u = $('#igU').value.trim(); msg('');
    if (!/instagram\.com\/(?:[A-Za-z0-9._]+\/)?(p|reel|reels|tv)\/[A-Za-z0-9_-]{5,}/i.test(u)) return msg('Paste a link to one post — it looks like https://www.instagram.com/p/… or /reel/…', true);
    var b = $('#igGo'); b.disabled = true; b.textContent = '📥 Reading the post…';
    try {
      var p = await X.api('igdl-get', { url: u });
      P = p; PICS = {}; remember(p); draw();
      if (!p.items.some(function (k) { return k.img; })) msg('No pictures came through for this post.', true);
    } catch (e) { b.disabled = false; b.textContent = '📥 Get pictures'; msg('⚠️ ' + (e.message || 'Couldn’t read that post.'), true); }
  }
  // pictures come through our server (Instagram blocks saving them straight from another site)
  function getPic(i) {
    var k = P.items[i]; if (!k || !k.img) return Promise.reject(new Error('No picture'));
    if (!PICS[i]) PICS[i] = X.api('igdl-pic', { u: k.img }).then(function (r) { return r.dataUrl; }).catch(function (e) { delete PICS[i]; throw e; });
    return PICS[i];
  }
  function loadPics() {
    var me = P, q = P.items.map(function (_, i) { return i; }).filter(function (i) { return P.items[i].img; }), running = 0;
    function next() {
      if (me !== P || !q.length || running >= 3) return;
      var i = q.shift(); running++;
      getPic(i).then(function (d) { var el = $('[data-igph="' + i + '"]'); if (el && me === P) { var sp = el.querySelector('span:not(.tag)'); if (sp) sp.remove(); var im = new Image(); im.src = d; im.alt = 'Picture ' + (i + 1); el.insertBefore(im, el.firstChild); } })
        .catch(function (e) { var el = $('[data-igph="' + i + '"] span:not(.tag)'); if (el) el.textContent = '⚠️ ' + (e.message || 'Couldn’t load'); })
        .then(function () { running--; next(); });
      next();
    }
    next();
  }
  function ext(d) { var m = /^data:image\/(\w+)/.exec(d); return m ? (m[1] === 'jpeg' ? 'jpg' : m[1]) : 'jpg'; }
  function fname(i, d) { return (P.user || 'instagram') + '-' + P.code + (P.items.length > 1 ? '-' + (i + 1) : '') + '.' + ext(d); }
  function blobOf(d) { var p = d.split(','), b = atob(p[1]), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Blob([a], { type: /data:([^;]+)/.exec(p[0])[1] }); }
  function dl(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  // iPhone: the share sheet has "Save Image" (into Photos). Android's share sheet has no save — only copy — so Android downloads straight to the phone.
  var phone = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/i.test(navigator.userAgent);
  async function saveOne(i, b) {
    var t = b.textContent; b.disabled = true; b.textContent = '⏳';
    try {
      var d = await getPic(i), f = new File([blobOf(d)], fname(i, d), { type: blobOf(d).type });
      if (phone && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e && e.name !== 'AbortError') dl(f, f.name); } }
      else dl(f, f.name);
    } catch (e) { X.toast('⚠️ ' + (e.message || 'Couldn’t save that picture.')); }
    b.disabled = false; b.textContent = t;
  }
  function needZip() {
    if (window.JSZip) return Promise.resolve();
    return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = '/vendor/jszip-3.10.2.min.js'; s.onload = ok; s.onerror = function () { bad(new Error('Couldn’t load the zip maker.')); }; document.head.appendChild(s); });
  }
  async function saveAll() {
    var b = $('#igAll'), t = b.textContent, idx = P.items.map(function (_, i) { return i; }).filter(function (i) { return P.items[i].img; });
    b.disabled = true; b.textContent = '⏳ Getting the pictures…';
    try {
      var files = [];
      for (var n = 0; n < idx.length; n++) { var d = await getPic(idx[n]), bl = blobOf(d); files.push(new File([bl], fname(idx[n], d), { type: bl.type })); }
      if (phone && navigator.canShare && navigator.canShare({ files: files })) {   // phone: share sheet → "Save N images" puts them in Photos
        try { await navigator.share({ files: files }); } catch (e) { if (e && e.name !== 'AbortError') throw e; }
      } else if (files.length === 1) dl(files[0], files[0].name);
      else if (android) {   // Android: each picture straight into Downloads (Chrome may ask once to allow several downloads)
        for (var j = 0; j < files.length; j++) { dl(files[j], files[j].name); await new Promise(function (r) { setTimeout(r, 700); }); }
      }
      else {
        await needZip(); var z = new JSZip(); files.forEach(function (f) { z.file(f.name, f); });
        dl(await z.generateAsync({ type: 'blob' }), (P.user || 'instagram') + '-' + P.code + '.zip');
      }
      X.toast('⬇️ ' + files.length + ' picture' + (files.length > 1 ? 's' : '') + (android ? ' saved to Downloads — they’ll show in Gallery / Photos' : ' ready'));
    } catch (e) { X.toast('⚠️ ' + (e.message || 'Couldn’t save the pictures.')); }
    b.disabled = false; b.textContent = t;
  }

  window.HQIgdl = { init: function (x) { X = x; }, view: view };
})();
