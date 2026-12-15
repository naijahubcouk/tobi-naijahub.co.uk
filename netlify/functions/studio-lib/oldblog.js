'use strict';
/*
 * 📰 Copies the old directory-website blog posts (DirectoryEasy, directory.auntietobi.co.uk/blog) into Auntie Tobi,
 * so they keep working at www.auntietobi.co.uk/articles/old-<slug> after DirectoryEasy is cancelled.
 *   oldblog/<slug>     { slug, title, html, imgOk, at }   the copied text (tidied to plain safe HTML)
 *   oldblogimg/<slug>  { dataUrl, at }                     the cover picture, served at /oldblog-img/<slug>.jpg
 *   oldblog/state      { done: { <slug>: at }, failed: { <slug>: { why, n, at } }, lastRun }
 * The list of posts is blog-posts.json (title, summary, date, picture). Runs from HQ (🏠 Own directory → Copy blog posts).
 */
const core = require('./core');
const { getJson, setJson, cas } = core;

let OLD = [];
try { OLD = require('../../../blog-posts.json'); } catch (_) { OLD = []; }
const SITE = () => String(core.env('DIRECTORY_SITE', 'https://directory.auntietobi.co.uk')).replace(/\/$/, '');
const UA = 'Mozilla/5.0 (compatible; AuntieTobiBot/1.0; +https://www.auntietobi.co.uk)';
const KEY = 'oldblog/state';
const key = s => String(s || '').replace(/[^A-Za-z0-9._~,&'-]/g, '').slice(0, 120);

const posts = () => (Array.isArray(OLD) ? OLD : []).filter(p => p && p.slug && p.title);
async function state() { return (await getJson(KEY).catch(() => null)) || { done: {}, failed: {} }; }

async function grab(url, accept, ms) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms || 9000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': UA, Accept: accept } });
    if (!r.ok) throw new Error('the website answered ' + r.status);
    return { type: String(r.headers.get('content-type') || ''), buf: Buffer.from(await r.arrayBuffer()) };
  } finally { clearTimeout(t); }
}

