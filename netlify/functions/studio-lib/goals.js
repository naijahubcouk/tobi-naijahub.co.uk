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

// 🌐 Website growth action plan (Dec 2026): thousands of targeted visits, Google and AI recommendations — ticked off here
//   hq/goals/actions  { items: [{ id, text, month, note, sec, status: 'todo' | 'doing' | 'done', at }] }
const C = 'Claude can build this';
const WEB_GROWTH = [
  // 1. Week 1 foundations
  ['Verify auntietobi.co.uk in Google Search Console (Domain property, DNS record in Netlify)', 1, 'Week 1 foundations'],
  ['Submit sitemap-index.xml in Search Console', 1, 'Week 1 foundations'],
  ['Verify the site in Bing Webmaster Tools and submit the sitemap (Bing also powers ChatGPT search and Copilot)', 1, 'Week 1 foundations'],
  ['Switch on IndexNow so new articles reach Bing within minutes', 1, 'Week 1 foundations · ' + C],
  ['Set up website visitor stats alongside the app analytics', 1, 'Week 1 foundations · ' + C],
  ['One address for every page: www.auntietobi.co.uk, with auntietobi.co.uk redirecting to it', 1, 'Week 1 foundations · ' + C],
  ['Same name, description, logo and links everywhere (Instagram, Facebook, LinkedIn, TikTok, WhatsApp channel)', 1, 'Week 1 foundations'],
  // 2. Directory pages
  ['Own intro, FAQ and Google title on every category page and category-in-town page', 2, 'Directory pages · ' + C],
  ['Keep empty directory pages out of Google', 2, 'Directory pages · ' + C],
  ['Link category, town and business pages to each other ("More caterers in Leeds")', 2, 'Directory pages · ' + C],
  ['Add opening hours, price range and service area to the listing form and business pages', 3, 'Directory pages'],
  ['Ask every business to add a full address or postcode (exact map pin)', 2, 'Directory pages'],
  ['Add 10 new businesses a week — every category in the 10 biggest Nigerian towns', 0, 'Directory pages · weekly, all year'],
  // 3. Content hubs
  ['Passport and documents hub (passport renewal, NIN, High Commission, birth certificates)', 2, 'SEO Blog hubs'],
  ['Immigration hub (ILR, Life in the UK test, citizenship, spouse and parent visas)', 3, 'SEO Blog hubs'],
  ['Money hub (sending money to Nigeria, bank accounts, credit score, council tax, benefits)', 4, 'SEO Blog hubs'],
  ['"Moving to [town] as a Nigerian" guides for the 20 biggest towns', 6, 'SEO Blog hubs'],
  ['Food and culture hub (Nigerian food shops, restaurants and caterers by city, owambe planning)', 5, 'SEO Blog hubs'],
  ['Turn each Discovery post into its category or city article (📝 button)', 0, 'SEO Blog hubs · every time a Discovery post goes out'],
  ['A hub page for each topic that links every article in it', 3, 'SEO Blog hubs · ' + C],
  ['Re-check older articles every 6 months (🔁 Re-check)', 7, 'SEO Blog hubs · again in January 2028'],
  // 4. AI recommendations
  ['Keep robots.txt open to ChatGPT, Perplexity, Bing and Google crawlers; point it at sitemap-index.xml', 1, 'AI recommendations · ' + C],
  ['Make sure Netlify or any firewall is not blocking AI crawlers', 1, 'AI recommendations'],
  ['Start every article and business page with a 1–2 sentence direct answer', 2, 'AI recommendations · ' + C],
  ['Write titles as the question people ask ("How do I renew my Nigerian passport in the UK?")', 0, 'AI recommendations · every article'],
  ['Add "checked by" and "last checked" lines to every guide', 2, 'AI recommendations · ' + C],
  ['Answer questions on Reddit, Quora and Nairaland, linking to the guide when it truly helps', 0, 'AI recommendations · weekly'],
  ['Monthly AI test: ask ChatGPT, Gemini, Perplexity and Copilot 20 reader questions and note if Auntie Tobi is named', 0, 'AI recommendations · first Monday of each month'],
  ['Track visits from chatgpt.com, perplexity.ai and gemini.google.com', 2, 'AI recommendations'],
  // 5. Links and mentions
  ['"As featured on Auntie Tobi" badge and share kit for businesses', 2, 'Links and mentions · ' + C],
  ['Ask all Business Club members to put their Auntie Tobi link in their Instagram bio and website', 1, 'Links and mentions'],
  ['Get listed in council/CVS directories, Nigerian associations and churches', 3, 'Links and mentions'],
  ['Contact university Nigerian and African societies with a free student guide', 9, 'Links and mentions · ready for the new university year'],
  ['Pitch one data story a quarter ("We checked 270 Nigerian businesses in the UK") to The Voice, BellaNaija and diaspora news', 3, 'Links and mentions · March, June, September, December'],
  ['Offer guest articles to Nigerian UK blogs and podcasts, with a link back', 4, 'Links and mentions'],
  ['Aim for 5 new links or mentions a month', 0, 'Links and mentions · monthly'],
  // 6. Your own audience
  ['Put the blog article link in every Discovery post caption and Story', 1, 'Own audience · every post'],
  ['Share one website article a day in the WhatsApp channel', 1, 'Own audience · daily'],
  ['Link the Sunday Update email to website articles', 1, 'Own audience'],
  ['Change the Instagram bio link to a page with the newest guides and the directory', 1, 'Own audience'],
  ['Pin "Search Nigerian businesses near you" with the website link on Instagram and WhatsApp', 1, 'Own audience'],
  ['"Share this guide" WhatsApp buttons on every article', 2, 'Own audience · ' + C],
  // 7. Monthly check
  ['Monthly numbers: Google visits, pages in Google, articles, links, AI mentions, AI visits', 0, 'Monthly check · targets: 1,000 Google visits a month by March, 3,000 by June, 10,000 by December'],
  ['Write a new article for each top search in Search Console where Auntie Tobi shows but few people click', 0, 'Monthly check'],
];
const SECS = ['Week 1 foundations', 'Directory pages', 'SEO Blog hubs', 'AI recommendations', 'Links and mentions', 'Own audience', 'Monthly check'];
async function actions() {
  let a = await getJson('hq/goals/actions').catch(() => null);
  if (!a) {
    a = { items: WEB_GROWTH.map(([text, month, note], i) => { const sec = String(note).split(' · ')[0]; return { id: 'w' + (i + 1).toString(36).padStart(3, '0'), text, month, note: String(note).split(' · ').slice(1).join(' · '), sec, status: 'todo', at: '' }; }) };
    await setJson('hq/goals/actions', a);
  }
  return { secs: SECS, items: a.items };
}
async function actionSet(id, f) {
  f = f || {};
  await cas('hq/goals/actions', a => {
    if (!a) return undefined; const x = a.items.find(i => i.id === id); if (!x) return undefined;
    if (['todo', 'doing', 'done'].includes(f.status)) { x.status = f.status; x.at = f.status === 'done' ? core.nowIso() : ''; }
    if (f.note != null) x.note = cleanText(f.note, 300);
    if (f.month != null) x.month = Math.max(0, Math.min(12, Math.round(Number(f.month) || 0)));
    return a;
  });
  return actions();
}
async function actionAdd(text, sec, month) {
  const t = cleanText(text, 240); if (t.length < 3) throw new HttpError(400, 'invalid', 'Write the action first.');
  await actions();
  await cas('hq/goals/actions', a => { a.items.push({ id: 'w' + crypto.randomBytes(4).toString('hex'), text: t, month: Math.max(0, Math.min(12, Math.round(Number(month) || 0))), note: '', sec: SECS.includes(sec) ? sec : 'Week 1 foundations', status: 'todo', at: '' }); return a; });
  return actions();
}
async function actionDel(id) { await cas('hq/goals/actions', a => { if (!a) return undefined; a.items = a.items.filter(i => i.id !== id); return a; }); return actions(); }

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

module.exports = { actions, actionSet, actionAdd, actionDel, view, setTargets, setNumber, laterList, laterAdd, laterSet, laterReviewed, KEYS, quarterOf };
