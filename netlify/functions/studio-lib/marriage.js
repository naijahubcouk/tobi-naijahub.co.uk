'use strict';
/*
 * 💞 HQ → My marriage 2027 — Seun's PERSONAL page, private to her own admin login (never the team).
 *   hq/marriage/2027/<email>  {
 *     days:    { 'yyyy-mm-dd': [4 booleans] },        // daily habits checklist (a fresh list each day)
 *     weeks:   { '<monday yyyy-mm-dd>': [4 booleans] }, // weekly habits (a fresh list each Monday)
 *     months:  { 'yyyy-mm': 'reflection' },           // 12-month plan: a note for each month's focus
 *     answers: { q1..q5: { his, mine } },             // the five questions to ask him
 *     notes:   'free notes'
 *   }
 * The plan's wording (15 ways, habits, monthly focus, declaration, prayer) lives in hq-marriage.js.
 */
const core = require('./core');
const { getJson, setJson } = core;
const YEAR = 2027, HABITS = 4, WEEKLY = 4;
const KEY = email => `hq/marriage/${YEAR}/${core.enc(String(email || '').toLowerCase())}`;
const txt = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').trim().slice(0, n);
const ukDay = () => new Date(Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

function clean(raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const days = {};
  Object.entries(raw.days || {}).filter(([d]) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-800)
    .forEach(([d, v]) => { const a = Array.from({ length: HABITS }, (_, i) => !!(Array.isArray(v) && v[i])); if (a.some(Boolean)) days[d] = a; });
  const weeks = {};
  Object.entries(raw.weeks || {}).filter(([d]) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-120)
    .forEach(([d, v]) => { const a = Array.from({ length: WEEKLY }, (_, i) => !!(Array.isArray(v) && v[i])); if (a.some(Boolean)) weeks[d] = a; });
  const months = {};
  Object.entries(raw.months || {}).forEach(([m, v]) => { if (/^\d{4}-\d{2}$/.test(m) && txt(v, 4000)) months[m] = txt(v, 4000); });
  const answers = {};
  for (let i = 1; i <= 5; i++) { const a = (raw.answers || {})['q' + i] || {}; answers['q' + i] = { his: txt(a.his, 2000), mine: txt(a.mine, 2000) }; }
  return { days, weeks, months, answers, notes: txt(raw.notes, 8000) };
}
function mine(who) { return String(who && who.email || '').toLowerCase(); }
async function load(who) { const d = await getJson(KEY(mine(who))).catch(() => null); return { ...clean(d), today: ukDay() }; }
async function save(who, raw) { const d = clean(raw); d.updatedAt = core.nowIso(); await setJson(KEY(mine(who)), d); return { ...clean(d), today: ukDay() }; }

module.exports = { load, save, _t: { clean } };
