/*
 * Auntie Tobi HQ — 🎥 Video Ad Studio.
 * Brief → AI production pack (strategy, script, storyboard, Dzine prompts, voice & music, CapCut guide, caption)
 * → storyboard pictures → animatic preview (+ MP4) → production pack zip. Saved as projects in HQ.
 * HQ calls HQVad.init({ api, sheet, toast, esc, S }) and HQVad.view() for #vads.
 * Uses HQCar.encode (hq-carousel.js) for the animatic MP4 and JSZip for the pack.
 */
(function () {
  'use strict';
  var X = null;
  var STATUS = { idea: '💡 Idea', scripted: '📝 Scripted', generating: '🤖 Making clips', editing: '✂️ Editing', ready: '✅ Ready', posted: '📲 Posted' };
  var PLATFORMS = { reels: 'Instagram Reels', tiktok: 'TikTok', stories: 'Stories / WhatsApp Status', shorts: 'YouTube Shorts', feed: 'Feed post (4:5)' };
  var GOALS = { bookings: 'Bookings', orders: 'Orders', enquiries: 'Enquiries / DMs', visits: 'Visits', follows: 'Follows', downloads: 'App installs', awareness: 'Awareness' };
  var TONES = { warm: '🤗 Warm', funny: '😂 Funny', premium: '✨ Premium', urgent: '⏰ Urgent', inspiring: '🌟 Inspiring', friendly: '😊 Friendly' };
  var LANGS = { english: 'British English', pidgin: 'English + a touch of Pidgin', yoruba: 'English + Yoruba phrases', igbo: 'English + Igbo phrases' };
  var MODELS = ['Kling', 'Veo 3.1', 'Hailuo', 'Sora 2', 'Wan', 'Seedance'];
  var GENRES = { family: '👨‍👩‍👧 Nigerian family comedy', romcom: '💘 Romantic comedy', drama: '😢 Emotional drama', suspense: '😰 Suspense', mystery: '🕵🏾 Mystery', action: '💥 Action', everyday: '🇬🇧 Everyday UK-Naija life' };
  var DLENS = { 30: '30s', 45: '45s', 60: '60s', 90: '90s (beta)', 120: '2 min (beta)' };
  var BEATS = { hook: '🪝 Hook', setup: '🏠 Setup', conflict: '⚡ Conflict', twist: '🌀 Twist', resolution: '🤝 Resolution', reveal: '✨ Brand reveal' };
  var DTABS = [['story', '🎭 Story'], ['screenplay', '📝 Screenplay'], ['board', '🖼️ Storyboard'], ['dzine', '🤖 Prompts'], ['voice', '🎙️ Voice & music'], ['post', '📣 Post'], ['check', '✅ Checklist'], ['make', '🎬 Make the film (fal.ai)']];
  var filter = 'all';
  function isDrama(p) { return p && p.brief && p.brief.mode === 'drama'; }
  var TABS = [['strategy', '🎯 Strategy'], ['script', '📝 Script'], ['board', '🎬 Storyboard'], ['dzine', '🤖 Dzine prompts'], ['voice', '🎙️ Voice & music'], ['edit', '✂️ Edit guide'], ['post', '📣 Post'], ['check', '✅ Checklist'], ['make', '🎬 Make the video']];

  function init(ctx) { X = ctx; }
  function list() { return X.S.vads || (X.S.vads = []); }
  function $(q, r) { return (r || document).querySelector(q); }
  function $$(q, r) { return Array.prototype.slice.call((r || document).querySelectorAll(q)); }
  function esc(s) { return X.esc(s); }
  function fmt(iso) { try { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  function frameSrc(id) { return id ? '/.netlify/functions/studio-hq?subimg=' + encodeURIComponent(id) : ''; }
  function aspect(p) { return p.brief && p.brief.size ? p.brief.size : (p.brief && p.brief.platform === 'feed' ? '4:5' : '9:16'); }
  var SIZES = { '9:16': '📱 9:16 Reels/TikTok', '4:5': '🖼️ 4:5 Feed', '1:1': '⬜ 1:1 Square', '16:9': '🖥️ 16:9 YouTube' };
  function totalSecs(p) { return (p.plan.scenes || []).reduce(function (n, s) { return n + (Number(s.seconds) || 0); }, 0); }
  function copy(txt) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { X.toast('Copied ✅'); }, function () { X.toast('Couldn’t copy — select the text and copy it'); }); }
  function shrink(src) {
    return new Promise(function (ok, bad) {
      var im = new Image(), url = typeof src === 'string' ? src : URL.createObjectURL(src);
      im.onload = function () {
        var k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        var q = 0.86, out = c.toDataURL('image/jpeg', q); while (out.length > 1500000 && q > 0.4) { q -= 0.15; out = c.toDataURL('image/jpeg', q); }
        ok(out);
      };
      im.onerror = function () { bad(new Error('Couldn’t open that image — try another.')); };
      im.src = url;
    });
  }
  function shrinkPng(file) {
    return new Promise(function (ok, bad) {
      var im = new Image(), url = URL.createObjectURL(file);
      im.onload = function () { var k = Math.min(1, 600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/png')); };
      im.onerror = function () { bad(new Error('Couldn’t open that image.')); }; im.src = url;
    });
  }
  // a few evenly spaced small frames from a local video file (nothing is uploaded except these stills)
  function videoFrames(file, n) {
    return new Promise(function (ok, bad) {
      var v = document.createElement('video'), url = URL.createObjectURL(file), out = [], k = 0;
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onerror = function () { URL.revokeObjectURL(url); bad(new Error('Couldn’t open that video — try an MP4.')); };
      v.onloadedmetadata = function () {
        var d = v.duration || 1, c = document.createElement('canvas'), w = 360, h = Math.round(360 * (v.videoHeight || 640) / (v.videoWidth || 360)); c.width = w; c.height = h;
        function next() { if (k >= n) { URL.revokeObjectURL(url); return ok({ frames: out, seconds: d }); } v.currentTime = Math.min(d - 0.1, (k + 0.5) * d / n); }
        v.onseeked = function () { c.getContext('2d').drawImage(v, 0, 0, w, h); out.push(c.toDataURL('image/jpeg', 0.7)); k++; next(); };
        next();
      };
      v.src = url;
    });
  }
  function opts(map, cur) { return Object.keys(map).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(map[k]) + '</option>'; }).join(''); }
  function chips(id, map, cur) { return '<div class="chipbar" id="' + id + '">' + Object.keys(map).map(function (k) { return '<button type="button" class="chip" data-v="' + k + '" aria-pressed="' + (String(k) === String(cur)) + '">' + esc(map[k]) + '</button>'; }).join('') + '</div>'; }
  function chipWire(root, id) { $$('#' + id + ' [data-v]', root).forEach(function (b) { b.onclick = function () { $$('#' + id + ' [data-v]', root).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }; }); }
  function chipVal(root, id) { var b = $('#' + id + ' [aria-pressed=true]', root); return b ? b.dataset.v : ''; }

  // ════════ list ════════
  function view() {
    $('#ttl').textContent = 'Video Ad Studio';
    $('#topRight').innerHTML = '<span class="row" style="gap:8px"><button class="btn ghost" id="mdNew">🎭 New mini-drama</button><button class="btn primary" id="vaNew">＋ New video ad</button></span>';
    if (!X.S._full_vads) { document.getElementById('view').innerHTML = '<div class="wrap"><p class="muted" style="padding:20px 0">Loading your video ads…</p></div>'; (X.S._ld_vads = X.S._ld_vads || X.api('va-list')).then(function (r) { X.S.vads = r.items || []; X.S._full_vads = 1; view(); }).catch(function (e) { X.S._ld_vads = null; document.getElementById('view').innerHTML = '<div class="wrap"><p style="color:#B42318;font-weight:700">' + X.esc(e.message) + '</p></div>'; }); return; }   // ⚡ loaded when you open it
    var all = list(), items = all.filter(function (p) { return filter === 'all' || (filter === 'drama') === isDrama(p); });
    $('#view').innerHTML = '<div class="wrap">' +
      '<div class="note" style="margin-bottom:12px">Plan scroll-stopping video adverts for businesses (or for Auntie Tobi) — or a <b>🎭 mini-drama</b>: an original short film where the product is part of the story. AI writes the story, screenplay, storyboard and prompts, then makes the whole video.</div>' +
      (all.some(isDrama) ? '<div class="chipbar" id="vaFilter" style="margin-bottom:10px">' + [['all', 'All'], ['ad', '🎥 Ads'], ['drama', '🎭 Mini-dramas']].map(function (f) { return '<button class="chip" data-f="' + f[0] + '" aria-pressed="' + (filter === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' : '') +
      (items.length ? '<div class="cargrid">' + items.map(function (p) {
        var f = p.frames && (p.frames['0'] || p.frames[Object.keys(p.frames)[0]]);
        return '<div class="card carcard" data-vopen="' + p.id + '">' + (f ? '<img class="carthumb" style="object-fit:cover" src="' + frameSrc(f) + '" alt="">' : '<div class="carthumb" style="display:flex;align-items:center;justify-content:center;font-size:34px;background:#0F1E36">🎥</div>') +
          '<div style="flex:1;min-width:0"><div style="font-weight:800;font-size:15.5px;line-height:1.3">' + (isDrama(p) ? '🎭 ' : '') + esc(p.plan.title || 'Untitled ad') + '</div>' +
          '<div class="muted" style="font-size:13px;margin-top:4px">' + esc(p.brief.forWho === 'auntietobi' ? 'Auntie Tobi' : (p.brief.business || 'Business')) + ' · ' + p.brief.length + 's · ' + esc(isDrama(p) ? (GENRES[p.brief.genre] || 'Mini-drama').replace(/^\S+\s/, '') : (PLATFORMS[p.brief.platform] || '')) + '</div>' +
          '<div style="font-size:13px;margin-top:6px"><b>' + esc(STATUS[p.status] || '') + '</b> <span class="muted">· edited ' + esc(fmt(p.updatedAt)) + '</span></div>' +
          '<div class="apact" style="margin-top:10px"><button class="btn primary sm" data-vopen="' + p.id + '">✏️ Open</button><button class="btn ghost sm" data-vdel="' + p.id + '">🗑 Delete</button></div></div></div>';
      }).join('') + '</div>' : '<div class="card"><p class="muted">Nothing here yet. Tap <b>＋ New video ad</b> or <b>🎭 New mini-drama</b> to start.</p></div>') + '</div>';
    $('#vaNew').onclick = function () { briefSheet(); };
    $('#mdNew').onclick = function () { briefSheet(null, 'drama'); };
    $$('#vaFilter [data-f]').forEach(function (b) { b.onclick = function () { filter = b.dataset.f; view(); }; });
    $$('[data-vopen]').forEach(function (b) { b.onclick = function (e) { if (e.target.closest('[data-vdel]')) return; var p = list().filter(function (x) { return x.id === b.dataset.vopen; })[0]; if (p) editor(JSON.parse(JSON.stringify(p))); }; });
    $$('[data-vdel]').forEach(function (b) {
      b.onclick = async function (e) {
        e.stopPropagation(); if (!confirm('Delete this video ad project?')) return;
        try { await X.api('va-delete', { id: b.dataset.vdel }); X.S.vads = list().filter(function (x) { return x.id !== b.dataset.vdel; }); X.toast('Deleted'); view(); } catch (x) { X.toast(x.message); }
      };
    });
  }

  // ════════ brief ════════
  function briefSheet(prev, mode) {
    var D = mode === 'drama' || (prev && prev.mode === 'drama');
    var b = Object.assign({ forWho: 'business', goal: 'enquiries', length: D ? 60 : 30, platform: 'reels', tone: 'warm', lang: 'english', genre: 'family', humour: 60, brandPush: 25 }, prev || {});
    var s = X.sheet((D ? '<h2>🎭 New mini-drama</h2><p class="muted" style="margin:4px 0 10px">An original short film (9:16) where the business’s product is part of the story — not an advert. Tell AI about the business, pick a genre, then choose one of 3 story pitches.</p>'
        : '<h2>🎥 New video ad</h2><p class="muted" style="margin:4px 0 10px">Tell AI about the business and what the ad should do. It plans everything for Dzine.</p>') +
      '<div class="lbl">Who is the ad for?</div>' + chips('vbFor', { business: '🏪 A business', auntietobi: '💚 Auntie Tobi' }, b.forWho) +
      '<div id="vbBiz"><label for="vbQ" style="margin-top:10px">Find a business in the Auntie Tobi directory <span class="muted" style="font-weight:400">(optional)</span></label><input id="vbQ" placeholder="Type a name, e.g. cakes Manchester" autocomplete="off"><div id="vbRes"></div>' +
      '<div class="f2"><div><label for="vbName">Business name</label><input id="vbName" value="' + esc(b.business || '') + '"></div><div><label for="vbLoc">Location</label><input id="vbLoc" value="' + esc(b.location || '') + '" placeholder="City / area"></div></div>' +
      '<label for="vbAbout">What they do</label><textarea id="vbAbout" rows="3" placeholder="What they sell or offer, what makes them special">' + esc(b.about || '') + '</textarea></div>' +
      '<label for="vbOffer">' + (D ? 'Product or service to feature' : 'What should the ad push?') + ' <span class="muted" style="font-weight:400">(' + (D ? 'what it is, what makes it special — only real facts' : 'offer, product, event, price — only real facts') + ')</span></label><textarea id="vbOffer" rows="2">' + esc(b.offer || '') + '</textarea>' +
      '<div class="f2"><div><label for="vbAud">Who is it for?</label><input id="vbAud" value="' + esc(b.audience || '') + '" placeholder="e.g. Nigerian brides in the North West"></div><div><label for="vbContact">How to book / contact</label><input id="vbContact" value="' + esc(b.contact || '') + '" placeholder="WhatsApp, DM, website…"></div></div>' +
      '<label for="vbLink">Website / Instagram link <span class="muted" style="font-weight:400">(optional)</span></label><input id="vbLink" value="' + esc(b.link || '') + '" placeholder="https://"><label class="chk" style="margin-top:6px"><input type="checkbox" id="vbRead" checked> Let AI read this page for extra details</label>' +
      (D ? '<div class="lbl">Genre</div>' + chips('vbGenre', GENRES, b.genre) +
          '<div class="lbl">Length</div>' + chips('vbLen', DLENS, b.length) + '<p class="muted" style="font-size:12.5px;margin:4px 0 0">30–60 seconds is the most reliable. Always 9:16 vertical.</p>' +
          '<div class="f2" style="margin-top:8px"><div><label for="vbHum">Tense ↔ Funny</label><input type="range" id="vbHum" min="0" max="100" value="' + b.humour + '"></div><div><label for="vbBrand">Brand presence: soft ↔ strong</label><input type="range" id="vbBrand" min="0" max="100" value="' + b.brandPush + '"></div></div>'
        : '<div class="f2" style="margin-top:6px"><div><label for="vbGoal">Goal</label><select id="vbGoal">' + opts(GOALS, b.goal) + '</select></div><div><label for="vbPlat">Platform</label><select id="vbPlat">' + opts(PLATFORMS, b.platform) + '</select></div></div>' +
          '<div class="lbl">Length</div>' + chips('vbLen', { 15: '15 seconds', 30: '30 seconds', 60: '60 seconds' }, b.length) +
          '<div class="lbl">Tone</div>' + chips('vbTone', TONES, b.tone)) +
      '<label for="vbLang" style="margin-top:8px">Language</label><select id="vbLang">' + opts(LANGS, b.lang) + '</select>' +
      (D ? '' : '<div class="lbl">Video size</div>' + chips('vbSize', SIZES, b.size || '9:16')) +
      '<label for="vbCast" style="margin-top:8px">Characters <span class="muted" style="font-weight:400">(optional — e.g. “Nigerian woman in her 30s and her husband”)</span></label><input id="vbCast" value="' + esc(b.castNotes || '') + '">' +
      '<div class="lbl">📦 Product photos <span class="muted" style="font-weight:400;text-transform:none;letter-spacing:0">(optional, up to 4 — keeps the real product looking right)</span></div><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><span id="vbProdList" class="row" style="gap:6px"></span><label class="btn ghost sm" style="margin:0">＋ Add photos<input type="file" accept="image/*" multiple id="vbProd" hidden></label></div>' +
      '<input id="vbProdNote" style="margin-top:6px" placeholder="What is the product? e.g. MGC ceramic cookware set, cream and gold" value="' + esc(b.productNote || '') + '">' +
      '<div class="lbl">🏷️ Logo <span class="muted" style="font-weight:400;text-transform:none;letter-spacing:0">(optional — shown in the corner and on the end card)</span></div><div class="row" style="gap:8px;align-items:center"><span id="vbLogoBox"></span><label class="btn ghost sm" style="margin:0">＋ Add logo<input type="file" accept="image/*" id="vbLogo" hidden></label></div>' +
      '<div class="lbl">🎞️ Reference video <span class="muted" style="font-weight:400;text-transform:none;letter-spacing:0">(optional — AI learns its ' + (D ? 'storytelling, pacing, character interaction, camera angles and editing' : 'style') + ', never copies it)</span></div><label class="btn ghost sm" style="margin:0">＋ Upload a video you like<input type="file" accept="video/*" id="vbRef" hidden></label><div id="vbRefMsg" class="muted" style="font-size:13px;margin-top:4px"></div><textarea id="vbRefStyle" rows="4" class="' + (b.refStyle ? '' : 'hidden') + '" style="margin-top:6px">' + esc(b.refStyle || '') + '</textarea>' +
      '<label for="vbNotes">Anything else? <span class="muted" style="font-weight:400">(ideas, must-say lines, things to avoid)</span></label><textarea id="vbNotes" rows="3">' + esc(b.notes || '') + '</textarea>' +
      '<div id="vbScriptBox" class="card' + (b.script ? '' : ' hidden') + '" style="margin-top:12px"><b>📋 Your own script</b><p class="muted" style="font-size:13px;margin:4px 0 8px">Paste a finished script or story from ChatGPT, a writer or your notes — any format (screenplay, “Name: line” dialogue, a scene list or paragraphs). AI keeps your story and words and turns it into ' + (D ? 'characters, scenes, a storyboard and the film' : 'scenes, a storyboard and the video') + '. The business details above are still used.</p>' +
        '<textarea id="vbScript" rows="12" placeholder="' + (D ? 'MUMMY’S SECRET POT\n\nINT. KITCHEN – NIGHT\nTolu tastes the jollof and freezes.\nTOLU: Wait. WAIT. Who made this?\n…' : 'Hook: Still no wedding cake?\nVO: Planning your wedding and still no cake?\nOn screen: Still no cake? 😩\n…') + '">' + esc(b.script || '') + '</textarea><div class="muted" id="vbScriptN" style="font-size:12.5px;margin-top:4px"></div>' +
        '<button class="btn primary" id="vbFromScript" style="width:100%;margin-top:8px">🎬 Turn my script into ' + (D ? 'a film' : 'a video ad') + '</button></div>' +
      '<div id="vbIdeas"></div>' +
      '<div class="err hidden" id="vbErr"></div><div id="vbProg" class="hidden" style="margin-top:10px"></div>' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn ghost" id="vbX">Cancel</button><button class="btn ghost" id="vbScriptBtn">📋 Use my own script</button><button class="btn ghost' + (D ? ' hidden' : '') + '" id="vbSkip">Skip ideas — plan now</button><button class="btn primary" id="vbGo">💡 Get 3 story ' + (D ? 'pitches' : 'ideas') + '</button></div>');
    ['vbFor', 'vbLen', 'vbTone', 'vbSize', 'vbGenre'].forEach(function (id) { if ($('#' + id, s)) chipWire(s, id); });
    var products = (b.products || []).slice(), logo = b.logo || '';
    function paintAssets() {
      $('#vbProdList', s).innerHTML = products.map(function (id, k) { return '<span class="vasset"><img src="' + frameSrc(id) + '" alt=""><button type="button" data-rmp="' + k + '">✖</button></span>'; }).join('');
      $$('[data-rmp]', s).forEach(function (bt) { bt.onclick = function () { products.splice(+bt.dataset.rmp, 1); paintAssets(); }; });
      $('#vbLogoBox', s).innerHTML = logo ? '<span class="vasset"><img src="' + frameSrc(logo) + '" alt="Logo" style="object-fit:contain;background:#fff"><button type="button" id="vbLogoX">✖</button></span>' : '';
      if ($('#vbLogoX', s)) $('#vbLogoX', s).onclick = function () { logo = ''; paintAssets(); };
    }
    paintAssets();
    $('#vbProd', s).onchange = async function () {
      var files = Array.prototype.slice.call(this.files || []).slice(0, 4 - products.length);
      for (var k = 0; k < files.length; k++) { try { products.push((await X.api('app-img', { image: await shrink(files[k]) })).imgId); paintAssets(); } catch (x) { X.toast(x.message); } }
      this.value = '';
    };
    $('#vbLogo', s).onchange = async function () { var f = this.files && this.files[0]; if (!f) return; try { logo = (await X.api('app-img', { image: await shrinkPng(f) })).imgId; paintAssets(); } catch (x) { X.toast(x.message); } this.value = ''; };
    $('#vbRef', s).onchange = async function () {
      var f = this.files && this.files[0]; if (!f) return; var msg = $('#vbRefMsg', s);
      msg.textContent = '⏳ Watching the video…';
      try {
        var fr = await videoFrames(f, 8); msg.textContent = '⏳ Learning its style…';
        var r = await X.api('va-refvideo', { frames: fr.frames, seconds: fr.seconds });
        $('#vbRefStyle', s).value = r.style; $('#vbRefStyle', s).classList.remove('hidden'); msg.textContent = '✅ Style learned (' + Math.round(fr.seconds) + 's video) — edit it if you like. The video itself isn’t saved.';
      } catch (x) { msg.textContent = '⚠️ ' + x.message; }
      this.value = '';
    };
    function paintFor() { $('#vbBiz', s).classList.toggle('hidden', chipVal(s, 'vbFor') === 'auntietobi'); }
    $$('#vbFor [data-v]', s).forEach(function (x) { x.addEventListener('click', paintFor); }); paintFor();
    var slug = b.bizSlug || '', qT = 0;
    $('#vbQ', s).oninput = function () {
      clearTimeout(qT); var q = this.value.trim(); if (q.length < 2) { $('#vbRes', s).innerHTML = ''; return; }
      qT = setTimeout(async function () {
        try {
          var r = await X.api('va-biz', { q: q });
          $('#vbRes', s).innerHTML = (r.results || []).length ? '<div class="vres">' + r.results.map(function (x) { return '<button type="button" class="btn ghost sm" data-slug="' + esc(x.slug) + '">' + esc(x.name) + ' <span class="muted">· ' + esc(x.cat || '') + (x.loc ? ', ' + esc(x.loc) : '') + '</span></button>'; }).join('') + '</div>' : '<p class="muted" style="font-size:13px">No match — just fill in the details below.</p>';
          $$('[data-slug]', s).forEach(function (bt) {
            bt.onclick = async function () {
              try {
                var g = await X.api('va-biz-get', { slug: bt.dataset.slug }), z = g.biz; if (!z) return;
                slug = z.slug; $('#vbName', s).value = z.name || ''; $('#vbLoc', s).value = z.loc || ''; $('#vbAbout', s).value = [z.cat, z.desc].filter(Boolean).join(' — ');
                $('#vbContact', s).value = [z.wa ? 'WhatsApp +' + z.wa : '', z.ig ? 'Instagram @' + String(z.ig).replace(/^@/, '') : ''].filter(Boolean).join(' · ');
                if (z.website) $('#vbLink', s).value = z.website;
                $('#vbRes', s).innerHTML = '<p class="muted" style="font-size:13px">✅ Filled in from their Auntie Tobi listing — check and add the offer.</p>'; $('#vbQ', s).value = '';
              } catch (x) { X.toast(x.message); }
            };
          });
        } catch (x) { /* ignore */ }
      }, 300);
    };
    $('#vbX', s).onclick = function () { s.remove(); };
    function countScript() { var t = $('#vbScript', s).value.trim(), w = t ? t.split(/\s+/).length : 0; $('#vbScriptN', s).textContent = w ? w + ' words · ' + t.length + ' / 12000 characters' : ''; }
    $('#vbScript', s).oninput = countScript; countScript();
    $('#vbScriptBtn', s).onclick = function () { var bx = $('#vbScriptBox', s); bx.classList.remove('hidden'); bx.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(function () { $('#vbScript', s).focus(); }, 300); };
    $('#vbGo', s).onclick = async function () {
      var btn = this, err = $('#vbErr', s); err.classList.add('hidden');
      var fromScript = btn.id === 'vbFromScript';
      var brief = {
        forWho: chipVal(s, 'vbFor'), bizSlug: slug, business: $('#vbName', s).value.trim(), location: $('#vbLoc', s).value.trim(), about: $('#vbAbout', s).value.trim(),
        offer: $('#vbOffer', s).value.trim(), audience: $('#vbAud', s).value.trim(), contact: $('#vbContact', s).value.trim(), link: $('#vbLink', s).value.trim(),
        goal: D ? 'awareness' : $('#vbGoal', s).value, platform: D ? 'reels' : $('#vbPlat', s).value, length: +chipVal(s, 'vbLen'), tone: D ? 'funny' : chipVal(s, 'vbTone'), lang: $('#vbLang', s).value, notes: $('#vbNotes', s).value.trim(),
        size: D ? '9:16' : chipVal(s, 'vbSize'), mode: D ? 'drama' : 'ad', genre: D ? chipVal(s, 'vbGenre') : '', humour: D ? +$('#vbHum', s).value : 60, brandPush: D ? +$('#vbBrand', s).value : 25, castNotes: $('#vbCast', s).value.trim(), products: products, productNote: $('#vbProdNote', s).value.trim(), logo: logo, refStyle: $('#vbRefStyle', s).value.trim(),
      };
      if (brief.link && !/^https?:\/\//i.test(brief.link)) brief.link = 'https://' + brief.link;
      brief.script = fromScript ? $('#vbScript', s).value.trim().slice(0, 12000) : '';
      if (fromScript && brief.script.length < 40) { err.textContent = 'Paste your script first (a few lines at least).'; err.classList.remove('hidden'); return; }
      if (brief.forWho === 'business' && !brief.business && brief.about.length < 10) { err.textContent = 'Pick a business or describe it first.'; err.classList.remove('hidden'); return; }
      var skip = btn.id === 'vbSkip';
      async function plan(withConcept) {
        $$('#vbGo,#vbSkip,#vbFromScript,[data-concept]', s).forEach(function (x) { x.disabled = true; });
        brief.concept = withConcept || null;
        try { var proj = D ? await runDrama(brief, '', $('#vbProg', s), $('#vbRead', s).checked) : await runPlan(brief, '', $('#vbProg', s), $('#vbRead', s).checked); s.remove(); editor(proj, true); }
        catch (x) { err.textContent = x.message; err.classList.remove('hidden'); $$('#vbGo,#vbSkip,#vbFromScript,[data-concept]', s).forEach(function (y) { y.disabled = false; }); $('#vbProg', s).classList.add('hidden'); }
      }
      if (skip || fromScript) return plan(null);
      btn.disabled = true; btn.textContent = D ? '✍️ Writing 3 story pitches…' : '💡 Thinking of ideas…';
      try {
        var r = await X.api(D ? 'md-concepts' : 'va-concepts', { brief: brief });
        $('#vbIdeas', s).innerHTML = '<div class="lbl">Pick a story</div>' + r.concepts.map(function (c, k) {
          return '<div class="card vconcept"><div style="font-weight:800">' + esc(c.title) + ' <span class="vtag">' + esc(c.genre) + '</span></div><p style="margin:6px 0">' + esc(c.logline) + '</p>' +
            (c.beats.length ? '<ol class="vlist" style="font-size:13.5px">' + c.beats.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : '') +
            '<div class="muted" style="font-size:13px">👥 ' + esc(c.characters) + (c.productMoment ? '<br>📦 ' + esc(c.productMoment) : '') + '<br>💡 ' + esc(c.why) + '</div><button class="btn primary sm" data-concept="' + k + '" style="margin-top:8px">' + (D ? '🎬 Write this film' : '🎬 Use this story') + '</button></div>';
        }).join('');
        $$('[data-concept]', s).forEach(function (bt) { bt.onclick = function () { plan(r.concepts[+bt.dataset.concept]); }; });
        $('#vbIdeas', s).scrollIntoView({ behavior: 'smooth', block: 'start' });
        btn.disabled = false; btn.textContent = D ? '🔄 3 new pitches' : '🔄 3 new ideas';
      } catch (x) { err.textContent = x.message; err.classList.remove('hidden'); btn.disabled = false; btn.textContent = D ? '💡 Get 3 story pitches' : '💡 Get 3 story ideas'; }
    };
    $('#vbSkip', s).onclick = $('#vbGo', s).onclick;
    $('#vbFromScript', s).onclick = $('#vbGo', s).onclick;
  }
  // runs the 3 AI steps with a progress list; returns an unsaved project
  async function runPlan(brief, extra, progEl, readLink, keep) {
    var steps = ['📖 Writing the story, hooks and scenes…', '🤖 Writing the Dzine prompts…', '🎙️ Voiceover, music, editing guide and caption…'];
    function show(k, note) { progEl.classList.remove('hidden'); progEl.innerHTML = steps.map(function (t, i) { return '<div style="font-size:14px;margin:3px 0;' + (i > k ? 'opacity:.45' : '') + '">' + (i < k ? '✅ ' : i === k ? '⏳ ' : '◻️ ') + esc(t) + (i === k && note ? ' <span class="muted">' + esc(note) + '</span>' : '') + '</div>'; }).join(''); }
    show(0);
    var r1 = await X.api('va-plan', { brief: brief, extra: extra, readLink: !!readLink });
    var plan = r1.plan, b = r1.brief, n = plan.scenes.length;
    for (var from = 0; from < n; from += 4) {
      show(1, 'scenes ' + (from + 1) + '–' + Math.min(n, from + 4) + ' of ' + n);
      var r2 = await X.api('va-prompts', { brief: b, plan: plan, from: from, to: from + 4 });
      (r2.scenes || []).forEach(function (g) { var sc = plan.scenes.filter(function (x) { return x.n === g.n; })[0]; if (sc) { sc.imagePrompt = g.imagePrompt; sc.videoPrompt = g.videoPrompt; sc.model = g.model; sc.clipSeconds = g.clipSeconds; } });
    }
    show(2);
    var r3 = await X.api('va-finish', { brief: b, plan: plan });
    Object.assign(plan, r3);
    var proj = Object.assign({ status: 'scripted', frames: {}, done: [] }, keep || {}, { brief: b, plan: plan });
    if (keep) { proj.frames = {}; var om = keep.make || {}; proj.make = { tier: om.tier, voice: om.voice, music: om.music, musicPrompt: '', musicVol: om.musicVol, charImg: '', captions: om.captions, endCard: om.endCard, clips: {}, vo: {} }; } // scenes changed, old pictures and clips no longer match
    return proj;
  }

  // 🎭 mini-drama: outline → screenplay (3 scenes at a time) → story check (+ fixes) → prompts → caption & music
  async function runDrama(brief, extra, progEl, readLink, keep) {
    var imp = !!(brief.script && brief.script.trim());
    var steps = imp ? ['📖 Reading your script and characters…', '🎬 Breaking it into scenes (your words kept)…', '🔍 Checking timing and story (suggestions only)…', '🖼️ Writing picture and motion prompts…', '📣 Music and caption…']
      : ['📖 Outlining the story and characters…', '📝 Writing the screenplay…', '🔍 Checking the story…', '🖼️ Writing picture and motion prompts…', '📣 Music and caption…'];
    function show(k, note) { progEl.classList.remove('hidden'); progEl.innerHTML = steps.map(function (t, i) { return '<div style="font-size:14px;margin:3px 0;' + (i > k ? 'opacity:.45' : '') + '">' + (i < k ? '✅ ' : i === k ? '⏳ ' : '◻️ ') + esc(t) + (i === k && note ? ' <span class="muted">' + esc(note) + '</span>' : '') + '</div>'; }).join(''); }
    var b0 = Object.assign({}, brief); if (extra) b0.notes = (b0.notes ? b0.notes + '\n' : '') + 'DIRECTION FOR THIS VERSION: ' + extra;
    show(0);
    var r1 = await X.api(imp ? 'md-import' : 'md-outline', { brief: b0 }), plan = r1.plan, b = r1.brief, n = plan.scenes.length;
    for (var from = 0; from < n && !r1.complete; from += 3) {
      show(1, 'scenes ' + (from + 1) + '–' + Math.min(n, from + 3) + ' of ' + n);
      var r2 = await X.api(imp ? 'md-import-scenes' : 'md-scenes', { brief: b, plan: plan, from: from, to: from + 3 });
      mergeInto(plan, r2.scenes);
    }
    show(2); plan.storyCheck = (await X.api('md-check', { brief: b, plan: plan })).storyCheck;
    var flagged = uniq((plan.storyCheck.issues || []).map(function (x) { return x.n; }).filter(function (v) { return v > 0; }));
    if (flagged.length && !imp) {
      for (var k = 0; k < flagged.length && k < 6; k += 3) { show(2, 'fixing scenes ' + flagged.slice(k, k + 3).join(', ')); mergeInto(plan, (await X.api('md-fix', { brief: b, plan: plan, nums: flagged.slice(k, k + 3) })).scenes); }
      show(2, 'checking again'); plan.storyCheck = (await X.api('md-check', { brief: b, plan: plan })).storyCheck;
    }
    for (var f2 = 0; f2 < n; f2 += 3) {
      show(3, 'scenes ' + (f2 + 1) + '–' + Math.min(n, f2 + 3) + ' of ' + n);
      var r3 = await X.api('va-prompts', { brief: b, plan: plan, from: f2, to: f2 + 3 });
      (r3.scenes || []).forEach(function (g) { var sc = plan.scenes.filter(function (x) { return x.n === g.n; })[0]; if (sc) { sc.imagePrompt = g.imagePrompt; sc.videoPrompt = g.videoPrompt; sc.model = g.model; sc.clipSeconds = g.clipSeconds; } });
    }
    show(4);
    var r4 = await X.api('va-finish', { brief: b, plan: plan }), keepMusic = plan.music;
    Object.assign(plan, r4); plan.music = Object.assign({}, r4.music || {}, keepMusic && keepMusic.mood ? { mood: keepMusic.mood, bpm: keepMusic.bpm || (r4.music || {}).bpm } : {});
    plan.post.endCard = plan.reveal && plan.reveal.tagline || plan.post.endCard;
    var proj = Object.assign({ status: 'scripted', frames: {}, done: [] }, keep || {}, { brief: b, plan: plan });
    if (keep) { proj.frames = {}; var om = keep.make || {}; proj.make = { tier: om.tier, voice: om.voice, music: om.music, musicVol: om.musicVol, captions: om.captions, endCard: om.endCard, clips: {}, vo: {} }; }
    return proj;
  }
  function uniq(a) { return a.filter(function (v, i) { return a.indexOf(v) === i; }); }
  function mergeInto(plan, scenes) {
    (scenes || []).forEach(function (g) { var i = plan.scenes.findIndex(function (x) { return x.n === g.n; }); if (i >= 0) { var keep = plan.scenes[i]; plan.scenes[i] = Object.assign({}, g, { imagePrompt: keep.imagePrompt || g.imagePrompt, videoPrompt: keep.videoPrompt || g.videoPrompt, model: keep.model || g.model, clipSeconds: keep.clipSeconds || g.clipSeconds }); } });
  }

  // ════════ editor ════════
  function editor(p, fresh) {
    p.frames = p.frames || {}; p.done = p.done || []; p.plan.scenes = p.plan.scenes || [];
    var D = isDrama(p), T = D ? DTABS : TABS; p.make = p.make || {}; p.make.castImgs = p.make.castImgs || {};
    if (window.HQVmake && HQVmake.ensureLocations) HQVmake.ensureLocations(p);
    var tab = D ? 'story' : 'strategy', saveT = 0, dirty = false, closed = false, imgs = {}, t0 = performance.now(), playing = false, raf = 0;
    var ov = document.createElement('div'); ov.className = 'carx';
    ov.innerHTML = '<div class="carbar"><button class="btn ghost sm" id="veX">← Back</button><input id="veTitle" class="cartitle" maxlength="120"><select id="veStatus" style="width:auto">' + opts(STATUS, p.status) + '</select><span class="muted" id="veSaved" style="font-size:13px;white-space:nowrap"></span></div>' +
      '<div class="carbody"><div class="carleft"><div class="chipbar" id="veTabs" style="margin-bottom:10px">' + T.map(function (t) { return '<button class="chip" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div><div id="vePane"></div></div>' +
      '<div class="carright"><div class="card" style="padding:12px"><div class="row" style="justify-content:space-between;align-items:center"><b>▶ Animatic</b><span class="muted" id="veLen" style="font-size:13px"></span></div>' +
      '<div class="carstage" style="margin-top:8px"><canvas id="veCv"></canvas></div>' +
      '<div class="row" style="justify-content:center;gap:8px;margin-top:8px"><button class="btn primary sm" id="vePlay">▶ Play</button><button class="btn ghost sm" id="veMp4">🎞 Download animatic (MP4)</button></div>' +
      '<p class="muted" style="font-size:12.5px;margin:6px 0 0">A rough preview using the storyboard pictures, on-screen text and timings — great for client approval before making the clips.</p></div>' +
      '<div class="card" style="margin-top:10px"><b>⬇️ Dzine + CapCut pack</b><p class="muted" style="font-size:13px;margin:4px 0 8px">Everything to make it yourself in Dzine and CapCut: character and place photos, a sheet for every scene (start-frame and motion prompts, dialogue, lip sync), labelled voice lines, storyboard pictures, captions (.srt), music ideas and the CapCut guide.</p>' +
      '<button class="btn ghost" id="veVoices" style="width:100%;margin-bottom:6px">🎙️ Make the voice files</button><p class="muted" style="font-size:12px;margin:0 0 8px">Optional — an AI voice file for every line (about 1p each), named to match the scenes. Skip it if you’ll use ElevenLabs yourself.</p>' +
      '<button class="btn primary" id="vePack" style="width:100%">📦 Download Dzine + CapCut pack</button>' +
      '<div id="veProg" class="hidden" style="margin-top:10px"><div class="muted" id="veProgT" style="font-size:13px"></div><div style="height:8px;background:var(--line);border-radius:4px;overflow:hidden;margin-top:4px"><div id="veProgB" style="height:100%;width:0;background:var(--green)"></div></div></div>' +
      '<button class="btn ghost sm" id="veReplan" style="margin-top:10px">' + (D ? '🔄 Rewrite the whole story' : '🔄 Re-plan with new direction') + '</button></div></div></div>';
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    var q = function (sel) { return $(sel, ov); };
    var cv = q('#veCv'), ctx = cv.getContext('2d');
    function sizeCanvas() { var a = aspect(p); cv.width = 540; cv.height = a === '4:5' ? 675 : 960; }
    sizeCanvas();
    q('#veTitle').value = p.plan.title || '';

    function mark() { dirty = true; q('#veSaved').textContent = 'Saving…'; clearTimeout(saveT); saveT = setTimeout(save, 1500); }
    async function save() {
      clearTimeout(saveT);
      try {
        var r = await X.api('va-save', { item: { id: p.id, status: p.status, brief: p.brief, plan: p.plan, frames: p.frames, done: p.done, make: p.make } });
        p.id = r.item.id; p.updatedAt = r.item.updatedAt;
        var l = list(), k = l.findIndex(function (x) { return x.id === p.id; }); var copyP = JSON.parse(JSON.stringify(Object.assign({}, r.item, { done: p.done })));
        if (r.item.make) { var keepMake = p.make || {}; p.make = Object.assign(keepMake, { tier: r.item.make.tier }); }
        if (k >= 0) l[k] = copyP; else l.unshift(copyP);
        dirty = false; q('#veSaved').textContent = 'Saved ✓'; return true;
      } catch (x) { q('#veSaved').textContent = 'Not saved — ' + x.message; return false; }
    }
    function paintLen() { var t = totalSecs(p); q('#veLen').textContent = t + 's of ' + p.brief.length + 's · ' + p.plan.scenes.length + ' scenes'; }

    // ── fields helpers ──
    function field(label, path, val, rows, ai) {
      var id = 'f' + Math.random().toString(36).slice(2, 8);
      return '<div class="vf"><div class="row" style="justify-content:space-between;align-items:flex-end;gap:6px"><label for="' + id + '">' + label + '</label><span class="vfbtn">' +
        (ai ? '<button class="btn link" data-ai="' + id + '" title="Rewrite with AI">✨ Improve</button>' : '') + '<button class="btn link" data-copy="' + id + '" title="Copy">📋</button></span></div>' +
        (rows ? '<textarea id="' + id + '" data-path="' + path + '" rows="' + rows + '">' + esc(val || '') + '</textarea>' : '<input id="' + id + '" data-path="' + path + '" value="' + esc(val || '') + '">') + '</div>';
    }
    function getPath(path) { return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, p); }
    function setPath(path, v) { var ks = path.split('.'), o = p; for (var i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = v; }
    function wireFields(root) {
      $$('[data-path]', root).forEach(function (el) {
        el.addEventListener('input', function () {
          var path = el.dataset.path, v = el.value;
          if (/\.seconds$|\.clipSeconds$/.test(path)) v = Number(v) || 0;
          if (el.dataset.list) v = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
          setPath(path, v); mark(); if (/\.seconds$/.test(path)) paintLen();
        });
      });
      $$('[data-copy]', root).forEach(function (b) { b.onclick = function () { copy($('#' + b.dataset.copy, root).value); }; });
      $$('[data-ai]', root).forEach(function (b) {
        b.onclick = async function () {
          var el = $('#' + b.dataset.ai, root), how = prompt('How should AI change it?', 'Make it punchier and more engaging');
          if (how == null) return;
          b.disabled = true; var keep = b.textContent; b.textContent = '✨ …';
          try {
            var r = await X.api('va-rewrite', { brief: p.brief, field: el.dataset.path, text: el.value, how: how, context: 'Ad: ' + (p.plan.title || '') + '. Angle: ' + (p.plan.strategy.angle || '') + '. Lookbook: ' + (p.plan.lookbook.character || '') });
            el.value = r.text; el.dispatchEvent(new Event('input'));
          } catch (x) { X.toast(x.message); }
          b.disabled = false; b.textContent = keep;
        };
      });
    }
    function copyAllBtn(id, label) { return '<button class="btn ghost sm" id="' + id + '">📋 ' + label + '</button>'; }

    // ── panes ──
    function beatOpts(cur) { return '<option value="">—</option>' + Object.keys(BEATS).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + BEATS[k] + '</option>'; }).join(''); }
    function locSelect(i, cur) { var L = p.plan.locations || []; if (!L.length) return ''; return '<select data-path="plan.scenes.' + i + '.location" style="width:auto" title="Place">' + L.map(function (l) { return '<option' + (l.name === cur ? ' selected' : '') + '>' + esc(l.name) + '</option>'; }).join('') + '</select>'; }
    function locCard() {
      var L = p.plan.locations || [], li = p.make.locImgs || (p.make.locImgs = {});
      if (!L.length) return '';
      return '<div class="card" style="margin-top:10px"><div class="row" style="justify-content:space-between;align-items:center"><b>📍 Places</b><button class="btn ghost sm" id="mdLocAll">🎨 Create missing photos</button></div><p class="muted" style="font-size:13px;margin:4px 0">Each place gets one reference photo (about 4p) — every scene there uses it, so the living room, kitchen etc. look the same in every shot. Upload a real room photo if you like.</p>' +
        L.map(function (l, k) {
          return '<div class="vscene" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><div class="row" style="gap:10px;align-items:flex-start"><div style="flex:none;text-align:center">' + (li[k] ? '<img src="' + frameSrc(li[k]) + '" style="width:96px;height:' + (aspect(p) === '16:9' ? 54 : aspect(p) === '1:1' ? 96 : 128) + 'px;object-fit:cover;border-radius:8px;display:block" alt="">' : '<div style="width:96px;height:96px;border-radius:8px;background:#0F1E36;color:#cbd5e1;display:flex;align-items:center;justify-content:center;font-size:28px">🏠</div>') +
            '<div class="apact" style="margin-top:4px;justify-content:center"><button class="btn ghost sm" data-locpic="' + k + '" title="Create">' + (li[k] ? '🔄' : '🎨') + '</button><label class="btn ghost sm" style="margin:0" title="Upload a photo">📷<input type="file" accept="image/*" data-locup="' + k + '" hidden></label></div></div>' +
            '<div style="flex:1;min-width:0"><div class="vf"><label>Place name <span class="muted" style="font-weight:400">· ' + p.plan.scenes.filter(function (sc) { return sc.location === l.name; }).length + ' scenes</span></label><input data-locname="' + k + '" value="' + esc(l.name) + '"></div>' + field('Fixed look (layout, colours, furniture, props)', 'plan.locations.' + k + '.description', l.description, 3) + field('Reference photo prompt', 'plan.locations.' + k + '.sheetPrompt', l.sheetPrompt, 2) + '</div></div></div>';
        }).join('') + '</div>';
    }
    function lineStr(l) { return l.who + (l.emotion ? ' (' + l.emotion + ')' : '') + ': ' + l.text; }
    var PANES = {
      story: function () {
        var cc = p.plan.concept || {}, chk = p.plan.storyCheck, cast = p.plan.cast || [], ci = p.make.castImgs;
        var issues = chk ? chk.issues || [] : [];
        var tot = totalSecs(p), len = p.brief.length, fromS = !!p.brief.script;
        return (fromS ? '<div class="card" style="margin-bottom:10px"><b>📋 Made from your script</b> <span class="muted" style="font-size:13px">— every moment and line of your script is in the scenes, in order and word for word (see “📋 Script” on each scene). The story check below only suggests changes.</span>' +
            (tot > len * 1.15 ? '<div class="note" style="margin-top:8px">⏱️ Your script runs about <b>' + tot + 's</b> but you chose <b>' + len + 's</b>.<div class="apact" style="margin-top:6px"><button class="btn ghost sm" id="mdKeepLong">Keep it ' + tot + 's long</button><button class="btn primary sm" id="mdTrim">✨ Trim it to ' + len + 's</button></div></div>' : '') +
            '<details style="margin-top:8px"><summary style="cursor:pointer;font-size:13.5px;font-weight:700">📄 Your original script</summary><pre style="white-space:pre-wrap;font-family:inherit;font-size:13.5px;margin:6px 0 0;max-height:320px;overflow:auto">' + esc(p.brief.script) + '</pre></details>' + scriptCardBtns() + '</div>' : '<div class="card" style="margin-bottom:10px"><b>📋 Have your own script?</b> <span class="muted" style="font-size:13px">— paste it and the scenes are rebuilt from it, keeping the character and place photos.</span>' + scriptCardBtns() + '</div>') +
          '<div class="card"><b>🎬 ' + esc(cc.title || p.plan.title) + '</b> <span class="vtag">' + esc(cc.genre || '') + '</span><p style="margin:6px 0">' + esc(cc.logline || '') + '</p>' +
            ((cc.beats || []).length ? '<ol class="vlist" style="font-size:13.5px">' + cc.beats.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' : '') +
            (cc.productMoment ? '<div class="muted" style="font-size:13px">📦 ' + esc(cc.productMoment) + '</div>' : '') + '</div>' +
          '<div class="card" style="margin-top:10px"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>🔍 Story check' + (chk && chk.score ? ' — ' + chk.score + '/10' : '') + '</b><span class="apact">' + (issues.some(function (x) { return x.n > 0; }) ? '<button class="btn primary sm" id="mdFix">✨ Fix flagged scenes</button>' : '') + '<button class="btn ghost sm" id="mdCheck">🔍 Check again</button></span></div>' +
            (chk ? (issues.length ? '<ul style="margin:8px 0 0;padding-left:18px;font-size:13.5px">' + issues.map(function (x) { return '<li style="margin:4px 0">' + (x.n ? '<b>Scene ' + x.n + ':</b> ' : '<b>Whole film:</b> ') + esc(x.problem) + (x.fix ? ' <span class="muted">→ ' + esc(x.fix) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p style="margin:6px 0 0">✅ Connected story, natural dialogue and a clear reveal — nothing to fix.</p>') : '<p class="muted" style="margin:6px 0 0">Not checked yet.</p>') + '</div>' +
          '<div class="card" style="margin-top:10px"><div class="row" style="justify-content:space-between;align-items:center"><b>👥 Characters</b><button class="btn ghost sm" id="mdCastAll">🎨 Create missing photos</button></div><p class="muted" style="font-size:13px;margin:4px 0">Each character gets one reference photo (about 4p) — every storyboard picture and clip uses it so they look the same all the way through.</p>' +
            cast.map(function (c, k) {
              return '<div class="vscene" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><div class="row" style="gap:10px;align-items:flex-start"><div style="flex:none;text-align:center">' + (ci[k] ? '<img src="' + frameSrc(ci[k]) + '" style="width:72px;height:96px;object-fit:cover;border-radius:8px;display:block" alt="">' : '<div style="width:72px;height:96px;border-radius:8px;background:#0F1E36;color:#cbd5e1;display:flex;align-items:center;justify-content:center;font-size:26px">👤</div>') +
                '<div class="apact" style="margin-top:4px;justify-content:center"><button class="btn ghost sm" data-castpic="' + k + '" title="Create">' + (ci[k] ? '🔄' : '🎨') + '</button><label class="btn ghost sm" style="margin:0" title="Upload">📷<input type="file" accept="image/*" data-castup="' + k + '" hidden></label></div></div>' +
                '<div style="flex:1;min-width:0"><div class="f2">' + field('Name', 'plan.cast.' + k + '.name', c.name) + field('Role in the story', 'plan.cast.' + k + '.role', c.role) + '</div>' + field('Personality & way of talking', 'plan.cast.' + k + '.personality', c.personality, 2) + field('Look (keep detailed for consistency)', 'plan.cast.' + k + '.description', c.description, 2) + field('👗 Outfit (kept the same in every scene)', 'plan.cast.' + k + '.outfit', c.outfit, 0) + field('Reference photo prompt', 'plan.cast.' + k + '.sheetPrompt', c.sheetPrompt, 2) + field('Voice style', 'plan.cast.' + k + '.voiceHint', c.voiceHint) + '<div class="row" style="gap:8px;align-items:center;margin-top:4px;font-size:13.5px"><span>🎙️ Voice: <b>' + esc((window.HQVmake && HQVmake.voiceLabel(p, c.name)) || 'picked automatically') + '</b></span><button class="btn ghost sm" data-castvid="' + esc(c.name) + '">⭐ ElevenLabs voice ID</button></div></div></div></div>';
            }).join('') + '</div>' +
          locCard() +
          '<div class="card" style="margin-top:10px">' + field('✨ Brand reveal tagline (final title card)', 'plan.reveal.tagline', (p.plan.reveal || {}).tagline, 0, true) + '</div>';
      },
      screenplay: function () {
        return '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px"><span class="muted" style="font-size:13px">Edit anything. Dialogue: one line each as “Name (emotion): words”. ≈ 2.5 words per second.</span>' + copyAllBtn('mdCopy', 'Copy screenplay') + '</div>' +
          p.plan.scenes.map(function (s, i) {
            return '<div class="card vscene"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>Scene ' + (i + 1) + '</b>' + ((s.script || []).length ? '<span class="vtag" title="Which parts of your script this scene shows">📋 Script ' + (s.script.length > 1 ? s.script[0] + '–' + s.script[s.script.length - 1] : s.script[0]) + '</span>' : '') + '<select data-path="plan.scenes.' + i + '.beat" style="width:auto">' + beatOpts(s.beat) + '</select>' + locSelect(i, s.location) + '<input data-path="plan.scenes.' + i + '.heading" value="' + esc(s.heading || '') + '" placeholder="INT. KITCHEN – NIGHT" style="flex:1;min-width:180px;font-weight:700;text-transform:uppercase"><input type="number" min="1" max="15" data-path="plan.scenes.' + i + '.seconds" value="' + s.seconds + '" style="width:72px"> <span class="muted">sec</span></div>' +
              '<div class="row" style="gap:12px;flex-wrap:wrap;margin-top:6px;font-size:13.5px">' + ((p.plan.cast || []).length ? '<span class="muted">In scene:</span>' + p.plan.cast.map(function (c) { return '<label class="chk"><input type="checkbox" data-incast="' + i + '" value="' + esc(c.name) + '"' + ((s.cast || []).indexOf(c.name) >= 0 ? ' checked' : '') + '> ' + esc(c.name) + '</label>'; }).join('') : '') +
                '<label class="chk"><input type="checkbox" data-flag="' + i + '.product"' + (s.product ? ' checked' : '') + '> 📦 Product</label><label class="chk"><input type="checkbox" data-flag="' + i + '.lipSync"' + (s.lipSync ? ' checked' : '') + '> 👄 Lip sync</label></div>' +
              field('🎬 Action — what we see', 'plan.scenes.' + i + '.visual', s.visual, 3) +
              '<div class="vf"><label>🗣️ Dialogue</label><textarea rows="3" data-dlines="' + i + '" placeholder="Mama Tunde (shocked): Ehen! Who bought this?">' + esc((s.lines || []).map(lineStr).join('\n')) + '</textarea></div>' +
              '<div class="f2">' + field('📹 Camera', 'plan.scenes.' + i + '.camera', s.camera) + field('🎥 Shot', 'plan.scenes.' + i + '.shot', s.shot) + '</div>' +
              '<div class="f2">' + field('🔊 Sound effect', 'plan.scenes.' + i + '.sfx', s.sfx) + field('↪️ Transition', 'plan.scenes.' + i + '.transition', s.transition) + '</div>' +
              '<div class="row" style="justify-content:space-between;align-items:flex-end;gap:8px"><div style="flex:1">' + field('🔤 Title card (optional)', 'plan.scenes.' + i + '.onScreen', s.onScreen) + '</div><button class="btn ghost sm" data-mdrw="' + i + '" style="margin-bottom:8px">✨ Rewrite this scene</button></div></div>';
          }).join('');
      },
      strategy: function () {
        var st = p.plan.strategy, cast = p.plan.cast || [], cc = p.plan.concept;
        return '<div class="card" style="margin-bottom:10px"><b>' + (p.brief.script ? '📋 Made from your script' : '📋 Have your own script?') + '</b> <span class="muted" style="font-size:13px">— ' + (p.brief.script ? 'edit it any time; unchanged scenes keep their pictures and clips.' : 'paste it and the scenes are rebuilt from it.') + '</span>' + scriptCardBtns() + '</div>' + (cc && cc.title ? '<div class="card" style="margin-bottom:10px"><b>🎬 Story: ' + esc(cc.title) + '</b> <span class="vtag">' + esc(cc.genre || '') + '</span><p style="margin:6px 0 0">' + esc(cc.logline || '') + '</p></div>' : '') +
          (cast.length ? '<div class="card" style="margin-bottom:10px"><b>👥 Cast</b>' + cast.map(function (c, k) {
            return '<div class="vscene" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><div class="f2">' + field('Name', 'plan.cast.' + k + '.name', c.name) + field('Role', 'plan.cast.' + k + '.role', c.role) + '</div>' + field('Look (keep detailed for consistency)', 'plan.cast.' + k + '.description', c.description, 3) + field('👗 Outfit (kept the same in every scene)', 'plan.cast.' + k + '.outfit', c.outfit, 0) + field('Reference photo prompt', 'plan.cast.' + k + '.sheetPrompt', c.sheetPrompt, 3) + field('Voice style', 'plan.cast.' + k + '.voiceHint', c.voiceHint) + '</div>';
          }).join('') + '</div>' : '') + (locCard() ? locCard().replace('margin-top:10px', 'margin-bottom:10px') : '') +
          '<div class="card"><div class="lbl" style="margin-top:0">Pick your hook (first 1–2 seconds)</div>' +
          st.hooks.map(function (h, i) { return '<div class="row" style="gap:8px;align-items:flex-start;margin-top:6px"><input type="radio" name="vhook" value="' + i + '"' + (i === st.chosenHook ? ' checked' : '') + ' style="width:auto;margin-top:12px">' + '<div style="flex:1">' + field('Hook ' + (i + 1), 'plan.strategy.hooks.' + i, h, 2, true) + '</div></div>'; }).join('') +
          '</div><div class="card" style="margin-top:10px">' + field('Story framework', 'plan.strategy.framework', st.framework) + field('The angle', 'plan.strategy.angle', st.angle, 3, true) +
          '<div class="f2">' + field('Emotion to aim for', 'plan.strategy.emotion', st.emotion) + field('Call to action', 'plan.strategy.cta', st.cta, 0, true) + '</div>' + field('Why it works', 'plan.strategy.whyItWorks', st.whyItWorks, 3) + '</div>';
      },
      script: function () {
        return '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px"><span class="muted" style="font-size:13px">Voiceover ≈ 2.5 words per second. Edit freely — the animatic updates.</span>' + copyAllBtn('veCopyScript', 'Copy script') + '</div>' +
          p.plan.scenes.map(function (s, i) {
            return '<div class="card vscene"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>Scene ' + (i + 1) + '</b>' + locSelect(i, s.location) + '<input data-path="plan.scenes.' + i + '.title" value="' + esc(s.title) + '" style="flex:1;min-width:160px"><input type="number" min="1" max="15" data-path="plan.scenes.' + i + '.seconds" value="' + s.seconds + '" style="width:72px"> <span class="muted">sec</span></div>' +
              '<div class="row" style="gap:12px;flex-wrap:wrap;margin-top:6px;font-size:13.5px">' + ((p.plan.cast || []).length ? '<span class="muted">In scene:</span>' + p.plan.cast.map(function (c) { return '<label class="chk"><input type="checkbox" data-incast="' + i + '" value="' + esc(c.name) + '"' + ((s.cast || []).indexOf(c.name) >= 0 ? ' checked' : '') + '> ' + esc(c.name) + '</label>'; }).join('') : '') +
                '<label class="chk"><input type="checkbox" data-flag="' + i + '.product"' + (s.product ? ' checked' : '') + '> 📦 Shows product</label><label class="chk"><input type="checkbox" data-flag="' + i + '.lipSync"' + (s.lipSync ? ' checked' : '') + '> 👄 Lip sync</label></div>' +
              '<div class="vf"><div class="row" style="justify-content:space-between"><label>🗣️ Spoken lines <span class="muted" style="font-weight:400">— one per line as “Name: words” (or “Narrator: words”)</span></label></div><textarea rows="3" data-lines="' + i + '">' + esc((s.lines && s.lines.length ? s.lines : (s.vo ? [{ who: 'Narrator', text: s.vo }] : [])).map(function (l) { return l.who + ': ' + l.text; }).join('\n')) + '</textarea></div>' +
              '<div class="f2">' + field('🔤 On-screen text', 'plan.scenes.' + i + '.onScreen', s.onScreen, 0, true) + field('🔊 Sound effect', 'plan.scenes.' + i + '.sfx', s.sfx) + '</div>' +
              '<div class="f2">' + field('🎯 Purpose', 'plan.scenes.' + i + '.purpose', s.purpose) + field('↪️ Transition', 'plan.scenes.' + i + '.transition', s.transition) + '</div></div>';
          }).join('');
      },
      board: function () {
        var missingCast = (p.plan.cast || []).filter(function (c, k) { return !p.make.castImgs[k]; }).length + (p.plan.locations || []).filter(function (l, k) { return !(p.make.locImgs || {})[k]; }).length;
        return (missingCast ? '<div class="note" style="margin-bottom:8px">👥📍 Create the character and place photos first (' + (D ? '🎭 Story' : '🎯 Strategy') + ' tab) so everyone and every room look the same in every picture.</div>' : '') +
          '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;flex-wrap:wrap"><span class="muted" style="font-size:13px">Storyboard pictures use each scene’s start-frame prompt' + ((p.brief.products || []).length ? ', the character photos and your product photos' : ' and the character photos') + ' (about 4p each).</span><button class="btn primary sm" id="veAllPics">🎨 Create all missing pictures</button></div>' +
          '<div class="vboard">' + p.plan.scenes.map(function (s, i) {
            var f = p.frames[String(i)];
            return '<div class="card vbcard"><div class="vbimg' + (aspect(p) === '4:5' ? ' feed' : '') + '">' + (f ? '<img src="' + frameSrc(f) + '" alt="Scene ' + (i + 1) + '">' : '<span>Scene ' + (i + 1) + '<br><small>No picture yet</small></span>') + '</div>' +
              '<div style="font-weight:800;margin-top:6px">' + (i + 1) + '. ' + esc(s.title) + ' <span class="muted" style="font-weight:400">· ' + s.seconds + 's</span></div>' +
              '<div class="apact" style="margin:6px 0"><button class="btn ghost sm" data-pic="' + i + '">' + (f ? '🔄 Another' : '🎨 Create') + '</button><label class="btn ghost sm" style="margin:0">📷 Upload<input type="file" accept="image/*" data-up="' + i + '" hidden></label>' + (f ? '<button class="btn link" data-rmpic="' + i + '">✖</button>' : '') + '</div>' +
              field('🎥 Shot', 'plan.scenes.' + i + '.shot', s.shot) + field('📹 Camera', 'plan.scenes.' + i + '.camera', s.camera) + field('👀 What we see', 'plan.scenes.' + i + '.visual', s.visual, 3) + '</div>';
          }).join('') + '</div>';
      },
      dzine: function () {
        var lb = p.plan.lookbook;
        return '<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><b>Step 1 · Create the consistent character in Dzine</b>' + copyAllBtn('veCopyPrompts', 'Copy every prompt') + '</div>' +
          '<p class="muted" style="font-size:13px;margin:4px 0 8px">In Dzine: Text to Image → paste the character-sheet prompt → pick the best result → save it as a <b>Consistent Character</b>. Use that character for every scene that has them.</p>' +
          field('Character sheet prompt', 'plan.lookbook.characterSheetPrompt', lb.characterSheetPrompt, 4) + field('Character', 'plan.lookbook.character', lb.character, 3) +
          '<div class="f2">' + field('Wardrobe', 'plan.lookbook.wardrobe', lb.wardrobe, 2) + field('Setting', 'plan.lookbook.setting', lb.setting, 2) + '</div>' +
          '<div class="f2">' + field('Colour palette', 'plan.lookbook.palette', lb.palette) + field('Lighting', 'plan.lookbook.lighting', lb.lighting) + '</div>' +
          field('Style', 'plan.lookbook.style', lb.style) + field('Negative prompt', 'plan.lookbook.negative', lb.negative, 2) + '</div>' +
          '<p class="muted" style="font-size:13px;margin:12px 0 4px"><b>Step 2 · For each scene:</b> Text to Image with the start-frame prompt (use the consistent character) → Image to Video with the motion prompt and the model shown → Lip Sync for talking scenes (upload the voiceover line from ElevenLabs).</p>' +
          p.plan.scenes.map(function (s, i) {
            return '<div class="card vscene"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>Scene ' + (i + 1) + ' · ' + esc(s.title) + '</b>' + (s.character ? '<span class="vtag">👤 Character</span>' : '') + (s.lipSync ? '<span class="vtag gold">👄 Lip sync</span>' : '') +
              '<span style="margin-left:auto" class="row"><select data-path="plan.scenes.' + i + '.model" style="width:auto">' + MODELS.concat(MODELS.indexOf(s.model) < 0 && s.model ? [s.model] : []).map(function (m) { return '<option' + (m === s.model ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select><select data-path="plan.scenes.' + i + '.clipSeconds" style="width:auto"><option value="5"' + (s.clipSeconds === 5 ? ' selected' : '') + '>5s clip</option><option value="10"' + (s.clipSeconds === 10 ? ' selected' : '') + '>10s clip</option></select></span></div>' +
              field('🖼️ Start-frame prompt (Text to Image)', 'plan.scenes.' + i + '.imagePrompt', s.imagePrompt, 5, true) + field('🎬 Motion prompt (Image to Video)', 'plan.scenes.' + i + '.videoPrompt', s.videoPrompt, 3, true) + '</div>';
          }).join('');
      },
      voice: function () {
        var v = p.plan.voice, m = p.plan.music;
        return '<div class="card"><b>🎙️ Voiceover</b>' + field('Voice direction', 'plan.voice.direction', v.direction, 2) + field('Full voiceover script', 'plan.voice.script', v.script, 7, true) + field('ElevenLabs settings', 'plan.voice.elevenlabs', v.elevenlabs, 2) +
          '<p class="muted" style="font-size:13px">Tip: generate each scene’s line separately in ElevenLabs so they’re easy to place and to use for Lip Sync in Dzine.</p></div>' +
          '<div class="card" style="margin-top:10px"><b>🎵 Music & sound</b><div class="f2">' + field('Mood', 'plan.music.mood', m.mood) + field('Tempo (BPM)', 'plan.music.bpm', m.bpm) + '</div>' +
          '<div class="vf"><label>Royalty-free music search terms <span class="muted" style="font-weight:400">— one per line</span></label><textarea rows="4" data-path="plan.music.search" data-list="1">' + esc((m.search || []).join('\n')) + '</textarea></div>' +
          field('Trending sound tip', 'plan.music.trending', m.trending, 2) +
          '<div class="vf"><label>Sound effects <span class="muted" style="font-weight:400">— one per line</span></label><textarea rows="4" data-path="plan.music.sfx" data-list="1">' + esc((m.sfx || []).join('\n')) + '</textarea></div></div>';
      },
      edit: function () {
        return '<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><b>✂️ CapCut assembly guide</b>' + copyAllBtn('veCopyEdit', 'Copy guide') + '</div>' +
          '<ol class="vlist">' + (p.plan.editing || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
          '<div class="vf"><label>Edit the steps <span class="muted" style="font-weight:400">— one per line</span></label><textarea rows="8" data-path="plan.editing" data-list="1">' + esc((p.plan.editing || []).join('\n')) + '</textarea></div>' +
          '<p class="muted" style="font-size:13px">The production pack includes <b>captions.srt</b> — import it in CapCut (Text → Captions → Import) for timed subtitles.</p></div>';
      },
      post: function () {
        var o = p.plan.post;
        return '<div class="card">' + field('Caption', 'plan.post.caption', o.caption, 6, true) + field('Hashtags', 'plan.post.hashtags', o.hashtags, 2) +
          '<div class="f2">' + field('End-card text', 'plan.post.endCard', o.endCard, 0, true) + field('Best time to post', 'plan.post.bestTime', o.bestTime) + '</div>' + field('Pinned comment', 'plan.post.pinnedComment', o.pinnedComment, 2, true) +
          copyAllBtn('veCopyPost', 'Copy caption + hashtags') + '</div>';
      },
      make: function () { return window.HQVmake ? HQVmake.html(p) : '<div class="card">Video maker not loaded.</div>'; },
      check: function () {
        if (!(p.plan.checklist || []).length || D) p.plan.checklist = checklistItems();
        return '<div class="card"><b>✅ Production checklist</b><p class="muted" style="font-size:13px;margin:4px 0 8px">Tick things off as you go — saved for the team.</p>' +
          (p.plan.checklist || []).map(function (x, i) { return '<label class="chk vcheck"><input type="checkbox" data-done="' + i + '"' + (p.done.indexOf(i) >= 0 ? ' checked' : '') + '> <span>' + esc(x) + '</span></label>'; }).join('') + '</div>';
      },
    };
    function paintPane() {
      $$('#veTabs [data-tab]', ov).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tab === tab); });
      var pane = q('#vePane'); pane.innerHTML = PANES[tab](); if (tab === 'screenplay' || tab === 'script' || tab === 'board') addSceneTools(pane); wireFields(pane);
      if (tab === 'make' && window.HQVmake) HQVmake.wire(pane, p, { api: X.api, toast: X.toast, esc: X.esc, sheet: X.sheet, mark: mark, save: save, frameSrc: frameSrc, aspect: aspect, shrink: shrink, slug: slug });
      $$('[data-lines]', pane).forEach(function (ta) {
        ta.addEventListener('input', function () {
          var sc = p.plan.scenes[+ta.dataset.lines];
          sc.lines = ta.value.split('\n').map(function (ln) { var m2 = /^\s*([^:]{1,40}):\s*(.+)$/.exec(ln); return m2 ? { who: m2[1].trim(), text: m2[2].trim() } : (ln.trim() ? { who: 'Narrator', text: ln.trim() } : null); }).filter(Boolean).slice(0, 4);
          sc.vo = sc.lines.map(function (l) { return l.text; }).join(' ').slice(0, 400); mark();
        });
      });
      $$('[data-dlines]', pane).forEach(function (ta) {
        ta.addEventListener('input', function () {
          var sc = p.plan.scenes[+ta.dataset.dlines];
          sc.lines = ta.value.split('\n').map(function (ln) { var m2 = /^\s*([^:(]{1,40}?)\s*(?:\(([^)]{1,40})\))?\s*:\s*(.+)$/.exec(ln); return m2 ? { who: m2[1].trim(), emotion: (m2[2] || '').trim(), text: m2[3].trim() } : (ln.trim() ? { who: 'Narrator', emotion: '', text: ln.trim() } : null); }).filter(Boolean).slice(0, 4);
          sc.vo = sc.lines.map(function (l) { return l.text; }).join(' ').slice(0, 400); mark();
        });
      });
      $$('[data-castpic]', pane).forEach(function (b) { b.onclick = function () { busyBtn(b, '⏳', async function () { await castPic(+b.dataset.castpic); paintPane(); }); }; });
      $$('[data-castup]', pane).forEach(function (inp) { inp.onchange = async function () { var f = inp.files && inp.files[0]; if (!f) return; try { p.make.castImgs[inp.dataset.castup] = (await X.api('app-img', { image: await shrink(f) })).imgId; mark(); paintPane(); } catch (x) { X.toast(x.message); } }; });
      $$('[data-castvid]', pane).forEach(function (b) { b.onclick = function () { HQVmake.voiceIdSheet({ api: X.api, sheet: X.sheet, esc: X.esc, toast: X.toast }, p, b.dataset.castvid, function () { mark(); paintPane(); }); }; });
      $$('[data-locpic]', pane).forEach(function (b) { b.onclick = function () { busyBtn(b, '⏳', async function () { await locPic(+b.dataset.locpic); paintPane(); }); }; });
      $$('[data-locup]', pane).forEach(function (inp) { inp.onchange = async function () { var f = inp.files && inp.files[0]; if (!f) return; try { p.make.locImgs[inp.dataset.locup] = (await X.api('app-img', { image: await shrink(f) })).imgId; mark(); paintPane(); } catch (x) { X.toast(x.message); } }; });
      $$('[data-locname]', pane).forEach(function (inp) { inp.oninput = function () { var l = p.plan.locations[+inp.dataset.locname], old = l.name, nw = inp.value.trim(); if (!nw) return; p.plan.scenes.forEach(function (sc) { if (sc.location === old) sc.location = nw; }); l.name = nw; mark(); }; });
      var mla = q('#mdLocAll'); if (mla) mla.onclick = function () { busyBtn(mla, '🎨 Creating…', async function () { for (var k = 0; k < (p.plan.locations || []).length; k++) if (!p.make.locImgs[k]) await locPic(k); paintPane(); }); };
      var mca = q('#mdCastAll'); if (mca) mca.onclick = function () { busyBtn(mca, '🎨 Creating…', async function () { for (var k = 0; k < (p.plan.cast || []).length; k++) if (!p.make.castImgs[k]) await castPic(k); paintPane(); }); };
      var mck = q('#mdCheck'); if (mck) mck.onclick = function () { busyBtn(mck, '🔍 Checking…', async function () { p.plan.storyCheck = (await X.api('md-check', { brief: p.brief, plan: p.plan })).storyCheck; mark(); paintPane(); }); };
      var mfx = q('#mdFix'); if (mfx) mfx.onclick = function () {
        busyBtn(mfx, '✨ Fixing…', async function () {
          var nums = uniq((p.plan.storyCheck.issues || []).map(function (x) { return x.n; }).filter(function (v) { return v > 0; })).slice(0, 6);
          for (var k = 0; k < nums.length; k += 3) mergeInto(p.plan, (await X.api('md-fix', { brief: p.brief, plan: p.plan, nums: nums.slice(k, k + 3) })).scenes);
          await refreshPrompts(nums);
          p.plan.storyCheck = (await X.api('md-check', { brief: p.brief, plan: p.plan })).storyCheck; mark(); paintPane();
          X.toast('Fixed ✅ — make new storyboard pictures for scenes ' + nums.join(', '));
        });
      };
      $$('[data-mdrw]', pane).forEach(function (b) {
        b.onclick = function () {
          var i = +b.dataset.mdrw, how = prompt('How should scene ' + (i + 1) + ' change?', 'Make it funnier and the reactions bigger');
          if (how == null) return;
          busyBtn(b, '✨ Rewriting…', async function () { mergeInto(p.plan, (await X.api('md-fix', { brief: p.brief, plan: p.plan, nums: [i + 1], how: how })).scenes); await refreshPrompts([i + 1]); mark(); paintPane(); X.toast('Scene ' + (i + 1) + ' rewritten ✅ — make a new storyboard picture for it'); });
        };
      });
      var seo = q('#seOpen'); if (seo) seo.onclick = scriptEditor;
      var seu = q('#seUndo'); if (seu) seu.onclick = undoScript;
      var mkl = q('#mdKeepLong'); if (mkl) mkl.onclick = function () { var t = totalSecs(p), opts2 = [30, 45, 60, 90, 120].filter(function (x) { return x >= t; }); p.brief.length = opts2.length ? opts2[0] : 120; mark(); paintLen(); paintPane(); };
      var mtr = q('#mdTrim'); if (mtr) mtr.onclick = function () {
        if (!confirm('Trim the dialogue so the film fits ' + p.brief.length + ' seconds? Your story is kept; some lines get shorter or cut. You can edit it afterwards.')) return;
        busyBtn(mtr, '✨ Trimming…', async function () {
          var nums = p.plan.scenes.map(function (x) { return x.n; }), how = 'Trim this so the WHOLE film (now ' + totalSecs(p) + 's) fits about ' + p.brief.length + ' seconds: keep the story and the writer’s wording, shorten or drop the least important lines and lower the scene seconds proportionally (min 3s each).';
          for (var k = 0; k < nums.length; k += 3) mergeInto(p.plan, (await X.api('md-fix', { brief: p.brief, plan: p.plan, nums: nums.slice(k, k + 3), how: how })).scenes);
          mark(); paintLen(); paintPane(); X.toast('Trimmed to about ' + totalSecs(p) + 's ✅');
        });
      };
      var mcp = q('#mdCopy'); if (mcp) mcp.onclick = function () { copy(screenplayText()); };
      $$('[data-incast]', pane).forEach(function (cb) { cb.onchange = function () { var sc = p.plan.scenes[+cb.dataset.incast]; sc.cast = $$('[data-incast="' + cb.dataset.incast + '"]', pane).filter(function (x) { return x.checked; }).map(function (x) { return x.value; }); sc.character = sc.cast.length > 0; mark(); }; });
      $$('[data-flag]', pane).forEach(function (cb) { cb.onchange = function () { var a = cb.dataset.flag.split('.'); p.plan.scenes[+a[0]][a[1]] = cb.checked; mark(); }; });
      $$('input[name=vhook]', pane).forEach(function (r) { r.onchange = function () { p.plan.strategy.chosenHook = +r.value; mark(); }; });
      $$('[data-done]', pane).forEach(function (c) { c.onchange = function () { var i = +c.dataset.done; p.done = p.done.filter(function (x) { return x !== i; }); if (c.checked) p.done.push(i); mark(); }; });
      $$('[data-pic]', pane).forEach(function (b) { b.onclick = function () { makePic(+b.dataset.pic, b); }; });
      $$('[data-up]', pane).forEach(function (inp) { inp.onchange = async function () { var f = inp.files && inp.files[0]; if (!f) return; try { await setPic(+inp.dataset.up, await shrink(f)); } catch (x) { X.toast(x.message); } }; });
      $$('[data-rmpic]', pane).forEach(function (b) { b.onclick = function () { delete p.frames[b.dataset.rmpic]; mark(); paintPane(); }; });
      var all = q('#veAllPics'); if (all) all.onclick = async function () {
        var todo = p.plan.scenes.map(function (_, i) { return i; }).filter(function (i) { return !p.frames[String(i)]; });
        if (!todo.length) return X.toast('Every scene has a picture');
        if (!confirm('Create ' + todo.length + ' storyboard picture' + (todo.length > 1 ? 's' : '') + ' (about ' + (todo.length * 4) + 'p)?')) return;
        all.disabled = true;
        for (var k = 0; k < todo.length; k++) { all.textContent = '🎨 Creating ' + (k + 1) + ' of ' + todo.length + '…'; try { await makePic(todo[k]); } catch (x) { X.toast(x.message); break; } }
        all.disabled = false; all.textContent = '🎨 Create all missing pictures';
      };
      var cs = q('#veCopyScript'); if (cs) cs.onclick = function () { copy(scriptText()); };
      var cp = q('#veCopyPrompts'); if (cp) cp.onclick = function () { copy(promptsText()); };
      var ce = q('#veCopyEdit'); if (ce) ce.onclick = function () { copy((p.plan.editing || []).map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n')); };
      var cpo = q('#veCopyPost'); if (cpo) cpo.onclick = function () { copy(p.plan.post.caption + '\n\n' + p.plan.post.hashtags); };
    }
    async function locPic(k) {
      var r = await X.api('app-picture', { kind: 'frame', prompt: HQVmake.locPrompt(p, p.plan.locations[k]), aspect: aspect(p) });
      p.make.locImgs[k] = (await X.api('app-img', { image: await shrink(r.image) })).imgId; mark();
    }
    async function castPic(k) {
      var c = (p.plan.cast || [])[k]; if (!c) return;
      var r = await X.api('app-picture', { kind: 'frame', prompt: HQVmake.castPrompt(p, c), aspect: '9:16' });
      p.make.castImgs[k] = (await X.api('app-img', { image: await shrink(r.image) })).imgId; mark();
    }
    async function refreshPrompts(nums) {
      for (var k = 0; k < nums.length; k++) {
        var i = nums[k] - 1; if (i < 0) continue;
        var r = await X.api('va-prompts', { brief: p.brief, plan: p.plan, from: i, to: i + 1 });
        (r.scenes || []).forEach(function (g) { var sc = p.plan.scenes[g.n - 1]; if (sc) { sc.imagePrompt = g.imagePrompt; sc.videoPrompt = g.videoPrompt; sc.model = g.model; sc.clipSeconds = g.clipSeconds; } });
      }
    }
    async function busyBtn(btn, label, fn) { var keep = btn.textContent; btn.disabled = true; btn.textContent = label; try { await fn(); } catch (x) { X.toast(x.message); } btn.disabled = false; btn.textContent = keep; }
    // ── add / delete / move / duplicate scenes (pictures, clips, voices… move with their scene) ──
    var SCENE_MAPS = ['clips', 'vo', 'lines', 'sfx', 'lipsync', 'checks'];
    function blankScene(near) {
      var nb = p.plan.scenes[near] || p.plan.scenes[near - 1] || {};
      return { n: 0, title: 'New scene', seconds: 4, heading: nb.heading || '', location: nb.location || '', beat: nb.beat || '', cast: [], lines: [], vo: '', visual: '', shot: 'medium', camera: 'static', onScreen: '', sfx: '', transition: 'cut', imagePrompt: '', videoPrompt: '', model: 'Kling', clipSeconds: 5, lipSync: false, character: false, product: false, purpose: '' };
    }
    function reorder(order, at) {
      var old = p.plan.scenes, fr = p.frames, mk = p.make, out = [], frames = {}, maps = {}, sigs = mk.approved && mk.approved.sigs, ns = {}, renum = {};
      SCENE_MAPS.forEach(function (k) { maps[k] = {}; });
      order.forEach(function (o, j) {
        var sc;
        if (o === null) sc = blankScene(at);
        else if (typeof o === 'object') { sc = JSON.parse(JSON.stringify(old[o.copyOf])); sc.script = []; if (fr[String(o.copyOf)]) frames[String(j)] = fr[String(o.copyOf)]; }
        else {
          sc = old[o]; renum[o + 1] = j + 1; if (fr[String(o)]) frames[String(j)] = fr[String(o)];
          SCENE_MAPS.forEach(function (k) { if (mk[k] && mk[k][o] != null) maps[k][j] = mk[k][o]; });
          if (sigs && sigs[o]) ns[j] = sigs[o];
        }
        sc.n = j + 1; out.push(sc);
      });
      p.plan.scenes = out; p.frames = frames;
      SCENE_MAPS.forEach(function (k) { if (mk[k]) mk[k] = maps[k]; });
      if (sigs) mk.approved.sigs = ns;
      if (p.plan.storyCheck && p.plan.storyCheck.issues) p.plan.storyCheck.issues = p.plan.storyCheck.issues.filter(function (x) { return !x.n || renum[x.n]; }).map(function (x) { return Object.assign({}, x, { n: x.n ? renum[x.n] : 0 }); });
      mark(); paintLen(); loadImgs(); paintPane();
    }
    function idx() { return p.plan.scenes.map(function (_, i) { return i; }); }
    function sceneOp(op, i) {
      var o = idx();
      if (op === 'up' && i > 0) { o.splice(i - 1, 2, i, i - 1); reorder(o); }
      else if (op === 'down' && i < o.length - 1) { o.splice(i, 2, i + 1, i); reorder(o); }
      else if (op === 'dup') { o.splice(i + 1, 0, { copyOf: i }); reorder(o); X.toast('Scene ' + (i + 1) + ' copied ✅'); }
      else if (op === 'del') {
        if (p.plan.scenes.length <= 1) return X.toast('A video needs at least one scene');
        if (!confirm('Delete scene ' + (i + 1) + ' (“' + p.plan.scenes[i].title + '”)? Its picture, clip and voices go too.')) return;
        o.splice(i, 1); reorder(o);
      }
      else if (op === 'add') addSheet(i + 1);
    }
    function addSheet(at) {
      var sh = X.sheet('<h2>＋ Add a scene' + (at < p.plan.scenes.length ? ' before scene ' + (at + 1) : ' at the end') + '</h2>' +
        '<label for="adWhat">What happens in this scene?</label><textarea id="adWhat" rows="4" placeholder="e.g. The husband sneaks a taste from the pot and gets caught"></textarea>' +
        '<p class="muted" style="font-size:13px;margin:6px 0 0">✨ AI writes it to fit the scenes around it — same characters, voices and place — and adds its picture prompt. Or add a blank scene and fill it in yourself.</p>' +
        '<div class="err hidden" id="adErr"></div><div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn ghost" id="adX">Cancel</button><button class="btn ghost" id="adBlank">Blank scene</button><button class="btn primary" id="adAi">✨ AI writes it</button></div>');
      $('#adX', sh).onclick = function () { sh.remove(); };
      $('#adBlank', sh).onclick = function () { var o = idx(); o.splice(at, 0, null); var t = $('#adWhat', sh).value.trim(); sh.remove(); reorder(o, at); if (t) { p.plan.scenes[at].visual = t; mark(); paintPane(); } X.toast('Scene ' + (at + 1) + ' added — fill it in'); };
      $('#adAi', sh).onclick = async function () {
        var t = $('#adWhat', sh).value.trim(), err = $('#adErr', sh); if (!t) { err.textContent = 'Say what happens first.'; err.classList.remove('hidden'); return; }
        var btn = this; btn.disabled = true; btn.textContent = '✨ Writing…';
        var o = idx(); o.splice(at, 0, null); reorder(o, at); p.plan.scenes[at].visual = t; p.plan.scenes[at].title = t.split(/\s+/).slice(0, 4).join(' ');
        try {
          var how = (D ? '' : 'This is a short video ADVERT (a Narrator voiceover and on-screen text are fine). ') + 'This is a NEW scene the team is adding. Write it so it fits naturally between the scene before and after it (same characters, personalities, place and story). What happens: ' + t;
          mergeInto(p.plan, (await X.api('md-fix', { brief: p.brief, plan: p.plan, nums: [at + 1], how: how })).scenes);
          await refreshPrompts([at + 1]); mark(); sh.remove(); paintLen(); paintPane(); X.toast('Scene ' + (at + 1) + ' written ✅ — make its picture in 🖼️ Storyboard');
        } catch (x) { err.textContent = x.message + ' — a blank scene was added instead; you can fill it in.'; err.classList.remove('hidden'); btn.disabled = false; btn.textContent = '✨ AI writes it'; paintPane(); }
      };
      setTimeout(function () { $('#adWhat', sh).focus(); }, 50);
    }
    function addSceneTools(pane) {
      var cards = tab === 'board' ? $$('.vboard > .vbcard', pane) : $$(':scope > .card.vscene', pane);
      if (cards.length !== p.plan.scenes.length) return;
      cards.forEach(function (card, i) {
        var bar = document.createElement('div'); bar.className = 'sctools';
        bar.innerHTML = '<button class="btn link" data-sop="up" data-si="' + i + '" title="Move earlier"' + (i ? '' : ' disabled') + '>↑</button><button class="btn link" data-sop="down" data-si="' + i + '" title="Move later"' + (i < cards.length - 1 ? '' : ' disabled') + '>↓</button><button class="btn link" data-sop="dup" data-si="' + i + '" title="Duplicate">⧉</button><button class="btn link" data-sop="add" data-si="' + i + '" title="Add a scene after this one">＋</button><button class="btn link" data-sop="del" data-si="' + i + '" title="Delete" style="color:var(--danger)">🗑</button>';
        card.insertBefore(bar, card.firstChild);
      });
      var last = cards[cards.length - 1], add = document.createElement(tab === 'board' ? 'div' : 'button');
      if (tab === 'board') { add.className = 'card vbcard vbadd'; add.innerHTML = '<button class="btn ghost" data-sop="add" data-si="' + (cards.length - 1) + '">＋ Add scene</button>'; }
      else { add.className = 'btn ghost'; add.style.cssText = 'width:100%;margin-top:10px'; add.dataset.sop = 'add'; add.dataset.si = String(cards.length - 1); add.textContent = '＋ Add scene at the end'; }
      last.parentNode.insertBefore(add, last.nextSibling);
      if (tab !== 'board') { var top = document.createElement('button'); top.className = 'btn link'; top.style.cssText = 'margin:0 0 6px'; top.dataset.sop = 'add'; top.dataset.si = '-1'; top.textContent = '＋ Add a scene at the start'; cards[0].parentNode.insertBefore(top, cards[0]); }
      $$('[data-sop]', pane).forEach(function (b) { b.onclick = function () { sceneOp(b.dataset.sop, +b.dataset.si); }; });
    }
    // ── ✏️ edit the team's own script any time: rebuild the scenes, keeping everything that didn't change ──
    function undoKey() { return 'vaUndo:' + (p.id || 'new'); }
    function hasUndo() { try { return !!localStorage.getItem(undoKey()); } catch (e) { return false; } }
    function scriptCardBtns() {
      return '<div class="apact" style="margin-top:8px"><button class="btn primary sm" id="seOpen">' + (p.brief.script ? '✏️ Edit script' : '📋 Add my own script') + '</button>' + (hasUndo() ? '<button class="btn ghost sm" id="seUndo">↩ Undo last script update</button>' : '') + '</div>';
    }
    function sceneSig(sc) { return ((sc.lines || []).map(function (l) { return String(l.text).toLowerCase().replace(/\s+/g, ' ').trim(); }).join('|') + '#' + String(sc.visual || '').split(' — ')[0].toLowerCase().replace(/\s+/g, ' ').trim()).slice(0, 600); }
    function scriptEditor() {
      var sh = X.sheet('<h2>' + (p.brief.script ? '✏️ Edit your script' : '📋 Add your own script') + '</h2><p class="muted" style="font-size:13px;margin:4px 0 8px">Change anything — lines, moments, characters, the final text. When you update, scenes you didn’t change keep their pictures, clips and voices.</p>' +
        '<textarea id="seText" rows="18" style="font-size:14px">' + esc(p.brief.script || '') + '</textarea><div class="muted" id="seN" style="font-size:12.5px;margin-top:4px"></div>' +
        '<div id="seProg" class="muted hidden" style="font-size:13.5px;margin-top:8px"></div><div class="err hidden" id="seErr"></div>' +
        '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn ghost" id="seX">Cancel</button>' + (p.brief.script ? '<button class="btn ghost" id="seSave">💾 Just save the text</button>' : '') + '<button class="btn primary" id="seGo">🔄 Update the scenes to match</button></div>');
      var ta = $('#seText', sh), err = $('#seErr', sh), prog = $('#seProg', sh);
      function cnt() { var t = ta.value.trim(); $('#seN', sh).textContent = t ? t.split(/\s+/).length + ' words · ' + t.length + ' / 12000 characters' : ''; }
      ta.oninput = cnt; cnt();
      $('#seX', sh).onclick = function () { sh.remove(); };
      if ($('#seSave', sh)) $('#seSave', sh).onclick = function () { p.brief.script = ta.value.slice(0, 12000); mark(); sh.remove(); paintPane(); X.toast('Script saved — the scenes are unchanged'); };
      $('#seGo', sh).onclick = async function () {
        var text = ta.value.trim().slice(0, 12000); err.classList.add('hidden');
        if (text.length < 40) { err.textContent = 'Paste the script first (a few lines at least).'; err.classList.remove('hidden'); return; }
        var btns = $$('button', sh); btns.forEach(function (b) { b.disabled = true; }); prog.classList.remove('hidden'); prog.textContent = '⏳ Reading your script…';
        try {
          var nb = Object.assign({}, p.brief, { script: text }), np;
          if (D) np = (await X.api('md-import', { brief: nb, prev: p.brief.script ? { script: p.brief.script, groups: p.plan.scenes.map(function (sc) { return sc.script || []; }) } : null })).plan;
          else np = (await X.api('va-plan', { brief: nb, extra: '', readLink: false })).plan;
          prog.textContent = '⏳ Comparing with your current scenes…';
          var plan = await mergeScript(np, text);
          if (!plan) { btns.forEach(function (b) { b.disabled = false; }); prog.classList.add('hidden'); return; }
          sh.remove();
        } catch (x) { err.textContent = x.message; err.classList.remove('hidden'); btns.forEach(function (b) { b.disabled = false; }); prog.classList.add('hidden'); }
      };
      setTimeout(function () { ta.focus(); }, 50);
    }
    async function mergeScript(np, text) {
      var old = p.plan.scenes, used = {}, order = [], kept = 0, fresh = [];
      // characters: keep photos and voices by name; ask about renames
      var oldCast = p.plan.cast || [], newCast = np.cast || [], oldNames = oldCast.map(function (c) { return c.name; }), rename = {};
      var spare = oldNames.filter(function (n) { return !newCast.some(function (c) { return c.name.toLowerCase() === n.toLowerCase(); }); });
      newCast.forEach(function (c) {
        if (oldNames.some(function (n) { return n.toLowerCase() === c.name.toLowerCase(); }) || !spare.length) return;
        for (var k = 0; k < spare.length; k++) if (confirm('Is “' + c.name + '” the same character as “' + spare[k] + '”? (OK keeps ' + spare[k] + '’s photo and voice)')) { rename[c.name] = spare[k]; spare.splice(k, 1); break; }
      });
      var castOut = [], castImgs = {}, castVoices = {};
      newCast.forEach(function (c, j) {
        var was = rename[c.name] || c.name, ok = -1;
        for (var k = 0; k < oldCast.length; k++) if (oldCast[k].name.toLowerCase() === was.toLowerCase()) ok = k;
        if (ok >= 0) { castOut.push(Object.assign({}, oldCast[ok], { name: c.name })); if (p.make.castImgs[ok]) castImgs[j] = p.make.castImgs[ok]; } else castOut.push(c);
        var v = p.make.castVoices && (p.make.castVoices[was] || p.make.castVoices[c.name]); if (v) castVoices[c.name] = v;
      });
      // places: keep by name
      var oldLoc = p.plan.locations || [], locOut = [], locImgs = {};
      (np.locations || []).concat(oldLoc).forEach(function (l) {
        if (locOut.some(function (x) { return x.name.toLowerCase() === l.name.toLowerCase(); })) return;
        var ok = -1; for (var k = 0; k < oldLoc.length; k++) if (oldLoc[k].name.toLowerCase() === l.name.toLowerCase()) ok = k;
        locOut.push(ok >= 0 ? oldLoc[ok] : l); if (ok >= 0 && p.make.locImgs && p.make.locImgs[ok]) locImgs[locOut.length - 1] = p.make.locImgs[ok];
      });
      // scenes: an unchanged scene (same lines and moment) keeps everything it had
      var oldSig = old.map(function (sc) { return sceneSig(Object.assign({}, sc, { lines: (sc.lines || []).map(function (l) { return { who: l.who, text: l.text }; }) })); });
      np.scenes.forEach(function (ns) {
        var sg = sceneSig(Object.assign({}, ns, { lines: (ns.lines || []).map(function (l) { return { who: rename[l.who] ? l.who : l.who, text: l.text }; }) }));
        var hit = ns.keep != null && old[ns.keep] && !used[ns.keep] ? ns.keep : -1;
        if (hit < 0) for (var k = 0; k < old.length; k++) if (!used[k] && oldSig[k] === sg) { hit = k; break; }
        if (hit < 0) { for (var k2 = 0; k2 < old.length; k2++) if (!used[k2] && (old[k2].lines || []).length && sceneSig({ lines: old[k2].lines, visual: '' }) === sceneSig({ lines: ns.lines, visual: '' })) { hit = k2; break; } }
        if (hit >= 0) { used[hit] = 1; kept++; order.push({ old: hit, script: ns.script }); } else { fresh.push(order.length); order.push({ scene: ns }); }
      });
      var removed = old.length - kept;
      var ok = await new Promise(function (res) {
        var s2 = X.sheet('<h2>🔄 Update the scenes?</h2><div class="card"><div>✅ <b>' + kept + '</b> scene' + (kept === 1 ? '' : 's') + ' kept as they are (pictures, clips and voices stay)</div><div style="margin-top:4px">✨ <b>' + fresh.length + '</b> new or changed scene' + (fresh.length === 1 ? '' : 's') + ' — will need a picture' + (p.make.approved ? ' and a clip (you’ll approve the cost)' : '') + '</div><div style="margin-top:4px">🗑 <b>' + removed + '</b> old scene' + (removed === 1 ? '' : 's') + ' removed</div>' +
          (Object.keys(rename).length ? '<div style="margin-top:4px">👥 Renamed: ' + Object.keys(rename).map(function (n) { return esc(rename[n]) + ' → ' + esc(n); }).join(', ') + '</div>' : '') + '</div><p class="muted" style="font-size:13px">You can undo this with “↩ Undo last script update”.</p>' +
          '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn ghost" id="mgX">Cancel</button><button class="btn primary" id="mgGo">✅ Update the scenes</button></div>');
        $('#mgX', s2).onclick = function () { s2.remove(); res(false); };
        $('#mgGo', s2).onclick = function () { s2.remove(); res(true); };
      });
      if (!ok) return null;
      try { localStorage.setItem(undoKey(), JSON.stringify({ brief: p.brief, plan: p.plan, frames: p.frames, make: p.make })); } catch (e) { /* undo not available in this browser */ }
      // rebuild
      var fr = p.frames, mk = p.make, out = [], frames = {}, maps = {}, sigs = mk.approved && mk.approved.sigs, ns2 = {};
      SCENE_MAPS.forEach(function (k) { maps[k] = {}; });
      order.forEach(function (o, j) {
        var sc;
        if (o.scene) sc = o.scene;
        else { sc = old[o.old]; sc.script = o.script || sc.script; if (fr[String(o.old)]) frames[String(j)] = fr[String(o.old)]; SCENE_MAPS.forEach(function (k) { if (mk[k] && mk[k][o.old] != null) maps[k][j] = mk[k][o.old]; }); if (sigs && sigs[o.old]) ns2[j] = sigs[o.old]; }
        (sc.lines || []).forEach(function (l) { Object.keys(rename).forEach(function (n) { if (l.who === rename[n]) l.who = n; }); });
        sc.cast = (sc.cast || []).map(function (n) { var back = Object.keys(rename).filter(function (k) { return rename[k] === n; })[0]; return back || n; });
        sc.n = j + 1; out.push(sc);
      });
      p.brief.script = text; p.plan.scenes = out; p.plan.cast = castOut; p.plan.locations = locOut; p.frames = frames;
      if (np.reveal && np.reveal.tagline) p.plan.reveal = np.reveal;
      mk.castImgs = castImgs; mk.castVoices = Object.assign({}, castVoices); mk.locImgs = locImgs; mk.groupImgs = {};
      SCENE_MAPS.forEach(function (k) { if (mk[k]) mk[k] = maps[k]; }); if (sigs) mk.approved.sigs = ns2;
      p.plan.storyCheck = null;
      mark(); paintLen(); loadImgs(); paintPane();
      if (fresh.length) { X.toast('⏳ Writing picture prompts for ' + fresh.length + ' new scene' + (fresh.length === 1 ? '' : 's') + '…'); try { await refreshPrompts(fresh.map(function (i) { return i + 1; })); mark(); } catch (x) { X.toast(x.message); } }
      X.toast('Scenes updated ✅ — ' + kept + ' kept, ' + fresh.length + ' new'); paintPane();
      return true;
    }
    function undoScript() {
      var snap; try { snap = JSON.parse(localStorage.getItem(undoKey()) || 'null'); } catch (e) { snap = null; }
      if (!snap) return X.toast('Nothing to undo');
      if (!confirm('Put the script and scenes back to how they were before the last update?')) return;
      p.brief = snap.brief; p.plan = snap.plan; p.frames = snap.frames; p.make = snap.make;
      try { localStorage.removeItem(undoKey()); } catch (e) { /* ignore */ }
      mark(); paintLen(); loadImgs(); paintPane(); X.toast('↩ Back to the previous version');
    }
    async function setPic(i, dataUrl) {
      var r = await X.api('app-img', { image: dataUrl });
      p.frames[String(i)] = r.imgId; imgs[r.imgId] = null; mark(); if (tab === 'board') paintPane(); loadImgs();
    }
    async function makePic(i, btn) {
      var s = p.plan.scenes[i]; if (!s) return;
      if (btn) { btn.disabled = true; btn.textContent = '🎨 Creating…'; }
      if (!s.imagePrompt) { if (!s.visual) { X.toast('Describe what we see in this scene first'); if (btn) { btn.disabled = false; btn.textContent = '🎨 Create'; } return; } try { await refreshPrompts([i + 1]); } catch (x) { X.toast(x.message); if (btn) { btn.disabled = false; btn.textContent = '🎨 Create'; } return; } }
      try { var rf = await HQVmake.sceneRefs(p, s, X.api); var r = await X.api('app-picture', { kind: 'frame', prompt: s.imagePrompt + ' ' + rf.words + (p.plan.lookbook.style ? ' Style: ' + p.plan.lookbook.style + '.' : ''), aspect: aspect(p), refImgIds: rf.ids, refLabels: rf.labels }); await setPic(i, await shrink(r.image)); }
      catch (x) { if (btn) { X.toast(x.message); btn.disabled = false; btn.textContent = '🎨 Create'; } else throw x; }
    }

    // ── texts for copy & pack ──
    function hook() { return p.plan.strategy.hooks[p.plan.strategy.chosenHook] || ''; }
    function scriptText() {
      var t = 0;
      return [p.plan.title, 'Hook: ' + hook(), ''].concat(p.plan.scenes.map(function (s, i) {
        var a = t; t += Number(s.seconds) || 0;
        return 'SCENE ' + (i + 1) + ' — ' + s.title + ' (' + a + 's–' + t + 's)\n  VO: ' + (s.vo || '—') + '\n  On screen: ' + (s.onScreen || '—') + '\n  SFX: ' + (s.sfx || '—') + '\n  Transition: ' + (s.transition || '—');
      })).join('\n');
    }
    function screenplayText() {
      var cast = p.plan.cast || [];
      return [p.plan.title.toUpperCase(), (p.plan.concept && p.plan.concept.logline) || '', '', 'CAST'].concat(cast.map(function (c) { return '  ' + c.name + ' — ' + c.role + (c.personality ? ' (' + c.personality + ')' : ''); })).concat(['']).concat(p.plan.scenes.map(function (s, i) {
        return (i + 1) + '. ' + (s.heading || s.title).toUpperCase() + '   [' + (BEATS[s.beat] || '').replace(/^\S+\s/, '') + ' · ' + s.seconds + 's]\n' + s.visual + (s.camera ? '\n(' + s.camera + (s.shot ? ', ' + s.shot : '') + ')' : '') + '\n' +
          (s.lines || []).map(function (l) { return '\n          ' + l.who.toUpperCase() + (l.emotion ? '\n        (' + l.emotion + ')' : '') + '\n    ' + l.text; }).join('') + (s.sfx ? '\n\nSFX: ' + s.sfx : '') + '\n';
      })).concat(['', 'BRAND REVEAL: ' + ((p.plan.reveal || {}).tagline || '')]).join('\n');
    }
    function promptsText() {
      var lb = p.plan.lookbook;
      return ['DZINE PROMPTS — ' + p.plan.title, '', '1) CONSISTENT CHARACTER — character sheet prompt:', lb.characterSheetPrompt, '', 'Character: ' + lb.character, 'Wardrobe: ' + lb.wardrobe, 'Setting: ' + lb.setting, 'Palette: ' + lb.palette, 'Lighting: ' + lb.lighting, 'Style: ' + lb.style, 'Negative prompt: ' + lb.negative, '']
        .concat(p.plan.scenes.map(function (s, i) {
          return '— SCENE ' + (i + 1) + ': ' + s.title + ' (' + s.seconds + 's · ' + (s.model || 'Kling') + ' · ' + s.clipSeconds + 's clip' + (s.character ? ' · use consistent character' : '') + (s.lipSync ? ' · LIP SYNC' : '') + ')\nStart frame (Text to Image):\n' + s.imagePrompt + '\n\nMotion (Image to Video):\n' + s.videoPrompt + '\n';
        })).join('\n');
    }
    function srt() {
      var t = 0, n = 0, out = [];
      function ts(x) { var ms = Math.round(x * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return [h, m, s].map(function (v) { return String(v).padStart(2, '0'); }).join(':') + ',' + String(ms % 1000).padStart(3, '0'); }
      p.plan.scenes.forEach(function (s) { var a = t; t += Number(s.seconds) || 0; if (s.vo) { n++; out.push(n + '\n' + ts(a) + ' --> ' + ts(t - 0.05) + '\n' + s.vo.replace(/\[pause\]/gi, '').trim() + '\n'); } });
      return out.join('\n');
    }
    // ── 🎬 Dzine + CapCut pack: one folder per character / place, one sheet per scene, labelled voice lines ──
    function safe(n) { return String(n || 'x').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'x'; }
    function nn(i) { return String(i + 1).padStart(2, '0'); }
    function castFile(k) { return nn(k) + '-' + safe(p.plan.cast[k].name); }
    function locFile(k) { return nn(k) + '-' + safe(p.plan.locations[k].name); }
    function lineId(i, who, k) { return nn(i) + '-' + String(k + 1).padStart(2, '0') + '-' + safe(who); }
    function vName(v) { return window.HQVmake && HQVmake.voiceName ? HQVmake.voiceName(p, v) : v; }
    function dzinePack() {
      var files = {}, cast = p.plan.cast || [], locs = p.plan.locations || [], prods = p.brief.products || [], mk = p.make || {};
      var name = p.brief.forWho === 'auntietobi' ? 'Auntie Tobi' : (p.brief.business || 'the business');
      files['00-START-HERE.txt'] = ['🎬 ' + p.plan.title + ' — Dzine + CapCut pack', 'For: ' + name + ' · ' + totalSecs(p) + 's · ' + p.plan.scenes.length + ' scenes · ' + aspect(p), '',
        'HOW TO MAKE IT (in this order)',
        '1. DZINE · Characters — for each person in /characters: upload their photo (or use the prompt in their .txt) and save them as a Consistent Character with the same name.',
        '2. DZINE · Places — /places has one photo per place. Add the matching one as an image reference for every scene there (or paste its description) so the room always looks the same.',
        '3. DZINE · Start frames — open /scenes/scene-01.txt etc. Use the storyboard picture (storyboard/scene-NN.jpg) as the start frame, or make one with the START FRAME prompt and the right characters selected.',
        '4. DZINE · Clips — Image to Video with the MOTION prompt and the model shown. Save each clip as scene-NN.mp4 (the name is on each sheet).',
        '5. VOICES — ' + (Object.keys(mk.lines || {}).length ? '/voices has an AI voice file for every line, named like 03-01-Wife (scene 3, line 1).' : 'make each line in 05-voice-lines.txt in ElevenLabs (voice IDs are listed) and name the files exactly as shown, e.g. 03-01-Wife (scene 3, line 1).'),
        '6. DZINE · Lip sync — scenes marked LIP SYNC: lip sync that clip with its voice file.',
        '7. CAPCUT — follow 07-editing-guide.txt: clips in order, trim each to the scene seconds, add the voice files under their scene, import captions.srt, add music low under the voices, end with the brand card. Export 1080×1920, 30fps.',
        '', 'Tick things off in 10-checklist.txt (or the ✅ Checklist tab in HQ).'].join('\n');
      if (D) files['02-screenplay.txt'] = screenplayText();
      cast.forEach(function (c, k) {
        var lines = []; p.plan.scenes.forEach(function (sc, i) { (sc.lines || []).forEach(function (l) { if (l.who === c.name) lines.push('Scene ' + (i + 1) + ': ' + l.text); }); });
        files['characters/' + castFile(k) + '.txt'] = [c.name.toUpperCase() + ' — ' + c.role, 'Personality: ' + (c.personality || ''), 'Look: ' + c.description, 'Outfit (same in every scene): ' + (c.outfit || ''), 'Voice: ' + vName(window.HQVmake ? HQVmake.castVoiceFor(p, c.name) : '') + (c.voiceHint ? ' — ' + c.voiceHint : ''), '', 'DZINE character prompt:', c.sheetPrompt || '', '', 'Photo: ' + (mk.castImgs && mk.castImgs[k] ? castFile(k) + '.jpg' : '(none yet — make one in HQ 🎭 Story or use the prompt)'), '', 'Their lines:'].concat(lines).join('\n');
      });
      locs.forEach(function (l, k) { files['places/' + locFile(k) + '.txt'] = [l.name.toUpperCase(), 'Fixed look: ' + l.description, '', 'Prompt for an empty establishing shot:', l.sheetPrompt || '', '', 'Scenes here: ' + p.plan.scenes.map(function (sc, i) { return sc.location === l.name ? i + 1 : null; }).filter(Boolean).join(', ')].join('\n'); });
      var voiceTxt = ['VOICE LINES — make one file per line, named exactly as the label', '', 'VOICES:'].concat(['Narrator'].concat(cast.map(function (c) { return c.name; })).map(function (w) { return '  ' + w + ': ' + vName(window.HQVmake ? HQVmake.castVoiceFor(p, w) : ''); })).concat(['']);
      p.plan.scenes.forEach(function (sc, i) {
        var ci = (sc.cast || []).map(function (n2) { for (var k = 0; k < cast.length; k++) if (cast[k].name === n2) return n2 + ' → characters/' + castFile(k) + '.jpg'; return n2; });
        var lk = -1; for (var k2 = 0; k2 < locs.length; k2++) if (locs[k2].name === sc.location) lk = k2;
        var lines = (sc.lines || []).map(function (l, k) { var id = lineId(i, l.who, k); voiceTxt.push(id + '  ' + l.who + (l.emotion ? ' (' + l.emotion + ')' : '') + ': ' + l.text); return '  ' + id + '  ' + l.who + (l.emotion ? ' (' + l.emotion + ')' : '') + ': “' + l.text + '”'; });
        var look = (sc.cast || []).map(function (n2) { var c = cast.filter(function (x) { return x.name === n2; })[0]; return c ? c.name + ': ' + c.description + (c.outfit ? ', wearing ' + c.outfit : '') + '.' : ''; }).join(' ');
        var place = lk >= 0 ? 'Place: the same ' + locs[lk].name + ' — ' + locs[lk].description + '.' : '';
        files['scenes/scene-' + nn(i) + '.txt'] = ['SCENE ' + nn(i) + ' of ' + p.plan.scenes.length + ' — ' + (sc.heading || sc.title) + ' (' + sc.seconds + 's)' + (sc.beat ? '  [' + sc.beat + ']' : ''),
          'Place: ' + (sc.location || '—') + (lk >= 0 ? ' → places/' + locFile(lk) + '.jpg' : ''), 'Characters: ' + (ci.join(', ') || '—'), 'Product shown: ' + (sc.product ? 'yes → products/' : 'no'),
          'Storyboard picture: ' + (p.frames[String(i)] ? 'storyboard/scene-' + nn(i) + '.jpg (use as the start frame)' : '(none — make it in Dzine with the prompt below)'), '',
          'WHAT WE SEE: ' + (sc.visual || ''), 'SHOT / CAMERA: ' + [sc.shot, sc.camera].filter(Boolean).join(' · '), '', 'DIALOGUE:', lines.length ? lines.join('\n') : '  (no dialogue)',
          'LIP SYNC: ' + (sc.lipSync && lines.length ? 'yes — lip sync this clip with ' + lineId(i, sc.lines[0].who, 0) : 'no'), 'SOUND EFFECT: ' + (sc.sfx || '—'), 'ON-SCREEN TEXT: ' + (sc.onScreen || '—'), '',
          'DZINE — START FRAME (Text to Image, select the consistent characters' + (lk >= 0 ? ' and add the place photo' : '') + '):', [sc.imagePrompt || sc.visual, place, look].filter(Boolean).join(' '), '',
          'DZINE — MOTION (Image to Video · ' + (sc.model || 'Kling') + ' · ' + (sc.clipSeconds || 5) + 's clip):', sc.videoPrompt || '', '', 'SAVE THE CLIP AS: scene-' + nn(i) + '.mp4'].join('\n');
      });
      files['05-voice-lines.txt'] = voiceTxt.join('\n');
      files['10-checklist.txt'] = checklistItems().map(function (x, i) { return (p.done.indexOf(i) >= 0 ? '[x] ' : '[ ] ') + x; }).join('\n');
      return files;
    }
    function checklistItems() {
      if (D || !(p.plan.checklist || []).length) return ['HQ: screenplay checked and final', 'HQ: character photos made (🎭 Story)', 'HQ: place photos made (🎭 Story)', 'HQ: storyboard pictures made', 'HQ: pack downloaded',
        'Dzine: consistent characters saved', 'Dzine: start frames ready for every scene', 'Dzine: every clip made and saved as scene-NN.mp4', 'Voices: every line made and named (03-01-Wife…)', 'Dzine: lip sync done for LIP SYNC scenes',
        'CapCut: clips in order and trimmed', 'CapCut: voices placed under their scenes', 'CapCut: captions.srt imported', 'CapCut: music and sound effects added', 'CapCut: brand reveal / end card', 'Exported 1080×1920 30fps', 'Posted with the caption from 08-post.txt'];
      return p.plan.checklist;
    }
    function packText() {
      var b = p.brief, st = p.plan.strategy, v = p.plan.voice, m = p.plan.music, o = p.plan.post;
      return {
        '00-README.txt': ['🎥 ' + p.plan.title, 'For: ' + (b.forWho === 'auntietobi' ? 'Auntie Tobi' : b.business) + ' · ' + b.length + 's · ' + (PLATFORMS[b.platform] || '') + ' · goal: ' + (GOALS[b.goal] || ''), '', 'HOW TO MAKE IT', '1. Dzine: create the consistent character (04-dzine-prompts.txt, step 1).', '2. Dzine: make each start frame (Text to Image), then animate it (Image to Video) with the model shown.', '3. ElevenLabs: record each voiceover line (05-voiceover.txt).', '4. Dzine: Lip Sync the talking scenes with their voiceover line.', '5. CapCut: assemble with 07-editing-guide.txt, import captions.srt, add music (06-music.txt).', '6. Post with 08-post.txt.', '', 'Storyboard pictures are in /storyboard.'].join('\n'),
        '01-strategy.txt': ['HOOK: ' + hook(), 'Other hooks:\n- ' + st.hooks.join('\n- '), 'Framework: ' + st.framework, 'Angle: ' + st.angle, 'Emotion: ' + st.emotion, 'CTA: ' + st.cta, 'Why it works: ' + st.whyItWorks].join('\n\n'),
        '02-script.txt': scriptText(),
        '03-storyboard.txt': p.plan.scenes.map(function (s, i) { return 'SCENE ' + (i + 1) + ' — ' + s.title + ' (' + s.seconds + 's)\nShot: ' + s.shot + '\nCamera: ' + s.camera + '\nWhat we see: ' + s.visual + '\nOn screen: ' + s.onScreen + '\nPicture: storyboard/scene-' + String(i + 1).padStart(2, '0') + '.jpg'; }).join('\n\n'),
        '04-dzine-prompts.txt': promptsText(),
        '05-voiceover.txt': ['Direction: ' + v.direction, 'ElevenLabs: ' + v.elevenlabs, '', v.script, '', 'LINE BY LINE:'].concat(p.plan.scenes.map(function (s, i) { return 'Scene ' + (i + 1) + ' (' + s.seconds + 's): ' + (s.vo || '—'); })).join('\n'),
        '06-music.txt': ['Mood: ' + m.mood, 'Tempo: ' + m.bpm, 'Search terms:\n- ' + (m.search || []).join('\n- '), 'Trending sound: ' + m.trending, 'Sound effects:\n- ' + (m.sfx || []).join('\n- ')].join('\n\n'),
        '07-editing-guide.txt': (p.plan.editing || []).map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n'),
        '08-post.txt': [o.caption, '', o.hashtags, '', 'End card: ' + o.endCard, 'Pinned comment: ' + o.pinnedComment, 'Best time: ' + o.bestTime].join('\n'),
        'captions.srt': srt(),
      };
    }
    function slug() { return String(p.plan.title || 'video-ad').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video-ad'; }
    function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
    function progress(f, label) { q('#veProg').classList.remove('hidden'); q('#veProgT').textContent = label; q('#veProgB').style.width = Math.round(f * 100) + '%'; }

    // ── animatic ──
    function loadImgs() {
      Object.keys(p.frames).forEach(function (k) {
        var id = p.frames[k]; if (imgs[id]) return;
        var im = new Image(); im.onload = function () { imgs[id] = im; }; im.src = frameSrc(id); imgs[id] = imgs[id] || null;
      });
    }
    function sceneAt(T) { var t = 0; for (var i = 0; i < p.plan.scenes.length; i++) { var d = Number(p.plan.scenes[i].seconds) || 0; if (T < t + d) return { i: i, t: T - t, d: d }; t += d; } return { i: p.plan.scenes.length - 1, t: 99, d: 1 }; }
    function wrapText(c, text, maxW) { var words = String(text || '').split(/\s+/), lines = [], l = ''; words.forEach(function (w) { var tt = l ? l + ' ' + w : w; if (c.measureText(tt).width > maxW && l) { lines.push(l); l = w; } else l = tt; }); if (l) lines.push(l); return lines; }
    function drawScene(c, w, h, i, t) {
      var s = p.plan.scenes[i]; if (!s) return;
      var f = p.frames[String(i)], im = f && imgs[f];
      if (f && !(f in imgs)) loadImgs();
      if (im) { var z = 1 + 0.06 * Math.min(1, t / Math.max(1, s.seconds)), k = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z; c.drawImage(im, (w - im.naturalWidth * k) / 2, (h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); }
      else {
        var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1C2E4D'); g.addColorStop(1, '#0F1E36'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,.55)'; c.font = '600 ' + Math.round(w * 0.04) + 'px "DM Sans", sans-serif'; c.textAlign = 'left';
        wrapText(c, s.visual || s.title, w * 0.84).slice(0, 8).forEach(function (ln, k) { c.fillText(ln, w * 0.08, h * 0.22 + k * w * 0.06); });
      }
      // scene tag
      c.font = '700 ' + Math.round(w * 0.03) + 'px "DM Sans", sans-serif'; c.textAlign = 'left'; var tag = 'Scene ' + (i + 1) + ' · ' + s.seconds + 's', tw = c.measureText(tag).width + w * 0.04;
      c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(w * 0.04, w * 0.04, tw, w * 0.06); c.fillStyle = '#fff'; c.fillText(tag, w * 0.06, w * 0.084);
      // on-screen text (big, TikTok style), pops in
      if (s.onScreen) {
        var pIn = Math.min(1, t / 0.35), sz = Math.round(w * 0.075);
        c.save(); c.globalAlpha = pIn; c.font = '800 ' + sz + 'px "Poppins","DM Sans",sans-serif'; c.textAlign = 'center';
        var lines = wrapText(c, s.onScreen, w * 0.82), y0 = h * 0.42 - (lines.length - 1) * sz * 0.6 + (1 - pIn) * 20;
        lines.forEach(function (ln, k) { var lw = c.measureText(ln).width; c.fillStyle = '#FFFFFF'; c.fillRect(w / 2 - lw / 2 - sz * 0.25, y0 + k * sz * 1.2 - sz * 0.9, lw + sz * 0.5, sz * 1.15); c.fillStyle = '#0F1E36'; c.fillText(ln, w / 2, y0 + k * sz * 1.2); });
        c.restore();
      }
      // subtitles (voiceover)
      if (s.vo) {
        var fs = Math.round(w * 0.042); c.font = '700 ' + fs + 'px "DM Sans",sans-serif'; c.textAlign = 'center';
        var sub = wrapText(c, s.vo.replace(/\[pause\]/gi, ''), w * 0.86).slice(0, 4), yb = h * 0.86 - (sub.length - 1) * fs * 1.25;
        sub.forEach(function (ln, k) {
          var lw = c.measureText(ln).width, y = yb + k * fs * 1.3;
          c.fillStyle = 'rgba(0,0,0,.62)'; c.beginPath(); if (c.roundRect) c.roundRect(w / 2 - lw / 2 - fs * 0.35, y - fs * 0.95, lw + fs * 0.7, fs * 1.3, fs * 0.3); else c.rect(w / 2 - lw / 2 - fs * 0.35, y - fs * 0.95, lw + fs * 0.7, fs * 1.3); c.fill();
          c.fillStyle = '#FFFFFF'; c.fillText(ln, w / 2, y);
        });
      }
    }
    function drawAt(c, w, h, T) {
      var a = sceneAt(T); c.clearRect(0, 0, w, h); drawScene(c, w, h, a.i, a.t);
      if (a.i > 0 && a.t < 0.3) { c.save(); c.globalAlpha = 1 - a.t / 0.3; drawScene(c, w, h, a.i - 1, (Number(p.plan.scenes[a.i - 1].seconds) || 1)); c.restore(); }
    }
    function frameLoop() {
      if (closed) return;
      var T = playing ? (performance.now() - t0) / 1000 : 0.9, total = totalSecs(p);
      if (playing && T >= total) { playing = false; q('#vePlay').textContent = '▶ Play'; T = 0.9; }
      drawAt(ctx, cv.width, cv.height, T);
      raf = requestAnimationFrame(frameLoop);
    }
    q('#vePlay').onclick = function () { playing = !playing; t0 = performance.now(); this.textContent = playing ? '⏹ Stop' : '▶ Play'; };
    q('#veMp4').onclick = async function () {
      if (!window.HQCar || !HQCar.encode) return X.toast('Video maker not loaded');
      var btn = this; btn.disabled = true; playing = false;
      try {
        await Promise.all(Object.keys(p.frames).map(function (k) { return new Promise(function (ok) { var id = p.frames[k]; if (imgs[id]) return ok(); var im = new Image(); im.onload = function () { imgs[id] = im; ok(); }; im.onerror = ok; im.src = frameSrc(id); }); }));
        var w = 1080, h = aspect(p) === '4:5' ? 1350 : 1920, total = totalSecs(p);
        var v = await HQCar.encode(w, h, total, function (c, T) { drawAt(c, w, h, T); }, function (f, tt) { progress(f / tt, 'Making the animatic… ' + Math.round(f / tt * 100) + '%'); });
        download(new Blob([v.data], { type: v.mime }), slug() + '-animatic.' + v.ext);
        progress(1, v.instagramReady ? 'Done ✅ — saved to Downloads.' : 'Done — saved as a format some apps may not open. For MP4 use Chrome or Edge on a laptop.');
      } catch (x) { progress(0, '⚠️ ' + (x.message || 'Couldn’t make the video')); }
      btn.disabled = false;
    };
    async function addFile(zip, url, name) {
      var r = await fetch(url, url.indexOf('/') === 0 ? { credentials: 'same-origin' } : {}); if (!r.ok) return;
      var bl = await r.blob(), ty = bl.type || '', ext = /png/.test(ty) ? 'png' : /webp/.test(ty) ? 'webp' : /jpe?g/.test(ty) ? 'jpg' : /mpeg|mp3/.test(ty) ? 'mp3' : /wav/.test(ty) ? 'wav' : /ogg|opus/.test(ty) ? 'ogg' : /mp4|m4a|aac/.test(ty) ? 'm4a' : (String(url).split('?')[0].split('.').pop() || 'bin').slice(0, 4);
      zip.file(name + '.' + ext, bl);
    }
    async function refreshVoiceBtn() {
      var b = q('#veVoices'); if (!b || !window.HQVmake) return;
      try { await HQVmake.loadSettings(X.api); var t = HQVmake.voiceFilesTodo(p); b.textContent = t.todo.length ? '🎙️ Make the voice files (' + t.todo.length + ' lines, about £' + t.gbp.toFixed(2) + ')' : '✅ Voice files ready (' + Object.keys(p.make.lines || {}).reduce(function (n, k) { return n + (p.make.lines[k] || []).length; }, 0) + ' lines)'; b.disabled = !t.todo.length; } catch (x) { b.textContent = '🎙️ Make the voice files'; }
    }
    q('#veVoices').onclick = async function () {
      var btn = this; btn.disabled = true;
      try { var n = await HQVmake.makeVoiceFiles(X, p, function (f, t) { progress(f, t); }); mark(); await save(); progress(1, '✅ ' + n + ' voice file' + (n === 1 ? '' : 's') + ' made — they’re in the pack (/voices) and in Make the film.'); }
      catch (x) { progress(0, '⚠️ ' + x.message); }
      refreshVoiceBtn();
    };
    refreshVoiceBtn();
    q('#vePack').onclick = async function () {
      if (!window.JSZip) return X.toast('Zip maker not loaded');
      var btn = this; btn.disabled = true;
      try {
        if (dirty) await save();
        var zip = new JSZip(), t = Object.assign(packText(), dzinePack()); delete t['00-README.txt'];
        Object.keys(t).forEach(function (k) { zip.file(k, t[k]); });
        var mk = p.make || {}, jobs = [];
        (p.plan.cast || []).forEach(function (c, k) { if (mk.castImgs && mk.castImgs[k]) jobs.push([frameSrc(mk.castImgs[k]), 'characters/' + castFile(k)]); });
        (p.plan.locations || []).forEach(function (l, k) { if (mk.locImgs && mk.locImgs[k]) jobs.push([frameSrc(mk.locImgs[k]), 'places/' + locFile(k)]); });
        (p.brief.products || []).forEach(function (id, k) { jobs.push([frameSrc(id), 'products/product-' + (k + 1)]); });
        if (p.brief.logo) jobs.push([frameSrc(p.brief.logo), 'logo']);
        p.plan.scenes.forEach(function (sc, i) { ((mk.lines || {})[i] || []).forEach(function (l, k) { if (l.url) jobs.push([l.url, 'voices/' + lineId(i, l.who, k)]); }); });
        for (var j = 0; j < jobs.length; j++) { progress(j / (jobs.length + 1) * 0.5, 'Adding photos and voices… ' + (j + 1) + ' of ' + jobs.length); try { await addFile(zip, jobs[j][0], jobs[j][1]); } catch (e) { /* skip one that won’t load */ } }
        var ks = Object.keys(p.frames);
        for (var k = 0; k < ks.length; k++) {
          progress(0.5 + k / (ks.length + 1) * 0.45, 'Adding storyboard pictures…');
          var r = await fetch(frameSrc(p.frames[ks[k]]), { credentials: 'same-origin' }); if (r.ok) zip.file('storyboard/scene-' + String(+ks[k] + 1).padStart(2, '0') + '.jpg', await r.blob());
        }
        progress(0.95, 'Zipping…');
        download(await zip.generateAsync({ type: 'blob' }), slug() + '-production-pack.zip');
        progress(1, 'Done ✅ — saved to Downloads.');
      } catch (x) { progress(0, '⚠️ ' + (x.message || 'Couldn’t make the pack')); }
      btn.disabled = false;
    };
    q('#veReplan').onclick = function () {
      var dir = prompt('What should change? (e.g. "make it funnier", "focus on wedding cakes", "use a man as the main character")', '');
      if (dir == null) return;
      if (!confirm(D ? 'Rewrite the whole story? The screenplay, prompts, character photos and storyboard pictures will be replaced.' : 'Re-plan the whole ad? Your current script, prompts and storyboard pictures will be replaced.')) return;
      var s = X.sheet('<h2>🔄 Re-planning…</h2><div id="rpProg" style="margin-top:10px"></div><div class="err hidden" id="rpErr"></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="rpX">Close</button></div>');
      $('#rpX', s).onclick = function () { s.remove(); };
      (D ? runDrama(p.brief, dir, $('#rpProg', s), false, { id: p.id, status: p.status, make: p.make }) : runPlan(p.brief, dir, $('#rpProg', s), false, { id: p.id, status: p.status, make: p.make })).then(function (np) {
        s.remove(); closed = true; cancelAnimationFrame(raf); ov.remove(); document.body.style.overflow = ''; editor(np, true);
      }, function (x) { $('#rpErr', s).textContent = x.message; $('#rpErr', s).classList.remove('hidden'); });
    };
    q('#veTitle').oninput = function () { p.plan.title = this.value; mark(); };
    q('#veStatus').onchange = function () { p.status = this.value; mark(); };
    q('#veX').onclick = async function () {
      if (dirty) await save();
      closed = true; cancelAnimationFrame(raf); ov.remove(); document.body.style.overflow = ''; view();
    };
    $$('#veTabs [data-tab]', ov).forEach(function (b) { b.onclick = function () { tab = b.dataset.tab; paintPane(); }; });
    paintPane(); paintLen(); loadImgs();
    raf = requestAnimationFrame(frameLoop);
    if (fresh) { mark(); save(); }
    else q('#veSaved').textContent = 'Saved ✓';
  }

  window.HQVad = { init: init, view: view };
})();
