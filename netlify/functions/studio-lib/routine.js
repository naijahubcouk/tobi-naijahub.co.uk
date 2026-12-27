'use strict';
/*
 * ✅ HQ → 🔒 Personal → My HQ routine — Seun's daily / weekly / monthly to-do list for running HQ.
 * Private to her own admin login. Only the ticks are stored; the tasks live in hq-routine.js.
 *   hq/routine/<email>  { days: { 'yyyy-mm-dd': [ids] }, weeks: { '<monday>': [ids] }, months: { 'yyyy-mm': [ids] } }
 */
const core = require('./core');
const { getJson, setJson } = core;
const KEY = email => `hq/routine/${core.enc(String(email || '').toLowerCase())}`;
const ukDay = () => new Date(Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const ID = /^[a-z0-9_-]{1,24}$/;

function ids(v) { return Array.isArray(v) ? [...new Set(v.filter(x => ID.test(String(x))).map(String))].slice(0, 60) : []; }
function part(obj, re, keep) {
  const out = {};
  Object.entries(obj || {}).filter(([k]) => re.test(k)).sort().slice(-keep).forEach(([k, v]) => { const l = ids(v); if (l.length) out[k] = l; });
  return out;
}
function clean(raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  return { days: part(raw.days, /^\d{4}-\d{2}-\d{2}$/, 400), weeks: part(raw.weeks, /^\d{4}-\d{2}-\d{2}$/, 120), months: part(raw.months, /^\d{4}-\d{2}$/, 36) };
}
const mine = who => String(who && who.email || '').toLowerCase();
async function load(who) { return { ...clean(await getJson(KEY(mine(who))).catch(() => null)), today: ukDay() }; }
async function save(who, raw) { const d = clean(raw); await setJson(KEY(mine(who)), { ...d, updatedAt: core.nowIso() }); return { ...d, today: ukDay() }; }
module.exports = { load, save, _t: { clean } };
