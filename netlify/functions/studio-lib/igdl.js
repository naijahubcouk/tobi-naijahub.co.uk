'use strict';
/*
 * 📥 Instagram download (HQ). Paste a post / carousel / Reel link → every picture in it (and the Reel's video when
 * Instagram shares it), with the account name and caption, ready to download.
 *   1 · your own posts: read through your Instagram connection (IG_ACCESS_TOKEN) — always works
 *   2 · anyone else's public post: read from Instagram's public embed page (what websites use to show a post)
 * Pictures are passed back through our server one at a time (pic()), so the browser can save them — nothing is kept.
 *
 *   get({ url })  → { code, url, user, caption, date, items: [{ type: 'image'|'video', img, video }], src }
 *   pic({ u })    → { dataUrl }
 */
const core = require('./core');
const { HttpError } = core;
const igusers = require('./igusers');

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

function codeOf(url) {
  const m = String(url || '').trim().match(/instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/i);
  if (!m) throw new HttpError(400, 'bad_link', 'That doesn’t look like an Instagram post link. It should look like https://www.instagram.com/p/… or /reel/…');
  return m[1];
}
const okCdn = u => /^https:\/\/([a-z0-9-]+\.)*(cdninstagram\.com|fbcdn\.net)\//i.test(String(u || ''));
const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, '\'')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

async function getText(u, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 6000);
  try {
    const r = await fetch(u, { headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-GB,en;q=0.9' }, signal: ctl.signal, redirect: 'follow' });
    return { status: r.status, text: r.ok ? await r.text() : '' };
  } catch (e) { return { status: 0, text: '' }; } finally { clearTimeout(t); }
}

// 1 · your own post, through the Instagram connection
async function fromOwn(code) {
  let t; try { t = await igusers.token(); } catch (e) { return null; }
  const F = 'id,permalink,caption,media_type,media_url,thumbnail_url,username,timestamp,children{media_type,media_url,thumbnail_url}';
  let next = `/me/media?fields=${encodeURIComponent(F)}&limit=50`, pages = 0;
  while (next && pages < 3) {
    let j; try { j = await igusers.api(next, t); } catch (e) { return null; } pages++;
    const m = (j.data || []).find(x => String(x.permalink || '').includes('/' + code));
    if (m) {
      const kids = m.children && m.children.data && m.children.data.length ? m.children.data : [m];
      return { user: m.username || '', caption: m.caption || '', date: m.timestamp || '', src: 'own',
        items: kids.map(k => k.media_type === 'VIDEO' ? { type: 'video', img: k.thumbnail_url || '', video: k.media_url || '' } : { type: 'image', img: k.media_url || '' }).filter(k => k.img || k.video) };
    }
    next = j.paging && j.paging.next ? j.paging.next : '';
  }
  return null;
}

// 2 · Instagram's public embed page
function fromMedia(sm) {
  if (!sm || typeof sm !== 'object') return null;
  const best = n => { const r = (n.display_resources || []).slice().sort((a, b) => (b.config_width || 0) - (a.config_width || 0)); return (r[0] && r[0].src) || n.display_url || n.thumbnail_src || ''; };
  const one = n => n.is_video ? { type: 'video', img: best(n), video: n.video_url || '' } : { type: 'image', img: best(n) };
  const kids = sm.edge_sidecar_to_children && sm.edge_sidecar_to_children.edges;
  const cap = sm.edge_media_to_caption && sm.edge_media_to_caption.edges && sm.edge_media_to_caption.edges[0];
  return { user: (sm.owner && sm.owner.username) || '', caption: (cap && cap.node && cap.node.text) || '', date: sm.taken_at_timestamp ? new Date(sm.taken_at_timestamp * 1000).toISOString() : '',
    items: (kids && kids.length ? kids.map(e => one(e.node || {})) : [one(sm)]).filter(k => k.img || k.video), src: 'embed' };
}
function findMedia(o, depth) {   // dig the post out of whatever shape the page's data comes in
  if (!o || typeof o !== 'object' || depth > 8) return null;
  if (o.shortcode_media) return o.shortcode_media;
  if (o.xdt_shortcode_media) return o.xdt_shortcode_media;
  if ((o.display_url || o.edge_sidecar_to_children) && (o.owner || o.shortcode)) return o;
  for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object') { const f = findMedia(v, depth + 1); if (f) return f; } }
  return null;
}
function parseEmbed(html) {
  // a) the post data the embed page carries as JSON (in "contextJSON" or "gql_data")
  for (const m of html.matchAll(/"contextJSON"\s*:\s*"((?:\\.|[^"\\])*)"/g)) {
    try { const ctx = JSON.parse(JSON.parse('"' + m[1] + '"')); const sm = findMedia(ctx, 0); const r = fromMedia(sm); if (r && r.items.length) return r; } catch (e) { /* next */ }
  }
  for (const m of html.matchAll(/__additionalDataLoaded\(\s*['"][^'"]*['"]\s*,\s*(\{[\s\S]*?\})\s*\);?\s*<\/script>/g)) {
    try { const r = fromMedia(findMedia(JSON.parse(m[1]), 0)); if (r && r.items.length) return r; } catch (e) { /* next */ }
  }
  // b) plain page: the picture(s) shown, the name and the caption
  const imgs = [...html.matchAll(/<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]*>/g)].map(t => { const s = t[0].match(/\ssrcset="([^"]+)"/), src = t[0].match(/\ssrc="([^"]+)"/);
    if (s) { const parts = decode(s[1]).split(',').map(p => p.trim().split(/\s+/)); parts.sort((a, b) => (parseInt(b[1]) || 0) - (parseInt(a[1]) || 0)); return parts[0][0]; } return src ? decode(src[1]) : ''; }).filter(Boolean);
  const user = (html.match(/class="UsernameText"[^>]*>([^<]+)</) || [])[1] || (html.match(/class="Username"[^>]*>(?:<[^>]+>)*([^<]+)</) || [])[1] || '';
  const capM = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/);
  const caption = capM ? decode(capM[1].replace(/<br\s*\/?>/g, '\n').replace(/<a[^>]*class="CaptionUsername"[^>]*>[\s\S]*?<\/a>/, '').replace(/<[^>]+>/g, '')).trim() : '';
  if (!imgs.length) return null;
  return { user: decode(user).trim(), caption, date: '', items: [...new Set(imgs)].map(u => ({ type: 'image', img: u })), src: 'embed-page', partial: /Sidecar|GlyphSidecar|carousel/i.test(html) };
}
async function fromEmbed(code) {
  for (const path of [`/p/${code}/embed/captioned/`, `/p/${code}/embed/`]) {
    const r = await getText('https://www.instagram.com' + path, 6000);
    if (r.text) { const p = parseEmbed(r.text); if (p) return p; }
  }
  return null;
}

