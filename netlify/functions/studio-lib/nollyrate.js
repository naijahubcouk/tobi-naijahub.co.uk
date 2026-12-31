'use strict';
/*
 * 🎬 Nollywood stage 2 — Auntie Tobi viewers' ratings (1–10) and comments, and the weekly 🏆 Top 10 carousel.
 * Ratings are Auntie Tobi's own (never mixed with YouTube's views/likes). They come from:
 *   • the page / app: one rating per device per film (and at most 3 per connection), change it any time
 *   • comments on our OWN Top 10 Instagram posts ("#3 8" or "Love In Lagos 8"), one rating per Instagram account per film
 * A film only shows a score once it has 5 ratings; the favourites list uses a fair (weighted) score.
 * Storage:
 *   hq/nolly/rate/<filmId>  { v: { <voter>: { s, at, src, ip } }, c: [{ id, voter, name, text, at, st: 'live'|'held', src }] }
 *   hq/nolly/rated          { items: { <filmId>: { n, sum } } }
 *   hq/nolly/iglog          { items: [{ id, at, user, voter, film, title, s, text }] }   (last 300)
 *   hq/nolly/top10          { weeks: [{ wk, at, car, by, films: [{ id, rank, name }] }] }  (last 8)
 *   hq/nolly/igm/<mediaId>  { top: bool, wk }      is this Instagram post one of our Top 10 posts?
 * Nothing here posts anywhere — the Top 10 carousel waits in 🎠 Carousel Studio.
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;
const nolly = require('./nolly');

const RK = id => `hq/nolly/rate/${id}`, IX = 'hq/nolly/rated', IGL = 'hq/nolly/iglog', TK = 'hq/nolly/top10', IGM = id => `hq/nolly/igm/${id}`;
const MIN_SHOW = 5, PRIOR = 5, TAG = '#AuntieTobiTop10';
const FILM_ID = /^[A-Za-z0-9_-]{6,20}$/;
const clean = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const CM = () => require('./artcomments')._t;   // the same link / phone / rude-word checks as article comments
const r1 = x => Math.round(x * 10) / 10;

// ✂️ "LOVE IN LAGOS - Bimbo Ademoye 2026 Latest Nigerian Movie" → "Love In Lagos"
function shortTitle(t) {
  let s = String(t || '').split(/\s[-–—|]\s|\s\(|\s\[|\||\s(?:starring|ft\.?|feat\.?|featuring)\s/i)[0];
  s = s.replace(/\b(full movie|latest|new|nigerian|nollywood|yoruba|igbo|movies?|20\d\d)\b/gi, ' ').replace(/[^\p{L}\p{N}' ]/gu, ' ').replace(/\s+/g, ' ').trim();
  s = s || String(t || '').slice(0, 60);
  if (s === s.toUpperCase() && /[A-Z]{3}/.test(s)) s = s.toLowerCase().replace(/(^|[\s'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());   // CAPITALS → Title Case
  return s;
}
const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
const nameOf = f => (f.tags && f.tags.name) || shortTitle(f.title || f.t);

// 💬 read ratings from an Instagram comment. list = [{ id, rank, name }]
function parseIg(text, list) {
  const t = String(text || ''), out = [], seen = new Set();
  const push = (f, s) => { if (f && s >= 1 && s <= 10 && !seen.has(f.id)) { seen.add(f.id); out.push({ id: f.id, s }); } };
  // "#3 8", "#3 - 8/10", "#3: 9", several in one comment
  const re = /#\s*(10|[1-9])\b[\s:=\-–—,]*(?:is\s+|gets\s+|a\s+)?(10|[1-9])(?:[.,]\d)?(?:\s*\/\s*10)?(?!\d)/gi; let m;
  while ((m = re.exec(t))) push(list.find(f => f.rank === Number(m[1])), Number(m[2]));
  if (out.length) return out;
  // "Love In Lagos 8" / "love in lagos was a 9/10"
  const low = norm(t);
  const score = (() => { const all = [...t.matchAll(/(?:^|[^\d#])(10|[1-9])(?:[.,]\d)?(?:\s*\/\s*10)?(?!\d)/g)]; return all.length === 1 ? Number(all[0][1]) : 0; })();
  if (!score) return out;
  const hits = list.filter(f => { const n = norm(f.name); return n.length >= 4 && new RegExp('(^| )' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( |$)').test(low); });
  if (hits.length === 1) push(hits[0], score);
  return out;
}

// ⚖️ fair score: a few ratings can't top the list
function fair(n, sum, mean) { return (PRIOR * mean + sum) / (PRIOR + n); }
async function index() { return ((await getJson(IX).catch(() => null)) || { items: {} }).items || {}; }
function meanOf(items) { let n = 0, s = 0; Object.values(items).forEach(x => { n += x.n; s += x.sum; }); return n >= 20 ? s / n : 6.5; }
async function scores() {
  const items = await index(), mean = meanOf(items), out = {};
  Object.entries(items).forEach(([id, x]) => { if (x.n > 0) out[id] = { n: x.n, avg: r1(x.sum / x.n), fair: fair(x.n, x.sum, mean) }; });
  return out;
}

// 🗳️ one vote (a new one, or a change of mind)
async function vote(film, voter, s, meta) {
  let res = null;
  await cas(RK(film), cur => {
    cur = cur || { v: {}, c: [] }; cur.v = cur.v || {}; cur.c = cur.c || [];
    if (meta.ipMax && meta.ip && !cur.v[voter] && Object.values(cur.v).filter(x => x.ip === meta.ip).length >= meta.ipMax) throw new HttpError(429, 'ip', 'Thanks! This film already has ratings from your connection.');
    cur.v[voter] = { s, at: core.nowIso(), src: meta.src, ...(meta.ip ? { ip: meta.ip } : {}) };
    const vs = Object.values(cur.v); res = { n: vs.length, sum: vs.reduce((a, x) => a + x.s, 0) };
    return cur;
  });
  await cas(IX, cur => { cur = cur || { items: {} }; cur.items = cur.items || {}; if (res.n) cur.items[film] = res; else delete cur.items[film]; return cur; });
  return res;
}
async function unvote(film, voter) {
  let res = null;
  await cas(RK(film), cur => { if (!cur || !cur.v || !cur.v[voter]) return undefined; delete cur.v[voter]; const vs = Object.values(cur.v); res = { n: vs.length, sum: vs.reduce((a, x) => a + x.s, 0) }; return cur; });
  if (res) await cas(IX, cur => { cur = cur || { items: {} }; if (res.n) cur.items[film] = res; else delete cur.items[film]; return cur; });
  return !!res;
}

async function filmFrom(id) { const st = await nolly.films(); return (st.items || {})[id] || null; }

// 🌍 public: a film's Auntie Tobi score + the latest comments
async function filmInfo(id, device) {
  if (!FILM_ID.test(String(id || ''))) throw new HttpError(400, 'invalid', 'That film can’t be found.');
  const r = (await getJson(RK(id)).catch(() => null)) || { v: {}, c: [] }, vs = Object.values(r.v || {});
  const n = vs.length, sum = vs.reduce((a, x) => a + x.s, 0);
  const mine = /^[a-f0-9]{24}$/.test(String(device || '')) ? (r.v || {})['d:' + core.hmac('nv:' + device).slice(0, 20)] : null;
  return { id, n, avg: n >= MIN_SHOW ? r1(sum / n) : null, need: Math.max(0, MIN_SHOW - n), mine: mine ? mine.s : null,
    comments: (r.c || []).filter(c => c.st === 'live').slice(0, 6).map(c => ({ name: c.name, text: c.text, at: c.at, s: c.s || null })) };
}

// 🌍 public: rate a film (and maybe say a line about it)
async function rateWeb(raw, ip) {
  raw = raw || {};
  if (raw.website) throw new HttpError(400, 'invalid', 'Something went wrong — please try again.');   // 🪤 hidden spam box
  const id = String(raw.id || ''), s = Number(raw.s), device = String(raw.v || '');
  if (!FILM_ID.test(id)) throw new HttpError(400, 'invalid', 'That film can’t be found.');
  if (!Number.isInteger(s) || s < 1 || s > 10) throw new HttpError(400, 'score', 'Pick a score from 1 to 10.');
  if (!/^[a-f0-9]{24}$/.test(device)) throw new HttpError(400, 'device', 'Please refresh the page and try again.');
  const text = clean(raw.text, 280), name = clean(raw.name, 40);
  if (text && name.length < 2) throw new HttpError(400, 'name', 'Please add your first name with your comment.');
  const f = await filmFrom(id); if (!f) throw new HttpError(404, 'not_found', 'That film isn’t on the page any more.');
  await core.rateLimit('nr-hour', ip || 'x', 40, 60 * 60 * 1000, 'Thanks! That’s a lot of ratings this hour — please try again a little later.');
  const ipH = core.hmac(`nr:${ip || ''}`).slice(0, 16), voter = 'd:' + core.hmac('nv:' + device).slice(0, 20);
  await vote(id, voter, s, { src: 'web', ip: ipH, ipMax: 3 });
  let held = false;
  if (text) {
    if (raw.text && String(raw.text).length) await core.rateLimit('nr-cm-day', ip || 'x', 10, 24 * 60 * 60 * 1000, 'Thanks! That’s the most comments for today — please come back tomorrow.');
    const T = CM(); held = T.LINK.test(text) || T.PHONE.test(text) || T.RUDE.test(text) || T.RUDE.test(name) || T.LINK.test(name);
    const c = { id: 'm' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), voter, name, text, s, at: core.nowIso(), st: held ? 'held' : 'live', src: 'web' };
    await cas(RK(id), cur => { cur = cur || { v: {}, c: [] }; cur.c = [c].concat((cur.c || []).filter(x => x.voter !== voter)).slice(0, 200); return cur; });   // one comment per person per film
    await cas('hq/nolly/cmq', cur => { cur = cur || { items: [] }; cur.items = [{ film: id, title: f.title, id: c.id, voter, at: c.at }].concat((cur.items || []).filter(x => !(x.film === id && x.voter === voter))).slice(0, 300); return cur; });
  }
  return Object.assign(await filmInfo(id, device), { ok: true, held });
}

// 📸 a comment on one of our own Instagram posts (called from the Instagram webhook)
async function isTop10Media(pageId, mediaId) {
  const hit = await getJson(IGM(mediaId)).catch(() => null); if (hit) return hit;
  const token = await require('./igauto').tokenFor(pageId).catch(() => ''); if (!token) return { top: false };
  let j = {}; try { j = await (await fetch(`https://graph.instagram.com/v21.0/${encodeURIComponent(mediaId)}?fields=caption,timestamp&access_token=${encodeURIComponent(token)}`)).json(); } catch (_) { return { top: false }; }
  const top = String(j.caption || '').toLowerCase().includes(TAG.toLowerCase());
  const weeks = ((await getJson(TK).catch(() => null)) || { weeks: [] }).weeks || [];
  const when = Date.parse(j.timestamp || '') || Date.now(), wk = top ? (weeks.find(w => Date.parse(w.at) <= when + 36e5) || weeks[0] || {}).wk || '' : '';
  const out = { top: top && !!wk, wk }; await setJson(IGM(mediaId), out); return out;
}
async function fromInstagram(pageId, v) {
  const from = v && v.from && v.from.id, media = v && v.media && v.media.id;
  if (!from || !media || String(from) === String(pageId) || !v.text) return null;
  const m = await isTop10Media(pageId, String(media)); if (!m.top) return null;
  const week = (((await getJson(TK).catch(() => null)) || { weeks: [] }).weeks || []).find(w => w.wk === m.wk); if (!week) return null;
  const got = parseIg(v.text, week.films); if (!got.length) return null;
  const voter = 'ig:' + String(from).slice(0, 30), user = clean(v.from.username, 40);
  for (const g of got) await vote(g.id, voter, g.s, { src: 'ig' });
  await cas(IGL, cur => { cur = cur || { items: [] }; got.forEach(g => { const f = week.films.find(x => x.id === g.id) || {}; cur.items.unshift({ id: 'g' + Date.now().toString(36) + crypto.randomBytes(2).toString('hex'), at: core.nowIso(), user, voter, film: g.id, title: f.name || '', s: g.s, text: clean(v.text, 160) }); }); cur.items = cur.items.slice(0, 300); return cur; });
  return got;
}

// 🏆 the weekly Top 10: this month's most-watched, nudged by Auntie Tobi viewers' scores
function pickTop(arr, sc) {
  const now = Date.now(), age = f => (now - Date.parse(f.at)) / 864e5;
  const score = f => Math.log10((f.views || 0) + 10) + (sc[f.id] && sc[f.id].n >= MIN_SHOW ? (sc[f.id].fair - 6.5) * 0.2 : 0);
  let pool = arr.filter(f => age(f) <= 30);
  if (pool.length < 10) pool = pool.concat(arr.filter(f => age(f) > 30 && age(f) <= 120).sort((a, b) => b.views - a.views).slice(0, 10 - pool.length));
  return pool.sort((a, b) => score(b) - score(a)).slice(0, 10);
}
const nf = v => (v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v || 0));
const ukDate = d => new Date(d).toLocaleDateString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short' });
function weekKey(d) { const x = new Date(d || Date.now()); const t = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); return `${y}-W${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0')}`; }

async function picOf(f) {
  const urls = [`https://i.ytimg.com/vi/${f.id}/maxresdefault.jpg`, f.thumb, `https://i.ytimg.com/vi/${f.id}/hqdefault.jpg`].filter(Boolean);
  for (const u of urls) {
    try {
      const r = await fetch(u); if (!r.ok) continue;
      const type = String(r.headers && r.headers.get ? r.headers.get('content-type') || '' : 'image/jpeg');
      if (!/^image\/(jpeg|png|webp)/.test(type)) continue;
      const b = Buffer.from(await r.arrayBuffer()); if (b.length < 2000 || b.length > 1500000) continue;
      return await require('./hq').saveImage(`data:${type.split(';')[0]};base64,${b.toString('base64')}`);
    } catch (_) { /* try the next size */ }
  }
  return '';
}
function slides(top, sc, pics) {
  const s = [{ kind: 'cover', heading: 'Top 10 **Nollywood movies** this week', body: `On YouTube · w/c ${ukDate(Date.now())} · Rate them 1–10 👇🏾` }];
  top.forEach((f, i) => {
    const r = sc[f.id] && sc[f.id].n >= MIN_SHOW ? ` · ⭐ ${sc[f.id].avg}/10 from Auntie Tobi viewers` : '';
    s.push({ kind: 'tip', heading: `**#${i + 1}** · ${nameOf(f)}`, body: `🎬 ${f.chTitle} on YouTube · 👁 ${nf(f.views)} views${r}\nWatched it? Comment “#${i + 1}” and your score out of 10`, ...(pics[i] ? { pic: { img: pics[i], mode: 'top', fade: 0, size: 0.5 } } : {}) });
  });
  s.push({ kind: 'end', heading: 'Rate them **1–10 in the comments!**', body: 'e.g. “#3 8” · Follow @auntietobi_uk for more' });
  return s;
}
async function makeTop10(by) {
  const st = await nolly.films(), on = new Set((await nolly.cfg()).channels.filter(x => x.on !== false).map(x => x.id));
  const arr = Object.values(st.items || {}).filter(f => on.has(f.ch) && nolly.isFilm(f) && Date.now() - Date.parse(f.upd || 0) <= 30 * 864e5);
  const sc = await scores(), top = pickTop(arr, sc);
  if (top.length < 3) throw new HttpError(409, 'few', 'Not enough films yet — follow a few channels and check YouTube first.');
  const pics = []; for (const f of top) pics.push(await picOf(f));
  const wk = weekKey();
  const caption = `🏆 Top 10 Nollywood movies on YouTube this week 🎬\n\n${top.map((f, i) => `#${i + 1} ${nameOf(f)}`).join('\n')}\n\nWhich have you watched? Rate them 1–10 in the comments — write the film’s number and your score, e.g. “#3 8” 👇🏾 Your ratings build the Auntie Tobi viewers’ favourites list.\n\nAll 10 are free on the films’ official YouTube channels. More picks: auntietobi.co.uk/ytnollywood-movies`;
  const car = await require('./tplcarousel').save({ title: `🏆 Top 10 Nollywood movies — w/c ${ukDate(Date.now())}`, slides: slides(top, sc, pics), numbers: false, caption,
    hashtags: `${TAG} #Nollywood #NollywoodMovies #NigerianMovies #NaijaMovies #NigeriansInUK #AuntieTobi #MovieNight #YouTubeMovies` }, by || 'Auntie Tobi HQ');
  const week = { wk, at: core.nowIso(), car: car.id, by: by || 'weekly', films: top.map((f, i) => ({ id: f.id, rank: i + 1, name: nameOf(f) })) };
  await cas(TK, cur => { cur = cur || { weeks: [] }; cur.weeks = [week].concat((cur.weeks || []).filter(w => w.wk !== wk)).slice(0, 8); return cur; });
  return week;
}
const ukNow = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', hour12: false }).formatToParts(new Date()).map(x => [x.type, x.value])); return { day: p.weekday, hour: Number(p.hour) }; };
async function top10Tick() {
  const u = ukNow(); if (u.day !== 'Mon' || u.hour < 8) return null;
  const wk = weekKey(); let go = false;
  await cas('hq/nolly/top10day', cur => { if (cur && cur.wk === wk) return undefined; go = true; return { wk, at: core.nowIso() }; });
  if (!go) return null;
  return makeTop10('weekly').catch(e => { console.error('[nolly] top 10', e && e.message); return null; });
}

