'use strict';
// 🎬 /ytnollywood-movies — "What Nollywood movie should I watch?" (website + app). Films come from the official channels
// Seun follows in HQ (studio-lib/nolly.js); the lists are YouTube's own numbers. Every film opens on YouTube.
const core = require('../core');
const nolly = require('../nolly');

const SITE = () => core.siteBase();
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CSP = "default-src 'none'; script-src 'self' https://www.googletagmanager.com; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
const n = v => (v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v || 0));
const len = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; };
function card(f) {
  return `<div class="nm"><a class="nml" href="https://www.youtube.com/watch?v=${encodeURIComponent(f.id)}" target="_blank" rel="noopener"><span class="nmi"><img src="${esc(f.img)}" alt="" loading="lazy"><i>${esc(len(f.s))}</i></span>` +
    `<span class="nmb"><b>${esc(f.t)}</b><small>${esc(f.c)}</small><span class="nms">👁 ${n(f.v)} views${f.l != null ? ` · 👍 ${n(f.l)}` : ''}</span>${f.r ? `<span class="nmr">⭐ ${esc(f.r[1])}/10 · ${f.r[0]} Auntie Tobi ratings</span>` : ''}<span class="nmw">▶ Watch on YouTube</span></span></a>` +
    `<div class="nma"><button type="button" data-later="${esc(f.id)}">🔖 Watch later</button><button type="button" data-rate="${esc(f.id)}">⭐ Rate</button></div></div>`;
}
const CSS = `
:root{--g:#057A44;--gd:#0B3D24;--y:#FFB81C;--ink:#0F1E36;--mu:#5B6474;--line:#E6E2D8;--bg:#F7F5EF}
*{box-sizing:border-box}body{margin:0;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:var(--bg);color:var(--ink);font-size:16px;line-height:1.5}
.nw{max-width:1160px;margin:0 auto;padding:0 16px 40px}
.nh{background:linear-gradient(135deg,#0B3D24,#057A44);color:#fff;border-radius:0 0 24px 24px;padding:26px 18px 22px;margin:0 -16px 18px}
.nh h1{margin:0 0 6px;font-size:28px;line-height:1.15}.nh p{margin:0;color:#D6F0E1;max-width:640px}
.pk{background:#fff;border:2px solid var(--y);border-radius:18px;padding:16px;margin:0 0 20px}.pk h2{margin:0 0 4px;font-size:20px}
.pk .q{font-size:13px;font-weight:800;color:var(--mu);margin:12px 0 6px;text-transform:uppercase;letter-spacing:.04em}
.ch{display:flex;flex-wrap:wrap;gap:8px}.ch button{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;color:var(--ink)}
.ch button[aria-pressed=true]{background:var(--gd);border-color:var(--gd);color:#fff}
.go{margin-top:14px;background:var(--g);color:#fff;border:0;border-radius:12px;padding:12px 18px;font:inherit;font-weight:800;font-size:15px;cursor:pointer}
.tabs{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px;margin:6px 0 4px}.tabs button{flex:0 0 auto;border:0;background:#fff;border-radius:999px;padding:10px 16px;font:inherit;font-weight:800;font-size:14px;cursor:pointer;box-shadow:0 1px 0 var(--line)}
.tabs button[aria-pressed=true]{background:var(--ink);color:#fff}
.fl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 14px}.fl select,.fl input{font:inherit;font-size:14px;padding:9px 12px;border:1.5px solid var(--line);border-radius:10px;background:#fff}.fl input{flex:1;min-width:180px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.nm{display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;border:1px solid var(--line);transition:transform .15s}.nm:hover{transform:translateY(-2px)}.nml{display:flex;flex-direction:column;flex:1;text-decoration:none;color:inherit}\n.nma{display:flex;border-top:1px solid #F1EEE6}.nma button{flex:1;border:0;background:#fff;font:inherit;font-size:13px;font-weight:800;padding:9px 4px;cursor:pointer;color:var(--ink)}.nma button+button{border-left:1px solid #F1EEE6}.nma button[aria-pressed=true]{background:#FFF4D6}\n.nmr{font-size:12.5px;font-weight:800;color:#8A5A00}\n.rv{position:fixed;inset:0;background:rgba(15,30,54,.55);display:flex;align-items:flex-end;justify-content:center;z-index:99}.rvb{background:#fff;width:100%;max-width:520px;border-radius:20px 20px 0 0;padding:18px 18px 22px;max-height:90vh;overflow:auto}\n@media(min-width:620px){.rv{align-items:center}.rvb{border-radius:20px}}.rvb h3{margin:0 0 2px;font-size:18px;line-height:1.3}.rvx{float:right;border:0;background:#F1EEE6;border-radius:999px;width:34px;height:34px;font-size:16px;cursor:pointer}\n.rvs{display:grid;grid-template-columns:repeat(10,1fr);gap:5px;margin:12px 0}.rvs button{border:1.5px solid var(--line);background:#fff;border-radius:10px;padding:10px 0;font:inherit;font-weight:800;cursor:pointer}.rvs button[aria-pressed=true]{background:var(--y);border-color:var(--y)}\n.rvb input,.rvb textarea{width:100%;font:inherit;font-size:15px;padding:10px 12px;border:1.5px solid var(--line);border-radius:10px;margin:6px 0 0}.rvb textarea{min-height:70px;resize:vertical}.rvsc{background:#FFF4D6;border-radius:12px;padding:10px 12px;margin:10px 0 0;font-weight:700}\n.rvc{border-top:1px solid #F1EEE6;padding:9px 0;font-size:14px}.rvc small{color:var(--mu)}.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.nmi{position:relative;display:block;aspect-ratio:16/9;background:#ddd;overflow:hidden}.nmi img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}.nmi i{position:absolute;right:8px;bottom:8px;background:rgba(0,0,0,.78);color:#fff;font-style:normal;font-size:12px;font-weight:700;padding:2px 7px;border-radius:6px}
.nmi .rk{left:8px;right:auto;top:8px;bottom:auto;background:var(--y);color:var(--ink)}
.nmb{display:flex;flex-direction:column;gap:3px;padding:10px 12px 12px;flex:1}.nmb b{font-size:15px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.nmb small{color:var(--mu);font-size:13px}.nms{font-size:13px;color:var(--ink);font-weight:600}.nmt{display:flex;flex-wrap:wrap;gap:4px}.nmt em{font-style:normal;font-size:11.5px;font-weight:700;background:#E8F5EE;color:var(--gd);padding:2px 7px;border-radius:6px}
.nmw{margin-top:auto;padding-top:6px;color:#C4302B;font-weight:800;font-size:13.5px}
.picks .nm{border:2px solid var(--y)}.empty{background:#fff;border-radius:16px;padding:24px;text-align:center;color:var(--mu)}
.note{font-size:12.5px;color:var(--mu);margin-top:22px}.more{display:block;margin:16px auto 0;background:#fff;border:1.5px solid var(--line);border-radius:12px;padding:10px 18px;font:inherit;font-weight:800;cursor:pointer}
.per{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 10px;font-size:13.5px;font-weight:700;color:var(--mu)}.per[hidden]{display:none}.per button{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:6px 14px;font:inherit;font-weight:800;cursor:pointer;color:var(--ink)}.per button[aria-pressed=true]{background:var(--y);border-color:var(--y)}
.fb{margin:30px 0 0;background:#fff;border:2px solid #D4AF37;border-radius:18px;padding:16px}.fb h2{margin:0 0 2px;font-size:21px}.fb>p{margin:0 0 12px;color:var(--mu);font-size:14px}.fbg{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.fbc{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:14px;overflow:hidden;text-decoration:none;color:inherit;background:#fff}.fbc i{display:block;aspect-ratio:4/3;background:#F1EEE6 center/cover no-repeat;font-style:normal;font-size:34px;text-align:center;line-height:1;padding-top:28%}.fbc span{padding:8px 10px 10px;display:flex;flex-direction:column;gap:2px}.fbc b{font-size:14px;line-height:1.3}.fbc small{font-size:12px;color:var(--mu)}
.fbm{display:inline-block;margin-top:12px;font-weight:800;color:var(--g);text-decoration:none}
@media(max-width:520px){.nh h1{font-size:23px}.grid{grid-template-columns:1fr 1fr;gap:10px}.nmb b{font-size:13.5px}.nmb small,.nms{font-size:12px}}
`;
// ⭐ Featured Nigerian businesses (the directory's Featured listings — always current)
async function featured() {
  try {
    const D = await require('./dirsite')._t.data(), feat = D.items.filter(b => b.featured);
    const day = Number(core.dayKey().replace(/-/g, '')) || 0;   // a fair turn each day
    return feat.map((b, i) => ({ b, k: (i * 7919 + day) % 1009 })).sort((x, y) => x.k - y.k).slice(0, 12).map(x => x.b);
  } catch (_) { return []; }
}
function featHtml(list) {
  const S = SITE();
  if (!list.length) return `<section class="fb"><h2>⭐ Featured Nigerian Businesses in UK</h2><p>Nigerian food, hair, events, churches and services near you — on the Auntie Tobi directory.</p><a class="fbm" href="${S}/directory">Find Nigerian businesses near you →</a></section>`;
  return `<section class="fb" aria-label="Featured Nigerian Businesses in UK"><h2>⭐ Featured Nigerian Businesses in UK</h2><p>Featured on the Auntie Tobi directory — please check details with each business directly.</p><div class="fbg">` +
    list.map(b => { const img = b.img || b.carImg || '', cat = (b._cat && b._cat.name) || b.cat || '';
      return `<a class="fbc" href="${S}/biz/${encodeURIComponent(b.slug)}">${img ? `<i style="background-image:url('${esc(img).replace(/'/g, '%27')}')"></i>` : '<i>⭐</i>'}<span><b>${esc(b.name)}</b><small>${esc([cat, b.loc].filter(Boolean).join(' · '))}</small></span></a>`; }).join('') +
    `</div><a class="fbm" href="${S}/directory">See all Nigerian businesses on Auntie Tobi →</a></section>`;
}
async function page() {
  const feat = await featured();
  const d = await nolly.publicData().catch(() => ({ films: [], lists: {}, genres: [], langs: [] }));
  const byId = {}; d.films.forEach(f => { byId[f.id] = f; });
  const first = (d.lists.trending || []).map(id => byId[id]).filter(Boolean).slice(0, 12);
  const title = 'Nollywood Movies on YouTube: What to Watch Tonight | Auntie Tobi';
  const desc = 'Trending, most-watched and brand-new Nollywood movies on YouTube — from the films’ official channels. Pick by mood, language and length, then watch on YouTube.';
  const ld = { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Trending Nollywood movies on YouTube', itemListElement: first.map((f, i) => ({ '@type': 'ListItem', position: i + 1, url: `https://www.youtube.com/watch?v=${f.id}`, name: f.t })) };
  const data = JSON.stringify(d).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE()}/ytnollywood-movies">
<meta property="og:type" content="website"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE()}/ytnollywood-movies"><meta property="og:image" content="${first[0] ? esc(first[0].img) : SITE() + '/icon-512.png'}">
<meta name="theme-color" content="#0B3D24"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script><style>${CSS}</style></head><body>
<script src="/site-chrome.js"></script>
<main class="nw">
<header class="nh"><h1>🎬 Nollywood movies to watch tonight</h1><p>Trending, most-watched and brand-new Nollywood films on YouTube — only from the films’ official channels. Pick one, then watch it on YouTube.</p></header>
<section class="pk" id="pk"><h2>🎯 What should I watch tonight?</h2><div class="muted" style="color:var(--mu);font-size:14px">Tap your mood, language and how long you’ve got — we’ll pick 3.</div>
<div class="q">Mood</div><div class="ch" data-k="mood"><button data-v="laugh">😂 Make me laugh</button><button data-v="love">❤️ Love story</button><button data-v="cry">😭 Emotional</button><button data-v="suspense">😱 Suspense</button><button data-v="faith">🙏🏾 Faith</button><button data-v="epic">👑 Epic &amp; traditional</button><button data-v="any" aria-pressed="true">🎲 Surprise me</button></div>
<div class="q">Language</div><div class="ch" data-k="lang"><button data-v="any" aria-pressed="true">Any</button>${(d.langs || []).map(l => `<button data-v="${esc(l)}">${esc(l)}</button>`).join('')}</div>
<div class="q">Time</div><div class="ch" data-k="time"><button data-v="any" aria-pressed="true">Any length</button><button data-v="short">Under 1½ hours</button><button data-v="mid">1½ – 2½ hours</button><button data-v="long">Over 2½ hours</button></div>
<button class="go" id="pkGo">🍿 Pick 3 movies for me</button><div id="pkOut"></div></section>
<nav class="tabs" id="tabs"><button data-t="trending" aria-pressed="true">🔥 Trending</button><button data-t="top">🏆 Most watched (all time)</button><button data-t="fresh">🆕 New out</button><button data-t="loved">👍 Most liked</button><button data-t="fav">⭐ Viewers’ favourites</button><button data-t="mine">🔖 My list</button><button data-t="all">🔎 Browse all</button></nav>
<div class="per" id="per"><span>🔥 Most watched films out in the last:</span><button data-p="week">Week</button><button data-p="month" aria-pressed="true">Month</button><button data-p="year">Year</button></div>
<div class="fl" id="fl"><input id="fq" type="search" placeholder="Search a title or actor…" aria-label="Search"><select id="fg" aria-label="Genre"><option value="">All genres</option>${(d.genres || []).map(g => `<option>${esc(g)}</option>`).join('')}</select><select id="fla" aria-label="Language"><option value="">All languages</option>${(d.langs || []).map(l => `<option>${esc(l)}</option>`).join('')}</select><select id="ft" aria-label="Length"><option value="">Any length</option><option value="short">Under 1½ hours</option><option value="mid">1½ – 2½ hours</option><option value="long">Over 2½ hours</option></select></div>
<div class="grid" id="grid">${first.length ? first.map(card).join('') : ''}</div>${first.length ? '' : '<div class="empty" id="empty">🎬 The first films are on their way — check back soon.</div>'}
${featHtml(feat)}
<p class="note">Films and numbers (views and likes) come from YouTube and are updated every day. 🔥 Trending = the most-watched films that came out in the last week, month or year. ⭐ Viewers’ favourites = films rated by Auntie Tobi viewers here and on our Instagram (a film needs 5 ratings to show a score). 🔖 My list is saved on this phone only. Auntie Tobi only lists films from their official YouTube channels — every film opens on YouTube.</p>
</main>
<script type="application/json" id="nd">${data}</script>
<script src="/nolly-page.js?v=20261231c" defer></script><script src="/site-stats.js?v=20261219b" defer></script>
</body></html>`;
}
exports.handler = core.handler(async (ctx) => {
  if (ctx.event.httpMethod !== 'GET' && ctx.event.httpMethod !== 'HEAD') throw new core.HttpError(405, 'method_not_allowed');
  return { statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, max-age=300, stale-while-revalidate=900' }, body: await page() };
}, { allowGet: true });
exports._t = { page, card };
