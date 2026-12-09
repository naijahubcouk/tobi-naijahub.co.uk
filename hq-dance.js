/*
 * Auntie Tobi HQ — 💃 Dance video. Free, runs on this computer: no paid service.
 * Upload a dance video → Google's free MediaPipe body tracking (loaded once from the CDN) reads the moves → either
 *   💃 a cartoon Auntie Tobi (paper-puppet style) does the dance over a background you choose, or
 *   🎭 the real dancer is cut out onto a new background and Auntie Tobi's face follows their head.
 * Preview → 1080×1920 (or 1080×1440) MP4 made in the browser (WebCodecs + mp4-muxer) → download / ✅ Finished videos.
 *
 * HQ calls HQDance.init({ api, sheet, toast, esc }) once, then HQDance.view() for the #dance page.
 */
(function () {
  'use strict';
  var X = null, W = 1080, FPS = 30, MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  var MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  var CHARS = [], D = null, PL = null, TS = 0, VID = null, FACE = {}, BGIMG = null, PAT = {}, RUN = 0;
  var BGS = [['green', '🟩 Auntie Tobi green'], ['gold', '🟨 Gold'], ['cream', '🤍 Cream studio'], ['night', '🌙 Night party'], ['pink', '🌸 Pink'], ['blur', '🎞️ The original video, blurred'], ['orig', '🎞️ The original video'], ['pic', '🖼️ My picture']];
  var SKIN = [['#8D5524', 'Brown'], ['#5C3A21', 'Deep brown'], ['#C68642', 'Light brown']];
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s); }
  function prog(t) { var p = $('#dnProg'); if (p) p.textContent = t || ''; }
  function H() { return D.shape === '34' ? 1440 : 1920; }
  function state() { if (!D) D = { mode: 'cartoon', bg: 'green', shape: '916', sound: true, face: 'tobi', faceSize: 1, dress: '#0B7A43', pat: '#F2B632', skin: '#8D5524', name: '', frames: null, dur: 0, out: null }; return D; }

  // ───── 🦴 body tracking (free, on this computer) ─────
  async function tracker() {
    if (PL) return PL;
    prog('⬇️ Getting the free body tracker ready (first time only, about 15 MB)…');
    var m = await import(MP + '/vision_bundle.mjs');
    var fs = await m.FilesetResolver.forVisionTasks(MP + '/wasm');
    var mk = function (dg) { return m.PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate: dg }, runningMode: 'VIDEO', numPoses: 1, outputSegmentationMasks: true, minPoseDetectionConfidence: 0.4, minTrackingConfidence: 0.4 }); };
    try { PL = await mk('GPU'); } catch (e) { PL = await mk('CPU'); }
    prog(''); return PL;
  }
  var AC = null, ACX = null;   // a small copy of the frame for tracking: faster, and the cut-out mask comes back small
  function small(v) {
    var aw = 384, ah = Math.round(aw * v.videoHeight / v.videoWidth);
    if (!AC) { AC = document.createElement('canvas'); ACX = AC.getContext('2d', { willReadFrequently: true }); }
    if (AC.width !== aw || AC.height !== ah) { AC.width = aw; AC.height = ah; }
    ACX.drawImage(v, 0, 0, aw, ah); return AC;
  }
  function detect(v, withMask) {
    var r = PL.detectForVideo(small(v), (TS = Math.max(TS + 1, Math.round(performance.now()))));
    var lm = r.landmarks && r.landmarks[0] ? r.landmarks[0].map(function (p) { return [p.x, p.y, p.visibility == null ? 1 : p.visibility]; }) : null, mask = null;
    if (withMask && r.segmentationMasks && r.segmentationMasks[0]) { var mk = r.segmentationMasks[0]; mask = { w: mk.width, h: mk.height, a: mk.getAsFloat32Array().slice() }; }
    if (r.segmentationMasks) r.segmentationMasks.forEach(function (m) { try { m.close(); } catch (e) {} });
    return { lm: lm, mask: mask };
  }
  function seek(v, t) { return new Promise(function (ok) { if (Math.abs(v.currentTime - t) < 0.001) return ok(); var done = function () { v.removeEventListener('seeked', done); ok(); }; v.addEventListener('seeked', done); v.currentTime = t; setTimeout(done, 3000); }); }
  // 🔍 read every move once; the cartoon is drawn from these (smoothed so it doesn't shake)
  async function readMoves() {
    var v = VID, my = ++RUN; await tracker(); v.pause();
    var n = Math.max(1, Math.floor(v.duration * FPS)), out = [], prev = null;
    for (var f = 0; f < n; f++) {
      if (my !== RUN) return;
      await seek(v, Math.min(v.duration - 0.01, f / FPS));
      var lm = detect(v, false).lm;
      if (lm && prev) lm = lm.map(function (p, k) { var q = prev[k]; if (p[2] < 0.3 && q) return [q[0], q[1], p[2]]; return [q[0] + (p[0] - q[0]) * 0.6, q[1] + (p[1] - q[1]) * 0.6, p[2]]; });
      if (!lm) lm = prev; out.push(lm); if (lm) prev = lm;
      if (f % 10 === 0) { prog('🔍 Reading the moves… ' + Math.round(f / n * 100) + '%'); await new Promise(function (ok) { setTimeout(ok, 0); }); }
    }
    var first = out.findIndex(function (x) { return !!x; }); if (first < 0) throw new Error('No dancer found in that video — try one with a single person, whole body in view.');
    for (var k = 0; k < first; k++) out[k] = out[first];
    D.frames = out; D.dur = v.duration; prog(''); await seek(v, 0);
  }

  // ───── drawing ─────
  function fit(v) { var h = H(), s = Math.max(W / v.videoWidth, h / v.videoHeight); return { s: s, x: (W - v.videoWidth * s) / 2, y: (h - v.videoHeight * s) / 2, w: v.videoWidth * s, h: v.videoHeight * s }; }
  function pt(lm, k, F) { return [F.x + lm[k][0] * F.w, F.y + lm[k][1] * F.h]; }
  function bgDraw(cx, v, F) {
    var h = H(), g;
    if (D.bg === 'pic' && BGIMG) { var s = Math.max(W / BGIMG.naturalWidth, h / BGIMG.naturalHeight); cx.drawImage(BGIMG, (W - BGIMG.naturalWidth * s) / 2, (h - BGIMG.naturalHeight * s) / 2, BGIMG.naturalWidth * s, BGIMG.naturalHeight * s); return; }
    if (D.bg === 'orig' || D.bg === 'blur') { cx.save(); if (D.bg === 'blur') cx.filter = 'blur(28px) brightness(0.8)'; cx.drawImage(v, F.x, F.y, F.w, F.h); cx.restore(); return; }
    var C = { green: ['#0E8C50', '#04381F'], gold: ['#F7C948', '#C98A0B'], cream: ['#FFF8EA', '#EBDDC3'], night: ['#2B1055', '#0B0420'], pink: ['#FF9EC7', '#C2357A'] }[D.bg] || ['#0E8C50', '#04381F'];
    g = cx.createRadialGradient(W / 2, h * 0.42, 60, W / 2, h * 0.5, h * 0.8); g.addColorStop(0, C[0]); g.addColorStop(1, C[1]); cx.fillStyle = g; cx.fillRect(0, 0, W, h);
    cx.save(); cx.globalAlpha = D.bg === 'cream' ? 0.08 : 0.1; cx.fillStyle = D.bg === 'cream' ? '#0B7A43' : '#FFFFFF';   // soft Ankara-style dots
    for (var y = 40; y < h; y += 120) for (var x = (y / 120) % 2 ? 100 : 40; x < W; x += 120) { cx.beginPath(); cx.arc(x, y, 14, 0, 7); cx.fill(); }
    cx.restore();
    if (D.bg === 'cream') { cx.fillStyle = 'rgba(0,0,0,0.06)'; cx.beginPath(); cx.ellipse(W / 2, h * 0.9, W * 0.42, 50, 0, 0, 7); cx.fill(); }
  }
  function pattern(cx) {   // the Ankara print on her outfit
    var key = D.dress + D.pat; if (PAT[key]) return PAT[key];
    var c = document.createElement('canvas'); c.width = c.height = 64; var p = c.getContext('2d');
    p.fillStyle = D.dress; p.fillRect(0, 0, 64, 64); p.fillStyle = D.pat; p.beginPath(); p.arc(16, 16, 9, 0, 7); p.fill(); p.beginPath(); p.arc(48, 48, 9, 0, 7); p.fill();
    p.strokeStyle = D.pat; p.lineWidth = 3; p.beginPath(); p.arc(48, 16, 6, 0, 7); p.stroke(); p.beginPath(); p.arc(16, 48, 6, 0, 7); p.stroke();
    p.fillStyle = 'rgba(0,0,0,.25)'; p.beginPath(); p.arc(16, 16, 3, 0, 7); p.fill(); p.beginPath(); p.arc(48, 48, 3, 0, 7); p.fill();
    PAT[key] = cx.createPattern(c, 'repeat'); return PAT[key];
  }
  function faceImg() {
    var src = D.face === 'tobi' ? '/tobi-face-512.png' : D.face; if (!src) return null;
    var f = FACE[src]; if (!f) { f = FACE[src] = { im: new Image(), ok: false }; f.im.onload = function () { f.ok = true; }; f.im.src = src; }
    return f.ok ? f.im : null;
  }
  function head(cx, c, r, ang) {   // a round face picture, turned with the head
    var im = faceImg(); cx.save(); cx.translate(c[0], c[1]); cx.rotate(ang);
    cx.beginPath(); cx.arc(0, 0, r + r * 0.07, 0, 7); cx.fillStyle = '#FFFFFF'; cx.fill();
    cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.clip();
    if (im) { var tb = D.face === 'tobi', s = Math.max(2 * r / im.naturalWidth, 2 * r / im.naturalHeight) * (tb ? 1.45 : 1.05), fx = tb ? 0.5 : 0.5, fy = tb ? 0.4 : 0.45;   // Auntie Tobi's picture: zoom in on her face and gele
      cx.drawImage(im, -im.naturalWidth * s * fx, -im.naturalHeight * s * fy, im.naturalWidth * s, im.naturalHeight * s); }
    else { cx.fillStyle = D.skin; cx.fillRect(-r, -r, 2 * r, 2 * r); }
    cx.restore();
  }
  function limb(cx, a, b, w, col) { cx.strokeStyle = col; cx.lineWidth = w; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); }
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function headOf(lm, F) {   // where the head is, how big, and its tilt — from the ears, eyes and nose
    var le = pt(lm, 7, F), re = pt(lm, 8, F), nose = pt(lm, 0, F), ls = pt(lm, 11, F), rs = pt(lm, 12, F), sw = Math.max(20, dist(ls, rs));
    var ew = dist(le, re), c = mid(mid(le, re), nose), r = Math.max(ew * 0.95, sw * 0.42) * D.faceSize;
    var e1 = pt(lm, 2, F), e2 = pt(lm, 5, F), ang = Math.atan2(e1[1] - e2[1], e1[0] - e2[0]); if (Math.abs(ang) > Math.PI / 2) ang += Math.PI; ang = Math.max(-0.7, Math.min(0.7, ang));
    return { c: [c[0], c[1] - r * 0.12], r: r, ang: ang };
  }
  function cartoon(cx, lm, F) {
    var P = function (k) { return pt(lm, k, F); }, ls = P(11), rs = P(12), lh = P(23), rh = P(24), u = Math.max(30, dist(ls, rs)), skin = D.skin, dark = 'rgba(0,0,0,0.28)';
    var lk = P(25), rk = P(26), la = P(27), ra = P(28), lf = P(31), rf = P(32), sh = mid(ls, rs), hp = mid(lh, rh);
    // legs and shoes
    [[lh, lk, la, lf], [rh, rk, ra, rf]].forEach(function (L) { limb(cx, L[0], L[1], u * 0.3, skin); limb(cx, L[1], L[2], u * 0.25, skin);
      cx.save(); cx.fillStyle = '#1B1B1B'; cx.translate(L[2][0], L[2][1]); cx.rotate(Math.atan2(L[3][1] - L[2][1], L[3][0] - L[2][0])); cx.beginPath(); cx.ellipse(u * 0.12, 0, u * 0.24, u * 0.11, 0, 0, 7); cx.fill(); cx.restore(); });
    // the dress: shoulders → hips → a flared hem around the knees
    var dir = [hp[0] - sh[0], hp[1] - sh[1]], len = Math.max(1, Math.hypot(dir[0], dir[1])), dn = [dir[0] / len, dir[1] / len], side = [-dn[1], dn[0]];
    var hw = Math.max(dist(lh, rh) * 0.75, u * 0.42), hemD = Math.max(dist(hp, mid(lk, rk)) * 1.05, u * 0.9), hemW = hw * 1.75, hem = [hp[0] + dn[0] * hemD, hp[1] + dn[1] * hemD];
    var s1 = [sh[0] + side[0] * u * 0.62, sh[1] + side[1] * u * 0.62], s2 = [sh[0] - side[0] * u * 0.62, sh[1] - side[1] * u * 0.62];
    var w1 = [hp[0] + side[0] * hw * 0.85, hp[1] + side[1] * hw * 0.85], w2 = [hp[0] - side[0] * hw * 0.85, hp[1] - side[1] * hw * 0.85];
    var h1 = [hem[0] + side[0] * hemW, hem[1] + side[1] * hemW], h2 = [hem[0] - side[0] * hemW, hem[1] - side[1] * hemW];
    cx.save(); cx.beginPath(); cx.moveTo(s1[0], s1[1]); cx.quadraticCurveTo(w1[0] + side[0] * u * 0.05, (s1[1] + w1[1]) / 2, w1[0], w1[1]); cx.lineTo(h1[0], h1[1]);
    cx.quadraticCurveTo(hem[0] + dn[0] * u * 0.25, hem[1] + dn[1] * u * 0.25, h2[0], h2[1]); cx.lineTo(w2[0], w2[1]); cx.quadraticCurveTo(w2[0] - side[0] * u * 0.05, (s2[1] + w2[1]) / 2, s2[0], s2[1]); cx.closePath();
    cx.fillStyle = pattern(cx); cx.fill(); cx.lineWidth = Math.max(3, u * 0.03); cx.strokeStyle = dark; cx.stroke();
    cx.strokeStyle = D.pat; cx.lineWidth = u * 0.07; cx.beginPath(); cx.moveTo(w1[0], w1[1]); cx.lineTo(w2[0], w2[1]); cx.stroke(); cx.restore();   // a belt
    // neck
    limb(cx, sh, [sh[0] - dn[0] * u * 0.25, sh[1] - dn[1] * u * 0.25], u * 0.22, skin);
    // arms: puffed sleeve, then skin
    [[ls, P(13), P(15)], [rs, P(14), P(16)]].forEach(function (A) {
      var el = mid(A[0], A[1]); limb(cx, A[1], A[2], u * 0.23, skin); cx.fillStyle = skin; cx.beginPath(); cx.arc(A[2][0], A[2][1], u * 0.17, 0, 7); cx.fill();
      limb(cx, el, A[1], u * 0.24, skin); limb(cx, A[0], el, u * 0.44, dark); limb(cx, A[0], el, u * 0.4, pattern(cx));
    });
    var hd = headOf(lm, F); head(cx, [hd.c[0], hd.c[1] - u * 0.08], Math.max(hd.r * 1.3, u * 0.82) * D.faceSize, hd.ang);   // a big, friendly cartoon head
  }
  var MC = null, MCX = null, PC = null, PCX = null;
  function cutout(cx, v, F, mask) {   // the real dancer, cut out with the tracker's mask
    if (!mask) { cx.drawImage(v, F.x, F.y, F.w, F.h); return; }
    if (!MC) { MC = document.createElement('canvas'); MCX = MC.getContext('2d'); PC = document.createElement('canvas'); PCX = PC.getContext('2d'); }
    if (MC.width !== mask.w || MC.height !== mask.h) { MC.width = mask.w; MC.height = mask.h; }
    var id = MCX.createImageData(mask.w, mask.h), a = mask.a, d = id.data;
    for (var i = 0; i < a.length; i++) { var m = (a[i] - 0.35) / 0.3; d[i * 4 + 3] = m <= 0 ? 0 : m >= 1 ? 255 : m * 255; }
    MCX.putImageData(id, 0, 0);
    if (PC.width !== W || PC.height !== H()) { PC.width = W; PC.height = H(); }
    PCX.clearRect(0, 0, PC.width, PC.height); PCX.drawImage(v, F.x, F.y, F.w, F.h);
    PCX.globalCompositeOperation = 'destination-in'; PCX.filter = 'blur(2px)'; PCX.drawImage(MC, F.x, F.y, F.w, F.h); PCX.filter = 'none'; PCX.globalCompositeOperation = 'source-over';
    cx.save(); cx.shadowColor = 'rgba(0,0,0,.35)'; cx.shadowBlur = 30; cx.drawImage(PC, 0, 0); cx.restore();
  }
  function frame(cx, v, f, live) {
    var F = fit(v), lm = D.frames ? D.frames[Math.min(D.frames.length - 1, Math.max(0, f))] : null, h = H();
    cx.clearRect(0, 0, W, h);
    if (D.mode === 'cartoon') { bgDraw(cx, v, F); if (lm) cartoon(cx, lm, F); }
    else {
      var r = live || D.bg !== 'orig' ? detect(v, D.bg !== 'orig') : { lm: lm, mask: null }; if (!r.lm) r.lm = lm;
      bgDraw(cx, v, F); if (D.bg !== 'orig') cutout(cx, v, F, r.mask); else cx.drawImage(v, F.x, F.y, F.w, F.h);
      if (D.faceOn !== false && r.lm) { var hd = headOf(r.lm, F); head(cx, hd.c, hd.r * 0.88, hd.ang); }
    }
    cx.save(); cx.font = '700 30px Poppins, Arial, sans-serif'; cx.fillStyle = 'rgba(255,255,255,.85)'; cx.textAlign = 'right'; cx.shadowColor = 'rgba(0,0,0,.4)'; cx.shadowBlur = 8; if (D.handle !== false) cx.fillText('@auntietobi_uk', W - 34, h - 40); cx.restore();
  }

  // ───── page ─────
  function view() {
    state();
    $('#ttl').textContent = '💃 Dance video';
    $('#topRight').innerHTML = '';
    draw();
    if (window.HQChars) window.HQChars.load().then(function (l) { CHARS = l || []; if ($('#dnFace')) draw(); }).catch(function () {});
  }
  function draw() {
    var h = H(), ok = !!VID, read = !!D.frames, chars = CHARS;
    $('#view').innerHTML = '<div id="dnRoot" style="max-width:1100px"><style>#dnRoot .card{margin-bottom:12px}#dnRoot label{display:block}.dn-grid{display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap}.dn-col{flex:1;min-width:300px}.dn-pv{flex:none;width:300px;position:sticky;top:10px}.dn-pv canvas{width:300px;border-radius:14px;background:#111;display:block}.dn-seg button{margin:0 6px 6px 0}</style>' +
      '<div class="card" style="background:#FFFBEF;border-color:#F2C14E"><b>💃 Turn any dance into an Auntie Tobi video — free</b><div class="muted" style="font-size:13px;margin-top:4px">Everything happens on this computer with free body tracking — no paid service. Works best with one dancer, whole body in view, filmed on a phone (up to 60 seconds).</div></div>' +
      '<div class="dn-grid"><div class="dn-col">' +
        '<div class="card"><b>1 · Your dance video</b><div class="row" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><label class="btn ghost" style="margin:0;cursor:pointer">🎞️ Choose the video<input type="file" id="dnVid" accept="video/*,.mp4,.mov,.webm" hidden></label><span class="muted" style="font-size:13px">' + (D.name ? '✅ ' + esc(D.name) + (D.dur ? ' · ' + D.dur.toFixed(1) + 's' : '') : '') + '</span></div>' +
          (ok && !read ? '<button class="btn primary" id="dnRead" style="margin-top:8px">🔍 Read the moves</button>' : '') + (read ? '<div class="muted" style="font-size:12.5px;margin-top:6px">✅ Moves read — ' + D.frames.length + ' frames.</div>' : '') +
          '<div class="muted" style="font-size:12px;margin-top:6px">Only use dance videos you made or have permission to use.</div></div>' +
        '<div class="card"><b>2 · Style</b><div class="dn-seg" style="margin-top:8px"><button class="btn ' + (D.mode === 'cartoon' ? 'primary' : 'ghost') + '" data-mode="cartoon">💃 Cartoon Auntie Tobi dances it</button><button class="btn ' + (D.mode === 'cutout' ? 'primary' : 'ghost') + '" data-mode="cutout">🎭 Keep the dancer, change the look</button></div>' +
          '<div class="muted" style="font-size:12.5px">' + (D.mode === 'cartoon' ? 'A cartoon Auntie Tobi copies every move.' : 'The real dancer is cut out onto a new background, and Auntie Tobi’s face follows their head.') + '</div></div>' +
        '<div class="card"><b>3 · Character</b><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center"><select id="dnFace"><option value="tobi"' + (D.face === 'tobi' ? ' selected' : '') + '>👵🏾 Auntie Tobi’s face</option>' +
          chars.filter(function (c) { return c.img; }).map(function (c) { var u = '/.netlify/functions/studio-hq?img=' + encodeURIComponent(c.img); return '<option value="' + esc(u) + '"' + (D.face === u ? ' selected' : '') + '>👤 ' + esc(c.name || 'Character') + '</option>'; }).join('') +
          (D.face && D.face !== 'tobi' && D.face.indexOf('blob:') === 0 ? '<option value="' + esc(D.face) + '" selected>🖼️ My picture</option>' : '') + '</select>' +
          '<label class="btn ghost sm" style="margin:0;cursor:pointer">🖼️ Use a face picture<input type="file" id="dnFaceUp" accept="image/*" hidden></label>' +
          '<label style="margin:0">Face size <input type="range" id="dnFs" min="70" max="160" step="5" value="' + Math.round(D.faceSize * 100) + '"></label>' +
          (D.mode === 'cutout' ? '<label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" id="dnFaceOn"' + (D.faceOn !== false ? ' checked' : '') + ' style="width:auto"> Put the face on the dancer</label>' : '') + '</div>' +
          (D.mode === 'cartoon' ? '<div class="row" style="gap:12px;margin-top:10px;flex-wrap:wrap;align-items:center"><label style="margin:0;display:flex;gap:6px;align-items:center">👗 Dress <input type="color" id="dnDr" value="' + D.dress + '" style="width:44px;height:34px;padding:0"></label><label style="margin:0;display:flex;gap:6px;align-items:center">Print <input type="color" id="dnPt" value="' + D.pat + '" style="width:44px;height:34px;padding:0"></label>' +
            '<select id="dnSk">' + SKIN.map(function (o) { return '<option value="' + o[0] + '"' + (D.skin === o[0] ? ' selected' : '') + '>Skin: ' + o[1] + '</option>'; }).join('') + '</select></div>' : '') + '</div>' +
        '<div class="card"><b>4 · Background</b><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center"><select id="dnBg">' + BGS.filter(function (b) { return D.mode === 'cartoon' ? b[0] !== 'orig' : true; }).map(function (b) { return '<option value="' + b[0] + '"' + (D.bg === b[0] ? ' selected' : '') + '>' + b[1] + '</option>'; }).join('') + '</select>' +
          '<label class="btn ghost sm" style="margin:0;cursor:pointer">🖼️ Upload a background<input type="file" id="dnBgUp" accept="image/*" hidden></label></div></div>' +
        '<div class="card"><b>5 · Make it</b><div class="row" style="gap:10px;margin-top:8px;flex-wrap:wrap;align-items:center"><select id="dnSh"><option value="916"' + (D.shape !== '34' ? ' selected' : '') + '>📐 9:16 Reels / TikTok</option><option value="34"' + (D.shape === '34' ? ' selected' : '') + '>📐 3:4 portrait</option></select>' +
          '<label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" id="dnSnd"' + (D.sound ? ' checked' : '') + ' style="width:auto"> Keep the original sound</label><label style="margin:0;display:flex;gap:6px;align-items:center"><input type="checkbox" id="dnHd"' + (D.handle !== false ? ' checked' : '') + ' style="width:auto"> @auntietobi_uk</label></div>' +
          '<div class="muted" style="font-size:12px;margin-top:4px">Trending songs can get muted — you can untick the sound and add the song inside Instagram or TikTok instead.</div>' +
          '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn ghost" id="dnPlay"' + (read ? '' : ' disabled') + '>▶️ Play preview</button><button class="btn primary" id="dnGo"' + (read ? '' : ' disabled') + '>🎬 Make the video</button></div><div id="dnOut" style="margin-top:10px"></div></div>' +
        '<div class="muted" id="dnProg" style="margin:4px 0 12px"></div>' +
      '</div><div class="dn-pv"><canvas id="dnCv" width="' + W + '" height="' + h + '"></canvas><div class="muted" style="font-size:12px;text-align:center;margin-top:6px">Preview</div></div></div></div>';
    bind(); still(); if (D.out) showOut();
  }
  async function still() {   // the preview picture
    var c = $('#dnCv'); if (!c) return; var cx = c.getContext('2d');
    if (!VID || !VID.videoWidth) { cx.fillStyle = '#1B1B1B'; cx.fillRect(0, 0, W, H()); cx.fillStyle = 'rgba(255,255,255,.6)'; cx.font = '600 46px Poppins, Arial'; cx.textAlign = 'center'; cx.fillText('🎞️ Choose a dance video', W / 2, H() / 2); cx.textAlign = 'left'; return; }
    if (D.mode === 'cutout' || !D.frames) { try { await tracker(); } catch (e) {} }
    var f = Math.round(VID.currentTime * FPS); if (PL) frame(cx, VID, f, true); else cx.drawImage(VID, 0, 0, W, H());
    if (!faceImg()) setTimeout(function () { if ($('#dnCv')) still(); }, 400);
  }
  function bind() {
    $('#dnVid').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return; if (f.size > 300e6) return X.toast('That video is too big — please use one under 300 MB.');
      var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(f);
      v.onloadeddata = function () { if (v.duration > 61) { X.toast('Please use a video up to 60 seconds — trim it first.'); return; } VID = v; D.file = f; D.name = f.name; D.dur = v.duration; D.frames = null; D.out = null; draw(); go(); };
      v.onerror = function () { X.toast('Couldn’t open that video — try an MP4.'); };
    };
    var go = function () { var b = $('#dnRead'); if (b) b.disabled = true; readMoves().then(function () { draw(); X.toast('✅ Moves read — press ▶️ Play preview'); }).catch(function (e) { prog('⚠️ ' + e.message); var b2 = $('#dnRead'); if (b2) b2.disabled = false; }); };
    if ($('#dnRead')) $('#dnRead').onclick = go;
    $$('[data-mode]').forEach(function (b) { b.onclick = function () { D.mode = b.dataset.mode; if (D.mode === 'cartoon' && D.bg === 'orig') D.bg = 'blur'; draw(); }; });
    $('#dnFace').onchange = function () { D.face = this.value; still(); };
    $('#dnFaceUp').onchange = function () { var f = this.files && this.files[0]; if (!f) return; D.face = URL.createObjectURL(f); draw(); };
    $('#dnFs').oninput = function () { D.faceSize = this.value / 100; still(); };
    if ($('#dnFaceOn')) $('#dnFaceOn').onchange = function () { D.faceOn = this.checked; still(); };
    if ($('#dnDr')) { $('#dnDr').oninput = function () { D.dress = this.value; still(); }; $('#dnPt').oninput = function () { D.pat = this.value; still(); }; $('#dnSk').onchange = function () { D.skin = this.value; still(); }; }
    $('#dnBg').onchange = function () { D.bg = this.value; if (D.bg === 'pic' && !BGIMG) X.toast('🖼️ Upload a background picture'); still(); };
    $('#dnBgUp').onchange = function () { var f = this.files && this.files[0]; if (!f) return; var im = new Image(); im.onload = function () { BGIMG = im; D.bg = 'pic'; draw(); }; im.src = URL.createObjectURL(f); };
    $('#dnSh').onchange = function () { D.shape = this.value; draw(); };
    $('#dnSnd').onchange = function () { D.sound = this.checked; };
    $('#dnHd').onchange = function () { D.handle = this.checked; still(); };
    $('#dnPlay').onclick = play;
    $('#dnGo').onclick = function () { var b = this; b.disabled = true; make().catch(function (e) { prog('⚠️ ' + e.message); }).then(function () { var b2 = $('#dnGo'); if (b2) b2.disabled = false; }); };
  }
  var PLAYING = false;
  async function play() {
    var b = $('#dnPlay'), c = $('#dnCv'); if (!VID || !c) return;
    if (PLAYING) { PLAYING = false; VID.pause(); b.textContent = '▶️ Play preview'; return; }
    if (D.mode === 'cutout') await tracker();
    PLAYING = true; b.textContent = '⏸️ Stop'; var cx = c.getContext('2d'); VID.muted = !D.sound; await seek(VID, 0); VID.play().catch(function () {});
    var tick = function () { if (!PLAYING || !$('#dnCv')) { VID.pause(); return; } frame(cx, VID, Math.round(VID.currentTime * FPS), true); if (VID.ended) { PLAYING = false; var b2 = $('#dnPlay'); if (b2) b2.textContent = '▶️ Play preview'; return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  // ───── 🎬 the MP4 ─────
  async function soundOf() {
    if (!D.sound || !D.file) return null;
    try {
      var buf = await new (window.AudioContext || window.webkitAudioContext)().decodeAudioData(await D.file.arrayBuffer());
      var n = Math.ceil(buf.duration * 48000), o = new OfflineAudioContext(2, n, 48000), s = o.createBufferSource(); s.buffer = buf; s.connect(o.destination); s.start(); return await o.startRendering();
    } catch (e) { return null; }   // no sound track (or one this browser can't read)
  }
  async function make() {
    if (typeof VideoEncoder !== 'function' || !window.Mp4Muxer) throw new Error('This browser can’t make videos — please use Chrome or Edge on a laptop.');
    PLAYING = false; var v = VID, h = H(); if (D.mode === 'cutout') await tracker(); v.pause(); D.out = null; $('#dnOut').innerHTML = '';
    var vpick = null, tries = ['avc1.640028', 'avc1.4d0028', 'avc1.42002a'];
    for (var i = 0; i < tries.length && !vpick; i++) { try { var r = await VideoEncoder.isConfigSupported({ codec: tries[i], width: W, height: h, bitrate: 8e6, framerate: FPS }); if (r && r.supported) vpick = tries[i]; } catch (e) {} }
    if (!vpick) throw new Error('This browser can’t make MP4 videos — please use Chrome or Edge.');
    prog('🔊 Getting the sound…'); var audio = await soundOf(), aok = false;
    if (audio && typeof AudioEncoder === 'function') { try { var ar = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }); aok = !!(ar && ar.supported); } catch (e) {} }
    var mo = { target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: h, frameRate: FPS }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' };
    if (aok) mo.audio = { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 };
    var mux = new Mp4Muxer.Muxer(mo), failed = null;
    var venc = new VideoEncoder({ output: function (c, m) { mux.addVideoChunk(c, m); }, error: function (e) { failed = e; } });
    venc.configure({ codec: vpick, width: W, height: h, bitrate: 8e6, framerate: FPS, avc: { format: 'avc' } });
    var cv = document.createElement('canvas'); cv.width = W; cv.height = h; var cx = cv.getContext('2d'), N = Math.max(1, Math.floor(v.duration * FPS)), thumb = null;
    for (var f = 0; f < N; f++) {
      if (failed) throw failed;
      await seek(v, Math.min(v.duration - 0.01, f / FPS)); frame(cx, v, f, false);
      if (f === Math.min(N - 1, 15) && window.HQFinished) thumb = window.HQFinished.thumb(cv);
      var vf = new VideoFrame(cv, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); venc.encode(vf, { keyFrame: f % (FPS * 2) === 0 }); vf.close();
      if (f % 10 === 0) { prog('🎬 Making the video… ' + Math.round(f / N * 100) + '%'); var pc = $('#dnCv'); if (pc) pc.getContext('2d').drawImage(cv, 0, 0); await new Promise(function (ok) { setTimeout(ok, 0); }); }
      if (venc.encodeQueueSize > 8) await new Promise(function (ok) { setTimeout(ok, 5); });
    }
    await venc.flush(); venc.close();
    if (aok) {
      prog('🔊 Adding the sound…');
      var aenc = new AudioEncoder({ output: function (c, m) { mux.addAudioChunk(c, m); }, error: function (e) { failed = e; } });
      aenc.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 });
      var AN = Math.min(audio.length, Math.round(N / FPS * 48000)), Lc = audio.getChannelData(0), Rc = audio.getChannelData(1);
      for (var o = 0; o < AN; o += 1024) { var n = Math.min(1024, AN - o), data = new Float32Array(n * 2); data.set(Lc.subarray(o, o + n), 0); data.set(Rc.subarray(o, o + n), n);
        var ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(o / 48000 * 1e6), data: data }); aenc.encode(ad); ad.close(); }
      await aenc.flush(); aenc.close();
    }
    if (failed) throw failed;
    mux.finalize(); prog('');
    D.out = { blob: new Blob([mux.target.buffer], { type: 'video/mp4' }), secs: Math.round(N / FPS), sound: aok, thumb: thumb };
    showOut(); keep();
  }
  function showOut() {
    var o = D.out, el = $('#dnOut'); if (!o || !el) return; var u = o.url || (o.url = URL.createObjectURL(o.blob));
    el.innerHTML = '<video src="' + u + '" controls playsinline style="width:100%;max-width:300px;border-radius:12px;display:block"></video><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><a class="btn primary" href="' + u + '" download="auntie-tobi-dance.mp4">⬇️ Download MP4</a></div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:6px">' + o.secs + ' seconds' + (o.sound ? ' with the original sound' : ' · no sound') + '. <span id="dnKeep"></span></div>';
  }
  function keep() {
    var o = D.out; if (!o || !window.HQFinished) return; var e = $('#dnKeep'); if (e) e.textContent = '✅ Keeping it in Finished videos…';
    window.HQFinished.keep({ tool: 'dn', name: 'Dance · ' + (D.name || 'video').replace(/\.[a-z0-9]+$/i, '').slice(0, 50), secs: o.secs, caption: '' }, o.blob, o.thumb, function (p) { var x = $('#dnKeep'); if (x) x.textContent = '✅ Keeping it in Finished videos… ' + p + '%'; })
      .then(function () { var x = $('#dnKeep'); if (x) x.innerHTML = '✅ Kept in <b>✅ Finished videos</b>.'; })
      .catch(function (err) { var x = $('#dnKeep'); if (x) x.textContent = '⚠️ Couldn’t keep it in HQ (' + err.message + ') — download it now.'; });
  }
  function init(x) { X = x; }
  window.HQDance = { init: init, view: view, _t: { D: function () { return D; }, setVid: function (v, f) { VID = v; state(); D.file = f; D.name = f && f.name || 'test'; D.dur = v.duration; }, readMoves: readMoves, frame: frame, draw: draw, make: make, tracker: tracker } };
})();
