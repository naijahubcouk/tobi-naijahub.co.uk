'use strict';
/*
 * 💚 Welcome & nurture (HQ → Share to followers → Welcome) — igwelcome.js (welcome.js is the members' chat welcome series): thank new followers of @auntietobi_uk and follow up.
 * Nothing is sent from HQ — each day it shows who's due for which step; Seun taps a name (message copied, their DM
 * opens), pastes and sends, then ✓ Sent. The series stops when they reply or are marked 🚫. Every message goes into
 * the shared 📒 history, so the rest gap applies across Share, DM Outreach and Welcome.
 *   Step 1 · Welcome (as soon as they follow) · Step 2 · Something useful (day 7) · Step 3 · Check-in (day 30)
 *
 *   hq/welcome  { users: { <u>: { fAt, addedAt, src, s1, s2, s3, replied, city, stopped } }, tpl: { s1[], s2[], s3[] }, gaps: { s2, s3 } }
 */
const core = require('./core');
const { HttpError, getJson, cas, cleanText } = core;

const KEY = 'hq/welcome', DAY = 864e5;
const clean = u => String(u || '').trim().replace(/^@/, '').toLowerCase();
const valid = u => /^[a-z0-9._]{2,30}$/.test(u) && !/\.\./.test(u);
const own = () => String(core.env('IG_USERNAME', 'auntietobi_uk')).toLowerCase();

const DEF = {
  s1: [
    'Hi {name}! 💚 Thank you so much for following Auntie Tobi. We help Nigerians in the UK with everyday life — UK news made simple, Nigerian businesses and events near you, and free tools in our app. Which city are you in? 🇳🇬🇬🇧',
    'Hello {name} 👋🏾 Welcome to the Auntie Tobi family! We share UK tips, Nigerian businesses, events and updates that matter to us here. Where in the UK are you based? 💚',
    'Hey {name}! Thanks for the follow 🙏🏾 Auntie Tobi is your everyday UK guide — news explained, Naija businesses and events near you, and a free app to ask anything. What city are you in? 🇳🇬',
  ],
  s2: [
    'Hi {name} 💚 Quick one — have you tried the free Auntie Tobi app? Ask anything about UK life, find Nigerian businesses and events near you: {link}',
    'Hey {name}! Thought this might help — free Life in the UK test practice from Auntie Tobi 📚 {link}',
    'Hello {name} 👋🏾 Every Sunday we send a short update with the UK news that matters to Nigerians here — free: {link}',
    'Hi {name}! If you or someone you know is learning to drive in the UK, our free theory test practice is here 🚗 {link}',
  ],
  s3: [
    'Hi {name} 💚 How are you finding Auntie Tobi so far? Is there anything you’d love us to post about?',
    'Hello {name}! Just checking in 😊 What would make Auntie Tobi more useful for you here in the UK?',
    'Hey {name} 👋🏾 It’s been a month — thank you for being here! Any topic, business or event you’d like us to cover? 💚',
  ],
};
const LINKS = { s2: ['https://auntietobi.co.uk', 'https://lifeinuktest.auntietobi.co.uk', 'https://auntietobi.co.uk/sunday-update', 'https://ukdrivingtheorytest.auntietobi.co.uk'] };
// a friendly first name from the username where it looks like one (tunde_in_leeds → Tunde), else the username
function nameOf(u) { const w = String(u).split(/[._\d]+/).filter(Boolean)[0] || ''; return w.length >= 3 && w.length <= 12 && !/^(the|official|real|its|mr|mrs|miss|naija|uk|mama|mummy|mum|papa|daddy|dad|baba|iya|aunty|auntie|uncle|chef|shop|house|kitchen|hair|beauty|lagos|london|nigeria|nigerian|team|info|hello|hey|mrs)$/i.test(w) ? w[0].toUpperCase() + w.slice(1) : u; }
const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

