/*
 * Auntie Tobi HQ — 📣 Business Spotlight (a Carousel Studio look).
 * 8 cover designs (1 Spotlight Classic · 2 Cream Magazine · 3 Black & Gold · 4 Naija Split · 5 Magazine Cover · 6 Polaroid · 7 Outline Night · 8 Minimal White)
 * and 18 inner slide types (A–R), each drawn in the cover's own colours ("matching") or always in the green Classic style.
 * Everything comes from what the business gives you: empty parts show "—" or a placeholder to fill in, never made-up reviews or prices.
 * A photo with its background removed (PNG/WebP with see-through parts) stands in front of the title on designs 1, 5, 7 and 8;
 * an ordinary photo is used full-bleed (1, 5, 7) or in a circle (8) instead.
 *   window.HQSpotCar.draw(ctx, car, i, picImg) · .starter(biz) · .panel(car) · .slideHtml(sl, i) · .bindSlide(el, sl, h)  (HQSpot is the 🔦 Spotlight page in hq-spot.js — different thing)
 */
(function () {
  'use strict';
  var W = 1080, H = 1350;
  var ANTON = "Anton, 'Inter Tight', Impact, sans-serif", BEBAS = "'Bebas Neue', Anton, sans-serif", INTER = "Inter, 'Helvetica Neue', Arial, sans-serif", PLAY = "'Playfair Display', Georgia, serif";
  var DESIGNS = [
    [1, 'Spotlight Classic', 'linear-gradient(135deg,#073a20,#4fd13b)', true], [2, 'Cream Magazine', 'linear-gradient(135deg,#f6efe3 60%,#123d2a 60%)', false],
    [3, 'Black & Gold', 'linear-gradient(135deg,#0b0b0b 60%,#c9a44a 60%)', false], [4, 'Naija Split', 'linear-gradient(90deg,#bbb 50%,#008751 50%)', false],
    [5, 'Magazine Cover', 'linear-gradient(180deg,#0d0d0d 60%,#b4ff5a 60%)', true], [6, 'Polaroid', 'linear-gradient(135deg,#efe3cf 60%,#1f8a4c 60%)', false],
    [7, 'Outline Night', 'linear-gradient(135deg,#0d1b2e 60%,#b4ff5a 60%)', true], [8, 'Minimal White', 'linear-gradient(135deg,#fff 60%,#dff6e7 60%)', true]];
  // inner slide types: name, default heading, default body, [heading label, body label, extra field label], photos needed
  var TYPES = {
    A: ['A · What they offer', 'What they offer', '📸 Event photography\n🎥 Videography\n🖼️ Portraits\n✈️ Available to travel', ['Title', 'Services — one per line (start with an emoji if you like)'], 0],
    B: ['B · Their work', 'Their work', '', ['Title', 'Caption (optional)'], 3],
    C: ['C · Prices from', 'Prices from', 'Portrait shoot | £—\nEvent coverage | £—\nVideography | £—', ['Title', 'Their prices — one per line: Service | £price'], 0],
    D: ['D · In their words', 'In their words', 'A line from the owner, in their own words, goes here.', ['Title', 'Their words (a quote from the owner)', 'Who said it — e.g. Owner · Milton Keynes'], 1],
    E: ['E · Meet the owner', 'Meet the owner', 'How it started | Their story in 2–3 short lines, from what they tell you.\nWhat they love | One line about the work they enjoy most.', ['Title', 'Their story — one part per line: Heading | text'], 1],
    F: ['F · Auntie Tobi offer', 'Auntie Tobi offer', 'your first booking', ['Title', 'What the offer is for', 'The offer — e.g. 10% OFF', 'Code (optional)'], 0],
    G: ['G · Where to find them', 'Where to find them', '📍 Milton Keynes · travels\n📲 WhatsApp · Instagram\n🔎 Search “Buchis” on auntietobi.co.uk', ['Title', 'How to find them — one per line', 'QR code link (leave empty for the Auntie Tobi directory)'], 0],
    H: ['H · Book them', 'Planning an event?', 'Weddings, birthdays, owambes and portraits — they cover Milton Keynes and travel.', ['Title', 'A short line', 'Button words', 'Small line under the button'], 0],
    I: ['I · Quick facts', 'Quick facts', '— | years in business\nMK | based in Milton Keynes\nUK | travels for bookings\n✓ | verified on Auntie Tobi', ['Title', 'Up to 4 facts — one per line: big | small'], 0],
    J: ['J · Before & after', 'Before & after', '', ['Title', 'Caption (optional)'], 2],
    K: ['K · How to book', 'How to book', 'Message them on WhatsApp | Share your date and location\nChoose your package | Portraits, events or video\nPay your deposit | Your date is booked', ['Title', 'Up to 4 steps — one per line: step | small line'], 0],
    L: ['L · We asked, they answered', 'We asked, they answered', 'Why did you start? | Their answer, in their own words.\nWhat should clients know? | Their answer, in their own words.', ['Title', 'Questions — one per line: question | their answer'], 0],
    M: ['M · Behind the scenes', 'Behind the scenes', 'One line about the photo, from the business.', ['Title', 'Caption', 'Small label above the caption'], 1],
    N: ['N · Why book them', 'Why book them', '📸 Photography and video in one booking\n✈️ Travels across the UK\n✓ Verified on Auntie Tobi', ['Title', 'Up to 4 reasons they give you — one per line'], 0],
    O: ['O · When they’re open', 'When they’re open', 'Mon – Fri | 9am – 6pm\nSaturday | Events\nSunday | By request', ['Title', 'Opening times — one per line: days | times'], 0],
    P: ['P · Shop this', 'Shop this', '1 hour · 10 edited photos', ['Title', 'Details', 'Product or service name', 'Price — e.g. £120', 'Button words'], 1],
    Q: ['Q · Customer favourite', 'Customer favourite', 'The service they say is booked the most', ['Title', 'Small line', 'The favourite — e.g. Birthday shoots', 'Ribbon words'], 1],
    R: ['R · Save this for later', 'Save this for later', 'Got an event coming up? Save this post and send it to a friend who needs a photographer.', ['Title', 'A short line'], 0]
  };
  var EXTRA = { D: ['sub'], F: ['big', 'code'], G: ['url'], H: ['btn', 'note'], M: ['sub'], P: ['sub', 'price', 'btn'], Q: ['sub', 'rib'] };
  var EXDEF = { D: { sub: 'Owner' }, F: { big: '10% OFF', code: 'AUNTIETOBI' }, H: { btn: 'Book them →', note: 'Tell them Auntie Tobi sent you 💚' }, M: { sub: 'ON THE JOB' }, P: { sub: 'Portrait session', price: '£—', btn: 'View on Auntie Tobi →' }, Q: { sub: 'Birthday shoots', rib: '⭐ MOST BOOKED' } };

  // ── 🎨 brand colours: the default is Auntie Tobi green; every other palette is made from one colour (hue) ──
  var GREEN = { d0: '#0f5a33', d1: '#073a20', d2: '#021409', lineSoft: '#5fdc3c', lime: '#b4ff5a', t1b: '#4fd13b', t2a: '#45e05a', t2b: '#139a3a', line: '#8ef04b', card: 'rgba(4,44,22,.93)', lineA: 'rgba(142,240,75,.35)', lineA55: 'rgba(142,240,75,.55)',
    acc: '#1f8a4c', deep: '#123d2a', deep2: '#0b3d24', tint: '#dff6e7', chip: '#9fe0b4', panel: '#008751', panelInk: '#d8f5e4', panelText: '#e8fff1', sub: '#3c5548', inkDeep: '#0f2a1c', iconInk: '#06301a', accInk: '#05301a', onDark: '#cdeed7',
    gold: '#c9a44a', gold2: '#d9b65c', goldA: '#f6dc8c', goldB: '#b8872c', goldText: '#e8dcc0', goldDim: '#5c4a20', tintLine: '#dbe8df', sub2: '#4b5f54' };
  // Auntie Tobi brand styles: [id, name, main colour, highlight colour, background (optional)]
  var PALS = [['green', '💚 Auntie Tobi Green'], ['naija', '🇳🇬 Naija Green & White', '#008751', '#ffffff'], ['greengold', '✨ Green & Gold', '#0b3d24', '#FFB81C'], ['navygreen', '🌙 Navy & Green', '#102A43', '#1FA463'],
    ['navygold', '👑 Navy & Gold', '#102A43', '#FFB81C'], ['yellow', '🌻 Bold Yellow & Green', '#0b3d24', '#1FA463', '#FFB81C'], ['blackgold', '🖤 Black & Gold', '#111111', '#D4AF37'], ['mint', '🌿 Mint & Green', '#0b3d24', '#1FA463', '#F2FBF6']];
  var BGS = [['#0b3d24', 'Dark green'], ['#008751', 'Naija green'], ['#102A43', 'Navy'], ['#111111', 'Black'], ['#FFB81C', 'Yellow'], ['#F2FBF6', 'Mint'], ['#f6efe3', 'Cream'], ['#ffffff', 'White']];
  function hsl(h, s2, l, a) { s2 /= 100; l /= 100; var k = function (n) { return (n + h / 30) % 12; }, f = function (n) { return l - s2 * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); }; var c = [f(0), f(8), f(4)].map(function (v) { return Math.round(v * 255); }); return a == null ? '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('') : 'rgba(' + c.join(',') + ',' + a + ')'; }
  function hueOf(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [140, 70]; var n = parseInt(m[1], 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; var l = (mx + mn) / 2, s2 = d ? d / (1 - Math.abs(2 * l - 1)) : 0; return [h, Math.round(s2 * 100), Math.round(l * 100)]; }
  function makePal(h, sat) {
    var S = sat == null ? 85 : sat, lo = Math.min(S, 70);
    return { d0: hsl(h, lo, 21), d1: hsl(h, lo, 13), d2: hsl(h, lo, 5), lineSoft: hsl(h, S, 55), lime: hsl(h, 100, 72), t1b: hsl(h, S, 52), t2a: hsl(h, S, 58), t2b: hsl(h, lo, 35), line: hsl(h, S, 63), card: hsl(h, lo, 10, 0.93), lineA: hsl(h, S, 63, 0.35), lineA55: hsl(h, S, 63, 0.55),
      acc: hsl(h, lo, 33), deep: hsl(h, lo, 15), deep2: hsl(h, lo, 12), tint: hsl(h, 60, 92), chip: hsl(h, 55, 75), panel: hsl(h, lo + 15 > 100 ? 100 : lo + 15, 28), panelInk: hsl(h, 60, 90), panelText: hsl(h, 70, 96), sub: hsl(h, 20, 30), inkDeep: hsl(h, lo, 11), iconInk: hsl(h, lo, 10), accInk: hsl(h, lo, 9), onDark: hsl(h, 45, 86),
      gold: hsl(h, S, 55), gold2: hsl(h, S, 62), goldA: hsl(h, 90, 80), goldB: hsl(h, lo, 42), goldText: hsl(h, 40, 88), goldDim: hsl(h, 40, 24), tintLine: hsl(h, 30, 88), sub2: hsl(h, 12, 34) };
  }
  // a two-colour brand style: backgrounds/boxes from the main colour, big words and lines from the highlight
  function make2(main, hi) {
    var m = hueOf(main), q = hueOf(hi), mh = m[0], ms = m[1], ml = m[2], hh = q[0], hs = q[1], hl = q[2], up = function (x) { return Math.min(96, x); }, white = hl > 90;
    var o = { d0: hsl(mh, ms, Math.min(45, ml + 8)), d1: main, d2: hsl(mh, ms, Math.max(3, ml - 12)), card: hsl(mh, ms, Math.max(5, ml - 6), 0.93),
      acc: ms < 12 ? hsl(hh, hs, Math.max(25, hl - 14)) : hsl(mh, ms, clamp(ml, 22, 40)), deep: hsl(mh, ms, Math.min(ml, 15)), deep2: hsl(mh, ms, Math.min(ml, 12)), tint: ms < 12 ? hsl(hh, 60, 92) : hsl(mh, Math.min(ms, 60), 92), chip: hsl(mh, 50, 75),
      panel: ml < 45 ? main : hsl(mh, ms, 28), panelInk: hsl(mh, 50, 90), panelText: hsl(mh, 60, 96), sub: hsl(mh, Math.min(ms, 20), 30), inkDeep: hsl(mh, ms, Math.min(ml, 11)), iconInk: hsl(mh, ms, Math.min(ml, 10)), accInk: hsl(mh, ms, Math.min(ml, 9)), onDark: hsl(mh, Math.min(ms, 45), 86), tintLine: hsl(mh, 30, 88), sub2: hsl(mh, 12, 34),
      lime: white ? '#ffffff' : hsl(hh, hs, up(hl + 14)), t1b: white ? hsl(mh, 30, 90) : hi, t2a: white ? '#ffffff' : hsl(hh, hs, up(hl + 6)), t2b: white ? hsl(mh, 35, 80) : hsl(hh, hs, Math.max(20, hl - 18)), line: white ? '#ffffff' : hsl(hh, hs, up(hl + 8)), lineSoft: hi,
      lineA: hsl(hh, hs, hl, 0.35), lineA55: hsl(hh, hs, hl, 0.55), gold: hi, gold2: hsl(hh, hs, up(hl + 7)), goldA: hsl(hh, hs, up(hl + 24)), goldB: hsl(hh, hs, Math.max(20, hl - 14)), goldText: hsl(hh, 40, 88), goldDim: hsl(hh, 40, 24) };
    if (contrast(o.deep2, o.panel) < 2) o.deep2 = hi;   // Naija Split's big word must show on the panel
    return o;
  }
  var PALC = {};
  function palById(k) {
    if (!k || k === 'green') return GREEN; if (PALC[k]) return PALC[k];
    var g = PALS.filter(function (x) { return x[0] === k; })[0];
    if (g) return (PALC[k] = make2(g[2], g[3]));
    if (/^#[0-9a-f]{6}$/i.test(k)) { var hs = hueOf(k); return (PALC[k] = makePal(hs[0], Math.max(35, hs[1]))); }
    return GREEN;
  }
  function palOf(car) { return palById(car && car.look && car.look.spot && car.look.spot.pal); }
  // 🖌️ background: your choice, or the brand style's own (Bold Yellow, Mint), or the design's normal one
  function bgOf(car) { var S = (car && car.look && car.look.spot) || {}; if (/^#[0-9a-f]{6}$/i.test(S.bg || '')) return S.bg; var g = PALS.filter(function (x) { return x[0] === S.pal; })[0]; return g && g[4] ? g[4] : null; }
  var BGC = null, FIX = false, FIXON = false, DARK = '#0f2a1c';
  function rgbOf(c) { c = String(c || ''); var m = /^#([0-9a-f]{6})$/i.exec(c); if (m) { var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, 1]; } m = /^#([0-9a-f]{3})$/i.exec(c); if (m) return m[1].split('').map(function (x) { return parseInt(x + x, 16); }).concat([1]); m = /rgba?\(([^)]+)\)/.exec(c); if (m) { var p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p[3] == null ? 1 : p[3]]; } return null; }
  function lum(r) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r[0]) + 0.7152 * f(r[1]) + 0.0722 * f(r[2]); }
  function isLight(c) { var r = rgbOf(c); return r ? lum(r) > 0.4 : false; }
  function contrast(c, bg) { var a = rgbOf(c), b = rgbOf(bg); if (!a || !b) return 21; var mix = [0, 1, 2].map(function (k) { return a[k] * a[3] + b[k] * (1 - a[3]); }); var l1 = lum(mix), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  function fixInk(c, bg) { bg = bg || BGC; if (!bg || contrast(c, bg) >= 3) return c; var r = rgbOf(c), a = r ? r[3] : 1; return isLight(bg) ? (a < 1 ? 'rgba(15,30,25,' + Math.max(0.6, a) + ')' : DARK) : (a < 1 ? 'rgba(255,255,255,' + Math.max(0.7, a) + ')' : '#ffffff'); }
  function shade(hex, d) { var q = hueOf(hex); return hsl(q[0], q[1], clamp(q[2] + d, 0, 100)); }
  function pfill(ctx, def) { ctx.fillStyle = BGC || def; ctx.fillRect(0, 0, W, H); }
  function pglow(ctx, c0, c1, c2, cy) { if (BGC) glowBg(ctx, shade(BGC, isLight(BGC) ? 4 : 9), BGC, shade(BGC, isLight(BGC) ? -6 : -10), cy); else glowBg(ctx, c0, c1, c2, cy); }
  // inner slides on your own background: text and accents switch light/dark to stay readable
  function bgTheme(T) {
    var fx = function (c) { return fixInk(c, BGC); }, op = T.card.fill && !/rgba/.test(T.card.fill) && !T.card.line;
    T.dark = !isLight(BGC);
    if (op) { T.onDark = fx(T.onDark || T.ink); T.subDark = fx(T.subDark || T.sub); } else { T.ink = fx(T.ink); T.sub = fx(T.sub); if (T.onDark) T.onDark = fx(T.onDark); if (T.subDark) T.subDark = fx(T.subDark); }
    if (T.kick && !T.kick.pill) T.kick.color = fx(T.kick.color);
    [T.title, T.big].forEach(function (t) { if (!t) return; if (t.color) t.color = fx(t.color); if (t.grad) t.grad = t.grad.map(fx); if (t.stroke) t.stroke = [fx(t.stroke[0]), t.stroke[1]]; });
    T.foot = fx(T.foot);
    if (contrast(T.acc, BGC) < 2.2) { T.acc = fx(T.acc); T.accInk = isLight(T.acc) ? DARK : '#ffffff'; }
    if (contrast(T.btn[0], BGC) < 2.2) T.btn = [T.acc, T.acc];
    if (contrast(T.icon.bg, BGC) < 1.6) T.icon = { bg: T.acc, ink: T.accInk };
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function spotOf(car) { return Object.assign({ design: 1, inner: 'match' }, (car.look && car.look.spot) || {}); }
  function isSpot(car) { return !!(car && car.look && car.look.kind === 'spot'); }
  function coverOf(car) { return car.slides.filter(function (s) { return s.st === 'cover'; })[0] || car.slides[0] || {}; }
  function lines(t) { return String(t || '').replace(/\r/g, '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  function pair(t) { var k = t.indexOf('|'); return k < 0 ? [t, ''] : [t.slice(0, k).trim(), t.slice(k + 1).trim()]; }
  var EMO = /^((?:\p{Extended_Pictographic}|[✓✔])(?:\uFE0F|\u200D(?:\p{Extended_Pictographic})|\p{Emoji_Modifier})*)\s*/u;
  function emo(t) { var m = String(t).match(EMO); return m ? [m[1], t.slice(m[0].length)] : ['', t]; }

  // ── drawing helpers ──
  function rr(ctx, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function F(w, s, fam) { return (w || 400) + ' ' + Math.round(s) + 'px ' + fam; }
  function wrap(ctx, text, maxW) { var out = []; String(text || '').split('\n').forEach(function (p) { var ws = p.split(/\s+/).filter(Boolean), cur = ''; ws.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }); out.push(cur); }); return out; }
  // biggest size (start → min) where the text fits maxW × maxLines
  function fit(ctx, text, w, fam, maxW, start, min, maxLines) { var s = start, ls; for (; s > min; s -= 2) { ctx.font = F(w, s, fam); ls = wrap(ctx, text, maxW); if (ls.length <= maxLines && ls.every(function (l) { return ctx.measureText(l).width <= maxW; })) break; } ctx.font = F(w, s, fam); return { s: s, lines: wrap(ctx, text, maxW) }; }
  function gradFill(ctx, y0, y1, c1, c2) { var g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c1); g.addColorStop(1, c2); return g; }
  // draw lines of text; returns the bottom y. o: {x, y, size, lh, fam, w, color, align, grad:[c1,c2], stroke, ls}
  function text(ctx, ls, o) {
    if (FIX && BGC) { o = Object.assign({}, o); var c0 = o.color; if (o.color) o.color = fixInk(o.color); if (o.grad) o.grad = o.grad.map(function (c) { return fixInk(c); }); if (o.stroke) o.stroke = [fixInk(o.stroke[0]), o.stroke[1]]; if (isLight(BGC) && (o.color !== c0 || o.grad)) o.shadow = null; }
    var lh = o.size * (o.lh || 1.2), y = o.y;
    ctx.save(); ctx.font = F(o.w, o.size, o.fam); ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (o.ls || 0) + 'px';
    ls.forEach(function (l, k) {
      var by = y + o.size * 0.86 + k * lh;
      if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = 18; }
      if (o.stroke) { ctx.lineWidth = o.stroke[1]; ctx.strokeStyle = o.stroke[0]; ctx.lineJoin = 'round'; ctx.strokeText(l, o.x, by); }
      else { ctx.fillStyle = o.grad ? gradFill(ctx, by - o.size * 0.86, by + o.size * 0.1, o.grad[0], o.grad[1]) : o.color; ctx.fillText(l, o.x, by); }
    });
    ctx.restore(); return y + ls.length * lh;
  }
  var ALPHA = {};
  function hasAlpha(im) {
    if (!im) return false; var k = im.src; if (ALPHA[k] != null) return ALPHA[k];
    try { var c = document.createElement('canvas'); c.width = 48; c.height = 60; var g = c.getContext('2d'); g.drawImage(im, 0, 0, 48, 60); var d = g.getImageData(0, 0, 48, 60).data, n = 0; for (var q = 3; q < d.length; q += 4) if (d[q] < 200) n++; ALPHA[k] = n > 48 * 60 * 0.08; }
    catch (e) { ALPHA[k] = false; }
    return ALPHA[k];
  }
  // photo drawn to cover a box (fx/fy: which part shows, z: zoom)
  function photo(ctx, im, pic, x, y, w, h, clipFn) {
    if (!im) return false;
    var z = clamp(Number(pic && pic.z) || 1, 1, 2.5), s = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z, dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    var fx = pic && pic.fx != null ? pic.fx : 0.5, fy = pic && pic.fy != null ? pic.fy : 0.2;
    ctx.save(); if (clipFn) { clipFn(); ctx.clip(); } else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
    ctx.drawImage(im, x - (dw - w) * fx, y - (dh - h) * fy, dw, dh); ctx.restore(); return true;
  }
  // a cut-out person standing on the slide (scaled to the slide's width, moved with fx/fy/z)
  function cutout(ctx, im, pic, base) {
    var z = clamp(Number(pic && pic.z) || 1, 0.6, 2), s = (base.w / im.naturalWidth) * z, dw = im.naturalWidth * s, dh = im.naturalHeight * s;
    var dx = base.x + (base.w - dw) / 2 + ((pic && pic.fx != null ? pic.fx : 0.5) - 0.5) * base.w, dy = base.y + ((pic && pic.fy != null ? pic.fy : 0.5) - 0.5) * 600;
    ctx.drawImage(im, dx, dy, dw, dh);
  }
  var PHOFF = false, CUR = null, LASTH = null;
  function onP(sl, k) { return !sl || (sl.off || []).indexOf(k) < 0; }
  function txP(sl, k, def) { return sl && sl.tx && sl.tx[k] != null ? sl.tx[k] : def; }
  function vv(sl, k, def) { return sl[k] == null ? def : sl[k]; }
  function placeholder(ctx, x, y, w, h, r, label, dark) {
    if (PHOFF) return;
    ctx.save(); rr(ctx, x, y, w, h, r); ctx.fillStyle = dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; ctx.fill();
    ctx.setLineDash([16, 12]); ctx.lineWidth = 3; ctx.strokeStyle = dark ? 'rgba(142,240,75,.5)' : 'rgba(31,138,76,.45)'; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = dark ? 'rgba(255,255,255,.7)' : 'rgba(18,61,42,.6)'; ctx.font = F(700, 30, INTER); ctx.textAlign = 'center'; ctx.fillText(label || '📷 Add a photo', x + w / 2, y + h / 2 + 10); ctx.restore();
  }
  function glowBg(ctx, c0, c1, c2, cy) { var g = ctx.createRadialGradient(W / 2, H * (cy || 0.35), 40, W / 2, H * (cy || 0.35), H * 0.9); g.addColorStop(0, c0); g.addColorStop(0.45, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  function dots(ctx, col) { ctx.save(); ctx.fillStyle = col; for (var y = 17; y < H; y += 34) for (var x = 17; x < W; x += 34) { ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill(); } ctx.restore(); }
  function magnifier(ctx, x, y, s, c) { ctx.save(); ctx.strokeStyle = c; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x + s * 0.42, y + s * 0.42, s * 0.27, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + s * 0.62, y + s * 0.62); ctx.lineTo(x + s * 0.88, y + s * 0.88); ctx.stroke(); ctx.restore(); }
  function splitWord(w) { w = String(w || ''); if (w.indexOf(' ') > 0) { var p = w.split(' '); return [p[0], p.slice(1).join(' ')]; } if (w.length < 7) return [w]; var mm = w.match(/^(.{3,})(LIGHT|NESS|TIME|WORK|SHOP|LINE)$/i); if (mm) return [mm[1], mm[2]]; var m = Math.ceil(w.length / 2); return [w.slice(0, m), w.slice(m)]; }
  function monthTag() { return new Date().toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }).toUpperCase(); }
  function verifiedIn(t) { return /verified/i.test(t || ''); }

  // ── covers ──
  function cover(ctx, car, sl, P) {
    var C = palOf(car);
    var d = spotOf(car).design, ls = lines(sl.body), name = vv(sl, 'heading', 'Business name'), kick = vv(sl, 'kick', 'MEET THIS BUSINESS'), t1 = vv(sl, 't1', 'BUSINESS'), t2 = vv(sl, 't2', 'SPOTLIGHT'), on = function (k) { return onP(sl, k); }, tx = function (k, def) { return txP(sl, k, def); };
    var im = sl.pic && sl.pic.img ? P(sl.pic.img) : null, cut = im && hasAlpha(im), parts = (ls[0] || '').split('•').map(function (x) { return x.trim(); }).filter(Boolean);
    var cat = parts[0] || '', town = parts[1] || '', ver = verifiedIn(ls[0]);
    BGC = bgOf(car); DARK = C.inkDeep; FIX = FIXON = !!BGC && !(im && !cut && (d === 1 || d === 5 || d === 7));
    if (d === 2) {   // Cream Magazine
      pfill(ctx, '#f6efe3');
      ctx.save(); rr(ctx, W - 60 - 520 + 24, 126, 520, 800, 0); ctx.restore();
      var arch = function (ox, oy) { ctx.beginPath(); var x = W - 60 - 520 + ox, y = 150 + oy, w = 520, h = 800, r = 260; ctx.moveTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0); ctx.lineTo(x + w, y + h - 30); ctx.arcTo(x + w, y + h, x + w - 30, y + h, 30); ctx.lineTo(x + 30, y + h); ctx.arcTo(x, y + h, x, y + h - 30, 30); ctx.closePath(); };
      if (on('frame')) { ctx.save(); arch(24, -24); ctx.lineWidth = 4; ctx.strokeStyle = C.acc; ctx.stroke(); ctx.restore(); }
      if (!photo(ctx, im, sl.pic, W - 580, 150, 520, 800, function () { arch(0, 0); })) { ctx.save(); arch(0, 0); ctx.fillStyle = '#e3d8c6'; ctx.fill(); ctx.restore(); placeholder(ctx, W - 560, 500, 480, 120, 20, '📷 Add a photo'); }
      var pill = (t1 + ' ' + t2).trim(); ctx.font = F(800, 26, INTER); if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; var pw = ctx.measureText(pill).width + 52; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      FIX = false; if (pill && on('pill')) { rr(ctx, 64, 96, pw, 56, 28); ctx.fillStyle = C.acc; ctx.fill(); text(ctx, [pill], { x: 90, y: 110, size: 26, fam: INTER, w: 800, color: '#fff', ls: 3 }); }
      FIX = FIXON; var itf = fit(ctx, vv(sl, 'intro', 'Meet'), '500 italic', PLAY, 410, 64, 34, 2); var y = text(ctx, itf.lines, { x: 64, y: 210, size: itf.s, lh: 1.1, fam: PLAY, w: '500 italic', color: C.acc });
      var nf = fit(ctx, name, 700, PLAY, 400, 112, 50, 4); y = text(ctx, nf.lines, { x: 64, y: y + 10, size: nf.s, lh: 1.02, fam: PLAY, w: 700, color: C.deep });
      var meta = parts.length ? parts.map(function (p) { return /verified/i.test(p) ? '✓ Verified on Auntie Tobi' : p; }) : [];
      meta.forEach(function (m, k) { text(ctx, [m], { x: 64, y: Math.max(y + 40, 760) + k * 48, size: 32, fam: INTER, w: k ? 500 : 800, color: k ? C.sub : C.deep }); });
      FIX = false; if (!on('bar')) return; ctx.fillStyle = C.deep; ctx.fillRect(0, H - 300, W, 300);
      text(ctx, fit(ctx, ls[1] || '', 800, INTER, W - 128, 40, 28, 1).lines, { x: 64, y: H - 244, size: fit(ctx, ls[1] || '', 800, INTER, W - 128, 40, 28, 1).s, fam: INTER, w: 800, color: '#fff' });
      chips(ctx, (ls[2] || '').split('•'), 64, H - 160, W - 128, C.chip, C.tint);
      return;
    }
    if (d === 3) {   // Black & Gold
      pfill(ctx, '#0b0b0b'); if (on('frame')) { ctx.strokeStyle = C.gold; ctx.lineWidth = 3; rr(ctx, 36, 36, W - 72, H - 72, 8); ctx.stroke(); }
      text(ctx, [(t1 + ' ' + t2).toUpperCase()], { x: W / 2, y: 84, size: 46, fam: BEBAS, color: C.gold2, align: 'center', ls: 12 });
      ctx.save(); if (on('ring')) { ctx.beginPath(); ctx.arc(W / 2, 455, 311, 0, 7); ctx.fillStyle = C.gold; ctx.fill(); } ctx.beginPath(); ctx.arc(W / 2, 455, 305, 0, 7); ctx.fillStyle = BGC || '#0b0b0b'; ctx.fill(); ctx.restore();
      if (!photo(ctx, im, sl.pic, W / 2 - 295, 160, 590, 590, function () { ctx.beginPath(); ctx.arc(W / 2, 455, 295, 0, 7); })) placeholder(ctx, W / 2 - 240, 400, 480, 110, 20, '📷 Add a photo', true);
      var bf = fit(ctx, kick.toUpperCase(), 400, BEBAS, W - 240, 150, 64, 1);
      text(ctx, bf.lines, { x: W / 2, y: 820 + (150 - bf.s) / 2, size: bf.s, fam: BEBAS, align: 'center', grad: [C.goldA, C.goldB], ls: 6 });
      var nf3 = fit(ctx, name, 700, PLAY, W - 160, 68, 40, 1); text(ctx, nf3.lines, { x: W / 2, y: 975, size: nf3.s, fam: PLAY, w: 700, color: '#fff', align: 'center' });
      text(ctx, [ls[0] || ''].map(function (t) { return t.replace(/Verified/i, '✓ Verified'); }), { x: W / 2, y: 1080, size: 32, fam: INTER, w: 700, color: C.gold2, align: 'center' });
      text(ctx, ls.slice(1, 3), { x: W / 2, y: 1128, size: 32, lh: 1.5, fam: INTER, w: 500, color: C.goldText, align: 'center' });
      return;
    }
    if (d === 4) {   // Naija Split
      pfill(ctx, C.panel);
      if (!photo(ctx, im, sl.pic, 0, 0, 560, H)) { ctx.fillStyle = '#cfd8d3'; ctx.fillRect(0, 0, 560, H); placeholder(ctx, 60, 600, 440, 120, 20, '📷 Add a photo'); }
      if (on('stripe')) { ctx.fillStyle = '#fff'; ctx.fillRect(560, 0, 22, H); }
      var k4 = fit(ctx, kick.toUpperCase(), 800, INTER, 300, 26, 14, 1); text(ctx, k4.lines, { x: 640, y: 92, size: k4.s, fam: INTER, w: 800, color: C.panelInk, ls: 2 });
      text(ctx, [t1.toUpperCase()], { x: 640, y: 140, size: fit(ctx, t1.toUpperCase(), 400, BEBAS, 400, 96, 50, 1).s, fam: BEBAS, color: '#fff', ls: 10 });
      var sp = splitWord(t2.toUpperCase()); var tf = 178; ctx.font = F(400, tf, ANTON); while (tf > 90 && sp.some(function (p) { return ctx.measureText(p).width > 410; })) { tf -= 4; ctx.font = F(400, tf, ANTON); }
      var y4 = text(ctx, sp, { x: 634, y: 236, size: tf, lh: 0.86, fam: ANTON, color: C.deep2 });
      var nf4 = fit(ctx, name, 800, INTER, 390, 62, 40, 3); y4 = text(ctx, nf4.lines, { x: 640, y: Math.max(y4 + 50, 640), size: nf4.s, lh: 1.08, fam: INTER, w: 800, color: '#fff' });
      ctx.font = F(500, 31, INTER); text(ctx, wrap(ctx, ls.map(function (t) { return t.replace(/\s*•\s*Verified/i, ''); }).join('\n'), 390).slice(0, 7), { x: 640, y: y4 + 30, size: 31, lh: 1.5, fam: INTER, w: 500, color: C.panelText });
      if (ver && on('stamp')) { ctx.save(); ctx.translate(515, 1155); ctx.rotate(-0.17); ctx.beginPath(); ctx.arc(0, 0, 115, 0, 7); ctx.fillStyle = C.deep2; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 107, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.fillStyle = C.panel; ctx.textAlign = 'center'; ctx.font = F(800, 64, INTER); ctx.fillText('✓', 0, -12); ctx.font = F(800, 28, INTER); ctx.fillText(tx('st1', 'VERIFIED'), 0, 34); ctx.fillText(tx('st2', 'BUSINESS'), 0, 66); ctx.restore(); }
      if (on('find')) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(640, H - 160, 390, 3); }
      text(ctx, [tx('f1', 'Find them on Auntie Tobi'), tx('f2', 'auntietobi.co.uk/directory')], { x: 640, y: H - 136, size: 28, lh: 1.4, fam: INTER, w: 700, color: '#fff' });
      return;
    }
    if (d === 6) {   // Polaroid
      pfill(ctx, '#efe3cf'); dots(ctx, 'rgba(216,199,168,.6)');
      FIX = false; ctx.save(); ctx.translate(620, 560); ctx.rotate(0.07); ctx.shadowColor = 'rgba(60,40,10,.25)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 20; ctx.fillStyle = '#fff'; ctx.fillRect(-320, -410, 640, 820); ctx.shadowColor = 'transparent';
      if (!photo(ctx, im, sl.pic, -290, -380, 580, 640)) placeholder(ctx, -290, -380, 580, 640, 0, '📷 Add a photo');
      text(ctx, [tx('cap', cat || name)], { x: 0, y: 296, size: 46, fam: PLAY, w: '500 italic', color: '#3a2a14', align: 'center' }); ctx.restore();
      if (on('tape')) { ctx.save(); ctx.translate(620, 150); ctx.rotate(-0.1); ctx.fillStyle = C.lineA55; ctx.fillRect(-100, -28, 200, 56); ctx.restore(); }
      if (on('sticker')) { ctx.save(); ctx.translate(210, 240); ctx.rotate(-0.21); ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(0, 0, 150, 0, 7); ctx.fillStyle = C.acc; ctx.fill(); ctx.shadowColor = 'transparent';
      text(ctx, [t1.toUpperCase()], { x: 0, y: -80, size: 22, fam: INTER, w: 800, color: '#fff', align: 'center', ls: 3 }); text(ctx, splitWord(t2.toUpperCase()), { x: 0, y: -46, size: 64, lh: 0.95, fam: ANTON, color: '#fff', align: 'center' }); ctx.restore(); }
      FIX = FIXON; var nf6 = fit(ctx, ((vv(sl, 'intro', 'Meet').split(' ')[0]) + ' ' + name).trim(), 700, PLAY, 560, 72, 44, 3); var y6 = H - 80 - 2 * 45 - nf6.lines.length * nf6.s * 1.02;
      y6 = text(ctx, nf6.lines, { x: 70, y: y6 - 20, size: nf6.s, lh: 1.02, fam: PLAY, w: 700, color: '#2d2213' });
      text(ctx, [ls[0] || '', ls[2] || ls[1] || ''].filter(Boolean).map(function (t) { return t.replace(/Verified/i, '✓ Verified'); }), { x: 70, y: y6 + 14, size: 30, lh: 1.5, fam: INTER, w: 500, color: '#5a4a33' });
      return;
    }
    // designs 1, 5, 7, 8 — a cut-out person can stand in front of the title
    if (d === 1) pglow(ctx, C.d0, C.d1, C.d2);
    else if (d === 5) pglow(ctx, '#3a3a3a', '#1c1c1c', '#0d0d0d', 0.4);
    else if (d === 7 && BGC) pglow(ctx, 0, 0, 0, 0.4);
    else if (d === 7) { var g7 = ctx.createLinearGradient(0, 0, W * 0.4, H); g7.addColorStop(0, '#0d1b2e'); g7.addColorStop(1, '#061020'); ctx.fillStyle = g7; ctx.fillRect(0, 0, W, H); }
    else pfill(ctx, '#fff');
    var flat = im && !cut, front = sl.tf === 'front';   // ⬆️ big words in front of the person (or behind, the default)   // an ordinary photo: full-bleed behind the words (1, 5, 7) or in the circle (8)
    if (flat && d !== 8) { photo(ctx, im, sl.pic, 0, 0, W, H); var sh = ctx.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(0.35, 'rgba(0,0,0,.15)'); sh.addColorStop(0.6, 'rgba(0,0,0,.2)'); sh.addColorStop(1, 'rgba(0,0,0,.85)'); ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H); }
    if (d === 1) {
      ctx.save(); ctx.globalAlpha = 0.35; var gl = ctx.createRadialGradient(W + 90, 730, 10, W + 90, 730, 230); gl.addColorStop(0, '#f3e6c4'); gl.addColorStop(1, 'rgba(243,230,196,0)'); ctx.fillStyle = gl; ctx.fillRect(W - 300, 480, 300, 500); ctx.restore();
      ctx.font = F(400, 44, BEBAS); if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; var kw = Math.min(ctx.measureText(kick.toUpperCase()).width, W - 260); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      text(ctx, [kick.toUpperCase()], { x: W / 2, y: 44, size: fit(ctx, kick.toUpperCase(), 400, BEBAS, W - 260, 44, 28, 1).s, fam: BEBAS, color: '#fff', align: 'center', ls: 3 });
      if (on('kline') && kick) { ctx.fillStyle = C.lineSoft; ctx.fillRect(W / 2 - kw / 2 - 106, 66, 80, 3); ctx.fillRect(W / 2 + kw / 2 + 26, 66, 80, 3); }
      var w1 = function () { bigWord(ctx, t1, 92, 250, [C.lime, C.t1b]); bigWord(ctx, t2, 310, 268, [C.t2a, C.t2b]); };
      if (cut && front) { cutout(ctx, im, sl.pic, { x: 0, y: 0, w: W }); w1(); } else { w1(); if (cut) cutout(ctx, im, sl.pic, { x: 0, y: 0, w: W }); else if (!im) placeholder(ctx, 300, 640, 480, 110, 20, '📷 Add a photo', true); }
      if (on('info')) infoCard(ctx, name, ls, { x: 66, y: H - 62, w: W - 132, stroke: C.line, fill: C.card, glow: C.lineA, mag: on('mag') ? C.line : null });
      return;
    }
    if (d === 5) {
      var w5 = function () { text(ctx, [t2.toUpperCase()], { x: W / 2, y: 78, size: fit(ctx, t2.toUpperCase(), 400, ANTON, W - 40, 230, 120, 1).s, fam: ANTON, color: '#fff', align: 'center', ls: 4 }); };
      if (cut && front) { cutout(ctx, im, sl.pic, { x: 0, y: 100, w: W }); w5(); } else { w5(); if (cut) cutout(ctx, im, sl.pic, { x: 0, y: 100, w: W }); else if (!im) placeholder(ctx, 300, 600, 480, 110, 20, '📷 Add a photo', true); }
      text(ctx, [tx('club', 'AUNTIE TOBI · BUSINESS CLUB')], { x: 60, y: 30, size: 24, fam: INTER, w: 800, color: '#fff', ls: 3, shadow: 'rgba(0,0,0,.6)' });
      text(ctx, [tx('month', monthTag())], { x: W - 60, y: 30, size: 24, fam: INTER, w: 800, color: C.lime, align: 'right', ls: 3, shadow: 'rgba(0,0,0,.6)' });
      var side = on('side') ? [[tx('lw', 'WHAT'), cat], [tx('lb', 'BASED IN'), town], [tx('lsv', 'SERVICES'), (ls[2] || '').replace(/\s*•\s*/g, ' · ')]].filter(function (x) { return x[1]; }) : [], sy = 470;
      side.forEach(function (x) { text(ctx, [x[0]], { x: 60, y: sy, size: 24, fam: INTER, w: 500, color: C.lime, ls: 2, shadow: 'rgba(0,0,0,.7)' }); ctx.font = F(800, 34, INTER); var wl = wrap(ctx, x[1], 300).slice(0, 3); sy = text(ctx, wl, { x: 60, y: sy + 32, size: 34, lh: 1.15, fam: INTER, w: 800, color: '#fff', shadow: 'rgba(0,0,0,.7)' }) + 34; });
      var nf5 = fit(ctx, name.toUpperCase(), 400, ANTON, W - 120, 120, 64, 2); var ny = H - 70 - 50 - nf5.lines.length * nf5.s * 0.95;
      text(ctx, nf5.lines, { x: 60, y: ny, size: nf5.s, lh: 0.95, fam: ANTON, color: C.lime, shadow: 'rgba(0,0,0,.5)' });
      text(ctx, [ver ? tx('ver', '✓ Verified on Auntie Tobi') : (ls[1] || '')], { x: 60, y: H - 108, size: 32, fam: INTER, w: 700, color: '#fff', shadow: 'rgba(0,0,0,.7)' });
      return;
    }
    if (d === 7) {
      text(ctx, [kick.toUpperCase()], { x: W / 2, y: 70, size: fit(ctx, kick.toUpperCase(), 800, INTER, W - 120, 28, 18, 1).s, fam: INTER, w: 800, color: '#fff', align: 'center', ls: 8 });
      var w7 = function () { [[t1, 150], [t2, 420]].forEach(function (x) { var u = x[0].toUpperCase(), f7 = fit(ctx, u, 400, ANTON, W - 20, 300, 140, 1); text(ctx, [u], { x: W / 2, y: x[1] + (300 - f7.s) * 0.4, size: f7.s, fam: ANTON, align: 'center', stroke: [C.lime, 4], ls: 2 }); }); };
      if (!(cut && front)) w7();
      if (!flat) { var b7 = ctx.createRadialGradient(W / 2, 680, 10, W / 2, 680, 350); b7.addColorStop(0, C.acc); b7.addColorStop(1, 'rgba(31,138,76,0)'); ctx.fillStyle = b7; ctx.fillRect(0, 300, W, 760); }
      if (cut) cutout(ctx, im, sl.pic, { x: 0, y: 40, w: W }); else if (!im) placeholder(ctx, 300, 640, 480, 110, 20, '📷 Add a photo', true);
      if (cut && front) w7();
      FIX = false; if (!on('card')) return; ctx.fillStyle = '#fff'; rr(ctx, 60, H - 60 - 170, W - 120, 170, 28); ctx.fill();
      var vw = 0, v7 = tx('ver7', '✓ Verified'); if (ver && v7) { ctx.font = F(800, 26, INTER); vw = ctx.measureText(v7).width + 44; rr(ctx, W - 96 - vw, H - 60 - 85 - 28, vw, 56, 28); ctx.fillStyle = C.lime; ctx.fill(); text(ctx, [v7], { x: W - 96 - vw / 2, y: H - 60 - 85 - 15, size: 26, fam: INTER, w: 800, color: '#0d1b2e', align: 'center' }); }
      var nf7 = fit(ctx, name, 800, INTER, W - 200 - vw, 52, 34, 1); text(ctx, nf7.lines, { x: 96, y: H - 60 - 140, size: nf7.s, fam: INTER, w: 800, color: '#0d1b2e' });
      text(ctx, [[cat, town].filter(Boolean).join(' • ') || (ls[1] || '')], { x: 96, y: H - 60 - 62, size: 28, fam: INTER, w: 600, color: '#45536b' });
      return;
    }
    // d === 8 · Minimal White
    text(ctx, [(t1 + ' ' + t2).toUpperCase()], { x: W / 2, y: 80, size: 26, fam: INTER, w: 800, color: C.acc, align: 'center', ls: 10 });
    var i8 = fit(ctx, vv(sl, 'intro', 'Meet this business'), 700, PLAY, W - 140, 64, 40, 1); text(ctx, i8.lines, { x: W / 2, y: 126, size: i8.s, fam: PLAY, w: 700, color: C.inkDeep, align: 'center' });
    if (on('circle')) { ctx.beginPath(); ctx.arc(W / 2, 600, 350, 0, 7); ctx.fillStyle = C.tint; ctx.fill(); }
    if (cut) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 930); ctx.clip(); cutout(ctx, im, sl.pic, { x: 0, y: 70, w: W }); ctx.restore(); }
    else if (im) photo(ctx, im, sl.pic, W / 2 - 330, 270, 660, 660, function () { ctx.beginPath(); ctx.arc(W / 2, 600, 330, 0, 7); });
    else placeholder(ctx, W / 2 - 240, 545, 480, 110, 20, '📷 Add a photo');
    var nf8 = fit(ctx, name, 800, INTER, W - 120, 66, 40, 1); text(ctx, nf8.lines, { x: W / 2, y: 960, size: nf8.s, fam: INTER, w: 800, color: C.inkDeep, align: 'center' });
    text(ctx, [ls[1] || '', [town, (ls[2] || '').split('•').slice(0, 2).map(function (x) { return x.trim(); }).join(' • ')].filter(Boolean).join(' • ')].filter(Boolean), { x: W / 2, y: 1048, size: 32, lh: 1.5, fam: INTER, w: 500, color: C.sub2, align: 'center' });
    FIX = false; var vt = tx('ver8', '✓ Verified on Auntie Tobi'); if (ver && vt) { ctx.font = F(800, 26, INTER); var vw8 = ctx.measureText(vt).width + 48; rr(ctx, W / 2 - vw8 / 2, 1170, vw8, 54, 27); ctx.fillStyle = C.acc; ctx.fill(); text(ctx, [vt], { x: W / 2, y: 1183, size: 26, fam: INTER, w: 800, color: '#fff', align: 'center' }); }
  }
  function bigWord(ctx, w, y, size, grad) { var u = String(w || '').toUpperCase(), f = fit(ctx, u, 400, ANTON, W - 30, size, 120, 1); text(ctx, [u], { x: W / 2, y: y + (size - f.s) * 0.5, size: f.s, lh: 0.86, fam: ANTON, align: 'center', grad: grad, ls: -2 }); }
  function chips(ctx, items, x, y, maxW, stroke, ink) {
    var cx = x, cy = y; ctx.font = F(700, 28, INTER);
    items.map(function (t) { return t.trim(); }).filter(Boolean).forEach(function (t) { var w = ctx.measureText(t).width + 48; if (cx + w > x + maxW) { cx = x; cy += 66; } rr(ctx, cx, cy, w, 52, 26); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.fillText(t, cx + 24, cy + 36); cx += w + 14; });
  }
  function infoCard(ctx, name, ls, o) {
    var f0 = FIX; FIX = false; ctx.font = F(500, 34, INTER); var body = [], mw = o.w - 80; ls.slice(0, 3).forEach(function (l) { wrap(ctx, l, mw).forEach(function (x) { body.push(x); }); }); body = body.slice(0, 4);
    var nf = fit(ctx, name, 800, INTER, o.w - 170, 58, 36, 1), h = 28 + nf.s * 1.1 + 10 + body.length * 34 * 1.36 + 30, y = o.y - h;
    ctx.save(); ctx.shadowColor = o.glow; ctx.shadowBlur = 40; rr(ctx, o.x, y, o.w, h, 30); ctx.fillStyle = o.fill; ctx.fill(); ctx.restore();
    rr(ctx, o.x, y, o.w, h, 30); ctx.lineWidth = 5; ctx.strokeStyle = o.stroke; ctx.stroke();
    if (o.mag) magnifier(ctx, o.x + o.w - 102, y + 30, 64, o.mag);
    var yy = text(ctx, nf.lines, { x: o.x + 40, y: y + 28, size: nf.s, lh: 1.1, fam: INTER, w: 800, color: '#fff' });
    text(ctx, body, { x: o.x + 40, y: yy + 10, size: 34, lh: 1.36, fam: INTER, w: 500, color: '#fff' }); FIX = f0;
  }

  // ── inner slide themes (one for each cover; "classic" = theme 1) ──
  function themesFor(C) { return {
    1: { bg: function (ctx) { pglow(ctx, C.d0, C.d1, C.d2, 0.3); }, dark: true, kick: { fam: BEBAS, size: 44, color: C.line, ls: 4 }, title: { fam: ANTON, size: 132, grad: [C.lime, C.t1b], caps: true, lh: 0.92 },
      ink: '#fff', sub: C.onDark, card: { fill: 'rgba(255,255,255,.06)', stroke: C.lineA }, icon: { bg: C.line, ink: C.iconInk }, acc: C.line, accInk: C.accInk, btn: [C.lime, C.t1b], foot: 'rgba(255,255,255,.7)', big: { fam: ANTON, grad: [C.lime, C.t1b] }, quoteFam: PLAY },
    2: { bg: function (ctx) { pfill(ctx, '#f6efe3'); }, dark: false, kick: { pill: C.acc, fam: INTER, w: 800, size: 24, color: '#fff', ls: 3 }, title: { fam: PLAY, w: 700, size: 104, color: C.deep, lh: 1.0, italLast: C.acc },
      ink: C.deep, sub: C.sub, card: { fill: '#fff', stroke: '#e3d8c6' }, icon: { bg: C.tint, ink: C.deep }, acc: C.acc, accInk: '#fff', btn: [C.acc, C.acc], foot: 'rgba(18,61,42,.7)', big: { fam: PLAY, w: 700, color: C.acc }, quoteFam: PLAY },
    3: { bg: function (ctx) { pfill(ctx, '#0b0b0b'); ctx.strokeStyle = C.gold; ctx.lineWidth = 3; rr(ctx, 36, 36, W - 72, H - 72, 8); ctx.stroke(); }, dark: true, center: true, kick: { fam: BEBAS, size: 44, color: C.gold2, ls: 12 },
      title: { fam: BEBAS, size: 150, grad: [C.goldA, C.goldB], caps: true, lh: 0.95, ls: 5 }, ink: '#fff', sub: C.goldText, card: { fill: '#141414', stroke: C.goldDim }, icon: { bg: C.gold, ink: '#111' }, acc: C.gold, accInk: '#111', btn: [C.goldA, C.goldB], foot: 'rgba(232,220,192,.7)', big: { fam: BEBAS, grad: [C.goldA, C.goldB] }, quoteFam: PLAY, mx: 110 },
    4: { bg: function (ctx) { pfill(ctx, C.panel); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 60, H); }, dark: true, mx: 120, kick: { fam: INTER, w: 800, size: 26, color: C.panelInk, ls: 5 }, title: { fam: ANTON, size: 150, color: C.deep2, caps: true, lh: 0.88 },
      ink: '#fff', sub: C.panelText, card: { fill: 'rgba(255,255,255,.12)', stroke: 'rgba(255,255,255,.35)' }, icon: { bg: '#fff', ink: C.panel }, acc: '#fff', accInk: C.panel, btn: ['#ffffff', '#ffffff'], foot: 'rgba(255,255,255,.75)', big: { fam: ANTON, color: C.deep2 }, quoteFam: PLAY },
    5: { bg: function (ctx) { pglow(ctx, '#333333', '#1c1c1c', '#0d0d0d', 0.3); }, dark: true, kick: { fam: INTER, w: 800, size: 24, color: C.lime, ls: 3, text: 'AUNTIE TOBI · SPOTLIGHT' }, title: { fam: ANTON, size: 170, color: '#fff', caps: true, lh: 0.9 },
      ink: '#fff', sub: '#d9d9d9', card: { line: 'rgba(255,255,255,.2)' }, icon: { bg: C.lime, ink: '#111' }, acc: C.lime, accInk: '#111', btn: [C.lime, C.lime], foot: 'rgba(255,255,255,.7)', big: { fam: ANTON, color: C.lime }, quoteFam: PLAY, mx: 64 },
    6: { bg: function (ctx) { pfill(ctx, '#efe3cf'); dots(ctx, 'rgba(216,199,168,.6)'); ctx.save(); ctx.translate(W - 165, 165); ctx.rotate(-0.21); ctx.beginPath(); ctx.arc(0, 0, 95, 0, 7); ctx.fillStyle = C.acc; ctx.fill(); text(ctx, ['SPOT', 'LIGHT'], { x: 0, y: -46, size: 44, lh: 0.95, fam: ANTON, color: '#fff', align: 'center' }); ctx.restore(); },
      dark: false, noKick: true, title: { fam: PLAY, w: 700, size: 100, color: '#2d2213', lh: 1.02, maxW: 700 }, ink: '#2d2213', sub: '#5a4a33', card: { fill: '#fff', shadow: 'rgba(60,40,10,.14)', tilt: true }, icon: { bg: C.tint, ink: '#2d2213' }, acc: C.acc, accInk: '#fff', btn: [C.acc, C.acc], foot: 'rgba(45,34,19,.7)', big: { fam: PLAY, w: 700, color: C.acc }, quoteFam: PLAY, mx: 70, ty: 150 },
    7: { bg: function (ctx) { if (BGC) return pglow(ctx, 0, 0, 0, 0.4); var g = ctx.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, '#0d1b2e'); g.addColorStop(1, '#061020'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }, dark: true, kick: { fam: INTER, w: 800, size: 26, color: '#fff', ls: 8 },
      title: { fam: ANTON, size: 170, stroke: [C.lime, 4], caps: true, lh: 0.88 }, ink: '#0d1b2e', sub: '#45536b', onDark: '#fff', subDark: '#c9d4e5', card: { fill: '#fff' }, icon: { bg: C.lime, ink: '#0d1b2e' }, acc: C.lime, accInk: '#0d1b2e', btn: [C.lime, C.lime], foot: 'rgba(255,255,255,.7)', big: { fam: ANTON, stroke: [C.lime, 5] }, quoteFam: PLAY, mx: 70 },
    8: { bg: function (ctx) { pfill(ctx, '#fff'); ctx.beginPath(); ctx.arc(150, H + 90, 350, 0, 7); ctx.fillStyle = C.tint; ctx.fill(); }, dark: false, center: true, kick: { fam: INTER, w: 800, size: 26, color: C.acc, ls: 10 },
      title: { fam: PLAY, w: 700, size: 96, color: C.inkDeep, lh: 1.02 }, ink: C.inkDeep, sub: C.sub2, card: { fill: '#fff', stroke: C.tintLine }, icon: { bg: C.acc, ink: '#fff' }, acc: C.acc, accInk: '#fff', btn: [C.acc, C.acc], foot: 'rgba(15,42,28,.6)', big: { fam: PLAY, w: 700, color: C.acc }, quoteFam: PLAY, mx: 150 }
  }; }

  function inner(ctx, car, i, sl, P) {
    var S = spotOf(car), C = palOf(car), TH = themesFor(C), T = TH[S.inner === 'classic' ? 1 : S.design] || TH[1], L = T.mx || 80, R = W - (T.mx || 80), CW = R - L, ctr = !!T.center;
    BGC = bgOf(car); DARK = C.inkDeep; FIX = false; if (BGC) bgTheme(T);
    var type = TYPES[sl.st] ? sl.st : 'A', D = TYPES[type], body = sl.body == null ? D[2] : sl.body, ex = Object.assign({}, EXDEF[type] || {}, pick(sl, EXTRA[type] || [])), ink = T.onDark || T.ink, sub = T.subDark || T.sub;
    T.bg(ctx);
    // kicker + title
    var kick = txP(sl, 'kick', S.ik != null ? S.ik : ((T.kick && T.kick.text) || 'BUSINESS SPOTLIGHT')), y = 70;
    if (!T.noKick && kick) {
      if (T.kick.pill) { ctx.font = F(800, T.kick.size, INTER); if ('letterSpacing' in ctx) ctx.letterSpacing = T.kick.ls + 'px'; var pw = ctx.measureText(kick).width + 44; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; rr(ctx, ctr ? W / 2 - pw / 2 : L, 76, pw, 50, 25); ctx.fillStyle = T.kick.pill; ctx.fill(); text(ctx, [kick], { x: ctr ? W / 2 : L + 22, y: 88, size: T.kick.size, fam: INTER, w: 800, color: T.kick.color, ls: T.kick.ls, align: ctr ? 'center' : 'left' }); }
      else text(ctx, [kick], { x: ctr ? W / 2 : L, y: y, size: T.kick.size, fam: T.kick.fam, w: T.kick.w || 400, color: T.kick.color, ls: T.kick.ls, align: ctr ? 'center' : 'left' });
    }
    var tt = T.title, head = sl.heading == null ? D[1] : sl.heading; if (tt.caps) head = head.toUpperCase();
    var tf = fit(ctx, head, tt.w || 400, tt.fam, tt.maxW || CW, tt.size * (Number(sl.hs) || 1), 54, 2);
    var ty = T.ty || (T.kick && T.kick.pill ? 160 : 130);
    var tb = text(ctx, tf.lines, { x: ctr ? W / 2 : L, y: ty, size: tf.s, lh: tt.lh, fam: tt.fam, w: tt.w || 400, color: tt.color, grad: tt.grad, stroke: tt.stroke, ls: tt.ls || 0, align: ctr ? 'center' : 'left' });
    var top = Math.max(tb + 60, 430), bot = H - 130, ls = lines(body), bs = Number(sl.bs) || 1;
    var foot = function () { var nm = txP(sl, 'fl', S.fl != null ? S.fl : (coverOf(car).heading || '')), hd = txP(sl, 'fr', S.fr != null ? S.fr : '@auntietobi_uk'); ctx.save(); ctx.font = F(700, 26, INTER); ctx.fillStyle = T.foot; ctx.textAlign = 'left'; ctx.fillText(nm, L, H - 56); ctx.textAlign = 'right'; ctx.fillText(hd, R, H - 56); ctx.restore(); };
    var pic = function (k) { var p = sl[k]; return p && p.img ? P(p.img) : null; };
    // card rows with icon circles (A, N) / plain rows
    var rows = function (items, o) {
      o = o || {}; var n = items.length; if (!n) return;
      var gap = 24, rh = clamp(Math.floor((bot - top - gap * (n - 1)) / n), 90, o.max || 130), fs = clamp(rh * 0.36, 30, 44) * bs, yy = top;
      items.forEach(function (it, k) {
        var e = emo(it), ic = e[0] || (o.num ? String(k + 1) : '•'), tx = e[1];
        ctx.save(); if (T.card.tilt) { ctx.translate(W / 2, yy + rh / 2); ctx.rotate(k % 2 ? 0.015 : -0.015); ctx.translate(-W / 2, -(yy + rh / 2)); }
        if (!onP(sl, 'cards')) { /* no box */ }
        else if (T.card.line) { ctx.fillStyle = T.card.line; ctx.fillRect(L, yy + rh - 2, CW, 2); }
        else { if (T.card.shadow) { ctx.shadowColor = T.card.shadow; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; } rr(ctx, L, yy, CW, rh, 24); ctx.fillStyle = T.card.fill; ctx.fill(); ctx.shadowColor = 'transparent'; if (T.card.stroke) { ctx.lineWidth = 2; ctx.strokeStyle = T.card.stroke; ctx.stroke(); } }
        var cx = T.card.line ? L + 36 : L + 34 + 36, cy = yy + rh / 2;
        var icOn = onP(sl, 'ico'); if (icOn) { ctx.beginPath(); ctx.arc(cx, cy, 36, 0, 7); ctx.fillStyle = T.icon.bg; ctx.fill();
        ctx.fillStyle = T.icon.ink; ctx.textAlign = 'center'; ctx.font = F(800, ic.length > 2 ? 34 : 38, INTER); ctx.fillText(ic, cx, cy + 13); }
        ctx.font = F(700, fs, INTER); var tl = wrap(ctx, tx, CW - (cx - L) - 80).slice(0, 2);
        text(ctx, tl, { x: icOn ? cx + 62 : cx - 10, y: cy - (tl.length * fs * 1.15) / 2 - 2, size: fs, lh: 1.15, fam: INTER, w: 700, color: T.card.fill && !T.card.line && onP(sl, 'cards') ? T.ink : ink });
        ctx.restore(); yy += rh + gap;
      });
    };
    var onCardInk = T.card.fill && !T.card.line ? T.ink : ink;
    if (type === 'A' || type === 'N') { rows(ls.slice(0, type === 'N' ? 4 : 5)); }
    else if (type === 'B' || type === 'J' || type === 'M' || type === 'Q') {
      var ph = bot - top;
      if (type === 'B') { var gw = (CW - 20) / 2, gh = (ph - 20) / 2; [['pic', L, top, gw, ph, 'Their best photo'], ['pic2', L + gw + 20, top, gw, gh, 'Photo 2'], ['pic3', L + gw + 20, top + gh + 20, gw, gh, 'Photo 3']].forEach(function (b) { var im = pic(b[0]); if (!photo(ctx, im, sl[b[0]], b[1], b[2], b[3], b[4], function () { rr(ctx, b[1], b[2], b[3], b[4], 24); })) placeholder(ctx, b[1], b[2], b[3], b[4], 24, '📷 ' + b[5], T.dark); }); }
      else if (type === 'J') { var hw = (CW - 16) / 2; [['pic', L, txP(sl, 'lb1', 'BEFORE'), T.acc, T.accInk], ['pic2', L + hw + 16, txP(sl, 'lb2', 'AFTER'), '#fff', '#111']].forEach(function (b) { var im = pic(b[0]); if (!photo(ctx, im, sl[b[0]], b[1], top, hw, ph, function () { rr(ctx, b[1], top, hw, ph, 26); })) placeholder(ctx, b[1], top, hw, ph, 26, '📷 Photo', T.dark); if (b[2]) { ctx.font = F(800, 28, INTER); var lw = ctx.measureText(b[2]).width + 40; rr(ctx, b[1] + 22, top + 22, lw, 50, 25); ctx.fillStyle = b[3]; ctx.fill(); text(ctx, [b[2]], { x: b[1] + 42, y: top + 33, size: 28, fam: INTER, w: 800, color: b[4] }); } }); }
      else if (type === 'M') {
        var imM = pic('pic');
        if (imM) { ctx.save(); photo(ctx, imM, sl.pic, 0, 0, W, H); var shM = ctx.createLinearGradient(0, 0, 0, H); shM.addColorStop(0, 'rgba(0,0,0,.7)'); shM.addColorStop(0.35, 'rgba(0,0,0,0)'); shM.addColorStop(0.55, 'rgba(0,0,0,0)'); shM.addColorStop(1, 'rgba(0,0,0,.9)'); ctx.fillStyle = shM; ctx.fillRect(0, 0, W, H); ctx.restore(); text(ctx, [kick], { x: ctr ? W / 2 : L, y: 70, size: 44, fam: BEBAS, color: T.acc === '#fff' ? C.lime : T.acc, ls: 4, align: ctr ? 'center' : 'left' }); text(ctx, tf.lines, { x: ctr ? W / 2 : L, y: ty, size: tf.s, lh: tt.lh, fam: tt.fam, w: tt.w || 400, color: '#fff', ls: tt.ls || 0, align: ctr ? 'center' : 'left' }); }
        else placeholder(ctx, L, top, CW, ph - 200, 26, '📷 Add a behind-the-scenes photo', T.dark);
        var cy0 = H - 190; ctx.font = F(700, 44 * bs, INTER); var cl = wrap(ctx, body, CW).slice(0, 3); var ch = cl.length * 44 * bs * 1.3;
        text(ctx, [ex.sub || ''], { x: L, y: cy0 - ch - 46, size: 30, fam: BEBAS, color: imM ? C.line : T.acc, ls: 4 });
        text(ctx, cl, { x: L, y: cy0 - ch, size: 44 * bs, lh: 1.3, fam: INTER, w: 700, color: imM ? '#fff' : ink });
        foot(); return { over: false };
      }
      else { var imQ = pic('pic'), qh = ph; if (!photo(ctx, imQ, sl.pic, L, top, CW, qh, function () { rr(ctx, L, top, CW, qh, 34); })) placeholder(ctx, L, top, CW, qh, 34, '📷 Add a photo', T.dark);
        ctx.save(); rr(ctx, L, top, CW, qh, 34); ctx.clip(); var gq = ctx.createLinearGradient(0, top + qh - 320, 0, top + qh); gq.addColorStop(0, 'rgba(2,20,9,0)'); gq.addColorStop(1, 'rgba(2,20,9,.95)'); ctx.fillStyle = gq; ctx.fillRect(L, top + qh - 320, CW, 320); ctx.restore();
        if (ex.rib) { ctx.font = F(800, 34, INTER); var rw = ctx.measureText(ex.rib || '').width + 80; ctx.beginPath(); ctx.moveTo(L - 10, top + 36); ctx.lineTo(L - 10 + rw - 32, top + 36); ctx.arc(L - 10 + rw - 32, top + 36 + 32, 32, -Math.PI / 2, Math.PI / 2); ctx.lineTo(L - 10, top + 100); ctx.closePath(); ctx.fillStyle = '#ffd23f'; ctx.fill(); text(ctx, [ex.rib || ''], { x: L + 34, y: top + 50, size: 34, fam: INTER, w: 800, color: '#111' }); }
        text(ctx, [ex.sub || ''], { x: L + 40, y: top + qh - 130, size: 50, fam: INTER, w: 800, color: '#fff' }); text(ctx, [body], { x: L + 40, y: top + qh - 66, size: 30, fam: INTER, w: 500, color: C.onDark }); }
      if ((type === 'B' || type === 'J') && body) text(ctx, [body], { x: ctr ? W / 2 : L, y: bot + 12, size: 30, fam: INTER, w: 600, color: sub, align: ctr ? 'center' : 'left' });
    }
    else if (type === 'C' || type === 'O') {
      var it = ls.slice(0, 6).map(pair), rh2 = clamp((bot - top) / Math.max(it.length, 3), 80, 140);
      if (type === 'O') { var oh = it.length * 90 + 48; rr(ctx, L, top, CW, oh, 30); ctx.fillStyle = T.dark ? 'rgba(0,0,0,.25)' : T.card.fill || '#fff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = T.acc; ctx.stroke(); it.forEach(function (p, k) { var yy = top + 24 + k * 90; if (k) { ctx.fillStyle = T.dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.08)'; ctx.fillRect(L + 40, yy, CW - 80, 2); } text(ctx, [p[0]], { x: L + 40, y: yy + 24, size: 36 * bs, fam: INTER, w: 700, color: T.dark ? ink : T.ink }); text(ctx, [p[1]], { x: R - 40, y: yy + 24, size: 36 * bs, fam: INTER, w: 700, color: /request|closed/i.test(p[1]) ? (T.dark ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.4)') : T.acc === '#fff' ? '#fff' : T.acc, align: 'right' }); }); }
      else it.forEach(function (p, k) { var yy = top + k * rh2; ctx.save(); ctx.setLineDash([10, 10]); ctx.strokeStyle = T.dark ? 'rgba(255,255,255,.25)' : 'rgba(0,0,0,.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L, yy + rh2 - 4); ctx.lineTo(R, yy + rh2 - 4); ctx.stroke(); ctx.restore(); text(ctx, [p[0]], { x: L, y: yy + rh2 / 2 - 22, size: 44 * bs, fam: INTER, w: 700, color: ink }); bigText(ctx, T, [p[1] || '£—'], R, yy + rh2 / 2 - 38, 64, 'right'); });
    }
    else if (type === 'D') {
      text(ctx, ['“'], { x: ctr ? W / 2 : L, y: top - 10, size: 220, lh: 0.6, fam: PLAY, w: 700, color: T.acc === '#fff' ? '#fff' : T.acc, align: ctr ? 'center' : 'left' });
      ctx.font = F('500 italic', 64 * bs, PLAY); var ql = wrap(ctx, body, CW).slice(0, 6); text(ctx, ql, { x: ctr ? W / 2 : L, y: top + 140, size: 64 * bs, lh: 1.3, fam: PLAY, w: '500 italic', color: ink, align: ctr ? 'center' : 'left' });
      var imD = pic('pic'), wy = bot - 170; if (imD) { photo(ctx, imD, sl.pic, L, wy, 150, 150, function () { ctx.beginPath(); ctx.arc(L + 75, wy + 75, 75, 0, 7); }); ctx.beginPath(); ctx.arc(L + 75, wy + 75, 75, 0, 7); ctx.lineWidth = 5; ctx.strokeStyle = T.acc; ctx.stroke(); }
      var wx = imD ? L + 178 : L; text(ctx, [coverOf(car).heading || ''], { x: wx, y: wy + 34, size: 40, fam: INTER, w: 800, color: ink }); text(ctx, [ex.sub || ''], { x: wx, y: wy + 86, size: 30, fam: INTER, w: 500, color: sub });
    }
    else if (type === 'E') {
      var imE = pic('pic'), pw2 = 360, ph2 = 470; if (!photo(ctx, imE, sl.pic, L, top, pw2, ph2, function () { rr(ctx, L, top, pw2, ph2, 30); })) placeholder(ctx, L, top, pw2, ph2, 30, '📷 Photo', T.dark); else { rr(ctx, L, top, pw2, ph2, 30); ctx.lineWidth = 5; ctx.strokeStyle = T.acc; ctx.stroke(); }
      var ey = top, ex2 = L + pw2 + 44, ew = R - ex2; ls.slice(0, 3).map(pair).forEach(function (p) { ey = text(ctx, [p[0]], { x: ex2, y: ey, size: 38, fam: INTER, w: 800, color: T.acc === '#fff' ? '#fff' : T.acc }); ctx.font = F(500, 36 * bs, INTER); ey = text(ctx, wrap(ctx, p[1], ew).slice(0, ls.length > 1 ? 5 : 9), { x: ex2, y: ey + 4, size: 36 * bs, lh: 1.42, fam: INTER, w: 500, color: sub }) + 40; });
    }
    else if (type === 'F') {
      var fh = 560; if (onP(sl, 'box')) { ctx.save(); ctx.setLineDash([18, 12]); rr(ctx, L, top + 20, CW, fh, 34); ctx.lineWidth = 5; ctx.strokeStyle = T.acc; ctx.stroke(); ctx.restore(); }
      var bf = fit(ctx, (ex.big || '').toUpperCase(), 400, T.big.fam === PLAY ? PLAY : ANTON, CW - 80, 200, 80, 1); bigText(ctx, T, bf.lines, W / 2, top + 80, bf.s, 'center');
      text(ctx, [body], { x: W / 2, y: top + 80 + bf.s + 20, size: 40, fam: INTER, w: 700, color: ink, align: 'center' });
      if (ex.code) { ctx.font = F(800, 44, INTER); if ('letterSpacing' in ctx) ctx.letterSpacing = '4px'; var cw = ctx.measureText(ex.code).width + 72; if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'; rr(ctx, W / 2 - cw / 2, top + 80 + bf.s + 100, cw, 84, 16); ctx.fillStyle = T.acc; ctx.fill(); text(ctx, [ex.code], { x: W / 2, y: top + 80 + bf.s + 116, size: 44, fam: INTER, w: 800, color: T.accInk, align: 'center', ls: 4 }); }
    }
    else if (type === 'G') {
      var gl = ls.slice(0, 4), gh2 = gl.length * 100 + 60; rr(ctx, L, top, CW, gh2, 30); ctx.fillStyle = T.dark ? 'rgba(0,0,0,.3)' : (T.card.fill || '#fff'); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = T.acc === '#fff' ? '#fff' : T.acc; ctx.stroke();
      gl.forEach(function (l, k) { var e = emo(l); ctx.font = F(700, 40 * bs, INTER); var wl = wrap(ctx, e[1], CW - 170).slice(0, 2); text(ctx, [e[0] || '•'], { x: L + 70, y: top + 40 + k * 100, size: 44, fam: INTER, w: 700, color: ink, align: 'center' }); text(ctx, wl, { x: L + 120, y: top + 40 + k * 100 + (wl.length > 1 ? -18 : 0), size: 40 * bs * (wl.length > 1 ? 0.85 : 1), lh: 1.15, fam: INTER, w: 700, color: T.dark ? ink : T.ink }); });
      if (onP(sl, 'qr')) qrBox(ctx, ex.url || 'https://auntietobi.co.uk/directory', R - 250, Math.min(bot - 300, top + gh2 + 40), txP(sl, 'qc', null));
    }
    else if (type === 'H') {
      ctx.font = F(500, 44 * bs, INTER); var hl = wrap(ctx, body, CW).slice(0, 5); var hy = text(ctx, hl, { x: ctr ? W / 2 : L, y: top + 40, size: 44 * bs, lh: 1.4, fam: INTER, w: 500, color: sub, align: ctr ? 'center' : 'left' });
      var by = Math.max(hy + 70, 830); if (ex.btn) { rr(ctx, L, by, CW, 140, 70); ctx.fillStyle = gradFill(ctx, by, by + 140, T.btn[0], T.btn[1]); ctx.fill(); }
      var bt = fit(ctx, ex.btn || '', 800, INTER, CW - 80, 54, 30, 1); text(ctx, bt.lines, { x: W / 2, y: by + 70 - bt.s * 0.55, size: bt.s, fam: INTER, w: 800, color: T.accInk, align: 'center' });
      text(ctx, [ex.note || ''], { x: W / 2, y: by + 190, size: 40, fam: INTER, w: 700, color: ink, align: 'center' });
    }
    else if (type === 'I') {
      var fi = ls.slice(0, 4).map(pair), cw2 = (CW - 22) / 2, ch2 = 270;
      fi.forEach(function (p, k) { var fx = L + (k % 2) * (cw2 + 22), fy = top + Math.floor(k / 2) * (ch2 + 22); if (T.card.line) { ctx.fillStyle = T.card.line; ctx.fillRect(fx, fy + ch2 - 2, cw2, 2); } else { rr(ctx, fx, fy, cw2, ch2, 26); ctx.fillStyle = T.card.fill; ctx.fill(); if (T.card.stroke) { ctx.lineWidth = 2; ctx.strokeStyle = T.card.stroke; ctx.stroke(); } }
        var bf2 = fit(ctx, p[0] || '—', 400, T.big.fam === PLAY ? PLAY : ANTON, cw2 - 68, 96, 40, 1); bigText(ctx, T, bf2.lines, fx + 34, fy + 34, bf2.s, 'left', !!T.card.fill && !T.dark);
        ctx.font = F(700, 32, INTER); text(ctx, wrap(ctx, p[1], cw2 - 68).slice(0, 2), { x: fx + 34, y: fy + 34 + bf2.s + 18, size: 32, lh: 1.2, fam: INTER, w: 700, color: onCardInk === T.ink && T.card.fill && T.dark ? sub : (T.card.fill && !T.card.line ? T.sub : sub) }); });
    }
    else if (type === 'K' || type === 'L') {
      var kk = ls.slice(0, 4).map(pair), ky = top + 10;
      kk.forEach(function (p, k) {
        if (type === 'K') { ctx.beginPath(); ctx.arc(L + 48, ky + 48, 48, 0, 7); ctx.fillStyle = T.acc; ctx.fill(); text(ctx, [String(k + 1)], { x: L + 48, y: ky + 18, size: 58, fam: ANTON, color: T.accInk, align: 'center' });
          ctx.font = F(700, 44 * bs, INTER); var kl = wrap(ctx, p[0], CW - 130).slice(0, 2); var k2 = text(ctx, kl, { x: L + 126, y: ky + 14, size: 44 * bs, lh: 1.2, fam: INTER, w: 700, color: ink }); ky = text(ctx, [p[1]], { x: L + 126, y: k2 + 6, size: 30, fam: INTER, w: 500, color: sub }) + 46; }
        else { ky = text(ctx, [p[0]], { x: L, y: ky, size: 40, fam: INTER, w: 800, color: T.acc === '#fff' ? '#fff' : T.acc }) + 8; ctx.font = F(500, 36 * bs, INTER); var al = wrap(ctx, p[1], CW - 40).slice(0, 4); ctx.fillStyle = T.acc; ctx.fillRect(L, ky, 5, al.length * 36 * bs * 1.45); ky = text(ctx, al, { x: L + 30, y: ky, size: 36 * bs, lh: 1.45, fam: INTER, w: 500, color: sub }) + 46; }
      });
    }
    else if (type === 'P') {
      var pcx = L + 70, pcw = CW - 140, pih = 500; ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 30; rr(ctx, pcx, top, pcw, pih + 260, 34); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
      if (!photo(ctx, pic('pic'), sl.pic, pcx, top, pcw, pih, function () { ctx.beginPath(); ctx.moveTo(pcx + 34, top); ctx.lineTo(pcx + pcw - 34, top); ctx.arcTo(pcx + pcw, top, pcx + pcw, top + 34, 34); ctx.lineTo(pcx + pcw, top + pih); ctx.lineTo(pcx, top + pih); ctx.lineTo(pcx, top + 34); ctx.arcTo(pcx, top, pcx + 34, top, 34); ctx.closePath(); })) { ctx.fillStyle = '#dfe9e2'; ctx.fillRect(pcx, top + 34, pcw, pih - 34); text(ctx, ['📷 Product photo'], { x: pcx + pcw / 2, y: top + pih / 2 - 16, size: 32, fam: INTER, w: 700, color: '#5b7566', align: 'center' }); }
      var pn = fit(ctx, ex.sub || '', 800, INTER, pcw - 72, 46, 30, 1); text(ctx, pn.lines, { x: pcx + 36, y: top + pih + 28, size: pn.s, fam: INTER, w: 800, color: C.iconInk }); text(ctx, [body], { x: pcx + 36, y: top + pih + 90, size: 30, fam: INTER, w: 500, color: '#4b6355' });
      text(ctx, [ex.price || '£—'], { x: pcx + 36, y: top + pih + 150, size: 70, fam: ANTON, color: C.acc });
      if (ex.btn) { ctx.font = F(800, 28, INTER); var bw2 = ctx.measureText(ex.btn || '').width + 52; rr(ctx, pcx + pcw - 36 - bw2, top + pih + 166, bw2, 60, 30); ctx.fillStyle = C.iconInk; ctx.fill(); text(ctx, [ex.btn || ''], { x: pcx + pcw - 36 - bw2 / 2, y: top + pih + 180, size: 28, fam: INTER, w: 800, color: C.lime, align: 'center' }); }
    }
    else if (type === 'R') {
      (onP(sl, 'boxes') ? [['🔖', txP(sl, 'sv', 'Save')], ['📤', txP(sl, 'sh', 'Share')]] : []).forEach(function (b, k) { var bx = W / 2 - 230 + k * 260; rr(ctx, bx, top + 30, 200, 200, 40); ctx.fillStyle = T.dark ? 'rgba(255,255,255,.08)' : (T.card.fill || '#fff'); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = T.acc; ctx.stroke(); text(ctx, [b[0]], { x: bx + 100, y: top + 60, size: 80, fam: INTER, color: ink, align: 'center' }); text(ctx, [b[1]], { x: bx + 100, y: top + 170, size: 30, fam: INTER, w: 800, color: T.dark ? ink : T.ink, align: 'center' }); });
      ctx.font = F(600, 42 * bs, INTER); text(ctx, wrap(ctx, body, CW).slice(0, 5), { x: W / 2, y: top + 300, size: 42 * bs, lh: 1.4, fam: INTER, w: 600, color: sub, align: 'center' });
    }
    foot(); return { over: false };
  }
  function bigText(ctx, T, ls, x, y, size, align, onLight) { var b = T.big; text(ctx, ls, { x: x, y: y, size: size, lh: 1, fam: b.fam, w: b.w || 400, color: b.color || (onLight ? T.acc : null), grad: b.color ? null : b.grad, stroke: b.stroke, align: align }); }
  function pick(o, keys) { var r = {}; keys.forEach(function (k) { if (o[k] != null) r[k] = o[k]; }); return r; }
  var QR = { loading: false, cache: {} };
  function qrBox(ctx, url, x, y, cap) {
    ctx.save(); rr(ctx, x, y, 250, 300, 20); ctx.fillStyle = '#fff'; ctx.fill();
    if (typeof window.qrcode === 'function') {
      var q = QR.cache[url]; if (!q) { try { q = window.qrcode(0, 'M'); q.addData(url); q.make(); QR.cache[url] = q; } catch (e) { q = null; } }
      if (q) { var n = q.getModuleCount(), s = 218 / n; ctx.fillStyle = '#06301a'; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(x + 16 + c * s, y + 16 + r * s, s + 0.4, s + 0.4); }
    } else if (!QR.loading) { QR.loading = true; var sc = document.createElement('script'); sc.src = '/studio-qr.js'; sc.onload = function () { if (window.HQSpotCar.onQr) window.HQSpotCar.onQr(); }; document.head.appendChild(sc); }
    var cl = cap != null ? (ctx.font = F(800, 21, INTER), wrap(ctx, cap, 220).slice(0, 2)) : [/auntietobi\.co\.uk\/directory\/?$/.test(url) ? 'Scan for the' : 'Scan to', /auntietobi\.co\.uk\/directory\/?$/.test(url) ? 'Auntie Tobi directory' : 'find them'];
    text(ctx, cl, { x: x + 125, y: y + 240, size: 21, lh: 1.15, fam: INTER, w: 800, color: '#06301a', align: 'center' });
    ctx.restore();
  }

  function draw(ctx, car, i, P) {
    var sl = car.slides[i] || {}; FIX = false; CUR = car; PHOFF = !onP(sl, 'ph'); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    try { if (sl.st === 'cover') cover(ctx, car, sl, P); else inner(ctx, car, i, sl, P); }
    catch (e) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#B42318'; ctx.font = F(700, 30, INTER); ctx.fillText('Couldn’t draw this slide: ' + (e.message || e), 40, 80); }
    FIX = false; ctx.restore(); return { over: false, shrunk: false };
  }

  // ── starting slides (from a directory listing if there is one) ──
  function dom(u) { return String(u || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/[/?#].*$/, ''); }
  function sentences(t, max) { var out = '', ps = String(t || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/); for (var k = 0; k < ps.length; k++) { if (out && (out + ' ' + ps[k]).length > max) break; out = out ? out + ' ' + ps[k] : ps[k]; } return out.length > max ? out.slice(0, max - 1).replace(/\s+\S*$/, '') + '…' : out; }
  function starter(b) {
    b = b || {}; var name = b.name || 'Business name', cat = b.cat || 'Category', town = b.loc || 'Town', has = !!b.name;
    var line1 = [cat, town].concat(b.verified ? ['Verified'] : []).join(' • '), d = String(b.desc || '').replace(/\s+/g, ' ').trim(), tag = d ? shortLine(d) : 'What they do, in one line', svc = servicesFrom(d) || servicesFrom(b.long); if (svc && / (for|including|offering) /.test(tag) && tag.search(/ (for|including|offering) /) > 20) tag = tag.slice(0, tag.search(/ (for|including|offering) /));
    var hl = (b.lines || []).map(function (l) { return String(l || '').trim(); }).filter(Boolean);   // their highlights on the listing (with emojis)
    if (!svc && hl.length >= 2) svc = hl.slice(0, 3).map(function (l) { var t = emo(l)[1].split(/[,;–—(]/)[0].trim(); return t.length > 26 ? t.slice(0, 26).replace(/\s+\S*$/, '') : t; }).filter(Boolean).join(' • ');
    var first = name.split(/\s+/)[0], site = b.website || b.shop;
    var find = has ? ['📍 ' + (b.addr || town), b.wa ? '💬 WhatsApp' + (b.phone ? ' · 📞 ' + b.phone : '') : (b.phone ? '📞 ' + b.phone : ''), b.ig ? '📸 Instagram @' + b.ig : '', site ? '🌐 ' + dom(site) : '', '🔎 Search “' + first + '” on auntietobi.co.uk'].filter(Boolean).slice(0, 5)
      : ['📍 ' + town, '📲 WhatsApp · Instagram', '🔎 Search “' + first + '” on auntietobi.co.uk'];
    if (find.length > 4) find.splice(find.length - 1, 1);
    var slides = [{ kind: 'cover', st: 'cover', heading: name, kick: 'MEET THIS ' + String(cat).toUpperCase() + ' BUSINESS', t1: 'BUSINESS', t2: 'SPOTLIGHT', intro: 'Meet this business', body: line1 + '\n' + tag + '\n' + (svc || 'Service 1 • Service 2 • Service 3'), align: 'center' }];
    var add = function (t, f) { var s2 = fresh(t); if (f) f(s2); slides.push(s2); };
    add('A', function (s2) { if (hl.length) s2.body = hl.slice(0, 5).join('\n'); else if (svc) s2.body = svc.split(' • ').map(function (x) { return '✓ ' + x; }).join('\n'); });
    if (!has || (b.npics || 0) >= 2) add('B');
    if (has && b.long && b.long.replace(/\s+/g, ' ').trim() !== d) add('E', function (s2) { s2.heading = 'About ' + (name.length <= 18 ? name : 'them'); s2.body = 'What they do | ' + sentences(b.long, 240); });
    var steps = []; if (b.book) steps.push('Book online | ' + dom(b.book)); if (b.wa) steps.push('Message them on WhatsApp | Tell them what you need'); if (b.shop) steps.push('Shop online | ' + dom(b.shop)); if (!b.shop && b.website && !b.book) steps.push('Visit their website | ' + dom(b.website)); if (b.ig) steps.push('Follow them on Instagram | @' + b.ig);
    if (has && steps.length >= 2) add('K', function (s2) { s2.heading = b.book ? 'How to book' : b.shop ? 'How to order' : 'Get in touch'; s2.body = steps.slice(0, 4).join('\n'); });
    add('G', function (s2) { s2.body = find.join('\n'); s2.url = b.slug ? 'https://auntietobi.co.uk/biz/' + b.slug : ''; });
    add('H', function (s2) { s2.btn = (b.book ? 'Book ' : b.shop && !b.wa ? 'Shop ' : has ? 'Message ' : 'Book ') + name + ' →'; s2.body = 'Get in touch with ' + name + (town && town !== 'Town' ? ' — ' + town : '') + '.'; });
    if (has) add('R', function (s2) { s2.body = 'Save this post and share it with a friend who needs ' + name + '.'; });
    return slides;
  }
  // 📷 their listing photos go on the slides by themselves (cover first, then Their work and About them) — never over a photo you added
  function shrinkSrc(src, max) { return new Promise(function (ok, bad) { var im = new Image(); im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); var a2 = hasAlpha(im); ok({ d: a2 ? c.toDataURL('image/webp', 0.9) : c.toDataURL('image/jpeg', 0.86), cut: a2 }); }; im.onerror = function () { bad(new Error('A photo didn’t open.')); }; im.src = src; }); }
  function autoPics(biz, car, h) {
    car = car || CUR; h = h || LASTH; var n = Math.min(4, (biz && biz.npics) || 0); if (!car || !h || !n) return Promise.resolve(0);
    var ids = [], k = 0; if (h.toast) h.toast('📷 Adding their photos from the listing…');
    var next = function () { if (k >= n) return Promise.resolve(); var at = k++; return h.api('va-biz-pic', { slug: biz.slug, n: at }).then(function (r) { return shrinkSrc(r.dataUrl, 1300); }).then(function (o2) { return h.api('img', { dataUrl: o2.d }).then(function (r) { ids.push(o2.cut ? { img: r.id, cut: true } : { img: r.id }); }); }).catch(function () { /* skip a photo that won't open */ }).then(next); };
    return next().then(function () {
      if (!ids.length) return 0;
      car.slides.forEach(function (s2) {
        if (s2.st === 'cover' && !s2.pic) s2.pic = Object.assign({}, ids[0]);
        if (s2.st === 'E' && !s2.pic) s2.pic = Object.assign({}, ids[0]);
        if (s2.st === 'B') { var w = ids.length > 1 ? ids.slice(1) : ids; ['pic', 'pic2', 'pic3'].forEach(function (pk, j) { if (!s2[pk] && w[j]) s2[pk] = Object.assign({}, w[j]); }); }
      });
      if (h.slides) h.slides(0); if (h.toast) h.toast('📷 Added ' + ids.length + ' photo' + (ids.length > 1 ? 's' : '') + ' from ' + biz.name + '’s listing');
      return ids.length;
    });
  }
  // the first sentence of their description, cut cleanly (at a comma, "for", or a space) to fit one line
  function shortLine(d) { var f = (d.split(/(?<=[.!?])\s/)[0] || d).replace(/[.!]$/, ''); if (f.length <= 62) return f; var cut = f.slice(0, 62), k = Math.max(cut.lastIndexOf(','), cut.lastIndexOf(' for '), cut.lastIndexOf(' and ')); if (k < 25) k = cut.lastIndexOf(' '); return cut.slice(0, k).replace(/[,\s]+$/, ''); }
  // "…for weddings, birthdays and portraits." → Weddings • Birthdays • Portraits
  function servicesFrom(d) { var m = String(d || '').match(/\b(?:for|including|offering|specialis\w* in)\s+([a-z][a-z \-&']{2,40}(?:,\s*[a-z][a-z \-&']{2,40})*,?\s+(?:and|&)\s+[a-z][a-z \-&']{2,40})[.!,]/i); if (!m) return ''; var parts = m[1].split(/,\s*|\s+(?:and|&)\s+/).map(function (x) { x = x.trim(); return x.charAt(0).toUpperCase() + x.slice(1); }).filter(Boolean).slice(0, 4); return parts.length >= 2 ? parts.join(' • ') : ''; }
  // services also become the "What they offer" list
  function fresh(t) { var D = TYPES[t] || TYPES.A, s = { kind: 'tip', st: t, heading: D[1], body: D[2], align: 'left' }; Object.assign(s, EXDEF[t] || {}); return s; }

  // ── editor bits Carousel Studio calls ──
  function panel(car) {
    var S = spotOf(car);
    return '<div class="lsec" style="margin-top:10px"><div style="font-weight:800;font-size:14px;margin-bottom:6px">📣 Cover design</div><div class="chipbar">' +
      DESIGNS.map(function (d) { return '<button class="chip" data-spd="' + d[0] + '" aria-pressed="' + (S.design === d[0]) + '"><i class="lsw" style="background:' + d[2] + '"></i>' + d[0] + ' · ' + esc(d[1]) + (d[3] ? ' ✂️' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="muted" style="font-size:12.5px;margin-top:4px">✂️ = a photo with its background removed stands in front of the title (on most phones: hold your finger on the person in a photo → Copy/Share, then save it). An ordinary photo works too.</div>' +
      '<div style="font-weight:800;font-size:14px;margin:12px 0 6px">🎨 Brand colours</div><div class="chipbar">' + PALS.map(function (p2) { var c2 = palById(p2[0]), b2 = p2[4] || c2.d1; return '<button class="chip" data-sppal="' + p2[0] + '" aria-pressed="' + ((S.pal || 'green') === p2[0]) + '"><i class="lsw" style="background:linear-gradient(135deg,' + b2 + ' 50%,' + c2.line + ' 50%)"></i>' + esc(p2[1]) + '</button>'; }).join('') +
      '<label class="chip" style="cursor:pointer;margin:0" aria-pressed="' + /^#/.test(S.pal || '') + '"><input type="color" id="spPalC" value="' + (/^#[0-9a-f]{6}$/i.test(S.pal || '') ? S.pal : '#1f8a4c') + '" style="width:22px;height:22px;border:0;padding:0;background:none;vertical-align:middle"> Your own colour</label></div>' +
      '<div style="font-weight:800;font-size:14px;margin:12px 0 6px">🖌️ Background</div><div class="chipbar"><button class="chip" data-spbg="" aria-pressed="' + !/^#/.test(S.bg || '') + '">✨ Auto</button>' + BGS.map(function (b3) { return '<button class="chip" data-spbg="' + b3[0] + '" aria-pressed="' + ((S.bg || '').toLowerCase() === b3[0].toLowerCase()) + '"><i class="lsw" style="background:' + b3[0] + ';box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)"></i>' + esc(b3[1]) + '</button>'; }).join('') +
      '<label class="chip" style="cursor:pointer;margin:0"><input type="color" id="spBgC" value="' + (/^#[0-9a-f]{6}$/i.test(S.bg || '') ? S.bg : '#0b3d24') + '" style="width:22px;height:22px;border:0;padding:0;background:none;vertical-align:middle"> Your own background</label></div><div class="muted" style="font-size:12px;margin-top:4px">Text switches light or dark by itself so it stays easy to read.</div>' +
      '<div style="font-weight:800;font-size:14px;margin:12px 0 6px">✏️ On every inner slide</div><div class="muted" style="font-size:12px;margin-bottom:4px">Change these once for all slides — clear a box to remove it everywhere. (Each slide can still change its own under 🧩.)</div>' +
      [['ik', 'Small line at the top', 'BUSINESS SPOTLIGHT'], ['fl', 'Bottom left', coverOf(car).heading || 'Business name'], ['fr', 'Bottom right', '@auntietobi_uk']].map(function (g) { return '<div class="row" style="gap:6px;align-items:center;margin-top:6px"><span style="font-size:12.5px;min-width:130px">' + g[1] + '</span><input data-spg="' + g[0] + '" value="' + esc(S[g[0]] != null ? S[g[0]] : g[2]) + '" placeholder="(removed)" maxlength="60" style="flex:1"><button class="btn link" data-spgdel="' + g[0] + '" title="Remove from every slide">🗑</button>' + (S[g[0]] != null ? '<button class="btn link" data-spgreset="' + g[0] + '" title="Back to normal">↺</button>' : '') + '</div>'; }).join('') +
      '<div style="font-weight:800;font-size:14px;margin:12px 0 6px">Inner slides</div><div class="chipbar"><button class="chip" data-spi="match" aria-pressed="' + (S.inner !== 'classic') + '">🎨 Match the cover</button><button class="chip" data-spi="classic" aria-pressed="' + (S.inner === 'classic') + '">💚 Always green Classic</button></div>' +
      '<div style="font-weight:800;font-size:14px;margin:12px 0 6px">＋ Add a slide</div><div class="chipbar">' + Object.keys(TYPES).map(function (t) { return '<button class="chip" data-spadd="' + t + '">' + esc(TYPES[t][0]) + '</button>'; }).join('') + '</div>' +
      '<div style="font-weight:800;font-size:14px;margin:12px 0 6px">🏢 Fill from a directory listing</div><div class="row" style="gap:6px"><input id="spQ" placeholder="Paste their Auntie Tobi link, or search a name…" style="flex:1"><button class="btn sm" id="spGo">Search</button></div><div id="spRes" class="stack" style="gap:6px;margin-top:6px"></div></div>';
  }
  function bindPanel(box, car, h) {
    CUR = car; LASTH = h;
    var qa = function (s) { return Array.prototype.slice.call(box.querySelectorAll(s)); }, q = function (s) { return box.querySelector(s); };
    qa('[data-spd]').forEach(function (b) { b.onclick = function () { car.look.spot = Object.assign({}, spotOf(car), { design: +b.dataset.spd }); h.changed(true); }; });
    qa('[data-spg]').forEach(function (inp) { inp.oninput = function () { var o = Object.assign({}, spotOf(car)); o[inp.dataset.spg] = inp.value; car.look.spot = o; h.changed(false); }; inp.onchange = function () { h.changed(true); }; });
    qa('[data-spgdel]').forEach(function (b) { b.onclick = function () { var o = Object.assign({}, spotOf(car)); o[b.dataset.spgdel] = ''; car.look.spot = o; h.changed(true); }; });
    qa('[data-spgreset]').forEach(function (b) { b.onclick = function () { var o = Object.assign({}, spotOf(car)); delete o[b.dataset.spgreset]; car.look.spot = o; h.changed(true); }; });
    qa('[data-spbg]').forEach(function (b) { b.onclick = function () { var o = Object.assign({}, spotOf(car)); if (b.dataset.spbg) o.bg = b.dataset.spbg.toLowerCase(); else delete o.bg; car.look.spot = o; h.changed(true); }; });
    if (q('#spBgC')) { q('#spBgC').oninput = function () { car.look.spot = Object.assign({}, spotOf(car), { bg: this.value.toLowerCase() }); h.changed(false); }; q('#spBgC').onchange = function () { h.changed(true); }; }
    qa('[data-sppal]').forEach(function (b) { b.onclick = function () { car.look.spot = Object.assign({}, spotOf(car), { pal: b.dataset.sppal }); h.changed(true); }; });
    if (q('#spPalC')) { q('#spPalC').oninput = function () { car.look.spot = Object.assign({}, spotOf(car), { pal: this.value.toLowerCase() }); h.changed(false); }; q('#spPalC').onchange = function () { h.changed(true); }; }
    qa('[data-spi]').forEach(function (b) { b.onclick = function () { car.look.spot = Object.assign({}, spotOf(car), { inner: b.dataset.spi }); h.changed(true); }; });
    qa('[data-spadd]').forEach(function (b) { b.onclick = function () { if (car.slides.length >= 40) return h.toast('That’s 40 slides — the most one carousel can hold'); car.slides.push(fresh(b.dataset.spadd)); h.slides(car.slides.length - 1); h.toast('➕ ' + TYPES[b.dataset.spadd][0] + ' added at the end'); }; });
    var go = q('#spGo'), inp = q('#spQ'), out = q('#spRes'); if (!go) return;
    var search = function () {
      var v = inp.value.trim(); if (v.length < 2) return; out.innerHTML = '<span class="muted">Searching…</span>';
      var lm = v.match(/\/biz\/([A-Za-z0-9-]+)/);   // a pasted Auntie Tobi link fills the slides straight away
      if (lm) { fill(lm[1].toLowerCase()); return; }
      h.api('va-biz', { q: v }).then(function (r) {
        var list = (r.results || []).slice(0, 6); if (!list.length) { out.innerHTML = '<span class="muted">No listing found.</span>'; return; }
        out.innerHTML = list.map(function (b) { return '<button class="btn ghost sm" style="justify-content:flex-start;text-align:left" data-spslug="' + esc(b.slug) + '"><b>' + esc(b.name) + '</b>&nbsp;<span class="muted">' + esc([b.cat, b.loc].filter(Boolean).join(' · ')) + '</span></button>'; }).join('');
        qa('[data-spslug]').forEach(function (bt) { bt.onclick = function () { fill(bt.dataset.spslug); }; });
      }).catch(function (e) { out.innerHTML = '<span class="muted">' + esc(e.message) + '</span>'; });
    };
    var fill = function (slug) {
      out.innerHTML = '<span class="muted">Opening the listing…</span>';
          h.api('va-biz-get', { slug: slug }).then(function (g) {
            if (!g.biz) { out.innerHTML = '<span style="color:#B42318;font-weight:700">That listing wasn’t found. Check the link — it should look like auntietobi.co.uk/biz/their-business.</span>'; return; }
            var hasWords = car.slides.some(function (s) { return s.st === 'cover' && s.heading && s.heading !== 'Business name'; });
            if (hasWords && !confirm('Fill the slides from ' + g.biz.name + '’s listing? Words you’ve typed on the slides will be replaced (photos are kept).')) return;
            var keep = {}; car.slides.forEach(function (s) { ['pic', 'pic2', 'pic3'].forEach(function (k) { if (s[k]) keep[s.st + k] = s[k]; }); });
            car.slides = starter(g.biz); car.slides.forEach(function (s) { ['pic', 'pic2', 'pic3'].forEach(function (k) { if (keep[s.st + k]) s[k] = keep[s.st + k]; }); });
            if (!car.title || /^Business Spotlight/.test(car.title)) car.title = 'Business Spotlight — ' + g.biz.name;
            h.slides(0); h.toast('🏢 Filled from ' + g.biz.name + '’s listing'); if (g.biz.npics) autoPics(g.biz, car, h);
          }).catch(function (e) { out.innerHTML = '<span style="color:#B42318;font-weight:700">' + esc(e.message) + '</span>'; h.toast(e.message); });
    };
    go.onclick = search; inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); search(); } };
    inp.addEventListener('paste', function () { setTimeout(function () { if (/\/biz\//.test(inp.value)) search(); }, 30); });
  }
  function field(k, label, v, rows, max) { return '<label>' + esc(label) + '</label>' + (rows > 1 ? '<textarea data-f="' + k + '" rows="' + rows + '" maxlength="' + (max || 600) + '">' + esc(v) + '</textarea>' : '<input data-f="' + k + '" maxlength="' + (max || 120) + '" value="' + esc(v) + '">'); }
  function picRow(sl, k, label) {
    var p = sl[k];
    return '<div class="sppic" data-spk="' + k + '" style="margin-top:8px;border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:8px 10px"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">' + esc(label) + '</b>' +
      (p && p.img ? '<img src="/.netlify/functions/studio-hq?img=' + encodeURIComponent(p.img) + '" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px;background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/12px 12px">' + (p.cut ? '' : '<button class="btn ghost sm" data-spcut>✂️ Remove background</button>') + (p.orig ? '<button class="btn link" data-sporig>↩️ Use original photo</button>' : '') + '<button class="btn link" data-sprm>✕ Remove</button>' : '') +
      '<label class="btn ghost sm" style="margin:0;cursor:pointer">📷 ' + (p && p.img ? 'Change' : 'Upload') + '<input type="file" accept="image/png,image/webp,image/jpeg" data-spup hidden></label><span class="muted" data-spmsg style="font-size:12px"></span></div>' +
      (p && p.img && !p.cut && k === 'pic' && sl.st === 'cover' ? '<div style="font-size:12px;margin-top:6px;color:#92400e;background:#fef3c7;border-radius:8px;padding:6px 8px">💡 Tap <b>✂️ Remove background</b> to make the person stand in front of the big words (designs 1, 5 and 7).</div>' : '') +
      (p && p.img ? '<div class="f2" style="margin-top:4px"><div><label style="font-size:12px">Left ↔ right</label><input type="range" data-sppos="fx" min="0" max="100" value="' + Math.round((p.fx == null ? 0.5 : p.fx) * 100) + '"></div><div><label style="font-size:12px">Up ↕ down</label><input type="range" data-sppos="fy" min="0" max="100" value="' + Math.round((p.fy == null ? (k === 'pic' && sl.st === 'cover' ? 0.5 : 0.2) : p.fy) * 100) + '"></div></div><label style="font-size:12px">Size</label><input type="range" data-sppos="z" min="60" max="250" value="' + Math.round((p.z || 1) * 100) + '">' : '') + '</div>';
  }
  // ── ✏️ "More on this slide": every fixed part, to change (type) or remove (clear it / untick it) ──
  // [key, label, default words] — no default = a part you switch on or off
  var PH_PART = ['ph', 'Empty “📷 Add a photo” boxes (when there’s no photo)'];
  var COVER_PARTS = {
    1: [['kline', 'Lines beside the small top line'], ['info', 'Info box (name and details)'], ['mag', '🔍 icon in the info box']],
    2: [['frame', 'Line around the photo'], ['pill', 'Pill at the top (the big words)'], ['bar', 'Dark bar at the bottom (tagline and tags)']],
    3: [['frame', 'Gold frame'], ['ring', 'Gold ring around the photo']],
    4: [['stripe', 'White stripe'], ['stamp', 'Verified stamp'], ['st1', 'Stamp line 1', 'VERIFIED'], ['st2', 'Stamp line 2', 'BUSINESS'], ['find', 'Thin line above the bottom words'], ['f1', 'Bottom line 1', 'Find them on Auntie Tobi'], ['f2', 'Bottom line 2', 'auntietobi.co.uk/directory']],
    5: [['club', 'Top left', 'AUNTIE TOBI · BUSINESS CLUB'], ['month', 'Top right (month)', ''], ['side', 'WHAT / BASED IN / SERVICES on the left'], ['lw', 'Label 1', 'WHAT'], ['lb', 'Label 2', 'BASED IN'], ['lsv', 'Label 3', 'SERVICES'], ['ver', 'Bottom line (when Verified)', '✓ Verified on Auntie Tobi']],
    6: [['tape', 'Tape on the photo'], ['sticker', 'Round sticker (big words)'], ['cap', 'Words under the photo', '']],
    7: [['card', 'White name box at the bottom'], ['ver7', 'Verified badge', '✓ Verified']],
    8: [['circle', 'Circle behind the photo'], ['ver8', 'Verified badge', '✓ Verified on Auntie Tobi']]
  };
  var INNER_PARTS = { A: [['ico', 'Icon circles'], ['cards', 'Boxes behind each line']], N: [['ico', 'Icon circles'], ['cards', 'Boxes behind each line']], J: [['lb1', 'Label on photo 1', 'BEFORE'], ['lb2', 'Label on photo 2', 'AFTER']],
    G: [['qr', 'QR code'], ['qc', 'Words under the QR code', '']], R: [['boxes', 'Save / Share boxes'], ['sv', 'Box 1 word', 'Save'], ['sh', 'Box 2 word', 'Share']], F: [['box', 'Dashed box around the offer']] };
  function partsHtml(sl, car) {
    var S = spotOf(car || CUR || {}), list, cov = coverOf(car || CUR || { slides: [] });
    if (sl.st === 'cover') { list = (COVER_PARTS[S.design] || []).slice(); if (S.design === 5) list[1] = ['month', 'Top right (month)', monthTag()]; if (S.design === 6) { var c6 = lines(sl.body)[0] || ''; list[2] = ['cap', 'Words under the photo', (c6.split('•')[0] || '').trim() || sl.heading || '']; } }
    else {
      var D = TYPES[sl.st] || TYPES.A, th = S.design === 5 && S.inner !== 'classic' ? 'AUNTIE TOBI · SPOTLIGHT' : 'BUSINESS SPOTLIGHT';
      list = [['kick', 'Small line at the top', S.ik != null ? S.ik : th], ['fl', 'Bottom left', S.fl != null ? S.fl : (cov.heading || '')], ['fr', 'Bottom right', S.fr != null ? S.fr : '@auntietobi_uk']].concat((INNER_PARTS[sl.st] || []).map(function (p) { if (p[0] === 'qc') { var u = sl.url || ''; return ['qc', p[1], !u || /auntietobi\.co\.uk\/directory\/?$/.test(u) ? 'Scan for the Auntie Tobi directory' : 'Scan to find them']; } return p; }));
      if (!D[4] && sl.st !== 'B' && sl.st !== 'J') list = list; else list.push(PH_PART);
    }
    if (sl.st === 'cover') list.push(PH_PART);
    var rows = list.map(function (p) {
      if (p.length > 2) { var v = txP(sl, p[0], p[2]); return '<div class="row" style="gap:6px;align-items:center;margin-top:6px"><span style="font-size:12.5px;min-width:130px">' + esc(p[1]) + '</span><input data-tx="' + p[0] + '" value="' + esc(v) + '" placeholder="(removed)" maxlength="120" style="flex:1;min-width:120px"><button class="btn link" data-txdel="' + p[0] + '" title="Remove">🗑</button></div>'; }
      return '<label class="chk" style="margin-top:6px;font-size:13px"><input type="checkbox" data-off="' + p[0] + '"' + (onP(sl, p[0]) ? ' checked' : '') + '> ' + esc(p[1]) + '</label>';
    }).join('');
    var changed = (sl.tx && Object.keys(sl.tx).length) || (sl.off && sl.off.length);
    return '<details class="spparts" style="margin-top:10px;border:1px solid var(--line,#e5e7eb);border-radius:12px;padding:8px 10px"' + (changed ? ' open' : '') + '><summary style="font-weight:800;font-size:13.5px;cursor:pointer">🧩 More on this slide — change or remove anything' + (changed ? ' <span class="muted" style="font-weight:500">(changed)</span>' : '') + '</summary>' +
      '<div class="muted" style="font-size:12px;margin-top:4px">Clear a box or tap 🗑 to remove those words. Untick a part to hide it. ' + (sl.st === 'cover' ? 'The big words, small line, name, intro and details are in the boxes above — clear any of them to remove it.' : 'The title, list and other words are in the boxes above — clear any of them to remove it.') + '</div>' + rows +
      (changed ? '<button class="btn link" data-spreset style="margin-top:6px">↺ Put this slide’s parts back</button>' : '') + '</details>';
  }
  function slideHtml(sl, i, car) { if (car) CUR = car; return slideHtml0(sl) + partsHtml(sl, car); }
  function slideHtml0(sl) {
    if (sl.st === 'cover') return field('kick', 'Small line on top', sl.kick || '', 1, 60) + '<div class="f2"><div>' + field('t1', 'Big word 1', sl.t1 || '', 1, 20) + '</div><div>' + field('t2', 'Big word 2', sl.t2 || '', 1, 20) + '</div></div>' +
      '<label>Big words and the person <span class="muted" style="font-weight:400">(designs 1, 5 and 7, with a cut-out photo)</span></label><select data-f="tf"><option value="back"' + (sl.tf !== 'front' ? ' selected' : '') + '>🧍 Person in front of the big words</option><option value="front"' + (sl.tf === 'front' ? ' selected' : '') + '>🔤 Big words in front of the person</option></select>' +
      field('heading', 'Business name', sl.heading || '', 1, 60) + field('intro', 'Intro line (designs 2, 6 and 8)', sl.intro || '', 1, 40) +
      field('body', 'Details — 3 lines: Category • Town • Verified / What they do / Services • Services', sl.body || '', 3, 300) + picRow(sl, 'pic', '📷 Their photo');
    var D = TYPES[sl.st] || TYPES.A, lb = D[3], ex = EXTRA[sl.st] || [];
    var h = field('heading', lb[0], sl.heading == null ? D[1] : sl.heading, 1, 60) + field('body', lb[1], sl.body == null ? D[2] : sl.body, /[A-ILNOK]/.test(sl.st) && sl.st !== 'F' && sl.st !== 'H' ? 5 : 2, 600);
    ex.forEach(function (k, n) { h += field(k, lb[2 + n] || k, sl[k] == null ? ((EXDEF[sl.st] || {})[k] || '') : sl[k], 1, 140); });
    var np = D[4]; if (np) { h += picRow(sl, 'pic', np > 1 ? '📷 Photo 1' : '📷 Photo'); if (np > 1) h += picRow(sl, 'pic2', '📷 Photo 2'); if (np > 2) h += picRow(sl, 'pic3', '📷 Photo 3'); }
    return h;
  }
  function typeSelect(sl) { return '<select data-f="st" style="width:auto;flex:1;min-width:160px"><option value="cover"' + (sl.st === 'cover' ? ' selected' : '') + '>🎯 Cover</option>' + Object.keys(TYPES).map(function (t) { return '<option value="' + t + '"' + (sl.st === t ? ' selected' : '') + '>' + esc(TYPES[t][0]) + '</option>'; }).join('') + '</select>'; }
  function retype(sl) {
    if (sl.st === 'cover') { var c = starter({})[0]; Object.keys(c).forEach(function (k) { if (sl[k] == null || k === 'kind') sl[k] = c[k]; }); return sl; }
    var f = fresh(sl.st); sl.kind = 'tip'; sl.heading = f.heading; sl.body = f.body; ['sub', 'big', 'code', 'url', 'btn', 'note', 'price', 'rib', 'kick', 't1', 't2', 'intro'].forEach(function (k) { delete sl[k]; }); Object.assign(sl, EXDEF[sl.st] || {}); return sl;
  }
  // upload: keeps see-through parts (WebP/PNG) so a cut-out stays a cut-out
  function shrink(file, max) { return new Promise(function (ok, bad) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { var tries = [max, 1000, 820, 680], t = 0, out; do { var k = Math.min(1, tries[t] / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out = /png|webp/.test(file.type) ? c.toDataURL('image/webp', 0.9) : c.toDataURL('image/jpeg', 0.88); if (/png|webp/.test(file.type) && !/^data:image\/webp/.test(out)) out = c.toDataURL('image/png'); t++; } while (out.length > 2100000 && t < tries.length); URL.revokeObjectURL(u); ok({ d: out, cut: !!(/png|webp/.test(file.type) && hasAlpha(im)) }); }; im.onerror = function () { bad(new Error('That photo didn’t open.')); }; im.src = u; }); }
  // ✂️ background remover — runs on this device (free, no key): MODNet people-cutting model via transformers.js
  var TF = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5', cutW = null;
  function cutWorker() {
    if (cutW) return cutW;
    var code = "let T = null, M = null, Pr = null;\n" +
      "self.onmessage = async (e) => { try {\n" +
      "  if (!T) { T = await import('" + TF + "'); T.env.allowLocalModels = false; }\n  const { AutoModel, AutoProcessor, RawImage } = T;\n" +
      "  if (!M) { const pc = (p) => { if (p.status === 'progress') self.postMessage({ type: 'load', pct: p.progress || 0 }); }; M = await AutoModel.from_pretrained('Xenova/modnet', { dtype: 'fp32', progress_callback: pc }); Pr = await AutoProcessor.from_pretrained('Xenova/modnet'); }\n" +
      "  self.postMessage({ type: 'run' });\n" +
      "  const im = await RawImage.fromBlob(e.data.blob); const { pixel_values } = await Pr(im); const { output } = await M({ input: pixel_values });\n" +
      "  const mk = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(im.width, im.height);\n" +
      "  self.postMessage({ type: 'done', mask: mk.data, w: im.width, h: im.height }, [mk.data.buffer]);\n" +
      "} catch (err) { self.postMessage({ type: 'error', message: String(err && err.message || err) }); } };";
    cutW = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })), { type: 'module' });
    return cutW;
  }
  function applyMask(im, mask, w, h) {   // the photo + the person mask → a see-through WebP/PNG with a clean soft edge
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    var id = g.getImageData(0, 0, w, h), d = id.data, minX = w, minY = h, maxX = 0, maxY = 0;
    for (var i = 0, n = w * h; i < n; i++) { var a = mask[i]; a = a < 26 ? 0 : a > 230 ? 255 : Math.round((a - 26) * 255 / 204); d[i * 4 + 3] = a; if (a > 20) { var x = i % w, y = (i / w) | 0; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; } }
    if (maxX <= minX || maxY <= minY) throw new Error('No person found in this photo — try one where the person is clear.');
    g.putImageData(id, 0, 0);
    var pad = Math.round(Math.max(w, h) * 0.01); minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad); maxX = Math.min(w - 1, maxX + pad);
    var o = document.createElement('canvas'); o.width = maxX - minX + 1; o.height = h - minY; o.getContext('2d').drawImage(c, minX, minY, o.width, o.height, 0, 0, o.width, o.height);   // trim empty sides and top, keep the bottom
    var out = o.toDataURL('image/webp', 0.9); if (!/^data:image\/webp/.test(out)) out = o.toDataURL('image/png');
    return out;
  }
  function cutOut(src, say) {
    return fetch(src).then(function (r) { if (!r.ok) throw new Error('Couldn’t get the photo.'); return r.blob(); }).then(function (blob) {
      return new Promise(function (ok, no) {
        var wk; try { wk = cutWorker(); } catch (e) { return no(new Error('This browser can’t remove backgrounds — try Chrome, or use a cut-out photo.')); }
        wk.onerror = function () { cutW = null; no(new Error('The background remover couldn’t start — check your internet and try again.')); };
        wk.onmessage = function (e) { var m = e.data;
          if (m.type === 'load') say('Getting the background remover (first time only)… ' + Math.round(m.pct) + '%');
          else if (m.type === 'run') say('Cutting out the person…');
          else if (m.type === 'error') { console.warn('cut-out:', m.message); no(new Error('Couldn’t remove the background on this device — try again, or use a cut-out photo.')); }
          else if (m.type === 'done') { var u = URL.createObjectURL(blob), im = new Image(); im.onload = function () { try { ok(applyMask(im, m.mask, m.w, m.h)); } catch (er) { no(er); } URL.revokeObjectURL(u); }; im.onerror = function () { no(new Error('That photo didn’t open.')); }; im.src = u; }
        };
        wk.postMessage({ blob: blob });
      });
    });
  }
  function bindSlide(el, sl, h) {
    Array.prototype.forEach.call(el.querySelectorAll('[data-tx]'), function (inp) { inp.oninput = function () { sl.tx = Object.assign({}, sl.tx); sl.tx[inp.dataset.tx] = inp.value; h.redraw(false); }; });
    Array.prototype.forEach.call(el.querySelectorAll('[data-txdel]'), function (b) { b.onclick = function () { sl.tx = Object.assign({}, sl.tx); sl.tx[b.dataset.txdel] = ''; var i2 = el.querySelector('[data-tx="' + b.dataset.txdel + '"]'); if (i2) i2.value = ''; h.redraw(false); }; });
    Array.prototype.forEach.call(el.querySelectorAll('[data-off]'), function (c) { c.onchange = function () { var k = c.dataset.off, f = (sl.off || []).filter(function (x) { return x !== k; }); if (!c.checked) f.push(k); if (f.length) sl.off = f; else delete sl.off; h.redraw(false); }; });
    var rs = el.querySelector('[data-spreset]'); if (rs) rs.onclick = function () { delete sl.tx; delete sl.off; h.redraw(true); };
    Array.prototype.forEach.call(el.querySelectorAll('.sppic'), function (box) {
      var k = box.dataset.spk, up = box.querySelector('[data-spup]'), rm = box.querySelector('[data-sprm]'), msg = box.querySelector('[data-spmsg]');
      if (up) up.onchange = function () { var f = this.files && this.files[0]; if (!f) return; msg.textContent = 'Adding…'; var cut0 = false; shrink(f, 1300).then(function (o) { cut0 = o.cut; return h.api('img', { dataUrl: o.d }); }).then(function (r) { sl[k] = cut0 ? { img: r.id, cut: true } : { img: r.id }; h.redraw(true); }).catch(function (e) { msg.textContent = e.message; }); };
      var cb = box.querySelector('[data-spcut]'), ob = box.querySelector('[data-sporig]');
      if (cb) cb.onclick = function () {
        var p0 = sl[k]; cb.disabled = true; msg.style.color = ''; msg.textContent = 'Getting the photo…';
        cutOut('/.netlify/functions/studio-hq?img=' + encodeURIComponent(p0.img), function (t) { msg.textContent = t; })
          .then(function (d) { msg.textContent = 'Saving the cut-out…'; return h.api('img', { dataUrl: d }); })
          .then(function (r) { sl[k] = Object.assign({}, p0, { img: r.id, cut: true, orig: p0.orig || p0.img }); if (sl.st === 'cover' && k === 'pic') sl.tf = 'back'; h.redraw(true); })
          .catch(function (e) { cb.disabled = false; msg.style.color = '#b91c1c'; msg.textContent = e.message; });
      };
      if (ob) ob.onclick = function () { var p0 = sl[k], q2 = Object.assign({}, p0, { img: p0.orig }); delete q2.orig; delete q2.cut; sl[k] = q2; h.redraw(true); };

      if (rm) rm.onclick = function () { delete sl[k]; h.redraw(true); };
      Array.prototype.forEach.call(box.querySelectorAll('[data-sppos]'), function (r) { r.oninput = function () { var p = Object.assign({}, sl[k]); p[r.dataset.sppos] = Number(r.value) / 100; sl[k] = p; h.redraw(false); }; });
    });
  }
  function waits(car, P) {   // pictures to wait for before drawing
    var ids = []; car.slides.forEach(function (s) { ['pic', 'pic2', 'pic3'].forEach(function (k) { if (s[k] && s[k].img) ids.push(s[k].img); }); }); return ids;
  }
  window.HQSpotCar = { autoPics: autoPics, applyMask: applyMask, draw: draw, starter: starter, fresh: fresh, panel: panel, bindPanel: bindPanel, slideHtml: slideHtml, typeSelect: typeSelect, retype: retype, bindSlide: bindSlide, waits: waits, isSpot: isSpot, TYPES: TYPES, DESIGNS: DESIGNS, onQr: null };
})();
