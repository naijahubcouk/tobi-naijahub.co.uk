'use strict';
/*
 * Public website blog built from the articles published in Auntie Tobi HQ ("Publish to App").
 *   GET /articles               → blog home (all articles, newest first)
 *   GET /articles?c=<Category>  → one category
 *   GET /articles/<slug>        → one article page
 * (→ /.netlify/functions/articles?s=<slug> by a rewrite in _redirects)
 * Server-rendered website pages (desktop + phone), no scripts. Article text is already escaped by apppub.toHtml.
 */
const core = require('../core');
const apppub = require('../apppub');
// Older posts from the directory blog (directory.auntietobi.co.uk/blog) — listed here and linked to their existing pages.
let OLD = [];
try { OLD = require('../../../../blog-posts.json'); } catch (_) { OLD = []; }

const SITE = 'https://www.auntietobi.co.uk';
const DIRECTORY = 'https://directory.auntietobi.co.uk';   // old website — only for blog posts not copied yet
const DIR_PAGE = '/directory';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// ⭐ the Featured businesses carousel's little script (mixes the order on every visit, slides on its own) — allowed by its hash only
const FEAT_JS = "(function(){var t=document.getElementById('fbT');if(!t)return;var c=[].slice.call(t.children);for(var i=c.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var k=c[i];c[i]=c[j];c[j]=k;}c.forEach(function(x){t.appendChild(x)});var go=function(d){var w=t.children[0]?t.children[0].getBoundingClientRect().width+14:300;var end=t.scrollLeft+t.clientWidth>=t.scrollWidth-4;t.scrollTo({left:d>0&&end?0:t.scrollLeft+d*w,behavior:'smooth'})};var p=document.getElementById('fbP'),n=document.getElementById('fbN');if(p)p.onclick=function(){go(-1)};if(n)n.onclick=function(){go(1)};var hold=false;['mouseenter','touchstart','focusin'].forEach(function(e){t.addEventListener(e,function(){hold=true},{passive:true})});['mouseleave','touchend','focusout'].forEach(function(e){t.addEventListener(e,function(){setTimeout(function(){hold=false},3000)},{passive:true})});if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))setInterval(function(){if(!hold&&!document.hidden)go(1)},4000)})();";
const FEAT_HASH = require('crypto').createHash('sha256').update(FEAT_JS).digest('base64');
const CSP = "default-src 'none'; script-src 'sha256-" + FEAT_HASH + "'; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const CAT_EMOJI = { News: '📰', Money: '💷', Housing: '🏠', Lifestyle: '✨', Business: '💼', 'Did You Know': '💡', Travel: '✈️', Family: '👨‍👩‍👧', Health: '🩺', Education: '🎓', Food: '🍲', Jobs: '🧑🏾‍💼' };
const TINTS = ['#E8F5EE', '#FFF4D6', '#E6ECF5', '#FDE8E1'];