async function doc() { return (await getJson(KEY).catch(() => null)) || { users: {}, tpl: null, gaps: { s2: 7, s3: 30 } }; }
function tplOf(d) { const t = d.tpl || {}; return { s1: (t.s1 && t.s1.length ? t.s1 : DEF.s1), s2: (t.s2 && t.s2.length ? t.s2 : DEF.s2), s3: (t.s3 && t.s3.length ? t.s3 : DEF.s3) }; }
function message(d, u, step, n) {
  const list = tplOf(d)['s' + step], i = (hash(u) + (Number(n) || 0)) % list.length;
  let text = list[i];
  if (step === 2) { const which = /life in the uk/i.test(text) ? 1 : /sunday/i.test(text) ? 2 : /driv/i.test(text) ? 3 : 0; text = text.replace(/\{link\}/g, LINKS.s2[which]); }   // the right link for what the message is about
  return { i, text: text.replace(/\{name\}/g, nameOf(u)).replace(/\{link\}/g, 'https://auntietobi.co.uk') };
}

// new followers in: [{ u, t }] (t = when they followed, if known)
async function add(list, src) {
  const me = own(), now = core.nowIso(), L = (list || []).map(x => (typeof x === 'object' ? { u: clean(x.u), t: x.t } : { u: clean(x), t: '' })).filter(x => valid(x.u) && x.u !== me);
  let added = 0;
  await cas(KEY, d => {
    d = d || { users: {}, gaps: { s2: 7, s3: 30 } }; d.users = d.users || {};
    L.forEach(x => { if (d.users[x.u]) return; const t = x.t ? new Date(typeof x.t === 'number' && x.t < 1e12 ? x.t * 1000 : x.t).toISOString() : now; d.users[x.u] = { fAt: t, addedAt: now, src }; added++; });
    return d;
  });
  if (L.length) await require('./activity').note(L.map(x => ({ u: x.u, k: 'f', t: x.t || now }))).catch(() => {});
  return Object.assign(await view(), { added, found: L.length });
}
// from the followers download: only people who followed in the last 30 days are new
async function fromImport(list) { const cut = Date.now() - 30 * DAY; return add((list || []).filter(x => x && typeof x === 'object' && x.t && (x.t < 1e12 ? x.t * 1000 : x.t) >= cut), 'instagram file'); }
async function fromText(text) { return add(require('./igusers').fromText(text).concat(String(text || '').split(/[\s,;]+/).filter(w => /^@[A-Za-z0-9._]{2,30}$/.test(w))), 'pasted'); }
// screenshots of Instagram notifications ("… started following you")
async function fromImages(images) {
  images = (Array.isArray(images) ? images : []).filter(x => /^data:image\/(png|jpe?g|webp);base64,/.test(String(x))).slice(0, 8);
  if (!images.length) throw new HttpError(400, 'invalid', 'Add at least one screenshot.');
  const gen = require('./generate'), settings = await core.getSettings();
  const out = await gen.callModel([
    { role: 'system', content: 'You read screenshots of Instagram notifications. Return ONLY the usernames of people who "started following you" (including "X and Y started following you" — each username named). Ignore likes, comments, mentions and suggested accounts. Usernames only (lowercase handles, no @, no display names). Return JSON: {"usernames":["..."]}' },
    { role: 'user', content: [{ type: 'text', text: 'New followers in these notification screenshots:' }].concat(images.map(u => ({ type: 'image_url', image_url: { url: u } }))) },
  ], 1200, settings, { json: true, raw: true, timeoutMs: 24000 });
  gen.addGlobal(core.monthKey(), { tool: 'hq-igwelcome', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let list = []; try { list = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')).usernames || []; } catch (_) { list = String(out.text).match(/[A-Za-z0-9._]{2,30}/g) || []; }
  return add(list, 'notifications');
}

// who's due today, by step
async function view() {
  const d = await doc(), ml = require('./msglog'), MX = await ml.load(), now = Date.now(), gaps = Object.assign({ s2: 7, s3: 30 }, d.gaps || {});
  const ac = require('./activity'), AY = await ac.load();
  const due = { 1: [], 2: [], 3: [] }; let resting = 0;
  Object.entries(d.users || {}).forEach(([u, r]) => {
    if (r.stopped || r.replied || r.out || (MX.dnc && MX.dnc[u])) return;
    const step = !r.s1 ? 1 : !r.s2 && now - Date.parse(r.s1) >= gaps.s2 * DAY ? 2 : !r.s3 && r.s2 && now - Date.parse(r.s1) >= gaps.s3 * DAY ? 3 : 0;
    if (!step) return;
    if (ml.blocked(MX, u, now)) { resting++; return; }
    due[step].push({ u, fAt: r.fAt, src: r.src, city: r.city || '', msg: message(d, u, step, 0), act: ac.level(AY, u, now), hist: ml.info(MX, u, now) });
  });
  Object.values(due).forEach(l => l.sort((a, b) => String(b.fAt).localeCompare(String(a.fAt))));
  const U = Object.values(d.users || {}), wk = now - 7 * DAY, s1 = U.filter(r => r.s1);
  let cameBack = 0; Object.entries(d.users || {}).forEach(([u, r]) => { const o = (AY.users || {})[u]; if (r.s1 && o && o.c && o.c > r.s1) cameBack++; });
  return { due, resting, gaps, tpl: tplOf(d), custom: !!d.tpl, total: U.length,
    stats: { thisWeek: s1.filter(r => Date.parse(r.s1) >= wk).length, welcomed: s1.length, replied: s1.filter(r => r.replied).length, rate: s1.length ? Math.round(s1.filter(r => r.replied).length / s1.length * 100) : 0, cameBack, waiting: due[1].length + due[2].length + due[3].length } };
}
async function another(u, step, n) { const d = await doc(); return message(d, clean(u), Number(step), Number(n) || 0); }
async function sent(u, step, text) {
  u = clean(u); step = Number(step); if (![1, 2, 3].includes(step)) throw new HttpError(400, 'invalid', 'Which step?');
  let ok = false;
  await cas(KEY, d => { const r = d && d.users && d.users[u]; if (!r) return d; ok = true; r['s' + step] = core.nowIso(); return d; });
  if (!ok) throw new HttpError(404, 'not_found', 'Not on the welcome list.');
  const name = ['', '💚 Welcome', '💡 Something useful', '👋🏾 Check-in'][step];
  await require('./msglog').record([{ u, via: 'welcome', from: '@auntietobi_uk', what: (name + ': ' + String(text || '')).slice(0, 400) }]).catch(() => {});
  return view();
}
async function unsend(u, step) {
  u = clean(u); step = Number(step);
  await cas(KEY, d => { const r = d && d.users && d.users[u]; if (r) delete r['s' + step]; return d; });
  await require('./msglog').unrecord(u, e => e.via === 'welcome').catch(() => {});
  return view();
}
async function mark(u, what, city) {
  u = clean(u);
  await cas(KEY, d => { const r = d && d.users && d.users[u]; if (!r) return d; if (what === 'replied') { r.replied = core.nowIso(); if (city) r.city = cleanText(city, 40); } else if (what === 'stop') r.stopped = core.nowIso(); else if (what === 'out') r.out = core.nowIso(); else if (what === 'restart') { delete r.stopped; delete r.replied; } else if (what === 'city') r.city = cleanText(city, 40); return d; });
  if (what === 'out') return Object.assign(await require('./share').setOut([u], true).then(() => view()), {});   // 🙅🏾 not my audience — everywhere
  if (what === 'replied') await require('./activity').note([{ u, k: 'r', t: core.nowIso() }]).catch(() => {});
  return view();
}
async function saveTpl(raw) {
  const L = v => (Array.isArray(v) ? v : String(v || '').split(/\n\s*\n/)).map(x => String(x || '').trim().slice(0, 600)).filter(x => x.length > 5).slice(0, 10);
  const g = raw && raw.gaps || {};
  await cas(KEY, d => { d = d || { users: {} }; d.tpl = raw && raw.reset ? null : { s1: L(raw.s1), s2: L(raw.s2), s3: L(raw.s3) }; d.gaps = { s2: Math.max(1, Math.min(60, Math.round(+g.s2 || 7))), s3: Math.max(8, Math.min(120, Math.round(+g.s3 || 30))) }; return d; });
  return view();
}

module.exports = { unsend, view, add, fromImport, fromText, fromImages, another, sent, mark, saveTpl, DEF };
