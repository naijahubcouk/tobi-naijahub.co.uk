'use strict';
/*
 * 🔎 Auntie Tobi chat → "what's on auntietobi.co.uk?" — file: sitesearch.js
 * Before the chat answers, it looks through what is live on the website and in the app:
 *   events (with dates like "this weekend", "tomorrow", "in January" and towns like "in Manchester"),
 *   news, articles, Marketplace items and the site's own pages/tools.
 *   (Businesses keep their own search in handlers/chat-openai.js.)
 *
 *   find(message, { city })  → { events, news, articles, products, pages, when, town, wants }
 *   instant(message, { city }) → { text, items } for questions it can answer without AI (events lists, latest news), else null
 *   context(found)           → a short block of the found items for the AI
 *   block(items)             → "<<<SITE_JSON:[…]>>>" the app turns into tappable cards
 */
const core = require('./core');

const SITE = 'https://auntietobi.co.uk';
const CACHE_MS = 2 * 60 * 1000;
let cache = { at: 0, data: null };

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MON3 = MONTHS.map(m => m.slice(0, 3));
const STOP = new Set('a an the and or of to in on at for with from by about is are was were be been am do does did can could will would should shall may might must have has had i me my we our you your it its this that these those there here what whats which who whom when where why how any some all many much more most please tell show find give list get see know near nearby around happening happen going on up coming upcoming events event uk auntie tobi naija nigerian nigerians thing things also just like want need looking look'.split(' '));
const CITIES = ['london', 'manchester', 'birmingham', 'leeds', 'liverpool', 'leicester', 'nottingham', 'bristol', 'sheffield', 'coventry', 'milton keynes', 'northampton', 'reading', 'luton', 'peterborough', 'southampton', 'newcastle', 'bradford', 'hull', 'derby', 'wolverhampton', 'cardiff', 'glasgow', 'edinburgh', 'aberdeen', 'belfast', 'brighton', 'oxford', 'cambridge', 'southport', 'swindon', 'plymouth', 'stoke', 'kettering', 'bedford', 'ipswich', 'norwich', 'chelmsford', 'basildon', 'croydon', 'peckham', 'woolwich', 'dartford', 'slough', 'watford', 'medway', 'chatham', 'maidstone', 'preston', 'bolton', 'salford', 'stockport', 'warrington', 'wigan', 'middlesbrough', 'sunderland', 'york', 'huddersfield', 'doncaster', 'swansea', 'newport', 'exeter', 'bath', 'gloucester', 'cheltenham', 'telford', 'walsall', 'dudley'];

// the website's own pages and tools
const PAGES = [
  { e: '🏪', title: 'Add your business — free', url: `${SITE}/add-business`, sum: 'List your Nigerian business on Auntie Tobi for free.', w: 'add list register my business listing join directory free listing claim' },
  { e: '🎉', title: 'Add your event — free', url: `${SITE}/add-event`, sum: 'Share your Nigerian event with the community.', w: 'add submit list post my event promote organiser organiser' },
  { e: '🤝', title: 'Auntie Tobi Business Club', url: `${SITE}/business-club`, sum: 'Featured listings, verified badge and more for Nigerian businesses.', w: 'business club membership member verified badge featured premium upgrade promote advertise' },
  { e: '🇬🇧', title: 'Life in the UK test practice', url: 'https://lifeinuktest.auntietobi.co.uk/', sum: 'Free practice questions and mock tests from the official handbook.', w: 'life in the uk test citizenship practice mock handbook questions' },
  { e: '🚗', title: 'Driving theory test practice', url: 'https://ukdrivingtheorytest.auntietobi.co.uk/', sum: 'Free driving theory practice, road signs and mock tests.', w: 'driving theory test highway code road signs practice mock licence' },
  { e: '💌', title: 'Celebration cards', url: `${SITE}/cards`, sum: 'Make a free card for birthdays, weddings, naming ceremonies and more.', w: 'card cards birthday wedding naming ceremony celebration greeting anniversary' },
  { e: '🛍️', title: 'Auntie Tobi Marketplace', url: `${SITE}/marketplace`, sum: 'Products and offers from Nigerian businesses in the UK.', w: 'marketplace buy shop products offers sell deals' },
  { e: '🏢', title: 'Nigerian business directory', url: `${SITE}/directory/all`, sum: 'Find Nigerian businesses across the UK.', w: 'directory businesses all business categories' },
  { e: '📅', title: 'All Nigerian events in the UK', url: `${SITE}/events`, sum: 'Every upcoming Nigerian event, by month and town.', w: 'events calendar what s on whats on' },
  { e: '📰', title: 'News and articles', url: `${SITE}/articles`, sum: 'UK news and guides for Nigerians in the UK.', w: 'articles blog guides news' },
  { e: '✈️', title: 'Japa guide — moving to the UK', url: `${SITE}/app?action=japa`, sum: 'Step-by-step help for moving from Nigeria to the UK.', w: 'japa move moving relocate relocating relocation new to the uk just arrived' },
];

