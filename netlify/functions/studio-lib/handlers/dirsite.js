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
  const web = await require('../sitecfg').get().catch(() => null);
  memo = { at: Date.now(), items, cats, towns, tree, web: web || { heading: '', sub: '', ads: [], rotate: true, pins: [] } };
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
.adv[hidden]{display:none!important}.adv{display:block;position:relative;border-radius:16px;overflow:hidden;border:.67px solid var(--line);box-shadow:0 10px 15px -3px rgba(0,0,0,.08);text-decoration:none;background:#fff}.adv img{width:100%;height:auto}.advl{position:absolute;top:10px;left:10px;background:rgba(2,8,23,.65);color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;letter-spacing:.3px}.advn{display:block;padding:10px 14px;font-weight:600;font-size:14px;color:var(--g)}
.side2 .wc:before{content:attr(data-n);font-size:12.5px;background:#F1F5F9;color:var(--muted);padding:1px 8px;border-radius:999px}.shead{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:14px}.shead h2{margin:0;font-size:24px;color:#111827}.shead a{font-weight:600;font-size:14.5px;text-decoration:none}
.agrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}.acard{display:flex;flex-direction:column;background:#fff;border:.67px solid var(--line);border-radius:12px;overflow:hidden;text-decoration:none;color:var(--ink);box-shadow:0 10px 15px -3px rgba(0,0,0,.08),0 4px 6px -4px rgba(0,0,0,.08)}.acard:hover h3{color:var(--g)}
.aph{aspect-ratio:16/9;background:#ECFDF5;display:flex;align-items:center;justify-content:center;font-size:44px;overflow:hidden}.aph img{width:100%;height:100%;object-fit:cover}.atx{padding:14px 16px 16px}.achip{display:inline-block;background:#ECFDF5;color:var(--gd);font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px}.atx h3{margin:8px 0 6px;font-size:17px;line-height:1.35;color:var(--slate)}.atx p{margin:0 0 8px;font-size:14px;color:var(--muted)}.atx small{color:var(--muted);font-size:12.5px}
.hA{margin-top:0!important;position:relative;overflow:hidden;background:linear-gradient(135deg,#059669,#047857);color:#fff;padding:54px 0 64px}.hA>.wrap{position:relative;z-index:2}
.hvid{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.2s;z-index:0}.hvid.on{opacity:1}.hA:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,.3) 45%,rgba(0,0,0,0) 75%);z-index:1}
.hvcap{position:absolute;right:16px;bottom:12px;z-index:2;font-size:12.5px;color:#fff;background:rgba(2,8,23,.35);padding:4px 10px;border-radius:999px}.hvcap:empty{display:none}.hA .wrap{display:flex;align-items:center;gap:30px}.hAt{flex:1;min-width:0}.hA h1{text-shadow:0 2px 14px rgba(0,0,0,.35);font-size:40px;margin:0 0 8px;max-width:640px;line-height:1.15;letter-spacing:-.5px}.hA p{margin:0 0 22px;color:#D1FAE5;font-size:17px}
.hAm{flex:none;width:250px;height:250px;border-radius:50%;border:6px solid rgba(255,255,255,.35);background:#fff url(/tobi-face-512.png) center 20%/115% no-repeat}
.hA .sbox{max-width:720px;margin:0;background:#fff;color:var(--muted);padding:8px 8px 8px 18px}.hA .sbox select{flex:0 0 150px;border:0;border-left:1px solid var(--line);padding:10px 0 10px 12px;font-size:15px;color:var(--slate);background:transparent;font:inherit;cursor:pointer;outline:0;min-width:0}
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
.vstrip{display:flex;gap:10px;align-items:center;background:linear-gradient(90deg,#ECFDF5,#F0FDF4);border:1px solid #A7F3D0;border-radius:10px;padding:8px 10px;margin-top:4px;color:var(--g)}.vstrip b{display:block;font-size:13px;color:#065F46;line-height:1.3}.vstrip small{display:block;font-size:11.5px;color:#047857;line-height:1.4}.vstrip svg{width:22px;height:22px;flex:none}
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
@media(max-width:1100px){.grid.g3,.agrid{grid-template-columns:repeat(2,minmax(0,1fr))}.grid{grid-template-columns:repeat(3,minmax(0,1fr))}.wg{grid-template-columns:repeat(4,minmax(0,1fr))}}
/* bolder, easier-to-read text */
body{font-weight:500}:root{--muted:#475569;--slate:#1E293B}p,.ds,.r,.desc,.sub,.crumb,.atx p,.spt p,.fcta p,.fg p,.wc,.ci2 small,.stats{font-weight:500}
h1,h2,h3,.shead h2,.wh h2{font-weight:800}.card h3,.atx h3,.spt h3,.fcta h3{font-weight:800}.ft a,.spb a,.gbtn,.nav>a,.dd summary,.tw a,.chips a{font-weight:700}.hA p{font-weight:600}.desc{color:#111827;font-size:16px;font-weight:500;line-height:1.65}.meta2{font-weight:600;color:#334155}.ci b{font-weight:700}.qa b{font-weight:800}.qa span{font-weight:600}.trust{font-weight:600}.card .ds{color:#334155}
@media(max-width:1100px){.nav{display:none}.mnav{display:block}.hdr .wrap{justify-content:space-between}}
@media(max-width:820px){.mact{display:flex}.side .qabox{order:-1;margin-top:0}.side .box:not(.qabox){margin-top:18px}.fctas{grid-template-columns:1fr;gap:12px}.fg{grid-template-columns:1fr 1fr}.fg>div:first-child{grid-column:1/-1}.sps{grid-template-columns:1fr}.spi{min-height:230px}.spt{padding:18px}.spt h3{font-size:23px}.spt p{font-size:14.5px}.spw .ar{top:115px}.spw .ar.l{left:8px}.spw .ar.r{right:8px}.spth{flex:0 0 150px}.hAm{display:none}.hA h1{font-size:30px}.hA .sbox{flex-wrap:wrap;padding:12px}.hA .sbox input{flex:1 1 calc(100% - 40px)}.hA .sbox select{flex:1 1 auto;border-left:0;border-top:1px solid var(--line)}.hA .sbox .gbtn{flex:0 0 auto}.fstrip{grid-auto-columns:82%}.lay{grid-template-columns:minmax(0,1fr)}.side2,.mainc{grid-column:1;grid-row:auto}.side2{margin-top:6px}
.adv{max-width:520px;margin:0 auto}
.grid.g3{grid-template-columns:repeat(2,minmax(0,1fr))}.agrid{grid-template-columns:1fr 1fr}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.bcols{grid-template-columns:1fr}.nav{display:none}.hdr .wrap{justify-content:space-between;height:72px}.hero h1{font-size:30px}.hero p{font-size:16px}.hero .in{padding:48px 16px 80px}}
@media(max-width:560px){.grid.g3{grid-template-columns:1fr}.agrid{grid-template-columns:1fr}.shead h2{font-size:20px}.widget{padding:16px}.wrap{padding:0 16px}.grid{grid-template-columns:1fr}.hbtn.o{display:none}}`;

// 📱 phones: once per visit, invite people to use the Auntie Tobi app (not shown inside the installed app)
const APP_PROMPT = `<div id="appp" class="appp" hidden role="dialog" aria-label="Use the Auntie Tobi app"><div class="appc"><img src="/tobi-face-128.png" alt=""><div class="appt"><b>Get the Auntie Tobi app 💚</b><span>Businesses, events, news and answers to your UK questions — all in one free app.</span></div>
<div class="appb"><a class="gbtn" href="/install">Use the app</a><button type="button" id="apppx">Not now</button></div></div></div>
<script>(function(){try{if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;if(!matchMedia('(max-width: 820px)').matches&&!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent))return;var k='tobiAppPrompt';try{if(sessionStorage.getItem(k))return;sessionStorage.setItem(k,'1')}catch(e){}
var d=document.getElementById('appp');setTimeout(function(){d.hidden=false;requestAnimationFrame(function(){d.classList.add('on')})},1200);document.getElementById('apppx').onclick=function(){d.classList.remove('on');setTimeout(function(){d.hidden=true},250)};d.onclick=function(e){if(e.target===d)document.getElementById('apppx').click()}}catch(e){}})();</script>`;
// 🦶 footer (design A): three action cards over a navy footer, link columns, social icons
const WA_CHANNEL = 'https://whatsapp.com/channel/0029VbE21JgE50Un7MSnm50e';
const WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .3-3.4-.7-2.9-1.2-4.7-4.1-4.8-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l2 .9c.3.1.5.2.6.3.1.2.1.7-.1 1.2z"/></svg>';
const IG_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/></svg>';
const MAIL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>';
const fcol = (t, l) => `<div class="fcol"><h4>${t}</h4>${l.map(([h, x]) => `<a href="${h}">${x}</a>`).join('')}</div>`;
const FOOTER = `<div class="wrap fctas"><div class="fcta"><div class="fic" style="background:#DCFCE7;color:#16A34A">${WA_SVG}</div><h3>Join our WhatsApp Channel</h3><p>UK news, events and opportunities for Nigerians — straight to your WhatsApp.</p><a style="background:#25D366" href="${WA_CHANNEL}" target="_blank" rel="noopener">Join the channel</a></div>
<div class="fcta"><div class="fic" style="background:#FEF3C7">📰</div><h3>Auntie Tobi’s Sunday Update</h3><p>One friendly email every Sunday: the week’s UK updates, events and a business to support.</p><a style="background:#059669" href="/sunday-update">Subscribe free</a></div>
<div class="fcta"><div class="fic" style="background:#FCE7F3">🎉</div><h3>Create a celebration card</h3><p>Birthdays, weddings, naming ceremonies — make a beautiful card and share the link.</p><a style="background:#DB2777" href="/cards">Make a card</a></div></div>
<footer class="fnav"><div class="wrap"><div class="fg"><div><a class="fbrand" href="/directory"><img src="/tobi-face-128.png" alt="">Auntie Tobi</a><p>Helping Nigerians in the UK live, work and thrive.</p>
<div class="fsoc"><a href="https://www.instagram.com/auntietobi_uk/" target="_blank" rel="noopener" aria-label="Instagram">${IG_SVG}</a><a href="${WA_CHANNEL}" target="_blank" rel="noopener" aria-label="WhatsApp Channel">${WA_SVG}</a><a href="mailto:info@auntietobi.co.uk" aria-label="Email">${MAIL_SVG}</a></div></div>
${fcol('Directory', [['/directory', 'Home'], ['/directory/categories', 'Categories'], ['/directory/all', 'All businesses'], ['/add-business', 'Add your Business'], ['/business-club', 'Business Club']])}
${fcol('Explore', [['/marketplace', 'Marketplace'], ['/articles?c=News', 'News'], ['/articles', 'Articles'], ['/events', 'Events']])}
${fcol('Others', [['/cards', 'Celebration cards'], ['/driving-theory-test', 'Driving theory test'], ['/life-in-uk-test', 'Life in the UK test'], ['/', 'Auntie Tobi app']])}</div>
<div class="fcopy">© ${new Date().getFullYear()} Auntie Tobi · Nigerian businesses across the UK</div></div></footer>`;
// 🧭 menu
const MENU = [['/directory', 'Home'], ['/about-auntie-tobi', 'About us'], ['/directory/all', 'Businesses'], ['/marketplace', 'Marketplace'], ['/articles?c=News', 'News'], ['/articles', 'Articles'], ['/events', 'Events']].map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
const OTHERS = [['/directory/categories', '🗂️ Categories'], ['/cards', '🎉 Cards'], ['/driving-theory-test', '🚗 Driving theory test'], ['/life-in-uk-test', '🇬🇧 Life in the UK test']].map(([h, t]) => `<a href="${h}">${t}</a>`).join('');
// 🎥 a London video behind the banner — a different one each time the page opens (free Pexels videos)
const LONDON = [['35286691/14949191_960_540_60fps', 'Big Ben, Westminster'], ['5372949/5372949-sd_960_540_30fps', 'Houses of Parliament'], ['34313773/14536614_960_540_24fps', 'The Shard at sunset'], ['3555556/3555556-sd_960_540_30fps', 'Central London'], ['37315539/15805515_960_540_50fps', 'Westminster Bridge'], ['17631897/17631897-sd_960_540_30fps', 'London Eye'], ['18212760/18212760-sd_960_540_25fps', 'Black cab on Westminster Bridge'], ['2235745/2235745-sd_960_540_30fps', 'London at night'], ['7197886/7197886-sd_960_540_30fps', 'London Bridge']];
const HERO_VIDEO = `<video class="hvid" id="hvid" muted loop playsinline autoplay preload="auto" aria-hidden="true"></video><span class="hvcap" id="hvcap"></span>
<script>(function(){try{var L=${JSON.stringify(LONDON)},v=document.getElementById('hvid');if(matchMedia('(prefers-reduced-motion: reduce)').matches){v.remove();return}var x=L[Math.floor(Math.random()*L.length)];v.src='https://videos.pexels.com/video-files/'+x[0]+'.mp4';document.getElementById('hvcap').textContent='📍 '+x[1];v.oncanplay=function(){v.classList.add('on')};var p=v.play();if(p&&p.catch)p.catch(function(){})}catch(e){}})();</script>`;
const CSP = "default-src 'none'; connect-src 'self'; media-src https://videos.pexels.com; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
function page({ title, desc, canonical, image, jsonld, main, noindex, app, cls }) {
  const og = abs(image) || `${SITE}/icon-512.png`;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">${canonical ? `<meta property="og:url" content="${esc(canonical)}">` : ''}<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"><meta name="theme-color" content="${G}"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
${app ? `<script>try{if(!/[?&]web=1/.test(location.search)&&(matchMedia('(display-mode: standalone)').matches||navigator.standalone))location.replace(${JSON.stringify(app)})}catch(e){}</script>` : ''}
<style>${CSS}</style></head><body${cls ? ` class="${cls}"` : ''}>${APP_PROMPT}
<header class="hdr"><div class="wrap"><a class="logo" href="/directory" aria-label="Auntie Tobi directory"><img src="/tobi-face-128.png" alt="Auntie Tobi"></a>
<nav class="nav" aria-label="Main">${MENU}<details class="dd"><summary>Others <span class="chev">▾</span></summary><div class="ddm">${OTHERS}</div></details></nav>
<details class="mnav"><summary aria-label="Menu">☰</summary><div class="mnm">${MENU}<div class="mns">Others</div>${OTHERS}</div></details>
<div class="hacts"><a class="hbtn o" href="${esc(app || '/')}">📱 Open the app</a><a class="hbtn w" href="/add-business">${ico('plus')} Add your Business</a></div></div></header>
${main}
${FOOTER}
</body></html>`;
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
function card(b) {
  const em = CAT_EMOJI[b._cat.group] || '🏪', href = `/biz/${encodeURIComponent(b.slug)}`;
  const rows = [`<div class="r">${ico('pin')}<span>${esc(place(b))}</span></div>`];
  if (b.phone) rows.push(`<div class="r">${ico('phone')}<a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">${esc(b.phone)}</a></div>`);
  if (b.email) rows.push(`<div class="r">${ico('mail')}<a href="mailto:${esc(b.email)}">${esc(b.email)}</a></div>`);
  if (b.ig) rows.push(`<div class="r">${ico('ig')}<a href="https://www.instagram.com/${esc(b.ig)}/" target="_blank" rel="noopener">@${esc(b.ig)}</a></div>`);
  if (b.wa) rows.push(`<div class="r">${ico('wa')}<a class="wachip" href="https://wa.me/${esc(b.wa)}?text=${encodeURIComponent(`Hi ${b.name}, I found you on Auntie Tobi 💚`)}" target="_blank" rel="noopener">Contact via WhatsApp</a></div>`);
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
function heroBox(D, q, loc) {
  const towns = [...D.towns.values()].sort((a, b) => a.name.localeCompare(b.name));
  return `<section class="hA">${HERO_VIDEO}<div class="wrap"><div class="hAt"><h1>${esc((D.web && D.web.heading) || 'Find trusted Nigerian businesses near you')}</h1><p>${esc((D.web && D.web.sub) || 'Caterers, makeup artists, wig vendors and more — across the UK.')}</p>
<form action="/directory" method="get" role="search" autocomplete="off"><div class="sbox sug-wrap">${ico('search')}<input id="dq" name="q" value="${esc(q || '')}" placeholder="Search Nigerian Businesses in UK" aria-label="Search Nigerian Businesses in UK" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="dsug" aria-expanded="false">
<select name="loc" aria-label="Choose your location" onchange="this.form.submit()"><option value="">📍 All UK</option>${towns.map(t => `<option value="${t.slug}"${loc === t.slug ? ' selected' : ''}>${esc(t.name)} (${t.list.length})</option>`).join('')}</select><button class="gbtn" type="submit">Search</button><div id="dsug" class="sug" role="listbox" hidden></div></div></form>
<div class="stats"><div><b>${D.items.length}${D.items.length >= 100 ? '+' : ''}</b>businesses</div><div><b>${D.towns.size}</b>towns</div><div><b>${D.cats.size}</b>categories</div></div></div></div></section>${SUG_JS}`;
}

// ── pages ──
const PER = 24;
// 🧩 home widgets: Browse by Category + Browse by Location
const CAT_ICON = { aesthetics: '💉', 'ankara & traditional wears': '👗', 'fashion & accessories': '👜', 'fashion designers': '🧵', 'gele stylists': '👑', 'hair care': '🧴', 'hair stylists/braiders': '💇🏾‍♀️', jewelry: '💍', 'makeup artists': '💄', microblading: '✏️', 'perfumes & fragrances': '🌸', skincare: '🧼', 'spa & massage': '💆🏾‍♀️', 'wig vendors': '👱🏾‍♀️', alaga: '🎤', djs: '🎧', decorators: '🎈', 'event planners': '🎉', mcs: '🎙️', photography: '📸', videography: '🎥', 'cakes & desert': '🎂', caterers: '🍲', drinks: '🥤', 'foodstores & groceries': '🛒', 'nigerian snacks': '🥮', 'private chef': '👩🏾‍🍳', restaurants: '🍽️', 'small chops': '🍢', 'suya spot': '🍖', 'baby essentials': '🍼', 'gifts & hampers': '🎁', 'home & kitchen': '🏠', 'education consultancy': '🎓', 'printing services': '🖨️', 'shipping & logistics': '📦', tutors: '📚' };
// 📣 advert under the sidebar widgets (flyer → their page)
function advert(D) {
  const cfg = (D.web && D.web.ads && D.web.ads.length) ? D.web.ads : [{ slug: 'xander-afritrade-ltd', img: 'flyer', on: true }];
  const list = cfg.filter(a => a.on !== false).map(a => { const b = D.items.find(x => x.slug === a.slug); if (!b) return null; const img = a.img === 'photo' ? (b.img || b.carImg) : (b.carImg || b.img); return img ? { b, img } : null; }).filter(Boolean);
  if (!list.length) return '';
  const one = (x, i) => `<a class="adv" data-ad="${i}" href="/biz/${encodeURIComponent(x.b.slug)}"${i ? ' hidden' : ''}><span class="advl">Advert</span><img src="${esc(x.img)}" alt="${esc(x.b.name)}" loading="lazy"><span class="advn">${esc(x.b.name)} →</span></a>`;
  // 🔁 a different advert on each visit (picked in the browser, so it changes even when the page is cached)
  const rot = D.web && D.web.rotate !== false && list.length > 1 ? `<script>(function(){try{var a=document.querySelectorAll('.adv[data-ad]'),k=Math.floor(Math.random()*a.length);for(var i=0;i<a.length;i++)a[i].hidden=i!==k}catch(e){}})();</script>` : '';
  return list.map(one).join('') + rot;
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
function catStrip(D) {
  const cats = [...D.cats.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  return `<section>${secHead('Browse by Category', '/directory/categories', `All ${cats.length} categories`)}<div class="cstrip">${cats.map(c => `<a class="ci2" href="/directory/${c.slug}"><span>${CAT_ICON[c.key] || CAT_EMOJI[c.group] || '🏪'}</span><b>${esc(c.name)}</b><small>${c.list.length} listed</small></a>`).join('')}</div></section>`;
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
function landing(D, feed) {
  const feat = D.items.filter(b => b.featured), arts = (feed.articles || []).slice().sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  const news = arts.filter(a => a.category === 'News').slice(0, 3), other = arts.filter(a => a.category !== 'News').slice(0, 3);
  return `${feat.length ? `<section>${secHead('⭐ Featured Businesses', '/directory/featured', `See all ${feat.length}`)}${spotlight(pinned(D, feat).slice(0, 8))}</section>` : ''}
${catStrip(D)}
<div class="lay"><div class="mainc"><section>${secHead('🆕 New on Auntie Tobi', '/directory/all', 'See more')}<div class="grid g3">${newest(D.items).slice(0, 6).map(card).join('')}</div>${moreBtn('/directory/all', 'See more businesses')}</section>
${news.length ? `<section>${secHead('📰 Latest News', '/articles?c=News', 'All news')}<div class="agrid">${news.map(artCard).join('')}</div></section>` : ''}
${other.length ? `<section>${secHead('📚 Latest Articles', '/articles', 'All articles')}<div class="agrid">${other.map(artCard).join('')}</div></section>` : ''}</div>
<aside class="side2"><div class="widgets">${townBox(D)}${advert(D)}</div></aside></div>`;
}
// /directory/featured and /directory/all (newest first)
function fullList(D, kind, n) {
  const feat = kind === 'featured', list = feat ? shuffle(D.items.filter(b => b.featured)) : newest(D.items);
  const h1 = feat ? '⭐ Featured Nigerian businesses' : 'All Nigerian businesses in the UK';
  return page({ title: `${feat ? 'Featured Nigerian businesses' : 'All Nigerian businesses in the UK'} — Auntie Tobi`, desc: feat ? 'Business Club members — featured Nigerian businesses across the UK.' : `${list.length} Nigerian businesses across the UK, newest first.`,
    canonical: n > PER ? '' : `${SITE}/directory/${kind}`, noindex: n > PER,
    main: `<div class="wrap"><div class="crumb" style="margin-top:22px"><a href="/directory">Home</a> &gt; ${feat ? 'Featured' : 'All businesses'}</div><h1 class="pg">${h1}</h1><p class="sub">${list.length} businesses${feat ? '' : ' · newest first'}</p>
<div style="margin-top:20px"><div class="grid">${list.slice(0, n).map(card).join('')}</div></div>${list.length > n ? moreBtn(`/directory/${kind}?n=${n + PER}`, 'Load More') : ''}${addCta}</div>` });
}
function home(D, q, loc, n, feed) {
  const town = loc ? D.towns.get(loc) : null;
  let list = town ? town.list : D.items;
  if (q) { const words = q.toLowerCase().split(/\s+/).filter(Boolean); const hay = b => `${b.name} ${b._cat.name} ${b.loc} ${b.desc || ''} ${b.short || ''} ${(b.tags || []).join(' ')}`.toLowerCase(); list = list.filter(b => words.every(w => hay(b).includes(w))); }
  const shown = order(list).slice(0, n);
  const qs = (extra) => '?' + [q && 'q=' + encodeURIComponent(q), loc && 'loc=' + loc, extra].filter(Boolean).join('&');
  const popular = [...D.cats.values()].sort((a, b) => b.list.length - a.list.length).slice(0, 10);
  const total = D.items.length;
  return page({ title: q || town ? `${q ? `“${q}”` : 'Businesses'}${town ? ` in ${town.name}` : ''} — Auntie Tobi directory` : 'Nigerian Businesses in the UK — Auntie Tobi Directory', desc: `Discover ${total}+ Nigerian businesses across the UK — caterers, makeup artists, wig vendors, cakes, photographers and more. Free to search, free to list.`,
    canonical: q || loc || n > PER ? '' : `${SITE}/directory`, noindex: !!(q || loc || n > PER),
    jsonld: q ? null : { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Auntie Tobi', url: `${SITE}/directory`, potentialAction: { '@type': 'SearchAction', target: `${SITE}/directory?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
    main: !(q || loc || n > PER) ? `${heroBox(D, q, loc)}<div class="wrap">${landing(D, feed || {})}${addCta}</div>` : `${heroBox(D, q, loc)}<div class="wrap"><div class="bar"><div class="chips">${q || loc ? `<a href="/directory">✕ Clear</a>` : ''}${popular.map(c => `<a href="/directory/${c.slug}${town ? '/' + town.slug : ''}">${esc(c.name)}</a>`).join('')}</div><span>${list.length} Listings</span></div>
${grid(shown)}${list.length > n ? `<div class="more"><a href="/directory${qs('n=' + (n + PER))}">Load More</a></div>` : ''}${addCta}</div>` });
}
function categories(D) {
  const groups = {}; for (const c of D.cats.values()) (groups[c.group] = groups[c.group] || []).push(c);
  const towns = [...D.towns.values()].sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  return page({ title: 'Categories — Nigerian businesses in the UK | Auntie Tobi', desc: 'Browse Nigerian businesses in the UK by category and town.', canonical: `${SITE}/directory/categories`,
    main: `<div class="wrap"><div class="crumb" style="margin-top:22px"><a href="/directory">Home</a> &gt; Categories</div><h1 class="pg">Categories</h1><p class="sub">${D.items.length} Nigerian businesses across the UK</p>
<div class="groups" style="margin-top:20px">${Object.keys(groups).sort().map(g => `<div class="group"><h3>${CAT_EMOJI[g] || '🏪'} ${esc(GROUP_NAME(g))}</h3>${groups[g].sort((a, b) => a.name.localeCompare(b.name)).map(c => `<a href="/directory/${c.slug}">${esc(c.name)} <span>${c.list.length}</span></a>`).join('')}</div>`).join('')}</div>
<h2 class="sec" id="towns">Towns</h2><div class="chips">${towns.map(t => `<a href="/directory/${t.slug}">${esc(t.name)} · ${t.list.length}</a>`).join('')}</div>${addCta}</div>` });
}

function listing(D, cat, town) {
  let list = cat ? cat.list : town.list;
  if (cat && town) list = list.filter(b => b._town === town.slug);
  const label = cat ? cat.name : 'businesses';
  const h1 = `Nigerian ${label}${town ? ` in ${town.name}` : ' in the UK'}`;
  const path = `/directory/${[cat && cat.slug, town && town.slug].filter(Boolean).join('/')}`;
  let chips = '';
  if (cat) {
    const ts = {}; cat.list.forEach(b => { if (b._town) ts[b._town] = (ts[b._town] || 0) + 1; });
    const keys = Object.keys(ts).sort((a, b) => ts[b] - ts[a]).slice(0, 20);
    if (keys.length > 1 || town) chips = `<div class="chips"><a class="${town ? '' : 'on'}" href="/directory/${cat.slug}">All UK · ${cat.list.length}</a>${keys.map(k => `<a class="${town && town.slug === k ? 'on' : ''}" href="/directory/${cat.slug}/${k}">${esc(D.towns.get(k).name)} · ${ts[k]}</a>`).join('')}</div>`;
  } else {
    const cs = {}; town.list.forEach(b => { cs[b._cat.slug] = (cs[b._cat.slug] || 0) + 1; });
    chips = `<div class="chips">${Object.keys(cs).sort((a, b) => cs[b] - cs[a]).map(k => `<a href="/directory/${k}/${town.slug}">${esc(D.cats.get(k).name)} · ${cs[k]}</a>`).join('')}</div>`;
  }
  const n = list.length;
  const desc = `${n} Nigerian ${label.toLowerCase()}${town ? ` in ${town.name}` : ' across the UK'} listed on Auntie Tobi — see photos, WhatsApp and Instagram, and contact them directly.`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: n, itemListElement: order(list).slice(0, 50).map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/biz/${b.slug}`, name: b.name })) };
  return page({ title: `${h1} — Auntie Tobi`, desc, canonical: SITE + path, jsonld, noindex: n === 0,
    main: `<div class="wrap"><div class="crumb" style="margin-top:22px"><a href="/directory">Home</a> &gt; <a href="/directory/categories">Categories</a>${cat && town ? ` &gt; <a href="/directory/${cat.slug}">${esc(cat.name)}</a>` : ''} &gt; ${esc(cat && town ? town.name : cat ? cat.name : town.name)}</div>
<h1 class="pg">${esc(h1)}</h1><div class="bar" style="margin-top:8px">${chips}<span>${n} Listings</span></div>
${grid(list)}${addCta}</div>` });
}

function bizPage(D, b) {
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
  acts.push(qa('bl', 'pin', 'Get Directions', 'Open in Maps', 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.lat ? `${b.lat},${b.lng}` : `${b.name} ${place(b)}`), 1));
  acts.push(qa('nv', 'phone', 'Open in the Auntie Tobi app', 'Save it, share it, ask Auntie Tobi', app));
  const soc = [igUrl && `<a href="${esc(igUrl)}" target="_blank" rel="noopener" aria-label="Instagram">${ico('ig')}</a>`, b.fb && `<a class="fb" href="${esc(b.fb)}" target="_blank" rel="noopener nofollow" aria-label="Facebook">f</a>`, b.tt && `<a class="tt" href="${esc(b.tt)}" target="_blank" rel="noopener nofollow" aria-label="TikTok">♪</a>`].filter(Boolean);
  const trust = b.verified ? `<div class="trust"><b>✓ Verified Business</b> — checked by Auntie Tobi${b.vchk ? `<ul>${Object.keys(VCHK).filter(k => b.vchk[k]).map(k => `<li>${VCHK[k]}</li>`).join('')}</ul>` : ''}${b.vAt ? `<div style="font-size:12.5px;margin-top:4px;opacity:.8">${checkedWhen(b.vAt, 'long')}</div>` : ''}</div>` : '';
  const more = b.featured ? [] : order((town ? cat.list.filter(x => x._town === b._town) : []).concat(cat.list).filter((x, i, a) => x.slug !== b.slug && a.findIndex(y => y.slug === x.slug) === i)).slice(0, 4);
  const desc = short(b.short || b.desc || `${b.name} — Nigerian ${cat.name.toLowerCase()} in ${where(b)}.`, 160);
  const jsonld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: b.name, url, description: b.long || b.desc || desc, ...(b.img ? { image: abs(b.img) } : {}),
    address: { '@type': 'PostalAddress', ...(b._town ? { addressLocality: titleCase(String(b.loc).toLowerCase()) } : {}), addressCountry: 'GB' }, ...(b.phone ? { telephone: b.phone } : {}),
    sameAs: [igUrl, b.fb, b.tt, site].filter(Boolean), ...(b.lat ? { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng } } : {}) };
  return page({ title: `${b.name} - Auntie Tobi`, desc, canonical: url, image: b.img, jsonld, app, cls: 'bp',
    main: `<div class="wrap"><div class="panel">${b.featured ? `<span class="fpill">${ico('star')} Featured</span>` : ''}
<div class="ptop"><div class="crumb"><a href="/directory">Home</a> &gt; <a href="/directory/${cat.slug}">${esc(cat.name)}</a> &gt; ${esc(b.name)}</div>${b.claimable ? `<a class="claimb" href="/add-business?claim=${encodeURIComponent(b.slug)}">${ico('key')} Claim This Listing</a>` : ''}</div>
<div class="bcols"><div><div class="hero-img">${b.img ? `<img src="${esc(b.img)}" alt="${esc(b.name)}">` : (CAT_EMOJI[cat.group] || '🏪')}</div>${b.gallery && b.gallery.length ? `<div class="thumbs">${b.gallery.map(u => `<img src="${esc(u)}" alt="${esc(b.name)}" loading="lazy">`).join('')}</div>` : ''}
<div class="box"><h1>${esc(b.name)}</h1><div class="meta2">${esc(cat.name)} · ${esc(where(b))}${b.verified ? ' · ✓ Verified' : ''}</div>${waUrl || b.phone || b.book ? `<div class="mact">${waUrl ? `<a class="w" href="${esc(waUrl)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}${b.phone ? `<a href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">📞 Call</a>` : ''}${b.book ? `<a href="${esc(b.book)}" target="_blank" rel="noopener">📅 Book</a>` : ''}</div>` : ''}${b.desc || b.long ? `<div class="desc">${md(b.featured && b.long ? b.long : b.desc)}</div>` : ''}${trust}<p style="font-size:13px;color:var(--muted);margin:14px 0 0">Tell them you found them on Auntie Tobi 💚</p></div></div>
<div class="side"><div class="box"><h2>Contact Information</h2><div class="ci"><span class="bub">${ico('pin')}</span><div><small>Address</small><b>${esc(place(b))}</b></div></div>${soc.length ? `<div class="ci"><span class="bub p">${ico('share')}</span><div><small>Follow us</small><div class="soc">${soc.join('')}</div></div></div>` : ''}</div>
<div class="box qabox"><h2>Quick Actions</h2>${acts.join('')}</div></div></div></div>
${more.length ? `<h2 class="sec">More ${esc(cat.name.toLowerCase())}${town ? ` in ${esc(town.name)}` : ''}</h2>${grid(more)}<p style="margin-top:14px"><a href="/directory/${cat.slug}${town ? '/' + town.slug : ''}">See all ${esc(cat.name.toLowerCase())} →</a></p>` : ''}
${addCta}</div>` });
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
  else if (!q.oimg && (m = path.match(/^\/oldblog-img\/([^/]+)/))) q.oimg = decodeURIComponent(m[1]);
  if (q.oimg) {
    const im = await require('../oldblog').img(String(q.oimg));
    if (!im) return { statusCode: 404, headers: { 'Content-Type': 'text/plain' }, body: 'Not found' };
    return { statusCode: 200, headers: { 'Content-Type': im.type, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff' }, body: im.b64, isBase64Encoded: true };
  }
  const D = await data();
  if (q.map) return sitemap(D);
  if (q.suggest != null) return suggest(D, String(q.suggest).trim().slice(0, 60));
  if (q.old != null) return oldAddress(D, q.old);
  if (q.biz) {
    const s = String(q.biz).split('/')[0];
    const b = D.items.find(x => x.slug === s) || D.items.find(x => x.slug.toLowerCase() === s.toLowerCase());
    if (!b) return notFound(D, 'This business isn’t listed any more');
    if (b.slug !== s) return moved(`/biz/${b.slug}`);
    return respond(200, bizPage(D, b));
  }
  const segs = String(q.p || '').split('/').map(x => x.trim().toLowerCase()).filter(Boolean).slice(0, 2);
  const nn = Math.min(2000, Math.max(PER, parseInt(q.n, 10) || PER));
  if (!segs.length) { const loc = D.towns.has(String(q.loc || '')) ? String(q.loc) : ''; const feed = await require('../apppub').publicFeed().catch(() => ({})); return respond(200, home(D, String(q.q || '').trim().slice(0, 80), loc, nn, feed)); }
  if ((segs[0] === 'featured' || segs[0] === 'all') && !segs[1]) return respond(200, fullList(D, segs[0], nn));
  if (segs[0] === 'categories' && !segs[1]) return respond(200, categories(D));
  const cat = D.cats.get(segs[0]), town = cat ? (segs[1] ? D.towns.get(segs[1]) : null) : D.towns.get(segs[0]);
  if (!cat && !town) return notFound(D);
  if (segs[1] && (!cat || !town)) return notFound(D);
  return respond(200, listing(D, cat, town));
}, { allowGet: true });

exports._t = { data, home, listing, bizPage, sitemap, oldAddress, forget: () => { memo = null; } };
