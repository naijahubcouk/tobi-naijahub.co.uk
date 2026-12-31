'use strict';
/*
 * Public website blog built from the articles published in Auntie Tobi HQ ("Publish to App").
 *   GET /articles               → blog home (all articles, newest first)
 *   GET /articles/category/<cat>  → one category (old ?c=<Category> links 301 here) · /articles/<yyyy>/<mm> monthly archive · …/page/<n> · ?q= search
 *   GET /articles/<slug>        → one article page
 * (→ /.netlify/functions/articles?s=<slug> by a rewrite in _redirects)
 * Server-rendered website pages (desktop + phone), no scripts. Article text is already escaped by apppub.toHtml.
 */
const core = require('../core');
const apppub = require('../apppub');
// Older posts from the directory blog (directory.auntietobi.co.uk/blog) — listed here and linked to their existing pages.
let OLD = [];
try { OLD = require('../../../../blog-posts.json'); } catch (_) { OLD = []; }

const SITE = 'https://auntietobi.co.uk';
const DIRECTORY = 'https://directory.auntietobi.co.uk';   // old website — only for blog posts not copied yet
const DIR_PAGE = '/directory';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// ⭐ the Featured businesses carousel's little script (mixes the order on every visit, slides on its own) — allowed by its hash only
const FEAT_JS = "(function(){var t=document.getElementById('fbT');if(!t)return;var c=[].slice.call(t.children);for(var i=c.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var k=c[i];c[i]=c[j];c[j]=k;}c.forEach(function(x){t.appendChild(x)});var go=function(d){var w=t.children[0]?t.children[0].getBoundingClientRect().width+14:300;var end=t.scrollLeft+t.clientWidth>=t.scrollWidth-4;t.scrollTo({left:d>0&&end?0:t.scrollLeft+d*w,behavior:'smooth'})};var p=document.getElementById('fbP'),n=document.getElementById('fbN');if(p)p.onclick=function(){go(-1)};if(n)n.onclick=function(){go(1)};var hold=false;['mouseenter','touchstart','focusin'].forEach(function(e){t.addEventListener(e,function(){hold=true},{passive:true})});['mouseleave','touchend','focusout'].forEach(function(e){t.addEventListener(e,function(){setTimeout(function(){hold=false},3000)},{passive:true})});if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))setInterval(function(){if(!hold&&!document.hidden)go(1)},4000)})();";
const FEAT_HASH = require('crypto').createHash('sha256').update(FEAT_JS).digest('base64');
const CSP = "default-src 'none'; script-src 'sha256-" + FEAT_HASH + "' 'self' https://www.googletagmanager.com; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; img-src 'self' data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
const CAT_EMOJI = { News: '📰', Immigration: '🛂', Money: '💷', Housing: '🏠', Lifestyle: '✨', Business: '💼', 'Did You Know': '💡', Travel: '✈️', Family: '👨‍👩‍👧', Health: '🩺', Education: '🎓', Food: '🍲', Jobs: '🧑🏾‍💼' };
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
.mvbox{background:#F3FAF6;border:1px solid #CFE3D8;border-radius:16px;padding:18px 20px;margin:26px 0}.mvbox h2{margin:0 0 10px;font-size:19px;color:#0F1E36}.mvlist{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin:0 0 12px}.mvlist a{display:block;background:#fff;border:1px solid #DDEBE2;border-radius:12px;padding:10px 12px;font-weight:800;color:#0F1E36;text-decoration:none}.mvlist a:hover{border-color:#057A44;color:#057A44}.mvhub h1{margin:6px 0 8px}.mvhub h2{margin:24px 0 10px;font-size:19px}.mvsub{color:#4B5563;max-width:720px}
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
.alay{display:grid;grid-template-columns:270px minmax(0,1fr);gap:26px;align-items:start;margin-top:8px}.alay .grid{grid-template-columns:repeat(2,minmax(0,1fr))}.alay .feat{margin-top:6px}
.aside{position:sticky;top:14px;display:grid;grid-template-columns:minmax(0,1fr);gap:14px;max-height:calc(100vh - 28px);overflow:auto;scrollbar-width:thin;padding-bottom:6px}
.asq{display:flex;gap:6px}.asq input{flex:1;min-width:0;width:100%;border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;font:inherit;font-size:14.5px;background:#fff}.asq input:focus{outline:none;border-color:var(--green)}.asq button{border:0;border-radius:12px;background:var(--green);color:#fff;width:44px;font-size:16px;cursor:pointer}
.asb{background:#fff;border:1px solid var(--line);border-radius:18px;padding:12px}.asb h3{margin:2px 6px 8px;font-size:16px;color:var(--ink)}
.asi{display:flex;gap:10px;align-items:center;padding:7px 8px;border-radius:12px;text-decoration:none;color:var(--ink);font-weight:600;font-size:14.5px}.asi:hover{background:#F0FDF4}
.asic{flex:none;width:30px;height:30px;border-radius:50%;background:#F0FDF4;display:flex;align-items:center;justify-content:center;font-size:15px}.asn{flex:1;min-width:0}.asi small,.asy summary small{flex:none;background:#F1F5F9;color:#475569;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:700}
.asi.on{background:var(--green);color:#fff}.asi.on .asic{background:#fff}.asi.on small{background:rgba(255,255,255,.22);color:#fff}
.asy summary{display:flex;justify-content:space-between;align-items:center;cursor:pointer;padding:8px;border-radius:12px;list-style:none;font-size:15px}.asy summary::-webkit-details-marker{display:none}.asy summary b::before{content:'▸ ';color:var(--muted)}.asy[open] summary b::before{content:'▾ '}.asy summary:hover{background:#F8FAFC}.asy .asi{padding-left:16px}.asnone{margin:6px;color:var(--muted);font-size:14px}
.asm{display:none}
.pgr{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;margin:0 0 36px}.pgr a,.pgr b,.pgr span{min-width:40px;height:40px;padding:0 12px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font-weight:700;text-decoration:none;font-size:14.5px}.pgr a{background:#fff;border:1px solid var(--line);color:var(--ink)}.pgr a:hover{border-color:var(--green)}.pgr b{background:var(--green);color:#fff}.pgr span{color:var(--muted)}
.prvnx{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:0 0 26px}.prvnx a{display:block;background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px 16px;text-decoration:none;color:var(--ink)}.prvnx a:hover{border-color:var(--green)}.prvnx small{display:block;color:var(--green);font-weight:800;font-size:12.5px;margin-bottom:4px}.prvnx b{font-size:15px;line-height:1.35}.prvnx .nx{text-align:right}
.mhd{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.mhd a{color:var(--green);font-weight:800;text-decoration:none;white-space:nowrap}
@media (max-width:900px){.alay{grid-template-columns:minmax(0,1fr)}.aside{display:none}.asm{display:block;margin:4px 0 6px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:4px 12px}.asm>summary{cursor:pointer;font-weight:800;padding:10px 0;list-style:none}.asm>summary::-webkit-details-marker{display:none}.asm[open]{padding-bottom:12px}.asm .asb{border:0;padding:6px 0}.prvnx{grid-template-columns:1fr}.prvnx .nx{text-align:left}}
@media (max-width:640px){.alay .grid{grid-template-columns:1fr}}
@media (min-width:901px){.cats{display:none}}
.evg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin:10px 0 28px}.alay .evg{grid-template-columns:repeat(2,minmax(0,1fr))}.more .evg{grid-template-columns:repeat(3,minmax(0,1fr))}
.evk{display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;text-decoration:none;color:var(--ink);transition:transform .15s,box-shadow .15s}.evk:hover{transform:translateY(-2px);box-shadow:0 14px 30px -18px rgba(2,8,23,.35)}
.evp{position:relative;aspect-ratio:4/3;background:#FFF4D6;display:flex;align-items:center;justify-content:center;font-size:52px;overflow:hidden}.evp img{width:100%;height:100%;object-fit:cover}
.evb{position:absolute;left:12px;top:12px;background:#fff;border-radius:12px;padding:6px 11px;text-align:center;line-height:1;box-shadow:0 6px 14px -6px rgba(2,8,23,.35);display:flex;flex-direction:column;gap:3px}.evb b{display:block;font-size:22px;line-height:1;color:var(--ink);margin:0}.evb small{display:block;margin:0;line-height:1;font-size:11.5px;font-weight:800;color:#B42318;text-transform:uppercase;letter-spacing:.05em}
.evw{display:inline-block;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:800}.evp .evw{position:absolute;right:12px;top:12px}.evw.hot{background:#DC2626;color:#fff}.evw.wk{background:#D4AF37;color:#102A43}.evw.end{background:#475569;color:#fff}
.evx{padding:14px 16px 16px}.evx h3{margin:0 0 8px;font-size:17px;line-height:1.3}.evx p{margin:2px 0;color:#475569;font-size:14px}
.evk.past .evp img,.evk.past .evp>span:first-child{filter:grayscale(.85);opacity:.75}.evk.past .evx h3{color:#64748B}
.evm{font-size:21px;margin:18px 0 4px;color:var(--ink)}.evpn{margin:0;color:var(--muted);font-size:14.5px}
.evcta{display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:#102A43;color:#fff;border-radius:20px;padding:20px 22px;margin:10px 0 40px}.evcta div{flex:1;min-width:240px}.evcta b{display:block;font-size:18px}.evcta span{color:#BCCCDC;font-size:14.5px}.evcta .btn{background:#D4AF37;color:#102A43}.evcta .btn.ghost{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.4)}
.evd{padding-top:18px}.evend{background:#F1F5F9;border:1px solid #CBD5E1;border-radius:14px;padding:12px 16px;margin:6px 0 16px;color:#334155}.evend a{color:var(--green);font-weight:800}
.evtop{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:28px;align-items:start;margin:8px 0 26px}.evtop.past .evfl img{filter:grayscale(.6)}
.evfl img{width:100%;border-radius:18px;border:1px solid var(--line);display:block;background:#fff}.evfe{aspect-ratio:4/5;border-radius:18px;background:#FFF4D6;display:flex;align-items:center;justify-content:center;font-size:90px}
.evinf h1{font-size:34px;line-height:1.15;margin:8px 0 16px;color:var(--ink)}.evrow{display:flex;gap:12px;margin:0 0 14px;font-size:16px;color:#334155}.evrow>span{font-size:22px}.evrow a{color:var(--green);font-weight:700}
.evbtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}.evbtns .btn{font-size:14.5px}.btn.ghost{background:#fff;color:var(--ink);border:1.5px solid var(--line)}
@media (max-width:900px){.evg,.more .evg{grid-template-columns:repeat(2,minmax(0,1fr))}.evtop{grid-template-columns:minmax(0,1fr)}.evinf h1{font-size:27px}}
@media (max-width:560px){.evg,.alay .evg,.more .evg{grid-template-columns:minmax(0,1fr)}}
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
.artlay{max-width:1160px;margin:0 auto;padding:34px 20px 20px;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:30px;align-items:start}
.artlay .art{max-width:none;margin:0;padding:0}
.artside{top:84px}
.asapp{background:linear-gradient(160deg,#057A44,#0B5E37);color:#fff;border:0}.asapp h3{color:#fff}.asapp p{margin:0 0 12px;font-size:14px;line-height:1.5;opacity:.95}
.asbtn{display:block;text-align:center;background:#FFB81C;color:#0F1E36;font-weight:800;text-decoration:none;padding:11px;border-radius:10px}
.aslt{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #EEF0F3;text-decoration:none;color:#0F1E36;font-size:14px;font-weight:700;line-height:1.35}.aslt:first-of-type{border-top:0}
.aslt img,.aslt .asem{width:58px;height:44px;border-radius:8px;object-fit:cover;flex:none;background:#F1EFEA;display:flex;align-items:center;justify-content:center;font-size:20px}
.aslt span:last-child{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
@media (max-width:1000px){.artlay{grid-template-columns:minmax(0,1fr);max-width:780px}.artside{display:none}}
@media (max-width:620px){.artlay{padding:18px 12px 10px}}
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
.body .at-rec{background:#FFFBEB;border:2px solid #D4AF37;border-radius:16px;padding:6px 16px 8px;margin:22px 0}.body .at-rec h2{margin-top:12px}.body .at-rec ul{margin:6px 0 8px}
.body .at-says{background:#E8F5EE;border:1px solid #CFEBDB;border-radius:16px;padding:6px 16px 4px;margin:20px 0}
.body .at-says h3{color:#057A44;margin-top:12px}
.body .at-cta{background:#F6F4EE;border-radius:12px;padding:10px 14px;margin:8px 0;font-weight:600;font-size:17.5px}
.body .at-fact{font-size:15.0px;color:#6B7280;border-top:1px solid #E5E0D2;padding-top:12px;margin-top:20px;font-style:italic}
.body hr{border:0;border-top:1px dashed #D8D2C2;margin:22px 0}
.body ol li{font-size:18.5px;line-height:1.65;margin-bottom:10px}
.sheet{background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 6px 28px rgba(15,30,54,.08);border:1px solid var(--line)}
.sheet-img img{display:block;width:100%;max-height:460px;object-fit:contain;background:#EEF0F3}
.sheet-in{padding:26px 32px 28px}
.sheet h1{font-size:34px;line-height:1.3;font-weight:700;color:#0F1E36;margin:0 0 8px;letter-spacing:0}
.b-save{font:inherit;cursor:pointer}.sheet-btns .b-save{background:#fff;color:#057A44;border:1.5px solid #057A44}.sheet-btns .b-save.on{background:#E8F5EE}
.svpage{max-width:780px;margin:0 auto;padding:0 20px 30px}.svpage h1{margin:10px 0 4px}.svsub{color:#6B7280;margin:0 0 16px}.svrow{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:12px 14px;margin-bottom:10px}.svrow a{flex:1;text-decoration:none;color:inherit;display:grid;gap:3px}.svrow b{color:#0F1E36}.svrow span{color:#4B5563;font-size:14px}.svrow small{color:#9CA3AF}.svrow button{background:none;border:0;font-size:18px;color:#9CA3AF;cursor:pointer}.svnone{color:#6B7280}
.savedlink{display:inline-flex;align-items:center;gap:4px;font-weight:800;color:#057A44;text-decoration:none;border:1.5px solid #CFE3D8;background:#F3FAF6;border-radius:999px;padding:6px 13px;font-size:14px;margin:10px 0 0}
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
.sheet-btns a,.sheet-btns .b-save{flex:1;text-align:center;text-decoration:none;font-weight:700;font-size:15px;padding:13px;border-radius:12px}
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
.cbox{display:flex;gap:18px;align-items:center;margin:22px 0;padding:20px;border:2px solid #D4AF37;border-radius:18px;background:#FFFBEB}.cbox img{width:110px;height:110px;border-radius:14px;object-fit:cover;flex:none}.cbox h2{margin:0 0 4px;font-size:21px}.cbox p{margin:0 0 12px;color:#64748B}
.cbtns{display:flex;gap:8px;flex-wrap:wrap}.body .cbtn,.body .cbtn:visited{color:#fff !important;text-decoration:none !important}.body .cbox h2{margin-top:0}.cbtn{display:inline-flex;align-items:center;padding:10px 16px;border-radius:10px;color:#fff;font-weight:700;text-decoration:none;font-size:14.5px}@media(max-width:640px){.cbox{flex-direction:column;align-items:flex-start}}
.fbx{margin:0 0 28px;padding:20px;border-radius:18px;background:#fff;color:#0F1E36;border:1px solid #E6E2D8}.fbh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}.fbh h2{margin:0;font-size:20px;color:#0F1E36}
.fbb{display:flex;gap:6px}.fbb button{width:36px;height:36px;border-radius:50%;border:1px solid #E6E2D8;background:#F7F5EF;color:#0F1E36;font-size:22px;line-height:1;cursor:pointer}.fbb button:hover{background:#D4AF37;color:#102A43}
.fbt{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding-bottom:2px}.fbt::-webkit-scrollbar{display:none}
.fbc{flex:0 0 calc((100% - 28px)/3);scroll-snap-align:start;background:#fff;border:1px solid #E6E2D8;border-radius:14px;overflow:hidden;text-decoration:none;color:#0F1E36;display:flex;flex-direction:column}
.fbc img,.fbph{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:4/3;object-fit:cover;background:#ECFDF5;font-size:36px}
.fbi{display:flex;flex-direction:column;gap:3px;padding:10px 12px 12px;flex:1}.fbi b{font-size:15px;line-height:1.25}.fbi small{color:#64748B;font-size:12.5px}.fbi em{font-style:normal;font-size:12px;font-weight:700;color:#057A44}.fbv{margin-top:auto;padding-top:6px;font-weight:800;font-size:13px;color:#057A44}
.fball{display:inline-block;margin-top:12px;color:#057A44;font-weight:800;text-decoration:none}
@media(max-width:640px){.fbc{flex-basis:78%}}
.dbox{margin:0 0 28px;padding:22px;border:1px solid #E2E8F0;border-radius:18px;background:#F8FAFC}.dbox h2{margin:0 0 14px;font-size:20px}.dgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}.dcard{display:block;background:#fff;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;text-decoration:none;color:#0F1E36}.dcard img,.dph{display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:4/3;object-fit:cover;background:#ECFDF5;font-size:34px}.dcard b{display:block;padding:8px 10px 0;font-size:14.5px}.dcard small{display:block;padding:0 10px 10px;color:#64748B;font-size:12.5px}@media(min-width:641px){.dgrid.bizcta{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:640px){.dgrid{grid-template-columns:1fr 1fr}}`;

// 🧭 the website's shared menu + footer (from dirsite.js), loaded at the start of each request
let CH = null;
// this page's old header/footer styles are dropped so they can't mix with the shared ones
const CSS_PAGE = CSS.replace(/(^|[}\n])\s*\.(hdr|brand|nav|foot)\b[^{}]*\{[^{}]*\}/g, '$1');
function page({ title, desc, canonical, image, jsonld, main, noindex }) {
  const og = image ? `${SITE}${image}` : `${SITE}/icon-512.png`;
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}">${noindex ? '<meta name="robots" content="noindex,follow">' : ''}
<meta property="og:type" content="${jsonld ? 'article' : 'website'}"><meta property="og:site_name" content="Auntie Tobi"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}"><meta name="theme-color" content="#0F1E36"><link rel="icon" href="/favicon-32x32.png"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
${CH ? `<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet"><style>${CSS_PAGE}${CH.css}</style></head><body>
${CH.header}
${main}
${CH.footer}
<script src="/site-stats.js?v=20261219b" defer></script><script src="/article-extras.js?v=20261223sh" defer></script>
</body></html>` : `<style>${CSS}</style></head><body>
<header class="hdr"><div class="wrap"><a class="brand" href="/articles"><img src="/icon-192.png" alt="">Auntie Tobi</a>
<nav class="nav"><a href="${DIR_PAGE}">Directory</a><a class="on" href="/articles">Articles</a><a href="/events">Events</a><a class="app" href="/app">Get the app</a></nav></div></header>
${main}
<footer class="foot"><div class="wrap"><span>© ${new Date().getFullYear()} Auntie Tobi · Helping Nigerians in the UK live, work and thrive</span><nav><a href="${DIR_PAGE}">Directory</a><a href="/articles">Articles</a><a href="/business-club">Business Club</a><a href="/app">Auntie Tobi app</a></nav></div></footer>
<script src="/site-stats.js?v=20261219b" defer></script><script src="/article-extras.js?v=20261223sh" defer></script>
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

// 🗂️ categories + 📅 archives + 🔎 search + pages of 24 — /articles, /articles/category/<cat>, /articles/<yyyy>/<mm>, …/page/<n>, ?q=
const PER = 24;
const CAT_ICONS = { 'News': '📰', 'Events': '🎉', 'Important Deadlines': '⏰', 'Immigration': '🛂', 'Money': '💷', 'Housing': '🏠', 'Lifestyle': '🌿', 'Business': '💼', 'Did You Know': '💡', 'Travel': '✈️', 'Family': '👪', 'Health': '🩺', 'Education': '🎓', 'Food': '🍲', 'Jobs': '🧑🏾‍💼' };
const CAT_INTRO = { 'News': 'The latest UK news that matters to Nigerians living in the UK — explained simply.', 'Events': 'Nigerian events, parties and community gatherings across the UK.',
  'Important Deadlines': 'Dates you must not miss — applications, payments and rule changes.', 'Money': 'Bills, benefits, tax, saving and sending money home — practical money help for Nigerians in the UK.',
  'Housing': 'Renting, buying, council housing and your rights as a tenant in the UK.', 'Lifestyle': 'Everyday life in the UK — culture, community and making it feel like home.',
  'Immigration': 'Visas, ILR, citizenship, Life in the UK test and passports — UK immigration explained simply for Nigerians.', 'Business': 'Nigerian businesses in the UK — guides, spotlights and help to grow.', 'Did You Know': 'Quick, useful UK facts every Nigerian should know.', 'Travel': 'Travelling between the UK and Nigeria — passports, visas, flights and tips.',
  'Family': 'Children, schools, parenting and family life in the UK.', 'Health': 'Using the NHS, GPs, health and wellbeing in the UK.', 'Education': 'Schools, universities, courses and qualifications in the UK.',
  'Food': 'Nigerian food in the UK — where to buy it, cook it and enjoy it.', 'Jobs': 'Finding work, your rights at work and building your career in the UK.' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const catSlug = c => String(c || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const catOf = a => a.category || 'News';
const catUrl = c => `/articles/category/${catSlug(c)}`;
const ymOf = a => String(a.publishedAt || '').slice(0, 7);
const ymName = ym => `${MONTHS[+ym.slice(5, 7) - 1] || ''} ${ym.slice(0, 4)}`;

function sideBox(articles, cat, ym, q) {
  const n = {}; articles.forEach(a => { n[catOf(a)] = (n[catOf(a)] || 0) + 1; });
  const cats = FILTERS.filter(c => n[c]).concat(Object.keys(n).filter(c => !FILTERS.includes(c)));
  const years = {}; articles.forEach(a => { const y = ymOf(a); if (/^\d{4}-\d{2}$/.test(y)) { (years[y.slice(0, 4)] = years[y.slice(0, 4)] || {})[y] = (years[y.slice(0, 4)][y] || 0) + 1; } });
  const it = (h, ic, label, count, on) => `<a class="asi${on ? ' on' : ''}" href="${h}"${on ? ' aria-current="page"' : ''}><span class="asic">${ic}</span><span class="asn">${esc(label)}</span><small>${count}</small></a>`;
  const curY = (ym || '').slice(0, 4) || Object.keys(years).sort().reverse()[0];
  return `<form class="asq" action="/articles" method="get" role="search"><input type="search" name="q" value="${esc(q || '')}" placeholder="Search articles…" aria-label="Search articles"><button type="submit" aria-label="Search">🔎</button></form>
<div class="asb"><h3>🗂️ Categories</h3>${it('/articles', '📚', 'All articles', articles.length, !cat && !ym && !q)}${cats.map(c => it(catUrl(c), CAT_ICONS[c] || '📄', c, n[c], c === cat)).join('')}</div>
<div class="asb"><h3>📅 Archives</h3>${Object.keys(years).sort().reverse().map(y => { const ms = Object.keys(years[y]).sort().reverse(), tot = ms.reduce((s, m) => s + years[y][m], 0);
    return `<details class="asy"${y === curY ? ' open' : ''}><summary><b>${y}</b><small>${tot}</small></summary>${ms.map(m => it(`/articles/${m.slice(0, 4)}/${m.slice(5, 7)}`, '🗓️', MONTHS[+m.slice(5, 7) - 1], years[y][m], m === ym)).join('')}</details>`; }).join('') || '<p class="asnone">No articles yet</p>'}</div>`;
}
function pager(base, p, pages, extra) {
  if (pages <= 1) return '';
  const u = n => (n === 1 ? base : `${base.replace(/\/$/, '')}/page/${n}`) + (extra || '');
  const nums = []; for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - p) <= 2) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…');
  return `<nav class="pgr" aria-label="Pages">${p > 1 ? `<a href="${u(p - 1)}" rel="prev">‹ Newer</a>` : ''}${nums.map(n => (n === '…' ? '<span>…</span>' : n === p ? `<b aria-current="page">${n}</b>` : `<a href="${u(n)}">${n}</a>`)).join('')}${p < pages ? `<a href="${u(p + 1)}" rel="next">Older ›</a>` : ''}</nav>`;
}
function home(articles, cat, opts) {
  opts = opts || {};
  const ym = opts.ym || '', q = String(opts.q || '').trim().slice(0, 80), words = q.toLowerCase().split(/\s+/).filter(Boolean);
  let list = articles;
  if (cat) list = list.filter(a => catOf(a) === cat);
  if (ym) list = list.filter(a => ymOf(a) === ym);
  if (words.length) list = list.filter(a => { const t = `${a.title} ${a.summary} ${catOf(a)}`.toLowerCase(); return words.every(w => t.includes(w)); });
  const pages = Math.max(1, Math.ceil(list.length / PER)), p = Math.min(Math.max(1, opts.p || 1), pages);
  const base = cat ? catUrl(cat) : ym ? `/articles/${ym.slice(0, 4)}/${ym.slice(5, 7)}` : '/articles';
  const shown = list.slice((p - 1) * PER, p * PER), plain = !cat && !ym && !q && p === 1;
  let body;
  if (!list.length) body = `<div class="empty">${q ? `Nothing found for “${esc(q)}” — try other words, or browse the categories.` : 'No articles here yet — check back soon 💚'}</div>`;
  else {
    const [f, ...rest] = plain ? shown : [null, ...shown];
    body = (f ? `<a class="feat" href="${href(f)}">${thumb(f)}<div class="tx"><span class="chip gold">Latest</span><h2>${esc(f.title)}</h2><p class="ex">${esc(f.summary)}</p><span class="meta">${day(f.publishedAt)} · Auntie Tobi</span></div></a>` : '')
      + (rest.length ? `<div class="grid">${rest.map(card).join('')}</div>` : '') + pager(base, p, pages, q ? `?q=${encodeURIComponent(q)}` : '');
  }
  const head = q ? `Search: “${q}”` : cat ? `${CAT_ICONS[cat] || ''} ${cat}`.trim() : ym ? `${ymName(ym)}` : 'News, guides and stories for Nigerians in the UK';
  const desc = q ? `Auntie Tobi articles about “${q}”.` : cat ? (CAT_INTRO[cat] || `${cat} articles for Nigerians in the UK.`) : ym ? `Everything Auntie Tobi published in ${ymName(ym)} — news, guides and stories for Nigerians in the UK.`
    : 'Practical help with money, housing, jobs and everyday life in the UK — plus the latest events and businesses in the Nigerian community.';
  const title = (q ? `Search “${q}” — Auntie Tobi articles` : cat ? `${cat} — articles for Nigerians in the UK | Auntie Tobi` : ym ? `${ymName(ym)} articles — Auntie Tobi` : 'Articles — News, guides and stories for Nigerians in the UK | Auntie Tobi') + (p > 1 ? ` (page ${p})` : '');
  const chips = ['All'].concat(FILTERS.filter(c => articles.some(a => catOf(a) === c))).map(c => { const on = c === 'All' ? !cat && !ym && !q : c === cat; return `<a class="${on ? 'on' : ''}" href="${c === 'All' ? '/articles' : catUrl(c)}">${c === 'All' ? '' : (CAT_ICONS[c] || '') + ' '}${esc(c)}</a>`; }).join('');
  const side = sideBox(articles, cat, ym, q);
  return page({
    title, desc, canonical: `${SITE}${q ? '/articles' : base}${p > 1 && !q ? '/page/' + p : ''}`, noindex: !!q,
    main: `<section class="hero"><div class="wrap"><div class="eyebrow">${cat || ym || q ? '<a href="/articles" style="color:inherit">Auntie Tobi Articles</a>' : 'Auntie Tobi Articles'}</div><h1>${esc(head)}</h1><p>${esc(desc)}${list.length && (cat || ym || q) ? ` <b>${list.length} article${list.length === 1 ? '' : 's'}</b>` : ''}</p></div></section>
<main class="wrap"><nav class="cats">${chips}</nav><a class="savedlink" href="/articles/saved">🔖 Saved<span data-atsavedn></span></a><details class="asm"><summary>📅 Archives & search</summary>${side}</details>
<div class="alay"><aside class="aside">${side}</aside><div class="amain">${plain ? `<a href="/sunday-update" style="display:flex;align-items:center;gap:12px;background:#FFF4D6;border:1.5px solid #FFB81C;border-radius:14px;padding:12px 14px;margin:6px 0 14px;text-decoration:none;color:#0F1E36"><span style="font-size:24px">📰</span><span style="flex:1"><b style="display:block">Auntie Tobi’s Sunday Update</b><span style="font-size:13.5px;color:#4B5563">This week’s UK news, events and a business to support — free every Sunday</span></span><b style="color:#057A44">→</b></a>` : ''}${body}</div></div>${CTA}</main>`,
  });
}

// 🏪 under SEO Blog articles: trusted Nigerian businesses from the matching directory category
// 🏪 business posts: point readers to the directory (find a business / list yours free) — not on Business Spotlights or Moving to… guides
const BIZ_POST = /\b(business(es)?|side hustle|self[- ]employ|sole trader|limited company|start(ing)? up|startup|entrepreneur|freelanc|small business)\b/i;
function bizCta(a) {
  if (!a || (a.seo && (a.seo.biz || a.seo.series)) || a.category === 'News') return '';
  if (!(a.category === 'Business' || a.category === 'Jobs' || BIZ_POST.test(String(a.title || '')))) return '';
  return `<section class="dbox"><h2>🏪 Nigerian businesses on Auntie Tobi</h2><p style="margin:0 0 12px">Auntie Tobi has a free directory of Nigerian businesses across the UK — caterers, hair and makeup, tailors, food shops, photographers, accountants and more.</p><div class="dgrid bizcta"><a class="dcard" href="/directory" style="padding:6px 4px"><b>🔎 Find a Nigerian business</b><small>Search by town and category</small></a><a class="dcard" href="/add-business" style="padding:6px 4px"><b>➕ List your business free</b><small>Get found by Nigerians near you</small></a><a class="dcard" href="/directory/featured" style="padding:6px 4px"><b>⭐ Featured businesses</b><small>Trusted Business Club members</small></a><a class="dcard" href="/business-club" style="padding:6px 4px;border-color:#F5D27A;background:#FFFBEB"><b>🚀 Feature your business</b><small>Join the Auntie Tobi Business Club</small></a></div></section>`;
}
async function dirBox(slug) {
  if (!slug) return '';
  try {
    const D = await require('./dirsite')._t.data(), c = D.cats.get(slug); if (!c || !c.list.length) return '';
    const list = c.list.slice().sort((x, y) => (y.featured ? 1 : 0) - (x.featured ? 1 : 0) || (Math.random() - 0.5)).slice(0, 3);
    return `<section class="dbox"><h2>🏪 Find trusted Nigerian ${esc(c.name.toLowerCase())} near you</h2><div class="dgrid">${list.map(b => `<a class="dcard" href="/biz/${encodeURIComponent(b.slug)}">${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy">` : '<span class="dph">🏪</span>'}<b>${esc(b.name)}</b><small>${esc(b.loc || 'United Kingdom')}${b.featured ? ' · ⭐ Featured' : ''}</small></a>`).join('')}</div><a class="btn" href="/directory/${esc(c.slug)}">See all ${c.list.length} ${esc(c.name.toLowerCase())} →</a></section>`;
  } catch (_) { return ''; }
}

// ⭐ Featured businesses carousel under every article — a fresh order on every visit
// 📍 "Moving to…" series: the series page, and a box of nearby guides under each guide
function movingGuides(articles) {
  const mv = require('../movingto'), by = new Map();
  for (const a of articles) { const pl = mv.placeOfPost(a); if (pl && !by.has(pl)) by.set(pl, a); }
  return { mv, by };
}
function seriesBox(a, articles) {
  const { mv, by } = movingGuides(articles), pl = mv.placeOfPost(a); if (!pl) return '';
  const me = mv.byslug(pl), near = ((me && me.near) || []).map(s => by.get(s)).filter(Boolean);
  const same = me ? [...by.entries()].filter(([s, x]) => s !== pl && !near.includes(x) && (mv.byslug(s) || {}).region === me.region).map(([, x]) => x) : [];
  const list = near.concat(same).slice(0, 4);
  return `<section class="mvbox"><h2>📍 More “Moving to…” guides</h2>${list.length ? `<div class="mvlist">${list.map(x => `<a href="${href(x)}">${esc(String(x.title).replace(/ as a Nigerian.*$/i, ''))} →</a>`).join('')}</div>` : ''}<p><a class="btn" href="/articles/moving-to">See every town and city →</a></p></section>`;
}
function movingHub(articles) {
  const { mv, by } = movingGuides(articles), all = mv.PLACES.concat(mv.EXTRA);
  const groups = mv.REGIONS.map(r => ({ r, list: all.filter(p => p.region === r && by.has(p.slug)).sort((x, y) => x.name.localeCompare(y.name)) })).filter(g => g.list.length);
  const n = groups.reduce((k, g) => k + g.list.length, 0), canonical = `${SITE}/articles/moving-to`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Moving to a UK town as a Nigerian', url: canonical,
    mainEntity: { '@type': 'ItemList', itemListElement: groups.flatMap(g => g.list).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}${href(by.get(p.slug))}`, name: by.get(p.slug).title })) } };
  const main = `<main class="wrap mvhub"><div class="crumb" style="margin-top:22px"><a href="/articles">Articles</a> › <span>Moving to…</span></div>
<h1>📍 Moving to a UK town as a Nigerian</h1><p class="mvsub">Town-by-town guides from Auntie Tobi: where to meet other Nigerians, which areas to rent in, what rent costs, where to buy Nigerian food and how to settle in. Every group, church and shop is checked before it goes in.</p>
${n ? groups.map(g => `<section><h2>${esc(g.r)}</h2><div class="mvlist">${g.list.map(p => `<a href="${href(by.get(p.slug))}">${esc(p.name)} →</a>`).join('')}</div></section>`).join('') : '<p>The first guides are on their way.</p>'}
<p class="mvsub" style="margin-top:22px">Can’t see your town yet? New guides are added every week. Looking for Nigerian businesses near you? <a href="/directory">Search the Auntie Tobi directory</a>.</p>${CTA}</main>`;
  return page({ title: 'Moving to a UK town as a Nigerian — town-by-town guides | Auntie Tobi', desc: 'Guides for Nigerians moving to UK towns and cities: community, churches, areas to rent, rent costs, Nigerian food shops and settling in.', canonical, jsonld, main, noindex: n < 2 });
}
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
// 📞 business blogs: the contact box goes INSIDE the article — just before "💚 Auntie Tobi Says" (or the 📌/📤/📲 closing lines, or the end)
function withBizBox(html, box) {
  html = String(html || ''); if (!box) return html;
  let i = html.indexOf('<div class="at-says">');
  if (i >= 0) { const hr = html.lastIndexOf('<hr>', i); if (hr >= 0 && !html.slice(hr + 4, i).trim()) i = hr; }
  else { const m = /<p>\s*(📌|📤|📲|👇)/u.exec(html); i = m ? m.index : -1; }
  return i >= 0 ? html.slice(0, i) + box + html.slice(i) : html + box;
}
async function bizBox(slug) {
  if (!slug) return '';
  try {
    const D = await require('./dirsite')._t.data(), b = D.items.find(x => x.slug === slug); if (!b) return '';
    const wa = b.wa ? `https://wa.me/${b.wa}?text=${encodeURIComponent(`Hi ${b.name}, I read about you on Auntie Tobi 💚`)}` : '';
    const btn = (h, t, c) => `<a class="cbtn" style="background:${c}" href="${esc(h)}" target="_blank" rel="noopener">${t}</a>`;
    return `<section class="cbox">${b.img ? `<img src="${esc(b.img)}" alt="" loading="lazy">` : ''}<div><h2>📞 Contact ${esc(b.name)}</h2><p>${esc([(b._cat && b._cat.name) || b.cat, b.loc].filter(Boolean).join(' · '))}${b.verified ? ' · ✅ Checked by Auntie Tobi' : ''}</p><div class="cbtns">` +
      (b.phone ? `<a class="cbtn" style="background:#057A44" href="tel:${esc(String(b.phone).replace(/[^\d+]/g, ''))}">📞 Call</a>` : '') +
      (wa ? btn(wa, '💬 WhatsApp', '#25D366') : '') + (b.email ? `<a class="cbtn" style="background:#B45309" href="mailto:${esc(b.email)}">✉️ Email</a>` : '') + (b.ig ? btn(`https://instagram.com/${encodeURIComponent(b.ig)}`, '📸 Instagram', '#C13584') : '') + (b.fb ? btn(b.fb, '📘 Facebook', '#1877F2') : '') + (b.website ? btn(b.website, '🌐 Website', '#2563EB') : '') +
      `<a class="cbtn" style="background:#102A43" href="/biz/${encodeURIComponent(b.slug)}">💚 See them on Auntie Tobi</a></div></div></section>`;
  } catch (_) { return ''; }
}

// 🗺️ /articles-sitemap.xml — every live article (and the copied old blog posts) for Google
async function sitemap(articles) {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cats = [...new Set(articles.map(catOf))], yms = [...new Set(articles.map(ymOf).filter(y => /^\d{4}-\d{2}$/.test(y)))];
  let evUrls = []; try { const evs = await allEvents(), towns = [...new Set(evs.filter(e => e.date >= core.dayKey()).map(e => e.town).filter(Boolean))]; evUrls = [`<url><loc>${SITE}/events</loc><changefreq>daily</changefreq></url>`, `<url><loc>${SITE}/events/past</loc></url>`].concat(towns.map(t => `<url><loc>${SITE}/events/city/${townSlug(t)}</loc><changefreq>daily</changefreq></url>`), evs.map(e => `<url><loc>${SITE}/events/${encodeURIComponent(e.slug)}</loc></url>`)); } catch (_) { evUrls = []; }
  const urls = evUrls.concat([`<url><loc>${SITE}/articles</loc><changefreq>daily</changefreq></url>`])
    .concat([`<url><loc>${SITE}/articles/moving-to</loc><changefreq>weekly</changefreq></url>`], cats.map(c => `<url><loc>${SITE}${catUrl(c)}</loc><changefreq>daily</changefreq></url>`), yms.map(y => `<url><loc>${SITE}/articles/${y.slice(0, 4)}/${y.slice(5, 7)}</loc></url>`)).concat(articles.filter(a => a.slug && !a.href || (a.href && a.href.startsWith('/articles/')))
    .map(a => `<url><loc>${x(SITE + href(a))}</loc>${a.updatedAt || a.publishedAt ? `<lastmod>${x(String(a.updatedAt || a.publishedAt).slice(0, 10))}</lastmod>` : ''}</url>`));
  return { statusCode: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Netlify-CDN-Cache-Control': 'public, max-age=600' },
    body: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>` };
}

// 🖥️ article pages on a computer: a right-hand column (search, latest articles, categories, the app) instead of empty space
function artSide(a, articles) {
  const latest = articles.filter(x => x.slug !== a.slug).slice(0, 5);
  return `<div class="asb asapp"><h3>📱 Auntie Tobi app</h3><p>UK guides, events, businesses and help for Nigerians — free on your phone.</p><a class="asbtn" href="/app">Open the app</a></div>` +
    (latest.length ? `<div class="asb"><h3>🆕 Latest articles</h3>${latest.map(x => `<a class="aslt" href="${href(x)}">${imgUrl(x) ? `<img src="${esc(imgUrl(x))}" alt="" loading="lazy">` : `<span class="asem">${esc(x.emoji || '📰')}</span>`}<span>${esc(x.title)}</span></a>`).join('')}</div>` : '') +
    sideBox(articles, catOf(a), '', '');
}
function article(a, articles, extra) {
  const url = `${SITE}${href(a)}`;
  const others = articles.filter(x => x.slug !== a.slug);
  const same = others.filter(x => catOf(x) === catOf(a)), related = [...same, ...others.filter(x => catOf(x) !== catOf(a))].slice(0, 3);
  const i = articles.findIndex(x => x.slug === a.slug), newer = i > 0 ? articles[i - 1] : null, older = i >= 0 ? articles[i + 1] : null;   // the list is newest first
  const pn = newer || older ? `<nav class="prvnx">${older ? `<a class="pv" href="${href(older)}"><small>‹ Previous article</small><b>${esc(older.title)}</b></a>` : '<span></span>'}${newer ? `<a class="nx" href="${href(newer)}"><small>Next article ›</small><b>${esc(newer.title)}</b></a>` : ''}</nav>` : '';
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
    main: `<div class="artlay"><article class="art">
<div class="crumb"><a href="/articles">Articles</a> › <a href="${catUrl(catOf(a))}">${esc(catOf(a))}</a> › <span>${esc(a.title.length > 60 ? a.title.slice(0, 57) + '…' : a.title)}</span></div>
<div class="sheet">
${img ? `<div class="sheet-img"><img src="${esc(img)}" alt="${esc(a.imgAlt || '')}"></div>` : ''}
<div class="sheet-in">
<h1>${esc(a.title)}</h1>
<div class="sheet-meta">${esc(a.category || 'News')} · ${day(a.publishedAt)} · ${readMins(a.html)} min read</div>
<div class="body">${apppub.closing(a.html)}</div>

<div class="sheet-btns"><a class="b-share" href="${esc(wa)}" data-atshare data-url="${esc(url)}" data-title="${esc(a.title)}" target="_blank" rel="noopener">📤 Share</a><button type="button" class="b-save" data-atsave data-slug="${esc(a.slug)}" data-title="${esc(a.title)}" data-summary="${esc(String(a.summary || '').slice(0, 200))}">🔖 Save</button><a class="b-app" href="${a.old ? '/app' : '/blog/' + encodeURIComponent(a.slug)}">📱 Open in app</a></div>
<section class="atcm" id="comments" data-slug="${esc(a.slug)}"><h2>💬 Comments</h2><p class="sub">Loading comments…</p></section>
</div></div>
</article>
<aside class="aside artside" aria-label="More on Auntie Tobi">${artSide(a, articles)}</aside></div>
<section class="more">${pn}${extra || ''}${related.length ? `<div class="mhd"><h2>${same.length >= 2 ? `More in ${esc(catOf(a))}` : 'More from Auntie Tobi'}</h2><a href="${same.length >= 2 ? catUrl(catOf(a)) : '/articles'}">See all →</a></div><div class="grid">${related.map(card).join('')}</div>` : ''}${CTA}</section>`,
  });
}

// ══════════ 🎉 EVENTS — www.auntietobi.co.uk/events ══════════
// Every live event from the app (old and new). Upcoming first; past ones are marked "Event ended" the day after.
//   /events · ?when=weekend|month|next · ?q= · /events/city/<town> · /events/<yyyy>/<mm> · /events/past[/page/<n>] · /events/<slug> · /events/<slug>.ics
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const evDay = d => new Date(String(d).slice(0, 10) + 'T12:00:00Z');
const evLong = d => evDay(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const addD = (d, n) => new Date(evDay(d).getTime() + n * 864e5).toISOString().slice(0, 10);
const townSlug = t => String(t || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function evTowns() {
  let towns = []; try { towns = [...(await require('./dirsite')._t.data()).towns.values()].map(t => t.name).filter(Boolean); } catch (_) { towns = []; }
  if (!towns.includes('London')) towns.push('London');
  return towns.sort((a, b) => b.length - a.length);
}
function evOf(p, towns) {
    const loc = String(p.location || ''), l = loc.toLowerCase();
    let town = towns.find(t => new RegExp(`\\b${t.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(l)) || '';
    if (!town && loc) town = (loc.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi, '').split(',').map(x => x.trim()).filter(x => x && !/\d/.test(x) && !/\b(road|rd|street|st|lane|ln|avenue|ave|close|way|hall|centre|center|church|hotel|house|park|place|square)\b/i.test(x)).pop() || '').slice(0, 40);
    return { id: p.id, slug: p.slug, title: p.title, summary: p.summary || '', html: p.html || '', date: p.eventDate, time: p.eventTime || '', loc, town, link: p.link || '', linkText: p.linkText || '', imgId: p.imgId || '', emoji: p.emoji || '🎉', publishedAt: p.publishedAt };
}
async function allEvents() {
  const list = (await apppub.list()).filter(p => p.kind === 'event' && p.status === 'live' && /^\d{4}-\d{2}-\d{2}$/.test(p.eventDate || ''));
  const towns = await evTowns();
  return list.map(p => evOf(p, towns));
}
function evWhen(e, today) {
  if (e.date < today) return { t: 'Event ended', c: 'end' };
  if (e.date === today) return { t: 'Today', c: 'hot' };
  if (e.date === addD(today, 1)) return { t: 'Tomorrow', c: 'hot' };
  const wd = evDay(today).getUTCDay(), sat = addD(today, wd === 0 ? -1 : 6 - wd), sun = addD(sat, 1);
  if (e.date >= sat && e.date <= sun) return { t: 'This weekend', c: 'wk' };
  if (e.date <= addD(today, 7)) return { t: 'This week', c: 'wk' };
  return null;
}
function evCard(e, today) {
  const d = evDay(e.date), w = evWhen(e, today), src = e.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(e.imgId)}` : '';
  return `<a class="evk${e.date < today ? ' past' : ''}" href="/events/${encodeURIComponent(e.slug)}"><div class="evp">${src ? `<img src="${src}" alt="" loading="lazy">` : `<span>${esc(e.emoji)}</span>`}<span class="evb"><b>${d.getUTCDate()}</b><small>${MON3[d.getUTCMonth()]}</small></span>${w ? `<span class="evw ${w.c}">${w.c === 'end' ? '✓ ' : ''}${w.t}</span>` : ''}</div>
<div class="evx"><h3>${esc(e.title)}</h3><p>📅 ${esc(evDay(e.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }))}${e.time ? ' · ' + esc(e.time) : ''}</p>${e.loc ? `<p>📍 ${esc(e.loc)}</p>` : ''}</div></a>`;
}
// 🗓️ Months: this month, then every month that has an upcoming event (up to a year ahead)
function evMonths(up, m0) { const ks = new Set([m0]); up.forEach(e => ks.add(e.date.slice(0, 7))); return [...ks].filter(k => k >= m0).sort().slice(0, 12); }
// 📍 Location: towns grouped by UK region (biggest region first; towns we don't know go under "Other places")
const REGIONS = [['London', 'london croydon peckham lewisham woolwich brixton stratford ilford romford barking dagenham enfield edmonton tottenham walthamstow hackney greenwich bexley bromley sutton harrow wembley ealing hounslow kingston barnet catford thamesmead erith'],
  ['South East', 'reading slough milton_keynes oxford brighton southampton portsmouth maidstone chatham gillingham rochester dartford gravesend canterbury crawley guildford woking basingstoke high_wycombe aylesbury hastings eastbourne ashford medway'],
  ['East of England', 'luton peterborough cambridge chelmsford colchester southend basildon norwich ipswich watford stevenage hemel_hempstead st_albans bedford harlow'],
  ['South West', 'bristol swindon plymouth exeter bath gloucester cheltenham bournemouth poole'],
  ['Midlands', 'birmingham coventry leicester nottingham derby wolverhampton northampton stoke walsall dudley west_bromwich telford kettering corby lincoln worcester'],
  ['North West', 'manchester liverpool salford bolton wigan warrington preston blackburn stockport oldham rochdale bury southport chester crewe lancaster blackpool st_helens birkenhead'],
  ['Yorkshire', 'leeds sheffield bradford hull huddersfield york wakefield doncaster rotherham barnsley halifax middlesbrough'],
  ['North East', 'newcastle sunderland durham gateshead darlington'],
  ['Scotland', 'glasgow edinburgh aberdeen dundee'], ['Wales', 'cardiff swansea newport wrexham'], ['Northern Ireland', 'belfast derry']];
function regionOf(town) { const t = String(town || '').toLowerCase().trim(); for (const [r, list] of REGIONS) for (const w of list.split(' ')) { const name = w.replace(/_/g, ' '); if (t === name || new RegExp(`(^|[ ,-])${name}([ ,-]|$)`).test(t)) return r; } return 'Other places'; }
function evRegions(n) {
  const g = {}; Object.keys(n).forEach(t => { const r = regionOf(t); (g[r] = g[r] || []).push(t); });
  const tot = r => g[r].reduce((x, t) => x + n[t], 0);
  return Object.keys(g).sort((a, b) => (a === 'Other places') - (b === 'Other places') || tot(b) - tot(a) || a.localeCompare(b)).map(r => [r, g[r].sort((a, b) => n[b] - n[a] || a.localeCompare(b))]);
}
function evSide(evs, today, sel) {
  const up = evs.filter(e => e.date >= today), n = {}; up.forEach(e => { if (e.town) n[e.town] = (n[e.town] || 0) + 1; });
  const it = (h, ic, label, count, on) => `<a class="asi${on ? ' on' : ''}" href="${h}"${on ? ' aria-current="page"' : ''}><span class="asic">${ic}</span><span class="asn">${esc(label)}</span>${count != null ? `<small>${count}</small>` : ''}</a>`;
  const wd = evDay(today).getUTCDay(), sat = addD(today, wd === 0 ? -1 : 6 - wd), m0 = today.slice(0, 7), nm = (() => { const d = evDay(m0 + '-15'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); })();
  const cnt = f => up.filter(f).length;
  const past = evs.filter(e => e.date < today), ym = {}; past.forEach(e => { const k = e.date.slice(0, 7); ym[k] = (ym[k] || 0) + 1; });
  const years = {}; Object.keys(ym).forEach(k => { (years[k.slice(0, 4)] = years[k.slice(0, 4)] || []).push(k); });
  return `<form class="asq" action="/events" method="get" role="search"><input type="search" name="q" value="${esc(sel.q || '')}" placeholder="Search events…" aria-label="Search events"><button type="submit" aria-label="Search">🔎</button></form>
<div class="asb"><h3>📅 When</h3>${it('/events', '⏳', 'All upcoming', up.length, !sel.when && !sel.town && !sel.ym && !sel.past && !sel.q)}${it('/events?when=weekend', '🎉', 'This weekend', cnt(e => e.date >= today && e.date <= addD(sat, 1)), sel.when === 'weekend')}</div>
<div class="asb"><h3>🗓️ Months</h3>${evMonths(up, m0).map(k => it(`/events/${k.slice(0, 4)}/${k.slice(5, 7)}`, '🗓️', `${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`, cnt(e => e.date.slice(0, 7) === k), sel.ym === k || (k === m0 && sel.when === 'month') || (k === nm && sel.when === 'next'))).join('')}</div>
<div class="asb"><h3>📍 Location</h3>${evRegions(n).map(([r, towns], i, all) => { const tot = towns.reduce((x, t) => x + n[t], 0), open = all.length <= 2 || towns.includes(sel.town);
    return `<details class="asy"${open ? ' open' : ''}><summary><b>${esc(r)}</b><small>${tot}</small></summary>${towns.map(t => it(`/events/city/${townSlug(t)}`, '📍', t, n[t], sel.town === t)).join('')}</details>`; }).join('') || '<p class="asnone">No upcoming events yet</p>'}</div>
<div class="asb"><h3>✓ Past events</h3>${it('/events/past', '🗂️', 'All past events', past.length, !!sel.past)}${Object.keys(years).sort().reverse().map((y, i) => `<details class="asy"${i === 0 || (sel.ym || '').startsWith(y) ? ' open' : ''}><summary><b>${y}</b><small>${years[y].reduce((s, k) => s + ym[k], 0)}</small></summary>${years[y].sort().reverse().map(k => it(`/events/${k.slice(0, 4)}/${k.slice(5, 7)}`, '🗓️', MONTHS[+k.slice(5, 7) - 1], ym[k], sel.ym === k)).join('')}</details>`).join('')}</div>`;
}
const EV_CTA = `<div class="evcta"><div><b>Organising a Nigerian event in the UK?</b><span>Add it free — it shows here, in the Auntie Tobi app and in the Sunday Update.</span></div><a class="btn" href="/add-event">➕ Add your event</a><a class="btn ghost" href="/app?action=events">📱 Open in the app</a></div>`;
function eventsList(evs, today, sel) {
  const wd = evDay(today).getUTCDay(), sat = addD(today, wd === 0 ? -1 : 6 - wd), m0 = today.slice(0, 7), nm = (() => { const d = evDay(m0 + '-15'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); })();
  const words = String(sel.q || '').toLowerCase().split(/\s+/).filter(Boolean);
  let list = evs;
  if (words.length) list = list.filter(e => { const t = `${e.title} ${e.summary} ${e.loc}`.toLowerCase(); return words.every(w => t.includes(w)); });
  if (sel.town) list = list.filter(e => e.town === sel.town);
  if (sel.ym) list = list.filter(e => e.date.slice(0, 7) === sel.ym);
  const up = list.filter(e => e.date >= today && (sel.when === 'weekend' ? e.date <= addD(sat, 1) : sel.when === 'month' ? e.date.slice(0, 7) === m0 : sel.when === 'next' ? e.date.slice(0, 7) === nm : true)).sort((a, b) => a.date.localeCompare(b.date));
  const past = list.filter(e => e.date < today).sort((a, b) => b.date.localeCompare(a.date));
  const PERP = 24, pages = Math.max(1, Math.ceil(past.length / PERP)), pg = Math.min(Math.max(1, sel.p || 1), pages);
  const byMonth = l => { const g = {}; l.forEach(e => { (g[e.date.slice(0, 7)] = g[e.date.slice(0, 7)] || []).push(e); }); return Object.keys(g).map(k => `<h2 class="evm">${MONTHS[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}</h2><div class="evg">${g[k].map(e => evCard(e, today)).join('')}</div>`).join(''); };
  let body = '';
  if (sel.past) body = past.length ? `<div class="evg">${past.slice((pg - 1) * PERP, pg * PERP).map(e => evCard(e, today)).join('')}</div>${pager('/events/past', pg, pages)}` : '<div class="empty">No past events yet.</div>';
  else if (sel.ym) body = list.length ? `<div class="evg">${list.slice().sort((a, b) => a.date.localeCompare(b.date)).map(e => evCard(e, today)).join('')}</div>` : '<div class="empty">No events that month.</div>';
  else {
    body = up.length ? byMonth(up) : `<div class="empty">${words.length ? `No upcoming events match “${esc(sel.q)}”.` : 'No upcoming events here yet — check back soon, or add yours 💚'}</div>`;
    if (!sel.when && past.length) body += `<h2 class="evm" style="margin-top:34px">✓ Past events</h2><p class="evpn">These have already happened — kept here so you can see what the community gets up to.</p><div class="evg">${past.slice(0, 1).map(e => evCard(e, today)).join('')}</div>${past.length > 1 ? `<p style="text-align:center;margin:6px 0 30px"><a class="btn ghost" href="/events/past">See more past events (${past.length}) →</a></p>` : ''}`;
  }
  const head = sel.q ? `Events: “${sel.q}”` : sel.past ? 'Past Nigerian events' : sel.ym ? `${MONTHS[+sel.ym.slice(5, 7) - 1]} ${sel.ym.slice(0, 4)} events` : sel.town ? `Nigerian events in ${sel.town}` : sel.when === 'weekend' ? 'Nigerian events this weekend' : sel.when === 'month' ? 'Nigerian events this month' : sel.when === 'next' ? 'Nigerian events next month' : 'Nigerian events in the UK';
  const desc = sel.town ? `Upcoming Nigerian parties, festivals, church and community events in ${sel.town} — dates, times, places and tickets.` : sel.past ? 'Nigerian events in the UK that have already happened.' : 'Upcoming Nigerian parties, festivals, food fairs, church and community events across the UK — dates, places and tickets, all in one place.';
  const base = sel.town ? `/events/city/${townSlug(sel.town)}` : sel.ym ? `/events/${sel.ym.slice(0, 4)}/${sel.ym.slice(5, 7)}` : sel.past ? '/events/past' : '/events';
  const side = evSide(evs, today, sel);
  const chips = [['/events', 'All upcoming', !sel.when && !sel.town && !sel.past && !sel.ym], ['/events?when=weekend', '🎉 This weekend', sel.when === 'weekend'], ['/events?when=month', '🗓️ This month', sel.when === 'month'], ['/events/past', '✓ Past', !!sel.past]].map(c => `<a class="${c[2] ? 'on' : ''}" href="${c[0]}">${c[1]}</a>`).join('');
  const ld = up.slice(0, 20).map(e => evLd(e, today));
  return page({ title: `${head} | Auntie Tobi`, desc, canonical: `${SITE}${base}${sel.past && pg > 1 ? '/page/' + pg : ''}`, noindex: !!sel.q || !!sel.when,
    jsonld: ld.length ? { '@context': 'https://schema.org', '@graph': ld } : null,
    main: `<section class="hero"><div class="wrap"><div class="eyebrow">${base === '/events' && !sel.q ? 'Auntie Tobi Events' : '<a href="/events" style="color:inherit">Auntie Tobi Events</a>'}</div><h1>${esc(head)}</h1><p>${esc(desc)}${!sel.past && !sel.ym ? ` <b>${up.length} upcoming</b>` : ''}</p></div></section>
<main class="wrap"><nav class="cats">${chips}</nav><details class="asm"><summary>⚙️ Filters & search</summary>${side}</details>
<div class="alay"><aside class="aside">${side}</aside><div class="amain">${body}</div></div>${EV_CTA}</main>` });
}
function evStart(e) {
  const m = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/i.exec(e.time || '');
  if (!m) return { iso: e.date, h: null };
  let h = +m[1]; const mi = +(m[2] || 0), ap = (m[3] || '').toLowerCase();
  if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
  if (h > 23 || mi > 59) return { iso: e.date, h: null };
  return { iso: `${e.date}T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:00`, h, mi };
}
function evLd(e) {
  const st = evStart(e), img = e.imgId ? `${SITE}/.netlify/functions/app-content?img=${encodeURIComponent(e.imgId)}` : `${SITE}/tobi-face-512.png`;
  return Object.assign({ '@type': 'Event', name: e.title, startDate: st.iso, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url: `${SITE}/events/${e.slug}`, image: [img], description: e.summary || e.title,
    location: { '@type': 'Place', name: (e.loc.split(',')[0] || e.town || 'United Kingdom').trim(), address: { '@type': 'PostalAddress', streetAddress: e.loc || undefined, addressLocality: e.town || undefined, addressCountry: 'GB' } } },
    e.link ? { offers: { '@type': 'Offer', url: e.link, availability: 'https://schema.org/InStock' } } : {});
}
function eventPage(e, evs, today, extra) {
  const ended = e.date < today, st = evStart(e), src = e.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(e.imgId)}` : '';
  const url = `${SITE}/events/${e.slug}`, q = encodeURIComponent(e.loc || e.town);
  const gcal = (() => { const s = st.h == null ? e.date.replace(/-/g, '') : st.iso.replace(/[-:]/g, ''), en = st.h == null ? addD(e.date, 1).replace(/-/g, '') : `${e.date.replace(/-/g, '')}T${String(Math.min(23, st.h + 3)).padStart(2, '0')}${String(st.mi).padStart(2, '0')}00`; return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${s}/${en}&ctz=Europe/London&location=${q}&details=${encodeURIComponent((e.summary ? e.summary + '\n\n' : '') + url)}`; })();
  const more = evs.filter(x => x.slug !== e.slug && x.date >= today).sort((a, b) => (b.town === e.town) - (a.town === e.town) || a.date.localeCompare(b.date)).slice(0, 3);
  const w = evWhen(e, today);
  return page({ title: `${e.title} — ${evDay(e.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}${e.town ? ', ' + e.town : ''} | Auntie Tobi`,
    desc: (ended ? 'This event has ended. ' : '') + `${evLong(e.date)}${e.time ? ' · ' + e.time : ''}${e.loc ? ' · ' + e.loc : ''}. ${e.summary}`.slice(0, 300), canonical: url, image: e.imgId ? `/.netlify/functions/app-content?img=${encodeURIComponent(e.imgId)}` : '',
    jsonld: { '@context': 'https://schema.org', '@graph': [evLd(e), { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Events', item: `${SITE}/events` }].concat(e.town ? [{ '@type': 'ListItem', position: 2, name: e.town, item: `${SITE}/events/city/${townSlug(e.town)}` }] : [], [{ '@type': 'ListItem', position: e.town ? 3 : 2, name: e.title, item: url }]) }] },
    main: `<div class="wrap evd"><div class="crumb"><a href="/events">Events</a>${e.town ? ` › <a href="/events/city/${townSlug(e.town)}">${esc(e.town)}</a>` : ''} › <span>${esc(e.title.length > 60 ? e.title.slice(0, 57) + '…' : e.title)}</span></div>
${ended ? `<div class="evend">✓ <b>This event has ended</b> — it took place on ${esc(evLong(e.date))}. <a href="/events">See upcoming events →</a></div>` : ''}
<div class="evtop${ended ? ' past' : ''}">${src ? `<div class="evfl"><img src="${src}" alt="${esc(e.title)} flyer"></div>` : `<div class="evfl evfe">${esc(e.emoji)}</div>`}
<div class="evinf">${w && !ended ? `<span class="evw ${w.c}">${w.t}</span>` : ''}<h1>${esc(e.title)}</h1>
<div class="evrow"><span>📅</span><div><b>${esc(evLong(e.date))}</b>${e.time ? `<br>${esc(e.time)}` : ''}</div></div>
${e.loc ? `<div class="evrow"><span>📍</span><div><b>${esc(e.loc)}</b><br><a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">Open in Google Maps</a>${ended ? '' : ` · <a href="https://www.google.com/maps/dir/?api=1&destination=${q}" target="_blank" rel="noopener">🧭 Get directions</a>`}</div></div>` : ''}
<div class="evbtns">${e.link && !ended ? `<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.linkText || '🎟️ Tickets & details')}</a>` : ''}${ended ? '' : `<a class="btn ghost" href="/events/${encodeURIComponent(e.slug)}.ics">🗓️ Add to calendar</a><a class="btn ghost" href="${gcal}" target="_blank" rel="noopener">Google Calendar</a>`}
<a class="btn ghost" href="https://wa.me/?text=${encodeURIComponent(e.title + ' — ' + url)}" data-atshare data-url="${esc(url)}" data-title="${esc(e.title)}" target="_blank" rel="noopener">📤 Share</a><a class="btn ghost" href="/app/blog/${encodeURIComponent(e.slug)}">📱 Open in the app</a></div></div></div>
${e.html ? `<article class="sheet"><div class="sheet-in"><div class="body">${e.html}</div></div></article>` : e.summary ? `<article class="sheet"><div class="sheet-in"><div class="body"><p>${esc(e.summary)}</p></div></div></article>` : ''}
<section class="more">${more.length ? `<div class="mhd"><h2>${more.some(x => x.town === e.town) && e.town ? `More events in ${esc(e.town)} and nearby` : 'More upcoming events'}</h2><a href="/events">See all →</a></div><div class="evg">${more.map(x => evCard(x, today)).join('')}</div>` : ''}${extra || ''}${EV_CTA}</section></div>` });
}
function eventIcs(e) {
  const st = evStart(e), esc2 = t => String(t || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const dt = st.h == null ? `DTSTART;VALUE=DATE:${e.date.replace(/-/g, '')}\r\nDTEND;VALUE=DATE:${addD(e.date, 1).replace(/-/g, '')}` : `DTSTART;TZID=Europe/London:${st.iso.replace(/[-:]/g, '')}\r\nDTEND;TZID=Europe/London:${e.date.replace(/-/g, '')}T${String(Math.min(23, st.h + 3)).padStart(2, '0')}${String(st.mi).padStart(2, '0')}00`;
  const body = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Auntie Tobi//Events//EN\r\nBEGIN:VEVENT\r\nUID:${e.id}@auntietobi.co.uk\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z\r\n${dt}\r\nSUMMARY:${esc2(e.title)}\r\nLOCATION:${esc2(e.loc)}\r\nDESCRIPTION:${esc2((e.summary ? e.summary + '\n\n' : '') + SITE + '/events/' + e.slug)}\r\nURL:${SITE}/events/${e.slug}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
  return { statusCode: 200, headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': `attachment; filename="${e.slug.slice(0, 60)}.ics"`, 'Cache-Control': 'public, max-age=600' }, body };
}
async function eventsRoute(path, q) {
  const evs = await allEvents(), today = core.dayKey();
  const mIcs = /^\/events\/([a-z0-9-]+)\.ics$/.exec(path), mCity = /^\/events\/city\/([a-z0-9-]+)$/.exec(path), mYm = /^\/events\/(20\d\d)\/(0[1-9]|1[0-2])$/.exec(path), mPast = /^\/events\/past(?:\/page\/(\d+))?$/.exec(path), mOne = /^\/events\/([a-z0-9-]+)$/.exec(path);
  if (mIcs) { const e = evs.find(x => x.slug === mIcs[1]); return e ? eventIcs(e) : evNotFound(); }
  if (mCity) { const t = [...new Set(evs.map(e => e.town).filter(Boolean))].find(x => townSlug(x) === mCity[1]); if (!t) return evNotFound(); return respond(200, eventsList(evs, today, { town: t })); }
  if (mYm) return respond(200, eventsList(evs, today, { ym: `${mYm[1]}-${mYm[2]}` }));
  if (mPast) return respond(200, eventsList(evs, today, { past: true, p: +(mPast[1] || 1) }));
  if (mOne) { const e = evs.find(x => x.slug === mOne[1]); if (!e) return evNotFound(); return respond(200, eventPage(e, evs, today, await featBox())); }
  if (path !== '/events') return evNotFound();
  return respond(200, eventsList(evs, today, { when: ['weekend', 'month', 'next'].includes(q.when) ? q.when : '', q: String(q.q || '').slice(0, 80) }));
}
function evNotFound() {
  return respond(404, page({ title: 'Event not found — Auntie Tobi', desc: '', canonical: `${SITE}/events`, noindex: true,
    main: `<main class="wrap"><div class="empty" style="margin-top:40px"><h2 style="color:var(--ink);margin-bottom:8px">This event isn’t available</h2><p>It may have been moved or taken down.</p><p style="margin-top:14px"><a class="btn" href="/events">See upcoming events</a></p></div></main>` }));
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
  if (q.map || /articles-sitemap\.xml$/.test(String(ctx.event.path || ''))) { const f = await apppub.publicFeed(); return await sitemap([...(f.articles || []), ...(await oldPosts())]); }
  const path = String(ctx.event.path || '').replace(/\/+$/, '');
  if (/^\/events(\/|$)/.test(path)) return eventsRoute(path, q);
  // 🗂️ /articles/category/<cat>[/page/<n>] · 📅 /articles/<yyyy>/<mm>[/page/<n>] · /articles/page/<n> · old ?c=<Category> links → 301
  const mC = /^\/articles\/category\/([a-z0-9-]+)(?:\/page\/(\d+))?$/.exec(path), mY = /^\/articles\/(20\d\d)\/(0[1-9]|1[0-2])(?:\/page\/(\d+))?$/.exec(path), mP = /^\/articles\/page\/(\d+)$/.exec(path);
  if (q.c && !mC) { const c = FILTERS.find(x => x === q.c || catSlug(x) === catSlug(q.c)); return { statusCode: 301, headers: { Location: c ? catUrl(c) : '/articles', 'Cache-Control': 'public, max-age=3600' }, body: '' }; }
  if (mC || mY || mP || q.q) {
    const feed0 = await apppub.publicFeed(), all0 = [...(feed0.articles || []), ...(await oldPosts())].sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
    let cat = '';
    if (mC) { cat = FILTERS.concat([...new Set(all0.map(catOf))]).find(c => catSlug(c) === mC[1]) || ''; if (!cat) return notFound(); }
    const pg = +((mC && mC[2]) || (mY && mY[3]) || (mP && mP[1]) || q.p || 1);
    return respond(200, await withAds(home(all0, cat, { ym: mY ? `${mY[1]}-${mY[2]}` : '', q: q.q || '', p: pg }), false));
  }
  if (path === '/articles/moving-to') { const f = await apppub.publicFeed(); return respond(200, await withAds(movingHub(f.articles || []), false)); }
  if (path === '/articles/saved' || q.s === 'saved') return respond(200, page({ title: 'Saved articles — Auntie Tobi', desc: 'Articles you saved to read later.', canonical: `${SITE}/articles/saved`, noindex: true,
    main: `<main class="wrap svpage"><div class="crumb" style="margin-top:22px"><a href="/articles">Articles</a> › <span>Saved</span></div><h1>🔖 Saved articles</h1><p class="svsub">Kept on this phone or computer — no account needed. On your phone, these are the same as 🔖 Saved in the Auntie Tobi app.</p><div id="atSavedList"><p class="svnone">Loading…</p></div><p style="margin-top:18px"><a href="/articles">← All articles</a></p></main>` }));
  const fromPath = (path.match(/^\/articles\/([^/?#]+)/) || [])[1] || '';
  let slug = String(q.s || fromPath || '').slice(0, 220);   // old blog posts have long names
  try { slug = decodeURIComponent(slug); } catch (e) { slug = ''; }
  const feed = await apppub.publicFeed();
  const articles = feed.articles || [];
  const olds = await oldPosts();
  if (slug) {
    let a = articles.find(x => x.slug === slug);
    if (a && a.id && a.seo && a.seo.biz) { const bx = await core.getJson(`hq/seo/bizx/${a.id}`).catch(() => null); if (bx && bx.alt) a = Object.assign({}, a, { imgAlt: bx.alt }); }   // 🖼️ business blog: descriptive picture text
    if (!a && slug.startsWith('old-')) {   // 📰 an old directory blog post, copied into Auntie Tobi
      const o = olds.find(x => x.have && x.key === require('../oldblog').key(slug.slice(4))), rec = o && await require('../oldblog').get(o.key);
      if (rec) a = Object.assign({}, o, { html: rec.html });
    }
    if (!a) return notFound();
    const all = [...articles, ...olds].sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
    const biz = await bizBox(a.seo && a.seo.biz), a2 = biz ? Object.assign({}, a, { html: withBizBox(apppub.closing(a.html), biz) }) : a;
    return respond(200, await withAds(article(a2, all, galleryHtml(a) + seriesBox(a, articles) + (a.seo && (a.seo.dirCat || a.seo.dir) ? await dirBox(a.seo.dirCat || a.seo.dir) : '') + bizCta(a) + (await featBox())), true));
  }
  const all = [...articles, ...olds].sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
  return respond(200, await withAds(home(all, '', { p: +q.p || 1 }), false));
}, { allowGet: true });

// 👁 HQ preview: a draft (hidden) article exactly as its website page will look once published
exports.preview = async function (post) {
  const feed = await apppub.publicFeed();
  const a = Object.assign({}, post, { publishedAt: post.status === 'live' ? post.publishedAt : new Date().toISOString() });
  const all = [a, ...(feed.articles || []).filter(x => x.slug !== a.slug)].sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
  const biz = await bizBox(a.seo && a.seo.biz), a2 = biz ? Object.assign({}, a, { html: withBizBox(apppub.closing(a.html), biz) }) : a;
  return article(a2, all, galleryHtml(a) + (await featBox()));
};
// 👁 HQ preview: a draft event (found by the daily finder, or hidden) exactly as its website page will look once live
exports.previewEvent = async function (p) {
  const post = Object.assign({ slug: 'preview', emoji: '🎉' }, p, { html: p.html || apppub.toHtml(p.body || '') });
  const towns = await evTowns(), e = evOf(post, towns), evs = await allEvents();
  return eventPage(e, [e, ...evs.filter(x => x.slug !== e.slug)], core.dayKey(), await featBox());
};
// for tests
exports._render = { home, article };
