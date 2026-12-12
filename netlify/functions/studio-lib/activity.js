'use strict';
/*
 * 🟢🟡⚪ How active a username is — from signs HQ can actually see (nobody outside Instagram can see when someone
 * last opened the app):
 *   c = last commented on one of @auntietobi_uk's posts (Instagram connection gives each comment's time)
 *   f = when they followed @auntietobi_uk (Instagram's own followers download, JSON)
 *   r = replied to a DM or followed after one (DM Outreach)
 *   🟢 active: commented in the last 30 days, or replied/followed after a DM in the last 60
 *   🟡 recent: commented in the last 90 days, followed in the last 90, or replied/followed at any time
 *   ⚪ unknown: no signs yet (not necessarily inactive)
 *
 *   hq/activity  { users: { <u>: { c, f, r } }, prefer: true, filled }
 */
const core = require('./core');
const { getJson, cas } = core;

const KEY = 'hq/activity', DAY = 864e5;
const clean = u => String(u || '').trim().replace(/^@/, '').toLowerCase();
const iso = t => { if (!t) return ''; const n = typeof t === 'number' ? (t < 1e12 ? t * 1000 : t) : Date.parse(t); return Number.isFinite(n) && n > 0 ? new Date(n).toISOString() : ''; };

async function load() {
  const x = await getJson(KEY).catch(() => null);
  if (x && x.filled) return x;
  // first time: replies / follows already recorded in DM Outreach
  const dm = await getJson('dm/people').catch(() => null), add = {};
  Object.entries((dm && dm.items) || {}).forEach(([u, r]) => { const t = [r.repliedAt, r.followedAt].filter(Boolean).sort().pop(); if (t) add[u] = t; });
  return cas(KEY, y => { y = y || { users: {}, prefer: true }; if (y.filled) return y; Object.entries(add).forEach(([u, t]) => { const o = y.users[u] = y.users[u] || {}; if (!o.r || o.r < t) o.r = t; }); y.filled = core.nowIso(); return y; });
}
// note signs: [{ u, k: 'c'|'f'|'r', t }] — keeps the newest for c and r, the date they followed for f
async function note(list) {
  const L = (list || []).map(e => ({ u: clean(e.u), k: e.k, t: iso(e.t) })).filter(e => /^[a-z0-9._]{2,30}$/.test(e.u) && ['c', 'f', 'r'].includes(e.k) && e.t);
  if (!L.length) return;
  await load();
  await cas(KEY, y => { y = y || { users: {}, prefer: true }; L.forEach(e => { const o = y.users[e.u] = y.users[e.u] || {}; if (!o[e.k] || o[e.k] < e.t) o[e.k] = e.t; }); return y; });
}
function ago(t, now) { const d = Math.floor((now - Date.parse(t)) / DAY); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? d + ' days ago' : d < 60 ? Math.round(d / 7) + ' weeks ago' : Math.round(d / 30) + ' months ago'; }
function level(y, u, now) {
  now = now || Date.now();
  const o = (y.users || {})[clean(u)] || {}, age = t => (t ? (now - Date.parse(t)) / DAY : Infinity);
  if (age(o.c) <= 30) return { lv: 'g', rank: 0, why: 'commented ' + ago(o.c, now) };
  if (age(o.r) <= 60) return { lv: 'g', rank: 0, why: 'replied to a DM ' + ago(o.r, now) };
  if (age(o.c) <= 90) return { lv: 'y', rank: 1, why: 'commented ' + ago(o.c, now) };
  if (age(o.f) <= 90) return { lv: 'y', rank: 1, why: 'followed you ' + ago(o.f, now) };
  if (o.r) return { lv: 'y', rank: 1, why: 'replied to a DM ' + ago(o.r, now) };
  if (o.c) return { lv: 'u', rank: 2, why: 'last commented ' + ago(o.c, now) };
  if (o.f) return { lv: 'u', rank: 2, why: 'followed you ' + ago(o.f, now) };
  return { lv: 'u', rank: 2, why: 'no signs yet' };
}
async function levels(users) { const y = await load(), now = Date.now(), out = {}; (users || []).forEach(u => { out[clean(u)] = level(y, u, now); }); return out; }
async function cfg() { const y = await load(); return { prefer: y.prefer !== false }; }
async function setPrefer(on) { await load(); await cas(KEY, y => Object.assign(y, { prefer: !!on })); return { prefer: !!on }; }

module.exports = { load, note, level, levels, cfg, setPrefer };
