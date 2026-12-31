'use strict';
/*
 * 🎬 Nollywood movies on YouTube — the public page /ytnollywood-movies (website + app) and HQ → 🎬 Nollywood.
 * Seun picks the official Nollywood channels to follow (a suggestion list, or any channel link). Every morning HQ reads
 * their newest uploads with the YouTube Data API, keeps the FULL FILMS (45+ minutes, no trailers), refreshes every film's
 * YouTube numbers, and AI tags new films (genre, language, actors named in the title/description).
 * Lists use YouTube's own numbers as they are: 🔥 Trending (most viewed, uploaded in the last 30 days), 🏆 Most watched,
 * 🆕 New out, ❤️ Most liked. Links open the film on YouTube. YouTube data is refreshed daily and anything not refreshed
 * for 30 days (or gone from YouTube) is deleted. The key (YOUTUBE_API_KEY) lives in Netlify, never in the browser.
 *   hq/nolly/cfg     { channels: [{ id, title, handle, thumb, uploads, subs, on, full, addedAt, checkedAt }] }
 *   hq/nolly/films   { at, items: { <videoId>: film } }
 *   hq/nolly/day     { d, running, at, note }          hq/nolly/job/<id>   background job
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;

const CK = 'hq/nolly/cfg', FK = 'hq/nolly/films', DK = 'hq/nolly/day', JK = id => `hq/nolly/job/${id}`;
const MIN_FILM = 45 * 60, MAX_FILM = 4 * 3600, KEEP_DAYS = 30, MAX_FILMS = 3000, MAX_CHANNELS = 40;
const GENRES = ['Romance', 'Drama', 'Family', 'Comedy', 'Thriller', 'Crime', 'Epic', 'Faith', 'Action'];
const LANGS = ['English', 'Yoruba', 'Igbo', 'Hausa', 'Pidgin'];
const NOT_FILM = /\b(trailer|teaser|behind the scenes|\bbts\b|interview|reaction|skit|music video|official video|livestream|live stream|shorts?|praise|worship|sermon|crusade|vigil|ministration|concert|podcast|hours of|non-?stop|marathon|compilation|church service|sunday service|live service|bible study|devotional|revival|holy ghost service|convention|prayer meeting|webinar|vlog|episode \d+|season \d+)\b/i;
// 🎬 a real film: 45 minutes to 4 hours, no trailer/praise/sermon-type title, and the AI didn't say "not a film"
const isFilm = f => f && f.secs >= MIN_FILM && f.secs <= MAX_FILM && !NOT_FILM.test(f.title || '') && !(f.tags && f.tags.film === false);

// 💡 suggestions to pick from (Dec 2026): filmmakers' own channels first (the safest — the producer owns the film), then
// long-running Nollywood movie channels. Nothing is followed until Seun picks it and checks it's the right channel.
const SUGGEST = [
  ['Uchenna Mbunabo TV', 'Filmmaker’s own channel — one of 2026’s most-watched'], ['Uche Montana TV', 'Actress-producer’s own channel'],
  ['Omoni Oboli TV', 'Omoni Oboli’s own channel'], ['Maurice Sam TV', 'Actor-producer’s own channel'], ['RuthKadiri247', 'Ruth Kadiri’s own channel'],
  ['Bimbo Ademoye TV', 'Bimbo Ademoye’s own channel'], ['Uche Nancy Update TV', 'Uche Nancy’s own channel'], ['Bolaji Ogunmola TV', 'Bolaji Ogunmola’s own channel'],
  ['Sonia Uche TV', 'Sonia Uche’s own channel'], ['Sarian Martin TV', 'Sarian Martin’s own channel'], ['Onyii Alex TV', 'Onyii Alex’s own channel'],
  ['Babarex TV', 'Producer’s own channel'], ['Uduak Isong TV', 'Producer Uduak Isong’s own channel'], ['Mount Zion Film Productions', 'Christian films'],
  ['ibakatv', 'Long-running Nollywood movie channel'], ['YorubaPlus', 'Yoruba movies'], ['IgboNolly', 'Igbo and Nollywood movies'], ['SNollywoodTV', 'Nollywood, Yoruba and Igbo movies'],
].map(([name, why]) => ({ name, why }));

const key = () => core.env('YOUTUBE_API_KEY');
async function yt(path, params) {
  const k = key(); if (!k) throw new HttpError(503, 'no_key', 'Add your YouTube API key in Netlify (YOUTUBE_API_KEY) first — see 🎬 Nollywood in HQ.');
  const u = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  Object.entries(Object.assign({}, params, { key: k })).forEach(([a, b]) => { if (b != null && b !== '') u.searchParams.set(a, String(b)); });
  const r = await fetch(u.toString(), { headers: { Accept: 'application/json' } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const m = (j.error && j.error.message) || `YouTube said ${r.status}`; throw new HttpError(r.status === 403 ? 403 : 502, 'youtube', /quota/i.test(m) ? 'YouTube’s daily limit is used up — it resets overnight (US time).' : `YouTube: ${String(m).replace(/<[^>]+>/g, '').slice(0, 200)}`); }
  return j;
}
const dur = s => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(String(s || '')); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
const thumbOf = t => (t && (t.high || t.medium || t.default) || {}).url || '';
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };

async function cfg() { const c = (await getJson(CK).catch(() => null)) || {}; return { channels: Array.isArray(c.channels) ? c.channels : [] }; }
async function films() { return ((await getJson(FK).catch(() => null)) || { items: {} }); }

// 🔎 find a channel: a channel link, @handle or UC… id → that channel; anything else → YouTube's channel search (top 4)
function channelRef(q) {
  q = String(q || '').trim();
  let m = /youtube\.com\/channel\/(UC[\w-]{20,})/i.exec(q) || /^(UC[\w-]{20,})$/.exec(q); if (m) return { id: m[1] };
  m = /youtube\.com\/(@[\w.\-]{2,})/i.exec(q) || /^(@[\w.\-]{2,})$/.exec(q); if (m) return { handle: m[1] };
  return { q };
}
function chOut(c) { const s = c.snippet || {}, st = c.statistics || {}; return { id: c.id, title: core.cleanText(s.title, 120), handle: s.customUrl || '', thumb: thumbOf(s.thumbnails), about: core.cleanText(s.description, 240), subs: st.hiddenSubscriberCount ? null : Number(st.subscriberCount) || 0, videos: Number(st.videoCount) || 0, uploads: ((c.contentDetails || {}).relatedPlaylists || {}).uploads || '' }; }
async function find(q) {
  const r = channelRef(q);
  if (r.id || r.handle) { const j = await yt('channels', { part: 'snippet,statistics,contentDetails', ...(r.id ? { id: r.id } : { forHandle: r.handle }) }); return (j.items || []).map(chOut); }
  if (String(r.q).length < 2) throw new HttpError(400, 'invalid', 'Type a channel name, or paste its YouTube link.');
  const s = await yt('search', { part: 'snippet', type: 'channel', q: r.q, maxResults: 4, regionCode: 'GB' });
  const ids = (s.items || []).map(x => x.id && x.id.channelId).filter(Boolean); if (!ids.length) return [];
  const j = await yt('channels', { part: 'snippet,statistics,contentDetails', id: ids.join(',') });
  return ids.map(id => (j.items || []).find(c => c.id === id)).filter(Boolean).map(chOut);
}
async function add(id, who) {
  if (!/^UC[\w-]{20,}$/.test(String(id || ''))) throw new HttpError(400, 'invalid', 'That doesn’t look like a YouTube channel.');
  const [c] = await find(id); if (!c || !c.uploads) throw new HttpError(404, 'not_found', 'YouTube couldn’t find that channel.');
  let out;
  await cas(CK, cur => {
    cur = Object.assign({ channels: [] }, cur || {});
    if (cur.channels.some(x => x.id === c.id)) { out = 'have'; return undefined; }
    if (cur.channels.length >= MAX_CHANNELS) throw new HttpError(400, 'too_many', `Up to ${MAX_CHANNELS} channels.`);
    cur.channels.push(Object.assign(c, { on: true, full: false, addedAt: core.nowIso(), by: who || '' })); out = 'added'; return cur;
  });
  return Object.assign(await overview(), { added: out });
}
// 🔄 new suggestions: real channels from YouTube's search (2 searches each time, taking turns), biggest first
const SUG = 'hq/nolly/sug';
const SUG_Q = ['Nollywood full movies', 'Nigerian movies 2026 full movie', 'Yoruba movies full', 'Igbo movies full', 'Nollywood actress official channel', 'Nollywood producer movies channel',
  'Kannywood Hausa movies', 'Nigerian Christian movies', 'Nigerian comedy movies full', 'Nollywood romance movies', 'Nollywood epic movies', 'latest Nollywood movies channel'];
async function sugState() { const s = (await getJson(SUG).catch(() => null)) || {}; return { at: s.at || '', items: s.items || [], hide: s.hide || [], qi: s.qi || 0 }; }
async function suggestMore() {
  const st = await sugState(), c = await cfg(), have = new Set(c.channels.map(x => x.id)), hide = new Set(st.hide);
  const qs = [SUG_Q[st.qi % SUG_Q.length], SUG_Q[(st.qi + 1) % SUG_Q.length]], ids = [];
  for (const q of qs) { const s = await yt('search', { part: 'snippet', type: 'channel', q, maxResults: 25, regionCode: 'GB', relevanceLanguage: 'en' }); (s.items || []).forEach(x => { const id = x.id && x.id.channelId; if (id && !ids.includes(id)) ids.push(id); }); }
  const fresh = ids.filter(id => !have.has(id) && !hide.has(id)).slice(0, 50); let list = [];
  if (fresh.length) { const j = await yt('channels', { part: 'snippet,statistics,contentDetails', id: fresh.join(',') }); list = (j.items || []).map(chOut).filter(x => x.subs != null && x.subs >= 20000 && x.videos >= 20); }
  list.sort((a, b) => b.subs - a.subs);
  const keep = st.items.filter(x => !have.has(x.id) && !hide.has(x.id) && !list.some(y => y.id === x.id));
  const items = list.slice(0, 12).map(x => ({ id: x.id, title: x.title, handle: x.handle, thumb: x.thumb, about: x.about, subs: x.subs, videos: x.videos })).concat(keep).slice(0, 24);
  await setJson(SUG, { at: core.nowIso(), items, hide: st.hide.slice(-300), qi: (st.qi + 2) % SUG_Q.length });
  return Object.assign(await overview(), { newSug: list.length });
}
async function hideSuggestion(id) {
  await cas(SUG, cur => { cur = cur || {}; cur.hide = [...new Set((cur.hide || []).concat(String(id || '')))].slice(-300); cur.items = (cur.items || []).filter(x => x.id !== id); return cur; });
  return overview();
}
async function setChannel(id, on) {
  await cas(CK, cur => { if (!cur) return undefined; const c = (cur.channels || []).find(x => x.id === id); if (!c) return undefined; c.on = !!on; return cur; });
  return overview();
}
async function remove(id) {
  await cas(CK, cur => (cur ? Object.assign(cur, { channels: (cur.channels || []).filter(x => x.id !== id) }) : undefined));
  await cas(FK, cur => { if (!cur || !cur.items) return undefined; Object.keys(cur.items).forEach(k => { if (cur.items[k].ch === id) delete cur.items[k]; }); return cur; });
  return overview();
}

// 🏷️ AI tags for new films — genre and language from the title/description; actors only if their names are written there
async function tag(list) {
  if (!list.length) return {};
  const gen = require('./generate'), settings = await core.getSettings();
  const out = await gen.callModel([
    { role: 'system', content: 'You tag Nollywood films for a "what to watch" guide. Use ONLY what the title and description say. Reply with JSON only.' },
    { role: 'user', content: `For each video give: "film" (true ONLY if it is a feature film / movie — false for sermons, praise or worship, church services, music, podcasts, interviews, vlogs, TV-series episodes, compilations or live streams), "genre" (1–2 of ${JSON.stringify(GENRES)}), "lang" (one of ${JSON.stringify(LANGS)} — the language it is mostly in; English if unclear), "actors" (up to 4 actor names that are WRITTEN in the title or description, else []), "name" (the film's title ONLY, nicely capitalised, without actor names, years or words like "latest Nigerian movie"), "blurb" (one short line on what it's about, from the description; "" if the description says nothing).
Films:
${list.map((f, i) => `${i + 1}. id=${f.id} | ${f.title} | ${String(f.desc || '').replace(/\s+/g, ' ').slice(0, 400)}`).join('\n')}
JSON: {"films":[{"id":"","name":"","genre":[],"lang":"","actors":[],"blurb":""}]}` },
  ], 2500, settings, { json: true, raw: true });
  gen.addGlobal(core.monthKey(), { tool: 'nolly', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let j = {}; try { j = JSON.parse(String(out.text || '').replace(/^```(json)?|```$/g, '').trim()); } catch (_) { j = {}; }
  const by = {};
  (j.films || []).forEach(x => {
    const f = list.find(y => y.id === x.id); if (!f) return;
    const text = `${f.title} ${f.desc || ''}`.toLowerCase();
    by[f.id] = { film: x.film !== false, genre: (Array.isArray(x.genre) ? x.genre : []).filter(g => GENRES.includes(g)).slice(0, 2), lang: LANGS.includes(x.lang) ? x.lang : 'English',
      actors: (Array.isArray(x.actors) ? x.actors : []).map(a => core.cleanText(a, 40)).filter(a => a && text.includes(a.toLowerCase())).slice(0, 4), blurb: core.cleanText(x.blurb, 160), ...(x.name && String(x.name).length <= 80 && text.includes(String(x.name).toLowerCase().split(' ')[0]) ? { name: core.cleanText(x.name, 80) } : {}) };
  });
  return by;
}

// 🔄 the morning check (background, a minute or two): new uploads from each channel + fresh numbers for every film
async function refresh() {
  const c = await cfg(), on = c.channels.filter(x => x.on !== false && x.uploads), notes = [];
  const store = await films(), items = store.items || {}, newIds = new Set(), chOf = {}, skip = new Set(store.skip || []);
  for (const ch of on) {
    try {
      let page = '', n = 0;
      do {
        const j = await yt('playlistItems', { part: 'contentDetails', playlistId: ch.uploads, maxResults: 50, pageToken: page });
        (j.items || []).forEach(x => { const v = x.contentDetails && x.contentDetails.videoId; if (v && !items[v] && !skip.has(v)) { newIds.add(v); chOf[v] = ch; } });
        page = j.nextPageToken || ''; n++;
      } while (page && n < (ch.full ? 1 : 6));   // the first time: the last 300 uploads, then just the newest 50 each day
      ch.full = true; ch.checkedAt = core.nowIso();
    } catch (e) { notes.push(`${ch.title}: ${e.message}`); if (e.code === 'youtube' && /limit/.test(e.message)) break; }
  }
  const all = [...new Set([...Object.keys(items), ...newIds])], seen = new Set(), now = core.nowIso();
  for (const ids of chunk(all, 50)) {
    let j; try { j = await yt('videos', { part: 'snippet,contentDetails,statistics,status', id: ids.join(','), maxResults: 50 }); } catch (e) { notes.push(e.message); if (/limit/.test(e.message)) break; continue; }
    (j.items || []).forEach(v => {
      const s = v.snippet || {}, st = v.statistics || {}, d = dur((v.contentDetails || {}).duration), old = items[v.id];
      seen.add(v.id);
      if (d < MIN_FILM || d > MAX_FILM || NOT_FILM.test(s.title || '') || s.liveBroadcastContent === 'live' || s.liveBroadcastContent === 'upcoming') { delete items[v.id]; if (s.liveBroadcastContent !== 'upcoming') skip.add(v.id); return; }
      if (!old && !chOf[v.id]) return;
      items[v.id] = Object.assign(old || {}, { id: v.id, ch: s.channelId, chTitle: core.cleanText(s.channelTitle, 100), title: core.cleanText(s.title, 160), desc: String(s.description || '').slice(0, 600),
        at: s.publishedAt, secs: d, views: Number(st.viewCount) || 0, likes: st.likeCount == null ? null : Number(st.likeCount) || 0, thumb: thumbOf(s.thumbnails), upd: now });
    });
    ids.forEach(id => { if (!seen.has(id) && items[id]) delete items[id]; });   // gone from YouTube (or private) → gone here
  }
  // 30 days without a refresh → deleted (YouTube's rule)
  Object.keys(items).forEach(k => { if (Date.now() - Date.parse(items[k].upd || 0) > KEEP_DAYS * 864e5) delete items[k]; });
  const untagged = Object.values(items).filter(f => !f.tags || f.tags.film === undefined).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 300);
  for (const part of chunk(untagged, 25)) { try { const t = await tag(part); Object.entries(t).forEach(([id, x]) => { if (items[id]) items[id].tags = x; }); } catch (e) { notes.push('Tagging: ' + e.message); break; } }
  Object.keys(items).forEach(k => { if (!isFilm(items[k])) { skip.add(k); delete items[k]; } });   // 🚫 not a movie → off the list
  const keep = Object.values(items).sort((a, b) => b.views - a.views).slice(0, MAX_FILMS); const out = {}; keep.forEach(f => { out[f.id] = f; });
  await setJson(FK, { at: now, items: out, skip: [...skip].slice(-6000) });
  await cas(CK, cur => { if (!cur) return undefined; (cur.channels || []).forEach(x => { const u = on.find(y => y.id === x.id); if (u) { x.full = u.full; x.checkedAt = u.checkedAt; } }); return cur; });
  return { films: keep.length, added: [...newIds].filter(id => out[id]).length, notes: notes.slice(0, 6) };
}

// background job + the 6am tick
async function start(by) {
  const id = 'j' + crypto.randomBytes(5).toString('hex'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, status: 'waiting', by: by || 'daily', at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/nolly-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[nolly] could not start', e && e.message); }
  return { job: id };
}
async function jobRun(id, t) {
  if (!/^j[a-f0-9]{10}$/.test(String(id || '')) || !/^[a-f0-9]{32}$/.test(String(t || ''))) return;
  const j = await getJson(JK(id)).catch(() => null); if (!j || j.t !== t || j.status !== 'waiting') return;
  j.status = 'working'; await setJson(JK(id), j);
  if (j.kind === 'dcover') { Object.assign(j, await require('./nollyguide').coverRun(j)); j.ended = core.nowIso(); await setJson(JK(id), j); return; }   // ✨ a Discovery thumbnail
  if (j.kind === 'guide') { Object.assign(j, await require('./nollyguide').jobRun(j)); j.ended = core.nowIso(); await setJson(JK(id), j); return; }   // 📝 a Trending Nollywood guide
  try { Object.assign(j, await refresh(), { status: 'done' }); } catch (e) { j.status = 'error'; j.error = (e && e.message) || 'Something went wrong.'; }
  j.ended = core.nowIso(); await setJson(JK(id), j);
  await cas(DK, cur => Object.assign(cur || {}, { running: false, note: j.status === 'done' ? `${j.films} films · ${j.added} new` + (j.notes && j.notes.length ? ' · ⚠️ ' + j.notes.join(' · ') : '') : '⚠️ ' + j.error, endedAt: core.nowIso() })).catch(() => {});
}
const ukHour = () => Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hour12: false }));
async function tick() {
  if (!key() || ukHour() < 6) return null;
  const c = await cfg(); if (!c.channels.some(x => x.on !== false)) return null;
  const d = core.dayKey(); let go = false;
  await cas(DK, cur => { cur = cur || {}; if (cur.d === d) return undefined; go = true; return Object.assign(cur, { d, running: true, at: core.nowIso() }); });
  return go ? start('daily') : null;
}
async function runNow(who) {
  let busy = false;
  await cas(DK, cur => { cur = cur || {}; if (cur.running && Date.now() - Date.parse(cur.at || 0) < 15 * 60000) { busy = true; return undefined; } return Object.assign(cur, { running: true, at: core.nowIso() }); });
  if (busy) throw new HttpError(409, 'busy', 'Already checking YouTube — give it a couple of minutes.');
  return start(who);
}

// 📋 what the page shows: YouTube's own numbers, as they are
function lists(arr) {
  const now = Date.now(), age = f => (now - Date.parse(f.at)) / 864e5;
  return {
    week: arr.filter(f => age(f) <= 7).sort((a, b) => b.views - a.views).slice(0, 24),
    trending: arr.filter(f => age(f) <= 30).sort((a, b) => b.views - a.views).slice(0, 24),
    year: arr.filter(f => age(f) <= 365).sort((a, b) => b.views - a.views).slice(0, 24),
    top: arr.slice().sort((a, b) => b.views - a.views).slice(0, 24),
    fresh: arr.filter(f => age(f) <= 14).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 24),
    loved: arr.filter(f => f.likes != null).sort((a, b) => b.likes - a.likes).slice(0, 24),
  };
}
const slim = f => ({ id: f.id, t: f.title, c: f.chTitle, at: String(f.at || '').slice(0, 10), s: f.secs, v: f.views, l: f.likes, img: f.thumb, g: (f.tags && f.tags.genre) || [], lang: (f.tags && f.tags.lang) || '', a: (f.tags && f.tags.actors) || [], b: (f.tags && f.tags.blurb) || '' });
async function publicData() {
  const st = await films(), onCh = new Set((await cfg()).channels.filter(x => x.on !== false).map(x => x.id));
  const arr = Object.values(st.items || {}).filter(f => onCh.has(f.ch) && isFilm(f) && Date.now() - Date.parse(f.upd || 0) <= KEEP_DAYS * 864e5);
  const L = lists(arr), ids = new Set();
  const sc = await require('./nollyrate').scores().catch(() => ({})), MIN = 5;
  L.fav = arr.filter(f => sc[f.id] && sc[f.id].n >= MIN).sort((a, b) => sc[b.id].fair - sc[a.id].fair).slice(0, 24);
  Object.values(L).forEach(l => l.forEach(f => ids.add(f.id)));
  const pool = arr.sort((a, b) => b.views - a.views).slice(0, 600);   // the picker and filters search the 600 most-watched (+ all listed)
  pool.forEach(f => ids.add(f.id));
  return { at: st.at || '', lists: Object.fromEntries(Object.entries(L).map(([k, l]) => [k, l.map(f => f.id)])), films: arr.filter(f => ids.has(f.id)).map(f => Object.assign(slim(f), sc[f.id] && sc[f.id].n >= MIN ? { r: [sc[f.id].n, sc[f.id].avg] } : {})), genres: GENRES, langs: LANGS };
}
// 🏠 the website home page: this month's trending films (kept 5 minutes)
let HOME = null;
async function homeList() {
  if (HOME && Date.now() - HOME.at < 5 * 60000) return HOME.list;
  const st = await films(), onCh = new Set((await cfg()).channels.filter(x => x.on !== false).map(x => x.id));
  const arr = Object.values(st.items || {}).filter(f => onCh.has(f.ch) && isFilm(f) && Date.now() - Date.parse(f.upd || 0) <= KEEP_DAYS * 864e5);
  const sc = await require('./nollyrate').scores().catch(() => ({})), nameOf = require('./nollyrate').nameOf;
  const one = f => ({ id: f.id, name: nameOf(f), c: f.chTitle, s: f.secs, img: f.thumb, r: sc[f.id] && sc[f.id].n >= 5 ? sc[f.id].avg : null }), L = lists(arr);
  const list = { week: L.week.slice(0, 8).map(one), month: L.trending.slice(0, 8).map(one) };
  HOME = { at: Date.now(), list }; return list;
}
async function overview() {
  const c = await cfg(), st = await films(), d = (await getJson(DK).catch(() => null)) || {};
  const count = {}; Object.values(st.items || {}).forEach(f => { count[f.ch] = (count[f.ch] || 0) + 1; });
  const have = new Set(c.channels.map(x => x.title.toLowerCase()));
  const sg = await sugState(), haveId = new Set(c.channels.map(x => x.id));
  return { fresh: sg.items.filter(x => !haveId.has(x.id)), freshAt: sg.at, key: !!key(), channels: c.channels.map(x => Object.assign({}, x, { films: count[x.id] || 0 })), suggest: SUGGEST.map(s => Object.assign({}, s, { have: have.has(s.name.toLowerCase()) })), films: Object.keys(st.items || {}).length, at: st.at || '', day: d };
}

module.exports = { SUGGEST, GENRES, LANGS, cfg, films, find, add, setChannel, remove, refresh, tag, start, jobRun, tick, runNow, publicData, lists, overview, homeList, suggestMore, hideSuggestion, isFilm, _t: { dur, channelRef, slim } };
