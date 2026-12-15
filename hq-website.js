/*
 * Auntie Tobi HQ — 🌐 Website (the directory website at www.auntietobi.co.uk/directory)
 *  • Banner heading + line under it
 *  • Adverts under the sidebar: choose businesses, flyer or photo, on/off, order; rotate a different one each visit
 *  • Featured spotlight: pin who leads it (in order); the rest follow in a fresh mix
 *  • 🎨 Design: banner style, Featured style, filters, cards, pictures, business page, businesses per row
 *   HQWeb.init({ api, toast, esc })   HQWeb.view()
 */
(function () {
  'use strict';
  var X = null, D = null, S = null, DIRTY = false;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function biz(slug) { return (D.businesses || []).filter(function (b) { return b.slug === slug; })[0]; }
  function css() {
    if ($('#webCss')) return;
    var st = document.createElement('style'); st.id = 'webCss';
    st.textContent = '.wb{display:grid;gap:16px;max-width:980px}.wb h3{margin:0 0 4px;font-size:17px}.wb .sub{color:var(--muted);font-size:13.5px;margin:0 0 12px}' +
      '.wbrow{display:flex;align-items:center;gap:10px;padding:8px;border:1px solid var(--line);border-radius:12px;margin-bottom:8px;background:#fff}.wbrow.off{opacity:.55}' +
      '.wbrow img,.wbrow .ph{width:54px;height:54px;border-radius:10px;object-fit:cover;flex:none;background:#F1F5F9;display:flex;align-items:center;justify-content:center;font-size:22px}' +
      '.wbrow .nm{flex:1;min-width:0}.wbrow .nm b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wbrow .nm small{color:var(--muted)}' +
      '.wbrow select{width:auto}.wbic{border:1px solid var(--line);background:#fff;border-radius:8px;width:34px;height:34px;cursor:pointer;font-size:15px}.wbic:disabled{opacity:.35;cursor:default}' +
      '.wbn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--gold);color:#102A43;font-weight:800;font-size:13px;flex:none}' +
      '.wbadd{display:flex;gap:8px;flex-wrap:wrap}.wbadd select{flex:1;min-width:220px}.wbsave{position:sticky;bottom:0;background:#fff;border-top:1px solid var(--line);padding:12px 0;display:flex;gap:10px;align-items:center;z-index:2}' +
      '.wbprev{border-radius:12px;padding:20px;background:linear-gradient(100deg,rgba(0,0,0,.55),rgba(0,0,0,.25)),#334155;color:#fff}.wbprev b{display:block;font-size:22px;line-height:1.2;margin-bottom:6px}.wbprev span{color:#E2E8F0}' +
      '.wbd{display:grid;gap:16px}.wbg h4{margin:0 0 8px;font-size:14.5px}.wbo{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}' +
      '.wbo button{text-align:left;border:2px solid var(--line);background:#fff;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit;color:inherit}.wbo button b{display:block;font-size:14px}.wbo button small{display:block;color:var(--muted);font-size:12.5px;line-height:1.35;margin-top:2px}' +
      '.wbo button:hover{border-color:#A7F3D0}.wbo button.on{border-color:#059669;background:#ECFDF5}.wbo button.on b:before{content:"✓ ";color:#059669}' +
      '.wbtog{display:flex !important;gap:8px;align-items:center;justify-content:flex-start;font-weight:600;margin:6px 0 10px}.wbtog input{width:18px !important;height:18px;margin:0;flex:none}';
    document.head.appendChild(st);
  }
  // 🎨 Design choices (the website reads these from hq/website → design; first one is the standard look)
  var DZ = [
    ['hero', '🏞️ Banner style', [['classic', 'Classic', 'London video, heading and search bar'], ['split', 'Split', 'Words on the left, search card on the right'], ['minimal', 'Minimal', 'Big bold heading, no picture'], ['wave', 'Wave', 'Bold green colour with a wave at the bottom'], ['card', 'Card', 'Frosted-glass card over the video'], ['magazine', 'Magazine', 'Huge heading, category labels, search at the side']]],
    ['featured', '⭐ Featured businesses style', [['spotlight', 'Spotlight', 'One big business at a time, small tiles underneath'], ['marquee', 'Marquee', 'Cards slide past by themselves, in a loop'], ['grid', 'Grid', '6 cards that lift when you point at them'], ['carousel', 'Carousel', 'A row of cards with ‹ › arrows'], ['minimal', 'Minimal', 'Neat rows: logo, name and an arrow'], ['stack', 'Stack', 'Cards piled on each other, changing by themselves']]],
    ['filters', '🧭 Where the filters go', [['above', 'Above the list', 'A panel above the businesses'], ['sidebar', 'Sidebar', 'A panel down the left side'], ['drawer', 'Drawer', 'A “Filters” button that slides a panel out']]],
    ['catStyle', '🗂️ Category filter style', [['pills', 'Pills', 'Round buttons'], ['tree', 'Classic tree', 'Grouped under each main category'], ['cards', 'Cards', 'Little tiles with icons'], ['accordion', 'Accordion', 'Groups that open and close'], ['minimal', 'Minimal', 'A plain text list']]],
    ['card', '🪪 Business card design', [['business', 'Business', 'Photo first, then the details'], ['standard', 'Standard', 'Small logo beside the details']]],
    ['imgFit', '🖼️ Pictures on cards', [['fill', 'Fill & crop', 'Fills the space — edges may be cut'], ['fit', 'Fit whole picture', 'Shows the full picture, nothing cut off']]],
    ['page', '📄 Business page layout', [['business', 'Business', 'Big photo first, details beside it'], ['standard', 'Standard', 'Logo and details in one tidy column']]],
    ['cols', '🔢 Businesses per row (on a computer)', [['4', '4 in a row', ''], ['3', '3 in a row', ''], ['2', '2 in a row', ''], ['1', '1 in a row', 'Wide cards']]]
  ];
  function designCard() {
    var d = S.design || {};
    return '<div class="card"><h3>🎨 Design</h3><p class="sub">Change how the directory website looks. Phones always get a layout that fits the screen.</p><div class="wbd">' +
      DZ.map(function (g) {
        var cur = d[g[0]] || g[2][0][0];
        return '<div class="wbg"><h4>' + g[1] + '</h4><div class="wbo">' + g[2].map(function (o) {
          return '<button type="button" data-dz="' + g[0] + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '"' + (cur === o[0] ? ' class="on"' : '') + '><b>' + esc(o[1]) + '</b>' + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '') + '</button>';
        }).join('') + '</div></div>';
      }).join('') +
      '<div class="wbg"><h4>🧩 Custom fields filter style</h4><p class="muted" style="margin:0;font-size:13px">Classic · Card · Floating · Inline — this switches on once businesses have custom fields (for example “Halal”, “Delivers”).</p></div>' +
      '</div></div>';
  }
  function opt(b) { return '<option value="' + esc(b.slug) + '">' + esc(b.name) + (b.featured ? ' ⭐' : '') + (b.flyer ? ' · has flyer' : '') + '</option>'; }
  function pic(b, which) { var u = b && (which === 'photo' ? (b.img || b.flyer) : (b.flyer || b.img)); return u ? '<img src="' + esc(u) + '" alt="">' : '<span class="ph">🏪</span>'; }
  function mark() { DIRTY = true; var b = $('#wbSave'); if (b) { b.disabled = false; b.textContent = '💾 Save changes'; } }

  function draw() {
    var d = D.defaults || {}, feat = D.businesses.filter(function (b) { return b.featured; });
    var ads = S.ads.map(function (a, i) {
      var b = biz(a.slug);
      return '<div class="wbrow' + (a.on ? '' : ' off') + '" data-i="' + i + '">' + pic(b, a.img) +
        '<div class="nm"><b>' + esc(b ? b.name : a.slug) + '</b><small>' + (b ? '' : '⚠️ not showing on the directory any more · ') + (a.on ? 'Showing' : 'Paused') + '</small></div>' +
        '<select data-img="' + i + '" aria-label="Picture"><option value="flyer"' + (a.img === 'flyer' ? ' selected' : '') + '>Flyer</option><option value="photo"' + (a.img === 'photo' ? ' selected' : '') + '>Photo</option></select>' +
        '<button class="wbic" data-up="' + i + '" title="Move up"' + (i ? '' : ' disabled') + '>↑</button><button class="wbic" data-on="' + i + '" title="' + (a.on ? 'Pause' : 'Show') + '">' + (a.on ? '⏸' : '▶️') + '</button><button class="wbic" data-del="' + i + '" title="Remove">✕</button></div>';
    }).join('');
    var pins = S.pins.map(function (sl, i) {
      var b = biz(sl);
      return '<div class="wbrow" data-p="' + i + '"><span class="wbn">' + (i + 1) + '</span>' + pic(b, 'photo') + '<div class="nm"><b>' + esc(b ? b.name : sl) + '</b><small>' + (b && b.featured ? 'Featured' : '⚠️ not Featured any more — it won’t show') + '</small></div>' +
        '<button class="wbic" data-pup="' + i + '" title="Move up"' + (i ? '' : ' disabled') + '>↑</button><button class="wbic" data-pdel="' + i + '" title="Unpin">✕</button></div>';
    }).join('');
    $('#view').innerHTML = '<div class="wb">' +
      '<div class="card"><h3>🏷️ Banner</h3><p class="sub">The big heading on the directory home page. Leave blank for the standard wording.</p>' +
        '<label>Heading</label><input id="wbH" maxlength="90" placeholder="' + esc(d.heading) + '" value="' + esc(S.heading) + '">' +
        '<label style="margin-top:8px;display:block">Line under it</label><input id="wbS" maxlength="160" placeholder="' + esc(d.sub) + '" value="' + esc(S.sub) + '">' +
        '<div class="wbprev" style="margin-top:12px"><b id="wbPH">' + esc(S.heading || d.heading) + '</b><span id="wbPS">' + esc(S.sub || d.sub) + '</span></div></div>' +
      designCard() +
      '<div class="card"><h3>📣 Adverts</h3><p class="sub">Shown under “Browse by Location” on the directory home. Use a Business Club member’s flyer (or their photo).</p>' +
        '<label class="wbtog"><input type="checkbox" id="wbRot"' + (S.rotate ? ' checked' : '') + '> 🔁 Show a different advert on each visit</label>' +
        (S.ads.length ? ads : '<p class="muted">No adverts — the space stays empty.</p>') +
        '<div class="wbadd"><select id="wbAddA"><option value="">➕ Add an advert…</option>' + D.businesses.filter(function (b) { return !S.ads.some(function (a) { return a.slug === b.slug; }); }).map(opt).join('') + '</select></div>' +
        '<p class="muted" style="font-size:12.5px;margin:8px 0 0">' + (S.rotate ? 'Each visitor sees one of the adverts that are on, picked at random.' : 'Only the first advert that’s on shows.') + '</p></div>' +
      '<div class="card"><h3>📌 Featured spotlight — who goes first</h3><p class="sub">Pinned businesses lead the big Featured spotlight, in this order. The other Featured businesses follow in a fresh mix each visit (up to 8 in total).</p>' +
        (S.pins.length ? pins : '<p class="muted">Nothing pinned — every visit starts with a random Featured business.</p>') +
        '<div class="wbadd"><select id="wbAddP"><option value="">📌 Pin a Featured business…</option>' + feat.filter(function (b) { return S.pins.indexOf(b.slug) < 0; }).map(opt).join('') + '</select></div></div>' +
      '<div class="wbsave"><button class="btn primary" id="wbSave"' + (DIRTY ? '' : ' disabled') + '>' + (DIRTY ? '💾 Save changes' : '✓ Saved') + '</button><a class="btn ghost" href="/directory" target="_blank" rel="noopener">🌐 Open the website ↗</a>' +
        '<span class="muted" style="font-size:12.5px">' + (D.settings.updatedAt ? 'Last saved ' + new Date(D.settings.updatedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (D.settings.by ? ' by ' + esc(D.settings.by) : '') : '') + ' · changes show on the website within about 2 minutes</span></div></div>';
    bind();
  }
  function bind() {
    var d = D.defaults || {};
    $('#wbH').oninput = function () { S.heading = this.value; $('#wbPH').textContent = S.heading || d.heading; mark(); };
    $('#wbS').oninput = function () { S.sub = this.value; $('#wbPS').textContent = S.sub || d.sub; mark(); };
    $('#wbRot').onchange = function () { S.rotate = this.checked; mark(); draw(); };
    $('#wbAddA').onchange = function () { if (!this.value) return; var b = biz(this.value); S.ads.push({ slug: this.value, img: b && b.flyer ? 'flyer' : 'photo', on: true }); mark(); draw(); };
    $('#wbAddP').onchange = function () { if (!this.value) return; S.pins.push(this.value); mark(); draw(); };
    $$('[data-img]').forEach(function (el) { el.onchange = function () { S.ads[+el.dataset.img].img = el.value; mark(); draw(); }; });
    $$('[data-up]').forEach(function (el) { el.onclick = function () { var i = +el.dataset.up; S.ads.splice(i - 1, 0, S.ads.splice(i, 1)[0]); mark(); draw(); }; });
    $$('[data-on]').forEach(function (el) { el.onclick = function () { var a = S.ads[+el.dataset.on]; a.on = !a.on; mark(); draw(); }; });
    $$('[data-del]').forEach(function (el) { el.onclick = function () { S.ads.splice(+el.dataset.del, 1); mark(); draw(); }; });
    $$('[data-pup]').forEach(function (el) { el.onclick = function () { var i = +el.dataset.pup; S.pins.splice(i - 1, 0, S.pins.splice(i, 1)[0]); mark(); draw(); }; });
    $$('[data-dz]').forEach(function (el) { el.onclick = function () { S.design = S.design || {}; S.design[el.dataset.dz] = el.dataset.v; mark(); draw(); }; });
    $$('[data-pdel]').forEach(function (el) { el.onclick = function () { S.pins.splice(+el.dataset.pdel, 1); mark(); draw(); }; });
    $('#wbSave').onclick = async function () {
      var b = this; b.disabled = true; b.textContent = 'Saving…';
      try { D = await X.api('web-save', { settings: S }); S = JSON.parse(JSON.stringify(D.settings)); DIRTY = false; X.toast('✅ Saved — the website updates within about 2 minutes'); draw(); }
      catch (e) { X.toast(e.message); b.disabled = false; b.textContent = '💾 Save changes'; }
    };
  }
  async function view() {
    css();
    $('#ttl').textContent = '🌐 Website'; $('#topRight').innerHTML = '<a class="btn ghost" href="/directory" target="_blank" rel="noopener">Open ↗</a>';
    $('#view').innerHTML = '<div class="empty">Loading…</div>';
    try { D = await X.api('web-get', {}); S = JSON.parse(JSON.stringify(D.settings)); DIRTY = false; draw(); }
    catch (e) { $('#view').innerHTML = '<p class="err">' + esc(e.message) + '</p>'; }
  }
  window.addEventListener('beforeunload', function (e) { if (DIRTY) { e.preventDefault(); e.returnValue = ''; } });
  window.HQWeb = { init: function (x) { X = x; }, view: view };
})();