async function get(body) {
  const code = codeOf(body && body.url);
  let p = await fromOwn(code);
  if (!p) p = await fromEmbed(code);
  if (!p || !p.items.length) throw new HttpError(502, 'ig_unavailable', 'Instagram didn’t let us read that post — it may be private, deleted, age-restricted, or Instagram is blocking for now. Try again later, or screenshot it.');
  const isReel = /\/(reel|reels|tv)\//i.test(String(body.url || ''));
  return { code, url: `https://www.instagram.com/${isReel ? 'reel' : 'p'}/${code}/`, user: String(p.user || '').slice(0, 40), caption: String(p.caption || '').slice(0, 2200), date: p.date || '',
    items: p.items.slice(0, 20).map(k => ({ type: k.type, img: okCdn(k.img) ? k.img : '', video: okCdn(k.video) ? k.video : '' })), src: p.src, partial: !!p.partial };
}

// fetch one picture for the browser (Instagram's picture links can't be saved straight from HQ)
async function pic(body) {
  const u = String((body && body.u) || '');
  if (!okCdn(u)) throw new HttpError(400, 'bad_pic', 'That isn’t an Instagram picture link.');
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(u, { headers: { 'user-agent': UA, referer: 'https://www.instagram.com/' }, signal: ctl.signal });
    if (!r.ok) throw new HttpError(502, 'pic_failed', 'Instagram wouldn’t hand over that picture (the link may have expired) — press Get pictures again.');
    let type = (r.headers.get('content-type') || 'image/jpeg').split(';')[0].trim(); if (!/^image\/(jpeg|png|webp|heic|avif)$/.test(type)) type = 'image/jpeg';
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 3.5e6) throw new HttpError(413, 'too_big', 'That picture is too big to pass through — open it and save it from there.');
    return { dataUrl: `data:${type};base64,${buf.toString('base64')}` };
  } finally { clearTimeout(t); }
}

module.exports = { get, pic, codeOf, parseEmbed };