// 🛠️ HQ
async function overview() {
  const sc = await scores(), st = await nolly.films(), items = st.items || {};
  const q = ((await getJson('hq/nolly/cmq').catch(() => null)) || { items: [] }).items || [];
  const comments = [];
  for (const x of q.slice(0, 40)) {
    const r = await getJson(RK(x.film)).catch(() => null), c = r && (r.c || []).find(y => y.id === x.id);
    if (c) comments.push({ film: x.film, title: (items[x.film] && items[x.film].title) || x.title || '', id: c.id, name: c.name, text: c.text, s: c.s, at: c.at, st: c.st });
  }
  const weeks = ((await getJson(TK).catch(() => null)) || { weeks: [] }).weeks || [];
  const n = Object.values(sc).reduce((a, x) => a + x.n, 0);
  return { ratings: n, films: Object.keys(sc).length, shown: Object.values(sc).filter(x => x.n >= MIN_SHOW).length, comments, ig: (((await getJson(IGL).catch(() => null)) || { items: [] }).items || []).slice(0, 40), top10: weeks[0] || null };
}
async function commentAct(film, id, op) {
  if (!FILM_ID.test(String(film || ''))) throw new HttpError(400, 'invalid', 'Unknown film.');
  await cas(RK(film), cur => { if (!cur) return undefined; const c = (cur.c || []).find(x => x.id === id); if (!c) return undefined; if (op === 'show') c.st = 'live'; else cur.c = cur.c.filter(x => x.id !== id); return cur; });
  if (op !== 'show') await cas('hq/nolly/cmq', cur => { if (!cur) return undefined; cur.items = (cur.items || []).filter(x => x.id !== id); return cur; });
  return overview();
}
async function igRemove(id) {
  const L = ((await getJson(IGL).catch(() => null)) || { items: [] }).items || [], e = L.find(x => x.id === id);
  if (e) { await unvote(e.film, e.voter); await cas(IGL, cur => { if (!cur) return undefined; cur.items = cur.items.filter(x => x.id !== id); return cur; }); }
  return overview();
}

module.exports = { MIN_SHOW, TAG, shortTitle, parseIg, fair, scores, vote, unvote, filmInfo, rateWeb, fromInstagram, pickTop, makeTop10, top10Tick, overview, commentAct, igRemove, weekKey, nameOf };
