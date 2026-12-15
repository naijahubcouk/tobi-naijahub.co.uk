'use strict';
/*
 * 🏠 Auntie Tobi's own business directory website (replaces DirectoryEasy, Dec 2026).
 * Built from the one business list in HQ (bizdir.js) — every change in HQ, the app or Business Studio shows here by itself.
 *   GET /directory                     → home: search, categories, towns          (?q= search)
 *   GET /directory/<category>          → e.g. /directory/caterers
 *   GET /directory/<town>              → e.g. /directory/manchester
 *   GET /directory/<category>/<town>   → e.g. /directory/caterers/manchester
 *   GET /biz/<slug>                    → one business (Google-readable; "Open in the app" → /?biz=<slug>)
 *   GET /directory-sitemap.xml         → directory + business + article pages for Google
 *   GET (directory.auntietobi.co.uk/*) → old DirectoryEasy addresses, moved permanently (301) to the new pages
 *   GET /oldblog-img/<slug>.jpg        → cover pictures of the old blog posts copied by oldblog.js
 * (all reached by rewrites in _redirects → /.netlify/functions/dir-site?p=…, ?biz=…, ?old=…, ?map=1, ?oimg=…)
 */
const core = require('../core');
const bizdir = require('../bizdir');

const SITE = 'https://www.auntietobi.co.uk';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slugify = s => bizdir.slugify(String(s || '').replace(/&/g, ' and ').replace(/\//g, ' '));
const GENERIC = /^(uk|u\.k\.?|united kingdom|england|scotland|wales|northern ireland|gb|great britain|nationwide|online|uk wide|uk-wide|across the uk|-)?$/i;
const VCHK = { ch: 'Registered with Companies House', sole: 'Sole trader', council: 'Registered with the council', trading: 'Trading now', contact: 'Contact confirmed' };
const CAT_EMOJI = { 'Beauty & Fashion': '💄', 'Events & Entertainment': '🎉', 'Food Dining & Grocieries': '🍲', 'Home & Services': '🏠', 'Professional Services & Communities': '💼' };
const GROUP_NAME = g => g.replace('Grocieries', 'Groceries');
const titleCase = s => String(s || '').replace(/\b([a-z])/g, (m, c) => c.toUpperCase()).replace(/\bAnd\b/g, 'and').replace(/\b(Djs|Mcs)\b/g, m => m.toUpperCase().slice(0, 2) + 's');

// ── data ──
let memo = null;
async function data() {
  if (memo && Date.now() - memo.at < 30000) return memo;
  const full = new Map((await bizdir.all()).map(b => [b.slug, b]));
  let items = (await bizdir.publicList()).filter(b => b.slug && b.name && !bizdir.waitingSite(full.get(b.slug) || {}))
    .map(b => { const f = full.get(b.slug) || {}; return Object.assign({}, b, { short: f.short || '', tags: f.tags || [], updatedAt: f.updatedAt || '' }, b.featured && f.lat ? { lat: f.lat, lng: f.lng } : {}); });
  const bm = await require('../booking').listingMap().catch(() => ({}));
  items = items.map(b => Object.assign({}, b, { book: bm[b.slug] || '' }));
  const tree = require('../finder').CATS.map(c => { const [g, ch] = c.split('>').map(x => x.trim()); return { group: g, name: ch, key: ch.toLowerCase(), slug: slugify(ch) }; });
  const cats = new Map(), towns = new Map();
  for (const b of items) {
    const key = String(b.cat || '').toLowerCase().trim();
    const t = tree.find(x => x.key === key) || { group: 'Other', name: titleCase(key || 'Other'), key: key || 'other', slug: slugify(key || 'other') };
    if (!cats.has(t.slug)) cats.set(t.slug, Object.assign({ list: [] }, t)); b._cat = cats.get(t.slug); b._cat.list.push(b);
    const town = String(b.loc || '').trim();
    if (!GENERIC.test(town)) { const ts = slugify(town); b._town = ts; if (!towns.has(ts)) towns.set(ts, { slug: ts, name: titleCase(town.toLowerCase()), list: [] }); towns.get(ts).list.push(b); }
  }
  memo = { at: Date.now(), items, cats, towns, tree };
  return memo;
}
// Auntie Tobi rule: businesses that aren't Featured show first, Featured ones under them
const order = list => list.slice().sort((a, b) => (!!a.featured - !!b.featured) || (!!b.verified - !!a.verified) || (!!b.img - !!a.img) || a.name.localeCompare(b.name));
const abs = u => (u && u.startsWith('/') ? SITE + u : u || '');
const where = b => (b._town ? titleCase(String(b.loc).toLowerCase()) : 'UK-wide');
const short = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };

// ── page shell ──
const CSS = `:root{--g:#1FA463;--gd:#057A44;--gl:#DDF5E8;--cream:#F2FBF6;--gold:#D4AF37;--goldl:#F8E7A6;--navy:#102A43;--muted:#5B6B7B;--line:#E5E7EB;--grey:#F8F9FA}
*{box-sizing:border-box}body{margin:0;font-family:'Plus Jakarta Sans',system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--navy);background:#fff;line-height:1.5;-webkit-font-smoothing:antialiased}
a{color:var(--gd)}img{max-width:100%;display:block}.wrap{max-width:1120px;margin:0 auto;padding:0 18px}
.hdr{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:5}.hdr .wrap{display:flex;align-items:center;justify-content:space-between;height:64px;gap:12px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px;color:var(--navy);text-decoration:none}.brand img{width:36px;height:36px;border-radius:50%;border:2px solid var(--g)}
.nav{display:flex;gap:4px;align-items:center}.nav a{text-decoration:none;color:var(--navy);font-weight:700;font-size:14.5px;padding:8px 12px;border-radius:10px}.nav a.on{background:var(--gl);color:var(--gd)}.nav a.app{background:var(--g);color:#fff}
.hero{background:linear-gradient(160deg,var(--cream),var(--gl));padding:40px 0 34px;border-bottom:1px solid var(--line)}.hero h1{font-size:38px;line-height:1.12;margin:6px 0 10px;letter-spacing:-.5px}.hero p{color:var(--muted);margin:0 0 18px;font-size:17px;max-width:640px}
.eyebrow{font-size:12.5px;letter-spacing:1.3px;text-transform:uppercase;font-weight:800;color:var(--gd)}
.search{display:flex;gap:8px;max-width:640px}.search input{flex:1;font:inherit;font-size:16px;padding:14px 16px;border:1.5px solid var(--line);border-radius:14px;background:#fff;min-width:0}.search input:focus{outline:2px solid var(--g);border-color:var(--g)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;font-weight:800;font-size:15.5px;border-radius:14px;padding:13px 20px;background:var(--g);color:#fff;border:0;cursor:pointer;font-family:inherit}.btn.ghost{background:#fff;color:var(--navy);border:1.5px solid var(--line)}.btn.wa{background:#25D366}.btn.dark{background:var(--navy)}
.crumb{font-size:13.5px;color:var(--muted);margin:18px 0 8px}.crumb a{color:var(--muted)}
h2.sec{font-size:22px;margin:34px 0 12px}.sub{color:var(--muted);margin:-6px 0 14px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px}.chips a{text-decoration:none;font-weight:700;font-size:14px;padding:8px 13px;border-radius:999px;background:var(--grey);border:1px solid var(--line);color:var(--navy)}.chips a.on{background:var(--g);border-color:var(--g);color:#fff}.chips a span{color:var(--muted);font-weight:600}.chips a.on span{color:#fff}
.groups{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.group{border:1px solid var(--line);border-radius:18px;padding:16px;background:#fff}.group h3{margin:0 0 8px;font-size:16.5px}.group a{display:flex;justify-content:space-between;text-decoration:none;color:var(--navy);padding:6px 0;border-top:1px solid var(--grey);font-weight:600;font-size:14.5px}.group a span{color:var(--muted);font-weight:500}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}
.card{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:18px;overflow:hidden;text-decoration:none;color:var(--navy);background:#fff;transition:box-shadow .15s}.card:hover{box-shadow:0 8px 24px rgba(16,42,67,.08)}.card.feat{border:2px solid var(--gold)}
.ph{aspect-ratio:4/3;background:var(--gl);display:flex;align-items:center;justify-content:center;font-size:46px;overflow:hidden}.ph img{width:100%;height:100%;object-fit:cover}
.card .tx{padding:13px 15px 16px}.card h3{margin:0 0 3px;font-size:16.5px;line-height:1.3}.card .meta{font-size:13.5px;color:var(--muted);margin-bottom:6px}.card p{margin:0;font-size:14px;color:#33475B}
.tag{display:inline-block;font-size:11.5px;font-weight:800;padding:2px 8px;border-radius:999px;margin:0 4px 6px 0}.tag.v{background:var(--gl);color:var(--gd)}.tag.f{background:var(--goldl);color:#7A5B00}
.cta{display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:var(--navy);color:#fff;border-radius:20px;padding:22px 24px;margin:38px 0}.cta h3{margin:0 0 4px;font-size:19px}.cta p{margin:0;color:#C9D6E3;font-size:14.5px}
.empty{text-align:center;padding:40px 16px;color:var(--muted);border:1px dashed var(--line);border-radius:18px}
.biz{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:28px;margin:8px 0 10px}.biz .photo{border-radius:22px;overflow:hidden;background:var(--gl);aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;font-size:90px}.biz .photo img{width:100%;height:100%;object-fit:cover}
.biz h1{font-size:32px;line-height:1.15;margin:2px 0 6px}.biz .meta{color:var(--muted);font-size:15.5px;margin-bottom:12px}.acts{display:grid;gap:10px;margin:16px 0}.acts .row{display:flex;gap:10px;flex-wrap:wrap}.acts .row .btn{flex:1 1 150px}
.desc{white-space:pre-line;font-size:16px;color:#22384D}.trust{background:var(--cream);border:1px solid var(--gl);border-radius:16px;padding:12px 14px;margin:14px 0;font-size:14.5px}.trust b{color:var(--gd)}.trust ul{margin:6px 0 0;padding-left:18px}
.gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin:10px 0}.gal img{aspect-ratio:1/1;object-fit:cover;border-radius:12px}
.claim{background:var(--grey);border:1px solid var(--line);border-radius:16px;padding:14px 16px;margin:16px 0;font-size:14.5px}
.foot{border-top:1px solid var(--line);margin-top:40px;padding:24px 0;color:var(--muted);font-size:13.5px}.foot .wrap{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.foot nav{display:flex;gap:14px;flex-wrap:wrap}.foot a{color:var(--muted)}
@media(max-width:760px){.hero h1{font-size:29px}.biz{grid-template-columns:1fr}.biz h1{font-size:26px}.nav a:not(.app){display:none}.search{flex-direction:column}.grid{grid-template-columns:1fr 1fr;gap:10px}.card .tx{padding:10px 11px 12px}.card h3{font-size:14.5px}.card p{display:none}}`;

const CSP = "default-src 'none'; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
function page({ title, desc, canonical, image, jsonld, main, noindex, app }) {
  const og = abs(image) || `${SITE}/icon-512.png`;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${canonical ? `<meta property="og:url" content="${esc(canonical)}">` : ''}<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"><meta name="theme-color" content="#057A44"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
${app ? `<script>try{if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)location.replace(${JSON.stringify(app)})}catch(e){}</script>` : ''}
<style>${CSS}</style></head><body>
<header class="hdr"><div class="wrap"><a class="brand" href="/directory"><img src="/icon-192.png" alt="">Auntie Tobi</a>
<nav class="nav"><a class="on" href="/directory">Directory</a><a href="/articles">Articles</a><a href="/?action=events">Events</a><a class="app" href="${esc(app || '/')}">Open the app</a></nav></div></header>
${main}
<footer class="foot"><div class="wrap"><span>© ${new Date().getFullYear()} Auntie Tobi · Nigerian businesses across the UK</span><nav><a href="/directory">Directory</a><a href="/add-business">Add your business</a><a href="/articles">Articles</a><a href="/business-club">Business Club</a><a href="/">Auntie Tobi app</a></nav></div></footer>
</body></html>`;
}
function respond(status, body, extra) {
  return { statusCode: status, headers: Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': status === 200 ? 'public, max-age=0, must-revalidate' : 'no-store', ...(status === 200 ? { 'Netlify-CDN-Cache-Control': 'public, max-age=120, stale-while-revalidate=600' } : {}) }, extra || {}), body };
}
const moved = to => ({ statusCode: 301, headers: { Location: to, 'Cache-Control': 'public, max-age=3600' }, body: '' });

// ── pieces ──
function card(b) {
  const em = CAT_EMOJI[b._cat.group] || '🏪';
  return `<a class="card${b.featured ? ' feat' : ''}" href="/biz/${encodeURIComponent(b.slug)}"><div class="ph">${b.img ? `<img src="${esc(b.img)}" alt="${esc(b.name)}" loading="lazy">` : em}</div>
<div class="tx">${b.verified ? '<span class="tag v">✓ Verified</span>' : ''}${b.featured ? '<span class="tag f">⭐ Featured</span>' : ''}<h3>${esc(b.name)}</h3><div class="meta">${esc(b._cat.name)} · ${esc(where(b))}</div><p>${esc(short(b.short || b.desc, 120))}</p></div></a>`;
}
const grid = list => (list.length ? `<div class="grid">${order(list).map(card).join('')}</div>` : '<div class="empty">No businesses here yet. Know one? <a href="/add-business">Add it free →</a></div>');
const searchBox = q => `<form class="search" action="/directory" method="get" role="search"><input name="q" value="${esc(q || '')}" placeholder="Search caterers, makeup artists, a town…" aria-label="Search the directory"><button class="btn" type="submit">🔎 Search</button></form>`;
const addCta = `<div class="cta"><div><h3>Own a Nigerian business in the UK? 💚</h3><p>List it free on Auntie Tobi — it shows here, in the app, and in Auntie Tobi’s answers.</p></div><a class="btn" href="/add-business">➕ Add your business</a></div>`;

// ── pages ──
function home(D, q) {
  const total = D.items.length;
  let body;
  if (q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hay = b => `${b.name} ${b._cat.name} ${b.loc} ${b.desc || ''} ${b.short || ''} ${(b.tags || []).join(' ')}`.toLowerCase();
    const hits = D.items.filter(b => words.every(w => hay(b).includes(w)));
    body = `<div class="wrap"><h2 class="sec">${hits.length} result${hits.length === 1 ? '' : 's'} for “${esc(q)}”</h2>${grid(hits)}</div>`;
  } else {
    const groups = {};
    for (const c of D.cats.values()) (groups[c.group] = groups[c.group] || []).push(c);
    const towns = [...D.towns.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name)).slice(0, 24);
    const fresh = D.items.filter(b => b.img).slice(-8).reverse();
    body = `<div class="wrap"><h2 class="sec">Browse by category</h2><div class="groups">${Object.keys(groups).sort().map(g => `<div class="group"><h3>${CAT_EMOJI[g] || '🏪'} ${esc(GROUP_NAME(g))}</h3>${groups[g].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<a href="/directory/${c.slug}">${esc(c.name)} <span>${c.list.length}</span></a>`).join('')}</div>`).join('')}</div>
<h2 class="sec">Browse by town</h2><div class="chips">${towns.map(t => `<a href="/directory/${t.slug}">${esc(t.name)} <span>${t.list.length}</span></a>`).join('')}</div>
${fresh.length ? `<h2 class="sec">Businesses to discover</h2>${grid(fresh)}` : ''}${addCta}</div>`;
  }
  return page({ title: q ? `“${q}” — Auntie Tobi business directory` : 'Nigerian Businesses in the UK — Auntie Tobi Directory', desc: `Find ${total}+ Nigerian businesses across the UK — caterers, makeup artists, wig vendors, cakes, photographers and more. Free to search, free to list.`,
    canonical: q ? '' : `${SITE}/directory`, noindex: !!q,
    jsonld: q ? null : { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Auntie Tobi', url: `${SITE}/directory`, potentialAction: { '@type': 'SearchAction', target: `${SITE}/directory?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
    main: `<section class="hero"><div class="wrap"><div class="eyebrow">Auntie Tobi directory</div><h1>Nigerian businesses in the UK</h1><p>${total} Nigerian-owned businesses — find a caterer, makeup artist, wig vendor, cake maker and more near you.</p>${searchBox(q)}</div></section>${body}` });
}

function listing(D, cat, town) {
  let list = cat ? cat.list : town.list;
  if (cat && town) list = list.filter(b => b._town === town.slug);
  const label = cat ? cat.name : 'businesses';
  const h1 = `Nigerian ${label}${town ? ` in ${town.name}` : ' in the UK'}`;
  const path = `/directory/${[cat && cat.slug, town && town.slug].filter(Boolean).join('/')}`;
  // filter chips: towns within a category, or categories within a town
  let chips = '';
  if (cat) {
    const ts = {}; cat.list.forEach(b => { if (b._town) ts[b._town] = (ts[b._town] || 0) + 1; });
    const keys = Object.keys(ts).sort((a, b) => ts[b] - ts[a]).slice(0, 20);
    if (keys.length > 1 || town) chips = `<div class="chips"><a class="${town ? '' : 'on'}" href="/directory/${cat.slug}">All UK <span>${cat.list.length}</span></a>${keys.map(k => `<a class="${town && town.slug === k ? 'on' : ''}" href="/directory/${cat.slug}/${k}">${esc(D.towns.get(k).name)} <span>${ts[k]}</span></a>`).join('')}</div>`;
  } else {
    const cs = {}; town.list.forEach(b => { cs[b._cat.slug] = (cs[b._cat.slug] || 0) + 1; });
    const keys = Object.keys(cs).sort((a, b) => cs[b] - cs[a]);
    chips = `<div class="chips">${keys.map(k => `<a href="/directory/${k}/${town.slug}">${esc(D.cats.get(k).name)} <span>${cs[k]}</span></a>`).join('')}</div>`;
  }
  const n = list.length;
  const desc = `${n} Nigerian ${label.toLowerCase()}${town ? ` in ${town.name}` : ' across the UK'} listed on Auntie Tobi — see photos, WhatsApp and Instagram, and contact them directly.`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: n, itemListElement: order(list).slice(0, 50).map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/biz/${b.slug}`, name: b.name })) };
  return page({ title: `${h1} — Auntie Tobi`, desc, canonical: SITE + path, jsonld, noindex: n === 0,
    main: `<div class="wrap"><div class="crumb"><a href="/directory">Directory</a>${cat && town ? ` › <a href="/directory/${cat.slug}">${esc(cat.name)}</a>` : ''} › ${esc(cat && town ? town.name : cat ? cat.name : town.name)}</div>
<h1 style="font-size:32px;line-height:1.15;margin:4px 0 6px">${esc(h1)}</h1><p class="sub" style="margin:0 0 6px">${n} business${n === 1 ? '' : 'es'} · free to contact directly</p>${chips}
<div style="margin-top:18px">${grid(list)}</div>${addCta}</div>` });
}

function bizPage(D, b) {
  const cat = b._cat, town = b._town ? D.towns.get(b._town) : null;
  const url = `${SITE}/biz/${b.slug}`, app = `/?biz=${encodeURIComponent(b.slug)}`;
  const igUrl = b.ig ? `https://www.instagram.com/${b.ig}/` : '';
  const waUrl = b.wa ? `https://wa.me/${b.wa}?text=${encodeURIComponent(`Hi ${b.name}, I found you on Auntie Tobi 💚`)}` : '';
  const btn = [];
  if (waUrl) btn.push(`<a class="btn wa" href="${esc(waUrl)}" target="_blank" rel="noopener">💬 WhatsApp</a>`);
  if (b.book) btn.push(`<a class="btn dark" href="${esc(b.book)}" target="_blank" rel="noopener">📅 Book an appointment</a>`);
  if (igUrl) btn.push(`<a class="btn ghost" href="${esc(igUrl)}" target="_blank" rel="noopener">📸 Instagram @${esc(b.ig)}</a>`);
  if (b.phone) btn.push(`<a class="btn ghost" href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">📞 Call</a>`);
  if (b.website) btn.push(`<a class="btn ghost" href="${esc(/^https?:\/\//i.test(b.website) ? b.website : 'https://' + b.website)}" target="_blank" rel="noopener nofollow">🌐 Website</a>`);
  if (b.email) btn.push(`<a class="btn ghost" href="mailto:${esc(b.email)}">✉️ Email</a>`);
  if (b.fb) btn.push(`<a class="btn ghost" href="${esc(b.fb)}" target="_blank" rel="noopener nofollow">Facebook</a>`);
  if (b.tt) btn.push(`<a class="btn ghost" href="${esc(b.tt)}" target="_blank" rel="noopener nofollow">TikTok</a>`);
  const trust = b.verified ? `<div class="trust"><b>✓ Verified by Auntie Tobi</b>${b.vchk ? `<ul>${Object.keys(VCHK).filter(k => b.vchk[k]).map(k => `<li>${VCHK[k]}</li>`).join('')}</ul>` : ''}${b.vAt ? `<div style="color:var(--muted);font-size:13px;margin-top:4px">Checked ${new Date(b.vAt + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</div>` : ''}</div>` : '';
  const more = b.featured ? [] : order((town ? cat.list.filter(x => x._town === b._town) : []).concat(cat.list).filter((x, i, a) => x.slug !== b.slug && a.findIndex(y => y.slug === x.slug) === i)).slice(0, 4);
  const desc = short(b.short || b.desc || `${b.name} — Nigerian ${cat.name.toLowerCase()} in ${where(b)}.`, 160);
  const jsonld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: b.name, url, description: b.long || b.desc || desc, ...(b.img ? { image: abs(b.img) } : {}),
    address: { '@type': 'PostalAddress', ...(b._town ? { addressLocality: titleCase(String(b.loc).toLowerCase()) } : {}), addressCountry: 'GB' }, ...(b.phone ? { telephone: b.phone } : {}),
    sameAs: [igUrl, b.fb, b.tt, b.website && (/^https?:\/\//i.test(b.website) ? b.website : 'https://' + b.website)].filter(Boolean), ...(b.lat ? { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng } } : {}) };
  return page({ title: `${b.name} — ${cat.name} in ${where(b)} | Auntie Tobi`, desc, canonical: url, image: b.img, jsonld, app,
    main: `<div class="wrap"><div class="crumb"><a href="/directory">Directory</a> › <a href="/directory/${cat.slug}">${esc(cat.name)}</a>${town ? ` › <a href="/directory/${cat.slug}/${town.slug}">${esc(town.name)}</a>` : ''}</div>
<div class="biz"><div class="photo">${b.img ? `<img src="${esc(b.img)}" alt="${esc(b.name)}">` : (CAT_EMOJI[cat.group] || '🏪')}</div>
<div>${b.verified ? '<span class="tag v">✓ Verified</span>' : ''}${b.featured ? '<span class="tag f">⭐ Featured</span>' : ''}<h1>${esc(b.name)}</h1><div class="meta">${esc(cat.name)} · 📍 ${esc(where(b))}${b.featured && b.addr ? ` · ${esc(b.addr)}` : ''}</div>
${b.desc || b.long ? `<div class="desc">${esc(b.featured && b.long ? b.long : b.desc)}</div>` : ''}${trust}
<div class="acts">${btn.length ? `<div class="row">${btn.slice(0, 2).join('')}</div>${btn.length > 2 ? `<div class="row">${btn.slice(2).join('')}</div>` : ''}` : ''}<a class="btn ghost" href="${esc(app)}">📱 Open in the Auntie Tobi app</a></div>
<p style="font-size:13px;color:var(--muted);margin:6px 0 0">Tell them you found them on Auntie Tobi 💚</p></div></div>
${b.gallery && b.gallery.length ? `<h2 class="sec">Photos</h2><div class="gal">${b.gallery.map(u => `<img src="${esc(u)}" alt="${esc(b.name)}" loading="lazy">`).join('')}</div>` : ''}
${b.claimable ? `<div class="claim">🔑 <b>Is this your business?</b> Claim it free to update your details and get your free Business Studio. <a href="/add-business?claim=${encodeURIComponent(b.slug)}">Claim it →</a></div>` : ''}
${more.length ? `<h2 class="sec">More ${esc(cat.name.toLowerCase())}${town ? ` in ${esc(town.name)}` : ''}</h2>${grid(more)}<p style="margin-top:14px"><a href="/directory/${cat.slug}${town ? '/' + town.slug : ''}">See all ${esc(cat.name.toLowerCase())} →</a></p>` : ''}
${addCta}</div>` });
}

function notFound(D, what) {
  return respond(404, page({ title: 'Not found — Auntie Tobi directory', desc: '', noindex: true,
    main: `<div class="wrap"><div class="empty" style="margin-top:40px"><h2 style="color:var(--navy);margin:0 0 8px">${esc(what || 'We couldn’t find that page')}</h2><p>It may have moved or been taken down. Try a search:</p><div style="max-width:560px;margin:14px auto 0">${searchBox('')}</div></div>${addCta}</div>` }));
}

// ── sitemap ──
async function sitemap(D) {
  const day = iso => String(iso || '').slice(0, 10);
  const urls = [[`${SITE}/directory`, '', 'daily', '0.9']];
  for (const c of D.cats.values()) {
    urls.push([`${SITE}/directory/${c.slug}`, '', 'weekly', '0.8']);
    const ts = {}; c.list.forEach(b => { if (b._town) ts[b._town] = (ts[b._town] || 0) + 1; });
    for (const t of Object.keys(ts)) if (ts[t] >= 2) urls.push([`${SITE}/directory/${c.slug}/${t}`, '', 'weekly', '0.6']);
  }
  for (const t of D.towns.values()) urls.push([`${SITE}/directory/${t.slug}`, '', 'weekly', '0.7']);
  for (const b of D.items) urls.push([`${SITE}/biz/${b.slug}`, day(b.updatedAt), 'weekly', b.featured ? '0.8' : '0.7']);
  urls.push([`${SITE}/articles`, '', 'daily', '0.8']);
  try { const feed = await require('../apppub').publicFeed(); for (const a of feed.articles || []) urls.push([`${SITE}/articles/${encodeURIComponent(a.slug)}`, day(a.updatedAt || a.publishedAt), 'monthly', '0.7']); } catch (_) { /* articles optional */ }
  try { const ob = require('../oldblog'), c = await ob.copied(); for (const k of Object.keys(c.done)) urls.push([`${SITE}/articles/old-${encodeURIComponent(k)}`, day(c.done[k]), 'yearly', '0.5']); } catch (_) { /* optional */ }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, m, f, p]) => `<url><loc>${esc(u)}</loc>${m ? `<lastmod>${m}</lastmod>` : ''}<changefreq>${f}</changefreq><priority>${p}</priority></url>`).join('\n')}\n</urlset>`;
  return { statusCode: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }, body };
}

// ── old DirectoryEasy addresses → new pages (301) ──
async function oldAddress(D, path) {
  const segs = String(path || '').split(/[?#]/)[0].split('/').map(s => { try { return decodeURIComponent(s); } catch (_) { return s; } }).filter(Boolean);
  if (!segs.length) return moved(`${SITE}/directory`);
  if (/^blogs?$/i.test(segs[0])) {
    if (!segs[1]) return moved(`${SITE}/articles`);
    const ob = require('../oldblog'), k = ob.key(segs[1]), c = await ob.copied().catch(() => ({ done: {} }));
    return moved(c.done[k] ? `${SITE}/articles/old-${encodeURIComponent(k)}` : `${SITE}/articles`);
  }
  const bySlug = s => D.items.find(b => b.slug.toLowerCase() === String(s).toLowerCase());
  const asCat = s => D.cats.get(slugify(s)) || [...D.cats.values()].find(c => slugify(c.name) === slugify(s) || c.key === String(s).toLowerCase());
  const asTown = s => D.towns.get(slugify(s));
  for (const s of segs.slice().reverse()) { const b = bySlug(s); if (b) return moved(`${SITE}/biz/${b.slug}`); }
  const c = segs.map(asCat).find(Boolean), t = segs.map(asTown).find(Boolean);
  if (c || t) return moved(`${SITE}/directory/${[c && c.slug, t && t.slug].filter(Boolean).join('/')}`);
  if (/^(add|add-listing|submit|list|register|sign-?up|pricing|claim)/i.test(segs[0])) return moved(`${SITE}/add-business`);
  const words = segs[segs.length - 1].replace(/[-_]+/g, ' ').replace(/[^\w\s]/g, '').trim();
  return moved(`${SITE}/directory${words && !/^(listings?|business(es)?|categor(y|ies)|cities|city|locations?|search|directory|explore)$/i.test(words) ? '?q=' + encodeURIComponent(words) : ''}`);
}

exports.handler = core.handler(async (ctx) => {
  if (ctx.event.httpMethod !== 'GET' && ctx.event.httpMethod !== 'HEAD') throw new core.HttpError(405, 'method_not_allowed');
  const q = ctx.event.queryStringParameters || {};
  if (q.oimg) {
    const im = await require('../oldblog').img(String(q.oimg));
    if (!im) return { statusCode: 404, headers: { 'Content-Type': 'text/plain' }, body: 'Not found' };
    return { statusCode: 200, headers: { 'Content-Type': im.type, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff' }, body: im.b64, isBase64Encoded: true };
  }
  const D = await data();
  if (q.map) return sitemap(D);
  if (q.old != null) return oldAddress(D, q.old);
  if (q.biz) {
    const s = String(q.biz).split('/')[0];
    const b = D.items.find(x => x.slug === s) || D.items.find(x => x.slug.toLowerCase() === s.toLowerCase());
    if (!b) return notFound(D, 'This business isn’t listed any more');
    if (b.slug !== s) return moved(`/biz/${b.slug}`);
    return respond(200, bizPage(D, b));
  }
  const segs = String(q.p || '').split('/').map(x => x.trim().toLowerCase()).filter(Boolean).slice(0, 2);
  if (!segs.length) return respond(200, home(D, String(q.q || '').trim().slice(0, 80)));
  const cat = D.cats.get(segs[0]), town = cat ? (segs[1] ? D.towns.get(segs[1]) : null) : D.towns.get(segs[0]);
  if (!cat && !town) return notFound(D);
  if (segs[1] && (!cat || !town)) return notFound(D);
  return respond(200, listing(D, cat, town));
}, { allowGet: true });

exports._t = { data, home, listing, bizPage, sitemap, oldAddress, forget: () => { memo = null; } };
