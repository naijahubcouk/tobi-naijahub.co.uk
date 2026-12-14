/*
 * Auntie Tobi HQ — 🎨 Brand colours.
 *  • A page with the palette (tap to copy; admin can edit).
 *  • Every colour picker in HQ (carousels, voice-over, slides…) opens a row of the brand swatches first, with
 *    "Other colour…" for the normal picker. Picking a swatch fires the same input/change events, so every tool just works.
 *
 *   HQBrand.init({ api, toast, esc, isAdmin })   HQBrand.view()   HQBrand.colors()
 */
(function () {
  'use strict';
  var X = null, C = null, EDIT = false, POP = null;
  var DEF = [['🟢', 'Primary Green', '#1FA463', 'Main brand colour — buttons, icons, links, CTAs'], ['🌿', 'Secondary Green', '#057A44', 'Hover states, headers, navigation, footer'], ['🍃', 'Light Green', '#DDF5E8', 'Cards, highlights, success messages'],
    ['🌱', 'Very Light Green', '#F2FBF6', 'Background — section backgrounds, app screens, forms'], ['✨', 'Premium Gold', '#D4AF37', 'Featured businesses, premium badges, important highlights, awards'], ['🌟', 'Soft Gold', '#F8E7A6', 'Gold backgrounds, featured cards, callout boxes'],
    ['🌊', 'Dark Navy', '#102A43', 'Headings, primary text, navigation'], ['⚪', 'White', '#FFFFFF', 'Main background'], ['🩶', 'Light Grey', '#F8F9FA', 'Cards, secondary backgrounds'], ['🩶', 'Border Grey', '#E5E7EB', 'Borders, dividers, input fields']]
    .map(function (c) { return { emoji: c[0], name: c[1], hex: c[2], use: c[3] }; });
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X ? X.esc(s == null ? '' : String(s)) : String(s); }
  function colors() { return C || DEF; }
  function lum(h) { var n = parseInt(String(h).slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; }
  function load() { return X.api('brand-get', {}).then(function (r) { C = r.colors; return C; }).catch(function () { return colors(); }); }

  // ── the swatch pop-up on every <input type="color"> ──
  function closePop() { if (POP) { POP.remove(); POP = null; } }
  function openPop(inp) {
    closePop();
    var r = inp.getBoundingClientRect(), p = document.createElement('div'); POP = p;
    p.className = 'brpop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Brand colours');
    p.innerHTML = '<div class="brh">🎨 Brand colours</div><div class="brg">' + colors().map(function (c) { return '<button type="button" data-hex="' + c.hex + '" title="' + esc(c.name + ' ' + c.hex) + '" aria-label="' + esc(c.name) + '" style="background:' + c.hex + '"' + (String(inp.value).toUpperCase() === c.hex.toUpperCase() ? ' class="on"' : '') + '></button>'; }).join('') + '</div>' +
      '<button type="button" class="bro">🎨 Other colour…</button>';
    document.body.appendChild(p);
    var w = p.offsetWidth, h = p.offsetHeight, left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left)), top = r.bottom + 6 + h > window.innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6;
    p.style.left = left + 'px'; p.style.top = top + 'px';
    $$('[data-hex]', p).forEach(function (b) { b.onclick = function () { inp.value = b.dataset.hex.toLowerCase(); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); closePop(); }; });
    $('.bro', p).onclick = function () { closePop(); inp.dataset.brNative = '1'; try { if (inp.showPicker) inp.showPicker(); else inp.click(); } catch (e) { inp.click(); } setTimeout(function () { delete inp.dataset.brNative; }, 400); };
  }
  function hook() {
    if (window.__brHooked) return; window.__brHooked = true;
    var st = document.createElement('style');
    st.textContent = '.brpop{position:fixed;z-index:10000;background:#fff;border:1px solid #E5E7EB;border-radius:14px;box-shadow:0 12px 34px rgba(16,42,67,.18);padding:10px;width:236px;font-family:inherit}' +
      '.brpop .brh{font-weight:700;font-size:13px;color:#102A43;margin:0 0 8px}.brpop .brg{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}' +
      '.brpop .brg button{width:36px;height:36px;border-radius:10px;border:1px solid rgba(16,42,67,.18);cursor:pointer;padding:0}.brpop .brg button.on{outline:3px solid #1FA463;outline-offset:2px}' +
      '.brpop .bro{margin-top:10px;width:100%;background:#F8F9FA;border:1px solid #E5E7EB;border-radius:10px;padding:8px;font:inherit;font-size:13.5px;font-weight:600;color:#102A43;cursor:pointer}';
    document.head.appendChild(st);
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.tagName === 'INPUT' && t.type === 'color' && !t.dataset.brNative && !t.disabled) { e.preventDefault(); openPop(t); return; }
      if (POP && !POP.contains(t)) closePop();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePop(); });
    window.addEventListener('scroll', closePop, true);
  }

  // ── the page ──
  async function view() {
    $('#ttl').textContent = '🎨 Brand colours'; $('#topRight').innerHTML = X.isAdmin() ? '<button class="btn ghost" id="brEd">' + (EDIT ? '✓ Done' : '✏️ Edit') + '</button>' : '';
    $('#view').innerHTML = '<div class="empty">Loading…</div>'; await load(); draw();
  }
  function draw() {
    var list = colors();
    $('#topRight').innerHTML = X.isAdmin() ? '<button class="btn ghost" id="brEd">' + (EDIT ? '✓ Done' : '✏️ Edit') + '</button>' : '';
    $('#view').innerHTML = '<div class="wrap" style="max-width:900px"><p class="muted" style="margin:0 0 12px">Auntie Tobi’s colours. Tap a colour to copy its code. They also show first in every colour picker in HQ — carousels, voice-over and slides.</p>' +
      (EDIT ? list.map(function (c, i) { return '<div class="card" style="display:grid;grid-template-columns:auto 60px 1fr;gap:10px;align-items:center;margin-bottom:8px"><input type="color" data-bi="' + i + '" data-k="hex" value="' + c.hex.toLowerCase() + '" style="width:56px;height:44px;padding:0"><input data-bi="' + i + '" data-k="emoji" value="' + esc(c.emoji) + '" maxlength="8" style="text-align:center"><div class="row" style="gap:6px;flex-wrap:wrap"><input data-bi="' + i + '" data-k="name" value="' + esc(c.name) + '" style="flex:1;min-width:140px"><input data-bi="' + i + '" data-k="use" value="' + esc(c.use) + '" style="flex:2;min-width:200px"><button class="btn link" data-bdel="' + i + '" style="color:#B3261E">🗑</button></div></div>'; }).join('') +
          '<div class="row" style="gap:8px;margin-top:8px"><button class="btn ghost" id="brAdd">＋ Add a colour</button><button class="btn ghost" id="brReset">↺ Back to the original 10</button><button class="btn primary" id="brSave">💾 Save</button></div>'
        : '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px">' + list.map(function (c) { var ink = lum(c.hex) > 0.6 ? '#102A43' : '#FFFFFF';
          return '<button class="card" data-copy="' + c.hex + '" style="text-align:left;padding:0;overflow:hidden;cursor:pointer;border:1px solid #E5E7EB;display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;margin:0"><div style="height:92px;background:' + c.hex + ';color:' + ink + ';display:flex;align-items:flex-end;padding:10px 14px;font-weight:800;font-size:20px;letter-spacing:.5px">' + c.hex + '</div>' +
            '<div style="padding:10px 14px"><b style="font-size:15px">' + esc(c.emoji + ' ' + c.name) + '</b><div class="muted" style="font-size:13px;margin-top:2px">' + esc(c.use) + '</div></div></button>'; }).join('') + '</div>') + '</div>';
    if ($('#brEd')) $('#brEd').onclick = function () { EDIT = !EDIT; draw(); };
    $$('[data-copy]').forEach(function (b) { b.onclick = function () { var h = b.dataset.copy; (navigator.clipboard ? navigator.clipboard.writeText(h) : Promise.reject()).then(function () { X.toast('Copied ' + h); }, function () { X.toast(h); }); }; });
    if (EDIT) {
      var L = JSON.parse(JSON.stringify(list)); C = L;
      $$('[data-bi]').forEach(function (i) { i.oninput = function () { var c = L[+i.dataset.bi]; c[i.dataset.k] = i.dataset.k === 'hex' ? i.value.toUpperCase() : i.value; }; });
      $$('[data-bdel]').forEach(function (b) { b.onclick = function () { L.splice(+b.dataset.bdel, 1); draw(); }; });
      $('#brAdd').onclick = function () { L.push({ emoji: '🎨', name: 'New colour', hex: '#1FA463', use: '' }); draw(); };
      $('#brReset').onclick = function () { if (confirm('Go back to the original 10 brand colours?')) { C = JSON.parse(JSON.stringify(DEF)); draw(); } };
      $('#brSave').onclick = async function () { this.disabled = true; try { var r = await X.api('brand-save', { colors: L }); C = r.colors; EDIT = false; draw(); X.toast('🎨 Brand colours saved'); } catch (e) { this.disabled = false; X.toast(e.message); } };
    }
  }
  window.HQBrand = { init: function (x) { X = x; hook(); load(); }, view: view, colors: colors };
})();
