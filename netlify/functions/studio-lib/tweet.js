'use strict';
/*
 * 🐦 Tweet → Carousel (HQ). Paste an X (Twitter) post link; we read the post from X's free public embed service
 * (the one that powers embedded tweets — no key, no subscription). If that doesn't answer, we try FxTwitter's
 * free public reader. The profile picture and the post's photos are copied into HQ's image store, so the
 * carousel keeps working even if the post is deleted later.
 *
 *   get({ url }) → { id, url, name, handle, verified, date, text, avatar: imgId|'', photos: [imgId], video: bool, src }
 */
const core = require('./core');
const { HttpError } = core;
const hq = require('./hq');

const UA = 'Mozilla/5.0 (compatible; AuntieTobiHQ/1.0; +https://auntietobi.co.uk)';

function idOf(url) {
  const s = String(url || '').trim();
  if (/^\d{6,25}$/.test(s)) return s;
  const m = s.match(/^https?:\/\/(?:www\.|mobile\.|m\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx)\.com\/(?:[A-Za-z0-9_]{1,30}|i\/web|i)\/status(?:es)?\/(\d{6,25})/i);
  if (!m) throw new HttpError(400, 'bad_link', 'That doesn’t look like an X post link. It should look like https://x.com/name/status/123…');
  return m[1];
}

async function getJsonUrl(u, ms) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 4500);
  try {
    const r = await fetch(u, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: ctl.signal });
    if (!r.ok) return { status: r.status };
    const txt = await r.text(); if (!txt || txt[0] !== '{') return { status: 204 };
    return { status: 200, json: JSON.parse(txt) };
  } catch (e) { return { status: 0 }; } finally { clearTimeout(t); }
}

const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'');

