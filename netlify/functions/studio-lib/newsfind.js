'use strict';
/*
 * 📰 Daily UK News (HQ → 📰 UK News) — file: newsfind.js
 * Every day, from the chosen hour (UK time), Auntie Tobi reads the last day's UK news from trusted sources,
 * picks the stories that matter most to Nigerians in the UK, and writes each one in the same format as the
 * News articles written in HQ (appai.write 'news' — with its official-site check) plus a cover preview (the picture is only made when Seun presses 🎨 Create cover).
 *   • "Wait for me": the article waits in HQ (hidden) for ✅ Publish
 *   • "Post automatically": it goes live on www.auntietobi.co.uk/articles/category/news and the app's 📰 News tab,
 *     marked "not reviewed" until ticked or edited (Today → ✅ To review). No emails — HQ shows a number.
 *
 *   hq/newsfind/settings { on, perDay (1–3), hour (5–20), auto, sources: { gov, bbc, guardian, nhs, boe, nigeria } }
 *   hq/newsfind/state    { seen: [url…], day: { d, n, running, runningAt }, lastRun, lastNote, picks: [{ url, title, source, why, postId, at }] }
 *   hq/newsfind/job/<id> { id, t, status, want, by, at, written, error }
 * Articles: apppub posts with kind 'article', category 'News', src 'uk-news'.
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;
const apppub = require('./apppub');

const SK = 'hq/newsfind/settings', STK = 'hq/newsfind/state', JK = id => `hq/newsfind/job/${id}`;
const SOURCES = {
  gov: { name: 'GOV.UK (Home Office, HMRC, DWP and all government news)', feeds: ['https://www.gov.uk/search/news-and-communications.atom', 'https://www.gov.uk/government/organisations/home-office.atom', 'https://www.gov.uk/government/organisations/hm-revenue-customs.atom', 'https://www.gov.uk/government/organisations/department-for-work-pensions.atom'] },
  bbc: { name: 'BBC News (UK and business)', feeds: ['https://feeds.bbci.co.uk/news/uk/rss.xml', 'https://feeds.bbci.co.uk/news/business/rss.xml'] },
  guardian: { name: 'The Guardian (UK news and money)', feeds: ['https://www.theguardian.com/uk-news/rss', 'https://www.theguardian.com/money/rss'] },
  nhs: { name: 'NHS England', feeds: ['https://www.england.nhs.uk/feed/'] },
  boe: { name: 'Bank of England', feeds: ['https://www.bankofengland.co.uk/rss/news'] },
  nigeria: { name: 'Nigeria–UK news (BBC Africa)', feeds: ['https://feeds.bbci.co.uk/news/world/africa/rss.xml'], only: /nigeria|nigerian|lagos|abuja|tinubu|naira/i },
};
const DEF = { on: true, perDay: 1, hour: 8, auto: true, sources: { gov: true, bbc: true, guardian: true, nhs: true, boe: true, nigeria: true } };
const MAX_SEEN = 2000;
const UA = 'Mozilla/5.0 (compatible; AuntieTobiBot/1.0; +https://auntietobi.co.uk)';
const str = (s, n) => core.cleanText(s, n);
const newId = p => p + crypto.randomBytes(5).toString('hex');
const ukHour = () => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/London' }).format(new Date()));
const urlKey = u => { try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '').toLowerCase(); } catch (_) { return String(u || ''); } };
const decode = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&#8217;|&rsquo;/g, '’').replace(/&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();

async function settings() {
  let s = (await getJson(SK).catch(() => null)) || {};
  if (s.v !== 'auto1-2612') { s = Object.assign({}, DEF, s, { perDay: 1, auto: true, v: 'auto1-2612' }); await setJson(SK, s).catch(() => {}); }   // once (31 Dec 2026): 1 news a day, posted by itself to the website and the app
  return Object.assign({}, DEF, s, { sources: Object.assign({}, DEF.sources, s.sources || {}) }); }
async function saveSettings(raw) {
  raw = raw || {}; const src = {};
  Object.keys(SOURCES).forEach(k => { src[k] = !(raw.sources && raw.sources[k] === false); });
  const s = { on: !!raw.on, perDay: Math.min(3, Math.max(1, parseInt(raw.perDay, 10) || 1)), hour: Math.min(20, Math.max(5, parseInt(raw.hour, 10) || 8)), auto: !!raw.auto, sources: src, v: 'auto1-2612' };
  await setJson(SK, s); return s;
}
async function state() { return Object.assign({ seen: [], picks: [], day: null }, (await getJson(STK).catch(() => null)) || {}); }
async function editState(fn) { await cas(STK, cur => { cur = Object.assign({ seen: [], picks: [], day: null }, cur || {}); fn(cur); return cur; }); }

// 📡 RSS / Atom → [{ title, url, at, desc, source }]
function parseFeed(xml, source) {
  const out = [], items = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];
  for (const it of items) {
    const tag = n => { const m = new RegExp(`<${n}\\b[^>]*>([\\s\\S]*?)<\\/${n}>`, 'i').exec(it); return m ? m[1] : ''; };
    const href = (/<link\b[^>]*href="([^"]+)"/i.exec(it) || [])[1];
    const url = decode(href || tag('link')).trim();
    const title = decode(tag('title')), at = Date.parse(decode(tag('pubDate') || tag('updated') || tag('published') || tag('dc:date')));
    if (!title || !/^https?:\/\//.test(url)) continue;
    out.push({ title: title.slice(0, 200), url, at: isNaN(at) ? 0 : at, desc: decode(tag('description') || tag('summary') || tag('content')).slice(0, 400), source });
  }
  return out;
}
async function fetchFeed(url) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 8000);
  try { const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: 'application/rss+xml,application/atom+xml,application/xml,text/xml' } }); return r.ok ? await r.text() : ''; }
  catch (_) { return ''; } finally { clearTimeout(timer); }
}
async function candidates(s) {
  const since = Date.now() - 36 * 3600 * 1000, list = [];
  const jobs = [];
  for (const [k, src] of Object.entries(SOURCES)) if (s.sources[k] !== false) for (const f of src.feeds) jobs.push(fetchFeed(f).then(x => parseFeed(x, k).filter(i => !src.only || src.only.test(i.title + ' ' + i.desc))));
  (await Promise.all(jobs)).forEach(a => list.push(...a));
  const st = await state(), seen = new Set(st.seen), have = new Set();
  return list.filter(i => (!i.at || i.at >= since) && !seen.has(urlKey(i.url))).filter(i => { const k = urlKey(i.url); if (have.has(k)) return false; have.add(k); return true; })
    .sort((a, b) => b.at - a.at).slice(0, 80);
}

// 🧠 pick the stories that matter most to Nigerians in the UK
async function choose(list, want, recent) {
  const gen = require('./generate'), ai = await core.getSettings();
  const msgs = [{ role: 'system', content:
`You are the news editor for Auntie Tobi — a trusted guide for Nigerians living in the UK (and Nigerians planning to move).
From the list of today's UK news stories, choose up to ${want} that matter MOST to Nigerians in the UK: visas and immigration rules, the cost of living, benefits, tax and pay, the NHS and health, schools and childcare, housing and renting, jobs and workers' rights, travel to Nigeria, money transfers, and major UK–Nigeria news.
Skip: celebrity, sport, crime stories about individuals, politics gossip, opinion pieces, local news that affects few people, and anything already covered in RECENTLY COVERED. Prefer official sources (GOV.UK, NHS, Bank of England) when two stories are about the same thing. Choose fewer (or none) if nothing is truly useful.
Return ONLY JSON: {"picks":[{"i": number from the list, "why": "who it affects, in a few words"}]}` },
  { role: 'user', content: `RECENTLY COVERED:\n${recent.join('\n') || '(nothing)'}\n\nTODAY'S STORIES:\n${list.map((x, i) => `${i}. [${x.source}] ${x.title} — ${x.desc.slice(0, 180)}`).join('\n')}` }];
  const out = await gen.callModel(msgs, 900, ai, { json: true, raw: true, timeoutMs: 30000 });
  gen.addGlobal(core.monthKey(), { tool: 'news', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, ai).catch(() => {});
  let picks = [];
  try { picks = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')).picks || []; } catch (_) { picks = []; }
  return picks.filter(p => Number.isInteger(p.i) && list[p.i]).slice(0, want).map(p => Object.assign({}, list[p.i], { why: str(p.why, 160) }));
}

// ✍️ one story → a News article in the usual HQ format, with a cover picture
async function writeOne(c, live) {
  const media = require('./eventmedia'), appai = require('./appai');
  let notes;
  try { const page = await media.readLink(c.url, true); notes = page.notes; }
  catch (_) { notes = `Source page: ${c.url}\nHeadline: ${c.title}\nSummary: ${c.desc}\n\nOfficial source link: ${c.url}`; }
  notes += `\n\nWHY IT MATTERS TO NIGERIANS IN THE UK: ${c.why || ''}`;
  const draft = await appai.write(notes, 'news', 'News');
  if (!draft.link) draft.link = appai.cleanLink(c.url);
  const imgId = await require('./seoblog').autoCover(draft);   // 🖼️ its own cover, in the thumbnail style
  const post = await apppub.save({ kind: 'article', src: 'uk-news', title: draft.title, summary: draft.summary, body: draft.body, category: 'News', link: draft.link, imgId, status: live ? 'live' : 'hidden', app: true }, 'uk-news');
  return post;
}

async function run(want, budgetMs) {
  const t0 = Date.now(), s = await settings();
  want = Math.min(3, Math.max(1, want || s.perDay));
  const list = await candidates(s);
  const recent = (await apppub.list()).filter(p => p.kind === 'article' && p.category === 'News' && Date.now() - Date.parse(p.publishedAt || p.createdAt || 0) < 14 * 864e5).map(p => p.title).slice(0, 40);
  const picks = list.length ? await choose(list, want, recent) : [];
  const done = [];
  for (const c of picks) {
    if (Date.now() - t0 > budgetMs) break;
    try { const post = await writeOne(c, !!s.auto); done.push({ url: c.url, title: post.title, source: c.source, why: c.why, postId: post.id, at: core.nowIso() }); }
    catch (e) { console.log('[newsfind] could not write', c.url, e && e.message); }
  }
  await editState(st => {
    st.seen = list.map(i => urlKey(i.url)).concat(st.seen).slice(0, MAX_SEEN);
    st.picks = done.concat(st.picks).slice(0, 200);
    st.lastRun = core.nowIso();
    st.lastNote = done.length ? `${done.length} news article${done.length > 1 ? 's' : ''} written${s.auto ? ' and posted' : ''} from ${list.length} stories` : list.length ? `Checked ${list.length} stories — nothing important enough today` : 'No new stories found in the news feeds';
  });
  return { written: done.length, checked: list.length, posted: s.auto ? done.length : 0 };
}

async function start(by, want) {
  const id = newId('j'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, status: 'waiting', by: by || 'daily', want: want || 0, at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/newsfind-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[newsfind] could not start the background writer', e && e.message); }
  return { job: id };
}
async function jobRun(id, t) {
  if (!/^j[a-f0-9]{10}$/.test(String(id || '')) || !/^[a-f0-9]{32}$/.test(String(t || ''))) return;
  const j = await getJson(JK(id)).catch(() => null);
  if (!j || j.t !== t || j.status !== 'waiting') return;
  j.status = 'working'; j.started = core.nowIso(); await setJson(JK(id), j);
  try { Object.assign(j, await run(j.want, 12 * 60 * 1000), { status: 'done' }); }
  catch (e) { j.status = 'error'; j.error = (e && e.message) || 'Something went wrong.'; }
  j.ended = core.nowIso(); await setJson(JK(id), j);
  await editState(st => { if (st.day) st.day.running = false; }).catch(() => {});
}
async function jobCheck(id) {
  const j = await getJson(JK(String(id || ''))).catch(() => null); if (!j) throw new HttpError(404, 'not_found', 'That job has gone.');
  const age = (Date.now() - Date.parse(j.at)) / 1000;
  if (j.status === 'waiting' && age > 120) return { status: 'error', error: 'The news writer didn’t start — please try again.' };
  if (j.status === 'working' && age > 16 * 60) return { status: 'error', error: 'That took too long — please try again.' };
  return { status: j.status, written: j.written || 0, checked: j.checked || 0, error: j.error || '' };
}
const busy = st => !!(st.day && st.day.running && Date.now() - Date.parse(st.day.runningAt || 0) < 15 * 60 * 1000);
async function writeNow(who) {
  if (busy(await state())) throw new HttpError(409, 'busy', 'Auntie Tobi is already writing the news — give it a few minutes.');
  await editState(x => { x.day = Object.assign({ d: core.dayKey(), n: 0 }, x.day && x.day.d === core.dayKey() ? x.day : {}, { running: true, runningAt: core.nowIso() }); });
  return start(who);
}
async function tick() {
  const s = await settings(); if (!s.on || ukHour() < s.hour) return null;
  const d = core.dayKey(); let go = false;
  await cas(STK, cur => {
    cur = Object.assign({ seen: [], picks: [], day: null }, cur || {});
    const day = cur.day && cur.day.d === d ? cur.day : { d, n: 0 };
    if (day.n >= 1 || busy(cur)) return undefined;
    cur.day = Object.assign(day, { n: day.n + 1, running: true, runningAt: core.nowIso() }); go = true; return cur;
  });
  return go ? start('daily') : null;
}

// ── HQ ──
async function overview() {
  const s = await settings(), st = await state(), posts = (await apppub.list()).filter(p => p.kind === 'article' && p.src === 'uk-news');
  const pick = p => ({ id: p.id, app: p.app !== false, title: p.title, summary: p.summary, body: p.body, slug: p.slug, imgId: p.imgId || '', link: p.link || '', status: p.status, rv: p.rv || '', publishedAt: p.publishedAt, updatedAt: p.updatedAt });
  const why = {}; st.picks.forEach(x => { if (x.postId) why[x.postId] = { source: x.source, why: x.why, url: x.url }; });
  return { sched: await require('./postsched').map('news').catch(() => ({ by: {}, failed: [] })), settings: s, sources: Object.fromEntries(Object.entries(SOURCES).map(([k, v]) => [k, v.name])), waiting: posts.filter(p => p.status === 'hidden').map(pick), live: posts.filter(p => p.status === 'live').slice(0, 40).map(pick), why,
    lastRun: st.lastRun || '', lastNote: st.lastNote || '', running: busy(st) };
}
async function own(id) { const p = (await apppub.list()).find(x => x.id === id && x.src === 'uk-news'); if (!p) throw new HttpError(404, 'not_found', 'That news article has gone.'); return p; }
const pickEdits = e => { const o = {}; ['title', 'summary', 'body'].forEach(k => { if (e && typeof e[k] === 'string' && e[k].trim()) o[k] = e[k]; }); return o; };
async function publish(id, edits, who) { await own(id); return apppub.save(Object.assign({ id, kind: 'article', status: 'live', publishNow: true, app: !(edits && edits.app === false) }, pickEdits(edits)), who); }
async function saveDraft(id, edits, who) { await own(id); return apppub.save(Object.assign({ id, kind: 'article' }, pickEdits(edits)), who); }
async function discard(id) { const p = await own(id); if (p.status === 'live') throw new HttpError(400, 'live', 'That article is live — hide or delete it in Publish to App.'); await apppub.remove(id); return true; }

module.exports = { settings, saveSettings, overview, writeNow, jobRun, jobCheck, tick, publish, saveDraft, discard, SOURCES, _t: { parseFeed, candidates, choose, run, urlKey } };
