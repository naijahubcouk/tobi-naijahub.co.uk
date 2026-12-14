'use strict';
/*
 * 🔒 HQ → Personal → 🛂 ILR checklist — the family's settlement (Indefinite Leave to Remain) checklist,
 * private to the admin's own login (never the team, whatever sections they have).
 *
 *   hq/ilr/<email>  { people: [{ id, name, role: 'main'|'partner'|'child', over18, fiveYrs:'YYYY-MM', visaEnd:'YYYY-MM-DD',
 *                                done: { <step>: { at, date, note } } }],
 *                     trips: [{ id, out:'YYYY-MM-DD', back:'YYYY-MM-DD', where, who:[personId…] }], route, notes, at }
 * The steps themselves live in the page (hq-ilr.js) so their wording can change without touching saved ticks.
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, cas, cleanText } = core;

const KEY = email => `hq/ilr/${core.enc(String(email || '').toLowerCase())}`;
const rid = p => p + crypto.randomBytes(4).toString('hex');
const ROLES = ['main', 'partner', 'child'];
const day = s => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const month = s => (/^\d{4}-\d{2}$/.test(String(s || '')) ? String(s) : '');
const multi = (s, n) => String(s || '').replace(/\r/g, '').trim().slice(0, n);

function seed() {
  return {
    route: '', notes: '', at: core.nowIso(),
    people: [['Seun', 'main'], ['Kunle', 'partner'], ['Divine', 'child'], ['David', 'child']].map(([name, role]) => ({ id: rid('p'), name, role, over18: false, fiveYrs: '', visaEnd: '', done: {} })),
    trips: []
  };
}

function clean(x) {
  x = x || {};
  const people = (Array.isArray(x.people) ? x.people : []).slice(0, 10).map(p => {
    const done = {};
    Object.entries(p && p.done || {}).slice(0, 200).forEach(([k, v]) => { if (!/^[a-z0-9_.-]{1,40}$/i.test(k) || !v) return; done[k] = { at: String(v.at || core.nowIso()).slice(0, 30), date: day(v.date), note: multi(v.note, 600) }; });
    return { id: /^p[0-9a-f]{8}$/.test(p && p.id) ? p.id : rid('p'), name: cleanText(p && p.name, 40) || 'Person', role: ROLES.includes(p && p.role) ? p.role : 'child', over18: !!(p && p.over18), fiveYrs: month(p && p.fiveYrs), visaEnd: day(p && p.visaEnd), done };
  });
  if (!people.length) throw new HttpError(400, 'invalid', 'Keep at least one person on the checklist.');
  const ids = new Set(people.map(p => p.id));
  const trips = (Array.isArray(x.trips) ? x.trips : []).slice(0, 300).map(t => ({ id: /^t[0-9a-f]{8}$/.test(t && t.id) ? t.id : rid('t'), out: day(t && t.out), back: day(t && t.back), where: cleanText(t && t.where, 60), who: (Array.isArray(t && t.who) ? t.who : []).filter(i => ids.has(i)) }))
    .filter(t => t.out && t.back && t.back >= t.out);
  return { route: cleanText(x.route, 80), notes: multi(x.notes, 3000), people, trips, at: core.nowIso() };
}

async function load(who) {
  const k = KEY(who.email);
  let d = await getJson(k).catch(() => null);
  if (!d) { await cas(k, cur => cur || seed()); d = await getJson(k); }
  return d;
}
async function save(who, data) {
  const d = clean(data);
  await cas(KEY(who.email), () => d);
  return d;
}

module.exports = { load, save, clean };