const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9£ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const wd = d => new Date(d + 'T12:00:00Z').getUTCDay();
const fmt = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const words = q => norm(q).split(' ').filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1'));

async function data() {
  if (cache.data && Date.now() - cache.at < CACHE_MS) return cache.data;
  const out = { events: [], news: [], articles: [], products: [] };
  try {
    const f = await require('./apppub').publicFeed();
    out.events = (f.events || []).map(e => ({ t: 'event', slug: e.slug, title: e.title, date: e.eventDate, time: e.eventTime || '', loc: e.location || '', sum: plain(e.summary).slice(0, 220), img: e.imgId || '', featured: !!e.featured }));
    for (const a of f.articles || []) (a.category === 'News' ? out.news : out.articles).push({ t: a.category === 'News' ? 'news' : 'article', slug: a.slug, title: a.title, cat: a.category, sum: plain(a.summary).slice(0, 220), at: String(a.publishedAt || '').slice(0, 10), img: a.imgId || '' });
  } catch (e) { console.log('[sitesearch] feed unavailable:', e.message); }
  try { out.products = (await require('./market').feed()).slice(0, 200).map(p => ({ t: 'product', title: plain(p.name), biz: plain(p.business), cat: p.category, price: plain(p.price), sum: plain(p.desc).slice(0, 200), url: SITE + p.url, imgUrl: p.img || '' })); }
  catch (e) { console.log('[sitesearch] marketplace unavailable:', e.message); }
  cache = { at: Date.now(), data: out };
  return out;
}

