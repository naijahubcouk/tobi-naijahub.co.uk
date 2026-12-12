'use strict';
/*
 * 📒 One message history for every Instagram username, across 📤 Share to followers (from @auntietobi_uk) and
 * 📨 DM Outreach (from the marketing pages): what was sent, from which account, when — so nobody is over-messaged.
 *   • a rest gap: nobody is offered again by either tool until N days (default 7) after their last message
 *   • ⚠️ 3+ messages in 30 days is flagged · 🚫 Don't contact is shared by both tools
 *
 *   hq/msglog  { users: { <u>: [{ at, via: 'share'|'dm'|'fu', from, what }] }, dnc: { <u>: at }, rest: 7, filled }
 */
const core = require('./core');
const { HttpError, getJson, cas } = core;

const KEY = 'hq/msglog', MAX_PER = 40;
const clean = u => String(u || '').trim().replace(/^@/, '').toLowerCase();
const DAY = 864e5;

// first time: bring in everything already recorded (DM Outreach + Share batches marked sent)
async function backfill() {
  const cur = await getJson(KEY).catch(() => null);
  if (cur && cur.filled) return cur;
  const [dm, pagesDoc, tpl, posts] = await Promise.all([getJson('dm/people').catch(() => null), getJson('dm/pages').catch(() => null), getJson('dm/tpl').catch(() => null), getJson('hq/share/posts').catch(() => null)]);
  const pname = {}; ((pagesDoc && pagesDoc.items) || []).forEach(p => { pname[p.id] = p.name || (p.handle ? '@' + p.handle : 'a marketing page'); });
  const vtext = {}; ((tpl && tpl.versions) || []).forEach(v => { vtext[v.id] = v.text; });
  const add = {}, push = (u, e) => { (add[u] = add[u] || []).push(e); };
  Object.entries((dm && dm.items) || {}).forEach(([u, r]) => {
    if (r.sentAt) push(u, { at: r.sentAt, via: 'dm', from: pname[r.page] || 'a marketing page', what: (vtext[r.ver] || '').replace(/\{name\}/g, u).slice(0, 400) || 'DM (wording not kept)' });
    if (r.fuSent) push(u, { at: r.fuSent, via: 'fu', from: pname[r.page] || 'a marketing page', what: String((tpl && tpl.followup) || 'Follow-up').replace(/\{name\}/g, u).slice(0, 400) });
  });
  ((posts && posts.items) || []).forEach(p => p.batches.filter(b => b.sent).forEach(b => b.users.forEach(u => push(u, { at: b.sentAt || b.at, via: 'share', from: '@auntietobi_uk', what: p.url }))));
  const dnc = {}; Object.entries((dm && dm.items) || {}).forEach(([u, r]) => { if (r.stage === 'dnc') dnc[u] = r.addedAt || core.nowIso(); });
  const sp = await getJson('hq/share/people').catch(() => null);
  Object.entries((sp && sp.users) || {}).forEach(([u, r]) => { if (r.skip) dnc[u] = r.at || core.nowIso(); });
  return cas(KEY, x => {
    x = x || { users: {}, dnc: {}, rest: 7 }; if (x.filled) return x;
    Object.entries(add).forEach(([u, l]) => { const have = x.users[u] || [], seen = new Set(have.map(e => e.at + e.via)); x.users[u] = have.concat(l.filter(e => !seen.has(e.at + e.via))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, MAX_PER); });
    x.dnc = Object.assign(dnc, x.dnc || {}); x.filled = core.nowIso(); return x;
  });
}
async function load() { return backfill(); }

async function record(list) {   // [{ u, via, from, what, at? }]
  const at = core.nowIso(), L = (list || []).filter(e => e && clean(e.u));
  if (!L.length) return;
  await backfill();
  await cas(KEY, x => {
    x = x || { users: {}, dnc: {}, rest: 7 };
    L.forEach(e => { const u = clean(e.u); x.users[u] = [{ at: e.at || at, via: e.via, from: String(e.from || '').slice(0, 60), what: String(e.what || '').slice(0, 400) }].concat(x.users[u] || []).slice(0, MAX_PER); });
    return x;
  });
}
// take back the newest matching entry (she tapped a name but didn't send after all)
async function unrecord(u, match) { u = clean(u); await cas(KEY, x => { const l = (x && x.users && x.users[u]) || []; const i = l.findIndex(match); if (i < 0) return undefined; l.splice(i, 1); x.users[u] = l; return x; }); }
async function setDnc(u, on) { u = clean(u); await backfill(); await cas(KEY, x => { x.dnc = x.dnc || {}; if (on) x.dnc[u] = core.nowIso(); else delete x.dnc[u]; return x; }); }

// what the tools need to know about a person
function info(x, u, now) {
  u = clean(u); now = now || Date.now();
  const l = (x.users && x.users[u]) || [], last = l[0] || null, rest = x.rest == null ? 7 : Number(x.rest);
  const lastT = last ? Date.parse(last.at) : 0, until = last ? lastT + rest * DAY : 0;
  return { last, n: l.length, n30: l.filter(e => now - Date.parse(e.at) < 30 * DAY).length, resting: !!(last && now < until), until: last && now < until ? new Date(until).toISOString().slice(0, 10) : '', dnc: !!(x.dnc && x.dnc[u]) };
}
async function summary(users) { const x = await load(), now = Date.now(), out = {}; (users || []).forEach(u => { out[clean(u)] = info(x, u, now); }); return out; }
// can this person be offered by a tool right now?
function blocked(x, u, now) { const i = info(x, u, now); return i.dnc || i.resting; }

async function get(u) {
  u = clean(u); if (!/^[a-z0-9._]{2,30}$/.test(u)) throw new HttpError(400, 'invalid', 'Type an Instagram username.');
  const x = await load(), [dm, sp] = await Promise.all([getJson('dm/people').catch(() => null), getJson('hq/share/people').catch(() => null)]);
  const d = dm && dm.items && dm.items[u], s = sp && sp.users && sp.users[u];
  const act = require('./activity').level(await require('./activity').load(), u);
  return Object.assign({ u, act, rest: x.rest == null ? 7 : x.rest, timeline: (x.users && x.users[u]) || [], onShare: !!s, onDm: !!d, dmStage: d ? d.stage : '', dmNotes: d ? d.notes || '' : '' }, info(x, u));
}
async function setRest(n) {
  n = Math.round(Number(n)); if (!(n >= 0 && n <= 90)) throw new HttpError(400, 'invalid', 'Pick 0–90 days.');
  await backfill(); await cas(KEY, x => Object.assign(x, { rest: n }));
  return { rest: n };
}
async function cfg() { const x = await load(); return { rest: x.rest == null ? 7 : x.rest, prefer: (await require('./activity').cfg()).prefer }; }

module.exports = { unrecord, load, record, setDnc, summary, blocked, info, get, setRest, cfg, clean };
