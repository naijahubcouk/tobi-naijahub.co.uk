/*
 * Auntie Tobi HQ — 🖼️ cover picture for blog articles (SEO Blog, Discovery articles, the events round-up, UK News).
 * No picture is made automatically: Seun uploads her own (current picture, Change, Remove).
 *   HQCover.init({ api, toast, esc })   HQCover.box(post, onDone)  → HTML   HQCover.hydrate()  after the HTML is on the page
 */
(function () {
  'use strict';
  var X = null, BUSY = {}, DONE = {}, HAS = {};
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function css() {
    if ($('#cvCss')) return;
    var st = document.createElement('style'); st.id = 'cvCss';
    st.textContent = '.cvb{border:1px dashed #C7D2C0;border-radius:14px;padding:10px;background:#FBFCF8;margin:6px 0 10px}.cvb h4{margin:0 0 6px;font-size:14px}.cvb .muted{font-size:12.5px}' +
      '.cvp{position:relative;aspect-ratio:16/9;max-width:520px;border-radius:12px;overflow:hidden;background:linear-gradient(180deg,#BFE3FF 0%,#E8F4FF 45%,#EFE7D2 100%);font-family:Montserrat,Poppins,system-ui,sans-serif}' +
      '.cvp .bg{position:absolute;left:4%;right:4%;top:5%;text-align:left !important;font-size:11px;color:#56708A;text-align:right;font-style:italic;line-height:1.3}' +
      '.cvp .pic{position:absolute;left:2%;top:34%;bottom:4%;width:40%;z-index:2;border-radius:12px;background:rgba(255,255,255,.75);border:2px dashed #9DB3A0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:8px;font-size:11px;color:#355;line-height:1.3}.cvp .pic b{font-size:26px;display:block;margin-bottom:4px}' +
      '.cvp .hl{position:absolute;left:44%;right:2%;top:22%;z-index:3;display:flex;flex-direction:column;align-items:flex-start;gap:6px}' +
      '.cvp .hl span{font-weight:900;line-height:1.05;padding:5px 12px;border-radius:4px 14px 6px 12px;transform:rotate(-1.5deg);box-shadow:0 2px 0 rgba(0,0,0,.08)}' +
      '.cvp .t{background:#0B6B3A;color:#fff;font-size:15px}.cvp .g{background:#FFD400;color:#0F2A1A;font-size:30px}.cvp .w{background:#fff;color:#0F2A1A;font-size:15px}.cvp .hl .pin{color:#E11D2E;margin-right:4px;padding:0;transform:none;box-shadow:none;background:none;font-size:inherit}' +
      '.cvp .wave{position:absolute;left:-5%;right:-5%;bottom:-18%;height:30%;background:#0B6B3A;border-radius:50% 50% 0 0;border-top:4px solid #FFD400}' +
      '.cvf{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px}.cvf label{font-size:11.5px;font-weight:700;color:var(--muted);display:block;margin-bottom:2px}.cvf .wide{grid-column:1/-1}.cvf input{font-size:13px;padding:6px 8px}' +
      '.cvbt{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}@media(max-width:600px){.cvf{grid-template-columns:1fr}.cvp .g{font-size:22px}.cvp .t,.cvp .w{font-size:12px}}';
    document.head.appendChild(st);
  }
  function inner(id) {
    if (BUSY[id]) return '<h4>🖼️ Uploading the picture…</h4>';
    return (HAS[id] ? '<h4>🖼️ Current picture</h4><img src="/.netlify/functions/app-content?img=' + encodeURIComponent(HAS[id]) + '" alt="" style="max-width:520px;width:100%;border-radius:12px;display:block;margin-bottom:8px">' : '<h4>🖼️ No picture yet</h4><p class="muted" style="margin:0 0 6px">Upload a picture for this article — it shows on the website and in the app.</p>') +
      '<div class="cvbt"><label class="btn primary" style="cursor:pointer">🖼️ ' + (HAS[id] ? 'Change picture' : 'Upload a picture') + '<input type="file" accept="image/*" data-cvup="' + esc(id) + '" style="display:none"></label>' +
      (HAS[id] ? '<button class="btn ghost" type="button" data-cvdel="' + esc(id) + '">✕ Remove picture</button>' : '') + '</div>';
  }
  function box(p, onDone) { css(); if (onDone) DONE[p.id] = onDone; HAS[p.id] = p.imgId || ''; return '<div class="cvb" data-cvid="' + esc(p.id) + '">' + inner(p.id) + '</div>'; }
  // a phone photo → a web-sized JPEG (max 1600px wide) before it's sent
  function shrink(file) {
    return new Promise(function (ok, bad) {
      if (!/^image\//.test(file.type)) return bad(new Error('Please choose a picture file.'));
      var r = new FileReader(); r.onerror = function () { bad(new Error('Could not read that picture.')); };
      r.onload = function () { var im = new Image(); im.onerror = function () { bad(new Error('Could not open that picture.')); };
        im.onload = function () { var w = Math.min(1600, im.naturalWidth), h = Math.round(im.naturalHeight * w / im.naturalWidth), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); ok(c.toDataURL('image/jpeg', 0.85)); };
        im.src = r.result; };
      r.readAsDataURL(file);
    });
  }
  function paint(id) { $$('[data-cvid="' + id + '"]').forEach(function (el) { el.innerHTML = inner(id); bindOne(el); }); }
  function bindOne(el) {
    var id = el.dataset.cvid;
    var up = $('[data-cvup]', el); if (up) up.onchange = async function () {
      if (!up.files || !up.files[0]) return;
      BUSY[id] = true; paint(id);
      try { var d = await shrink(up.files[0]); await X.api('seo-img', { id: id, dataUrl: d }); delete BUSY[id]; X.toast('🖼️ Picture added'); if (DONE[id]) DONE[id](id); else paint(id); }
      catch (e) { delete BUSY[id]; paint(id); X.toast(e.message || 'Could not upload that picture'); }
    };
    var rm = $('[data-cvdel]', el); if (rm) rm.onclick = async function () {
      if (!confirm('Remove this picture?')) return;
      try { await X.api('seo-img', { id: id, dataUrl: '' }); HAS[id] = ''; X.toast('Picture removed'); if (DONE[id]) DONE[id](id); else paint(id); } catch (e) { X.toast(e.message); }
    };
  }
  function hydrate() { $$('[data-cvid]').forEach(function (el) { bindOne(el); }); }
  // 👁 read a draft exactly as it will look on the website (phone or computer size)
  async function openPreview(id, before, opts) {
    opts = opts || {};
    try { if (before) await before(); } catch (e) { X.toast(e.message); return; }
    var ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,30,54,.78);display:flex;flex-direction:column;align-items:center;padding:12px';
    ov.innerHTML = '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;margin-bottom:10px;color:#fff;font-weight:800"><span>👁 Preview — how it will look on the website</span>' +
      '<button class="btn ghost" data-pvw="390" style="background:#fff">📱 Phone</button><button class="btn ghost" data-pvw="1200" style="background:#fff">💻 Computer</button><button class="btn primary" data-pvx>Close ✕</button></div>' +
      '<div data-pvbox style="flex:1;width:100%;max-width:390px;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.4);transition:max-width .2s"><p style="padding:20px;color:#555">Loading the preview…</p></div>';
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    var close = function () { ov.remove(); document.body.style.overflow = ''; };
    $('[data-pvx]', ov).onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); };
    $$('[data-pvw]', ov).forEach(function (b) { b.onclick = function () { $('[data-pvbox]', ov).style.maxWidth = b.dataset.pvw + 'px'; }; });
    try {
      var r = await X.api(opts.action || 'seo-preview', Object.assign({ id: id }, opts.data || {}));
      var html = String(r.html).replace(/<head>/i, '<head><base href="' + location.origin + '/" target="_blank">')
        .replace(/<body([^>]*)>/i, '<body$1><div style="position:sticky;top:0;z-index:99;background:#FFD400;color:#0F1E36;text-align:center;font:800 13px system-ui,sans-serif;padding:7px">' + (r.live ? '👁 Preview — this is live' : '👁 Preview — not published yet') + '</div>');
      var f = document.createElement('iframe'); f.setAttribute('title', 'Article preview'); f.style.cssText = 'width:100%;height:100%;border:0;display:block'; f.srcdoc = html;
      var box = $('[data-pvbox]', ov); box.innerHTML = ''; box.appendChild(f);
    } catch (e) { $('[data-pvbox]', ov).innerHTML = '<p style="padding:20px;color:#B91C1C">' + esc(e.message) + '</p>'; }
  }
  window.HQCover = { init: function (x) { X = x; }, box: box, hydrate: hydrate, preview: openPreview };
})();
