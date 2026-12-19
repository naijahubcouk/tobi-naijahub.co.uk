'use strict';
/*
 * 🔗 Shared HQ post links — /blog/at-<slug>  (rewritten here by _redirects). Articles → 301 /articles/<slug>, events → 301 /events/<slug>;
 *    news updates (no website page) still open in the app, with their own preview.
 * Serves the app (index.html) as normal, but with that post's own WhatsApp / Instagram preview:
 * its title, summary and — for events and articles with one — its flyer / picture (instead of Auntie Tobi's face).
 */
const apppub = require('../apppub');
const escA = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
let page = { at: 0, html: '' };

async function appHtml(origin) {
  if (page.html && Date.now() - page.at < 300000) return page.html;
  const r = await fetch(origin + '/index.html', { headers: { 'x-blog-page': '1' } });
  if (!r.ok) throw new Error('app page ' + r.status);
  page = { at: Date.now(), html: await r.text() };
  return page.html;
}

exports.handler = async (event) => {
  const h = event.headers || {};
  const host = h['x-forwarded-host'] || h.host || 'www.auntietobi.co.uk';
  const origin = (h['x-forwarded-proto'] === 'http' ? 'http://' : 'https://') + host;
  const q = event.queryStringParameters || {};
  const slug = String(q.slug || (event.path || '').split('/').pop() || '').replace(/[^a-z0-9-]/gi, '').slice(0, 90);
  try {
    // 🔗 one address = one thing: articles and events have their own website pages now (they carry the same previews)
    const live = (await apppub.list().catch(() => [])).filter(x => x.status === 'live');
    const hit = live.find(x => x.slug === slug);
    if (hit && (hit.kind === 'article' || hit.kind === 'event')) return { statusCode: 301, headers: { Location: `/${hit.kind === 'event' ? 'events' : 'articles'}/${encodeURIComponent(slug)}`, 'Cache-Control': 'public, max-age=3600' }, body: '' };
    const [html, feed] = await Promise.all([appHtml(origin), apppub.publicFeed().catch(() => null)]);
    const all = feed ? [].concat(feed.events, feed.articles, feed.updates) : [];
    const p = all.find(x => x.slug === slug);
    let out = html;
    if (p) {
      const title = String(p.title || '').trim();
      let desc = String(p.summary || '').trim();
      if (p.kind === 'event') {
        const d = new Date(p.eventDate + 'T12:00:00');
        const when = isNaN(d) ? '' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
        desc = ['📅 ' + when + (p.eventTime ? ' · ' + p.eventTime : ''), p.location ? '📍 ' + p.location : '', desc].filter(Boolean).join(' · ');
      }
      if (desc.length > 200) desc = desc.slice(0, 197).replace(/\s+\S*$/, '') + '…';
      const img = p.imgId ? `https://${host.replace(/^www\.auntietobi\.co\.uk$/, 'auntietobi.co.uk')}/.netlify/functions/app-content?img=${encodeURIComponent(p.imgId)}` : '';
      out = out.replace(/<title>[^<]*<\/title>/, `<title>${escA(title)} — Auntie Tobi</title>`)
        .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${escA(title)}">`)
        .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${escA(desc)}">`)
        .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${escA(desc)}">`)
        .replace(/<meta property="og:image:width"[^>]*>\n?/g, '').replace(/<meta property="og:image:height"[^>]*>\n?/g, '');
      if (img) out = out.replace('</head>', `<meta property="og:image" content="${escA(img)}">\n<meta name="twitter:image" content="${escA(img)}">\n</head>`).replace('<meta name="twitter:card" content="summary">', '<meta name="twitter:card" content="summary_large_image">');
    }
    return { statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' }, body: out };
  } catch (e) {
    console.error('[blog-page]', e.message);
    return { statusCode: 302, headers: { Location: '/app?blog=' + encodeURIComponent(slug), 'Cache-Control': 'no-store' }, body: '' };
  }
};