function tint(slug) { let h = 0; for (const ch of String(slug)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return TINTS[h % TINTS.length]; }
function day(iso) { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' }); }
function readMins(html) { const w = String(html || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length; return Math.max(1, Math.round(w / 200)); }
function imgUrl(a) { return a.img || (a.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(a.imgId)}` : ''); }
function emojiOf(a) { return a.emoji || CAT_EMOJI[a.category] || '📰'; }
function href(a) { return a.href || `/articles/${encodeURIComponent(a.slug)}`; }
const OLD_CAT = { 'Food & Lifestyle': 'Food' };
const FILTERS = [...apppub.CATEGORIES.slice(0, 1), 'Events', ...apppub.CATEGORIES.slice(1)];
// copied posts (oldblog.js) open here at /articles/old-<slug>; any not copied yet still link to the old website
async function oldPosts() {
  const ob = require('../oldblog'), c = await ob.copied().catch(() => ({ done: {}, img: {} }));
  return (Array.isArray(OLD) ? OLD : []).filter(p => p && p.slug && p.title).map(p => {
    const d = new Date(`${p.date} 12:00 UTC`), k = ob.key(p.slug), have = !!c.done[k];
    return {
      old: true, slug: `old-${p.slug}`, title: String(p.title), summary: String(p.summary || ''),
      category: OLD_CAT[p.label] || p.label || 'News', emoji: p.emoji || '',
      publishedAt: isNaN(d) ? '2026-01-01T12:00:00.000Z' : d.toISOString(),
      img: have ? (c.img[k] ? `/oldblog-img/${encodeURIComponent(k)}.jpg` : '') : (/^https:\/\/[^\s"'<>]+$/.test(String(p.image || '')) ? p.image : ''),
      href: have ? `/articles/old-${encodeURIComponent(k)}` : `${DIRECTORY}/blog/${encodeURIComponent(p.slug).replace(/%2C/g, ',').replace(/%26/g, '&')}`,
      key: k, have,
    };
  });
}

function respond(status, body) {
  return {
    statusCode: status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': status === 200 ? 'public, max-age=0, must-revalidate' : 'no-store',
      ...(status === 200 ? { 'Netlify-CDN-Cache-Control': 'public, max-age=60, stale-while-revalidate=300' } : {}),
    },
    body,
  };
}

const CSS = `
:root{--green:#057A44;--green-l:#E8F5EE;--gold:#FFB81C;--gold-l:#FFF4D6;--navy:#0F1E36;--ink:#0F1E36;--muted:#5B6474;--line:#E6E2D8;--bg:#F7F5EF}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:var(--bg);color:var(--ink);font-size:17px;line-height:1.6;-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{max-width:1160px;margin:0 auto;padding:0 20px}
.hdr{background:var(--navy);color:#fff;position:sticky;top:0;z-index:5}
.hdr .wrap{display:flex;align-items:center;gap:14px;height:66px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;font-weight:800;font-size:18px}
.brand img{width:38px;height:38px;border-radius:50%;border:2px solid var(--gold)}
.nav{margin-left:auto;display:flex;gap:6px;align-items:center}
.nav a{text-decoration:none;font-weight:700;font-size:15px;padding:8px 12px;border-radius:10px;color:rgba(255,255,255,.85)}
.nav a.on{color:#fff;background:rgba(255,255,255,.1)}
.nav a.app{background:var(--gold);color:var(--navy)}
.hero{background:radial-gradient(900px 400px at 85% -20%,#24406E 0%,transparent 60%),var(--navy);color:#fff;padding:44px 0 50px}
.eyebrow{font-size:13px;letter-spacing:1.4px;text-transform:uppercase;font-weight:850;color:var(--gold)}
.hero h1{font-size:42px;line-height:1.15;margin:10px 0 10px;letter-spacing:-.5px}
.hero p{color:rgba(255,255,255,.78);max-width:620px;font-size:18px}
.cats{display:flex;gap:8px;overflow-x:auto;padding:22px 0 6px;scrollbar-width:none}
.cats a{flex:none;text-decoration:none;font-weight:700;font-size:14.5px;padding:8px 14px;border-radius:999px;background:#fff;border:1px solid var(--line);color:var(--muted)}
.cats a.on{background:var(--green);border-color:var(--green);color:#fff}
.feat{display:grid;grid-template-columns:1.15fr 1fr;background:#fff;border:1px solid var(--line);border-radius:22px;overflow:hidden;margin:18px 0 28px;text-decoration:none}
.thumb{display:grid;place-items:center;font-size:64px;aspect-ratio:16/9;overflow:hidden}
.thumb img{width:100%;height:100%;object-fit:cover;display:block}
.feat .thumb{aspect-ratio:auto;min-height:300px;font-size:96px}
.feat .tx{padding:32px;display:flex;flex-direction:column;justify-content:center;gap:12px}
.feat h2{font-size:30px;line-height:1.2;letter-spacing:-.3px}
.chip{display:inline-block;font-size:12.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--green);background:var(--green-l);padding:4px 10px;border-radius:999px;align-self:flex-start}
.chip.gold{background:var(--gold-l);color:#7A5300}
.meta{color:var(--muted);font-size:14.5px}
.ex{color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;padding:18px 0 40px}
.feat+.grid{padding-top:0}
.card{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;text-decoration:none;display:flex;flex-direction:column;transition:transform .15s,box-shadow .15s}
.card:hover{transform:translateY(-2px);box-shadow:0 10px 26px rgba(15,30,54,.08)}
.card .tx{padding:18px 20px 20px;display:flex;flex-direction:column;gap:8px;flex:1}
.card h3{font-size:19px;line-height:1.3}
.card .ex{font-size:15.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.card .meta{margin-top:auto;padding-top:6px}
.empty{background:#fff;border:1px solid var(--line);border-radius:18px;padding:40px;text-align:center;margin:18px 0 40px;color:var(--muted)}
.cta{background:var(--navy);color:#fff;border-radius:22px;padding:30px;display:flex;gap:20px;align-items:center;justify-content:space-between;margin-bottom:48px}
.cta h3{font-size:22px}
.cta p{color:rgba(255,255,255,.75)}
.btn{display:inline-flex;align-items:center;gap:8px;text-decoration:none;font-weight:800;font-size:16px;border-radius:14px;padding:14px 22px;background:var(--gold);color:var(--navy);flex:none}
.foot{border-top:1px solid var(--line);padding:26px 0 40px;color:var(--muted);font-size:14.5px}
.foot .wrap{display:flex;gap:18px;flex-wrap:wrap;justify-content:space-between}
.foot nav a{text-decoration:none;margin-left:12px}
.art{max-width:740px;margin:0 auto;padding:34px 20px 20px}
.crumb{font-size:14.5px;color:var(--muted);margin-bottom:16px}
.crumb a{color:var(--green);font-weight:700;text-decoration:none}
.art h1{font-size:40px;line-height:1.18;letter-spacing:-.5px;margin:12px 0 14px}
.art .lead{font-size:20px;color:var(--muted);line-height:1.55;margin-bottom:16px}
.byline{display:flex;align-items:center;gap:10px;padding:14px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-bottom:26px}
.byline img{width:40px;height:40px;border-radius:50%;border:2px solid var(--gold)}
.byline b{display:block;font-size:15.5px}
.byline .share{margin-left:auto;display:flex;gap:8px}
.byline .share a{text-decoration:none;font-weight:700;font-size:14px;padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:#fff}
.hero-img{border-radius:20px;overflow:hidden;margin-bottom:28px}
.hero-img .thumb{font-size:110px}
.hero-img .thumb.photo{aspect-ratio:auto;max-height:520px;background:#EEF0F3}
.hero-img .thumb.photo img{object-fit:contain;max-height:520px}
.body p{margin-bottom:18px;font-size:18.5px;line-height:1.75}
.body h3{font-size:24px;margin:30px 0 10px;line-height:1.3}
.body ul{margin:0 0 20px 0;padding-left:22px}
.body li{margin-bottom:8px;font-size:18.5px;line-height:1.65}
.body strong{color:var(--navy)}
.body a{color:var(--green);font-weight:700;word-break:break-word}
.body .at-kicker{font-weight:800;color:#0F1E36;background:#FFF4D6;border-left:5px solid #E0A100;border-radius:10px;padding:12px 14px;line-height:1.45;font-size:18.0px}
.body .at-call{border-radius:12px;padding:12px 14px;margin:14px 0 18px;border-left:5px solid;line-height:1.6;font-size:17.5px}
.body .at-warn{background:#FFF4D6;border-color:#E0A100}
.body .at-note{background:#EEF2F7;border-color:#64748B}
.body .at-tobi{background:#E8F5EE;border-color:#057A44}
.body .at-key{background:#FDE8E1;border-color:#C2410C}
.body .at-lead{font-weight:700;color:#0F1E36}
.body .at-tbl{overflow-x:auto;margin:12px 0 18px;border:1px solid #E5E0D2;border-radius:12px}
.body .at-tbl table{width:100%;border-collapse:collapse;font-size:16.5px;line-height:1.5}
.body .at-tbl th{background:#0F1E36;color:#fff;text-align:left;padding:10px 12px;font-weight:700}
.body .at-tbl td{padding:10px 12px;border-top:1px solid #EFEAE0;vertical-align:top}
.body .at-tbl tr:nth-child(even) td{background:#FAF8F3}
.body .at-tbl td:first-child{font-weight:700;color:#057A44;width:34%;min-width:96px}
.body ol{padding-left:22px}
.body ol li::marker{font-weight:800;color:#057A44}
.body h4.at-q{font-size:18.5px;font-weight:800;color:#0F1E36;margin:18px 0 4px;line-height:1.4}
.body h4.at-q::before{content:"Q. ";color:#057A44}
.body .at-says{background:#E8F5EE;border:1px solid #CFEBDB;border-radius:16px;padding:6px 16px 4px;margin:20px 0}
.body .at-says h3{color:#057A44;margin-top:12px}
.body .at-cta{background:#F6F4EE;border-radius:12px;padding:10px 14px;margin:8px 0;font-weight:600;font-size:17.5px}
.body .at-fact{font-size:15.0px;color:#6B7280;border-top:1px solid #E5E0D2;padding-top:12px;margin-top:20px;font-style:italic}
.body hr{border:0;border-top:1px dashed #D8D2C2;margin:22px 0}
.body ol li{font-size:18.5px;line-height:1.65;margin-bottom:10px}
.sheet{background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 6px 28px rgba(15,30,54,.08);border:1px solid var(--line)}
.sheet-img img{display:block;width:100%;max-height:520px;object-fit:contain;background:#EEF0F3}
.sheet-in{padding:26px 32px 28px}
.sheet h1{font-size:34px;line-height:1.3;font-weight:700;color:#0F1E36;margin:0 0 8px;letter-spacing:0}
.sheet-meta{font-size:16px;color:#6B7280;margin-bottom:18px}
.sheet .body{color:#2B2B2B}
.sheet .body p,.sheet .body li{font-size:19.5px;line-height:1.7}
.sheet .body p{margin-bottom:15px}
.sheet .body h3{font-size:25px;font-weight:700;color:#0F1E36;margin:24px 0 8px;line-height:1.3}
.sheet .body ul,.sheet .body ol{padding-left:22px;margin-bottom:14px}
.sheet .body li{margin-bottom:9px}
.sheet .body a{color:#057A44;font-weight:600}
.sheet .body .at-call,.sheet .body .at-cta{font-size:19px}.sheet .body .at-kicker{font-size:20px}.sheet .body .at-tbl table{font-size:18px}.sheet .body h4.at-q{font-size:20.5px}.sheet .body .at-fact{font-size:16px}
.sheet-link{display:block;margin-top:16px;background:#057A44;color:#fff;text-decoration:none;text-align:center;padding:13px;border-radius:12px;font-weight:700}
.sheet-btns{display:flex;gap:10px;margin-top:22px}
.sheet-btns a{flex:1;text-align:center;text-decoration:none;font-weight:700;font-size:15px;padding:13px;border-radius:12px}
.b-share{background:#FFB81C;color:#0F1E36}.b-app{background:#f0faf5;color:#057A44}
.more-link{margin:6px 0 26px}
.more-link a{display:inline-flex;text-decoration:none;font-weight:800;border-radius:12px;padding:12px 18px;background:var(--green);color:#fff}
.more{max-width:1160px;margin:20px auto 0;padding:0 20px}
.more h2{font-size:24px;margin:10px 0 0}
@media (max-width:900px){.grid{grid-template-columns:repeat(2,1fr)}.feat{grid-template-columns:1fr}.feat .thumb{min-height:200px}}
@media (max-width:620px){
  .wrap{padding:0 16px}.nav a:not(.app){display:none}
  .hero{padding:30px 0 34px}.hero h1{font-size:31px}.hero p{font-size:16.5px}
  .grid{grid-template-columns:1fr;gap:16px}.feat .tx{padding:22px}.feat h2{font-size:23px}
  .cta{flex-direction:column;align-items:flex-start;padding:24px}
  .art{padding:24px 16px 10px}.art h1{font-size:29px}.art .lead{font-size:18px}
  .art{padding:18px 12px 10px}.sheet-in{padding:20px 18px 22px}.sheet h1{font-size:26px}.sheet .body p,.sheet .body li{font-size:18px}.sheet .body h3{font-size:22px}.sheet .body .at-call,.sheet .body .at-cta,.sheet .body .at-kicker{font-size:17.5px}.sheet .body h4.at-q{font-size:19px}.sheet .body .at-tbl table{font-size:16.5px}.sheet .body .at-fact{font-size:15px}
  .body p,.body li{font-size:17.5px}.byline .share a span{display:none}
}
.gal{margin:0 0 24px}.gal h2{margin:0 0 12px;font-size:20px}.galg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.galg figure{margin:0}.galg img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:12px;border:1px solid #E2E8F0;display:block}.galg figcaption{font-size:13px;color:#64748B;margin-top:4px;line-height:1.35}@media(max-width:640px){.galg{grid-template-columns:1fr 1fr}}
.cbox{display:flex;gap:18px;align-items:center;margin:0 0 22px;padding:20px;border:2px solid #D4AF37;border-radius:18px;background:#FFFBEB}.cbox img{width:110px;height:110px;border-radius:14px;object-fit:cover;flex:none}.cbox h2{margin:0 0 4px;font-size:21px}.cbox p{margin:0 0 12px;color:#64748B}.cbtns{display:flex;gap:8px;flex-wrap:wrap}.cbtn{display:inline-flex;align-items:center;padding:10px 16px;border-radius:10px;color:#fff;font-weight:700;text-decoration:none;font-size:14.5px}@media(max-width:640px){.cbox{flex-direction:column;align-items:flex-start}}
.fbx{margin:0 0 28px;padding:20px;border-radius:18px;background:#102A43;color:#fff}.fbh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.fbh h2{margin:0;font-size:20px;color:#fff}
.fbb{display:flex;gap:6px}.fbb button{width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;font-size:22px;line-height:1;cursor:pointer}.fbb button:hover{background:#D4AF37;color:#102A43}
.fbt{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding-bottom:2px}.fbt::-webkit-scrollbar{display:none}
.fbc{flex:0 0 calc((100% - 28px)/3);scroll-snap-align:start;background:#fff;border-radius:14px;overflow:hidden;text-decoration:none;color:#0F1E36;display:flex;flex-direction:column}
.fbc img,.fbph{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:4/3;object-fit:cover;background:#ECFDF5;font-size:36px}
.fbi{display:flex;flex-direction:column;gap:3px;padding:10px 12px 12px;flex:1}.fbi b{font-size:15px;line-height:1.25}.fbi small{color:#64748B;font-size:12.5px}.fbi em{font-style:normal;font-size:12px;font-weight:700;color:#057A44}.fbv{margin-top:auto;padding-top:6px;font-weight:800;font-size:13px;color:#057A44}
.fball{display:inline-block;margin-top:12px;color:#D4AF37;font-weight:800;text-decoration:none}
@media(max-width:640px){.fbc{flex-basis:78%}}
.dbox{margin:0 0 28px;padding:22px;border:1px solid #E2E8F0;border-radius:18px;background:#F8FAFC}.dbox h2{margin:0 0 14px;font-size:20px}.dgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}.dcard{display:block;background:#fff;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;text-decoration:none;color:#0F1E36}.dcard img,.dph{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:4/3;object-fit:cover;background:#ECFDF5;font-size:34px}.dcard b{display:block;padding:8px 10px 0;font-size:14.5px}.dcard small{display:block;padding:0 10px 10px;color:#64748B;font-size:12.5px}@media(max-width:640px){.dgrid{grid-template-columns:1fr 1fr}}`;

// 🧭 the website's shared menu + footer (from dirsite.js), loaded at the start of each request
let CH = null;
// this page's old header/footer styles are dropped so they can't mix with the shared ones
const CSS_PAGE = CSS.replace(/(^|[}\n])\s*\.(hdr|brand|nav|foot)\b[^{}]*\{[^{}]*\}/g, '$1');
function page({ title, desc, canonical, image, jsonld, main }) {
  const og = image ? `${SITE}${image}` : `${SITE}/icon-512.png`;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${jsonld ? 'article' : 'website'}"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"><meta name="theme-color" content="#0F1E36"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
${CH ? `<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet"><style>${CSS_PAGE}${CH.css}</style></head><body>
${CH.header}
${main}
${CH.footer}
</body></html>` : `<style>${CSS}</style></head><body>
<header class="hdr"><div class="wrap"><a class="brand" href="/articles"><img src="/icon-192.png" alt="">Auntie Tobi</a>
<nav class="nav"><a href="${DIR_PAGE}">Directory</a><a class="on" href="/articles">Articles</a><a href="/?action=events">Events</a><a class="app" href="/app">Get the app</a></nav></div></header>
${main}
<footer class="foot"><div class="wrap"><span>© ${new Date().getFullYear()} Auntie Tobi · Helping Nigerians in the UK live, work and thrive</span><nav><a href="${DIR_PAGE}">Directory</a><a href="/articles">Articles</a><a href="/business-club">Business Club</a><a href="/app">Auntie Tobi app</a></nav></div></footer>
</body></html>`}`;
}

const CTA = `<div class="cta"><div><h3>Get every article in the Auntie Tobi app 💚</h3><p>News, events, businesses and answers to your UK questions — all in one place.</p></div><a class="btn" href="/app">Open the app →</a></div>`;

function thumb(a, cls) {
  const src = imgUrl(a);
  return src ? `<div class="thumb${cls ? ' ' + cls : ''}"><img src="${src}" alt="" loading="lazy"></div>`
             : `<div class="thumb" style="background:${tint(a.slug)}">${esc(emojiOf(a))}</div>`;
}
function card(a) {
  return `<a class="card" href="${href(a)}">${thumb(a)}<div class="tx"><span class="chip">${esc(a.category || 'News')}</span><h3>${esc(a.title)}</h3><p class="ex">${esc(a.summary)}</p><span class="meta">${day(a.publishedAt)} · Auntie Tobi</span></div></a>`;
}

function home(articles, cat) {
  const list = cat ? articles.filter(a => a.category === cat) : articles;
  const used = new Set(articles.map(a => a.category));
  const cats = ['All', ...FILTERS.filter(c => used.has(c))];
  const chips = cats.map(c => {
    const on = c === 'All' ? !cat : c === cat;
    return `<a class="${on ? 'on' : ''}" href="/articles${c === 'All' ? '' : '?c=' + encodeURIComponent(c)}">${esc(c)}</a>`;
  }).join('');
  let body;
  if (!list.length) body = `<div class="empty">No articles here yet — check back soon 💚</div>`;
  else {
    const [f, ...rest] = cat ? [null, ...list] : list;
    body = (f ? `<a class="feat" href="${href(f)}">${thumb(f)}<div class="tx"><span class="chip gold">Latest</span><h2>${esc(f.title)}</h2><p class="ex">${esc(f.summary)}</p><span class="meta">${day(f.publishedAt)} · Auntie Tobi</span></div></a>` : '')
      + (rest.length ? `<div class="grid">${rest.slice(0, 150).map(card).join('')}</div>` : '');
  }
  const title = cat ? `${cat} articles — Auntie Tobi` : 'Articles — News, guides and stories for Nigerians in the UK | Auntie Tobi';
  const desc = 'Practical help with money, housing, jobs and everyday life in the UK — plus the latest events and businesses in the Nigerian community.';
  return page({
    title, desc, canonical: `${SITE}/articles${cat ? '?c=' + encodeURIComponent(cat) : ''}`,
    main: `<section class="hero"><div class="wrap"><div class="eyebrow">Auntie Tobi Articles</div><h1>${cat ? esc(cat) : 'News, guides and stories for Nigerians in the UK'}</h1><p>${esc(desc)}</p></div></section>
<main class="wrap"><nav class="cats">${chips}</nav><a href="/sunday-update" style="display:flex;align-items:center;gap:12px;background:#FFF4D6;border:1.5px solid #FFB81C;border-radius:14px;padding:12px 14px;margin:6px 0 14px;text-decoration:none;color:#0F1E36"><span style="font-size:24px">📰</span><span style="flex:1"><b style="display:block">Auntie Tobi’s Sunday Update</b><span style="font-size:13.5px;color:#4B5563">This week’s UK news, events and a business to support — free every Sunday</span></span><b style="color:#057A44">→</b></a>${body}${CTA}</main>`,
  });
}

// 🏪 under SEO Blog articles: trusted Nigerian businesses from the matching directory category
async function dirBox(slug) {
  if (!slug) return '';
  try {
    const D = await require('./dirsite')._t.data(), c = D.cats.get(slug); if (!c || !c.list.length) return '';
    const list = c.list.slice().sort((x, y) => (y.featured ? 1 : 0) - (x.featured ? 1 : 0) || (Math.random() - 0.5)).slice(0, 3);
    return `<section class="dbox"><h2>🏪 Find trusted Nigerian ${esc(c.name.toLowerCase())} near you</h2><div class="dgrid">${list.map(b => `<a class="dcard" href="/biz/${encodeURIComponent(b.slug)}">${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy">` : '<span class="dph">🏪</span>'}<b>${esc(b.name)}</b><small>${esc(b.loc || 'United Kingdom')}${b.featured ? ' · ⭐ Featured' : ''}</small></a>`).join('')}</div><a class="btn" href="/directory/${esc(c.slug)}">See all ${c.list.length} ${esc(c.name.toLowerCase())} →</a></section>`;
  } catch (_) { return ''; }
}

// ⭐ Featured businesses carousel under every article — a fresh order on every visit
async function featBox() {
  try {
    const D = await require('./dirsite')._t.data(), list = D.items.filter(b => b.featured);
    if (!list.length) return '';
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const town = b => (b._town ? String(b.loc).toLowerCase().replace(/\b\w/g, m => m.toUpperCase()) : 'United Kingdom');
    return `<section class="fbx" aria-label="Featured businesses"><div class="fbh"><h2>⭐ Featured Nigerian businesses</h2><div class="fbb"><button type="button" id="fbP" aria-label="Previous">‹</button><button type="button" id="fbN" aria-label="Next">›</button></div></div>
<div class="fbt" id="fbT">${list.map(b => `<a class="fbc" href="/biz/${encodeURIComponent(b.slug)}">${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy">` : '<span class="fbph">🏪</span>'}<span class="fbi"><b>${esc(b.name)}</b><small>${esc(b._cat ? b._cat.name : '')}${b._cat ? ' · ' : ''}${esc(town(b))}</small>${b.verified ? '<em>✓ Verified by Auntie Tobi</em>' : ''}<span class="fbv">View business →</span></span></a>`).join('')}</div>
<a class="fball" href="/directory/featured">See all featured businesses →</a></section><script>${FEAT_JS}</script>`;
  } catch (_) { return ''; }
}

// 📷 the article's photo gallery (added in HQ or by the business); tap a photo to open it full size
function galleryHtml(a) {
  const g = (a.gallery || []).filter(x => x && x.imgId); if (!g.length) return '';
  const src = id => `/.netlify/functions/app-content?img=${encodeURIComponent(id)}`;
  return `<section class="gal"><h2>📷 Photos</h2><div class="galg">${g.map(x => `<figure><a href="${src(x.imgId)}" target="_blank" rel="noopener"><img src="${src(x.imgId)}" alt="${esc(x.cap || a.title)}" loading="lazy"></a>${x.cap ? `<figcaption>${esc(x.cap)}</figcaption>` : ''}</figure>`).join('')}</div></section>`;
}

// 📞 under a ⭐ Spotlight business blog: how to contact that business
async function bizBox(slug) {
  if (!slug) return '';
  try {
    const D = await require('./dirsite')._t.data(), b = D.items.find(x => x.slug === slug); if (!b) return '';
    const wa = b.wa ? `https://wa.me/${b.wa}?text=${encodeURIComponent(`Hi ${b.name}, I read about you on Auntie Tobi 💚`)}` : '';
    const btn = (h, t, c) => `<a class="cbtn" style="background:${c}" href="${esc(h)}" target="_blank" rel="noopener">${t}</a>`;
    return `<section class="cbox">${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy">` : ''}<div><h2>📞 Contact ${esc(b.name)}</h2><p>${esc([(b._cat && b._cat.name) || b.cat, b.loc].filter(Boolean).join(' · '))}${b.verified ? ' · ✅ Checked by Auntie Tobi' : ''}</p><div class="cbtns">` +
      (wa ? btn(wa, '💬 WhatsApp', '#25D366') : '') + (b.ig ? btn(`https://instagram.com/${encodeURIComponent(b.ig)}`, '📸 Instagram', '#C13584') : '') + (b.website ? btn(b.website, '🌐 Website', '#2563EB') : '') +
      `<a class="cbtn" style="background:#102A43" href="/biz/${encodeURIComponent(b.slug)}">💚 See them on Auntie Tobi</a></div></div></section>`;
  } catch (_) { return ''; }
}

// 🗺️ /articles-sitemap.xml — every live article (and the copied old blog posts) for Google
function sitemap(articles) {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const urls = [`<url><loc>${SITE}/articles</loc><changefreq>daily</changefreq></url>`].concat(articles.filter(a => a.slug && !a.href || (a.href && a.href.startsWith('/articles/')))
    .map(a => `<url><loc>${x(SITE + href(a))}</loc>${a.updatedAt || a.publishedAt ? `<lastmod>${x(String(a.updatedAt || a.publishedAt).slice(0, 10))}</lastmod>` : ''}</url>`));
  return { statusCode: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, max-age=600' },
    body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>` };
}

function article(a, articles, extra) {
  const url = `${SITE}${href(a)}`;
  const others = articles.filter(x => x.slug !== a.slug);
  const related = [...others.filter(x => x.category === a.category), ...others.filter(x => x.category !== a.category)].slice(0, 3);
  const img = imgUrl(a);
  const wa = `https://wa.me/?text=${encodeURIComponent(`${a.title}\n${url}`)}`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.title.slice(0, 110), description: a.summary, datePublished: a.publishedAt, dateModified: a.updatedAt || a.publishedAt,
    author: { '@type': 'Organization', name: 'Auntie Tobi', url: SITE }, publisher: { '@type': 'Organization', name: 'Auntie Tobi', logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` } },
    mainEntityOfPage: url, ...(img ? { image: `${SITE}${img}` } : {}) };
  const seo = a.seo || {}, faq = (seo.faq || []).filter(f => f.q && f.a);
  // 📝 SEO Blog articles: Google title/description, and the FAQ as FAQ markup
  const ld = faq.length >= 2 ? [jsonld, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : jsonld;
  return page({
    title: `${seo.metaTitle || a.title} — Auntie Tobi`, desc: seo.metaDesc || a.summary, canonical: url, image: img, jsonld: ld,
    main: `<article class="art">
<div class="crumb"><a href="/articles">Articles</a> › <a href="/articles?c=${encodeURIComponent(a.category || 'News')}">${esc(a.category || 'News')}</a></div>
<div class="sheet">
${img ? `<div class="sheet-img"><img src="${esc(img)}" alt=""></div>` : ''}
<div class="sheet-in">
<h1>${esc(a.title)}</h1>
<div class="sheet-meta">${esc(a.category || 'News')} · ${day(a.publishedAt)} · ${readMins(a.html)} min read</div>
<div class="body">${a.html || ''}</div>
${a.link ? `<a class="sheet-link" href="${esc(a.link)}" target="_blank" rel="noopener">${esc(a.linkText || 'Find out more')} →</a>` : ''}
<div class="sheet-btns"><a class="b-share" href="${esc(wa)}" target="_blank" rel="noopener">📤 Share</a><a class="b-app" href="${a.old ? '/app' : '/blog/' + encodeURIComponent(a.slug)}">📱 Open in app</a></div>
</div></div>
</article>
<section class="more">${extra || ''}${related.length ? `<h2>More from Auntie Tobi</h2><div class="grid">${related.map(card).join('')}</div>` : ''}${CTA}</section>`,
  });
}

function notFound() {
  return respond(404, page({ title: 'Article not found — Auntie Tobi', desc: '', canonical: `${SITE}/articles`,
    main: `<main class="wrap"><div class="empty" style="margin-top:40px"><h2 style="color:var(--ink);margin-bottom:8px">This article isn’t available</h2><p>It may have been moved or taken down.</p><p style="margin-top:16px"><a class="btn" href="/articles">See all articles →</a></p></div></main>` }));
}

// 📣 adverts chosen in HQ → 🌐 Website → Adverts (📰 Articles): above or below the article / the list
async function withAds(html, isArticle) {
  let ad; try { ad = await require('./dirsite').adsFor('articles'); } catch (e) { ad = null; }
  if (!ad || !ad.html) return html;
  const put = (h, mark, after) => { const i = h.indexOf(mark); return i < 0 ? h : after ? h.slice(0, i + mark.length) + ad.html + h.slice(i + mark.length) : h.slice(0, i) + ad.html + h.slice(i); };
  if (isArticle) return ad.pos === 'top' ? put(html, '<div class="sheet">', false) : put(html, '<section class="more">', false);
  if (ad.pos === 'top') { const i = html.indexOf('<nav class="cats">'), j = i < 0 ? -1 : html.indexOf('</nav>', i); return j < 0 ? html : html.slice(0, j + 6) + ad.html + html.slice(j + 6); }
  return put(html, `${CTA}</main>`, false);
}

exports.handler = core.handler(async (ctx) => {
  if (ctx.event.httpMethod !== 'GET' && ctx.event.httpMethod !== 'HEAD') throw new core.HttpError(405, 'method_not_allowed');
  const q = ctx.event.queryStringParameters || {};
  CH = await require('./dirsite').chromeParts().catch(e => { console.error('[articles] shared menu', e && e.message); return null; });
  if (q.map || /articles-sitemap\.xml$/.test(String(ctx.event.path || ''))) { const f = await apppub.publicFeed(); return sitemap([...(f.articles || []), ...(await oldPosts())]); }
  const fromPath = (String(ctx.event.path || '').match(/^\/articles\/([^/?#]+)/) || [])[1] || '';
  let slug = String(q.s || fromPath || '').slice(0, 220);   // old blog posts have long names
  try { slug = decodeURIComponent(slug); } catch (e) { slug = ''; }
  const feed = await apppub.publicFeed();
  const articles = feed.articles || [];
  const olds = await oldPosts();
  if (slug) {
    let a = articles.find(x => x.slug === slug);
    if (!a && slug.startsWith('old-')) {   // 📰 an old directory blog post, copied into Auntie Tobi
      const o = olds.find(x => x.have && x.key === require('../oldblog').key(slug.slice(4))), rec = o && await require('../oldblog').get(o.key);
      if (rec) a = Object.assign({}, o, { html: rec.html });
    }
    if (!a) return notFound();
    const all = [...articles, ...olds].sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
    return respond(200, await withAds(article(a, all, galleryHtml(a) + (await bizBox(a.seo && a.seo.biz)) + (await dirBox(a.seo && a.seo.dirCat)) + (await featBox())), true));
  }
  const cat = FILTERS.includes(q.c) ? q.c : '';
  const all = [...articles, ...olds].sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
  return respond(200, await withAds(home(all, cat), false));
}, { allowGet: true });

// for tests
exports._render = { home, article };
