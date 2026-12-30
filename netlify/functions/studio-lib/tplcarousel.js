'use strict';
/*
 * Auntie Tobi HQ — 📝 Template Carousel.
 * White "bold headline" carousels (green frame, black capitals, green highlight, optional gold brush).
 * The slides are drawn and downloaded in the browser (hq-tplcarousel.js); this file only stores them
 * and asks the AI to write the slides.
 *
 *   hq/tplcars   { items: { <id>: tcar } }
 *   tcar:  { id, title, slides: [slide], numbers, handle, swipe, brush, caption, hashtags, status: draft|posted,
 *            createdBy, createdAt, updatedAt, postedAt? }
 *   slide: { kind: cover|tip|end, heading, body, align: center|left, style, hs, bs, brush: ''|on|off, num: ''|on|off }
 *   carousel also has style (classic|condensed|friendly|elegant|hand), hs / bs (heading / body size, 0.6–1.4)
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, cas, getJson, cleanText } = core;
const gen = require('./generate');

const KEY = 'hq/tplcars';
const MAX = 300;
const KINDS = ['cover', 'tip', 'end', 'quote', 'check', 'stat', 'myth', 'question', 'steps', 'ftlt', 'ftlp', 'atend'];
const STYLES = ['classic', 'condensed', 'friendly', 'elegant', 'hand'];
const scale = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100 : 1; };
const multi = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, n);

function cleanSlide(x) {
  x = x && typeof x === 'object' ? x : {};
  return {
    kind: KINDS.includes(x.kind) ? x.kind : 'tip',
    heading: multi(x.heading, 240),
    body: multi(x.body, 2000),   // 🐦 a whole X post can sit on one slide
    align: x.align === 'left' ? 'left' : 'center',
    // per-slide options ('' / 1 = same as the carousel)
    style: STYLES.includes(x.style) ? x.style : '',
    hs: scale(x.hs, 0.5, 1.6),
    bs: scale(x.bs, 0.5, 1.6),
    brush: ['on', 'off'].includes(x.brush) ? x.brush : '',
    num: ['on', 'off'].includes(x.num) ? x.num : '',
    ...(['top', 'middle', 'bottom'].includes(x.vpos) ? { vpos: x.vpos } : {}),
    // 📸 Photo + text boxes: this slide's box colours, gap and see-through
    ...(/^#[0-9a-f]{6}$/i.test(String(x.pbox || '')) ? { pbox: x.pbox } : {}),
    ...(/^#[0-9a-f]{6}$/i.test(String(x.psub || '')) ? { psub: x.psub } : {}),
    ...(['0', '1', '2', '3'].includes(String(x.pgap)) && x.pgap !== '' && x.pgap != null ? { pgap: String(x.pgap) } : {}),
    ...(x.pfade !== '' && x.pfade != null && Number.isFinite(Number(x.pfade)) ? { pfade: String(Math.max(0, Math.min(0.9, Number(x.pfade)))) } : {}),
    ...(['auto', 'left', 'center', 'right'].includes(x.hpos) ? { hpos: x.hpos } : {}),
    ...(NPOS.includes(x.npos) ? { npos: x.npos } : {}),
    ...(cleanPic(x.pic) ? { pic: cleanPic(x.pic) } : {}),
    // 🧵 Follow the line: the pick's emoji (or sticker picture) and its line colour
    ...(typeof x.emo === 'string' && x.emo.trim() ? { emo: [...x.emo.trim()].slice(0, 8).join('') } : {}),
    ...(/^#[0-9a-f]{6}$/i.test(String(x.lc || '')) ? { lc: x.lc } : {}),
    ...(/^i[a-z0-9]{6,30}$/.test(String(x.emoImg || '')) ? { emoImg: x.emoImg } : {}),
    // ✋ where the emoji was dragged to (on its slide / on the cover), and this slide's heading letters
    ...['ex', 'ey', 'cvx', 'cvy'].reduce((o, k) => { const v = Number(x[k]); if (x[k] != null && x[k] !== '' && Number.isFinite(v)) o[k] = Math.max(0, Math.min(1, v)); return o; }, {}),
    ...(['up', 'as', 'title'].includes(x.caps) ? { caps: x.caps } : {}),
    ...(x.nowalk === true ? { nowalk: true } : {}),   // 🚶 no walker on this slide
    ...(cleanDeco(x.deco).length ? { deco: cleanDeco(x.deco) } : {}),
    // 🇳🇬 Nigerians share: the person's name under the quote
    ...(typeof x.who === 'string' && x.who.trim() ? { who: cleanText(x.who, 60) } : {}),
    ...(x.nob === true ? { nob: true } : {}),
    // 📰 News: photo moved (fractions of the slide) and zoomed
    ...(Number.isFinite(Number(x.nwy)) && Number(x.nwy) ? { nwy: Math.max(-0.8, Math.min(0.8, Math.round(Number(x.nwy) * 1000) / 1000)) } : {}),
    ...(Number.isFinite(Number(x.nwx)) && Number(x.nwx) ? { nwx: Math.max(-0.8, Math.min(0.8, Math.round(Number(x.nwx) * 1000) / 1000)) } : {}),
    ...(Number.isFinite(Number(x.nwz)) && Number(x.nwz) && Number(x.nwz) !== 1 ? { nwz: Math.max(0.4, Math.min(3, Math.round(Number(x.nwz) * 100) / 100)) } : {}),   // 📰 News: no Auntie Tobi badge on this slide
    // 🏁 Auntie Tobi last slide: design, picture, every line, colours and where each line was dragged
    ...(x.kind === 'atend' ? cleanAtEnd(x) : {}),
    // 📣 Business Spotlight: which slide (cover or A–R), its extra lines and up to 3 photos
    ...(SPOT_ST.includes(x.st) ? cleanSpot(x) : {}),
  };
}
const SPOT_ST = ['cover', ...'ABCDEFGHIJKLMNOPQR'.split('')];
function cleanSpot(x) {
  const o = { st: x.st, ...(x.tf === 'front' ? { tf: 'front' } : {}) };
  [['kick', 60], ['t1', 20], ['t2', 20], ['intro', 40], ['sub', 140], ['big', 40], ['code', 30], ['btn', 60], ['note', 80], ['price', 30], ['rib', 40]].forEach(([k, n]) => { if (typeof x[k] === 'string') o[k] = cleanText(x[k], n); });
  if (typeof x.url === 'string' && /^https:\/\/[^\s<>"']{3,200}$/.test(x.url.trim())) o.url = x.url.trim();
  const n = (v, lo, hi, d) => { const q = Number(v); return v != null && v !== '' && Number.isFinite(q) ? Math.max(lo, Math.min(hi, q)) : d; };
  ['pic', 'pic2', 'pic3'].forEach(k => { const p = x[k]; if (p && typeof p === 'object' && /^i[a-z0-9]{6,30}$/.test(String(p.img || ''))) o[k] = { img: p.img, ...(n(p.fx, 0, 1, null) != null ? { fx: n(p.fx, 0, 1) } : {}), ...(n(p.fy, 0, 1, null) != null ? { fy: n(p.fy, 0, 1) } : {}), ...(n(p.z, 0.6, 2.5, null) != null ? { z: n(p.z, 0.6, 2.5) } : {}), ...(p.cut === true ? { cut: true } : {}), ...(/^i[a-z0-9]{6,30}$/.test(String(p.orig || '')) ? { orig: p.orig } : {}) }; else if (k === 'pic') o.pic = undefined; });
  if (!o.pic) delete o.pic;
  // ✏️ changed or removed parts of the slide: tx = new words ('' = removed), off = parts switched off
  if (x.tx && typeof x.tx === 'object') { const t = {}; Object.keys(x.tx).filter(k => /^[a-z0-9]{1,6}$/.test(k)).slice(0, 30).forEach(k => { if (typeof x.tx[k] === 'string') t[k] = cleanText(x.tx[k], 120); }); if (Object.keys(t).length) o.tx = t; }
  if (Array.isArray(x.off)) { const f = [...new Set(x.off.map(String).filter(k => /^[a-z0-9]{1,6}$/.test(k)))].slice(0, 30); if (f.length) o.off = f; }
  return o;
}
function cleanAtEnd(x) {
  const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d, o = {
    design: ['green', 'profile', 'split'].includes(x.design) ? x.design : 'green', face: x.face !== false && x.face !== 'false',
    aeC1: hex(x.aeC1, '#057A44'), aeC2: hex(x.aeC2, '#F2B632'), aeC3: hex(x.aeC3, '#FBF6EC') };
  [['aeName', 120], ['aeBtn', 120], ['aeHandle', 120], ['aeTopics', 160], ['aeActs', 160], ['aeApp', 160]].forEach(([k, n]) => { if (typeof x[k] === 'string') o[k] = cleanText(x[k], n); });   // missing = the default line; '' = hidden
  if (/^i[a-z0-9]{6,30}$/.test(String(x.aeImg || ''))) o.aeImg = x.aeImg;
  if (x.aeOff && typeof x.aeOff === 'object') { const off = {}; ['face', 'heading', 'body', 'handle', 'topics', 'acts', 'app', 'card'].forEach(k => { const v = x.aeOff[k]; if (Array.isArray(v) && v.length === 2 && v.every(n => Number.isFinite(Number(n)))) off[k] = v.map(n => Math.max(-1350, Math.min(1350, Math.round(Number(n))))); }); if (Object.keys(off).length) o.aeOff = off; }
  return o;
}
// 🖼️ a picture on the slide: full background or a photo box (top/bottom), with transparency, zoom and position
function cleanPic(p) {
  if (!p || typeof p !== 'object' || !/^i[a-z0-9]{6,30}$/.test(String(p.img || ''))) return null;
  const n = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  if (p.mode === 'cut') {   // 🧍 a cut-out person (background removed) — side, size, flip, spill into the next slide
    const bb = Array.isArray(p.bb) && p.bb.length === 4 && p.bb.every(v => Number.isFinite(Number(v))) ? p.bb.map(v => Math.max(0, Math.min(1, Number(v)))) : [0, 0, 1, 1];
    return { img: p.img, mode: 'cut', side: ['left', 'center', 'right'].includes(p.side) ? p.side : 'right', size: n(p.size, 0.3, 1.3, 0.85), fade: n(p.fade, 0, 0.9, 0), fx: n(p.fx, 0, 1, 0.5), fy: n(p.fy, 0, 1, 0.5),
      flip: p.flip === true, spill: p.spill === true, bb,
      ...(Number.isFinite(Number(p.px)) && Number.isFinite(Number(p.py)) && p.px !== null && p.py !== null ? { px: n(p.px, -0.5, 1.5, 0.5), py: n(p.py, 0.3, 1.5, 0.95) } : {}), ...(/^i[a-z0-9]{6,30}$/.test(String(p.orig || '')) ? { orig: p.orig } : {}) };
  }
  return { img: p.img, mode: ['bg', 'top', 'bottom'].includes(p.mode) ? p.mode : 'bg', fade: n(p.fade, 0, 0.9, 0.7), size: n(p.size, 0.2, 0.6, 0.3), z: n(p.z, 1, 2.5, 1), fx: n(p.fx, 0, 1, 0.5), fy: n(p.fy, 0, 1, 0.5), ...(p.copied === true ? { copied: true } : {}) };
}
// ✨ decorations on a slide: arrows, stickers, shapes, emoji — position/size/turn/colour
const DECOS = ['arrow-curly', 'arrow-straight', 'arrow-loop', 'arrow-down', 'swipe', 'brush', 'scribble', 'ring', 'sparkle', 'star', 'heart', 'tick', 'cross', 'badge', 'bubble', 'quote', 'tape', 'dots', 'blob', 'emoji'];
function cleanDeco(list) {
  const n = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
  return (Array.isArray(list) ? list : []).slice(0, 12).filter(d => d && DECOS.includes(d.t)).map(d => ({ t: d.t, x: n(d.x, 0, 1, 0.5), y: n(d.y, 0, 1, 0.5), s: n(d.s, 0.2, 4, 1), r: n(d.r, -180, 180, 0), c: /^#[0-9a-f]{6}$/i.test(String(d.c || '')) ? d.c : '#057A44', ...(d.txt ? { txt: String(d.txt).slice(0, 24) } : {}), ...(d.flip ? { flip: true } : {}) }));
}
const NPOS = ['auto', 'tl', 'tc', 'tr', 'bl', 'bc', 'br', 'left', 'center', 'right'];   // 💜 where the number circle sits
// ✋ line bends dragged on the preview: { line: { pointIndex: [x, y] } } in carousel-wide pixels
function cleanAdj(a) {
  const out = {}; if (!a || typeof a !== 'object') return out;
  Object.keys(a).slice(0, 6).forEach(k => { if (!/^[0-5]$/.test(k) || !a[k] || typeof a[k] !== 'object') return; const L = {};
    Object.keys(a[k]).slice(0, 60).forEach(i => { const v = a[k][i]; if (/^\d{1,2}$/.test(i) && Array.isArray(v) && v.length === 2 && v.every(n => Number.isFinite(Number(n)))) L[i] = [Math.max(-2000, Math.min(12000, Math.round(Number(v[0])))), Math.max(0, Math.min(1350, Math.round(Number(v[1]))))]; });
    if (Object.keys(L).length) out[k] = L; });
  return out;
}
function cleanLook(l) {
  if (l && typeof l === 'object' && l.kind === 'purple') {   // 💜 Bold Purple Pro
    const P = l.purple && typeof l.purple === 'object' ? l.purple : {}, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d;
    const opt = {}; ['bg', 'sub', 'line', 'hl', 'numBg', 'numInk', 'btnBg', 'btnInk', 'wave'].forEach(k => { opt[k] = hex(P[k], ''); });   // '' = follows the accent
    return { kind: 'purple', id: 'purple', name: 'Bold Purple Pro', purple: { acc: hex(P.acc, '#4B14A6'), ink: hex(P.ink, '#111111'), ...opt, num: NPOS.includes(P.num) ? P.num : 'auto',
      btn: cleanText(P.btn, 40), handle: cleanText(P.handle, 40), icons: P.icons !== false, pattern: P.pattern !== false,
      brand: typeof P.brand === 'string' ? cleanText(P.brand, 40) : 'Auntie Tobi', brandOn: P.brandOn !== false,
      vpos: ['top', 'middle', 'bottom'].includes(P.vpos) ? P.vpos : 'top', hpos: ['auto', 'left', 'center', 'right'].includes(P.hpos) ? P.hpos : 'auto' } };
  }
  if (l && typeof l === 'object' && l.kind === 'walk') {   // 🚶 Walk-through
    const F = l.walk && typeof l.walk === 'object' ? l.walk : {}, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d, num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
    return { kind: 'walk', id: 'walk', name: 'Walk-through', walk: { bg: /^i[a-z0-9]{6,30}$/.test(String(F.bg || '')) ? F.bg : '', walker: /^w[a-f0-9]{12}$/.test(String(F.walker || '')) ? F.walker : '',
      sky: hex(F.sky, '#9DB8C8'), ground: hex(F.ground, '#B9A27E'), ink: hex(F.ink, '#FFFFFF'), hl: hex(F.hl, '#FFE27A'), alt: hex(F.alt, '#BFEAF2'),
      size: num(F.size, 0.2, 1.2, 0.62), feet: num(F.feet, 0.4, 1.3, 0.97), speed: num(F.speed, 1.5, 12, 4), still: F.still === null ? null : num(F.still, -0.5, 1.5, 0.55), flip: F.flip === true, shadow: F.shadow !== false,
      hFont: ['poppins', 'londrina', 'marker', 'archivo', 'anton', 'playfair'].includes(F.hFont) ? F.hFont : 'poppins', sFont: ['caveat', 'kaushan', 'vibes', 'dmsans', 'playfair'].includes(F.sFont) ? F.sFont : 'caveat' } };
  }
  if (l && typeof l === 'object' && l.kind === 'photo') {   // 📸 Photo + text boxes
    const F = l.photo && typeof l.photo === 'object' ? l.photo : {}, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d, num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
    return { kind: 'photo', id: 'photo', name: 'Photo + text boxes', photo: { bg: /^i[a-z0-9]{6,30}$/.test(String(F.bg || '')) ? F.bg : '', z: num(F.z, 1, 2.5, 1), fx: num(F.fx, 0, 1, 0.5), fy: num(F.fy, 0, 1, 0.25),
      box: hex(F.box, '#FFFFFF'), sub: hex(F.sub, '#E1251B'), ypos: num(F.ypos, 0.35, 0.97, 0.9), bang: F.bang !== false, gap: Math.round(num(F.gap, 0, 3, 0)),
      fade: num(F.fade, 0, 0.9, 0), fadeCol: hex(F.fadeCol, '#FFFFFF'), who: cleanText(F.who, 300) } };
  }
  if (l && typeof l === 'object' && l.kind === 'news') {   // 📰 News
    const F = l.news && typeof l.news === 'object' ? l.news : {}, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d, f = Number(F.fade);
    return { kind: 'news', id: 'news', name: 'News', news: { hl: hex(F.hl, '#FFE01B'), ink: hex(F.ink, '#FFFFFF'), fade: Number.isFinite(f) ? Math.max(0.3, Math.min(1, f)) : 0.85, badge: F.badge !== false } };
  }
  if (l && typeof l === 'object' && l.kind === 'tweet') {   // 🐦 Tweet → Carousel
    const F = l.tweet && typeof l.tweet === 'object' ? l.tweet : {}, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d;
    return { kind: 'tweet', id: 'tweet', name: 'Tweet', tweet: { theme: ['light', 'dim', 'black', 'green'].includes(F.theme) ? F.theme : 'light', name: cleanText(F.name, 80), handle: cleanText(F.handle, 40).replace(/^@/, ''),
      verified: !!F.verified, date: /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(String(F.date || '')) ? F.date : '', avatar: /^i[a-z0-9]{6,30}$/.test(String(F.avatar || '')) ? F.avatar : '',
      showAv: F.showAv !== false, showDate: F.showDate !== false, via: F.via !== false, hl: hex(F.hl, '#1D9BF0'), url: /^https:\/\/x\.com\/[\w/]{1,80}$/.test(String(F.url || '')) ? F.url : '' } };
  }
  if (l && typeof l === 'object' && l.kind === 'share') {   // 🇳🇬 Nigerians share
    const F = l.share && typeof l.share === 'object' ? l.share : {}, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d;
    return { kind: 'share', id: 'share', name: 'Nigerians share', share: { frame: hex(F.frame, '#0B7A43'), gold: hex(F.gold, '#D9B13B'), ink: hex(F.ink, '#111111'), band: hex(F.band, '#FFFFFF') } };
  }
  if (l && typeof l === 'object' && l.kind === 'ftl') {   // 🧵 Follow the line
    const F = l.ftl && typeof l.ftl === 'object' ? l.ftl : {}, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : d, num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
    return { kind: 'ftl', id: 'ftl', name: 'Follow the line', ftl: { bg: hex(F.bg, '#F2C6C9'), ink: hex(F.ink, '#4A1525'), hl: hex(F.hl, '#C8553D'), sub: hex(F.sub, '#3A2A2E'),
      head: ['playfair', 'fraunces', 'anton', 'archivo', 'poppins', 'caveat'].includes(F.head) ? F.head : 'playfair', body: ['dmsans', 'inter', 'poppins', 'playfair'].includes(F.body) ? F.body : 'dmsans',
      thick: num(F.thick, 4, 30, 12), wig: num(F.wig, 0, 2.5, 1), seed: Math.floor(num(F.seed, 0, 1e7, 7)), order: Array.isArray(F.order) ? F.order.slice(0, 6).map(v => Math.floor(num(v, 0, 5, 0))) : null,
      oneMore: F.oneMore !== false, oneMoreText: cleanText(F.oneMoreText, 60), caps: ['auto', 'up', 'as', 'title'].includes(F.caps) ? F.caps : 'auto', dots: F.dots !== false, adj: cleanAdj(F.adj) } };
  }
  if (l && typeof l === 'object' && l.kind === 'spot') {   // 📣 Business Spotlight
    const F = l.spot && typeof l.spot === 'object' ? l.spot : {}, d = Math.round(Number(F.design));
    const pal = ['green', 'naija', 'greengold', 'navygreen', 'navygold', 'yellow', 'blackgold', 'mint'].includes(F.pal) || /^#[0-9a-f]{6}$/i.test(String(F.pal || '')) ? String(F.pal).toLowerCase() : 'green';
    return { kind: 'spot', id: 'spot', name: 'Business Spotlight', spot: { design: d >= 1 && d <= 8 ? d : 1, inner: F.inner === 'classic' ? 'classic' : 'match', pal, ...(/^#[0-9a-f]{6}$/i.test(String(F.bg || '')) ? { bg: String(F.bg).toLowerCase() } : {}), ...['ik', 'fl', 'fr'].reduce((m, k) => (typeof F[k] === 'string' ? Object.assign(m, { [k]: cleanText(F[k], 60) }) : m), {}) } };
  }
  if (!l || typeof l !== 'object' || l.kind !== 'spec') return null;
  return { kind: 'spec', name: cleanText(l.name, 40) || 'My look', styleId: String(l.styleId || '').slice(0, 40), spec: require('./stylecar').cleanSpec(l.spec) };
}
function clean(raw, prev) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const slides = (Array.isArray(raw.slides) ? raw.slides : []).slice(0, 40).map(cleanSlide);   // no practical limit (40 keeps a carousel a sensible size)
  if (!slides.length) throw new HttpError(400, 'no_slides', 'Add at least one slide.');
  return {
    title: cleanText(raw.title, 140) || slides[0].heading.replace(/\*\*/g, '').slice(0, 140) || 'Untitled carousel',
    slides,
    numbers: raw.numbers !== false,
    handle: raw.handle !== false,
    swipe: raw.swipe !== false,
    // 👉 Swipe sign: on the cover / every slide but the last / off · plain text, pill or arrow · where it sits
    ...(['cover', 'all', 'off'].includes(raw.swipeMode) ? { swipeMode: raw.swipeMode } : {}),
    swipeStyle: ['text', 'pill', 'arrow'].includes(raw.swipeStyle) ? raw.swipeStyle : 'text',
    swipePos: ['br', 'bc', 'mr'].includes(raw.swipePos) ? raw.swipePos : 'br',
    brush: raw.brush !== false,
    style: STYLES.includes(raw.style) ? raw.style : 'classic',
    hs: scale(raw.hs, 0.6, 1.4),
    bs: scale(raw.bs, 0.6, 1.4),
    look: cleanLook(raw.look),   // null = 📝 Auntie Tobi White (the bold headline template)
    caption: multi(raw.caption, 2200),
    hashtags: multi(raw.hashtags, 600),
    status: raw.status === 'posted' ? 'posted' : 'draft',
    postedAt: raw.status === 'posted' ? (prev && prev.postedAt) || core.nowIso() : '',
  };
}

