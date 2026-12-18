'use strict';
/*
 * 🔒 HQ → Personal → 💷 My money 2027 (mymoney.js — not money.js, which is the members' quotes & invoices) — private to the admin's OWN login (keyed by email; the team never sees it).
 * Pay every 4 weeks (first known payday 4 Dec 2026), bank statements (CSV read in the browser; PDF text / screenshots
 * read by the AI), every transaction sorted into a group, bills, a 4-week budget, savings goals.
 * Only the transactions are kept — never the statement file itself.
 *
 *   hq/mymoney/<email>  { pay: { first, every, amount, moved: { 'YYYY-MM-DD': 'YYYY-MM-DD' } }, tx: [ { id, d, desc, amt, cat } ],
 *                       rules: { merchant: cat }, budget: { cat: £ per 4 weeks }, save: £ per payday, bills: [ { id, name, amt, every, next, cat } ],
 *                       goals: [ { id, name, emoji, target, by, saved } ], at }
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cleanText } = core;

const KEY = email => `hq/mymoney/${core.enc(String(email || '').toLowerCase())}`;
const id = p => p + crypto.randomBytes(5).toString('hex');
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const CATS = ['Salary & income', 'Rent / mortgage', 'Council tax', 'Energy & water', 'Phone & internet', 'Food & groceries', 'Eating out & takeaways', 'Transport & fuel',
  'Children & school', 'Church & giving', 'Sending money home', 'Subscriptions', 'Shopping & clothes', 'Hair, beauty & health', 'Insurance', 'Loans & credit cards',
  'Savings & investments', 'Transfers between my accounts', 'Cash', 'Bank fees', 'Business (Auntie Tobi)', 'Other'];
const MAX_TX = 6000;

// quick sorting for well-known UK names before asking the AI (keeps it cheap and consistent)
const RULES = [
  [/\b(salary|payroll|wages|net pay|bacs credit|hmrc.*refund)\b/i, 'Salary & income', 1],
  [/\b(child benefit|universal credit|dwp)\b/i, 'Salary & income', 1],
  [/\b(council tax|ctax|c\/tax)\b|\bcouncil\b/i, 'Council tax'],
  [/\b(rent|letting|lettings|estate agent|mortgage|nationwide bs|halifax mortgage)\b/i, 'Rent / mortgage'],
  [/\b(octopus|british gas|edf|e\.?on|ovo|so energy|scottish power|bulb|utilita|water|severn trent|united utilities|thames water|yorkshire water|anglian)\b/i, 'Energy & water'],
  [/\b(ee limited|\bee\b|vodafone|o2|three\.co|h3g|giffgaff|lebara|lyca|sky|bt group|\bbt\b|virgin media|talktalk|plusnet|hyperoptic|community fibre|smarty|voxi|id mobile|tesco mobile)\b/i, 'Phone & internet'],
  [/\b(tesco|sainsbury|asda|aldi|lidl|morrisons|co-?op|iceland|waitrose|m&s food|marks & spencer|ocado|farmfoods|costco|african food|afro|wing yip|grocer)\b/i, 'Food & groceries'],
  [/\b(mcdonald|kfc|nando|burger king|greggs|subway|domino|pizza hut|papa john|deliveroo|just eat|uber \*?eats|costa|starbucks|pret|wagamama|restaurant|cafe|chicken)\b/i, 'Eating out & takeaways'],
  [/\b(uber(?! \*?eats)|bolt|tfl|trainline|national rail|northern|avanti|lner|stagecoach|first bus|arriva|merseyrail|shell|bp |esso|texaco|petrol|parking|ringgo|paybyphone|dvla|halfords|kwik fit)\b/i, 'Transport & fuel'],
  [/\b(parentpay|scopay|school|nursery|childcare|tuition|kids|tutor|uniform)\b/i, 'Children & school'],
  [/\b(church|rccg|tithe|offering|ministr|mosque|charity|donation|gofundme|justgiving)\b/i, 'Church & giving'],
  [/\b(lemfi|remitly|worldremit|sendwave|western union|moneygram|taptap|nala|azimo|wise.*ngn|afriex|cleva|grey\.co|chipper|transfergo)\b/i, 'Sending money home'],
  [/\b(netflix|spotify|disney|amazon prime|prime video|apple\.com|icloud|google (storage|one|play)|youtube|now tv|audible|chatgpt|openai|canva|microsoft|adobe|patreon|duolingo|gym|puregym|the gym)\b/i, 'Subscriptions'],
  [/\b(amazon|amzn|primark|argos|tk ?maxx|next |h&m|zara|asos|shein|temu|ebay|currys|ikea|b&m|home bargains|the range|boots|superdrug)\b/i, 'Shopping & clothes'],
  [/\b(salon|barber|hair|beauty|nails|pharmacy|lloyds pharmacy|dentist|optician|specsavers)\b/i, 'Hair, beauty & health'],
  [/\b(insurance|aviva|admiral|direct line|churchill|hastings|lv=|legal & general|vitality|axa)\b/i, 'Insurance'],
  [/\b(klarna|clearpay|paypal pay in 3|laybuy|credit card|barclaycard|amex|american express|capital one|vanquis|aqua|loan|zopa|novuna|tymit)\b/i, 'Loans & credit cards'],
  [/\b(isa|savings|saver|save the change|vanguard|trading ?212|freetrade|moneybox|plum|chip|premium bonds|ns&i|pension)\b/i, 'Savings & investments'],
  [/\b(atm|cash withdrawal|cashpoint|link atm)\b/i, 'Cash'],
  [/\b(overdraft|bank charge|monthly fee|account fee|non-sterling|interest charged)\b/i, 'Bank fees'],
  [/\b(stkjet|zempler|auntie ?tobi|netlify|godaddy|namecheap|openrouter|meta ads|facebook ads|instagram)\b/i, 'Business (Auntie Tobi)'],
];
// a merchant "name" without card numbers, dates and references — so the same shop always gets the same group
function merchant(desc) {
  return String(desc || '').toLowerCase().replace(/\b(card payment|contactless|debit card|visa|pos|purchase|faster payment|fpo|fpi|dd|so|bgc|tfr|direct debit|standing order|to|from|ref|on)\b/g, ' ')
    .replace(/[0-9]{2,}[\w/.-]*/g, ' ').replace(/[*#:]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 4).join(' ');
}
function ruleCat(desc, amt) {
  for (const [rx, cat, incomeOnly] of RULES) { if (rx.test(desc) && (!incomeOnly || amt > 0)) return cat; }
  return '';
}

function blank() {
  return { pay: { first: '2026-12-04', every: 28, amount: 0, moved: {} }, tx: [], rules: {}, budget: {}, save: 0, bills: [], goals: [], at: '' };
}
async function load(who) {
  const d = (await getJson(KEY(who.email)).catch(() => null)) || blank();
  return Object.assign({ cats: CATS }, d);
}
async function put(who, d) { d.at = core.nowIso(); delete d.cats; await setJson(KEY(who.email), d); return Object.assign({ cats: CATS }, d); }
const money = v => Math.round((Number(v) || 0) * 100) / 100;
const okCat = c => (CATS.includes(c) ? c : 'Other');

// ⚙️ settings / budget / bills / goals — saved together from the page
async function save(who, b) {
  const d = await load(who);
  if (b.pay) {
    const p = b.pay;
    d.pay = { first: DAY.test(p.first) ? p.first : d.pay.first, every: [7, 14, 28, 30, 31].includes(+p.every) ? +p.every : 28, amount: Math.max(0, money(p.amount)),
      moved: Object.fromEntries(Object.entries(p.moved || {}).filter(([k, v]) => DAY.test(k) && DAY.test(v)).slice(0, 60)) };
  }
  if (b.budget) d.budget = Object.fromEntries(Object.entries(b.budget).filter(([k]) => CATS.includes(k)).map(([k, v]) => [k, Math.max(0, money(v))]));
  if (b.save != null) d.save = Math.max(0, money(b.save));
  if (Array.isArray(b.bills)) d.bills = b.bills.slice(0, 80).map(x => ({ id: /^b[a-f0-9]{10}$/.test(x.id) ? x.id : id('b'), name: cleanText(x.name, 60) || 'Bill', amt: Math.abs(money(x.amt)),
    every: ['week', '4weeks', 'month', 'quarter', 'year'].includes(x.every) ? x.every : 'month', next: DAY.test(x.next) ? x.next : '', cat: okCat(x.cat), auto: !!x.auto }));
  if (Array.isArray(b.goals)) d.goals = b.goals.slice(0, 20).map(x => ({ id: /^g[a-f0-9]{10}$/.test(x.id) ? x.id : id('g'), name: cleanText(x.name, 60) || 'Goal', emoji: cleanText(x.emoji, 8) || '🎯',
    target: Math.max(0, money(x.target)), by: DAY.test(x.by) ? x.by : '', saved: Math.max(0, money(x.saved)) }));
  return put(who, d);
}

// 📤 add transactions (from a CSV read in the browser, or from mn-read) — duplicates skipped, groups filled in
async function addTx(who, list) {
  const d = await load(who);
  const seen = new Set(d.tx.map(t => `${t.d}|${t.amt}|${t.desc.toLowerCase()}`));
  let added = 0;
  for (const r of (Array.isArray(list) ? list : []).slice(0, 3000)) {
    const dd = String(r.d || ''), desc = cleanText(r.desc, 140), amt = money(r.amt);
    if (!DAY.test(dd) || !desc || !amt) continue;
    const k = `${dd}|${amt}|${desc.toLowerCase()}`; if (seen.has(k)) continue; seen.add(k);
    const m = merchant(desc);
    d.tx.push({ id: id('t'), d: dd, desc, amt, cat: (r.cat && CATS.includes(r.cat) ? r.cat : '') || d.rules[m] || ruleCat(desc, amt) || '' });
    added++;
  }
  d.tx.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
  if (d.tx.length > MAX_TX) d.tx = d.tx.slice(0, MAX_TX);
  await put(who, d);
  return { added, unsorted: d.tx.filter(t => !t.cat).length };
}

// 🤖 sort the transactions no rule knew, by asking the AI about each different shop/payee once (≤ 60 at a time)
async function sortRest(who) {
  const d = await load(who);
  const todo = d.tx.filter(t => !t.cat), names = [...new Map(todo.map(t => [merchant(t.desc), t])).values()].slice(0, 60);
  if (!names.length) return { sorted: 0, left: 0 };
  const settings = await core.getSettings();
  const out = await require('./generate').callModel([
    { role: 'system', content: 'You sort UK bank transactions for a Nigerian mum living in the UK into budget groups. Reply with JSON only.' },
    { role: 'user', content: `Groups (use these exact names): ${JSON.stringify(CATS)}
For each transaction below, pick the best group. Money in (positive) is usually "Salary & income" unless it is clearly a refund or transfer. Transfers to/from people with Nigerian names, LemFi, Remitly etc. abroad = "Sending money home". If unsure, "Other".
${names.map((t, i) => `${i}. ${t.amt > 0 ? '+' : '-'}£${Math.abs(t.amt)} ${t.desc}`).join('\n')}
JSON: {"groups":["…one group per line, same order…"]}` },
  ], 1500, settings, { json: true, raw: true, temperature: 0.1 });
  require('./generate').addGlobal(core.monthKey(), { id: 'money', tool: 'money', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let g = []; try { g = JSON.parse(String(out.text).replace(/^```(json)?|```$/g, '').trim()).groups || []; } catch (_) { g = []; }
  const map = {}; names.forEach((t, i) => { map[merchant(t.desc)] = okCat(g[i]); });
  let n = 0;
  d.tx.forEach(t => { if (!t.cat && map[merchant(t.desc)]) { t.cat = map[merchant(t.desc)]; n++; } });
  await put(who, d);
  return { sorted: n, left: d.tx.filter(t => !t.cat).length };
}

// ✏️ change one transaction's group — and (optionally) every other transaction from the same place, now and in future
async function setCat(who, txId, cat, all) {
  const d = await load(who), t = d.tx.find(x => x.id === txId); if (!t) throw new HttpError(404, 'not_found', 'That transaction has gone.');
  t.cat = okCat(cat);
  if (all) { const m = merchant(t.desc); d.rules[m] = t.cat; d.tx.forEach(x => { if (merchant(x.desc) === m) x.cat = t.cat; }); }
  await put(who, d);
  return { ok: true };
}
async function delTx(who, ids) {
  const d = await load(who), s = new Set((Array.isArray(ids) ? ids : []).map(String));
  d.tx = d.tx.filter(t => !s.has(t.id)); await put(who, d); return { ok: true };
}

// 📄 a PDF statement → its text (the page then sends it to mn-read in pieces)
async function pdfText(dataUrl) {
  const m = /^data:application\/pdf;base64,(.+)$/.exec(String(dataUrl || '')); if (!m) throw new HttpError(400, 'invalid', 'That doesn’t look like a PDF.');
  const buf = Buffer.from(m[1], 'base64');
  try {
    const pdf = require('pdf-parse/lib/pdf-parse.js'); const r = await pdf(buf, { max: 40 });
    const t = String(r.text || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    if (t.length < 50) throw new Error('empty');
    return { text: t.slice(0, 120000) };
  } catch (_) { throw new HttpError(400, 'unreadable', 'That PDF has no readable text (it may be a scan) — try screenshots of the pages instead.'); }
}
// 🤖 a piece of statement text, or one screenshot → transactions
async function read(text, image, year) {
  const settings = await core.getSettings();
  const ask = `Read this UK bank statement${image ? ' screenshot' : ' text'} and list EVERY transaction.
- "d": the date as YYYY-MM-DD (statements often leave the year out — it is around ${year || new Date().getFullYear()}; use the statement's own period if shown).
- "desc": the description exactly as written (shop/payee and reference).
- "amt": money OUT as a negative number, money IN as a positive number (in pounds, e.g. -12.5, 2150).
Skip opening/closing balances, totals and headings. Do not invent anything.
JSON: {"tx":[{"d":"","desc":"","amt":0}]}`;
  const content = image ? [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: image } }] : `${ask}\n\nSTATEMENT TEXT:\n${String(text).slice(0, 7000)}`;
  const out = await require('./generate').callModel([
    { role: 'system', content: 'You read UK bank statements accurately. Reply with JSON only.' }, { role: 'user', content },
  ], 4000, settings, { json: true, raw: true, temperature: 0 });
  require('./generate').addGlobal(core.monthKey(), { id: 'money', tool: 'money', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let j = null; try { j = JSON.parse(String(out.text).replace(/^```(json)?|```$/g, '').trim()); } catch (_) { try { j = JSON.parse(require('jsonrepair').jsonrepair(String(out.text))); } catch (__) { j = null; } }
  const tx = (j && Array.isArray(j.tx) ? j.tx : []).map(t => ({ d: String(t.d || ''), desc: cleanText(t.desc, 140), amt: money(t.amt) })).filter(t => DAY.test(t.d) && t.desc && t.amt);
  return { tx };
}
async function wipe(who) { await setJson(KEY(who.email), blank()); return load(who); }

module.exports = { CATS, load, save, addTx, sortRest, setCat, delTx, pdfText, read, wipe, merchant, ruleCat };
