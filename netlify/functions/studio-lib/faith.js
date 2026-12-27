'use strict';
/*
 * 🙏🏾 HQ → My faith 2027 — Seun's PERSONAL faith plan, private to her own admin login.
 *   hq/faith/2027/<email>  {
 *     word, verse,                                   // word / theme for the year + main verse
 *     read: { start, pos, log: [{ ref, day }] },     // 📖 a chapter a day at my own pace (The Message links)
 *     prayers: [{ id, group, text, at, answered, answeredAt, note }], prayTime, remind,
 *     fasts: [{ m, date, focus, done, note }],       // 🍽️ monthly fasting
 *     church: { '<monday yyyy-mm-dd>': { sun, mid, serve, note } },
 *     verses: [{ m, ref, known }],                   // 💡 memory verse of the month
 *     thanks: { 'yyyy-mm-dd': [3 lines] },           // 🙌🏾 gratitude
 *     books: [{ id, title, status }],                // 📚
 *     checkins: { 'yyyy-mm': { walk, grow } },       // 🪞 monthly
 *     days: { 'yyyy-mm-dd': { prayed } },
 *     fam:  { 'yyyy-mm-dd': { c, f } }                // 👨‍👩‍👧‍👦 prayed for my children / family (my husband → My marriage 2027 habit)
 *   }
 * Only references are stored and shown — the Bible text opens on BibleGateway in The Message (MSG).
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson } = core;

const YEAR = 2027;
const KEY = email => `hq/faith/${YEAR}/${core.enc(String(email || '').toLowerCase())}`;
const RK = 'hq/faith/reminders';   // [{ email, time, last }]
const nid = p => p + crypto.randomBytes(4).toString('hex');
const txt = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').trim().slice(0, n);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// 📖 the 66 books and their chapters (1,189 chapters)
const BOOKS = [['Genesis', 50], ['Exodus', 40], ['Leviticus', 27], ['Numbers', 36], ['Deuteronomy', 34], ['Joshua', 24], ['Judges', 21], ['Ruth', 4], ['1 Samuel', 31], ['2 Samuel', 24], ['1 Kings', 22], ['2 Kings', 25], ['1 Chronicles', 29], ['2 Chronicles', 36], ['Ezra', 10], ['Nehemiah', 13], ['Esther', 10], ['Job', 42], ['Psalms', 150], ['Proverbs', 31], ['Ecclesiastes', 12], ['Song of Songs', 8], ['Isaiah', 66], ['Jeremiah', 52], ['Lamentations', 5], ['Ezekiel', 48], ['Daniel', 12], ['Hosea', 14], ['Joel', 3], ['Amos', 9], ['Obadiah', 1], ['Jonah', 4], ['Micah', 7], ['Nahum', 3], ['Habakkuk', 3], ['Zephaniah', 3], ['Haggai', 2], ['Zechariah', 14], ['Malachi', 4],
  ['Matthew', 28], ['Mark', 16], ['Luke', 24], ['John', 21], ['Acts', 28], ['Romans', 16], ['1 Corinthians', 16], ['2 Corinthians', 13], ['Galatians', 6], ['Ephesians', 6], ['Philippians', 4], ['Colossians', 4], ['1 Thessalonians', 5], ['2 Thessalonians', 3], ['1 Timothy', 6], ['2 Timothy', 4], ['Titus', 3], ['Philemon', 1], ['Hebrews', 13], ['James', 5], ['1 Peter', 5], ['2 Peter', 3], ['1 John', 5], ['2 John', 1], ['3 John', 1], ['Jude', 1], ['Revelation', 22]];
const CHAPTERS = []; BOOKS.forEach(([b, n]) => { for (let c = 1; c <= n; c++) CHAPTERS.push(`${b} ${c}`); });
const startIndex = book => Math.max(0, CHAPTERS.indexOf(`${book} 1`));

const VERSES = ['Proverbs 3:5-6', 'Philippians 4:6-7', 'Isaiah 41:10', 'Joshua 1:9', 'Romans 8:28', 'Psalm 23:1-3', 'Matthew 6:33', 'Jeremiah 29:11', 'Philippians 4:13', 'Psalm 46:10', '1 Thessalonians 5:16-18', 'Isaiah 9:6'];
const GROUPS = ['Family', 'Auntie Tobi & work', 'Church', 'Friends', 'Nation'];

function seed() {
  return {
    year: YEAR, word: '', verse: '',
    read: { start: 'Genesis', pos: 0, log: [] },
    prayers: [['Family', 'My husband'], ['Family', 'Divine'], ['Family', 'David'], ['Family', 'Our marriage and home'], ['Auntie Tobi & work', 'Auntie Tobi — wisdom, growth and the right partners'], ['Auntie Tobi & work', 'My job — favour and steady income'], ['Church', 'My church and leaders'], ['Nation', 'Nigeria and the UK']]
      .map(([g, t]) => ({ id: nid('p'), group: g, text: t, at: core.nowIso(), answered: false, answeredAt: '', note: '' })),
    prayTime: '06:00', remind: false,
    fasts: Array.from({ length: 12 }, (_, i) => ({ m: i + 1, date: '', focus: '', done: false, note: '' })),
    church: {}, verses: VERSES.map((ref, i) => ({ m: i + 1, ref, known: false })),
    thanks: {}, books: [], checkins: {}, days: {},
  };
}

// keep everything tidy and within limits
function clean(raw, prev) {
  const r = raw || {}, p = prev || seed();
  const out = { year: YEAR, word: txt(r.word, 120), verse: txt(r.verse, 300) };
  const rd = r.read || {}, start = BOOKS.some(b => b[0] === rd.start) ? rd.start : 'Genesis';
  out.read = { start, pos: Math.max(0, Math.min(CHAPTERS.length * 3, parseInt(rd.pos, 10) || 0)), log: (Array.isArray(rd.log) ? rd.log : []).filter(x => x && DAY.test(x.day)).map(x => ({ ref: txt(x.ref, 40), day: x.day })).slice(-1500) };
  out.prayers = (Array.isArray(r.prayers) ? r.prayers : []).slice(0, 300).map(x => ({ id: /^p[0-9a-f]{8}$/.test(x.id) ? x.id : nid('p'), group: txt(x.group, 40) || 'Family', text: txt(x.text, 300), at: x.at || core.nowIso(), answered: !!x.answered, answeredAt: x.answered ? (x.answeredAt || core.nowIso()) : '', note: txt(x.note, 1000) })).filter(x => x.text);
  out.prayTime = /^\d{2}:\d{2}$/.test(r.prayTime || '') ? r.prayTime : '06:00'; out.remind = !!r.remind;
  const fs = Array.isArray(r.fasts) ? r.fasts : [];
  out.fasts = Array.from({ length: 12 }, (_, i) => { const f = fs.find(x => x && +x.m === i + 1) || {}; return { m: i + 1, date: DAY.test(f.date || '') ? f.date : '', focus: txt(f.focus, 200), done: !!f.done, note: txt(f.note, 600) }; });
  out.church = {}; Object.entries(r.church || {}).slice(-80).forEach(([k, v]) => { if (DAY.test(k) && v) out.church[k] = { sun: !!v.sun, mid: !!v.mid, serve: !!v.serve, note: txt(v.note, 600) }; });
  const vs = Array.isArray(r.verses) ? r.verses : [];
  out.verses = Array.from({ length: 12 }, (_, i) => { const v = vs.find(x => x && +x.m === i + 1) || {}; return { m: i + 1, ref: txt(v.ref, 60) || VERSES[i], known: !!v.known }; });
  out.thanks = {}; Object.entries(r.thanks || {}).sort().slice(-400).forEach(([k, v]) => { if (DAY.test(k) && Array.isArray(v)) { const l = v.map(x => txt(x, 200)).filter(Boolean).slice(0, 5); if (l.length) out.thanks[k] = l; } });
  out.books = (Array.isArray(r.books) ? r.books : []).slice(0, 100).map(b => ({ id: /^b[0-9a-f]{8}$/.test(b.id) ? b.id : nid('b'), title: txt(b.title, 160), status: ['todo', 'doing', 'done'].includes(b.status) ? b.status : 'todo' })).filter(b => b.title);
  out.checkins = {}; Object.entries(r.checkins || {}).forEach(([k, v]) => { if (/^\d{4}-\d{2}$/.test(k) && v) out.checkins[k] = { walk: txt(v.walk, 2000), grow: txt(v.grow, 600) }; });
  out.days = {}; Object.entries(r.days || {}).sort().slice(-400).forEach(([k, v]) => { if (DAY.test(k) && v && v.prayed) out.days[k] = { prayed: true }; });
  // 👨‍👩‍👧‍👦 daily family prayers: children / family ticked per day (my husband's is the 'Pray for my husband' habit in My marriage 2027)
  out.fam = {}; Object.entries(r.fam || {}).sort().slice(-400).forEach(([k, v]) => { if (DAY.test(k) && v && (v.c || v.f)) out.fam[k] = { c: !!v.c, f: !!v.f }; });
  out.at = core.nowIso();
  return out;
}

function mine(who) { if (!who || !who.isAdmin || !who.email) throw new HttpError(403, 'forbidden', 'This page is private.'); return who.email; }
async function load(who) { const e = mine(who); const d = await getJson(KEY(e)).catch(() => null); return withInfo(d || seed()); }
async function save(who, raw) {
  const e = mine(who), prev = await getJson(KEY(e)).catch(() => null), d = clean(raw, prev);
  await setJson(KEY(e), d);
  // 🔔 prayer reminder list (phones that turned on alerts in HQ)
  await core.cas(RK, cur => { cur = cur || { items: [] }; const items = (cur.items || []).filter(x => x.email !== e); if (d.remind) items.push({ email: e, time: d.prayTime, last: ((cur.items || []).find(x => x.email === e) || {}).last || '' }); return { items }; }).catch(() => {});
  return withInfo(d);
}
const ukDay = (t) => new Date(t || Date.now()).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
function withInfo(d) {
  const pos = d.read.pos, si = startIndex(d.read.start);
  const next = CHAPTERS[(si + pos) % CHAPTERS.length];
  return Object.assign({}, d, { info: { next, nextAfter: CHAPTERS[(si + pos + 1) % CHAPTERS.length], total: CHAPTERS.length, books: BOOKS.map(b => b[0]), groups: GROUPS, today: ukDay() } });
}

// 🏠 Today box
async function today(who) {
  const d = await load(who), t = d.info.today, m = +t.slice(5, 7), y = +t.slice(0, 4);
  const readToday = d.read.log.filter(x => x.day === t).map(x => x.ref);
  return { year: y, next: d.info.next, readToday, verse: y === YEAR ? d.verses[m - 1] : d.verses[0], prayed: !!(d.days[t] && d.days[t].prayed), thanks: (d.thanks[t] || []).length, word: d.word, fast: y === YEAR ? d.fasts.find(f => f.date === t) || null : null };
}

// ⏰ every 5 minutes: phone reminder at prayer time (once a day)
async function tick() {
  const r = await getJson(RK).catch(() => null); if (!r || !(r.items || []).length) return null;
  const now = new Date(), hm = now.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), t = ukDay();
  const due = r.items.filter(x => x.last !== t && hm >= x.time && hm < addMin(x.time, 30));
  if (!due.length) return null;
  const notify = require('./notify'), prefs = require('./prefs');
  for (const x of due) {
    try {
      const d = await getJson(KEY(x.email)).catch(() => null) || seed(), w = withInfo(d);
      await notify.sendAll({ include_aliases: { external_id: [prefs.pushId(x.email)] }, target_channel: 'push', headings: { en: '🙏🏾 Time to pray' }, contents: { en: `Today’s chapter: ${w.info.next}. ${d.word ? 'Your word for 2027: ' + d.word : 'Take a quiet moment with God.'}` }, web_url: `${core.siteBase()}/hq#faith`, chrome_web_icon: 'https://auntietobi.co.uk/tobi-face-256.png' });
    } catch (e) { console.log('[faith] reminder', e && e.message); }
  }
  await core.cas(RK, cur => { (cur.items || []).forEach(x => { if (due.some(d => d.email === x.email)) x.last = t; }); return cur; });
  return { sent: due.length };
}
function addMin(hm, n) { const [h, m] = hm.split(':').map(Number), t = Math.min(23 * 60 + 59, h * 60 + m + n); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }

module.exports = { load, save, today, tick, CHAPTERS, BOOKS, _t: { clean, seed, withInfo } };
