'use strict';
/*
 * 🌐 Website settings (HQ → 🌐 Website) — file: sitecfg.js — what the directory website shows, controlled from HQ.
 *   hq/website  {
 *     heading, sub,                       // the banner text (blank = the default)
 *     video: true, vidOff: [clipId, …],   // 🎬 banner video on/off, and London clips that are switched off (see VIDEOS)
 *     adsOn: true,                        // 📣 show adverts at all
 *     ads:   [ { kind: 'biz',  slug, img: 'flyer'|'photo', link, on }        // a business's flyer/photo
 *            | { kind: 'pic',  id, pic, title, link, on }                    // our own picture banner
 *            | { kind: 'text', id, title, text, btn, link, bg, fg, on } ],   // our own text banner (e.g. Business Club)
 *       (every advert also has pages: ['home','list',…] — the pages it may show on; missing = all of them)
 *     adPlaces: { home: {on, n}, list: {on, n, pos}, biz: {on, n, pos}, cats: {on, n}, articles: {on, n, pos}, market: {on, n} }
 *                                         // 📍 where adverts show, how many at once, and where on the page (see PLACES)
 *     adTitle: '', adLabel: 'Advert',     // a heading above the adverts (blank = none) and the word on each advert's badge (blank = no badge)
 *     rotate: true,                       // true: a different advert on each visit; false: always the first one that's on
 *     pins:  [slug, …],                   // these Featured businesses lead the Featured block, in this order
 *     design: { hero, featured, filters, catStyle, cfStyle, card, imgFit, page, cols }   // 🎨 the look (see DESIGN)
 *     colors: { main, header, verBg, … }  // 🎨 colours (see COLORS); missing = the standard colour
 *     blocks: { home: [block…], list: [block…], biz: [block…] }   // 🧱 page sections, in order (see BLOCKS)
 *     footer: { wa: {t,p,b}, sunday: {t,p,b}, cards: {t,p,b} }   // the three footer boxes' words
 *     seo: { '/directory/<cat>[/<town>]': { title, intro, faq: [{q, a}] } }   // 🔎 Directory page words — replaces the automatic ones (blank = automatic)
 *     social: { instagram, facebook, tiktok, linkedin, youtube, x, whatsapp }   // 🔗 Auntie Tobi's own profiles: footer icons + Google's "same organisation" list
 *                                         //   blank = the standard link (Instagram, WhatsApp Channel) or not shown (the others)
 *     updatedAt, by
 *   }
 */
const core = require('./core');

const KEY = 'hq/website';
const DEF = { heading: '', sub: '', ads: [{ kind: 'biz', slug: 'xander-afritrade-ltd', img: 'flyer', on: true }], rotate: true, pins: [] };
// 🎨 design choices (first one = the default, which is today's look)
const DESIGN = {
  hero: ['classic', 'split', 'minimal', 'wave', 'card', 'magazine'],
  featured: ['spotlight', 'marquee', 'grid', 'carousel', 'minimal', 'stack'],
  filters: ['iconside', 'above', 'sidebar', 'drawer'],
  catStyle: ['pills', 'tree', 'cards', 'accordion', 'minimal'],
  cfStyle: ['classic', 'card', 'floating', 'inline'],   // custom fields — not used until custom fields exist
  card: ['business', 'standard'],
  imgFit: ['fill', 'fit'],
  page: ['business', 'standard'],
  cols: ['4', '3', '2', '1'],
};
const design = d => { d = d || {}; const o = {}; for (const k of Object.keys(DESIGN)) o[k] = DESIGN[k].includes(String(d[k])) ? String(d[k]) : DESIGN[k][0];
  if (String(d.fv || '') !== '2') o.filters = 'iconside';   // Dec 2026: everyone moves once to the new icon sidebar (Seun chose design C); after that HQ's choice sticks
  o.fv = '2'; return o; };
