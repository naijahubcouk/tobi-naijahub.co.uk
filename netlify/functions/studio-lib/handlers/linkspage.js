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
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
};
const ico = (k, c, s) => `<svg width="${s || 26}" height="${s || 26}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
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
.brand img{width:44px;height:44px;border-radius:50%;background:#FFB81C}.app{background:#FFB81C;color:#0B3D24;border-radius:999px;padding:9px 15px;font-size:13.5px;font-weight:800;white-space:nowrap}
h1{margin:2px 0 0;font-size:25px;line-height:1.2;font-weight:800}
.sb{background:#fff;border-radius:14px;display:flex;align-items:center;gap:8px;padding:0 6px 0 14px;height:52px}.sb input{border:0;outline:0;flex:1;min-width:0;font:15px Inter,sans-serif;color:#0F1E36;background:transparent}
.sb button{border:0;background:#0B3D24;color:#fff;border-radius:10px;height:40px;padding:0 14px;font:700 14px Inter,sans-serif;cursor:pointer}
.chips{display:flex;gap:6px;flex-wrap:wrap}.chips a{background:rgba(255,255,255,.16);border-radius:999px;padding:8px 12px;font-size:13px;font-weight:600}
.sec{padding:20px 16px 4px}.sh{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0 0 12px}.sh b{font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#5B6474}.sh a{font-size:13.5px;font-weight:700;color:#057A44}
.fb{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px;scrollbar-width:none}.fb::-webkit-scrollbar{display:none}
.fc{flex:0 0 46%;scroll-snap-align:start;border:1px solid #E6E2D8;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;background:#fff}
.fc i{display:block;aspect-ratio:4/3;background:#EEE9DF center/cover no-repeat}.fc i.no{display:flex;align-items:center;justify-content:center}.fc span{padding:9px 11px 11px;display:flex;flex-direction:column;gap:2px}
.fc b{font-size:14px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.fc small{font-size:12px;color:#5B6474}.fc em{font-style:normal;font-size:11.5px;font-weight:800;color:#057A44}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.tile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:92px;padding:14px 6px;border-radius:16px;text-align:center;font-size:13.5px;font-weight:700}
.pop{display:flex;flex-direction:column;gap:10px}.pi{display:flex;gap:12px;align-items:center;border:1px solid #E6E2D8;border-radius:16px;padding:10px}
.pi i{width:96px;height:62px;border-radius:10px;background:#EEE9DF center/cover no-repeat;flex:none}.pi span{display:flex;flex-direction:column;gap:2px;min-width:0}.pi b{font-size:14.5px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pi small{font-size:12.5px;color:#5B6474}
.own{margin:20px 16px 0;background:#0F1E36;color:#fff;border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:10px}.own b{font-size:18px}.own p{margin:0;font-size:14px;color:#C9D3E3}
.own div{display:flex;gap:8px;flex-wrap:wrap}.own a{border-radius:12px;padding:12px 15px;font-size:14px;font-weight:800}.own .y{background:#FFB81C;color:#0B3D24}.own .g{background:rgba(255,255,255,.12)}
.foot{padding:20px 16px 30px;display:flex;justify-content:center;gap:10px;flex-wrap:wrap}.foot a{border:1px solid #E6E2D8;border-radius:999px;padding:10px 15px;font-size:13.5px;font-weight:700}
.end{text-align:center;font-size:12.5px;color:#5B6474;padding:0 0 28px}
@media(min-width:520px){.fc{flex-basis:31%}}
`;
const ago = d => { const t = new Date(String(d || '')); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }); };
const evDay = d => { const t = new Date(String(d).slice(0, 10) + 'T12:00:00Z'); return isNaN(t) ? '' : t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
// "The Hall, 12 Mill Road, Birmingham B1 2AB" → "Birmingham"
const townOf = loc => { const P = String(loc || '').split(',').map(x => x.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i, '').replace(/\b(UK|United Kingdom|England)\b/gi, '').trim()).filter(Boolean); for (let i = P.length - 1; i >= 0; i--) if (!/\d/.test(P[i])) return P[i]; return P[P.length - 1] || ''; };
const artImg = a => a.img || (a.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(a.imgId)}` : '');
const bg = u => (u ? ` style="background-image:url('${esc(u).replace(/'/g, '%27')}')"` : '');

async function page() {
  const [D, feed, nl] = await Promise.all([
    require('./dirsite')._t.data().catch(() => ({ items: [], cats: new Map() })),
    require('../apppub').publicFeed().catch(() => ({ articles: [], events: [] })),
    require('../nolly').homeList().catch(() => ({ week: [], month: [] })),
  ]);
  // ⭐ Featured businesses — a fair turn each day
  const day = Number(core.dayKey().replace(/-/g, '')) || 0;
  const feat = (D.items || []).filter(b => b.featured).map((b, i) => ({ b, k: (i * 7919 + day) % 1009 })).sort((x, y) => x.k - y.k).slice(0, 10).map(x => x.b);
  // quick chips: the biggest business categories
  const cats = [...(D.cats ? D.cats.values() : [])].filter(c => c.list && c.list.length).sort((a, b) => b.list.length - a.list.length).slice(0, 4);
  const today = core.dayKey();
  const ev = (feed.events || []).filter(e => !e.eventDate || String(e.eventDate).slice(0, 10) >= today).sort((a, b) => String(a.eventDate).localeCompare(String(b.eventDate)))[0];
  const art = (feed.articles || []).slice().sort((x, y) => String(y.publishedAt || '').localeCompare(String(x.publishedAt || '')))[0];
  const film = ((nl && nl.week && nl.week[0]) || (nl && nl.month && nl.month[0])) || null;
  const pop = [
    film && `<a class="pi" href="/ytnollywood-movies"><i${bg(film.img)}></i><span><b>🎬 Trending Nollywood movies on YouTube</b><small>Top this ${nl.week && nl.week[0] ? 'week' : 'month'}: ${esc(film.name)}</small></span></a>`,
    ev && `<a class="pi" href="/events/${encodeURIComponent(ev.slug)}"><i${bg(artImg(ev))}></i><span><b>${esc(ev.title)}</b><small>📅 ${esc([evDay(ev.eventDate), townOf(ev.location)].filter(Boolean).join(' · '))}</small></span></a>`,
    art && `<a class="pi" href="/articles/${encodeURIComponent(art.slug)}"><i${bg(artImg(art))}></i><span><b>${esc(art.title)}</b><small>New on the blog · ${esc(ago(art.publishedAt))}</small></span></a>`,
  ].filter(Boolean);
  const title = 'Auntie Tobi — Everything for Nigerians in the UK';
  const desc = 'Find Nigerian businesses near you, events, guides, UK news, Nollywood movies and more — all in one place on Auntie Tobi.';
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE()}/links">
<meta property="og:type" content="website"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE()}/links"><meta property="og:image" content="${SITE()}/icon-512.png">
<meta name="theme-color" content="#057A44"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body><main class="lk">
<header class="top">
  <div class="brand"><a class="me" href="/home"><img src="/tobi-face-128.png" alt="">Auntie Tobi</a><a class="app" href="/app">📱 Get the app</a></div>
  <h1>Everything for Nigerians in the UK, in one place</h1>
  <form class="sb" action="/directory" method="get" role="search">${ico('search', '#5B6474', 20)}<input name="q" placeholder="Caterer, hair, Leeds…" aria-label="Search Nigerian businesses"><button type="submit">Search</button></form>
  ${cats.length ? `<div class="chips">${cats.map(c => `<a href="/directory/${encodeURIComponent(c.slug)}">${esc(c.name)}</a>`).join('')}<a href="/events">Events</a></div>` : ''}
</header>
${feat.length ? `<section class="sec" aria-label="Featured businesses"><div class="sh"><b>⭐ Featured businesses</b><a href="/directory/featured">See all →</a></div><div class="fb">${feat.map(b => {
    const img = b.img || b.carImg || '', cat = (b._cat && b._cat.name) || b.cat || '';
    return `<a class="fc" href="/biz/${encodeURIComponent(b.slug)}">${img ? `<i${bg(img)}></i>` : '<i class="no">🏪</i>'}<span><b>${esc(b.name)}</b><small>${esc([cat, b.loc].filter(Boolean).join(' · '))}</small>${b.verified ? '<em>✓ Verified</em>' : ''}</span></a>`;
  }).join('')}</div></section>` : ''}
<section class="sec" aria-label="Explore"><div class="sh"><b>Explore</b></div><div class="grid">${TILES.map(t => `<a class="tile" href="${t[1]}" style="background:${t[3]}">${ico(t[2], t[4])}${esc(t[0])}</a>`).join('')}</div></section>
${pop.length ? `<section class="sec" aria-label="Popular right now"><div class="sh"><b>Popular right now</b></div><div class="pop">${pop.join('')}</div></section>` : ''}
<section class="own"><b>Own a Nigerian business?</b><p>List it free and get found by Nigerians near you.</p><div><a class="y" href="/add-business">➕ Add your business</a><a class="g" href="/business-club">Business Club</a></div></section>
<nav class="foot" aria-label="Stay in touch"><a href="${WA}" target="_blank" rel="noopener">💬 WhatsApp Channel</a><a href="${IG}" target="_blank" rel="noopener">📸 Instagram</a><a href="/sunday-update">📧 Sunday Update</a></nav>
<p class="end">auntietobi.co.uk · Made for Nigerians in the UK 💚</p>
</main><script src="/site-stats.js?v=20261219b" defer></script></body></html>`;
}
exports.handler = core.handler(async (ctx) => {
  if (ctx.event.httpMethod !== 'GET' && ctx.event.httpMethod !== 'HEAD') throw new core.HttpError(405, 'method_not_allowed');
  return { statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, max-age=300, stale-while-revalidate=900' }, body: await page() };
}, { allowGet: true });
exports._t = { page };
