'use strict';
/*
 * 🗓️ Scheduled blog posts — SEO Blog drafts (incl. business and round-up blogs) and UK News drafts go live at a chosen time.
 *   hq/postsched  { items: [{ id, kind: 'seo'|'news', at (ISO, UTC), app, by, setAt }], done: [{ id, kind, at, doneAt, title, err }] }
 * The 5-minute runner (hq-schedule) calls tick(): anything due is published exactly like pressing ✅ Publish
 * (the saved draft — website, plus the app if chosen). 📅 spread() schedules every waiting draft one a day.
 */
const core = require('./core');
const { HttpError, getJson, cas } = core;

const KEY = 'hq/postsched';
const blank = () => ({ items: [], done: [] });
async function state() { return Object.assign(blank(), (await getJson(KEY).catch(() => null)) || {}); }
async function edit(fn) { let out; await cas(KEY, cur => { cur = Object.assign(blank(), cur || {}); out = fn(cur); return cur; }); return out; }

// 🇬🇧 a UK wall-clock date + time → the exact moment (handles GMT / BST)
function ukMoment(day, hm) {
  const [h, m] = String(hm || '08:00').split(':').map(n => parseInt(n, 10) || 0);
  const guess = Date.parse(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess));
  const lh = +p.find(x => x.type === 'hour').value, lm = +p.find(x => x.type === 'minute').value;
  const diff = ((lh * 60 + lm) - (h * 60 + m) + 1440) % 1440;   // minutes the UK is ahead of UTC (0 or 60)
  return new Date(guess - (diff > 720 ? diff - 1440 : diff) * 60000).toISOString();
}
const ukDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

async function draftsOf(kind) {
  const all = await require('./apppub').list();
  return kind === 'news'
    ? all.filter(p => p.kind === 'article' && p.src === 'uk-news' && p.status !== 'live')
    : all.filter(p => p.kind === 'article' && p.seo && p.status !== 'live' && p.src !== 'uk-news');
}
async function check(id, kind) {
  const p = (await draftsOf(kind)).find(x => x.id === id);
  if (!p) throw new HttpError(404, 'not_found', 'That draft has gone or is already live.');
  return p;
}

async function set(id, kind, at, app, who) {
  kind = kind === 'news' ? 'news' : 'seo';
  const t = Date.parse(at);
  if (!t || t < Date.now() - 60000) throw new HttpError(400, 'past', 'Pick a time in the future.');
  if (t > Date.now() + 366 * 864e5) throw new HttpError(400, 'far', 'Pick a time within the next year.');
  await check(id, kind);
  return edit(s => { s.items = s.items.filter(x => x.id !== id); s.items.push({ id, kind, at: new Date(t).toISOString(), app: !!app, by: who || '', setAt: core.nowIso() }); s.items.sort((a, b) => a.at.localeCompare(b.at)); return true; });
}
async function unset(id) { return edit(s => { s.items = s.items.filter(x => x.id !== id); s.done = s.done.filter(x => x.id !== id); return true; }); }

// 📅 every waiting draft that isn't scheduled yet → one a day at the chosen time, from the chosen day (skips days already taken)
async function spread(kind, fromDay, hm, app, who, ids) {
  kind = kind === 'news' ? 'news' : 'seo';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fromDay || ''))) throw new HttpError(400, 'invalid', 'Pick the first day.');
  if (!/^\d{1,2}:\d{2}$/.test(String(hm || ''))) throw new HttpError(400, 'invalid', 'Pick a time.');
  const s = await state(), taken = new Set(s.items.filter(x => x.kind === kind).map(x => ukDay(x.at)));
  let drafts = await draftsOf(kind);
  if (Array.isArray(ids) && ids.length) { const order = new Map(ids.map((x, i) => [String(x), i])); drafts = drafts.filter(p => order.has(p.id)).sort((a, b) => order.get(a.id) - order.get(b.id)); }
  drafts = drafts.filter(p => !s.items.some(x => x.id === p.id));
  if (!drafts.length) throw new HttpError(400, 'none', 'Every draft is already scheduled.');
  const out = []; let day = fromDay, guard = 0;
  for (const p of drafts) {
    while ((taken.has(day) || Date.parse(ukMoment(day, hm)) < Date.now()) && guard++ < 800) day = new Date(Date.parse(day + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
    out.push({ id: p.id, kind, at: ukMoment(day, hm), app: !!app, by: who || '', setAt: core.nowIso() }); taken.add(day);
  }
  await edit(st => { st.items = st.items.concat(out).sort((a, b) => a.at.localeCompare(b.at)); return true; });
  return { scheduled: out.length, first: out[0].at, last: out[out.length - 1].at };
}

// for the HQ pages: { <draft id>: { at, app } } plus recent problems
async function map(kind) {
  const s = await state(), o = {};
  s.items.filter(x => !kind || x.kind === kind).forEach(x => { o[x.id] = { at: x.at, app: x.app }; });
  return { by: o, failed: s.done.filter(x => x.err && (!kind || x.kind === kind)).slice(0, 10) };
}

// ⏰ every 5 minutes: publish what's due
async function tick() {
  const s = await state(), now = Date.now(), due = s.items.filter(x => Date.parse(x.at) <= now).slice(0, 5);
  if (!due.length) return null;
  const done = [];
  for (const x of due) {
    let err = '', title = '';
    try {
      const p = (await require('./apppub').list()).find(y => y.id === x.id); title = p ? p.title : '';
      if (!p) err = 'The draft had been deleted.';
      else if (p.status !== 'live') {
        if (x.kind === 'news') await require('./newsfind').publish(x.id, { app: x.app }, x.by || 'scheduled');
        else await require('./seoblog').publish(x.id, { app: x.app }, x.by || 'scheduled');
        await core.audit(x.by || 'hq', 'scheduled_publish', { id: x.id, kind: x.kind }).catch(() => {});
      }
    } catch (e) { err = String(e && e.message || e).slice(0, 200); }
    done.push({ id: x.id, kind: x.kind, at: x.at, doneAt: core.nowIso(), title, err });
  }
  await edit(st => { const ids = new Set(done.map(d => d.id)); st.items = st.items.filter(x => !ids.has(x.id)); st.done = done.concat(st.done.filter(d => !ids.has(d.id))).slice(0, 40); return true; });
  return { published: done.filter(d => !d.err).length, failed: done.filter(d => d.err).length };
}

module.exports = { set, unset, spread, map, tick, ukMoment, _t: { state } };