// 🎨 colours you can change: [key, group, label, standard colour]
const COLORS = [
  ['main', 'Main colour', 'Buttons, links, filter pills, WhatsApp chips', '#059669'], ['mainDark', 'Main colour', 'Buttons when you point at them', '#047857'],
  ['header', 'Header & menu', 'Bar background', '#059669'], ['headerText', 'Header & menu', 'Menu text', '#FFFFFF'],
  ['banner', 'Banner', 'Background (no video, and the Wave style)', '#047857'],
  ['featBorder', 'Featured', 'Card border', '#059669'], ['featBadge', 'Featured', '“⭐ Featured” badge', '#059669'], ['featBadgeText', 'Featured', 'Badge text', '#FFFFFF'],
  ['verBg', 'Verified strip', 'Background', '#102A43'], ['verText', 'Verified strip', 'Text', '#FFFFFF'], ['verIcon', 'Verified strip', 'Shield icon', '#34D399'],
  ['cardBg', 'Business cards', 'Background', '#FFFFFF'], ['cardBorder', 'Business cards', 'Border', '#E2E8F0'], ['cardTitle', 'Business cards', 'Business name', '#1E293B'],
  ['fpill', 'Business page', '“Featured” pill at the top', '#2563EB'],
  ['footerBg', 'Footer', 'Background', '#102A43'], ['footerText', 'Footer', 'Text and links', '#D9E2EC'],
  ['pageBg', 'Page', 'Page background', '#FFFFFF'], ['headings', 'Page', 'Section headings', '#111827'],
];
// 📍 pages that can show adverts: [name, positions (first = standard), standard on/off, standard number]
const PLACES = {
  home: ['🏠 Home page (sidebar)', [], true, 1],
  list: ['📋 Business list pages', ['top', 'bottom', 'between'], false, 2],
  biz: ['🪪 Business pages', ['side', 'bottom'], false, 1],
  cats: ['🗂️ Categories page', [], false, 2],
  articles: ['📰 Articles', ['bottom', 'top'], false, 2],
  market: ['🛍️ Marketplace product pages', [], false, 1],
};
const POS_NAMES = { top: 'Above the list', bottom: 'Below', between: 'In between (every 8 businesses)', side: 'Side, under Quick Actions' };
// 🎬 London clips for the banner (Pexels, free to use)
const VIDEOS = [['35286691/14949191_960_540_60fps', 'Big Ben, Westminster'], ['5372949/5372949-sd_960_540_30fps', 'Houses of Parliament'], ['34313773/14536614_960_540_24fps', 'The Shard at sunset'], ['3555556/3555556-sd_960_540_30fps', 'Central London'], ['37315539/15805515_960_540_50fps', 'Westminster Bridge'], ['17631897/17631897-sd_960_540_30fps', 'London Eye'], ['18212760/18212760-sd_960_540_25fps', 'Black cab on Westminster Bridge'], ['2235745/2235745-sd_960_540_30fps', 'London at night'], ['7197886/7197886-sd_960_540_30fps', 'London Bridge']];
// 🧱 blocks: type → [name, built-in?, pages it can go on]
const BLOCKS = {
  featured: ['⭐ Featured businesses', 1, ['home']], cats: ['🗂️ Browse by category', 1, ['home']], newbiz: ['🆕 New businesses', 1, ['home']],
  news: ['📰 Latest news', 1, ['home']], articles: ['📚 Latest articles', 1, ['home']], more: ['🔁 More businesses like this', 1, ['biz']],
  addcta: ['💚 “Add your Business” box', 1, ['home', 'list', 'biz']],
  market: ['🛍️ Marketplace', 0, ['home', 'list', 'biz']], events: ['📅 Upcoming events', 0, ['home', 'list', 'biz']],
  picture: ['📢 Picture banner', 0, ['home', 'list', 'biz']], text: ['✍️ Text and button', 0, ['home', 'list', 'biz']],
  wachannel: ['💬 Join the WhatsApp channel', 0, ['home', 'list', 'biz']], sunday: ['📰 Sunday Update sign-up', 0, ['home', 'list', 'biz']],
  bizset: ['🏪 Businesses from a category / town', 0, ['home', 'list', 'biz']],
};
const DEF_BLOCKS = {
  home: ['featured', 'cats', 'newbiz', 'news', 'articles', 'addcta'].map(t => ({ id: t, type: t, on: true })),
  list: [{ id: 'addcta', type: 'addcta', on: true, pos: 'bottom' }],
  biz: [{ id: 'more', type: 'more', on: true }, { id: 'addcta', type: 'addcta', on: true }],
};
const FOOTER = {
  wa: { t: 'Join our WhatsApp Channel', p: 'UK news, events and opportunities for Nigerians — straight to your WhatsApp.', b: 'Join the channel' },
  sunday: { t: 'Auntie Tobi’s Sunday Update', p: 'One friendly email every Sunday: the week’s UK updates, events and a business to support.', b: 'Subscribe free' },
  cards: { t: 'Create a celebration card', p: 'Birthdays, weddings, naming ceremonies — make a beautiful card and share the link.', b: 'Make a card' },
};
// 🔗 Auntie Tobi's own profiles — [key, name, standard link, allowed web addresses]
const SOCIAL = [
  ['instagram', 'Instagram', 'https://www.instagram.com/auntietobi_uk/', /^(www\.)?instagram\.com$/],
  ['facebook', 'Facebook', '', /^((www|m|web)\.)?(facebook|fb)\.com$/],
  ['tiktok', 'TikTok', '', /^(www\.)?tiktok\.com$/],
  ['linkedin', 'LinkedIn', '', /^([a-z]{2,3}\.)?linkedin\.com$/],
  ['youtube', 'YouTube', '', /^((www|m)\.)?youtube\.com$/],
  ['x', 'X (Twitter)', '', /^(www\.)?(x|twitter)\.com$/],
  ['whatsapp', 'WhatsApp Channel', 'https://whatsapp.com/channel/0029VbE21JgE50Un7MSnm50e', /^(www\.)?whatsapp\.com$/],
];
function socialUrl(v, re) {
  v = String(v == null ? '' : v).trim(); if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
  try { const u = new URL(v); if (!re.test(u.hostname.toLowerCase())) return null; u.protocol = 'https:'; u.hash = ''; return u.toString().slice(0, 200); } catch (e) { return null; }
}
// the links to use: saved ones, else the standard ones
function socialLinks(saved) { const o = {}; for (const [k, , d] of SOCIAL) { const v = saved && saved[k]; if (v || d) o[k] = v || d; } return o; }
const DEFAULT_HEADING = 'Find trusted Nigerian businesses near you';
const DEFAULT_SUB = 'Caterers, makeup artists, wig vendors and more — across the UK.';

