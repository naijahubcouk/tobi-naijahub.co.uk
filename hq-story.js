// 📱 Story maker — turns an idea into 9:16 Story pictures (1080×1920) with designs, layouts, fonts, colours and a photo background.
// Designs come from 🎠 Carousel Studio's looks and your 🎨 saved styles, plus a few made for Stories. Nothing is posted for you.
(function () {
  'use strict';
  var W = 1080, H = 1920, X = null, KEY = 'hq-story-design-v1';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X && X.esc ? X.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fonts() { return (window.HQStyle && window.HQStyle.FONTS) || { inter: { name: 'Heavy bold', f: "'Inter Tight','Inter',Arial,sans-serif", w: 900, b: "'Inter',Arial,sans-serif", bw: 500 } }; }

  // ── designs: colours + fonts. Story ones first, then Carousel Studio looks, then saved styles ──
  function d(id, name, o) { return Object.assign({ id: id, name: name, bg: 'gradient', c1: '#0B3B2E', c2: '#127A57', ink: '#FFFFFF', sub: 'rgba(255,255,255,.85)', accent: '#F6C744', accInk: '#0B3B2E', head: 'inter', body: 'dmsans', shapes: 'circles', frame: null }, o); }
  var STORY = [
    d('st-green', '💚 Auntie Tobi Story', {}),
    d('st-gold', '✨ Black & Gold', { c1: '#121212', c2: '#2A2418', accent: '#D4AF37', accInk: '#121212', head: 'playfair', shapes: 'lines' }),
    d('st-sunset', '🌅 Sunset', { c1: '#FF7A59', c2: '#B8326B', accent: '#FFE3A3', accInk: '#7A1E46', head: 'poppins', shapes: 'blob' }),
    d('st-ocean', '🌊 Ocean blue', { c1: '#0D47A1', c2: '#00897B', accent: '#FFD54F', accInk: '#0D47A1', head: 'poppins' }),
    d('st-blush', '🌸 Soft pink', { bg: 'solid', c1: '#FBE3EA', ink: '#4A1730', sub: '#7A4A5E', accent: '#D6336C', accInk: '#FFFFFF', head: 'fraunces', shapes: 'blob' }),
    d('st-paper', '📝 Clean white', { bg: 'solid', c1: '#FFFFFF', ink: '#111111', sub: '#4A5568', accent: '#057A44', accInk: '#FFFFFF', head: 'dmsans', shapes: 'none', frame: { color: '#057A44', width: 14, inset: 40, radius: 40 } }),
    d('st-note', '✍️ Handwritten note', { bg: 'solid', c1: '#FFF7D6', ink: '#2B2118', sub: '#5C4F42', accent: '#C2652A', accInk: '#FFFFFF', head: 'caveat', shapes: 'none' }),
    d('st-naija', '🇳🇬 Naija flag', { bg: 'solid', c1: '#FFFFFF', ink: '#0E3B23', sub: '#33483C', accent: '#008751', accInk: '#FFFFFF', head: 'poppins', shapes: 'flag' })
  ];
  function fromSpec(id, name, sp) {
    var bgT = sp.bg && sp.bg.type === 'gradient' ? 'gradient' : sp.bg && sp.bg.type === 'image' && sp.bg.img ? 'image' : 'solid';
    return d(id, name, { bg: bgT, c1: (sp.bg && sp.bg.c1) || '#FFFFFF', c2: (sp.bg && sp.bg.c2) || (sp.bg && sp.bg.c1) || '#FFFFFF', img: sp.bg && sp.bg.img, dim: sp.bg && sp.bg.dim, ink: sp.ink || '#111111', sub: sp.sub || sp.ink || '#333333',
      accent: sp.accent || '#057A44', accInk: sp.hlInk && sp.hlStyle === 'bar' ? sp.hlInk : '#FFFFFF', head: (sp.font && sp.font.head) || 'inter', body: (sp.font && sp.font.body) || 'dmsans', caps: !!(sp.font && sp.font.caps),
      shapes: sp.shapes || 'none', frame: sp.frame && sp.frame.on ? { color: sp.frame.color, width: sp.frame.width, inset: sp.frame.inset, radius: sp.frame.radius } : null });
  }
  var SAVED = null;
  function designs() {
    var looks = ((window.HQTpl && window.HQTpl._looks) || []).filter(function (l) { return l.spec; }).map(function (l) { return fromSpec('look-' + l.id, l.name, l.spec); });
    return STORY.concat(looks, SAVED || []);
  }
  function design(id) { var all = designs(); return all.filter(function (x) { return x.id === id; })[0] || all[0]; }

  var LAYOUTS = [['auto', '✨ Auto'], ['center', '🔤 Big text'], ['top', '⬆️ Hook on top'], ['quote', '💬 Quote'], ['tip', '🔢 Numbered tip'], ['question', '❓ Question + sticker']];

  // ── state: G = all frames; OV[i] = changes for one frame ──
  var DEF = { design: 'st-green', layout: 'auto', font: '', size: 1, pos: 'middle', align: 'left', bgMode: 'design', c1: '#0B3B2E', c2: '#127A57', fade: 0.45 };
  function loadG() { try { var g = JSON.parse(localStorage.getItem(KEY) || 'null'); if (g && typeof g === 'object') return Object.assign({}, DEF, g, { bgMode: g.bgMode === 'photo' ? 'design' : g.bgMode }); } catch (e) {} return Object.assign({}, DEF); }
  function saveG(g) { try { var c = Object.assign({}, g); delete c.photo; localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }

  // ── images (photo backgrounds and saved-style picture backgrounds) ──
  var IMGS = {}, onImg = null;
  function img(src) { if (!src) return null; var p = IMGS[src]; if (!p) { p = IMGS[src] = { im: new Image(), ok: false }; p.im.onload = function () { p.ok = true; if (onImg) onImg(); }; p.im.src = src; } return p.ok ? p.im : null; }
  function cover(g, im) { var s = Math.max(W / im.width, H / im.height), w = im.width * s, h = im.height * s; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); }

  function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function wrap(g, text, maxW) { var out = []; String(text).split('\n').forEach(function (para) { var words = para.split(/\s+/).filter(Boolean), cur = ''; words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }); out.push(cur); }); return out; }
  function fit(g, text, font, maxW, maxH, start, min, lh) { var z = start, lines; for (; z > min; z -= 4) { g.font = font(z); lines = wrap(g, text, maxW); if (lines.length * z * lh <= maxH) break; } g.font = font(z); return { z: z, lines: wrap(g, text, maxW), lh: lh }; }

  function layoutFor(o, i, n) { if (o.layout !== 'auto') return o.layout; if (n > 1 && i === n - 1) return 'question'; if (i === 0) return 'center'; return 'tip'; }

  // ── the painter ──
  function paint(text, i, n, o) {
    var D = design(o.design), F = fonts(), hf = F[o.font || D.head] || F[D.head] || F.inter, bf = F[D.body] || F.dmsans || hf;
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    var ink = D.ink, sub = D.sub, acc = D.accent, accInk = D.accInk, dark = false;
    // background
    var photo = o.bgMode === 'photo' && o.photo ? img(o.photo) : null, dimg = !photo && o.bgMode === 'design' && D.bg === 'image' && D.img ? img('/.netlify/functions/app-content?img=' + encodeURIComponent(D.img)) : null;
    if (photo || dimg) {
      g.fillStyle = '#111'; g.fillRect(0, 0, W, H); cover(g, photo || dimg);
      var f = photo ? o.fade : (D.dim == null ? 0.35 : D.dim), gr0 = g.createLinearGradient(0, 0, 0, H);
      gr0.addColorStop(0, 'rgba(0,0,0,' + (f * 0.6) + ')'); gr0.addColorStop(0.5, 'rgba(0,0,0,' + f + ')'); gr0.addColorStop(1, 'rgba(0,0,0,' + Math.min(0.9, f * 1.3) + ')'); g.fillStyle = gr0; g.fillRect(0, 0, W, H);
      if (photo) { ink = '#FFFFFF'; sub = 'rgba(255,255,255,.88)'; dark = true; }
    } else {
      var c1 = o.bgMode === 'colour' ? o.c1 : D.c1, c2 = o.bgMode === 'colour' ? o.c2 : D.c2, solid = o.bgMode === 'colour' ? c1 === c2 : D.bg !== 'gradient';
      if (solid) g.fillStyle = c1; else { var gr = g.createLinearGradient(0, 0, W * 0.35, H); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; }
      g.fillRect(0, 0, W, H);
      if (o.bgMode === 'colour') { var lum = luminance(c1) * 0.5 + luminance(c2) * 0.5; if (lum < 0.45) { ink = '#FFFFFF'; sub = 'rgba(255,255,255,.85)'; } else { ink = '#111111'; sub = '#3F4A5C'; } if (contrast(acc, c1) < 1.8) { acc = lum < 0.45 ? '#FFFFFF' : '#111111'; accInk = lum < 0.45 ? '#111111' : '#FFFFFF'; } }
      shapes(g, D.shapes, acc, ink);
    }
    if (contrast(accInk, acc) < 3) accInk = luminance(acc) > 0.35 ? '#111111' : '#FFFFFF';
    if (D.frame && !photo) { g.strokeStyle = D.frame.color || acc; g.lineWidth = D.frame.width || 10; var ins = (D.frame.inset || 0) + (D.frame.width || 10) / 2; rr(g, ins, ins, W - ins * 2, H - ins * 2, D.frame.radius || 0); g.stroke(); }
    // brand + footer (kept clear of Instagram's top and bottom bars)
    g.textAlign = 'left'; g.fillStyle = acc; g.font = '800 38px ' + (bf.b || bf.f); if ('letterSpacing' in g) g.letterSpacing = '6px'; g.fillText('AUNTIE TOBI', 90, 300); if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.fillStyle = sub; g.font = '600 36px ' + (bf.b || bf.f); g.fillText('@auntietobi_uk', 90, 1700); g.textAlign = 'right'; g.fillText(i + 1 + ' / ' + n, W - 90, 1700); g.textAlign = 'left';
    // text area
    var L = layoutFor(o, i, n), ctr = o.align === 'center', x0 = 90, cw = W - 180, top = 380, bot = 1620, s = o.size || 1;
    var head = function (z) { return (hf.w || 800) + ' ' + Math.round(z) + 'px ' + hf.f; }, body = function (z) { return (bf.bw || 500) + ' ' + Math.round(z) + 'px ' + (bf.b || bf.f); };
    var caps = function (t) { return D.caps ? String(t).toUpperCase() : t; };
    var tx = caps(text), blocks = [];   // [{h, draw(y)}]
    var put = function (ft, color, font) { return { h: ft.lines.length * ft.z * ft.lh, draw: function (y) { g.font = font(ft.z); g.fillStyle = color; g.textAlign = ctr ? 'center' : 'left'; ft.lines.forEach(function (l, k) { g.fillText(l, ctr ? W / 2 : x0, y + ft.z * 0.88 + k * ft.z * ft.lh); }); } }; };
    var big = function (t, start, maxH) { return fit(g, t, head, cw, maxH, start * s * (hf.k || 1), 44, hf.lh ? hf.lh + 0.1 : 1.15); };
    if (L === 'top') {
      var m = String(tx).match(/^(.+?[.!?…:])\s+([\s\S]+)$/), h1 = m ? m[1] : tx, rest = m ? m[2] : '';
      var fa = big(h1, 112, 560); blocks.push(put(fa, ink, head));
      blocks.push({ h: 40, draw: function (y) { g.fillStyle = acc; g.fillRect(ctr ? W / 2 - 60 : x0, y + 12, 120, 10); } });
      if (rest) { var fb = fit(g, rest, body, cw, 620, 60 * s, 34, 1.32); blocks.push(put(fb, sub, body)); }
      var yT = top + 40; blocks.forEach(function (b) { b.draw(yT); yT += b.h + 34; });
      return c;
    }
    if (L === 'quote') {
      blocks.push({ h: 170, draw: function (y) { g.fillStyle = acc; g.font = '900 260px Georgia, serif'; g.textAlign = ctr ? 'center' : 'left'; g.fillText('“', ctr ? W / 2 : x0 - 10, y + 200); } });
      blocks.push(put(big(tx, 100, 760), ink, head));
      blocks.push({ h: 70, draw: function (y) { g.fillStyle = acc; g.fillRect(ctr ? W / 2 - 40 : x0, y + 20, 80, 8); g.font = '700 40px ' + (bf.b || bf.f); g.fillStyle = sub; g.textAlign = ctr ? 'center' : 'left'; g.fillText('Auntie Tobi Says', ctr ? W / 2 : x0, y + 82); } });
    } else if (L === 'tip') {
      blocks.push({ h: 150, draw: function (y) { var r = 66, cx = ctr ? W / 2 : x0 + r; g.fillStyle = acc; g.beginPath(); g.arc(cx, y + r, r, 0, 7); g.fill(); g.fillStyle = accInk; g.font = '900 72px ' + hf.f; g.textAlign = 'center'; g.fillText(String(i), cx, y + r + 26); } });
      blocks.push(put(big(tx, 100, 880), ink, head));
    } else if (L === 'question') {
      blocks.push(put(big(tx, 92, 640), ink, head));
      blocks.push({ h: 300, draw: function (y) { var bx = ctr ? 140 : x0; g.strokeStyle = acc; g.lineWidth = 5; g.setLineDash([22, 16]); rr(g, bx, y + 50, W - bx * 2, 230, 36); g.stroke(); g.setLineDash([]); g.fillStyle = sub; g.font = '600 38px ' + (bf.b || bf.f); g.textAlign = 'center'; g.fillText('Add a poll or question sticker here', W / 2, y + 178); } });
    } else {
      blocks.push(put(big(tx, 124, 1000), ink, head));
    }
    var total = blocks.reduce(function (a, b) { return a + b.h; }, 0) + (blocks.length - 1) * 30;
    var y = o.pos === 'top' ? top + 20 : o.pos === 'bottom' ? bot - total - 20 : top + (bot - top - total) / 2;
    blocks.forEach(function (b) { b.draw(y); y += b.h + 30; });
    return c;
  }
  function shapes(g, kind, acc, ink) {
    g.save();
    if (kind === 'circles' || kind === 'blob') { g.globalAlpha = kind === 'blob' ? 0.16 : 0.1; g.fillStyle = kind === 'blob' ? acc : '#FFFFFF'; g.beginPath(); g.arc(950, 240, 280, 0, 7); g.fill(); g.beginPath(); g.arc(80, 1780, 220, 0, 7); g.fill(); }
    else if (kind === 'lines') { g.globalAlpha = 0.5; g.fillStyle = acc; g.fillRect(90, 220, 200, 6); g.fillRect(W - 290, 1780, 200, 6); }
    else if (kind === 'dots') { g.globalAlpha = 0.25; g.fillStyle = ink; for (var r = 0; r < 5; r++) for (var k = 0; k < 5; k++) { g.beginPath(); g.arc(860 + k * 34, 140 + r * 34, 6, 0, 7); g.fill(); } }
    else if (kind === 'corner') { g.fillStyle = acc; g.beginPath(); g.moveTo(W, 0); g.lineTo(W - 260, 0); g.lineTo(W, 260); g.fill(); }
    else if (kind === 'flag') { g.fillStyle = '#008751'; g.fillRect(0, 0, 70, H); g.fillRect(W - 70, 0, 70, H); }
    g.restore();
  }
  function rgb(h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h.slice(0, 6), 16); return isNaN(n) ? [0, 0, 0] : [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function luminance(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function contrast(a, b) { var x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

  // ── the sheet ──
  function open(opts) {
    var frames = (opts.frames || []).slice(0, 6), G = loadG(), OV = frames.map(function () { return {}; }), sel = -1;   // sel -1 = all frames
    var s = X.sheet('<h2 style="margin-top:0">📱 Story maker</h2><p class="muted" style="margin:4px 0 10px">Pick a design, change any words, then save the pictures and post them as Stories. Tap a picture to change only that one. Nothing is posted for you.</p>' +
      '<div class="stmk"><div id="stPrev" class="stprev"></div>' +
      '<div class="stapply" id="stApply"></div>' +
      '<div class="stlab">🎨 Design</div><div id="stDes" class="stdes"></div>' +
      '<div class="stlab">📐 Layout</div><div id="stLay" class="stchips"></div>' +
      '<div class="strow"><label>🔤 Font <select id="stFont"></select></label><label>Text size <input type="range" id="stSize" min="0.7" max="1.4" step="0.05"></label></div>' +
      '<div class="strow"><span class="stlab2">Position</span><span id="stPos" class="stchips"></span><span class="stlab2">Align</span><span id="stAl" class="stchips"></span></div>' +
      '<div class="stlab">🖼️ Background</div><div class="strow"><span id="stBg" class="stchips"></span><span id="stCol" style="display:none;gap:6px;align-items:center"><input type="color" id="stC1"><input type="color" id="stC2"></span>' +
      '<label id="stPh" class="btn ghost sm" style="display:none">📷 Choose photo<input type="file" accept="image/*" id="stFile" hidden></label><label id="stFadeL" style="display:none">Fade <input type="range" id="stFade" min="0" max="0.8" step="0.05"></label></div>' +
      '<div class="stlab">✏️ Words</div><div id="stTxt"></div>' +
      '<div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px"><button class="btn ghost" data-scap>📋 Copy caption</button><button class="btn primary" data-ssave>⬇️ Save Story pictures</button></div></div>' + css());
    var box = s.querySelector('.sheet') || s;
    var eff = function (i) { return Object.assign({}, G, OV[i] || {}); };
    var cur = function () { return sel < 0 ? G : eff(sel); };
    var set = function (k, v) { if (sel < 0) { G[k] = v; OV.forEach(function (o) { delete o[k]; }); saveG(G); } else OV[sel][k] = v; redraw(); };
    var texts = function () { return $$('[data-sf]', box).map(function (t) { return t.value.trim(); }); };
    function preview() {
      var p = $('#stPrev', box), l = texts(), keep = l.map(function (t, i) { return t ? i : -1; }).filter(function (i) { return i >= 0; }); p.innerHTML = '';
      keep.forEach(function (i, k) { var c = paint(l[i], k, keep.length, eff(i)); c.className = 'stpic' + (sel === i ? ' on' : ''); c.title = 'Tap to change only Story ' + (k + 1); c.onclick = function () { sel = sel === i ? -1 : i; redraw(); }; p.appendChild(c); });
    }
    function chips(el, list, val, key) { el.innerHTML = list.map(function (x) { return '<button class="stc' + (val === x[0] ? ' on' : '') + '" data-v="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join(''); $$('button', el).forEach(function (b) { b.onclick = function () { set(key, b.dataset.v); }; }); }
    function redraw() {
      var o = cur(), F = fonts();
      $('#stApply', box).innerHTML = sel < 0 ? '<b>Changing: all pictures</b> · tap a picture to change only that one' : '<b>Changing: Story ' + (sel + 1) + ' only</b> <button class="stc" id="stAll">Back to all</button> <button class="stc" id="stReset">↺ Match the others</button>';
      if ($('#stAll', box)) $('#stAll', box).onclick = function () { sel = -1; redraw(); };
      if ($('#stReset', box)) $('#stReset', box).onclick = function () { OV[sel] = {}; redraw(); };
      var first = texts().filter(Boolean)[0] || 'Your words here', dz = $('#stDes', box); dz.innerHTML = '';
      designs().forEach(function (D) {
        var w = document.createElement('button'); w.className = 'stdz' + (o.design === D.id ? ' on' : ''); w.title = D.name;
        var c = paint(first, 0, 1, Object.assign({}, o, { design: D.id, bgMode: o.bgMode === 'photo' ? 'photo' : 'design', layout: 'center', font: '' })); w.appendChild(c);
        var t = document.createElement('span'); t.textContent = D.name; w.appendChild(t);
        w.onclick = function () { if (sel < 0) { G.design = D.id; G.font = ''; if (G.bgMode === 'colour') G.bgMode = 'design'; OV.forEach(function (x) { delete x.design; delete x.font; }); saveG(G); } else { OV[sel].design = D.id; OV[sel].font = ''; } redraw(); };
        dz.appendChild(w);
      });
      chips($('#stLay', box), LAYOUTS, o.layout, 'layout');
      chips($('#stPos', box), [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], o.pos, 'pos');
      chips($('#stAl', box), [['left', 'Left'], ['center', 'Centre']], o.align, 'align');
      chips($('#stBg', box), [['design', 'Design'], ['colour', '🎨 Colours'], ['photo', '📷 My photo']], o.bgMode, 'bgMode');
      var fs = $('#stFont', box); fs.innerHTML = '<option value="">Design’s font</option>' + Object.keys(F).map(function (k) { return '<option value="' + k + '"' + (o.font === k ? ' selected' : '') + '>' + esc(F[k].name) + '</option>'; }).join('');
      $('#stSize', box).value = o.size; $('#stC1', box).value = o.c1; $('#stC2', box).value = o.c2; $('#stFade', box).value = o.fade;
      $('#stCol', box).style.display = o.bgMode === 'colour' ? 'inline-flex' : 'none';
      $('#stPh', box).style.display = o.bgMode === 'photo' ? 'inline-flex' : 'none'; $('#stFadeL', box).style.display = o.bgMode === 'photo' && o.photo ? 'inline-flex' : 'none';
      $('#stPh', box).firstChild.nodeValue = o.photo ? '📷 Change photo' : '📷 Choose photo';
      preview();
    }
    $('#stTxt', box).innerHTML = frames.map(function (t, i) { return '<label style="font-weight:700;font-size:13px">Story ' + (i + 1) + '</label><textarea data-sf="' + i + '" rows="2" style="width:100%">' + esc(t) + '</textarea>'; }).join('');
    $$('[data-sf]', box).forEach(function (t) { t.oninput = preview; });
    $('#stFont', box).onchange = function () { set('font', this.value); };
    $('#stSize', box).oninput = function () { set('size', +this.value); };
    $('#stC1', box).oninput = function () { set('c1', this.value); };
    $('#stC2', box).oninput = function () { set('c2', this.value); };
    $('#stFade', box).oninput = function () { set('fade', +this.value); };
    $('#stFile', box).onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      var r = new FileReader(); r.onload = function () { if (sel < 0) { G.photo = r.result; G.bgMode = 'photo'; } else { OV[sel].photo = r.result; OV[sel].bgMode = 'photo'; } redraw(); }; r.readAsDataURL(f);
    };
    $('[data-scap]', box).onclick = function () { var t = opts.caption || ''; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('📋 Caption copied'); }).catch(function () { prompt('Copy this:', t); }); };
    $('[data-ssave]', box).onclick = async function () {
      var l = texts(), keep = l.map(function (t, i) { return t ? i : -1; }).filter(function (i) { return i >= 0; });
      var blobs = await Promise.all(keep.map(function (i, k) { return new Promise(function (res) { paint(l[i], k, keep.length, eff(i)).toBlob(res, 'image/png'); }); }));
      var files = blobs.map(function (b, k) { return new File([b], 'auntie-tobi-story-' + (k + 1) + '.png', { type: 'image/png' }); });
      if (navigator.canShare && navigator.canShare({ files: files })) { try { await navigator.share({ files: files }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      files.forEach(function (f) { var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); });
      X.toast('⬇️ ' + files.length + ' Story pictures saved');
    };
    onImg = function () { if (document.body.contains(box)) redraw(); };
    redraw();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (document.body.contains(box)) redraw(); });
    // your 🎨 saved styles from Style Match
    if (SAVED === null && X.api) X.api('sc-styles').then(function (r) { SAVED = ((r && r.styles) || []).filter(function (x) { return x && x.spec; }).map(function (x) { return fromSpec('my-' + x.id, '⭐ ' + (x.name || 'My style'), x.spec); }); if (document.body.contains(box)) redraw(); }).catch(function () { SAVED = []; });
    return s;
  }
  function css() {
    return '<style>.stmk .stprev{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 8px}.stmk .stpic{width:135px;height:240px;border-radius:12px;flex:none;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.15);outline:3px solid transparent;outline-offset:2px}.stmk .stpic.on{outline-color:#1FA463}' +
      '.stmk .stapply{font-size:13px;margin:2px 0 8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.stmk .stlab{font-weight:800;font-size:13px;margin:10px 0 6px}.stmk .stlab2{font-weight:700;font-size:13px}' +
      '.stmk .stdes{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}.stmk .stdz{flex:none;width:86px;border:2px solid transparent;border-radius:12px;background:none;padding:2px;cursor:pointer;font:inherit}.stmk .stdz.on{border-color:#1FA463}' +
      '.stmk .stdz canvas{width:78px;height:139px;border-radius:9px;display:block}.stmk .stdz span{display:block;font-size:11px;line-height:1.2;margin-top:4px;text-align:center}' +
      '.stmk .stchips{display:inline-flex;gap:6px;flex-wrap:wrap}.stmk .stc{border:1px solid #D5DDE5;background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}.stmk .stc.on{background:#102A43;color:#fff;border-color:#102A43}' +
      '.stmk .strow{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:8px 0;font-size:13px}.stmk .strow label{display:inline-flex;gap:6px;align-items:center}.stmk input[type=color]{width:42px;height:32px;border:0;padding:0;background:none}</style>';
  }
  window.HQStory = { init: function (x) { X = x; }, open: open, paint: paint, designs: designs, LAYOUTS: LAYOUTS };
})();