const decode = s => String(s || '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Keeps only simple, safe tags (no scripts, styles, classes or pictures from the old site)
const KEEP = { p: 'p', h1: 'h3', h2: 'h3', h3: 'h3', h4: 'h4', h5: 'h4', ul: 'ul', ol: 'ol', li: 'li', strong: 'strong', b: 'strong', em: 'em', i: 'em', blockquote: 'blockquote', br: 'br', a: 'a' };
function clean(html) {
  let s = String(html || '').replace(/<(script|style|noscript|svg|iframe|form|button|nav|header|footer|figure|picture)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, tag, attrs) => {
    const t = KEEP[tag.toLowerCase()]; if (!t) return /^(div|section|article|tr|table)$/i.test(tag) ? '\n' : ' ';
    const close = m[1] === '/';
    if (t === 'br') return '<br>';
    if (t === 'a') { if (close) return '</a>'; const h = (attrs.match(/href=["']([^"']+)["']/i) || [])[1] || ''; return /^https:\/\//i.test(decode(h)) ? `<a href="${esc(decode(h))}" target="_blank" rel="noopener nofollow">` : '<a>'; }
    return close ? `</${t}>` : `<${t}>`;
  });
  s = s.replace(/<a>([\s\S]*?)<\/a>/g, '$1').replace(/<(p|h3|h4|li|strong|em|blockquote)>\s*<\/\1>/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return s;
}
function textLen(h) { return String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length; }
function paras(text) { return String(text || '').split(/\n{2,}|\r\n\r\n/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join(''); }

// Finds the post's text in the page: structured data first, then the <article>/<main> block.
function extract(html) {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const j = JSON.parse(m[1]); const list = [].concat(j['@graph'] || j); const a = list.find(x => x && x.articleBody); if (a && String(a.articleBody).length > 200) return /<p[\s>]/i.test(a.articleBody) ? clean(a.articleBody) : paras(a.articleBody); } catch (_) { /* next */ }
  }
  const pick = re => { const m = html.match(re); return m ? clean(m[1]) : ''; };
  const cands = [pick(/<article[^>]*>([\s\S]*?)<\/article>/i), pick(/<div[^>]+class=["'][^"']*(?:prose|blog-content|post-content|article-content|rich-text|content-body)[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/(?:div|section|article|main)>/i), pick(/<main[^>]*>([\s\S]*?)<\/main>/i)];
  return cands.filter(c => textLen(c) > 300).sort((a, b) => textLen(a) - textLen(b))[0] || '';
}

async function copyOne(p) {
  const slug = key(p.slug);
  const url = `${SITE()}/blog/${encodeURIComponent(p.slug).replace(/%2C/g, ',').replace(/%26/g, '&')}`;
  try {
    const page = await grab(url, 'text/html');
    let html = extract(page.buf.toString('utf8'));
    // drop a repeated title at the top
    html = html.replace(/^<h3>[^<]*<\/h3>/, m => (decode(m.replace(/<[^>]+>/g, '')).trim().slice(0, 40) === String(p.title).trim().slice(0, 40) ? '' : m));
    if (textLen(html) < 300) throw new Error('couldn’t find the post’s text on its page');
    let imgOk = false;
    if (/^https:\/\//.test(String(p.image || ''))) {
      try {
        const tries = [`${SITE()}/_next/image?url=${encodeURIComponent(p.image)}&w=1080&q=78`, p.image];
        for (const u of tries) { try { const im = await grab(u, 'image/jpeg,image/png,image/webp;q=0.9,*/*;q=0.5'); const t = (im.type.match(/image\/(jpeg|png|webp)/) || [])[0]; if (t && im.buf.length > 1500 && im.buf.length < 4 * 1024 * 1024) { await setJson('oldblogimg/' + slug, { dataUrl: `data:${t};base64,${im.buf.toString('base64')}`, at: core.nowIso() }); imgOk = true; break; } } catch (_) { /* next */ } }
      } catch (_) { imgOk = false; }
    }
    await setJson('oldblog/' + slug, { slug, title: p.title, html, imgOk, at: core.nowIso() });
    await cas(KEY, s => { s = s || { done: {}, failed: {} }; s.done[slug] = core.nowIso(); s.img = s.img || {}; s.img[slug] = imgOk; delete s.failed[slug]; return s; });
    return { ok: true };
  } catch (e) {
    const why = String((e && e.message) || e).slice(0, 120);
    await cas(KEY, s => { s = s || { done: {}, failed: {} }; const f = s.failed[slug]; s.failed[slug] = { why, n: f ? f.n + 1 : 1, at: core.nowIso() }; return s; }).catch(() => {});
    return { ok: false, why };
  }
}

async function run(budgetMs, again) {
  const end = Date.now() + (budgetMs || 20000), st = await state();
  const list = posts().filter(p => again ? true : !st.done[key(p.slug)] && !((st.failed[key(p.slug)] || {}).n >= 3));
  let copied = 0, failed = 0;
  for (let i = 0; i < list.length && Date.now() < end - 4000; i += 3) {
    (await Promise.all(list.slice(i, i + 3).map(copyOne))).forEach(r => (r.ok ? copied++ : failed++));
  }
  await cas(KEY, s => Object.assign(s || { done: {}, failed: {} }, { lastRun: core.nowIso() })).catch(() => {});
  return Object.assign({ copiedNow: copied, failedNow: failed }, await summary());
}
async function summary() {
  const st = await state(), all = posts();
  const done = all.filter(p => st.done[key(p.slug)]);
  return { total: all.length, copied: done.length, left: all.length - done.length, failed: all.filter(p => !st.done[key(p.slug)] && st.failed[key(p.slug)]).map(p => ({ title: p.title, why: st.failed[key(p.slug)].why })).slice(0, 30), lastRun: st.lastRun || '', sample: done[0] ? '/articles/old-' + encodeURIComponent(key(done[0].slug)) : '' };
}
async function retry() { await cas(KEY, s => Object.assign(s || { done: {} }, { failed: {} })); }
async function get(slug) { return getJson('oldblog/' + key(slug)).catch(() => null); }
async function copied() { const st = await state(); return { done: st.done || {}, img: st.img || {} }; }
async function img(slug) {
  const rec = await getJson('oldblogimg/' + key(String(slug).replace(/\.(jpg|png|webp)$/i, ''))).catch(() => null);
  const m = rec && /^data:([^;]+);base64,(.*)$/.exec(rec.dataUrl || '');
  return m ? { type: m[1], b64: m[2] } : null;
}

module.exports = { run, summary, retry, get, copied, img, key, posts, _extract: extract, _clean: clean };