const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const slugOk = s => /^[a-z0-9][a-z0-9-]{0,100}$/.test(String(s || ''));
const hex = h => (/^#[0-9a-f]{6}$/i.test(String(h || '')) ? String(h).toUpperCase() : '');
// links: a page on our site (/…) or a full web address (https://…); anything else is dropped
const link = u => { u = String(u || '').trim().slice(0, 500); return /^\/[^\s"'<>\\]*$/.test(u) || /^https?:\/\/[^\s"'<>\\]+$/i.test(u) || /^mailto:[^\s"'<>\\]+$/i.test(u) ? u : ''; };
const idOk = s => (/^[a-z0-9-]{1,40}$/i.test(String(s || '')) ? String(s) : Math.random().toString(36).slice(2, 10));

function normAd(a) {
  const kind = a.kind === 'pic' || a.kind === 'text' ? a.kind : 'biz', on = a.on !== false, ln = link(a.link);
  const pages = Array.isArray(a.pages) ? [...new Set(a.pages.filter(p => PLACES[p]))] : Object.keys(PLACES);
  if (kind === 'biz') return slugOk(a.slug) ? { kind, slug: a.slug, img: a.img === 'photo' ? 'photo' : 'flyer', title: clean(a.title, 80), link: ln, on, pages } : null;
  if (kind === 'pic') { const pic = link(a.pic); return pic ? { kind, id: idOk(a.id), pic, title: clean(a.title, 80), link: ln, on, pages } : null; }
  return { kind, id: idOk(a.id), title: clean(a.title, 80) || 'Your banner', text: clean(a.text, 200), btn: clean(a.btn, 30), link: ln, bg: hex(a.bg) || '#102A43', fg: hex(a.fg) || '#D4AF37', on, pages };
}
function normBlock(b, page) {
  if (!b || !BLOCKS[b.type] || !BLOCKS[b.type][2].includes(page)) return null;
  const o = { id: idOk(b.id), type: b.type, on: b.on !== false, title: clean(b.title, 90) };
  if (page === 'list') o.pos = b.pos === 'top' ? 'top' : 'bottom';
  if (['newbiz', 'news', 'articles', 'market', 'events', 'bizset'].includes(b.type)) o.n = Math.min(12, Math.max(1, parseInt(b.n, 10) || (b.type === 'news' || b.type === 'articles' || b.type === 'events' ? 3 : 6)));
  if (b.type === 'addcta' || b.type === 'text') { o.text = clean(b.text, 240); o.btn = clean(b.btn, 30); o.link = link(b.link); }
  if (b.type === 'text') { o.bg = hex(b.bg) || '#102A43'; o.fg = hex(b.fg) || '#FFFFFF'; }
  if (b.type === 'picture') { o.pic = link(b.pic); o.link = link(b.link); }
  if (b.type === 'bizset') { o.cat = slugOk(b.cat) ? b.cat : ''; o.town = slugOk(b.town) ? b.town : ''; }
  return o;
}
// 🏠 the website home page (HQ → ✏️ Edit a page → Home page): every word, which sections show and in what order, and the banner picture
// [key, section, label, standard text, max length, lines?]
const HOME_TEXT = [
  ['seoT', 'seo', 'Google title', 'Auntie Tobi — Nigerian businesses, news and answers for Nigerians in the UK', 90],
  ['seoD', 'seo', 'Google description ({n} = number of businesses)', 'Find {n} trusted Nigerian businesses across the UK, read UK news and guides for Nigerians, discover community events and ask Auntie Tobi anything — free.', 200],
  ['h1a', 'hero', 'Headline — first part', 'Your trusted Auntie for', 60], ['h1b', 'hero', 'Headline — green part', 'life in the UK', 60], ['h1c', 'hero', 'Headline — end', '🇳🇬🇬🇧', 30],
  ['lead', 'hero', 'Intro', 'Find trusted Nigerian businesses near you, get clear answers to everyday UK questions, and never miss what’s happening in the community.', 260],
  ['appT', 'hero', '“App” button — title', 'Use the app', 40], ['appS', 'hero', '“App” button — small text', 'Ask Auntie anything · notifications · home-screen icon', 80],
  ['webT', 'hero', '“Website” button — title', 'Browse the website', 40], ['webS', 'hero', '“Website” button — small text', 'Businesses, news, articles and events', 80],
  ['bub1', 'hero', 'Picture bubble 1 ({n} = number of businesses)', '🏪 {n} Nigerian businesses', 50], ['bub2', 'hero', 'Picture bubble 2', '✅ Checked by Auntie Tobi', 50],
  ['catsH', 'cats', 'Heading', 'Browse by Category', 60],
  ['featH', 'featured', 'Heading', '⭐ Featured Businesses', 60],
  ['abK', 'about', 'Small label', '💚 About Auntie Tobi', 50], ['abH', 'about', 'Heading', 'Why Auntie Tobi?', 80],
  ['abP1', 'about', 'Paragraph 1', 'Moving to the UK — or building a life here — comes with a hundred questions. Where do I find a Nigerian caterer for my child’s birthday? How does the NHS work? What changed with council tax this year?', 500],
  ['abP2', 'about', 'Paragraph 2', 'Auntie Tobi is the warm, knowledgeable Auntie every Nigerian in the UK deserves: practical, honest and always on your side.', 500],
  ['misH', 'about', 'Box 1 — title', '🎯 Our mission', 50], ['misP', 'about', 'Box 1 — text', 'Make life in the UK easier for every Nigerian — and help Nigerian businesses grow.', 220],
  ['proH', 'about', 'Box 2 — title', '🤝 Our promise', 50], ['proP', 'about', 'Box 2 — text', 'Clear information from official sources, and businesses we’ve actually checked.', 220],
  ['doK', 'does', 'Small label', 'What Auntie Tobi does', 50], ['doH', 'does', 'Heading', 'Three things, done well.', 80],
  ['d1I', 'does', 'Card 1 — icon', '🏪', 8], ['d1H', 'does', 'Card 1 — title', 'Find', 40], ['d1P', 'does', 'Card 1 — text', 'Trusted Nigerian businesses near you.', 120], ['d1L', 'does', 'Card 1 — list (one per line)', 'Caterers, makeup, hair, events\nFood shops & restaurants\nChecked & verified listings', 300, 1],
  ['d2I', 'does', 'Card 2 — icon', '📚', 8], ['d2H', 'does', 'Card 2 — title', 'Learn', 40], ['d2P', 'does', 'Card 2 — text', 'Answers to everyday UK questions.', 120], ['d2L', 'does', 'Card 2 — list (one per line)', 'NHS, money, benefits, work\nDriving theory & Life in the UK tests\nNews that matters to Nigerians', 300, 1],
  ['d3I', 'does', 'Card 3 — icon', '🎉', 8], ['d3H', 'does', 'Card 3 — title', 'Connect', 40], ['d3P', 'does', 'Card 3 — text', 'Never miss what’s happening.', 120], ['d3L', 'does', 'Card 3 — list (one per line)', 'Nigerian events across the UK\nCelebration cards\nSunday Update email', 300, 1],
  ['trK', 'trust', 'Small label', 'Why people trust us', 50], ['trH', 'trust', 'Heading', 'We take “trusted” seriously.', 80],
  ['t1I', 'trust', 'Card 1 — icon', '✅', 8], ['t1H', 'trust', 'Card 1 — title', 'Businesses we check', 50], ['t1P', 'trust', 'Card 1 — text', 'Companies House, trading and contact checks — and we re-check every year.', 200],
  ['t2I', 'trust', 'Card 2 — icon', '📑', 8], ['t2H', 'trust', 'Card 2 — title', 'Official sources', 50], ['t2P', 'trust', 'Card 2 — text', 'Guides are checked against GOV.UK, NHS and Citizens Advice before they go out.', 200],
  ['t3I', 'trust', 'Card 3 — icon', '💚', 8], ['t3H', 'trust', 'Card 3 — title', 'Free for the community', 50], ['t3P', 'trust', 'Card 3 — text', 'The app, the directory and the guides are free to use.', 200],
  ['talk', 'trust', '“Talk to us” label', '💬 Talk to us:', 40], ['waN', 'trust', 'WhatsApp number (with country code, no +)', '447594674940', 20], ['waT', 'trust', 'WhatsApp button text', 'WhatsApp our team', 40],
  ['ig', 'trust', 'Instagram username', 'auntietobi_uk', 40], ['em', 'trust', 'Email address', 'info@auntietobi.co.uk', 80],
  ['nolH', 'nolly', 'Heading', '🎬 Trending Nollywood movies on YouTube', 60], ['nolN', 'nolly', 'How many films (3–8)', '4', 1],
  ['newsH', 'news', 'Heading', '📰 Latest news & guides', 60], ['newsN', 'news', 'How many articles (1–6)', '3', 1],
  ['evH', 'events', 'Heading', '📅 Upcoming events', 60], ['evN', 'events', 'How many events (1–6)', '3', 1],
  ['apH', 'app', 'Heading', 'Auntie Tobi is even better in the app 📱', 80], ['apL', 'app', 'List (one per line)', 'Ask Auntie anything, any time\nNotifications for news, events and deadlines\nAn icon on your home screen — no app store needed', 300, 1],
  ['apB', 'app', 'Button', '📱 Open the app — it’s free', 50], ['apQ', 'app', 'Chat sample — question', 'Where can I find a Nigerian caterer in Leeds?', 120], ['apA', 'app', 'Chat sample — answer', 'Here are some checked caterers near Leeds 💚 Tap one to message them on WhatsApp.', 200],
  ['owH', 'own', 'Heading', 'Own a Nigerian business in the UK?', 80], ['owP', 'own', 'Text', 'List it free — it shows on the website, in the app and in Auntie Tobi’s answers.', 200], ['owB', 'own', 'Button', '➕ Add your Business', 40],
];
const HOME_SECTIONS = [['cats', '🗂️ Categories'], ['featured', '⭐ Featured Businesses'], ['about', '💚 Why Auntie Tobi?'], ['does', '🧩 What Auntie Tobi does'], ['trust', '🛡️ Why people trust us'], ['news', '📰 Latest news & guides'], ['events', '📅 Upcoming events'], ['nolly', '🎬 Trending Nollywood movies on YouTube'], ['app', '📱 The app section'], ['own', '➕ Own a business banner']];
const HOME_DEF = Object.fromEntries(HOME_TEXT.map(x => [x[0], x[3]]));
const afterNews = o => Math.max(o.indexOf('news'), o.indexOf('events')) + 1 || o.length;
function normHome(h) {
  h = h && typeof h === 'object' ? h : {};
  const t = {}, src = h.t || {};
  for (const [k, , , def, max, lines] of HOME_TEXT) {
    if (src[k] == null) continue;
    let v = String(src[k]).replace(/\r/g, '');
    v = lines ? v.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 8).join('\n').slice(0, max) : v.replace(/\s+/g, ' ').trim().slice(0, max);
    if (k === 'waN') v = v.replace(/\D/g, '').slice(0, 15);
    if (k === 'ig') v = v.replace(/^@/, '').replace(/[^\w.]/g, '');
    if (k === 'nolN') v = String(Math.min(8, Math.max(3, parseInt(v, 10) || 4)));
    if (k === 'newsN' || k === 'evN') v = String(Math.min(6, Math.max(1, parseInt(v, 10) || 3)));
    if (v !== def) t[k] = v;
  }
  const ids = HOME_SECTIONS.map(x => x[0]), seen = new Set();
  const saved = (Array.isArray(h.order) ? h.order : []).filter(x => ids.includes(x) && !seen.has(x) && seen.add(x));
  if (saved.length && !seen.has('nolly')) { seen.add('nolly'); saved.splice(afterNews(saved), 0, 'nolly'); }   // 🎬 new (31 Dec 2026): straight after news & events
  const order = saved.concat(ids.filter(x => !seen.has(x)));
  const off = [...new Set((Array.isArray(h.off) ? h.off : []).filter(x => ids.includes(x)))];
  const im = String(h.img || '').replace(/^https?:\/\/[^/]+/, ''), img = /^\/(bimg|biz-img)\/[\w~.%-]+$|^\/tobi-face-(128|256|512)\.png$/.test(im) ? im : '';
  return { t, order, off, img, ...(h.nolMoved || h.order ? { nolMoved: true } : {}) };
}

