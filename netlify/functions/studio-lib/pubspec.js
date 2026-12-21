'use strict';
/*
 * 📤 "Publish exactly like this" — the posting details for a Board card in 📅 Scheduled, read by Muse through the bridge.
 * Stored NEXT TO the card (the Board's own data is never changed by this file):
 *   hq/pub/<cardId>   spec (below) + status per platform
 *   hq/pub/index      { ids: [cardId, …] }   cards that have publish details
 *
 * spec = {
 *   platforms: ['instagram','facebook','threads','whatsapp'],     // facebook = the Auntie Tobi Facebook PAGE, never a personal profile
 *   date: 'yyyy-mm-dd', time: 'HH:MM' (Europe/London, default 19:00),
 *   caption,                                                       // master caption
 *   captions: { igfb, threads, whatsapp },                         // optional versions ('' = use the master)
 *   hashtags: ['#…'], firstComment, tags: ['@…'], collabs: ['@…'], location, link,
 *   media: [{ kind: 'image'|'video', ref, alt }], cover,           // in posting order; image ref = HQ picture id (i…), video ref = Finished video id (n…)
 *   format: 'post'|'carousel'|'reel'|'story',
 *   music: { title, artist, link, start: 'm:ss', mode: 'reminder'|'baked'|'none' },
 *   approved, approvedAt, approvedBy,
 *   status: { <platform>: { state, url, at, note } }               // draft|approved|claimed|scheduled|published|failed|skipped-duplicate
 * }
 * Instagram licensed music can't be attached to photo carousels or Stories by HQ or Muse — 'reminder' means Muse reminds Seun to
 * add the song herself in the Instagram app; 'baked' means the music is already inside the video file; 'none' means no music.
 */
const core = require('./core');