async function list() {
  const cur = (await getJson(KEY)) || { items: {} };
  return Object.values(cur.items).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}
async function save(raw, by) {
  let out;
  await cas(KEY, cur => {
    cur = cur || { items: {} };
    const prev = raw && raw.id ? cur.items[raw.id] : null;
    if (raw && raw.id && !prev) throw new HttpError(404, 'not_found', 'That carousel no longer exists.');
    const now = core.nowIso();
    out = { ...(prev || { id: `t${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`, createdBy: by, createdAt: now }), ...clean(raw, prev), updatedAt: now, updatedBy: by };
    cur.items[out.id] = out;
    const ids = Object.values(cur.items).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).map(x => x.id);
    ids.slice(MAX).forEach(id => { delete cur.items[id]; });
    return cur;
  });
  return out;
}
async function remove(id) {
  await cas(KEY, cur => { if (!cur || !cur.items[id]) return undefined; delete cur.items[id]; return cur; });
  return true;
}

// ✨ AI writes every slide at once
async function write(notes, opts) {
  notes = String(notes || '').replace(/\r/g, '').trim().slice(0, 6000);
  if (notes.length < 10) throw new HttpError(400, 'too_short', 'Paste a bit more information first.');
  const n = Math.min(10, Math.max(3, Number(opts && opts.count) || 7));
  const end = !opts || opts.end !== false;
  const tips = n - 1 - (end ? 1 : 0);
  const settings = await core.getSettings();
  const messages = [
    { role: 'system', content:
`You write Instagram carousels for Auntie Tobi (@auntietobi_uk) — a warm, trusted UK guide for Nigerians living in the UK. Voice: friendly, clear, practical, British English, a little Naija warmth, never over-the-top.
STRICT: use ONLY facts in the notes (general everyday tips are fine if the notes ask for tips). Never invent dates, prices, numbers, eligibility or links.
The design is a bold headline template: big CAPITAL letters, with the key words in green. Mark the green words by wrapping them in **double asterisks**.
Write exactly ${n} slides:
- Slide 1, kind "cover": "heading" is a scroll-stopping hook, 6–12 words, ending with the key phrase in green, e.g. "5 small ways to make life in the UK feel **less stressful!**". If the slides are a list, start with the number (${tips}). "body" empty.
- Next ${tips} slides, kind "tip": "heading" 2–6 words with 1–3 words in **green**, e.g. "Plan your **week on Sunday**". "body" 12–30 words of practical, specific explanation (plain text, no asterisks, no emoji).
${end ? '- Last slide, kind "end": "heading" like "Save this & share with **someone who needs it!**" (vary it to fit the topic), "body": "Follow @auntietobi_uk for more".' : ''}
No emoji in headings. Also write an Instagram caption (60–140 words, ends with a question to drive comments) and 8–12 relevant hashtags (space-separated, include #NigeriansInUK #AuntieTobi).
Return ONLY JSON: {"title": string, "slides": [{"kind","heading","body"}], "caption": string, "hashtags": string}` },
    { role: 'user', content: `NOTES:\n${notes}` },
  ];
  const out = await gen.callModel(messages, 2000, settings, { json: true, raw: true });
  gen.addGlobal(core.monthKey(), { tool: 'carousel', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let j;
  try { j = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (_) { throw new HttpError(502, 'ai_error', 'The AI reply came back garbled — please try again.'); }
  const slides = (Array.isArray(j.slides) ? j.slides : []).slice(0, 10).map(cleanSlide).filter(s => s.heading || s.body);
  if (slides.length < 2) throw new HttpError(502, 'ai_error', 'The AI couldn’t write that just now — please try again.');
  slides.forEach((s, i) => { s.kind = i === 0 ? 'cover' : (end && i === slides.length - 1 ? 'end' : 'tip'); s.align = s.kind === 'tip' ? 'left' : 'center'; });
  return { title: cleanText(j.title, 140) || slides[0].heading.replace(/\*\*/g, ''), slides, caption: multi(j.caption, 2200), hashtags: multi(j.hashtags, 600) };
}

module.exports = { list, save, remove, write, KINDS };