function norm(v) {
  v = v || {};
  const seen = new Set();
  const ads = (Array.isArray(v.ads) ? v.ads : []).map(a => (a ? normAd(a) : null)).filter(a => a && (a.kind !== 'biz' || (!seen.has(a.slug) && seen.add(a.slug)))).slice(0, 12);
  const pins = [...new Set((Array.isArray(v.pins) ? v.pins : []).filter(slugOk))].slice(0, 8);
  const colors = {}; for (const [k] of COLORS) { const h = hex(v.colors && v.colors[k]); if (h) colors[k] = h; }
  const vids = new Set(VIDEOS.map(x => x[0]));
  const blocks = {};
  for (const page of Object.keys(DEF_BLOCKS)) {
    const src = v.blocks && Array.isArray(v.blocks[page]) ? v.blocks[page] : DEF_BLOCKS[page], ids = new Set();
    blocks[page] = src.map(b => normBlock(b, page)).filter(b => b && !ids.has(b.id) && ids.add(b.id)).slice(0, 20);
  }
  const adPlaces = {};
  for (const k of Object.keys(PLACES)) { const P = PLACES[k], a = (v.adPlaces && v.adPlaces[k]) || {}; adPlaces[k] = { on: a.on == null ? P[2] : !!a.on, n: Math.min(4, Math.max(1, parseInt(a.n, 10) || P[3])) }; if (P[1].length) adPlaces[k].pos = P[1].includes(a.pos) ? a.pos : P[1][0]; }
  const footer = {}; for (const k of Object.keys(FOOTER)) { const f = (v.footer && v.footer[k]) || {}; footer[k] = { t: clean(f.t, 60), p: clean(f.p, 160), b: clean(f.b, 30) }; }
  const seo = {};
  for (const [k, o] of Object.entries((v.seo && typeof v.seo === 'object') ? v.seo : {}).slice(0, 400)) {
    if (!/^\/directory\/[a-z0-9-]{1,60}(\/[a-z0-9-]{1,60})?$/.test(k) || !o) continue;
    const e = { title: clean(o.title, 70), intro: clean(o.intro, 400), faq: (Array.isArray(o.faq) ? o.faq : []).map(f => ({ q: clean(f && f.q, 140), a: clean(f && f.a, 600) })).filter(f => f.q && f.a).slice(0, 8) };
    if (!e.title) delete e.title; if (!e.intro) delete e.intro; if (!e.faq.length) delete e.faq;
    if (Object.keys(e).length) seo[k] = e;
  }
  const social = {}; for (const [k, , , re] of SOCIAL) { const u = socialUrl(v.social && v.social[k], re); if (u) social[k] = u; }
  return { seo, social, heading: clean(v.heading, 90), sub: clean(v.sub, 160), video: v.video !== false, vidOff: [...new Set((Array.isArray(v.vidOff) ? v.vidOff : []).filter(x => vids.has(x)))],
    adsOn: v.adsOn !== false, ads, adPlaces, adTitle: clean(v.adTitle, 60), adLabel: v.adLabel == null ? 'Advert' : clean(v.adLabel, 24), rotate: v.rotate !== false, pins, design: design(v.design), colors, blocks, footer, home: normHome(v.home), updatedAt: v.updatedAt || '', by: v.by || '' };
}

