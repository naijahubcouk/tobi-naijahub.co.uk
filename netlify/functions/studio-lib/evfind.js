'use strict';
/*
 * 🔎 Daily Event Finder (HQ → 🎉 Events → 🔎 Daily finder) — file: evfind.js
 * Every day, from the chosen hour (UK time), Auntie Tobi searches the web for upcoming Nigerian events in the UK,
 * opens each event's own page for the real details + flyer, and either
 *   • keeps them waiting in HQ for Publish / Skip ("Wait for me"), or
 *   • puts them live in the app and on www.auntietobi.co.uk/events straight away ("Post automatically").
 * No emails: HQ shows a number on 🎉 Events and a note on Today. Auto-posted events are "not reviewed"
 * until Seun ticks ✅ Reviewed or edits them (see apppub.js), and they wait in her 2027 goals to-do list.
 *
 *   hq/evfind/settings  { on, perDay (1–10), hour (5–20), auto, roundup }
 *   hq/evfind/state     { items: [found…], seen: [key…], cursor, day: { d, n, running, runningAt }, lastRun, lastNote, roundupWeek }
 *   hq/evfind/job/<id>  { id, t, status, by, at, found, posted, error }
 * found = { id, title, eventDate, eventTime, location, link, body, imgId, city, why, query, foundAt, status: new|published|skipped, appId, auto }
 *
 * 🗓️ Thursdays: a "Nigerian events in the UK this weekend" article from the live events goes to 📝 SEO Blog
 * (live straight away when "Post automatically" is on — still "not reviewed" — otherwise waiting for approval).
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;
const apppub = require('./apppub');

const SK = 'hq/evfind/settings', STK = 'hq/evfind/state', JK = id => `hq/evfind/job/${id}`;
const DEF = { on: true, perDay: 5, hour: 7, auto: false, roundup: true };
const WEEKS = 8;
const CITIES = ['London', 'Manchester', 'Birmingham', 'Leeds', 'Liverpool', 'Leicester', 'Nottingham', 'Bristol', 'Sheffield', 'Coventry', 'Milton Keynes', 'Northampton', 'Reading', 'Luton', 'Southampton', 'Newcastle', 'Glasgow', 'Cardiff', 'Bradford', 'Peterborough'];
const SEARCHES = [
  'Nigerian events in {city} {month}', 'Nigerian party {city} {month} tickets', 'Nigerian comedy show UK {month}', 'Nigerian concert UK {month} tickets',
  'Nigerian food festival UK {month}', 'owambe party {city} {month}', 'Nigerian church conference UK {month}', 'Nigerian business networking event UK {month}',
  'Nigerian community event {city} {month}', 'Afrobeats Nigerian artist live {city} {month}', 'Nigerian fashion show UK {month}', 'Nigerian Christmas party UK {month}',
];
const SKIP_URL = /(facebook\.com|instagram\.com|tiktok\.com|twitter\.com|x\.com\/|youtube\.com|wikipedia|reddit\.com|linkedin\.com)/i;
const MAX_ITEMS = 300, MAX_SEEN = 1500;
const str = (s, n) => core.cleanText(s, n);
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const newId = p => p + crypto.randomBytes(5).toString('hex');
const ukHour = () => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/London' }).format(new Date()));
const ukWeekday = () => new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Europe/London' }).format(new Date());
const urlKey = u => { try { const x = new URL(u); return 'u:' + x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '').toLowerCase(); } catch (_) { return ''; } };
const evKey = (title, date) => 't:' + norm(title).split(' ').filter(w => w.length > 2 && !['the', 'and', 'with', 'tickets', 'live', 'uk'].includes(w)).slice(0, 5).join(' ') + '|' + (date || '');

async function settings() { return Object.assign({}, DEF, (await getJson(SK).catch(() => null)) || {}); }
async function saveSettings(raw) {
  raw = raw || {};
  const s = { on: !!raw.on, perDay: Math.min(10, Math.max(1, parseInt(raw.perDay, 10) || 5)), hour: Math.min(20, Math.max(5, parseInt(raw.hour, 10) || 7)), auto: !!raw.auto, roundup: raw.roundup !== false };
  await setJson(SK, s); return s;
}
async function state() { return Object.assign({ items: [], seen: [], cursor: 0, day: null }, (await getJson(STK).catch(() => null)) || {}); }
async function editState(fn) { let out; await cas(STK, cur => { cur = Object.assign({ items: [], seen: [], cursor: 0, day: null }, cur || {}); out = fn(cur); return cur; }); return out; }

// everything already in the app or on the finder list — so nothing is suggested twice
async function knownKeys() {
  const set = new Set(), s = await state();
  for (const p of await apppub.list()) if (p.kind === 'event') { set.add(evKey(p.title, p.eventDate)); const k = urlKey(p.link); if (k) set.add(k); }
  for (const x of s.items) { set.add(evKey(x.title, x.eventDate)); const k = urlKey(x.link); if (k) set.add(k); }
  for (const k of s.seen || []) set.add(k);
  return set;
}

function searchPrompt(query, from, to) {
  return [{ role: 'system', content:
`You help Auntie Tobi — a trusted guide for Nigerians living in the UK — list upcoming events for the Nigerian community. Web search results for the search below are attached.
From those results ONLY, list real events that:
- take place in the UK (England, Scotland, Wales or Northern Ireland), and
- happen on a specific date between ${from} and ${to}, and
- are clearly Nigerian: Nigerian artists or comedians, Nigerian food or culture, Nigerian churches, associations or businesses, owambe, Nigerian Independence or similar.
Skip past events, undated or "every week" listings, events outside the UK, listing/search pages, news articles and anything you are unsure of. Never invent an event, date or link — every field must come from the results.
EVENTBRITE ONLY: "url" must be the event's own Eventbrite page (eventbrite.co.uk/e/… or eventbrite.com/e/…). Skip any event that isn't on Eventbrite.
Return ONLY JSON: {"events":[{"title":"","date":"YYYY-MM-DD","url":"","city":"UK town or city","why":"why it is a Nigerian event, in a few words"}]}  (empty list if none)` },
  { role: 'user', content: `SEARCH: ${query}` }];
}

function nextQuery(cursor) {
  const q = SEARCHES[cursor % SEARCHES.length], city = CITIES[Math.floor(cursor / SEARCHES.length) % CITIES.length];
  const month = new Date(Date.parse(core.dayKey() + 'T12:00:00Z') + (cursor % 2 ? 30 : 0) * 864e5).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return q.replace('{city}', city).replace('{month}', month) + ' site:eventbrite.co.uk';   // 🎟️ Eventbrite only (2 Jan 2027)
}

async function search(query, from, to) {
  const gen = require('./generate'), ai = await core.getSettings();
  const out = await gen.callModel(searchPrompt(query, from, to), 1800, ai, { json: true, raw: true, timeoutMs: 25000, plugins: [{ id: 'web', engine: 'exa', max_results: 10 }] });
  gen.addGlobal(core.monthKey(), { tool: 'events', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, ai).catch(() => {});
  let list = [];
  try { list = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')).events || []; } catch (_) { list = []; }
  return list.map(x => ({ title: str(x && x.title, 160), date: isDay(x && x.date) ? x.date : '', url: str(x && x.url, 500), city: str(x && x.city, 60), why: str(x && x.why, 160) }))
    .filter(x => x.title && x.date >= from && x.date <= to && require('./evmatch').isEB(x.url)).map(x => Object.assign(x, { url: require('./evmatch').cleanEB(x.url) }));
}

// opens the event's own page → the same writer HQ's "Add event" uses + the page's own flyer
async function readEvent(c) {
  const media = require('./eventmedia'), appai = require('./appai');
  const page = await media.readLink(c.url);
  const [d, image] = await Promise.all([appai.write(page.notes, 'event', ''), media.fetchImage(page.imageUrl)]);
  let imgId = '';
  if (image) { try { imgId = await require('./eventsub').saveImage(image); } catch (_) { imgId = ''; } }
  return { title: str(d.title, 160) || c.title, eventDate: isDay(d.eventDate) ? d.eventDate : c.date, eventTime: str(d.eventTime, 60), location: str(d.location, 120) || c.city,
    link: c.url, linkText: 'Get tickets on Eventbrite', body: String(d.body || '').slice(0, 6000), imgId };
}

function toPost(x) { return { kind: 'event', title: x.title, body: x.body || x.title, eventDate: x.eventDate, eventTime: x.eventTime || '', location: x.location || '', link: x.link || '', linkText: x.linkText || (require('./evmatch').isEB(x.link) ? 'Get tickets on Eventbrite' : ''), imgId: x.imgId || '', status: 'live' }; }

// 🔎 one run: search until `want` new events are found (or the searches/time run out)
async function run(want, budgetMs) {
  const t0 = Date.now(), s = await settings(), from = core.dayKey(), to = addDays(from, WEEKS * 7);
  want = Math.min(10, Math.max(1, want || s.perDay));
  const known = await knownKeys(), found = [], tried = [];
  let cursor = (await state()).cursor || 0, searches = 0, posted = 0;
  while (found.length < want && searches < 6 && Date.now() - t0 < budgetMs) {
    const query = nextQuery(cursor++); searches++;
    let list = [];
    try { list = await search(query, from, to); } catch (e) { console.log('[evfind] search failed:', query, e && e.message); continue; }
    for (const c of list) {
      if (found.length >= want || Date.now() - t0 > budgetMs) break;
      const k1 = urlKey(c.url), k2 = evKey(c.title, c.date);
      if (known.has(k1) || known.has(k2)) continue;
      known.add(k1); known.add(k2); tried.push(k1, k2);
      let ev;
      try { ev = await readEvent(c); } catch (e) { console.log('[evfind] could not read', c.url, e && e.message); continue; }
      if (!ev.eventDate || ev.eventDate < from || ev.eventDate > to) continue;
      const k3 = evKey(ev.title, ev.eventDate), k4 = urlKey(ev.link);
      if ((k3 !== k2 && known.has(k3)) || (k4 && k4 !== k1 && known.has(k4))) continue;
      known.add(k3); if (k4) known.add(k4); tried.push(k3, k4);
      const item = Object.assign(ev, { id: newId('v'), city: c.city, why: c.why, query, foundAt: core.nowIso(), status: 'new', appId: '', auto: false });
      if (s.auto) {
        try { const post = await apppub.save(toPost(item), 'event-finder'); item.status = 'published'; item.appId = post.id; item.auto = true; posted++; }
        catch (e) { console.log('[evfind] could not post', e && e.message); }
      }
      found.push(item);
    }
  }
  await editState(st => {
    st.items = found.concat(st.items).slice(0, MAX_ITEMS);
    st.seen = tried.filter(Boolean).concat(st.seen || []).slice(0, MAX_SEEN);
    st.cursor = cursor; st.lastRun = core.nowIso();
    st.lastNote = found.length ? `${found.length} new event${found.length > 1 ? 's' : ''} found${posted ? ` · ${posted} posted automatically` : ''}` : `No new events found (${searches} search${searches > 1 ? 'es' : ''})`;
  });
  return { found: found.length, posted, searches };
}

// background job (searching + reading pages takes a few minutes)
async function start(by, want) {
  const id = newId('j'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, status: 'waiting', by: by || 'daily', want: want || 0, at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/evfind-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[evfind] could not start the background finder', e && e.message); }
  return { job: id };
}
async function jobRun(id, t) {
  if (!/^j[a-f0-9]{10}$/.test(String(id || '')) || !/^[a-f0-9]{32}$/.test(String(t || ''))) return;
  const j = await getJson(JK(id)).catch(() => null);
  if (!j || j.t !== t || j.status !== 'waiting') return;
  j.status = 'working'; j.started = core.nowIso(); await setJson(JK(id), j);
  try { const r = await run(j.want, 12 * 60 * 1000); Object.assign(j, r, { status: 'done' }); }
  catch (e) { j.status = 'error'; j.error = (e && e.message) || 'Something went wrong.'; }
  j.ended = core.nowIso(); await setJson(JK(id), j);
  await editState(st => { if (st.day) st.day.running = false; }).catch(() => {});
}
async function jobCheck(id) {
  const j = await getJson(JK(String(id || ''))).catch(() => null); if (!j) throw new HttpError(404, 'not_found', 'That search has gone.');
  const age = (Date.now() - Date.parse(j.at)) / 1000;
  if (j.status === 'waiting' && age > 120) return { status: 'error', error: 'The finder didn’t start — please try again.' };
  if (j.status === 'working' && age > 16 * 60) return { status: 'error', error: 'That took too long — please try again.' };
  return { status: j.status, found: j.found || 0, posted: j.posted || 0, error: j.error || '' };
}
async function findNow(who) {
  const st = await state();
  if (st.day && st.day.running && Date.now() - Date.parse(st.day.runningAt || 0) < 15 * 60 * 1000) throw new HttpError(409, 'busy', 'Auntie Tobi is already looking for events — give it a few minutes.');
  await editState(x => { x.day = Object.assign({ d: core.dayKey(), n: 0 }, x.day && x.day.d === core.dayKey() ? x.day : {}, { running: true, runningAt: core.nowIso() }); });
  return start(who);
}

// ⏱️ from the 5-minute runner
async function tick() {
  const s = await settings(); if (!s.on) return null;
  let roundup = null;
  if (s.roundup) roundup = await weeklyRoundup().catch(e => { console.error('[evfind] roundup', e && e.message); return null; });
  if (ukHour() < s.hour) return roundup;
  const d = core.dayKey(); let go = false;
  await cas(STK, cur => {
    cur = Object.assign({ items: [], seen: [], cursor: 0, day: null }, cur || {});
    const day = cur.day && cur.day.d === d ? cur.day : { d, n: 0 };
    if (day.n >= 1 || (day.running && Date.now() - Date.parse(day.runningAt || 0) < 15 * 60 * 1000)) return undefined;
    cur.day = Object.assign(day, { n: day.n + 1, running: true, runningAt: core.nowIso() }); go = true; return cur;
  });
  if (!go) return roundup;
  return Object.assign(await start('daily'), roundup ? { roundup } : {});
}

// ── HQ ──
async function overview() {
  const s = await settings(), st = await state(), posts = await apppub.list(), byId = {};
  posts.forEach(p => { byId[p.id] = p; });
  const t = core.dayKey();
  const items = st.items.map(x => { const p = x.appId ? byId[x.appId] : null; return Object.assign({}, x, p ? { live: p.status === 'live', reviewed: !!p.rv, slug: p.slug } : { live: false }); })
    .filter(x => x.status !== 'published' || x.eventDate >= addDays(t, -14));
  return { settings: s, items, waiting: items.filter(x => x.status === 'new' && x.eventDate >= t).length, lastRun: st.lastRun || '', lastNote: st.lastNote || '',
    running: !!(st.day && st.day.running && Date.now() - Date.parse(st.day.runningAt || 0) < 15 * 60 * 1000), review: reviewList(posts) };
}
async function publish(id, edits, who) {
  const st = await state(), x = st.items.find(i => i.id === id);
  if (!x) throw new HttpError(404, 'not_found', 'That event has gone.');
  if (x.status === 'published' && x.appId) throw new HttpError(400, 'done', 'That event is already live.');
  const e = edits || {}, item = Object.assign({}, x);
  ['title', 'eventTime', 'location', 'link', 'body'].forEach(k => { if (typeof e[k] === 'string') item[k] = e[k]; });
  if (isDay(e.eventDate)) item.eventDate = e.eventDate;
  const post = await apppub.save(toPost(item), who);
  await editState(s => { const y = s.items.find(i => i.id === id); if (y) Object.assign(y, { status: 'published', appId: post.id, title: post.title, eventDate: post.eventDate, eventTime: post.eventTime, location: post.location, link: post.link, body: post.body }); });
  return post;
}
// 👁 a found event (with any edits typed in HQ), or a hidden event in the app, as a post for the website preview
async function draftOf(id, edits) {
  const st = await state(), x = st.items.find(i => i.id === id);
  if (x) {
    const e = edits || {}, item = Object.assign({}, x);
    ['title', 'eventTime', 'location', 'link', 'body'].forEach(k => { if (typeof e[k] === 'string') item[k] = e[k]; });
    if (isDay(e.eventDate)) item.eventDate = e.eventDate;
    return Object.assign(toPost(item), { slug: 'preview' });
  }
  const p = (await apppub.list()).find(y => y.id === id && y.kind === 'event');
  if (!p) throw new HttpError(404, 'not_found', 'That event has gone.');
  return p;
}
async function skip(id, undo) {
  let ok = false;
  await editState(s => { const y = s.items.find(i => i.id === id); if (y && y.status !== 'published') { y.status = undo ? 'new' : 'skipped'; ok = true; } });
  if (!ok) throw new HttpError(404, 'not_found', 'That event has gone.');
  return true;
}

// ✅ Review: live events (still to come) and live SEO Blog articles that nobody has checked since they were posted or changed
function reviewList(posts) {
  const t = core.dayKey();
  return posts.filter(p => p.status === 'live' && !p.rv && ((p.kind === 'event' && p.eventDate >= t) || (p.kind === 'article' && (p.seo || p.src === 'uk-news'))))
    .sort((a, b) => String(b.updatedAt || b.publishedAt).localeCompare(String(a.updatedAt || a.publishedAt)))
    .map(p => ({ id: p.id, kind: p.kind, title: p.title, slug: p.slug, eventDate: p.eventDate || '', by: p.by || '', at: p.updatedAt || p.publishedAt || '' }));
}
async function review() { return reviewList(await apppub.list()); }
async function setReviewed(id, on, who) {
  const p = (await apppub.list()).find(x => x.id === id); if (!p) throw new HttpError(404, 'not_found', 'That post has gone.');
  return apppub.save({ id, kind: p.kind, reviewed: !!on }, who);
}

// 📣 a ready-made message for the organiser — Seun copies and sends it herself
function tellText(p) {
  const url = `${core.siteBase()}/events/${encodeURIComponent(p.slug)}`;
  return `Hi 💚 Your event “${p.title}” is now listed on Auntie Tobi — the guide for Nigerians living in the UK.\n\nHere it is: ${url}\n\nFeel free to share the link. If anything needs changing (time, venue, tickets or the flyer), just reply and we’ll update it. 🇳🇬🇬🇧`;
}
async function tell(id) {
  const st = await state(), x = st.items.find(i => i.id === id);
  const p = (await apppub.list()).find(y => y.id === (x ? x.appId : id));
  if (!p || p.kind !== 'event') throw new HttpError(404, 'not_found', 'Publish the event first.');
  return { text: tellText(p), link: p.link || '', title: p.title };
}

// 🗓️ Thursday: "Nigerian events in the UK this weekend" → 📝 SEO Blog
function weekendOf(d) {   // the coming Friday → Sunday
  const wd = new Date(d + 'T12:00:00Z').getUTCDay(), fri = addDays(d, (5 - wd + 7) % 7);
  return { fri, sun: addDays(fri, 2) };
}
const fmtDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
async function weeklyRoundup(force, who) {
  const t = core.dayKey();
  if (!force && (ukWeekday() !== 'Thu' || ukHour() < (await settings()).hour)) return null;
  const { fri, sun } = weekendOf(t), wk = fri;
  const st = await state();
  if (!force && st.roundupWeek === wk) return null;
  const evs = (await apppub.list()).filter(p => p.kind === 'event' && p.status === 'live' && p.eventDate >= fri && p.eventDate <= sun).sort((a, b) => (a.eventDate + a.eventTime).localeCompare(b.eventDate + b.eventTime));
  await editState(s => { s.roundupWeek = wk; });
  if (evs.length < 2) { if (force) throw new HttpError(400, 'few', 'There are fewer than 2 live events this weekend — add some first.'); return { roundup: 'skipped', n: evs.length }; }
  const s = await settings(), base = core.siteBase();
  const range = `${new Date(fri + 'T12:00:00Z').getUTCDate()}–${new Date(sun + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`;
  const towns = [...new Set(evs.map(p => String(p.location || '').split(',').map(x => x.trim()).filter(Boolean).pop()).filter(Boolean))].slice(0, 4);
  const lines = [`Looking for something Nigerian to do this weekend? Here are ${evs.length} Nigerian events happening across the UK from ${fmtDay(fri)} to ${fmtDay(sun)}${towns.length ? ` — including ${towns.join(', ')}` : ''}.`, ''];
  let day = '';
  for (const p of evs) {
    if (p.eventDate !== day) { day = p.eventDate; lines.push(`${fmtDay(day)}:`, ''); }
    lines.push(`**${p.title}**`);
    lines.push(`• When: ${fmtDay(p.eventDate)}${p.eventTime ? `, ${p.eventTime}` : ''}`);
    if (p.location) lines.push(`• Where: ${p.location}`);
    lines.push(`• Details: ${base}/events/${encodeURIComponent(p.slug)}`);
    lines.push('');
  }
  lines.push('Auntie Tobi Tip: Book early — popular Nigerian events in the UK often sell out, and ticket prices usually go up nearer the day.', '');
  lines.push(`📌 See every upcoming Nigerian event in the UK: ${base}/events`);
  lines.push('📲 Running an event? Add it free on Auntie Tobi and we’ll share it with the community.');
  const title = `Nigerian events in the UK this weekend (${range})`;
  const live = !!s.auto;
  const post = await apppub.save({ kind: 'article', title, summary: lines[0], body: lines.join('\n'), category: 'Lifestyle', link: `${base}/events`, status: live ? 'live' : 'hidden', app: false,
    seo: { phrase: 'nigerian events in the uk this weekend', metaTitle: `Nigerian events in the UK this weekend (${range})`.slice(0, 70), metaDesc: `${evs.length} Nigerian events across the UK this weekend: dates, venues and tickets. Updated every week by Auntie Tobi.`.slice(0, 170), state: live ? 'live' : 'review', checkedAt: t } },
  who || 'event-finder');
  return { roundup: live ? 'published' : 'waiting', id: post.id, n: evs.length };
}

module.exports = { settings, saveSettings, overview, findNow, jobRun, jobCheck, tick, publish, skip, draftOf, review, reviewList, setReviewed, tell, weeklyRoundup, _t: { run, nextQuery, evKey, urlKey, weekendOf, search, readEvent } };
