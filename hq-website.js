/*
 * Auntie Tobi HQ — 🌐 Website (the directory website at www.auntietobi.co.uk/directory)
 *  • 🏷️ Banner heading + line under it, 🎬 which London videos play (or none)
 *  • 🎨 Design: banner style, Featured style, filters, cards, pictures, business page, businesses per row
 *  • 🖌️ Colours: every main colour on the website (brand swatches first), one-tap themes, reset
 *  • 🧱 Page blocks: the sections of the home page, business list pages and business pages — order, show/hide, words, new blocks
 *  • 📣 Adverts: business flyers/photos, our own picture or text banners, links, on/off, rotate
 *  • 📌 Featured: pin who goes first     • 🦶 Footer words
 *  • 👁️ Live preview beside the settings: the real website with the unsaved changes (computer / phone, Home / list / business page)
 *   HQWeb.init({ api, toast, esc })   HQWeb.view()
 */
(function () {
  'use strict';
  var X = null, D = null, S = null, DIRTY = false, BPG = 'home', OPEN = {}, PV = { page: 'site', dev: 'pc', t: 0, last: '' };
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function biz(slug) { return (D.businesses || []).filter(function (b) { return b.slug === slug; })[0]; }
  function rid() { return Math.random().toString(36).slice(2, 10); }
  function css() {
    if ($('#webCss')) return;
    var st = document.createElement('style'); st.id = 'webCss';
    st.textContent = '.wb{display:grid;gap:16px;max-width:980px}.wb h3{margin:0 0 4px;font-size:17px}.wb .sub{color:var(--muted);font-size:13.5px;margin:0 0 12px}' +
      '.wbrow{display:flex;align-items:center;gap:10px;padding:8px;border:1px solid var(--line);border-radius:12px;margin-bottom:8px;background:#fff;flex-wrap:wrap}.wbrow.off{opacity:.55}' +
      '.wbrow img,.wbrow .ph{width:54px;height:54px;border-radius:10px;object-fit:cover;flex:none;background:#F1F5F9;display:flex;align-items:center;justify-content:center;font-size:22px}' +
      '.wbrow .nm{flex:1;min-width:140px}.wbrow .nm b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wbrow .nm small{color:var(--muted)}' +
      '.wbrow select{width:auto}.wbic{border:1px solid var(--line);background:#fff;border-radius:8px;width:34px;height:34px;cursor:pointer;font-size:15px;flex:none}.wbic:disabled{opacity:.35;cursor:default}' +
      '.wbn{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--gold);color:#102A43;font-weight:800;font-size:13px;flex:none}' +
      '.wbadd{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.wbadd select{flex:1;min-width:220px}.wbsave{position:sticky;bottom:0;background:#fff;border-top:1px solid var(--line);padding:12px 0;display:flex;gap:10px;align-items:center;z-index:2;flex-wrap:wrap}' +
      '.wbprev{border-radius:12px;padding:20px;background:linear-gradient(100deg,rgba(0,0,0,.55),rgba(0,0,0,.25)),#334155;color:#fff}.wbprev b{display:block;font-size:22px;line-height:1.2;margin-bottom:6px}.wbprev span{color:#E2E8F0}' +
      '.wbd{display:grid;gap:16px}.wbg h4{margin:0 0 8px;font-size:14.5px}.wbo{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px}' +
      '.wbo button{text-align:left;border:2px solid var(--line);background:#fff;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit;color:inherit}.wbo button b{display:block;font-size:14px}.wbo button small{display:block;color:var(--muted);font-size:12.5px;line-height:1.35;margin-top:2px}' +
      '.wbo button:hover{border-color:#A7F3D0}.wbo button.on{border-color:#059669;background:#ECFDF5}.wbo button.on b:before{content:"✓ ";color:#059669}' +
      '.wbwrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:18px;align-items:start}.wbwrap .wb{max-width:none}' +
      '.wbpv{position:sticky;top:8px;display:flex;flex-direction:column;height:calc(100vh - 110px);min-height:520px;border:1px solid var(--line);border-radius:14px;background:#F1F5F9;overflow:hidden}' +
      '.wbpvb{display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:8px;background:#fff;border-bottom:1px solid var(--line)}.wbpvb select{width:auto;flex:1;min-width:150px}.wbpvb .seg{display:flex;border:1px solid var(--line);border-radius:8px;overflow:hidden}.wbpvb .seg button{border:0;background:#fff;padding:7px 10px;cursor:pointer;font:inherit;font-size:13px}.wbpvb .seg button.on{background:#102A43;color:#fff}' +
      '.wbpvb .wbic{width:auto;padding:0 10px}.wbpvt{font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:#ECFDF5;color:#047857;white-space:nowrap}.wbpvt.ch{background:#FEF3C7;color:#92400E}' +
      '.wbpvs{position:relative;flex:1;overflow:hidden}.wbpvs iframe{position:absolute;top:0;left:0;border:0;background:#fff;transform-origin:0 0}.wbpvs.ph iframe{border-radius:22px;box-shadow:0 0 0 8px #102A43,0 18px 40px rgba(2,8,23,.3)}' +
      '.wbpvl{position:absolute;right:10px;bottom:10px;background:rgba(2,8,23,.7);color:#fff;font-size:12px;padding:3px 10px;border-radius:999px;opacity:0;transition:opacity .2s;pointer-events:none}.wbpvl.on{opacity:1}' +
      '.wbpvx,.wbpvo{display:none}' +
      '@media(max-width:1100px){.wbwrap{grid-template-columns:1fr}.wbpv{display:none}.wbpv.full{display:flex;position:fixed;inset:0;z-index:200;height:auto;border-radius:0}.wbpv.full .wbpvx{display:inline-flex}.wbpvo{display:inline-flex;position:fixed;right:16px;bottom:76px;z-index:150;box-shadow:0 10px 24px rgba(2,8,23,.3)}}' +
      '.wbtog{display:flex !important;gap:8px;align-items:center;justify-content:flex-start;font-weight:600;margin:6px 0 10px}.wbtog input{width:18px !important;height:18px;margin:0;flex:none}' +
      // colours
      '.wbpre{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}.wbcg{margin-top:10px}.wbcg h4{margin:0 0 6px;font-size:13.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.5px}' +
      '.wbc{display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid #F1F5F9}.wbc input[type=color]{width:42px !important;height:34px;padding:2px;border-radius:8px;flex:none;cursor:pointer}.wbc span{flex:1;font-size:14px}.wbc code{font-size:12.5px;color:var(--muted)}.wbc em{font-style:normal;font-size:11.5px;background:#F1F5F9;border-radius:999px;padding:1px 8px;color:var(--muted)}' +
      // blocks
      '.wbtabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.wbtabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 14px;cursor:pointer;font:inherit;font-size:13.5px;font-weight:700}.wbtabs button.on{background:#102A43;color:#fff;border-color:#102A43}' +
      '.wbb{border:1px solid var(--line);border-radius:12px;margin-bottom:8px;background:#fff}.wbb.off{opacity:.6}.wbbh{display:flex;align-items:center;gap:8px;padding:8px;flex-wrap:wrap}.wbbh .nm{flex:1;min-width:150px}.wbbh .nm b{display:block;font-size:14px}.wbbh .nm small{color:var(--muted);font-size:12.5px}' +
      '.wbbf{display:grid;gap:8px;padding:4px 10px 12px;border-top:1px dashed var(--line)}.wbbf label{font-size:12.5px;font-weight:700;color:var(--muted);margin:0}.wbbf .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.wbbf img{max-width:100%;max-height:120px;border-radius:8px;border:1px solid var(--line)}' +
      '.wbup{display:inline-flex;align-items:center;gap:6px;border:1px dashed #059669;color:#047857;background:#F0FDF4;border-radius:10px;padding:8px 12px;font-weight:700;font-size:13.5px;cursor:pointer}.wbup input{display:none}' +
      '.wbpl{display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #F1F5F9;flex-wrap:wrap}.wbpl select{width:auto}.wbpl.off select{opacity:.45}' +
      '.wbpgs{flex-basis:100%;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12.5px;color:var(--muted)}.wbpgs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:3px 10px;font:inherit;font-size:12.5px;cursor:pointer;color:var(--muted)}.wbpgs button.on{background:#ECFDF5;border-color:#059669;color:#047857;font-weight:700}.wbpgs button.na{text-decoration:line-through}' +
      '.wbtxt{border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.3;width:120px;flex:none}.wbtxt b{display:block;font-size:13px}';
    document.head.appendChild(st);
  }
  function opt(b) { return '<option value="' + esc(b.slug) + '">' + esc(b.name) + (b.featured ? ' ⭐' : '') + (b.flyer ? ' · has flyer' : '') + '</option>'; }
  function pic(b, which) { var u = b && (which === 'photo' ? (b.img || b.flyer) : (b.flyer || b.img)); return u ? '<img src="' + esc(u) + '" alt="">' : '<span class="ph">🏪</span>'; }
  function mark() { DIRTY = true; var b = $('#wbSave'); if (b) { b.disabled = false; b.textContent = '💾 Save changes'; } preview(); }
  function inp(path, val, ph, max, extra) { return '<input data-f="' + path + '" value="' + esc(val || '') + '" placeholder="' + esc(ph || '') + '"' + (max ? ' maxlength="' + max + '"' : '') + (extra || '') + '>'; }
  function colorIn(path, val) { return '<input type="color" data-f="' + path + '" value="' + esc(String(val || '#000000').toLowerCase()) + '">'; }
  function upBtn(tag, label) { return '<label class="wbup">' + label + '<input type="file" accept="image/*" data-up="' + tag + '"></label>'; }

  // 🎨 Design choices (the website reads these from hq/website → design; first one is the standard look)
  var DZ = [
    ['hero', '🏞️ Banner style', [['classic', 'Classic', 'London video, heading and search bar'], ['split', 'Split', 'Words on the left, search card on the right'], ['minimal', 'Minimal', 'Big bold heading, no picture'], ['wave', 'Wave', 'Bold green colour with a wave at the bottom'], ['card', 'Card', 'Frosted-glass card over the video'], ['magazine', 'Magazine', 'Huge heading, category labels, search at the side']]],
    ['featured', '⭐ Featured businesses style', [['spotlight', 'Spotlight', 'One big business at a time, small tiles underneath'], ['marquee', 'Marquee', 'Cards slide past by themselves, in a loop'], ['grid', 'Grid', '6 cards that lift when you point at them'], ['carousel', 'Carousel', 'A row of cards that moves on by itself, with ‹ › arrows'], ['minimal', 'Minimal', 'Neat rows: logo, name and an arrow'], ['stack', 'Stack', 'Cards piled on each other, changing by themselves']]],
    ['filters', '🧭 Where the filters go', [['iconside', 'Sidebar with icons', 'Icon lists with counts and a search box, down the left side (a Filters button on phones)'], ['above', 'Above the list', 'A panel above the businesses'], ['sidebar', 'Sidebar', 'A panel down the left side'], ['drawer', 'Drawer', 'A “Filters” button that slides a panel out']]],
    ['catStyle', '🗂️ Category filter style', [['pills', 'Pills', 'Round buttons'], ['tree', 'Classic tree', 'Grouped under each main category'], ['cards', 'Cards', 'Little tiles with icons'], ['accordion', 'Accordion', 'Groups that open and close'], ['minimal', 'Minimal', 'A plain text list']]],
    ['card', '🪪 Business card design', [['business', 'Business', 'Photo first, then the details'], ['standard', 'Standard', 'Small logo beside the details']]],
    ['imgFit', '🖼️ Pictures on cards', [['fill', 'Fill & crop', 'Fills the space — edges may be cut'], ['fit', 'Fit whole picture', 'Shows the full picture, nothing cut off']]],
    ['page', '📄 Business page layout', [['business', 'Business', 'Big photo first, details beside it'], ['standard', 'Standard', 'Logo and details in one tidy column']]],
    ['cols', '🔢 Businesses per row (on a computer)', [['4', '4 in a row', ''], ['3', '3 in a row', ''], ['2', '2 in a row', ''], ['1', '1 in a row', 'Wide cards']]]
  ];
  // one-tap colour themes
  var BRAND = { main: '#1FA463', mainDark: '#057A44', header: '#057A44', headerText: '#FFFFFF', banner: '#057A44', featBorder: '#D4AF37', featBadge: '#D4AF37', featBadgeText: '#102A43', verBg: '#102A43', verText: '#FFFFFF', verIcon: '#1FA463', cardBg: '#FFFFFF', cardBorder: '#E5E7EB', cardTitle: '#102A43', fpill: '#102A43', footerBg: '#102A43', footerText: '#D9E2EC', pageBg: '#FFFFFF', headings: '#102A43' };
  var CLUB = { kind: 'text', title: 'Join the Auntie Tobi Business Club', text: 'Get Featured on the website and app, a Verified badge and more customers.', btn: 'Find out more', link: '/business-club', bg: '#102A43', fg: '#D4AF37', on: true };
  var BL_NAMES = {};   // type → [name, builtIn, pages] (from the server)
  var HAS_N = { newbiz: 1, news: 1, articles: 1, market: 1, events: 1, bizset: 1 };
  var BL_DEF_TITLE = { featured: '⭐ Featured Businesses', cats: 'Browse by Category', newbiz: '🆕 New on Auntie Tobi', news: '📰 Latest News', articles: '📚 Latest Articles', addcta: 'Own a Nigerian business in the UK? 💚', more: 'More … in … (automatic)', market: '🛍️ From the Marketplace', events: '📅 Upcoming Events', picture: 'Picture description (for screen readers)', text: 'Your heading', wachannel: 'Join our WhatsApp Channel', sunday: 'Auntie Tobi’s Sunday Update', bizset: 'e.g. Caterers in London (automatic)' };

  function card(h, sub, body) { return '<div class="card"><h3>' + h + '</h3>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + body + '</div>'; }
  function bannerCard() {
    var d = D.defaults || {};
    var vids = (D.videos || []).map(function (v) {
      var on = S.vidOff.indexOf(v[0]) < 0;
      return '<label class="wbtog" style="margin:4px 0"><input type="checkbox" data-vid="' + esc(v[0]) + '"' + (on ? ' checked' : '') + (S.video ? '' : ' disabled') + '> ' + esc(v[1]) + ' <a href="https://videos.pexels.com/video-files/' + esc(v[0]) + '.mp4" target="_blank" rel="noopener" style="font-weight:500;font-size:12.5px">watch ↗</a></label>';
    }).join('');
    return card('🏷️ Banner', 'The big heading on the directory home page. Leave blank for the standard wording.',
      '<label>Heading</label>' + inp('heading', S.heading, d.heading, 90, ' id="wbH"') +
      '<label style="margin-top:8px;display:block">Line under it</label>' + inp('sub', S.sub, d.sub, 160, ' id="wbS"') +
      '<div class="wbprev" style="margin-top:12px"><b id="wbPH">' + esc(S.heading || d.heading) + '</b><span id="wbPS">' + esc(S.sub || d.sub) + '</span></div>' +
      '<h4 style="margin:16px 0 4px">🎬 Banner video</h4><p class="sub" style="margin:0 0 6px">Used by the Classic and Card banner styles. A random one of the ticked clips plays on each visit.</p>' +
      '<label class="wbtog"><input type="checkbox" data-f="video"' + (S.video ? ' checked' : '') + '> Show a London video behind the banner</label>' +
      (S.video ? vids + (S.vidOff.length >= (D.videos || []).length ? '<p class="err" style="margin:6px 0 0">All clips are off, so no video will show.</p>' : '') : '<p class="muted" style="margin:0">No video — the banner shows its plain colour (change it under 🖌️ Colours → Banner).</p>'));
  }
  function designCard() {
    var d = S.design || {};
    return card('🎨 Design', 'Change how the directory website looks. Phones always get a layout that fits the screen.', '<div class="wbd">' +
      DZ.map(function (g) {
        var cur = d[g[0]] || g[2][0][0];
        return '<div class="wbg"><h4>' + g[1] + '</h4><div class="wbo">' + g[2].map(function (o) {
          return '<button type="button" data-act="dz" data-k="' + g[0] + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '"' + (cur === o[0] ? ' class="on"' : '') + '><b>' + esc(o[1]) + '</b>' + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '') + '</button>';
        }).join('') + '</div></div>';
      }).join('') +
      '<div class="wbg"><h4>🧩 Custom fields filter style</h4><p class="muted" style="margin:0;font-size:13px">Classic · Card · Floating · Inline — this switches on once businesses have custom fields (for example “Halal”, “Delivers”).</p></div></div>');
  }
  function colorsCard() {
    var groups = [], by = {};
    (D.colors || []).forEach(function (c) { if (!by[c[1]]) { by[c[1]] = []; groups.push(c[1]); } by[c[1]].push(c); });
    return card('🖌️ Colours', 'Tap a colour box — your Auntie Tobi brand colours come first, “Other colour…” for anything else.',
      '<div class="wbpre"><button class="btn primary" type="button" data-act="c-preset" data-v="brand">🟢 Use Auntie Tobi brand colours</button><button class="btn ghost" type="button" data-act="c-preset" data-v="classic">↺ Reset all colours (standard look)</button></div>' +
      groups.map(function (g) {
        return '<div class="wbcg"><h4>' + esc(g) + '</h4>' + by[g].map(function (c) {
          var v = S.colors[c[0]];
          return '<div class="wbc">' + colorIn('colors.' + c[0], v || c[3]) + '<span>' + esc(c[2]) + '</span><code data-hex="' + c[0] + '">' + esc(v || c[3]) + '</code>' +
            (v ? '<button class="wbic" type="button" data-act="c-reset" data-k="' + c[0] + '" title="Back to the standard colour">↺</button>' : '<em>standard</em>') + '</div>';
        }).join('') + '</div>';
      }).join(''));
  }
  function blockFields(b, i) {
    var p = 'blocks.' + BPG + '.' + i + '.', f = [];
    if (HAS_N[b.type]) f.push('<label>How many to show</label><input type="number" min="1" max="12" data-f="' + p + 'n" data-num="1" value="' + esc(b.n || '') + '" style="max-width:120px">');
    if (b.type === 'addcta' || b.type === 'text') f.push('<label>Text</label>' + inp(p + 'text', b.text, b.type === 'addcta' ? 'List it free on Auntie Tobi — it shows here, in the app, and in Auntie Tobi’s answers.' : 'A line or two under the heading', 240) +
      '<div class="two"><div><label>Button words</label>' + inp(p + 'btn', b.btn, b.type === 'addcta' ? 'Add your Business' : 'e.g. Get the app', 30) + '</div><div><label>Button link</label>' + inp(p + 'link', b.link, b.type === 'addcta' ? '/add-business' : '/install or https://…', 500) + '</div></div>');
    if (b.type === 'text') f.push('<div class="two"><div class="wbc" style="border:0">' + colorIn(p + 'bg', b.bg || '#102A43') + '<span>Background</span></div><div class="wbc" style="border:0">' + colorIn(p + 'fg', b.fg || '#FFFFFF') + '<span>Text & button</span></div></div>');
    if (b.type === 'picture') f.push((b.pic ? '<img src="' + esc(b.pic) + '" alt="">' : '<p class="err" style="margin:0">No picture yet — it won’t show until you add one.</p>') + '<div>' + upBtn('bl:' + i, b.pic ? '🖼️ Change picture' : '🖼️ Upload a picture') + '</div><label>Link when tapped (optional)</label>' + inp(p + 'link', b.link, '/business-club or https://…', 500));
    if (b.type === 'bizset') f.push('<div class="two"><div><label>Category</label><select data-f="' + p + 'cat"><option value="">Any category</option>' + (D.cats || []).map(function (c) { return '<option value="' + esc(c.slug) + '"' + (b.cat === c.slug ? ' selected' : '') + '>' + esc(c.name) + ' (' + c.n + ')</option>'; }).join('') + '</select></div>' +
      '<div><label>Town</label><select data-f="' + p + 'town"><option value="">All UK</option>' + (D.towns || []).map(function (t) { return '<option value="' + esc(t.slug) + '"' + (b.town === t.slug ? ' selected' : '') + '>' + esc(t.name) + ' (' + t.n + ')</option>'; }).join('') + '</select></div></div>' + (!b.cat && !b.town ? '<p class="err" style="margin:0">Pick a category or a town.</p>' : ''));
    if (BPG === 'list') f.push('<label>Where on the page</label><select data-f="' + p + 'pos"><option value="top"' + (b.pos === 'top' ? ' selected' : '') + '>Above the businesses</option><option value="bottom"' + (b.pos !== 'top' ? ' selected' : '') + '>Below the businesses</option></select>');
    if (b.type === 'wachannel' || b.type === 'sunday') f.push('<p class="muted" style="margin:0;font-size:12.5px">The words come from 🦶 Footer words below (the heading here can be different).</p>');
    if (b.type === 'more') f.push('<p class="muted" style="margin:0;font-size:12.5px">Shows 4 businesses from the same category (and town). Featured businesses’ pages don’t show it.</p>');
    return f.join('');
  }
  function blocksCard() {
    var list = S.blocks[BPG] || [], tabs = [['home', '📂 Directory home'], ['list', '📋 Business lists'], ['biz', '🪪 Business pages']];
    var rows = list.map(function (b, i) {
      var meta = BL_NAMES[b.type] || [b.type, 0], fields = blockFields(b, i), open = OPEN[BPG + b.id];
      return '<div class="wbb' + (b.on ? '' : ' off') + '"><div class="wbbh"><span class="wbn">' + (i + 1) + '</span><div class="nm"><b>' + esc(meta[0]) + '</b><small>' + (b.on ? 'Showing' : 'Hidden') + (BPG === 'list' ? ' · ' + (b.pos === 'top' ? 'above' : 'below') + ' the businesses' : '') + '</small></div>' +
        '<button class="wbic" type="button" data-act="bl-up" data-i="' + i + '" title="Move up"' + (i ? '' : ' disabled') + '>↑</button><button class="wbic" type="button" data-act="bl-down" data-i="' + i + '" title="Move down"' + (i < list.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button class="wbic" type="button" data-act="bl-on" data-i="' + i + '" title="' + (b.on ? 'Hide' : 'Show') + '">' + (b.on ? '👁️' : '🙈') + '</button>' +
        (fields || true ? '<button class="wbic" type="button" data-act="bl-open" data-i="' + i + '" title="Edit">✏️</button>' : '') +
        (meta[1] ? '' : '<button class="wbic" type="button" data-act="bl-del" data-i="' + i + '" title="Remove">✕</button>') + '</div>' +
        (open ? '<div class="wbbf"><label>Heading</label>' + inp('blocks.' + BPG + '.' + i + '.title', b.title, BL_DEF_TITLE[b.type] || '', 90) + fields + '</div>' : '') + '</div>';
    }).join('');
    var addable = Object.keys(BL_NAMES).filter(function (t) { return !BL_NAMES[t][1] && BL_NAMES[t][2].indexOf(BPG) >= 0; });
    return card('🧱 Page blocks', 'The sections of each page, top to bottom. ✏️ changes the heading and words, 👁️ hides a block, ↑ ↓ moves it.',
      '<div class="wbtabs">' + tabs.map(function (t) { return '<button type="button" data-act="bl-tab" data-v="' + t[0] + '"' + (BPG === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>' +
      (BPG === 'home' ? '<p class="sub" style="margin:0 0 8px">Wide blocks (Featured, Categories, banners, boxes) go across the page; the others sit beside the towns-and-adverts sidebar.</p>' : BPG === 'list' ? '<p class="sub" style="margin:0 0 8px">Category, town, All businesses, Featured and search pages.</p>' : '<p class="sub" style="margin:0 0 8px">Under every business’s page.</p>') +
      (rows || '<p class="muted">No blocks.</p>') +
      '<div class="wbadd"><select data-add="bl"><option value="">➕ Add a block…</option>' + addable.map(function (t) { return '<option value="' + t + '">' + esc(BL_NAMES[t][0]) + '</option>'; }).join('') + '</select></div>');
  }
  var PG_SHORT = { home: 'Home', list: 'Business lists', biz: 'Business pages', cats: 'Categories', articles: 'Articles', market: 'Marketplace' };
  function placesBox() {
    var PL = D.places || {}, PN = D.posNames || {};
    return '<h4 style="margin:14px 0 4px">📍 Where adverts show</h4><p class="sub" style="margin:0 0 6px">Tick a page to show adverts there, choose how many at once, and where on the page.</p>' +
      Object.keys(PL).map(function (k) {
        var P = S.adPlaces[k] || {}, pos = PL[k][1] || [];
        return '<div class="wbpl' + (P.on ? '' : ' off') + '"><label class="wbtog" style="margin:0;flex:1;min-width:200px"><input type="checkbox" data-f="adPlaces.' + k + '.on"' + (P.on ? ' checked' : '') + '> ' + esc(PL[k][0]) + '</label>' +
          '<select data-f="adPlaces.' + k + '.n" data-num="1" aria-label="How many at once">' + [1, 2, 3, 4].map(function (n) { return '<option value="' + n + '"' + (+P.n === n ? ' selected' : '') + '>' + n + ' at once</option>'; }).join('') + '</select>' +
          (pos.length ? '<select data-f="adPlaces.' + k + '.pos" aria-label="Where on the page">' + pos.map(function (p) { return '<option value="' + p + '"' + (P.pos === p ? ' selected' : '') + '>' + esc(PN[p] || p) + '</option>'; }).join('') + '</select>' : '') + '</div>';
      }).join('') + '<h4 style="margin:16px 0 6px">Your adverts</h4>';
  }
  function pagesOf(a, i) {
    var all = Object.keys(D.places || {}), pg = a.pages || all;
    return '<div class="wbpgs">Shows on:' + all.map(function (k) {
      var on = pg.indexOf(k) >= 0, off = !(S.adPlaces[k] || {}).on;
      return '<button type="button" data-act="ad-page" data-i="' + i + '" data-p="' + k + '"' + (on ? ' class="on' + (off ? ' na' : '') + '"' : (off ? ' class="na"' : '')) + (off ? ' title="Adverts are switched off on this page (see above)"' : '') + '>' + (on ? '✓ ' : '') + PG_SHORT[k] + '</button>';
    }).join('') + '</div>';
  }
  function adsCard() {
    var rows = S.ads.map(function (a, i) {
      var p = 'ads.' + i + '.', tools = '<button class="wbic" type="button" data-act="ad-up" data-i="' + i + '" title="Move up"' + (i ? '' : ' disabled') + '>↑</button><button class="wbic" type="button" data-act="ad-on" data-i="' + i + '" title="' + (a.on ? 'Pause' : 'Show') + '">' + (a.on ? '⏸' : '▶️') + '</button><button class="wbic" type="button" data-act="ad-del" data-i="' + i + '" title="Remove">✕</button>';
      var link = '<div style="flex-basis:100%;display:flex;gap:8px;align-items:center"><small style="white-space:nowrap;color:var(--muted)">🔗 Link</small>' + inp(p + 'link', a.link, a.kind === 'biz' ? 'Their page on Auntie Tobi (leave blank) — or paste any link' : '/business-club or https://…', 500) + '</div>';
      if (a.kind === 'pic') return '<div class="wbrow' + (a.on ? '' : ' off') + '">' + (a.pic ? '<img src="' + esc(a.pic) + '" alt="">' : '<span class="ph">🖼️</span>') + '<div class="nm">' + inp(p + 'title', a.title, 'Title (shows under the picture)', 80) + '</div>' + upBtn('ad:' + i, '🖼️ Change') + tools + link + pagesOf(a, i) + '</div>';
      if (a.kind === 'text') return '<div class="wbrow' + (a.on ? '' : ' off') + '"><div class="wbtxt" style="background:' + esc(a.bg) + ';color:#fff"><b style="color:' + esc(a.fg) + '">' + esc(a.title) + '</b></div><div class="nm" style="display:grid;gap:6px">' + inp(p + 'title', a.title, 'Heading', 80) + inp(p + 'text', a.text, 'A line of text', 200) + inp(p + 'btn', a.btn, 'Button words', 30) + '</div>' +
        '<div style="display:grid;gap:4px">' + colorIn(p + 'bg', a.bg).replace('>', ' title="Background">') + colorIn(p + 'fg', a.fg).replace('>', ' title="Heading and button">') + '</div>' + tools + link + pagesOf(a, i) + '</div>';
      var b = biz(a.slug);
      return '<div class="wbrow' + (a.on ? '' : ' off') + '">' + pic(b, a.img) + '<div class="nm"><b>' + esc(b ? b.name : a.slug) + '</b><small>' + (b ? '' : '⚠️ not showing on the directory any more · ') + (a.on ? 'Showing' : 'Paused') + '</small></div>' +
        '<select data-f="' + p + 'img" aria-label="Picture"><option value="flyer"' + (a.img === 'flyer' ? ' selected' : '') + '>Flyer</option><option value="photo"' + (a.img === 'photo' ? ' selected' : '') + '>Photo</option></select>' + tools + '<div style="flex-basis:100%;display:flex;gap:8px;align-items:center"><small style="white-space:nowrap;color:var(--muted)">✏️ Subject</small>' + inp(p + 'title', a.title, (b ? b.name : 'Business name') + ' (shows under the picture)', 80) + '</div>' + link + pagesOf(a, i) + '</div>';
    }).join('');
    return card('📣 Adverts', 'Use a Business Club member’s flyer, your own picture, or a text banner — and choose which pages they show on.',
      '<label class="wbtog"><input type="checkbox" data-f="adsOn"' + (S.adsOn ? ' checked' : '') + '> Show adverts on the website</label>' +
      (S.adsOn ? '<label class="wbtog"><input type="checkbox" data-f="rotate"' + (S.rotate ? ' checked' : '') + '> 🔁 Show a different mix of adverts on each visit</label>' +
        '<div class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0 6px"><div><label>Heading above the adverts</label>' + inp('adTitle', S.adTitle, 'e.g. Sponsored · Our partners (blank = none)', 60) + '</div>' +
        '<div><label>Word on each advert’s badge</label>' + inp('adLabel', S.adLabel, 'blank = no badge', 24) + '</div></div>' + placesBox() +
        (S.ads.length ? rows : '<p class="muted">No adverts — the space stays empty.</p>') +
        '<div class="wbadd"><select data-add="ad"><option value="">➕ Add a business’s advert…</option>' + D.businesses.filter(function (b) { return !S.ads.some(function (a) { return a.slug === b.slug; }); }).map(opt).join('') + '</select></div>' +
        '<div class="wbadd" style="margin-top:8px">' + upBtn('ad:new', '🖼️ Add a picture banner') + '<button class="btn ghost" type="button" data-act="ad-text">✍️ Add a text banner</button><button class="btn ghost" type="button" data-act="ad-club">⭐ Add the Business Club banner</button></div>' +
        '<p class="muted" style="font-size:12.5px;margin:8px 0 0">' + (S.rotate ? 'Each visitor sees a random mix of the adverts that are on for that page.' : 'The first adverts in this list that are on for that page show.') + '</p>'
        : '<p class="muted" style="margin:0">Adverts are off — nothing shows in that space.</p>'));
  }
  function pinsCard() {
    var feat = D.businesses.filter(function (b) { return b.featured; });
    var pins = S.pins.map(function (sl, i) {
      var b = biz(sl);
      return '<div class="wbrow"><span class="wbn">' + (i + 1) + '</span>' + pic(b, 'photo') + '<div class="nm"><b>' + esc(b ? b.name : sl) + '</b><small>' + (b && b.featured ? 'Featured' : '⚠️ not Featured any more — it won’t show') + '</small></div>' +
        '<button class="wbic" type="button" data-act="pin-up" data-i="' + i + '" title="Move up"' + (i ? '' : ' disabled') + '>↑</button><button class="wbic" type="button" data-act="pin-del" data-i="' + i + '" title="Unpin">✕</button></div>';
    }).join('');
    return card('📌 Featured businesses — who goes first', 'Pinned businesses lead the Featured block, in this order. The other Featured businesses follow in a fresh mix on every visit.',
      (S.pins.length ? pins : '<p class="muted">Nothing pinned — every visit starts with a random Featured business.</p>') +
      '<div class="wbadd"><select data-add="pin"><option value="">📌 Pin a Featured business…</option>' + feat.filter(function (b) { return S.pins.indexOf(b.slug) < 0; }).map(opt).join('') + '</select></div>');
  }
  function footerCard() {
    var F = (D.defaults && D.defaults.footer) || {}, names = { wa: '💬 WhatsApp channel box', sunday: '📰 Sunday Update box', cards: '🎉 Celebration card box' };
    return card('🦶 Footer words', 'The three boxes at the bottom of every page. Leave blank for the standard words.', Object.keys(names).map(function (k) {
      var f = S.footer[k] || {}, d = F[k] || {};
      return '<h4 style="margin:12px 0 6px">' + names[k] + '</h4><div style="display:grid;gap:6px">' + inp('footer.' + k + '.t', f.t, d.t, 60) + inp('footer.' + k + '.p', f.p, d.p, 160) + inp('footer.' + k + '.b', f.b, d.b, 30) + '</div>';
    }).join(''));
  }

  // 🔎 Directory page words: each category / town page's Google title, intro and questions (automatic unless you write your own)
  var SEO = { list: null, path: '', auto: null, busy: false };
  function seoLoad(path) {
    SEO.busy = true;
    var u = '/.netlify/functions/dir-site?seo=' + encodeURIComponent(path || 'list') + '&t=' + Date.now();
    return fetch(u, { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!path) SEO.list = j.pages || []; else if (j.auto) { SEO.path = j.path; SEO.auto = j.auto; }
    }).catch(function () { X.toast('Couldn’t load the directory pages — try again'); }).then(function () { SEO.busy = false; draw(); });
  }
  function seoCard() {
    var intro = 'Every category and town page gets its own intro, questions and Google title, written automatically from your real listings. Pick a page to read them, or write your own. Pages with fewer than 2 businesses are kept out of Google.';
    if (!SEO.list) { if (!SEO.busy) seoLoad(''); return card('🔎 Directory page words (Google)', intro, '<p class="muted">Loading pages…</p>'); }
    var g = { cat: [], town: [], cattown: [] }, ed = S.seo || {};
    SEO.list.forEach(function (p) { g[p.kind].push('<option value="' + esc(p.path) + '"' + (p.path === SEO.path ? ' selected' : '') + '>' + esc(p.label) + ' · ' + p.n + (ed[p.path] ? ' ✏️' : '') + (p.google ? '' : ' — not in Google') + '</option>'); });
    var body = '<select id="seoPg" style="width:100%"><option value="">Choose a page…</option><optgroup label="🗂️ Categories">' + g.cat.join('') + '</optgroup><optgroup label="📍 Towns">' + g.town.join('') + '</optgroup><optgroup label="🗂️📍 A category in a town">' + g.cattown.join('') + '</optgroup></select>';
    if (SEO.path && SEO.auto) {
      var P = SEO.path, o = ed[P] || {}, A = SEO.auto, base = 'seo.' + P + '.';
      var faq = o.faq && o.faq.length ? o.faq : null, lab = function (t, n) { return '<label style="font-weight:800;font-size:13.5px">' + t + ' <span class="muted" style="font-weight:500">(' + n + ')</span></label>'; };
      body += '<div style="display:grid;gap:8px;margin-top:12px">' +
        lab('Google title', 'blank = automatic') + inp(base + 'title', o.title, A.title, 70) +
        lab('Intro under the heading', 'blank = automatic') + '<textarea data-f="' + esc(base + 'intro') + '" rows="3" maxlength="400" placeholder="' + esc(A.intro) + '">' + esc(o.intro || '') + '</textarea>' +
        lab('Questions people ask', faq ? 'your own' : 'automatic — they update as businesses are added') +
        (faq ? faq.map(function (f, i) {
          return '<div style="border:1px solid #E5E7EB;border-radius:10px;padding:8px;display:grid;gap:6px"><div style="display:flex;gap:6px">' + inp(base + 'faq.' + i + '.q', f.q, 'Question', 140) + '<button class="wbic" type="button" data-seoact="del" data-i="' + i + '" title="Remove">✕</button></div><textarea data-f="' + esc(base + 'faq.' + i + '.a') + '" rows="2" maxlength="600" placeholder="Answer">' + esc(f.a || '') + '</textarea></div>';
        }).join('') + '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" type="button" data-seoact="add">＋ Add a question</button><button class="btn ghost sm" type="button" data-seoact="auto">↺ Back to automatic questions</button></div>'
          : '<ol style="margin:0;padding-left:20px;line-height:1.5">' + A.faq.map(function (f) { return '<li><b>' + esc(f.q) + '</b><br><span class="muted">' + esc(f.a) + '</span></li>'; }).join('') + '</ol><div><button class="btn ghost sm" type="button" data-seoact="own">✏️ Change these questions</button></div>') +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px"><button class="btn ghost sm" type="button" data-seoact="pv">👁️ Preview this page</button>' + (ed[P] ? '<button class="btn ghost sm" type="button" data-seoact="reset">↺ Reset this page to automatic</button>' : '') + '<a class="btn ghost sm" href="' + esc(P) + '" target="_blank" rel="noopener">Open live page ↗</a></div></div>';
    }
    return card('🔎 Directory page words (Google)', intro, body);
  }
  function seoClick(b) {
    var a = b.dataset.seoact, P = SEO.path; if (!a || !P) return;
    S.seo = S.seo || {}; var o = S.seo[P] = S.seo[P] || {};
    if (a === 'own') o.faq = SEO.auto.faq.map(function (f) { return { q: f.q, a: f.a }; });
    else if (a === 'add') { o.faq = o.faq || []; o.faq.push({ q: '', a: '' }); }
    else if (a === 'del') o.faq.splice(+b.dataset.i, 1);
    else if (a === 'auto') delete o.faq;
    else if (a === 'reset') delete S.seo[P];
    else if (a === 'pv') { if (!Object.keys(o).length) delete S.seo[P]; PV.page = 'seo'; PV.last = ''; var sel = $('#wbPg'); if (sel) sel.value = 'seo'; preview(true); return; }
    if (S.seo[P] && !Object.keys(S.seo[P]).length) delete S.seo[P];
    mark(); draw();
  }

  // 🔗 Auntie Tobi's own profiles: footer icons on every website page + Google's "same organisation" list
  function socialCard() {
    var L = D.social || [], ex = { instagram: 'https://www.instagram.com/auntietobi_uk/', facebook: 'https://www.facebook.com/…', tiktok: 'https://www.tiktok.com/@…', linkedin: 'https://www.linkedin.com/company/…', youtube: 'https://www.youtube.com/@…', x: 'https://x.com/…', whatsapp: 'https://whatsapp.com/channel/…' };
    return card('🔗 Social links', 'Auntie Tobi’s own profiles. Each one shows as an icon in the footer of every website page, and tells Google and AI assistants these accounts are all the same Auntie Tobi. Leave blank to use the standard link (Instagram, WhatsApp) or to hide it.',
      '<div style="display:grid;grid-template-columns:150px 1fr;gap:8px 10px;align-items:center">' + L.map(function (x) {
        return '<label style="font-weight:800;font-size:13.5px">' + esc(x[1]) + '</label>' + inp('social.' + x[0], (S.social || {})[x[0]], x[2] || ex[x[0]] || '', 200, ' inputmode="url" autocomplete="off"');
      }).join('') + '</div><p class="muted" style="font-size:12.5px;margin:8px 0 0">Paste the full address from each profile (open it, copy the link from the address bar or Share → Copy link).</p>');
  }

  function draw() {
    if (!$('#wbL')) shell();
    $('#wbL').innerHTML = '<div class="wb">' + bannerCard() + designCard() + colorsCard() + blocksCard() + adsCard() + pinsCard() + seoCard() + socialCard() + footerCard() +
      '<div class="wbsave"><button class="btn primary" id="wbSave"' + (DIRTY ? '' : ' disabled') + '>' + (DIRTY ? '💾 Save changes' : '✓ Saved') + '</button><a class="btn ghost" href="/directory" target="_blank" rel="noopener">🌐 Open the website ↗</a>' +
        '<span class="muted" style="font-size:12.5px">' + (D.settings.updatedAt ? 'Last saved ' + new Date(D.settings.updatedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (D.settings.by ? ' by ' + esc(D.settings.by) : '') : '') + ' · changes show on the website within about 2 minutes</span></div></div>';
    $('#wbSave').onclick = save;
    preview();
  }

  // ── editing: one listener for every field and button ──
  function setP(path, val) { var k = path.split('.'), o = S; for (var i = 0; i < k.length - 1; i++) { if (o[k[i]] == null) o[k[i]] = {}; o = o[k[i]]; } o[k[k.length - 1]] = val; }
  function valOf(el) { if (el.type === 'checkbox') return el.checked; if (el.type === 'color') return el.value.toUpperCase(); if (el.dataset.num) return parseInt(el.value, 10) || ''; return el.value; }
  function onInput(e) {
    var el = e.target;
    if (el.dataset.f && el.type !== 'checkbox' && el.tagName !== 'SELECT') {
      setP(el.dataset.f, valOf(el)); mark();
      var d = D.defaults || {};
      if (el.dataset.f === 'heading') $('#wbPH').textContent = S.heading || d.heading;
      if (el.dataset.f === 'sub') $('#wbPS').textContent = S.sub || d.sub;
      if (el.type === 'color' && el.dataset.f.indexOf('colors.') === 0) { var h = $('[data-hex="' + el.dataset.f.slice(7) + '"]'); if (h) h.textContent = el.value.toUpperCase(); }
    }
  }
  function onChange(e) {
    var el = e.target;
    if (el.id === 'seoPg') { SEO.path = ''; SEO.auto = null; if (el.value) seoLoad(el.value); else draw(); return; }
    if (el.dataset.vid) { var id = el.dataset.vid, at = S.vidOff.indexOf(id); if (el.checked && at >= 0) S.vidOff.splice(at, 1); if (!el.checked && at < 0) S.vidOff.push(id); mark(); draw(); return; }
    if (el.dataset.up) { upload(el); return; }
    if (el.dataset.add) { add(el.dataset.add, el.value); return; }
    if (el.dataset.f && (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'color')) { setP(el.dataset.f, valOf(el)); mark(); draw(); }
  }
  function move(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return; arr.splice(j, 0, arr.splice(i, 1)[0]); }
  function onClick(e) {
    var sb = e.target.closest('[data-seoact]'); if (sb) { seoClick(sb); return; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act, i = +b.dataset.i, L = S.blocks[BPG];
    if (a === 'dz') { S.design = S.design || {}; S.design[b.dataset.k] = b.dataset.v; }
    else if (a === 'c-reset') { delete S.colors[b.dataset.k]; }
    else if (a === 'c-preset') { S.colors = b.dataset.v === 'brand' ? JSON.parse(JSON.stringify(BRAND)) : {}; }
    else if (a === 'bl-tab') { BPG = b.dataset.v; draw(); return; }
    else if (a === 'bl-up') move(L, i, -1); else if (a === 'bl-down') move(L, i, 1);
    else if (a === 'bl-on') L[i].on = !L[i].on;
    else if (a === 'bl-open') { OPEN[BPG + L[i].id] = !OPEN[BPG + L[i].id]; draw(); return; }
    else if (a === 'bl-del') { if (!confirm('Remove this block?')) return; L.splice(i, 1); }
    else if (a === 'ad-page') { var ad = S.ads[i], all = Object.keys(D.places || {}); ad.pages = (ad.pages || all).slice(); var at = ad.pages.indexOf(b.dataset.p); if (at >= 0) ad.pages.splice(at, 1); else ad.pages.push(b.dataset.p); }
    else if (a === 'ad-up') move(S.ads, i, -1); else if (a === 'ad-on') S.ads[i].on = !S.ads[i].on; else if (a === 'ad-del') S.ads.splice(i, 1);
    else if (a === 'ad-text') S.ads.push({ kind: 'text', id: rid(), title: 'Your banner', text: '', btn: 'Find out more', link: '', bg: '#102A43', fg: '#D4AF37', on: true });
    else if (a === 'ad-club') S.ads.unshift(Object.assign({ id: 'club-' + rid() }, CLUB));
    else if (a === 'pin-up') move(S.pins, i, -1); else if (a === 'pin-del') S.pins.splice(i, 1);
    else return;
    mark(); draw();
  }
  function add(what, v) {
    if (!v) return;
    if (what === 'ad') { var b = biz(v); S.ads.push({ kind: 'biz', slug: v, img: b && b.flyer ? 'flyer' : 'photo', link: '', on: true }); }
    if (what === 'pin') S.pins.push(v);
    if (what === 'bl') {
      var nb = { id: rid(), type: v, on: true, title: '' };
      if (v === 'text') { nb.title = 'Get the Auntie Tobi app'; nb.text = 'Businesses, events and answers to your UK questions — all in one free app.'; nb.btn = 'Get the app'; nb.link = '/install'; nb.bg = '#102A43'; nb.fg = '#FFFFFF'; }
      if (BPG === 'list') nb.pos = 'bottom';
      S.blocks[BPG].push(nb); OPEN[BPG + nb.id] = true;
    }
    mark(); draw();
  }
  // 🖼️ pictures: made smaller in the browser (max 1600px), then stored on the server
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var r = new FileReader(); r.onerror = bad;
      r.onload = function () {
        var im = new Image(); im.onerror = function () { bad(new Error('That file isn’t a picture.')); };
        im.onload = function () { var m = 1600, sc = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.86)); };
        im.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }
  async function upload(el) {
    var f = el.files && el.files[0], tag = el.dataset.up; if (!f) return;
    X.toast('Uploading the picture…');
    try {
      var url = (await X.api('web-img', { dataUrl: await shrink(f) })).url, t = tag.split(':');
      if (t[0] === 'ad' && t[1] === 'new') S.ads.push({ kind: 'pic', id: rid(), pic: url, title: '', link: '', on: true });
      else if (t[0] === 'ad') S.ads[+t[1]].pic = url;
      else if (t[0] === 'bl') S.blocks[BPG][+t[1]].pic = url;
      mark(); draw(); X.toast('✅ Picture added — remember to Save');
    } catch (e) { X.toast(e.message || 'The picture couldn’t be uploaded.'); }
  }
  async function save() {
    var b = this; b.disabled = true; b.textContent = 'Saving…';
    try { loaded(await X.api('web-save', { settings: S })); X.toast('✅ Saved — the website updates within about 2 minutes'); draw(); }
    catch (e) { X.toast(e.message); b.disabled = false; b.textContent = '💾 Save changes'; }
  }

  // 👁️ live preview: the real directory page, with the unsaved settings (?pv=) — only inside this window
  function shell() {
    $('#view').innerHTML = '<div class="wbwrap"><div id="wbL"></div><div class="wbpv" id="wbPv"><div class="wbpvb">' +
      '<select id="wbPg" aria-label="Page to preview"><option value="site">🏠 Home page</option><option value="home">📂 Directory home</option><option value="all">📋 All businesses (filters)</option><option value="cat">🗂️ A category page</option><option value="cats">📂 All categories page</option><option value="biz">🪪 A business page</option><option value="seo">🔎 Chosen directory page</option>' +
        '<optgroup label="Other pages (as they are now)"><option value="articles">📰 Articles &amp; news</option><option value="events">📅 Events</option><option value="market">🛍️ Marketplace</option><option value="nolly">🎬 Nollywood movies</option><option value="club">🤝 Business Club</option><option value="cards">🎉 Celebration cards</option></optgroup></select>' +
      '<div class="seg"><button type="button" data-dev="pc" title="Computer">💻</button><button type="button" data-dev="ph" title="Phone">📱</button></div>' +
      '<button class="wbic" type="button" id="wbPr" title="Reload the preview">↻</button><span class="wbpvt" id="wbPt">Live preview</span>' +
      '<button class="wbic wbpvx" type="button" id="wbPx">✕ Close</button></div>' +
      '<div class="wbpvs" id="wbPs"><iframe id="wbPf" title="Website preview"></iframe><span class="wbpvl" id="wbPl">Updating…</span></div></div></div>' +
      '<button class="btn primary wbpvo" type="button" id="wbPo">👁️ Preview</button>';
    var L = $('#wbL'); L.addEventListener('input', onInput); L.addEventListener('change', onChange); L.addEventListener('click', onClick);
    $('#wbPg').onchange = function () { PV.page = this.value; PV.last = ''; preview(true); };
    $$('[data-dev]').forEach(function (b) { b.onclick = function () { PV.dev = b.dataset.dev; fit(); }; });
    $('#wbPr').onclick = function () { PV.last = ''; preview(true); };
    $('#wbPo').onclick = function () { $('#wbPv').classList.add('full'); fit(); };
    $('#wbPx').onclick = function () { $('#wbPv').classList.remove('full'); };
    $('#wbPf').onload = function () { $('#wbPl').classList.remove('on'); try { var w = this.contentWindow; if (PV.y) w.scrollTo(0, PV.y); PV.y = 0; } catch (e) {} };
    if (window.ResizeObserver) new ResizeObserver(fit).observe($('#wbPs')); else window.addEventListener('resize', fit);
  }
  function b64(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function pvUrl() {
    var feat = D.businesses.filter(function (b) { return b.featured; }), slug = S.pins[0] || (feat[0] || D.businesses[0] || {}).slug || '';
    var cat = (D.cats || []).slice().sort(function (a, b) { return b.n - a.n; })[0];
    var OTHER = { site: '/home', articles: '/articles', events: '/events', market: '/marketplace', nolly: '/ytnollywood-movies', club: '/business-club', cards: '/cards' };
    var path = OTHER[PV.page] ? OTHER[PV.page] : PV.page === 'all' ? '/directory/all' : PV.page === 'cat' ? '/directory/' + (cat ? cat.slug : 'caterers') : PV.page === 'cats' ? '/directory/categories' : PV.page === 'biz' && slug ? '/biz/' + encodeURIComponent(slug) : PV.page === 'seo' && SEO.path ? SEO.path : '/directory';
    var o = {}; ['heading', 'sub', 'video', 'vidOff', 'adsOn', 'ads', 'adPlaces', 'adTitle', 'adLabel', 'rotate', 'pins', 'design', 'colors', 'blocks', 'footer', 'social'].forEach(function (k) { o[k] = S[k]; });
    if (PV.page === 'site' && S.home) o.home = S.home;   // 🏠 the real home page (its words and sections are edited in ✏️ Edit a page → 🏠 Home page)
    if (S.seo && S.seo[path]) { o.seo = {}; o.seo[path] = S.seo[path]; }   // only this page's words (the preview address has a size limit)
    return path + '?pv=' + b64(o);
  }
  function preview(now) {
    var f = $('#wbPf'); if (!f) return;
    var t = $('#wbPt'); if (t) { t.textContent = DIRTY ? '👁️ Unsaved changes' : 'Live preview'; t.classList.toggle('ch', DIRTY); }
    clearTimeout(PV.t);
    PV.t = setTimeout(function () {
      var u = pvUrl(); if (u === PV.last) return; PV.last = u;
      try { PV.y = f.contentWindow && f.contentWindow.location.pathname === u.split('?')[0] ? f.contentWindow.scrollY : 0; } catch (e) { PV.y = 0; }
      $('#wbPl').classList.add('on'); f.src = u; fit();
    }, now ? 0 : 450);
  }
  // computer: a 1280px-wide page shrunk to fit; phone: 390px wide in a phone frame
  function fit() {
    var box = $('#wbPs'), f = $('#wbPf'); if (!box || !f) return;
    var W = box.clientWidth, H = box.clientHeight, ph = PV.dev === 'ph';
    $$('[data-dev]').forEach(function (b) { b.classList.toggle('on', b.dataset.dev === PV.dev); });
    box.classList.toggle('ph', ph);
    var w = ph ? 390 : 1280, sc = ph ? Math.min(1, (H - 24) / 760, (W - 24) / w) : Math.min(1, W / w), h = ph ? 760 : H / sc;
    f.style.width = w + 'px'; f.style.height = h + 'px'; f.style.transform = 'scale(' + sc + ')';
    f.style.left = ph ? Math.max(0, (W - w * sc) / 2) + 'px' : '0'; f.style.top = ph ? '12px' : '0';
  }
  function loaded(r) {
    D = r; S = JSON.parse(JSON.stringify(D.settings)); DIRTY = false; BL_NAMES = D.blocks || {};
    S.colors = S.colors || {}; S.footer = S.footer || {}; S.social = S.social || {}; S.seo = S.seo || {}; S.vidOff = S.vidOff || []; S.blocks = S.blocks || { home: [], list: [], biz: [] }; S.design = S.design || {}; S.adPlaces = S.adPlaces || {};
  }
  async function view() {
    css();
    $('#ttl').textContent = '🌐 Website'; $('#topRight').innerHTML = '<a class="btn ghost" href="/directory" target="_blank" rel="noopener">Open ↗</a>';
    $('#view').innerHTML = '<div class="empty">Loading…</div>'; PV.last = '';
    try { loaded(await X.api('web-get', {})); draw(); }
    catch (e) { $('#view').innerHTML = '<p class="err">' + esc(e.message) + '</p>'; }
  }
  window.addEventListener('beforeunload', function (e) { if (DIRTY) { e.preventDefault(); e.returnValue = ''; } });
  window.HQWeb = { init: function (x) { X = x; }, view: view };
})();
