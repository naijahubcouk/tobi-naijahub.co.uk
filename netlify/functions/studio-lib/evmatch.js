'use strict';
/*
 * 🎟️ Events → Eventbrite only (2 January 2027).
 * Every upcoming event Auntie Tobi added (in HQ or with the 🔎 Daily Event Finder) is matched with the same event on Eventbrite:
 *   • found  → its link becomes the Eventbrite page (the old link is kept here so it can be put back)
 *   • not found → left as it is and flagged "⚠️ Not on Eventbrite" in HQ → 🎉 Events, for Seun to Remove link / Hide / Keep
 * Events organisers submitted themselves ("Promote my event") keep their own link and are never changed.
 * Runs a few events at a time from hq-schedule (every 5 minutes) until all are checked; new events are checked as they appear.
 *
 *   hq/evmatch/state  { items: { <appId>: { st: 'eb'|'matched'|'none'|'org'|'kept', eb, old, at, why } } }
 */
const core = require('./core');
const { getJson, cas } = core;
const apppub = require('./apppub');

const KEY = 'hq/evmatch/state';
const EB_RE = /^https?:\/\/(www\.)?eventbrite\.(co\.uk|com|ie)\/e\/[^\s?#]+/i;
const isEB = u => EB_RE.test(String(u || ''));
const cleanEB = u => { const m = String(u || '').match(EB_RE); return m ? m[0].replace(/^http:/i, 'https:') : ''; };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

async function state() { const s = await getJson(KEY).catch(() => null); return s && s.items ? s : { items: {} }; }
async function mark(id, rec) { await cas(KEY, cur => { cur = cur && cur.items ? cur : { items: {} }; cur.items[id] = Object.assign({}, cur.items[id], rec, { at: core.nowIso() }); return cur; }); }

// events organisers submitted themselves (Promote my event) → their own link stays
async function organiserIds() {
  const ids = new Set();
  try { const subs = await require('./eventsub').list(); for (const s of subs || []) if (s && s.appId) ids.add(s.appId); } catch (_) { /* no submissions */ }
  return ids;
}

function prompt(ev) {
  return [{ role: 'system', content:
`You check whether an event is listed on Eventbrite. Web search results are attached.
Only answer with an Eventbrite EVENT page (eventbrite.co.uk/e/... or eventbrite.com/e/...) if it is clearly THE SAME event: same name (or clearly the same show/party), same date, same town or venue.
Never guess, never give a search or organiser page, never invent a link. If you are not sure, answer with an empty url.
Return ONLY JSON: {"url":"", "date":"YYYY-MM-DD or empty", "title":"the Eventbrite title or empty", "why":"a few words"}` },
  { role: 'user', content: `EVENT: ${ev.title}\nDATE: ${ev.eventDate}${ev.eventTime ? ' ' + ev.eventTime : ''}\nWHERE: ${ev.location || 'UK'}\nCURRENT LINK: ${ev.link || 'none'}\nSEARCH: site:eventbrite.co.uk ${ev.title.replace(/[^\p{L}\p{N} '&-]+/gu, ' ').trim()} ${ev.eventDate}` }];
}

async function findOnEventbrite(ev) {
  const gen = require('./generate'), ai = await core.getSettings();
  const out = await gen.callModel(prompt(ev), 600, ai, { json: true, raw: true, timeoutMs: 25000, plugins: [{ id: 'web', engine: 'exa', max_results: 8 }] });
  gen.addGlobal(core.monthKey(), { tool: 'events', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, ai).catch(() => {});
  let j = {}; try { j = JSON.parse(String(out.text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim()) || {}; } catch (_) { j = {}; }
  const url = cleanEB(j.url);
  if (!url) return { url: '', why: core.cleanText(j.why, 120) || 'not found on Eventbrite' };
  if (j.date && j.date !== ev.eventDate) return { url: '', why: `Eventbrite date ${j.date} doesn't match` };   // the date must match
  return { url, why: core.cleanText(j.why, 120) };
}

// 🔎 a few events per run (hq-schedule). Returns what changed, or null when there's nothing left to check.
async function tick(max, budgetMs) {
  const t0 = Date.now(), d = today(), st = await state(), org = await organiserIds();
  const todo = (await apppub.list()).filter(p => p.kind === 'event' && p.status === 'live' && p.eventDate && p.eventDate >= d && !st.items[p.id]);
  if (!todo.length) return null;
  const out = { checked: 0, matched: 0, none: 0 };
  for (const p of todo) {
    if (out.checked >= (max || 3) || Date.now() - t0 > (budgetMs || 40000)) break;
    if (org.has(p.id)) { await mark(p.id, { st: 'org' }); continue; }
    if (isEB(p.link)) { await mark(p.id, { st: 'eb', eb: cleanEB(p.link) }); continue; }
    out.checked++;
    let r; try { r = await findOnEventbrite(p); } catch (e) { r = null; }
    if (!r) continue;   // search failed: try again next run
    if (r.url) {
      const old = p.link || '';   // kept first, so ↩️ Undo can put it back
      await mark(p.id, { st: 'matched', eb: r.url, old, why: r.why });
      await apppub.save({ id: p.id, kind: 'event', link: r.url, linkText: 'Get tickets on Eventbrite' }, 'eventbrite-match'); out.matched++;
    } else { await mark(p.id, { st: 'none', old: p.link || '', why: r.why }); out.none++; }
  }
  return out;
}

// 🕒 from hq-schedule: if any upcoming event hasn't been checked, start the background matcher (one at a time)
const crypto = require('crypto');
const JK = id => `hq/evmatch/job/${id}`, LOCK = 'hq/evmatch/lock';
async function kick() {
  const st = await state(), d = today();
  const left = (await apppub.list()).some(p => p.kind === 'event' && p.status === 'live' && p.eventDate && p.eventDate >= d && !st.items[p.id]);
  if (!left) return null;
  let go = false;
  await cas(LOCK, cur => { if (cur && Date.now() - Date.parse(cur.at || 0) < 15 * 60 * 1000) return undefined; go = true; return { at: core.nowIso() }; });
  if (!go) return null;
  const id = 'j' + crypto.randomBytes(5).toString('hex'), t = crypto.randomBytes(16).toString('hex');
  await core.setJson(JK(id), { id, t, status: 'waiting', at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/evmatch-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[evmatch] could not start', e && e.message); }
  return { job: id };
}
async function jobRun(id, t) {
  if (!/^j[a-f0-9]{10}$/.test(String(id || '')) || !/^[a-f0-9]{32}$/.test(String(t || ''))) return;
  const j = await getJson(JK(id)).catch(() => null);
  if (!j || j.t !== t || j.status !== 'waiting') return;
  j.status = 'working'; await core.setJson(JK(id), j);
  try { Object.assign(j, (await tick(40, 12 * 60 * 1000)) || {}, { status: 'done' }); } catch (e) { j.status = 'error'; j.error = (e && e.message) || 'error'; }
  j.ended = core.nowIso(); await core.setJson(JK(id), j);
  await cas(LOCK, () => ({ at: '1970-01-01T00:00:00Z' }));   // free for the next run
}

// HQ buttons on a "⚠️ Not on Eventbrite" event: remove its link, hide it, keep it (stop flagging), or undo a match
async function act(id, what, by) {
  const p = (await apppub.list()).find(x => x.id === id && x.kind === 'event');
  if (!p) throw new core.HttpError(404, 'not_found', 'That event no longer exists.');
  const rec = (await state()).items[id] || {};
  if (what === 'nolink') { await apppub.save({ id, kind: 'event', link: '', linkText: '' }, by); await mark(id, { st: 'none', linkRemoved: true }); }
  else if (what === 'hide') { await apppub.save({ id, kind: 'event', status: 'hidden' }, by); await mark(id, { st: 'none', hidden: true }); }
  else if (what === 'keep') { await mark(id, { st: 'kept' }); }
  else if (what === 'undo' && rec.st === 'matched') { await apppub.save({ id, kind: 'event', link: rec.old || '' }, by); await mark(id, { st: 'kept', undone: true }); }
  else if (what === 'recheck') { await cas(KEY, cur => { if (cur && cur.items) delete cur.items[id]; return cur || { items: {} }; }); }
  else throw new core.HttpError(400, 'invalid', 'Unknown action.');
  return summary();
}

async function summary() {
  const st = await state(), d = today(), evs = (await apppub.list()).filter(p => p.kind === 'event' && p.status === 'live' && p.eventDate && p.eventDate >= d);
  const items = {}; let none = 0, matched = 0, left = 0;
  for (const p of evs) { const r = st.items[p.id]; if (!r) { left++; continue; } items[p.id] = { st: r.st, eb: r.eb || '', old: r.old || '', why: r.why || '' }; if (r.st === 'none') none++; if (r.st === 'matched') matched++; }
  return { items, none, matched, left };
}

module.exports = { kick, jobRun, tick, act, summary, isEB, cleanEB, findOnEventbrite, _t: { prompt, organiserIds } };