async function get() {
  const v = await core.getJson(KEY).catch(() => null);
  if (v && v.home && Array.isArray(v.home.order) && v.home.order.includes('nolly') && !v.home.nolMoved) {   // 🎬 one-off (31 Dec 2026): Nollywood after news & events
    const o = v.home.order.filter(x => x !== 'nolly'); o.splice(afterNews(o), 0, 'nolly'); v.home.order = o; v.home.nolMoved = true;
    await core.setJson(KEY, v).catch(() => {});
  }
  return norm(v || DEF);
}

async function save(who, data) {
  if (data && data.home == null) data = Object.assign({}, data, { home: (await get()).home });   // a save that doesn't carry the home page keeps it
  for (const [k, n, , re] of SOCIAL) { const raw = data && data.social && data.social[k]; if (raw && socialUrl(raw, re) === null) throw new core.HttpError(400, 'invalid', `That ${n} link doesn’t look right — paste the full address from your ${n} profile (e.g. ${({ instagram: 'https://www.instagram.com/auntietobi_uk/', facebook: 'https://www.facebook.com/auntietobi', tiktok: 'https://www.tiktok.com/@auntietobi_uk', linkedin: 'https://www.linkedin.com/company/auntie-tobi', youtube: 'https://www.youtube.com/@auntietobi', x: 'https://x.com/auntietobi', whatsapp: 'https://whatsapp.com/channel/…' })[k]}).`); }
  const v = norm(data);
  v.updatedAt = core.nowIso(); v.by = (who && (who.name || who.email)) || '';
  await core.setJson(KEY, v);
  await core.audit((who && who.email) || 'hq', 'website_settings_saved', { ads: v.ads.length, pins: v.pins.length, design: v.design, colors: Object.keys(v.colors).length }).catch(() => {});
  return v;
}