// 🗓️ "this weekend", "tomorrow", "next week", "in January", "this month" … → { from, to, label }
function whenOf(q, today) {
  const s = norm(q), t = today, d = wd(t);
  const sat = addDays(t, d === 0 ? -1 : 6 - d), fri = addDays(sat, -1), sun = addDays(sat, 1), mon = addDays(t, d === 0 ? -6 : 1 - d);
  if (/\b(today|tonight)\b/.test(s)) return { from: t, to: t, label: 'today' };
  if (/\btomorrow\b/.test(s)) return { from: addDays(t, 1), to: addDays(t, 1), label: 'tomorrow' };
  if (/\bnext weekend\b/.test(s)) return { from: addDays(fri, 7), to: addDays(sun, 7), label: 'next weekend' };
  if (/\b(this )?weekend\b/.test(s)) return { from: d === 0 || d === 6 ? t : (fri < t ? t : fri), to: sun, label: 'this weekend' };
  if (/\bnext week\b/.test(s)) return { from: addDays(mon, 7), to: addDays(mon, 13), label: 'next week' };
  if (/\bthis week\b/.test(s)) return { from: t, to: addDays(mon, 6), label: 'this week' };
  if (/\bnext month\b/.test(s)) { const x = new Date(t.slice(0, 7) + '-15T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + 1); const m = x.toISOString().slice(0, 7); return { from: m + '-01', to: m + '-31', label: 'next month' }; }
  if (/\bthis month\b/.test(s)) return { from: t, to: t.slice(0, 7) + '-31', label: 'this month' };
  if (/\bchristmas\b/.test(s)) { const y = t.slice(0, 4); return { from: `${y}-12-20`, to: `${y}-12-27`, label: 'over Christmas' }; }
  if (/\bnew year\b/.test(s)) { const y = +t.slice(0, 4) + (t.slice(5, 7) === '01' ? 0 : 0); const a = t.slice(5, 7) === '01' ? `${y - 1}-12-30` : `${y}-12-30`; return { from: a, to: addDays(a, 3), label: 'over New Year' }; }
  for (let i = 0; i < 12; i++) {
    if (new RegExp(`\\b(${MONTHS[i]}|${MON3[i]})\\b`).test(s) && !(MON3[i] === 'may' && !/\bin may\b|\bmay \d|\d may\b/.test(s)) && !(MON3[i] === 'mar' && !/\bmarch\b|\bin mar\b/.test(s))) {
      const m = String(i + 1).padStart(2, '0'); let y = +t.slice(0, 4); if (`${y}-${m}` < t.slice(0, 7)) y++;
      return { from: `${y}-${m}-01`, to: `${y}-${m}-31`, label: `in ${MONTHS[i][0].toUpperCase() + MONTHS[i].slice(1)}` };
    }
  }
  return null;
}
function townOf(q, extra, userCity) {
  const s = ' ' + norm(q) + ' ';
  const list = [...new Set(CITIES.concat(extra || []))].sort((a, b) => b.length - a.length);
  const hit = list.find(c => c && s.includes(' ' + c + ' '));
  if (hit) return hit;
  if (/\b(near me|nearby|around me|close to me|my area)\b/.test(s) && userCity) return norm(userCity);
  return '';
}
function wantsOf(q) {
  const s = norm(q), product = /\b(marketplace|buy|sell|selling|product|products|shop for|order|deal|deals|offer|offers|price of)\b/.test(s);
  return {
    event: !product && /\b(event|events|party|parties|happening|owambe|concert|festival|show|shows|gig|whats on|what s on|things to do|go out|outing|comedy|church conference|gala|celebration|meet ?up|networking|weekend)\b/.test(s),
    news: /\b(news|headline|headlines|latest|breaking|what s new|whats new|update|updates)\b/.test(s),
    article: /\b(article|articles|guide|guides|blog|how to|how do|tips|explain|read)\b/.test(s),
    product: /\b(marketplace|buy|sell|selling|product|products|shop for|order|deal|deals|offer|offers|price of)\b/.test(s),
  };
}
function score(item, ws, fields) {
  let n = 0; const hay = fields.map(f => norm(item[f])).join(' ');
  for (const w of ws) { if (hay.includes(w)) n += norm(item.title).includes(w) ? 3 : 1; }
  return n;
}

async function find(message, opts) {
  opts = opts || {};
  const today = core.dayKey(), D = await data(), ws = words(message);
  const when = whenOf(message, today), wants = wantsOf(message);
  const town = townOf(message, D.events.map(e => norm(String(e.loc).split(',').map(x => x.trim()).filter(Boolean).pop() || '')).filter(x => x.length > 2), opts.city);
  const townHit = e => !town || norm(e.loc).includes(town) || (town === 'london' && /\b(se|sw|nw|ne|n|e|w|ec|wc)\d/i.test(e.loc));
  let events = D.events.filter(e => e.date >= today && (!when || (e.date >= when.from && e.date <= when.to)) && townHit(e));
  const evWords = ws.filter(w => !town || !town.includes(w)).filter(w => !MONTHS.includes(w) && !MON3.includes(w) && !/^(weekend|week|month|today|tonight|tomorrow|next|christma|year)$/.test(w));
  if (evWords.length && !(wants.event && evWords.every(w => /^(party|partie|show|festival|concert|gig|owambe|outing)$/.test(w)))) {
    const scored = events.map(e => [score(e, evWords, ['title', 'sum', 'loc']), e]);
    if (scored.some(x => x[0] > 0)) events = scored.filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1].date.localeCompare(b[1].date)).map(x => x[1]);
    else if (!wants.event && !when) events = [];
  } else if (!wants.event && !when && !town) events = [];
  if (wants.product && !when) events = [];
  events.sort((a, b) => wants.event || when ? a.date.localeCompare(b.date) : 0);
  const pick = (list, fields, min) => list.map(x => [score(x, ws, fields), x]).filter(x => x[0] >= (min || 1)).sort((a, b) => b[0] - a[0] || String(b[1].at || '').localeCompare(String(a[1].at || ''))).map(x => x[1]);
  let news = pick(D.news, ['title', 'sum']), articles = pick(D.articles, ['title', 'sum', 'cat']);
  if (wants.news && !news.length && ws.filter(w => !/^(news|latest|headline|breaking|update)$/.test(w)).length === 0) news = D.news.slice(0, 4);
  const products = pick(D.products, ['title', 'biz', 'cat', 'sum'], wants.product ? 1 : 2);
  const pages = PAGES.map(p => [score({ title: p.title, w: p.w }, ws, ['title', 'w']), p]).filter(x => x[0] >= 2).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  return { events, news, articles, products, pages, when, town, wants, today };
}

