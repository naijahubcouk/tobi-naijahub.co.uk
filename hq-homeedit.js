/*
 * Auntie Tobi HQ — ✏️ Edit a page → 🏠 Home page (www.auntietobi.co.uk/).
 * Every word on the home page, which sections show and in what order, and the banner picture — with a live preview.
 * Saved with the other website settings (web-save); the home page updates within about 2 minutes.
 * HQ calls HQHome.init({ api, sheet, toast, esc }) once; HQPage calls HQHome.open(back) to show it.
 */
(function () {
  'use strict';
  var X = null, ALL = null, H = null, SAVED = '', TXT = [], SECS = [], DEF = {}, OPEN = {}, BACK = null, PV = { dev: 'pc', t: 0, last: '', y: 0 };
  var HERO = [['hero', '🌅 Top banner']], SEO = [['seo', '🔎 How it shows on Google']];
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s); }
  function dirty() { return JSON.stringify(H) !== SAVED; }
  function val(k) { return H.t[k] != null ? H.t[k] : DEF[k]; }

  function css() {
    if ($('#hhCss')) return;
    var st = document.createElement('style'); st.id = 'hhCss';
    st.textContent = '.hh{display:grid;grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:16px;align-items:start}' +
      '.hhbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}.hhbar .sp{flex:1}.hhst{font-size:13px;font-weight:700;color:#64748B}.hhst.ch{color:#B45309}' +
      '.hhL{display:grid;gap:10px;max-height:calc(100vh - 150px);overflow:auto;padding-right:4px}' +
      '.hhs{border:1px solid #E2E8F0;border-radius:14px;background:#fff}.hhs.off{background:#F8FAFC}.hhs.off .hhn{color:#94A3B8;text-decoration:line-through}' +
      '.hhh{display:flex;gap:6px;align-items:center;padding:10px 12px}.hhn{flex:1;font-weight:800;font-size:14.5px;background:none;border:0;text-align:left;cursor:pointer;padding:4px 0;color:#0F1E36}.hhn .c{color:#94A3B8;font-weight:600;font-size:12px;margin-left:6px}' +
      '.hhi{border:1px solid #E2E8F0;background:#fff;border-radius:8px;width:30px;height:30px;cursor:pointer;font-size:13px}.hhi:disabled{opacity:.35;cursor:default}' +
      '.hhsw{border:0;border-radius:999px;padding:6px 10px;font-weight:800;font-size:12px;cursor:pointer;background:#DCFCE7;color:#126B40}.hhsw.no{background:#F1F5F9;color:#64748B}' +
      '.hhb{padding:4px 12px 14px;display:grid;gap:10px;border-top:1px solid #F1F5F9}.hhf label{display:flex;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:700;color:#475569;margin:4px 0}' +
      '.hhf input,.hhf textarea{width:100%;box-sizing:border-box;border:1.5px solid #E2E8F0;border-radius:10px;padding:8px 10px;font:inherit;font-size:14px;resize:vertical}.hhf.ch input,.hhf.ch textarea{border-color:#F59E0B;background:#FFFBEB}' +
      '.hhf .pb{background:none;border:0;color:#126B40;font-weight:800;font-size:12px;cursor:pointer;padding:0}' +
      '.hhpic{display:flex;gap:12px;align-items:center}.hhpic img{width:72px;height:72px;border-radius:50%;object-fit:cover;border:3px solid #fff;box-shadow:0 2px 10px rgba(2,8,23,.15)}' +
      '.hhpv{position:sticky;top:10px;border:1px solid #E2E8F0;border-radius:14px;background:#F8FAFC;overflow:hidden;display:flex;flex-direction:column;height:calc(100vh - 150px)}' +
      '.hhpvb{display:flex;gap:8px;align-items:center;padding:8px 10px;border-bottom:1px solid #E2E8F0;background:#fff}.hhpvb .sp{flex:1}.hhpvb button{border:1px solid #E2E8F0;background:#fff;border-radius:8px;padding:5px 9px;cursor:pointer}.hhpvb button.on{background:#102A43;color:#fff;border-color:#102A43}' +
      '.hhps{position:relative;flex:1;overflow:hidden}.hhps iframe{position:absolute;top:0;left:0;border:0;background:#fff;transform-origin:0 0}.hhps.ph iframe{border-radius:22px;box-shadow:0 0 0 8px #102A43}' +
      '.hhld{position:absolute;right:10px;top:10px;background:#102A43;color:#fff;border-radius:999px;padding:4px 10px;font-size:12px;opacity:0;transition:opacity .2s}.hhld.on{opacity:1}' +
      '@media(max-width:1000px){.hh{grid-template-columns:minmax(0,1fr)}.hhL{max-height:none}.hhpv{height:70vh;position:static}}';
    document.head.appendChild(st);
  }

  function open(back) {
    BACK = back; css();
    $('#ttl').textContent = 'Edit the home page'; $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="muted">Opening the home page…</div>';
    X.api('web-get', {}).then(function (r) {
      ALL = r.settings; TXT = r.homeText || []; SECS = r.homeSections || [];
      DEF = {}; TXT.forEach(function (x) { DEF[x[0]] = x[3]; });
      H = JSON.parse(JSON.stringify(ALL.home || { t: {}, order: SECS.map(function (s) { return s[0]; }), off: [], img: '' }));
      SAVED = JSON.stringify(H); draw();
    }).catch(function (e) { $('#view').innerHTML = '<div class="err">' + esc(e.message || 'Couldn’t open the home page.') + '</div>'; });
  }

  function fields(sec) {
    return TXT.filter(function (x) { return x[1] === sec; }).map(function (x) {
      var k = x[0], v = val(k), ch = v !== x[3], long = x[5] || x[4] > 120;
      return '<div class="hhf' + (ch ? ' ch' : '') + '" data-f="' + k + '"><label><span>' + esc(x[2]) + '</span>' + (ch ? '<button type="button" class="pb" data-pb="' + k + '">↩ standard</button>' : '') + '</label>' +
        (long ? '<textarea data-k="' + k + '" rows="' + (x[5] ? 3 : 3) + '" maxlength="' + x[4] + '">' + esc(v) + '</textarea>' : '<input data-k="' + k + '" maxlength="' + x[4] + '" value="' + esc(v) + '">') + '</div>';
    }).join('');
  }
  // after typing: the box turns orange, gets a ↩ standard button, and the section header counts it (no redraw, so the next click isn't lost)
  function mark(f, k) {
    var ch = val(k) !== DEF[k], lb = f.querySelector('label'), pb = lb.querySelector('.pb');
    f.classList.toggle('ch', ch);
    if (ch && !pb) lb.insertAdjacentHTML('beforeend', '<button type="button" class="pb" data-pb="' + k + '">↩ standard</button>');
    if (!ch && pb) pb.remove();
    var sec = (TXT.filter(function (x) { return x[0] === k; })[0] || [])[1], n = $('[data-s="' + sec + '"] .hhn');
    if (n) { var c = n.querySelector('.c'); if (c) c.remove(); n.insertAdjacentHTML('beforeend', count(sec)); }
  }
  function count(sec) { var n = TXT.filter(function (x) { return x[1] === sec && val(x[0]) !== x[3]; }).length; return n ? '<span class="c">' + n + ' changed</span>' : ''; }
  function box(id, name, opts) {
    var off = H.off.indexOf(id) >= 0, i = H.order.indexOf(id), op = !!OPEN[id];
    return '<div class="hhs' + (off ? ' off' : '') + '" data-s="' + id + '"><div class="hhh">' +
      (opts.move ? '<button class="hhi" data-up="' + id + '" title="Move up"' + (i <= 0 ? ' disabled' : '') + '>▲</button><button class="hhi" data-dn="' + id + '" title="Move down"' + (i >= H.order.length - 1 ? ' disabled' : '') + '>▼</button>' : '') +
      '<button class="hhn" data-op="' + id + '">' + (op ? '▾ ' : '▸ ') + esc(name) + count(id) + '</button>' +
      (opts.move ? '<button class="hhsw' + (off ? ' no' : '') + '" data-sw="' + id + '">' + (off ? '🙈 Hidden' : '👁️ Showing') + '</button>' : '') + '</div>' +
      (op ? '<div class="hhb">' + (opts.pic ? pic() : '') + fields(id) + (id === 'cats' || id === 'featured' ? '<p class="muted" style="margin:0;font-size:12.5px">The businesses and categories themselves come from the directory.</p>' : '') + '</div>' : '') + '</div>';
  }
  function pic() {
    return '<div class="hhf"><label><span>Picture beside the headline</span>' + (H.img ? '<button type="button" class="pb" id="hhPicR">↩ standard</button>' : '') + '</label><div class="hhpic"><img src="' + esc(H.img || '/tobi-face-256.png') + '" alt=""><div><label class="btn ghost sm" style="cursor:pointer">🖼️ Choose a picture<input type="file" id="hhPic" accept="image/*" hidden></label><div class="muted" style="font-size:12px;margin-top:4px">Square pictures look best — it’s shown in a circle.</div></div></div></div>';
  }
  function list() {
    var L = $('#hhL'), y = L ? L.scrollTop : 0;
    var html = box('seo', '🔎 How it shows on Google', {}) + box('hero', '🌅 Top banner (headline, buttons, picture)', { pic: true }) +
      '<div class="muted" style="font-size:12.5px;margin:6px 2px 0">Sections below the banner — ▲▼ to move, 👁️ to show or hide:</div>' +
      H.order.map(function (id) { var s = SECS.filter(function (x) { return x[0] === id; })[0]; return s ? box(id, s[1], { move: true }) : ''; }).join('');
    L.innerHTML = html; L.scrollTop = y; status();
  }
  function status() {
    var d = dirty(), s = $('#hhSt'); if (s) { s.textContent = d ? '● Unsaved changes' : 'All saved'; s.classList.toggle('ch', d); }
    var b = $('#hhSave'); if (b) b.disabled = !d;
  }
  function draw() {
    $('#view').innerHTML = '<div class="hhbar"><button class="btn ghost sm" id="hhBack">← All pages</button><b>🏠 Home page</b><a class="btn ghost sm" href="/home" target="_blank" rel="noopener">👁️ View live</a><span class="sp"></span><span class="hhst" id="hhSt"></span>' +
      '<button class="btn ghost sm" id="hhReset">↩️ Back to original</button><button class="btn primary" id="hhSave">💾 Save changes</button></div>' +
      '<div class="hh"><div class="hhL" id="hhL"></div><div class="hhpv"><div class="hhpvb"><b style="font-size:13px">Live preview</b><span class="sp"></span><button data-dev="pc" title="Computer">💻</button><button data-dev="ph" title="Phone">📱</button><button id="hhRl" title="Reload">↻</button></div>' +
      '<div class="hhps" id="hhPs"><iframe id="hhPf" title="Home page preview"></iframe><span class="hhld" id="hhLd">Updating…</span></div></div></div>';
    list();
    var L = $('#hhL');
    L.addEventListener('input', function (e) {
      var k = e.target.dataset.k; if (!k) return;
      var v = e.target.value; if (v === DEF[k]) delete H.t[k]; else H.t[k] = v;
      mark(e.target.closest('.hhf'), k); status(); preview();
    });
    L.addEventListener('change', function (e) {
      if (e.target.id === 'hhPic') upload(e.target.files[0]);
    });
    L.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return; var d = t.dataset;
      if (d.op) { OPEN[d.op] = !OPEN[d.op]; list(); if (OPEN[d.op]) scrollTo(d.op); return; }
      if (d.pb) { delete H.t[d.pb]; list(); preview(true); return; }
      if (t.id === 'hhPicR') { H.img = ''; list(); preview(true); return; }
      if (d.sw) { var i = H.off.indexOf(d.sw); if (i >= 0) H.off.splice(i, 1); else H.off.push(d.sw); list(); preview(true); scrollTo(d.sw); return; }
      if (d.up || d.dn) { var id = d.up || d.dn, j = H.order.indexOf(id), k = j + (d.up ? -1 : 1); if (k < 0 || k >= H.order.length) return; H.order[j] = H.order[k]; H.order[k] = id; list(); preview(true); scrollTo(id); }
    });
    $('#hhBack').onclick = function () { if (dirty() && !confirm('You have changes that aren’t saved. Leave without saving?')) return; BACK && BACK(); };
    $('#hhSave').onclick = save;
    $('#hhReset').onclick = reset;
    $$('[data-dev]').forEach(function (b) { b.onclick = function () { PV.dev = b.dataset.dev; fit(); }; });
    $('#hhRl').onclick = function () { PV.last = ''; preview(true); };
    $('#hhPf').onload = function () { $('#hhLd').classList.remove('on'); try { if (PV.y) this.contentWindow.scrollTo(0, PV.y); } catch (e) {} PV.y = 0; };
    if (window.ResizeObserver) new ResizeObserver(fit).observe($('#hhPs'));
    preview(true);
  }
  // the preview jumps to the section you're working on
  function scrollTo(id) {
    var f = $('#hhPf'); try { var d = f.contentDocument, el = d && (d.querySelector('[data-sec="' + id + '"]') || (id === 'news' || id === 'events' ? d.querySelector('.hp-soft') : null)); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {}
  }
  function b64(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function preview(now) {
    clearTimeout(PV.t);
    PV.t = setTimeout(function () {
      var f = $('#hhPf'); if (!f) return;
      var u = '/home?pv=' + b64({ _home: H }); if (u === PV.last) return; PV.last = u;
      try { PV.y = f.contentWindow ? f.contentWindow.scrollY : 0; } catch (e) { PV.y = 0; }
      $('#hhLd').classList.add('on'); f.src = u; fit();
    }, now ? 0 : 500);
  }
  function fit() {
    var box = $('#hhPs'), f = $('#hhPf'); if (!box || !f) return;
    var W = box.clientWidth, Hh = box.clientHeight, ph = PV.dev === 'ph';
    $$('[data-dev]').forEach(function (b) { b.classList.toggle('on', b.dataset.dev === PV.dev); });
    box.classList.toggle('ph', ph);
    var w = ph ? 390 : 1280, sc = ph ? Math.min(1, (Hh - 24) / 760, (W - 24) / w) : Math.min(1, W / w), h = ph ? 760 : Hh / sc;
    f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.transform = 'scale(' + sc + ')';
    f.style.left = ph ? Math.max(0, (W - w * sc) / 2) + 'px' : '0'; f.style.top = ph ? '12px' : '0';
  }
  function upload(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) return X.toast('Please choose a picture');
    X.toast('Uploading the picture…');
    var img = new Image(), url = URL.createObjectURL(file);
    img.onload = function () {
      var m = 800, s = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      X.api('web-img', { dataUrl: c.toDataURL('image/jpeg', 0.88) }).then(function (r) { H.img = r.url.replace(/^https?:\/\/[^/]+/, ''); list(); preview(true); X.toast('🖼️ Picture added — save to put it live'); })
        .catch(function (e) { X.toast(e.message || 'Couldn’t upload the picture'); });
    };
    img.onerror = function () { X.toast('That picture couldn’t be opened'); };
    img.src = url;
  }
  function save() {
    var b = $('#hhSave'); b.disabled = true; b.textContent = 'Saving…';
    var settings = Object.assign({}, ALL, { home: H });
    X.api('web-save', { settings: settings }).then(function (r) {
      ALL = r.settings; H = JSON.parse(JSON.stringify(ALL.home)); SAVED = JSON.stringify(H);
      b.textContent = '💾 Save changes'; list(); X.toast('✅ Saved — the home page updates within about 2 minutes');
    }).catch(function (e) { b.disabled = false; b.textContent = '💾 Save changes'; X.toast(e.message || 'Couldn’t save'); });
  }
  function reset() {
    var s = X.sheet('<h3 style="margin-top:0">↩️ Put the home page back to the original?</h3><p>All the words go back to the standard text, every section shows in the standard order, and the Auntie Tobi picture comes back. Nothing changes on the website until you press 💾 Save changes.</p>' +
      '<div class="row" style="gap:8px"><button class="btn primary" id="hhYes">Put it back</button><button class="btn ghost" id="hhNo">Cancel</button></div>');
    $('#hhNo', s).onclick = function () { s.remove(); };
    $('#hhYes', s).onclick = function () { s.remove(); H = { t: {}, order: SECS.map(function (x) { return x[0]; }), off: [], img: '' }; list(); preview(true); };
  }

  function init(x) { X = x; }
  window.HQHome = { init: init, open: open, dirty: function () { return !!H && dirty(); } };
})();