const PLATFORMS = ['instagram', 'facebook', 'threads', 'whatsapp'];
const NAMES = { instagram: 'Instagram', facebook: 'Facebook Page', threads: 'Threads', whatsapp: 'WhatsApp Channel' };
const LIMITS = { instagram: 2200, facebook: 1024, threads: 500 };   // characters, hashtags included (as Seun asked)
const STATES = ['draft', 'approved', 'claimed', 'scheduled', 'published', 'failed', 'skipped-duplicate'];
const MODES = ['reminder', 'baked', 'none'];
const FORMATS = ['post', 'carousel', 'reel', 'story'];
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const isTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ''));
const txt = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, n);
const handles = v => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[\s,]+/)).map(h => String(h).trim()).filter(Boolean).map(h => (h.startsWith('@') ? h : '@' + h)).filter(h => /^@[A-Za-z0-9._]{1,30}$/.test(h)))].slice(0, 20);
const tags = v => [...new Set((Array.isArray(v) ? v : String(v || '').split(/[\s,]+/)).map(t => String(t).trim()).filter(Boolean).map(t => (t.startsWith('#') ? t : '#' + t)).filter(t => /^#[0-9A-Za-z_À-ɏ]{1,60}$/.test(t)))].slice(0, 30);

// 🇬🇧 a London wall-clock date + time → the exact moment (GMT / BST)
function londonMs(day, hm) {
  if (!isDay(day) || !isTime(hm)) return NaN;
  const [h, m] = hm.split(':').map(Number), guess = Date.parse(`${day}T${hm}:00Z`);
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess));
  const lh = +p.find(x => x.type === 'hour').value, lm = +p.find(x => x.type === 'minute').value;
  let diff = ((lh * 60 + lm) - (h * 60 + m) + 1440) % 1440; if (diff > 720) diff -= 1440;
  return guess - diff * 60000;
}

function clean(raw, prev) {
  const r = raw && typeof raw === 'object' ? raw : {}, p = prev || {};
  const has = k => r[k] !== undefined;
  const mu = has('music') ? (r.music || {}) : (p.music || {});
  const caps = has('captions') ? (r.captions || {}) : (p.captions || {});
  const out = {
    platforms: has('platforms') ? PLATFORMS.filter(x => (r.platforms || []).includes(x)) : (p.platforms || ['instagram', 'facebook']),
    date: has('date') ? (isDay(r.date) ? r.date : '') : (p.date || ''),
    time: has('time') ? (isTime(r.time) ? r.time : '19:00') : (p.time || '19:00'),
    caption: has('caption') ? txt(r.caption, 6000) : (p.caption || ''),
    captions: { igfb: txt(caps.igfb, 6000), threads: txt(caps.threads, 2000), whatsapp: txt(caps.whatsapp, 6000) },
    hashtags: has('hashtags') ? tags(r.hashtags) : (p.hashtags || []),
    firstComment: has('firstComment') ? txt(r.firstComment, 2200) : (p.firstComment || ''),
    tags: has('tags') ? handles(r.tags) : (p.tags || []),
    collabs: has('collabs') ? handles(r.collabs).slice(0, 5) : (p.collabs || []),
    location: has('location') ? txt(r.location, 120) : (p.location || ''),
    link: has('link') ? (/^https:\/\/\S{3,400}$/i.test(String(r.link || '').trim()) ? String(r.link).trim() : '') : (p.link || ''),
    format: has('format') ? (FORMATS.includes(r.format) ? r.format : 'post') : (p.format || 'post'),
    media: has('media') ? (Array.isArray(r.media) ? r.media : []).map(m => ({ kind: m && m.kind === 'video' ? 'video' : 'image', ref: String(m && m.ref || ''), alt: txt(m && m.alt, 300) }))
      .filter(m => (m.kind === 'image' ? /^i[a-z0-9]{6,30}$/ : /^n[a-f0-9]{12}$/).test(m.ref)).slice(0, 20) : (p.media || []),
    cover: has('cover') ? (/^i[a-z0-9]{6,30}$/.test(String(r.cover || '')) ? r.cover : '') : (p.cover || ''),
    music: { title: txt(mu.title, 120), artist: txt(mu.artist, 120), link: /^https:\/\/\S{3,400}$/i.test(String(mu.link || '').trim()) ? String(mu.link).trim() : '', start: /^\d{1,2}:[0-5]\d$/.test(String(mu.start || '')) ? mu.start : '', mode: MODES.includes(mu.mode) ? mu.mode : (mu.title ? '' : 'none') },
    status: p.status || {},
    claim: p.claim || null,   // 🤖 Muse's 30-minute claim — only the Muse bridge changes it
  };
  // approval belongs to these exact details: any change takes the tick off
  const same = prev && JSON.stringify(fingerprint(out)) === JSON.stringify(fingerprint(prev));
  if (has('approved')) { out.approved = !!r.approved; out.approvedAt = r.approved ? (same && p.approved ? p.approvedAt : core.nowIso()) : ''; out.approvedBy = r.approved ? (r.approvedBy || p.approvedBy || '') : ''; }
  else { out.approved = !!(p.approved && same); out.approvedAt = out.approved ? p.approvedAt : ''; out.approvedBy = out.approved ? p.approvedBy : ''; }
  return out;
}
function fingerprint(s) { const o = Object.assign({}, s); delete o.status; delete o.claim; delete o.approved; delete o.approvedAt; delete o.approvedBy; return o; }

// the exact text each platform gets (caption + hashtags)
function textFor(s, platform) {
  const base = (platform === 'threads' && s.captions.threads) || (platform === 'whatsapp' && s.captions.whatsapp) || ((platform === 'instagram' || platform === 'facebook') && s.captions.igfb) || s.caption;
  const tagsLine = platform === 'whatsapp' ? '' : s.hashtags.join(' ');
  const linkLine = platform === 'whatsapp' && s.link ? '\n\n' + s.link : '';
  return (base + (tagsLine ? '\n\n' + tagsLine : '') + linkLine).trim();
}
const count = t => Array.from(String(t || '')).length;   // emoji count as one

// ✅ what's missing before Muse may take it — and caption-limit warnings (never cut silently)
function check(s, card, now) {
  const missing = [], warnings = [], t = now || Date.now();
  if (card && card.status !== 'scheduled') missing.push('Put the card in 📅 Scheduled');
  if (!s.platforms.length) missing.push('Choose at least one platform');
  const when = londonMs(s.date, s.time);
  if (!s.date || !s.time) missing.push('Pick a date and time');
  else if (!(when > t)) missing.push('Pick a date and time in the future (UK time)');
  const social = s.platforms.filter(x => x !== 'whatsapp');
  if (social.some(x => x === 'instagram' || x === 'facebook') && !s.media.length) missing.push('Add the final media (picture, carousel slides or video)');
  if (s.format === 'carousel' && s.media.length && s.media.length < 2) missing.push('A carousel needs at least 2 slides');
  if (s.format === 'reel' && !s.media.some(m => m.kind === 'video')) missing.push('A Reel needs the video');
  if (!s.caption.trim() && !s.captions.igfb.trim()) missing.push('Write the caption');
  if (s.platforms.includes('threads') && !(s.captions.threads || s.caption).trim()) missing.push('Write the Threads text');
  if (s.music.title && !s.music.mode) missing.push('Choose what happens with the music (remind me, already in the video, or no music)');
  if (s.music.mode === 'baked' && !s.media.some(m => m.kind === 'video')) missing.push('“Music already in the video” needs a video');
  if (!s.approved) missing.push('Tick ✅ “Publish exactly like this”');
  for (const p of s.platforms) {
    if (!LIMITS[p]) continue;
    const n = count(textFor(s, p));
    if (n > LIMITS[p]) warnings.push(`${NAMES[p]} text is ${n} characters — over the ${LIMITS[p]} limit by ${n - LIMITS[p]}. Shorten it (or add a separate ${p === 'threads' ? 'Threads' : 'Instagram/Facebook'} version); nothing is cut automatically.`);
  }
  if (s.music.mode === 'reminder' && s.music.title) warnings.push('Music: Instagram songs can’t be added automatically — Muse will remind you to add “' + s.music.title + '” in the Instagram app' + (s.music.start ? ' from ' + s.music.start : '') + '.');
  return { ready: !missing.length && !warnings.some(w => /over the/.test(w)), missing, warnings, at: isNaN(when) ? '' : new Date(when).toISOString() };
}

// 📝 the bridge Notes block (keeps cards set up the old way working; "Import from Notes")
function toNotes(s) {
  return ['PLATFORMS: ' + s.platforms.map(p => NAMES[p]).join(', '), 'DATE/TIME: ' + (s.date || '?') + ' ' + (s.time || '19:00') + ' (UK)',
    'MUSIC: ' + (s.music.title ? s.music.title + (s.music.artist ? ' — ' + s.music.artist : '') + (s.music.link ? ' ' + s.music.link : '') + (s.music.start ? ' from ' + s.music.start : '') : 'none'),
    'MUSIC MODE: ' + (s.music.mode || 'none'), 'TAGS: ' + [].concat(s.tags, s.collabs.map(c => c + ' (collab)')).join(' '), 'LOCATION: ' + (s.location || ''),
    'FIRST COMMENT: ' + (s.firstComment || ''), 'APPROVED: ' + (s.approved ? 'yes' : 'no')].join('\n');
}
function fromNotes(notes) {
  const o = {}, get = k => { const m = String(notes || '').match(new RegExp('^\\s*' + k + '\\s*:\\s*(.*)$', 'im')); return m ? m[1].trim() : null; };
  const pl = get('PLATFORMS'); if (pl != null) o.platforms = PLATFORMS.filter(p => new RegExp(p === 'facebook' ? 'facebook|fb' : p === 'whatsapp' ? 'whatsapp' : p, 'i').test(pl));
  const dt = get('DATE\\/TIME') || get('DATE'); if (dt) { const d = dt.match(/(\d{4}-\d{2}-\d{2})/), tm = dt.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/); if (d) o.date = d[1]; if (tm) o.time = tm[1].padStart(2, '0') + ':' + tm[2]; }
  const mu = get('MUSIC'); if (mu != null && !/^none$/i.test(mu)) { const link = (mu.match(/https:\/\/\S+/) || [])[0] || '', start = (mu.match(/from\s+(\d{1,2}:[0-5]\d)/i) || [])[1] || ''; const rest = mu.replace(link, '').replace(/from\s+\d{1,2}:[0-5]\d/i, '').trim(); const [title, artist] = rest.split(/\s+[—–-]\s+/); o.music = { title: title || '', artist: artist || '', link, start }; }
  const mm = get('MUSIC MODE'); if (mm != null) { o.music = o.music || {}; o.music.mode = /baked|built/i.test(mm) ? 'baked' : /remind/i.test(mm) ? 'reminder' : 'none'; }
  const tg = get('TAGS'); if (tg != null) { o.tags = []; o.collabs = []; const re = /(@[A-Za-z0-9._]+)(\s*\(collab\))?/g; let m; while ((m = re.exec(tg))) (m[2] ? o.collabs : o.tags).push(m[1]); }
  const lo = get('LOCATION'); if (lo != null) o.location = lo;
  const fc = get('FIRST COMMENT'); if (fc != null) o.firstComment = fc;
  const ap = get('APPROVED'); if (ap != null) o.approved = /^(yes|y|true|✅)/i.test(ap);
  return o;
}

// 🔁 likely duplicate: a very similar caption already published on that platform in the last 14 days
function words(t) { return new Set(String(t || '').toLowerCase().replace(/#[\w]+/g, ' ').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2)); }
function similar(a, b) { const A = words(a), B = words(b); if (!A.size || !B.size) return 0; let n = 0; A.forEach(w => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size); }
function duplicates(s, others, now) {
  const t = now || Date.now(), out = [];
  for (const o of others || []) {
    for (const p of s.platforms) {
      const st = o.spec && o.spec.status && o.spec.status[p];
      if (!st || st.state !== 'published' || !st.at || t - Date.parse(st.at) > 14 * 864e5) continue;
      const sc = similar(textFor(s, p), textFor(o.spec, p));
      if (sc >= 0.8) out.push({ platform: p, cardId: o.id, url: st.url || '', score: Math.round(sc * 100) / 100 });
    }
  }
  return out;
}

module.exports = { fingerprint, clean, check, textFor, toNotes, fromNotes, duplicates, londonMs, PLATFORMS, NAMES, LIMITS, STATES, MODES };
