'use strict';
// 🔗 auntietobi.co.uk/links — one easy page for new visitors (the Instagram bio link): search, ⭐ Featured businesses,
// an app-style grid of everything Auntie Tobi has, what's popular right now, and the business owner band.
// Always current: Featured businesses, the next event, the newest guide and this week's trending film come from the live data.
const core = require('../core');

const SITE = () => core.siteBase();
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CSP = "default-src 'none'; script-src 'self' https://www.googletagmanager.com; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
const WA = 'https://whatsapp.com/channel/0029VbE21JgE50Un7MSnm50e', IG = 'https://www.instagram.com/auntietobi_uk/';

const I = {   // stroke icons
  biz: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>', shop: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/>',
  news: '<path d="M4 7h16M4 11h16M4 15h10M4 19h7"/>', film: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  check: '<path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>', wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M4.5 16l5-2.5M19.5 16l-5-2.5"/>',
  gift: '<path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', case: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>', chat: '<path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>',
};
const ico = (k, c, s) => `<svg width="${s || 26}" height="${s || 26}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
const MENU = [['🏠 Home', '/home'], ['🏪 Businesses', '/directory/all'], ['🛍️ Marketplace', '/marketplace'], ['📅 Events', '/events'], ['📰 News', '/articles/category/news'], ['📚 Articles & guides', '/articles'],
  ['🎬 Nollywood movies', '/ytnollywood-movies'], null, ['➕ Add your business', '/add-business'], ['🤝 Business Club', '/business-club'], ['📱 Install the App', '/app']];
const TILES = [
  ['Businesses', '/directory/all', 'biz', '#E8F5EE', '#057A44'], ['Marketplace', '/marketplace', 'shop', '#FFF4D6', '#B7791F'], ['Events', '/events', 'cal', '#FDE8E7', '#C4302B'],
  ['Guides', '/articles', 'book', '#E6EAF2', '#0F1E36'], ['UK News', '/articles/category/news', 'news', '#E8F5EE', '#057A44'], ['Nollywood', '/ytnollywood-movies', 'film', '#FFF4D6', '#B7791F'],
  ['Life in UK test', 'https://lifeinuktest.auntietobi.co.uk/', 'check', '#FDE8E7', '#C4302B'], ['Driving theory', 'https://ukdrivingtheorytest.auntietobi.co.uk/', 'wheel', '#E6EAF2', '#0F1E36'], ['Cards', '/cards', 'gift', '#E8F5EE', '#057A44'],
];
const CSS = `
*{box-sizing:border-box}body{margin:0;background:#F7F5EF;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F1E36;line-height:1.4}
a{color:inherit;text-decoration:none}.lk{max-width:560px;margin:0 auto;background:#fff;min-height:100vh}
.top{background:#057A44;color:#fff;padding:24px 18px 18px;display:flex;flex-direction:column;gap:14px}
.brand{display:flex;align-items:center;justify-content:space-between;gap:10px}.brand a.me{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px}
.brand img{width:44px;height:44px;border-radius:50%;background:#FFB81C}
.mn{position:relative}.mn summary{list-style:none;width:46px;height:46px;border-radius:12px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;cursor:pointer}.mn summary::-webkit-details-marker{display:none}
.mn[open] summary{background:#FFB81C}.mn[open] summary svg{stroke:#0B3D24}.mm{position:absolute;right:0;top:54px;z-index:20;background:#fff;color:#0F1E36;border-radius:16px;box-shadow:0 12px 32px rgba(15,30,54,.22);padding:8px;width:250px;display:flex;flex-direction:column}
.mm a{padding:11px 12px;border-radius:10px;font-size:15px;font-weight:600}.mm a:hover{background:#F1EEE6}.mm hr{border:0;border-top:1px solid #EEE9DF;margin:6px 4px}
h1{margin:2px 0 0;font-size:25px;line-height:1.2;font-weight:800}.hb{display:flex;gap:10px;margin-top:14px}.hb a{flex:1;text-align:center;border-radius:999px;padding:11px 10px;font-weight:800;font-size:14.5px;text-decoration:none}.hb a:first-child{background:#fff;color:#057A44}.hb a:last-child{background:rgba(255,255,255,.14);color:#fff;border:1.5px solid rgba(255,255,255,.55)}
.sb{background:#fff;border-radius:14px;display:flex;align-items:center;gap:10px;padding:0 14px;height:52px}.sb input{border:0;outline:0;flex:1;min-width:0;font:15px Inter,sans-serif;color:#0F1E36;background:transparent}
.sb button{border:0;background:#0B3D24;color:#fff;border-radius:10px;height:40px;padding:0 14px;font:700 14px Inter,sans-serif;cursor:pointer}
.chips{display:flex;gap:6px;flex-wrap:wrap}.chips a{background:rgba(255,255,255,.16);border-radius:999px;padding:8px 12px;font-size:13px;font-weight:600}
.ilr{display:block;background:#0F1E36;color:#fff;border-radius:18px;padding:16px 18px;text-decoration:none;border-top:5px solid #057A44}.ilr .ik{font-size:12px;font-weight:800;letter-spacing:.5px;color:#F2D27A;text-transform:uppercase}.ilr b{display:block;font-size:18px;line-height:1.25;margin:6px 0}.ilr p{margin:0 0 12px;font-size:14px;line-height:1.5;color:#C9D3E3}.ilr .ib{display:inline-block;background:#057A44;color:#fff;border-radius:999px;padding:9px 16px;font-weight:800;font-size:14px}
.lf{background:#102A43;color:#BCCCDC;margin-top:8px;padding:28px 18px 22px}.lfi{max-width:560px;margin:0 auto}.lfb{display:flex;gap:10px;align-items:center;color:#fff;font-weight:800;font-size:19px;text-decoration:none}.lfb img{width:40px;height:40px;border-radius:50%}.lf p{margin:10px 0 0;font-size:14px}.lfa{display:flex;gap:10px;margin:16px 0 4px}.lfa a{flex:1;text-align:center;border-radius:999px;padding:11px 8px;font-weight:800;font-size:14px;text-decoration:none;background:#057A44;color:#fff}.lfa a+a{background:transparent;border:1.5px solid rgba(255,255,255,.45)}.lfg{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px;margin-top:20px}.lfg h4{margin:0 0 8px;color:#fff;font-size:14px}.lfg a{display:block;color:#BCCCDC;text-decoration:none;font-size:13.5px;padding:4px 0}.lfc{border-top:1px solid rgba(255,255,255,.14);margin-top:18px;padding-top:14px;font-size:12.5px}.lfc a{color:inherit}@media(max-width:380px){.lfg{grid-template-columns:1fr 1fr}}
.sec{padding:20px 16px 4px}.sh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0 0 12px}.sh b{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#5B6474}.sh a{font-size:13.5px;font-weight:700;color:#057A44}
.fb{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px;scrollbar-width:none}.fb::-webkit-scrollbar{display:none}
.fc{flex:0 0 100%;scroll-snap-align:start;border:1px solid #E6E2D8;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;background:#fff}
.fc i{display:block;aspect-ratio:16/10;background:#EEE9DF center/cover no-repeat}.fc i.no{display:flex;align-items:center;justify-content:center}.fc span{padding:9px 11px 11px;display:flex;flex-direction:column;gap:2px}
.fc b{font-size:17px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.fc small{font-size:12px;color:#5B6474}.fc em{font-style:normal;font-size:11.5px;font-weight:800;color:#057A44}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:92px;padding:14px 6px;border-radius:16px;text-align:center;font-size:13.5px;font-weight:700}
.pop{display:flex;flex-direction:column;gap:10px}.pi{display:flex;gap:12px;align-items:center;border:1px solid #E6E2D8;border-radius:16px;padding:10px}
.pi i{width:96px;height:62px;border-radius:10px;background:#EEE9DF center/cover no-repeat;flex:none}.pi span{display:flex;flex-direction:column;gap:2px;min-width:0}.pi b{font-size:14.5px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pi small{font-size:12.5px;color:#5B6474}.pi small.tag{font-size:11.5px;font-weight:800;color:#057A44;text-transform:uppercase;letter-spacing:.04em}
.mk{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px;scrollbar-width:none}.mk::-webkit-scrollbar{display:none}
.mc{flex:0 0 40%;scroll-snap-align:start;border:1px solid #E6E2D8;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;background:#fff}.mc i{display:flex;align-items:center;justify-content:center;aspect-ratio:1/1;background:#FFF4D6 center/cover no-repeat;font-style:normal;font-size:34px}
.mc span{padding:9px 11px 11px;display:flex;flex-direction:column;gap:2px}.mc b{font-size:13.5px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.mc em{font-style:normal;font-size:13.5px;font-weight:800;color:#057A44}.mc small{font-size:12px;color:#5B6474;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card{margin:20px 16px 0;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:12px}.card .hd{display:flex;align-items:center;gap:12px}.card .hd i{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:none}
.card .hd b{display:block;font-size:17px}.card .hd small{font-size:13px;color:#5B6474}.pills{display:flex;flex-wrap:wrap;gap:8px}.pills a{background:#F7F5EF;border-radius:999px;padding:10px 14px;font-size:14px;font-weight:600}.pills a.go{background:#057A44;color:#fff;font-weight:800}
.loop{background:#FFB81C}.loop .two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.loop .two a{background:#fff;border-radius:12px;padding:13px 12px;font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px}
.ec{flex:0 0 46%;scroll-snap-align:start;border:1px solid #E6E2D8;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;background:#fff}.ec i{display:flex;align-items:center;justify-content:center;aspect-ratio:4/5;background:#FDE8E7 center/cover no-repeat;font-style:normal;font-size:34px}
.ec span{padding:9px 11px 11px;display:flex;flex-direction:column;gap:2px}.ec em{font-style:normal;font-size:12px;font-weight:800;color:#C4302B;text-transform:uppercase;letter-spacing:.03em}.ec b{font-size:14px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ec small{font-size:12px;color:#5B6474}
@media(min-width:520px){.mc{flex-basis:28%}.ec{flex-basis:31%}}
.own{margin:20px 16px 0;background:#0F1E36;color:#fff;border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:10px}.own b{font-size:18px}.own p{margin:0;font-size:14px;color:#C9D3E3}
.own div{display:flex;gap:8px;flex-wrap:wrap}.own a{border-radius:12px;padding:12px 15px;font-size:14px;font-weight:800}.own .y{background:#FFB81C;color:#0B3D24}.own .g{background:rgba(255,255,255,.12)}
.foot{padding:20px 16px 30px;display:flex;justify-content:center;gap:10px;flex-wrap:wrap}.foot a{border:1px solid #E6E2D8;border-radius:999px;padding:10px 15px;font-size:13.5px;font-weight:700}
.end{text-align:center;font-size:12.5px;color:#5B6474;padding:0 0 28px}
.dots{display:flex;justify-content:center;gap:6px;margin-top:10px}.dots i{width:7px;height:7px;border-radius:50%;background:#D9D4C7}.dots i.on{background:#057A44;width:18px;border-radius:4px}
.ask{margin:20px 16px 0;background:#E8F5EE;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}.ask b{font-size:17px}.ask p{margin:0;font-size:14px;color:#33403A}
.ask .ch{display:flex;flex-wrap:wrap;gap:6px}.ask .ch button{border:1.5px solid #BFDCCB;background:#fff;border-radius:999px;padding:8px 12px;font:600 13.5px Inter,sans-serif;color:#0F1E36;cursor:pointer}.ask .ch button[aria-pressed=true]{background:#057A44;border-color:#057A44;color:#fff}
.ask textarea{width:100%;min-height:90px;border:1.5px solid #BFDCCB;border-radius:12px;padding:12px;font:15px Inter,sans-serif;resize:vertical;background:#fff}.ask .wa{display:flex;align-items:center;justify-content:center;gap:8px;background:#25D366;color:#073B1F;border-radius:12px;padding:14px;font-size:15px;font-weight:800}
`;
const ago = d => { const t = new Date(String(d || '')); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }); };
const evDay = d => { const t = new Date(String(d).slice(0, 10) + 'T12:00:00Z'); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
// "The Hall, 12 Mill Road, Birmingham B1 2AB" → "Birmingham"
const townOf = loc => { const P = String(loc || '').split(',').map(x => x.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i, '').replace(/\b(UK|United Kingdom|England)\b/gi, '').trim()).filter(Boolean); for (let i = P.length - 1; i >= 0; i--) if (!/\d/.test(P[i])) return P[i]; return P[P.length - 1] || ''; };
const artImg = a => a.img || (a.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(a.imgId)}` : '');
const bg = u => (u ? ` style="background-image:url('${esc(u).replace(/'/g, '%27')}')"` : '');

async function page() {
  const [D, feed, nl, mkt] = await Promise.all([
    require('./dirsite')._t.data().catch(() => ({ items: [], cats: new Map() })),
    require('../apppub').publicFeed().catch(() => ({ articles: [], events: [] })),
    require('../nolly').homeList().catch(() => ({ week: [], month: [] })),
    require('../market').feed().catch(() => []),
  ]);
  // ⭐ Featured businesses — a fair turn each day
  const day = Number(core.dayKey().replace(/-/g, '')) || 0;
  const WA_NUM = String((D.web && D.web.home && D.web.home.t && D.web.home.t.waN) || require('../sitecfg').HOME_DEF.waN || '447594674940').replace(/\D/g, '');   // the Auntie Tobi WhatsApp number (HQ → Website → Home page)
  const feat = (D.items || []).filter(b => b.featured).map((b, i) => ({ b, k: (i * 7919 + day) % 1009 })).sort((x, y) => x.k - y.k).slice(0, 10).map(x => x.b);
  // 🛍️ Marketplace: pinned first, then a fair turn each day
  const un = t => String(t || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const prods = (mkt || []).map((m, i) => ({ m, k: m.pinned ? -1 : (i * 7919 + day) % 1009 })).sort((x, y) => x.k - y.k).slice(0, 10).map(x => x.m);
  const today = core.dayKey();
  const arts = (feed.articles || []).slice().sort((x, y) => String(y.publishedAt || '').localeCompare(String(x.publishedAt || '')));
  const news = arts.find(a => a.category === 'News'), art = arts.find(a => a.category !== 'News');
  const evs = (feed.events || []).filter(e => !e.eventDate || String(e.eventDate).slice(0, 10) >= today).sort((a, b) => String(a.eventDate).localeCompare(String(b.eventDate))).slice(0, 8);
  const film = ((nl && nl.week && nl.week[0]) || (nl && nl.month && nl.month[0])) || null;
  const pop = [
    film && `<a class="pi" href="/ytnollywood-movies"><i${bg(film.img)}></i><span><small class="tag">🎬 Trending Nollywood movies</small><b>${esc(film.name)}</b><small>Top on YouTube this ${nl.week && nl.week[0] ? 'week' : 'month'}</small></span></a>`,
    news && `<a class="pi" href="/articles/${encodeURIComponent(news.slug)}"><i${bg(artImg(news))}></i><span><small class="tag">📰 News</small><b>${esc(news.title)}</b><small>${esc(ago(news.publishedAt))}</small></span></a>`,
    art && `<a class="pi" href="/articles/${encodeURIComponent(art.slug)}"><i${bg(artImg(art))}></i><span><small class="tag">📚 Article</small><b>${esc(art.title)}</b><small>${esc(ago(art.publishedAt))}</small></span></a>`,
  ].filter(Boolean);
  const title = 'Auntie Tobi — Everything for Nigerians in the UK';
  const desc = 'Find Nigerian businesses near you, events, guides, UK news, Nollywood movies and more — all in one place on Auntie Tobi.';
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE()}/links">
<meta property="og:type" content="website"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE()}/links"><meta property="og:image" content="${SITE()}/icon-512.png">
<meta name="theme-color" content="#057A44"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body><main class="lk">
<header class="top">
  <div class="brand"><a class="me" href="/home"><img src="/tobi-face-128.png" alt="">Auntie Tobi</a><details class="mn"><summary aria-label="Menu"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></summary><nav class="mm" aria-label="Menu">${MENU.map(m => m ? `<a href="${m[1]}"${/^https?:/.test(m[1]) ? ' target="_blank" rel="noopener"' : ''}>${esc(m[0])}</a>` : '<hr>').join('')}</nav></details></div>
  <h1>Everything for Nigerians in the UK, in one place</h1>
</header>
${feat.length ? `<section class="sec" aria-label="Featured businesses"><div class="sh"><b>⭐ Featured businesses</b><a href="/directory/featured">See all →</a></div><div class="fb" id="fb">${feat.map(b => {
    const img = b.img || b.carImg || '', cat = (b._cat && b._cat.name) || b.cat || '';
    return `<a class="fc" href="/biz/${encodeURIComponent(b.slug)}">${img ? `<i${bg(img)}></i>` : '<i class="no">🏪</i>'}<span><b>${esc(b.name)}</b><small>${esc([cat, b.loc].filter(Boolean).join(' · '))}</small>${b.verified ? '<em>✓ Verified</em>' : ''}</span></a>`;
  }).join('')}</div><div class="dots" id="fbd" aria-hidden="true"></div></section>` : ''}
${evs.length ? `<section class="sec" aria-label="Upcoming events"><div class="sh"><b>📅 Upcoming events</b><a href="/events">See all →</a></div><div class="mk">${evs.map(e => `<a class="ec" href="/events/${encodeURIComponent(e.slug)}">${artImg(e) ? `<i${bg(artImg(e))}></i>` : '<i>🎉</i>'}<span><em>${esc(evDay(e.eventDate))}</em><b>${esc(e.title)}</b>${townOf(e.location) ? `<small>📍 ${esc(townOf(e.location))}</small>` : ''}</span></a>`).join('')}</div></section>` : ''}
${prods.length ? `<section class="sec" aria-label="From the Marketplace"><div class="sh"><b>🛍️ From the Marketplace</b><a href="/marketplace">See all →</a></div><div class="mk">${prods.map(m => `<a class="mc" href="${esc(m.url)}">${m.img ? `<i${bg(m.img)}></i>` : `<i>${esc(m.emoji || '🛍️')}</i>`}<span><b>${esc(un(m.name))}</b>${m.price ? `<em>${esc(un(m.price))}</em>` : ''}<small>${esc(un(m.business))}</small></span></a>`).join('')}</div></section>` : ''}
${pop.length ? `<section class="sec" aria-label="Latest"><div class="sh"><b>Latest</b></div><div class="pop">${pop.join('')}</div></section>` : ''}
<section class="sec" aria-label="Explore"><div class="sh"><b>Explore</b></div><div class="grid">${TILES.map(t => `<a class="tile" href="${t[1]}" style="background:${t[3]}">${ico(t[2], t[4])}${esc(t[0])}</a>`).join('')}</div></section>
<section class="ask" aria-label="Tell Auntie Tobi what you need"><b>💬 What do you need in the UK?</b><p>Looking for a vendor, some information or any other help? Tell Auntie Tobi — we’ll reply on WhatsApp.</p>
<div class="ch" id="askC"><button type="button" data-k="A vendor or business" aria-pressed="false">🏪 A vendor</button><button type="button" data-k="Some information" aria-pressed="false">ℹ️ Information</button><button type="button" data-k="Other help" aria-pressed="false">🤝 Other help</button></div>
<label for="askT" style="position:absolute;left:-9999px">Your request</label><textarea id="askT" maxlength="600" placeholder="e.g. I need a Nigerian caterer in Leeds for 50 people in March"></textarea>
<a class="wa" id="askGo" href="https://wa.me/${esc(WA_NUM)}?text=${encodeURIComponent('Hi Auntie Tobi 👋🏾 I need help with: ')}" target="_blank" rel="noopener" data-n="${esc(WA_NUM)}">${ico('chat', '#073B1F', 20)}Send on WhatsApp</a></section>
<section class="card" style="border:1px solid #E6E2D8;background:#fff" aria-label="I run a Nigerian Business in UK"><div class="hd"><i style="background:#E6EAF2">${ico('case', '#0F1E36', 22)}</i><div><b>I run a Nigerian Business in UK</b><small>Get found by Nigerians across the UK</small></div></div>
<div class="pills"><a class="go" href="/add-business">Add your business — free</a><a href="/business-club">Business Club</a><a href="/event-promotion">Promote my event</a><a href="/group-advertising">Group advertising</a></div></section>
<section class="sec" aria-label="ILR Checker" style="padding-top:14px"><a class="ilr" href="/ilr-checker"><span class="ik">🧮 ILR Checker · New</span><b>ILR changes: will you need 5 years or 10?</b><p>From 27 January 2027 most Skilled Workers need 10 years for ILR, not 5. Answer a few quick questions to see which route you’re likely on, work out the earliest date you can apply, and tick off our ILR checklist.</p><span class="ib">Take the checker →</span></a></section>
<section class="card loop" aria-label="Stay in the loop"><b style="font-size:17px">Stay in the loop</b><div class="two"><a href="/app">${ico('phone', '#057A44', 18)}Install the App</a><a href="${WA}" target="_blank" rel="noopener">${ico('chat', '#057A44', 18)}WhatsApp Channel</a><a href="/sunday-update">${ico('mail', '#057A44', 18)}Sunday Update</a><a href="${IG}" target="_blank" rel="noopener">${ico('ig', '#057A44', 18)}Instagram</a></div></section>
<div style="height:22px"></div>
</main>
<footer class="lf"><div class="lfi"><a class="lfb" href="/home"><img src="/tobi-face-128.png" alt="">Auntie Tobi</a><p>Helping Nigerians in the UK live, work and thrive.</p>
<div class="lfa"><a href="/app">📲 Install App</a><a href="/directory">🌐 Visit the Website</a></div>
<div class="lfg"><div><h4>Directory</h4><a href="/directory">Directory home</a><a href="/directory/categories">Categories</a><a href="/directory/all">All businesses</a><a href="/add-business">Add your Business</a><a href="/business-club">Business Club</a></div>
<div><h4>Explore</h4><a href="/marketplace">Marketplace</a><a href="/articles/category/news">News</a><a href="/articles">Articles</a><a href="/events">Events</a><a href="/ilr-checker">ILR Checker</a></div>
<div><h4>Others</h4><a href="/cards">Celebration cards</a><a href="/driving-theory-test">Driving theory test</a><a href="/life-in-uk-test">Life in the UK test</a><a href="/ytnollywood-movies">Nollywood movies</a><a href="mailto:info@auntietobi.co.uk">Email us</a></div></div>
<div class="lfc">© ${new Date().getFullYear()} Auntie Tobi · Made for Nigerians in the UK 💚 · <a href="#" data-stats-settings>Cookie settings</a></div></div></footer><script src="/links-page.js?v=20261231a" defer></script><script src="/ny2027.js?v=20261231a" defer></script><script src="/site-stats.js?v=20261219b" defer></script></body></html>`;
}
exports.handler = core.handler(async (ctx) => {
  if (ctx.event.httpMethod !== 'GET' && ctx.event.httpMethod !== 'HEAD') throw new core.HttpError(405, 'method_not_allowed');
  return { statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, max-age=300, stale-while-revalidate=900' }, body: await page() };
}, { allowGet: true });
exports._t = { page };
