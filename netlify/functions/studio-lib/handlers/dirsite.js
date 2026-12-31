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

const SITE = 'https://auntietobi.co.uk';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slugify = s => bizdir.slugify(String(s || '').replace(/&/g, ' and ').replace(/\//g, ' '));
const GENERIC = /^(uk|u\.k\.?|united kingdom|england|scotland|wales|northern ireland|gb|great britain|nationwide|online|uk wide|uk-wide|across the uk|-)?$/i;
const VCHK = { ch: 'Registered with Companies House', sole: 'Sole trader', council: 'Registered with the council', trading: 'Trading now', contact: 'Contact confirmed' };
const CAT_EMOJI = { 'Beauty & Fashion': '💄', 'Events & Entertainment': '🎉', 'Food Dining & Grocieries': '🍲', 'Home & Services': '🏠', 'Professional Services & Communities': '💼' };
const GROUP_NAME = g => g.replace('Grocieries', 'Groceries');
const titleCase = s => String(s || '').replace(/\b([a-z])/g, (m, c) => c.toUpperCase()).replace(/\bAnd\b/g, 'and').replace(/\b(Djs|Mcs)\b/g, m => m.toUpperCase().slice(0, 2) + 's');

// ── data ──
let memo = null;
// 🎨 the look chosen in HQ → 🌐 Website → Design (sitecfg.js); set each time the data loads
let DES = null;
const dz = k => (DES || (DES = require('../sitecfg').design({})))[k];
// the website settings in use for this request (the saved ones, or the HQ preview's), and extra data some blocks need
let CUR = null, EXTRA = {};
const web = () => CUR || (CUR = require('../sitecfg').norm({}));
async function data() {
  if (memo && Date.now() - memo.at < 30000) return memo;
  const full = new Map((await bizdir.all()).map(b => [b.slug, b]));
  let items = (await bizdir.publicList()).filter(b => b.slug && b.name && !bizdir.waitingSite(full.get(b.slug) || {}))
    .map(b => { const f = full.get(b.slug) || {}; return Object.assign({}, b, { short: f.short || '', tags: f.tags || [], updatedAt: f.updatedAt || '' }, f.lat ? { lat: f.lat, lng: f.lng } : {}); });
  const bm = await require('../booking').listingMap().catch(() => ({}));
  items = items.map((b, i) => Object.assign({}, b, { book: bm[b.slug] || '', _i: i }));   // _i: place in the HQ list — new businesses are added at the end
  const tree = require('../finder').CATS.map(c => { const [g, ch] = c.split('>').map(x => x.trim()); return { group: g, name: ch, key: ch.toLowerCase(), slug: slugify(ch) }; });
  const cats = new Map(), towns = new Map();
  for (const b of items) {
    const key = String(b.cat || '').toLowerCase().trim();
    const t = tree.find(x => x.key === key) || { group: 'Other', name: titleCase(key || 'Other'), key: key || 'other', slug: slugify(key || 'other') };
    if (!cats.has(t.slug)) cats.set(t.slug, Object.assign({ list: [] }, t)); b._cat = cats.get(t.slug); b._cat.list.push(b);
    const town = String(b.loc || '').trim();
    if (!GENERIC.test(town)) { const ts = slugify(town); b._town = ts; if (!towns.has(ts)) towns.set(ts, { slug: ts, name: titleCase(town.toLowerCase()), list: [] }); towns.get(ts).list.push(b); }
  }
  const web = await require('../sitecfg').get().catch(() => null);   // (shadows web() inside data() only)
  memo = { at: Date.now(), items, cats, towns, tree, web: web || require('../sitecfg').norm({}) };
  DES = require('../sitecfg').design(memo.web.design); CUR = memo.web;
  return memo;
}
// Same as the old directory website: Featured businesses first (Business Club), then the rest
const order = list => list.slice().sort((a, b) => (!!b.featured - !!a.featured) || (!!b.verified - !!a.verified) || (!!b.img - !!a.img) || a.name.localeCompare(b.name));
const abs = u => (u && u.startsWith('/') ? SITE + u : u || '');
const where = b => (b._town ? titleCase(String(b.loc).toLowerCase()) : 'UK-wide');
const short = (s, n) => { s = String(s || '').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };

// ── page shell — same look as the old directory website (green bar, faded Auntie Tobi hero, Inter, #059669) ──
const G = '#059669';
const IC = {   // small line icons (same style as the old site)
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
  mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
  ig: '<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  wa: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" fill="currentColor"/>',
  key: '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
};
const ico = (k, cls) => `<svg class="ic ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;

// 📣 advert look — also used on the Articles and Marketplace pages (adsFor)
const AD_CSS = `.adv[hidden]{display:none!important}.adv{display:block;position:relative;border-radius:16px;overflow:hidden;border:.67px solid var(--line,#E2E8F0);box-shadow:0 10px 15px -3px rgba(0,0,0,.08);text-decoration:none;background:#fff}.adv img{width:100%;height:auto}.advl{position:absolute;top:10px;left:10px;background:rgba(2,8,23,.65);color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;letter-spacing:.3px}.advn{display:block;padding:10px 14px;font-weight:600;font-size:14px;color:var(--g,#059669)}.advt{padding:18px 18px 16px;color:#fff}.advt .advl{position:static;display:inline-block;margin-bottom:10px;background:rgba(255,255,255,.18)}.advt b{display:block;font-size:20px;line-height:1.2;font-weight:800}.advt p{margin:6px 0 12px;font-size:14px;color:rgba(255,255,255,.9)}.advb{display:inline-block;padding:9px 16px;border-radius:10px;font-weight:800;font-size:14px}.advh{font-weight:800;font-size:13px;letter-spacing:.8px;text-transform:uppercase;color:var(--muted,#64748B);margin:22px 0 -12px}.side2 .advh,.side .advh{margin:0 0 -8px}.side .advh{margin-top:18px}.advs{display:grid;gap:16px}.advs-row{grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));margin:22px 0;align-items:start}.advs-row .adv img{max-height:380px;object-fit:contain;background:#F8FAFC}.advs-row[data-n="1"]{max-width:560px;margin-left:auto;margin-right:auto}.advin{grid-column:1/-1}.advin .advs-row{margin:4px 0}.side .advs{margin-top:18px}.advx{max-width:1100px;margin:24px auto;padding:0 16px}.advx .advs-row{margin:0}`;
const CSS = `:root{--g:${G};--gd:#047857;--ink:#020817;--slate:#334155;--muted:#64748B;--line:#E2E8F0;--soft:#F8FAFC}
*{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);background:#fff;line-height:1.5;-webkit-font-smoothing:antialiased}
a{color:var(--g)}img{max-width:100%;display:block}.wrap{max-width:1232px;margin:0 auto;padding:0 24px}.ic{width:16px;height:16px;flex:none}
.hdr{background:var(--g);color:#fff;border-bottom:1px solid rgba(255,255,255,.1)}.hdr .wrap{display:flex;align-items:center;gap:28px;height:86px}
.logo img{width:52px;height:52px;object-fit:cover;object-position:center 15%;border-radius:50%;border:3px solid #fff;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.nav{display:flex;gap:4px;flex:1;align-items:center;flex-wrap:wrap}.nav>a,.dd summary{color:#fff;text-decoration:none;font-weight:600;font-size:14.5px;padding:8px 10px;border-radius:8px;cursor:pointer;list-style:none}.nav>a:hover,.dd summary:hover,.dd[open] summary{background:rgba(255,255,255,.15)}.dd summary::-webkit-details-marker,.mnav summary::-webkit-details-marker{display:none}
.dd{position:relative}.ddm{position:absolute;top:calc(100% + 6px);left:0;background:#fff;border-radius:12px;box-shadow:0 18px 40px -10px rgba(2,8,23,.3);padding:6px;min-width:220px;z-index:60}.ddm a{display:block;padding:10px 12px;border-radius:8px;color:var(--ink);text-decoration:none;font-weight:500;font-size:14.5px}.ddm a:hover{background:#ECFDF5;color:var(--g)}.hacts{display:flex;gap:8px}
.mnav{display:none;position:relative;order:3}.hacts{margin-left:auto;order:2}.mnav summary{list-style:none;cursor:pointer;color:#fff;font-size:24px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:10px;border:1px solid rgba(255,255,255,.3)}.mnm{position:absolute;right:0;top:calc(100% + 8px);background:#fff;border-radius:14px;box-shadow:0 18px 40px -10px rgba(2,8,23,.35);padding:8px;width:250px;z-index:60}.mnm a{display:block;padding:11px 12px;border-radius:8px;color:var(--ink);text-decoration:none;font-weight:600;font-size:15px}.mnm a:hover{background:#ECFDF5}.mns{font-size:11.5px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);padding:10px 12px 4px;border-top:1px solid #F1F5F9;margin-top:4px}
.hbtn{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 14px;border-radius:8px;font-weight:600;font-size:14px;text-decoration:none;border:1px solid rgba(255,255,255,.3);color:#fff;background:rgba(255,255,255,.1)}.hbtn.w{background:#fff;color:var(--g);border-color:#fff}
.hero{position:relative;background:#F3F4F6;text-align:center}.hero:before{content:"";position:absolute;inset:0;background:url(/tobi-face-512.png) center 30%/min(820px,120%) no-repeat;opacity:.15}
.hero .in{position:relative;padding:70px 24px 90px;max-width:900px;margin:0 auto}.hero h1{font-size:44px;line-height:1.2;margin:0 0 18px;font-weight:800;color:#111827;letter-spacing:-.5px}.hero p{margin:0 0 34px;font-size:18px;color:#374151}
.sbox{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.7);backdrop-filter:blur(6px);border-radius:16px;padding:10px 10px 10px 20px;box-shadow:0 10px 25px -5px rgba(0,0,0,.1);max-width:760px;margin:0 auto 18px;color:var(--muted)}
.sbox input,.sbox select{flex:1;border:0;background:transparent;font:inherit;font-size:17px;color:var(--ink);outline:0;min-width:0;padding:10px 0}.sbox select{color:var(--muted);appearance:none;cursor:pointer}.sbox .ic{width:22px;height:22px}
.sug-wrap{position:relative;z-index:30}.sug{position:absolute;left:0;right:0;top:calc(100% + 6px);background:#fff;border-radius:14px;box-shadow:0 18px 40px -10px rgba(2,8,23,.25);border:1px solid var(--line);text-align:left;z-index:20;max-height:420px;overflow:auto;padding:6px}
.sg{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:10px;text-decoration:none;color:var(--ink)}.sg:hover,.sg.on{background:#ECFDF5}.sg img,.sg-e{width:42px;height:42px;border-radius:8px;object-fit:cover;flex:none;background:#F1F5F9;display:flex;align-items:center;justify-content:center;font-size:22px}
.sg-t{flex:1;min-width:0}.sg-t b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sg-t small{color:var(--muted);font-size:13px}.sg-f{background:var(--g);color:#fff;font-size:11px;font-weight:600;padding:2px 7px;border-radius:5px}.sg-none{padding:12px;color:var(--muted);font-size:14px}
.sbox.loc{background:#fff;padding:14px 20px}.gbtn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--g);color:#fff;border:0;border-radius:10px;height:46px;padding:0 22px;font:inherit;font-weight:600;font-size:15px;text-decoration:none;cursor:pointer}.gbtn:hover{background:var(--gd)}
.wave{display:block;width:100%;height:60px;margin-top:-58px;position:relative;fill:#fff}
.bar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:14px 0 18px;color:var(--muted);font-size:14px}.chips{display:flex;flex-wrap:wrap;gap:8px}.chips a{font-size:13px;font-weight:600;padding:6px 12px;border-radius:999px;border:1px solid var(--line);text-decoration:none;color:var(--slate);background:#fff}.chips a.on{background:var(--g);border-color:var(--g);color:#fff}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}.grid.g3{grid-template-columns:repeat(3,minmax(0,1fr))}
.card{display:flex;flex-direction:column;background:#fff;border-radius:12px;overflow:hidden;border:.67px solid var(--line);box-shadow:0 10px 15px -3px rgba(0,0,0,.1),0 4px 6px -4px rgba(0,0,0,.1)}.card.feat{border:2px solid var(--g)}
.card .ph{position:relative;height:192px;background:rgba(241,245,249,.6);overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:54px}.card .ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .3s}.card .ph:hover img{transform:scale(1.05)}
.badge{position:absolute;top:12px;left:12px;background:var(--g);color:#fff;font-size:12px;font-weight:600;padding:4px 8px;border-radius:6px}
.card .bd{display:flex;flex-direction:column;flex:1;padding:16px}.card h3{margin:0;font-size:18px;font-weight:600;color:var(--slate);line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.card h3 a{color:inherit;text-decoration:none}
.card .ds{margin:8px 0 0;font-size:14px;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rows{margin-top:12px;flex:1;display:grid;gap:8px;align-content:start}.r{display:flex;align-items:flex-start;gap:8px;font-size:14px;color:var(--muted);min-width:0}.r .ic{margin-top:2px}.r a{color:var(--g);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.r a:hover{text-decoration:underline}.r span{overflow:hidden;text-overflow:ellipsis}
.wachip{display:inline-block;background:var(--g);color:#fff!important;font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:4px;white-space:nowrap}.vf{color:var(--slate);font-size:14px}
.ft{display:flex;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid #F3F4F6}.ft a{flex:1;display:inline-flex;align-items:center;justify-content:center;height:48px;padding:0 12px;border-radius:6px;font-size:14px;font-weight:500;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:2px solid var(--line);color:var(--ink);background:#fff}.ft a.go{background:var(--g);border-color:transparent;color:#fff;box-shadow:0 1px 2px rgba(0,0,0,.05)}
.more{text-align:center;margin:30px 0 10px}.more a{display:inline-flex;align-items:center;height:46px;padding:0 26px;border-radius:8px;border:2px solid var(--line);color:var(--ink);text-decoration:none;font-weight:600}
.seo-in{max-width:860px;line-height:1.6;margin:6px 0 14px}.seo-x{margin:34px 0 10px}.seo-x .faq{display:grid;gap:10px;max-width:900px}.seo-x details{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 16px}.seo-x summary{cursor:pointer;font-weight:800;color:var(--ink);font-size:15.5px}.seo-x details p{margin:8px 0 2px;color:var(--slate);line-height:1.6;font-weight:500}.seo-x .xl{margin-top:22px}.seo-x .xl h3{font-size:16px;margin:0 0 10px;color:var(--ink)}.seo-x .xl .chips{display:flex;flex-wrap:wrap;gap:8px}.seo-x .xl .chips a{background:#fff;border:1px solid var(--line);border-radius:999px;padding:7px 13px;font-size:14px;font-weight:700;color:var(--slate);text-decoration:none}.seo-x .xl .chips a:hover{border-color:var(--g);color:var(--g)}
.crumb{font-size:14px;color:var(--muted)}.crumb a{color:var(--slate);text-decoration:none}.crumb a:hover{text-decoration:underline}
h1.pg{font-size:32px;line-height:1.2;margin:18px 0 4px;color:#111827}.sub{color:var(--muted);margin:0}
h2.sec{font-size:22px;margin:40px 0 14px;color:#111827}
.groups{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}.group{border:.67px solid var(--line);border-radius:12px;padding:16px;background:#fff;box-shadow:0 4px 6px -1px rgba(0,0,0,.06)}.group h3{margin:0 0 8px;font-size:16px}.group a{display:flex;justify-content:space-between;text-decoration:none;color:var(--slate);padding:6px 0;border-top:1px solid #F1F5F9;font-size:14.5px}.group a span{color:var(--muted)}
.widgets{display:grid;grid-template-columns:minmax(0,1fr);gap:22px;margin:10px 0 6px}.widget{min-width:0;overflow:hidden;background:#fff;border:.67px solid var(--line);border-radius:16px;padding:20px;box-shadow:0 10px 15px -3px rgba(0,0,0,.06),0 4px 6px -4px rgba(0,0,0,.06)}
.wh{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:14px}.wh h2{margin:0;font-size:20px;color:#111827}.wh a{font-size:14px;font-weight:600;text-decoration:none}
.wg{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:12px}.wt{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:14px 8px;border:1px solid var(--line);border-radius:12px;text-decoration:none;color:var(--ink);background:var(--soft);transition:.15s}.wt:hover{border-color:var(--g);background:#ECFDF5;transform:translateY(-2px)}
.wi{width:48px;height:48px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;box-shadow:0 1px 3px rgba(0,0,0,.08)}.wn{font-weight:600;font-size:14px;line-height:1.3}.wc{font-size:12.5px;color:var(--muted)}
section{margin-top:40px}.mainc>section:first-child{margin-top:26px}
.lay{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:28px;align-items:start}.side2{grid-column:2;grid-row:1;margin-top:26px}.mainc{grid-column:1;grid-row:1;min-width:0}
.side2 .widgets{margin:0;gap:18px}.side2 section.widget{margin-top:0}.side2 .widget{padding:16px}.side2 .wh{margin-bottom:8px}.side2 .wh h2{font-size:17px}.side2 .wh a{font-size:13px}
.side2 .wg{display:flex;flex-direction:column;gap:2px}.side2 .wt{flex-direction:row;align-items:center;text-align:left;gap:10px;padding:7px 8px;border:0;background:transparent;border-radius:8px}.side2 .wt:hover{transform:none;background:#ECFDF5}
.side2 .wi{width:30px;height:30px;font-size:16px;box-shadow:none;background:#F1F5F9}.side2 .wn{flex:1;font-size:14px;font-weight:500}.side2 .wc{font-size:0}.wmore{margin-top:4px;border-top:1px solid #F1F5F9;padding-top:6px}.wmore summary{list-style:none;cursor:pointer;font-weight:600;font-size:14px;color:var(--g);padding:6px 8px;border-radius:8px;display:flex;justify-content:space-between}.wmore summary::-webkit-details-marker{display:none}.wmore summary:hover{background:#ECFDF5}.wmore[open] .chev{transform:rotate(180deg)}.chev{display:inline-block;transition:.15s}.wmore .wg{max-height:320px;overflow:auto;margin-top:4px}.wall{display:block;font-size:13px;font-weight:600;padding:8px;text-decoration:none}
.novid:after,.novid .hvcap{display:none}
.mgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.mcard[hidden]{display:none!important}.mcard{display:block;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;text-decoration:none;color:var(--ink);box-shadow:0 10px 20px -14px rgba(2,8,23,.3)}.mcard:hover b{color:var(--g)}.mimg{display:flex;align-items:center;justify-content:center;aspect-ratio:1/1;background:#FFF7ED;font-size:46px;overflow:hidden}.mimg img{width:100%;height:100%;object-fit:cover}.mcard b{padding:10px 12px 0;font-size:15px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.mpr{display:block;padding:2px 12px 0;color:var(--g);font-weight:800}.mcard small{display:block;padding:2px 12px 12px;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.evl{display:grid;gap:10px}.evc{display:flex;gap:14px;align-items:center;padding:12px;border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink);background:#fff}.evc:hover{border-color:var(--g)}.evd{flex:none;width:58px;height:62px;border-radius:12px;background:#102A43;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1}.evd b{font-size:22px}.evd small{font-size:11.5px;text-transform:uppercase;letter-spacing:.6px;color:#D4AF37;font-weight:800}.evt{min-width:0}.evt b{display:block;font-size:15.5px}.evt small{color:var(--muted);font-size:13.5px}
.bpic{display:block;border-radius:18px;overflow:hidden;border:1px solid var(--line)}.bpic img{width:100%;height:auto}
.btx{display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-radius:18px;padding:26px 28px}.btx h2{margin:0 0 6px;font-size:24px}.btx p{margin:0;font-size:15.5px;opacity:.92;max-width:720px}.btxb{display:inline-flex;align-items:center;height:48px;padding:0 22px;border-radius:12px;font-weight:800;text-decoration:none;white-space:nowrap}
.bcta{display:flex;gap:16px;align-items:center;border:1px solid var(--line);border-radius:18px;padding:20px 22px;background:#fff;box-shadow:0 14px 30px -20px rgba(2,8,23,.3)}.bcta .fic{margin:0;flex:none}.bcta>div{flex:1;min-width:0}.bcta h3{margin:0 0 2px;font-size:18px;color:#111827}.bcta p{margin:0;color:var(--muted);font-size:14.5px}.bcta>a{padding:12px 18px;border-radius:10px;font-weight:800;color:#fff;text-decoration:none;white-space:nowrap}
.lay.solo{grid-template-columns:minmax(0,1fr)}
${AD_CSS}
.side2 .wc:before{content:attr(data-n);font-size:12.5px;background:#F1F5F9;color:var(--muted);padding:1px 8px;border-radius:999px}.shead{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:14px}.shead h2{margin:0;font-size:24px;color:#111827}.shead a{font-weight:600;font-size:14.5px;text-decoration:none}
.agrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}.acard{display:flex;flex-direction:column;background:#fff;border:.67px solid var(--line);border-radius:12px;overflow:hidden;text-decoration:none;color:var(--ink);box-shadow:0 10px 15px -3px rgba(0,0,0,.08),0 4px 6px -4px rgba(0,0,0,.08)}.acard:hover h3{color:var(--g)}
.aph{aspect-ratio:16/9;background:#ECFDF5;display:flex;align-items:center;justify-content:center;font-size:44px;overflow:hidden}.aph img{width:100%;height:100%;object-fit:cover}.atx{padding:14px 16px 16px}.achip{display:inline-block;background:#ECFDF5;color:var(--gd);font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px}.atx h3{margin:8px 0 6px;font-size:17px;line-height:1.35;color:var(--slate)}.atx p{margin:0 0 8px;font-size:14px;color:var(--muted)}.atx small{color:var(--muted);font-size:12.5px}
.hA{margin-top:0!important;position:relative;overflow:hidden;background:linear-gradient(135deg,#059669,#047857);color:#fff;padding:54px 0 64px}.hA>.wrap{position:relative;z-index:2}
.hvid{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.2s;z-index:0}.hvid.on{opacity:1}.hA:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,.3) 45%,rgba(0,0,0,0) 75%);z-index:1}
.hvcap{position:absolute;right:16px;bottom:12px;z-index:2;font-size:12.5px;color:#fff;background:rgba(2,8,23,.35);padding:4px 10px;border-radius:999px}.hvcap:empty{display:none}.hA .wrap{display:flex;align-items:center;gap:30px}.hAt{flex:1;min-width:0}.hA h1{text-shadow:0 2px 14px rgba(0,0,0,.35);font-size:40px;margin:0 0 8px;max-width:640px;line-height:1.15;letter-spacing:-.5px}.hA p{margin:0 0 22px;color:#D1FAE5;font-size:17px}
.hAm{flex:none;width:250px;height:250px;border-radius:50%;border:6px solid rgba(255,255,255,.35);background:#fff url(/tobi-face-512.png) center 20%/115% no-repeat}
.hx .sbox{max-width:720px;margin:0;background:#fff;color:var(--muted);padding:8px 8px 8px 18px}.hx .sbox select{flex:0 0 150px;border:0;border-left:1px solid var(--line);padding:10px 0 10px 12px;font-size:15px;color:var(--slate);background:transparent;font:inherit;cursor:pointer;outline:0;min-width:0}
.stats{display:flex;gap:28px;margin-top:22px;font-size:14px;color:#D1FAE5}.stats b{display:block;font-size:22px;color:#fff}
.cstrip{display:flex;gap:16px;overflow-x:auto;padding:6px 4px 10px;scrollbar-width:thin}.ci2{flex:0 0 104px;text-align:center;text-decoration:none;color:var(--ink)}.ci2 span{width:74px;height:74px;margin:0 auto 8px;border-radius:50%;background:#fff;box-shadow:0 8px 20px rgba(2,8,23,.10);display:flex;align-items:center;justify-content:center;font-size:32px;border:3px solid #ECFDF5;transition:.15s}.ci2:hover span{border-color:var(--g);transform:translateY(-2px)}.ci2 b{font-size:13.5px;font-weight:600;display:block;line-height:1.25}.ci2 small{color:var(--muted);font-size:12px}
.fstrip{display:grid;grid-auto-flow:column;grid-auto-columns:290px;gap:18px;overflow-x:auto;padding:2px 2px 12px;scrollbar-width:thin}
.tw{display:flex;flex-wrap:wrap;gap:8px}.tw a{padding:7px 12px;border-radius:999px;border:1px solid var(--line);font-size:14px;text-decoration:none;color:var(--slate);background:var(--soft)}.tw a:hover{border-color:var(--g);color:var(--g)}
.spot{position:relative}.spw{position:relative;border-radius:22px;border:2px solid var(--g);box-shadow:0 20px 40px -18px rgba(5,150,105,.45);background:#fff}.spw .ar{position:absolute;top:50%;transform:translateY(-50%);width:46px;height:46px;border-radius:50%;border:0;background:#fff;box-shadow:0 8px 22px rgba(2,8,23,.22);font-size:28px;line-height:1;color:var(--ink);cursor:pointer;z-index:5}.spw .ar.l{left:-18px}.spw .ar.r{right:-18px}
.sps{display:none;grid-template-columns:1.15fr 1fr;border-radius:20px;overflow:hidden;animation:spin .45s ease}.sps.on{display:grid}@keyframes spin{from{opacity:0}to{opacity:1}}
.spi{position:relative;min-height:380px;background:#ECFDF5;display:flex;align-items:center;justify-content:center;overflow:hidden}.spi img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.spe{font-size:110px}.spi .badge{top:16px;left:16px;font-size:13px;padding:5px 10px}
.spt{padding:30px 32px;display:flex;flex-direction:column;min-width:0}.spk{font-size:13px;font-weight:700;color:var(--g);letter-spacing:.8px;text-transform:uppercase}.spt h3{font-size:30px;margin:6px 0 8px;color:#111827;line-height:1.2}.spt h3 a{color:inherit;text-decoration:none}.spt p{color:#475569;margin:0 0 14px;font-size:15.5px}.spt .rows{flex:0}
.spb{display:flex;gap:10px;margin-top:auto;padding-top:18px}.spb a{flex:1;height:48px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:600;text-decoration:none;border:2px solid var(--line);color:var(--ink);font-size:15px}.spb a.go{background:var(--g);color:#fff;border-color:var(--g)}
.spths{display:flex;gap:12px;margin-top:14px;overflow-x:auto;padding-bottom:4px;scrollbar-width:thin}.spth{flex:1 0 170px;display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;border:1px solid var(--line);background:#fff;font:600 13.5px Inter,sans-serif;color:var(--slate);cursor:pointer;text-align:left;min-width:0}.spth span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.spth.on{border-color:var(--g);background:#ECFDF5}
.spth i{width:40px;height:40px;border-radius:8px;background:#F1F5F9 center/cover;flex:none;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:20px}.spbar{height:3px;background:var(--line);border-radius:3px;margin-top:10px;overflow:hidden}.spbar b{display:block;width:0;height:100%;background:var(--g)}
.vstrip{display:flex;gap:10px;align-items:center;background:#102A43;border:1px solid #102A43;border-radius:10px;padding:8px 10px;margin-top:4px;color:#34D399}.vstrip b{display:block;font-size:13px;color:#fff;line-height:1.3}.vstrip small{display:block;font-size:11.5px;color:#BCCCDC;line-height:1.4}.vstrip svg{width:22px;height:22px;flex:none}
.fctas{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:50px;margin-bottom:-60px;position:relative;z-index:2}.fcta{background:#fff;border-radius:18px;padding:22px;box-shadow:0 20px 40px -18px rgba(2,8,23,.28);border:1px solid var(--line);display:flex;flex-direction:column;gap:6px}
.fic{width:52px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:26px;margin-bottom:6px}.fic svg{width:26px;height:26px}.fcta h3{margin:0;font-size:18px;color:#111827}.fcta p{margin:0 0 12px;color:var(--muted);font-size:14px;flex:1}.fcta a{align-self:flex-start;padding:11px 18px;border-radius:10px;font-weight:700;font-size:14.5px;text-decoration:none;color:#fff}
.fnav{background:#102A43;color:#BCCCDC;padding:100px 0 24px}.fg{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:28px}.fg p{font-size:14px;margin:12px 0 0}.fbrand{display:flex;gap:10px;align-items:center;color:#fff;font-weight:800;font-size:20px;text-decoration:none}.fbrand img{width:46px;height:46px;border-radius:50%;border:3px solid #fff;object-fit:cover;background:#fff}
.fsoc{display:flex;gap:10px;margin-top:16px}.fsoc a{width:40px;height:40px;border-radius:10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;color:#fff}.fsoc a:hover{background:var(--g);border-color:var(--g)}.fsoc svg{width:20px;height:20px}
.fcol h4{color:#fff;margin:0 0 10px;font-size:15px}.fcol a{display:block;color:#D9E2EC;font-size:14px;padding:4px 0;text-decoration:none}.fcol a:hover{color:#fff;text-decoration:underline}.fcopy{border-top:1px solid rgba(255,255,255,.1);margin-top:26px;padding-top:16px;font-size:13px}
.mact{display:none;gap:8px;margin:0 0 14px}.mact a{flex:1;height:46px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;text-decoration:none;border:2px solid var(--line);color:var(--ink)}.mact a.w{background:#25D366;border-color:#25D366;color:#fff}
.mdh{display:block;font-size:16.5px;color:#111827;margin-top:4px}.side{display:flex;flex-direction:column}
.empty{text-align:center;padding:40px 16px;color:var(--muted);border:1px dashed var(--line);border-radius:12px}
.cta{display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:16px;padding:22px 24px;margin:44px 0 10px}.cta h3{margin:0 0 4px;font-size:19px;color:#064E3B}.cta p{margin:0;color:#065F46;font-size:14.5px}
/* business page */
.bp{background:linear-gradient(180deg,#F5F3FF 0,#fff 420px)}.panel{position:relative;border:1px solid var(--line);border-radius:20px;background:rgba(255,255,255,.85);padding:24px 16px 20px;margin-top:40px}
.fpill{position:absolute;top:-17px;left:50%;transform:translateX(-50%);display:inline-flex;align-items:center;gap:6px;background:#2563EB;color:#fff;font-weight:600;font-size:14px;padding:7px 16px;border-radius:999px}
.claimb.cl-un{background:var(--g);border-color:var(--g);color:#fff !important;font-weight:800}.claimb.cl-un svg{stroke:#fff}.claimb.cl-ok{background:#ECFDF5;border-color:#A7F3D0;color:#047857;font-weight:800;cursor:default}
.ptop{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:24px}.claimb{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:#fff;border-radius:8px;padding:6px 12px;font-size:14px;color:var(--ink);text-decoration:none}
.bcols{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:24px}.hero-img{border-radius:12px;overflow:hidden;background:#F1F5F9;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;font-size:90px}.hero-img img{width:100%;height:100%;object-fit:cover}
.thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:8px;margin-top:10px}.thumbs img{aspect-ratio:1/1;object-fit:cover;border-radius:8px}
.box{background:#fff;border:1px solid #EEF2F6;border-radius:16px;padding:20px;box-shadow:0 4px 14px rgba(15,23,42,.06);margin-top:18px}.box h1{font-size:30px;margin:0 0 14px;color:#111827;line-height:1.2}.box h2{font-size:17px;margin:0 0 14px;color:#111827}.side .box:first-child{margin-top:0}
.desc{white-space:pre-line;color:#374151;font-size:15px}.meta2{color:var(--muted);font-size:14px;margin:-8px 0 12px}
.ci{display:flex;gap:12px;align-items:flex-start;margin-bottom:14px}.ci .bub{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#ECFDF5;color:var(--g);flex:none}.ci .bub.p{background:#F3E8FF;color:#9333EA}.ci small{display:block;font-size:11px;letter-spacing:.6px;text-transform:uppercase;color:var(--muted)}.ci b{font-size:14px;font-weight:600}
.soc{display:flex;gap:8px;margin-top:6px}.soc a{width:40px;height:40px;border-radius:10px;display:flex;align-items:center;justify-content:center;color:#fff;background:linear-gradient(45deg,#F59E0B,#EC4899,#8B5CF6)}.soc a.fb{background:#1877F2}.soc a.tt{background:#111}.soc .ic{width:20px;height:20px}
.qa{display:flex;gap:12px;align-items:center;border-radius:12px;padding:12px;margin-bottom:10px;text-decoration:none}.qa .bub{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#fff;flex:none}.qa b{display:block;font-size:14px;font-weight:600}.qa span{font-size:13px;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}
.qa.gr{background:#F0FDF4;color:#15803D}.qa.or{background:#FFF7ED;color:#C2410C}.qa.bl{background:#EFF6FF;color:#1D4ED8}.qa.wa{background:#ECFDF5;color:#047857}.qa.nv{background:#F1F5F9;color:#0F172A}.qa div{min-width:0}
.trust{background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:12px 14px;margin-top:14px;font-size:14px;color:#065F46}.trust ul{margin:6px 0 0;padding-left:18px}
.appp[hidden]{display:none!important}.appp{position:fixed;inset:0;z-index:100;background:rgba(2,8,23,.35);display:flex;align-items:flex-end;opacity:0;transition:opacity .25s}.appp.on{opacity:1}.appc{background:#fff;width:100%;border-radius:20px 20px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));display:grid;grid-template-columns:56px 1fr;gap:12px 14px;transform:translateY(30px);transition:transform .25s}.appp.on .appc{transform:none}
.appc img{width:56px;height:56px;border-radius:14px;border:2px solid var(--g);object-fit:cover}.appt b{display:block;font-size:17px;margin-bottom:2px}.appt span{font-size:14px;color:var(--muted)}.appb{grid-column:1/-1;display:flex;gap:10px}.appb .gbtn{flex:1}.appb button{flex:1;background:#fff;border:2px solid var(--line);border-radius:10px;font:inherit;font-weight:600;font-size:15px;color:var(--ink)}
.foot{background:var(--g);color:#D1FAE5;margin-top:50px;padding:26px 0;font-size:14px}.foot .wrap{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.foot nav{display:flex;gap:16px;flex-wrap:wrap}.foot a{color:#fff;text-decoration:none}
/* 🎨 Design (HQ → 🌐 Website) — banners */
.hx{margin-top:0!important}.hx h1{font-size:40px;line-height:1.15;letter-spacing:-.5px;margin:0 0 8px}.hx p{font-size:17px;margin:0 0 22px}.hl{color:var(--ink)}.hl p{color:var(--slate)}.hl .stats{color:var(--muted)}.hl .stats b{color:#111827}
.hx .sbox.sv{flex-direction:column;align-items:stretch;gap:10px;padding:0;background:transparent;box-shadow:none;backdrop-filter:none;max-width:none}.sv>.ic{display:none}.hx .sbox.sv input,.hx .sbox.sv select{flex:none;border:1px solid var(--line);border-radius:10px;padding:13px 14px;background:#fff;font-size:16px}.sv .gbtn{width:100%;height:50px}
.hS{background:linear-gradient(135deg,#ECFDF5,#fff 65%);padding:56px 0 60px;border-bottom:1px solid var(--line)}.hS .wrap{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:44px;align-items:center}.hkick{display:inline-block;background:#fff;border:1px solid #A7F3D0;color:var(--gd);font-weight:700;font-size:13px;padding:5px 12px;border-radius:999px;margin-bottom:14px}.hS h1{font-size:46px}
.hSc{background:#fff;border-radius:20px;padding:26px;box-shadow:0 24px 50px -20px rgba(2,8,23,.3);border:1px solid var(--line)}.hSc h2,.hGc h2{margin:0 0 14px;font-size:20px}
.hM{background:#fff;padding:84px 0 60px;text-align:center;border-bottom:1px solid var(--line)}.hM h1{font-size:62px;letter-spacing:-2px;line-height:1.05;max-width:920px;margin:0 auto 16px}.hM p{font-size:19px}.hx.hM .sbox{margin:0 auto;border:2px solid var(--ink);box-shadow:none}.hM .stats,.hW .stats,.glass .stats{justify-content:center}
.hW{position:relative;background:linear-gradient(120deg,#065F46,#059669 45%,#0D9488);color:#fff;padding:64px 0 120px;text-align:center}.hW .wave{position:absolute;left:0;bottom:-1px;margin:0;height:80px}.hW h1{font-size:48px;max-width:860px;margin:0 auto 10px}.hW p{color:#D1FAE5}.hx.hW .sbox{margin:0 auto;box-shadow:0 20px 40px -12px rgba(0,0,0,.35)}.hW .stats{color:#D1FAE5}
.hCd .wrap{justify-content:center}.hCd:after{background:rgba(2,8,23,.38)}.hCd{padding:70px 0}.glass{width:100%;max-width:800px;text-align:center;background:rgba(255,255,255,.14);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.35);border-radius:26px;padding:36px 32px;box-shadow:0 30px 60px -20px rgba(0,0,0,.45)}.glass h1{margin:0 auto 10px}.hx .glass .sbox{margin:0 auto}
.hG{background:#FFFBF2;padding:50px 0 54px;border-bottom:4px solid var(--ink)}.hG .wrap{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:44px;align-items:end}.hG h1{font-size:72px;line-height:.98;letter-spacing:-3px;font-weight:900;margin:0 0 16px}.hlabels{margin-bottom:18px}.hlabels a{display:inline-block;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;border:2px solid var(--ink);padding:3px 10px;margin:0 6px 8px 0;color:var(--ink);text-decoration:none}.hlabels a:hover{background:var(--ink);color:#fff}
.hGc{background:#102A43;color:#fff;border-radius:20px;padding:24px}.hGc small{display:block;margin-top:10px;color:#BCCCDC;font-size:13px}.hGc .sv input,.hGc .sv select{border-color:transparent}
/* featured styles */
.fc{display:block;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;text-decoration:none;color:var(--ink);box-shadow:0 10px 20px -12px rgba(2,8,23,.25)}.fci{position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:4/3;background:#ECFDF5;font-size:48px;overflow:hidden}.fci img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.fc b{display:block;padding:10px 12px 0;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fc small{display:block;padding:2px 12px 12px;color:var(--muted);font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fc:hover b{color:var(--g)}
.mq{overflow:hidden;padding:4px 0 14px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent);mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent)}.mqt{display:flex;gap:18px;width:max-content;animation:mq calc(var(--n) * 5s) linear infinite}.mq:hover .mqt,.mq:focus-within .mqt{animation-play-state:paused}.mqt .fc{width:250px;flex:none}@keyframes mq{to{transform:translateX(calc(-50% - 9px))}}
.fgrid .card{transition:transform .2s,box-shadow .2s}.fgrid .card:hover{transform:translateY(-6px);box-shadow:0 26px 40px -16px rgba(5,150,105,.45)}
.fcar{position:relative}.fcs{display:grid;grid-auto-flow:column;grid-auto-columns:calc((100% - 40px) / 3);gap:20px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 14px;scrollbar-width:none}.fcs::-webkit-scrollbar{display:none}.fcs>*{scroll-snap-align:start}
.fcar .ar,.stn button{width:46px;height:46px;border-radius:50%;border:0;background:#fff;box-shadow:0 8px 22px rgba(2,8,23,.22);font-size:28px;line-height:1;color:var(--ink);cursor:pointer}.fcar .ar{position:absolute;top:36%;z-index:5}.fcar .ar.l{left:-18px}.fcar .ar.r{right:-18px}
.frows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.frow{display:flex;align-items:center;gap:14px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink);background:#fff;transition:.15s}.frow:hover{border-color:var(--g);background:#F0FDF4}.frl{width:56px;height:56px;border-radius:12px;overflow:hidden;flex:none;background:#ECFDF5;display:flex;align-items:center;justify-content:center;font-size:26px}.frl img{width:100%;height:100%;object-fit:cover}
.frt{flex:1;min-width:0}.frt b,.frt small,.frt em{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.frt b{font-size:15.5px}.frt small{color:var(--g);font-weight:700;font-size:12.5px}.frt em{font-style:normal;color:var(--muted);font-size:13.5px}.fra{font-size:20px;color:var(--g);font-weight:800}
.stk{position:relative;height:360px;margin:0 46px 46px 0}.stc{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1.1fr;background:#fff;border-radius:20px;border:1px solid var(--line);box-shadow:0 24px 40px -18px rgba(2,8,23,.35);overflow:hidden;transition:transform .5s ease,opacity .5s ease}
.stc[data-p="0"]{z-index:4}.stc[data-p="1"]{transform:translate(16px,16px) scale(.97);opacity:.85;z-index:3;pointer-events:none}.stc[data-p="2"]{transform:translate(32px,32px) scale(.94);opacity:.6;z-index:2;pointer-events:none}.stc[data-p="3"]{transform:translate(48px,48px) scale(.91);opacity:0;z-index:1;pointer-events:none}
.sti{position:relative;display:flex;align-items:center;justify-content:center;background:#ECFDF5;overflow:hidden}.sti img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.stt{padding:26px 28px;display:flex;flex-direction:column;min-width:0}.stt h3{font-size:26px;margin:6px 0 8px;line-height:1.2}.stt h3 a{color:#111827;text-decoration:none}.stt p{color:#475569;margin:0;font-size:15px}.stn{display:flex;align-items:center;gap:14px;justify-content:center;margin-top:-20px}.stn span{font-weight:700;color:var(--muted)}
/* filters */
.fpan h3{margin:0 0 10px;font-size:15px;text-transform:uppercase;letter-spacing:.6px;color:var(--muted)}.fsec+.fsec{margin-top:18px}.fclear{display:inline-block;margin-top:14px;font-weight:700;font-size:14px;text-decoration:none}
.fl{display:flex;flex-wrap:wrap;gap:8px}.fl a{text-decoration:none;color:var(--slate)}.fmore,.facc{margin-top:8px}.fmore summary,.facc summary{list-style:none;cursor:pointer;font-weight:700;font-size:14px;color:var(--g);padding:6px 0;display:flex;justify-content:space-between}.fmore summary::-webkit-details-marker,.facc summary::-webkit-details-marker{display:none}.fmore[open] .chev,.facc[open] .chev{transform:rotate(180deg)}.fmore .fl{margin-top:6px}
.fs-pills .fl a{font-size:13.5px;font-weight:700;padding:6px 12px;border-radius:999px;border:1px solid var(--line);background:#fff}.fs-pills .fl a:hover{border-color:var(--g);color:var(--g)}.fs-pills .fl a.on{background:var(--g);border-color:var(--g);color:#fff}
.fs-cards .fl{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}.fs-cards .fl a{display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;padding:10px 6px;border:1px solid var(--line);border-radius:12px;background:var(--soft)}.fs-cards .fl a span{font-size:22px}.fs-cards .fl a b{font-size:13px;line-height:1.25}.fs-cards .fl a small{font-size:12px;color:var(--muted)}.fs-cards .fl a.on,.fs-cards .fl a:hover{border-color:var(--g);background:#ECFDF5}
.fs-tree .fl,.fs-accordion .fl,.fs-minimal .fl{flex-direction:column;flex-wrap:nowrap;gap:0}.fs-tree .fl a,.fs-accordion .fl a,.fs-minimal .fl a{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;font-size:14.5px}.fs-tree .fl a small,.fs-accordion .fl a small,.fs-minimal .fl a small{color:var(--muted);font-size:12.5px}.fs-tree .fl a:hover,.fs-accordion .fl a:hover,.fs-minimal .fl a:hover{background:#ECFDF5}.fs-tree .fl a.on,.fs-accordion .fl a.on{background:var(--g);color:#fff}.fs-tree .fl a.on small,.fs-accordion .fl a.on small{color:#D1FAE5}
.ftree{margin-top:8px}.ftree>b{display:block;font-size:14px;padding:4px 0}.ftree .fl{border-left:2px solid #D1FAE5;margin-left:6px;padding-left:8px}.facc{border-top:1px solid #F1F5F9}.facc summary{color:var(--ink)}
.fs-minimal .fl a{padding:4px 0;border-radius:0}.fs-minimal .fl a:hover{background:none;color:var(--g)}.fs-minimal .fl a.on{color:var(--g);font-weight:800;text-decoration:underline}
.fabove .fpan{display:grid;grid-template-columns:1fr 1fr;gap:10px 28px;border:1px solid var(--line);border-radius:16px;padding:18px 20px;background:var(--soft);margin-top:14px}.fabove .fsec+.fsec{margin-top:0}.fabove .fclear{grid-column:1/-1;margin-top:0}
.flay{display:grid;grid-template-columns:270px minmax(0,1fr);gap:26px;align-items:start;margin-top:14px}.fside{position:sticky;top:16px;max-height:calc(100vh - 32px);overflow:auto;border:1px solid var(--line);border-radius:16px;padding:16px;background:#fff;box-shadow:0 10px 15px -3px rgba(0,0,0,.05)}.flay .grid:not(.g3){grid-template-columns:repeat(3,minmax(0,1fr))}.fmain>.bar:first-child{margin-top:0!important}
.fbtn{display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 18px;border-radius:10px;border:2px solid var(--line);background:#fff;font:inherit;font-weight:700;font-size:15px;color:var(--ink);cursor:pointer;margin-top:14px}.fbtn:hover{border-color:var(--g)}
.fdr{position:fixed;inset:0;z-index:95;background:rgba(2,8,23,.45)}.fdr[hidden]{display:none!important}.fdp{position:absolute;left:0;top:0;bottom:0;width:min(360px,88vw);background:#fff;overflow:auto;padding:18px;box-shadow:20px 0 40px rgba(2,8,23,.25);animation:fdin .25s ease}@keyframes fdin{from{transform:translateX(-100%)}}.fdh{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}.fdh b{font-size:19px}.fdh button{border:0;background:#F1F5F9;border-radius:50%;width:36px;height:36px;font-size:16px;cursor:pointer}
/* 🧭 design C — sidebar with icons */
.isb-lay{display:grid;grid-template-columns:280px minmax(0,1fr);gap:24px;align-items:start;margin-top:14px}.isb-side{position:sticky;top:16px;max-height:calc(100vh - 32px);overflow:auto;display:grid;gap:14px;scrollbar-width:thin}
.isb{border:1px solid var(--line);border-radius:18px;padding:14px;background:#fff;box-shadow:0 10px 15px -8px rgba(2,8,23,.08)}.isb h3{margin:2px 4px 10px;font-size:16.5px;color:var(--ink)}
.isb-q{width:100%;box-sizing:border-box;border:1.5px solid var(--line);border-radius:10px;padding:9px 11px;font:inherit;font-size:14px;margin-bottom:6px;background:#F8FAFC}.isb-q:focus{outline:none;border-color:var(--g);background:#fff}
.isb-l{display:grid;gap:2px}.isb-i{display:flex;gap:10px;align-items:center;padding:7px 8px;border-radius:12px;color:var(--ink);text-decoration:none;font-weight:600;font-size:14.5px;line-height:1.25}.isb-i[hidden]{display:none}.isb-i:hover{background:#F0FDF4}
.isb-ic{flex:none;width:32px;height:32px;border-radius:50%;background:#F0FDF4;display:flex;align-items:center;justify-content:center;font-size:17px}.isb-n{flex:1;min-width:0}.isb-i small{flex:none;background:#F1F5F9;color:#475569;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700}
.isb-i.on{background:var(--g);color:#fff}.isb-i.on .isb-ic{background:#fff}.isb-i.on small{background:rgba(255,255,255,.22);color:#fff}
.isb-more{display:flex;gap:6px;align-items:center;background:none;border:0;color:var(--g);font:inherit;font-weight:800;font-size:14px;padding:10px 8px 4px;cursor:pointer}.isb-more[hidden],.isb-none[hidden]{display:none}.isb-none{margin:8px;color:var(--muted);font-size:14px}
.isb-clear{display:block;text-align:center;border:1.5px dashed var(--line);border-radius:12px;padding:10px;color:#B42318;font-weight:700;text-decoration:none;font-size:14px;background:#fff}
.isb-btn,.isb-top{display:none}
.isb-lay .grid:not(.g3){grid-template-columns:repeat(3,minmax(0,1fr))}.isb-main>.bar:first-child{margin-top:0!important}
@media(max-width:1100px){.isb-lay .grid:not(.g3){grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:820px){.isb-lay{grid-template-columns:minmax(0,1fr)}.isb-btn{display:flex;align-items:center;gap:8px;width:100%;height:48px;padding:0 16px;border-radius:14px;border:1.5px solid var(--line);background:#fff;font:inherit;font-weight:700;font-size:15px;color:var(--ink);margin-top:14px;cursor:pointer}.isb-btn b{color:var(--g);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.isb-side{display:none;position:fixed;inset:0;z-index:95;max-height:none;background:#F8FAFC;padding:0 14px 24px;overflow:auto}.isb-side.open{display:grid;align-content:start}.isb-top{display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;background:#F8FAFC;padding:14px 2px;z-index:1}.isb-top b{font-size:19px}.isb-top button{border:0;background:#fff;border-radius:50%;width:38px;height:38px;font-size:16px;box-shadow:0 2px 8px rgba(2,8,23,.12);cursor:pointer}}
@media(max-width:560px){.isb-lay .grid:not(.g3){grid-template-columns:minmax(0,1fr)}}
/* 📍 map on business pages */
.blogbox h2{margin-bottom:10px}.bbl{display:flex;gap:12px;align-items:center;text-decoration:none;color:#0F1E36;border:1px solid #EEF2F6;border-radius:12px;padding:10px;margin-top:8px}.bbl:hover{border-color:var(--g)}.bbl img{width:84px;height:56px;object-fit:cover;border-radius:8px;flex:none}.bbl b{display:block;font-size:14.5px;line-height:1.35}.bbl small{color:var(--g);font-weight:800;font-size:12.5px}
.mapbox h2{margin-bottom:10px}.mapph{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;height:210px;border:0;border-radius:14px;cursor:pointer;font:inherit;color:#0F1E36;
background:repeating-linear-gradient(-55deg,transparent 0 58px,#FCD34D 58px 64px,transparent 64px 120px),repeating-linear-gradient(35deg,transparent 0 40px,#fff 40px 46px),repeating-linear-gradient(80deg,transparent 0 90px,#fff 90px 95px),#D7EEDF}
.mapph:hover{outline:2px solid var(--g)}.mappin{font-size:34px;filter:drop-shadow(0 4px 6px rgba(2,8,23,.25))}.mapph b{background:#fff;border-radius:999px;padding:6px 14px;box-shadow:0 4px 12px rgba(2,8,23,.12);font-size:14.5px}.mapph small{color:#334155;font-weight:600}
.mapfr{width:100%;height:260px;border:0;border-radius:14px;display:block}.mapft{display:flex;gap:10px;align-items:center;justify-content:space-between;margin-top:10px;font-size:14px;color:#475569;flex-wrap:wrap}
.mapdir{background:var(--g);color:#fff!important;border-radius:10px;padding:9px 14px;font-weight:800;text-decoration:none;white-space:nowrap}.mapnone{margin:0;color:#475569}
/* cards, pictures, business page, columns */
.card-standard .card{display:grid;grid-template-columns:64px minmax(0,1fr);gap:14px;padding:16px;align-items:start}.card-standard .card .ph{width:64px;height:64px;border-radius:14px;font-size:30px;border:1px solid var(--line)}.card-standard .card .badge{display:none}.card-standard .card .bd{padding:0}.card-standard .card .ft{grid-column:1/-1}
.card-standard .card.feat .bd h3:after{content:"⭐ Featured";display:inline-block;margin-left:8px;vertical-align:middle;background:var(--g);color:#fff;font-size:11px;font-weight:700;padding:2px 7px;border-radius:5px;line-height:1.5}
.img-fit .card .ph img,.img-fit .fci img,.img-fit .spi img,.img-fit .sti img,.img-fit .hero-img img,.img-fit .frl img{object-fit:contain;background:#fff}.img-fit .card .ph:hover img{transform:none}
.plogo{display:none}.page-standard .hero-img{display:none}.page-standard .plogo{display:block;width:88px;height:88px;border-radius:18px;object-fit:cover;border:1px solid var(--line);margin-bottom:14px}.page-standard .bcols{grid-template-columns:1fr;max-width:880px;margin:0 auto}.page-standard .bcols>div:first-child{display:flex;flex-direction:column}.page-standard .thumbs{order:2;margin-top:18px}.page-standard .bcols>div:first-child>.box{margin-top:0}
.page-standard .side{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start}.page-standard .side .box{margin-top:0}
@media(min-width:821px){body:not(.card-standard).cols-1 .grid:not(.g3) .card{flex-direction:row}body:not(.card-standard).cols-1 .grid:not(.g3) .card .ph{width:320px;height:auto;min-height:230px;flex:none}.cols-1 .grid:not(.g3){grid-template-columns:1fr}.cols-2 .grid:not(.g3){grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:1101px){.cols-3 .grid:not(.g3){grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:1100px){.grid.g3,.agrid{grid-template-columns:repeat(2,minmax(0,1fr))}.grid{grid-template-columns:repeat(3,minmax(0,1fr))}.wg{grid-template-columns:repeat(4,minmax(0,1fr))}}
/* bolder, easier-to-read text */
body{font-weight:500}:root{--muted:#475569;--slate:#1E293B}p,.ds,.r,.desc,.sub,.crumb,.atx p,.spt p,.fcta p,.fg p,.wc,.ci2 small,.stats{font-weight:500}
h1,h2,h3,.shead h2,.wh h2{font-weight:800}.card h3,.atx h3,.spt h3,.fcta h3{font-weight:800}.ft a,.spb a,.gbtn,.nav>a,.dd summary,.tw a,.chips a{font-weight:700}.hA p{font-weight:600}.desc{color:#111827;font-size:16px;font-weight:500;line-height:1.65}.meta2{font-weight:600;color:#334155}.ci b{font-weight:700}.qa b{font-weight:800}.qa span{font-weight:600}.trust{font-weight:600}.card .ds{color:#334155}
@media(max-width:1100px){.nav{display:none}.mnav{display:block}.hdr .wrap{justify-content:space-between}}
@media(max-width:820px){.mact{display:flex}.side .qabox{order:-1;margin-top:0}.side .box:not(.qabox){margin-top:18px}.fctas{grid-template-columns:1fr;gap:12px}.fg{grid-template-columns:1fr 1fr}.fg>div:first-child{grid-column:1/-1}.sps{grid-template-columns:1fr}.spi{min-height:230px}.spt{padding:18px}.spt h3{font-size:23px}.spt p{font-size:14.5px}.spw .ar{top:115px}.spw .ar.l{left:8px}.spw .ar.r{right:8px}.spth{flex:0 0 150px}.hAm{display:none}.hA h1{font-size:30px}.hx .sbox:not(.sv){flex-wrap:wrap;padding:12px}.hx .sbox:not(.sv) input{flex:1 1 calc(100% - 40px)}.hx .sbox:not(.sv) select{flex:1 1 auto;border-left:0;border-top:1px solid var(--line)}.hx .sbox .gbtn{flex:0 0 auto}.fstrip{grid-auto-columns:82%}.lay{grid-template-columns:minmax(0,1fr)}.side2,.mainc{grid-column:1;grid-row:auto}.side2{margin-top:6px}
.adv{max-width:520px;margin:0 auto}
.grid.g3{grid-template-columns:repeat(2,minmax(0,1fr))}.agrid{grid-template-columns:1fr 1fr}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.bcols{grid-template-columns:1fr}.nav{display:none}.hdr .wrap{justify-content:space-between;height:72px}.hero h1{font-size:30px}.hero p{font-size:16px}.hero .in{padding:48px 16px 80px}}
@media(max-width:560px){.grid.g3{grid-template-columns:1fr}.agrid{grid-template-columns:1fr}.shead h2{font-size:20px}.widget{padding:16px}.wrap{padding:0 16px}.grid{grid-template-columns:1fr}.hbtn.o{display:none}}
@media(max-width:1100px){.hG h1{font-size:54px}.hM h1{font-size:48px}.fcs{grid-auto-columns:calc((100% - 20px) / 2)}}
@media(max-width:820px){.hS .wrap,.hG .wrap{grid-template-columns:1fr;gap:24px}.hS,.hG{padding:34px 0}.hS h1,.hW h1{font-size:32px}.hM{padding:50px 0 40px}.hM h1,.hG h1{font-size:40px;letter-spacing:-1px}.hW{padding:44px 0 96px}.hCd{padding:34px 0}.glass{padding:22px 16px;border-radius:20px}.hx .stats{gap:18px}
.fcs{grid-auto-columns:82%}.fcar .ar{display:none}.frows{grid-template-columns:1fr}.stk{height:auto;min-height:520px;margin:0 22px 40px 0}.stc{grid-template-columns:1fr;grid-template-rows:210px 1fr}.stt{padding:18px}.stt h3{font-size:22px}.stc[data-p="1"]{transform:translate(8px,10px) scale(.97)}.stc[data-p="2"]{transform:translate(16px,20px) scale(.94)}
.fabove .fpan{grid-template-columns:1fr}.flay{grid-template-columns:1fr}.fside{position:static;max-height:none}.flay .grid:not(.g3){grid-template-columns:repeat(2,minmax(0,1fr))}.page-standard .side{grid-template-columns:1fr}}
@media(max-width:820px){.cols-1 .grid:not(.g3){grid-template-columns:1fr}}
@media(max-width:820px){.mgrid{grid-template-columns:repeat(2,minmax(0,1fr))}.bcta{flex-wrap:wrap}.btx{padding:20px}}
@media(max-width:560px){.flay .grid:not(.g3){grid-template-columns:1fr}.mqt .fc{width:210px}}`;

// 📱 phones: once per visit, invite people to use the Auntie Tobi app (not shown inside the installed app)
const APP_PROMPT = `<div id="appp" class="appp" hidden role="dialog" aria-label="Use the Auntie Tobi app"><div class="appc"><img src="/tobi-face-128.png" alt=""><div class="appt"><b>Get the Auntie Tobi app 💚</b><span>Businesses, events, news and answers to your UK questions — all in one free app.</span></div>
<div class="appb"><a class="gbtn" href="/install">Use the app</a><button type="button" id="apppx">Not now</button></div></div></div>
<script>(function(){try{if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;if(!matchMedia('(max-width: 820px)').matches&&!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent))return;var k='tobiAppPrompt';try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1')}catch(e){}
var d=document.getElementById('appp');setTimeout(function(){d.hidden=false;requestAnimationFrame(function(){d.classList.add('on')})},1200);document.getElementById('apppx').onclick=function(){d.classList.remove('on');setTimeout(function(){d.hidden=true},250)};d.onclick=function(e){if(e.target===d)document.getElementById('apppx').click()}}catch(e){}})();</script>`;
// 🦶 footer (design A): three action cards over a navy footer, link columns, social icons
const WA_CHANNEL = 'https://whatsapp.com/channel/0029VbE21JgE50Un7MSnm50e';
const WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .3-3.4-.7-2.9-1.2-4.7-4.1-4.8-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l2 .9c.3.1.5.2.6.3.1.2.1.7-.1 1.2z"/></svg>';
const IG_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/></svg>';
const FB_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.2A21 21 0 0 0 14.6 2C12.2 2 10.6 3.5 10.6 6.2v2.3H8v3.6h2.6V22H14v-9.9h2.7l.4-3.6z"/></svg>';
const TT_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 2h-3.3v13.4a2.9 2.9 0 1 1-2.1-2.8V9.2a6.3 6.3 0 1 0 5.4 6.2V8.6a7.9 7.9 0 0 0 4.4 1.3V6.6a4.5 4.5 0 0 1-4.4-4.6z"/></svg>';
const LI_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.3c0-1.3 0-2.9-1.8-2.9s-2.1 1.4-2.1 2.8V21h-4z"/></svg>';
const YT_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9l5.7 3.1z"/></svg>';
const X_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.8 2.5h3.3l-7.2 8.2 8.5 10.8h-6.6l-5.2-6.6-5.9 6.6H1.4l7.7-8.8L1 2.5h6.8l4.7 6.1zm-1.2 17h1.8L6.6 4.3H4.6z"/></svg>';
// 🔗 Auntie Tobi's own profiles (HQ → 🌐 Website → Social links)
function socials() { return require('../sitecfg').socialLinks(web().social); }
const waChannel = () => socials().whatsapp || WA_CHANNEL;
const MAIL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>';
const fcol = (t, l) => `<div class="fcol"><h4>${t}</h4>${l.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div>`;
function footerHtml() {
  const F = require('../sitecfg').FOOTER, f = web().footer || {}, x = (k, w) => esc((f[k] && f[k][w]) || F[k][w]);
  return `<div class="wrap fctas"><div class="fcta"><div class="fic" style="background:#DCFCE7;color:#16A34A">${WA_SVG}</div><h3>${x('wa', 't')}</h3><p>${x('wa', 'p')}</p><a style="background:#25D366" href="${esc(waChannel())}" target="_blank" rel="noopener">${x('wa', 'b')}</a></div>
<div class="fcta"><div class="fic" style="background:#FEF3C7">📰</div><h3>${x('sunday', 't')}</h3><p>${x('sunday', 'p')}</p><a style="background:var(--g)" href="/sunday-update">${x('sunday', 'b')}</a></div>
<div class="fcta"><div class="fic" style="background:#FCE7F3">🎉</div><h3>${x('cards', 't')}</h3><p>${x('cards', 'p')}</p><a style="background:#DB2777" href="/cards">${x('cards', 'b')}</a></div></div>
<footer class="fnav"><div class="wrap"><div class="fg"><div><a class="fbrand" href="/directory"><img src="/tobi-face-128.png" alt="">Auntie Tobi</a><p>Helping Nigerians in the UK live, work and thrive.</p>
<div class="fsoc">${(() => { const L = socials(), I = { instagram: [IG_SVG, 'Instagram'], facebook: [FB_SVG, 'Facebook'], tiktok: [TT_SVG, 'TikTok'], linkedin: [LI_SVG, 'LinkedIn'], youtube: [YT_SVG, 'YouTube'], x: [X_SVG, 'X'], whatsapp: [WA_SVG, 'WhatsApp Channel'] };
  return Object.keys(I).filter(k => L[k]).map(k => `<a href="${esc(L[k])}" target="_blank" rel="noopener me" aria-label="${I[k][1]}">${I[k][0]}</a>`).join(''); })()}<a href="mailto:info@auntietobi.co.uk" aria-label="Email">${MAIL_SVG}</a></div></div>
${fcol('Directory', [['/directory', 'Directory home'], ['/directory/categories', 'Categories'], ['/directory/all', 'All businesses'], ['/add-business', 'Add your Business'], ['/business-club', 'Business Club']])}
${fcol('Explore', [['/marketplace', 'Marketplace'], ['/articles/category/news', 'News'], ['/articles', 'Articles'], ['/events', 'Events']])}
${fcol('Others', [['/cards', 'Celebration cards'], ['/driving-theory-test', 'Driving theory test'], ['/life-in-uk-test', 'Life in the UK test'], ['/ytnollywood-movies', 'Nollywood movies'], ['/links', 'All Auntie Tobi links'], ['/', 'Auntie Tobi app']])}</div>
<div class="fcopy">© ${new Date().getFullYear()} Auntie Tobi · Nigerian businesses across the UK · <a href="#" data-stats-settings style="color:inherit">Cookie settings</a></div></div></footer>`;
}
// 🧭 menu
const MENU = [['/home', 'Home'], ['/directory/all', 'Businesses'], ['/marketplace', 'Marketplace'], ['/articles/category/news', 'News'], ['/articles', 'Articles'], ['/events', 'Events']].map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
const OTHERS = [['/directory/categories', '🗂️ Categories'], ['/cards', '🎉 Cards'], ['https://ukdrivingtheorytest.auntietobi.co.uk/', '🚗 Driving theory test'], ['https://lifeinuktest.auntietobi.co.uk/', '🇬🇧 Life in the UK test'], ['/ytnollywood-movies', '🎬 Nollywood movies']].map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
// 🎥 a London video behind the banner — a different one each time the page opens (free Pexels videos)
// 🎬 a London clip behind the banner, picked in the browser — only from the clips switched on in HQ (none = no video)
function heroVideo() {
  const w = web(); if (w.video === false) return '';
  const L = require('../sitecfg').VIDEOS.filter(x => !(w.vidOff || []).includes(x[0])); if (!L.length) return '';
  return `<video class="hvid" id="hvid" muted loop playsinline autoplay preload="auto" aria-hidden="true"></video><span class="hvcap" id="hvcap"></span>
<script>(function(){try{var L=${JSON.stringify(L)},v=document.getElementById('hvid');if(matchMedia('(prefers-reduced-motion: reduce)').matches){v.remove();return}var x=L[Math.floor(Math.random()*L.length)];v.src='https://videos.pexels.com/video-files/'+x[0]+'.mp4';document.getElementById('hvcap').textContent='📍 '+x[1];v.oncanplay=function(){v.classList.add('on')};var p=v.play();if(p&&p.catch)p.catch(function(){})}catch(e){}})();</script>`;
}
// 🎨 colours chosen in HQ → 🌐 Website → Colours (only the ones that were changed)
function themeCss() {
  const c = web().colors || {}, o = [];
  const R = (k, css) => { if (/^#[0-9A-F]{6}$/i.test(c[k] || '')) o.push(css.split('$').join(c[k])); };
  R('main', ':root{--g:$}'); R('mainDark', ':root{--gd:$}');
  R('header', '.hdr{background:$}.hbtn.w{color:$}'); R('headerText', '.hdr .nav>a,.hdr .dd summary,.mnav summary{color:$}.hbtn:not(.w){color:$;border-color:$}');
  R('banner', '.hA,.hW{background:$}');
  R('featBorder', '.card.feat,.spw{border-color:$}'); R('featBadge', '.badge,.fpill,.sg-f,.card-standard .card.feat .bd h3:after{background:$}'); R('featBadgeText', '.badge,.sg-f,.card-standard .card.feat .bd h3:after{color:$}');
  R('verBg', '.vstrip{background:$;border-color:$}'); R('verText', '.vstrip b,.vstrip small{color:$}.vstrip small{opacity:.85}'); R('verIcon', '.vstrip{color:$}');
  R('cardBg', '.card{background:$}'); R('cardBorder', '.card:not(.feat){border-color:$}'); R('cardTitle', '.card h3,.card h3 a{color:$}');
  R('fpill', '.fpill{background:$}');
  R('footerBg', '.fnav{background:$}'); R('footerText', '.fnav,.fnav .fcol a,.fnav .fg p,.fcopy{color:$}');
  R('pageBg', 'body,body.bp{background:$}'); R('headings', 'h1.pg,.shead h2,.wh h2,h2.sec,.box h1,.box h2{color:$}');
  return o.join('');
}
const CSP = "default-src 'none'; frame-src https://www.google.com https://maps.google.com; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; media-src https://videos.pexels.com; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline' 'self' https://www.googletagmanager.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
function page({ title, desc, canonical, image, jsonld, main, noindex, app, cls, head, noPrompt }) {
  const og = abs(image) || `${SITE}/icon-512.png`;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${canonical ? `<meta property="og:url" content="${esc(canonical)}">` : ''}<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"><meta name="theme-color" content="${G}"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
${app ? `<script>try{if(!/[?&](web=1|pv=)/.test(location.search)&&(matchMedia('(display-mode: standalone)').matches||navigator.standalone))location.replace(${JSON.stringify(app)})}catch(e){}</script>` : ''}
<style>${CSS}</style>${(t => (t ? `<style>${t}</style>` : ''))(themeCss())}${head || ''}</head><body class="${[cls, dz('card') === 'standard' && 'card-standard', dz('imgFit') === 'fit' && 'img-fit', 'cols-' + dz('cols'), dz('page') === 'standard' && 'page-standard'].filter(Boolean).join(' ')}">${noPrompt ? '' : APP_PROMPT}
<header class="hdr"><div class="wrap"><a class="logo" href="/home" aria-label="Auntie Tobi home"><img src="/tobi-face-128.png" alt="Auntie Tobi"></a>
<nav class="nav" aria-label="Main">${MENU}<details class="dd"><summary>Others <span class="chev">▾</span></summary><div class="ddm">${OTHERS}</div></details></nav>
<details class="mnav"><summary aria-label="Menu">☰</summary><div class="mnm">${MENU}<div class="mns">Others</div>${OTHERS}</div></details>
<div class="hacts"><a class="hbtn o" href="${esc(app || '/app')}">📱 Open the app</a><a class="hbtn w" href="/add-business">${ico('plus')} Add your Business</a></div></div></header>
${main}
${footerHtml()}
<script src="/site-stats.js?v=20261219b" defer></script>
</body></html>`;
}
// 🧭 the same menu + footer on every website page (articles, marketplace products and the static pages via /site-chrome.js).
// The header/footer CSS is copied from the directory CSS and scoped under .atc so it can't clash with a page's own styles.
const CHROME_RX = /\.(hdr|logo|nav|dd|ddm|mnav|mnm|mns|hacts|hbtn|chev|fctas|fcta|fic|fnav|fg|fcol|fbrand|fsoc|fcopy|wrap|ic)\b/;
function scopeCss(css, pre) {
  let out = '', i = 0;
  const block = from => { let d = 0, k = css.indexOf('{', from); for (let x = k; x < css.length; x++) { if (css[x] === '{') d++; else if (css[x] === '}' && --d === 0) return [k, x]; } return [k, css.length - 1]; };
  while (i < css.length) {
    while (i < css.length && /\s/.test(css[i])) i++;
    if (i >= css.length) break;
    const [a, b] = block(i); if (a < 0) break;
    const head = css.slice(i, a).trim(), body = css.slice(a + 1, b);
    if (/^@media/.test(head)) { const inner = scopeCss(body, pre); if (inner) out += `${head}{${inner}}`; }
    else if (!/^@/.test(head)) {
      const sels = head.split(',').map(x => x.trim()).filter(x => CHROME_RX.test(x) || x === ':root');
      if (sels.length) out += `${sels.map(x => (x === ':root' ? pre : `${pre} ${x}`)).join(',')}{${body}}`;
    }
    i = b + 1;
  }
  return out;
}
let CHROME_CSS = '';
function chromeCss() {
  if (!CHROME_CSS) CHROME_CSS = `.atc{--g:${G};--gd:#047857;--ink:#020817;--slate:#334155;--muted:#64748B;--line:#E2E8F0;--soft:#F8FAFC;font-family:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);line-height:1.5;-webkit-font-smoothing:antialiased;text-align:left}.atc *{box-sizing:border-box}.atc img{max-width:100%;display:block}.atc a{color:var(--g)}.atc h3,.atc p{font-family:inherit}` + scopeCss(CSS, '.atc');
  return CHROME_CSS + scopeCss(themeCss(), '.atc');
}
function chromeHeader(app) {
  return `<div class="atc atc-h"><header class="hdr"><div class="wrap"><a class="logo" href="/home" aria-label="Auntie Tobi home"><img src="/tobi-face-128.png" alt="Auntie Tobi"></a>
<nav class="nav" aria-label="Main">${MENU}<details class="dd"><summary>Others <span class="chev">▾</span></summary><div class="ddm">${OTHERS}</div></details></nav>
<details class="mnav"><summary aria-label="Menu">☰</summary><div class="mnm">${MENU}<div class="mns">Others</div>${OTHERS}</div></details>
<div class="hacts"><a class="hbtn o" href="${esc(app || '/app')}">📱 Open the app</a><a class="hbtn w" href="/add-business">${ico('plus')} Add your Business</a></div></div></header></div>`;
}
// for other handlers: { css, header, footer } with the saved colours and footer words
async function chromeParts() {
  const D = await data(); CUR = D.web; DES = require('../sitecfg').design(D.web.design);
  return { css: chromeCss(), header: chromeHeader(), footer: `<div class="atc atc-f">${footerHtml()}</div>` };
}
// /site-chrome.js — static pages add <script src="/site-chrome.js"></script> straight after <body>
async function chromeJs() {
  const c = await chromeParts();
  // (inside the installed app the page keeps its own app header — the site menu is only for the website)
  // The menu and footer live in a shadow root, so the page's own styles can't change them (and theirs can't leak out);
  // the box is stretched to the full window width even when the page's body is narrow or padded.
  const js = `(function(){var d=document;try{if(matchMedia('(display-mode: standalone)').matches||navigator.standalone||/[?&]inapp=1/.test(location.search))return}catch(e){}
d.documentElement.classList.add('atc-on');var CSS=${JSON.stringify(c.css)},HS=[];
function box(html,first){var h=d.createElement('div');h.className=first?'atc-host atc-host-h':'atc-host atc-host-f';
h.setAttribute('style','display:block!important;position:relative!important;width:100%!important;max-width:none!important;min-width:0!important;margin:0!important;padding:0!important;border:0!important;flex:0 0 auto!important;align-self:stretch!important;grid-column:1/-1!important;float:none!important;box-sizing:border-box!important;text-align:left!important;transform:none!important;z-index:50');
var r=h.attachShadow?h.attachShadow({mode:'open'}):h;r.innerHTML='<style>:host{all:initial;display:block}'+CSS+'</style>'+html;HS.push(h);return h}
function fit(){var W=d.documentElement.clientWidth;HS.forEach(function(h){h.style.setProperty('margin-left','0px','important');h.style.setProperty('width',W+'px','important');var x=h.getBoundingClientRect().left+(window.scrollX||0);if(Math.abs(x)>0.5)h.style.setProperty('margin-left',(-x)+'px','important')})}
function go(){if(d.querySelector('.atc-host-h'))return;
if(!d.querySelector('link[href*="family=Inter"]')){var l=d.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap';d.head.appendChild(l)}
var s=d.createElement('style');s.textContent='.atc-on [data-oldhdr]{display:none!important}html.atc-on,html.atc-on body{overflow-x:hidden}';d.head.appendChild(s);
d.body.insertBefore(box(${JSON.stringify(c.header)},1),d.body.firstChild);
var put=function(){d.body.appendChild(box(${JSON.stringify(c.footer)},0));fit()};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',put);else put();
fit();addEventListener('resize',fit);addEventListener('load',fit)}
if(d.body)go();else d.addEventListener('DOMContentLoaded',go)})();`;
  return { statusCode: 200, headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, max-age=120, stale-while-revalidate=600', 'X-Content-Type-Options': 'nosniff' }, body: js };
}

// 🏠 www.auntietobi.co.uk/ — the website home page. App users go straight to the app (/app):
//   • any app link (/?action=…, /?biz=…, notifications, emails) → /app with the same link
//   (Dec 2026: having used the app before no longer skips this page — auntietobi.co.uk always shows the website home
//    with the "Use the app" / "Browse the website" choice)
//   • the installed app (home-screen icon) → /app, from a tiny script at the top of the page
// ↩️ To switch this off, delete the "/  /.netlify/functions/dir-site  200!" line in _redirects (the app then opens at / again).
const NOT_APP = /^(utm_.*|gclid|fbclid|msclkid|ref|web|site)$/;
async function siteHome(D, q, ev) {
  const keys = Object.keys(q).filter(k => !NOT_APP.test(k));
  const toApp = loc => ({ statusCode: 302, headers: { Location: loc, 'Cache-Control': 'no-store' }, body: '' });
  if (q.site === 'root') {
    if (keys.length) return toApp(`/app?${Object.keys(q).filter(k => k !== 'site').map(k => `${encodeURIComponent(k)}=${encodeURIComponent(q[k])}`).join('&')}`);
  }
  const feed = EXTRA.feed || await require('../apppub').publicFeed().catch(() => ({}));
  // "/" depends on the cookie, so the CDN doesn't keep a copy of it; /home can be cached
  const nl = await require('../nolly').homeList().catch(() => ({ week: [], month: [] }));
  return respond(200, homePage(D, feed, nl), q.site === 'root' ? { 'Cache-Control': 'no-store', 'Netlify-CDN-Cache-Control': 'no-store' } : {});
}
const HOME_CSS = `.hp-hero{background:#FFFBF2;margin-top:0!important;padding:52px 0 44px;border-bottom:1px solid #F1E7CC}.hp-hero .wrap{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:36px;align-items:center}
.hp-hero h1{font-size:50px;line-height:1.1;letter-spacing:-.02em;margin:0;color:#0F1E36}.hp-hero h1 em{font-style:normal;color:var(--g)}.hp-hero p.lead{font-size:18.5px;color:#475569;margin:14px 0 20px;max-width:620px}
.hp-hero form{max-width:640px}.hp-hero input{min-width:0}
.hp-ch{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-top:22px;max-width:640px}.hp-c{display:flex;gap:12px;align-items:center;border-radius:16px;padding:14px 16px;text-decoration:none}.hp-c b{display:block;font-size:16.5px}.hp-c small{display:block;font-size:13px;opacity:.85;line-height:1.35}.hp-c .e{font-size:26px}
.hp-c.app{background:#102A43;color:#fff}.hp-c.web{background:#fff;border:2px solid #E2E8F0;color:#0F1E36}.hp-c.web:hover{border-color:var(--g)}
.hp-face{justify-self:center;position:relative}.hp-face img{width:290px;height:290px;border-radius:50%;object-fit:cover;border:8px solid #fff;box-shadow:0 30px 60px -20px rgba(2,8,23,.35)}.hp-bub{position:absolute;background:#fff;border-radius:14px;padding:9px 13px;font-weight:700;font-size:13.5px;box-shadow:0 14px 30px -12px rgba(2,8,23,.3);white-space:nowrap;color:#0F1E36}.hp-b1{left:-70px;top:30px}.hp-b2{right:-30px;bottom:40px}
.hp-nl{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.hp-nm{display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;text-decoration:none;color:#0F1E36}.hp-nm:hover{border-color:var(--g)}.hp-nm .p{position:relative;display:block;aspect-ratio:16/9;background:#E9E5DA;overflow:hidden}.hp-nm .p img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hp-nm .p i{position:absolute;right:7px;bottom:7px;background:rgba(0,0,0,.78);color:#fff;font-style:normal;font-size:11.5px;font-weight:700;padding:2px 6px;border-radius:6px}.hp-nm .p .rk{left:7px;top:7px;right:auto;bottom:auto;background:#FFB81C;color:#0F1E36}.hp-nm .b{display:flex;flex-direction:column;gap:2px;padding:9px 11px 11px}.hp-nm b{font-size:14.5px;line-height:1.3}.hp-nm small{font-size:12.5px;color:#5B6474}.hp-nm .st{color:#8A5A00;font-weight:700}.hp-nm .yt{color:#C4302B;font-weight:800;margin-top:3px}.hp-nl[hidden]{display:none}.hp-nlt{display:flex;gap:8px;margin:0 0 12px}.hp-nlt button{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:7px 15px;font:inherit;font-size:14px;font-weight:800;cursor:pointer;color:#0F1E36}.hp-nlt button[aria-pressed=true]{background:#0F1E36;border-color:#0F1E36;color:#fff}.hp-nlp{font-size:13.5px;color:#5B6474;margin:10px 0 0}.hp-nlp a{color:var(--g);font-weight:700}@media(max-width:820px){.hp-nl{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}
.hp-two{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:28px}.hp-news{display:grid;gap:12px}.hp-ni{display:flex;gap:12px;border:1px solid var(--line);border-radius:14px;padding:12px;text-decoration:none;color:#0F1E36;background:#fff}.hp-ni:hover{border-color:var(--g)}.hp-ni .t{width:74px;height:74px;border-radius:10px;flex:none;display:flex;align-items:center;justify-content:center;font-size:30px;background:#ECFDF5;overflow:hidden}.hp-ni .t img{width:100%;height:100%;object-fit:cover}.hp-ni b{display:block;font-size:15.5px;line-height:1.3}.hp-ni small{color:#64748B}
.hp-band{background:linear-gradient(135deg,#102A43,#065F46);color:#fff;border-radius:24px;padding:34px;display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,.8fr);gap:20px;align-items:center;margin:44px 0 0}.hp-band h2{font-size:30px;margin:0;color:#fff}.hp-band ul{margin:12px 0 18px;padding-left:20px;color:#D9E2EC}.hp-band li{margin:4px 0}.hp-band .gold{display:inline-flex;background:#D4AF37;color:#102A43;border-radius:12px;padding:13px 22px;font-weight:800;text-decoration:none}
.hp-ask{background:#fff;color:#0F1E36;border-radius:18px;padding:14px}.hp-ask .q{background:var(--g);color:#fff;border-radius:12px 12px 4px 12px;padding:9px 12px;font-size:13.5px;margin-left:30px}.hp-ask .a{background:#F1F5F9;border-radius:12px 12px 12px 4px;padding:9px 12px;font-size:13.5px;margin-top:8px}
.hp-soft{background:#F8FAFC;padding:8px 0 40px;margin-top:40px}
.hp-why{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:28px;align-items:center}.hp-why p{font-size:17px;color:#334155;margin:10px 0 0;line-height:1.6}.hp-mp{display:grid;gap:12px}.hp-mp div{background:#ECFDF5;border-radius:16px;padding:16px 18px}.hp-mp div+div{background:#FFF8E1}.hp-mp b{display:block;font-size:16px;margin-bottom:4px;color:#0F1E36}.hp-mp span{color:#334155;font-size:15px}
.hp-k{font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--g);margin:0}.hp-h2{font-size:30px;margin:4px 0 0;color:#0F1E36;letter-spacing:-.01em}
.hp-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-top:18px}.hp-card{border:1px solid var(--line);border-radius:18px;padding:20px;background:#fff}.hp-card .i{font-size:30px}.hp-card h3{font-size:19px;margin:8px 0 4px;color:#0F1E36}.hp-card p{margin:0;color:#475569;font-size:15px}.hp-card ul{margin:10px 0 0;padding-left:18px;color:#334155;font-size:14.5px}.hp-card li{margin:3px 0}
.hp-trust{background:#102A43;color:#fff;border-radius:24px;padding:30px;margin-top:40px}.hp-trust .hp-h2{color:#fff}.hp-trust .hp-k{color:#D4AF37}.hp-trust .hp-card{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.14)}.hp-trust .hp-card h3{color:#fff}.hp-trust .hp-card p{color:#D9E2EC}
.hp-talk{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:22px;padding-top:20px;border-top:1px solid rgba(255,255,255,.14)}.hp-talk b{margin-right:6px}.hp-talk a{background:#fff;color:#102A43;border-radius:999px;padding:9px 16px;font-weight:700;text-decoration:none;font-size:14.5px}
.hp-own{display:flex;gap:20px;align-items:center;justify-content:space-between;border:2px dashed #A7F3D0;background:#F0FDF4;border-radius:20px;padding:22px 26px;margin-top:40px}.hp-own h2{margin:0;font-size:23px;color:#0F1E36}.hp-own p{margin:4px 0 0;color:#475569}.hp-own a{flex:none}
#about{scroll-margin-top:90px}
.hp-tip{display:none}
@media(max-width:820px){.hp-why,.hp-3{grid-template-columns:minmax(0,1fr)}.hp-h2{font-size:24px}.hp-trust{padding:22px}.hp-own{flex-direction:column;align-items:flex-start}.hp-hero{padding:30px 0 26px}.hp-hero .wrap,.hp-two,.hp-band,.hp-ch{grid-template-columns:minmax(0,1fr)}.hp-hero h1{font-size:34px}.hp-face{display:none}.hp-band{padding:24px}.hp-band h2{font-size:24px}
.hp-tip{position:fixed;left:12px;right:12px;bottom:12px;background:#102A43;color:#fff;border-radius:16px;padding:12px 14px;gap:10px;align-items:center;font-size:13.5px;box-shadow:0 20px 40px -10px rgba(2,8,23,.5);z-index:90}.hp-tip.on{display:flex}.hp-tip b{display:block}.hp-tip a{background:#D4AF37;color:#102A43;border-radius:10px;padding:8px 12px;font-weight:800;text-decoration:none;white-space:nowrap}.hp-tip button{background:none;border:0;color:#BCCCDC;font-size:16px;padding:4px;cursor:pointer}}`;
// at the very top of the page: the installed app goes straight to /app
const HOME_HEAD = `<style>${HOME_CSS}</style><script>(function(){try{if((matchMedia('(display-mode: standalone)').matches||navigator.standalone)&&!/[?&](web=1|pv=)/.test(location.search))location.replace('/app'+location.hash)}catch(e){}})();</script>`;
function homePage(D, feed, nl) {
  const SC = require('../sitecfg'), H = (D.web && D.web.home) || SC.normHome({});
  const n = D.items.length, nTxt = n >= 100 ? `${Math.floor(n / 10) * 10}+` : String(n);
  const raw = k => (H.t[k] != null ? H.t[k] : SC.HOME_DEF[k]), tx = k => esc(raw(k).replace(/\{n\}/g, nTxt));
  const lines = k => raw(k).split('\n').filter(Boolean).map(l => `<li>${esc(l)}</li>`).join('');
  const feat = D.items.filter(b => b.featured);
  const arts = (feed.articles || []).slice().sort((x, y) => String(y.publishedAt || '').localeCompare(String(x.publishedAt || ''))).slice(0, +raw('newsN') || 3);
  const today = new Date().toISOString().slice(0, 10);
  const evs = (feed.events || []).filter(e => !e.eventDate || String(e.eventDate).slice(0, 10) >= today).slice(0, +raw('evN') || 3);
  const dd = d => { const x = new Date(String(d).slice(0, 10) + 'T12:00:00Z'); return isNaN(x) ? ['', ''] : [x.getUTCDate(), x.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })]; };
  const fmt = d => { const x = new Date(String(d || '')); return isNaN(x) ? '' : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' }); };
  const card = i => `<div class="hp-card"><span class="i">${tx(i + 'I')}</span><h3>${tx(i + 'H')}</h3><p>${tx(i + 'P')}</p>${raw(i + 'L') != null && SC.HOME_DEF[i + 'L'] != null ? `<ul>${lines(i + 'L')}</ul>` : ''}</div>`;
  const ig = raw('ig'), em = raw('em'), wa = raw('waN');
  const S = {
    cats: () => `<div class="wrap">${catStrip(D, raw('catsH'))}</div>`,
    featured: () => (feat.length ? `<div class="wrap"><section>${secHead(tx('featH'), '/directory/featured', `See all ${feat.length}`)}${featMixed(D, feat)}</section></div>` : ''),
    nolly: () => { const n = +raw('nolN') || 4, W = ((nl && nl.week) || []).slice(0, n), M = ((nl && nl.month) || []).slice(0, n); if (M.length < 3 && W.length < 3) return '';
      const ln = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; };
      const grid = (L, k, on) => `<div class="hp-nl" data-nl="${k}"${on ? '' : ' hidden'}>${L.map((f, i) => `<a class="hp-nm" href="https://www.youtube.com/watch?v=${encodeURIComponent(f.id)}" target="_blank" rel="noopener"><span class="p"><img src="${esc(f.img)}" alt="" loading="lazy"><i class="rk">#${i + 1}</i><i>${ln(f.s)}</i></span><span class="b"><b>${esc(f.name)}</b><small>${esc(f.c)}</small>${f.r != null ? `<small class="st">⭐ ${esc(f.r)}/10 Auntie Tobi viewers</small>` : ''}<small class="yt">▶ Watch on YouTube</small></span></a>`).join('')}</div>`;
      const wk = W.length >= 3, mo = M.length >= 3, first = wk ? 'week' : 'month';   // this week first; this month if the week is quiet
      const tabs = wk && mo ? `<div class="hp-nlt" role="tablist"><button type="button" data-nlt="week" aria-pressed="true">🔥 This week</button><button type="button" data-nlt="month" aria-pressed="false">📅 This month</button></div>` : '';
      return `<div class="wrap"><section>${secHead(tx('nolH') + (tabs ? '' : first === 'week' ? ' this week' : ' this month'), '/ytnollywood-movies', 'See all movies')}${tabs}${wk ? grid(W, 'week', true) : ''}${mo ? grid(M, 'month', !wk) : ''}
<p class="hp-nlp">From the films’ official YouTube channels. <a href="/ytnollywood-movies">🎯 Not sure what to watch? Pick by mood →</a></p>${tabs ? `<script>(function(){var b=document.querySelectorAll('[data-nlt]');[].forEach.call(b,function(x){x.onclick=function(){[].forEach.call(b,function(y){y.setAttribute('aria-pressed',String(y===x))});[].forEach.call(document.querySelectorAll('[data-nl]'),function(g){g.hidden=g.getAttribute('data-nl')!==x.getAttribute('data-nlt')})}})})();</script>` : ''}</section></div>`; },
    about: () => `<div class="wrap"><section id="about" class="hp-why"><div><p class="hp-k">${tx('abK')}</p><h2 class="hp-h2">${tx('abH')}</h2><p>${tx('abP1')}</p>${raw('abP2') ? `<p>${tx('abP2')}</p>` : ''}</div>
<div class="hp-mp"><div><b>${tx('misH')}</b><span>${tx('misP')}</span></div><div><b>${tx('proH')}</b><span>${tx('proP')}</span></div></div></section></div>`,
    does: () => `<div class="wrap"><section><p class="hp-k">${tx('doK')}</p><h2 class="hp-h2">${tx('doH')}</h2><div class="hp-3">${['d1', 'd2', 'd3'].map(card).join('')}</div></section></div>`,
    trust: () => `<div class="wrap"><section class="hp-trust"><p class="hp-k">${tx('trK')}</p><h2 class="hp-h2">${tx('trH')}</h2><div class="hp-3">${['t1', 't2', 't3'].map(card).join('')}</div>
<div class="hp-talk"><b>${tx('talk')}</b>${wa ? `<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">${tx('waT')}</a>` : ''}${ig ? `<a href="https://www.instagram.com/${esc(ig)}/" target="_blank" rel="noopener">📸 @${esc(ig)}</a>` : ''}${em ? `<a href="mailto:${esc(em)}">✉️ ${esc(em)}</a>` : ''}</div></section></div>`,
    news: () => `<section>${secHead(tx('newsH'), '/articles', 'All articles')}<div class="hp-news">${arts.map(a => { const img = artImg(a); return `<a class="hp-ni" href="/articles/${encodeURIComponent(a.slug)}"><span class="t">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : esc(a.emoji || '📰')}</span><span><b>${esc(a.title)}</b><small>${esc([a.category || 'News', fmt(a.publishedAt)].filter(Boolean).join(' · '))}</small></span></a>`; }).join('') || '<p>New articles coming soon.</p>'}</div></section>`,
    events: () => `<section>${secHead(tx('evH'), '/events', 'All events')}<div class="evl">${evs.map(e => { const [d1, mo] = dd(e.eventDate); return `<a class="evc" href="/events/${encodeURIComponent(e.slug)}"><span class="evd"><b>${d1}</b><small>${esc(mo)}</small></span><span class="evt"><b>${esc(e.title)}</b><small>${esc([e.eventTime, e.location].filter(Boolean).join(' · '))}</small></span></a>`; }).join('') || '<p>No upcoming events yet — <a href="/add-event">add one</a>.</p>'}</div></section>`,
    app: () => `<div class="wrap"><div class="hp-band"><div><h2>${tx('apH')}</h2><ul>${lines('apL')}</ul><a class="gold" href="/app" data-choose="1">${tx('apB')}</a></div>
<div class="hp-ask" aria-hidden="true"><div class="q">${tx('apQ')}</div><div class="a">${tx('apA')}</div></div></div></div>`,
    own: () => `<div class="wrap"><div class="hp-own"><div><h2>${tx('owH')}</h2><p>${tx('owP')}</p></div><a class="gbtn" href="/add-business">${tx('owB')}</a></div></div>`,
  };
  // the order chosen in HQ; news and events side by side when they come one after the other
  const on = H.order.filter(id => !H.off.includes(id));
  let body = '';
  for (let i = 0; i < on.length; i++) {
    const id = on[i], nx = on[i + 1];
    if ((id === 'news' && nx === 'events') || (id === 'events' && nx === 'news')) { body += `<div class="hp-soft"><div class="wrap hp-two">${S[id]()}${S[nx]()}</div></div>`; i++; continue; }
    if (id === 'news' || id === 'events') { body += `<div class="hp-soft"><div class="wrap">${S[id]()}</div></div>`; continue; }
    body += `<div class="hp-s" data-sec="${id}">${S[id]()}</div>`;
  }
  const pic = H.img || '/tobi-face-512.png';
  const main = `<section class="hp-hero"><div class="wrap"><div><h1>${tx('h1a')} <em>${tx('h1b')}</em> ${tx('h1c')}</h1><p class="lead">${tx('lead')}</p>
${sform(D, '', '')}
<div class="hp-ch"><a class="hp-c app" href="/app" data-choose="1"><span class="e">📱</span><span><b>${tx('appT')}</b><small>${tx('appS')}</small></span></a><a class="hp-c web" href="/directory" data-choose="0"><span class="e">🌐</span><span><b>${tx('webT')}</b><small>${tx('webS')}</small></span></a></div></div>
<div class="hp-face"><img src="${esc(pic)}" alt="Auntie Tobi" width="290" height="290">${raw('bub1') ? `<span class="hp-bub hp-b1">${tx('bub1')}</span>` : ''}${raw('bub2') ? `<span class="hp-bub hp-b2">${tx('bub2')}</span>` : ''}</div></div></section>${SUG_JS}
${body}<div style="height:44px"></div>
<div class="hp-tip" id="hpTip" role="dialog" aria-label="Add Auntie Tobi to your home screen"><span style="font-size:24px">📲</span><span style="flex:1"><b>Add Auntie Tobi to your home screen</b>Open it like an app, any time.</span><a href="/install" data-choose="1">How?</a><button type="button" id="hpTipX" aria-label="Close">✕</button></div>
<script>(function(){function ck(v){document.cookie='at_app='+v+';path=/;max-age=31536000;samesite=lax'}
[].forEach.call(document.querySelectorAll('[data-choose]'),function(a){a.addEventListener('click',function(){ck(a.getAttribute('data-choose'))})});
try{var t=document.getElementById('hpTip');if(!sessionStorage.getItem('hpTip')&&matchMedia('(max-width: 820px)').matches){setTimeout(function(){t.classList.add('on')},1500)}document.getElementById('hpTipX').onclick=function(){t.classList.remove('on');try{sessionStorage.setItem('hpTip','1')}catch(e){}}}catch(e){}})();</script>`;
  return page({ title: raw('seoT'), desc: raw('seoD').replace(/\{n\}/g, nTxt),
    canonical: `${SITE}/`, image: pic, main, head: HOME_HEAD, noPrompt: true,
    jsonld: { '@context': 'https://schema.org', '@graph': [
      { '@type': 'WebSite', name: 'Auntie Tobi', url: `${SITE}/`, potentialAction: { '@type': 'SearchAction', target: `${SITE}/directory?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
      { '@type': 'Organization', name: 'Auntie Tobi', url: `${SITE}/`, logo: `${SITE}/tobi-face-512.png`, email: em || 'info@auntietobi.co.uk', description: 'A free guide and business directory for Nigerians living in the UK.', sameAs: [...new Set(Object.values(socials()).concat(ig ? [`https://www.instagram.com/${ig}/`] : []))] }] } });
}

function respond(status, body, extra) {
  return { statusCode: status, headers: Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Cache-Control': status === 200 ? 'public, max-age=0, must-revalidate' : 'no-store', ...(status === 200 ? { 'Netlify-CDN-Cache-Control': 'public, max-age=120, stale-while-revalidate=600' } : {}) }, extra || {}), body };
}
const moved = to => ({ statusCode: 301, headers: { Location: to, 'Cache-Control': 'public, max-age=3600' }, body: '' });

// ── pieces ──
// ✅ Verified trust strip (design C): what Auntie Tobi checked, and when
const VSHORT = { ch: 'Companies House', sole: 'Sole trader', council: 'Council registered', trading: 'Trading now', contact: 'Contact confirmed' };
const SHIELD = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 4 5v6c0 5.2 3.4 10 8 11 4.6-1 8-5.8 8-11V5z"/><path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// 'Checked <this month>' for a year after Auntie Tobi's check; after a year it shows the real date until re-checked in HQ
function checkedWhen(vAt, month) {
  const c = new Date(String(vAt).slice(0, 10) + 'T12:00:00Z'); if (isNaN(c)) return '';
  const y = new Date(c); y.setUTCFullYear(y.getUTCFullYear() + 1); const now = new Date();
  return 'Checked ' + (now < y ? now : c).toLocaleDateString('en-GB', { month, year: 'numeric', timeZone: 'Europe/London' });
}
function vstrip(b) {
  const what = Object.keys(VSHORT).filter(k => b.vchk && b.vchk[k]).map(k => VSHORT[k]);
  if (b.vAt) what.push(checkedWhen(b.vAt, 'short'));
  return `<div class="vstrip">${SHIELD}<div><b>Verified by Auntie Tobi</b><small>${esc(what.join(' · ') || 'Checked by the Auntie Tobi team')}</small></div></div>`;
}
// descriptions written with **bold** (from the old website) show as bold, not stars
const md = t => esc(String(t || '')).replace(/^\s*#{1,6}\s*(.+)$/gm, '<b class="mdh">$1</b>').replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '');
const webUrl = w => (w ? (/^https?:\/\//i.test(w) ? w : 'https://' + w) : '');
const place = b => (b.addr ? b.addr : b._town ? `${titleCase(String(b.loc).toLowerCase())}, UK` : 'United Kingdom');
// 📍 "Find them" on a business page: a Google map (free embed, no key) that loads when tapped, plus Get directions.
//   exact spot (map location, or an address with a house number / postcode) → a pin; only a town → the town area; nothing → "serves the whole UK"
const POSTCODE = /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i;
function mapSpot(b) {
  const addr = String(b.addr || '').trim();
  // 📍 a full address (postcode or house number) wins: the map drops a pin on that exact address
  if (addr && (POSTCODE.test(addr) || /^\s*(unit|flat|suite)?\s*\d/i.test(addr))) return { exact: true, q: addr.replace(/\s+/g, ' '), z: 16, label: addr };
  // saved map points only count when they're precise (3+ decimals) — a rough town-centre point would put the pin in the wrong place
  const precise = v => /\.\d{3,}/.test(String(v));
  if (b.lat && b.lng && precise(b.lat) && precise(b.lng)) return { exact: true, q: `${b.lat},${b.lng}`, z: 16, label: addr || place(b) };
  if (b._town) { const t = titleCase(String(b.loc).toLowerCase()); return { exact: false, q: `${t}, UK`, z: 12, label: `Based in ${t}` }; }
  return null;
}
// 📰 the Auntie Tobi blog written about this business (Business Club spotlights)
function blogBox(list) {
  if (!list || !list.length) return '';
  return `<div class="box blogbox"><h2>📰 Featured on the Auntie Tobi blog</h2>${list.map(a => { const img = artImg(a); return `<a class="bbl" href="/articles/${encodeURIComponent(a.slug)}">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : ''}<span><b>${esc(a.title)}</b><small>Read the article →</small></span></a>`; }).join('')}</div>`;
}
function mapBox(b) {
  const m = mapSpot(b);
  if (m && !m.exact) return `<div class="box mapbox"><h2>📍 Where they are</h2><p class="mapnone">${esc(m.label)} — get in touch using the details above.</p></div>`;   // no physical address: no map, no directions (31 Dec 2026)
  if (!m) return `<div class="box mapbox"><h2>📍 Find them</h2><p class="mapnone">🌐 Serves the whole UK — get in touch using the details above.</p></div>`;
  const emb = `https://www.google.com/maps?q=${encodeURIComponent(m.q)}&z=${m.z}&output=embed`;
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(m.q)}`;
  return `<div class="box mapbox"><h2>📍 Find them</h2><button type="button" class="mapph" data-map="${esc(emb)}" aria-label="Show ${esc(b.name)} on Google Maps"><span class="mappin">📍</span><b>Tap to show the map</b></button>
<div class="mapft"><span>${m.exact ? '' : 'ℹ️ '}${esc(m.label)}</span><a class="mapdir" href="${esc(dir)}" target="_blank" rel="noopener">🧭 Get directions</a></div></div>
<script>(function(){var b=document.querySelector('.mapph');if(!b)return;b.onclick=function(){var f=document.createElement('iframe');f.src=b.getAttribute('data-map');f.title='Map';f.loading='lazy';f.setAttribute('referrerpolicy','no-referrer-when-downgrade');f.className='mapfr';f.setAttribute('allowfullscreen','');b.replaceWith(f)}})();</script>`;
}
function card(b) {
  const em = CAT_EMOJI[b._cat.group] || '🏪', href = `/biz/${encodeURIComponent(b.slug)}`;
  const rows = [`<div class="r">${ico('pin')}<span>${esc(place(b))}</span></div>`];
  if (b.phone && b.featured) rows.push(`<div class="r">${ico('phone')}<a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">${esc(b.phone)}</a></div>`);
  if (b.email && b.featured) rows.push(`<div class="r">${ico('mail')}<a href="mailto:${esc(b.email)}">${esc(b.email)}</a></div>`);
  // phone, email, Instagram and WhatsApp on the card are a Featured (Business Club) perk — everyone else shows location + short description, and their contacts on their own business page
  if (b.ig && b.featured) rows.push(`<div class="r">${ico('ig')}<a href="https://www.instagram.com/${esc(b.ig)}/" target="_blank" rel="noopener">@${esc(b.ig)}</a></div>`);
  if (b.wa && b.featured) rows.push(`<div class="r">${ico('wa')}<a class="wachip" href="https://wa.me/${esc(b.wa)}?text=${encodeURIComponent(`Hi ${b.name}, I found you on Auntie Tobi 💚`)}" target="_blank" rel="noopener">Contact via WhatsApp</a></div>`);
  if (b.verified) rows.push(vstrip(b));
  const site = webUrl(b.website);
  return `<div class="card${b.featured ? ' feat' : ''}"><a class="ph" href="${href}" aria-label="${esc(b.name)}">${b.img ? `<img src="${esc(b.img)}" alt="${esc(b.name)}" loading="lazy">` : em}${b.featured ? '<span class="badge">Featured</span>' : ''}</a>
<div class="bd"><h3><a href="${href}">${esc(b.name)}</a></h3><p class="ds">${esc(short(b.short || b.desc, 140))}</p><div class="rows">${rows.join('')}</div>
<div class="ft"><a href="${href}">View Details</a>${site ? `<a class="go" href="${esc(site)}" target="_blank" rel="noopener nofollow">Visit Website</a>` : b.book ? `<a class="go" href="${esc(b.book)}" target="_blank" rel="noopener">Book Now</a>` : ''}</div></div></div>`;
}
const grid = list => (list.length ? `<div class="grid">${order(list).map(card).join('')}</div>` : '<div class="empty">No businesses here yet. Know one? <a href="/add-business">Add it free →</a></div>');
const addCta = `<div class="cta"><div><h3>Own a Nigerian business in the UK? 💚</h3><p>List it free on Auntie Tobi — it shows here, in the app, and in Auntie Tobi’s answers.</p></div><a class="gbtn" href="/add-business">${ico('plus')} Add your Business</a></div>`;
// 🔎 businesses come up as you type (from /directory?suggest=…)
const SUG_JS = `<script>(function(){var i=document.getElementById('dq'),box=document.getElementById('dsug');if(!i||!box)return;var t,last='',sel=-1,items=[];
function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function close(){box.hidden=true;i.setAttribute('aria-expanded','false');sel=-1}
function draw(){if(!items.length){box.innerHTML='<div class="sg-none">No businesses found — press Search to look everywhere</div>';box.hidden=false;return}
box.innerHTML=items.map(function(x,k){return '<a role="option" class="sg'+(k===sel?' on':'')+'" href="'+esc(x.href)+'">'+(x.img?'<img src="'+esc(x.img)+'" alt="">':'<span class="sg-e">'+esc(x.em||'🏪')+'</span>')+'<span class="sg-t"><b>'+esc(x.name)+'</b><small>'+esc(x.sub)+'</small></span>'+(x.feat?'<span class="sg-f">Featured</span>':'')+'</a>'}).join('');box.hidden=false;i.setAttribute('aria-expanded','true')}
i.addEventListener('input',function(){var v=i.value.trim();clearTimeout(t);if(v.length<2){close();return}t=setTimeout(function(){if(v===last){draw();return}last=v;fetch('/directory?suggest='+encodeURIComponent(v)).then(function(r){return r.json()}).then(function(d){if(i.value.trim()!==v)return;items=d.items||[];sel=-1;draw()}).catch(function(){})},150)});
i.addEventListener('keydown',function(e){if(box.hidden||!items.length)return;if(e.key==='ArrowDown'){sel=Math.min(items.length-1,sel+1);draw();e.preventDefault()}else if(e.key==='ArrowUp'){sel=Math.max(-1,sel-1);draw();e.preventDefault()}else if(e.key==='Enter'&&sel>=0){location.href=items[sel].href;e.preventDefault()}else if(e.key==='Escape')close()});
document.addEventListener('click',function(e){if(!box.contains(e.target)&&e.target!==i)close()});i.addEventListener('focus',function(){if(items.length&&i.value.trim().length>1)draw()});})();</script>`;
const WAVE = '<svg class="wave" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0,32 C180,64 360,0 540,32 C720,64 900,0 1080,32 C1260,64 1440,40 1440,40 L1440,80 L0,80 Z"/></svg>';
// 🟩 Design A "Marketplace" hero: green banner, one search bar (+ location), quick facts, Auntie Tobi in a circle
function sform(D, q, loc, col) {
  const towns = [...D.towns.values()].sort((a, b) => a.name.localeCompare(b.name));
  return `<form action="/directory" method="get" role="search" autocomplete="off"><div class="sbox sug-wrap${col ? ' sv' : ''}">${ico('search')}<input id="dq" name="q" value="${esc(q || '')}" placeholder="Search Nigerian Businesses in UK" aria-label="Search Nigerian Businesses in UK" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="dsug" aria-expanded="false">
<select name="loc" aria-label="Choose your location" onchange="this.form.submit()"><option value="">📍 All UK</option>${towns.map(t => `<option value="${t.slug}"${loc === t.slug ? ' selected' : ''}>${esc(t.name)} (${t.list.length})</option>`).join('')}</select><button class="gbtn" type="submit">Search</button><div id="dsug" class="sug" role="listbox" hidden></div></div></form>`;
}
// 🎨 six banner styles (HQ → 🌐 Website → Design): classic · split · minimal · wave · card · magazine
function heroBox(D, q, loc) {
  const h = esc((D.web && D.web.heading) || 'Find trusted Nigerian businesses near you'), p = esc((D.web && D.web.sub) || 'Caterers, makeup artists, wig vendors and more — across the UK.');
  const st = '';   // (the businesses / towns / categories numbers were taken off the banner, Dec 2026)
  const v = dz('hero'), vid = v === 'classic' || v === 'card' ? heroVideo() : '';
  let html;
  if (v === 'split') html = `<section class="hx hl hS"><div class="wrap"><div class="hSt"><span class="hkick">💚 Nigerian businesses across the UK</span><h1>${h}</h1><p>${p}</p>${st}</div><div class="hSc"><h2>Find a business</h2>${sform(D, q, loc, 1)}</div></div></section>`;
  else if (v === 'minimal') html = `<section class="hx hl hM"><div class="wrap"><h1>${h}</h1><p>${p}</p>${sform(D, q, loc)}${st}</div></section>`;
  else if (v === 'wave') html = `<section class="hx hW"><div class="wrap"><h1>${h}</h1><p>${p}</p>${sform(D, q, loc)}${st}</div>${WAVE}</section>`;
  else if (v === 'card') html = `<section class="hx hA hCd${vid ? '' : ' novid'}">${vid}<div class="wrap"><div class="glass"><h1>${h}</h1><p>${p}</p>${sform(D, q, loc)}${st}</div></div></section>`;
  else if (v === 'magazine') {
    const cats = [...D.cats.values()].sort((a, b) => b.list.length - a.list.length).slice(0, 6);
    html = `<section class="hx hl hG"><div class="wrap"><div class="hGt"><div class="hlabels">${cats.map(c => `<a href="/directory/${c.slug}">${esc(c.name)}</a>`).join('')}</div><h1>${h}</h1><p>${p}</p>${st}</div><aside class="hGc"><h2>Search the directory</h2>${sform(D, q, loc, 1)}<small>Free to search · free to list</small></aside></div></section>`;
  } else html = `<section class="hx hA${vid ? '' : ' novid'}">${vid}<div class="wrap"><div class="hAt"><h1>${h}</h1><p>${p}</p>${sform(D, q, loc)}${st}</div></div></section>`;
  return html + SUG_JS;
}

// ── pages ──
const PER = 24;
// 🧩 home widgets: Browse by Category + Browse by Location
const CAT_ICON = { aesthetics: '💉', 'ankara & traditional wears': '👗', 'fashion & accessories': '👜', 'fashion designers': '🧵', 'gele stylists': '👑', 'hair care': '🧴', 'hair stylists/braiders': '💇🏾‍♀️', jewelry: '💍', 'makeup artists': '💄', microblading: '✏️', 'perfumes & fragrances': '🌸', skincare: '🧼', 'spa & massage': '💆🏾‍♀️', 'wig vendors': '👱🏾‍♀️', alaga: '🎤', djs: '🎧', decorators: '🎈', 'event planners': '🎉', mcs: '🎙️', photography: '📸', videography: '🎥', 'cakes & desert': '🎂', caterers: '🍲', drinks: '🥤', 'foodstores & groceries': '🛒', 'nigerian snacks': '🥮', 'private chef': '👩🏾‍🍳', restaurants: '🍽️', 'small chops': '🍢', 'suya spot': '🍖', 'baby essentials': '🍼', 'gifts & hampers': '🎁', 'home & kitchen': '🏠', 'education consultancy': '🎓', 'printing services': '🖨️', 'shipping & logistics': '📦', tutors: '📚' };
// 📣 advert under the sidebar widgets (flyer → their page)
// links that leave Auntie Tobi open in a new tab
const ext = u => /^https?:/i.test(u) && !/^https?:\/\/(www\.)?auntietobi\.co\.uk(\/|$)/i.test(u);
const tgt = u => (ext(u) ? ' target="_blank" rel="noopener"' : '');
// 📣 adverts (HQ → 🌐 Website → Adverts): a business's flyer/photo, our own picture, or our own text banner.
// place: home · list · biz · cats · articles · market — each page has its own on/off, number at once and position (adPlaces),
// and each advert says which pages it may show on (pages). With 🔁 on, the browser picks a fresh random set on every visit.
function adsHtml(D, place, script = true) {
  const w = D.web || web(), P = (w.adPlaces || {})[place]; if (w.adsOn === false || !P || !P.on) return '';
  let list = (w.ads || []).filter(a => a.on !== false && (!a.pages || a.pages.includes(place))).map(a => {
    if (a.kind === 'pic') return a.pic ? { a, img: a.pic, name: a.title, href: a.link } : null;
    if (a.kind === 'text') return { a, text: 1, href: a.link };
    const b = D.items.find(x => x.slug === a.slug); if (!b) return null;
    const img = a.img === 'photo' ? (b.img || b.carImg) : (b.carImg || b.img);
    return img ? { a, img, name: a.title || b.name, href: a.link || `/biz/${encodeURIComponent(b.slug)}` } : null;
  }).filter(Boolean);
  if (!list.length) return '';
  const lab = w.adLabel == null ? 'Advert' : w.adLabel, badge = lab ? `<span class="advl">${esc(lab)}</span>` : '';
  const n = P.n || 1, rotate = w.rotate !== false;
  if (!script) { if (rotate) list = shuffle(list); list = list.slice(0, n); }   // pages without scripts: picked on the server
  const open = (x, i, cls, st) => `<${x.href ? 'a' : 'div'} class="${cls}"${x.href ? ` href="${esc(x.href)}"${tgt(x.href)}` : ''}${i >= n ? ' hidden' : ''}${st || ''}>`, close = x => (x.href ? '</a>' : '</div>');
  const one = (x, i) => (x.text
    ? `${open(x, i, 'adv advt', ` style="background:${x.a.bg}"`)}${badge}<b style="color:${x.a.fg}">${esc(x.a.title)}</b>${x.a.text ? `<p>${esc(x.a.text)}</p>` : ''}${x.a.btn ? `<span class="advb" style="background:${x.a.fg};color:${x.a.bg}">${esc(x.a.btn)}</span>` : ''}${close(x)}`
    : `${open(x, i, 'adv')}${badge}<img src="${esc(x.img)}" alt="${esc(x.name || 'Advert')}" loading="lazy">${x.name ? `<span class="advn">${esc(x.name)}${x.href ? ' →' : ''}</span>` : ''}${close(x)}`);
  const row = !(place === 'home' || (place === 'biz' && P.pos === 'side'));
  const rot = script && rotate && list.length > n ? `<script>(function(c){try{var a=c.querySelectorAll('.adv'),n=+c.dataset.n,k=[],i,j,t;for(i=0;i<a.length;i++)k.push(i);for(i=k.length-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=k[i];k[i]=k[j];k[j]=t}for(i=0;i<k.length;i++)a[k[i]].hidden=i>=n}catch(e){}})(document.currentScript.previousElementSibling);</script>` : '';
  return `${w.adTitle ? `<div class="advh">${esc(w.adTitle)}</div>` : ''}<div class="advs${row ? ' advs-row' : ''}" data-n="${Math.min(n, list.length)}">${list.map(one).join('')}</div>${rot}`;
}
const advert = D => adsHtml(D, 'home');
// list pages: adverts above / below the businesses, or in between (after every 8)
const listAds = (D, pos) => { const P = (web().adPlaces || {}).list; return P && P.on && P.pos === pos ? adsHtml(D, 'list') : ''; };
function gridL(D, cards) {
  if (!cards.length) return '<div class="empty">No businesses here yet. Know one? <a href="/add-business">Add it free →</a></div>';
  const P = (web().adPlaces || {}).list, between = P && P.on && P.pos === 'between';
  let out = ''; cards.forEach((c, i) => { out += c; if (between && (i + 1) % 8 === 0 && i < cards.length - 1) { const h = adsHtml(D, 'list'); if (h) out += `<div class="advin">${h}</div>`; } });
  if (between && cards.length < 8) { const h = adsHtml(D, 'list'); if (h) out += `<div class="advin">${h}</div>`; }
  return `<div class="grid">${out}</div>`;
}
// Articles and Marketplace pages ask for their adverts here (same settings as the directory)
async function adsFor(place) {
  const D = await data(); CUR = D.web; DES = require('../sitecfg').design(D.web.design);
  const P = (D.web.adPlaces || {})[place] || {}, h = adsHtml(D, place, place !== 'articles');
  return h ? { html: `<style>${AD_CSS}</style><div class="advx">${h}</div>`, pos: P.pos || 'bottom' } : { html: '', pos: '' };
}
function widgets(D) {
  const cats = [...D.cats.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  const towns = [...D.towns.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  const tile = (href, icon, name, n) => `<a class="wt" href="${href}"><span class="wi">${icon}</span><span class="wn">${esc(name)}</span><span class="wc" data-n="${n}">${n} business${n === 1 ? '' : 'es'}</span></a>`;
  const box = (title, list, more, all) => `<section class="widget"><div class="wh"><h2>${title}</h2></div><div class="wg">${list.slice(0, 3).join('')}</div>${list.length > 3 ? `<details class="wmore"><summary>${more} (${list.length - 3}) <span class="chev">▾</span></summary><div class="wg">${list.slice(3).join('')}</div><a class="wall" href="${all}">See the full list →</a></details>` : ''}</section>`;
  return `<div class="widgets">${box('Browse by Category', cats.map(c => tile(`/directory/${c.slug}`, CAT_ICON[c.key] || CAT_EMOJI[c.group] || '🏪', c.name, c.list.length)), 'More categories', '/directory/categories')}
${box('Browse by Location', towns.map(t => tile(`/directory/${t.slug}`, '📍', t.name, t.list.length)), 'More locations', '/directory/categories#towns')}${advert(D)}</div>`;
}
// 🏠 directory home (no search): widgets → ⭐ Featured (6, a new mix each visit) → 🆕 All businesses (6 newest) → 📰 Latest News → 📚 Latest Articles
// 🔀 the same mix for one visit (Load More keeps it via ?s=), a new mix on the next visit
const seeded = seed => { let x = (seed >>> 0) || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); };
const shuffleS = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const newest = list => list.slice().sort((a, b) => b._i - a._i);
const artImg = a => a.img || (a.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(a.imgId)}` : '');
const artDay = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' }); };
function artCard(a) {
  const img = artImg(a);
  return `<a class="acard" href="/articles/${encodeURIComponent(a.slug)}"><div class="aph">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : `<span>${esc(a.emoji || '📰')}</span>`}</div><div class="atx"><span class="achip">${esc(a.category || 'News')}</span><h3>${esc(a.title)}</h3><p>${esc(short(a.summary, 110))}</p><small>${artDay(a.publishedAt)}</small></div></a>`;
}
const secHead = (t, href, label) => `<div class="shead"><h2>${t}</h2>${href ? `<a href="${href}">${label} →</a>` : ''}</div>`;
const moreBtn = (href, label) => `<div class="more"><a href="${href}">${label}</a></div>`;
// ⭐ Featured spotlight (design B): one big business at a time, thumbnails underneath, moves on by itself
function spotlight(list) {
  const slide = (b, i) => {
    const href = `/biz/${encodeURIComponent(b.slug)}`, site = webUrl(b.website), img = b.img || b.carImg;
    const wa = b.wa ? `https://wa.me/${b.wa}?text=${encodeURIComponent(`Hi ${b.name}, I found you on Auntie Tobi 💚`)}` : '';
    const rows = [`<div class="r">${ico('pin')}<span>${esc(place(b))}</span></div>`];
    if (b.phone) rows.push(`<div class="r">${ico('phone')}<a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">${esc(b.phone)}</a></div>`);
    if (b.email) rows.push(`<div class="r">${ico('mail')}<a href="mailto:${esc(b.email)}">${esc(b.email)}</a></div>`);
    if (b.ig) rows.push(`<div class="r">${ico('ig')}<a href="https://www.instagram.com/${esc(b.ig)}/" target="_blank" rel="noopener">@${esc(b.ig)}</a></div>`);
    if (b.verified) rows.push(vstrip(b));
    const go = wa ? `<a class="go" href="${esc(wa)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : site ? `<a class="go" href="${esc(site)}" target="_blank" rel="noopener nofollow">Visit Website</a>` : b.book ? `<a class="go" href="${esc(b.book)}" target="_blank" rel="noopener">📅 Book Now</a>` : '';
    return `<div class="sps${i ? '' : ' on'}" data-i="${i}"${i ? ' aria-hidden="true"' : ''}><a class="spi" href="${href}">${img ? `<img src="${esc(img)}" alt="${esc(b.name)}"${i ? ' loading="lazy"' : ''}>` : `<span class="spe">${CAT_EMOJI[b._cat.group] || '🏪'}</span>`}<span class="badge">⭐ Featured</span></a>
<div class="spt"><span class="spk">${esc(b._cat.name)} · ${esc(where(b))}</span><h3><a href="${href}">${esc(b.name)}</a></h3><p>${esc(short(b.featured && b.long ? b.long : b.desc || b.short, 260))}</p><div class="rows">${rows.join('')}</div><div class="spb"><a href="${href}">View Details</a>${go}</div></div></div>`;
  };
  const thumb = (b, i) => { const img = b.img || b.carImg; return `<button type="button" class="spth${i ? '' : ' on'}" data-go="${i}">${img ? `<i style="background-image:url('${esc(img).replace(/'/g, '%27')}')"></i>` : `<i class="e">${CAT_EMOJI[b._cat.group] || '🏪'}</i>`}<span>${esc(b.name)}</span></button>`; };
  return `<div class="spot" id="spot"><div class="spw">${list.length > 1 ? '<button type="button" class="ar l" data-step="-1" aria-label="Previous">‹</button><button type="button" class="ar r" data-step="1" aria-label="Next">›</button>' : ''}${list.map(slide).join('')}</div>
${list.length > 1 ? `<div class="spths">${list.map(thumb).join('')}</div><div class="spbar"><b id="spbar"></b></div>` : ''}</div>
${list.length > 1 ? `<script>(function(){var r=document.getElementById('spot');if(!r)return;var S=r.querySelectorAll('.sps'),T=r.querySelectorAll('.spth'),bar=document.getElementById('spbar'),n=S.length,cur=0,MS=6000,t0=Date.now(),paused=false,raf;
function show(i){cur=(i+n)%n;for(var k=0;k<n;k++){S[k].classList.toggle('on',k===cur);S[k].setAttribute('aria-hidden',k===cur?'false':'true');T[k].classList.toggle('on',k===cur)}var th=T[cur];if(th&&th.parentNode.scrollWidth>th.parentNode.clientWidth)th.parentNode.scrollTo({left:th.offsetLeft-20,behavior:'smooth'});t0=Date.now()}
function tick(){if(!paused){var p=(Date.now()-t0)/MS;if(p>=1){show(cur+1);p=0}bar.style.width=(p*100)+'%'}raf=requestAnimationFrame(tick)}
r.addEventListener('click',function(e){var b=e.target.closest('[data-step],[data-go]');if(!b)return;if(b.dataset.step)show(cur+ +b.dataset.step);else show(+b.dataset.go)});
r.addEventListener('mouseenter',function(){paused=true});r.addEventListener('mouseleave',function(){paused=false;t0=Date.now()-((parseFloat(bar.style.width)||0)/100)*MS});
var sx=null;r.addEventListener('touchstart',function(e){sx=e.touches[0].clientX},{passive:true});r.addEventListener('touchend',function(e){if(sx==null)return;var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)show(cur+(dx<0?1:-1));sx=null});
if(matchMedia('(prefers-reduced-motion: reduce)').matches){bar.parentNode.style.display='none';return}tick()})();</script>` : ''}`;
}
// 🎨 six Featured styles (HQ → 🌐 Website → Design): spotlight · marquee · grid · carousel · minimal · stack
const bImg = b => b.img || b.carImg;
const emo = b => CAT_EMOJI[b._cat.group] || '🏪';
function fcard(b, dup) {
  const img = bImg(b);
  return `<a class="fc" href="/biz/${encodeURIComponent(b.slug)}"${dup ? ' aria-hidden="true" tabindex="-1"' : ''}><span class="fci">${img ? `<img src="${esc(img)}" alt="${dup ? '' : esc(b.name)}" loading="lazy">` : emo(b)}<span class="badge">⭐ Featured</span></span><b>${esc(b.name)}</b><small>${esc(b._cat.name)} · ${esc(where(b))}</small></a>`;
}
// 🔀 a fresh mix on EVERY refresh: the page is cached for 2 minutes, so the mixing happens in the visitor's browser.
// All Featured businesses are sent (pinned ones first, in order); the browser shuffles the rest and keeps as many as the style shows.
const FEAT_KEEP = { spotlight: 8, marquee: 12, grid: 6, carousel: 12, minimal: 8, stack: 6 };
const FEAT_MIX = `<script>(function(){var r=document.getElementById('fblk');if(!r)return;var P=+r.dataset.pins||0,K=+r.dataset.keep||99,st=r.dataset.st;
function kids(sel,item){var c=r.querySelector(sel);return c?[].filter.call(c.children,function(e){return e.matches(item)}):[]}
var G=st==='spotlight'?[['.spw','.sps'],['.spths','.spth']]:st==='marquee'?[['.mqt','.fc:not([aria-hidden])'],['.mqt','.fc[aria-hidden]']]:st==='grid'?[['.fgrid','.card']]:st==='carousel'?[['.fcs','.card']]:st==='minimal'?[['.frows','.frow']]:[['.stk','.stc']];
var n=kids(G[0][0],G[0][1]).length,o=[];for(var i=0;i<n;i++)o.push(i);for(i=n-1;i>P;i--){var j=P+Math.floor(Math.random()*(i-P+1)),t=o[i];o[i]=o[j];o[j]=t}
G.forEach(function(g){var c=r.querySelector(g[0]),L=kids(g[0],g[1]);if(!c||L.length!==n)return;var after=L[n-1].nextSibling;o.forEach(function(k,x){if(x<K)c.insertBefore(L[k],after);else L[k].remove()})});
var m=Math.min(n,K);
if(st==='spotlight'){kids('.spw','.sps').forEach(function(e,k){e.classList.toggle('on',!k);e.dataset.i=k;e.setAttribute('aria-hidden',k?'true':'false');var im=e.querySelector('img');if(!k&&im)im.removeAttribute('loading')});kids('.spths','.spth').forEach(function(e,k){e.classList.toggle('on',!k);e.dataset.go=k})}
if(st==='stack'){kids('.stk','.stc').forEach(function(e,k){e.dataset.p=Math.min(k,3);e.setAttribute('aria-hidden',k?'true':'false');[].forEach.call(e.querySelectorAll('a'),function(a){if(k)a.setAttribute('tabindex','-1');else a.removeAttribute('tabindex')})});var c=document.getElementById('stkn');if(c)c.textContent='1 / '+m}
})();</script>`;
function featMixed(D, feat) {
  const st = dz('featured'), list = pinned(D, feat).slice(0, 12);
  const np = ((D.web && D.web.pins) || []).filter(sl => list.some(b => b.slug === sl)).length;
  // the server sends the full list in a fresh mix too (only matters for the first visitor of each 2 minutes)
  const inner = featBlock(list), k = inner.indexOf('<script>');
  return `<div id="fblk" data-st="${st}" data-pins="${np}" data-keep="${FEAT_KEEP[st] || 8}">${k < 0 ? inner + FEAT_MIX : inner.slice(0, k) + FEAT_MIX + inner.slice(k)}</div>`;
}
function featBlock(list) {
  const v = dz('featured');
  if (v === 'marquee') return `<div class="mq" style="--n:${list.length}"><div class="mqt">${list.map(b => fcard(b)).join('')}${list.map(b => fcard(b, 1)).join('')}</div></div>`;
  if (v === 'grid') return `<div class="grid g3 fgrid">${list.map(card).join('')}</div>`;
  if (v === 'carousel') return `<div class="fcar"><button type="button" class="ar l" data-s="-1" aria-label="Previous">‹</button><div class="fcs" id="fcs">${list.map(card).join('')}</div><button type="button" class="ar r" data-s="1" aria-label="Next">›</button></div>
<script>(function(){var s=document.getElementById('fcs');if(!s)return;var t,hold=false,MS=4000;
function step(d){var c=s.firstElementChild,w=c?c.getBoundingClientRect().width+20:s.clientWidth*.9;if(d>0&&s.scrollLeft+s.clientWidth>=s.scrollWidth-8)s.scrollTo({left:0,behavior:'smooth'});else if(d<0&&s.scrollLeft<=8)s.scrollTo({left:s.scrollWidth,behavior:'smooth'});else s.scrollBy({left:d*w,behavior:'smooth'})}
function go(){clearInterval(t);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)t=setInterval(function(){if(!hold&&!document.hidden)step(1)},MS)}
[].forEach.call(document.querySelectorAll('.fcar [data-s]'),function(b){b.onclick=function(){step(+b.dataset.s);go()}});
var r=s.parentNode;r.addEventListener('mouseenter',function(){hold=true});r.addEventListener('mouseleave',function(){hold=false});r.addEventListener('focusin',function(){hold=true});r.addEventListener('focusout',function(){hold=false});
s.addEventListener('touchstart',function(){hold=true},{passive:true});s.addEventListener('touchend',function(){setTimeout(function(){hold=false;go()},3000)},{passive:true});go()})();</script>`;
  if (v === 'minimal') return `<div class="frows">${list.map(b => { const img = bImg(b); return `<a class="frow" href="/biz/${encodeURIComponent(b.slug)}"><span class="frl">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : emo(b)}</span><span class="frt"><b>${esc(b.name)}</b><small>${esc(b._cat.name)} · ${esc(where(b))}</small><em>${esc(short(b.short || b.desc, 90))}</em></span><span class="fra">→</span></a>`; }).join('')}</div>`;
  if (v === 'stack') {
    const top = list;
    const one = (b, i) => { const href = `/biz/${encodeURIComponent(b.slug)}`, img = bImg(b), wa = b.wa ? `https://wa.me/${b.wa}?text=${encodeURIComponent(`Hi ${b.name}, I found you on Auntie Tobi 💚`)}` : '';
      return `<div class="stc" data-p="${Math.min(i, 3)}"${i ? ' aria-hidden="true"' : ''}><a class="sti" href="${href}"${i ? ' tabindex="-1"' : ''}>${img ? `<img src="${esc(img)}" alt="${esc(b.name)}" loading="lazy">` : `<span class="spe">${emo(b)}</span>`}<span class="badge">⭐ Featured</span></a><div class="stt"><span class="spk">${esc(b._cat.name)} · ${esc(where(b))}</span><h3><a href="${href}"${i ? ' tabindex="-1"' : ''}>${esc(b.name)}</a></h3><p>${esc(short(b.featured && b.long ? b.long : b.desc || b.short, 170))}</p><div class="spb"><a href="${href}"${i ? ' tabindex="-1"' : ''}>View Details</a>${wa ? `<a class="go" href="${esc(wa)}" target="_blank" rel="noopener"${i ? ' tabindex="-1"' : ''}>💬 WhatsApp</a>` : ''}</div></div></div>`; };
    return `<div class="stk" id="stk">${top.map(one).join('')}</div>${top.length > 1 ? `<div class="stn"><button type="button" data-s="-1" aria-label="Previous">‹</button><span id="stkn">1 / ${top.length}</span><button type="button" data-s="1" aria-label="Next">›</button></div>
<script>(function(){var r=document.getElementById('stk');if(!r)return;var C=r.querySelectorAll('.stc'),n=C.length,cur=0,t;
function show(k){cur=(k+n)%n;for(var i=0;i<n;i++){var p=(i-cur+n)%n;C[i].dataset.p=Math.min(p,3);C[i].setAttribute('aria-hidden',p?'true':'false');[].forEach.call(C[i].querySelectorAll('a'),function(a){if(p)a.setAttribute('tabindex','-1');else a.removeAttribute('tabindex')})}document.getElementById('stkn').textContent=(cur+1)+' / '+n}
[].forEach.call(document.querySelectorAll('.stn [data-s]'),function(b){b.onclick=function(){show(cur+ +b.dataset.s);clearInterval(t)}});
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){t=setInterval(function(){show(cur+1)},5000);r.addEventListener('mouseenter',function(){clearInterval(t)})}})();</script>` : ''}`;
  }
  return spotlight(list);
}
function catStrip(D, title) {
  const cats = [...D.cats.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  return `<section>${secHead(esc(title || 'Browse by Category'), '/directory/categories', `All ${cats.length} categories`)}<div class="cstrip">${cats.map(c => `<a class="ci2" href="/directory/${c.slug}"><span>${CAT_ICON[c.key] || CAT_EMOJI[c.group] || '🏪'}</span><b>${esc(c.name)}</b><small>${c.list.length} listed</small></a>`).join('')}</div></section>`;
}
function townBox(D) {
  const towns = [...D.towns.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  const chip = t => `<a href="/directory/${t.slug}">${esc(t.name)} · ${t.list.length}</a>`;
  return `<section class="widget"><div class="wh"><h2>📍 Browse by Location</h2></div><div class="tw">${towns.slice(0, 8).map(chip).join('')}</div>${towns.length > 8 ? `<details class="wmore"><summary>More locations (${towns.length - 8}) <span class="chev">▾</span></summary><div class="tw" style="margin-top:6px">${towns.slice(8).map(chip).join('')}</div></details>` : ''}</section>`;
}
// 📌 pinned Featured businesses (HQ → 🌐 Website) lead the spotlight in their order; the rest follow in a fresh mix
function pinned(D, feat) {
  const pins = ((D.web && D.web.pins) || []).map(sl => feat.find(b => b.slug === sl)).filter(Boolean);
  return pins.concat(shuffle(feat.filter(b => !pins.includes(b))));
}
// 🧱 page blocks (HQ → 🌐 Website → Page blocks)
const unesc = v => String(v || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const WIDE = new Set(['featured', 'cats', 'addcta', 'picture', 'text', 'wachannel', 'sunday']);
// shuffles the cards in the element just before it (keeping data-pins first) and shows data-n of them
const MIX_JS = `<script>(function(c){try{var a=[].slice.call(c.children),P=+c.dataset.pins||0,n=+c.dataset.n||a.length,i,j,t;for(i=a.length-1;i>P;i--){j=P+Math.floor(Math.random()*(i-P+1));t=a[i];a[i]=a[j];a[j]=t}a.forEach(function(e,k){e.hidden=k>=n;c.appendChild(e)})}catch(e){}})(document.currentScript.previousElementSibling);</script>`;
async function blockData(w) {
  const t = new Set(); Object.values(w.blocks || {}).forEach(l => (l || []).forEach(b => b.on && t.add(b.type)));
  const o = {};
  if (t.has('market')) o.market = await require('../market').feed().catch(() => []);
  if (t.has('events') || t.has('news') || t.has('articles')) o.feed = await require('../apppub').publicFeed().catch(() => ({}));
  return o;
}
function blockHtml(D, b, ctx) {
  const T = def => esc(b.title || def), feed = ctx.feed || EXTRA.feed || {};
  const arts = () => (feed.articles || []).slice().sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
  switch (b.type) {
    case 'featured': { const feat = D.items.filter(x => x.featured); return feat.length ? `<section>${secHead(T('⭐ Featured Businesses'), '/directory/featured', `See all ${feat.length}`)}${featMixed(D, feat)}</section>` : ''; }
    case 'cats': return catStrip(D, b.title);
    case 'newbiz': return `<section>${secHead(T('🆕 New on Auntie Tobi'), '/directory/all', 'See more')}<div class="grid g3">${newest(D.items).slice(0, b.n || 6).map(card).join('')}</div>${moreBtn('/directory/all', 'See more businesses')}</section>`;
    case 'news': { const l = arts().filter(a => a.category === 'News').slice(0, b.n || 3); return l.length ? `<section>${secHead(T('📰 Latest News'), '/articles/category/news', 'All news')}<div class="agrid">${l.map(artCard).join('')}</div></section>` : ''; }
    case 'articles': { const l = arts().filter(a => a.category !== 'News').slice(0, b.n || 3); return l.length ? `<section>${secHead(T('📚 Latest Articles'), '/articles', 'All articles')}<div class="agrid">${l.map(artCard).join('')}</div></section>` : ''; }
    case 'addcta': { const href = b.link || '/add-business'; return `<div class="cta"><div><h3>${T('Own a Nigerian business in the UK? 💚')}</h3><p>${esc(b.text || 'List it free on Auntie Tobi — it shows here, in the app, and in Auntie Tobi’s answers.')}</p></div><a class="gbtn" href="${esc(href)}"${tgt(href)}>${ico('plus')} ${esc(b.btn || 'Add your Business')}</a></div>`; }
    case 'more': { const m = ctx.more; return m && m.list.length ? `<h2 class="sec">${b.title ? esc(b.title) : m.title}</h2>${grid(m.list)}<p style="margin-top:14px"><a href="${m.href}">${m.all}</a></p>` : ''; }
    case 'market': {
      // 🔀 a fresh mix on every visit (picked in the browser; pinned products stay first)
      const l = (EXTRA.market || []).slice(0, 30), n = b.n || 6; if (!l.length) return '';
      const np = l.filter(m => m.pinned).length;
      return `<section>${secHead(T('🛍️ From the Marketplace'), '/marketplace', 'See all')}<div class="mgrid" data-n="${n}" data-pins="${np}">${l.map((m, i) => `<a class="mcard" href="${esc(m.url)}"${i >= n ? ' hidden' : ''}><span class="mimg">${m.img ? `<img src="${esc(m.img)}" alt="" loading="lazy">` : esc(m.emoji || '🛍️')}</span><b>${esc(unesc(m.name))}</b>${m.price ? `<span class="mpr">${esc(unesc(m.price))}</span>` : ''}<small>${esc(unesc(m.business))}</small></a>`).join('')}</div>${l.length > n ? MIX_JS : ''}</section>`;
    }
    case 'events': {
      const l = (feed.events || []).slice(0, b.n || 3); if (!l.length) return '';
      const dd = d => { const x = new Date(String(d).slice(0, 10) + 'T12:00:00Z'); return isNaN(x) ? ['', ''] : [x.getUTCDate(), x.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })]; };
      return `<section>${secHead(T('📅 Upcoming Events'), '/events', 'All events')}<div class="evl">${l.map(e => { const [d, mo] = dd(e.eventDate); return `<a class="evc" href="/events/${encodeURIComponent(e.slug)}"><span class="evd"><b>${d}</b><small>${esc(mo)}</small></span><span class="evt"><b>${esc(e.title)}</b><small>${esc([e.eventTime, e.location].filter(Boolean).join(' · '))}</small></span></a>`; }).join('')}</div></section>`;
    }
    case 'picture': { if (!b.pic) return ''; const img = `<img src="${esc(b.pic)}" alt="${T('')}" loading="lazy">`; return `<section>${b.link ? `<a class="bpic" href="${esc(b.link)}"${tgt(b.link)}>${img}</a>` : `<div class="bpic">${img}</div>`}</section>`; }
    case 'text': return `<section class="btx" style="background:${b.bg};color:${b.fg}"><div><h2 style="color:${b.fg}">${T('Your heading')}</h2>${b.text ? `<p>${esc(b.text)}</p>` : ''}</div>${b.btn && b.link ? `<a class="btxb" style="background:${b.fg};color:${b.bg}" href="${esc(b.link)}"${tgt(b.link)}>${esc(b.btn)}</a>` : ''}</section>`;
    case 'wachannel': { const f = (web().footer || {}).wa || {}, F = require('../sitecfg').FOOTER.wa; return `<section class="bcta"><span class="fic" style="background:#DCFCE7;color:#16A34A">${WA_SVG}</span><div><h3>${T(f.t || F.t)}</h3><p>${esc(f.p || F.p)}</p></div><a style="background:#25D366" href="${esc(waChannel())}" target="_blank" rel="noopener">${esc(f.b || F.b)}</a></section>`; }
    case 'sunday': { const f = (web().footer || {}).sunday || {}, F = require('../sitecfg').FOOTER.sunday; return `<section class="bcta"><span class="fic" style="background:#FEF3C7">📰</span><div><h3>${T(f.t || F.t)}</h3><p>${esc(f.p || F.p)}</p></div><a style="background:var(--g)" href="/sunday-update">${esc(f.b || F.b)}</a></section>`; }
    case 'bizset': {
      const c = b.cat ? D.cats.get(b.cat) : null, t = b.town ? D.towns.get(b.town) : null; if (!c && !t) return '';
      let l = c ? c.list : t.list; if (c && t) l = l.filter(x => x._town === t.slug); if (!l.length) return '';
      const href = `/directory/${[c && c.slug, t && t.slug].filter(Boolean).join('/')}`;
      return `<section>${secHead(T(`${c ? c.name : 'Businesses'}${t ? ` in ${t.name}` : ''}`), href, `See all ${l.length}`)}<div class="grid g3">${order(l).slice(0, b.n || 6).map(card).join('')}</div></section>`;
    }
  }
  return '';
}
function blocks(D, page, ctx, pos) {
  return ((web().blocks || {})[page] || []).filter(b => b.on && (!pos || (b.pos || 'bottom') === pos)).map(b => blockHtml(D, b, ctx || {})).join('\n');
}
// 🏠 the home page: wide blocks go across the page; the others sit in the main column beside the sidebar (towns + adverts)
function landing(D, feed) {
  const side = `<aside class="side2"><div class="widgets">${townBox(D)}${advert(D)}</div></aside>`;
  let out = '', nar = [], sideDone = false;
  const flush = () => { if (!nar.length) return; out += `<div class="lay${sideDone ? ' solo' : ''}"><div class="mainc">${nar.join('\n')}</div>${sideDone ? '' : side}</div>`; sideDone = true; nar = []; };
  for (const b of (web().blocks || {}).home || []) {
    if (!b.on) continue;
    const h = blockHtml(D, b, { feed }); if (!h) continue;
    if (WIDE.has(b.type)) { flush(); out += h + '\n'; } else nar.push(h);
  }
  flush();
  if (!sideDone) out += `<div class="lay"><div class="mainc"></div>${side}</div>`;
  return out;
}
// /directory/featured and /directory/all (newest first)
function fullList(D, kind, n, seed) {
  const rnd = seeded(seed), feat = kind === 'featured';
  const list = shuffleS(D.items.filter(b => b.featured), rnd).concat(feat ? [] : shuffleS(D.items.filter(b => !b.featured), rnd));   // ⭐ Business Club members first, then everyone else — both mixed afresh each visit
  const h1 = feat ? '⭐ Featured Nigerian businesses' : 'All Nigerian businesses in the UK';
  return page({ title: `${feat ? 'Featured Nigerian businesses' : 'All Nigerian businesses in the UK'} — Auntie Tobi`, desc: feat ? 'Business Club members — featured Nigerian businesses across the UK.' : `${list.length} Nigerian businesses across the UK — featured businesses first, then the rest.`,
    canonical: n > PER ? '' : `${SITE}/directory/${kind}`, noindex: n > PER,
    main: `<div class="wrap"><div class="crumb" style="margin-top:22px"><a href="/directory">Home</a> &gt; ${feat ? 'Featured' : 'All businesses'}</div><h1 class="pg">${h1}</h1><p class="sub">${list.length} businesses${feat ? '' : ' · ⭐ featured first, then all the others — mixed on every visit'}</p>${blocks(D, 'list', {}, 'top')}
<div style="margin-top:20px">${(g => (feat ? g : withFilters(D, null, null, g)))(`${listAds(D, 'top')}${gridL(D, list.slice(0, n).map(card))}${list.length > n ? moreBtn(`/directory/${kind}?n=${n + PER}&s=${seed}`, 'Load More') : ''}${listAds(D, 'bottom')}`)}</div>${blocks(D, 'list', {}, 'bottom')}</div>` });
}
function home(D, q, loc, n, feed) {
  const town = loc ? D.towns.get(loc) : null;
  let list = town ? town.list : D.items;
  if (q) { const words = q.toLowerCase().split(/\s+/).filter(Boolean); const hay = b => `${b.name} ${b._cat.name} ${b.loc} ${b.desc || ''} ${b.short || ''} ${(b.tags || []).join(' ')}`.toLowerCase(); list = list.filter(b => words.every(w => hay(b).includes(w))); }
  const shown = order(list).slice(0, n);
  const qs = (extra) => '?' + [q && 'q=' + encodeURIComponent(q), loc && 'loc=' + loc, extra].filter(Boolean).join('&');
  const total = D.items.length;
  return page({ title: q || town ? `${q ? `“${q}”` : 'Businesses'}${town ? ` in ${town.name}` : ''} — Auntie Tobi directory` : 'Nigerian Businesses in the UK — Auntie Tobi Directory', desc: `Discover ${total}+ Nigerian businesses across the UK — caterers, makeup artists, wig vendors, cakes, photographers and more. Free to search, free to list.`,
    canonical: q || loc || n > PER ? '' : `${SITE}/directory`, noindex: !!(q || loc || n > PER),
    jsonld: q ? null : { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Auntie Tobi', url: `${SITE}/directory`, potentialAction: { '@type': 'SearchAction', target: `${SITE}/directory?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
    main: !(q || loc || n > PER) ? `${heroBox(D, q, loc)}<div class="wrap">${landing(D, feed || {})}</div>` : `${heroBox(D, q, loc)}<div class="wrap" style="margin-top:22px">${withFilters(D, null, town, `${listAds(D, 'top')}<div class="bar"><div class="chips">${q || loc ? `<a href="/directory">✕ Clear search</a>` : ''}</div><span>${list.length} Listings</span></div>
${gridL(D, shown.map(card))}${list.length > n ? `<div class="more"><a href="/directory${qs('n=' + (n + PER))}">Load More</a></div>` : ''}${listAds(D, 'bottom')}`)}${blocks(D, 'list', {}, 'bottom')}</div>` });
}
function categories(D) {
  const groups = {}; for (const c of D.cats.values()) (groups[c.group] = groups[c.group] || []).push(c);
  const towns = [...D.towns.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  return page({ title: 'Categories — Nigerian businesses in the UK | Auntie Tobi', desc: 'Browse Nigerian businesses in the UK by category and town.', canonical: `${SITE}/directory/categories`,
    main: `<div class="wrap"><div class="crumb" style="margin-top:22px"><a href="/directory">Home</a> &gt; Categories</div><h1 class="pg">Categories</h1><p class="sub">${D.items.length} Nigerian businesses across the UK</p>
<div class="groups" style="margin-top:20px">${Object.keys(groups).sort().map(g => `<div class="group"><h3>${CAT_EMOJI[g] || '🏪'} ${esc(GROUP_NAME(g))}</h3>${groups[g].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<a href="/directory/${c.slug}">${esc(c.name)} <span>${c.list.length}</span></a>`).join('')}</div>`).join('')}</div>
${adsHtml(D, 'cats')}<h2 class="sec" id="towns">Towns</h2><div class="chips">${towns.map(t => `<a href="/directory/${t.slug}">${esc(t.name)} · ${t.list.length}</a>`).join('')}</div>${addCta}</div>` });
}

// 🎨 filters (HQ → 🌐 Website → Design): placement sidebar · above · drawer; category style pills · tree · cards · accordion · minimal
function filterPanel(D, cat, town) {
  const st = dz('catStyle');
  const cnt = (pool, key) => { const o = {}; pool.forEach(b => { const k = key(b); if (k) o[k] = (o[k] || 0) + 1; }); return o; };
  const cc = cnt(town ? town.list : D.items, b => b._cat.slug), tc = cnt(cat ? cat.list : D.items, b => b._town);
  const cats = [...D.cats.values()].filter(c => cc[c.slug]).sort((a, b) => cc[b.slug] - cc[a.slug] || a.name.localeCompare(b.name))
    .map(c => ({ label: c.name, icon: CAT_ICON[c.key] || CAT_EMOJI[c.group] || '🏪', n: cc[c.slug], href: `/directory/${c.slug}${town ? '/' + town.slug : ''}`, on: !!cat && cat.slug === c.slug, group: c.group }));
  const towns = [...D.towns.values()].filter(t => tc[t.slug]).sort((a, b) => tc[b.slug] - tc[a.slug] || a.name.localeCompare(b.name))
    .map(t => ({ label: t.name, icon: '📍', n: tc[t.slug], href: cat ? `/directory/${cat.slug}/${t.slug}` : `/directory/${t.slug}`, on: !!town && town.slug === t.slug, group: 'Towns' }));
  const allC = { label: 'All categories', icon: '🗂️', href: town ? `/directory/${town.slug}` : '/directory/all', on: !cat };
  const allT = { label: 'All UK', icon: '🇬🇧', href: cat ? `/directory/${cat.slug}` : '/directory/all', on: !town };
  const a = x => `<a class="${x.on ? 'on' : ''}" href="${x.href}"${x.on ? ' aria-current="page"' : ''}>`;
  const item = x => st === 'pills' ? `${a(x)}${esc(x.label)}${x.n ? ` · ${x.n}` : ''}</a>`
    : st === 'cards' ? `${a(x)}<span>${x.icon}</span><b>${esc(x.label)}</b>${x.n ? `<small>${x.n}</small>` : ''}</a>`
      : `${a(x)}<span>${esc(x.label)}</span>${x.n ? `<small>${x.n}</small>` : ''}</a>`;
  const flat = (all, list) => { const first = list.slice(0, 10), on = list.find(x => x.on && !first.includes(x)); if (on) first.push(on); const rest = list.filter(x => !first.includes(x));
    return `<div class="fl">${[all].concat(first).map(item).join('')}</div>${rest.length ? `<details class="fmore"><summary>Show all (${rest.length} more) <span class="chev">▾</span></summary><div class="fl">${rest.map(item).join('')}</div></details>` : ''}`; };
  const grouped = (all, list, acc) => { const g = {}; list.forEach(x => (g[x.group] = g[x.group] || []).push(x));
    return `<div class="fl">${item(all)}</div>` + Object.keys(g).sort().map(k => { const name = k === 'Towns' ? 'Towns & cities' : `${CAT_EMOJI[k] || '🏪'} ${GROUP_NAME(k)}`, open = g[k].some(x => x.on);
      return acc ? `<details class="facc"${open ? ' open' : ''}><summary>${esc(name)} <span class="chev">▾</span></summary><div class="fl">${g[k].map(item).join('')}</div></details>` : `<div class="ftree"><b>${esc(name)}</b><div class="fl">${g[k].map(item).join('')}</div></div>`; }).join(''); };
  const body = (all, list) => (st === 'tree' || st === 'accordion' ? grouped(all, list, st === 'accordion') : flat(all, list));
  return `<div class="fpan fs-${st}"><div class="fsec"><h3>Category</h3>${body(allC, cats)}</div><div class="fsec"><h3>Location</h3>${body(allT, towns)}</div>${cat || town ? `<a class="fclear" href="/directory/all">✕ Clear filters</a>` : ''}</div>`;
}
// 🧭 design C — "Sidebar with icons": two boxes (Categories, Location) with icon circles, counts and a search box; on phones a Filters button opens it
const TOWN_ICON = { london: '🎡', manchester: '🐝', birmingham: '🏭', glasgow: '🏰', edinburgh: '🏰', sheffield: '⚒️', leeds: '🦉', liverpool: '⚓', bristol: '🌉', nottingham: '🏹', coventry: '⛪', colchester: '🏛️', kent: '🌳', leicester: '🦊', cardiff: '🐉', belfast: '🚢', newcastle: '🌉', aberdeen: '🌊', oxford: '🎓', cambridge: '🎓', reading: '📚', luton: '✈️', milton: '🌳', essex: '🌳', brighton: '🎡' };
function iconSide(D, cat, town, inner) {
  const cnt = (pool, key) => { const o = {}; pool.forEach(b => { const k = key(b); if (k) o[k] = (o[k] || 0) + 1; }); return o; };
  const cc = cnt(town ? town.list : D.items, b => b._cat.slug), tc = cnt(cat ? cat.list : D.items, b => b._town);
  const cats = [...D.cats.values()].filter(c => cc[c.slug]).sort((a, b) => cc[b.slug] - cc[a.slug] || a.name.localeCompare(b.name))
    .map(c => ({ label: c.name, icon: CAT_ICON[c.key] || CAT_EMOJI[c.group] || '🏪', n: cc[c.slug], href: `/directory/${c.slug}${town ? '/' + town.slug : ''}`, on: !!cat && cat.slug === c.slug }));
  const towns = [...D.towns.values()].filter(t => tc[t.slug]).sort((a, b) => tc[b.slug] - tc[a.slug] || a.name.localeCompare(b.name))
    .map(t => ({ label: t.name, icon: TOWN_ICON[t.slug.split('-')[0]] || '📍', n: tc[t.slug], href: cat ? `/directory/${cat.slug}/${t.slug}` : `/directory/${t.slug}`, on: !!town && town.slug === t.slug }));
  const allC = { label: 'All categories', icon: '🏪', n: (town ? town.list : D.items).length, href: town ? `/directory/${town.slug}` : '/directory/all', on: !cat };
  const allT = { label: 'All UK', icon: '🇬🇧', n: (cat ? cat.list : D.items).length, href: cat ? `/directory/${cat.slug}` : '/directory/all', on: !town };
  const it = (x, hide) => `<a class="isb-i${x.on ? ' on' : ''}" href="${x.href}"${x.on ? ' aria-current="page"' : ''}${hide ? ' data-more hidden' : ''}><span class="isb-ic">${x.icon}</span><span class="isb-n">${esc(x.label)}</span><small>${x.n}</small></a>`;
  const box = (title, ph, all, list) => { const first = list.slice(0, 7), on = list.find(x => x.on && !first.includes(x)); if (on) first.push(on);
    const rest = list.filter(x => !first.includes(x));
    return `<div class="isb"><h3>${title}</h3>${list.length > 8 ? `<input type="search" class="isb-q" placeholder="${ph}" aria-label="${ph}">` : ''}<div class="isb-l">${it(all)}${first.map(x => it(x)).join('')}${rest.map(x => it(x, 1)).join('')}</div>${rest.length ? `<button type="button" class="isb-more">Show all ${list.length} <span>▾</span></button>` : ''}<p class="isb-none" hidden>Nothing found</p></div>`; };
  const label = [cat && cat.name, town && town.name].filter(Boolean).join(' · ');
  return `<button type="button" class="isb-btn" id="isbBtn" aria-controls="isbSide">⚙️ Filters${label ? ` · <b>${esc(label)}</b>` : ''}</button>
<div class="isb-lay"><aside class="isb-side" id="isbSide" aria-label="Filters"><div class="isb-top"><b>Filters</b><button type="button" id="isbX" aria-label="Close">✕</button></div>${box('🗂️ Categories', 'Search categories', allC, cats)}${box('📍 Location', 'Search town or city', allT, towns)}${cat || town ? `<a class="isb-clear" href="/directory/all">✕ Clear filters</a>` : ''}</aside><div class="isb-main">${inner}</div></div>
<script>(function(){[].forEach.call(document.querySelectorAll('.isb'),function(b){var q=b.querySelector('.isb-q'),m=b.querySelector('.isb-more'),none=b.querySelector('.isb-none'),items=[].slice.call(b.querySelectorAll('.isb-i'));
function show(all){items.forEach(function(a){if(a.hasAttribute('data-more'))a.hidden=!all});if(m)m.hidden=all}
if(m)m.onclick=function(){show(true)};
if(q)q.oninput=function(){var v=q.value.trim().toLowerCase(),n=0;if(!v){show(false);items.forEach(function(a){if(!a.hasAttribute('data-more'))a.hidden=false});none.hidden=true;return}if(m)m.hidden=true;items.forEach(function(a){var ok=a.querySelector('.isb-n').textContent.toLowerCase().indexOf(v)>-1;a.hidden=!ok;if(ok)n++});none.hidden=n>0}});
var s=document.getElementById('isbSide');function o(v){s.classList.toggle('open',v);document.body.style.overflow=v?'hidden':''}document.getElementById('isbBtn').onclick=function(){o(true)};document.getElementById('isbX').onclick=function(){o(false)};document.addEventListener('keydown',function(e){if(e.key==='Escape')o(false)})})();</script>`;
}
function withFilters(D, cat, town, inner) {
  const pl = dz('filters');
  if (pl === 'iconside') return iconSide(D, cat, town, inner);
  const pan = filterPanel(D, cat, town);
  if (pl === 'sidebar') return `<div class="flay"><aside class="fside" aria-label="Filters">${pan}</aside><div class="fmain">${inner}</div></div>`;
  if (pl === 'drawer') return `<button type="button" class="fbtn" id="fbtn" aria-controls="fdr">⚙️ Filters${cat || town ? ' · ' + esc([cat && cat.name, town && town.name].filter(Boolean).join(', ')) : ''}</button><div class="fdr" id="fdr" hidden><div class="fdp" role="dialog" aria-label="Filters"><div class="fdh"><b>Filters</b><button type="button" id="fdx" aria-label="Close">✕</button></div>${pan}</div></div>${inner}
<script>(function(){var d=document.getElementById('fdr');function o(v){d.hidden=!v;document.body.style.overflow=v?'hidden':''}document.getElementById('fbtn').onclick=function(){o(1)};document.getElementById('fdx').onclick=function(){o(0)};d.onclick=function(e){if(e.target===d)o(0)};document.addEventListener('keydown',function(e){if(e.key==='Escape')o(0)})})();</script>`;
  return `<div class="fabove">${pan}</div>${inner}`;
}
// ── 🔎 Directory page words for Google & AI (HQ → 🌐 Website → Directory page words) ──
// Automatic intro, FAQ and Google title written from the real listings (never made-up facts); HQ can replace any of them per page.
const SEO_MIN = 2;   // pages with fewer businesses stay out of Google and the sitemap (thin pages pull the whole site down)
const lw = s => String(s).split(' ').map(w => (/[A-Z].*[A-Z]/.test(w) ? w : w.toLowerCase())).join(' ');   // "Makeup Artists" → "makeup artists", keeps "DJs"
const andJ = a => (a.length <= 1 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const tally = (list, key) => { const o = {}; list.forEach(b => { const k = key(b); if (k) o[k] = (o[k] || 0) + 1; }); return Object.entries(o).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); };
function listOf(D, cat, town) { let l = cat ? cat.list : town.list; if (cat && town) l = l.filter(b => b._town === town.slug); return l; }
function seoPath(cat, town) { return `/directory/${[cat && cat.slug, town && town.slug].filter(Boolean).join('/')}`; }
function seoAuto(D, cat, town) {
  const list = listOf(D, cat, town), n = list.length, ord = order(list);
  const L = cat ? lw(cat.name) : 'businesses', inTown = town ? `in ${town.name}` : 'in the UK';
  const ver = list.filter(b => b.verified).length, wa = list.filter(b => b.wa).length;
  const names = ord.slice(0, 5).map(b => b.name);
  const tName = s => (D.towns.get(s) || {}).name || s, cName = s => (D.cats.get(s) || {}).name || s;
  const faq = [];
  let title, intro;
  if (cat && town) {
    title = `Nigerian ${cat.name} in ${town.name} (${n}) | Auntie Tobi`;
    intro = `${n} Nigerian ${L} in ${town.name}${names.length ? `, including ${andJ(names.slice(0, 3))}` : ''}. Message them on WhatsApp, call or email straight from their page — it’s free, and you deal with the business directly.`;
    faq.push([`Where can I find Nigerian ${L} in ${town.name}?`, `Auntie Tobi lists ${n} in ${town.name}: ${andJ(names)}${n > names.length ? ` and ${n - names.length} more` : ''}. Open any of them to see photos and contact details.`]);
    const others = tally(town.list.filter(b => b._cat.slug !== cat.slug), b => b._cat.slug);
    if (others.length) faq.push([`What other Nigerian businesses are in ${town.name}?`, `There are ${town.list.length - n} more Nigerian businesses in ${town.name}, including ${andJ(others.slice(0, 4).map(([k, c]) => `${lw(cName(k))} (${c})`))}.`]);
    const elsewhere = tally(cat.list.filter(b => b._town && b._town !== town.slug), b => b._town);
    if (elsewhere.length) faq.push([`Are there Nigerian ${L} in other towns?`, `Yes — ${cat.list.length} across the UK, including ${andJ(elsewhere.slice(0, 4).map(([k, c]) => `${tName(k)} (${c})`))}.`]);
  } else if (cat) {
    const towns = tally(list, b => b._town);
    title = `Nigerian ${cat.name} in the UK (${n}) | Auntie Tobi`;
    intro = `Auntie Tobi lists ${n} Nigerian ${L} across the UK${towns.length ? `, with the most in ${andJ(towns.slice(0, 3).map(([k]) => tName(k)))}` : ''}. Pick your town to find one near you, then contact them directly on WhatsApp, phone or email.`;
    if (towns.length) faq.push([`Where can I find Nigerian ${L} near me?`, `Auntie Tobi has Nigerian ${L} in ${andJ(towns.slice(0, 6).map(([k, c]) => `${tName(k)} (${c})`).concat(towns.length > 6 ? [`${towns.length - 6} more towns`] : []))}. Choose your town to see who’s closest.`]);
    if (names.length) faq.push([`Which Nigerian ${L} are listed?`, `They include ${andJ(names)}${n > names.length ? `, plus ${n - names.length} more` : ''}.`]);
  } else {
    const cats = tally(list, b => b._cat.slug);
    title = `Nigerian Businesses in ${town.name} (${n}) | Auntie Tobi`;
    intro = `${n} Nigerian businesses in ${town.name}${cats.length ? ` — ${andJ(cats.slice(0, 4).map(([k, c]) => `${lw(cName(k))} (${c})`).concat(cats.length > 4 ? ['more'] : []))}` : ''}. Contact any of them directly from their page on WhatsApp, phone or email.`;
    if (cats.length) faq.push([`What Nigerian businesses are in ${town.name}?`, `Auntie Tobi lists ${n}: ${andJ(cats.slice(0, 8).map(([k, c]) => `${lw(cName(k))} (${c})`).concat(cats.length > 8 ? [`${cats.length - 8} more kinds`] : []))}.`]);
  }
  if (wa) faq.push([`Can I message them on WhatsApp?`, wa === n ? (n === 1 ? 'Yes — you can message them on WhatsApp straight from their page.' : `Yes — all ${n} can be messaged on WhatsApp straight from their page.`) : `${wa} of the ${n} can be messaged on WhatsApp straight from their page. ${n - wa === 1 ? 'The other one' : 'The others'} can be called or emailed.`]);
  faq.push([`Are these businesses checked by Auntie Tobi?`, ver ? `${ver} of the ${n} ${ver === 1 ? 'is' : 'are'} ✓ Verified — Auntie Tobi has checked ${ver === 1 ? 'its' : 'their'} details. As with any business, ask questions and agree prices before you book.` : `Businesses marked ✓ Verified have been checked by Auntie Tobi. As with any business, ask questions and agree prices before you book.`]);
  faq.push([`How do I add my business to Auntie Tobi?`, `It’s free — fill in the form at auntietobi.co.uk/add-business and your business can appear here.`]);
  return { title, intro, faq: faq.map(([q, a]) => ({ q, a })), n };
}
function seoFor(D, cat, town) {
  const a = seoAuto(D, cat, town), o = (web().seo || {})[seoPath(cat, town)] || {};
  return { title: o.title || a.title, intro: o.intro || a.intro, faq: o.faq && o.faq.length ? o.faq : a.faq, n: a.n };
}
// 🔗 links between category, town and business pages
function linkRow(title, items) { return items.length ? `<div class="xl"><h3>${esc(title)}</h3><div class="chips">${items.map(([h, t, n]) => `<a href="${h}">${esc(t)}${n ? ` · ${n}` : ''}</a>`).join('')}</div></div>` : ''; }
function crossLinks(D, cat, town) {
  const out = [], cName = s => (D.cats.get(s) || {}).name || s, tName = s => (D.towns.get(s) || {}).name || s;
  if (cat) out.push(linkRow(town ? `Nigerian ${lw(cat.name)} in other towns` : `Nigerian ${lw(cat.name)} by town`, tally(cat.list.filter(b => !town || b._town !== town.slug), b => b._town).slice(0, 24).map(([k, c]) => [`/directory/${cat.slug}/${k}`, tName(k), c])));
  if (town) out.push(linkRow(cat ? `Other Nigerian businesses in ${town.name}` : `Nigerian businesses in ${town.name} by category`, tally(town.list.filter(b => !cat || b._cat.slug !== cat.slug), b => b._cat.slug).slice(0, 24).map(([k, c]) => [`/directory/${k}/${town.slug}`, cName(k), c])));
  if (cat && town) out.push(linkRow('See more', [[`/directory/${cat.slug}`, `All Nigerian ${lw(cat.name)} in the UK`, cat.list.length], [`/directory/${town.slug}`, `All Nigerian businesses in ${town.name}`, town.list.length]]));
  if (!cat) out.push(linkRow('Other towns', [...D.towns.values()].filter(t => t.slug !== town.slug && t.list.length >= SEO_MIN).sort((a, b) => b.list.length - a.list.length).slice(0, 16).map(t => [`/directory/${t.slug}`, t.name, t.list.length])));
  return out.join('');
}
function seoBlock(D, cat, town, s) {
  return `<section class="seo-x">${s.faq.length ? `<h2 class="sec">Questions people ask</h2><div class="faq">${s.faq.map((f, i) => `<details${i ? '' : ' open'}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>` : ''}${crossLinks(D, cat, town)}</section>`;
}
function bizLinks(D, b) {
  const cat = b._cat, town = b._town ? D.towns.get(b._town) : null, rows = [];
  if (!b.featured) {
    const same = town ? cat.list.filter(x => x._town === town.slug && x.slug !== b.slug).length : 0;
    if (same) rows.push([`/directory/${cat.slug}/${town.slug}`, `More ${lw(cat.name)} in ${town.name}`, same]);
    rows.push([`/directory/${cat.slug}`, `All Nigerian ${lw(cat.name)} in the UK`, cat.list.length]);
  }
  if (town && town.list.length > 1) rows.push([`/directory/${town.slug}`, `Other Nigerian businesses in ${town.name}`, town.list.length - 1]);
  if (town && !b.featured) tally(town.list.filter(x => x._cat.slug !== cat.slug), x => x._cat.slug).slice(0, 4).forEach(([k, c]) => rows.push([`/directory/${k}/${town.slug}`, `${(D.cats.get(k) || {}).name || k} in ${town.name}`, c]));
  rows.push(['/directory/categories', 'Browse all categories', 0]);
  return `<section class="seo-x">${linkRow('Explore Nigerian businesses', rows)}</section>`;
}
// HQ → Directory page words: the page list and each page's automatic words
function seoJson(D, v) {
  const J = o => ({ statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, body: JSON.stringify(o) });
  if (v === 'list') {
    const pages = [];
    for (const c of [...D.cats.values()].sort((a, b) => b.list.length - a.list.length)) pages.push({ path: seoPath(c), kind: 'cat', label: c.name, n: c.list.length });
    for (const t of [...D.towns.values()].sort((a, b) => b.list.length - a.list.length)) pages.push({ path: seoPath(null, t), kind: 'town', label: t.name, n: t.list.length });
    for (const c of D.cats.values()) for (const [k, n] of tally(c.list, b => b._town)) pages.push({ path: seoPath(c, D.towns.get(k)), kind: 'cattown', label: `${c.name} in ${D.towns.get(k).name}`, n });
    pages.forEach(p => { p.google = p.n >= SEO_MIN; p.edited = !!(web().seo || {})[p.path]; });
    return J({ pages, min: SEO_MIN });
  }
  const segs = String(v).replace(/^\/?directory\//, '').split('/').filter(Boolean);
  const cat = D.cats.get(segs[0]), town = cat ? (segs[1] ? D.towns.get(segs[1]) : null) : D.towns.get(segs[0]);
  if (!cat && !town) return J({ error: 'not_found' });
  return J({ path: seoPath(cat, town), auto: seoAuto(D, cat, town) });
}
function listing(D, cat, town) {
  let list = cat ? cat.list : town.list;
  if (cat && town) list = list.filter(b => b._town === town.slug);
  const label = cat ? cat.name : 'businesses';
  const h1 = `Nigerian ${label}${town ? ` in ${town.name}` : ' in the UK'}`;
  const path = `/directory/${[cat && cat.slug, town && town.slug].filter(Boolean).join('/')}`;
  const n = list.length;
  const S = seoFor(D, cat, town);
  const desc = short(S.intro, 158);
  const jsonld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'ItemList', name: h1, numberOfItems: n, itemListElement: order(list).slice(0, 50).map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/biz/${b.slug}`, name: b.name })) },
    ...(S.faq.length ? [{ '@type': 'FAQPage', mainEntity: S.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
    { '@type': 'BreadcrumbList', itemListElement: [['Directory', '/directory'], ...(cat ? [[cat.name, `/directory/${cat.slug}`]] : []), ...(town ? [[town.name, path]] : [])].map(([nm, u], i) => ({ '@type': 'ListItem', position: i + 1, name: nm, item: SITE + u })) }] };
  return page({ title: S.title, desc, canonical: SITE + path, jsonld, noindex: n < SEO_MIN,
    main: `<div class="wrap"><div class="crumb" style="margin-top:22px"><a href="/directory">Home</a> &gt; <a href="/directory/categories">Categories</a>${cat && town ? ` &gt; <a href="/directory/${cat.slug}">${esc(cat.name)}</a>` : ''} &gt; ${esc(cat && town ? town.name : cat ? cat.name : town.name)}</div>
<h1 class="pg">${esc(h1)}</h1><p class="sub seo-in">${esc(S.intro)}</p>${blocks(D, 'list', {}, 'top')}${withFilters(D, cat, town, `${listAds(D, 'top')}<div class="bar" style="margin-top:8px"><span>${n} Listings</span></div>${gridL(D, order(list).map(card))}${listAds(D, 'bottom')}${seoBlock(D, cat, town, S)}`)}${blocks(D, 'list', {}, 'bottom')}</div>` });
}

function bizPage(D, b, blogs) {
  const cat = b._cat, town = b._town ? D.towns.get(b._town) : null;
  const url = `${SITE}/biz/${b.slug}`, app = `/?biz=${encodeURIComponent(b.slug)}`;
  const igUrl = b.ig ? `https://www.instagram.com/${b.ig}/` : '', site = webUrl(b.website);
  const waUrl = b.wa ? `https://wa.me/${b.wa}?text=${encodeURIComponent(`Hi ${b.name}, I found you on Auntie Tobi 💚`)}` : '';
  const qa = (cls, ic, t, s, href, ext) => `<a class="qa ${cls}" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}><span class="bub">${ico(ic)}</span><div><b>${t}</b><span>${esc(s)}</span></div></a>`;
  const acts = [];
  if (waUrl) acts.push(qa('wa', 'wa', 'WhatsApp', 'Message them now', waUrl, 1));
  if (b.book) acts.push(qa('nv', 'cal', 'Book an appointment', 'Pick a date', b.book, 1));
  if (b.phone) acts.push(qa('gr', 'phone', 'Call Now', b.phone, 'tel:' + String(b.phone).replace(/[^\d+]/g, '')));
  if (b.email) acts.push(qa('or', 'mail', 'Send Email', b.email, 'mailto:' + b.email));
  if (site) acts.push(qa('gr', 'globe', 'Visit Website', site.replace(/^https?:\/\/(www\.)?/, ''), site, 1));
  { const sp = mapSpot(b); if (sp && sp.exact) acts.push(qa('bl', 'pin', 'Get Directions', 'Open in Maps', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(sp.q), 1)); }   // only with a real address (31 Dec 2026)
  acts.push(qa('nv', 'phone', 'Open in the Auntie Tobi app', 'Save it, share it, ask Auntie Tobi', app));
  const soc = [igUrl && `<a href="${esc(igUrl)}" target="_blank" rel="noopener" aria-label="Instagram">${ico('ig')}</a>`, b.fb && `<a class="fb" href="${esc(b.fb)}" target="_blank" rel="noopener nofollow" aria-label="Facebook">f</a>`, b.tt && `<a class="tt" href="${esc(b.tt)}" target="_blank" rel="noopener nofollow" aria-label="TikTok">♪</a>`].filter(Boolean);
  const trust = b.verified ? `<div class="trust"><b>✓ Verified Business</b> — checked by Auntie Tobi${b.vchk ? `<ul>${Object.keys(VCHK).filter(k => b.vchk[k]).map(k => `<li>${VCHK[k]}</li>`).join('')}</ul>` : ''}${b.vAt ? `<div style="font-size:12.5px;margin-top:4px;opacity:.8">${checkedWhen(b.vAt, 'long')}</div>` : ''}</div>` : '';
  const more = b.featured ? [] : order((town ? cat.list.filter(x => x._town === b._town) : []).concat(cat.list).filter((x, i, a) => x.slug !== b.slug && a.findIndex(y => y.slug === x.slug) === i)).slice(0, 4);
  const desc = short(b.short || b.desc || `${b.name} — Nigerian ${cat.name.toLowerCase()} in ${where(b)}.`, 160);
  const jsonld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: b.name, url, description: b.long || b.desc || desc, ...(b.img ? { image: abs(b.img) } : {}),
    address: { '@type': 'PostalAddress', ...((m => (m && m.exact && b.addr ? { streetAddress: String(b.addr) } : {}))(mapSpot(b))), ...(b._town ? { addressLocality: titleCase(String(b.loc).toLowerCase()) } : {}), addressCountry: 'GB' }, ...(b.phone ? { telephone: b.phone } : {}),
    sameAs: [igUrl, b.fb, b.tt, site].filter(Boolean), ...(b.lat ? { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng } } : {}) };
  return page({ title: `${b.name} - Auntie Tobi`, desc, canonical: url, image: b.img, jsonld, app, cls: 'bp',
    main: `<div class="wrap"><div class="panel">${b.featured ? `<span class="fpill">${ico('star')} Featured</span>` : ''}
<div class="ptop"><div class="crumb"><a href="/directory">Home</a> &gt; <a href="/directory/${cat.slug}">${esc(cat.name)}</a> &gt; ${esc(b.name)}</div>${b.claimable ? `<a class="claimb cl-un" href="/add-business?claim=${encodeURIComponent(b.slug)}">${ico('key')} Claim this business</a>` : `<span class="claimb cl-ok" title="The owner manages this listing">✓ Business Claimed</span>`}</div>
<div class="bcols"><div><div class="hero-img">${b.img ? `<img src="${esc(b.img)}" alt="${esc(b.name)}">` : (CAT_EMOJI[cat.group] || '🏪')}</div>${b.gallery && b.gallery.length ? `<div class="thumbs">${b.gallery.map(u => `<img src="${esc(u)}" alt="${esc(b.name)}" loading="lazy">`).join('')}</div>` : ''}
<div class="box">${b.img ? `<img class="plogo" src="${esc(b.img)}" alt="" loading="lazy">` : ''}<h1>${esc(b.name)}</h1><div class="meta2">${esc(cat.name)} · ${esc(where(b))}${b.verified ? ' · ✓ Verified' : ''}</div>${waUrl || b.phone || b.book ? `<div class="mact">${waUrl ? `<a class="w" href="${esc(waUrl)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}${b.phone ? `<a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">📞 Call</a>` : ''}${b.book ? `<a href="${esc(b.book)}" target="_blank" rel="noopener">📅 Book</a>` : ''}</div>` : ''}${b.desc || b.long ? `<div class="desc">${md(b.featured && b.long ? b.long : b.desc)}</div>` : ''}${trust}</div></div>
<div class="side"><div class="box"><h2>Contact Information</h2><div class="ci"><span class="bub">${ico('pin')}</span><div><small>Address</small><b>${esc(place(b))}</b></div></div>${soc.length ? `<div class="ci"><span class="bub p">${ico('share')}</span><div><small>Follow us</small><div class="soc">${soc.join('')}</div></div></div>` : ''}</div>
${blogBox(blogs)}${mapBox(b)}<div class="box qabox"><h2>Quick Actions</h2>${acts.join('')}</div>${(web().adPlaces || {}).biz && web().adPlaces.biz.pos === 'side' ? adsHtml(D, 'biz') : ''}</div></div></div>
${(web().adPlaces || {}).biz && web().adPlaces.biz.pos === 'bottom' ? adsHtml(D, 'biz') : ''}
${blocks(D, 'biz', { more: { list: more, title: `More ${esc(cat.name.toLowerCase())}${town ? ` in ${esc(town.name)}` : ''}`, href: `/directory/${cat.slug}${town ? '/' + town.slug : ''}`, all: `See all ${esc(cat.name.toLowerCase())} →` } })}${bizLinks(D, b)}</div>` });
}

function notFound(D, what) {
  return respond(404, page({ title: 'Not found — Auntie Tobi directory', desc: '', noindex: true,
    main: `${heroBox(D, '', '')}<div class="wrap"><div class="empty"><h2 style="color:var(--ink);margin:0 0 8px">${esc(what || 'We couldn’t find that page')}</h2><p style="margin:0">It may have moved or been taken down — try a search above.</p></div>${addCta}</div>` }));
}

// ── 🔎 as-you-type suggestions: businesses first (name matches first), then categories / towns ──
function suggest(D, v) {
  const words = v.toLowerCase().split(/\s+/).filter(Boolean), out = [];
  if (words.length && v.length >= 2) {
    const hay = b => `${b.name} ${b._cat.name} ${b.loc} ${b.short || ''} ${(b.tags || []).join(' ')}`.toLowerCase();
    const hits = D.items.filter(b => words.every(w => hay(b).includes(w)));
    const score = b => (b.name.toLowerCase().startsWith(v.toLowerCase()) ? 0 : b.name.toLowerCase().includes(words[0]) ? 1 : 2) - (b.featured ? 0.5 : 0);
    hits.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name)).slice(0, 7)
      .forEach(b => out.push({ name: b.name, sub: `${b._cat.name} · ${where(b)}`, href: `/biz/${b.slug}`, img: b.img || '', em: CAT_EMOJI[b._cat.group] || '🏪', feat: !!b.featured }));
    const c = [...D.cats.values()].find(x => x.name.toLowerCase().includes(v.toLowerCase()));
    if (c) out.push({ name: `All ${c.name}`, sub: `${c.list.length} businesses`, href: `/directory/${c.slug}`, em: '📂' });
    const t = [...D.towns.values()].find(x => x.name.toLowerCase().startsWith(v.toLowerCase()));
    if (t) out.push({ name: `Businesses in ${t.name}`, sub: `${t.list.length} businesses`, href: `/directory/${t.slug}`, em: '📍' });
  }
  return { statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' }, body: JSON.stringify({ items: out }) };
}

// ── sitemap ──
async function sitemap(D) {
  const day = iso => String(iso || '').slice(0, 10);
  const urls = [[`${SITE}/directory`, '', 'daily', '0.9'], [`${SITE}/directory/featured`, '', 'daily', '0.7'], [`${SITE}/directory/all`, '', 'daily', '0.6'], [`${SITE}/directory/categories`, '', 'weekly', '0.7']];
  for (const c of D.cats.values()) {
    if (c.list.length >= SEO_MIN) urls.push([`${SITE}/directory/${c.slug}`, '', 'weekly', '0.8']);
    const ts = {}; c.list.forEach(b => { if (b._town) ts[b._town] = (ts[b._town] || 0) + 1; });
    for (const t of Object.keys(ts)) if (ts[t] >= SEO_MIN) urls.push([`${SITE}/directory/${c.slug}/${t}`, '', 'weekly', '0.6']);
  }
  for (const t of D.towns.values()) if (t.list.length >= SEO_MIN) urls.push([`${SITE}/directory/${t.slug}`, '', 'weekly', '0.7']);
  for (const b of D.items) urls.push([`${SITE}/biz/${b.slug}`, day(b.updatedAt), 'weekly', b.featured ? '0.8' : '0.7']);
  urls.push([`${SITE}/articles`, '', 'daily', '0.8'], [`${SITE}/articles/moving-to`, '', 'weekly', '0.7']);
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
  if (/^(add|add-listing|submit|list|register|sign-?up|pricing|claim|auth|dashboard|account)/i.test(segs[0])) return moved(`${SITE}/add-business`);
  if (/^page$/i.test(segs[0]) && /faq/i.test(segs[1] || '')) return moved(`${SITE}/faq`);
  if (/^categor(y|ies)$/i.test(segs[0]) && !segs[1]) return moved(`${SITE}/directory/categories`);
  const words = segs[segs.length - 1].replace(/[-_]+/g, ' ').replace(/[^\w\s]/g, '').trim();
  return moved(`${SITE}/directory${words && !/^(listings?|business(es)?|categor(y|ies)|cities|city|locations?|search|directory|explore)$/i.test(words) ? '?q=' + encodeURIComponent(words) : ''}`);
}

exports.handler = core.handler(async (ctx) => {
  if (ctx.event.httpMethod !== 'GET' && ctx.event.httpMethod !== 'HEAD') throw new core.HttpError(405, 'method_not_allowed');
  const q = Object.assign({}, ctx.event.queryStringParameters || {});
  // the address itself (rewrites don't always pass ?biz= / ?p= on), so read it from the path too
  const path = String(ctx.event.path || ''), host = String(ctx.event.host || (ctx.event.headers || {}).host || '').toLowerCase();
  let m;
  if (/^directory\.auntietobi\.co\.uk/.test(host) && q.old == null) q.old = path.replace(/^\/+/, '');
  else if (!q.biz && (m = path.match(/^\/biz\/([^/?#]+)/))) q.biz = decodeURIComponent(m[1]);
  else if (q.p == null && (m = path.match(/^\/directory\/(.+)$/))) q.p = decodeURIComponent(m[1]).replace(/\/+$/, '');
  else if (path === '/directory-sitemap.xml') q.map = '1';
else if (path === '/site-chrome.js') q.chrome = '1';
  else if (path === '/' || path === '/home' || path === '/home/') q.site = path === '/' ? 'root' : 'home';
  else if (!q.oimg && (m = path.match(/^\/oldblog-img\/([^/]+)/))) q.oimg = decodeURIComponent(m[1]);
  if (q.oimg) {
    const im = await require('../oldblog').img(String(q.oimg));
    if (!im) return { statusCode: 404, headers: { 'Content-Type': 'text/plain' }, body: 'Not found' };
    return { statusCode: 200, headers: { 'Content-Type': im.type, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff' }, body: im.b64, isBase64Encoded: true };
  }
  let D = await data();
  DES = require('../sitecfg').design(D.web.design); CUR = D.web;
  // 👁️ HQ → 🌐 Website live preview: unsaved settings ride along in ?pv= and change only this one view
  let pv = null;
  if (q.pv && !q.suggest && !q.map && q.old == null) {
    try { const raw = JSON.parse(Buffer.from(String(q.pv).slice(0, 16000), 'base64url').toString('utf8')); pv = require('../sitecfg').norm(raw && raw._home ? Object.assign({}, D.web, { home: raw._home }) : raw); } catch (_) { pv = null; }   // _home: HQ → Edit a page → Home page sends only the home page
    if (pv) { D = Object.assign({}, D, { web: pv }); DES = pv.design; CUR = pv; }
  }
  EXTRA = !q.map && q.suggest == null && q.old == null ? await blockData(CUR) : {};
  const res = await route(D, q, ctx.event);
  if (pv && res && res.statusCode === 200 && /text\/html/.test(String(res.headers['Content-Type']))) {
    res.headers['Content-Security-Policy'] = CSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'");
    res.headers['Cache-Control'] = 'no-store'; delete res.headers['Netlify-CDN-Cache-Control']; res.headers['X-Robots-Tag'] = 'noindex, nofollow';
    res.body = res.body.replace(APP_PROMPT, '').replace('</body>', `${PV_JS}</body>`);
  }
  DES = require('../sitecfg').design(memo.web.design); CUR = memo.web; EXTRA = {};
  return res;
}, { allowGet: true });

// in the preview, links to other directory pages keep the preview settings, and the page tells HQ where it is
const PV_JS = `<script>(function(){var pv=new URLSearchParams(location.search).get('pv');if(!pv)return;[].forEach.call(document.querySelectorAll('a[href^="/directory"],a[href^="/biz/"]'),function(a){var u=new URL(a.getAttribute('href'),location.origin);u.searchParams.set('pv',pv);a.setAttribute('href',u.pathname+u.search+u.hash)});[].forEach.call(document.querySelectorAll('form[action="/directory"]'),function(f){var i=document.createElement('input');i.type='hidden';i.name='pv';i.value=pv;f.appendChild(i)});try{parent.postMessage({wbPreview:location.pathname},location.origin)}catch(e){}})();</script>`;

async function route(D, q, ev) {
  if (q.chrome) return chromeJs();
  if (q.site) return siteHome(D, q, ev);
  // 📊 live numbers for the About us page
  if (q.stats) return { statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, max-age=600' }, body: JSON.stringify({ businesses: D.items.length, towns: D.towns.size, categories: D.cats.size }) };
  if (q.map) return sitemap(D);
  if (q.seo != null) return seoJson(D, String(q.seo).slice(0, 120));
  if (q.suggest != null) return suggest(D, String(q.suggest).trim().slice(0, 60));
  if (q.old != null) return oldAddress(D, q.old);
  if (q.biz) {
    const s = String(q.biz).split('/')[0];
    const b = D.items.find(x => x.slug === s) || D.items.find(x => x.slug.toLowerCase() === s.toLowerCase());
    if (!b) return notFound(D, 'This business isn’t listed any more');
    if (b.slug !== s) return moved(`/biz/${b.slug}`);
    const feed = EXTRA.feed || await require('../apppub').publicFeed().catch(() => ({}));
    const blogs = (feed.articles || []).filter(a => a.seo && a.seo.biz === b.slug).sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt))).slice(0, 3);
    return respond(200, bizPage(D, b, blogs));
  }
  const segs = String(q.p || '').split('/').map(x => x.trim().toLowerCase()).filter(Boolean).slice(0, 2);
  const nn = Math.min(2000, Math.max(PER, parseInt(q.n, 10) || PER));
  if (!segs.length) { const loc = D.towns.has(String(q.loc || '')) ? String(q.loc) : ''; const feed = await require('../apppub').publicFeed().catch(() => ({})); return respond(200, home(D, String(q.q || '').trim().slice(0, 80), loc, nn, feed)); }
  if ((segs[0] === 'featured' || segs[0] === 'all') && !segs[1]) return respond(200, fullList(D, segs[0], nn, parseInt(q.s, 10) || Math.floor(Math.random() * 1e9) + 1), q.s ? {} : { 'Netlify-CDN-Cache-Control': 'no-store' });   // a fresh mix for every visit
  if (segs[0] === 'categories' && !segs[1]) return respond(200, categories(D));
  const cat = D.cats.get(segs[0]), town = cat ? (segs[1] ? D.towns.get(segs[1]) : null) : D.towns.get(segs[0]);
  if (!cat && !town) return notFound(D);
  if (segs[1] && (!cat || !town)) return notFound(D);
  return respond(200, listing(D, cat, town));
}

exports.adsFor = adsFor;
exports.chromeParts = chromeParts;
exports._t = { data, home, homePage, listing, bizPage, sitemap, oldAddress, seoAuto, seoJson, forget: () => { memo = null; } };