// 1 · X's own embed service (syndication) — what embedded tweets on websites use
function synToken(id) { return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, ''); }
async function fromSyndication(id) {
  const r = await getJsonUrl(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${synToken(id)}`);
  const j = r.json; if (!j || !j.user || j.__typename === 'TweetTombstone') return null;
  const note = j.note_tweet && j.note_tweet.note_tweet_results && j.note_tweet.note_tweet_results.result && j.note_tweet.note_tweet_results.result.text || '';
  let text = note || j.text || '';
  const urls = (j.entities && j.entities.urls) || [];
  urls.forEach(u => { if (u.url && u.expanded_url) text = text.split(u.url).join(u.display_url || u.expanded_url); });
  const media = (j.mediaDetails || []);
  media.forEach(m => { if (m.url) text = text.split(m.url).join(''); });
  text = text.replace(/\s*https:\/\/t\.co\/\w+\s*$/g, '');
  const photos = media.filter(m => m.type === 'photo' && m.media_url_https).map(m => m.media_url_https);
  return {
    name: j.user.name || '', handle: j.user.screen_name || '', verified: !!(j.user.is_blue_verified || j.user.verified),
    date: j.created_at || '', text: decode(text).trim(), avatar: (j.user.profile_image_url_https || '').replace('_normal.', '_400x400.'),
    photos, video: media.some(m => m.type === 'video' || m.type === 'animated_gif'), truncated: !note && (!!j.note_tweet || /…\s*(https:\/\/t\.co\/\w+\s*)*$/.test(j.text || '') || String(j.text || '').length >= 270), src: 'x',   // a long post: X's embed only gives the first part
  };
}
// 2 · FxTwitter's free public reader (used if X's embed service doesn't answer)
async function fromFx(id) {
  const r = await getJsonUrl(`https://api.fxtwitter.com/status/${id}`);
  const t = r.json && r.json.tweet; if (!t || !t.author) return null;
  const ph = ((t.media && t.media.photos) || []).map(p => p.url).filter(Boolean);
  return {
    name: t.author.name || '', handle: t.author.screen_name || '', verified: !!(t.author.verification && t.author.verification.verified),
    date: t.created_at || '', text: decode(t.text || (t.raw_text && t.raw_text.text) || '').replace(/\s*https:\/\/t\.co\/\w+\s*$/g, '').trim(),
    avatar: (t.author.avatar_url || '').replace('_normal.', '_400x400.'), photos: ph, video: !!(t.media && t.media.videos && t.media.videos.length), src: 'fx',
  };
}

// 3 · vxTwitter's free public reader (a second try for long posts)
async function fromVx(id) {
  const r = await getJsonUrl(`https://api.vxtwitter.com/Twitter/status/${id}`);
  const t = r.json; if (!t || !t.user_screen_name) return null;
  return { name: t.user_name || '', handle: t.user_screen_name || '', verified: false, date: t.date_epoch ? new Date(t.date_epoch * 1000).toISOString() : '',
    text: decode(t.text || '').replace(/\s*https:\/\/t\.co\/\w+\s*$/g, '').trim(), avatar: (t.user_profile_image_url || '').replace('_normal.', '_400x400.'),
    photos: (t.media_extended || []).filter(m => m.type === 'image').map(m => m.url), video: (t.media_extended || []).some(m => m.type !== 'image'), src: 'vx' };
}

// copy a picture into HQ's image store (returns '' if it can't be fetched)
async function keepPic(u, big) {
  if (!/^https:\/\/(pbs\.twimg\.com|abs\.twimg\.com|[a-z0-9-]+\.twimg\.com)\//i.test(String(u || ''))) return '';
  const q = u.includes('?') ? '&' : '?', tries = big ? [u + q + 'name=medium', u + q + 'name=small'] : [u];   // medium (≈1200px) is plenty for a 1080px slide
  for (const v of tries) {
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4500);
      const r = await fetch(v, { headers: { 'user-agent': UA }, signal: ctl.signal }).finally(() => clearTimeout(t));
      if (!r.ok) continue;
      let type = (r.headers.get('content-type') || '').split(';')[0].trim(); if (type === 'image/jpg') type = 'image/jpeg';
      if (!/^image\/(png|jpeg|webp)$/.test(type)) continue;
      const buf = Buffer.from(await r.arrayBuffer()), dataUrl = `data:${type};base64,${buf.toString('base64')}`;
      if (dataUrl.length > 2150000) continue;   // too big → try the smaller size
      return await hq.saveImage(dataUrl);
    } catch (e) { /* try the next size */ }
  }
  return '';
}

async function get(body) {
  const id = idOf(body && body.url);
  let t = await fromSyndication(id);
  if (!t || !t.text || t.truncated) {   // long post (or X said no): ask the free readers and keep the longest words
    const more = (await Promise.all([fromFx(id), fromVx(id)])).filter(Boolean);
    more.forEach(f => {
      if (!t) { t = f; return; }
      if (f.text && f.text.replace(/…$/, '').length > t.text.replace(/…$/, '').length + 10) { t = Object.assign({}, t, { text: f.text, truncated: false, src: f.src }); }
      if (!t.photos.length && f.photos.length) t.photos = f.photos;
    });
  }
  if (!t) throw new HttpError(502, 'tweet_unavailable', 'X didn’t let us read that post (it may be private, deleted or age-restricted). Paste the words instead.');
  const photos = (t.photos || []).slice(0, 4), want = body && body.pics === false ? [] : photos;
  const [avatar, ...pics] = await Promise.all([keepPic(t.avatar, false), ...want.map(p => keepPic(p, true))]);
  return {
    id, url: `https://x.com/${t.handle || 'i'}/status/${id}`, name: String(t.name).slice(0, 80), handle: String(t.handle).slice(0, 40), verified: !!t.verified,
    date: t.date ? new Date(t.date).toISOString() : '', text: String(t.text || '').slice(0, 6000), avatar: avatar || '', photos: pics.filter(Boolean),
    missedPhotos: want.length - pics.filter(Boolean).length, video: !!t.video, src: t.src, truncated: !!t.truncated,
  };
}

module.exports = { get, idOf, synToken };
