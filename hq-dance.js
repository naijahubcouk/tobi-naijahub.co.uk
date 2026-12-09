/*
 * Auntie Tobi HQ — 💃 Dance video, made by fal.ai's Wan 2.2 Animate.
 * Upload a dance video (2–30 s) → pick who dances (Auntie Tobi, one of your 👥 Characters, or a picture) →
 *   🔁 Swap the dancer: same background and camera, the dancer becomes your character, or
 *   🎬 Their moves, my scene: your character's picture becomes the scene and does the dance.
 * The video goes straight from the browser to fal's storage (the key stays on the server), the job runs on fal,
 * HQ checks on it and shows the result → download / ✅ Finished videos. Cost goes on the Video AI monthly cap.
 *
 * HQ calls HQDance.init({ api, sheet, toast, esc }) once, then HQDance.view() for the #dance page.
 */
(function () {
  'use strict';
  var X = null, D = null, CHARS = [], POLL = null;
  var RATE = { '480p': 0.04, '580p': 0.06, '720p': 0.08 }, USD_GBP = 0.79, LS = 'hq-dance-job';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s); }
  function state() {
    if (!D) { D = { mode: 'replace', res: '580p', who: 'tobi', file: null, name: '', secs: 0, fps: 30, pic: null, picUrl: '', job: null, url: '', kept: false };
      try { var j = JSON.parse(localStorage.getItem(LS) || 'null'); if (j && j.job) { D.job = j.job; D.name = j.name || ''; D.secs = j.secs || 0; D.url = j.url || ''; } } catch (e) {} }
    return D;
  }
  function save() { try { if (D.job) localStorage.setItem(LS, JSON.stringify({ job: D.job, name: D.name, secs: D.secs, url: D.url })); else localStorage.removeItem(LS); } catch (e) {} }
  function cost() { var billed = D.secs * D.fps / 16, usd = billed * RATE[D.res]; return { usd: usd, gbp: usd * USD_GBP }; }
  function msg(t, bad) { var m = $('#dnMsg'); if (m) { m.textContent = t || ''; m.style.color = bad ? '#B42318' : ''; } }

  function view() {
    state();
    $('#ttl').textContent = '💃 Dance video';
    $('#topRight').innerHTML = '';
    draw();
    if (window.HQChars) window.HQChars.load().then(function (l) { CHARS = (l || []).filter(function (c) { return c.img; }); if ($('#dnWho')) draw(); }).catch(function () {});
    if (D.job && !D.url) poll();
  }
  function draw() {
    var c = cost(), busy = !!(D.job && !D.url);
    $('#view').innerHTML = '<div id="dnRoot" style="max-width:820px"><style>#dnRoot .card{margin-bottom:12px}#dnRoot label{display:block}.dn-opt{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.dn-opt button{flex:1;min-width:220px;text-align:left;padding:10px 12px;display:block;white-space:normal;height:auto;line-height:1.3}.dn-opt small{display:block;font-weight:400;opacity:.8;margin-top:2px}.dn-who{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}.dn-who button{width:100px;padding:6px;border-radius:12px;text-align:center;font-size:12px;display:flex;flex-direction:column;align-items:center;white-space:normal;height:auto;line-height:1.2;overflow:hidden}.dn-who img{width:80px;height:96px;object-fit:cover;border-radius:8px;display:block;margin:0 auto 4px;background:#EEE}</style>' +
      '<div class="card" style="background:#FFFBEF;border-color:#F2C14E"><b>💃 Put Auntie Tobi (or anyone) into a dance video</b><div class="muted" style="font-size:13px;margin-top:4px">Made by fal.ai’s Wan 2.2 Animate — every move and expression is copied onto your character. It takes a few minutes, and the cost goes on your Video AI monthly budget.</div></div>' +
      '<div class="card"><b>1 · The dance video</b><div class="row" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><label class="btn ghost" style="margin:0;cursor:pointer">🎞️ Choose the video<input type="file" id="dnVid" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov" hidden></label><span class="muted" style="font-size:13px">' + (D.name ? '✅ ' + esc(D.name) + (D.secs ? ' · ' + D.secs.toFixed(1) + ' s' : '') : '2–30 seconds, one dancer, whole body in view') + '</span></div>' +
        '<div class="muted" style="font-size:12px;margin-top:6px">Only use dance videos you made or have permission to use, and don’t put a real person’s face on without their OK.</div></div>' +
      '<div class="card"><b>2 · Who dances</b><div class="muted" style="font-size:12.5px;margin-top:2px">A front-facing, full-body picture works best.</div><div class="dn-who" id="dnWho">' +
        whoBtn('tobi', '/tobi-avatar.png', 'Auntie Tobi') +
        CHARS.map(function (ch) { return whoBtn(ch.img, '/.netlify/functions/studio-hq?img=' + encodeURIComponent(ch.img), ch.name || 'Character'); }).join('') +
        (D.pic ? whoBtn('pic', D.picUrl, 'My picture') : '') +
        '<label class="btn ghost" style="width:96px;margin:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:12px;font-size:12px;min-height:126px">🖼️<span style="margin-top:4px">Upload a picture</span><input type="file" id="dnPic" accept="image/jpeg,image/png,image/webp" hidden></label></div></div>' +
      '<div class="card"><b>3 · Style</b><div class="dn-opt">' +
        '<button class="btn ' + (D.mode === 'replace' ? 'primary' : 'ghost') + '" data-mode="replace">🔁 Swap the dancer<small>Same background and camera — the dancer becomes your character.</small></button>' +
        '<button class="btn ' + (D.mode === 'move' ? 'primary' : 'ghost') + '" data-mode="move">🎬 Their moves, my scene<small>Your character’s picture becomes the scene and does the dance.</small></button></div></div>' +
      '<div class="card"><b>4 · Quality & cost</b><div class="row" style="gap:10px;margin-top:8px;flex-wrap:wrap;align-items:center"><select id="dnRes">' + ['480p', '580p', '720p'].map(function (r) { return '<option value="' + r + '"' + (D.res === r ? ' selected' : '') + '>' + r + (r === '480p' ? ' — cheapest' : r === '720p' ? ' — sharpest' : ' — good balance') + '</option>'; }).join('') + '</select>' +
        '<select id="dnFps"><option value="30"' + (D.fps === 30 ? ' selected' : '') + '>Filmed at 30 fps (most phones)</option><option value="60"' + (D.fps === 60 ? ' selected' : '') + '>Filmed at 60 fps</option><option value="24"' + (D.fps === 24 ? ' selected' : '') + '>Filmed at 24/25 fps</option></select></div>' +
        '<div style="margin-top:8px;font-size:14px">' + (D.secs ? 'About <b>£' + c.gbp.toFixed(2) + '</b> (≈ $' + c.usd.toFixed(2) + ') for ' + D.secs.toFixed(1) + ' seconds.' : 'Choose the video to see the cost.') + '</div>' +
        '<div class="muted" style="font-size:12px;margin-top:4px">fal charges by frames (frames ÷ 16 × the rate), so a 60 fps video costs twice as much — choose 30 fps in your phone camera if you can.</div></div>' +
      '<div class="card"><b>5 · Make it</b><div class="row" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="dnGo"' + (busy ? ' disabled' : '') + '>🎬 Make the dance video</button>' + (D.job ? '<button class="btn link" id="dnNew">➕ Start a new one</button>' : '') + '<span class="muted" id="dnMsg" style="font-size:13px"></span></div>' +
        '<div class="muted" style="font-size:12px;margin-top:6px">You can leave this page while it’s being made — come back to 💃 Dance video and it will pick up where it left off. The AI video usually comes back without sound: add the song inside Instagram or TikTok.</div><div id="dnOut" style="margin-top:10px"></div></div></div>';
    bind(); if (busy) msg('⏳ Your dance video is being made…'); if (D.url) showOut();
  }
  function whoBtn(id, src, name) { return '<button class="btn ' + (D.who === id ? 'primary' : 'ghost') + '" data-who="' + esc(id) + '"><img src="' + esc(src) + '" alt="">' + esc(name) + '</button>'; }
  function bind() {
    $('#dnVid').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return;
      if (f.size > 200e6) return X.toast('That video is too big — fal takes up to 200 MB.');
      var v = document.createElement('video'); v.preload = 'metadata'; v.src = URL.createObjectURL(f);
      v.onloadedmetadata = function () { var s = v.duration; if (!(s >= 2) || s > 30.5) { X.toast('Please use a dance video between 2 and 30 seconds — trim it first.'); return; } D.file = f; D.name = f.name; D.secs = s; draw(); };
      v.onerror = function () { X.toast('Couldn’t open that video — try an MP4 or MOV.'); };
    };
    $$('[data-who]').forEach(function (b) { b.onclick = function () { D.who = b.dataset.who; draw(); }; });
    $('#dnPic').onchange = function () { var f = this.files && this.files[0]; if (!f) return; if (f.size > 5e6) return X.toast('Please use a picture under 5 MB.'); D.pic = f; D.picUrl = URL.createObjectURL(f); D.who = 'pic'; draw(); };
    $$('[data-mode]').forEach(function (b) { b.onclick = function () { D.mode = b.dataset.mode; draw(); }; });
    $('#dnRes').onchange = function () { D.res = this.value; draw(); };
    $('#dnFps').onchange = function () { D.fps = +this.value; draw(); };
    $('#dnGo').onclick = go;
    if ($('#dnNew')) $('#dnNew').onclick = function () { if (POLL) clearTimeout(POLL); D.job = null; D.url = ''; D.kept = false; D.out = null; save(); draw(); };
  }
  // ⬆️ straight to fal's storage, with progress
  function upload(file, pct) {
    return X.api('dn-up', { name: file.name, type: file.type || 'video/mp4' }).then(function (u) {
      return new Promise(function (ok, bad) {
        var x = new XMLHttpRequest(); x.open('PUT', u.uploadUrl); x.setRequestHeader('Content-Type', u.type);
        x.upload.onprogress = function (e) { if (e.lengthComputable && pct) pct(Math.round(e.loaded / e.total * 100)); };
        x.onload = function () { if (x.status >= 200 && x.status < 300) ok(u.fileUrl); else bad(new Error('The upload didn’t finish (' + x.status + ') — please try again.')); };
        x.onerror = function () { bad(new Error('The upload didn’t go through — check your connection and try again.')); };
        x.send(file);
      });
    });
  }
  async function go() {
    if (!D.file) return msg('🎞️ Choose the dance video first.', true);
    if (D.who === 'pic' && !D.pic) return msg('🖼️ Upload the picture first.', true);
    var c = cost(), b = $('#dnGo');
    if (!confirm('Make this dance video with fal.ai for about £' + c.gbp.toFixed(2) + '?')) return;
    b.disabled = true;
    try {
      msg('⬆️ Uploading the video… 0%');
      var videoUrl = await upload(D.file, function (p) { msg('⬆️ Uploading the video… ' + p + '%'); });
      var body = { videoUrl: videoUrl, mode: D.mode, res: D.res, seconds: D.secs, fps: D.fps };
      if (D.who === 'pic') { msg('⬆️ Uploading the picture…'); body.imageUrl = await upload(D.pic); } else body.imgId = D.who;
      msg('🎬 Starting…');
      var r = await X.api('dn-go', body);
      D.job = r.job; D.url = ''; D.kept = false; save(); X.toast('🎬 Started — it usually takes a few minutes');
      draw(); poll();
    } catch (e) { msg('⚠️ ' + e.message, true); b.disabled = false; }
  }
  function poll() {
    if (POLL) clearTimeout(POLL); if (!D.job || D.url) return;
    var t0 = Date.now();
    var tick = function () {
      X.api('dn-st', { jobs: [D.job] }).then(function (r) {
        var s = r.results && r.results[0] || {};
        if (s.status === 'COMPLETED' && s.url) { D.url = s.url; save(); if ($('#dnRoot')) { draw(); X.toast('💃 Your dance video is ready'); } keep(); return; }
        if (s.status === 'ERROR') { var e = s.error || 'Something went wrong'; D.job = null; save(); if ($('#dnRoot')) { draw(); msg('⚠️ fal.ai couldn’t make it: ' + e, true); } return; }
        var mins = Math.floor((Date.now() - t0) / 60000);
        msg(s.status === 'IN_QUEUE' ? '⏳ Waiting in fal’s queue' + (s.position != null ? ' (position ' + s.position + ')' : '') + '…' : '🎬 Making your dance video… ' + (mins ? mins + ' min so far' : ''));
        POLL = setTimeout(tick, 10000);
      }).catch(function (e) { msg('⚠️ ' + e.message + ' — trying again…', true); POLL = setTimeout(tick, 20000); });
    };
    tick();
  }
  function showOut() {
    var el = $('#dnOut'); if (!el || !D.url) return;
    el.innerHTML = '<video src="' + esc(D.url) + '" controls playsinline style="width:100%;max-width:320px;border-radius:12px;display:block;background:#111"></video>' +
      '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><a class="btn primary" href="' + esc(D.url) + '" download="auntie-tobi-dance.mp4" target="_blank" rel="noopener">⬇️ Download MP4</a></div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:6px" id="dnKeep">' + (D.kept ? '✅ Kept in <b>✅ Finished videos</b>.' : '') + '</div>';
  }
  // ✅ keep a copy in Finished videos (fal's link only lasts a while)
  function keep() {
    if (D.kept || !D.url || !window.HQFinished) return;
    var k = function (t) { var e = $('#dnKeep'); if (e) e.innerHTML = t; };
    k('✅ Keeping it in Finished videos…');
    fetch(D.url).then(function (r) { if (!r.ok) throw new Error('download ' + r.status); return r.blob(); }).then(function (blob) {
      return thumbOf(blob).then(function (th) { return window.HQFinished.keep({ tool: 'dn', name: 'Dance · ' + (D.name || 'video').replace(/\.[a-z0-9]+$/i, '').slice(0, 50), secs: Math.round(D.secs), caption: '' }, blob, th, function (p) { k('✅ Keeping it in Finished videos… ' + p + '%'); }); });
    }).then(function () { D.kept = true; k('✅ Kept in <b>✅ Finished videos</b>.'); })
      .catch(function (e) { k('⚠️ Couldn’t keep a copy in HQ (' + e.message + ') — download it now, fal’s link expires.'); });
  }
  function thumbOf(blob) {
    return new Promise(function (ok) {
      var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(blob);
      v.onloadeddata = function () { v.currentTime = Math.min(1, v.duration / 2); };
      v.onseeked = function () { try { var c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); ok(window.HQFinished.thumb(c)); } catch (e) { ok(null); } };
      v.onerror = function () { ok(null); }; setTimeout(function () { ok(null); }, 8000);
    });
  }
  function init(x) { X = x; }
  window.HQDance = { init: init, view: view };
})();