// 🖼️ a picture for an advert or a picture block (stored like business photos, served from /bimg/…)
async function putImg(dataUrl) {
  return { url: await require('./bizimg').put('web~' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), String(dataUrl || ''), 'upload') };
}

// HQ page data: the settings, the businesses / categories / towns that can be chosen, and the option lists
async function forHq() {
  const list = (await require('./bizdir').publicList()).filter(b => b.slug && b.name)
    .map(b => ({ slug: b.slug, name: b.name, featured: !!b.featured, img: b.img || '', flyer: b.carImg || '', cat: b.cat || '', loc: b.loc || '' }))
    .sort((a, b) => (b.featured - a.featured) || a.name.localeCompare(b.name));
  let cats = [], towns = [];
  try {
    const D = await require('./handlers/dirsite')._t.data();
    cats = [...D.cats.values()].map(c => ({ slug: c.slug, name: c.name, n: c.list.length })).sort((a, b) => a.name.localeCompare(b.name));
    towns = [...D.towns.values()].map(t => ({ slug: t.slug, name: t.name, n: t.list.length })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  } catch (_) { /* lists are optional */ }
  return { settings: await get(), businesses: list, cats, towns, defaults: { heading: DEFAULT_HEADING, sub: DEFAULT_SUB, footer: FOOTER }, social: SOCIAL.map(([k, n, d]) => [k, n, d]), homeText: HOME_TEXT, homeSections: HOME_SECTIONS, design: DESIGN, colors: COLORS, videos: VIDEOS, blocks: BLOCKS, places: PLACES, posNames: POS_NAMES };
}

module.exports = { SOCIAL, socialLinks, get, save, forHq, norm, normHome, HOME_TEXT, HOME_DEF, HOME_SECTIONS, putImg, PLACES, DESIGN, design, COLORS, VIDEOS, BLOCKS, FOOTER, DEFAULT_HEADING, DEFAULT_SUB };
