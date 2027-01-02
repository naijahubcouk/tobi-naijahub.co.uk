/*
 * Auntie Tobi HQ — 🎠 Carousel Studio (was 📝 Template Carousel + 🎨 Style Match).
 * Looks: "Auntie Tobi White" (the bold headline template below) or any Style Match look (ready-made, read from
 * screenshots, or ⭐ My styles) — drawn by HQStyle.draw. Every slide can also have a 🖼️ picture and ✨ decorations.
 * The white "bold headline" template: thin green frame, big black capitals with **green** words,
 * and an optional gold brush stroke, in 5 text styles with size controls (whole carousel or per slide). AI (or a quick paste) makes every slide at once,
 * then each slide can be edited with a live preview and downloaded as 1080×1350 PNGs (ZIP).
 *
 * HQ calls HQTpl.init({ api, sheet, toast, esc, S }) once, then HQTpl.view() for the #tcars page.
 */
(function () {
  'use strict';
  var W = 1080, H = 1350;
  var GREEN = '#057A44', FRAME = '#0A8A4C', INK = '#111111', BODY = '#33383F', GOLD = '#E0A21B', GREY = '#8A9099';
  var FH = "'Inter Tight', 'Inter', 'Helvetica Neue', Arial, sans-serif";
  var FB = "'Inter', 'Helvetica Neue', Arial, sans-serif";
  var KINDS = { cover: '🎯 Cover', tip: '📌 Tip / point', quote: '💬 Quote', check: '✅ Checklist', stat: '🔢 Big number', myth: '❌✅ Myth vs fact', question: '❓ Question', steps: '1️⃣ Steps', end: '💚 Save & share', atend: '🏁 Auntie Tobi last slide', atclub: '💼 Business Club last slide', ftlt: '🧵 Keep going (tangle)', ftlp: '🧵 Pick (follow the line)' };
  // what the two boxes mean for each kind of slide
  var LBL = { cover: ['Heading', 'Small text under it (optional)'], tip: ['Heading', 'Body text'], end: ['Heading', 'Small text under it (optional)'], quote: ['The quote', 'Who said it (optional)'], check: ['Title', 'The items — one per line'],
    stat: ['The big number — e.g. £1,500 or 3 in 5', 'What the number means'], myth: ['❌ The myth', '✅ The fact'], question: ['The question', 'Answer options — one per line (optional; leave empty for “Tell us in the comments”)'], steps: ['Title', 'The steps — one per line'], ftlt: ['Text', 'Little emoji under it (optional)'], ftlp: ['Big word — e.g. FOCUS', 'Message'] };
  var EXAMPLE = { quote: ['Hard work in the UK pays — **but rest is not a crime.**', 'Auntie Tobi'], check: ['Before you **move house**', 'Tell the council\nRedirect your post\nUpdate your GP\nTell DVLA your new address'],
    stat: ['£1,500', 'is how much the average family loses a year by not checking their **council tax band**'], myth: ['You must have a **credit card** to build credit in the UK', 'Paying phone, rent and bills on time also builds your credit score'],
    question: ['Which would you choose for **Jollof**?', 'Basmati rice\nLong grain rice\nParboiled rice'], steps: ['How to register with a **GP**', 'Find a GP near you on the NHS website\nFill in the GMS1 form\nTake ID and proof of address\nBook your first check-up'] };
  var X = null;

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function rnd(seed) { var x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }

  // ── text styles (fonts come from Google Fonts in hq.html) ──
  // k = size factor vs Bold Classic; gf/gw/gs = a different font for the **green** words; gi = green words in italics
  var STYLES = {
    classic:   { name: 'Bold Classic',     f: "'Inter Tight', 'Inter', Arial, sans-serif", w: 900, caps: true,  ls: -0.03, lh: 0.98, k: 1 },
    condensed: { name: 'Tall & Condensed', f: "'Anton', 'Inter Tight', Arial, sans-serif", w: 400, caps: true,  ls: 0.004, lh: 1.04, k: 1.12 },
    friendly:  { name: 'Friendly',         f: "'Poppins', Arial, sans-serif",              w: 800, caps: false, ls: -0.02, lh: 1.12, k: 0.92 },
    elegant:   { name: 'Elegant',          f: "'Playfair Display', Georgia, serif",        w: 900, caps: false, ls: 0,     lh: 1.08, k: 0.96, gi: true },
    hand:      { name: 'Handwritten Pop',  f: "'Archivo Black', Arial, sans-serif",        w: 400, caps: true,  ls: -0.01, lh: 1.04, k: 0.84, gf: "'Caveat', cursive", gw: 700, gs: 1.6 }
  };
  function eff(car, sl) {
    var pick = function (v, base) { return v === 'on' ? true : v === 'off' ? false : base; };
    return {
      st: STYLES[sl.style] || STYLES[car.style] || STYLES.classic,
      hs: clamp((Number(car.hs) || 1) * (Number(sl.hs) || 1), 0.4, 2),
      bs: clamp((Number(car.bs) || 1) * (Number(sl.bs) || 1), 0.4, 2),
      brush: pick(sl.brush, car.brush !== false),
      num: pick(sl.num, car.numbers !== false),
    };
  }

  // tidy line breaks: every Enter starts a new sentence with a gap; several Enters still make one gap
  function paras(text) { return String(text || '').replace(/\r/g, '').replace(/^\s+|\s+$/g, '').replace(/[ \t]*\n\s*/g, '\n\n'); }
  // ── heading text: **green** words, line breaks kept ──
  function richWords(text, greenLine) {
    text = paras(text);
    if (greenLine && text.indexOf('\n') < 0) { var gi = text.indexOf('**'); if (gi > 0) text = text.slice(0, gi).replace(/\s+$/, '') + '\n' + text.slice(gi); }
    return text.split('\n').map(function (p) {
      var words = [];
      p.split(/(\*\*[^*]+\*\*)/).forEach(function (part) {
        if (!part) return;
        var g = /^\*\*[^*]+\*\*$/.test(part); if (g) part = part.slice(2, -2);
        part.split(/\s+/).forEach(function (w) { if (w) words.push({ w: w, g: g }); });
      });
      return words;
    });
  }
  function wordFont(ctx, st, size, g) {
    if (g && st.gf) { ctx.font = st.gw + ' ' + Math.round(size * st.gs) + 'px ' + st.gf; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; return; }
    ctx.font = (g && st.gi ? 'italic ' : '') + st.w + ' ' + size + 'px ' + st.f;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (size * st.ls).toFixed(1) + 'px';
  }
  function wtext(st, t) { return st.caps && !(t.g && st.gf) ? t.w.toUpperCase() : t.w; }
  function lineH(st, size, words) {
    var h = size * st.lh;
    if (st.gf && words.some(function (t) { return t.g; })) h = Math.max(h, size * st.gs * 0.86);
    return h;
  }
  function setB(ctx, size, weight) {
    ctx.font = (weight || 500) + ' ' + size + 'px ' + FB;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  // lines carry their own size: a short green last line (cover / end) may shrink a little to stay on one line
  function wrapPara(ctx, st, words, maxW, size) {
    wordFont(ctx, st, size, false);
    var sp = ctx.measureText(' ').width, lines = [], line = [], lw = 0, tooWide = false;
    function push() { lines.push({ words: line, w: lw, size: size, sp: sp, lh: lineH(st, size, line) }); }
    words.forEach(function (t) {
      wordFont(ctx, st, size, t.g);
      var tx = wtext(st, t), ww = ctx.measureText(tx).width; if (ww > maxW) tooWide = true;
      if (line.length && lw + sp + ww > maxW) { push(); line = []; lw = 0; }
      line.push({ w: tx, g: t.g, width: ww }); lw += (line.length > 1 ? sp : 0) + ww;
    });
    if (line.length) push();
    return { lines: lines, tooWide: tooWide };
  }
  function layout(ctx, st, paras, maxW, size, greenLine) {
    var lines = [], tooWide = false;
    paras.forEach(function (words, pi) {
      if (!words.length) { if (pi) lines.push({ words: [], w: 0, size: size, sp: 0, lh: size * st.lh * 0.75 }); return; }   // empty line = half-line gap
      var r = wrapPara(ctx, st, words, maxW, size);
      var shortGreen = greenLine && pi === paras.length - 1 && paras.length > 1 && words.length <= 4 && words.every(function (t) { return t.g; });
      if (shortGreen && r.lines.length > 1) {
        for (var s2 = size - 2; s2 >= size * 0.72; s2 -= 2) { var r2 = wrapPara(ctx, st, words, maxW, s2); if (r2.lines.length === 1) { r = r2; break; } }
      }
      if (words.length > 2 && r.lines.length > 1 && r.lines[r.lines.length - 1].words.length === 1) {
        // avoid one lonely word on the last line: try a slightly smaller size
        for (var s3 = size - 2; s3 >= size * 0.8; s3 -= 2) { var r3 = wrapPara(ctx, st, words, maxW, s3); if (r3.lines[r3.lines.length - 1].words.length > 1) { r = r3; break; } }
      }
      tooWide = tooWide || r.tooWide; lines = lines.concat(r.lines);
    });
    var h = lines.reduce(function (n, ln) { return n + ln.lh; }, 0);
    return { lines: lines, tooWide: tooWide, h: h };
  }
  function fitHeading(ctx, st, text, maxW, maxH, maxSize, minSize, greenLine) {
    var paras = richWords(text, greenLine), size = Math.round(maxSize), r;
    minSize = Math.min(minSize, size);
    for (; size >= minSize; size -= 3) { r = layout(ctx, st, paras, maxW, size, greenLine); if (!r.tooWide && r.h <= maxH) break; }
    size = Math.max(size, minSize); r = layout(ctx, st, paras, maxW, size, greenLine);
    r.size = size; r.over = r.tooWide || r.h > maxH + 1;
    return r;
  }
  function drawHeading(ctx, st, r, x, y, align, maxW) {
    ctx.textBaseline = 'alphabetic';
    var right = x, yy = y;
    r.lines.forEach(function (ln) {
      var lx = align === 'left' ? x : x + (maxW - ln.w) / 2, by = yy + ln.lh * 0.5 + ln.size * 0.36;
      ln.words.forEach(function (t, k) { wordFont(ctx, st, ln.size, t.g); ctx.fillStyle = t.g ? GREEN : INK; ctx.fillText(t.w, lx, by); lx += t.width + (k < ln.words.length - 1 ? ln.sp : 0); });
      right = Math.max(right, lx); yy += ln.lh;
    });
    return right;
  }
  function wrapPlain(ctx, text, maxW) {
    var lines = [];
    paras(text).replace(/\*\*/g, '').split('\n').forEach(function (p) {
      var line = '';
      p.split(/\s+/).filter(Boolean).forEach(function (w) {
        var t = line ? line + ' ' + w : w;
        if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = w; } else line = t;
      });
      lines.push(line);
    });
    while (lines.length && !lines[lines.length - 1]) lines.pop();
    return lines;
  }
  function fitBody(ctx, text, maxW, maxH, weight, start) {
    var size = Math.round(start), min = Math.min(24, size), lines;
    function n(ls) { return ls.reduce(function (a, l) { return a + (l ? 1 : 0.75); }, 0); }   // an empty line is a half-line gap
    for (; size >= min; size -= 2) { setB(ctx, size, weight); lines = wrapPlain(ctx, text, maxW); if (n(lines) * size * 1.42 <= maxH) break; }
    size = Math.max(size, min); setB(ctx, size, weight); lines = wrapPlain(ctx, text, maxW);
    var ys = [], acc = 0; lines.forEach(function (l) { ys.push(acc); acc += (l ? 1 : 0.75) * size * 1.42; });
    return { size: size, lines: lines, ys: ys, lh: size * 1.42, h: acc, over: acc > maxH + 1, shrunk: size < start - 2 };
  }

  // ── decorations ──
  function brush(ctx, x, y, w) {
    ctx.save();
    for (var i = 0; i < 14; i++) {
      var s = i * 7.13, t = 6 + rnd(s) * 12, yy = y - 4 + (rnd(s + 1) - 0.5) * 18;
      var xs = x + rnd(s + 2) * w * 0.12, xe = x + w - rnd(s + 3) * w * 0.12, mid = (xs + xe) / 2;
      ctx.globalAlpha = 0.72 + rnd(s + 4) * 0.25; ctx.fillStyle = i % 3 === 2 ? '#E9B43A' : GOLD;
      ctx.beginPath(); ctx.moveTo(xs, yy + t * 0.5);
      ctx.quadraticCurveTo(mid, yy - 3 - rnd(s + 5) * 4, xe, yy);
      ctx.lineTo(xe - 10, yy + t * 0.55);
      ctx.quadraticCurveTo(mid, yy + t + rnd(s + 6) * 3, xs + 12, yy + t);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = GOLD; ctx.lineCap = 'round';
    for (var j = 0; j < 6; j++) {
      var q = 50 + j * 3.7, yy2 = y + (rnd(q) - 0.3) * 18, x1 = x + rnd(q + 1) * w * 0.7, len = 30 + rnd(q + 2) * w * 0.3;
      ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5 + rnd(q + 3) * 2;
      ctx.beginPath(); ctx.moveTo(x1, yy2); ctx.lineTo(Math.min(x + w + 6, x1 + len), yy2 - 1); ctx.stroke();
    }
    ctx.restore();
  }
  // gold brush under the heading (optional) — centred, or from the left edge for left-aligned slides
  function decoH(on) { return on ? 30 : 0; }
  function deco(ctx, on, y, align) {
    if (!on) return;
    var bw = 480, x = align === 'left' ? L : (W - bw) / 2;
    brush(ctx, x, y + 8, bw);
  }

  // ── one slide ──
  var L = 112, R = W - 112, CW = R - L, TOP = 120, BOT = H - 150, TOP0 = TOP, BOT0 = BOT;
  // ── 🖼️ pictures on slides: full background (faded) or a photo box at the top / bottom ──
  // slide.pic = { img, mode: 'bg'|'top'|'bottom', fade 0–0.9 (transparency), size 0.25–0.6 (photo box height), z 1–2.5, fx/fy 0–1 (which part shows) }
  var PIC = {}, picWaiters = [];
  function picSrc(id) { return '/.netlify/functions/studio-hq?img=' + encodeURIComponent(id); }
  function picImg(id) {
    if (!id) return null; var p = PIC[id];
    if (!p) { p = PIC[id] = { im: new Image(), ok: false }; p.im.onload = function () { p.ok = true; picWaiters.slice().forEach(function (f) { try { f(); } catch (e) {} }); }; p.im.src = picSrc(id); }
    return p.ok ? p.im : null;
  }
  function loadPics(car) {
    var lk = car.look && car.look.kind === 'spec' && car.look.spec && car.look.spec.bg && car.look.spec.bg.type === 'image' ? car.look.spec.bg.img : '';
    var bgp = lk ? new Promise(function (ok) { if (lookImg(lk)) return ok(); var q = LIMG[lk]; q.im.addEventListener('load', ok, { once: true }); q.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); }) : Promise.resolve();
    var wkw = isWalk(car) && wkOf(car).walker && WKF[wkOf(car).walker] ? [WKF[wkOf(car).walker].p.catch(function () {})] : [];
    var stick = car.slides.filter(function (sl) { return sl.emoImg; }).map(function (sl) { return new Promise(function (ok) { if (picImg(sl.emoImg)) return ok(); var p = PIC[sl.emoImg]; p.im.addEventListener('load', ok, { once: true }); p.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); }); });
    var wbg = isWalk(car) && wkOf(car).bg ? [new Promise(function (ok) { if (picImg(wkOf(car).bg)) return ok(); var p = PIC[wkOf(car).bg]; p.im.addEventListener('load', ok, { once: true }); p.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); })] : [];
    var twa = isTweet(car) && twOf(car).avatar ? [new Promise(function (ok) { if (picImg(twOf(car).avatar)) return ok(); var p = PIC[twOf(car).avatar]; p.im.addEventListener('load', ok, { once: true }); p.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); })] : [];
    var phb = isPhoto(car) && phOf(car).bg ? [new Promise(function (ok) { if (picImg(phOf(car).bg)) return ok(); var p = PIC[phOf(car).bg]; p.im.addEventListener('load', ok, { once: true }); p.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); })] : [];
    var spw = isSpot(car) ? window.HQSpotCar.waits(car).map(function (id) { return new Promise(function (ok) { if (picImg(id)) return ok(); var p = PIC[id]; p.im.addEventListener('load', ok, { once: true }); p.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); }); }) : [];
    return Promise.all([bgp, aeWait(car)].concat(spw).concat(stick).concat(wkw).concat(wbg).concat(phb).concat(twa).concat(car.slides.map(function (sl) { return new Promise(function (ok) { if (!sl.pic || !sl.pic.img) return ok(); var im = picImg(sl.pic.img); if (im) return ok(); var p = PIC[sl.pic.img]; p.im.addEventListener('load', ok, { once: true }); p.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); }); }))); }
  function picDraw(ctx, pic, x, y, w, h, radius) {
    var im = picImg(pic.img); if (!im) return;
    var z = clamp(Number(pic.z) || 1, 1, 2.5), s = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z, dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    var fx = pic.fx == null ? 0.5 : pic.fx, fy = pic.fy == null ? 0.5 : pic.fy, dx = x - (dw - w) * fx, dy = y - (dh - h) * fy;
    ctx.save(); ctx.beginPath();
    if (radius) { ctx.moveTo(x + radius, y); ctx.arcTo(x + w, y, x + w, y + h, radius); ctx.arcTo(x + w, y + h, x, y + h, radius); ctx.arcTo(x, y + h, x, y, radius); ctx.arcTo(x, y, x + w, y, radius); ctx.closePath(); } else ctx.rect(x, y, w, h);
    ctx.clip();
    if (pic.under && Number(pic.fade) > 0) { ctx.fillStyle = pic.under; ctx.fillRect(x, y, w, h); }   // 🎨 the colour that shows through a see-through photo
    ctx.globalAlpha = 1 - clamp(Number(pic.fade) || 0, 0, 0.9); ctx.drawImage(im, dx, dy, dw, dh); ctx.restore();
  }
  function picBox(pic) {   // where a photo box goes, and the space left for the text
    var bh = Math.round(H * clamp(Number(pic.size) || 0.3, 0.2, 0.6)), bx = L - 40, bw = CW + 80;
    if (pic.mode === 'top') return { x: bx, y: 74, w: bw, h: bh, top: 74 + bh + 44, bot: BOT };
    return { x: bx, y: H - 118 - bh, w: bw, h: bh, top: TOP, bot: H - 118 - bh - 40 };
  }
  // ── 🎠 Carousel Studio: looks other than Auntie Tobi White are drawn by the Style Match painter (HQStyle.draw) ──
  function baseSpec(o) {
    var b = { bg: { type: 'solid', c1: '#FFFFFF', c2: '#F3F5F7', angle: 160, img: '', dim: 0.35, where: 'cover' }, ink: '#111111', sub: '#3F4A5C', accent: '#057A44', hl: '#FFD25E', hlInk: '#111111',
      font: { head: 'inter', body: 'dmsans', caps: false, size: 1, bodySize: 1 }, align: 'left', vpos: 'middle', hlStyle: 'color', frame: { on: false, width: 10, color: '#057A44', inset: 36, radius: 0 },
      card: { on: false, color: '#FFFFFF', opacity: 0.12 }, shapes: 'none', numbers: 'badge', pageNo: true, swipe: true, handle: { text: '@auntietobi_uk', pos: 'bottom-left' }, cover: { size: 1.25, vpos: 'middle' } };
    var m = function (t, s) { Object.keys(s).forEach(function (k) { if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) { t[k] = t[k] || {}; m(t[k], s[k]); } else t[k] = s[k]; }); return t; };
    return m(b, o || {});
  }
  var LOOKS = [
    { id: 'brand', name: '🎨 Auntie Tobi Brand', spec: baseSpec({ bg: { c1: '#F2FBF6' }, ink: '#102A43', sub: '#334E68', accent: '#1FA463', hl: '#DDF5E8', hlInk: '#102A43', font: { head: 'poppins', body: 'dmsans' }, hlStyle: 'bar', frame: { on: true, color: '#E5E7EB', width: 6, inset: 30, radius: 26 }, shapes: 'circles', numbers: 'badge' }) },
    { id: 'white', name: 'Auntie Tobi White', sw: ['#FFFFFF', '#057A44'] },
    { id: 'purple', name: '💜 Bold Purple Pro', purple: true },
    { id: 'ftl', name: '🧵 Follow the line', ftl: true },
    { id: 'walk', name: '🚶 Walk-through', walk: true },
    { id: 'photo', name: '📸 Photo + text boxes', photo: true },
    { id: 'share', name: '🇳🇬 Nigerians share', share: true },
    { id: 'news', name: '📰 News', news: true },
    { id: 'tweet', name: '🐦 Tweet', tweet: true },
    { id: 'faq', name: '❓ FAQ', faq: true },
    { id: 'spot', name: '📣 Business Spotlight', spot: true },
    { id: 'green', name: 'Auntie Tobi Green', spec: baseSpec({ bg: { type: 'gradient', c1: '#1FA463', c2: '#057A44' }, ink: '#FFFFFF', sub: '#DDF5E8', accent: '#D4AF37', hl: '#F8E7A6', hlInk: '#102A43', font: { head: 'poppins' }, hlStyle: 'bar', shapes: 'circles' }) },
    { id: 'yellow', name: 'Bold Yellow', spec: baseSpec({ bg: { c1: '#FFC928' }, ink: '#111111', sub: '#2B2B2B', accent: '#111111', hl: '#FFFFFF', hlInk: '#111111', font: { head: 'archivo', caps: true }, hlStyle: 'bar', frame: { on: true, color: '#111111', width: 8, inset: 30, radius: 18 }, numbers: 'pill', shapes: 'dots' }) },
    { id: 'cream', name: 'Soft Cream', spec: baseSpec({ bg: { c1: '#F7F1E6' }, ink: '#2B2118', sub: '#5C4F42', accent: '#C2652A', hl: '#C2652A', font: { head: 'playfair', body: 'dmsans' }, hlStyle: 'color', align: 'center', shapes: 'blob', numbers: 'big' }) },
    { id: 'night', name: 'Dark Night', spec: baseSpec({ bg: { type: 'gradient', c1: '#0F1E36', c2: '#050B16', angle: 200 }, ink: '#FFFFFF', sub: '#C9D1DE', accent: '#3DDC6E', hl: '#3DDC6E', hlInk: '#0F1E36', font: { head: 'anton', caps: true }, hlStyle: 'color', shapes: 'lines', numbers: 'badge' }) },
    { id: 'naija', name: 'Naija Green & White', spec: baseSpec({ bg: { c1: '#FFFFFF' }, ink: '#0E3B23', sub: '#33483C', accent: '#008751', hl: '#008751', hlInk: '#FFFFFF', font: { head: 'poppins' }, hlStyle: 'bar', frame: { on: true, color: '#008751', width: 22, inset: 0, radius: 0 }, shapes: 'corner', numbers: 'badge', align: 'center' }) }
  ];
  var LIMG = {};
  function lookImg(id) {
    if (!id) return null; var p = LIMG[id];
    if (!p) { p = LIMG[id] = { im: new Image(), ok: false }; p.im.onload = function () { p.ok = true; picWaiters.slice().forEach(function (f) { try { f(); } catch (e) {} }); }; p.im.src = '/.netlify/functions/app-content?img=' + encodeURIComponent(id); }
    return p.ok ? p.im : null;
  }
  function isSpec(car) { return !!(car.look && car.look.kind === 'spec' && car.look.spec && window.HQStyle); }
  function drawSpec(ctx, car, i) {
    var sp = car.look.spec, sl = car.slides[i] || { kind: 'tip', heading: '', body: '' }, pic = boxPic(sl);
    var a = { kind: sl.kind === 'tip' ? 'point' : sl.kind, title: sl.heading, body: sl.body, size: sl.hs || 1, _num: tipNumber(car, i) };
    if (pic && pic.mode === 'bg') a._afterBg = function (c) { picDraw(c, pic, 0, 0, W, H, 0); };
    else if (pic) { var pb = picBox(pic); a._afterBg = function (c) { picDraw(c, pic, pb.x, pb.y, pb.w, pb.h, 28); }; a._top = pb.top; a._bot = pb.bot; }
    var ab = a._afterBg; a._afterBg = function (c) { if (ab) ab(c); cutLayer(c, car, i); };
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    window.HQStyle.draw(ctx, a, i, car.slides.length, sp, sp.bg.type === 'image' && sp.bg.img ? lookImg(sp.bg.img) : null);
    ctx.restore();
    return { over: false, shrunk: false };
  }
  // ── Stage 2 layouts: 💬 quote · ✅ checklist · 🔢 big number · ❌✅ myth vs fact · ❓ question · 1-2-3 steps ──
  // They work in every look: the look gives the background, colours and fonts; the layout places the words.
  var NEWK = { quote: 1, check: 1, stat: 1, myth: 1, question: 1, steps: 1 };
  function rgbaH(h, a) { h = String(h || '#000000').replace('#', ''); return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')'; }
  function pal(car, sl) {
    if (isSpec(car)) {
      var sp = car.look.spec, F = window.HQStyle.FONTS, hf = F[sp.font.head] || F.inter, bf = F[sp.font.body] || F.dmsans, k = (hf.k || 1) * sp.font.size;
      var dark = hexLum(sp.bg.c1) < 0.5 || sp.bg.type === 'image';
      return { ink: sp.ink, sub: sp.sub, acc: sp.accent, accInk: hexLum(sp.accent) > 0.6 ? '#111111' : '#FFFFFF', hl: sp.hlStyle === 'none' ? sp.ink : sp.accent, card: dark ? 'rgba(255,255,255,0.10)' : rgbaH(sp.accent, 0.08), line: rgbaH(sp.accent, 0.5),
        head: function (z) { return hf.w + ' ' + Math.round(z) + 'px ' + hf.f; }, body: function (z, w) { return (w || bf.bw) + ' ' + Math.round(z) + 'px ' + bf.b; }, caps: sp.font.caps, k: k * (sl.hs || 1), bk: sp.font.bodySize * (sl.bs || 1), lh: hf.lh || 1.06,
        align: sp.align, x0: 112 + (sp.frame.on ? sp.frame.inset + sp.frame.width : 0) * 0.5 };
    }
    if (isPurple(car)) {
      var Pp = pur(car), ep = eff(car, sl);
      return { ink: Pp.ink, sub: Pp.sub, acc: Pp.acc, accInk: hexLum(Pp.acc) > 0.6 ? '#111111' : '#FFFFFF', hl: Pp.hl, card: rgbaH(Pp.acc, 0.06), line: rgbaH(Pp.acc, 0.45), head: purpleHead, body: function (z, w) { return purpleBody(z, w); }, caps: true, k: 1.15 * ep.hs, bk: ep.bs, lh: 1.02, align: 'left', x0: 96 };
    }
    var e = eff(car, sl), st = e.st;
    return { ink: INK, sub: BODY, acc: GREEN, accInk: '#FFFFFF', hl: GREEN, card: '#F2F7F4', line: 'rgba(5,122,68,0.45)',
      head: function (z) { return st.w + ' ' + Math.round(z) + 'px ' + st.f; }, body: function (z, w) { return (w || 500) + ' ' + Math.round(z) + 'px ' + FB; }, caps: st.caps, k: st.k * e.hs, bk: e.bs, lh: st.lh || 1.02, align: sl.align === 'left' ? 'left' : 'center', x0: L };
  }
  // words with **highlights**, wrapped; returns lines of [{w, hl, ww}]
  function rtWrap(ctx, text, maxW, caps) {
    var toks = []; paras(text).split('\n').forEach(function (para, pi) {
      if (pi) toks.push({ br: true });
      if (!para.trim()) { toks.push({ gap: true }); return; }
      var endSp = true;
      para.split(/(\*\*[^*]+\*\*)/).forEach(function (p) { if (!p) return; var hl = /^\*\*[^*]+\*\*$/.test(p); if (hl) p = p.slice(2, -2); if (caps) p = p.toUpperCase(); var glue = !endSp && !/^\s/.test(p) && toks.length && !toks[toks.length - 1].br; endSp = /\s$/.test(p); p.split(/\s+/).forEach(function (w, wi) { if (w) toks.push({ w: w, hl: hl, join: wi === 0 && glue }); }); });
    });
    var lines = [], line = [], lw = 0, sp = ctx.measureText(' ').width;
    toks.forEach(function (t) { if (t.gap) { lines.push({ t: [], w: 0, gap: true }); return; } if (t.br) { if (!line.length && lines.length && lines[lines.length - 1].gap) return; lines.push({ t: line, w: lw }); line = []; lw = 0; return; } var w = ctx.measureText(t.w).width; if (line.length && lw + sp + w > maxW) { lines.push({ t: line, w: lw }); line = []; lw = 0; } if (t.join && line.length) { line.push({ w: t.w, hl: t.hl, ww: w, join: true }); lw += w; return; } line.push({ w: t.w, hl: t.hl, ww: w }); lw += (line.length > 1 ? sp : 0) + w; });
    if (line.length) lines.push({ t: line, w: lw });
    return lines;
  }
  // fit text into a box (shrinks until it fits); returns { size, lines, h }
  function rtN(lines) { return lines.reduce(function (a, l) { return a + (l.gap ? 0.75 : 1); }, 0); }
  function rtFit(ctx, text, font, maxW, maxH, start, min, lh, caps) {
    var z = start, lines; for (; z > min; z -= 2) { ctx.font = font(z); lines = rtWrap(ctx, text, maxW, caps); if (rtN(lines) * z * lh <= maxH) break; }
    ctx.font = font(z); lines = rtWrap(ctx, text, maxW, caps); return { size: z, lines: lines, h: rtN(lines) * z * lh, lh: lh };
  }
  function rtDraw(ctx, f, font, x, y, maxW, align, ink, hl) {
    ctx.font = font(f.size); ctx.textAlign = 'left'; var sp = ctx.measureText(' ').width;
    var off = 0; f.lines.forEach(function (ln) { var xx = align === 'center' ? x + (maxW - ln.w) / 2 : align === 'right' ? x + maxW - ln.w : x, base = y + off + f.size * 0.86; off += (ln.gap ? 0.75 : 1) * f.size * f.lh; ln.t.forEach(function (t, ti) { ctx.fillStyle = t.hl ? hl : ink; ctx.fillText(t.w, xx, base); xx += t.ww + (ln.t[ti + 1] && ln.t[ti + 1].join ? 0 : sp); }); });
  }
  function pill(ctx, text, x, y, font, bg, ink, padX, h) { ctx.font = font; var w = ctx.measureText(text).width + padX * 2; ctx.fillStyle = bg; rrect(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.fillText(text, x + padX, y + h * 0.68); return w; }
  function itemLines(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^\s*([-•*✓✔️]|\d+[.)])\s*/, '').trim(); }).filter(Boolean).slice(0, 8); }

  function drawLayout(ctx, car, i) {
    var sl = car.slides[i], pic = boxPic(sl), n = car.slides.length, P = pal(car, sl);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 1 · the look's background (and picture, frame, handle, page number)
    if (isSpec(car)) {
      var sp = car.look.spec, a = { kind: 'end', title: '', body: '' };
      if (pic && pic.mode === 'bg') a._afterBg = function (c) { picDraw(c, pic, 0, 0, W, H, 0); };
      else if (pic) { var pb0 = picBox(pic); a._afterBg = function (c) { picDraw(c, pic, pb0.x, pb0.y, pb0.w, pb0.h, 28); }; }
      var ab0 = a._afterBg; a._afterBg = function (c) { if (ab0) ab0(c); cutLayer(c, car, i); };
      window.HQStyle.draw(ctx, a, i, n, sp, sp.bg.type === 'image' && sp.bg.img ? lookImg(sp.bg.img) : null);
    } else if (isPurple(car)) {
      var P0 = pur(car); ctx.fillStyle = P0.bg; ctx.fillRect(0, 0, W, H); if (P0.pattern) purplePattern(ctx, i, P0.line);
      if (pic && pic.mode === 'bg') picDraw(ctx, pic, 0, 0, W, H, 0); else if (pic) { var pb2 = picBox(pic); picDraw(ctx, pic, pb2.x, pb2.y, pb2.w, pb2.h, 28); }
      cutLayer(ctx, car, i);
    } else {
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
      if (pic && pic.mode === 'bg') picDraw(ctx, pic, 0, 0, W, H, 0); else if (pic) { var pb1 = picBox(pic); picDraw(ctx, pic, pb1.x, pb1.y, pb1.w, pb1.h, 28); }
      cutLayer(ctx, car, i);
      ctx.strokeStyle = FRAME; ctx.lineWidth = 6; ctx.strokeRect(37, 37, W - 74, H - 74);
      if (car.handle !== false) { setB(ctx, 30, 700); ctx.fillStyle = GREEN; ctx.textAlign = 'left'; var hd = '@auntietobi_uk', hw = ctx.measureText(hd).width; ctx.fillText(hd, (W - hw) / 2, H - 84); }
    }
    // 2 · the space for the words
    var x0 = 112, cw = W - 224, top = 150, bot = H - 150;
    if (isPurple(car)) { var cs0 = cutSide(car, i); if (cs0.left || cs0.right) { cw = W * 0.56; x0 = cs0.left && !cs0.right ? W - 96 - cw : 96; } }
    if (pic && pic.mode !== 'bg') { var pb = picBox(pic); top = Math.max(top - 30, pb.top); bot = Math.min(bot, pb.bot); }
    var avail = bot - top, ctr = P.align === 'center', k = sl.kind, over = false;
    ctx.textBaseline = 'alphabetic';
    if (k === 'quote') {
      var qz = Math.round(260 * Math.min(1.2, P.k)), qf = rtFit(ctx, sl.heading, P.head, cw, avail - qz * 0.55 - (sl.body ? 110 : 0), 92 * P.k, 34, P.lh + 0.1, false);
      var who = String(sl.body || '').trim(), blockH = qz * 0.55 + qf.h + (who ? 110 : 0), y = top + Math.max(0, (avail - blockH) / 2);
      ctx.font = '900 ' + qz + 'px Georgia, serif'; ctx.fillStyle = P.acc; ctx.textAlign = ctr ? 'center' : 'left'; ctx.fillText('“', ctr ? W / 2 : x0 - 10, y + qz * 0.72);
      y += qz * 0.55; rtDraw(ctx, qf, P.head, x0, y, cw, ctr ? 'center' : 'left', P.ink, P.hl); y += qf.h;
      if (who) { ctx.fillStyle = P.acc; var lx = ctr ? W / 2 - 40 : x0; ctx.fillRect(lx, y + 34, 80, 6); ctx.font = P.body(38 * P.bk, 700); ctx.fillStyle = P.sub; ctx.textAlign = ctr ? 'center' : 'left'; ctx.fillText('— ' + who.replace(/^[—–-]\s*/, ''), ctr ? W / 2 : x0, y + 96); }
    } else if (k === 'stat') {
      var big = String(sl.heading || '').replace(/\*\*/g, ''), bz = 340 * Math.min(1.3, P.k); ctx.font = P.head(bz); while (ctx.measureText(big).width > cw && bz > 90) { bz -= 8; ctx.font = P.head(bz); }
      var bf = rtFit(ctx, sl.body, function (z) { return P.body(z, 600); }, cw, avail - bz - 60, 52 * P.bk, 26, 1.35, false), bh = bz * 0.9 + 50 + bf.h, y2 = top + Math.max(0, (avail - bh) / 2);
      ctx.font = P.head(bz); ctx.fillStyle = P.acc; ctx.textAlign = ctr ? 'center' : 'left'; ctx.fillText(big, ctr ? W / 2 : x0, y2 + bz * 0.82);
      rtDraw(ctx, bf, function (z) { return P.body(z, 600); }, x0, y2 + bz * 0.9 + 50, cw, ctr ? 'center' : 'left', P.ink, P.acc);
    } else if (k === 'check' || k === 'steps') {
      var items = itemLines(sl.body), hf = rtFit(ctx, sl.heading, P.head, cw, Math.min(avail * 0.35, 320), 96 * P.k, 34, P.lh, P.caps), gapH = 50;
      var room = avail - hf.h - gapH, iz = Math.min(46 * P.bk, room / Math.max(1, items.length) / 1.9), dot = Math.max(44, iz * 1.6), ix = x0 + dot + 28, iw = cw - dot - 28;
      var fits = items.map(function () { return null; }), total;
      for (var tries = 0; tries < 20; tries++) { total = 0; fits = items.map(function (t) { ctx.font = P.body(iz, 600); var f = { size: iz, lines: rtWrap(ctx, t, iw, false), lh: 1.3 }; f.h = Math.max(dot, f.lines.length * iz * 1.3); total += f.h + 26; return f; }); if (total <= room || iz < 24) break; iz -= 2; dot = Math.max(40, iz * 1.6); ix = x0 + dot + 28; iw = cw - dot - 28; }
      over = total > room + 2;
      var y3 = top + Math.max(0, (avail - hf.h - gapH - total) / 2);
      rtDraw(ctx, hf, P.head, x0, y3, cw, ctr && k !== 'steps' && k !== 'check' ? 'center' : 'left', P.ink, P.hl); y3 += hf.h + gapH;
      var firstC = null;
      fits.forEach(function (f, j) {
        var cy = y3 + dot / 2;
        if (k === 'steps' && j < fits.length - 1) { ctx.strokeStyle = P.line; ctx.lineWidth = 5; ctx.setLineDash([2, 12]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0 + dot / 2, cy + dot / 2 + 6); ctx.lineTo(x0 + dot / 2, cy + f.h + 26 - 6); ctx.stroke(); ctx.setLineDash([]); }
        ctx.fillStyle = P.acc; ctx.beginPath(); ctx.arc(x0 + dot / 2, cy, dot / 2, 0, 7); ctx.fill(); ctx.fillStyle = P.accInk; ctx.strokeStyle = P.accInk;
        if (k === 'steps') { ctx.font = '800 ' + Math.round(dot * 0.5) + 'px Poppins, Arial'; ctx.textAlign = 'center'; ctx.fillText(String(j + 1), x0 + dot / 2, cy + dot * 0.18); }
        else { ctx.lineWidth = dot * 0.11; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x0 + dot * 0.3, cy + dot * 0.02); ctx.lineTo(x0 + dot * 0.45, cy + dot * 0.17); ctx.lineTo(x0 + dot * 0.72, cy - dot * 0.15); ctx.stroke(); }
        var ty = y3 + Math.max(0, (dot - f.lines.length * f.size * 1.3) / 2); rtDraw(ctx, f, function (z) { return P.body(z, 600); }, ix, ty, iw, 'left', P.ink, P.acc);
        y3 += f.h + 26;
      });
    } else if (k === 'myth') {
      var half = (avail - 40) / 2, lab = '800 30px Poppins, Arial';
      var box = function (y, label, col, text, ink) {
        ctx.fillStyle = rgbaH(col, 0.12); rrect(ctx, x0 - 20, y, cw + 40, half, 28); ctx.fill(); ctx.fillStyle = col; ctx.fillRect(x0 - 20, y + 24, 8, half - 48);
        pill(ctx, label, x0 + 10, y + 30, lab, col, '#FFFFFF', 22, 56);
        var f = rtFit(ctx, text, P.head, cw - 40, half - 140, 70 * P.k, 28, P.lh + 0.04, false); rtDraw(ctx, f, P.head, x0 + 10, y + 110 + Math.max(0, (half - 140 - f.h) / 2), cw - 40, 'left', ink, col);
      };
      box(top, '❌ MYTH', '#D8343A', sl.heading, P.ink); box(top + half + 40, '✅ FACT', '#0E9F57', sl.body || 'Write the fact here', P.ink);
    } else if (k === 'question') {
      var opts = itemLines(sl.body), qr = 74, oz = 40 * P.bk, oh = oz * 2.1, optsH = opts.length ? opts.length * (oh + 18) : 70;
      var qf2 = rtFit(ctx, sl.heading, P.head, cw, avail - qr * 2 - 60 - optsH - 40, 96 * P.k, 34, P.lh, P.caps), tot = qr * 2 + 40 + qf2.h + 50 + optsH, y4 = top + Math.max(0, (avail - tot) / 2);
      ctx.fillStyle = P.acc; ctx.beginPath(); ctx.arc(W / 2, y4 + qr, qr, 0, 7); ctx.fill(); ctx.fillStyle = P.accInk; ctx.font = '900 ' + Math.round(qr * 1.3) + 'px Poppins, Arial'; ctx.textAlign = 'center'; ctx.fillText('?', W / 2, y4 + qr * 1.45);
      y4 += qr * 2 + 40; rtDraw(ctx, qf2, P.head, x0, y4, cw, 'center', P.ink, P.hl); y4 += qf2.h + 50;
      if (opts.length) opts.forEach(function (o, j) { var L2 = String.fromCharCode(65 + j); ctx.strokeStyle = P.acc; ctx.lineWidth = 4; rrect(ctx, x0 + 40, y4, cw - 80, oh, oh / 2); ctx.stroke(); ctx.fillStyle = P.acc; ctx.beginPath(); ctx.arc(x0 + 40 + oh / 2, y4 + oh / 2, oh * 0.36, 0, 7); ctx.fill(); ctx.fillStyle = P.accInk; ctx.font = '800 ' + Math.round(oz * 0.9) + 'px Poppins, Arial'; ctx.textAlign = 'center'; ctx.fillText(L2, x0 + 40 + oh / 2, y4 + oh * 0.63); ctx.textAlign = 'left'; ctx.fillStyle = P.ink; ctx.font = P.body(oz, 600); var tt = o; while (ctx.measureText(tt).width > cw - 80 - oh - 40 && tt.length > 4) tt = tt.slice(0, -2); if (tt !== o) tt += '…'; ctx.fillText(tt, x0 + 40 + oh + 10, y4 + oh * 0.64); y4 += oh + 18; });
      else { ctx.font = P.body(38 * P.bk, 700); ctx.fillStyle = P.sub; ctx.textAlign = 'center'; ctx.fillText('Tell us in the comments 👇🏾', W / 2, y4 + 40); }
    }
    ctx.restore();
    return { over: over, shrunk: false };
  }
  // ── 💜 Bold Purple Pro look + 🧍 cut-out people (background removed) that can spill into the next slide ──
  function isPurple(car) { return !!(car.look && car.look.kind === 'purple'); }
  var PURPLE = { acc: '#4B14A6', ink: '#111111', num: 'auto', btn: 'FOLLOW FOR MORE', handle: '@auntietobi_uk', icons: true, pattern: true, brand: 'Auntie Tobi', brandOn: true, vpos: 'top', hpos: 'auto' };
  // colour sets — '' colours follow the accent
  var PPAL = { purple: { n: '💜 Purple', acc: '#4B14A6', ink: '#111111', bg: '#FFFFFF', sub: '#3A3A44', line: '#281E50' }, green: { n: '💚 Auntie Tobi Green', acc: '#057A44', ink: '#111111', bg: '#FFFFFF', sub: '#33383F', line: '#0E3B23' },
    navy: { n: 'Navy & Gold', acc: '#0F1E36', ink: '#0F1E36', bg: '#FFFBF0', sub: '#3F4A5C', line: '#0F1E36', hl: '#D99A0B', numBg: '#FFB81C', numInk: '#0F1E36', btnBg: '#FFB81C', btnInk: '#0F1E36', wave: '#D99A0B' },
    red: { n: 'Red', acc: '#D7263D', ink: '#111111', bg: '#FFFFFF', sub: '#3A3A44', line: '#5A1020' }, mono: { n: 'Black & White', acc: '#111111', ink: '#111111', bg: '#FFFFFF', sub: '#3A3A44', line: '#111111' } };
  function pur(car) {
    var P = Object.assign({}, PURPLE, (car.look && car.look.purple) || {});
    ['bg', 'sub', 'line'].forEach(function (k) { if (!P[k]) P[k] = { bg: '#FFFFFF', sub: '#3A3A44', line: '#281E50' }[k]; });
    ['hl', 'numBg', 'btnBg', 'wave'].forEach(function (k) { if (!P[k]) P[k] = P.acc; });
    ['numInk', 'btnInk'].forEach(function (k) { if (!P[k]) P[k] = hexLum(k === 'numInk' ? P.numBg : P.btnBg) > 0.6 ? '#111111' : '#FFFFFF'; });
    return P;
  }
  function boxPic(sl) { return sl && sl.pic && sl.pic.img && sl.pic.mode !== 'cut' ? sl.pic : null; }
  function cutPic(sl) { return sl && sl.pic && sl.pic.img && sl.pic.mode === 'cut' ? sl.pic : null; }
  function cutGeom(p, im) {
    var bb = p.bb || [0, 0, 1, 1], sw = Math.max(4, im.naturalWidth * bb[2]), sh = Math.max(4, im.naturalHeight * bb[3]), h = H * clamp(Number(p.size) || 0.85, 0.3, 1.3), w = h * sw / sh;
    var side = p.side || 'right', cx = side === 'left' ? W * 0.25 : side === 'center' ? W * 0.5 : W * 0.76;
    if (p.spill) cx = side === 'left' ? 0 : W;   // stands on the edge → carries on into the next (or previous) slide
    cx += ((p.fx == null ? 0.5 : p.fx) - 0.5) * W * 0.6;
    var bottom = H * (0.72 + (p.fy == null ? 0.5 : p.fy) * 0.5);
    if (p.px != null && p.py != null) { cx = p.px * W; bottom = p.py * H; }   // ✋ dragged to a spot
    return { sx: im.naturalWidth * bb[0], sy: im.naturalHeight * bb[1], sw: sw, sh: sh, x: cx - w / 2, y: bottom - h, w: w, h: h };
  }
  function cutDraw(ctx, p, dx) {
    var im = picImg(p.img); if (!im) return;
    var g = cutGeom(p, im); ctx.save(); ctx.globalAlpha = 1 - clamp(Number(p.fade) || 0, 0, 0.9);
    if (p.flip) { ctx.translate(g.x + dx + g.w / 2, 0); ctx.scale(-1, 1); ctx.drawImage(im, g.sx, g.sy, g.sw, g.sh, -g.w / 2, g.y, g.w, g.h); }
    else ctx.drawImage(im, g.sx, g.sy, g.sw, g.sh, g.x + dx, g.y, g.w, g.h);
    ctx.restore();
  }
  // does a person cross into the next slide (right edge) / previous slide (left edge)?
  function cutEdge(p) {
    if (!p) return { r: false, l: false };
    if (p.px == null || p.py == null) return { r: !!(p.spill && p.side !== 'left'), l: !!(p.spill && p.side === 'left') };
    var im = picImg(p.img); if (!im) return { r: p.px > 0.9, l: p.px < 0.1 };
    var g = cutGeom(p, im); return { r: g.x + g.w > W + 4, l: g.x < -4 };
  }
  function cutLayer(ctx, car, i) {
    var prev = cutPic(car.slides[i - 1]), next = cutPic(car.slides[i + 1]), own = cutPic(car.slides[i]);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (prev && cutEdge(prev).r) cutDraw(ctx, prev, -W);
    if (next && cutEdge(next).l) cutDraw(ctx, next, W);
    if (own) cutDraw(ctx, own, 0);
    ctx.restore();
  }
  // which side the words go: away from the person on this slide
  function cutSide(car, i) {
    var own = cutPic(car.slides[i]), prev = cutPic(car.slides[i - 1]), next = cutPic(car.slides[i + 1]);
    var oL = own && (own.px != null && own.py != null ? own.px < 0.5 : own.side === 'left');
    var L = oL || (prev && cutEdge(prev).r), R = (own && !oL) || (next && cutEdge(next).l);
    return { left: !!L, right: !!R };
  }
  function hash2(a, b) { var h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  // faint line network — drawn in carousel-wide coordinates so it runs on seamlessly from slide to slide
  function purplePattern(ctx, i, col) {
    var G = 190, x0 = i * W, c0 = Math.floor((x0 - G) / G), c1 = Math.ceil((x0 + W + G) / G), r1 = Math.ceil(H / G) + 1;
    var pt = function (c, r) { return [c * G + (hash2(c, r) - 0.5) * G * 0.8 - x0, r * G + (hash2(r + 91, c + 17) - 0.5) * G * 0.8]; };
    ctx.save(); ctx.strokeStyle = rgbaH(col || '#281E50', 0.075); ctx.fillStyle = rgbaH(col || '#281E50', 0.12); ctx.lineWidth = 2;
    for (var c = c0; c <= c1; c++) for (var r = -1; r <= r1; r++) {
      var p = pt(c, r), nb = [[c + 1, r], [c, r + 1]]; if (hash2(c * 7, r * 3) > 0.45) nb.push([c + 1, r + 1]); if (hash2(c * 5 + 1, r * 11) > 0.6) nb.push([c - 1, r + 1]);
      nb.forEach(function (q) { var b = pt(q[0], q[1]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
      ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  function purpleWaves(ctx, P) {
    ctx.save();
    for (var k = 0; k < 18; k++) {
      ctx.beginPath(); for (var x = -20; x <= W + 20; x += 12) { var y = H * 0.74 + k * 7 + Math.sin(x / W * Math.PI * 2.2 + k * 0.22) * 70 + Math.sin(x / W * Math.PI * 5 + k * 0.5) * 16; if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.strokeStyle = rgbaH(P.wave, 0.10 + 0.04 * (k % 5)); ctx.lineWidth = 2.2; ctx.stroke();
    }
    var g = ctx.createLinearGradient(W * 0.4, H, W, H * 0.85); g.addColorStop(0, P.wave); g.addColorStop(1, rgbaH(P.wave, 0.75));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(W * 0.38, H); ctx.lineTo(W, H * 0.86); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function purpleHead(z) { return '400 ' + Math.round(z) + 'px Anton, "Inter Tight", Arial, sans-serif'; }
  function purpleBody(z, w) { return (w || 500) + ' ' + Math.round(z) + 'px "DM Sans", Inter, Arial, sans-serif'; }
  function drawPurple(ctx, car, i) {
    var sl = car.slides[i] || { kind: 'tip', heading: '', body: '' }, P = pur(car), e = eff(car, sl), bp = boxPic(sl), cs = cutSide(car, i);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    if (P.pattern) purplePattern(ctx, i, P.line);
    var top = 100, bot = H - 100;
    if (bp && bp.mode === 'bg') picDraw(ctx, bp, 0, 0, W, H, 0); else if (bp) { var pb = picBox(bp); picDraw(ctx, bp, pb.x, pb.y, pb.w, pb.h, 28); top = pb.top; bot = pb.bot; }
    if (sl.kind === 'end') purpleWaves(ctx, P);
    cutLayer(ctx, car, i);
    // where the words sit: up/down and side to side (carousel setting, or this slide's own)
    var vp = sl.vpos || P.vpos || 'top', hp = sl.hpos || P.hpos || 'auto';
    var side = hp === 'auto' ? (cs.left && !cs.right ? 'right' : 'left') : hp, narrow = cs.left || cs.right, M = 96;
    var cw = narrow ? W * 0.5 : W - M * 2, x0 = side === 'right' ? W - M - cw : side === 'center' ? (W - cw) / 2 : M, al = side;
    var bx = function (w) { return side === 'right' ? x0 + cw - w : side === 'center' ? x0 + (cw - w) / 2 : x0; };   // left edge of a box w wide
    var place = function (h, reserveBot) { var room = bot - (reserveBot || 0) - top - 10; return top + 10 + (vp === 'middle' ? Math.max(0, (room - h) / 2) : vp === 'bottom' ? Math.max(0, room - h) : 0); };
    var brandH = P.brandOn && P.brand && sl.kind === 'cover' ? 70 : 0;
    if (sl.kind === 'cover') {
      var hf = rtFit(ctx, sl.heading, purpleHead, cw, (bot - top) * 0.62, 175 * e.hs, 50, 1.02, true);
      var bf = sl.body ? rtFit(ctx, sl.body, purpleBody, cw, 200, 38 * e.bs, 22, 1.35, false) : null, hasH = car.handle !== false && P.handle;
      var blk = hf.h + (bf ? 40 + bf.h : 0) + (hasH ? 40 + 54 : 0), y = place(blk, vp === 'bottom' ? 0 : brandH);
      rtDraw(ctx, hf, purpleHead, x0, y, cw, al, P.ink, P.hl); y += hf.h;
      if (bf) { y += 40; rtDraw(ctx, bf, purpleBody, x0, y, cw, al, P.sub, P.hl); y += bf.h; }
      if (hasH) { y += 40; ctx.font = purpleBody(27, 700); var t = P.handle, pw = ctx.measureText(t).width + 56, px = bx(pw); ctx.strokeStyle = P.acc; ctx.lineWidth = 3; rrect(ctx, px, y, pw, 54, 27); ctx.stroke(); ctx.fillStyle = P.acc; ctx.textAlign = 'left'; ctx.fillText(t, px + 28, y + 36); }
      if (brandH) {   // the brand name (top when the words sit at the bottom)
        ctx.font = purpleBody(30, 800); ctx.textAlign = 'left'; var bt = P.brand, bw = ctx.measureText(bt).width + 46, bxx = bx(bw), by = vp === 'bottom' ? 96 : H - 128;
        ctx.fillStyle = P.acc; rrect(ctx, bxx, by, 34, 34, 8); ctx.fill(); ctx.fillStyle = P.ink; ctx.fillText(bt, bxx + 46, by + 27);
      }
    } else if (sl.kind === 'end') {
      var hf2 = rtFit(ctx, sl.heading, purpleHead, cw, (bot - top) * 0.4, 130 * e.hs, 44, 1.02, true), bfn = function (z) { return purpleBody(z, 800); };
      var bf2 = sl.body ? rtFit(ctx, sl.body, bfn, cw, 140, 32 * e.bs, 20, 1.3, true) : null;
      var words = String(P.btn || '').toUpperCase().split(/\s+/).filter(Boolean), l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      ctx.font = purpleHead(64); var bw2 = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 70, bh = l1 ? (l2 ? 170 : 104) : 0;
      var blk2 = hf2.h + (bf2 ? 30 + bf2.h : 0) + (bh ? 70 + bh : 0), y2 = place(blk2, P.icons ? 90 : 0);
      rtDraw(ctx, hf2, purpleHead, x0, y2, cw, al, P.acc, P.ink); y2 += hf2.h;
      if (bf2) { y2 += 30; rtDraw(ctx, bf2, bfn, x0, y2, cw, al, P.ink, P.hl); y2 += bf2.h; }
      if (bh) {   // the tilted button
        y2 += 70; var bcx = bx(bw2 + 20) + bw2 / 2 + 10, bcy = y2 + bh / 2;
        ctx.save(); ctx.translate(bcx, bcy); ctx.rotate(-0.09);
        ctx.strokeStyle = P.btnBg; ctx.lineWidth = 4; rrect(ctx, -bw2 / 2 + 12, -bh / 2 + 12, bw2, bh, 14); ctx.stroke();
        ctx.fillStyle = P.btnBg; rrect(ctx, -bw2 / 2, -bh / 2, bw2, bh, 14); ctx.fill();
        ctx.font = purpleHead(64); ctx.fillStyle = P.btnInk; ctx.textAlign = 'center'; ctx.fillText(l1, 0, l2 ? -8 : 24); if (l2) ctx.fillText(l2, 0, 62); ctx.restore();
      }
      if (P.icons) {   // a small row of social dots + the handle
        var gy = H - 120, ic = ['f', '◎', '♪', '▶', '𝕏'], step = 46;
        ctx.font = purpleBody(26, 700); var ht = car.handle !== false ? P.handle : '', hw = ctx.measureText(ht).width, rowW = ic.length * step + (ht ? 14 + hw : 0), sx = bx(rowW);
        ic.forEach(function (g, k) { var cx = sx + k * step + 18; ctx.fillStyle = P.acc; ctx.beginPath(); ctx.arc(cx, gy, 18, 0, 7); ctx.fill(); ctx.fillStyle = hexLum(P.acc) > 0.6 ? '#111111' : '#FFFFFF'; ctx.font = '700 20px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(g, cx, gy + 7); });
        if (ht) { ctx.font = purpleBody(26, 700); ctx.fillStyle = P.ink; ctx.textAlign = 'left'; ctx.fillText(ht, sx + ic.length * step + 14, gy + 9); }
      }
    } else {
      var dn = e.num ? 150 : 0, bwid = narrow || side === 'center' ? cw : cw * 0.8;
      var hf3 = rtFit(ctx, sl.heading, purpleHead, cw, (bot - top) * 0.42, 128 * e.hs, 40, 1.02, true);
      var bf3 = sl.body ? rtFit(ctx, sl.body, purpleBody, bwid, Math.max(60, (bot - top) - hf3.h - dn - 90), 33 * e.bs, 18, 1.42, false) : null;
      // top: number circle stays at the bottom · middle: it follows the words · bottom: words sit just above it
      var np = sl.npos || P.num; np = { left: 'bl', center: 'bc', right: 'br' }[np] || np;   // old saves: left/centre/right = along the bottom
      var nTop = dn && /^t/.test(np), nY0 = top + 75; if (nTop) top += dn + 30;
      var follow = np === 'auto' && vp === 'middle', blk3 = hf3.h + (bf3 ? 34 + bf3.h : 0) + (follow && dn ? 40 + dn : 0), y3 = place(blk3, !follow && !nTop && dn ? dn + 40 : 0);
      rtDraw(ctx, hf3, purpleHead, x0, y3, cw, al, P.ink, P.hl); y3 += hf3.h;
      if (bf3) { y3 += 34; rtDraw(ctx, bf3, purpleBody, bx(bwid), y3, bwid, al, P.sub, P.hl); y3 += bf3.h; }
      if (e.num) {
        var ncx = /r$/.test(np) ? W - M - 75 : /c$/.test(np) ? W / 2 : M + 75, ncy = nTop ? nY0 : follow ? y3 + 40 + 75 : bot - 75;
        if (np === 'auto') ncx = side === 'right' ? x0 + cw - 75 : side === 'center' ? W / 2 : x0 + 75;
        ctx.fillStyle = P.numBg; ctx.beginPath(); ctx.arc(ncx, ncy, 75, 0, 7); ctx.fill(); ctx.fillStyle = P.numInk; ctx.font = '800 66px Poppins, Arial'; ctx.textAlign = 'center'; ctx.fillText(pad(tipNumber(car, i)), ncx, ncy + 23);
      }
    }
    ctx.restore();
    return { over: false, shrunk: false };
  }
  // ── 🧵 Follow the line: one coloured line per pick runs from the cover's emoji, through a tangle, to that pick's slide ──
  function isFtl(car) { return !!(car.look && car.look.kind === 'ftl'); }
  var FTL = { bg: '#F2C6C9', ink: '#4A1525', hl: '#C8553D', sub: '#3A2A2E', head: 'playfair', body: 'dmsans', thick: 12, wig: 1, seed: 7, order: null, oneMore: true, oneMoreText: '(just one more swipe…)' };
  var FTL_COLS = ['#5F7D5B', '#5B4A8A', '#E2B93B', '#C0392B', '#2E86AB', '#D35D8C'];
  var FTL_HEAD = { playfair: ['Playfair Display (like the sample)', function (z) { return '900 ' + Math.round(z) + 'px "Playfair Display", Georgia, serif'; }], fraunces: ['Fraunces', function (z) { return '700 ' + Math.round(z) + 'px Fraunces, Georgia, serif'; }],
    anton: ['Anton (tall)', function (z) { return '400 ' + Math.round(z) + 'px Anton, Arial, sans-serif'; }], archivo: ['Archivo Black', function (z) { return '400 ' + Math.round(z) + 'px "Archivo Black", Arial, sans-serif'; }],
    poppins: ['Poppins', function (z) { return '800 ' + Math.round(z) + 'px Poppins, Arial, sans-serif'; }], caveat: ['Caveat (handwriting)', function (z) { return '700 ' + Math.round(z) + 'px Caveat, cursive'; }] };
  var FTL_BODY = { dmsans: ['DM Sans', function (z, w) { return (w || 500) + ' ' + Math.round(z) + 'px "DM Sans", Inter, Arial, sans-serif'; }], inter: ['Inter', function (z, w) { return (w || 500) + ' ' + Math.round(z) + 'px Inter, Arial, sans-serif'; }],
    poppins: ['Poppins', function (z, w) { return (w || 500) + ' ' + Math.round(z) + 'px Poppins, Arial, sans-serif'; }], playfair: ['Playfair Display', function (z) { return 'italic 900 ' + Math.round(z) + 'px "Playfair Display", Georgia, serif'; }] };
  function ftlOf(car) { return Object.assign({}, FTL, (car.look && car.look.ftl) || {}); }
  function ftlKind(sl) { return !sl ? '' : sl.kind === 'atend' ? 'end' : sl.kind === 'cover' || sl.kind === 'end' || sl.kind === 'ftlt' ? sl.kind : 'ftlp'; }
  function ftlPicks(car) { var out = []; car.slides.forEach(function (s, j) { if (ftlKind(s) === 'ftlp') out.push(j); }); return out; }
  function ftlRand(seed, a, b) { var h = (Math.imul(seed | 0, 2654435761) ^ Math.imul(a + 17, 40503) ^ Math.imul(b + 31, 69069)) | 0; h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  // the order the lines sit on the cover (top to bottom) → which pick each one leads to
  function ftlOrder(car) { var m = ftlPicks(car).length, o = (ftlOf(car).order || []).filter(function (x) { return x < m; }); for (var k = 0; k < m; k++) if (o.indexOf(k) < 0) o.push(k); return o.slice(0, m); }
  function ftlCoverY(m, p) { return m <= 1 ? H * 0.5 : H * (0.30 + p * (0.42 / (m - 1))); }
  function ftlEmojiAt(sl) { return { x: (sl && sl.ex != null ? sl.ex : 0.5) * W, y: (sl && sl.ey != null ? sl.ey : 0.23) * H }; }
  function ftlCoverPos(car, k, p, m) { var sl = car.slides[ftlPicks(car)[k]] || {}; return { x: (sl.cvx != null ? sl.cvx : 0.80) * W, y: sl.cvy != null ? sl.cvy * H : ftlCoverY(m, p) }; }
  // Aa headings: auto (big words in capitals) · all capitals · as typed · Each Word Capital — for the carousel, or one slide
  function ftlCaps(car, sl, defUp) {
    var mode = (sl && sl.caps) || ftlOf(car).caps || 'auto', t = (sl && sl.heading) || '';
    if (mode === 'title') t = t.replace(/(^|[\s(“"\-*])([a-zà-ÿ])/g, function (m0, a, b) { return a + b.toUpperCase(); });
    return { t: t, up: mode === 'up' || (mode === 'auto' && defUp) };
  }
  // every line's points, in carousel-wide coordinates (slide j covers x from j·W to (j+1)·W)
  function ftlPaths(car) {
    var F = ftlOf(car), picks = ftlPicks(car), m = picks.length, ord = ftlOrder(car), cov = 0, out = [];
    car.slides.forEach(function (s, j) { if (s.kind === 'cover' && !cov) cov = j; });
    var band = {};   // after the tangle each line keeps to the top or bottom strip, away from the words
    var bottomN = 0, topN = 0;
    for (var k = 0; k < m; k++) { var top = ftlRand(F.seed, k, 99) < 0.34 && topN < 2; if (top) topN++; else bottomN++; band[k] = top ? 'top' : 'bot'; }
    var laneY = function (k, j) { var r = ftlRand(F.seed, k, j * 7 + 3); return band[k] === 'top' ? H * (0.06 + r * 0.08) : H * (0.72 + r * 0.22); };
    for (var kk = 0; kk < m; kk++) {
      var dest = picks[kk], p = ord.indexOf(kk), cp = ftlCoverPos(car, kk, p, m), y0 = cp.y, pts = [[cov * W + cp.x, y0], [cov * W + Math.min(W * 0.97, cp.x + W * 0.13), y0]], y = y0;
      for (var j = cov + 1; j <= dest; j++) {
        var x0 = j * W, sk = ftlKind(car.slides[j]), yIn = j === cov + 1 ? y0 : laneY(kk, j);
        if (j > cov + 1) pts.push([x0, yIn]); else pts.push([x0, y0]);
        if (j === dest) {   // arrive: up the left side and into the emoji
          var e = ftlEmojiAt(car.slides[dest]), side = band[kk] === 'top' ? 0 : 1;
          if (side) pts.push([x0 + Math.min(W * 0.10, e.x * 0.2), H * (0.55 + 0.1 * ftlRand(F.seed, kk, 5))]);
          pts.push([x0 + e.x * 0.44, e.y + (side ? H * 0.04 : -H * 0.04)]); pts.push([x0 + e.x * 0.72, e.y]); pts.push([x0 + e.x, e.y]);
          break;
        }
        var yOut = laneY(kk, j + 1), wig = F.wig;
        if (sk === 'ftlt') {   // the tangle: wander, cross, maybe loop
          var a = [0.28, 0.52, 0.76];
          for (var q = 0; q < a.length; q++) {
            var yy = H * (0.14 + 0.72 * ftlRand(F.seed, kk * 3 + q, j)), xx = x0 + W * a[q];
            pts.push([xx, yy]);
            if (q === 1 && ftlRand(F.seed, kk, j + 50) < 0.5) {   // a little loop
              var R = 70 + 40 * ftlRand(F.seed, kk, j + 51);
              pts.push([xx + R, yy - R * 0.9]); pts.push([xx + R * 0.1, yy - R * 1.8]); pts.push([xx - R * 0.8, yy - R * 0.9]); pts.push([xx + R * 0.4, yy + R * 0.15]);
            }
          }
        } else {   // passing through a slide: stay in its strip, gentle wave
          var mid = (yIn + yOut) / 2 + (ftlRand(F.seed, kk, j + 9) - 0.5) * H * 0.06 * wig;
          mid = band[kk] === 'top' ? clamp(mid, H * 0.04, H * 0.15) : clamp(mid, H * 0.70, H * 0.96);
          pts.push([x0 + W * 0.5, mid]);
        }
        y = yOut;
      }
      var A = (F.adj || {})[kk];   // ✋ bends the user dragged on the preview
      if (A) Object.keys(A).forEach(function (ix) { ix = +ix; var v = A[ix]; if (ix >= 1 && ix < pts.length - 1 && pts[ix] && v) pts[ix] = [Math.abs(pts[ix][0] / W - Math.round(pts[ix][0] / W)) < 1e-6 ? pts[ix][0] : v[0], v[1]]; });
      out.push({ k: kk, slide: dest, color: (car.slides[dest] && car.slides[dest].lc) || FTL_COLS[kk % FTL_COLS.length], pts: pts });
    }
    return out;
  }
  function ftlStroke(ctx, pts, w, color) {   // a smooth curve through the points (Catmull-Rom)
    if (pts.length < 2) return;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function ftlEmoji(ctx, sl, x, y, size) {
    var im = sl && sl.emoImg ? picImg(sl.emoImg) : null;
    if (im) { var k = size / Math.max(im.naturalWidth, im.naturalHeight); ctx.drawImage(im, x - im.naturalWidth * k / 2, y - im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k); return; }
    ctx.save(); ctx.font = Math.round(size * 0.86) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((sl && sl.emo) || '✨', x, y + size * 0.04); ctx.restore();
  }
  function drawFtl(ctx, car, i) {
    var F = ftlOf(car), sl = car.slides[i] || { kind: 'ftlp', heading: '', body: '' }, kind = ftlKind(sl), e = eff(car, sl), HF = (FTL_HEAD[F.head] || FTL_HEAD.playfair)[1], BF = (FTL_BODY[F.body] || FTL_BODY.dmsans)[1];
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = F.bg; ctx.fillRect(0, 0, W, H);
    var bp = boxPic(sl); if (bp && bp.mode === 'bg') picDraw(ctx, bp, 0, 0, W, H, 0);
    // the lines (drawn for the whole carousel, shifted to this slide)
    var paths = ftlPaths(car), thick = clamp(Number(F.thick) || 12, 4, 30);
    ctx.save(); ctx.translate(-i * W, 0); paths.forEach(function (pp) { ftlStroke(ctx, pp.pts, thick, pp.color); }); ctx.restore();
    var picks = ftlPicks(car), M = 120;
    if (kind === 'cover') {
      var ord = ftlOrder(car), m = picks.length, es = clamp(H * 0.36 / Math.max(1, m), 90, 160);
      ord.forEach(function (k, p) { var cp = ftlCoverPos(car, k, p, m); ftlEmoji(ctx, car.slides[picks[k]], cp.x, cp.y, es); });
      var c1 = ftlCaps(car, sl, false), cw = W * 0.56, hf = rtFit(ctx, c1.t, HF, cw, H * 0.6, 118 * e.hs, 40, 1.02, c1.up), bf = sl.body ? rtFit(ctx, sl.body, BF, cw, H * 0.2, 36 * e.bs, 20, 1.35, false) : null;
      var tot = hf.h + (bf ? 30 + bf.h : 0), y = (H - tot) / 2;
      rtDraw(ctx, hf, HF, M, y, cw, sl.align === 'center' ? 'center' : 'left', F.ink, F.hl); y += hf.h;
      if (bf) rtDraw(ctx, bf, BF, M, y + 30, cw, sl.align === 'center' ? 'center' : 'left', F.sub, F.hl);
    } else if (kind === 'ftlt') {
      var hf2 = rtFit(ctx, sl.heading || 'Keep going…', BF, W * 0.8, 160, 54 * e.hs, 24, 1.2, false);
      rtDraw(ctx, hf2, BF, W * 0.1, H * 0.78, W * 0.8, 'center', F.ink, F.hl);
      if (sl.body) { ctx.fillStyle = F.ink; ctx.font = '60px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sl.body.slice(0, 8), W / 2, H * 0.78 + hf2.h + 60); }
    } else if (kind === 'ftlp') {
      var em = ftlEmojiAt(sl); ftlEmoji(ctx, sl, em.x, em.y, 150);
      var c3 = ftlCaps(car, sl, true), wW = W * 0.84, hf3 = rtFit(ctx, c3.t, HF, wW, H * 0.2, 150 * e.hs, 40, 1.0, c3.up), bw = W * 0.74, bf3 = sl.body ? rtFit(ctx, sl.body, BF, bw, H * 0.26, 48 * e.bs, 22, 1.38, false) : null;
      var y3 = H * 0.355; rtDraw(ctx, hf3, HF, (W - wW) / 2, y3, wW, 'center', F.ink, F.hl); y3 += hf3.h + 34;
      if (bf3) rtDraw(ctx, bf3, BF, (W - bw) / 2, y3, bw, 'center', F.sub, F.hl);
      var last = picks[picks.length - 1] === i, hasEnd = car.slides.some(function (s) { return s.kind === 'end' || s.kind === 'atend'; });
      if (F.oneMore && last && hasEnd && F.oneMoreText) { var om = rtFit(ctx, F.oneMoreText, HF, W * 0.8, 120, 62, 26, 1.1, false); rtDraw(ctx, om, HF, W * 0.1, H - 70 - om.h, W * 0.8, 'center', F.ink, F.hl); }
    } else {   // end slide
      var c4 = ftlCaps(car, sl, false), hf4 = rtFit(ctx, c4.t, HF, W * 0.8, H * 0.4, 110 * e.hs, 36, 1.04, c4.up), bf4 = sl.body ? rtFit(ctx, sl.body, BF, W * 0.76, H * 0.25, 40 * e.bs, 20, 1.38, false) : null;
      var tot4 = hf4.h + (bf4 ? 36 + bf4.h : 0), y4 = (H - tot4) / 2 - 30;
      rtDraw(ctx, hf4, HF, W * 0.1, y4, W * 0.8, 'center', F.ink, F.hl); if (bf4) rtDraw(ctx, bf4, BF, W * 0.12, y4 + hf4.h + 36, W * 0.76, 'center', F.sub, F.hl);
    }
    if (car.handle !== false) { ctx.font = BF(26, 600); ctx.fillStyle = F.ink; ctx.globalAlpha = 0.75; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillText('@auntietobi_uk', W - 60, H - 44); ctx.globalAlpha = 1; }
    ctx.restore();
    return { over: false, shrunk: false };
  }
  function ftlStarter() {
    return { title: 'Pick an emoji — your word for this week', numbers: false, handle: true, swipe: true, swipeMode: 'off', caption: 'Pick an emoji and follow the line to find your word for this week 💚 Which one did you get? Tell me in the comments 👇🏾', hashtags: '#NigeriansInUK #AuntieTobi #MondayMotivation',
      look: { kind: 'ftl', id: 'ftl', name: 'Follow the line', ftl: Object.assign({}, FTL, { order: [2, 0, 3, 1] }) },
      slides: [
        { kind: 'cover', heading: 'Pick an emoji & follow the line — here’s your **word for this week…**', body: '', align: 'left' },
        { kind: 'ftlt', heading: 'Keep going…', body: '❤️', align: 'center' },
        { kind: 'ftlp', heading: 'Focus', body: 'You don’t have to do everything this week. Just focus on **what matters most.**', emo: '🎯', lc: FTL_COLS[0], align: 'center' },
        { kind: 'ftlp', heading: 'Courage', body: 'Do the thing you’ve been postponing. You may be **more ready than you think.**', emo: '🦁', lc: FTL_COLS[1], align: 'center' },
        { kind: 'ftlp', heading: 'Peace', body: 'Not everything needs your reaction. **Protect your peace** this week.', emo: '🕊️', lc: FTL_COLS[2], align: 'center' },
        { kind: 'ftlp', heading: 'Consistency', body: 'Small steps still count. **Keep showing up.** 💚', emo: '🌱', lc: FTL_COLS[3], align: 'center' },
        { kind: 'end', heading: 'Which one did **you** pick?', body: 'Tell me in the comments 👇🏾 and save this for Monday 💚', align: 'center' }
      ] };
  }
  // ── 🚶 Walk-through: one wide photo split across the slides, and a cut-out person who walks through every slide (video slides) ──
  function isWalk(car) { return !!(car.look && car.look.kind === 'walk'); }
  var WALK = { bg: '', sky: '#9DB8C8', ground: '#B9A27E', walker: '', size: 0.62, feet: 0.97, speed: 4, flip: false, still: 0.55, hFont: 'poppins', sFont: 'caveat', ink: '#FFFFFF', hl: '#FFE27A', alt: '#BFEAF2', shadow: true };
  var WK_HEAD = { poppins: ['Poppins (chunky)', function (z) { return '800 ' + Math.round(z) + 'px Poppins, Arial, sans-serif'; }], londrina: ['Londrina (rounded, fun)', function (z) { return '900 ' + Math.round(z) + 'px "Londrina Solid", Poppins, Arial, sans-serif'; }], marker: ['Permanent Marker', function (z) { return '400 ' + Math.round(z) + 'px "Permanent Marker", cursive'; }], archivo: ['Archivo Black', function (z) { return '400 ' + Math.round(z) + 'px "Archivo Black", Arial, sans-serif'; }],
    anton: ['Anton (tall)', function (z) { return '400 ' + Math.round(z) + 'px Anton, Arial, sans-serif'; }], playfair: ['Playfair Display', function (z) { return '900 ' + Math.round(z) + 'px "Playfair Display", Georgia, serif'; }] };
  var WK_SCRIPT = { caveat: ['Caveat (handwriting)', function (z) { return '700 ' + Math.round(z) + 'px Caveat, cursive'; }], kaushan: ['Kaushan Script', function (z) { return '400 ' + Math.round(z) + 'px "Kaushan Script", cursive'; }], vibes: ['Great Vibes (fancy)', function (z) { return '400 ' + Math.round(z * 1.15) + 'px "Great Vibes", cursive'; }], dmsans: ['DM Sans', function (z) { return '600 ' + Math.round(z) + 'px "DM Sans", Arial, sans-serif'; }],
    playfair: ['Playfair italic', function (z) { return 'italic 900 ' + Math.round(z) + 'px "Playfair Display", Georgia, serif'; }] };
  function wkOf(car) { return Object.assign({}, WALK, (car.look && car.look.walk) || {}); }
  // walker frames: decoded once from the cut-out clip (+ its mask) into transparent canvases
  var WKF = {};
  function wkFrames(id) { var w = WKF[id]; return w && w.ready ? w : null; }
  function wkLoad(id, info) {
    if (!id) return Promise.resolve(null); if (WKF[id]) return WKF[id].p;
    var rec = WKF[id] = { ready: false, frames: [], fps: 12 };
    rec.p = (async function () {
      var grab = async function (k, n) { var parts = []; for (var i = 0; i < n; i++) { var r = await fetch('/.netlify/functions/studio-hq?wk=' + id + '&k=' + k + '&part=' + i, { credentials: 'same-origin' }); if (!r.ok) throw new Error('Couldn’t load the walker'); parts.push(await r.arrayBuffer()); } return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' })); };
      var vu = await grab('v', info.vp || 1), mu = info.mp ? await grab('m', info.mp) : '';
      var mk = function (u) { return new Promise(function (ok, bad) { var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u; v.onloadeddata = function () { ok(v); }; v.onerror = function () { bad(new Error('This browser can’t open the walker clip')); }; }); };
      var vv = await mk(vu), mv = mu ? await mk(mu) : null;
      var seek = function (v, t) { return new Promise(function (ok) { var done = false, f = function () { if (!done) { done = true; ok(); } }; v.onseeked = f; v.currentTime = Math.min(t, Math.max(0, v.duration - 0.05)); setTimeout(f, 1500); }); };
      var dur = Math.min(6, vv.duration || 5), n = Math.max(6, Math.round(dur * rec.fps)), hh = Math.min(900, vv.videoHeight || 900), ww = Math.round((vv.videoWidth || 506) * hh / (vv.videoHeight || 900));
      var c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = ww; c.height = m.height = hh; var cx = c.getContext('2d', { willReadFrequently: true }), mx = m.getContext('2d', { willReadFrequently: true });
      for (var f = 0; f < n; f++) {
        var t = f / rec.fps; await seek(vv, t); if (mv) await seek(mv, t);
        cx.clearRect(0, 0, ww, hh); cx.drawImage(vv, 0, 0, ww, hh); var d = cx.getImageData(0, 0, ww, hh);
        if (mv) { mx.drawImage(mv, 0, 0, ww, hh); var md = mx.getImageData(0, 0, ww, hh).data; for (var p = 0; p < d.data.length; p += 4) d.data[p + 3] = Math.min(d.data[p + 3], md[p]); }
        var fc = document.createElement('canvas'); fc.width = ww; fc.height = hh; fc.getContext('2d').putImageData(d, 0, 0); rec.frames.push(fc);
      }
      // trim empty space around the person (same box for every frame, so they don't jump)
      var x0 = ww, y0 = hh, x1 = 0, y1 = 0; rec.frames.forEach(function (fc, k) { if (k % 3) return; var dd = fc.getContext('2d').getImageData(0, 0, ww, hh).data; for (var y = 0; y < hh; y += 3) for (var x = 0; x < ww; x += 3) if (dd[(y * ww + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
      rec.box = x1 > x0 ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : [0, 0, ww, hh];
      rec.ready = true; try { URL.revokeObjectURL(vu); if (mu) URL.revokeObjectURL(mu); } catch (e) {}
      picWaiters.slice().forEach(function (fn) { try { fn(); } catch (e) {} });
      return rec;
    })().catch(function (e) { delete WKF[id]; throw e; });
    return rec.p;
  }
  function wkGeom(car, rec) { var F = wkOf(car), b = rec.box, h = H * clamp(Number(F.size) || 0.62, 0.2, 1.2), w = h * b[2] / b[3]; return { w: w, h: h, y: H * clamp(Number(F.feet) || 0.97, 0.4, 1.3) - h }; }
  // where the walker is at time t on a slide (t in seconds; null = the still picture)
  function wkDrawWalker(ctx, car, t) {
    var F = wkOf(car), rec = wkFrames(F.walker); if (!rec || !rec.frames.length) return;
    var g = wkGeom(car, rec), sp = clamp(Number(F.speed) || 4, 1.5, 12), x, fi;
    if (t == null) { x = W * clamp(Number(F.still), -0.5, 1.5) - g.w / 2; fi = Math.floor(rec.frames.length / 3); }
    else { x = -g.w + (W + g.w) * (t / sp); fi = Math.floor(t * rec.fps) % rec.frames.length; }
    if (F.flip) x = W - x - g.w;
    var fr = rec.frames[fi], b = rec.box;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (F.flip) { ctx.translate(x + g.w, 0); ctx.scale(-1, 1); ctx.drawImage(fr, b[0], b[1], b[2], b[3], 0, g.y, g.w, g.h); }
    else ctx.drawImage(fr, b[0], b[1], b[2], b[3], x, g.y, g.w, g.h);
    ctx.restore();
  }
  function wkBg(ctx, car, i) {
    var F = wkOf(car), n = car.slides.length, im = F.bg ? picImg(F.bg) : null;
    if (im) { var s = Math.max(n * W / im.naturalWidth, H / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s; ctx.drawImage(im, (n * W - dw) / 2 - i * W, (H - dh) / 2, dw, dh); return; }
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, F.sky); g.addColorStop(0.62, '#DCE6EA'); g.addColorStop(0.66, F.ground); g.addColorStop(1, F.ground); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // t: seconds into this slide's video (undefined = still picture)
  function drawWalk(ctx, car, i, t) {
    var F = wkOf(car), sl = car.slides[i] || { kind: 'tip', heading: '', body: '' }, e = eff(car, sl), HF = (WK_HEAD[F.hFont] || WK_HEAD.poppins)[1], SF = (WK_SCRIPT[F.sFont] || WK_SCRIPT.caveat)[1];
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic';
    wkBg(ctx, car, i);
    var bp = boxPic(sl); if (bp && bp.mode === 'bg') picDraw(ctx, bp, 0, 0, W, H, 0);
    if (F.shadow) { var sg = ctx.createLinearGradient(0, 0, 0, H * 0.6); sg.addColorStop(0, 'rgba(0,0,0,0.28)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H * 0.6); }
    ctx.shadowColor = F.shadow ? 'rgba(0,0,0,0.35)' : 'transparent'; ctx.shadowBlur = F.shadow ? 18 : 0; ctx.shadowOffsetY = F.shadow ? 4 : 0;
    var cw = W * 0.82, x0 = (W - cw) / 2, y = H * 0.08, al = sl.align === 'left' ? 'left' : 'center';
    var hf = rtFit(ctx, sl.heading, HF, cw, H * 0.3, 130 * e.hs, 40, 0.98, true); rtDraw(ctx, hf, HF, x0, y, cw, al, F.alt, F.hl); y += hf.h + 26;
    if (sl.body) { var bf = rtFit(ctx, sl.body, SF, cw * 0.9, H * 0.28, 64 * e.bs, 30, 1.18, false); rtDraw(ctx, bf, SF, x0 + cw * 0.05, y, cw * 0.9, al, F.ink, F.hl); }
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (bp && bp.mode !== 'bg') { var pb = picBox(bp); picDraw(ctx, bp, pb.x, pb.y, pb.w, pb.h, 22); }
    if (!sl.nowalk && (t != null || F.still != null)) wkDrawWalker(ctx, car, t);
    if (car.handle !== false) { ctx.font = '600 24px "DM Sans", Arial'; ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.textAlign = 'center'; ctx.fillText('@auntietobi_uk', W / 2, H - 34); }
    ctx.restore();
    return { over: false, shrunk: false };
  }
  // the words to start with — Auntie Tobi's "reintroduce myself"
  function wkStarter() {
    return { title: 'Allow me to reintroduce myself', numbers: false, handle: true, swipe: true, swipeMode: 'off', caption: 'Allow me to reintroduce myself 💚 Swipe to walk with me 👉🏾', hashtags: '#NigeriansInUK #AuntieTobi',
      look: { kind: 'walk', id: 'walk', name: 'Walk-through', walk: Object.assign({}, WALK) },
      slides: [
        { kind: 'cover', heading: 'allow me to **reintroduce** myself', body: 'my name is…', align: 'center' },
        { kind: 'tip', heading: '**Auntie Tobi**', body: 'I help Nigerians in the UK find what they need — fast.', align: 'center' },
        { kind: 'tip', heading: 'before Auntie Tobi', body: 'finding Nigerian businesses, events and answers in the UK took **forever**…', align: 'center' },
        { kind: 'tip', heading: 'what I’ve done', body: '[add an achievement — and a screenshot below]', align: 'center' },
        { kind: 'tip', heading: '**fun fact**', body: '[add a fun fact about you or your business]', align: 'center' },
        { kind: 'end', heading: 'thank you for **following**', body: 'Comment “TOBI” to get [this thing] 💚', align: 'center' }
      ] };
  }
  // 🎬 one slide as an MP4: the walker crosses the slide, then it holds for a moment
  async function wkSlideVideo(car, i, onPct) {
    if (!window.Mp4Muxer) await new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = '/vendor/mp4-muxer-5.2.2.js'; s.onload = ok; s.onerror = function () { bad(new Error('Couldn’t load the video maker')); }; document.head.appendChild(s); });
    if (typeof VideoEncoder !== 'function' || !window.Mp4Muxer) throw new Error('This browser can’t make videos — please use Chrome or Edge on a laptop.');
    var F = wkOf(car), FPSV = 30, secs = clamp(Number(F.speed) || 4, 1.5, 12) + 0.6, frames = Math.round(secs * FPSV), cv = document.createElement('canvas'); cv.width = W; cv.height = H; var cx = cv.getContext('2d');
    var codec = null; for (var c of ['avc1.640028', 'avc1.4d0028', 'avc1.42002a']) { try { var r = await VideoEncoder.isConfigSupported({ codec: c, width: W, height: H, bitrate: 6e6, framerate: FPSV }); if (r && r.supported) { codec = c; break; } } catch (e) {} }
    if (!codec) throw new Error('This browser can’t make MP4 videos — please use Chrome or Edge.');
    var mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: FPSV }, fastStart: 'in-memory' }), failed = null;
    var enc = new VideoEncoder({ output: function (ch, meta) { mux.addVideoChunk(ch, meta); }, error: function (e) { failed = e; } });
    enc.configure({ codec: codec, width: W, height: H, bitrate: 6e6, framerate: FPSV, avc: { format: 'avc' } });
    for (var f = 0; f < frames; f++) {
      if (failed) throw failed;
      cx.clearRect(0, 0, W, H); draw(cx, car, i, f / FPSV);
      var vf = new VideoFrame(cv, { timestamp: Math.round(f * 1e6 / FPSV), duration: Math.round(1e6 / FPSV) }); enc.encode(vf, { keyFrame: f % 60 === 0 }); vf.close();
      if (enc.encodeQueueSize > 8) await new Promise(function (ok) { setTimeout(ok, 5); });
      if (f % 10 === 0) { if (onPct) onPct(f / frames); await new Promise(function (ok) { setTimeout(ok, 0); }); }
    }
    await enc.flush(); enc.close(); mux.finalize();
    return new Blob([mux.target.buffer], { type: 'video/mp4' });
  }
  // 👉 the Swipe sign — one setting for every look: cover only / every slide but the last / off

  // ── 📸 Photo + text boxes: one person photo on every slide; words sit in "sticker" boxes (the cover: a title box + a coloured subtitle box) ──
  // ── 🇳🇬 Nigerians share: a photo cover with a white headline band, then one framed quote per slide (title, what they said, their name) ──
  var SHARE = { frame: '#0B7A43', gold: '#D9B13B', ink: '#111111', band: '#FFFFFF' };
  function isShare(car) { return !!(car.look && car.look.kind === 'share'); }
  function shOf(car) { return Object.assign({}, SHARE, (car.look && car.look.share) || {}); }
  function shF(w) { return function (z) { return w + ' ' + Math.round(z) + 'px "Open Sans", "DM Sans", Inter, Arial, sans-serif'; }; }
  function shBrush(ctx, x, y, w, col) {   // a gold brush stroke under the name
    ctx.save(); ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.bezierCurveTo(x + w * 0.35, y - 6, x + w * 0.7, y - 5, x + w, y + 1); ctx.lineTo(x + w * 1.04, y + 6); ctx.bezierCurveTo(x + w * 0.7, y + 4, x + w * 0.35, y + 6, x + 6, y + 9); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.55; for (var k = 0; k < 3; k++) { ctx.fillRect(x + 10 + k * 14, y + 10 + k * 3, w * (0.86 - k * 0.12), 2); }
    ctx.restore();
  }
  function drawShare(ctx, car, i) {
    var sl = car.slides[i], F = shOf(car), hs = clamp((Number(sl.hs) || 1) * (Number(car.hs) || 1), 0.5, 1.8), bs = clamp((Number(sl.bs) || 1) * (Number(car.bs) || 1), 0.5, 1.8);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    if (sl.kind === 'cover') {
      var bandY = 905, barY = H - 62, bandH = barY - bandY;
      ctx.fillStyle = '#E8EFE9'; ctx.fillRect(0, 0, W, bandY);
      if (sl.pic && sl.pic.img && picImg(sl.pic.img)) picDraw(ctx, Object.assign({}, sl.pic, { fade: 0 }), 0, 0, W, bandY, 0);
      else { ctx.fillStyle = '#9BB3A2'; ctx.font = shF(700)(40); ctx.textAlign = 'center'; ctx.fillText('🖼️ Add a photo — open “Picture” below', W / 2, bandY / 2); ctx.textAlign = 'left'; }
      ctx.fillStyle = F.band; ctx.fillRect(0, bandY, W, bandH);
      ctx.fillStyle = F.frame; ctx.fillRect(0, bandY, W, 7); ctx.fillRect(0, barY, W, H - barY);
      ctx.fillStyle = F.frame; ctx.fillRect(0, barY - 6, W, 6);
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(W - 210, H); ctx.lineTo(W - 150, barY); ctx.lineTo(W - 120, barY); ctx.lineTo(W - 180, H); ctx.closePath(); ctx.fill(); ctx.restore();
      var text = [sl.heading, sl.body].filter(function (t) { return String(t || '').trim(); }).join('\n'), f = rtFit(ctx, text, shF(800), W - 120, bandH - 70, 56 * hs, Math.min(30, 56 * hs), 1.18, false);
      var y0 = bandY + (bandH - f.h) / 2 + 4;
      rtDraw(ctx, f, shF(800), 60, y0, W - 120, 'center', F.ink, F.frame);
      if (car.handle !== false && sl.handle !== false) { ctx.font = shF(700)(24); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText('@auntietobi_uk', 40, barY + 40); }
      ctx.restore(); return { over: false, shrunk: f.size < 56 * hs - 8 };
    }
    // a share (or a plain end slide): white, a thin frame, title + what they said in the middle, the name bottom right
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    var fx = 66, fy = 140, fw = W - 132, fh = H - 140 - 92; ctx.strokeStyle = F.frame; ctx.lineWidth = 6; ctx.strokeRect(fx, fy, fw, fh);
    var MW = fw - 150, tx = fx + 75, who = String(sl.who || '').trim(), nameZ = 52 * bs, roomBot = who ? fy + fh - 150 : fy + fh - 80;
    var tf = String(sl.heading || '').trim() ? rtFit(ctx, sl.heading, shF(800), MW, 280, 54 * hs, Math.min(26, 54 * hs), 1.2, false) : null;
    var bf = String(sl.body || '').trim() ? rtFit(ctx, sl.body, shF(400), MW + 40, roomBot - fy - 120 - (tf ? tf.h + 60 : 0), 60 * bs, Math.min(24, 60 * bs), 1.3, false) : null;
    var total = (tf ? tf.h : 0) + (tf && bf ? 56 : 0) + (bf ? bf.h : 0), y = fy + 60 + Math.max(0, (roomBot - fy - 60 - total) / 2);
    if (tf) { rtDraw(ctx, tf, shF(800), tx, y, MW, 'center', F.ink, F.frame); y += tf.h + 56; }
    if (bf) rtDraw(ctx, bf, shF(400), tx - 20, y, MW + 40, 'center', F.ink, F.frame);
    if (who) {
      ctx.font = shF(400)(nameZ); var nw = ctx.measureText(who).width, nx = fx + fw - 60 - nw, ny = fy + fh - 66;
      ctx.fillStyle = F.ink; ctx.fillText(who, nx, ny);
      shBrush(ctx, nx - 6, ny + 18, Math.min(fx + fw - nx + 8, nw + 70), F.gold);
    }
    if (car.handle !== false && sl.handle !== false) { ctx.font = shF(600)(24); ctx.fillStyle = '#8A9096'; ctx.textAlign = 'center'; ctx.fillText('@auntietobi_uk', W / 2, H - 38); ctx.textAlign = 'left'; }
    ctx.restore();
    return { over: (bf && bf.size <= Math.min(24, 60 * bs) + 0.5 && bf.h > roomBot - fy - 120) || false, shrunk: !!(bf && bf.size < 60 * bs - 8) };
  }
  // 📋 A whole Nigerians share written as a document: "Slide 1 — Cover", "Slide 2 — Budgeting" + the quote + "— Name", … then "Caption" and the hashtags.
  // Markdown marks (#, **, \ at line ends, *italics*) are ignored. Lines after the last name become the last slide; "Swipe →" is dropped.
  async function docxText(file) {
    var buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer), e = buf.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
    var n = dv.getUint16(e + 10, true), o = dv.getUint32(e + 16, true);
    for (var i = 0; i < n; i++) {
      var meth = dv.getUint16(o + 10, true), csz = dv.getUint32(o + 20, true), nl = dv.getUint16(o + 28, true), xl = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true), lo = dv.getUint32(o + 42, true);
      var name = new TextDecoder().decode(buf.subarray(o + 46, o + 46 + nl)); o += 46 + nl + xl + cl;
      if (name !== 'word/document.xml') continue;
      var st = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = buf.subarray(st, st + csz), xml;
      if (meth === 0) xml = new TextDecoder().decode(data);
      else xml = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      var d = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
      return Array.prototype.map.call(d.getElementsByTagNameNS(W, 'p'), function (p) {
        var t = ''; Array.prototype.forEach.call(p.getElementsByTagNameNS(W, '*'), function (x) { if (x.localName === 't') t += x.textContent; else if (x.localName === 'tab') t += ' '; else if (x.localName === 'br') t += '\n'; }); return t;
      }).join('\n');
    }
    throw new Error('not a Word file');
  }
  function sharePaste(text) {
    var SL = /^(?:slide|slides)\s*(\d+)\s*(?:[—–:\-|.]\s*(.*))?$/i;
    var tidy = function (l) { return String(l).replace(/^\s*#{1,6}\s+/, '').replace(/\\(?=[#*_\-.])/g, '').replace(/\\\s*$/, '').replace(/\*\*/g, '').replace(/^\s*\*(.+)\*\s*$/, '$1').replace(/\s+/g, ' ').trim(); };
    var raw = String(text || '').replace(/\r/g, '').split('\n'), lines = raw.map(tidy);
    if (!lines.some(function (l) { return SL.test(l); })) return null;
    var pre = [], blocks = [], cur = null, cap = null, tags = '';
    lines.forEach(function (l) {
      if (cap) { if (/^#\w/.test(l) && !/\s[^#\s]/.test(l.replace(/#\w+/g, ''))) { tags = (tags ? tags + ' ' : '') + l; return; } cap.push(l); return; }
      if (/^caption:?$/i.test(l)) { cap = []; return; }
      var m = l.match(SL); if (m) { cur = { n: +m[1], label: (m[2] || '').trim(), lines: [] }; blocks.push(cur); return; }
      if (!l) return;
      (cur ? cur.lines : pre).push(l);
    });
    blocks.sort(function (a, b) { return a.n - b.n; });
    var isName = function (l) { return /^[—–-]\s*\S/.test(l) && l.length < 60; }, slides = [], end = null, cover = null;
    blocks.forEach(function (b) {
      var L = b.lines.filter(function (l) { return !/^swipe\b/i.test(l); });
      if (/^cover$/i.test(b.label) || (!slides.length && !cover && !L.some(isName) && b.n === 1)) { cover = L.join('\n'); return; }
      if (/^(call to action|cta|end|last slide|follow)$/i.test(b.label)) { end = { kind: 'end', heading: L[0] || '', body: L.slice(1).join('\n'), who: '', align: 'center' }; return; }
      var k = -1; L.forEach(function (l, i) { if (isName(l)) k = i; });
      var said = (k >= 0 ? L.slice(0, k) : L).join('\n'), who = k >= 0 ? L[k].replace(/^[—–-]\s*/, '') : '', after = k >= 0 ? L.slice(k + 1) : [];
      slides.push({ kind: 'tip', heading: b.label, body: said, who: who, align: 'center' });
      if (after.length) end = { kind: 'end', heading: after[0], body: after.slice(1).join('\n'), who: '', align: 'center' };
    });
    if (cover == null) cover = pre.join('\n');
    var caption = cap ? cap.join('\n').replace(/\n{3,}/g, '\n\n').trim() : '';
    return { cover: cover, title: (pre.length ? pre : [cover]).join(' '), slides: slides, end: end, caption: caption, hashtags: tags.trim() };
  }
  function shareStarter(text, addEnd) {
    var P = sharePaste(text);
    if (P && P.slides.length) {
      var all = [{ kind: 'cover', heading: P.cover || '🇳🇬 NIGERIANS IN THE UK SHARE 🇬🇧', body: '', align: 'center' }].concat(P.slides.slice(0, 38));
      if (P.end) all.push(P.end); else if (addEnd !== false) all.push(endSlide());
      return { title: P.title.replace(/\n/g, ' ').slice(0, 140), numbers: false, handle: false, swipe: false, swipeMode: 'off', caption: P.caption || 'What do you think? Tell us below 👇🏾💚', hashtags: P.hashtags || '#NigeriansInUK #AuntieTobi #NigeriansShare',
        look: { kind: 'share', id: 'share', name: 'Nigerians share', share: Object.assign({}, SHARE) }, slides: all,
        found: all.length + ' slides found: cover + ' + Math.min(38, P.slides.length) + ' share' + (P.slides.length === 1 ? '' : 's') + (P.end ? ' + your last slide' : addEnd !== false ? ' + Save & share slide' : '') + (P.caption ? ' · caption' : '') + (P.hashtags ? ' + hashtags' : '') + ' filled in' };
    }
    var lines = String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean), slides = [];
    var head = []; while (lines.length && lines[0].indexOf('|') < 0) head.push(lines.shift());   // every line before the first “|” is the cover
    var cover = head.length ? head.join(' ') : '🇳🇬 NIGERIANS IN THE UK SHARE 🇬🇧 APPS WE WISH WE DISCOVERED SOONER!';
    slides.push({ kind: 'cover', heading: cover, body: '', align: 'center' });
    var rows = lines.length ? lines : ['NHS App | I don’t need to call my GP every time I need my repeat prescription. I can request it through the app. | Yetunde', 'SpareRoom | If you’re new to the UK and looking for a room to rent, don’t sleep on SpareRoom. | Aisha', 'TopCashback | Before I buy anything online, I check TopCashback. If I can get some money back, why not? | Solomon'];
    rows.slice(0, 38).forEach(function (l) { var p = l.split('|').map(function (x) { return x.trim(); }); slides.push({ kind: 'tip', heading: p[0] || '', body: p[1] || '', who: p[2] || '', align: 'center' }); });
    if (addEnd !== false) slides.push(endSlide());
    return { title: cover.replace(/\*\*/g, '').replace(/\n/g, ' ').slice(0, 140), numbers: false, handle: false, swipe: false, swipeMode: 'off', caption: 'Which app do you wish you found sooner? Tell us below 👇🏾💚', hashtags: '#NigeriansInUK #AuntieTobi #NigeriansShare',
      look: { kind: 'share', id: 'share', name: 'Nigerians share', share: Object.assign({}, SHARE) }, slides: slides };
  }
  // ── 📰 News: one story per slide — a full photo fading to black, a tall capitals headline with **highlighted** words, Auntie Tobi's badge ──
  var NEWS = { hl: '#FFE01B', ink: '#FFFFFF', fade: 0.85, badge: true };
  function isNews(car) { return !!(car.look && car.look.kind === 'news'); }
  function nwOf(car) { return Object.assign({}, NEWS, (car.look && car.look.news) || {}); }
  function nwF(z) { return Math.round(z) + 'px "Bebas Neue", Anton, "Archivo Black", Impact, sans-serif'; }
  function drawNews(ctx, car, i) {
    var sl = car.slides[i], F = nwOf(car), hs = clamp((Number(sl.hs) || 1) * (Number(car.hs) || 1), 0.5, 1.8), pos = sl.vpos || 'bottom';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.fillStyle = '#111111'; ctx.fillRect(0, 0, W, H);
    // ✋ the photo can be moved anywhere and zoomed in or out; the space it leaves is black
    var nz = clamp(Number(sl.nwz) || 1, 0.4, 3), nw2 = W * nz, nh2 = H * nz, nx = (W - nw2) / 2 + clamp(Number(sl.nwx) || 0, -0.8, 0.8) * W, ny = (H - nh2) / 2 + clamp(Number(sl.nwy) || 0, -0.8, 0.8) * H;
    if (sl.pic && sl.pic.img && picImg(sl.pic.img)) picDraw(ctx, Object.assign({}, sl.pic, { fade: 0 }), nx, ny, nw2, nh2, 0);
    else { var g0 = ctx.createLinearGradient(0, 0, 0, H); g0.addColorStop(0, '#C9C9CF'); g0.addColorStop(1, '#6E6E76'); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = '700 40px Poppins, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🖼️ Add the photo — open “Picture” below', W / 2, H * 0.32); ctx.textAlign = 'left'; }
    var text = [sl.heading, sl.body].filter(function (t) { return String(t || '').trim(); }).join('\n') || 'YOUR **HEADLINE** HERE';
    var MW = W - 90, f = rtFit(ctx, text, nwF, MW, H * 0.46, 104 * hs, Math.min(44, 104 * hs), 1.1, true), pad = 44;
    var badge = F.badge !== false && !sl.nob, y0 = pos === 'top' ? pad + 6 : pos === 'middle' ? (H - f.h) / 2 : H - (badge ? 132 : pad) - f.h, fa = clamp(Number(F.fade), 0, 1);   // keep the words clear of the badge
    // the fade to black behind the words
    var g, a = function (t) { return 'rgba(0,0,0,' + (t * fa).toFixed(3) + ')'; };
    if (pos === 'top') { g = ctx.createLinearGradient(0, y0 + f.h + 260, 0, 0); g.addColorStop(0, a(0)); g.addColorStop(0.45, a(0.85)); g.addColorStop(0.6, '#000'); g.addColorStop(1, '#000'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, y0 + f.h + 260); }
    else if (pos === 'middle') { ctx.fillStyle = a(0.7); ctx.fillRect(0, y0 - 40, W, f.h + 80); }
    else { var top = Math.max(0, y0 - 330); g = ctx.createLinearGradient(0, top, 0, y0 - 10); g.addColorStop(0, a(0)); g.addColorStop(0.7, a(0.8)); g.addColorStop(1, '#000'); ctx.fillStyle = g; ctx.fillRect(0, top, W, y0 - 10 - top); ctx.fillStyle = '#000'; ctx.fillRect(0, y0 - 10, W, H - y0 + 10); }   // solid black behind the words, like a news card
    rtDraw(ctx, f, nwF, 45, y0, MW, 'center', F.ink, F.hl);
    if (F.badge !== false && !sl.nob) {   // Auntie Tobi's face in the corner
      var r = 46, cx = 26 + r, cy = H - 34 - r; aeCircle(ctx, {}, cx, cy, r, F.hl, 5);
      ctx.font = '800 20px Poppins, Arial, sans-serif'; ctx.fillStyle = F.hl; ctx.textAlign = 'center'; ctx.fillText('auntietobi', cx, H - 10); ctx.textAlign = 'left';
    }
    if (car.handle !== false && sl.handle !== false) { ctx.font = '700 24px Poppins, Arial, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.textAlign = 'right'; ctx.fillText('@auntietobi_uk', W - 30, pos === 'top' ? H - 30 : 50); ctx.textAlign = 'left'; }
    ctx.restore();
    return { over: f.size <= Math.min(44, 104 * hs) + 0.5 && f.h > H * 0.46, shrunk: f.size < 104 * hs - 30 };
  }
  function newsStarter(text, addEnd) {
    var rows = String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 39), slides = [];
    // 📰 starts as ONE cover slide — add more with ＋ Add a slide (pasted headlines still become one slide each)
    if (!rows.length) rows = ['YOUR **NEWS HEADLINE** GOES HERE — PUT **STARS AROUND WORDS** TO MAKE THEM YELLOW'];
    rows.forEach(function (l, k) { slides.push({ kind: k ? 'tip' : 'cover', heading: l, body: '', align: 'center' }); });
    if (addEnd !== false && rows.length > 1) slides.push(endSlide());   // a single news cover stays a single post
    return { title: rows[0].replace(/\*\*/g, '').slice(0, 140), numbers: false, handle: false, swipe: false, swipeMode: 'off', caption: 'What do you think? Tell us below 👇🏾', hashtags: '#NigeriansInUK #AuntieTobi #NaijaNews',
      look: { kind: 'news', id: 'news', name: 'News', news: Object.assign({}, NEWS) }, slides: slides };
  }
  // ── 🐦 Tweet: an X post drawn like the real thing — profile picture, name, @handle, the words, its photo, the date ──
  var TWEET = { theme: 'light', hl: '#1D9BF0', showAv: true, showDate: true, via: true, name: '', handle: '', verified: false, date: '', avatar: '', url: '' };
  var TW_THEMES = { light: { bg: '#FFFFFF', ink: '#0F1419', sub: '#536471', line: '#EFF3F4' }, dim: { bg: '#15202B', ink: '#F7F9F9', sub: '#8B98A5', line: '#38444D' },
    black: { bg: '#000000', ink: '#E7E9EA', sub: '#71767B', line: '#2F3336' }, green: { bg: '#057A44', ink: '#0F1419', sub: '#536471', line: '#EFF3F4', card: '#FFFFFF' } };
  function isTweet(car) { return !!(car.look && car.look.kind === 'tweet'); }
  function twOf(car) { return Object.assign({}, TWEET, (car.look && car.look.tweet) || {}); }
  function twF(w) { return function (z) { return w + ' ' + Math.round(z) + 'px Inter, "Helvetica Neue", Arial, sans-serif'; }; }
  function twDate(iso) {
    if (!iso) return ''; var d = new Date(iso); if (isNaN(d)) return '';
    return d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' }).replace(' ', ' ').toUpperCase().replace(' ', ' ') + ' · ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
  }
  function twTick(ctx, x, cy, r) {   // the blue verified badge
    ctx.save(); ctx.fillStyle = '#1D9BF0'; ctx.beginPath();
    for (var k = 0; k < 16; k++) { var a = k / 16 * Math.PI * 2, rr = k % 2 ? r * 0.86 : r; ctx.lineTo(x + r + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x + r * 0.55, cy + r * 0.02); ctx.lineTo(x + r * 0.88, cy + r * 0.34); ctx.lineTo(x + r * 1.48, cy - r * 0.32); ctx.stroke(); ctx.restore();
  }
  function drawTweet(ctx, car, i) {
    var sl = car.slides[i], F = twOf(car), T = TW_THEMES[F.theme] || TW_THEMES.light, hs = clamp((Number(sl.hs) || 1) * (Number(car.hs) || 1), 0.5, 1.8), bs = clamp((Number(sl.bs) || 1) * (Number(car.bs) || 1), 0.5, 1.8);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    var card = F.theme === 'green', handleOn = car.handle !== false && sl.handle !== false;
    if (card) { var g = ctx.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, '#068A4D'); g.addColorStop(1, '#03532E'); ctx.fillStyle = g; } else ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, W, H);
    var x0 = card ? 120 : 84, cw = W - x0 * 2, top = card ? 130 : 96, bot = H - (handleOn ? 120 : 84) - (card ? 40 : 0);
    var pic = sl.pic && sl.pic.img && picImg(sl.pic.img) ? sl.pic : null, im = pic ? picImg(pic.img) : null;
    var name = String(F.name || '').trim() || 'Name', handle = String(F.handle || '').trim().replace(/^@/, ''), avZ = 116, headH = F.showAv !== false || handle ? avZ : 0;
    var dateTxt = F.showDate !== false ? twDate(F.date) : '', foot = [dateTxt, F.via !== false ? 'via X' : ''].filter(Boolean).join(' · '), footH = foot ? 78 : 0;
    var head = String(sl.heading || '').trim(), body = String(sl.body || '').trim(), avail = bot - top - headH - (headH ? 44 : 0) - footH;
    var hf = head ? rtFit(ctx, head, twF(800), cw, avail * (pic ? 0.3 : 0.4), 60 * hs, Math.min(30, 60 * hs), 1.2, false) : null, hfH = hf ? hf.h + (body ? 26 : 0) : 0;
    var room = avail - hfH, tRoom = pic ? room - 300 : room, tf = body ? rtFit(ctx, body, twF(400), cw, tRoom, (pic ? 50 : 64) * bs, Math.min(24, 48 * bs), 1.32, false) : null;
    var tH = hfH + (tf ? tf.h : 0), ph = 0;
    if (pic) { var left = avail - tH - (tH ? 36 : 0); ph = Math.max(300, Math.min(left, cw * im.naturalHeight / im.naturalWidth, cw * 1.25)); }
    var total = headH + (headH ? 44 : 0) + tH + (pic ? (tH ? 36 : 0) + ph : 0) + footH, y = top + Math.max(0, (bot - top - total) / 2);
    if (card) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14; ctx.fillStyle = T.card; rrect(ctx, 60, y - 64, W - 120, total + 128, 40); ctx.fill(); ctx.restore(); }
    if (headH) {
      var tx = x0;
      if (F.showAv !== false) {
        if (F.avatar && picImg(F.avatar)) picDraw(ctx, { img: F.avatar }, x0, y, avZ, avZ, avZ / 2);
        else { ctx.fillStyle = '#CFD9DE'; ctx.beginPath(); ctx.arc(x0 + avZ / 2, y + avZ / 2, avZ / 2, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.font = twF(700)(52); ctx.textAlign = 'center'; ctx.fillText(name.charAt(0).toUpperCase(), x0 + avZ / 2, y + avZ / 2 + 19); ctx.textAlign = 'left'; }
        tx = x0 + avZ + 26;
      }
      var nz = 44, maxNW = W - tx - x0 - (F.verified ? 60 : 0); ctx.font = twF(700)(nz); while (ctx.measureText(name).width > maxNW && nz > 26) { nz -= 2; ctx.font = twF(700)(nz); }
      var nm = name; while (ctx.measureText(nm).width > maxNW && nm.length > 3) nm = nm.slice(0, -2) + '…';
      ctx.fillStyle = T.ink; ctx.fillText(nm, tx, y + (handle ? 50 : 72));
      if (F.verified) twTick(ctx, tx + ctx.measureText(nm).width + 10, y + (handle ? 50 : 72) - nz * 0.36, nz * 0.44);
      if (handle) { ctx.font = twF(400)(36); ctx.fillStyle = T.sub; ctx.fillText('@' + handle, tx, y + 102); }
      y += headH + 44;
    }
    if (hf) { rtDraw(ctx, hf, twF(800), x0, y, cw, 'left', T.ink, F.hl); y += hfH; }
    if (tf) { rtDraw(ctx, tf, twF(400), x0, y, cw, 'left', T.ink, F.hl); y += tf.h; }
    if (pic) {
      if (tH) y += 36;
      picDraw(ctx, Object.assign({}, pic, { fade: 0 }), x0, y, cw, ph, 28);
      ctx.save(); ctx.strokeStyle = T.line; ctx.lineWidth = 2; rrect(ctx, x0, y, cw, ph, 28); ctx.stroke(); ctx.restore(); y += ph;
    }
    if (foot) { ctx.font = twF(400)(32); ctx.fillStyle = T.sub; ctx.fillText(foot, x0, y + 62); }
    if (handleOn) { ctx.font = twF(700)(28); ctx.fillStyle = card ? 'rgba(255,255,255,.92)' : T.sub; ctx.textAlign = 'center'; ctx.fillText('@auntietobi_uk', W / 2, H - 52); ctx.textAlign = 'left'; }
    ctx.restore();
    var minB = Math.min(24, 48 * bs);
    return { over: !!(tf && tf.size <= minB + 0.5 && tf.h > tRoom), shrunk: !!(tf && tf.size < (pic ? 50 : 64) * bs - 14) };
  }
  // split the post into slides: by paragraph, then sentence, then word — about 300 letters a slide
  function twChunks(text, max) {
    max = max || 300; var out = [], cur = '';
    var push = function () { if (cur.trim()) out.push(cur.trim()); cur = ''; };
    String(text || '').replace(/\r/g, '').split(/\n{2,}/).forEach(function (para) {
      para = para.trim(); if (!para) return;
      var bits = para.length <= max ? [para] : para.match(/[^.!?\n]+[.!?]*["”’)]*\s*|\n/g) || [para];
      bits.forEach(function (b) {
        if (b.length > max) { b.split(/\s+/).forEach(function (w) { if ((cur + ' ' + w).length > max) push(); cur += (cur ? ' ' : '') + w; }); return; }
        var sep = !cur ? '' : bits.length > 1 && bits.indexOf(b) > 0 ? '' : '\n\n';
        if ((cur + sep + b).length > max) { push(); sep = ''; }
        cur += sep + b;
      });
    });
    push(); return out.map(function (t) { return t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').slice(0, 590); });
  }
  // share the post across exactly n slides, breaking between sentences, each part about the same length
  function twSplitN(text, n) {
    var units = [];
    String(text || '').replace(/\r/g, '').split(/\n{2,}/).map(function (p) { return p.trim(); }).filter(Boolean).forEach(function (para, pi) {
      var bits = para.match(/[^.!?\n]+[.!?]*["”’)]*\s*|\n/g) || [para];
      bits.forEach(function (b, bi) { units.push({ t: b, gap: pi > 0 && bi === 0 }); });
    });
    if (!units.length) return [''];
    n = Math.max(1, Math.min(n, units.length)); var total = units.reduce(function (a, u) { return a + u.t.length; }, 0), out = [], cur = '', got = 0, done = 0;
    units.forEach(function (u, k) {
      var left = n - out.length, target = (total - done) / left;
      if (cur && left > 1 && (got + u.t.length / 2 > target) && units.length - k >= left - 1) { out.push(cur.trim()); done += got; cur = ''; got = 0; }
      cur += (cur && u.gap ? '\n\n' : '') + u.t; got += u.t.length;
    });
    if (cur.trim()) out.push(cur.trim());
    return out.map(function (t) { return t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').slice(0, 1990); });
  }
  function tweetStarter(d, addEnd) {
    d = d || {}; var chunks = twChunks(d.text), photos = (d.photos || []).slice(0, 4), slides = [];
    var n = Math.max(chunks.length, photos.length, 1);
    for (var k = 0; k < n && k < 39; k++) {
      var s = { kind: k ? 'tip' : 'cover', heading: '', body: chunks[k] || (k ? '' : 'Paste or type the post here…'), align: 'left' };
      if (photos[k]) s.pic = { img: photos[k], mode: 'top', fade: 0, size: 0.4, z: 1, fx: 0.5, fy: 0.5 };
      slides.push(s);
    }
    if (addEnd !== false) slides.push(endSlide());
    var h = String(d.handle || '').replace(/^@/, '');
    return { title: (String(d.text || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').slice(0, 120) || 'X post'), numbers: false, handle: true, swipe: false, swipeMode: 'off',
      caption: (h ? 'Via @' + h + ' on X. ' : '') + 'What do you think? Tell us below 👇🏾', hashtags: '#NigeriansInUK #AuntieTobi',
      look: { kind: 'tweet', id: 'tweet', name: 'Tweet', tweet: Object.assign({}, TWEET, { name: d.name || '', handle: h, verified: !!d.verified, date: d.date || '', avatar: d.avatar || '', url: d.url || '' }) }, slides: slides };
  }
  // ── ❓ FAQ (Dec 2026): a navy cover (big FAQ, floating question marks, your cut-out photo) + one question per slide in speech bubbles ──
  var FAQ = { cover: '#102A43', gold: '#D4AF37', sub: '#DDF5E8', bg: '#057A44', qBub: '#FFFFFF', aBub: '#DDF5E8', tag: '#1FA463', qInk: '#102A43', aInk: '#102A43', headInk: '#FFFFFF', titleInk: '#FFFFFF', tagInk: '#FFFFFF', footInk: '#FFFFFF',
    cv: 'navy', cvc: {}, title: 'FAQs', qTag: 'QUESTION', aTag: 'ANSWER', swipe: 'Swipe left', marks: true, bw: true, logo: true };
  // cover designs (Dec 2026): navy (the first one) + chat bubbles, bold split, big question mark, photo + text — each with its own colours
  var FQ_CV = [['navy', '1 · Navy classic'], ['chat', '2 · Chat bubbles'], ['split', '3 · Bold split'], ['qmark', '4 · Big question mark'], ['photo', '5 · Photo + text']];
  var FQ_TXT = { navy: ['FAQ', '(Frequently Asked Questions)'], chat: ['Got questions?', 'We’ve got answers 💬'], split: ['FAQ', 'Frequently Asked Questions'], qmark: ['Your questions, **answered**', ''], photo: ['Your questions, **answered**', 'FAQ · Frequently Asked Questions'] };
  var FQ_COL = { chat: { bg: '#F2FBF6', ink: '#102A43', acc: '#1FA463', sub: '#057A44', gold: '#D4AF37' }, split: { bg: '#FFFFFF', ink: '#FFFFFF', acc: '#1FA463', sub: '#102A43', gold: '#D4AF37' },
    qmark: { bg: '#D4AF37', ink: '#102A43', acc: '#102A43', sub: '#FFFFFF', gold: '#F8E7A6' }, photo: { bg: '#102A43', ink: '#FFFFFF', acc: '#1FA463', sub: '#F8E7A6', gold: '#D4AF37' } };
  var FQ_COLN = [['bg', 'Background'], ['ink', 'Headline text'], ['acc', 'Accent'], ['sub', 'Second text'], ['gold', 'Gold']];
  function fqCol(F, cv) { return Object.assign({}, FQ_COL[cv] || {}, (F.cvc && F.cvc[cv]) || {}); }
  function isFaq(car) { return !!(car.look && car.look.kind === 'faq'); }
  function fqOf(car) { return Object.assign({}, FAQ, (car.look && car.look.faq) || {}); }
  function fqF(w) { return function (z) { return w + ' ' + Math.round(z) + 'px Poppins, "Inter Tight", Inter, Arial, sans-serif'; }; }
  function fqLogo(ctx, x, y, r, ring) { var p = aeFace({}); ctx.save(); ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.fillStyle = ring; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#EDE6DA'; ctx.fill(); ctx.clip();
    if (p.ok) { var im = p.im, k = Math.max(2 * r / im.naturalWidth, 2 * r / im.naturalHeight); ctx.drawImage(im, x - im.naturalWidth * k / 2, y - im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k); } ctx.restore(); }
  function fqMark(ctx, x, y, z, rot, col, outline) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot * Math.PI / 180); ctx.font = fqF(900)(z); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (outline) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(2.5, z * 0.03); ctx.strokeText('?', 0, 0); } else { ctx.fillStyle = col; ctx.fillText('?', 0, 0); } ctx.restore(); }
  function fqBubble(ctx, x, y, w, h, col, tailLeft) {   // a rounded speech bubble with a little tail at the bottom
    var r = Math.min(70, h / 2); ctx.fillStyle = col; rrect(ctx, x, y, w, h, r); ctx.fill(); ctx.beginPath();
    if (tailLeft) { ctx.moveTo(x + r * 0.55, y + h - r * 0.9); ctx.quadraticCurveTo(x + 6, y + h + 34, x - 34, y + h + 44); ctx.quadraticCurveTo(x + r * 0.9, y + h + 20, x + r * 1.5, y + h - 4); }
    else { ctx.moveTo(x + w - r * 0.55, y + h - r * 0.9); ctx.quadraticCurveTo(x + w - 6, y + h + 34, x + w + 34, y + h + 44); ctx.quadraticCurveTo(x + w - r * 0.9, y + h + 20, x + w - r * 1.5, y + h - 4); }
    ctx.closePath(); ctx.fill(); }
  function fqTag(ctx, text, x, y, F, right) { var z = 30, f = fqF(800); ctx.font = f(z); if ('letterSpacing' in ctx) ctx.letterSpacing = '1px'; var w = ctx.measureText(text).width + 56, h = 62, x0 = right ? x - w : x;
    ctx.fillStyle = F.tag; rrect(ctx, x0, y, w, h, 14); ctx.fill(); ctx.fillStyle = F.tagInk || aeInk(F.tag); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x0 + w / 2, y + h / 2 + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }
  // your photo inside a box: a cut-out stands on the bottom of the box, a normal photo fills it (rounded / circle)
  function fqPhoto(ctx, sl, F, x, y, w, h, radius, ring) {
    var cp = cutPic(sl), bp = boxPic(sl), im = cp ? picImg(cp.img) : bp ? picImg(bp.img) : null;
    ctx.save(); if (F.bw && 'filter' in ctx) ctx.filter = 'grayscale(1) contrast(1.05)';
    if (cp && im) { var bb = cp.bb || [0, 0, 1, 1], sw = im.naturalWidth * bb[2], sh = im.naturalHeight * bb[3], k = Math.min(w / sw, h / sh) * clamp(Number(cp.size) || 0.85, 0.3, 1.3) / 0.85, dw = sw * k, dh = sh * k;
      ctx.drawImage(im, im.naturalWidth * bb[0], im.naturalHeight * bb[1], sw, sh, x + (w - dw) / 2 + ((cp.fx == null ? 0.5 : cp.fx) - 0.5) * w * 0.6, y + h - dh, dw, dh); }
    else if (bp && im) { if (ring) { ctx.save(); ctx.filter = 'none'; ctx.fillStyle = ring; rrect(ctx, x - 12, y - 12, w + 24, h + 24, radius ? radius + 12 : 0); ctx.fill(); ctx.restore(); } picDraw(ctx, bp, x, y, w, h, radius); }
    else { ctx.filter = 'none'; ctx.fillStyle = 'rgba(127,127,127,0.16)'; rrect(ctx, x, y, w, h, radius || 30); ctx.fill(); ctx.fillStyle = 'rgba(80,80,80,0.75)'; ctx.font = fqF(600)(Math.min(30, w / 12)); ctx.textAlign = 'center'; ctx.fillText('📷 Add your photo', x + w / 2, y + h / 2); ctx.font = fqF(500)(Math.min(22, w / 16)); ctx.fillText('🖼️ Picture (✂️ cut-out works best)', x + w / 2, y + h / 2 + 38); ctx.textAlign = 'left'; }
    ctx.restore();
    return !!im;
  }
  function fqBub(ctx, x, y, w, h, col, tailLeft) { ctx.fillStyle = col; rrect(ctx, x, y, w, h, h / 2.3); ctx.fill(); ctx.beginPath(); if (tailLeft) { ctx.moveTo(x + 40, y + h - 20); ctx.lineTo(x + 10, y + h + 40); ctx.lineTo(x + 90, y + h - 6); } else { ctx.moveTo(x + w - 40, y + h - 20); ctx.lineTo(x + w - 10, y + h + 40); ctx.lineTo(x + w - 90, y + h - 6); } ctx.fill(); }
  function fqSwipe(ctx, F, x, y, col, align) { if (!F.swipe) return; ctx.font = fqF(700)(32); ctx.fillStyle = col; ctx.textAlign = align || 'left'; ctx.fillText(F.swipe + ' 👉', x, y); ctx.textAlign = 'left'; }
  function drawFaqCover(ctx, car, sl, F, hs, bs, handle) {
    var cv = F.cv, C = fqCol(F, cv), hf, bf;
    if (cv === 'chat') {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = aeMix(C.acc, C.bg, 0.82); ctx.beginPath(); ctx.moveTo(0, H * 0.62); ctx.bezierCurveTo(W * 0.3, H * 0.52, W * 0.6, H * 0.75, W, H * 0.6); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
      hf = rtFit(ctx, sl.heading || '', fqF(900), W - 160, 330 * hs, 132 * hs, 50, 1.04, false); rtDraw(ctx, hf, fqF(900), 80, 120, W - 160, 'left', C.ink, C.acc);
      var by = 120 + hf.h + 14; if (String(sl.body || '').trim()) { bf = rtFit(ctx, sl.body, fqF(700), W - 160, 130 * bs, 50 * bs, 22, 1.2, false); rtDraw(ctx, bf, fqF(700), 84, by, W - 160, 'left', C.sub, C.acc); by += bf.h; }
      var top = Math.max(560, by + 60);
      fqBub(ctx, 600, top, 360, 190, '#FFFFFF', false); ctx.fillStyle = C.acc; ctx.font = fqF(900)(150); ctx.textAlign = 'center'; ctx.fillText('?', 780, top + 152);
      fqBub(ctx, 560, top + 240, 260, 130, C.acc, true); ctx.fillStyle = '#FFFFFF'; [0, 1, 2].forEach(function (k) { ctx.beginPath(); ctx.arc(640 + k * 50, top + 305, 14, 0, 7); ctx.fill(); });
      fqBub(ctx, 850, top + 240, 130, 120, C.gold, false); ctx.fillStyle = aeInk(C.gold) === '#111111' ? C.ink : '#FFFFFF'; ctx.font = fqF(900)(90); ctx.fillText('!', 915, top + 335); ctx.textAlign = 'left';
      var ph = Math.min(560, H - 150 - top); ctx.save(); ctx.shadowColor = 'rgba(16,42,67,.15)'; ctx.shadowBlur = 30; ctx.fillStyle = '#FFFFFF'; rrect(ctx, 80, top + 40, 420, ph, 40); ctx.fill(); ctx.restore(); ctx.strokeStyle = C.acc; ctx.lineWidth = 8; rrect(ctx, 80, top + 40, 420, ph, 40); ctx.stroke();
      fqPhoto(ctx, sl, F, 96, top + 56, 388, ph - 32, 32);
      if (handle) { ctx.font = fqF(600)(30); ctx.fillStyle = C.ink; ctx.fillText('@auntietobi_uk', 600, H - 150); } fqSwipe(ctx, F, W - 80, H - 86, C.sub, 'right');
    } else if (cv === 'split') {
      var mid = H * 0.52; ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = C.acc; ctx.fillRect(0, 0, W, mid);
      var hz = aeOne(ctx, String(sl.heading || 'FAQ').replace(/\*\*/g, ''), function (z) { return '400 ' + Math.round(z) + 'px Anton, Impact, sans-serif'; }, W - 120, 470 * hs, 120);
      ctx.font = '400 ' + Math.round(hz) + 'px Anton, Impact, sans-serif'; ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.fillText(String(sl.heading || 'FAQ').replace(/\*\*/g, ''), W / 2, Math.min(mid - 40, 110 + hz * 0.98)); ctx.textAlign = 'left';
      fqPhoto(ctx, sl, F, W / 2 - 250, mid - 150, 500, 500, 250, C.bg);
      if (String(sl.body || '').trim()) { ctx.save(); ctx.translate(W / 2, mid + 430); ctx.rotate(-3 * Math.PI / 180); ctx.fillStyle = C.gold; ctx.fillRect(-W * 0.62, -52, W * 1.24, 104); var rz = aeOne(ctx, String(sl.body).toUpperCase(), fqF(800), W - 120, 46 * bs, 22); ctx.font = fqF(800)(rz); ctx.fillStyle = C.sub; ctx.textAlign = 'center'; ctx.fillText(String(sl.body).toUpperCase(), 0, rz * 0.36); ctx.restore(); }
      ctx.font = fqF(800)(30); ctx.fillStyle = C.acc; ctx.fillText('AUNTIE TOBI', 70, H - 70); if (handle) { ctx.font = fqF(600)(24); ctx.fillStyle = C.ink; ctx.fillText('@auntietobi_uk', 70, 90); } fqSwipe(ctx, F, W - 70, H - 70, C.sub, 'right');
      hf = { size: hz };
    } else if (cv === 'qmark') {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      ctx.font = fqF(900)(1250); ctx.fillStyle = C.acc; ctx.textAlign = 'center'; ctx.fillText('?', W / 2, 1020); ctx.textAlign = 'left';
      fqPhoto(ctx, sl, F, W / 2 + 20 - 170, 290, 340, 340, 170, C.gold);
      hf = rtFit(ctx, sl.heading || '', fqF(900), W - 160, 200 * hs, 68 * hs, 34, 1.12, false); rtDraw(ctx, hf, fqF(900), 80, H - 90 - hf.h - (String(sl.body || '').trim() ? 50 : 0), W - 160, 'center', C.ink, C.sub);
      if (String(sl.body || '').trim()) { ctx.font = fqF(600)(30 * bs); ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.fillText(sl.body, W / 2, H - 70); ctx.textAlign = 'left'; }
      ctx.font = fqF(800)(30); ctx.fillStyle = C.ink; ctx.fillText('FAQ · AUNTIE TOBI', 70, 90); if (handle) { ctx.font = fqF(600)(22); ctx.fillText('@auntietobi_uk', 70, 124); } fqSwipe(ctx, F, W - 70, 90, C.ink, 'right');
    } else {   // photo + text: the photo fills the slide, the words sit on a dark fade at the bottom
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      var has = fqPhoto(ctx, sl, F, 0, 0, W, H, 0);
      var g = ctx.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, C.bg); ctx.fillStyle = g; ctx.fillRect(0, H * 0.4, W, H * 0.6);
      hf = rtFit(ctx, sl.heading || '', fqF(900), W - 160, 330 * hs, 110 * hs, 44, 1.06, false);
      var bodyH = String(sl.body || '').trim() ? 70 : 0, ty = H - 170 - hf.h - bodyH;
      ctx.font = fqF(800)(30); var tw = ctx.measureText('FAQ').width + 48; ctx.fillStyle = C.acc; rrect(ctx, 80, ty - 80, tw, 56, 28); ctx.fill(); ctx.fillStyle = aeInk(C.acc); ctx.fillText('FAQ', 104, ty - 41);
      rtDraw(ctx, hf, fqF(900), 80, ty, W - 160, 'left', C.ink, C.gold);
      if (bodyH) { var bz = aeOne(ctx, sl.body, fqF(600), W - 160, 38 * bs, 20); ctx.font = fqF(600)(bz); ctx.fillStyle = C.sub; ctx.fillText(sl.body, 80, ty + hf.h + 48); }
      if (F.logo) { fqLogo(ctx, 110, 110, 40, C.gold); if (handle) { ctx.font = fqF(700)(26); ctx.fillStyle = '#FFFFFF'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 8; ctx.fillText('@auntietobi_uk', 166, 120); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; } }
      fqSwipe(ctx, F, 80, H - 80, C.ink, 'left');
    }
    return hf;
  }
  function drawFaq(ctx, car, i) {
    var sl = car.slides[i], F = fqOf(car), hs = clamp((Number(sl.hs) || 1) * (Number(car.hs) || 1), 0.5, 1.8), bs = clamp((Number(sl.bs) || 1) * (Number(car.bs) || 1), 0.5, 1.8);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    var handle = car.handle !== false && sl.handle !== false;
    if (sl.kind === 'cover' && F.cv && F.cv !== 'navy') { var hf2 = drawFaqCover(ctx, car, sl, F, hs, bs, handle); ctx.restore(); return { over: false, shrunk: false, _h: hf2 }; }
    if (sl.kind === 'cover') {
      ctx.fillStyle = F.cover; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.font = fqF(900)(1180); ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', W * 0.46, H * 0.56); ctx.restore();
      ctx.save(); ctx.strokeStyle = F.gold; ctx.lineWidth = 56; ctx.beginPath(); ctx.arc(30, 40, 175, 0, 7); ctx.stroke(); ctx.restore();
      if (F.logo) { fqLogo(ctx, W - 300, 108, 34, F.gold); ctx.font = fqF(800)(32); ctx.fillStyle = F.gold; ctx.fillText('AUNTIE TOBI', W - 254, 104); if (handle) { ctx.font = fqF(600)(20); ctx.fillStyle = F.footInk || '#FFFFFF'; ctx.fillText('@auntietobi_uk', W - 254, 132); } }
      var MW = 760, cx = W * 0.6, hf = rtFit(ctx, sl.heading || '', fqF(900), MW, 330 * hs, 250 * hs, 60, 0.96, false), hy = 230;
      rtDraw(ctx, hf, fqF(900), cx - MW / 2, hy, MW, 'center', F.headInk || '#FFFFFF', F.gold);
      var bf = String(sl.body || '').trim() ? rtFit(ctx, sl.body, fqF(600), MW, 140 * bs, 44 * bs, 22, 1.2, false) : null;
      if (bf) rtDraw(ctx, bf, fqF(600), cx - MW / 2, hy + hf.h + 14, MW, 'center', F.sub, F.gold);
      if (F.marks) { fqMark(ctx, W * 0.2, H * 0.53, 230, -14, F.gold, false); fqMark(ctx, W * 0.63, H * 0.49, 92, 12, '#FFFFFF', true); fqMark(ctx, W * 0.72, H * 0.61, 110, 8, '#FFFFFF', true); fqMark(ctx, W * 0.29, H * 0.68, 120, 16, '#FFFFFF', true); }
      var cp = cutPic(sl), bp = boxPic(sl);
      ctx.save(); if (F.bw && 'filter' in ctx) ctx.filter = 'grayscale(1) contrast(1.05)';
      if (cp) cutDraw(ctx, cp.px != null ? cp : Object.assign({}, cp, { side: 'center', size: (Number(cp.size) || 0.85) * 0.72 }), 0);
      else if (bp && picImg(bp.img)) { var R = 290; ctx.filter = 'none'; ctx.fillStyle = F.gold; ctx.beginPath(); ctx.arc(W / 2, H - R + 60, R + 12, 0, 7); ctx.fill(); if (F.bw && 'filter' in ctx) ctx.filter = 'grayscale(1)'; picDraw(ctx, bp, W / 2 - R, H - 2 * R + 60, 2 * R, 2 * R, R); }
      else { ctx.filter = 'none'; ctx.fillStyle = 'rgba(255,255,255,0.10)'; rrect(ctx, W / 2 - 300, H - 360, 600, 300, 40); ctx.fill(); ctx.font = fqF(600)(30); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.textAlign = 'center'; ctx.fillText('📷 Add your photo', W / 2, H - 230); ctx.font = fqF(500)(24); ctx.fillText('🖼️ Picture → ✂️ Remove background', W / 2, H - 186); ctx.textAlign = 'left'; }
      ctx.restore();
      if (F.swipe) { ctx.font = fqF(600)(30); ctx.fillStyle = F.footInk || '#FFFFFF'; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8; ctx.fillText(F.swipe + ' 👉', 70, H - 150); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; }
      ctx.restore(); return { over: false, shrunk: hf.size < 250 * hs - 40 };
    }
    // a question slide: green, a faint pattern, FAQs top right, the question and answer in speech bubbles
    ctx.fillStyle = F.bg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 3; for (var yy = 0; yy < H + 80; yy += 74) { ctx.beginPath(); for (var xx = -40; xx < W + 80; xx += 60) ctx.lineTo(xx, yy + ((xx / 60) % 2 ? 22 : 0)); ctx.stroke(); } ctx.restore();
    var gl = ctx.createRadialGradient(W, 0, 10, W, 0, 360); gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    if (F.logo) fqLogo(ctx, 130, 130, 58, '#FFFFFF');
    if (F.title) { var tz = aeOne(ctx, F.title, fqF(900), 520, 92, 40); ctx.font = fqF(900)(tz); ctx.fillStyle = F.titleInk || '#FFFFFF'; ctx.textAlign = 'right'; ctx.fillText(F.title, W - 80, 160); ctx.textAlign = 'left'; }
    var bx = 110, bw = W - 220, pad = 64, top = 270, bot = H - (handle ? 120 : 80);
    var qf = String(sl.heading || '').trim() ? rtFit(ctx, sl.heading, fqF(800), bw - 2 * pad, 420, 60 * hs, Math.min(30, 60 * hs), 1.22, false) : null;
    var room = bot - top - (qf ? qf.h + 2 * pad + 40 + 70 : 0) - 2 * pad - 50;
    var af = String(sl.body || '').trim() ? rtFit(ctx, sl.body, fqF(500), bw - 2 * pad, room, 46 * bs, Math.min(22, 46 * bs), 1.38, false) : null;
    var qh = qf ? qf.h + 2 * pad : 0, ah = af ? af.h + 2 * pad : 0, gap = qf && af ? 110 : 0, total = qh + ah + gap, y = top + Math.max(0, (bot - top - total) / 2);
    if (qf) { fqBubble(ctx, bx, y, bw, qh, F.qBub, true); rtDraw(ctx, qf, fqF(800), bx + pad, y + pad, bw - 2 * pad, 'left', F.qInk, F.tag); if (F.qTag) fqTag(ctx, F.qTag, bx + bw - 70, y - 31, F, true); y += qh + gap; }
    if (af) { fqBubble(ctx, bx, y, bw, ah, F.aBub, false); rtDraw(ctx, af, fqF(500), bx + pad, y + pad, bw - 2 * pad, 'left', F.aInk, F.tag); if (F.aTag) fqTag(ctx, F.aTag, bx + 70, y - 31, F, false); }
    if (handle) { ctx.font = fqF(600)(26); ctx.fillStyle = F.footInk || 'rgba(255,255,255,0.85)'; ctx.textAlign = 'center'; ctx.fillText('@auntietobi_uk', W / 2, H - 50); ctx.textAlign = 'left'; }
    ctx.restore();
    return { over: !!(af && af.size <= Math.min(22, 46 * bs) + 0.5 && af.h > room), shrunk: !!(af && af.size < 46 * bs - 10) };
  }
  // paste FAQs: "Q: … / A: …" lines, "question | answer", or blocks (first line the question, the rest the answer)
  function faqParse(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return l.trim(); }), out = [], cur = null, qre = /^(?:q(?:uestion)?\s*\d*\s*[:.)\-–]|\d+[.)]\s)/i, are = /^a(?:nswer)?\s*\d*\s*[:.)\-–]/i;
    var strip = function (l) { return l.replace(/^(?:q(?:uestion)?|a(?:nswer)?)\s*\d*\s*[:.)\-–]\s*/i, '').replace(/^\d+[.)]\s*/, '').replace(/\*\*/g, '').trim(); };
    if (lines.some(function (l) { return qre.test(l) || are.test(l); })) {
      var hasA = lines.some(function (l) { return are.test(l); });   // numbered questions with no "A:" → the lines under each one are its answer
      lines.forEach(function (l) { if (!l) return; if (are.test(l) && cur) { cur.a = (cur.a ? cur.a + '\n' : '') + strip(l); cur.inA = true; } else if (qre.test(l)) { cur = { q: strip(l), a: '', inA: !hasA }; out.push(cur); } else if (cur) { if (cur.inA) cur.a += (cur.a ? ' ' : '') + l; else cur.q += ' ' + l; } });
    } else if (lines.some(function (l) { return l.indexOf('|') > 0; })) {
      lines.filter(Boolean).forEach(function (l) { var p = l.split('|'); out.push({ q: p[0].trim(), a: p.slice(1).join('|').trim() }); });
    } else if (lines.some(function (l) { return !l; })) {
      var blk = []; lines.concat(['']).forEach(function (l) { if (l) blk.push(l); else if (blk.length) { out.push({ q: blk[0], a: blk.slice(1).join(' ') }); blk = []; } });
    } else { var L = lines.filter(Boolean); for (var k = 0; k < L.length; k += 2) out.push({ q: L[k], a: L[k + 1] || '' }); }
    return out.filter(function (x) { return x.q; }).slice(0, 38);
  }
  function faqStarter(text, addEnd) {
    var qs = faqParse(text); if (!qs.length) qs = [{ q: 'What is Auntie Tobi?', a: 'A free app and community for Nigerians living in the UK — news explained, events, Nigerian businesses near you, and answers to your UK-life questions.' },
      { q: 'Is the Auntie Tobi app free?', a: 'Yes. Open auntietobi.co.uk and add it to your home screen — no download needed.' }, { q: 'How do I list my business?', a: 'Go to auntietobi.co.uk/add-business. It takes about 2 minutes and it’s free.' }];
    var slides = [{ kind: 'cover', heading: 'FAQ', body: '(Frequently Asked Questions)', align: 'center' }].concat(qs.map(function (x) { return { kind: 'tip', heading: x.q.replace(/\?*$/, '?').replace(/\?\?$/, '?'), body: x.a, align: 'left' }; }));
    if (addEnd !== false) slides.push(endSlide());
    return { title: 'FAQ — ' + (qs[0] ? qs[0].q.slice(0, 100) : 'Frequently Asked Questions'), numbers: false, handle: true, swipe: false, swipeMode: 'off', caption: 'Your questions, answered 💚 Got another one? Ask us below 👇🏾', hashtags: '#NigeriansInUK #AuntieTobi #FAQ',
      look: { kind: 'faq', id: 'faq', name: 'FAQ', faq: Object.assign({}, FAQ) }, slides: slides };
  }
  function isPhoto(car) { return !!(car.look && car.look.kind === 'photo'); }
  function isSpot(car) { return !!(car && car.look && car.look.kind === 'spot' && window.HQSpotCar); }   // 📣 Business Spotlight (hq-spotlight.js)
  var PHOTO = { bg: '', z: 1, fx: 0.5, fy: 0.25, box: '#FFFFFF', sub: '#E1251B', ypos: 0.9, bang: true, gap: 0, fade: 0, fadeCol: '#FFFFFF',
    who: 'a confident Nigerian woman in her 30s with a tall golden-blonde afro puff, wearing a navy blazer over a light blue shirt and small stud earrings' };
  var PGAP = [['0', 'None'], ['1', 'Small'], ['2', 'Medium'], ['3', 'Large']], PGAPX = [0, 22, 48, 85];
  function phGap(car, sl) { var g = sl && sl.pgap !== undefined && sl.pgap !== '' ? +sl.pgap : +phOf(car).gap; return PGAPX[clamp(g || 0, 0, 3)]; }
  // 📋 a photo prompt for each slide: the same woman every time, but each picture SHOWS that slide's point —
  // a real place and her doing the thing (checking the tyre, scraping the ice…), a different camera angle each slide.
  var SCENES = [
    [/tyre|tire|tread/i, 'crouching beside the front wheel of a family car on a driveway, pointing at the tyre tread and holding a small tyre-pressure gauge'],
    [/screen ?wash|washer fluid/i, 'standing at the open bonnet of a car, pouring blue screenwash from a bottle into the washer reservoir'],
    [/head ?lights?|car lights|bulbs?|test your lights/i, 'standing in front of a car at dusk with its headlights switched on, gesturing towards the lights'],
    [/windscreen|frost|ice\b|icy|snow|de-?ic/i, 'scraping frost off a car windscreen with an ice scraper on a cold, bright morning'],
    [/battery|jump ?start/i, 'leaning over the open bonnet of a car, looking at the battery, holding a set of jump leads'],
    [/fuel|petrol|diesel|charging point/i, 'filling up a car at a UK petrol station'],
    [/driv|car\b|motorway|road/i, 'standing beside a family car on a UK residential street'],
    [/payslip|tax code|hmrc|tax\b|salary|wage/i, 'sitting at a home desk looking at a printed payslip next to a laptop showing the HMRC website'],
    [/budget|bills?|money|sav(e|ing)s?|debt|bank|£/i, 'at a kitchen table with a notebook, a calculator and a few household bills, planning her budget'],
    [/energy|heating|boiler|thermostat|gas|electric/i, 'in a cosy living room adjusting a wall thermostat, wearing a warm cardigan'],
    [/rent|landlord|tenan|deposit|housing|home\b|flat\b/i, 'in a bright living room holding a tenancy letter and a set of house keys'],
    [/school|teacher|homework|pupil|uniform|child|kids?|teen|son|daughter/i, 'sitting at a kitchen table helping a school-age child with homework'],
    [/nhs|gp\b|doctor|health|hospital|pharmac|vaccin|mental/i, 'in a calm GP surgery waiting area, holding her phone with an NHS appointment on screen'],
    [/job|work|interview|cv\b|shift|employ|boss|office/i, 'in a modern UK office, seated at a desk with a laptop, talking to a colleague'],
    [/passport|visa|travel|flight|airport|nigeria trip/i, 'at a UK airport check-in area holding a passport and boarding pass'],
    [/scam|phone|online|text message|password|fraud/i, 'looking carefully at her smartphone with a cautious expression'],
    [/food|cook|jollof|recipe|kitchen|eat/i, 'cooking in a warm home kitchen, stirring a pot'],
    [/shop|supermarket|grocer|price|deal/i, 'in a UK supermarket aisle holding a shopping basket'],
    [/business|customer|sell|brand|shop owner/i, 'in her small business space, serving a happy customer'],
    [/church|pray|faith|god/i, 'sitting peacefully by a window with hands clasped, calm and reflective'],
  ];
  var ANGLES = ['a medium shot from the waist up', 'a close-up shot of her and what she is doing', 'a shot from a slightly low angle', 'a wider shot that shows the whole scene', 'an over-the-shoulder view with her face visible', 'a medium shot from the side'];
  function sceneFor(txt) { for (var k = 0; k < SCENES.length; k++) if (SCENES[k][0].test(txt)) return SCENES[k][1]; return ''; }
  function phPrompt(car, i) {
    var F = phOf(car), sl = car.slides[i] || {}, clean = function (t) { return String(t || '').replace(/\*\*/g, '').replace(/^\d+[.)]\s*/, '').trim(); };
    var msg = clean(sl.heading), sub = clean(sl.body), cover = car.slides[0] || {}, topic = clean(cover.heading) + ' ' + clean(cover.body);
    var all = car.slides.map(function (x) { return clean(x.heading) + ' ' + clean(x.body); }).join(' ');
    var cold = /winter|cold|frost|snow|icy|ice\b|christmas|december|january/i.test(all) ? ' It is a cold winter day, so outdoors she wears a warm camel coat over the same outfit.' : '';
    var who = 'The SAME woman as in every other slide: ' + (F.who || PHOTO.who) + '.' + cold;
    var angle = ANGLES[i % ANGLES.length], scene, look;
    if (sl.kind === 'cover') {
      scene = sceneFor(topic) || sceneFor(all);
      look = scene ? 'She is ' + scene + ', turning to look straight at the camera with a confident, warm smile, as if about to share important advice about: "' + clean(cover.heading) + '".'
        : 'She is in a real everyday UK setting that fits this topic: "' + clean(cover.heading) + '", looking straight at the camera with a confident, warm smile — an expert about to share important advice.';
    } else if (sl.kind === 'end') {
      scene = sceneFor(topic) || sceneFor(all);
      look = 'Smiling warmly at the camera, friendly and encouraging, as if inviting people to save and share. ' + (scene ? 'Same kind of setting as the topic (' + scene.replace(/,.*$/, '') + '), but relaxed.' : 'A bright, friendly everyday UK setting.');
    } else {
      scene = sceneFor(msg + ' ' + sub);
      look = 'This picture must SHOW the point of this slide: "' + msg + '"' + (sub ? ' — ' + sub.slice(0, 180).replace(/[.!\s]+$/, '') : '') + '. ' +
        (scene ? 'She is ' + scene + '.' : 'Show her in the real place where this happens, actually doing it (or pointing at it), so anyone can tell what the slide is about without reading the words. Not a studio.') +
        ' Her expression and body language fit the message.';
    }
    return 'Photorealistic photograph, 4:5 portrait (1080×1350), ' + angle + '. ' + who + ' ' + look +
      ' A different scene and camera angle from the other slides. Natural, believable lighting. Keep her face and the action in the top 55% of the picture; keep the bottom 40% calm and uncluttered (ground, wall, car bodywork or table) because text boxes will go there. No text, no logos, no watermark.';
  }
  function phPrompts(car) {
    return 'Make one picture per slide. Keep the SAME woman in every picture (after the first one, upload it and say "same woman, same face, same hair"), but each picture shows a DIFFERENT scene that matches what that slide says.\n\n' +
      car.slides.map(function (x, k) { return 'Slide ' + (k + 1) + ' — ' + (String(x.heading || '').replace(/\*\*/g, '').trim().replace(/[.:!]+$/, '') || KINDS[x.kind] || '') + ':\n' + phPrompt(car, k); }).join('\n\n');
  }
  var PCOL = [['#FFFFFF', 'White'], ['#057A44', 'Auntie Tobi green'], ['#E1251B', 'Red'], ['#FFB81C', 'Gold'], ['#0F1E36', 'Navy'], ['#111111', 'Black']];
  function phOf(car) { return Object.assign({}, PHOTO, (car.look && car.look.photo) || {}); }
  function phInk(bg) { return hexLum(bg) > 0.6 ? '#111111' : /^#E1251B$/i.test(bg) ? '#FFE9EA' : '#FFFFFF'; }
  function phFont(z) { return '700 ' + Math.round(z) + 'px Poppins, "Inter Tight", Inter, Arial, sans-serif'; }
  function phWrap(ctx, text, maxW) {
    var out = []; String(text || '').replace(/\*\*/g, '').split('\n').forEach(function (p) {
      var cur = ''; p.split(/\s+/).filter(Boolean).forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; });
      if (cur) out.push(cur);
    });
    return out;
  }
  function phBg(ctx, car, sl) {
    var F = phOf(car), bp = boxPic(sl);
    // 🌫️ see-through: the colour behind shows through the photo
    var fd = sl && sl.pfade !== undefined && sl.pfade !== '' ? +sl.pfade : +F.fade || 0;
    if ((bp || (F.bg && picImg(F.bg)))) { ctx.fillStyle = F.fadeCol || '#FFFFFF'; ctx.fillRect(0, 0, W, H); }
    if (bp) { picDraw(ctx, bp.fade ? bp : Object.assign({}, bp, { fade: fd }), 0, 0, W, H, 0); return; }   // this slide has its own photo (its own Transparency wins)
    if (F.bg && picImg(F.bg)) { picDraw(ctx, { img: F.bg, z: F.z, fx: F.fx, fy: F.fy, fade: fd }, 0, 0, W, H, 0); return; }
    var g = ctx.createRadialGradient(W / 2, H * 0.32, 60, W / 2, H * 0.5, H * 0.85); g.addColorStop(0, '#A3A6AA'); g.addColorStop(1, '#575A5E'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 38px Poppins, Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('📷 Add your photo in 🎨 Look', W / 2, H * 0.3);
  }
  // one rounded box behind each line (like Instagram's text background)
  function phStickers(ctx, lines, y, z, bg, ink, lh) {
    ctx.font = phFont(z); var h = z * lh, padX = z * 0.42, r = z * 0.3;
    ctx.fillStyle = bg; lines.forEach(function (t, k) { var w = Math.min(W - 40, ctx.measureText(t).width + padX * 2); rrect(ctx, (W - w) / 2, y + k * h, w, h + 1, r); ctx.fill(); });
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; lines.forEach(function (t, k) { ctx.fillText(t, W / 2, y + k * h + h / 2 + z * 0.05); });
    return lines.length * h;
  }
  // one solid box round all the lines (the cover)
  function phBlock(ctx, lines, y, z, bg, ink, lh, fullW) {
    ctx.font = phFont(z); var h = z * lh, padY = z * 0.28, mw = 0; lines.forEach(function (t) { mw = Math.max(mw, ctx.measureText(t).width); });
    var bw = fullW ? W - 90 : Math.min(W - 90, mw + z * 1.1), bh = lines.length * h + padY * 2;
    ctx.fillStyle = bg; rrect(ctx, (W - bw) / 2, y, bw, bh, 24); ctx.fill();
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; lines.forEach(function (t, k) { ctx.fillText(t, W / 2, y + padY + k * h + h / 2 + z * 0.05); });
    return bh;
  }
  function drawPhoto(ctx, car, i) {
    var F = phOf(car), sl = car.slides[i] || { kind: 'tip', heading: '', body: '' }, e = eff(car, sl), shrunk = false;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    phBg(ctx, car, sl);
    var gp = phGap(car, sl), box = sl.pbox || F.box, sub = sl.psub || F.sub, bottom = H * clamp(Number(sl.py || F.ypos) || 0.9, 0.35, 0.97), maxW = W - 220, z, a, b, tot;
    if (sl.kind === 'cover') {
      var title = String(sl.heading || '').replace(/\*\*/g, '').trim(); if (F.bang && title && !/(‼️|!!)\s*$/.test(title)) title += ' ‼️';
      for (z = 82; z >= 34; z -= 2) {
        var hz = z * e.hs, bz = z * 1.05 * e.bs; ctx.font = phFont(hz); a = phWrap(ctx, title, maxW); ctx.font = phFont(bz); b = phWrap(ctx, sl.body, maxW);
        tot = a.length * hz * 1.16 + hz * 0.56 + (b.length ? b.length * bz * 1.16 + bz * 0.56 + (gp ? gp : -8) : 0); if (tot <= H * 0.5) break; shrunk = true;
      }
      var y = bottom - tot, th = phBlock(ctx, a, y, hz, box, phInk(box), 1.16, false);
      if (b.length) phBlock(ctx, b, y + th + (gp ? gp : -8), bz, sub, phInk(sub), 1.16, true);
    } else {
      var hd = String(sl.heading || '').replace(/\*\*/g, '').trim();
      if (sl.kind === 'tip' && (sl.num ? sl.num === 'on' : car.numbers !== false) && hd && !/^\d+[.)]/.test(hd)) hd = tipNumber(car, i) + '. ' + hd;
      for (z = 60; z >= 28; z -= 2) {
        var hz2 = z * e.hs, bz2 = z * e.bs; ctx.font = phFont(hz2); a = phWrap(ctx, hd, maxW); ctx.font = phFont(bz2); b = phWrap(ctx, sl.body, maxW);
        tot = a.length * hz2 * 1.22 + b.length * bz2 * 1.22 + (a.length && b.length ? gp : 0); if (tot <= H * 0.5) break; shrunk = true;
      }
      var y2 = bottom - tot, ink = phInk(box); y2 += phStickers(ctx, a, y2, hz2, box, ink, 1.22) + (a.length && b.length ? gp : 0); phStickers(ctx, b, y2, bz2, box, ink, 1.22);
    }
    if (car.handle === true) { ctx.font = '600 26px "DM Sans", Arial'; ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('@auntietobi_uk', W / 2, H - 30); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; }
    ctx.restore();
    return { over: false, shrunk: shrunk && z < 34 };
  }
  // pasted from ChatGPT: the lines before "1." are the cover (title, then subtitle); each number is a slide (heading + the lines under it)
  function photoPaste(text, addEnd) {
    var lines = String(text || '').split('\n').map(function (x) { return x.replace(/\*\*/g, '').replace(/^#+\s*/, '').trim(); }).filter(Boolean), num = /^(\d+)[.)]\s*/;
    var first = lines.findIndex(function (x) { return num.test(x); }); if (first < 0) return null;
    var pre = lines.slice(0, first), out = [{ kind: 'cover', heading: pre[0] || 'Your title here', body: pre.slice(1).join(' '), align: 'center' }];
    lines.slice(first).forEach(function (ln) {
      if (num.test(ln)) { var p = ln.replace(num, '').split('|'); out.push({ kind: 'tip', heading: p[0].trim(), body: p.slice(1).join('|').trim(), align: 'center' }); }
      else { var t = out[out.length - 1]; t.body = t.body ? t.body + ' ' + ln : ln; }
    });
    if (addEnd) out.push(endSlide());
    return out;
  }
  function phStarter(slides) {
    return { title: slides ? String(slides[0].heading).slice(0, 140) : 'Photo carousel', numbers: true, handle: false, swipe: false, swipeMode: 'off', caption: '', hashtags: '#NigeriansInUK #AuntieTobi',
      look: { kind: 'photo', id: 'photo', name: 'Photo + text boxes', photo: Object.assign({}, PHOTO) },
      slides: slides || [{ kind: 'cover', heading: '10 Dangerous Things Teenagers Have Started Considering Normal', body: 'For Parents Raising Children Aged 11–16.', align: 'center' },
        { kind: 'tip', heading: 'Disrespecting Adults and Calling It Confidence.', body: 'Some teenagers have started believing that being outspoken means they can speak rudely to parents, teachers and other adults without consequences.', align: 'center' },
        { kind: 'tip', heading: 'Lying to Parents to Protect Their Freedom.', body: 'Hiding important information, giving false explanations and deliberately keeping parents in the dark are becoming normalised among some teenagers.', align: 'center' }] };
  }
  function swipeOf(car) {
    var m = car.swipeMode || (isSpec(car) ? (car.look.spec.swipe ? 'all' : 'off') : (car.swipe !== false ? 'cover' : 'off'));
    return { mode: m, style: car.swipeStyle || 'text', pos: car.swipePos || 'br' };
  }
  function drawSwipe(ctx, car, i) {
    var o = swipeOf(car), n = car.slides.length, sl = car.slides[i] || {};
    if (o.mode === 'off' || n < 2 || i >= n - 1 || (o.mode === 'cover' && i !== 0)) return;
    var spec = isSpec(car), sp = spec ? car.look.spec : null, photo = spec && sp.bg.type === 'image' && sp.bg.img && (sp.bg.where === 'all' || i === 0);
    var pbg = sl.pic && sl.pic.img && sl.pic.mode === 'bg' && (sl.pic.fade || 0) < 0.5;
    var acc = spec ? sp.accent : isPurple(car) ? pur(car).acc : GREEN, quiet = spec ? sp.sub : isPurple(car) ? pur(car).acc : GREY, onImg = photo || pbg;
    var font = spec ? (window.HQStyle.FONTS[sp.font.body] || window.HQStyle.FONTS.dmsans).b : FB;
    var edge = spec ? (sp.frame.on ? sp.frame.inset + sp.frame.width : 0) + 64 : 112;
    // keep clear of the handle when it sits in the same corner
    var hp = spec ? sp.handle.pos : isPurple(car) ? 'none' : (car.handle !== false && sl.kind !== 'cover' && sl.kind !== 'end' ? 'bottom-center' : 'none');
    var clash = (o.pos === 'br' && hp === 'bottom-right') || (o.pos === 'bc' && hp === 'bottom-center');
    var base = (spec ? H - edge + 4 : H - 84) - (clash ? 62 : 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textBaseline = 'alphabetic';
    var txt = 'Swipe', fz = 32, arrowW = 46, gap = 12;
    if (o.style === 'arrow') {
      var d = 86, cx = o.pos === 'bc' ? W / 2 : W - edge - d / 2 + (o.pos === 'mr' ? 24 : 0), cy = o.pos === 'mr' ? H / 2 : base - d * 0.36;
      ctx.fillStyle = onImg ? 'rgba(255,255,255,0.92)' : acc; ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, 7); ctx.fill();
      ctx.strokeStyle = onImg ? '#111111' : (hexLum(acc) > 0.6 ? '#111111' : '#FFFFFF'); ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 17, cy); ctx.lineTo(cx + 15, cy); ctx.moveTo(cx + 2, cy - 14); ctx.lineTo(cx + 16, cy); ctx.lineTo(cx + 2, cy + 14); ctx.stroke();
      ctx.restore(); return;
    }
    ctx.font = '700 ' + fz + 'px ' + font; var tw = ctx.measureText(txt).width, bw = tw + gap + arrowW;
    var pill = o.style === 'pill', padX = pill ? 30 : 0, h = pill ? 70 : fz, totW = bw + padX * 2;
    var x = o.pos === 'bc' ? (W - totW) / 2 : W - edge - totW + (o.pos === 'mr' && pill ? 34 : 0), yMid = o.pos === 'mr' ? H / 2 : base - (pill ? h / 2 - 10 : fz * 0.36);
    var ink = pill ? (onImg ? '#111111' : (hexLum(acc) > 0.6 ? '#111111' : '#FFFFFF')) : (onImg ? '#FFFFFF' : spec ? acc : quiet);
    if (pill) { ctx.fillStyle = onImg ? 'rgba(255,255,255,0.92)' : acc; rrect(ctx, x, yMid - h / 2, totW, h, h / 2); ctx.fill(); }
    ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.textAlign = 'left'; ctx.fillText(txt, x + padX, yMid + fz * 0.36);
    var ax = x + padX + tw + gap; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(ax, yMid); ctx.lineTo(ax + arrowW - 4, yMid); ctx.moveTo(ax + arrowW - 16, yMid - 12); ctx.lineTo(ax + arrowW - 3, yMid); ctx.lineTo(ax + arrowW - 16, yMid + 12); ctx.stroke();
    ctx.restore();
  }
  // ── 🏁 Auntie Tobi last slide: 3 designs (green follow card, profile card, bold split), every line editable ──
  var AE = { design: 'green', face: true, heading: 'NIGERIAN LIVING IN THE UK? 👀', body: 'Don’t lose us! Tap **FOLLOW**', aeName: 'Auntie Tobi 💚', aeBtn: 'Follow', aeHandle: '@auntietobi_uk 💚',
    aeTopics: 'UK Updates • Opportunities • Businesses • Events', aeActs: '📌 SAVE • 📤 SHARE • 💬 CONNECT', aeApp: '📲 Auntie Tobi App — LINK IN BIO', aeC1: '#057A44', aeC2: '#D4AF37', aeC3: '#F2FBF6',
    bzTop: 'For business owners', bzS1: 'Register your business', bzS1b: 'Add it to the Auntie Tobi directory — it’s free', bzS2: 'Join the Business Club', bzS2b: 'Spotlights, collabs and promotion to our community',
    bzList: 'Free listing in the directory • Business Spotlights & collabs • Shared to our stories & community', bzBtn: 'Learn more — link in bio' };
  var AE_DESIGNS = [['green', '1 · Green follow card'], ['profile', '2 · Profile card'], ['split', '3 · Bold split']];
  // 💼 Business Club last slide (Dec 2026): register your business + join the Business Club — 3 designs, every line editable
  var BZ_DESIGNS = [['club1', '1 · Green & gold'], ['club2', '2 · Cream checklist'], ['club3', '3 · Navy bold']];
  var BZ = {
    club1: { heading: 'Get your business seen by **Nigerians in the UK**', body: '', bzTop: 'For business owners', aeC1: '#057A44', aeC2: '#D4AF37', aeC3: '#F2FBF6', face: false },
    club2: { heading: 'Let the community **find you**', body: 'Register your business on Auntie Tobi, then join the Business Club to grow with us.', bzTop: 'Own a business?', aeC1: '#057A44', aeC2: '#057A44', aeC3: '#F2FBF6', face: false },
    club3: { heading: 'Your business **deserves** to be seen', body: '', bzTop: 'Business owners', aeC1: '#102A43', aeC2: '#D4AF37', aeC3: '#F2FBF6', face: false }
  };
  function isClub(d) { return /^club/.test(d || ''); }
  function bzSlide(design) { var o = aeSlide(); o.design = design || 'club1'; Object.assign(o, BZ[o.design]); o.aeHandle = '@auntietobi_uk'; return o; }
  // switching design: lines still on the old design's wording take the new design's; anything you typed stays
  function bzSwitch(sl, to) {
    var from = sl.design, F = isClub(from) ? BZ[from] : AE, T = isClub(to) ? BZ[to] : AE;
    if (isClub(from) !== isClub(to)) { ['heading', 'body', 'aeHandle'].forEach(function (k) { sl[k] = isClub(to) ? (BZ[to][k] != null ? BZ[to][k] : '@auntietobi_uk') : AE[k]; }); ['aeC1', 'aeC2', 'aeC3', 'face', 'bzTop'].forEach(function (k) { if (T[k] != null) sl[k] = T[k]; }); delete sl.aeOff; }
    else Object.keys(T).forEach(function (k) { if (sl[k] == null || sl[k] === F[k]) sl[k] = T[k]; });
    sl.design = to; return sl;
  }
  function aeSlide() { var o = { kind: 'atend', align: 'center' }; Object.keys(AE).forEach(function (k) { o[k] = AE[k]; }); return o; }
  function aeFill(sl) { Object.keys(AE).forEach(function (k) { if (sl[k] == null || (k !== 'face' && sl[k] === '' && /^(heading|body)$/.test(k))) sl[k] = AE[k]; }); return sl; }
  function aeOf(sl) { var o = {}; Object.keys(AE).forEach(function (k) { o[k] = sl[k] == null ? AE[k] : sl[k]; }); if (o.face === 'false') o.face = false; return o; }
  var AEF = {};
  function aeFace(sl) {   // Auntie Tobi's face, or the picture uploaded for this slide
    var src = sl.aeImg ? picSrc(sl.aeImg) : '/tobi-face-512.png', p = AEF[src];
    if (!p) { p = AEF[src] = { im: new Image(), ok: false }; p.im.onload = function () { p.ok = true; picWaiters.slice().forEach(function (f) { try { f(); } catch (e) {} }); }; p.im.src = src; }
    return p;
  }
  function aeWait(car) {
    var club = car.slides.some(function (s) { return s.kind === 'atend' && isClub(s.design); });
    if (club && document.fonts) ['700 60px Fraunces', '400 60px Anton', '700 60px Poppins', '600 60px Poppins', '500 60px Poppins'].forEach(function (f) { try { document.fonts.load(f); } catch (e) {} });
    return Promise.all((club && document.fonts ? [document.fonts.ready] : []).concat(car.slides.filter(function (s) { return s.kind === 'atend' && aeOf(s).face; }).map(function (s) {
      var p = aeFace(s); return p.ok ? null : new Promise(function (ok) { p.im.addEventListener('load', ok, { once: true }); p.im.addEventListener('error', ok, { once: true }); setTimeout(ok, 15000); });
    })));
  }
  function aeHex(h) { h = String(h || '#000000').replace('#', ''); if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join(''); return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0]; }
  function aeMix(a, b, t) { var x = aeHex(a), y = aeHex(b); return '#' + x.map(function (v, k) { return ('0' + Math.round(v + (y[k] - v) * t).toString(16)).slice(-2); }).join(''); }
  function aeInk(bg) { return hexLum(bg) > 0.6 ? '#111111' : '#FFFFFF'; }
  function aeF(w) { return function (z) { return w + ' ' + Math.round(z) + 'px Poppins, "Inter Tight", Inter, Arial, sans-serif'; }; }
  function aeItems(t) { return String(t || '').replace(/\*\*/g, '').split(/\s*[•|·]\s*|\n+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6); }
  function aeOne(ctx, text, font, maxW, start, min) { var z = start; for (; z > min; z -= 1) { ctx.font = font(z); if (ctx.measureText(text).width <= maxW) break; } return z; }
  function aeCircle(ctx, sl, cx, cy, r, ring, ringW) {
    var p = aeFace(sl); ctx.save();
    if (ring) { ctx.beginPath(); ctx.arc(cx, cy, r + ringW, 0, 7); ctx.fillStyle = ring; ctx.fill(); }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = '#EDE6DA'; ctx.fill(); ctx.clip();
    if (p.ok) { var im = p.im, k = Math.max(2 * r / im.naturalWidth, 2 * r / im.naturalHeight); ctx.drawImage(im, cx - im.naturalWidth * k / 2, cy - im.naturalHeight * k / 2, im.naturalWidth * k, im.naturalHeight * k); }
    ctx.restore();
  }
  // wrapped words with **highlights** drawn as a coloured block ('box') or a thick underline ('under')
  function aeText(ctx, f, font, x, y, maxW, align, ink, hlBg, hlInk, mode) {
    ctx.font = font(f.size); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; var sp = ctx.measureText(' ').width, off = 0;
    f.lines.forEach(function (ln) {
      var xx = align === 'center' ? x + (maxW - ln.w) / 2 : x, base = y + off + f.size * 0.86; off += (ln.gap ? 0.75 : 1) * f.size * f.lh;
      var bx = mode === 'box' ? f.size * 0.16 : 0, extra = 0; ln.t.forEach(function (t, ti) { if (t.hl && !(ln.t[ti - 1] && ln.t[ti - 1].hl)) extra += ti ? bx : 0; if (t.hl && ln.t[ti + 1] && !ln.t[ti + 1].hl) extra += bx; });
      if (align === 'center') xx -= extra / 2;
      var pos = [], cx = xx; ln.t.forEach(function (t, ti) { if (bx && t.hl && ti && !ln.t[ti - 1].hl) cx += bx; pos.push(cx); cx += t.ww + (ln.t[ti + 1] && ln.t[ti + 1].join ? 0 : sp); if (bx && t.hl && ln.t[ti + 1] && !ln.t[ti + 1].hl) cx += bx; });
      for (var a = 0; a < ln.t.length; a++) {   // one block over highlighted words next to each other
        if (!ln.t[a].hl || mode === 'color') continue; var b = a; while (b + 1 < ln.t.length && ln.t[b + 1].hl) b++;
        var x0 = pos[a], x1 = pos[b] + ln.t[b].ww, padX = f.size * 0.14;
        ctx.fillStyle = hlBg;
        if (mode === 'under') ctx.fillRect(x0, base + f.size * 0.14, x1 - x0, Math.max(8, f.size * 0.15));
        else { rrect(ctx, x0 - padX, base - f.size * 0.86, x1 - x0 + padX * 2, f.size * 1.12, f.size * 0.2); ctx.fill(); }
        a = b;
      }
      ln.t.forEach(function (t, ti) { ctx.fillStyle = !t.hl || mode === 'under' ? ink : mode === 'color' ? hlBg : hlInk; ctx.fillText(t.w, pos[ti], base); });
    });
  }
  function aePill(ctx, text, cx, y, font, z, bg, ink, padX, h, line) {
    ctx.font = font(z); var w = ctx.measureText(text).width + padX * 2;
    if (line) { ctx.strokeStyle = bg; ctx.lineWidth = 3; rrect(ctx, cx - w / 2, y, w, h, h / 2); ctx.stroke(); } else { ctx.fillStyle = bg; rrect(ctx, cx - w / 2, y, w, h, h / 2); ctx.fill(); }
    ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, y + h / 2 + z * 0.04); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; return w;
  }
  function aeRow(ctx, items, font, maxW, start, min, padX, gap) {   // biggest size where a row of chips fits the width
    var z = start; for (; z > min; z -= 1) { ctx.font = font(z); var w = items.reduce(function (n, t) { return n + ctx.measureText(t).width + padX * 2; }, 0) + gap * (items.length - 1); if (w <= maxW) break; } return z;
  }
  function aeDots(ctx, items, cx, y, font, z, ink, dot) {   // "A • B • C" with coloured dots, centred
    ctx.font = font(z); var sep = '  •  ', sw2 = ctx.measureText(sep).width, w = items.reduce(function (n, t) { return n + ctx.measureText(t).width; }, 0) + sw2 * (items.length - 1), x = cx - w / 2;
    ctx.textBaseline = 'middle'; items.forEach(function (t, k) { ctx.fillStyle = ink; ctx.fillText(t, x, y); x += ctx.measureText(t).width; if (k < items.length - 1) { ctx.fillStyle = dot; ctx.fillText(sep, x, y); x += sw2; } }); ctx.textBaseline = 'alphabetic';
  }
  function aeDotsW(ctx, items, font, z) { ctx.font = font(z); var sw2 = ctx.measureText('  •  ').width; return items.reduce(function (n, t) { return n + ctx.measureText(t).width; }, 0) + sw2 * (items.length - 1); }

  // ✋ every line can be dragged: its offset is kept on the slide (aeOff) and its box is remembered for the editor
  var AEBOX = typeof WeakMap === 'function' ? new WeakMap() : null;
  function aeMov(ctx, sl, key, b, fn) {
    var o = (sl.aeOff && sl.aeOff[key]) || [0, 0]; ctx.save(); ctx.translate(o[0], o[1]); fn(); ctx.restore();
    var L = AEBOX && AEBOX.get(sl); if (L) L.push({ k: key, x: b[0] + o[0], y: b[1] + o[1], w: b[2], h: b[3] });
  }
  function aeGreen(ctx, d, sl, k, draw2) {
    var c1 = d.aeC1, c2 = d.aeC2, ink = aeInk(c1), dark = aeMix(c1, '#000000', 0.35), barH = 150, MW = W - 180, y = 0, cx = W / 2;
    var parts = [], add = function (key, h, fn) { parts.push({ key: key, h: h, fn: fn }); };
    if (d.face) { var r = Math.round(115 * k); add('face', 2 * r + 20 + 56 * k, function (yy) { aeCircle(ctx, sl, cx, yy + r + 10, r, c2, 10); }); }
    var hf = rtFit(ctx, d.heading, aeF(900), MW, 300 * k * d.hs, 74 * k * d.hs, Math.min(36, 74 * k * d.hs), 1.04, false); add('heading', hf.h, function (yy) { aeText(ctx, hf, aeF(900), 90, yy, MW, 'center', ink, c2, aeInk(c2), 'box'); });
    if (d.body) { var bf = rtFit(ctx, d.body, aeF(800), MW, 240 * k * d.bs, 64 * k * d.bs, Math.min(30, 64 * k * d.bs), 1.2, false); add('body', 40 * k + bf.h, function (yy) { aeText(ctx, bf, aeF(800), 90, yy + 40 * k, MW, 'center', ink, c2, aeInk(c2), 'box'); }); }
    if (d.aeHandle) { var hz = aeOne(ctx, d.aeHandle, aeF(800), MW - 80, 44 * k, 22), ph = hz * 1.75; add('handle', 34 * k + ph, function (yy) { aePill(ctx, d.aeHandle, cx, yy + 34 * k, aeF(800), hz, ink, c1, hz * 0.9, ph); }); }
    var tops = aeItems(d.aeTopics); if (tops.length) { var tz = 33 * k; while (tz > 18 && aeDotsW(ctx, tops, aeF(600), tz) > MW) tz -= 1; add('topics', 58 * k + tz, function (yy) { aeDots(ctx, tops, cx, yy + 58 * k + tz / 2, aeF(600), tz, ink, c2); }); }
    var acts = aeItems(d.aeActs); if (acts.length) { var az = aeRow(ctx, acts, aeF(800), MW, 34 * k, 16, 30 * k, 22 * k), ah = az * 2; add('acts', 40 * k + ah, function (yy) {
      ctx.font = aeF(800)(az); var ws = acts.map(function (t) { return ctx.measureText(t).width + 60 * k; }), tw = ws.reduce(function (a, b) { return a + b; }, 0) + 22 * k * (acts.length - 1), x = cx - tw / 2;
      acts.forEach(function (t, j) { aePill(ctx, t, x + ws[j] / 2, yy + 40 * k, aeF(800), az, aeMix(ink, c1, 0.4), ink, 30 * k, ah, true); x += ws[j] + 22 * k; }); }); }
    var total = parts.reduce(function (n, p) { return n + p.h; }, 0), room = H - barH - 30 - 150;
    if (!draw2) return total <= room;
    var g = ctx.createLinearGradient(0, 0, W * 0.5, H); g.addColorStop(0, aeMix(c1, '#FFFFFF', 0.06)); g.addColorStop(1, dark); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = aeInk(c1) === '#FFFFFF' ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)'; [[-60, 80, 300], [W + 40, 700, 220]].forEach(function (b) { ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, 7); ctx.fill(); });
    ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = c2; for (var dx = 30; dx < W; dx += 60) { ctx.beginPath(); ctx.arc(dx, H - barH - 16, 7, 0, 7); ctx.fill(); } ctx.restore();
    ctx.fillStyle = c2; ctx.fillRect(0, H - barH, W, barH);
    if (d.aeApp) aeMov(ctx, sl, 'app', [40, H - barH, W - 80, barH], function () { var appz = aeOne(ctx, d.aeApp, aeF(900), W - 120, 46, 22); ctx.font = aeF(900)(appz); ctx.fillStyle = aeInk(c2) === '#111111' ? aeMix(c1, '#000000', 0.55) : '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.aeApp, cx, H - barH / 2 + 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; });
    y = Math.max(90, 75 + (room - total) / 2); parts.forEach(function (p) { var y1 = y; aeMov(ctx, sl, p.key, [40, y1, W - 80, p.h], function () { p.fn(y1); }); y += p.h; }); return true;
  }
  function aeProfile(ctx, d, sl, k, draw2) {
    var c1 = d.aeC1, c2 = d.aeC2, bg = d.aeC3, ink = aeInk(bg), sub = aeMix(ink, bg, 0.3), MW = W - 160, x0 = 80, cx = W / 2, appH = d.aeApp ? 120 : 0;
    var parts = [], add = function (key, h, fn) { parts.push({ key: key, h: h, fn: fn }); };
    var hf = rtFit(ctx, d.heading, aeF(900), MW, 280 * k * d.hs, 70 * k * d.hs, Math.min(36, 70 * k * d.hs), 1.04, false); add('heading', hf.h, function (yy) { aeText(ctx, hf, aeF(900), x0, yy, MW, 'center', ink, c1, c1, 'color'); });
    // the profile card
    var r = d.face ? Math.round(85 * k) : 0, nz = aeOne(ctx, d.aeName || ' ', aeF(800), MW - 100 - (r ? 2 * r + 34 : 0), 46 * k, 22), hz = aeOne(ctx, d.aeHandle || ' ', aeF(600), MW - 100 - (r ? 2 * r + 34 : 0), 34 * k, 18);
    var row = !!(r || d.aeName || d.aeHandle), rowH = row ? Math.max(2 * r + 12, (d.aeName ? nz * 1.25 : 0) + (d.aeHandle ? hz * 1.3 : 0)) : 0, rowGap = row ? 40 * k : 0, btnH = 104 * k, bf = d.body ? rtFit(ctx, d.body, aeF(700), MW - 100, 150 * k * d.bs, 40 * k * d.bs, Math.min(22, 40 * k * d.bs), 1.25, false) : null, cardH = 50 * k + rowH + rowGap + btnH + (bf ? 26 * k + bf.h : 0) + 46 * k;
    add('card', 50 * k + cardH, function (yy) {
      var top = yy + 50 * k; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.10)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18; ctx.fillStyle = '#FFFFFF'; rrect(ctx, x0, top, MW, cardH, 44); ctx.fill(); ctx.restore();
      var iy = top + 50 * k, tx = x0 + 50;
      if (r) { aeCircle(ctx, sl, x0 + 50 + r + 6, iy + rowH / 2, r, c1, 6); tx = x0 + 50 + 2 * r + 12 + 34; }
      var nameY = iy + rowH / 2 - (d.aeHandle ? hz * 0.55 : -nz * 0.35); ctx.textAlign = 'left'; var tX = tx;
      if (d.aeName) { ctx.font = aeF(800)(nz); ctx.fillStyle = '#111111'; ctx.fillText(d.aeName, tX, nameY); }
      if (d.aeHandle) { ctx.font = aeF(600)(hz); ctx.fillStyle = '#6B7178'; ctx.fillText(d.aeHandle, tX, nameY + hz * 1.35); }
      ctx.textAlign = 'left';
      var by = iy + rowH + rowGap; ctx.fillStyle = c1; rrect(ctx, x0 + 50, by, MW - 100, btnH, 26); ctx.fill();
      var btz = aeOne(ctx, d.aeBtn || ' ', aeF(800), MW - 160, 46 * k, 20); ctx.font = aeF(800)(btz); ctx.fillStyle = aeInk(c1); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (d.aeBtn) ctx.fillText(d.aeBtn, cx, by + btnH / 2 + 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (bf) aeText(ctx, bf, aeF(700), x0 + 50, by + btnH + 26 * k, MW - 100, 'center', '#33383F', c1, c1, 'color');
    });
    var tops = aeItems(d.aeTopics); if (tops.length) { var tz = aeRow(ctx, tops, aeF(700), MW, 30 * k, 15, 22 * k, 12 * k), th = tz * 1.9; add('topics', 44 * k + th, function (yy) {
      ctx.font = aeF(700)(tz); var ws = tops.map(function (t) { return ctx.measureText(t).width + 44 * k; }), tw = ws.reduce(function (a, b) { return a + b; }, 0) + 12 * k * (tops.length - 1), x = cx - tw / 2;
      tops.forEach(function (t, j) { aePill(ctx, t, x + ws[j] / 2, yy + 44 * k, aeF(700), tz, aeMix(c1, '#FFFFFF', 0.88), aeMix(c1, '#000000', 0.3), 22 * k, th); x += ws[j] + 12 * k; }); }); }
    var acts = aeItems(d.aeActs); if (acts.length) { var az = 38 * k; while (az > 18 && aeDotsW(ctx, acts, aeF(800), az) > MW) az -= 1; add('acts', 44 * k + az, function (yy) { aeDots(ctx, acts, cx, yy + 44 * k + az / 2, aeF(800), az, ink, c2); }); }
    var total = parts.reduce(function (n, p) { return n + p.h; }, 0), room = H - 90 - (appH ? appH + 70 + 30 : 60);
    if (!draw2) return total <= room;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (d.aeApp) aeMov(ctx, sl, 'app', [80, H - 70 - appH, W - 160, appH], function () { var bx = 80, bw = W - 160, byy = H - 70 - appH; ctx.save(); ctx.setLineDash([12, 9]); ctx.strokeStyle = c1; ctx.lineWidth = 4; rrect(ctx, bx, byy, bw, appH, 30); ctx.stroke(); ctx.restore();
      var appz = aeOne(ctx, d.aeApp, aeF(800), bw - 60, 42, 20); ctx.font = aeF(800)(appz); ctx.fillStyle = c1; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.aeApp, W / 2, byy + appH / 2 + 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; });
    var y = Math.max(90, 90 + (room - total) / 2); parts.forEach(function (p) { var y1 = y; aeMov(ctx, sl, p.key, [40, y1, W - 80, p.h], function () { p.fn(y1); }); y += p.h; }); return true;
  }
  function aeSplit(ctx, d, sl, k, draw2) {
    var c1 = d.aeC1, c2 = d.aeC2, ink = aeInk(c1), topH = 600, x0 = 80, MW = W - 160, barH = 130, r = d.face ? 110 : 0;
    var hf = rtFit(ctx, d.heading, aeF(900), MW, topH * 0.82 - 150, 84 * d.hs, Math.min(36, 84 * d.hs), 1.0, false);
    var parts = [], add = function (key, h, fn) { parts.push({ key: key, h: h, fn: fn }); };
    if (d.body) { var bf = rtFit(ctx, d.body, aeF(900), MW - (r ? 2 * r - 40 : 0), 260 * k * d.bs, 76 * k * d.bs, Math.min(30, 76 * k * d.bs), 1.15, false); add('body', bf.h + 14, function (yy) { aeText(ctx, bf, aeF(900), x0, yy, MW - (r ? 2 * r - 40 : 0), 'left', ink, c2, c2, 'under'); }); }
    if (d.aeHandle) { var hz = aeOne(ctx, d.aeHandle, aeF(700), MW, 44 * k, 20); add('handle', 30 * k + hz * 1.2, function (yy) { ctx.font = aeF(700)(hz); ctx.fillStyle = aeMix(ink, c1, 0.2); ctx.fillText(d.aeHandle, x0, yy + 30 * k + hz); }); }
    var tops = aeItems(d.aeTopics); if (tops.length) { var cols = tops.length > 1 ? 2 : 1, cw = (MW - 18 * (cols - 1)) / cols, rows = Math.ceil(tops.length / cols), tz = 36 * k;
      ctx.font = aeF(700)(tz); while (tz > 16 && tops.some(function (t) { ctx.font = aeF(700)(tz); return ctx.measureText(t).width > cw - 52; })) tz -= 1; var chH = tz * 2.1;
      add('topics', 50 * k + rows * chH + (rows - 1) * 18, function (yy) { tops.forEach(function (t, j) { var cx0 = x0 + (j % cols) * (cw + 18), cy0 = yy + 50 * k + Math.floor(j / cols) * (chH + 18); ctx.fillStyle = ink === '#FFFFFF' ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.07)'; rrect(ctx, cx0, cy0, cw, chH, 20); ctx.fill(); ctx.font = aeF(700)(tz); ctx.fillStyle = ink; ctx.textBaseline = 'middle'; ctx.fillText(t, cx0 + 26, cy0 + chH / 2 + 2); ctx.textBaseline = 'alphabetic'; }); }); }
    var acts = aeItems(d.aeActs); if (acts.length) { var az = 38 * k; while (az > 18 && aeDotsW(ctx, acts, aeF(800), az) > MW) az -= 1; add('acts', 46 * k + az, function (yy) { var w = aeDotsW(ctx, acts, aeF(800), az); aeDots(ctx, acts, x0 + w / 2, yy + 46 * k + az / 2, aeF(800), az, c2, c2); }); }
    var startY = topH + 30, total = parts.reduce(function (n, p) { return n + p.h; }, 0), room = H - (d.aeApp ? barH : 0) - 36 - startY;
    if (!draw2) return total <= room;
    ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = c2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, topH * 0.82); ctx.lineTo(0, topH); ctx.closePath(); ctx.fill();
    var hy = 110 + Math.max(0, (topH * 0.82 - 150 - hf.h) / 2); aeMov(ctx, sl, 'heading', [x0 - 20, hy - 10, MW + 40, hf.h + 20], function () { aeText(ctx, hf, aeF(900), x0, hy, MW, 'left', aeInk(c2), c1, aeInk(c1), 'box'); });
    if (r) aeMov(ctx, sl, 'face', [W - 90 - 2 * r - 10, 460, 2 * r + 20, 2 * r + 20], function () { aeCircle(ctx, sl, W - 90 - r, 470 + r, r, '#FFFFFF', 10); });
    if (d.aeApp) { ctx.fillStyle = aeMix(c1, '#000000', 0.55); ctx.fillRect(0, H - barH, W, barH); aeMov(ctx, sl, 'app', [40, H - barH, W - 80, barH], function () { var appz = aeOne(ctx, d.aeApp, aeF(800), W - 100, 44, 20); ctx.font = aeF(800)(appz); ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.aeApp, W / 2, H - barH / 2 + 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }); }
    var y = startY + Math.max(0, (room - total) / 3); parts.forEach(function (p) { var y1 = y; aeMov(ctx, sl, p.key, [40, y1, W - 80, p.h], function () { p.fn(y1); }); y += p.h; }); return true;
  }
  // ── 💼 Business Club designs ──
  function bzSerif(z) { return '700 ' + Math.round(z) + 'px Fraunces, Georgia, serif'; }
  function bzAnton(z) { return '400 ' + Math.round(z) + 'px Anton, Impact, sans-serif'; }
  function bzArrow(ctx, x, y, s, col, diag) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, s * 0.11); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    if (diag) { ctx.moveTo(x, y + s); ctx.lineTo(x + s, y); ctx.moveTo(x + s * 0.2, y); ctx.lineTo(x + s, y); ctx.lineTo(x + s, y + s * 0.8); } else { ctx.moveTo(x, y + s / 2); ctx.lineTo(x + s, y + s / 2); ctx.moveTo(x + s * 0.6, y + s * 0.15); ctx.lineTo(x + s, y + s / 2); ctx.lineTo(x + s * 0.6, y + s * 0.85); }
    ctx.stroke(); ctx.restore(); }
  function bzTick(ctx, cx, cy, r, col) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = r * 0.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - r * 0.42, cy + r * 0.04); ctx.lineTo(cx - r * 0.1, cy + r * 0.36); ctx.lineTo(cx + r * 0.45, cy - r * 0.3); ctx.stroke(); ctx.restore(); }
  function bzStep(ctx, d, n, t, sub, k, maxW) {   // one numbered step: returns { h, fn(x, y) }
    var cz = 64 * k, tz = aeOne(ctx, t || ' ', aeF(700), maxW - cz - 24 * k, 40 * k, 20), sf = sub ? rtFit(ctx, sub, aeF(500), maxW - cz - 24 * k, 120 * k, 30 * k, 18, 1.35, false) : null;
    var h = Math.max(cz, (t ? tz * 1.25 : 0) + (sf ? 4 * k + sf.h : 0));
    return { h: h, fn: function (x, y) {
      ctx.fillStyle = d.aeC2; ctx.beginPath(); ctx.arc(x + cz / 2, y + cz / 2, cz / 2, 0, 7); ctx.fill();
      ctx.fillStyle = aeInk(d.aeC2) === '#111111' ? aeMix(d.aeC1, '#000000', 0.4) : '#FFFFFF'; ctx.font = aeF(700)(30 * k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), x + cz / 2, y + cz / 2 + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      var tx = x + cz + 24 * k; if (t) { ctx.font = aeF(700)(tz); ctx.fillStyle = aeInk(d.aeC1); ctx.fillText(t, tx, y + tz * 0.98); }
      if (sf) rtDraw(ctx, sf, aeF(500), tx, y + (t ? tz * 1.25 : 0) + 4 * k, maxW - cz - 24 * k, 'left', aeMix(aeInk(d.aeC1), d.aeC1, 0.22), d.aeC2);
    } };
  }
  function bzGreen(ctx, d, sl, k, draw2) {
    var c1 = d.aeC1, c2 = d.aeC2, ink = aeInk(c1), x0 = 88, MW = W - 176, parts = [], add = function (key, h, fn) { parts.push({ key: key, h: h, fn: fn }); };
    if (d.bzTop) { var ez = 26 * k; add('top', ez * 1.5 + 40 * k, function (yy) { ctx.fillStyle = c2; rrect(ctx, x0, yy + ez * 0.6, 44, 4, 2); ctx.fill(); ctx.font = aeF(600)(ez); if ('letterSpacing' in ctx) ctx.letterSpacing = '2px'; ctx.fillText(d.bzTop.toUpperCase(), x0 + 58, yy + ez * 0.95); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }); }
    var hf = rtFit(ctx, d.heading, bzSerif, Math.min(MW, 820), 460 * k * d.hs, 96 * k * d.hs, 40, 1.06, false); add('heading', hf.h + 48 * k, function (yy) { rtDraw(ctx, hf, bzSerif, x0, yy, Math.min(MW, 820), 'left', ink, c2); });
    [[1, d.bzS1, d.bzS1b, 's1'], [2, d.bzS2, d.bzS2b, 's2']].forEach(function (s0) { if (!s0[1] && !s0[2]) return; var st = bzStep(ctx, d, s0[0], s0[1], s0[2], k, MW); add(s0[3], st.h + 30 * k, function (yy) { st.fn(x0, yy); }); });
    var bz = d.bzBtn ? aeOne(ctx, d.bzBtn, aeF(700), MW - 160, 38 * k, 20) : 0, bh = bz * 2.4, fz = 30 * k, footH = d.aeHandle || d.face ? 26 + 50 * k : 0;
    var total = parts.reduce(function (n, p) { return n + p.h; }, 0), room = H - 96 - 80 - (bz ? bh + 28 : 0) - footH;
    if (!draw2) return total <= room;
    ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.strokeStyle = c2; ctx.globalAlpha = 0.9; ctx.lineWidth = 52; ctx.beginPath(); ctx.arc(W + 30, -50, 230, 0, 7); ctx.stroke(); ctx.restore();
    var y = 96, spare = Math.max(0, room - total), lift = Math.min(spare * 0.45, 140); parts.forEach(function (p) { if (p.key === 's1') y += lift; var y1 = y; aeMov(ctx, sl, p.key, [40, y1, W - 80, p.h], function () { ctx.fillStyle = p.key === 'top' ? c2 : ink; p.fn(y1); }); y += p.h; });
    var by = H - 80 - footH - (bz ? bh : 0);
    if (bz) aeMov(ctx, sl, 'btn', [x0, by, MW, bh], function () { ctx.font = aeF(700)(bz); var tw = ctx.measureText(d.bzBtn).width, w = tw + bz * 2.3 + bz * 1.0; ctx.fillStyle = c2; rrect(ctx, x0, by, w, bh, bh / 2); ctx.fill(); var bi = aeInk(c2) === '#111111' ? aeMix(c1, '#000000', 0.4) : '#FFFFFF'; ctx.fillStyle = bi; ctx.textBaseline = 'middle'; ctx.fillText(d.bzBtn, x0 + bz * 1.15, by + bh / 2 + 1); ctx.textBaseline = 'alphabetic'; bzArrow(ctx, x0 + bz * 1.15 + tw + bz * 0.5, by + bh / 2 - bz * 0.45, bz * 0.9, bi, false); });
    if (footH) aeMov(ctx, sl, 'handle', [x0, H - 80 - footH, MW, footH], function () { var fy = H - 80 - footH; ctx.fillStyle = aeInk(c1) === '#FFFFFF' ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.15)'; ctx.fillRect(x0, fy, MW, 2); var fx = x0, cy = fy + 26 + 25 * k;
      if (d.face) { aeCircle(ctx, sl, fx + 25 * k, cy, 25 * k, c2, 3); fx += 50 * k + 16; } ctx.font = bzSerif(40 * k); ctx.fillStyle = ink; ctx.textBaseline = 'middle'; ctx.fillText('Auntie Tobi', fx, cy); if (d.aeHandle) { ctx.font = aeF(600)(fz); ctx.fillStyle = aeMix(ink, c1, 0.22); ctx.textAlign = 'right'; ctx.fillText(d.aeHandle, x0 + MW, cy); ctx.textAlign = 'left'; } ctx.textBaseline = 'alphabetic'; });
    return true;
  }
  function bzCream(ctx, d, sl, k, draw2) {
    var c1 = d.aeC1, bg = d.aeC3, card = aeMix(bg, '#FFFFFF', 0.75), m = 64, pad = 72 * k, x0 = m + 4 + pad, MW = W - 2 * x0, cx = W / 2, parts = [], add = function (key, h, fn) { parts.push({ key: key, h: h, fn: fn }); };
    if (d.bzTop) { var ez = 26 * k, eh = ez * 2.1; add('top', eh + 40 * k, function (yy) { ctx.font = aeF(600)(ez); var t = d.bzTop.toUpperCase(); if ('letterSpacing' in ctx) ctx.letterSpacing = '2px'; aePill(ctx, t, cx, yy, aeF(600), ez, c1, aeInk(c1), ez * 1.2, eh); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; }); }
    var hf = rtFit(ctx, d.heading, bzSerif, MW, 300 * k * d.hs, 84 * k * d.hs, 36, 1.06, false); add('heading', hf.h, function (yy) { rtDraw(ctx, hf, bzSerif, x0, yy, MW, 'center', c1, aeMix(c1, '#000000', 0.35)); });
    if (d.body) { var bf = rtFit(ctx, d.body, aeF(500), Math.min(MW, 760), 160 * k * d.bs, 32 * k * d.bs, 18, 1.45, false); add('body', 22 * k + bf.h, function (yy) { rtDraw(ctx, bf, aeF(500), x0 + (MW - Math.min(MW, 760)) / 2, yy + 22 * k, Math.min(MW, 760), 'center', '#4A4A4A', c1); }); }
    var items = aeItems(d.bzList).slice(0, 5); if (items.length) { var iz = 34 * k; items.forEach(function (t) { iz = Math.min(iz, aeOne(ctx, t, aeF(600), MW - 56 - 44 * k - 22, 34 * k, 18)); }); var rh = Math.max(44 * k, iz * 1.5) + 40 * k;
      add('list', 40 * k + items.length * rh + (items.length - 1) * 16 * k, function (yy) { items.forEach(function (t, j) { var ry = yy + 40 * k + j * (rh + 16 * k); ctx.fillStyle = bg; rrect(ctx, x0, ry, MW, rh, 20); ctx.fill(); bzTick(ctx, x0 + 28 + 22 * k, ry + rh / 2, 20 * k, c1); ctx.font = aeF(600)(iz); ctx.fillStyle = '#1B1B1B'; ctx.textBaseline = 'middle'; ctx.fillText(t, x0 + 28 + 44 * k + 22, ry + rh / 2 + 1); ctx.textBaseline = 'alphabetic'; }); }); }
    var bz = d.bzBtn ? aeOne(ctx, d.bzBtn, aeF(700), MW - 104, 40 * k, 20) : 0, bh = bz * 2.4, hz = d.aeHandle ? 28 * k : 0, botH = (bz ? bh : 0) + (hz ? 22 + hz * 1.4 : 0);
    var top = m + 4 + 80 * k, total = parts.reduce(function (n, p) { return n + p.h; }, 0), room = H - m - 4 - 64 * k - botH - 30 - top;
    if (!draw2) return total <= room;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = card; rrect(ctx, m, m, W - 2 * m, H - 2 * m, 40); ctx.fill(); ctx.strokeStyle = c1; ctx.lineWidth = 4; rrect(ctx, m + 2, m + 2, W - 2 * m - 4, H - 2 * m - 4, 38); ctx.stroke();
    var y = top; parts.forEach(function (p) { var y1 = y; aeMov(ctx, sl, p.key, [x0, y1, MW, p.h], function () { p.fn(y1); }); y += p.h; });
    var by = H - m - 4 - 64 * k - botH;
    if (bz) aeMov(ctx, sl, 'btn', [x0, by, MW, bh], function () { ctx.font = aeF(700)(bz); var w = ctx.measureText(d.bzBtn).width + 104; ctx.fillStyle = c1; rrect(ctx, cx - w / 2, by, w, bh, 22); ctx.fill(); ctx.fillStyle = aeInk(c1); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.bzBtn, cx, by + bh / 2 + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; });
    if (hz) aeMov(ctx, sl, 'handle', [x0, by + (bz ? bh : 0) + 10, MW, hz * 1.4 + 12], function () { ctx.font = aeF(600)(hz); ctx.fillStyle = '#6B5B3E'; ctx.textAlign = 'center'; ctx.fillText(d.aeHandle, cx, by + (bz ? bh : 0) + 22 + hz); ctx.textAlign = 'left'; });
    return true;
  }
  function bzNavy(ctx, d, sl, k, draw2) {
    var c1 = d.aeC1, c2 = d.aeC2, ink = aeInk(c1), x0 = 80, MW = W - 160, parts = [], add = function (key, h, fn) { parts.push({ key: key, h: h, fn: fn }); }, soft = aeMix(ink, c1, 0.25);
    var tz = 28 * k; add('top', tz * 1.4 + 56 * k, function (yy) { ctx.font = aeF(600)(tz); if (d.bzTop) { ctx.fillStyle = c2; if ('letterSpacing' in ctx) ctx.letterSpacing = '2px'; ctx.fillText(d.bzTop.toUpperCase(), x0, yy + tz); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; } if (d.aeHandle) { ctx.fillStyle = soft; ctx.textAlign = 'right'; ctx.fillText(d.aeHandle, x0 + MW, yy + tz); ctx.textAlign = 'left'; } });
    var hf = rtFit(ctx, d.heading, bzAnton, MW, 470 * k * d.hs, 144 * k * d.hs, 50, 0.98, true); add('heading', hf.h + 52 * k, function (yy) { rtDraw(ctx, hf, bzAnton, x0, yy, MW, 'left', ink, c2); });
    var cw = (MW - 24) / 2, steps = [[1, d.bzS1, d.bzS1b], [2, d.bzS2, d.bzS2b]].filter(function (s0) { return s0[1] || s0[2]; });
    if (steps.length) { var fit = steps.map(function (s0) { var t = s0[1] ? rtFit(ctx, s0[1], aeF(700), cw - 64, 100 * k, 38 * k, 20, 1.2, false) : null, u = s0[2] ? rtFit(ctx, s0[2], aeF(500), cw - 64, 90 * k, 27 * k, 16, 1.4, false) : null; return { t: t, u: u, n: s0[0] }; });
      var chH = 68 * k + Math.max.apply(null, fit.map(function (f) { return 44 * k * 1.2 + (f.t ? 14 * k + f.t.h : 0) + (f.u ? 14 * k + f.u.h : 0); }));
      add('steps', chH, function (yy) { fit.forEach(function (f, j) { var bx = steps.length === 1 ? x0 : x0 + j * (cw + 24), bw = steps.length === 1 ? MW : cw; ctx.fillStyle = ink === '#FFFFFF' ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)'; rrect(ctx, bx, yy, bw, chH, 28); ctx.fill(); ctx.strokeStyle = ink === '#FFFFFF' ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.12)'; ctx.lineWidth = 2; rrect(ctx, bx + 1, yy + 1, bw - 2, chH - 2, 27); ctx.stroke();
        var iy = yy + 34 * k; ctx.font = bzAnton(44 * k); ctx.fillStyle = c2; ctx.fillText('STEP ' + f.n, bx + 32, iy + 44 * k * 0.95); iy += 44 * k * 1.2;
        if (f.t) { rtDraw(ctx, f.t, aeF(700), bx + 32, iy + 14 * k, bw - 64, 'left', ink, c2); iy += 14 * k + f.t.h; } if (f.u) rtDraw(ctx, f.u, aeF(500), bx + 32, iy + 14 * k, bw - 64, 'left', aeMix(ink, c1, 0.2), c2); }); }); }
    var bz = d.bzBtn ? aeOne(ctx, d.bzBtn.toUpperCase(), bzAnton, MW - 80 - 90 * k, 64 * k, 28) : 0, bh = bz + 68 * k;
    var total = parts.reduce(function (n, p) { return n + p.h; }, 0), room = H - 88 - 72 - (bz ? bh + 30 : 0);
    if (!draw2) return total <= room;
    ctx.fillStyle = c1; ctx.fillRect(0, 0, W, H);
    var y = 88; parts.forEach(function (p) { var y1 = y; aeMov(ctx, sl, p.key, [40, y1, W - 80, p.h], function () { p.fn(y1); }); y += p.h; });
    if (d.face) aeMov(ctx, sl, 'face', [W - 80 - 150, 88 + tz * 1.4 + 56 * k + 10, 150, 150], function () { aeCircle(ctx, sl, W - 80 - 66, 88 + tz * 1.4 + 56 * k + 76, 60, c2, 6); });
    if (bz) aeMov(ctx, sl, 'btn', [x0, H - 72 - bh, MW, bh], function () { var by = H - 72 - bh; ctx.fillStyle = c2; rrect(ctx, x0, by, MW, bh, 28); ctx.fill(); ctx.font = bzAnton(bz); ctx.fillStyle = aeInk(c2) === '#111111' ? c1 : '#FFFFFF'; ctx.textBaseline = 'middle'; ctx.fillText(d.bzBtn.toUpperCase(), x0 + 40, by + bh / 2 + 2); ctx.textBaseline = 'alphabetic'; bzArrow(ctx, x0 + MW - 40 - 56 * k, by + bh / 2 - 28 * k, 56 * k, ctx.fillStyle, true); });
    return true;
  }
  function drawAtEnd(ctx, car, i) {
    var sl = car.slides[i], d = aeOf(sl); d.hs = clamp(Number(sl.hs) || 1, 0.4, 1.6); d.bs = clamp(Number(sl.bs) || 1, 0.4, 1.6); var fn = d.design === 'profile' ? aeProfile : d.design === 'split' ? aeSplit : d.design === 'club1' ? bzGreen : d.design === 'club2' ? bzCream : d.design === 'club3' ? bzNavy : aeGreen, k = 1;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    for (; k > 0.55; k -= 0.04) if (fn(ctx, d, sl, k, false)) break;
    if (AEBOX) AEBOX.set(sl, []); fn(ctx, d, sl, k, true); ctx.restore();
    return { over: k <= 0.55, shrunk: k < 0.88 };
  }
  function draw(ctx, car0, i, wt) {
    // the looks' own swipe text is switched off — drawSwipe draws the one the user chose
    var car = Object.assign({}, car0, { swipe: false });
    if (isSpec(car0)) car.look = Object.assign({}, car0.look, { spec: Object.assign({}, car0.look.spec, { swipe: false }) });
    if (isSpot(car0)) { var rs = window.HQSpotCar.draw(ctx, car0, i, picImg), ss = car0.slides[i]; if (ss && ss.deco && ss.deco.length) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ss.deco.forEach(function (d) { drawDeco(ctx, d); }); ctx.restore(); } return rs; }
    var sl0 = car.slides[i], r = sl0 && sl0.kind === 'atend' ? drawAtEnd(ctx, car, i) : isShare(car) ? drawShare(ctx, car, i) : isFaq(car) ? drawFaq(ctx, car, i) : isNews(car) ? drawNews(ctx, car, i) : isTweet(car) ? drawTweet(ctx, car, i) : isPhoto(car) ? drawPhoto(ctx, car, i) : isWalk(car) ? drawWalk(ctx, car, i, wt) : isFtl(car) ? drawFtl(ctx, car, i) : sl0 && NEWK[sl0.kind] ? drawLayout(ctx, car, i) : isPurple(car) ? drawPurple(ctx, car, i) : isSpec(car) ? drawSpec(ctx, car, i) : drawWhite(ctx, car, i), sl = sl0;
    if (!(sl0 && sl0.kind === 'atend')) drawSwipe(ctx, car0, i);
    if (sl && sl.deco && sl.deco.length) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); sl.deco.forEach(function (d) { drawDeco(ctx, d); }); ctx.restore(); }
    return r;
  }

  // ── ✨ decorations: arrows, stickers, shapes, emoji (x/y = centre, 0–1; s = size; r = turn in degrees) ──
  var DECO = {
    'arrow-curly': '↪️ Curly arrow', 'arrow-straight': '➡️ Straight arrow', 'arrow-loop': '➰ Loop arrow', 'arrow-down': '⤵️ Down arrow', swipe: '👉 Swipe sign',
    brush: '🖌️ Brush stroke', scribble: '〰️ Scribble underline', ring: '⭕ Hand-drawn circle', sparkle: '✨ Sparkle', star: '⭐ Star', heart: '❤️ Heart', tick: '✅ Tick', cross: '❌ Cross',
    badge: '🏷️ Badge (TIP, NEW…)', bubble: '💬 Speech bubble', quote: '❝ Quote marks', tape: '📎 Tape', dots: '⠿ Dots', blob: '🫧 Soft blob', emoji: '😀 Any emoji'
  };
  function hexLum(h) { h = String(h || '#000').replace('#', ''); var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
  function head(ctx, x, y, ang, sz) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - sz * Math.cos(ang - 0.5), y - sz * Math.sin(ang - 0.5)); ctx.moveTo(x, y); ctx.lineTo(x - sz * Math.cos(ang + 0.5), y - sz * Math.sin(ang + 0.5)); ctx.stroke(); }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function star(ctx, pts, ro, ri) { ctx.beginPath(); for (var k = 0; k < pts * 2; k++) { var rad = k % 2 ? ri : ro, a = -Math.PI / 2 + k * Math.PI / pts; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad); } ctx.closePath(); }
  function drawDeco(ctx, d) {
    var c = d.c || '#057A44', S = 200 * (d.s || 1);
    ctx.save(); ctx.translate(d.x * W, d.y * H); ctx.rotate((d.r || 0) * Math.PI / 180); if (d.flip) ctx.scale(-1, 1);
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, S * 0.06);
    var t = d.t;
    if (t === 'arrow-curly') { ctx.beginPath(); ctx.moveTo(-S * 0.5, S * 0.25); ctx.bezierCurveTo(-S * 0.35, -S * 0.35, S * 0.15, -S * 0.4, S * 0.45, -S * 0.05); ctx.stroke(); head(ctx, S * 0.45, -S * 0.05, 0.75, S * 0.2); }
    else if (t === 'arrow-straight') { ctx.beginPath(); ctx.moveTo(-S * 0.5, 0); ctx.lineTo(S * 0.48, 0); ctx.stroke(); head(ctx, S * 0.5, 0, 0, S * 0.22); }
    else if (t === 'arrow-loop') { ctx.beginPath(); ctx.moveTo(-S * 0.55, S * 0.2); ctx.bezierCurveTo(-S * 0.2, S * 0.2, -S * 0.05, -S * 0.35, -S * 0.25, -S * 0.3); ctx.bezierCurveTo(-S * 0.45, -S * 0.25, -S * 0.2, S * 0.25, S * 0.1, S * 0.1); ctx.quadraticCurveTo(S * 0.3, 0, S * 0.5, -S * 0.1); ctx.stroke(); head(ctx, S * 0.5, -S * 0.1, -0.45, S * 0.2); }
    else if (t === 'arrow-down') { ctx.beginPath(); ctx.moveTo(-S * 0.35, -S * 0.45); ctx.bezierCurveTo(S * 0.35, -S * 0.4, S * 0.35, S * 0.1, S * 0.05, S * 0.45); ctx.stroke(); head(ctx, S * 0.05, S * 0.45, 2.1, S * 0.2); }
    else if (t === 'swipe') { var tx = d.txt || 'Swipe'; ctx.font = '800 ' + Math.round(S * 0.22) + 'px Poppins, Arial'; var tw = ctx.measureText(tx).width, w = tw + S * 0.55, h = S * 0.38; rrect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.fillStyle = hexLum(c) > 0.6 ? '#111' : '#fff'; ctx.strokeStyle = ctx.fillStyle; ctx.textBaseline = 'middle'; ctx.fillText(tx, -w / 2 + S * 0.14, 2); ctx.lineWidth = Math.max(3, S * 0.035); ctx.beginPath(); ctx.moveTo(w / 2 - S * 0.33, 0); ctx.lineTo(w / 2 - S * 0.12, 0); ctx.stroke(); head(ctx, w / 2 - S * 0.12, 0, 0, S * 0.09); }
    else if (t === 'brush') { ctx.globalAlpha = 0.92; ctx.beginPath(); ctx.moveTo(-S * 0.6, -S * 0.05); ctx.quadraticCurveTo(0, -S * 0.14, S * 0.62, -S * 0.08); ctx.lineTo(S * 0.58, S * 0.06); ctx.quadraticCurveTo(0, S * 0.12, -S * 0.58, S * 0.08); ctx.closePath(); ctx.fill(); }
    else if (t === 'scribble') { ctx.beginPath(); for (var k = 0; k <= 10; k++) { var xx = -S * 0.6 + k * S * 0.12, yy = (k % 2 ? -1 : 1) * S * 0.05; ctx[k ? 'lineTo' : 'moveTo'](xx, yy); } ctx.stroke(); }
    else if (t === 'ring') { ctx.beginPath(); ctx.ellipse(0, 0, S * 0.6, S * 0.32, -0.05, 0.2, Math.PI * 2 + 0.1); ctx.stroke(); ctx.globalAlpha = 0.6; ctx.lineWidth *= 0.6; ctx.beginPath(); ctx.ellipse(S * 0.02, -S * 0.02, S * 0.62, S * 0.3, 0.04, 0, Math.PI * 1.2); ctx.stroke(); }
    else if (t === 'sparkle') { [[0, 0, 1], [S * 0.38, -S * 0.3, 0.45], [-S * 0.34, S * 0.32, 0.35]].forEach(function (q) { ctx.save(); ctx.translate(q[0], q[1]); star(ctx, 4, S * 0.3 * q[2], S * 0.07 * q[2]); ctx.fill(); ctx.restore(); }); }
    else if (t === 'star') { star(ctx, 5, S * 0.4, S * 0.17); ctx.fill(); }
    else if (t === 'heart') { var hs = S * 0.4; ctx.beginPath(); ctx.moveTo(0, hs * 0.9); ctx.bezierCurveTo(-hs * 1.4, -hs * 0.1, -hs * 0.6, -hs * 1.1, 0, -hs * 0.35); ctx.bezierCurveTo(hs * 0.6, -hs * 1.1, hs * 1.4, -hs * 0.1, 0, hs * 0.9); ctx.fill(); }
    else if (t === 'tick' || t === 'cross') { ctx.beginPath(); ctx.arc(0, 0, S * 0.36, 0, 7); ctx.fill(); ctx.strokeStyle = hexLum(c) > 0.6 ? '#111' : '#fff'; ctx.lineWidth = S * 0.07; ctx.beginPath(); if (t === 'tick') { ctx.moveTo(-S * 0.16, 0); ctx.lineTo(-S * 0.03, S * 0.13); ctx.lineTo(S * 0.18, -S * 0.12); } else { ctx.moveTo(-S * 0.13, -S * 0.13); ctx.lineTo(S * 0.13, S * 0.13); ctx.moveTo(S * 0.13, -S * 0.13); ctx.lineTo(-S * 0.13, S * 0.13); } ctx.stroke(); }
    else if (t === 'badge' || t === 'bubble') {
      var bt = d.txt || (t === 'badge' ? 'TIP' : 'Did you know?'); ctx.font = '800 ' + Math.round(S * (t === 'badge' ? 0.24 : 0.2)) + 'px Poppins, Arial'; var bw = ctx.measureText(bt).width + S * 0.36, bh = S * (t === 'badge' ? 0.4 : 0.42);
      rrect(ctx, -bw / 2, -bh / 2, bw, bh, t === 'badge' ? bh / 2 : S * 0.1); ctx.fill();
      if (t === 'bubble') { ctx.beginPath(); ctx.moveTo(-bw * 0.25, bh / 2 - 2); ctx.lineTo(-bw * 0.32, bh / 2 + S * 0.16); ctx.lineTo(-bw * 0.08, bh / 2 - 2); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = hexLum(c) > 0.6 ? '#111' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(bt, 0, 2);
    }
    else if (t === 'quote') { ctx.font = '900 ' + Math.round(S * 0.9) + 'px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('“', 0, S * 0.2); }
    else if (t === 'tape') { ctx.globalAlpha = 0.55; ctx.fillRect(-S * 0.4, -S * 0.1, S * 0.8, S * 0.2); }
    else if (t === 'dots') { for (var r2 = 0; r2 < 4; r2++) for (var c2 = 0; c2 < 4; c2++) { ctx.beginPath(); ctx.arc(-S * 0.3 + c2 * S * 0.2, -S * 0.3 + r2 * S * 0.2, S * 0.035, 0, 7); ctx.fill(); } }
    else if (t === 'blob') { ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.moveTo(S * 0.5, 0); ctx.bezierCurveTo(S * 0.5, S * 0.4, S * 0.1, S * 0.5, -S * 0.2, S * 0.4); ctx.bezierCurveTo(-S * 0.6, S * 0.3, -S * 0.55, -S * 0.3, -S * 0.15, -S * 0.42); ctx.bezierCurveTo(S * 0.2, -S * 0.55, S * 0.5, -S * 0.35, S * 0.5, 0); ctx.fill(); }
    else if (t === 'emoji') { ctx.font = Math.round(S * 0.7) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.txt || '🔥', 0, 0); }
    ctx.restore();
  }
  function tipNumber(car, i) { var n = 0; for (var k = 0; k <= i; k++) if (car.slides[k].kind === 'tip') n++; return n; }
  function drawWhite(ctx, car, i) {
    var sl = car.slides[i] || { kind: 'tip', heading: '', body: '' }, over = false, shrunk = false;
    var e = eff(car, sl), st = e.st, dh = decoH(e.brush);
    var align = sl.align === 'left' ? 'left' : 'center';
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    var pic = boxPic(sl), TOP = TOP0, BOT = BOT0;
    if (pic && pic.mode === 'bg') picDraw(ctx, pic, 0, 0, W, H, 0);
    else if (pic) { var pb = picBox(pic); picDraw(ctx, pic, pb.x, pb.y, pb.w, pb.h, 28); TOP = pb.top; BOT = pb.bot; }
    cutLayer(ctx, car, i);
    ctx.strokeStyle = FRAME; ctx.lineWidth = 6; ctx.strokeRect(37, 37, W - 74, H - 74);
    ctx.textAlign = 'left';
    var availH = BOT - TOP, blockH, y, hr, br, maxS;
    if (sl.kind === 'tip') {
      var num = e.num ? pad(tipNumber(car, i)) : '', numSize = Math.round(180 * clamp(e.hs, 0.6, 1.3) * (pic && pic.mode !== 'bg' ? 0.7 : 1));
      var bodyMax = sl.body ? (pic && pic.mode !== 'bg' ? 260 : 380) : 0;
      maxS = 118 * st.k * e.hs;
      hr = fitHeading(ctx, st, sl.heading, CW, availH - (num ? numSize + 20 : 0) - (bodyMax ? bodyMax + 34 : 0) - dh - 44, maxS, 40);
      br = sl.body ? fitBody(ctx, sl.body, CW, bodyMax, 500, 46 * e.bs) : null;
      blockH = (num ? numSize * 0.86 + 22 : 0) + hr.h + (br ? 34 + br.h : 0) + (dh ? 44 + dh : 0);
      y = TOP + Math.max(0, (availH - blockH) / 2);
      if (num) { wordFont(ctx, st.gf ? Object.assign({}, st, { gf: null }) : st, numSize, false); ctx.fillStyle = GREEN; var nw = ctx.measureText(num).width; ctx.fillText(num, align === 'left' ? L - 6 : L + (CW - nw) / 2, y + numSize * 0.8); y += numSize * 0.86 + 22; }
      drawHeading(ctx, st, hr, L, y, align, CW); y += hr.h;
      if (br) { y += 34; setB(ctx, br.size, 500); ctx.fillStyle = BODY; br.lines.forEach(function (ln, k) { var lw = ctx.measureText(ln).width; ctx.fillText(ln, align === 'left' ? L : L + (CW - lw) / 2, y + br.ys[k] + br.size); }); y += br.h; over = over || br.over; }
      deco(ctx, e.brush, y + 44, align);
    } else {
      var isEnd = sl.kind === 'end';
      br = sl.body ? fitBody(ctx, sl.body, CW, 200, 700, 40 * e.bs) : null;
      var WL = 74, WCW = W - 2 * WL;
      maxS = (isEnd ? 132 : 140) * st.k * e.hs;
      hr = fitHeading(ctx, st, sl.heading, align === 'left' ? CW : WCW, availH - dh - 40 - (br ? br.h + 40 : 0) - 40, maxS, 44, true);
      blockH = hr.h + (dh ? 40 + dh : 0) + (br ? 40 + br.h : 0);
      y = TOP + Math.max(0, (availH - blockH) / 2) - (isEnd ? 0 : 20);
      drawHeading(ctx, st, hr, align === 'left' ? L : WL, y, align, align === 'left' ? CW : WCW); y += hr.h;
      if (dh) { deco(ctx, e.brush, y + 40, align); y += 40 + dh; }
      if (br) { y += 40; setB(ctx, br.size, 700); ctx.fillStyle = isEnd ? GREEN : BODY; br.lines.forEach(function (ln, k) { var lw = ctx.measureText(ln).width; ctx.fillText(ln, align === 'left' ? L : L + (CW - lw) / 2, y + br.ys[k] + br.size); }); over = over || br.over; }
    }
    over = over || hr.over;
    shrunk = (e.hs > 1.02 && hr.size < maxS * 0.97) || (e.bs > 1.02 && br && br.shrunk);
    // footer
    setB(ctx, 30, 700);
    if (sl.kind === 'cover' && car.swipe !== false && car.slides.length > 1) { ctx.fillStyle = GREY; var sw = 'Swipe →', swW = ctx.measureText(sw).width; ctx.fillText(sw, R - swW, H - 84); }
    else if (sl.kind === 'tip' && car.handle !== false) { ctx.fillStyle = GREEN; var hd = '@auntietobi_uk', hw = ctx.measureText(hd).width; ctx.fillText(hd, (W - hw) / 2, H - 84); }
    ctx.restore();
    return { over: over, shrunk: !!shrunk };
  }

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['800 40px Inter', '600 40px Inter', '700 60px "Playfair Display"', 'italic 500 60px "Playfair Display"', '400 80px "Bebas Neue"', '400 50px "Open Sans"', '800 50px "Open Sans"', '900 100px "Inter Tight"', '500 40px Inter', '700 30px Inter', '400 100px Anton', '800 100px Poppins', '900 100px "Playfair Display"', 'italic 900 100px "Playfair Display"', '400 100px "Archivo Black"', '700 100px Caveat', '700 60px "DM Sans"', '500 30px "DM Sans"', '400 30px "DM Sans"', '700 60px Fraunces', '600 30px "DM Sans"', '900 60px "Londrina Solid"', '400 60px "Permanent Marker"', '400 60px "Kaushan Script"', '400 60px "Great Vibes"'].map(function (f) { return document.fonts.load(f).catch(function () {}); }));
  }
  async function pngOf(car, i) {
    await loadPics(car);
    var c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), car, i);
    return await new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, 'image/png'); });
  }
  function slug(s) { return String(s || 'carousel').toLowerCase().replace(/\*\*/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'carousel'; }
  function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  // ⬇️ every slide as its own picture: phones get the Save/Share sheet (→ Photos), computers get one file per slide
  async function slideFiles(car) {
    await fontsReady(); var out = [], base = slug(car.title);
    for (var i = 0; i < car.slides.length; i++) out.push(new File([await pngOf(car, i)], base + '-slide-' + pad(i + 1) + '.png', { type: 'image/png' }));
    return out;
  }
  // iPhone/iPad: the share sheet has "Save Images". Android (e.g. Samsung) only offers Copy/apps there, so save straight to the phone instead.
  function isIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function phoneShare(files) { try { return !!(isIOS() && navigator.canShare && navigator.canShare({ files: files })); } catch (e) { return false; } }
  function savedMsg(n, what) { return /Android/i.test(navigator.userAgent) ? '✅ ' + n + ' ' + what + ' saved to your phone — find them in Gallery (Downloads album) or My Files → Downloads. If only one arrived, tap “Allow” when Chrome asks about multiple downloads, then press again.' : '✅ ' + n + ' ' + what + ' saved to Downloads. If only one arrived, click “Allow” when the browser asks about multiple downloads, then press again.'; }
  async function downloadEach(files) { for (var i = 0; i < files.length; i++) { download(files[i], files[i].name); await new Promise(function (ok) { setTimeout(ok, 450); }); } }
  async function exportZip(car) {
    await fontsReady(); var zip = new JSZip();
    for (var i = 0; i < car.slides.length; i++) zip.file(pad(i + 1) + '-slide.png', await pngOf(car, i));
    zip.file('caption.txt', (car.caption || '') + '\n\n' + (car.hashtags || ''));
    download(await zip.generateAsync({ type: 'blob' }), 'auntie-tobi-' + slug(car.title) + '.zip');
  }

  // ── data ──
  var SHOWPOSTED = false;
  function list() { return X.S.tcars || (X.S.tcars = []); }
  function fmt(iso) { try { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  function endSlide() { return aeSlide(); }
  function endSlideOld() { return { kind: 'end', heading: 'Save this & share with **someone who needs it!**', body: 'Follow @auntietobi_uk for more', align: 'center' }; }
  // 📋 A whole carousel written as blocks — "Slide 1 — Cover", "Slide 2 — 30 December 2026", … "Slide 10 — Call to action".
  // Each block becomes one slide, words as written: the first CAPITALS line (and an emoji-only line above it) is the heading,
  // a date or label after the dash sits above it in green, everything else is the text. "Cover" → cover; "Call to action"/"Follow" → the last slide.
  function slidesPaste(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n'), title = '', blocks = [], cur = null;
    var HEAD = /^\s*(?:#{1,6}\s*)?\**\s*slide\s*(\d+)\s*\**\s*(?:[—–:\-|.]\s*(.*?))?\s*\**\s*$/i;
    lines.forEach(function (ln) {
      var m = ln.match(HEAD);
      if (m) { cur = { label: (m[2] || '').replace(/\*\*/g, '').trim(), lines: [] }; blocks.push(cur); return; }
      if (!cur) { var t = ln.replace(/^#+\s*/, '').trim(); if (t && !title) title = t.replace(/^instagram carousel\s*[—–:\-]\s*/i, ''); return; }
      cur.lines.push(ln.trim());
    });
    if (blocks.length < 2) return null;
    var caps = function (t) { var L = t.replace(/[^A-Za-z]/g, ''); return L.length >= 3 && L.replace(/[^A-Z]/g, '').length / L.length >= 0.7; };
    var emojiOnly = function (t) { return !/[A-Za-z0-9]/.test(t); };
    var hasEnd = false;
    var slides = blocks.slice(0, 20).map(function (b, i) {
      var ls = b.lines.slice(); while (ls.length && !ls[0]) ls.shift(); while (ls.length && !ls[ls.length - 1]) ls.pop();
      var nonEmpty = ls.filter(Boolean), hi = -1;
      for (var k = 0; k < ls.length && k < 4; k++) if (ls[k] && caps(ls[k])) { hi = k; break; }
      if (hi < 0) { hi = 0; while (hi < ls.length - 1 && ls[hi] && emojiOnly(ls[hi])) hi++; }
      var head = ls.slice(0, hi + 1).filter(Boolean), body = ls.slice(hi + 1);
      while (body.length && !body[0]) body.shift();
      var lab = b.label, isCover = /^(cover|intro|title|hook)\b/i.test(lab) || (i === 0 && !lab);
      var isEnd = i === blocks.length - 1 && (/^(call to action|cta|end|outro|close|closing|final)\b/i.test(lab) || /follow\s+@/i.test(nonEmpty.join(' ')));
      if (isEnd) hasEnd = true;
      var heading = head.join('\n');
      if (lab && !isCover && !isEnd) heading = '**' + lab + '**\n' + heading;
      return { kind: isCover ? 'cover' : isEnd ? 'end' : 'tip', heading: heading, body: body.join('\n').replace(/\n{3,}/g, '\n\n'), align: isCover || isEnd ? 'center' : 'left' };
    });
    return { title: title, slides: slides, hasEnd: hasEnd };
  }
  function fromPaste(text, addEnd) {
    var sp = slidesPaste(text); if (sp) return sp.slides.concat(addEnd && !sp.hasEnd ? [endSlide()] : []);
    var lines = String(text || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 40);
    var slides = lines.map(function (ln, i) {
      var p = ln.split('|'), head = p[0].trim(), body = p.slice(1).join('|').trim();
      head = head.replace(/^(\d+[.)]|[-•*])\s+/, '');
      return { kind: i === 0 ? 'cover' : 'tip', heading: head, body: body, align: i === 0 ? 'center' : 'left' };
    });
    if (addEnd && slides.length) slides.push(endSlide());
    return slides;
  }

  function init(x) { X = x; }

  function view() {
    var esc = X.esc;
    document.getElementById('ttl').textContent = 'Carousel Studio';
    document.getElementById('topRight').innerHTML = '<button class="btn primary" id="tcNew">＋ New carousel</button>';
    if (!X.S._full_tcars) { document.getElementById('view').innerHTML = '<div class="wrap"><p class="muted" style="padding:20px 0">Loading your carousels…</p></div>'; (X.S._ld_tcars = X.S._ld_tcars || X.api('tc-list')).then(function (r) { X.S.tcars = r.items || []; X.S._full_tcars = 1; view(); }).catch(function (e) { X.S._ld_tcars = null; document.getElementById('view').innerHTML = '<div class="wrap"><p style="color:#B42318;font-weight:700">' + X.esc(e.message) + '</p></div>'; }); return; }   // ⚡ loaded when you open it
    var all = list(), nPosted = all.filter(function (c) { return c.status === 'posted'; }).length;
    var items = all.filter(function (c) { return SHOWPOSTED ? c.status === 'posted' : c.status !== 'posted'; });   // ✅ posted carousels move out of the way
    document.getElementById('view').innerHTML = '<div class="wrap">' +
      '<div class="note" style="margin-bottom:12px">🎠 <b>Carousel Studio</b> — AI (or a quick paste) writes all the slides at once. Then pick a look (Auntie Tobi White, Green, Bold Yellow… or 🎨 match a style from screenshots), add 🖼️ pictures and ✨ decorations like arrows and stickers, and download the slides as images.</div>' +
      ((nPosted || SHOWPOSTED) ? '<div style="margin:0 0 12px"><button class="btn ghost sm" id="tcShowP">' + (SHOWPOSTED ? '← Back to carousels to post' : '✅ Posted carousels (' + nPosted + ')') + '</button></div>' : '') +
      (items.length ? '<div class="cargrid">' + items.map(function (c) {
        return '<div class="card carcard" data-topen="' + c.id + '"><canvas class="carthumb" width="216" height="270" data-tthumb="' + c.id + '"></canvas>' +
          '<div style="flex:1;min-width:0"><div style="font-weight:800;font-size:15.5px;line-height:1.3">' + esc(c.title) + '</div>' +
          '<div class="muted" style="font-size:13px;margin-top:4px">' + c.slides.length + ' slides</div>' +
          '<div style="font-size:13px;margin-top:6px">' + (c.status === 'posted' ? '<span class="as live">● Posted ' + esc(fmt(c.postedAt)) + '</span>' : '<span class="muted">Draft · edited ' + esc(fmt(c.updatedAt)) + '</span>') + '</div>' +
          '<div class="apact" style="margin-top:10px"><button class="btn primary sm" data-topen="' + c.id + '">✏️ Open</button>' +
          (c.status === 'posted' ? '<button class="btn ghost sm" data-tposted="' + c.id + '" data-to="draft">↩ Not posted</button>' : '<button class="btn ghost sm" data-tposted="' + c.id + '" data-to="posted" title="Mark as posted on Instagram — counts towards today’s Instagram goal">✅ Posted</button>') +
          '<button class="btn ghost sm" data-tdel="' + c.id + '">🗑 Delete</button></div></div></div>';
      }).join('') + '</div>' : SHOWPOSTED ? '<div class="card"><p class="muted">No posted carousels yet.</p></div>' : '<div class="card"><p class="muted">No template carousels yet. Tap <b>＋ New carousel</b> — paste your notes and AI writes every slide, or paste one slide per line.</p></div>') + '</div>';
    document.getElementById('tcNew').onclick = newSheet;
    Array.prototype.forEach.call(document.querySelectorAll('[data-topen]'), function (b) {
      b.onclick = function (e) { if (e.target.closest('[data-tdel]') || e.target.closest('[data-tposted]')) return; var c = list().filter(function (x) { return x.id === b.dataset.topen; })[0]; if (c) editor(JSON.parse(JSON.stringify(c))); };
    });
    if (document.getElementById('tcShowP')) document.getElementById('tcShowP').onclick = function () { SHOWPOSTED = !SHOWPOSTED; view(); };
    // ✅ Posted: the carousel leaves the list and counts as an Instagram post for today's goal (↩ undoes it)
    Array.prototype.forEach.call(document.querySelectorAll('[data-tposted]'), function (b) {
      b.onclick = async function (e) {
        e.stopPropagation();
        var c = list().filter(function (x) { return x.id === b.dataset.tposted; })[0]; if (!c) return;
        b.disabled = true;
        try {
          var r = await X.api('tc-save', { item: Object.assign({}, c, { status: b.dataset.to }) });
          X.S.tcars = list().map(function (x) { return x.id === c.id ? r.item : x; });
          X.toast(b.dataset.to === 'posted' ? '✅ Marked as posted — counts as an Instagram post on HQ Today' : '↩ Back in your carousels to post');
          view();
        } catch (x) { b.disabled = false; X.toast(x.message || 'Couldn’t save'); }
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-tdel]'), function (b) {
      b.onclick = async function (e) {
        e.stopPropagation(); if (!confirm('Delete this carousel?')) return;
        try { await X.api('tc-delete', { id: b.dataset.tdel }); X.S.tcars = list().filter(function (x) { return x.id !== b.dataset.tdel; }); X.toast('Deleted'); view(); } catch (x) { X.toast(x.message); }
      };
    });
    fontsReady().then(function () {
      var big = document.createElement('canvas'); big.width = W; big.height = H; var bx = big.getContext('2d');
      Array.prototype.forEach.call(document.querySelectorAll('[data-tthumb]'), function (cv) {
        var c = list().filter(function (x) { return x.id === cv.dataset.tthumb; })[0]; if (!c) return;
        loadPics({ slides: c.slides.slice(0, 1), look: c.look }).then(function () { draw(bx, c, 0); cv.getContext('2d').drawImage(big, 0, 0, 216, 270); });
      });
    });
  }

  function newSheet() {
    var s = X.sheet('<h2>📝 New template carousel</h2>' +
      '<div class="chipbar" id="tnTab" style="margin:8px 0 12px"><button class="chip" data-v="ai" aria-pressed="true">✨ Write with AI</button><button class="chip" data-v="paste" aria-pressed="false">📋 Quick paste</button><button class="chip" data-v="x" aria-pressed="false">🐦 From an X post</button><button class="chip" data-v="dm" aria-pressed="false">💬 From an Instagram DM</button>' + (window.HQSpotCar ? '<button class="chip" id="tnSpot">📣 Business Spotlight</button>' : '') + '</div>' +
      '<div id="tnXp" class="hidden"><p class="muted" style="margin:0 0 10px">Paste the link to a post on X (Twitter). We bring in the words, the name, @handle, profile picture and photos, and lay it out like the post — one part per slide.</p>' +
        '<label for="twU">🔗 X post link</label><input id="twU" placeholder="https://x.com/name/status/…" inputmode="url">' +
        '<label class="chk" style="margin-top:8px"><input type="checkbox" id="twPics" checked> Bring in the post’s photos</label>' +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="twGo">🐦 Make the carousel</button><button class="btn link" id="twPasteOpen">No link? Paste the words instead</button></div>' +
        '<div id="twPaste" class="hidden" style="margin-top:12px;padding:10px;border:1px solid #EEE9DD;border-radius:10px"><b style="font-size:13.5px">📋 Paste the post</b>' +
          '<div class="f2" style="margin-top:6px"><div><label for="twN">Name</label><input id="twN" maxlength="80" placeholder="e.g. Nigerian Immigration"></div><div><label for="twH">@handle</label><input id="twH" maxlength="40" placeholder="e.g. nigimmigration"></div></div>' +
          '<label for="twT">The post’s words</label><textarea id="twT" rows="6" placeholder="Copy the words from the post on X and paste them here"></textarea>' +
          '<button class="btn primary" id="twPasteGo" style="margin-top:8px">➡️ Make the carousel</button></div></div>' +
      '<div id="tnDm" class="hidden"><p class="muted" style="margin:0 0 10px">Someone asked you something in your DMs? Add a screenshot of the chat (or paste the message) and Auntie Tobi answers it as a ❓ FAQ carousel. <b>The sender stays anonymous</b> — names, @handles, numbers, emails, addresses and workplaces are taken out. Screenshots are read once and not kept.</p>' +
        '<label for="dmF">📸 Screenshots of the DM <span class="muted" style="font-weight:400">(up to 4)</span></label><input type="file" id="dmF" accept="image/*" multiple><div id="dmThumbs" class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"></div>' +
        '<label for="dmT" style="margin-top:10px">…or paste the message</label><textarea id="dmT" rows="4" placeholder="e.g. Hi Auntie, I’m on a Skilled Worker visa — can I change jobs without losing my visa?"></textarea>' +
        '<label class="chk" style="margin-top:8px"><input type="checkbox" id="dmC"> They said I can credit them</label><div id="dmHw" class="hidden"><label for="dmH">Their @handle</label><input id="dmH" maxlength="40" placeholder="@their_handle"></div>' +
        '<button class="btn primary" id="dmGo" style="margin-top:10px">💬 Make the carousel</button><div class="muted" id="dmMsg" style="font-size:13px;margin-top:6px"></div></div>' +
      '<div id="tnAi"><p class="muted" style="margin:0 0 10px">Paste notes, a rough idea or a link — AI writes the cover, every tip and the last slide in Auntie Tobi’s voice.</p>' +
        '<label for="tnU">🔗 Link <span class="muted" style="font-weight:400">(optional)</span></label><input id="tnU" placeholder="https://">' +
        '<label for="tnN" style="margin-top:10px">Your notes or idea</label><textarea id="tnN" rows="7" placeholder="e.g. 5 small ways to make life in the UK feel less stressful"></textarea>' +
        '<div class="f2" style="margin-top:10px"><div><label for="tnC">Number of slides</label><select id="tnC">' + [5, 6, 7, 8, 9, 10].map(function (n) { return '<option' + (n === 7 ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></div><div></div></div></div>' +
      '<div id="tnPaste" class="hidden"><p class="muted" style="margin:0 0 10px">One slide per line. The first line is the cover. Add body text after a <b>|</b> and put green words in <b>**double stars**</b>. For <b>❓ FAQ</b>, paste <b>Q:</b> and <b>A:</b> lines (or question | answer) and press ❓ FAQ. For <b>📸 Photo + text boxes</b>, paste a numbered list straight from ChatGPT (title and subtitle first, then 1., 2., 3.…) and press that button.</p>' +
        '<div class="muted" style="font-size:13px;margin:0 0 6px">One slide per line (<b>heading | text</b>), or paste a whole carousel written as <b>Slide 1 — Cover</b>, <b>Slide 2 — …</b> blocks and every slide is filled in just as written.</div><textarea id="tnP" rows="9" placeholder="5 small ways to make life in the UK feel **less stressful!**\nPlan your **week on Sunday** | Check your shifts, bills and appointments for the week ahead.\nSet up **direct debits** | Never miss a bill again.\n..."></textarea>' +
          '<div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap;align-items:center"><label class="btn ghost small" style="margin:0;cursor:pointer">📎 Load from a file<input type="file" id="tnF" accept=".txt,.md,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></label><span class="muted" id="tnFm" style="font-size:12.5px">.txt, .md or Word (.docx) — then press 🇳🇬 Nigerians share</span></div></div>' +
      '<label class="chk" style="margin-top:10px"><input type="checkbox" id="tnE" checked> Add a “Save &amp; share” last slide</label>' +
      '<div class="err hidden" id="tnErr"></div>' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn ghost" id="tnX">Cancel</button><button class="btn ghost" id="tnFaq">❓ FAQ</button><button class="btn ghost" id="tnShare">🇳🇬 Nigerians share</button><button class="btn ghost" id="tnNews">📰 News</button><button class="btn ghost" id="tnFtl">🧵 Follow the line</button><button class="btn ghost" id="tnPh">📸 Photo + text boxes</button><button class="btn ghost" id="tnWalk">🚶 Walk-through</button><button class="btn ghost" id="tnBlank">Start blank</button><button class="btn primary" id="tnGo">✨ Write the slides</button></div>');
    var mode = 'ai', $ = function (q) { return s.querySelector(q); };
    Array.prototype.forEach.call(s.querySelectorAll('#tnTab [data-v]'), function (b) {
      b.onclick = function () {
        mode = b.dataset.v;
        Array.prototype.forEach.call(s.querySelectorAll('#tnTab [data-v]'), function (x) { x.setAttribute('aria-pressed', x === b); });
        if ($('#tnSp')) $('#tnSp').classList.add('hidden'); if ($('#tnSpot')) $('#tnSpot').setAttribute('aria-pressed', 'false'); var te2 = $('#tnE'); if (te2 && te2.closest('label')) te2.closest('label').classList.remove('hidden');
        $('#tnAi').classList.toggle('hidden', mode !== 'ai'); $('#tnPaste').classList.toggle('hidden', mode !== 'paste'); $('#tnXp').classList.toggle('hidden', mode !== 'x'); $('#tnDm').classList.toggle('hidden', mode !== 'dm'); $('#tnGo').classList.toggle('hidden', mode === 'x' || mode === 'dm');
        $('#tnGo').textContent = mode === 'ai' ? '✨ Write the slides' : '➡️ Make the slides';
      };
    });
    $('#tnX').onclick = function () { s.remove(); };
    // 📣 Business Spotlight: paste their Auntie Tobi link (or type the name) → the whole carousel is made from the listing
    if ($('#tnSpot')) $('#tnSpot').onclick = function () {
      var b = $('#tnSpot'); Array.prototype.forEach.call(s.querySelectorAll('#tnTab [data-v]'), function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', 'true');
      ['#tnAi', '#tnPaste', '#tnXp', '#tnDm', '#tnGo'].forEach(function (q) { var e = $(q); if (e) e.classList.add('hidden'); }); var te = $('#tnE'); if (te && te.closest('label')) te.closest('label').classList.add('hidden');
      var pane = $('#tnSp'); if (!pane) { pane = document.createElement('div'); pane.id = 'tnSp'; $('#tnAi').parentNode.insertBefore(pane, $('#tnAi'));
        pane.innerHTML = '<p class="muted" style="margin:0 0 10px">Paste the business’s Auntie Tobi link — every slide is filled in from their listing: name, category, town, ✓ Verified, what they do, their highlights and photos, about them, how to book, where to find them, a QR code to their listing and a Book button. Then pick a cover design — and change or remove anything.</p>' +
          '<label for="spLink">🔗 Their Auntie Tobi link</label><input id="spLink" placeholder="https://auntietobi.co.uk/biz/their-business" inputmode="url" autocomplete="off">' +
          '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap;align-items:center"><button class="btn primary" id="spMake">📣 Make the carousel</button><button class="btn link" id="spBlank">Start a blank Spotlight</button><span class="muted" id="spMsg" style="font-size:13px"></span></div><div id="spPick" class="stack" style="gap:6px;margin-top:8px"></div>';
        var open = function (biz) { s.remove(); editor({ title: 'Business Spotlight' + (biz ? ' — ' + biz.name : ''), slides: window.HQSpotCar.starter(biz || {}), look: { kind: 'spot', id: 'spot', name: 'Business Spotlight', spot: { design: 1, inner: 'match' } }, numbers: false, handle: true, swipe: false, swipeMode: 'off',
          caption: biz ? 'Meet ' + biz.name + (biz.loc ? ' in ' + biz.loc : '') + ' 💚' + (biz.desc ? '\n\n' + String(biz.desc).split(/(?<=[.!?])\s/).slice(0, 2).join(' ') : '') + '\n\nFind them on Auntie Tobi: auntietobi.co.uk/biz/' + biz.slug + (biz.ig ? '\nInstagram: @' + biz.ig : '') : 'Meet this Nigerian business 💚 Find them and more Nigerian businesses on auntietobi.co.uk/directory',
          hashtags: '#NigerianBusiness #NigeriansInUK #AuntieTobi #BusinessSpotlight' + (biz && biz.loc ? ' #' + biz.loc.replace(/[^A-Za-z]/g, '') : '') }, true); X.toast(biz ? '📣 Made from ' + biz.name + '’s listing' : '📣 Blank Spotlight — fill it from a listing under 🎨 Look'); if (biz && biz.npics) setTimeout(function () { window.HQSpotCar.autoPics(biz); }, 50); };
        var say = function (t, bad) { var m = $('#spMsg'); m.textContent = t; m.style.color = bad ? '#B42318' : ''; m.style.fontWeight = bad ? '700' : ''; if (bad) X.toast(t); };
        var byslug = function (slug) { say('Opening the listing…'); $('#spMake').disabled = true; return X.api('va-biz-get', { slug: slug }).then(function (g) { if (!g.biz) throw new Error('That listing wasn’t found. Check the link — it should look like auntietobi.co.uk/biz/their-business'); open(g.biz); }).catch(function (e) { $('#spMake').disabled = false; throw e; }); };
        var make = function () {
          var v = $('#spLink').value.trim(), m = v.match(/\/biz\/([A-Za-z0-9-]+)/), pick = $('#spPick'); pick.innerHTML = '';
          if (!v) { say('Paste their link first.', true); return; }
          if (m) return byslug(m[1].toLowerCase()).catch(function (e) { say(e.message, true); });
          if (/^https?:\/\//i.test(v)) { say('That isn’t an Auntie Tobi business link — it should look like auntietobi.co.uk/biz/…', true); return; }
          $('#spMsg').textContent = 'Searching…';   // a name instead of a link
          X.api('va-biz', { q: v }).then(function (r) { var list = (r.results || []).slice(0, 6); $('#spMsg').textContent = list.length ? 'Which one?' : 'No listing found with that name.';
            pick.innerHTML = list.map(function (b) { return '<button class="btn ghost sm" style="justify-content:flex-start;text-align:left" data-sps="' + X.esc(b.slug) + '"><b>' + X.esc(b.name) + '</b>&nbsp;<span class="muted">' + X.esc([b.cat, b.loc].filter(Boolean).join(' · ')) + '</span></button>'; }).join('');
            Array.prototype.forEach.call(pick.querySelectorAll('[data-sps]'), function (x) { x.onclick = function () { byslug(x.dataset.sps).catch(function (e) { say(e.message, true); }); }; });
          }).catch(function (e) { say(e.message, true); });
        };
        $('#spMake').onclick = make; $('#spLink').addEventListener('paste', function () { setTimeout(function () { if (/\/biz\/[A-Za-z0-9-]+/.test($('#spLink').value)) make(); }, 30); }); $('#spLink').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); make(); } }; $('#spBlank').onclick = function () { open(null); };
      }
      pane.classList.remove('hidden'); setTimeout(function () { $('#spLink').focus(); }, 50);
    };
    var twErr = function (t) { var e = $('#tnErr'); e.textContent = t || ''; e.classList.toggle('hidden', !t); };
    $('#twPasteOpen').onclick = function () { $('#twPaste').classList.remove('hidden'); $('#twT').focus(); };
    $('#twGo').onclick = async function () {
      var b = this, u = $('#twU').value.trim(); twErr('');
      if (!/(x|twitter)\.com\/.+\/status(es)?\/\d+/i.test(u)) return twErr('Paste a link to one post — it looks like https://x.com/name/status/123…');
      b.disabled = true; b.textContent = '🐦 Reading the post…';
      try {
        var d = await X.api('tc-tweet', { url: u, pics: $('#twPics').checked });
        if (d.truncated) {   // a long post X only gave us the start of — let her paste the whole thing, keeping the picture and photos
          twGot = d; b.disabled = false; b.textContent = '🐦 Make the carousel';
          $('#twN').value = d.name || ''; $('#twH').value = d.handle || ''; $('#twT').value = (d.text || '').replace(/…\s*$/, '');
          $('#twPaste').classList.remove('hidden');
          twErr('✂️ This is a long post and X only shared the first part. Open the post, copy ALL the words, paste them in the box below (replace what’s there), then press Make the carousel.');
          return;
        }
        s.remove(); editor(tweetStarter(d, $('#tnE').checked), true);
        if (d.video) X.toast('🎥 That post has a video — carousels can’t hold video, so add a still in 🖼️ Picture if you want one.');
        else if (d.missedPhotos) X.toast('⚠️ ' + d.missedPhotos + ' photo(s) couldn’t be copied — add them in 🖼️ Picture.');
      } catch (x) {
        b.disabled = false; b.textContent = '🐦 Make the carousel';
        twErr('⚠️ ' + (x.message || 'Couldn’t read that post.') + ' You can paste the words below instead.');
        $('#twPaste').classList.remove('hidden');
        var m = u.match(/\.com\/([A-Za-z0-9_]{1,30})\/status/i); if (m && !$('#twH').value) $('#twH').value = m[1];
      }
    };
    var twGot = null;
    // 💬 Instagram DM → ❓ FAQ carousel
    var dmPics = [];
    var dmShrink = function (file, max) { return new Promise(function (ok, bad) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { var r = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * r); c.height = Math.round(im.naturalHeight * r); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); var q = 0.85, out = c.toDataURL('image/jpeg', q); while (out.length > 2.4e6 && q > 0.45) { q -= 0.1; out = c.toDataURL('image/jpeg', q); } ok(out); }; im.onerror = bad; im.src = u; }); };
    $('#dmC').onchange = function () { $('#dmHw').classList.toggle('hidden', !this.checked); };
    $('#dmF').onchange = async function () {
      var fs = [].slice.call(this.files || [], 0, 4 - dmPics.length); this.value = '';
      for (var k = 0; k < fs.length; k++) { try { dmPics.push(await dmShrink(fs[k], 1600)); } catch (e) { X.toast('That picture couldn’t be opened'); } }
      $('#dmThumbs').innerHTML = dmPics.map(function (u, k) { return '<span style="position:relative"><img src="' + u + '" alt="" style="width:64px;height:96px;object-fit:cover;border-radius:8px;border:1px solid #EEE9DD"><button type="button" data-dmx="' + k + '" aria-label="Remove" style="position:absolute;top:-6px;right:-6px;border:0;border-radius:50%;width:22px;height:22px;background:#111;color:#fff;cursor:pointer">✕</button></span>'; }).join('');
      Array.prototype.forEach.call(s.querySelectorAll('[data-dmx]'), function (b) { b.onclick = function () { dmPics.splice(+b.dataset.dmx, 1); $('#dmF').onchange.call({ files: [] }); }; });
    };
    $('#dmGo').onclick = async function () {
      var b = this, t = $('#dmT').value.trim(); twErr('');
      if (!dmPics.length && t.length < 8) return twErr('Add a screenshot of the DM or paste the message.');
      b.disabled = true; b.textContent = '💬 Reading the DM and writing the answer… (about 30 s)';
      try {
        var d = await X.api('tc-dm', { images: dmPics, text: t, credit: $('#dmC').checked, handle: $('#dmH').value.trim() });
        var car = faqStarter(d.slides.map(function (x) { return 'Q: ' + x.q + '\nA: ' + x.a; }).join('\n'), $('#tnE').checked);
        car.slides[0].heading = d.cover.heading; car.slides[0].body = d.cover.body;
        car.title = d.title; car.hashtags = d.hashtags;
        car.caption = d.caption + (d.sources && d.sources.length ? '\n\nℹ️ Checked on ' + d.sources.map(function (u) { return u.replace(/^https:\/\/(www\.)?/, '').split('/')[0]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ') : '');
        car.fromDm = { topic: d.topic, sensitive: d.sensitive, removed: d.removed, sources: d.sources, credit: d.credit };
        s.remove(); editor(car, true);
        X.toast('💬 Ready — ' + (d.removed && d.removed.length ? '🔒 taken out: ' + d.removed.join(', ') : '🔒 nothing personal found') + (d.sensitive ? ' · ✅ checked on official UK sites — read it before posting' : ''));
      } catch (x) { b.disabled = false; b.textContent = '💬 Make the carousel'; twErr('⚠️ ' + (x.message || 'Couldn’t make it — try again.')); }
    };
    $('#twPasteGo').onclick = function () {
      var t = $('#twT').value.trim(); if (t.length < 2) return twErr('Paste the post’s words first.');
      var u = $('#twU').value.trim(), id = (u.match(/status(?:es)?\/(\d+)/) || [])[1], h = $('#twH').value.trim().replace(/^@/, '');
      s.remove(); editor(tweetStarter(Object.assign({}, twGot || {}, { text: t, name: $('#twN').value.trim(), handle: h, url: (twGot && twGot.url) || (id && h ? 'https://x.com/' + h + '/status/' + id : '') }), $('#tnE').checked), true);
    };
    $('#tnFtl').onclick = function () { s.remove(); editor(ftlStarter(), true); };
    $('#tnNews').onclick = function () { var t = $('#tnP').value.trim(); s.remove(); editor(newsStarter(t, $('#tnE').checked), true); };
    $('#tnFaq').onclick = function () { var t = $('#tnP').value.trim(); s.remove(); editor(faqStarter(t, $('#tnE').checked), true); if (!t) X.toast('❓ FAQ ready — paste your questions in 📋 Quick paste next time (Q: … / A: …) to fill every slide at once'); };
    $('#tnShare').onclick = function () { var t = $('#tnP').value.trim(), c = shareStarter(t, $('#tnE').checked); s.remove(); var f = c.found; delete c.found; editor(c, true); if (f) X.toast('🇳🇬 ' + f); };
    $('#tnF').onchange = async function () {
      var f = this.files && this.files[0]; this.value = ''; if (!f) return;
      $('#tnFm').textContent = 'Reading ' + f.name + '…';
      try { var t = /\.docx$/i.test(f.name) ? await docxText(f) : await f.text(); $('#tnP').value = t.trim(); var pp = sharePaste(t);
        $('#tnFm').textContent = '✅ ' + f.name + (pp && pp.slides.length ? ' — ' + pp.slides.length + ' shares found. Press 🇳🇬 Nigerians share.' : ' loaded.'); }
      catch (e) { $('#tnFm').textContent = '⚠️ Couldn’t read that file — copy the text and paste it instead.'; }
    };
    $('#tnWalk').onclick = function () { s.remove(); editor(wkStarter(), true); };
    $('#tnPh').onclick = function () { var t = $('#tnP').value.trim(), sl = t ? (photoPaste(t, $('#tnE').checked) || fromPaste(t, $('#tnE').checked)) : null; s.remove(); editor(phStarter(sl && sl.length ? sl : null), true); };
    $('#tnBlank').onclick = function () {
      s.remove();
      var slides = [{ kind: 'cover', heading: 'Your hook goes **here!**', body: '', align: 'center' }, { kind: 'tip', heading: 'First **tip**', body: 'A short explanation of the tip.', align: 'left' }];
      if ($('#tnE').checked) slides.push(endSlide());
      editor({ title: 'New carousel', slides: slides, numbers: true, handle: true, swipe: true, caption: '', hashtags: '#NigeriansInUK #AuntieTobi' }, true);
    };
    $('#tnGo').onclick = async function () {
      var b = this, err = $('#tnErr'), addEnd = $('#tnE').checked; err.classList.add('hidden');
      if (mode === 'paste') {
        var slides = fromPaste($('#tnP').value, addEnd);
        if (!slides.length) { err.textContent = 'Paste at least one line first.'; err.classList.remove('hidden'); return; }
        s.remove();
        var spt = slidesPaste($('#tnP').value);
        editor({ title: ((spt && spt.title) || slides[0].heading.replace(/\*\*/g, '').replace(/\n/g, ' ')).slice(0, 140), slides: slides, numbers: true, handle: true, swipe: true, caption: '', hashtags: '#NigeriansInUK #AuntieTobi' }, true);
        return;
      }
      var url = $('#tnU').value.trim(), notes = $('#tnN').value.trim();
      if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
      if (!url && notes.length < 10) { err.textContent = 'Add a link or type your idea first.'; err.classList.remove('hidden'); return; }
      b.disabled = true; b.textContent = url ? '✨ Reading the page… (about 20 seconds)' : '✨ Writing… (about 15 seconds)';
      try {
        var r = await X.api('tc-ai', { url: url, notes: notes, count: +$('#tnC').value, end: addEnd });
        var d = r.draft; s.remove();
        editor({ title: d.title, slides: d.slides, numbers: true, handle: true, swipe: true, caption: d.caption, hashtags: d.hashtags }, true);
      } catch (x) { err.textContent = x.message; err.classList.remove('hidden'); b.disabled = false; b.textContent = '✨ Write the slides'; }
    };
  }

  function editor(car, dirty) {
    var esc = X.esc, sel = 0;
    car.slides = car.slides.map(function (x) { return Object.assign({ kind: 'tip', heading: '', body: '', align: 'center' }, x); });
    var ov = document.createElement('div'); ov.className = 'carx';
    ov.innerHTML = '<div class="carbar"><button class="btn ghost sm" id="teX">← Back</button><input id="teTitle" class="cartitle" maxlength="140"><span class="muted" id="teSaved" style="font-size:13px"></span>' +
      '<button class="btn ghost sm" id="teSave">💾 Save</button></div>' +
      '<div class="carbody"><div class="carleft">' +
      '<div class="card" id="teLook"></div>' +
      '<div id="teSlides"></div><button class="btn ghost" id="teAdd" style="width:100%;margin-top:8px">＋ Add a slide</button><button class="btn ghost" id="teClub" style="width:100%;margin-top:6px">💼 Add the Business Club last slide</button>' +
      '<div class="card" style="margin-top:12px"><div class="lbl" style="margin-top:0">Caption</div><textarea id="teCap" rows="6"></textarea><div class="lbl">Hashtags</div><textarea id="teTags" rows="2"></textarea><button class="btn ghost sm" id="teCopy" style="margin-top:8px">📋 Copy caption &amp; hashtags</button></div>' +
      '</div><div class="carright"><div class="carstage"><canvas id="teCv" width="1080" height="1350"></canvas></div>' +
      '<div class="row" style="justify-content:center;gap:8px;margin-top:8px"><button class="btn ghost sm" id="tePrev">◀</button><span id="teNum" style="font-weight:700;min-width:60px;text-align:center"></span><button class="btn ghost sm" id="teNext">▶</button></div>' +
      '<div class="err hidden" id="teOver" style="margin-top:8px">This slide has too much text to fit — shorten it a little.</div>' +
      '<div class="note hidden" id="teShrunk" style="margin-top:8px">Some text on this slide was made a little smaller so it fits inside the frame.</div>' +
      '<div class="carthumbs" id="teThumbs"></div>' +
      '<div class="card" style="margin-top:10px"><div style="font-weight:800;margin-bottom:6px">📤 Share</div>' +
      '<button class="btn gold" id="teShare" style="width:100%">📤 Share carousel</button><button class="btn ghost" id="teShare1" style="width:100%;margin-top:8px">📤 Share this slide</button>' +
      '<div class="muted" id="teShMsg" style="font-size:12px;margin-top:4px">Opens your phone’s share menu (Instagram, WhatsApp, Facebook…). The caption and hashtags are copied too — just paste.</div></div>' +
      '<div class="card" style="margin-top:10px"><div style="font-weight:800;margin-bottom:6px">⬇️ Download</div>' +
      '<button class="btn primary hidden" id="teVid" style="width:100%;margin-bottom:8px">🎬 All slides as videos (MP4) — for the walk</button>' +
      '<button class="btn primary" id="teAll" style="width:100%">⬇️ All slides as separate pictures</button><div class="muted" id="teAllMsg" style="font-size:12px;margin-top:4px"></div>' +
      '<button class="btn ghost" id="teOne" style="width:100%;margin-top:8px">⬇️ Just this slide (PNG)</button><button class="btn ghost" id="teDl" style="width:100%;margin-top:8px">🗜️ All slides as one .zip</button>' +
      '<p class="muted" style="font-size:12.5px;margin-top:8px">1080×1350 — Instagram’s portrait size. On Instagram: New post → pick the images in order (01, 02…) → paste the caption.</p>' +
      (window.HQPub ? '<button class="btn primary" id="teSched" style="width:100%;margin-top:8px">📅 Send to Schedule</button>' : '') +
      '<button class="btn ghost" id="teAnim" style="width:100%;margin-top:8px">🎬 Send to Animated Carousels</button>' +
      '<button class="btn ghost sm" id="tePosted" style="margin-top:4px"></button></div></div></div>';
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    var $ = function (q) { return ov.querySelector(q); }, cv = $('#teCv'), ctx = cv.getContext('2d');
    $('#teTitle').value = car.title || ''; $('#teCap').value = car.caption || ''; $('#teTags').value = car.hashtags || '';
    function mark() { dirty = true; $('#teSaved').textContent = 'Unsaved changes'; }
    function paint() { var r = draw(ctx, car, sel); $('#teOver').classList.toggle('hidden', !r.over); $('#teShrunk').classList.toggle('hidden', r.over || !r.shrunk); }
    var openOpts = {};
    function pct(v) { return Math.round((Number(v) || 1) * 100) + '%'; }
    function optSummary(sl) {
      var out = [];
      if (sl.style && STYLES[sl.style]) out.push(STYLES[sl.style].name);
      if (sl.hs && sl.hs !== 1) out.push('heading ' + pct(sl.hs));
      if (sl.bs && sl.bs !== 1) out.push('body ' + pct(sl.bs));
      if (sl.brush) out.push('brush ' + sl.brush);
      if (sl.num && sl.kind === 'tip') out.push('number ' + sl.num);
      return out.length ? out.join(' · ') : 'same as the carousel';
    }
    function setSel(i) {
      sel = clamp(i, 0, car.slides.length - 1); $('#teNum').textContent = (sel + 1) + ' / ' + car.slides.length;
      Array.prototype.forEach.call(ov.querySelectorAll('.cslide'), function (el, k) { el.classList.toggle('on', k === sel); });
      Array.prototype.forEach.call(ov.querySelectorAll('#teThumbs canvas'), function (el, k) { el.classList.toggle('on', k === sel); });
      paint();
    }
    var thumbTimer = 0;
    function paintThumbs() {
      clearTimeout(thumbTimer);
      thumbTimer = setTimeout(function () {
        var wrapEl = $('#teThumbs'); wrapEl.innerHTML = '';
        var big = document.createElement('canvas'); big.width = W; big.height = H; var bx = big.getContext('2d');
        car.slides.forEach(function (sl, i) {
          var c = document.createElement('canvas'); c.width = 108; c.height = 135; c.className = i === sel ? 'on' : '';
          draw(bx, car, i); c.getContext('2d').drawImage(big, 0, 0, 108, 135);
          c.onclick = function () { setSel(i); var el = ov.querySelectorAll('.cslide')[i]; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
          wrapEl.appendChild(c);
        });
      }, 250);
    }
    function nwRow(k, ic, a, b, mn, mx, v) { return '<div class="row" style="gap:8px;align-items:center;margin-top:6px"><span style="width:18px">' + ic + '</span><span class="muted" style="font-size:12px;width:52px">' + a + '</span><input type="range" data-nwk="' + k + '" min="' + mn + '" max="' + mx + '" step="1" value="' + v + '" style="flex:1"><span class="muted" style="font-size:12px;width:52px;text-align:right">' + b + '</span></div>'; }
    function nwyTxt(v) { v = Math.round((Number(v) || 0) * 100); return v < 0 ? 'up ' + (-v) + '%' : v > 0 ? 'down ' + v + '%' : 'centred'; }
    function nwSync(i) { var c = ov.querySelector('.cslide[data-i="' + i + '"]'); if (!c) return; var s2 = car.slides[i]; Array.prototype.forEach.call(c.querySelectorAll('[data-nwk]'), function (r) { var k = r.dataset.nwk; r.value = Math.round((Number(s2[k]) || (k === 'nwz' ? 1 : 0)) * 100); }); }
    function newsHtml(sl) {
      var vp = sl.vpos || 'bottom';
      return '<label>Headline <span class="muted" style="font-weight:400">— **stars** make words yellow, Enter for a gap</span></label><textarea data-f="heading" rows="3" maxlength="240">' + esc(sl.heading) + '</textarea>' +
        '<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><label style="margin:0">Text sits</label><select data-f="vpos" style="width:auto">' + [['bottom', 'At the bottom'], ['middle', 'In the middle'], ['top', 'At the top']].map(function (o) { return '<option value="' + o[0] + '"' + (vp === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
        '<label class="chk" style="margin:0"><input type="checkbox" data-nwnob' + (sl.nob ? '' : ' checked') + '> Auntie Tobi badge</label></div>' +
        '<div style="margin-top:10px;padding:10px;border:1px solid #EEE9DD;border-radius:10px"><b style="font-size:13.5px">✋ Picture position</b> <span class="muted" style="font-size:12px">— or drag the picture on the big preview; scroll or pinch to zoom</span>' +
        nwRow('nwy', '↕', '⬆️ Up', '⬇️ Down', -80, 80, Math.round((Number(sl.nwy) || 0) * 100)) + nwRow('nwx', '↔', '⬅️ Left', 'Right ➡️', -80, 80, Math.round((Number(sl.nwx) || 0) * 100)) + nwRow('nwz', '🔍', 'Smaller', 'Bigger', 40, 300, Math.round((Number(sl.nwz) || 1) * 100)) +
        '<button class="btn link" data-nw0>↺ Put the picture back</button></div>';
    }
    function tweetHtml(sl) {
      return '<label>Post text <span class="muted" style="font-weight:400">— Enter for a new line, **stars** colour words</span></label><textarea data-f="body" rows="5" maxlength="2000">' + esc(sl.body) + '</textarea>' +
        '<label>Bold line on top <span class="muted" style="font-weight:400">(optional)</span></label><textarea data-f="heading" rows="1" maxlength="240">' + esc(sl.heading) + '</textarea>' +
        '<div class="muted" style="font-size:12.5px;margin-top:4px">The post’s photo for this slide is in 🖼️ Picture below — zoom and move it there.</div>';
    }
    function faqHtml(sl) {
      return sl.kind === 'cover' ? '<label>Big headline</label><textarea data-f="heading" rows="1" maxlength="80">' + esc(sl.heading) + '</textarea><label>Line under it</label><textarea data-f="body" rows="1" maxlength="160">' + esc(sl.body) + '</textarea>' +
          '<div class="muted" style="font-size:12.5px;margin-top:4px">📷 Your photo: open 🖼️ Picture below, add a photo, then ✂️ Remove background so it stands at the bottom like the cover example.</div>'
        : '<label>Question</label><textarea data-f="heading" rows="2" maxlength="300">' + esc(sl.heading) + '</textarea><label>Answer</label><textarea data-f="body" rows="5" maxlength="900">' + esc(sl.body) + '</textarea>';
    }
    function shareHtml(sl) {
      return '<label>Title <span class="muted" style="font-weight:400">— the app, business or topic</span></label><textarea data-f="heading" rows="1" maxlength="160">' + esc(sl.heading) + '</textarea>' +
        '<label>What they said</label><textarea data-f="body" rows="4" maxlength="600">' + esc(sl.body) + '</textarea>' +
        '<label>Name</label><input data-f="who" value="' + esc(sl.who || '') + '" maxlength="60" placeholder="e.g. Yetunde">';
    }
    function bzHtml(sl) {
      var d = aeOf(sl), inp = function (k, lbl, ph) { return '<label>' + lbl + '</label><input data-f="' + k + '" value="' + esc(d[k]) + '" maxlength="160"' + (ph ? ' placeholder="' + ph + '"' : '') + '>'; };
      var col = function (k, lbl) { return '<label class="sccol" style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><input type="color" data-f="' + k + '" value="' + esc(d[k]) + '" style="width:44px;height:36px;padding:0"><span>' + lbl + '</span></label>'; };
      return '<label>Design</label><div class="chipbar">' + BZ_DESIGNS.map(function (o) { return '<button class="chip" data-aed="' + o[0] + '" aria-pressed="' + (d.design === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        inp('bzTop', 'Small line at the top') +
        '<label>Headline <span class="muted" style="font-weight:400">— **stars** colour words</span></label><textarea data-f="heading" rows="2" maxlength="240">' + esc(d.heading) + '</textarea>' +
        (d.design === 'club2' ? '<label>Text under the headline</label><textarea data-f="body" rows="2" maxlength="240">' + esc(d.body) + '</textarea>' + inp('bzList', 'Ticked list <span class="muted" style="font-weight:400">— separate with •</span>')
          : inp('bzS1', 'Step 1') + inp('bzS1b', 'Step 1 — small text') + inp('bzS2', 'Step 2') + inp('bzS2b', 'Step 2 — small text')) +
        inp('bzBtn', 'Button', 'Learn more — link in bio') + inp('aeHandle', 'Handle', '@auntietobi_uk') +
        (d.design !== 'club2' ? '<label class="chk" style="margin-top:8px"><input type="checkbox" data-aeface' + (d.face ? ' checked' : '') + '> 🖼️ Show Auntie Tobi’s picture</label>' : '') +
        '<div style="margin-top:10px">' + (d.design === 'club2' ? col('aeC1', 'Main colour') + col('aeC3', 'Background') : col('aeC1', 'Background') + col('aeC2', 'Accent')) + '<button class="btn link" data-bzcol>↺ Original colours</button></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:4px">Leave a box empty to hide that line. ✋ Drag any line on the big preview to move it. Switch to 🏁 Auntie Tobi last slide for the follow designs.</div>' +
        (sl.aeOff && Object.keys(sl.aeOff).length ? '<button class="btn link" data-aeoff>↺ Put everything back in place</button>' : '');
    }
    function aeHtml(sl) {
      if (isClub(sl.design)) return bzHtml(sl);
      var d = aeOf(sl), inp = function (k, lbl, ph) { return '<label>' + lbl + '</label><input data-f="' + k + '" value="' + esc(d[k]) + '" maxlength="120"' + (ph ? ' placeholder="' + ph + '"' : '') + '>'; };
      var col = function (k, lbl) { return '<label class="sccol" style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><input type="color" data-f="' + k + '" value="' + esc(d[k]) + '" style="width:44px;height:36px;padding:0"><span>' + lbl + '</span></label>'; };
      return '<label>Design</label><div class="chipbar">' + AE_DESIGNS.map(function (o) { return '<button class="chip" data-aed="' + o[0] + '" aria-pressed="' + (d.design === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px"><label class="chk" style="margin:0"><input type="checkbox" data-aeface' + (d.face ? ' checked' : '') + '> 🖼️ Show profile picture</label>' +
          (d.face ? '<label class="btn ghost sm" style="margin:0;cursor:pointer">📷 ' + (sl.aeImg ? 'Change picture' : 'Use my own picture') + '<input type="file" accept="image/png,image/webp,image/jpeg" data-aeup hidden></label>' + (sl.aeImg ? '<button class="btn link" data-aedef>↺ Back to Auntie Tobi</button>' : '') : '') + '</div>' +
        '<label>Headline <span class="muted" style="font-weight:400">— Enter for a gap, **stars** to highlight</span></label><textarea data-f="heading" rows="2" maxlength="240">' + esc(d.heading) + '</textarea>' +
        '<label>Follow line</label><textarea data-f="body" rows="2" maxlength="240">' + esc(d.body) + '</textarea>' +
        (d.design === 'profile' ? inp('aeName', 'Name on the profile card') + inp('aeBtn', 'Button text', 'Follow') : '') + inp('aeHandle', 'Handle', '@auntietobi_uk') +
        inp('aeTopics', 'Topics <span class="muted" style="font-weight:400">— separate with •</span>') + inp('aeActs', 'Buttons <span class="muted" style="font-weight:400">— separate with •</span>') + inp('aeApp', 'Bottom line (app link)') +
        '<div style="margin-top:10px">' + col('aeC1', 'Main colour') + col('aeC2', 'Accent') + (d.design === 'profile' ? col('aeC3', 'Background') : '') + '<button class="btn link" data-aecol>↺ Auntie Tobi colours</button></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:4px">Leave a box empty to hide that line. ✋ Drag any line on the big preview to move it.</div>' +
        (sl.aeOff && Object.keys(sl.aeOff).length ? '<button class="btn link" data-aeoff>↺ Put everything back in place</button>' : '');
    }
    function slideHtml(sl, i) {
      var kc = sl.kind === 'atend' && isClub(sl.design) ? 'atclub' : sl.kind, kinds = Object.keys(KINDS).map(function (k) { return '<option value="' + k + '"' + (kc === k ? ' selected' : '') + '>' + KINDS[k] + '</option>'; }).join('');
      return '<div class="card cslide' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' +
        '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b style="min-width:26px">' + (i + 1) + '</b>' +
        (isSpot(car) ? window.HQSpotCar.typeSelect(sl) : '<select data-f="kind" style="width:auto;flex:1;min-width:140px">' + kinds + '</select>') +
        '<select data-f="align" style="width:auto"><option value="center"' + (sl.align !== 'left' ? ' selected' : '') + '>Centre</option><option value="left"' + (sl.align === 'left' ? ' selected' : '') + '>Left</option></select>' +
        '<span class="cbtns"><button class="btn link" data-mv="-1" title="Move up">▲</button><button class="btn link" data-mv="1" title="Move down">▼</button><button class="btn link" data-dup title="Duplicate">⧉</button><button class="btn link" data-del title="Delete" style="color:#B42318">✕</button></span></div>' +
        (isSpot(car) ? window.HQSpotCar.slideHtml(sl, i, car) : sl.kind === 'atend' ? aeHtml(sl) : isFaq(car) && sl.kind !== 'end' ? faqHtml(sl) : isShare(car) && sl.kind !== 'cover' && sl.kind !== 'end' ? shareHtml(sl) : isNews(car) ? newsHtml(sl) : isTweet(car) && sl.kind !== 'atend' ? tweetHtml(sl) : '<label>' + (LBL[sl.kind] || LBL.tip)[0] + '</label><textarea data-f="heading" rows="2" maxlength="240">' + esc(sl.heading) + '</textarea>' +
        '<label>' + (LBL[sl.kind] || LBL.tip)[1] + '</label><textarea data-f="body" rows="' + (/check|steps|question/.test(sl.kind) ? 5 : sl.kind === 'ftlt' ? 1 : 3) + '" maxlength="600">' + esc(sl.body) + '</textarea>') +
        (isFtl(car) && ftlKind(sl) === 'ftlp' ? '<div class="row" style="gap:10px;align-items:flex-end;flex-wrap:wrap;margin-top:6px"><div><label>Emoji</label><input data-f="emo" value="' + esc(sl.emo || '') + '" maxlength="8" style="width:86px;font-size:24px;text-align:center"></div>' +
          '<div><label>Line colour</label><input type="color" data-f="lc" value="' + esc(sl.lc || FTL_COLS[0]) + '" style="width:54px;height:40px;padding:0"></div>' +
          '<div style="flex:1;min-width:180px"><label>…or your own picture / sticker</label><div class="row" style="gap:6px;align-items:center">' + (sl.emoImg ? '<img src="' + picSrc(sl.emoImg) + '" alt="" style="width:40px;height:40px;object-fit:contain"><button class="btn link" data-emodel>✕ Use the emoji</button>' : '') +
          '<label class="btn ghost sm" style="margin:0;cursor:pointer">📷 Upload<input type="file" accept="image/png,image/webp,image/jpeg" data-emoup hidden></label></div></div></div>' : '') +
        '<details class="sopts" data-i="' + i + '"' + (openOpts[i] ? ' open' : '') + ' style="margin-top:10px"><summary style="cursor:pointer;font-weight:700;font-size:14px">⚙️ Slide options <span class="muted" style="font-weight:400">— ' + esc(optSummary(sl)) + '</span></summary>' +
          '<div class="f2" style="margin-top:6px"><div><label>Text style</label><select data-f="style"><option value="">Same as carousel</option>' + Object.keys(STYLES).map(function (k) { return '<option value="' + k + '"' + (sl.style === k ? ' selected' : '') + '>' + STYLES[k].name + '</option>'; }).join('') + '</select></div>' +
          '<div><label>Gold brush</label><select data-f="brush"><option value="">Same as carousel</option><option value="on"' + (sl.brush === 'on' ? ' selected' : '') + '>On</option><option value="off"' + (sl.brush === 'off' ? ' selected' : '') + '>Off</option></select></div></div>' +
          (isPurple(car) ? '<div class="f2"><div><label>Words up / down</label><select data-f="vpos"><option value="">Same as carousel</option>' + [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']].map(function (o) { return '<option value="' + o[0] + '"' + (sl.vpos === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
            '<div><label>Words side to side</label><select data-f="hpos"><option value="">Same as carousel</option>' + [['auto', 'Away from the person'], ['left', 'Left'], ['center', 'Centre'], ['right', 'Right']].map(function (o) { return '<option value="' + o[0] + '"' + (sl.hpos === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>' : '') +
          (sl.kind === 'tip' ? '<div class="f2"><div><label>Number</label><select data-f="num"><option value="">Same as carousel</option><option value="on"' + (sl.num === 'on' ? ' selected' : '') + '>Show</option><option value="off"' + (sl.num === 'off' ? ' selected' : '') + '>Hide</option></select></div>' +
            (isPurple(car) ? '<div><label>Number circle sits</label><select data-f="npos"><option value="">Same as carousel</option>' + NPOS.map(function (o) { return '<option value="' + o[0] + '"' + (sl.npos === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' : '<div></div>') + '</div>' : '') +
          (isPhoto(car) ? '<div class="f2"><div><label>' + (sl.kind === 'cover' ? 'Title box colour' : 'Box colour') + '</label><select data-f="pbox"><option value="">Same as carousel</option>' + PCOL.map(function (c) { return '<option value="' + c[0] + '"' + (sl.pbox === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></div>' +
            '</div><div class="f2"><div><label>Gap between heading and message</label><select data-f="pgap"><option value="">Same as carousel</option>' + PGAP.map(function (g) { return '<option value="' + g[0] + '"' + (sl.pgap === g[0] ? ' selected' : '') + '>' + g[1] + '</option>'; }).join('') + '</select></div><div><label>Photo see-through</label><select data-f="pfade"><option value="">Same as carousel</option>' + [0, 0.25, 0.5, 0.75, 0.9].map(function (v) { return '<option value="' + v + '"' + (sl.pfade !== undefined && sl.pfade !== '' && +sl.pfade === v ? ' selected' : '') + '>' + Math.round(v * 100) + '%</option>'; }).join('') + '</select></div><div><label>Photo prompt</label><button class="btn ghost sm" data-phpr style="width:100%">📋 Copy this slide’s prompt</button></div>' +
            (sl.kind === 'cover' ? '<div><label>Subtitle box colour</label><select data-f="psub"><option value="">Same as carousel</option>' + PCOL.map(function (c) { return '<option value="' + c[0] + '"' + (sl.psub === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></div>' : '<div></div>') + '</div>' : '') +
          (isWalk(car) ? '<label class="chk" style="margin-top:6px"><input type="checkbox" data-nowalk' + (sl.nowalk ? ' checked' : '') + '> 🚶 No walker on this slide</label>' : '') +
          (isFtl(car) && sl.kind !== 'ftlt' ? '<div class="f2"><div><label>Heading letters</label><select data-f="caps"><option value="">Same as carousel</option><option value="up"' + (sl.caps === 'up' ? ' selected' : '') + '>ABC All capitals</option><option value="as"' + (sl.caps === 'as' ? ' selected' : '') + '>Abc As I type it</option><option value="title"' + (sl.caps === 'title' ? ' selected' : '') + '>Abc Def Each Word</option></select></div><div></div></div>' : '') +
          '<div class="f2"><div><label>Heading size <span class="muted" data-pv="hs">' + pct(sl.hs) + '</span></label><input type="range" data-f="hs" min="50" max="160" step="5" value="' + Math.round((sl.hs || 1) * 100) + '"></div>' +
          '<div><label>Body text size <span class="muted" data-pv="bs">' + pct(sl.bs) + '</span></label><input type="range" data-f="bs" min="50" max="160" step="5" value="' + Math.round((sl.bs || 1) * 100) + '"></div></div>' +
          '<button class="btn link" data-reset style="margin-top:4px">↺ Reset this slide’s options</button></details>' + (isSpot(car) ? '' : picHtml(sl, i)) + decoHtml(sl, i) + '</div>';
    }
    // ── 🎨 the look of the whole carousel ──
    function sw(l) { var s = l.spec; if (l.news) return 'linear-gradient(180deg,#A9A9B0 0 45%,#111 70%)'; if (l.share) return 'linear-gradient(180deg,#9CC9A5 0 58%,#0B7A43 58% 62%,#fff 62%)'; if (l.faq) return 'linear-gradient(135deg,#0E2160 0 55%,#F5A623 55% 62%,#0B5D36 62%)'; if (l.purple) return 'linear-gradient(135deg,#fff 0 55%,#4B14A6 55%)'; if (l.ftl) return 'linear-gradient(135deg,#F2C6C9 0 55%,#5B4A8A 55%)'; if (l.walk) return 'linear-gradient(180deg,#9DB8C8 0 60%,#B9A27E 60%)'; if (l.photo) return 'linear-gradient(135deg,#8A8D91 0 55%,#E1251B 55%)'; return s ? 'linear-gradient(135deg,' + s.bg.c1 + ' 0 55%,' + s.accent + ' 55%)' : 'linear-gradient(135deg,#fff 0 55%,#057A44 55%)'; }
    function whitePanel() {
      return '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:10px"><label class="chk"><input type="checkbox" id="teN"' + (car.numbers !== false ? ' checked' : '') + '> Number the tips (01, 02…)</label>' +
        '<label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show @auntietobi_uk</label>' +
        '<label class="chk"><input type="checkbox" id="teB"' + (car.brush !== false ? ' checked' : '') + '> Gold brush stroke</label></div>' +
        '<div class="lbl">Text style</div><div class="chipbar" id="teSt">' + Object.keys(STYLES).map(function (k) { return '<button class="chip" data-v="' + k + '" aria-pressed="' + ((car.style || 'classic') === k) + '">' + STYLES[k].name + '</button>'; }).join('') + '</div>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Heading size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div>' +
        '<div><div class="lbl">Body text size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div>';
    }
    function specPanel() {
      var sp = car.look.spec, F = (window.HQStyle && window.HQStyle.FONTS) || {};
      var seg = function (key, opts) { var v = getP(sp, key); return '<div class="scseg">' + opts.map(function (o) { return '<button data-sseg="' + key + '" data-v="' + o[0] + '" aria-pressed="' + (String(v) === String(o[0])) + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
      var col = function (key, label) { return '<label class="sccol"><input type="color" data-scol="' + key + '" value="' + getP(sp, key) + '"><span>' + label + '</span></label>'; };
      var rng = function (key, label, min, max, step) { return '<div><div class="lbl">' + label + '</div><input type="range" data-srng="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + getP(sp, key) + '"></div>'; };
      var chk = function (key, label) { return '<label class="chk"><input type="checkbox" data-schk="' + key + '"' + (getP(sp, key) ? ' checked' : '') + '> ' + label + '</label>'; };
      var fopt = function (key) { return '<select data-ssel="' + key + '">' + Object.keys(F).map(function (k) { return '<option value="' + k + '"' + (getP(sp, key) === k ? ' selected' : '') + '>' + F[k].name + '</option>'; }).join('') + '</select>'; };
      return '<details class="lsec" open><summary>🎨 Colours</summary><div class="sccols">' + col('bg.c1', 'Background') + (sp.bg.type === 'gradient' ? col('bg.c2', 'Background 2') : '') + col('ink', 'Headline') + col('sub', 'Small text') + col('accent', 'Accent') + col('hl', 'Highlight') + col('hlInk', 'Text on highlight') + '</div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><span class="muted" style="font-size:12.5px;align-self:center">Quick swap:</span>' + Object.keys(PALS).map(function (k) { return '<button class="btn ghost sm" data-spal="' + k + '">' + PALS[k].n + '</button>'; }).join('') + '</div></details>' +
        '<details class="lsec"><summary>🖼️ Background</summary>' + seg('bg.type', [['solid', 'Plain'], ['gradient', 'Gradient'], ['image', 'Photo']]) +
          (sp.bg.type === 'gradient' ? rng('bg.angle', 'Gradient direction', 0, 360, 5) : '') +
          (sp.bg.type === 'image' ? '<div class="row" style="gap:6px;margin-top:8px"><label class="btn ghost sm" style="margin:0;cursor:pointer">📷 ' + (sp.bg.img ? 'Change photo' : 'Upload photo') + '<input type="file" accept="image/*" id="teBgUp" hidden></label></div><div class="lbl">Photo on</div>' + seg('bg.where', [['cover', 'Cover only'], ['all', 'Every slide']]) + rng('bg.dim', 'Darken the photo', 0, 0.85, 0.05) : '') + '</details>' +
        '<details class="lsec"><summary>🔤 Text</summary><div class="f2"><div><div class="lbl">Headline font</div>' + fopt('font.head') + '</div><div><div class="lbl">Small text font</div>' + fopt('font.body') + '</div></div>' +
          '<div class="f2">' + rng('font.size', 'Headline size', 0.6, 1.6, 0.05) + rng('font.bodySize', 'Small text size', 0.6, 1.6, 0.05) + '</div><div class="f2">' + rng('cover.size', 'Cover headline size', 0.7, 1.8, 0.05) + '<div></div></div>' + chk('font.caps', 'ALL CAPITALS headlines') +
          '<div class="lbl">Highlighted words (**stars**)</div>' + seg('hlStyle', [['color', 'Colour'], ['bar', 'Block'], ['brush', 'Brush'], ['underline', 'Underline'], ['none', 'None']]) + '</details>' +
        '<details class="lsec"><summary>📐 Layout</summary><div class="lbl">Line up</div>' + seg('align', [['left', '⬅ Left'], ['center', '↔ Centre']]) + '<div class="lbl">Where the text sits</div>' + seg('vpos', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]) +
          '<div class="lbl">Cover text sits</div>' + seg('cover.vpos', [['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']]) + '<div class="lbl">Tip numbers</div>' + seg('numbers', [['badge', '① Circle'], ['pill', 'TIP 01'], ['big', 'Big faded'], ['none', 'None']]) +
          chk('card.on', 'Text inside a box') + (sp.card.on ? '<div class="sccols">' + col('card.color', 'Box colour') + '</div>' + rng('card.opacity', 'Box see-through', 0.1, 1, 0.05) : '') + '</details>' +
        '<details class="lsec"><summary>✨ Shapes &amp; frame</summary><div class="lbl">Background shapes</div>' + seg('shapes', [['none', 'None'], ['circles', 'Circles'], ['dots', 'Dots'], ['corner', 'Corner'], ['blob', 'Blobs'], ['lines', 'Lines']]) +
          chk('frame.on', 'Frame round the slide') + (sp.frame.on ? '<div class="sccols">' + col('frame.color', 'Frame colour') + '</div><div class="f2">' + rng('frame.width', 'Thickness', 2, 40, 1) + rng('frame.radius', 'Rounded corners', 0, 60, 2) + '</div>' + rng('frame.inset', 'Gap from the edge', 0, 80, 2) : '') +
          '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:6px">' + chk('pageNo', 'Slide numbers (2/7)') + '</div></details>' +
        '<details class="lsec"><summary>@ Handle</summary><input id="teHandle" value="' + X.esc(sp.handle.text) + '">' + seg('handle.pos', [['top-left', '↖'], ['top-right', '↗'], ['bottom-left', '↙'], ['bottom-center', '↓'], ['bottom-right', '↘'], ['none', 'Hide']]) + '</details>';
    }
    var PALS = { green: { n: '💚 Green', bg: ['#057A44', '#03532E'], ink: '#FFFFFF', sub: '#E6F4EC', accent: '#FFB81C', hl: '#FFB81C', hlInk: '#0F1E36' }, navy: { n: 'Navy', bg: ['#0F1E36', '#1F3560'], ink: '#FFFFFF', sub: '#C9D1DE', accent: '#FFB81C', hl: '#FFB81C', hlInk: '#0F1E36' },
      gold: { n: 'Gold', bg: ['#FFB81C', '#F08C00'], ink: '#0F1E36', sub: '#1F2937', accent: '#057A44', hl: '#FFFFFF', hlInk: '#0F1E36' }, white: { n: 'White', bg: ['#FFFFFF', '#F3F5F7'], ink: '#111111', sub: '#3F4A5C', accent: '#057A44', hl: '#FFD25E', hlInk: '#111111' },
      cream: { n: 'Cream', bg: ['#F7F1E6', '#EFE4D0'], ink: '#2B2118', sub: '#5C4F42', accent: '#C2652A', hl: '#C2652A', hlInk: '#FFFFFF' } };
    function getP(o, p) { return p.split('.').reduce(function (a, k) { return a && a[k]; }, o); }
    function setP(o, p, v) { var a = p.split('.'), t = o; for (var k = 0; k < a.length - 1; k++) t = t[a[k]] = t[a[k]] || {}; t[a[a.length - 1]] = v; }
    function swipePanel() {
      var o = swipeOf(car), g = function (k, opts) { return '<div class="scseg">' + opts.map(function (x) { return '<button data-swp="' + k + '" data-v="' + x[0] + '" aria-pressed="' + (o[k] === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
      return '<details class="lsec" id="teSwipe"' + (isSpec(car) ? '' : ' style="margin-top:10px"') + '><summary>👉 Swipe sign <span class="muted" style="font-weight:400">— ' + ({ cover: 'cover only', all: 'every slide but the last', off: 'off' })[o.mode] + '</span></summary>' +
        '<div class="lbl">Show it on</div>' + g('mode', [['cover', 'Cover only'], ['all', 'Every slide except the last'], ['off', 'Off']]) +
        (o.mode === 'off' ? '' : '<div class="lbl">Style</div>' + g('style', [['text', 'Swipe →'], ['pill', '(Swipe →) pill'], ['arrow', '➜ Arrow only']]) +
          '<div class="lbl">Where</div>' + g('pos', [['br', '↘ Bottom right'], ['bc', '↓ Bottom centre'], ['mr', '→ Middle right edge']])) +
        '<div class="muted" style="font-size:12.5px;margin-top:4px">Never shows on the last slide.</div></details>';
    }
    function lookName() { return isSpot(car) ? '📣 Business Spotlight' : isSpec(car) ? car.look.name : isPurple(car) ? 'Bold Purple Pro' : isFtl(car) ? 'Follow the line' : isWalk(car) ? 'Walk-through' : isPhoto(car) ? 'Photo + text boxes' : isShare(car) ? 'Nigerians share' : isFaq(car) ? 'FAQ' : isNews(car) ? 'News' : isTweet(car) ? 'Tweet' : 'Auntie Tobi White'; }
    function renderLook() {
      var curId = isSpot(car) ? 'spot' : isSpec(car) ? (car.look.id || '') : isPurple(car) ? 'purple' : isFtl(car) ? 'ftl' : isWalk(car) ? 'walk' : isPhoto(car) ? 'photo' : isShare(car) ? 'share' : isFaq(car) ? 'faq' : isNews(car) ? 'news' : isTweet(car) ? 'tweet' : 'white', box = $('#teLook'), opn = {}; Array.prototype.forEach.call(box.querySelectorAll('.lsec'), function (d) { var t = d.querySelector('summary'); if (t) opn[t.textContent.slice(0, 8)] = d.open; });
      box.innerHTML = '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>🎨 Look</b><span class="muted" style="font-size:13px">— now: <b>' + X.esc(lookName()) + '</b></span></div>' +
        '<div class="chipbar" style="margin-top:8px">' + LOOKS.map(function (l) { return '<button class="chip" data-look="' + l.id + '" aria-pressed="' + (curId === l.id) + '"><i class="lsw" style="background:' + sw(l) + '"></i>' + l.name + '</button>'; }).join('') +
        '<button class="chip" id="teMy">⭐ My styles</button><label class="chip" style="cursor:pointer;margin:0">🎨 Match a style…<input type="file" id="teRef" accept="image/jpeg,image/png,image/webp" multiple hidden></label>' + (isSpec(car) ? '<button class="chip" id="teSaveLook">💾 Save this look</button>' : '') + '</div>' +
        '<div class="muted" id="teLookMsg" style="font-size:12.5px;margin-top:4px"></div>' + (isSpot(car) ? window.HQSpotCar.panel(car) : isSpec(car) ? specPanel() : isPurple(car) ? purplePanel() : isFtl(car) ? ftlPanel() : isWalk(car) ? walkPanel() : isShare(car) ? sharePanel() : isFaq(car) ? faqPanel() : isNews(car) ? newsPanel() : isTweet(car) ? tweetPanel() : isPhoto(car) ? photoPanel() : whitePanel()) + swipePanel() +
        '<div class="muted" style="font-size:12.5px;margin-top:8px">Put highlighted words in <b>**double stars**</b>. Press Enter in a heading to choose where a line breaks.</div>';
      Array.prototype.forEach.call(box.querySelectorAll('.lsec'), function (d) { var t = d.querySelector('summary'), k = t ? t.textContent.slice(0, 8) : ''; if (opn[k] !== undefined) d.open = opn[k]; });
      bindLook(); var tv = $('#teVid'); if (tv) tv.classList.toggle('hidden', !isWalk(car));
    }
    function lookChanged(full) { mark(); if (full) renderLook(); fontsReady().then(function () { paint(); paintThumbs(); }); paint(); paintThumbs(); }
    function bindLook() {
      var box = $('#teLook'), q = function (s) { return box.querySelector(s); }, qa = function (s) { return Array.prototype.slice.call(box.querySelectorAll(s)); };
      qa('[data-look]').forEach(function (b) { b.onclick = function () { var l = LOOKS.filter(function (x) { return x.id === b.dataset.look; })[0]; if (l.spot) { toSpot(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } if (l.ftl) { toFtl(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } if (l.walk) { toWalk(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } if (l.photo) { toPhoto(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } if (l.share) { toShare(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } if (l.faq) { toFaq(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } if (l.news) { toNews(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } if (l.tweet) { toTweet(); lookChanged(true); paintSlides(); setSel(0); paintThumbs(); return; } car.look = l.purple ? { kind: 'purple', id: 'purple', name: 'Bold Purple Pro', purple: Object.assign({}, PURPLE) } : l.spec ? { kind: 'spec', id: l.id, name: l.name, styleId: '', spec: JSON.parse(JSON.stringify(l.spec)) } : null; lookChanged(true); paintSlides(); setSel(Math.min(sel, car.slides.length - 1)); }; });
      q('#teMy').onclick = mySheet;
      qa('[data-twn]').forEach(function (b) { b.onclick = function () { twResplit(+b.dataset.twn); }; });
      qa('[data-twth]').forEach(function (b) { b.onclick = function () { car.look.tweet = Object.assign({}, twOf(car), { theme: b.dataset.twth }); lookChanged(true); }; });
      qa('[data-twhl]').forEach(function (b) { b.onclick = function () { car.look.tweet = Object.assign({}, twOf(car), { hl: b.dataset.twhl }); lookChanged(true); }; });
      qa('[data-twk]').forEach(function (inp) { inp.oninput = function () { var o = {}; o[inp.dataset.twk] = inp.value.replace(inp.dataset.twk === 'handle' ? /^@/ : /^$/, ''); car.look.tweet = Object.assign({}, twOf(car), o); twKeep = car.look.tweet; lookChanged(); }; });
      qa('[data-twb]').forEach(function (inp) { inp.onchange = function () { var o = {}; o[inp.dataset.twb] = inp.checked; car.look.tweet = Object.assign({}, twOf(car), o); lookChanged(); }; });
      if (q('[data-twav]')) q('[data-twav]').onchange = function () { var f = this.files && this.files[0]; if (!f) return; X.toast('Adding the picture…'); shrinkPic(f, 600).then(function (d) { return X.api('img', { dataUrl: d }); }).then(function (r) { car.look.tweet = Object.assign({}, twOf(car), { avatar: r.id, showAv: true }); picImg(r.id); lookChanged(true); }).catch(function (e) { X.toast(e.message || 'Couldn’t use that picture.'); }); };
      qa('[data-nwhl]').forEach(function (b) { b.onclick = function () { car.look.news = Object.assign({}, nwOf(car), { hl: b.dataset.nwhl }); lookChanged(true); }; });
      if (q('[data-nwc]')) q('[data-nwc]').oninput = function () { car.look.news = Object.assign({}, nwOf(car), { hl: this.value }); lookChanged(); };
      if (q('[data-nwfade]')) q('[data-nwfade]').oninput = function () { car.look.news = Object.assign({}, nwOf(car), { fade: Number(this.value) / 100 }); var v = q('[data-nwfv]'); if (v) v.textContent = this.value + '%'; lookChanged(); };
      if (q('[data-nwbadge]')) q('[data-nwbadge]').onchange = function () { car.look.news = Object.assign({}, nwOf(car), { badge: this.checked }); lookChanged(); };
      qa('[data-fqcv]').forEach(function (b) { b.onclick = function () {
        var o = fqOf(car), from = o.cv || 'navy', to = b.dataset.fqcv; o.cv = to; car.look.faq = o;
        var cs = car.slides.filter(function (x) { return x.kind === 'cover'; })[0];   // words still on the old design's wording take the new design's
        if (cs) { var A = FQ_TXT[from] || FQ_TXT.navy, B = FQ_TXT[to]; if (!cs.heading || cs.heading === A[0]) cs.heading = B[0]; if (!cs.body || cs.body === A[1]) cs.body = B[1]; }
        lookChanged(true); paintSlides(); setSel(0); paintThumbs(); }; });
      qa('[data-fqcc]').forEach(function (inp) { inp.oninput = function () { var o = fqOf(car), cv = o.cv || 'navy'; o.cvc = Object.assign({}, o.cvc); o.cvc[cv] = Object.assign({}, o.cvc[cv]); o.cvc[cv][inp.dataset.fqcc] = inp.value; car.look.faq = o; lookChanged(); }; });
      if (q('[data-fqccr]')) q('[data-fqccr]').onclick = function () { var o = fqOf(car); o.cvc = Object.assign({}, o.cvc); delete o.cvc[o.cv]; car.look.faq = o; lookChanged(true); };
      var fqSet = function (k, v) { car.look.faq = Object.assign({}, fqOf(car)); car.look.faq[k] = v; lookChanged(); };
      qa('[data-fqc]').forEach(function (inp) { inp.oninput = function () { fqSet(inp.dataset.fqc, inp.value); }; });
      qa('[data-fqt]').forEach(function (inp) { inp.oninput = function () { fqSet(inp.dataset.fqt, inp.value); }; });
      qa('[data-fqb]').forEach(function (inp) { inp.onchange = function () { fqSet(inp.dataset.fqb, inp.checked); }; });
      if (q('[data-fqreset]')) q('[data-fqreset]').onclick = function () { var o = fqOf(car); ['cover', 'gold', 'sub', 'bg', 'qBub', 'aBub', 'tag', 'qInk', 'aInk', 'headInk', 'titleInk', 'tagInk', 'footInk'].forEach(function (k) { o[k] = FAQ[k]; }); car.look.faq = o; lookChanged(true); };
      qa('[data-shc]').forEach(function (inp) { inp.oninput = function () { car.look.share = Object.assign({}, shOf(car)); car.look.share[inp.dataset.shc] = inp.value; lookChanged(); }; });
      if (q('[data-shreset]')) q('[data-shreset]').onclick = function () { car.look.share = Object.assign({}, SHARE); lookChanged(true); };
      qa('[data-swp]').forEach(function (b) { b.onclick = function () { var o = swipeOf(car), k = b.dataset.swp; car.swipeMode = o.mode; car.swipeStyle = o.style; car.swipePos = o.pos; car['swipe' + k.charAt(0).toUpperCase() + k.slice(1)] = b.dataset.v; if (k === 'mode') car.swipe = b.dataset.v !== 'off'; lookChanged(true); }; });
      q('#teRef').onchange = async function () {
        var fs = [].slice.call(this.files || []).slice(0, 3), imgs = [], m = q('#teLookMsg'); if (!fs.length) return;
        m.textContent = '🔍 Reading the style… (about 15 seconds)';
        try { for (var k = 0; k < fs.length; k++) imgs.push(await shrinkPic(fs[k], 1100)); var r = await X.api('sc-analyze', { images: imgs }); r.spec.bg.where = 'cover'; car.look = { kind: 'spec', id: '', name: r.name, styleId: '', spec: r.spec };
          m.textContent = '📋 Copying the photo…'; var cp = { n: 0, msg: '' }; try { cp = await copyPhotos(r, imgs); } catch (e) { cp = { n: 0, msg: '⚠️ Couldn’t copy the photo: ' + (e.message || 'try again') }; }
          var nCopied = cp.n; lookChanged(true); if (nCopied) { paintSlides(); setSel(0); paintThumbs(); } var m2 = $('#teLookMsg'); if (m2) m2.textContent = cp.msg; X.toast('🎨 Style read: ' + r.name + (nCopied ? ' — its photo is on ' + (nCopied > 1 ? nCopied + ' slides' : 'the cover') + ' (replace it before posting)' : ' — adjust anything below')); }
        catch (e) { m.textContent = ''; X.toast(e.message); }
      };
      if (q('#teSaveLook')) q('#teSaveLook').onclick = function () {
        var nm = prompt('Name this look', car.look.name || 'My look'); if (!nm) return;
        X.api('sc-style-save', { id: car.look.styleId || '', name: nm, spec: car.look.spec }).then(function (r) { car.look.styleId = r.style.id; car.look.name = r.style.name; car.look.id = ''; STY = r.styles; mark(); renderLook(); X.toast('💾 Saved to ⭐ My styles'); }).catch(function (e) { X.toast(e.message); });
      };
      if (isSpot(car)) { window.HQSpotCar.bindPanel(box, car, { api: X.api, toast: X.toast, changed: function (full) { lookChanged(full); }, slides: function (at) { mark(); paintSlides(); setSel(at || 0); paintThumbs(); renderLook(); loadPics(car).then(function () { paint(); paintThumbs(); }); } }); return; }
      if (!isSpec(car)) {
        if (q('#teN')) q('#teN').onchange = function () { car.numbers = this.checked; lookChanged(); };
        q('#teH').onchange = function () { car.handle = this.checked; lookChanged(); };
        if (q('#teB')) q('#teB').onchange = function () { car.brush = this.checked; lookChanged(); };
        if (isPurple(car)) bindPurple(q, qa);
        if (isFtl(car)) bindFtl(q, qa);
        if (isWalk(car)) bindWalk(q, qa);
        if (isPhoto(car)) bindPhoto(q, qa);
        qa('#teSt [data-v]').forEach(function (b) { b.onclick = function () { car.style = b.dataset.v; qa('#teSt [data-v]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); lookChanged(); }; });
        var sizeUi = function () { q('#teHs').value = Math.round((car.hs || 1) * 100); q('#teBs').value = Math.round((car.bs || 1) * 100); q('#teHsV').textContent = pct(car.hs); q('#teBsV').textContent = pct(car.bs); };
        q('#teHs').oninput = function () { car.hs = Number(this.value) / 100; sizeUi(); lookChanged(); };
        q('#teBs').oninput = function () { car.bs = Number(this.value) / 100; sizeUi(); lookChanged(); };
        sizeUi(); return;
      }
      var sp = car.look.spec;
      qa('[data-scol]').forEach(function (i) { i.oninput = function () { setP(sp, i.dataset.scol, i.value.toUpperCase()); car.look.id = ''; lookChanged(); }; });
      qa('[data-srng]').forEach(function (i) { i.oninput = function () { setP(sp, i.dataset.srng, Number(i.value)); car.look.id = ''; lookChanged(); }; });
      qa('[data-ssel]').forEach(function (i) { i.onchange = function () { setP(sp, i.dataset.ssel, i.value); car.look.id = ''; lookChanged(); }; });
      qa('[data-schk]').forEach(function (i) { i.onchange = function () { setP(sp, i.dataset.schk, i.checked); car.look.id = ''; lookChanged(true); }; });
      qa('[data-sseg]').forEach(function (b) { b.onclick = function () { setP(sp, b.dataset.sseg, b.dataset.v); car.look.id = ''; lookChanged(true); }; });
      qa('[data-spal]').forEach(function (b) { b.onclick = function () { var p = PALS[b.dataset.spal]; sp.bg.c1 = p.bg[0]; sp.bg.c2 = p.bg[1]; ['ink', 'sub', 'accent', 'hl', 'hlInk'].forEach(function (k) { sp[k] = p[k]; }); if (sp.frame.on) sp.frame.color = p.accent; car.look.id = ''; lookChanged(true); }; });
      if (q('#teHandle')) q('#teHandle').oninput = function () { sp.handle.text = this.value; lookChanged(); };
      if (q('#teBgUp')) q('#teBgUp').onchange = function () { var f = this.files && this.files[0]; if (!f) return; q('#teLookMsg').textContent = 'Adding the photo…'; shrinkPic(f, 1600).then(function (d) { return X.api('app-img', { image: d }); }).then(function (r) { sp.bg.img = r.imgId; q('#teLookMsg').textContent = ''; lookChanged(true); }).catch(function (e) { q('#teLookMsg').textContent = ''; X.toast(e.message); }); };
    }
    var STY = null;
    function mySheet() {
      var s = X.sheet('<h2>⭐ My styles</h2><p class="muted" style="margin:4px 0 10px">Looks you saved (including from 🎨 Style Match). Your words stay — only the look changes.</p><div id="msL" class="muted">Loading…</div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="msX">Close</button></div>');
      s.querySelector('#msX').onclick = function () { s.remove(); };
      var paintL = function () {
        var b = s.querySelector('#msL'); if (!STY.length) { b.textContent = 'No saved looks yet — pick a look, change it, then 💾 Save this look.'; return; } b.classList.remove('muted');
        b.innerHTML = STY.map(function (x) { return '<div class="row" style="gap:10px;align-items:center;padding:8px 0;border-top:1px solid var(--line)"><i class="lsw" style="width:40px;height:40px;background:' + sw(x) + '"></i><b style="flex:1">' + X.esc(x.name) + '</b><button class="btn primary sm" data-use="' + x.id + '">Use</button><button class="btn ghost sm" data-del="' + x.id + '">🗑</button></div>'; }).join('');
        Array.prototype.forEach.call(b.querySelectorAll('[data-use]'), function (u) { u.onclick = function () { var x = STY.filter(function (y) { return y.id === u.dataset.use; })[0]; car.look = { kind: 'spec', id: '', name: x.name, styleId: x.id, spec: JSON.parse(JSON.stringify(x.spec)) }; s.remove(); lookChanged(true); }; });
        Array.prototype.forEach.call(b.querySelectorAll('[data-del]'), function (u) { u.onclick = function () { if (!confirm('Delete this saved look?')) return; X.api('sc-style-del', { id: u.dataset.del }).then(function (r) { STY = r.styles; paintL(); }).catch(function (e) { X.toast(e.message); }); }; });
      };
      (STY ? Promise.resolve() : X.api('sc-styles').then(function (r) { STY = r.styles || []; })).then(paintL).catch(function (e) { s.querySelector('#msL').textContent = e.message; });
    }

    // ── ✨ decorations on a slide ──
    var openDeco = {};
    function decoHtml(sl, i) {
      var ds = sl.deco || [], arrows = /^arrow|^swipe/;
      return '<details class="sdeco" data-i="' + i + '"' + (openDeco[i] ? ' open' : '') + ' style="margin-top:8px"><summary style="cursor:pointer;font-weight:700;font-size:14px">✨ Decorations <span class="muted" style="font-weight:400">— ' + (ds.length ? ds.length + ' on this slide' : 'arrows, stickers, emoji…') + '</span></summary>' +
        '<div class="row" style="gap:6px;margin-top:8px"><select data-dadd style="flex:1">' + Object.keys(DECO).map(function (k) { return '<option value="' + k + '">' + DECO[k] + '</option>'; }).join('') + '</select><button class="btn primary sm" data-dgo>＋ Add</button></div>' +
        ds.map(function (d, k) {
          var txt = d.t === 'badge' || d.t === 'bubble' || d.t === 'emoji' || d.t === 'swipe';
          return '<div class="dk"><div class="row" style="gap:6px;align-items:center"><b style="flex:1;font-size:13px">' + DECO[d.t] + '</b><input type="color" data-dc="' + k + '" value="' + (d.c || '#057A44') + '" title="Colour">' + (arrows.test(d.t) ? '<button class="btn ghost sm" data-dflip="' + k + '" title="Flip">⇋</button>' : '') + '<button class="btn ghost sm" data-dall="' + k + '" title="Put on every slide">📋 All slides</button><button class="btn ghost sm" data-ddel="' + k + '" title="Remove" style="color:#B42318">✕</button></div>' +
            (txt ? '<input data-dt="' + k + '" value="' + X.esc(d.txt || '') + '" placeholder="' + (d.t === 'emoji' ? 'Paste an emoji, e.g. 🔥' : 'Text, e.g. TIP or NEW') + '" maxlength="24" style="margin-top:4px">' : '') +
            '<div class="f2" style="margin-top:4px"><div><div class="lbl" style="margin:0">Size</div><input type="range" data-ds="' + k + '" min="20" max="400" value="' + Math.round((d.s || 1) * 100) + '"></div><div><div class="lbl" style="margin:0">Turn</div><input type="range" data-dr="' + k + '" min="-180" max="180" value="' + Math.round(d.r || 0) + '"></div></div></div>';
        }).join('') + (ds.length ? '<div class="muted" style="font-size:12.5px;margin-top:6px">✋ Drag them on the big preview to move them.</div>' : '') + '</details>';
    }
    function decoColour() { return isSpec(car) ? car.look.spec.accent : isPurple(car) ? pur(car).acc : isFtl(car) ? ftlOf(car).hl : isWalk(car) ? wkOf(car).hl : '#057A44'; }
    function bindDeco(el, i) {
      var d = el.querySelector('.sdeco'); if (!d) return; d.addEventListener('toggle', function () { openDeco[i] = d.open; });
      var sl = car.slides[i], re = function () { mark(); paintSlides(); setSel(i); paintThumbs(); }, live = function () { mark(); paint(); paintThumbs(); };
      el.querySelector('[data-dgo]').onclick = function () {
        var t = el.querySelector('[data-dadd]').value; sl.deco = sl.deco || []; if (sl.deco.length >= 12) return X.toast('Up to 12 decorations on a slide');
        var n = sl.deco.length, SPOT = { 'arrow-curly': [0.24, 0.8], 'arrow-straight': [0.5, 0.82], 'arrow-loop': [0.3, 0.8], 'arrow-down': [0.8, 0.2], badge: [0.22, 0.12], bubble: [0.7, 0.13], emoji: [0.83, 0.16], sparkle: [0.84, 0.8], star: [0.85, 0.13], heart: [0.15, 0.85], tick: [0.85, 0.85], cross: [0.85, 0.85], quote: [0.18, 0.14], tape: [0.5, 0.06], dots: [0.85, 0.12], blob: [0.85, 0.85], ring: [0.5, 0.5], brush: [0.5, 0.75], scribble: [0.5, 0.75] }, sp0 = SPOT[t] || [0.5, 0.5], dflt = { t: t, x: sp0[0] + (n > 3 ? ((n % 3) - 1) * 0.05 : 0), y: sp0[1], s: /^arrow/.test(t) ? 0.9 : t === 'emoji' ? 0.8 : t === 'blob' ? 2.2 : t === 'brush' ? 1.6 : 1, r: 0, c: t === 'tape' ? '#E8D9A8' : t === 'brush' ? '#E0A21B' : decoColour() };
        if (t === 'badge') dflt.txt = 'TIP'; if (t === 'bubble') dflt.txt = 'Did you know?'; if (t === 'emoji') dflt.txt = '🔥'; if (t === 'swipe') { dflt.txt = 'Swipe'; dflt.x = 0.72; dflt.y = 0.88; }
        sl.deco.push(dflt); openDeco[i] = true; re(); X.toast('✨ Added — drag it on the preview to move it');
      };
      Array.prototype.forEach.call(el.querySelectorAll('[data-dc]'), function (f) { f.oninput = function () { sl.deco[+f.dataset.dc].c = f.value; live(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-ds]'), function (f) { f.oninput = function () { sl.deco[+f.dataset.ds].s = Number(f.value) / 100; live(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-dr]'), function (f) { f.oninput = function () { sl.deco[+f.dataset.dr].r = Number(f.value); live(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-dt]'), function (f) { f.oninput = function () { sl.deco[+f.dataset.dt].txt = f.value; live(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-dflip]'), function (b) { b.onclick = function () { var o = sl.deco[+b.dataset.dflip]; o.flip = !o.flip; live(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-ddel]'), function (b) { b.onclick = function () { sl.deco.splice(+b.dataset.ddel, 1); re(); }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-dall]'), function (b) { b.onclick = function () { var o = sl.deco[+b.dataset.dall], n = 0; car.slides.forEach(function (s2, k) { if (k === i) return; s2.deco = (s2.deco || []).filter(function (x) { return !(x.t === o.t && Math.abs(x.x - o.x) < 0.02 && Math.abs(x.y - o.y) < 0.02); }); if (s2.deco.length < 12) { s2.deco.push(JSON.parse(JSON.stringify(o))); n++; } }); re(); X.toast('📋 Put on ' + n + ' other slide' + (n === 1 ? '' : 's')); }; });
    }
    // ✋ drag on the big preview: decorations first, then a cut-out person (corner dot resizes), then a photo (pans inside its frame)
    var hov = null;
    function personBox(k, dx) { var p = cutPic(car.slides[k]), im = p && picImg(p.img); if (!im) return null; var g = cutGeom(p, im); return { k: k, p: p, x: g.x + dx, y: g.y, w: g.w, h: g.h, dx: dx }; }
    function personsHere() { var out = [], own = personBox(sel, 0), pv = cutPic(car.slides[sel - 1]), nx = cutPic(car.slides[sel + 1]);
      if (nx && cutEdge(nx).l) out.push(personBox(sel + 1, W)); if (pv && cutEdge(pv).r) out.push(personBox(sel - 1, -W)); if (own) out.push(own); return out.filter(Boolean); }
    function overlay() {   // preview only: outline + resize dot on the person under the pointer
      if (!hov) return; var b = hov; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = 'rgba(17,17,17,.55)'; ctx.setLineDash([14, 10]); ctx.lineWidth = 3; ctx.strokeRect(b.x, b.y, b.w, b.h); ctx.setLineDash([]);
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#111111'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(Math.min(W - 26, b.x + b.w), Math.max(26, b.y), 22, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    function ftlDots() {   // the draggable bends on the slide being shown
      if (!isFtl(car) || ftlOf(car).dots === false) return [];
      var out = []; ftlPaths(car).forEach(function (pp) { for (var ix = 1; ix < pp.pts.length - 1; ix++) { var gx = pp.pts[ix][0] - sel * W; if (gx >= -2 && gx <= W + 2) out.push({ k: pp.k, ix: ix, x: clamp(gx, 0, W), y: pp.pts[ix][1], color: pp.color, edge: Math.abs(pp.pts[ix][0] / W - Math.round(pp.pts[ix][0] / W)) < 1e-6 }); } });
      return out;
    }
    function ftlEmojiHit(p) {   // an emoji to drag: this pick's emoji, or one of the cover's
      if (!isFtl(car)) return null; var sl = car.slides[sel], X0 = p.x * W, Y0 = p.y * H;
      if (ftlKind(sl) === 'ftlp') { var e = ftlEmojiAt(sl); if (Math.hypot(X0 - e.x, Y0 - e.y) < 85) return { slide: sel, cover: false }; }
      if (sl.kind === 'cover') { var ord = ftlOrder(car), picks = ftlPicks(car), m = picks.length, hitk = null; ord.forEach(function (k, pp) { var c = ftlCoverPos(car, k, pp, m); if (Math.hypot(X0 - c.x, Y0 - c.y) < 70) hitk = k; }); if (hitk != null) return { slide: picks[hitk], cover: true }; }
      return null;
    }
    var paint0 = paint; paint = function () { paint0(); overlay(); var ds = ftlDots(); cv.dataset.dots = ds.length; if (!ds.length) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ds.forEach(function (d) { ctx.beginPath(); ctx.arc(d.x, d.y, d.edge ? 12 : 15, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = d.color; ctx.stroke(); }); ctx.restore(); };
    (function () {
      var drag = null, at = function (e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
      var hit = function (p) { var ds = car.slides[sel].deco || []; for (var k = ds.length - 1; k >= 0; k--) { var d = ds[k], rad = 0.11 * (d.s || 1) + 0.03; if (Math.abs(p.x - d.x) < rad && Math.abs(p.y - d.y) * (H / W) < rad) return k; } return -1; };
      var hitPerson = function (p) { var X0 = p.x * W, Y0 = p.y * H, ps = personsHere();
        for (var k = ps.length - 1; k >= 0; k--) { var b = ps[k], hx = Math.min(W - 26, b.x + b.w), hy = Math.max(26, b.y);
          if (Math.hypot(X0 - hx, Y0 - hy) < 40) return { b: b, resize: true };
          if (X0 > b.x + b.w * 0.12 && X0 < b.x + b.w * 0.88 && Y0 > b.y && Y0 < b.y + b.h) return { b: b, resize: false }; }
        return null; };
      var aeHit = function (p) { var s2 = car.slides[sel], L = s2 && s2.kind === 'atend' && AEBOX ? AEBOX.get(s2) || [] : [], X0 = p.x * W, Y0 = p.y * H; for (var j = L.length - 1; j >= 0; j--) { var b = L[j]; if (X0 >= b.x && X0 <= b.x + b.w && Y0 >= b.y && Y0 <= b.y + b.h) return b; } return null; };
      var hitPhoto = function (p) { var pc = boxPic(car.slides[sel]); if (!pc || !picImg(pc.img)) return null; if (pc.mode === 'bg') return pc; var bx = picBox(pc), X0 = p.x * W, Y0 = p.y * H; return X0 > bx.x && X0 < bx.x + bx.w && Y0 > bx.y && Y0 < bx.y + bx.h ? pc : null; };
      var sync = function (k) { var el = ov.querySelector('.cslide[data-i="' + k + '"]'), pc = car.slides[k].pic; if (!el || !pc) return; ['size', 'fx', 'fy'].forEach(function (f) { var inp = el.querySelector('[data-p="' + f + '"]'), pv = el.querySelector('[data-ppv="' + f + '"]'); if (inp && pc[f] != null) { inp.value = Math.round(pc[f] * 100); if (pv) pv.textContent = inp.value + (f === 'size' ? '%' : ''); } }); };
      var PTS = {}, pinch = null, nwPic = function () { var s2 = car.slides[sel]; return isNews(car) && s2 && s2.pic && s2.pic.img; }, zoomTo = function (z) { var s2 = car.slides[sel]; z = clamp(z, 0.4, 3); if (Math.abs(z - 1) < 0.01) delete s2.nwz; else s2.nwz = Math.round(z * 100) / 100; nwSync(sel); paint(); };
      var zt = null; cv.addEventListener('wheel', function (e) { if (!nwPic()) return; e.preventDefault(); zoomTo((Number(car.slides[sel].nwz) || 1) * Math.exp(-e.deltaY * 0.0015)); clearTimeout(zt); zt = setTimeout(function () { mark(); paintThumbs(); }, 400); }, { passive: false });
      cv.addEventListener('pointerdown', function (e) { PTS[e.pointerId] = [e.clientX, e.clientY]; var ids = Object.keys(PTS); if (ids.length === 2 && nwPic()) { var a = PTS[ids[0]], b2 = PTS[ids[1]]; pinch = { d0: Math.hypot(a[0] - b2[0], a[1] - b2[1]) || 1, z0: Number(car.slides[sel].nwz) || 1 }; drag = null; } });
      cv.addEventListener('pointermove', function (e) { if (!PTS[e.pointerId]) return; PTS[e.pointerId] = [e.clientX, e.clientY]; var ids = Object.keys(PTS); if (pinch && ids.length === 2) { var a = PTS[ids[0]], b2 = PTS[ids[1]]; zoomTo(pinch.z0 * Math.hypot(a[0] - b2[0], a[1] - b2[1]) / pinch.d0); } });
      var unp = function (e) { delete PTS[e.pointerId]; if (pinch && Object.keys(PTS).length < 2) { pinch = null; mark(); paintThumbs(); } };
      cv.addEventListener('pointerup', unp); cv.addEventListener('pointercancel', unp);
      cv.addEventListener('pointerdown', function (e) {
        if (pinch) return;
        var p = at(e), k = hit(p), hp, ph;
        var fd = null, fe = null;
        if (k < 0) { ftlDots().forEach(function (d) { if (Math.hypot(d.x - p.x * W, d.y - p.y * H) < 34) fd = d; }); if (!fd) fe = ftlEmojiHit(p); }
        var aeh = k < 0 ? aeHit(p) : null;
        if (k >= 0) { var d = car.slides[sel].deco[k]; drag = { t: 'deco', k: k, dx: p.x - d.x, dy: p.y - d.y }; }
        else if (aeh) { var so = car.slides[sel].aeOff || {}; drag = { t: 'ae', key: aeh.k, x0: p.x * W, y0: p.y * H, o: (so[aeh.k] || [0, 0]).slice() }; }
        else if (fd) { drag = { t: 'fpt', line: fd.k, ix: fd.ix, edge: fd.edge, gx: fd.x + sel * W }; LASTK = fd.k; }
        else if (fe) { drag = { t: 'femo', slide: fe.slide, cover: fe.cover }; }
        else if (nwPic()) { var sN = car.slides[sel]; drag = { t: 'nw', x0: p.x * W, y0: p.y * H, ox: Number(sN.nwx) || 0, oy: Number(sN.nwy) || 0 }; }
        else if ((hp = hitPerson(p))) { var b = hp.b, pc = b.p, g = cutGeom(pc, picImg(pc.img)); if (pc.px == null || pc.py == null) { pc.px = (g.x + g.w / 2) / W; pc.py = (g.y + g.h) / H; pc.spill = false; }
          drag = { t: hp.resize ? 'size' : 'person', k: b.k, dx: b.dx, ox: p.x * W - (pc.px * W + b.dx), oy: p.y * H - pc.py * H, s0: pc.size, y0: p.y * H, feet: pc.py * H }; }
        else if ((ph = hitPhoto(p))) { var im = picImg(ph.img), bb = ph.mode === 'bg' ? { w: W, h: H } : picBox(ph), sc = Math.max(bb.w / im.naturalWidth, bb.h / im.naturalHeight) * clamp(Number(ph.z) || 1, 1, 2.5);
          drag = { t: 'photo', ph: ph, x0: p.x * W, y0: p.y * H, fx: ph.fx == null ? 0.5 : ph.fx, fy: ph.fy == null ? 0.5 : ph.fy, ex: Math.max(1, im.naturalWidth * sc - bb.w), ey: Math.max(1, im.naturalHeight * sc - bb.h) }; }
        if (!drag) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
      });
      cv.addEventListener('pointermove', function (e) {
        var p = at(e);
        if (!drag && hit(p) < 0 && aeHit(p)) { cv.style.cursor = 'move'; return; }
        if (!drag && hit(p) < 0 && (ftlDots().some(function (d) { return Math.hypot(d.x - p.x * W, d.y - p.y * H) < 34; }) || ftlEmojiHit(p))) { cv.style.cursor = 'grab'; return; }
        if (pinch) return;
        if (!drag && hit(p) < 0 && nwPic()) { cv.style.cursor = 'grab'; return; }
        if (!drag) { var hp = hit(p) >= 0 ? null : hitPerson(p), was = hov; hov = hp ? hp.b : null; cv.style.cursor = hit(p) >= 0 ? 'move' : hp ? (hp.resize ? 'nwse-resize' : 'grab') : hitPhoto(p) ? 'grab' : ''; if (was !== hov && (was || hov)) paint(); return; }
        if (drag.t === 'deco') { var d = car.slides[sel].deco[drag.k]; d.x = clamp(p.x - drag.dx, 0, 1); d.y = clamp(p.y - drag.dy, 0, 1); }
        else if (drag.t === 'ae') { var s3 = car.slides[sel]; s3.aeOff = Object.assign({}, s3.aeOff || {}); s3.aeOff[drag.key] = [Math.round(drag.o[0] + p.x * W - drag.x0), Math.round(drag.o[1] + p.y * H - drag.y0)]; cv.style.cursor = 'grabbing'; }
        else if (drag.t === 'fpt') { var F2 = car.look.ftl = Object.assign({}, FTL, car.look.ftl || {}); F2.adj = Object.assign({}, F2.adj || {}); var L2 = F2.adj[drag.line] = Object.assign({}, F2.adj[drag.line] || {});
          L2[drag.ix] = [drag.edge ? drag.gx : sel * W + clamp(p.x, -0.1, 1.1) * W, clamp(p.y, 0.01, 0.99) * H]; cv.style.cursor = 'grabbing'; }
        else if (drag.t === 'femo') { var es = car.slides[drag.slide]; if (drag.cover) { es.cvx = clamp(p.x, 0.08, 0.95); es.cvy = clamp(p.y, 0.05, 0.95); } else { es.ex = clamp(p.x, 0.08, 0.92); es.ey = clamp(p.y, 0.06, 0.94); } cv.style.cursor = 'grabbing'; }
        else if (drag.t === 'person') { var pc = car.slides[drag.k].pic; pc.px = clamp((p.x * W - drag.ox - drag.dx) / W, -0.45, 1.45); pc.py = clamp((p.y * H - drag.oy) / H, 0.3, 1.5); hov = personBox(sel, 0) && drag.k === sel ? personBox(sel, 0) : personBox(drag.k, drag.dx); cv.style.cursor = 'grabbing'; }
        else if (drag.t === 'size') { var pc2 = car.slides[drag.k].pic; pc2.size = clamp(drag.s0 * (drag.feet - p.y * H) / Math.max(40, drag.feet - drag.y0), 0.3, 1.3); hov = personBox(drag.k, drag.dx); }
        else if (drag.t === 'nw') { var sN2 = car.slides[sel]; sN2.nwx = clamp(drag.ox + (p.x * W - drag.x0) / W, -0.8, 0.8); sN2.nwy = clamp(drag.oy + (p.y * H - drag.y0) / H, -0.8, 0.8); nwSync(sel); cv.style.cursor = 'grabbing'; }
        else if (drag.t === 'photo') { drag.ph.fx = clamp(drag.fx - (p.x * W - drag.x0) / drag.ex, 0, 1); drag.ph.fy = clamp(drag.fy - (p.y * H - drag.y0) / drag.ey, 0, 1); cv.style.cursor = 'grabbing'; }
        paint();
      });
      var end = function () { if (!drag) return; var wasF = drag.t === 'fpt', wasAe = drag.t === 'ae'; var k = drag.k == null || drag.t === 'fpt' ? sel : drag.k; drag = null; mark(); if (car.slides[k] && car.slides[k].pic) sync(k); paintThumbs(); paint(); if (wasF && isFtl(car)) renderLook(); if (wasAe && !ov.querySelector('.cslide[data-i="' + sel + '"] [data-aeoff]')) { paintSlides(); setSel(sel); } };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      cv.addEventListener('pointerleave', function () { if (!drag && hov) { hov = null; paint(); } });
      cv.style.touchAction = 'none';
    })();
    var openPic = {};
    function picHtml(sl, i) {
      var p = sl.pic && sl.pic.img ? sl.pic : null, sum = p ? (p.mode === 'bg' ? 'full background' : 'photo box at the ' + p.mode) + ' · ' + Math.round((p.fade || 0) * 100) + '% see-through' : 'none';
      var sld = function (k, lbl, min, max, val, unit) { return '<div><label>' + lbl + ' <span class="muted" data-ppv="' + k + '">' + val + unit + '</span></label><input type="range" data-p="' + k + '" min="' + min + '" max="' + max + '" step="1" value="' + val + '"></div>'; };
      if (p && p.mode === 'cut') return cutHtml(sl, i, sld);
      return '<details class="spic" data-i="' + i + '"' + (openPic[i] ? ' open' : '') + ' style="margin-top:8px"><summary style="cursor:pointer;font-weight:700;font-size:14px">🖼️ Picture <span class="muted" style="font-weight:400">— ' + sum + '</span></summary>' +
        (p ? '<div class="row" style="gap:10px;margin-top:8px;align-items:flex-start"><img src="' + picSrc(p.img) + '" alt="" style="width:64px;height:80px;object-fit:cover;border-radius:8px;flex:none"><div style="flex:1;min-width:0">' +
          (p.copied ? '<div style="font-size:12.5px;background:#FFF6DB;border:1px solid #F1D48A;border-radius:8px;padding:5px 8px;margin-bottom:6px">📋 Copied from the style — replace before posting</div>' : '') + '<label>How it sits</label><select data-p="mode"><option value="bg"' + (p.mode === 'bg' ? ' selected' : '') + '>Full background (behind the text)</option><option value="top"' + (p.mode === 'top' ? ' selected' : '') + '>Photo box at the top</option><option value="bottom"' + (p.mode === 'bottom' ? ' selected' : '') + '>Photo box at the bottom</option></select></div></div>' +
          '<div class="f2" style="margin-top:6px">' + sld('fade', 'Transparency', 0, 90, Math.round((p.fade || 0) * 100), '%') + (p.mode === 'bg' ? '<div></div>' : sld('size', 'Photo box size', 20, 60, Math.round((p.size || 0.3) * 100), '%')) + '</div>' +
          '<div style="margin:2px 0 8px"><label>Colour behind the photo <span class="muted" style="font-weight:400">— shows through when it’s see-through</span></label><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px"><button class="chip" data-pund="" aria-pressed="' + !p.under + '">Design’s own</button>' + PCOL.map(function (c) { return '<button class="chip" data-pund="' + c[0] + '" aria-pressed="' + (String(p.under || '').toUpperCase() === c[0]) + '"><i class="lsw" style="background:' + c[0] + ';box-shadow:inset 0 0 0 1px #ccc"></i>' + c[1] + '</button>'; }).join('') + '<label class="sccol" style="margin:0"><input type="color" data-pundx value="' + (p.under || '#FFFFFF') + '"><span>Other colour</span></label></div></div>' +
          '<div class="f2">' + sld('z', 'Zoom', 100, 250, Math.round((p.z || 1) * 100), '%') + sld('fx', 'Left / right', 0, 100, Math.round((p.fx == null ? 0.5 : p.fx) * 100), '') + '</div>' +
          '<div class="f2">' + sld('fy', 'Up / down', 0, 100, Math.round((p.fy == null ? 0.5 : p.fy) * 100), '') + '<div></div></div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn ghost sm" data-pall="set">📋 These settings on all slides</button><button class="btn ghost sm" data-pall="pic">📋 This picture on all slides</button><button class="btn ghost sm" data-pdel style="color:#B42318">✕ Remove picture</button></div>' : '<div class="muted" style="font-size:12.5px;margin:6px 0">Add a photo behind the text (faded) or in a box at the top or bottom.</div>') +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="btn ghost sm" style="margin:0;cursor:pointer">📷 ' + (p ? 'Change photo' : 'Upload photo') + '<input type="file" accept="image/*" data-pup hidden></label>' +
        '<button class="btn ghost sm" data-pmk>✨ Make picture</button>' + (window.HQChars ? '<button class="btn ghost sm" data-pch>👥 Use a character</button>' : '') +
        (p ? '<button class="btn ghost sm" data-pcut>✂️ Cut out the person</button>' : '<label class="btn ghost sm" style="margin:0;cursor:pointer">🧍 Upload a person<input type="file" accept="image/*" data-pcup hidden></label>') + '</div>' +
        '<div class="row hidden" data-pmkrow style="gap:6px;margin-top:6px"><input data-pwant placeholder="Describe the picture, e.g. a Nigerian family unpacking boxes in a bright London flat" style="flex:1"><button class="btn primary sm" data-pgo>✨ Make it</button></div><div class="muted" data-pmsg style="font-size:12.5px;margin-top:4px"></div></details>';
    }
    // 📋 Match a style: crop the photo out of each screenshot and put it on the slides, ready to replace
    function cropRef(du, box, max) { return new Promise(function (ok, bad) { var im = new Image(); im.onload = function () {
      var W0 = im.width, H0 = im.height, b = (box || [0, 0, 1, 1]).slice(), mx = Math.max(b[0] + b[2], b[1] + b[3]);
      // the AI may give 0-1 fractions, percentages or pixels
      if (mx > 1.5 && mx <= 100.5 && Math.max(W0, H0) > 150) b = b.map(function (v) { return v / 100; });
      else if (mx > 1.5) b = [b[0] / W0, b[1] / H0, b[2] / W0, b[3] / H0];
      // some models send [x1, y1, x2, y2]
      if (b[0] + b[2] > 1.05 && b[2] > b[0]) b[2] = b[2] - b[0]; if (b[1] + b[3] > 1.05 && b[3] > b[1]) b[3] = b[3] - b[1];
      b = b.map(function (v) { return clamp(v, 0, 1); }); b[2] = Math.min(b[2], 1 - b[0]); b[3] = Math.min(b[3], 1 - b[1]);
      if (b[2] < 0.15 || b[3] < 0.08) b = [0, 0, 1, 1];
      var sx = b[0] * W0, sy = b[1] * H0, sw2 = Math.max(8, b[2] * W0), sh = Math.max(8, b[3] * H0), k = Math.min(1, max / Math.max(sw2, sh)), c = document.createElement('canvas');
      c.width = Math.round(sw2 * k); c.height = Math.round(sh * k); c.getContext('2d').drawImage(im, sx, sy, sw2, sh, 0, 0, c.width, c.height); ok({ url: c.toDataURL('image/jpeg', 0.88), ar: im.height / im.width, h: b[3] }); }; im.onerror = function () { bad(new Error('Couldn’t open the screenshot')); }; im.src = du; }); }
    async function copyPhotos(r, imgs) {
      var ph = (r.photos || []).filter(function (p) { return imgs[p.slide]; });
      if (!ph.length && r.bgPhoto) ph = [{ slide: 0, where: 'bg', box: null, fade: 0.35 }];   // a photo background but no box → use the whole screenshot
      if (!ph.length) return { n: 0, msg: 'No photo found in the screenshot, so only the colours, fonts and layout were copied.' };
      var each = imgs.length > 1 && ph.length === imgs.length, plan = each ? ph.slice(0, car.slides.length) : [ph[0]], n = 0, kept = 0;
      if (ph.some(function (p) { return p.where === 'bg'; }) && car.look.spec.bg.type === 'image' && !car.look.spec.bg.img) car.look.spec.bg.type = 'solid';
      for (var k = 0; k < plan.length; k++) {
        var p = plan[k], sl = car.slides[k]; if (sl.pic && sl.pic.img && !sl.pic.copied) { kept++; continue; }   // never replace a picture the user chose
        var c = await cropRef(imgs[p.slide], p.box, 1400), up = await X.api('img', { dataUrl: c.url });
        sl.pic = { img: up.id, mode: p.where, fade: p.fade || 0, size: p.where === 'bg' ? 0.3 : clamp(Math.round(c.h * c.ar / 1.25 * 100) / 100, 0.2, 0.6), z: 1, fx: 0.5, fy: 0.5, copied: true };
        openPic[k] = true; n++;
      }
      var where = n > 1 ? n + ' slides' : 'the cover';
      return { n: n, msg: n ? '📋 The style’s photo is now on ' + where + ' — open 🖼️ Picture on the slide to replace it before posting.' + (kept ? ' (' + kept + ' slide' + (kept > 1 ? 's' : '') + ' kept your own picture.)' : '')
        : '📋 Found a photo, but ' + (plan.length > 1 ? 'those slides already have' : 'your cover already has') + ' your own picture, so I kept yours. Remove it (🖼️ Picture → ✕ Remove) and match again to use the style’s photo.' };
    }
    // ── 🧍 cut-out person (background removed by fal.ai) ──
    function cutHtml(sl, i, sld) {
      var p = sl.pic, sd = p.side || 'right', seg = function (v, l) { return '<button data-pcside="' + v + '" aria-pressed="' + (sd === v) + '">' + l + '</button>'; };
      return '<details class="spic" data-i="' + i + '"' + (openPic[i] ? ' open' : '') + ' style="margin-top:8px"><summary style="cursor:pointer;font-weight:700;font-size:14px">🖼️ Picture <span class="muted" style="font-weight:400">— 🧍 cut-out person on the ' + (sd === 'center' ? 'centre' : sd) + (p.spill ? ' · spills over' : '') + '</span></summary>' +
        '<div class="row" style="gap:10px;margin-top:8px;align-items:flex-start"><img src="' + picSrc(p.img) + '" alt="" style="width:64px;height:80px;object-fit:contain;border-radius:8px;flex:none;background:repeating-conic-gradient(#EEE 0 25%,#FFF 0 50%) 0 0/14px 14px"><div style="flex:1;min-width:0">' +
          '<label>Stands on the</label><div class="scseg">' + seg('left', '⬅ Left') + seg('center', 'Centre') + seg('right', 'Right ➡') + '</div>' +
          '<label class="chk" style="margin-top:6px"><input type="checkbox" data-pcspill' + (p.spill ? ' checked' : '') + '> Spill into the ' + (sd === 'left' ? 'previous' : 'next') + ' slide (carries on when people swipe)</label>' +
          '<label class="chk"><input type="checkbox" data-pcflip' + (p.flip ? ' checked' : '') + '> ↔ Flip (face the other way)</label>' +
          '<div class="muted" style="font-size:12.5px;margin-top:4px">✋ Or drag the person on the big preview — the corner dot resizes. Drag them over the edge to carry on into the next slide.</div></div></div>' +
        '<div class="f2" style="margin-top:6px">' + sld('size', 'Size', 30, 130, Math.round((p.size || 0.85) * 100), '%') + sld('fade', 'Transparency', 0, 90, Math.round((p.fade || 0) * 100), '%') + '</div>' +
        '<div class="f2">' + sld('fx', 'Left / right', 0, 100, Math.round((p.fx == null ? 0.5 : p.fx) * 100), '') + sld('fy', 'Up / down', 0, 100, Math.round((p.fy == null ? 0.5 : p.fy) * 100), '') + '</div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="btn ghost sm" style="margin:0;cursor:pointer">🧍 Change person<input type="file" accept="image/*" data-pcup hidden></label>' +
          '<button class="btn ghost sm" data-pmk>✨ Make picture</button>' + (window.HQChars ? '<button class="btn ghost sm" data-pch>👥 Use a character</button>' : '') +
          (p.orig ? '<button class="btn ghost sm" data-porig>↩ Back to the full photo</button>' : '') + '<button class="btn ghost sm" data-pdel style="color:#B42318">✕ Remove picture</button></div>' +
        '<div class="row hidden" data-pmkrow style="gap:6px;margin-top:6px"><input data-pwant placeholder="Describe the person, e.g. a smiling Nigerian man in a purple suit, full body, plain background" style="flex:1"><button class="btn primary sm" data-pgo>✨ Make it</button></div><div class="muted" data-pmsg style="font-size:12.5px;margin-top:4px"></div></details>';
    }
    function alphaBox(id) { return new Promise(function (ok) { var im = new Image(); im.onload = function () {
      var k = Math.min(1, 400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      var g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height); var d = g.getImageData(0, 0, c.width, c.height).data, x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      ok(x1 < 0 ? [0, 0, 1, 1] : [x0 / c.width, y0 / c.height, (x1 - x0 + 1) / c.width, (y1 - y0 + 1) / c.height]); }; im.onerror = function () { ok([0, 0, 1, 1]); }; im.src = picSrc(id); }); }
    function idToData(id) { return fetch(picSrc(id)).then(function (r) { if (!r.ok) throw new Error('Couldn’t open that picture.'); return r.blob(); }).then(function (b) { return shrinkPic(b, 1400); }); }
    async function cutFrom(i, dataUrl, orig, msg) {
      msg('✂️ Removing the background… (about 10–30 seconds)');
      var r = await X.api('tc-cut', { dataUrl: dataUrl }), out = '';
      for (var t = 0; t < 45 && !out; t++) { await new Promise(function (ok) { setTimeout(ok, t ? 2500 : 1500); }); var c = await X.api('tc-cut-check', { job: r.job }); if (c.img) out = c.img; }
      if (!out) throw new Error('Removing the background took too long — please try again.');
      var bb = await alphaBox(out), sl = car.slides[i], old = cutPic(sl);
      sl.pic = Object.assign({ mode: 'cut', side: i % 2 ? 'left' : 'right', size: 0.85, fade: 0, fx: 0.5, fy: 0.5, flip: false, spill: false }, old ? { side: old.side, size: old.size, fx: old.fx, fy: old.fy, flip: old.flip, spill: old.spill, fade: old.fade } : {}, { img: out, bb: bb });
      if (orig) sl.pic.orig = orig; else if (old && old.orig) sl.pic.orig = old.orig;
      openPic[i] = true; mark(); paintSlides(); setSel(i); paintThumbs(); X.toast('🧍 Background removed');
    }
    function bindCut(el, i, msg) {
      var fail = function (e) { msg(''); X.toast((e && e.message) || 'Couldn’t remove the background.'); };
      var cu = el.querySelector('[data-pcup]'); if (cu) cu.onchange = function () { var f = this.files && this.files[0]; if (!f) return; msg('Getting the photo ready…'); shrinkPic(f, 1400).then(function (du) { return cutFrom(i, du, '', msg); }).catch(fail); };
      var cb = el.querySelector('[data-pcut]'); if (cb) cb.onclick = function () { var id = car.slides[i].pic.img; cb.disabled = true; idToData(id).then(function (du) { return cutFrom(i, du, id, msg); }).catch(function (e) { cb.disabled = false; fail(e); }); };
      var redraw = function () { mark(); paintSlides(); setSel(i); paintThumbs(); };
      var free = function () { var p = car.slides[i].pic; delete p.px; delete p.py; };
      Array.prototype.forEach.call(el.querySelectorAll('[data-pcside]'), function (b) { b.onclick = function () { free(); car.slides[i].pic.side = b.dataset.pcside; redraw(); }; });
      var sp = el.querySelector('[data-pcspill]'); if (sp) sp.onchange = function () { free(); car.slides[i].pic.spill = this.checked; redraw(); };
      Array.prototype.forEach.call(el.querySelectorAll('[data-p="fx"],[data-p="fy"]'), function (f) { if (cutPic(car.slides[i])) f.addEventListener('input', free); });
      var fl = el.querySelector('[data-pcflip]'); if (fl) fl.onchange = function () { car.slides[i].pic.flip = this.checked; redraw(); };
      var og = el.querySelector('[data-porig]'); if (og) og.onclick = function () { var o = car.slides[i].pic.orig; car.slides[i].pic = { img: o, mode: 'bg', fade: 0.7, size: 0.3, z: 1, fx: 0.5, fy: 0.5 }; redraw(); };
    }
    // a new picture: in cut-out mode it gets its background removed too
    function usePic(i, id, msg) { if (cutPic(car.slides[i])) return idToData(id).then(function (du) { return cutFrom(i, du, id, msg); }).catch(function (e) { msg(''); X.toast(e.message || 'Couldn’t remove the background.'); }); setPic(i, id); }
    // 💜 Bold Purple Pro look settings
    var NPOS = [['auto', 'With the words'], ['tl', '↖ Top left'], ['tc', '⬆ Top middle'], ['tr', '↗ Top right'], ['bl', '↙ Bottom left'], ['bc', '⬇ Bottom middle'], ['br', '↘ Bottom right']];
    // 🧵 Follow the line — look settings
    // 🚶 Walk-through — look settings, the walker library, AI / upload / copy prompts, MP4 slides
    var WKL = null, WKPLAY = false, WKT0 = 0;
    function wkList() { return X.api('wk-list').then(function (r) { WKL = r.items || []; return WKL; }).catch(function () { WKL = WKL || []; return WKL; }); }
    function wkUse(id) {
      var it = (WKL || []).filter(function (x) { return x.id === id; })[0]; if (!it) return;
      var m = $('#teLookMsg'); if (m) m.textContent = '🚶 Getting the walker ready… (a few seconds)';
      wkLoad(id, it).then(function () { if (m) m.textContent = '🚶 ' + it.name + ' is ready — press ▶️ Play the walk to see it move.'; paint(); paintThumbs(); }).catch(function (e) { if (m) m.textContent = '⚠️ ' + e.message; });
    }
    function walkPanel() {
      var F = wkOf(car), col = function (k, l) { return '<label class="sccol"><input type="color" data-wcol="' + k + '" value="' + F[k] + '"><span>' + l + '</span></label>'; };
      var sel = function (k, opts) { return '<select data-wsel="' + k + '" style="width:auto">' + Object.keys(opts).map(function (x) { return '<option value="' + x + '"' + (F[k] === x ? ' selected' : '') + '>' + opts[x][0] + '</option>'; }).join('') + '</select>'; };
      var rng = function (k, l, mn, mx, st, val, sh) { return '<div><div class="lbl">' + l + ' <span class="muted">' + sh + '</span></div><input type="range" data-wrng="' + k + '" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + val + '"></div>'; };
      var wl = WKL == null ? '<span class="muted">Loading your walkers…</span>' : WKL.length ? WKL.map(function (w) { return '<button class="btn ' + (F.walker === w.id ? 'primary' : 'ghost') + ' sm" data-wpick="' + w.id + '">🚶 ' + X.esc(w.name) + '</button>'; }).join('') : '<span class="muted" style="font-size:12.5px">No walkers yet — make one below.</span>';
      return '<details class="lsec" open style="margin-top:8px"><summary>🚶 Walker</summary><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + wl + '</div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn ghost sm" id="wkAi">✨ Make with AI</button><label class="btn ghost sm" style="margin:0;cursor:pointer">📤 Upload a clip<input type="file" accept="video/mp4,video/quicktime,video/webm" id="wkUp" hidden></label><button class="btn ghost sm" id="wkPr">📋 Copy prompts (make it outside HQ)</button>' + (F.walker ? '<button class="btn ghost sm" id="wkRen">✏️ Rename</button><button class="btn ghost sm" id="wkDel" style="color:#B42318">🗑️</button>' : '') + '</div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn ' + (WKPLAY ? 'primary' : 'ghost') + ' sm" id="wkPlay">' + (WKPLAY ? '⏸ Stop the walk' : '▶️ Play the walk') + '</button><label class="chk" style="margin:0"><input type="checkbox" data-wchk="flip"' + (F.flip ? ' checked' : '') + '> ↔ Walk right to left</label><label class="chk" style="margin:0"><input type="checkbox" id="wkStill"' + (F.still != null ? ' checked' : '') + '> Show the person on still pictures too</label></div>' +
          '<div class="f2" style="margin-top:6px">' + rng('size', 'Size', 20, 120, 1, Math.round(F.size * 100), Math.round(F.size * 100) + '%') + rng('feet', 'Up / down', 40, 130, 1, Math.round(F.feet * 100), '') + '</div>' +
          '<div class="f2">' + rng('speed', 'Time to cross a slide', 15, 120, 1, Math.round(F.speed * 10), F.speed + 's') + (F.still != null ? rng('still', 'Where it stands on still pictures', -20, 120, 1, Math.round(F.still * 100), '') : '<div></div>') + '</div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:6px">Each slide becomes a short video: the person walks in from one side and out of the other, so they seem to walk through your carousel as people swipe. A slide can skip the walker in its ⚙️ Slide options.</div></details>' +
        '<details class="lsec" open><summary>🏞️ Background</summary><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="btn ghost sm" style="margin:0;cursor:pointer">📷 ' + (F.bg ? 'Change' : 'Upload') + ' a wide photo<input type="file" accept="image/*" id="wkBg" hidden></label>' + (F.bg ? '<button class="btn ghost sm" id="wkBgX">✕ Remove photo</button>' : '') + '<button class="btn ghost sm" id="wkBgPr">📋 Copy a background prompt</button></div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:6px">One wide photo is spread across all the slides, so it joins up when people swipe. Wider is better (e.g. 4000×1000). Without a photo, a simple sky and ground is used:</div><div class="sccols" style="margin-top:4px">' + col('sky', 'Sky') + col('ground', 'Ground') + '</div></details>' +
        '<details class="lsec" open><summary>🎨 Words</summary><div class="sccols" style="margin-top:6px">' + col('alt', 'Headings') + col('hl', 'Highlighted words') + col('ink', 'Small writing') + '</div>' +
          '<div class="f2" style="margin-top:6px"><div><div class="lbl">Heading font</div>' + sel('hFont', WK_HEAD) + '</div><div><div class="lbl">Small writing font</div>' + sel('sFont', WK_SCRIPT) + '</div></div>' +
          '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:8px"><label class="chk"><input type="checkbox" data-wchk="shadow"' + (F.shadow ? ' checked' : '') + '> Soft shadow behind the words</label><label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show @auntietobi_uk</label></div>' +
          '<div class="f2" style="margin-top:6px"><div><div class="lbl">Heading size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div><div><div class="lbl">Small writing size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:6px">💡 For a screenshot (like your followers number): open 🖼️ Picture on that slide → “Photo box at the bottom”.</div></details>';
    }
    function bindWalk(q, qa) {
      var F = car.look.walk = Object.assign({}, WALK, car.look.walk || {}), re = function (full) { car.look.walk = F; lookChanged(full); };
      if (WKL == null) wkList().then(function () { renderLook(); if (F.walker) wkUse(F.walker); });
      qa('[data-wcol]').forEach(function (x) { x.oninput = function () { F[x.dataset.wcol] = x.value.toUpperCase(); re(); }; });
      qa('[data-wsel]').forEach(function (x) { x.onchange = function () { F[x.dataset.wsel] = x.value; re(); }; });
      qa('[data-wchk]').forEach(function (x) { x.onchange = function () { F[x.dataset.wchk] = x.checked; re(); }; });
      qa('[data-wrng]').forEach(function (x) { x.oninput = function () { var k = x.dataset.wrng; F[k] = k === 'speed' ? Number(x.value) / 10 : Number(x.value) / 100; var s = x.previousElementSibling && x.previousElementSibling.querySelector('.muted'); if (s) s.textContent = k === 'speed' ? F[k] + 's' : k === 'size' ? x.value + '%' : ''; re(); }; });
      q('#wkStill').onchange = function () { F.still = this.checked ? 0.55 : null; re(true); };
      qa('[data-wpick]').forEach(function (b) { b.onclick = function () { F.walker = b.dataset.wpick; re(true); wkUse(F.walker); }; });
      q('#wkPlay').onclick = function () { WKPLAY = !WKPLAY; WKT0 = performance.now(); renderLook(); if (WKPLAY) wkTick(); else paint(); };
      if (q('#wkRen')) q('#wkRen').onclick = function () { var it = (WKL || []).filter(function (x) { return x.id === F.walker; })[0], nm = prompt('Name this walker', it ? it.name : ''); if (nm) X.api('wk-rename', { id: F.walker, name: nm }).then(function (r) { WKL = r.items; renderLook(); }).catch(function (e) { X.toast(e.message); }); };
      if (q('#wkDel')) q('#wkDel').onclick = function () { if (!confirm('Delete this walker? Carousels using it will show no walker.')) return; X.api('wk-del', { id: F.walker }).then(function (r) { WKL = r.items; F.walker = ''; re(true); }).catch(function (e) { X.toast(e.message); }); };
      q('#wkBg').onchange = function () { var f = this.files && this.files[0]; if (!f) return; q('#teLookMsg').textContent = 'Adding the photo…'; shrinkPic(f, 4000).then(function (d) { if (d.length > 2100000) return shrinkPic(f, 2800); return d; }).then(function (d) { return X.api('img', { dataUrl: d }); }).then(function (r) { F.bg = r.id; re(true); paintThumbs(); }).catch(function (e) { X.toast(e.message || 'Couldn’t add that photo'); }); };
      if (q('#wkBgX')) q('#wkBgX').onclick = function () { F.bg = ''; re(true); paintThumbs(); };
      q('#wkBgPr').onclick = function () { copyText('A wide panoramic landscape photograph, extra-wide 4:1 format, a calm open path or road running left to right across the whole picture, soft natural light, gentle blue sky in the top half (room for text), warm earthy ground in the bottom third. Photorealistic, no people, no text, no logos, no watermark.', 'Background prompt copied — make it in ChatGPT, Gemini or Dzine, then 📷 Upload a wide photo'); };
      q('#wkPr').onclick = promptsSheet;
      q('#wkAi').onclick = aiSheet;
      q('#wkUp').onchange = function () { var f = this.files && this.files[0]; if (f) uploadClip(f); this.value = ''; };
    }
    function wkTick() {
      if (!WKPLAY || !isWalk(car) || !document.body.contains(cv)) { WKPLAY = false; return; }
      var F = wkOf(car), D = clamp(Number(F.speed) || 4, 1.5, 12) + 0.6, t = ((performance.now() - WKT0) / 1000) % D;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); draw(ctx, car, sel, t); requestAnimationFrame(wkTick);
    }
    function copyText(t, msg) { navigator.clipboard.writeText(t).then(function () { X.toast('📋 ' + msg); }, function () { prompt('Copy this:', t); }); }
    var WKDESC = 'a smiling Nigerian woman in her 30s wearing a green ankara dress and white trainers';
    function wkPrompts(desc) {
      desc = desc || WKDESC;
      return {
        pic: 'Full-body photo of ' + desc + ', seen exactly from the side (profile view), mid-step walking from left to right, arms relaxed and natural. Standing on a plain flat light-grey studio floor in front of a plain light-grey wall — nothing else in the picture. Whole body in frame from head to shoes with space above the head and below the feet. Soft even lighting, sharp focus, photorealistic. Tall 9:16 portrait format. No text, no logo, no watermark, no shadows on the wall.',
        vid: desc.charAt(0).toUpperCase() + desc.slice(1) + ' walks naturally from left to right at a relaxed, confident pace, seen from the side. The camera moves sideways with them (a smooth tracking shot) so they stay in the centre of the frame the whole time. Full body visible from head to shoes. Plain light-grey studio background that stays the same. Natural arm swing and steps, realistic feet touching the floor. 5 seconds, 9:16, no cuts, no zoom, no text.',
        neg: 'camera cuts, zoom, people in the background, text, watermark, extra limbs, distorted hands, floating, sliding feet, blurry, cropped feet, changing background'
      };
    }
    function promptsSheet() {
      var s = X.sheet('<h2>📋 Prompts for your walker</h2><p class="muted" style="margin:0 0 8px">Make the walking clip in Kling, Dzine, Runway or any AI video tool, then come back and press <b>📤 Upload a clip</b> — HQ removes the background.</p>' +
        '<label>Who is walking?</label><input id="wpD" value="' + X.esc(WKDESC) + '">' +
        '<div style="margin-top:10px"><b>1 · Start picture</b> <span class="muted">(ChatGPT, Gemini, Dzine…)</span><textarea id="wpP" rows="5" readonly></textarea><button class="btn ghost sm" data-wcp="wpP">📋 Copy</button></div>' +
        '<div style="margin-top:10px"><b>2 · Video</b> <span class="muted">(image-to-video from the start picture, 5 seconds, 9:16)</span><textarea id="wpV" rows="5" readonly></textarea><button class="btn ghost sm" data-wcp="wpV">📋 Copy</button></div>' +
        '<div style="margin-top:10px"><b>Negative prompt</b> <span class="muted">(if the tool has one)</span><textarea id="wpN" rows="2" readonly></textarea><button class="btn ghost sm" data-wcp="wpN">📋 Copy</button></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:8px">💡 Tips: a plain background cuts out best · keep the whole body in view · 4–6 seconds is plenty · download it as MP4 (720p is fine, under 4 MB).</div>' +
        '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="wpX">Close</button></div>');
      var fill = function () { var p = wkPrompts(s.querySelector('#wpD').value.trim()); s.querySelector('#wpP').value = p.pic; s.querySelector('#wpV').value = p.vid; s.querySelector('#wpN').value = p.neg; WKDESC = s.querySelector('#wpD').value.trim() || WKDESC; };
      fill(); s.querySelector('#wpD').oninput = fill; s.querySelector('#wpX').onclick = function () { s.remove(); };
      Array.prototype.forEach.call(s.querySelectorAll('[data-wcp]'), function (b) { b.onclick = function () { copyText(s.querySelector('#' + b.dataset.wcp).value, 'Copied'); }; });
    }
    // ✨ make the walker in HQ: start picture (GPT Image) → Kling clip → background removed
    function aiSheet() {
      var chars = [], img = '';
      var s = X.sheet('<h2>✨ Make a walker with AI</h2><label>Who is walking?</label><input id="waD" value="' + X.esc(WKDESC) + '">' +
        (window.HQChars ? '<div class="row" style="gap:6px;margin-top:6px;align-items:center"><button class="btn ghost sm" id="waCh">👥 Use a character</button><span class="muted" id="waChN" style="font-size:12.5px"></span></div>' : '') +
        '<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="waPic">1 · ✨ Make the start picture <span style="font-weight:400">(a few pence)</span></button><label class="btn ghost" style="margin:0;cursor:pointer">…or upload one<input type="file" accept="image/*" id="waUp" hidden></label></div>' +
        '<div id="waImg" style="margin-top:8px"></div><button class="btn primary hidden" id="waVid" style="margin-top:8px">2 · 🎬 Make it walk with Kling <span style="font-weight:400">(5 seconds · about £1.75)</span></button>' +
        '<div class="muted" id="waMsg" style="font-size:13px;margin-top:8px"></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="waX">Close</button></div>');
      var $s = function (q) { return s.querySelector(q); }, msg = function (t) { $s('#waMsg').innerHTML = t; };
      $s('#waX').onclick = function () { s.remove(); };
      var show = function (id) { img = id; $s('#waImg').innerHTML = '<img src="' + picSrc(id) + '" alt="" style="max-height:260px;border-radius:12px;border:1px solid #E5DFD0">'; $s('#waVid').classList.remove('hidden'); };
      if ($s('#waCh')) $s('#waCh').onclick = function () { window.HQChars.load().then(function () { window.HQChars.pick(chars, function (ids) { chars = (ids || []).slice(0, 1); $s('#waChN').innerHTML = chars.length ? window.HQChars.chips(chars) : ''; }); }).catch(function (e) { X.toast(e.message); }); };
      $s('#waPic').onclick = function () { var b = this; b.disabled = true; msg('✨ Making the start picture… (about 20 seconds)'); WKDESC = $s('#waD').value.trim() || WKDESC;
        X.api('rx-pic', { want: wkPrompts(WKDESC).pic, chars: chars, aspect: '9:16' }).then(function (r) { show(r.img); msg('Check the picture: whole body, side view, plain background. Happy? Press 2.'); }).catch(function (e) { msg('⚠️ ' + X.esc(e.message)); }).then(function () { b.disabled = false; }); };
      $s('#waUp').onchange = function () { var f = this.files && this.files[0]; if (!f) return; shrinkPic(f, 1400).then(function (d) { return X.api('img', { dataUrl: d }); }).then(function (r) { show(r.id); }).catch(function (e) { msg('⚠️ ' + X.esc(e.message)); }); };
      $s('#waVid').onclick = async function () {
        if (!img) return; if (!confirm('Make a 5-second walking clip with Kling? About £1.75 on your fal.ai account.')) return;
        var b = this; b.disabled = true; WKDESC = $s('#waD').value.trim() || WKDESC; var p = wkPrompts(WKDESC);
        try {
          msg('🎬 Asking Kling to make the walk… this usually takes 2–5 minutes. You can leave this open.');
          var j = (await X.api('vm-clip', { tier: 'budget', imgId: img, prompt: p.vid, negative: p.neg, seconds: 5, aspect: '9:16' })).job, url = '';
          for (var k = 0; k < 90 && !url; k++) { await new Promise(function (ok) { setTimeout(ok, 6000); }); var st = (await X.api('vm-status', { jobs: [j] })).results[0]; if (st.status === 'COMPLETED') url = st.url; else if (st.status === 'ERROR') throw new Error(st.error || 'Kling couldn’t make it'); else msg('🎬 Kling is working… ' + (k * 6) + 's'); }
          if (!url) throw new Error('Kling is taking too long — check 🎬 Video ads later, or try again.');
          await cutAndSave({ url: url, src: 'ai', name: WKDESC.slice(0, 40) }, msg);
          s.remove();
        } catch (e) { msg('⚠️ ' + X.esc(e.message)); b.disabled = false; }
      };
    }
    async function cutAndSave(o, msg) {
      msg('✂️ Removing the background… (about 1 minute)');
      var j = (await X.api('wk-cut', o.sid ? { sid: o.sid } : { url: o.url })).job, w = null;
      for (var k = 0; k < 60 && !w; k++) { await new Promise(function (ok) { setTimeout(ok, 5000); }); var r = await X.api('wk-check', { job: j, name: o.name, src: o.src, sid: o.sid || '' }); if (r.walker) w = r.walker; else msg('✂️ Removing the background… ' + (k * 5) + 's'); }
      if (!w) throw new Error('Removing the background is taking too long — please try again.');
      await wkList(); car.look.walk = Object.assign({}, WALK, car.look.walk || {}, { walker: w.id }); mark(); renderLook(); wkUse(w.id); X.toast('🚶 Walker ready: ' + w.name);
    }
    // 📤 an uploaded clip: shrink it if needed, send it in pieces, then remove the background
    async function uploadClip(f) {
      var m = $('#teLookMsg'), msg = function (t) { if (m) m.innerHTML = t; };
      try {
        var blob = f.size <= 4.2e6 ? f : await shrinkClip(f, msg);
        if (blob.size > 4.4e6) throw new Error('That clip is still too big — trim it to about 5 seconds, or export it at 720p.');
        msg('📤 Uploading the clip…');
        var b64 = await new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok(String(fr.result).split(',')[1]); }; fr.readAsDataURL(blob); });
        var n = Math.ceil(b64.length / 2000000), st = await X.api('wk-src-start', { mime: /webm/.test(blob.type) ? 'video/webm' : /quicktime/.test(blob.type) ? 'video/quicktime' : 'video/mp4', parts: n });
        for (var i = 0; i < n; i++) await X.api('wk-src-part', { sid: st.sid, idx: i, b64: b64.slice(i * 2000000, (i + 1) * 2000000) });
        await cutAndSave({ sid: st.sid, src: 'upload', name: (f.name || 'My walker').replace(/\.[a-z0-9]+$/i, '').slice(0, 40) }, msg);
      } catch (e) { msg('⚠️ ' + X.esc(e.message)); }
    }
    // big phone clips → 720p, up to 6 seconds, made again in the browser
    async function shrinkClip(f, msg) {
      msg('🎞️ Making the clip smaller…');
      if (!window.Mp4Muxer) await new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = '/vendor/mp4-muxer-5.2.2.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
      if (typeof VideoEncoder !== 'function') throw new Error('That clip is over 4 MB and this browser can’t shrink it — export it at 720p, about 5 seconds.');
      var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(f);
      await new Promise(function (ok, bad) { v.onloadeddata = ok; v.onerror = function () { bad(new Error('Couldn’t open that video')); }; });
      var hh = Math.min(1280, v.videoHeight), ww = Math.round(v.videoWidth * hh / v.videoHeight / 2) * 2, FP = 24, dur = Math.min(6, v.duration), n = Math.round(dur * FP);
      var c = document.createElement('canvas'); c.width = ww; c.height = hh; var cx = c.getContext('2d');
      var mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: ww, height: hh, frameRate: FP }, fastStart: 'in-memory' });
      var enc = new VideoEncoder({ output: function (ch, meta) { mux.addVideoChunk(ch, meta); }, error: function () {} });
      enc.configure({ codec: 'avc1.4d0028', width: ww, height: hh, bitrate: 3e6, framerate: FP, avc: { format: 'avc' } });
      for (var k = 0; k < n; k++) {
        await new Promise(function (ok) { var d = false, g = function () { if (!d) { d = true; ok(); } }; v.onseeked = g; v.currentTime = k / FP; setTimeout(g, 1200); });
        cx.drawImage(v, 0, 0, ww, hh); var vf = new VideoFrame(c, { timestamp: Math.round(k * 1e6 / FP), duration: Math.round(1e6 / FP) }); enc.encode(vf, { keyFrame: k % 48 === 0 }); vf.close();
        if (k % 12 === 0) msg('🎞️ Making the clip smaller… ' + Math.round(k / n * 100) + '%');
      }
      await enc.flush(); enc.close(); mux.finalize(); URL.revokeObjectURL(v.src);
      return new Blob([mux.target.buffer], { type: 'video/mp4' });
    }
    function toFaq() { car.look = { kind: 'faq', id: 'faq', name: 'FAQ', faq: Object.assign({}, FAQ, (car.look && car.look.faq) || {}) }; car.swipeMode = 'off'; car.swipe = false; car.numbers = false; car.slides.forEach(function (x) { if (x.kind !== 'cover' && x.kind !== 'end' && x.kind !== 'atend') { x.kind = 'tip'; x.align = 'left'; } }); }
    function faqPanel() {
      var F = fqOf(car), col = function (k, lbl) { return '<label style="display:inline-flex;align-items:center;gap:6px;margin:6px 14px 0 0"><input type="color" data-fqc="' + k + '" value="' + F[k] + '" style="width:44px;height:34px;padding:0"><span>' + lbl + '</span></label>'; };
      var txt = function (k, lbl, ph) { return '<div><div class="lbl">' + lbl + '</div><input data-fqt="' + k + '" value="' + X.esc(F[k] || '') + '" maxlength="30" placeholder="' + (ph || '') + '"></div>'; };
      var chk = function (k, lbl) { return '<label class="chk" style="margin:0"><input type="checkbox" data-fqb="' + k + '"' + (F[k] ? ' checked' : '') + '> ' + lbl + '</label>'; };
      var cv = F.cv || 'navy', CC = fqCol(F, cv);
      return '<div class="lsec" style="margin-top:10px"><b style="font-size:14px">❓ FAQ</b><div class="muted" style="font-size:12.5px;margin:2px 0 4px">The first slide is the cover; every other slide is one question and its answer.</div>' +
        '<div class="lbl" style="margin-top:6px">Cover design</div><div class="chipbar" style="margin-top:4px">' + FQ_CV.map(function (o) { return '<button class="chip" data-fqcv="' + o[0] + '" aria-pressed="' + (cv === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        (cv !== 'navy' ? '<div class="lbl" style="margin-top:8px">Cover colours</div>' + FQ_COLN.map(function (o) { return '<label style="display:inline-flex;align-items:center;gap:6px;margin:6px 14px 0 0"><input type="color" data-fqcc="' + o[0] + '" value="' + CC[o[0]] + '" style="width:44px;height:34px;padding:0"><span>' + o[1] + '</span></label>'; }).join('') + '<button class="btn link" data-fqccr>↺ This design’s colours</button>' : '') +
        (cv === 'navy' ? '<div class="lbl" style="margin-top:6px">Cover</div>' + col('cover', 'Background') + col('gold', 'Ring, marks & AUNTIE TOBI') + col('headInk', 'FAQ headline text') + col('sub', 'Line under FAQ') : '') +
        '<div class="lbl" style="margin-top:8px">Question slides</div>' + col('bg', 'Background') + col('titleInk', '“FAQs” title text') + col('qBub', 'Question bubble') + col('qInk', 'Question text') + col('aBub', 'Answer bubble') + col('aInk', 'Answer text') + col('tag', 'Tags') + col('tagInk', 'Tag text') +
        '<div class="lbl" style="margin-top:8px">Both</div>' + col('footInk', 'Swipe text & @auntietobi_uk') +
        '<div class="f2" style="margin-top:8px">' + txt('title', 'Top-right title', 'FAQs') + txt('swipe', 'Cover swipe text', 'Swipe left') + '</div><div class="f2">' + txt('qTag', 'Question tag', 'QUESTION') + txt('aTag', 'Answer tag', 'ANSWER') + '</div>' +
        '<div class="row" style="gap:12px;flex-wrap:wrap;margin-top:8px">' + chk('marks', 'Question marks on the cover') + chk('bw', 'Black & white photo') + chk('logo', 'Auntie Tobi picture') + '</div>' +
        '<button class="btn link" data-fqreset>↺ Original colours</button>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Headline / question size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div>' +
        '<div><div class="lbl">Answer size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div>' +
        '<div style="margin-top:6px"><label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show @auntietobi_uk</label></div></div>';
    }
    function toShare() { car.look = { kind: 'share', id: 'share', name: 'Nigerians share', share: Object.assign({}, SHARE, (car.look && car.look.share) || {}) }; car.swipeMode = 'off'; car.swipe = false; car.numbers = false; car.slides.forEach(function (x) { if (x.kind !== 'cover' && x.kind !== 'end' && x.kind !== 'atend') { x.kind = 'tip'; x.align = 'center'; } }); }
    function toNews() { car.look = { kind: 'news', id: 'news', name: 'News', news: Object.assign({}, NEWS, (car.look && car.look.news) || {}) }; car.swipeMode = 'off'; car.swipe = false; car.numbers = false; }
    var twKeep = isTweet(car) ? twOf(car) : null;   // keep the post's name, handle and picture if you try another look and come back
    function toTweet() { car.look = { kind: 'tweet', id: 'tweet', name: 'Tweet', tweet: Object.assign({}, TWEET, twKeep || {}, (car.look && car.look.tweet) || {}) }; car.swipeMode = 'off'; car.swipe = false; car.numbers = false;
      car.slides.forEach(function (x) { if (x.kind !== 'atend') x.align = 'left'; }); }
    function twCount() { return car.slides.filter(function (x) { return x.kind !== 'atend' && String(x.body || x.heading || '').trim(); }).length; }
    function twResplit(n) {   // gather the whole post back up and share it out over n slides (photos stay in order)
      var keep = car.slides.filter(function (x) { return x.kind !== 'atend'; }), ends = car.slides.filter(function (x) { return x.kind === 'atend'; });
      var all = keep.map(function (x) { return [x.heading, x.body].filter(function (t) { return String(t || '').trim(); }).join('\n\n'); }).filter(Boolean).join('\n\n');
      var pics = keep.map(function (x) { return x.pic; }).filter(function (p) { return p && p.img; });
      var parts = n ? twSplitN(all, n) : twChunks(all), slides = [];
      for (var k = 0; k < Math.max(parts.length, pics.length); k++) { var sl = { kind: k ? 'tip' : 'cover', heading: '', body: parts[k] || '', align: 'left' }; if (pics[k]) sl.pic = pics[k]; slides.push(sl); }
      car.slides = slides.concat(ends); mark(); paintSlides(); setSel(0); renderLook(); paint(); paintThumbs();
      X.toast(n ? '📄 The post is now on ' + parts.length + ' slide' + (parts.length > 1 ? 's' : '') + (pics.length > parts.length ? ' (+ ' + (pics.length - parts.length) + ' photo slide' + (pics.length - parts.length > 1 ? 's' : '') + ')' : '') : '📄 Split automatically');
    }
    function tweetPanel() {
      var F = twOf(car); twKeep = F;
      var th = [['light', '☀️ White'], ['dim', '🌙 Dim'], ['black', '⚫ Black'], ['green', '💚 Auntie Tobi green']];
      return '<div class="lsec" style="margin-top:10px"><b style="font-size:14px">🐦 Tweet</b><div class="muted" style="font-size:12.5px;margin:2px 0 6px">Drawn like the post on X. Keep the person’s name and @handle on it — it’s their post.' + (F.url ? ' <a href="' + esc(F.url) + '" target="_blank" rel="noopener">Open the post ↗</a>' : '') + '</div>' +
        '<div class="lbl">Background</div><div class="chipbar">' + th.map(function (t) { return '<button class="chip" data-twth="' + t[0] + '" aria-pressed="' + (F.theme === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        '<div class="f2" style="margin-top:6px"><div><label>Name</label><input data-twk="name" value="' + esc(F.name) + '" maxlength="80"></div><div><label>@handle</label><input data-twk="handle" value="' + esc(F.handle) + '" maxlength="40"></div></div>' +
        '<div class="row" style="gap:12px;align-items:center;flex-wrap:wrap;margin-top:8px">' +
          '<label class="chk" style="margin:0"><input type="checkbox" data-twb="showAv"' + (F.showAv !== false ? ' checked' : '') + '> Profile picture</label>' +
          '<label class="btn ghost sm" style="margin:0;cursor:pointer">📷 ' + (F.avatar ? 'Change' : 'Add') + ' picture<input type="file" accept="image/png,image/webp,image/jpeg" data-twav hidden></label>' +
          '<label class="chk" style="margin:0"><input type="checkbox" data-twb="verified"' + (F.verified ? ' checked' : '') + '> Blue tick</label>' +
          '<label class="chk" style="margin:0"><input type="checkbox" data-twb="showDate"' + (F.showDate !== false ? ' checked' : '') + '> Date</label>' +
          '<label class="chk" style="margin:0"><input type="checkbox" data-twb="via"' + (F.via !== false ? ' checked' : '') + '> “via X”</label></div>' +
        '<div class="lbl" style="margin-top:8px">📄 How many slides for the post</div><div class="chipbar">' + [1, 2, 3, 4, 5, 6, 8].map(function (k) { return '<button class="chip" data-twn="' + k + '" aria-pressed="' + (twCount() === k) + '">' + k + '</button>'; }).join('') + '<button class="chip" data-twn="0">↺ Auto</button></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:2px">Fewer slides = smaller writing. The words are shared out between sentences — fine-tune any slide’s words below.</div>' +
        '<div class="lbl" style="margin-top:8px">**Star** word colour</div><div class="chipbar">' + [['#1D9BF0', 'X blue'], ['#057A44', 'Green'], ['#F4212E', 'Red'], ['#FFB81C', 'Gold']].map(function (c) { return '<button class="chip" data-twhl="' + c[0] + '" aria-pressed="' + (F.hl.toUpperCase() === c[0]) + '"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:' + c[0] + ';vertical-align:-1px;margin-right:4px"></span>' + c[1] + '</button>'; }).join('') + '</div>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Bold line size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div>' +
        '<div><div class="lbl">Post text size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div>' +
        '<div style="margin-top:6px"><label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show @auntietobi_uk</label></div></div>';
    }
    function newsPanel() {
      var F = nwOf(car), chips = [['#FFE01B', 'Yellow'], ['#2BD27A', 'Green'], ['#F2B632', 'Gold'], ['#FF5A5F', 'Red']];
      return '<div class="lsec" style="margin-top:10px"><b style="font-size:14px">📰 News</b><div class="muted" style="font-size:12.5px;margin:2px 0 6px">Add each story’s photo in that slide’s 🖼️ Picture. Put **stars** around the words you want highlighted.</div>' +
        '<div class="lbl">Highlight colour</div><div class="chipbar">' + chips.map(function (c) { return '<button class="chip" data-nwhl="' + c[0] + '" aria-pressed="' + (F.hl.toUpperCase() === c[0]) + '"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:' + c[0] + ';vertical-align:-1px;margin-right:4px"></span>' + c[1] + '</button>'; }).join('') +
        '<input type="color" data-nwc="hl" value="' + F.hl + '" style="width:40px;height:32px;padding:0;vertical-align:middle"></div>' +
        '<div class="lbl" style="margin-top:8px">How dark the fade is <span class="muted" data-nwfv>' + Math.round(F.fade * 100) + '%</span></div><input type="range" data-nwfade min="30" max="100" step="5" value="' + Math.round(F.fade * 100) + '">' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Headline size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div>' +
        '<div><div class="lbl">Body text size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div>' +
        '<div style="margin-top:6px"><label class="chk"><input type="checkbox" data-nwbadge' + (F.badge !== false ? ' checked' : '') + '> Auntie Tobi badge in the corner</label> <label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show @auntietobi_uk</label></div></div>';
    }
    function sharePanel() {
      var F = shOf(car), col = function (k, lbl) { return '<label style="display:inline-flex;align-items:center;gap:6px;margin:6px 14px 0 0"><input type="color" data-shc="' + k + '" value="' + F[k] + '" style="width:44px;height:34px;padding:0"><span>' + lbl + '</span></label>'; };
      return '<div class="lsec" style="margin-top:10px"><b style="font-size:14px">🇳🇬 Nigerians share</b><div class="muted" style="font-size:12.5px;margin:2px 0 4px">Cover: add the photo in the cover slide’s 🖼️ Picture. Each share slide has a Title, what they said, and their Name.</div>' +
        col('frame', 'Frame & lines') + col('gold', 'Name underline') + col('ink', 'Text') + '<button class="btn link" data-shreset>↺ Original colours</button>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Heading size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div>' +
        '<div><div class="lbl">Body text size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div>' +
        '<div style="margin-top:6px"><label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show @auntietobi_uk</label></div></div>';
    }
    function toPhoto() { car.look = { kind: 'photo', id: 'photo', name: 'Photo + text boxes', photo: Object.assign({}, PHOTO, (car.look && car.look.photo) || {}) }; car.swipeMode = 'off'; car.swipe = false; car.slides.forEach(function (x) { if (x.kind === 'tip') x.align = 'center'; }); }
    function photoPanel() {
      var F = phOf(car), cols = function (k, l) {
        return '<div style="margin-top:8px"><div class="lbl">' + l + '</div><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px">' +
          PCOL.map(function (c) { return '<button class="chip" data-pcol="' + k + '" data-v="' + c[0] + '" aria-pressed="' + (String(F[k]).toUpperCase() === c[0]) + '"><i class="lsw" style="background:' + c[0] + ';box-shadow:inset 0 0 0 1px #ccc"></i>' + c[1] + '</button>'; }).join('') +
          '<label class="sccol" style="margin:0"><input type="color" data-pcolx="' + k + '" value="' + F[k] + '"><span>Other colour</span></label></div></div>';
      };
      var rng = function (k, l, mn, mx, val) { return '<div><div class="lbl">' + l + '</div><input type="range" data-prng="' + k + '" min="' + mn + '" max="' + mx + '" step="1" value="' + val + '"></div>'; };
      return '<details class="lsec" open style="margin-top:8px"><summary>📸 Photo</summary><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="btn ghost sm" style="margin:0;cursor:pointer">📷 ' + (F.bg ? 'Change' : 'Upload') + ' the photo<input type="file" accept="image/*" id="phUp" hidden></label>' + (F.bg ? '<button class="btn ghost sm" id="phX">✕ Remove photo</button>' : '') + '</div>' +
          (F.bg ? '<div class="f2" style="margin-top:6px">' + rng('z', 'Zoom', 100, 250, Math.round(F.z * 100)) + rng('fy', 'Move up / down', 0, 100, Math.round(F.fy * 100)) + '</div><div class="f2">' + rng('fx', 'Move left / right', 0, 100, Math.round(F.fx * 100)) + '<div></div></div>' : '') +
          (F.bg ? '<div style="margin-top:8px"><div class="lbl">🌫️ Photo see-through <span class="muted" id="phFdV">' + Math.round((F.fade || 0) * 100) + '%</span></div><input type="range" id="phFd" min="0" max="90" step="1" value="' + Math.round((F.fade || 0) * 100) + '">' +
            '<div class="lbl" style="margin-top:6px">Colour behind the photo</div><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px">' + PCOL.map(function (c) { return '<button class="chip" data-pfc="' + c[0] + '" aria-pressed="' + (String(F.fadeCol).toUpperCase() === c[0]) + '"><i class="lsw" style="background:' + c[0] + ';box-shadow:inset 0 0 0 1px #ccc"></i>' + c[1] + '</button>'; }).join('') +
            '<label class="sccol" style="margin:0"><input type="color" id="phFcX" value="' + F.fadeCol + '"><span>Other colour</span></label></div></div>' : '') +
          '<div class="muted" style="font-size:12.5px;margin-top:6px">The same photo goes on every slide. For a different photo on one slide, open 🖼️ Picture on that slide.</div>' +
          '<div style="margin-top:10px"><div class="lbl">✨ Photo prompts — the same person, a scene that fits each slide</div><textarea id="phWho" rows="2" style="margin-top:4px" placeholder="Describe the person">' + X.esc(F.who) + '</textarea>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="btn primary sm" id="phPr">📋 Copy all photo prompts (' + car.slides.length + ')</button></div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:4px">One prompt per slide, written from that slide’s message — paste into ChatGPT, Gemini or Dzine. Each slide also has its own 📋 Copy prompt.</div></div></details>' +
        '<details class="lsec" open><summary>🎨 Boxes</summary>' + cols('box', 'Text boxes (cover title and every point)') + cols('sub', 'Cover subtitle box') +
          '<div class="muted" style="font-size:12.5px;margin-top:6px">The writing turns black or white by itself so it’s always easy to read. Each slide can have its own colours in ⚙️ Slide options.</div>' +
          '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:8px"><label class="chk"><input type="checkbox" data-pchk="bang"' + (F.bang ? ' checked' : '') + '> ‼️ after the cover title</label><label class="chk"><input type="checkbox" id="teN"' + (car.numbers !== false ? ' checked' : '') + '> Number the points (1. 2. 3.)</label><label class="chk"><input type="checkbox" id="teH"' + (car.handle === true ? ' checked' : '') + '> Show @auntietobi_uk</label></div>' +
          '<div class="f2" style="margin-top:6px">' + rng('ypos', 'Words up / down', 40, 97, Math.round(F.ypos * 100)) + '<div><div class="lbl">Gap between heading and message</div><div class="chipbar" style="margin-top:4px">' + PGAP.map(function (g) { return '<button class="chip" data-pgap="' + g[0] + '" aria-pressed="' + (String(+F.gap || 0) === g[0]) + '">' + g[1] + '</button>'; }).join('') + '</div></div></div>' +
          '<div class="f2"><div><div class="lbl">Heading size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div><div><div class="lbl">Body text size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div></details>';
    }
    function bindPhoto(q, qa) {
      var F = car.look.photo = Object.assign({}, PHOTO, car.look.photo || {}), re = function (full) { car.look.photo = F; lookChanged(full); };
      qa('[data-pcol]').forEach(function (b) { b.onclick = function () { F[b.dataset.pcol] = b.dataset.v; re(true); }; });
      qa('[data-pcolx]').forEach(function (x) { x.oninput = function () { F[x.dataset.pcolx] = x.value.toUpperCase(); re(); }; x.onchange = function () { re(true); }; });
      qa('[data-pchk]').forEach(function (x) { x.onchange = function () { F[x.dataset.pchk] = x.checked; re(); }; });
      qa('[data-prng]').forEach(function (x) { x.oninput = function () { F[x.dataset.prng] = Number(x.value) / 100; re(); }; });
      qa('[data-pgap]').forEach(function (b) { b.onclick = function () { F.gap = +b.dataset.pgap; re(true); }; });
      if (q('#phFd')) q('#phFd').oninput = function () { F.fade = Number(this.value) / 100; q('#phFdV').textContent = this.value + '%'; re(); };
      qa('[data-pfc]').forEach(function (b) { b.onclick = function () { F.fadeCol = b.dataset.pfc; re(true); }; });
      if (q('#phFcX')) { q('#phFcX').oninput = function () { F.fadeCol = this.value.toUpperCase(); re(); }; q('#phFcX').onchange = function () { re(true); }; }
      q('#phWho').oninput = function () { F.who = this.value.trim() || PHOTO.who; car.look.photo = F; mark(); };
      q('#phPr').onclick = function () { copyText(phPrompts(car), 'Copied ' + car.slides.length + ' photo prompts'); };
      q('#phUp').onchange = function () { var f = this.files && this.files[0]; if (!f) return; q('#teLookMsg').textContent = 'Adding the photo…'; shrinkPic(f, 2000).then(function (d) { return X.api('img', { dataUrl: d }); }).then(function (r) { F.bg = r.id; F.z = 1; F.fx = 0.5; F.fy = 0.25; picImg(r.id); re(true); paintThumbs(); setTimeout(function () { paint(); paintThumbs(); }, 600); }).catch(function (e) { X.toast(e.message || 'Couldn’t add the photo'); q('#teLookMsg').textContent = ''; }); };
      if (q('#phX')) q('#phX').onclick = function () { F.bg = ''; re(true); paintThumbs(); };
    }
    function toSpot() {
      var had = car.slides.some(function (x) { return x.st; }), busy = car.slides.filter(function (x) { return (x.heading || '').trim() || (x.body || '').trim(); }).length > 1;
      car.look = { kind: 'spot', id: 'spot', name: 'Business Spotlight', spot: Object.assign({ design: 1, inner: 'match' }, (car.look && car.look.spot) || {}) }; car.swipeMode = 'off'; car.swipe = false;
      if (!had && (!busy || confirm('Start the Business Spotlight slides? Your slides here will be replaced by a Spotlight (cover + What they offer, Their work, Where to find them, Book them).'))) car.slides = window.HQSpotCar.starter({});
      else if (!had) car.slides.forEach(function (x, n) { x.st = n === 0 ? 'cover' : 'A'; });
    }
    function toWalk() { car.look = { kind: 'walk', id: 'walk', name: 'Walk-through', walk: Object.assign({}, WALK, (car.look && car.look.walk) || {}) }; car.swipeMode = car.swipeMode || 'off'; }
    var LASTK = null;   // the line moved last (for ↺ Reset this line)
    function ftlPanel() {
      var F = ftlOf(car), col = function (k, l) { return '<label class="sccol"><input type="color" data-fcol="' + k + '" value="' + F[k] + '"><span>' + l + '</span></label>'; };
      var sel = function (k, opts) { return '<select data-fsel="' + k + '" style="width:auto">' + Object.keys(opts).map(function (x) { return '<option value="' + x + '"' + (F[k] === x ? ' selected' : '') + '>' + opts[x][0] + '</option>'; }).join('') + '</select>'; };
      var n = ftlPicks(car).length;
      return '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:10px"><label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show @auntietobi_uk</label>' +
        '<label class="chk"><input type="checkbox" data-fchk="oneMore"' + (F.oneMore ? ' checked' : '') + '> Line on the slide before the last</label></div>' +
        '<details class="lsec" open style="margin-top:8px"><summary>🧵 Lines</summary>' +
          '<div class="f2" style="margin-top:6px"><div><div class="lbl">Thickness <span class="muted">' + Math.round(F.thick) + '</span></div><input type="range" data-frng="thick" min="4" max="30" step="1" value="' + F.thick + '"></div>' +
          '<div><div class="lbl">Wiggle <span class="muted">' + Math.round(F.wig * 100) + '%</span></div><input type="range" data-frng="wig" min="0" max="250" step="10" value="' + Math.round(F.wig * 100) + '"></div></div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><label class="chk" style="margin:0"><input type="checkbox" data-fchk="dots"' + (F.dots !== false ? ' checked' : '') + '> ✋ Show line dots on the preview (drag them to reshape)</label></div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn ghost sm" id="ftRL"' + (LASTK == null || !(F.adj && F.adj[LASTK]) ? ' disabled' : '') + '>↺ Reset this line</button><button class="btn ghost sm" id="ftRA">↺ Reset all lines</button><button class="btn ghost sm" id="ftShuf">🔀 Shuffle which line leads where</button><button class="btn ghost sm" id="ftTang">↻ New tangle</button><button class="btn ghost sm" id="ftAdd"' + (n >= 6 ? ' disabled' : '') + '>➕ Add a pick</button></div>' +
          '<div class="muted" style="font-size:12.5px;margin-top:6px">' + n + ' pick' + (n === 1 ? '' : 's') + ' (2–6 work best). Each pick’s emoji, line colour, big word and message are on its slide on the left.</div></details>' +
        '<div class="lbl" style="margin-top:8px">Heading letters</div><div class="scseg">' + [['auto', 'Auto (big words in CAPITALS)'], ['up', 'ABC All capitals'], ['as', 'Abc As I type it'], ['title', 'Abc Def Each Word']].map(function (o) { return '<button data-fcaps="' + o[0] + '" aria-pressed="' + ((F.caps || 'auto') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<details class="lsec" open><summary>🎨 Colours & fonts</summary><div class="sccols" style="margin-top:6px">' + col('bg', 'Background') + col('ink', 'Headings') + col('hl', 'Highlighted words') + col('sub', 'Messages') + '</div>' +
          '<div class="f2" style="margin-top:6px"><div><div class="lbl">Heading font</div>' + sel('head', FTL_HEAD) + '</div><div><div class="lbl">Message font</div>' + sel('body', FTL_BODY) + '</div></div>' +
          '<div class="f2" style="margin-top:6px"><div><div class="lbl">Heading size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div><div><div class="lbl">Message size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div></details>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Line on the slide before the last</div><input data-ftxt="oneMoreText" value="' + X.esc(F.oneMoreText) + '"></div><div></div></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:6px">💡 Background photo: open 🖼️ Picture on any slide → “Full background”.</div>';
    }
    function bindFtl(q, qa) {
      var F = car.look.ftl = Object.assign({}, FTL, car.look.ftl || {}), re = function (full) { car.look.ftl = F; lookChanged(full); };
      qa('[data-fcol]').forEach(function (x) { x.oninput = function () { F[x.dataset.fcol] = x.value.toUpperCase(); re(); }; });
      qa('[data-fsel]').forEach(function (x) { x.onchange = function () { F[x.dataset.fsel] = x.value; re(); }; });
      qa('[data-fchk]').forEach(function (x) { x.onchange = function () { F[x.dataset.fchk] = x.checked; re(); }; });
      qa('[data-ftxt]').forEach(function (x) { x.oninput = function () { F[x.dataset.ftxt] = x.value.slice(0, 60); re(); }; });
      qa('[data-frng]').forEach(function (x) { x.oninput = function () { F[x.dataset.frng] = x.dataset.frng === 'wig' ? Number(x.value) / 100 : Number(x.value); var s = x.previousElementSibling && x.previousElementSibling.querySelector('.muted'); if (s) s.textContent = x.dataset.frng === 'wig' ? x.value + '%' : x.value; re(); }; });
      q('#ftShuf').onclick = function () { var o = ftlOrder(car), was = o.join(); for (var t = 0; t < 20 && o.join() === was; t++) for (var k = o.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)), tmp = o[k]; o[k] = o[r]; o[r] = tmp; } F.order = o; re(); paintThumbs(); };
      q('#ftTang').onclick = function () { F.seed = Math.floor(Math.random() * 1e6); F.adj = {}; re(); paintThumbs(); };
      qa('[data-fcaps]').forEach(function (b) { b.onclick = function () { F.caps = b.dataset.fcaps; re(true); paintThumbs(); }; });
      q('#ftRL').onclick = function () { if (F.adj && LASTK != null) { delete F.adj[LASTK]; re(true); paintThumbs(); } };
      q('#ftRA').onclick = function () { if (!confirm('Put every line (and every emoji) back where it started?')) return; F.adj = {}; car.slides.forEach(function (x) { delete x.ex; delete x.ey; delete x.cvx; delete x.cvy; }); re(true); paintThumbs(); };
      q('#ftAdd').onclick = function () {
        var n = ftlPicks(car).length, at = car.slides.length; car.slides.forEach(function (s, j) { if (s.kind === 'end' || s.kind === 'atend') at = Math.min(at, j); });
        car.slides.splice(at, 0, { kind: 'ftlp', heading: 'New pick', body: 'Your message for this pick.', emo: ['⭐', '🌍', '🔥', '🫶🏾', '☀️', '🎉'][n % 6], lc: FTL_COLS[n % FTL_COLS.length], align: 'center' });
        car.look.ftl = F; mark(); paintSlides(); setSel(at); paintThumbs(); renderLook();
      };
    }
    // turn any carousel into a Follow-the-line one: needs a cover, a "Keep going" slide, and an emoji + colour on each pick
    function toFtl() {
      car.look = { kind: 'ftl', id: 'ftl', name: 'Follow the line', ftl: Object.assign({}, FTL, (car.look && car.look.ftl) || {}) };
      if (!car.slides.some(function (s) { return s.kind === 'cover'; })) car.slides.unshift({ kind: 'cover', heading: 'Pick an emoji & **follow the line…**', body: '', align: 'left' });
      if (!car.slides.some(function (s) { return s.kind === 'ftlt'; })) { var c = 0; car.slides.forEach(function (s, j) { if (s.kind === 'cover' && !c) c = j; }); car.slides.splice(c + 1, 0, { kind: 'ftlt', heading: 'Keep going…', body: '❤️', align: 'center' }); }
      var k = 0; car.slides.forEach(function (s) { if (ftlKind(s) === 'ftlp') { if (!s.emo && !s.emoImg) s.emo = ['🎯', '🦁', '🕊️', '🌱', '⭐', '🔥'][k % 6]; if (!s.lc) s.lc = FTL_COLS[k % FTL_COLS.length]; k++; } });
      car.swipeMode = car.swipeMode || 'off';
    }
    function purplePanel() {
      var P = pur(car), sg = function (k, opts) { var cur = k === 'num' ? ({ left: 'bl', center: 'bc', right: 'br' }[P.num] || P.num) : P[k]; return '<div class="scseg">' + opts.map(function (o) { return '<button data-ppseg="' + k + '" data-v="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
      var col = function (k, l) { return '<label class="sccol"><input type="color" data-ppcol="' + k + '" value="' + P[k] + '"><span>' + l + '</span></label>'; };
      return '<div class="row" style="gap:16px;flex-wrap:wrap;margin-top:10px"><label class="chk"><input type="checkbox" id="teN"' + (car.numbers !== false ? ' checked' : '') + '> Number circles (01, 02…)</label>' +
        '<label class="chk"><input type="checkbox" id="teH"' + (car.handle !== false ? ' checked' : '') + '> Show the handle</label>' +
        '<label class="chk"><input type="checkbox" data-ppchk="brandOn"' + (P.brandOn ? ' checked' : '') + '> Name on the cover</label>' +
        '<label class="chk"><input type="checkbox" data-ppchk="pattern"' + (P.pattern ? ' checked' : '') + '> Line pattern</label><label class="chk"><input type="checkbox" data-ppchk="icons"' + (P.icons ? ' checked' : '') + '> Social row on the last slide</label></div>' +
        '<details class="lsec" open style="margin-top:8px"><summary>🎨 Colours</summary>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="muted" style="font-size:12.5px;align-self:center">Quick swap:</span>' + Object.keys(PPAL).map(function (k) { return '<button class="btn ghost sm" data-pppal="' + k + '"><i class="lsw" style="background:' + PPAL[k].acc + '"></i>' + PPAL[k].n + '</button>'; }).join('') + '</div>' +
          '<div class="sccols">' + col('bg', 'Background') + col('line', 'Pattern lines') + col('ink', 'Headline') + col('hl', 'Highlighted words') + col('sub', 'Small text') + col('acc', 'Accent (handle, name, icons, last-slide heading)') +
          col('numBg', 'Number circle') + col('numInk', 'Number') + col('btnBg', 'Button') + col('btnInk', 'Button text') + col('wave', 'Waves (last slide)') + '</div></details>' +
        '<details class="lsec" open><summary>📐 Where the words sit</summary><div class="lbl">Up / down</div>' + sg('vpos', [['top', '⬆ Top'], ['middle', '↕ Middle'], ['bottom', '⬇ Bottom']]) +
          '<div class="lbl">Side to side</div>' + sg('hpos', [['auto', 'Auto (away from the person)'], ['left', '⬅ Left'], ['center', '↔ Centre'], ['right', 'Right ➡']]) +
          '<div class="lbl">Number circle</div>' + sg('num', NPOS) +
          '<div class="muted" style="font-size:12.5px;margin-top:4px">One slide different? Open ⚙️ Slide options on that slide.</div></details>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Name on the cover</div><input data-pptxt="brand" value="' + X.esc(P.brand) + '"></div><div><div class="lbl">Handle</div><input data-pptxt="handle" value="' + X.esc(P.handle) + '"></div></div>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Button on the last slide</div><input data-pptxt="btn" value="' + X.esc(P.btn) + '"></div><div></div></div>' +
        '<div class="f2" style="margin-top:6px"><div><div class="lbl">Heading size <span id="teHsV"></span></div><input type="range" id="teHs" min="60" max="140" step="5"></div>' +
        '<div><div class="lbl">Body text size <span id="teBsV"></span></div><input type="range" id="teBs" min="60" max="140" step="5"></div></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn ghost sm" id="tePlan">📋 Arrange slides like the sample</button></div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:6px">🧍 Add a person to any slide: open 🖼️ Picture on the slide → <b>🧍 Upload a person</b> (the background is removed for you), then tick <b>Spill into the next slide</b> so they carry on across the swipe.</div>';
    }
    function bindPurple(q, qa) {
      var P = car.look.purple = Object.assign({}, PURPLE, car.look.purple || {}), re = function (full) { car.look.purple = P; lookChanged(full); };
      qa('[data-ppcol]').forEach(function (x) { x.oninput = function () { P[x.dataset.ppcol] = x.value.toUpperCase(); re(); }; });
      qa('[data-ppchk]').forEach(function (x) { x.onchange = function () { P[x.dataset.ppchk] = x.checked; re(); }; });
      qa('[data-ppseg]').forEach(function (b) { b.onclick = function () { P[b.dataset.ppseg] = b.dataset.v; re(true); }; });
      qa('[data-pppal]').forEach(function (b) { b.onclick = function () { var c = PPAL[b.dataset.pppal]; ['acc', 'ink', 'bg', 'sub', 'line', 'hl', 'numBg', 'numInk', 'btnBg', 'btnInk', 'wave'].forEach(function (k) { P[k] = c[k] || ''; }); re(true); }; });
      qa('[data-pptxt]').forEach(function (x) { x.oninput = function () { P[x.dataset.pptxt] = x.value.slice(0, 40); re(); }; });
      q('#tePlan').onclick = function () {
        var S = car.slides, cover = S.filter(function (s) { return s.kind === 'cover'; })[0], end = S.filter(function (s) { return s.kind === 'end'; })[0];
        var tips = S.filter(function (s) { return s.kind === 'tip' && s.num !== 'off'; }).slice(0, 6);
        if (!confirm('Arrange the slides like the sample?\n\nCover → "Here are the reasons" → your numbered tips → a question → last slide. Your words and pictures are kept' + (tips.length ? '' : ' (example tips are added)') + '.')) return;
        if (!tips.length) tips = [['Saves you **time**', 'Explain the first reason in one or two short sentences.'], ['Builds **trust**', 'Explain the second reason here.'], ['Saves you **money**', 'Explain the third reason here.'], ['Less **stress**', 'Explain the fourth reason here.'], ['Better **results**', 'Explain the fifth reason here.']].map(function (t) { return { kind: 'tip', heading: t[0], body: t[1] }; });
        var nb = [cover || { kind: 'cover', heading: 'Why you need **this**', body: '' }, { kind: 'stat', heading: String(tips.length), body: 'Here are the **reasons**' }].concat(tips,
          [{ kind: 'tip', num: 'off', heading: 'Does this **sound like you?**', body: 'Tell Auntie Tobi in the comments 👇🏾' }, end || { kind: 'end', heading: 'Ready to **start?**', body: 'Follow for more **UK tips**' }]);
        car.slides = nb.slice(0, 40); mark(); paintSlides(); setSel(0); paintThumbs(); renderLook(); X.toast('📋 Slides arranged like the sample');
      };
    }
    function setPic(i, img) { var sl = car.slides[i], old = sl.pic || {}; sl.pic = Object.assign({ mode: 'bg', fade: 0.7, size: 0.3, z: 1, fx: 0.5, fy: 0.5 }, old.img && old.mode !== 'cut' ? old : {}, { img: img }); delete sl.pic.copied; openPic[i] = true; mark(); paintSlides(); setSel(i); paintThumbs(); }
    function pngShrink(file, max) { return new Promise(function (ok, bad) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/png')); }; im.onerror = function () { bad(new Error('Couldn’t open that picture')); }; im.src = u; }); }
    function shrinkPic(file, max) { return new Promise(function (ok, bad) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { var k = Math.min(1, (max || 1600) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.88)); }; im.onerror = function () { bad(new Error('That photo didn’t open.')); }; im.src = u; }); }
    function bindPic(el, i) {
      var d = el.querySelector('.spic'); if (!d) return; d.addEventListener('toggle', function () { openPic[i] = d.open; });
      var msg = function (t) { var m = el.querySelector('[data-pmsg]'); if (m) m.textContent = t || ''; };
      bindCut(el, i, msg);
      if (el.querySelector('[data-pup]')) el.querySelector('[data-pup]').onchange = function () { var f = this.files && this.files[0]; if (!f) return; msg('Adding the photo…'); shrinkPic(f).then(function (du) { return X.api('img', { dataUrl: du }); }).then(function (r) { setPic(i, r.id); X.toast('🖼️ Photo added'); }).catch(function (e) { msg(''); X.toast(e.message || 'Couldn’t use that photo.'); }); };
      el.querySelector('[data-pmk]').onclick = function () { el.querySelector('[data-pmkrow]').classList.remove('hidden'); var w = el.querySelector('[data-pwant]'); if (!w.value) w.value = String(car.slides[i].heading || '').replace(/\*\*/g, ''); w.focus(); };
      el.querySelector('[data-pgo]').onclick = function () { var w = el.querySelector('[data-pwant]').value.trim(), b = this; if (w.length < 3) return X.toast('Describe the picture first'); b.disabled = true; msg('✨ Making the picture… (about 20 seconds)'); X.api('rx-pic', { want: w, aspect: '4:5' }).then(function (r) { usePic(i, r.img, msg); X.toast('✨ Picture added'); }).catch(function (e) { b.disabled = false; msg(''); X.toast(e.message); }); };
      if (el.querySelector('[data-pch]')) el.querySelector('[data-pch]').onclick = function () { window.HQChars.load().then(function (items) { if (!items.length) return X.toast('No characters yet — make one in 👥 Characters'); window.HQChars.pick([], function (ids) { var c = items.filter(function (x) { return x.id === ids[0]; })[0]; if (c) usePic(i, c.img, msg); }); }); };
      Array.prototype.forEach.call(el.querySelectorAll('[data-p]'), function (f) {
        f.addEventListener(f.tagName === 'SELECT' ? 'change' : 'input', function () {
          var p = car.slides[i].pic, k = f.dataset.p; if (!p) return;
          if (k === 'mode') { p.mode = f.value; if (p.mode === 'bg' && p.fade < 0.3) p.fade = 0.7; if (p.mode !== 'bg' && p.fade >= 0.6) p.fade = 0; mark(); paintSlides(); setSel(i); paintThumbs(); return; }
          p[k] = Number(f.value) / 100; var pv = el.querySelector('[data-ppv="' + k + '"]'); if (pv) pv.textContent = f.value + (k === 'fade' || k === 'size' || k === 'z' ? '%' : '');
          var sm = el.querySelector('.spic summary .muted'); if (sm && k === 'fade') sm.textContent = '— ' + (p.mode === 'bg' ? 'full background' : 'photo box at the ' + p.mode) + ' · ' + f.value + '% see-through';
          mark(); paint(); paintThumbs();
        });
      });
      Array.prototype.forEach.call(el.querySelectorAll('[data-pall]'), function (b) { b.onclick = function () {
        var src = car.slides[i].pic, n = 0; if (!src) return;
        car.slides.forEach(function (s2, k) { if (k === i) return; if (b.dataset.pall === 'pic') { s2.pic = JSON.parse(JSON.stringify(src)); n++; } else if (s2.pic && s2.pic.img) { s2.pic = Object.assign({}, JSON.parse(JSON.stringify(src)), { img: s2.pic.img }); n++; } });
        mark(); paintSlides(); setSel(i); paintThumbs(); X.toast(n ? (b.dataset.pall === 'pic' ? '📋 This picture is now on all ' + car.slides.length + ' slides' : '📋 Settings copied to ' + n + ' slide' + (n === 1 ? '' : 's') + ' with a picture') : 'No other slides have a picture yet — use “This picture on all slides”');
      }; });
      Array.prototype.forEach.call(el.querySelectorAll('[data-pund]'), function (b) { b.onclick = function () { var p = car.slides[i].pic; if (!p) return; if (b.dataset.pund) p.under = b.dataset.pund; else delete p.under; if (p.under && !(p.fade > 0)) { p.fade = 0.5; X.toast('Made the photo 50% see-through so the colour shows'); } openPic[i] = true; mark(); paintSlides(); setSel(i); paintThumbs(); }; });
      if (el.querySelector('[data-pundx]')) { var ux = el.querySelector('[data-pundx]'); ux.oninput = function () { var p = car.slides[i].pic; if (!p) return; p.under = this.value.toUpperCase(); mark(); paint(); paintThumbs(); }; ux.onchange = function () { openPic[i] = true; paintSlides(); setSel(i); }; }
      if (el.querySelector('[data-pdel]')) el.querySelector('[data-pdel]').onclick = function () { delete car.slides[i].pic; mark(); paintSlides(); setSel(i); paintThumbs(); };
    }
    picWaiters.length = 0; picWaiters.push(function () { paint(); paintThumbs(); });
    if (window.HQSpotCar) window.HQSpotCar.onQr = function () { paint(); paintThumbs(); };
    function paintSlides() {
      $('#teSlides').innerHTML = car.slides.map(slideHtml).join('');
      Array.prototype.forEach.call(ov.querySelectorAll('.cslide'), function (el) {
        var i = +el.dataset.i;
        el.addEventListener('focusin', function () { if (sel !== i) setSel(i); });
        el.addEventListener('click', function (e) { if (!e.target.closest('button') && !e.target.closest('label') && sel !== i) setSel(i); });
        Array.prototype.forEach.call(el.querySelectorAll('[data-f]'), function (f) {
          f.addEventListener(f.tagName === 'SELECT' ? 'change' : 'input', function () {
            var k = f.dataset.f, sl = car.slides[i];
            if (k === 'hs' || k === 'bs') { sl[k] = Number(f.value) / 100; var pv = el.querySelector('[data-pv="' + k + '"]'); if (pv) pv.textContent = pct(sl[k]); }
            else sl[k] = f.value;
            if (k === 'st' && isSpot(car)) { window.HQSpotCar.retype(sl); mark(); paintSlides(); setSel(i); paintThumbs(); return; }
            if (/^(style|brush|num|hs|bs)$/.test(k)) { var sm = el.querySelector('.sopts summary .muted'); if (sm) sm.textContent = '— ' + optSummary(sl); }
            if (k === 'kind' && sl.kind === 'atclub') { sl.kind = 'atend'; aeFill(sl); if (!isClub(sl.design)) bzSwitch(sl, 'club1'); sl.align = 'center'; paintSlides(); setSel(i); paintThumbs(); mark(); return; }
            if (k === 'kind' && sl.kind === 'atend' && isClub(sl.design)) { bzSwitch(sl, 'green'); }
            if (k === 'kind') { sl.align = sl.kind === 'tip' ? 'left' : 'center'; if (sl.kind === 'atend') { if (!/NIGERIAN|follow/i.test((sl.heading || '') + (sl.body || ''))) { sl.heading = AE.heading; sl.body = AE.body; } aeFill(sl); paintSlides(); setSel(i); paintThumbs(); mark(); return; } if (sl.kind === 'end' && !sl.heading) Object.assign(sl, endSlideOld()); if (EXAMPLE[sl.kind] && (!sl.body || confirm('Fill this slide with an example to show how a ' + KINDS[sl.kind].replace(/^\S+\s/, '') + ' slide works? (Your words on this slide will be replaced.)'))) { sl.heading = EXAMPLE[sl.kind][0]; sl.body = EXAMPLE[sl.kind][1]; } paintSlides(); setSel(i); }
            mark(); paint(); paintThumbs();
          });
        });
        if (el.querySelector('[data-phpr]')) el.querySelector('[data-phpr]').onclick = function (e) { e.preventDefault(); copyText(phPrompt(car, i), 'Photo prompt for slide ' + (i + 1) + ' copied'); };
        if (el.querySelector('[data-nowalk]')) el.querySelector('[data-nowalk]').onchange = function () { car.slides[i].nowalk = this.checked; mark(); paint(); paintThumbs(); };
        if (el.querySelector('[data-emoup]')) el.querySelector('[data-emoup]').onchange = function () { var f = this.files && this.files[0]; if (!f) return; pngShrink(f, 500).then(function (d) { return X.api('img', { dataUrl: d }); }).then(function (r) { car.slides[i].emoImg = r.id; mark(); paintSlides(); setSel(i); paintThumbs(); }).catch(function (e) { X.toast(e.message || 'Couldn’t add that picture'); }); };
        if (el.querySelector('[data-emodel]')) el.querySelector('[data-emodel]').onclick = function () { delete car.slides[i].emoImg; mark(); paintSlides(); setSel(i); paintThumbs(); };
        el.querySelector('[data-mv="-1"]').onclick = function () { if (i > 0) { var a = car.slides.splice(i, 1)[0]; car.slides.splice(i - 1, 0, a); sel = i - 1; mark(); paintSlides(); setSel(sel); paintThumbs(); } };
        el.querySelector('[data-mv="1"]').onclick = function () { if (i < car.slides.length - 1) { var a = car.slides.splice(i, 1)[0]; car.slides.splice(i + 1, 0, a); sel = i + 1; mark(); paintSlides(); setSel(sel); paintThumbs(); } };
        var det = el.querySelector('.sopts'); det.addEventListener('toggle', function () { openOpts[i] = det.open; });
        bindPic(el, i); bindDeco(el, i);
        if (isSpot(car)) window.HQSpotCar.bindSlide(el, car.slides[i], { api: X.api, redraw: function (full) { mark(); if (full) { loadPics(car).then(function () { paint(); paintThumbs(); }); paintSlides(); setSel(i); } paint(); paintThumbs(); } });
        Array.prototype.forEach.call(el.querySelectorAll('[data-aed]'), function (b) { b.onclick = function () { bzSwitch(aeFill(car.slides[i]), b.dataset.aed); mark(); paintSlides(); setSel(i); paintThumbs(); }; });
        if (el.querySelector('[data-bzcol]')) el.querySelector('[data-bzcol]').onclick = function () { var s2 = car.slides[i], o = BZ[s2.design] || BZ.club1; s2.aeC1 = o.aeC1; s2.aeC2 = o.aeC2; s2.aeC3 = o.aeC3; mark(); paintSlides(); setSel(i); paintThumbs(); };
        Array.prototype.forEach.call(el.querySelectorAll('[data-nwk]'), function (r) { r.oninput = function () { var k = r.dataset.nwk, v = Number(r.value) / 100; if (k === 'nwz' ? v === 1 : !v) delete car.slides[i][k]; else car.slides[i][k] = v; setSel(i); paint(); }; r.onchange = function () { mark(); paintThumbs(); }; });
        if (el.querySelector('[data-nw0]')) el.querySelector('[data-nw0]').onclick = function () { ['nwx', 'nwy', 'nwz'].forEach(function (k) { delete car.slides[i][k]; }); nwSync(i); mark(); paint(); paintThumbs(); };
        if (el.querySelector('[data-nwnob]')) el.querySelector('[data-nwnob]').onchange = function () { if (this.checked) delete car.slides[i].nob; else car.slides[i].nob = true; mark(); paint(); paintThumbs(); };
        if (el.querySelector('[data-aeoff]')) el.querySelector('[data-aeoff]').onclick = function () { delete car.slides[i].aeOff; mark(); paintSlides(); setSel(i); paintThumbs(); };
        if (el.querySelector('[data-aeface]')) el.querySelector('[data-aeface]').onchange = function () { aeFill(car.slides[i]).face = this.checked; mark(); paintSlides(); setSel(i); paintThumbs(); };
        if (el.querySelector('[data-aedef]')) el.querySelector('[data-aedef]').onclick = function () { delete car.slides[i].aeImg; mark(); paintSlides(); setSel(i); paintThumbs(); };
        if (el.querySelector('[data-aecol]')) el.querySelector('[data-aecol]').onclick = function () { var s2 = car.slides[i]; s2.aeC1 = AE.aeC1; s2.aeC2 = AE.aeC2; s2.aeC3 = AE.aeC3; mark(); paintSlides(); setSel(i); paintThumbs(); };
        if (el.querySelector('[data-aeup]')) el.querySelector('[data-aeup]').onchange = function () { var f = this.files && this.files[0]; if (!f) return; X.toast('Adding the picture…'); shrinkPic(f, 700).then(function (d) { return X.api('img', { dataUrl: d }); }).then(function (r) { car.slides[i].aeImg = r.id; mark(); paintSlides(); setSel(i); paintThumbs(); }).catch(function (e) { X.toast(e.message || 'Couldn’t add that picture'); }); };
        el.querySelector('[data-reset]').onclick = function () { var sl = car.slides[i]; delete sl.style; delete sl.hs; delete sl.bs; delete sl.brush; delete sl.num; mark(); paintSlides(); setSel(i); paintThumbs(); };
        el.querySelector('[data-dup]').onclick = function () { if (car.slides.length >= 40) return X.toast('That’s 40 slides — the most one carousel can hold'); car.slides.splice(i + 1, 0, JSON.parse(JSON.stringify(car.slides[i]))); mark(); paintSlides(); setSel(i + 1); paintThumbs(); };
        el.querySelector('[data-del]').onclick = function () { if (car.slides.length <= 1) return; if (!confirm('Delete slide ' + (i + 1) + '?')) return; car.slides.splice(i, 1); mark(); paintSlides(); setSel(Math.min(i, car.slides.length - 1)); paintThumbs(); };
      });
    }
    $('#teTitle').oninput = function () { car.title = this.value; mark(); };
    $('#teCap').oninput = function () { car.caption = this.value; mark(); };
    $('#teTags').oninput = function () { car.hashtags = this.value; mark(); };
    $('#teCopy').onclick = function () { var txt = $('#teCap').value + '\n\n' + $('#teTags').value; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { X.toast('Copied ✅'); }, function () { X.toast('Couldn’t copy — select the text instead'); }); };
    $('#teAdd').onclick = function () {
      if (car.slides.length >= 40) return X.toast('That’s 40 slides — the most one carousel can hold');
      var last = car.slides[car.slides.length - 1], at = last && (last.kind === 'end' || last.kind === 'atend') ? car.slides.length - 1 : car.slides.length;
      car.slides.splice(at, 0, isSpot(car) ? window.HQSpotCar.fresh('A') : isFaq(car) ? { kind: 'tip', heading: 'Your next question?', body: 'The answer…', align: 'left' } : isShare(car) ? { kind: 'tip', heading: 'App or business name', body: 'What they said about it…', who: 'Name', align: 'center' } : isTweet(car) ? { kind: 'tip', heading: '', body: 'The next part of the post…', align: 'left' } : isNews(car) ? { kind: 'tip', heading: 'YOUR NEXT **HEADLINE** HERE', body: '', align: 'center' } : { kind: 'tip', heading: 'New **tip**', body: '', align: 'left' }); mark(); paintSlides(); setSel(at); paintThumbs();
      var el = ov.querySelectorAll('.cslide')[at]; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    $('#teClub').onclick = function () {
      var j = -1; car.slides.forEach(function (x, n) { if (x.kind === 'atend' && isClub(x.design)) j = n; });
      if (j >= 0) { setSel(j); X.toast('It’s already your last slide — edit it below'); var e0 = ov.querySelectorAll('.cslide')[j]; if (e0) e0.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (car.slides.length >= 40) return X.toast('That’s 40 slides — the most one carousel can hold');
      car.slides.push(bzSlide('club1')); mark(); paintSlides(); setSel(car.slides.length - 1); paintThumbs();
      var el = ov.querySelectorAll('.cslide')[car.slides.length - 1]; if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); X.toast('💼 Business Club slide added at the end — pick a design below');
    };
    $('#tePrev').onclick = function () { setSel(sel - 1); };
    $('#teNext').onclick = function () { setSel(sel + 1); };
    function paintPosted() { $('#tePosted').textContent = car.status === 'posted' ? '↩ Mark as not posted' : '✅ Mark as posted'; }
    $('#tePosted').onclick = async function () { car.status = car.status === 'posted' ? 'draft' : 'posted'; paintPosted(); await save(); };
    async function save() {
      var payload = { id: car.id, title: car.title, slides: car.slides, numbers: car.numbers, handle: car.handle, swipe: car.swipe, swipeMode: car.swipeMode, swipeStyle: car.swipeStyle, swipePos: car.swipePos, brush: car.brush, style: car.style || 'classic', hs: car.hs || 1, bs: car.bs || 1, caption: car.caption, hashtags: car.hashtags, status: car.status, look: car.look || null };
      try {
        var r = await X.api('tc-save', { item: payload });
        car.id = r.item.id; car.updatedAt = r.item.updatedAt; car.postedAt = r.item.postedAt;
        var l = list(), k = l.findIndex(function (x) { return x.id === r.item.id; }); if (k >= 0) l[k] = r.item; else l.unshift(r.item);
        dirty = false; $('#teSaved').textContent = 'Saved ✓'; return true;
      } catch (x) { X.toast(x.message); return false; }
    }
    $('#teSave').onclick = save;
    $('#teAnim').onclick = async function () {
      var c1 = isSpec(car) ? car.look.spec.bg.c1 : '#FFFFFF', h = c1.replace('#', ''), rr2 = parseInt(h.slice(0, 2), 16), gg = parseInt(h.slice(2, 4), 16), bb = parseInt(h.slice(4, 6), 16), l = (0.299 * rr2 + 0.587 * gg + 0.114 * bb) / 255;
      var theme = l > 0.8 ? (rr2 > bb + 10 ? 'cream' : 'white') : (gg > rr2 + 20 && gg > bb) ? 'green' : (rr2 > 200 && gg > 120 && bb < 90) ? 'gold' : 'navy';
      var item = { title: String(car.slides[0].heading || car.title || '').replace(/\*\*/g, '').slice(0, 120), theme: theme, anim: 'pop', handle: '@auntietobi_uk', caption: (car.caption || '') + (car.hashtags ? '\n\n' + car.hashtags : ''),
        slides: car.slides.map(function (x) { return { layout: x.kind === 'cover' ? 'cover' : x.kind === 'end' || x.kind === 'atend' ? 'cta' : 'points', title: x.heading, text: x.body || '' }; }) };
      try { await X.api('car-save', { item: item }); X.toast('🎬 Added to Animated Carousels'); } catch (e) { X.toast(e.message); }
    };
    function overList() { var c = document.createElement('canvas'); c.width = W; c.height = H; var cx = c.getContext('2d'); return car.slides.map(function (s, i) { return draw(cx, car, i).over ? i + 1 : 0; }).filter(Boolean); }
    $('#teDl').onclick = async function () {
      var b = this, bad = overList();
      if (bad.length && !confirm('Slide ' + bad.join(', ') + (bad.length > 1 ? ' have' : ' has') + ' too much text to fit. Download anyway?')) return;
      b.disabled = true; b.textContent = 'Preparing…';
      try { if (dirty) await save(); await exportZip(car); X.toast('Downloaded ✅ — check your Downloads'); } catch (x) { X.toast('Couldn’t make the download — please try again'); }
      b.disabled = false; b.textContent = '🗜️ All slides as one .zip';
    };
    var ready = null;   // pictures made, waiting for a tap to open the phone's Save sheet
    $('#teVid').onclick = async function () {
      var b = this, m = $('#teAllMsg'), F = wkOf(car), lab = '🎬 All slides as videos (MP4) — for the walk';
      if (!F.walker || !wkFrames(F.walker)) return X.toast('Choose a walker first (🎨 Look → 🚶 Walker) and wait until it says “ready”.');
      b.disabled = true; m.textContent = '';
      try {
        await fontsReady(); await loadPics(car); var files = [], base = slug(car.title);
        for (var i = 0; i < car.slides.length; i++) { b.textContent = '🎬 Making slide ' + (i + 1) + ' of ' + car.slides.length + '…'; var bl = await wkSlideVideo(car, i); files.push(new File([bl], base + '-slide-' + pad(i + 1) + '.mp4', { type: 'video/mp4' })); }
        if (phoneShare(files)) { try { await navigator.share({ files: files }); m.textContent = '✅ Tap “Save” to keep them, then post them together as one carousel.'; } catch (e) { if (e && e.name === 'NotAllowedError') { b.disabled = false; b.textContent = '📲 Tap to save ' + files.length + ' videos'; b.onclick = function () { navigator.share({ files: files }).catch(function () { downloadEach(files); }); }; return; } if (e && e.name !== 'AbortError') await downloadEach(files); } }
        else { await downloadEach(files); m.textContent = savedMsg(files.length, 'videos') + ' Post them together as one Instagram carousel.'; }
      } catch (x) { X.toast(x.message || 'Couldn’t make the videos'); }
      b.disabled = false; b.textContent = lab;
    };
    // 📅 Send to Schedule: every slide is saved as a picture on a new Board card in Scheduled (Muse only takes it after ✅ approval)
    if ($('#teSched')) $('#teSched').onclick = async function () {
      var bad = overList(); if (bad.length && !confirm('Slide ' + bad.join(', ') + (bad.length > 1 ? ' have' : ' has') + ' too much text to fit. Send anyway?')) return;
      if (dirty && !(await save())) return;
      window.HQPub.sendToSchedule({ title: String(car.title || '').replace(/\*\*/g, ''), caption: car.caption || '', hashtags: car.hashtags || '', format: car.slides.length > 1 ? 'carousel' : 'post', count: car.slides.length, source: car.id ? { kind: 'tcar', id: car.id } : null,
        make: async function (say) { await fontsReady(); var out = [], n = Math.min(20, car.slides.length); for (var i = 0; i < n; i++) { say('Saving slide ' + (i + 1) + ' of ' + n + '…'); out.push({ kind: 'image', ref: await window.HQPub.keepPicture(await pngOf(car, i)), alt: '' }); } return out; } });
    };
    $('#teAll').onclick = async function () {
      var b = this, m = $('#teAllMsg'), lab = '⬇️ All slides as separate pictures';
      if (ready) { var fs = ready; ready = null; b.textContent = lab; try { await navigator.share({ files: fs }); m.textContent = '✅ Tap “Save Images” to put them in Photos.'; } catch (e) { if (e && e.name !== 'AbortError') { await downloadEach(fs); m.textContent = '✅ Downloaded.'; } } return; }
      var bad = overList(); if (bad.length && !confirm('Slide ' + bad.join(', ') + (bad.length > 1 ? ' have' : ' has') + ' too much text to fit. Download anyway?')) return;
      b.disabled = true; b.textContent = 'Preparing…'; m.textContent = '';
      try {
        if (dirty) await save(); var files = await slideFiles(car);
        if (phoneShare(files)) {
          try { await navigator.share({ files: files }); m.textContent = '✅ Tap “Save Images” to put them in Photos.'; }
          catch (e) { if (e && e.name === 'NotAllowedError') { ready = files; b.disabled = false; b.textContent = '📲 Tap to save ' + files.length + ' pictures'; return; } if (e && e.name !== 'AbortError') await downloadEach(files); }
        } else { await downloadEach(files); m.textContent = savedMsg(files.length, 'pictures'); }
      } catch (x) { X.toast('Couldn’t make the pictures — please try again'); }
      b.disabled = false; b.textContent = lab;
    };
    // 📤 share straight to Instagram / WhatsApp…: all slides (or this one) + the caption copied to paste
    var shReady = null;
    async function shareFiles(b, lab, make, what) {
      var m = $('#teShMsg'), cap = [car.caption, car.hashtags].filter(function (x) { return x && String(x).trim(); }).join('\n\n');
      if (cap) { try { await navigator.clipboard.writeText(cap); } catch (e) {} }
      if (shReady && shReady.b === b) { var fs = shReady.f; shReady = null; b.textContent = lab; try { await navigator.share({ files: fs }); m.textContent = '✅ Shared' + (cap ? ' — caption copied, just paste it.' : '.'); } catch (e) { if (e && e.name !== 'AbortError') m.textContent = 'Couldn’t share — try ⬇️ Download instead.'; } return; }
      b.disabled = true; b.textContent = 'Preparing…';
      try {
        if (dirty) await save(); var files = await make();
        var can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: files })); } catch (e) {}
        if (!can) { await downloadEach(files); m.textContent = 'This browser can’t share pictures, so ' + what + ' downloaded instead' + (cap ? ' (caption copied)' : '') + '. On your phone, 📤 Share opens Instagram, WhatsApp and more.'; }
        else {
          try { await navigator.share({ files: files }); m.textContent = '✅ Shared' + (cap ? ' — caption copied, just paste it.' : '.'); }
          catch (e) { if (e && e.name === 'NotAllowedError') { shReady = { b: b, f: files }; b.disabled = false; b.textContent = '📲 Tap again to share'; return; } if (e && e.name !== 'AbortError') m.textContent = 'Couldn’t share — try ⬇️ Download instead.'; }
        }
      } catch (x) { X.toast('Couldn’t make the pictures — please try again'); }
      b.disabled = false; b.textContent = lab;
    }
    $('#teShare').onclick = function () {
      var bad = overList(); if (bad.length && !confirm('Slide ' + bad.join(', ') + (bad.length > 1 ? ' have' : ' has') + ' too much text to fit. Share anyway?')) return;
      shareFiles(this, '📤 Share carousel', function () { return slideFiles(car); }, 'the slides were');
    };
    $('#teShare1').onclick = function () {
      shareFiles(this, '📤 Share this slide', async function () { await fontsReady(); return [new File([await pngOf(car, sel)], slug(car.title) + '-' + pad(sel + 1) + '.png', { type: 'image/png' })]; }, 'the slide was');
    };
    $('#teOne').onclick = async function () {
      try { await fontsReady(); download(await pngOf(car, sel), slug(car.title) + '-' + pad(sel + 1) + '.png'); } catch (x) { X.toast('Couldn’t save the image — please try again'); }
    };
    $('#teX').onclick = async function () {
      if (dirty) { $('#teSaved').textContent = 'Saving…'; if (!(await save()) && !confirm('Your last changes couldn’t be saved. Leave anyway?')) return; }
      ov.remove(); document.body.style.overflow = ''; view();
    };
    renderLook(); paintSlides(); paintPosted(); setSel(0); paintThumbs();
    // 💾 auto-save a few seconds after a change
    var saving = false, asv = setInterval(function () { if (!document.body.contains(ov)) return clearInterval(asv); if (dirty && !saving) { saving = true; save().then(function () { saving = false; }); } }, 4000);
    if (dirty) { mark(); save(); }
    fontsReady().then(function () { paint(); paintThumbs(); });
  }

  // 📰 a published News or blog article → 🎠 an AI-written carousel, or 📸 a one-slide post (both open in the carousel editor)
  async function fromArticle(a, kind) {
    var title = String(a.title || '').replace(/^[^\p{L}\p{N}]+/u, '').trim(), sum = String(a.summary || '').trim();
    var url = 'https://auntietobi.co.uk/articles/' + encodeURIComponent(a.slug);
    var tags = '#NigeriansInUK #AuntieTobi' + (a.category === 'News' ? ' #UKNews' : '');
    if (X.go) X.go('tcars');
    if (kind === 'post') {
      var w = title.split(/\s+/), head = w.length > 3 ? w.slice(0, -2).join(' ') + ' **' + w.slice(-2).join(' ') + '**' : '**' + title + '**';
      var slides = fromPaste(head + (sum ? ' | ' + sum.replace(/\|/g, '/') : ''), false);
      editor({ title: title.slice(0, 140), slides: slides, numbers: false, handle: true, swipe: false, caption: (sum ? sum + '\n\n' : '') + '📖 Read the full article on auntietobi.co.uk — link in bio 💚', hashtags: tags }, true);
      X.toast('📸 Your post is ready — pick a look and a picture, then share or download');
      return;
    }
    var s = X.sheet('<h2>🎠 Making the carousel…</h2><p class="muted">Auntie Tobi is turning “' + X.esc(title) + '” into slides — about 20 seconds.</p>');
    try {
      var body = String(a.body || '').slice(0, 4000);
      var r = await X.api('tc-ai', { url: body.length > 200 ? '' : url, notes: title + (sum ? '\n' + sum : '') + (body ? '\n\n' + body : ''), count: 7, end: true });
      var d = r.draft; s.remove();
      editor({ title: d.title, slides: d.slides, numbers: true, handle: true, swipe: true, caption: (d.caption || '') + '\n\n📖 Full article on auntietobi.co.uk — link in bio 💚', hashtags: d.hashtags || tags }, true);
    } catch (e) { s.remove(); X.toast(e.message || 'Could not make the carousel'); }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-tomake]'); if (!b || !X) return;
    e.preventDefault();
    var p = (X.S.app || []).filter(function (x) { return x.id === b.dataset.id; })[0];
    if (!p) { X.toast('That article isn’t loaded — refresh HQ and try again.'); return; }
    fromArticle(p, b.dataset.tomake);
  });
  // 📸 Post now from ✨ Weekly ideas: open the written post here to pick a look, check it, then 📅 Send to Schedule
  function fromIdea(r) {
    if (X.go) X.go('tcars');
    var single = !!r.single;
    editor({ title: String(r.title || '').slice(0, 140), slides: (r.slides || []).map(function (x, i) { return { kind: x.kind || (i === 0 ? 'cover' : 'tip'), heading: x.heading || '', body: x.body || '', align: x.align || (i === 0 ? 'center' : 'left') }; }), numbers: !single, handle: true, swipe: !single, caption: r.caption || '', hashtags: r.hashtags || '' }, true);
    X.toast('📸 Your post is written — check it, pick a look, then 📅 Send to Schedule');
  }
  window.HQTpl = { fromArticle: fromArticle, fromIdea: fromIdea, init: init, view: view, draw: draw, W: W, H: H, _tweet: tweetStarter, _faq: faqStarter, _share: shareStarter, _news: newsStarter, _sharePaste: sharePaste, _docx: docxText, _looks: LOOKS };
})();
