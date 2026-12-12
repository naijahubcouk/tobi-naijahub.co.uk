'use strict';
/*
 * 🎯 HQ → 2027 goals (admin only): the six Auntie Tobi targets for 2027 with live progress, this quarter's and
 * this month's business focus, and 💡 Ideas for later — a parking place for new ideas, reviewed once a quarter.
 *
 *   hq/goals/cfg     { targets: { followers: 20000, … } }
 *   hq/goals/manual  { followers: { v, at }, … }          numbers she types in (used when nothing automatic exists)
 *   hq/goals/hist    { '2027-01': { followers: n, … } }     one snapshot a month, for the trend
 *   hq/goals/cache   { at, auto }                           automatic numbers, kept 30 minutes
 *   hq/later         { items: [{ id, text, why, at, by, q, state }], reviewed: '2027-Q1' }
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas, cleanText } = core;

const KEYS = [
  { k: 'followers', name: 'Instagram followers', e: '📸', target: 20000, how: 'From your Instagram connection' },
  { k: 'whatsapp', name: 'WhatsApp subscribers', e: '💬', target: 5000, how: 'Type it in once a month' },
  { k: 'businesses', name: 'Registered businesses', e: '🏪', target: 2000, how: 'Counted from the directory' },
  { k: 'visitors', name: 'Monthly app visitors', e: '📲', target: 10000, how: 'Google Analytics, last 28 days' },
  { k: 'club', name: 'Business Club members', e: '🤝', target: 1000, how: 'Active Club members' },
  { k: 'revenue', name: 'Monthly revenue', e: '💷', target: 10000, how: 'Sales last month, from Bookkeeping', money: true },
];
const QUARTERS = [
  ['Q1', 'Build the foundation', 'Daily content routine · grow WhatsApp · better business listing and onboarding · stronger Business Club'],
  ['Q2', 'Grow and monetise', 'Bigger directory · sponsorship proposals · email audience · test steady paid marketing'],
  ['Q3', 'Systemise and expand', 'July anniversary · automation and support · delegate repetitive work · partnerships'],
  ['Q4', 'Consolidate and review', 'Club renewals · Christmas discovery campaigns · review revenue and profit · plan 2028'],
];
const MONTHS = ['Systems and planning', 'Community engagement', 'Membership growth', 'Business partnerships', 'Platform improvement', 'Revenue assessment',
  'Auntie Tobi anniversary', 'Summer discovery campaigns', 'Automation', 'Sponsorships', 'Christmas marketing', 'Annual review and renewals'];

const quarterOf = d => `${d.slice(0, 4)}-Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1}`;
const lastMonth = () => { const t = new Date(core.dayKey().slice(0, 7) + '-15T12:00:00Z'); t.setUTCMonth(t.getUTCMonth() - 1); return t.toISOString().slice(0, 7); };
const monthEnd = m => { const t = new Date(m + '-01T12:00:00Z'); t.setUTCMonth(t.getUTCMonth() + 1); t.setUTCDate(0); return t.toISOString().slice(0, 10); };

// numbers HQ can work out by itself (each one fails quietly — then the typed-in number is used)
async function auto() {
  const hit = await getJson('hq/goals/cache').catch(() => null);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.auto;
  const out = {};
  await Promise.all([
    (async () => { const ig = require('./igusers'); const t = await ig.token(); const j = await ig.api('/me?fields=followers_count', t); if (Number.isFinite(+j.followers_count)) out.followers = +j.followers_count; })(),
    (async () => { const all = await require('./bizdir').all(); out.businesses = all.filter(b => !b.hidden && b.status !== 'pending').length; })(),
    (async () => { const ga = require('./ga'); const r = await ga.report('28', 'all'); if (r && r.totals) out.visitors = r.totals.users[0]; })(),
    (async () => {
      const settings = await core.getSettings(), keys = await core.listKeys('members/');
      const all = await Promise.all(keys.map(k => getJson(k).catch(() => null)));
      out.club = all.filter(m => m && m.email && core.access(m, settings).membershipActive).length;
    })(),
    (async () => {
      const b = require('./books'), m = lastMonth();
      const items = await b.between(m + '-01', monthEnd(m), b.BOOK);
      out.revenue = Math.round(items.reduce((a, t) => a + (/^sales_/.test(t.cat || '') ? Number(t.amt) || 0 : 0), 0));
      out.revenueMonth = m;
    })(),
  ].map(p => p.catch(() => {})));
  await setJson('hq/goals/cache', { at: Date.now(), auto: out }).catch(() => {});
  return out;
}

async function view() {
  const [cfg, manual, hist, a, later] = await Promise.all([getJson('hq/goals/cfg').catch(() => null), getJson('hq/goals/manual').catch(() => null), getJson('hq/goals/hist').catch(() => null), auto(), getJson('hq/later').catch(() => null)]);
  const t = core.dayKey(), mon = t.slice(0, 7), qi = Math.floor((+t.slice(5, 7) - 1) / 3);
  const rows = KEYS.map(x => {
    const man = manual && manual[x.k], hasAuto = Number.isFinite(a[x.k]);
    const useMan = man && (!hasAuto || x.k === 'whatsapp');
    const v = hasAuto && !useMan ? a[x.k] : man ? man.v : null;
    const target = Number(cfg && cfg.targets && cfg.targets[x.k]) || x.target;
    return { k: x.k, name: x.name, e: x.e, money: !!x.money, target, v, src: hasAuto && !useMan ? 'auto' : man ? 'typed' : '', at: useMan ? man.at : '', how: x.how,
      note: x.k === 'revenue' && a.revenueMonth && !useMan ? new Date(a.revenueMonth + '-15T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) + ' sales' : '' };
  });
  // one snapshot a month, for the trend
  const snap = {}; rows.forEach(r => { if (r.v != null) snap[r.k] = r.v; });
  if (Object.keys(snap).length && !(hist && hist[mon] && JSON.stringify(hist[mon]) === JSON.stringify(snap))) await cas('hq/goals/hist', h => Object.assign(h || {}, { [mon]: snap })).catch(() => {});
  const H = Object.assign({}, hist || {}, { [mon]: snap });
  const items = ((later && later.items) || []).filter(i => i.state === 'later');
  const q = quarterOf(t), old = items.filter(i => (i.q || '') < q);
  return {
    year: t.slice(0, 4), rows, hist: Object.keys(H).sort().slice(-12).map(m => Object.assign({ m }, H[m])),
    quarter: { q: QUARTERS[qi][0], theme: QUARTERS[qi][1], focus: QUARTERS[qi][2] }, month: { name: new Date(t + 'T12:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }), focus: MONTHS[+t.slice(5, 7) - 1] },
    later: { count: items.length, review: !!(old.length && (!later || later.reviewed !== q)), old: old.length, q },
  };
}
async function setTargets(raw) {
  const targets = {}; KEYS.forEach(x => { const v = Number(raw && raw[x.k]); if (Number.isFinite(v) && v > 0) targets[x.k] = Math.round(v); });
  await cas('hq/goals/cfg', c => Object.assign(c || {}, { targets, at: core.nowIso() }));
  return view();
}
async function setNumber(k, v) {
  if (!KEYS.some(x => x.k === k)) throw new HttpError(400, 'invalid', 'Pick a target.');
  const n = v === '' || v == null ? null : Number(String(v).replace(/[£,\s]/g, ''));
  if (n != null && !(Number.isFinite(n) && n >= 0)) throw new HttpError(400, 'invalid', 'Type a number.');
  await cas('hq/goals/manual', m => { m = m || {}; if (n == null) delete m[k]; else m[k] = { v: Math.round(n), at: core.dayKey() }; return m; });
  return view();
}

// 💡 Ideas for later
async function laterList() {
  const l = (await getJson('hq/later').catch(() => null)) || { items: [] };
  const q = quarterOf(core.dayKey());
  return { items: (l.items || []).slice().sort((a, b) => String(b.at).localeCompare(String(a.at))), q, reviewed: l.reviewed || '', review: (l.items || []).some(i => i.state === 'later' && (i.q || '') < q) && l.reviewed !== q };
}
async function laterAdd(text, why, who) {
  text = cleanText(text, 300); if (text.length < 3) throw new HttpError(400, 'invalid', 'Write the idea first.');
  await cas('hq/later', l => { l = l || { items: [] }; l.items = (l.items || []).concat([{ id: 'l' + crypto.randomBytes(5).toString('hex'), text, why: cleanText(why, 300), at: core.nowIso(), by: who || '', q: quarterOf(core.dayKey()), state: 'later' }]).slice(-300); return l; });
  return laterList();
}
async function laterSet(id, state, who) {
  if (!['later', 'doing', 'dropped', 'deleted'].includes(state)) throw new HttpError(400, 'invalid', 'Unknown choice.');
  await cas('hq/later', l => { l = l || { items: [] }; if (state === 'deleted') { l.items = l.items.filter(i => i.id !== id); return l; } l.items = l.items.map(i => (i.id === id ? Object.assign({}, i, { state, decided: core.nowIso(), q: state === 'later' ? quarterOf(core.dayKey()) : i.q }) : i)); return l; });
  return laterList();
}
async function laterReviewed() { await cas('hq/later', l => Object.assign(l || { items: [] }, { reviewed: quarterOf(core.dayKey()) })); return laterList(); }

module.exports = { view, setTargets, setNumber, laterList, laterAdd, laterSet, laterReviewed, KEYS, quarterOf };