// cards for the app
function cardOf(x) {
  if (x.t === 'event') return { t: 'event', title: x.title, sub: `${fmt(x.date)}${x.time ? ' · ' + x.time : ''}`, loc: x.loc, sum: x.sum, slug: x.slug, img: x.img, web: `${SITE}/events/${encodeURIComponent(x.slug)}` };
  if (x.t === 'news' || x.t === 'article') return { t: x.t, title: x.title, sub: x.cat || '', sum: x.sum, slug: x.slug, img: x.img, web: `${SITE}/articles/${encodeURIComponent(x.slug)}` };
  if (x.t === 'product') return { t: 'product', title: x.title, sub: [x.price, x.biz].filter(Boolean).join(' · '), sum: x.sum, url: x.url, imgUrl: x.imgUrl };
  return { t: 'page', title: `${x.e} ${x.title}`, sum: x.sum, url: x.url };
}
function block(items) { return items && items.length ? `<<<SITE_JSON:${JSON.stringify(items.map(cardOf)).replace(/>>>/g, '> > >')}>>>` : ''; }
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// ⚡ questions answered straight from the website (no AI): event lists and "latest news"
async function instant(message, opts) {
  const s = norm(message);
  if (s.length > 140) return null;
  const f = await find(message, opts);
  const askEvents = f.wants.event && !f.wants.article && !f.wants.product && !/\b(how|why|should|advice|plan|planning|organi[sz]e|start|cost|price|ticket refund)\b/.test(s);
  if (askEvents) {
    const where = f.town ? ` in ${cap(f.town)}` : '';
    if (f.events.length) {
      const n = f.events.length, list = f.events.slice(0, 5);
      const text = `${n === 1 ? 'Here’s the Nigerian event' : `Here ${n > 5 ? 'are some of the' : 'are the'} ${n} Nigerian events`}${where} ${f.when ? f.when.label : 'coming up'} 🎉`;
      return { text, items: list, more: n > 5 ? { label: `See all ${n} events`, url: `${SITE}/events` } : null };
    }
    const D = await data();
    const next = D.events.filter(e => e.date >= f.today && (!f.town || norm(e.loc).includes(f.town))).slice(0, 3);
    const next2 = next.length ? next : D.events.filter(e => e.date >= f.today).slice(0, 3);
    const text = `I don’t have any Nigerian events listed${where} ${f.when ? f.when.label : 'yet'} 🙏🏾${next2.length ? ` Here’s what’s coming up${next.length ? where : ''} next:` : ' Check back soon!'}`;
    return { text, items: next2.concat([PAGES[1]].map(p => Object.assign({ t: 'page' }, p))), more: null };
  }
  if (f.wants.news && !f.wants.article && /^(latest |what s |whats |any |show me |the )?(the )?(latest )?(news|headlines|updates?|breaking news)( today| this week| please)?$/.test(s)) {
    const D = await data(), list = D.news.slice(0, 4);
    if (list.length) return { text: 'Here’s the latest news for Nigerians in the UK 📰', items: list };
  }
  return null;
}

// a short list for the AI (it writes the words; the cards show automatically)
function context(f) {
  const lines = [];
  const ev = f.events.slice(0, 5), ar = f.news.slice(0, 2).concat(f.articles.slice(0, 3)), pr = f.products.slice(0, 3), pg = f.pages.slice(0, 2);
  ev.forEach(e => lines.push(`EVENT: ${e.title} — ${fmt(e.date)}${e.time ? ' ' + e.time : ''}${e.loc ? ', ' + e.loc : ''}`));
  ar.forEach(a => lines.push(`${a.t === 'news' ? 'NEWS' : 'ARTICLE'}: ${a.title} — ${a.sum.slice(0, 140)}`));
  pr.forEach(p => lines.push(`MARKETPLACE: ${p.title}${p.price ? ' (' + p.price + ')' : ''} from ${p.biz}`));
  pg.forEach(p => lines.push(`PAGE: ${p.title} — ${p.sum}`));
  return { text: lines.join('\n'), items: [].concat(ev.slice(0, 3), ar.slice(0, 3), pr.slice(0, 2), pg.slice(0, 1)) };
}

module.exports = { find, instant, context, block, cardOf, whenOf, townOf, _t: { data, reset: () => { cache = { at: 0, data: null }; } } };
