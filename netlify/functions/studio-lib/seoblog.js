'use strict';
/*
 * 📝 SEO Blog (HQ → 📝 SEO Blog) — file: seoblog.js
 * A daily writer for evergreen, search-friendly articles at www.auntietobi.co.uk/articles/…
 *
 *   hq/seo/settings   { on, perDay (1–3), hour (UK, 5–20), auto (publish without approval) }
 *   hq/seo/topics     { items: [topic…] }   topic = { id, phrase, title, theme, cat, dir, status, postId, error, at, by }
 *                      status: idea → queued → writing → review → published   (or skipped / failed)
 *   hq/seo/day/<day>  { n, running, runningAt }   — how many were started on that UK day
 *   hq/seo/job/<id>   { id, t, topicId, status, postId, error, at }
 *
 * The 5-minute runner (hq-schedule) calls tick(): from the chosen hour, it starts the next queued topic in the
 * background function seoblog-background (writing an article with official-site checks takes a minute or two).
 * Each article is saved to Publish to App as HIDDEN and waits for approval in HQ (shown on 📝 SEO Blog and the Today note — no emails),
 * unless "publish automatically" is on. Nothing is ever emailed to anyone but the HQ admins.
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;
const apppub = require('./apppub');

const SK = 'hq/seo/settings', TK = 'hq/seo/topics', DK = d => `hq/seo/day/${d}`, JK = id => `hq/seo/job/${id}`;
const DEF = { on: true, perDay: 2, hour: 7, auto: true };
const THEMES = ['Money', 'Family & school', 'Food & culture', 'Work & jobs', 'Health', 'Driving & travel', 'Celebrations & events', 'Business', 'Housing', 'Settling in the UK'];
const CATS = apppub.CATEGORIES.filter(c => c !== 'News' && c !== apppub.DEADLINES);
const MAXT = 600;
const str = (s, n) => core.cleanText(s, n);
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const newId = p => p + crypto.randomBytes(5).toString('hex');

async function settings() {
  // once (31 Dec 2026): 2 blogs a day, posted by themselves to the website and the app
  let s = (await getJson(SK).catch(() => null)) || {};
  if (s.v !== 'auto2-2612') { s = Object.assign({}, DEF, s, { perDay: 2, auto: true, v: 'auto2-2612' }); await setJson(SK, s).catch(() => {}); }
  return Object.assign({}, DEF, s);
}
// 🖼️ a cover in the thumbnail style (person / objects take turns); a failed picture never stops the article
async function autoCover(draft) {
  try {
    const r = await require('./eventmedia').thumbCover(String(draft.title || '').replace(/^[^\p{L}\p{N}]+/u, ''), core.cleanText(String(draft.summary || '').replace(/\s+/g, ' '), 300));
    if (r && r.url && /^data:image\//.test(r.url) && r.url.length < 3.4 * 1024 * 1024) return await require('./eventsub').saveImage(r.url);
    if (r && r.url && /^https:\/\//.test(r.url)) { const d = await require('./eventmedia').fetchImage(r.url); if (d && d.length < 3.4 * 1024 * 1024) return await require('./eventsub').saveImage(d); }
  } catch (e) { console.error('[seoblog] cover picture failed', e && e.message); }
  return '';
}
async function saveSettings(raw) {
  const s = { on: !!raw.on, perDay: Math.min(3, Math.max(1, parseInt(raw.perDay, 10) || 2)), hour: Math.min(20, Math.max(5, parseInt(raw.hour, 10) || 7)), auto: !!raw.auto, v: 'auto2-2612' };
  await setJson(SK, s); return s;
}
async function topics() { return ((await getJson(TK).catch(() => null)) || { items: [] }).items; }
async function editTopics(fn) { let out; await cas(TK, cur => { cur = cur || { items: [] }; out = fn(cur.items); keepPins(cur.items); return cur; }); return out; }
// 📌 pinned topics always lead the queue (in the order you arrange them with ↑ ↓ or dragging); everything else keeps its order behind them
function keepPins(items) {
  const pos = items.map((t, k) => (t.status === 'queued' ? k : -1)).filter(k => k >= 0);
  const q = pos.map(k => items[k]), pins = q.filter(t => t.pin);
  const sorted = pins.concat(q.filter(t => !t.pin));
  pos.forEach((k, n) => { items[k] = sorted[n]; });
  items.forEach(t => { if (t.pin && t.status !== 'queued') { delete t.pin; delete t.pinAt; } });   // written / skipped / back to ideas → no longer pinned
}

// directory categories the articles can point readers to (slug → name)
async function dirCats() {
  try { const D = await require('./handlers/dirsite')._t.data(); return [...D.cats.values()].map(c => ({ slug: c.slug, name: c.name, n: c.list.length })).sort((a, b) => b.n - a.n); }
  catch (_) { return []; }
}

// ✨ AI suggests evergreen topics (real search phrases), avoiding ones we already have or have written
async function suggest(n, who) {
  n = Math.min(40, Math.max(5, parseInt(n, 10) || 30));
  const have = await topics(), posts = (await apppub.list()).filter(p => p.kind === 'article');
  const cats = await dirCats();
  const avoid = [...have.map(t => t.phrase), ...posts.map(p => p.title)].slice(-250).join('\n');
  const settingsAi = await core.getSettings();
  const msgs = [
    { role: 'system', content: `You plan an SEO blog for Auntie Tobi — a warm, trusted UK guide and business directory for Nigerians living in the UK (website: www.auntietobi.co.uk).
Suggest EVERGREEN article topics: questions Nigerians in the UK (and Nigerians about to move) type into Google all year round. Mix very practical "how to" searches with Nigerian life in the UK (food, culture, celebrations, family, money to Nigeria, finding Nigerian businesses and services near you).
Rules:
- Each topic has ONE real search phrase, the way people actually type it (lower case, 3–9 words, UK spelling), e.g. "how to send money to nigeria from uk", "where to buy nigerian food in manchester", "how to plan a nigerian wedding in the uk".
- Evergreen only: no news, no dates, no "2027".
- No topics that need personal legal or immigration advice (visa applications, asylum, appeals). General "settling in" guidance is fine.
- Prefer topics where a Nigerian business in our directory could help the reader (caterers, makeup artists, event planners, food shops, photographers, tailors, hair, cakes…).
- Don't repeat or closely overlap anything in the AVOID list.
Return ONLY JSON: {"topics":[{"phrase": string, "title": string (a clear article title, max 80 chars, no emoji), "theme": one of ${JSON.stringify(THEMES)}, "category": one of ${JSON.stringify(CATS)}, "dirCat": one slug from ${JSON.stringify(cats.slice(0, 60).map(c => c.slug))} that fits, or ""}]}` },
    { role: 'user', content: `Suggest ${n} new topics.\n\nAVOID:\n${avoid || '(nothing yet)'}` },
  ];
  const out = await require('./generate').callModel(msgs, 5000, settingsAi, { json: true, raw: true });
  require('./generate').addGlobal(core.monthKey(), { tool: 'seo', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settingsAi).catch(() => {});
  let j; try { j = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (_) { throw new HttpError(502, 'ai_error', 'The AI reply came back garbled — please try again.'); }
  const okCat = new Set(cats.map(c => c.slug));
  let added = 0;
  await editTopics(items => {
    const seen = new Set(items.map(t => norm(t.phrase)));
    for (const x of (Array.isArray(j.topics) ? j.topics : [])) {
      const phrase = str(x && x.phrase, 120).toLowerCase(); if (!phrase || seen.has(norm(phrase)) || items.length >= MAXT) continue;
      seen.add(norm(phrase)); added++;
      items.push({ id: newId('t'), phrase, title: str(x.title, 100), theme: THEMES.includes(x.theme) ? x.theme : 'Settling in the UK', cat: catFor(`${x.title || ''} ${phrase}`) || (CATS.includes(x.category) ? x.category : 'Lifestyle'), dir: okCat.has(x.dirCat) ? x.dirCat : '', status: 'idea', at: core.nowIso(), by: who || '' });
    }
  });
  return { added };
}

async function addTopic(raw, who) {
  const phrase = str(raw.phrase, 120).toLowerCase(); if (phrase.length < 6) throw new HttpError(400, 'short', 'Type the search phrase — e.g. “how to find a nigerian caterer in london”.');
  return editTopics(items => {
    if (items.some(t => norm(t.phrase) === norm(phrase))) throw new HttpError(400, 'dup', 'That topic is already in the list.');
    const t = { id: newId('t'), phrase, title: str(raw.title, 100), theme: THEMES.includes(raw.theme) ? raw.theme : 'Settling in the UK', cat: CATS.includes(raw.cat) ? raw.cat : 'Lifestyle', dir: /^[a-z0-9-]{1,80}$/.test(String(raw.dir || '')) ? raw.dir : '', status: 'queued', at: core.nowIso(), by: who || '' };
    items.push(t); return t;
  });
}

// 📋 many topics at once (one per line) — skips duplicates and lines that are too short
// 🔀 mix the queue: old and new topics take turns (old, new, old, new …). `newIds` = these are the new ones;
// without it, the newer half of the queue (by date added) counts as new.
function mixQueued(items, newIds) {
  const pos = items.map((t, k) => (t.status === 'queued' && !t.pin ? k : -1)).filter(k => k >= 0);   // 📌 pinned topics stay where they are
  const q = pos.map(k => items[k]); if (q.length < 3) return false;
  let fresh, old;
  if (newIds && newIds.size) { fresh = q.filter(t => newIds.has(t.id)); old = q.filter(t => !newIds.has(t.id)); }
  else { const byAge = q.slice().sort((a, b) => String(a.at || '').localeCompare(String(b.at || ''))), half = Math.ceil(byAge.length / 2); old = byAge.slice(0, half); fresh = byAge.slice(half); }
  if (!old.length || !fresh.length) return false;
  const mixed = []; for (let k = 0; k < Math.max(old.length, fresh.length); k++) { if (old[k]) mixed.push(old[k]); if (fresh[k]) mixed.push(fresh[k]); }
  pos.forEach((k, n) => { items[k] = mixed[n]; });
  return true;
}
// 📍 add the "Moving to <town> as a Nigerian" series: one topic per town not written or queued yet, taking turns with the queue
async function addSeries(name, who) {
  if (name !== 'moving') throw new HttpError(400, 'invalid', 'Unknown series.');
  const mv = require('./movingto'), posts = await apppub.list().catch(() => []);
  const done = new Set(posts.filter(x => x.kind === 'article' && x.status !== 'deleted').map(mv.placeOfPost).filter(Boolean));   // written already (live or waiting)
  const out = { added: 0, already: 0 }, ids = new Set();
  await editTopics(items => {
    for (const p of mv.PLACES) {
      if (done.has(p.slug) || items.some(t => t.series === 'moving' && t.place === p.slug && t.status !== 'skipped')) { out.already++; continue; }
      const t = { id: newId('t'), phrase: mv.phraseFor(p), title: mv.titleFor(p), theme: 'Settling in the UK', cat: 'Housing', dir: '', series: 'moving', place: p.slug, status: 'queued', at: core.nowIso(), by: who || '' };
      items.push(t); ids.add(t.id); out.added++;
    }
    if (ids.size) mixQueued(items, ids);
    return true;
  });
  return out;
}
function seriesState(items, posts) {
  const mv = require('./movingto'), q = items.filter(t => t.series === 'moving');
  const art = (posts || []).filter(x => x.kind === 'article'), place = x => mv.placeOfPost(x);
  const live = new Set(art.filter(x => x.status === 'live').map(place).filter(Boolean)), wait = new Set(art.filter(x => x.status === 'hidden').map(place).filter(Boolean));
  const queued = new Set(q.filter(t => t.status === 'queued' || t.status === 'writing').map(t => t.place));
  const left = mv.PLACES.filter(p => !live.has(p.slug) && !wait.has(p.slug) && !queued.has(p.slug)).length;
  return { total: mv.PLACES.length, queued: queued.size, review: wait.size, published: live.size, failed: q.filter(t => t.status === 'failed').length, left };
}
async function mixQueue() { let ok = false; await editTopics(items => { ok = mixQueued(items); return true; }); return ok; }
async function addTopics(lines, raw, who) {
  const out = { added: 0, dup: 0, short: 0 }, ids = new Set();
  for (const line of (Array.isArray(lines) ? lines : []).slice(0, 100)) {
    const phrase = String(line || '').replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim(); if (!phrase) continue;
    try { const t = await addTopic(Object.assign({}, raw || {}, { phrase }), who); out.added++; if (t && t.id) ids.add(t.id); }
    catch (e) { if (e && e.code === 'dup') out.dup++; else out.short++; }
  }
  if (ids.size) await editTopics(items => { mixQueued(items, ids); return true; });   // 🔀 new topics take turns with the ones already waiting
  return out;
}
// queue / skip / back to ideas / move / remove / edit
async function topicOp(id, op, raw) {
  if (id === '*' && op === 'queue') return editTopics(items => { items.filter(t => t.status === 'idea').forEach(t => { t.status = 'queued'; }); return true; });   // ✓ queue every idea
  return editTopics(items => {
    const i = items.findIndex(t => t.id === id); if (i < 0) throw new HttpError(404, 'not_found', 'That topic has gone.');
    const t = items[i];
    if (op === 'queue') { t.status = 'queued'; t.error = ''; items.splice(i, 1); const last = items.map(x => x.status).lastIndexOf('queued'); items.splice(last + 1, 0, t); }
    else if (op === 'pin') {   // 📌 straight to the very top
      if (t.status !== 'queued') throw new HttpError(400, 'not_queued', 'Only topics in the queue can be pinned.');
      t.pin = true; t.pinAt = core.nowIso(); items.splice(i, 1);
      const first = items.findIndex(x => x.status === 'queued'); items.splice(first < 0 ? items.length : first, 0, t);
    }
    else if (op === 'unpin') { delete t.pin; delete t.pinAt; }
    else if (op === 'skip') t.status = 'skipped';
    else if (op === 'idea') t.status = 'idea';
    else if (op === 'del') items.splice(i, 1);
    else if (op === 'up' || op === 'down') {   // move among the queued ones
      const q = items.map((x, k) => (x.status === 'queued' ? k : -1)).filter(k => k >= 0), at = q.indexOf(i), j = q[at + (op === 'up' ? -1 : 1)];
      if (j != null) { items[i] = items[j]; items[j] = t; }
    } else if (op === 'moveTo') {   // ✋ dragged in the queue: put it just before another queued topic (or at the end of the queue)
      if (t.status !== 'queued') return true;
      items.splice(i, 1);
      const b = raw && raw.before ? items.findIndex(x => x.id === raw.before && x.status === 'queued') : -1;
      if (b >= 0) items.splice(b, 0, t);
      else { const last = items.map(x => x.status).lastIndexOf('queued'); items.splice(last + 1, 0, t); }
    }
    if ((op === 'up' || op === 'down' || op === 'moveTo') && t.pin) {   // 📌 moved down past the pinned ones → it's an ordinary queued topic again
      const q = items.filter(x => x.status === 'queued'), at = q.indexOf(t);
      if (q.slice(0, at).some(x => !x.pin)) { delete t.pin; delete t.pinAt; }
    }
    if (op === 'edit') {
      if (raw.phrase) t.phrase = str(raw.phrase, 120).toLowerCase();
      if (raw.title != null) t.title = str(raw.title, 100);
      if (CATS.includes(raw.cat)) t.cat = raw.cat;
      if (raw.dir != null) t.dir = /^[a-z0-9-]{1,80}$/.test(String(raw.dir)) ? raw.dir : '';
      if (raw.due != null) { if (/^\d{4}-\d{2}-\d{2}$/.test(String(raw.due))) t.due = String(raw.due); else delete t.due; }   // 📅 date to go out (empty = no date)
    }
    return true;
  });
}

// ── ✍️ writing one article (in the background function — it takes a minute or two) ──
async function start(topicId, by) {
  const id = newId('j'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, topicId, status: 'waiting', by: by || 'daily', at: core.nowIso() });
  await editTopics(items => { const x = items.find(y => y.id === topicId); if (x) { x.status = 'writing'; x.error = ''; x.job = id; } });
  // hand it to the background function (answers straight away with 202)
  try { await fetch(`${core.siteBase()}/.netlify/functions/seoblog-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[seoblog] could not start the background writer', e && e.message); }
  return { job: id };
}
// 📅 a topic with a date ("due") is written on that UK day (or straight away if the day has passed) ahead of everything else,
// and never before its day. Undated topics keep their order (📌 pins first).
async function nextQueued(today) {
  const d = today || ukToday(), q = (await topics()).filter(t => t.status === 'queued');
  return q.filter(t => t.due && t.due <= d).sort((a, b) => a.due.localeCompare(b.due))[0] || q.find(t => !t.due) || null;
}
function ukToday() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return core.dayKey(); } }
async function dueToday() { const d = ukToday(); return (await topics()).some(t => t.status === 'queued' && t.due && t.due <= d); }

// 🏪 a "meet the business" article for a Business Club member (from ⭐ Spotlight) — only facts from their listing
async function bizInfo(slug) {
  const D = await require('./handlers/dirsite')._t.data();
  return D.items.find(x => x.slug === slug) || null;
}
async function writeBiz(slug, who) {
  const b = await bizInfo(String(slug || '')); if (!b) throw new HttpError(404, 'not_found', 'That business isn’t showing on the directory.');
  const cat = (b._cat && b._cat.name) || b.cat || 'business', town = String(b.loc || '').split(',')[0].trim();
  const t = await editTopics(items => {
    const x = { id: newId('t'), phrase: `nigerian ${cat.toLowerCase()} in ${(town || 'the uk').toLowerCase()}`, title: b.name, theme: 'Business', cat: 'Lifestyle', dir: (b._cat && b._cat.slug) || '', biz: b.slug, status: 'writing', at: core.nowIso(), by: who || '' };
    items.push(x); return x;
  });
  return Object.assign(await start(t.id, who), { topic: b.name });
}
async function writeBizArticle(topic) {
  const b = await bizInfo(topic.biz); if (!b) throw new Error('That business isn’t showing on the directory any more.');
  const cat = (b._cat && b._cat.name) || b.cat || 'business', town = String(b.loc || '').split(',')[0].trim() || 'the UK';
  const facts = { name: b.name, category: cat, location: b.loc || '', about: String(b.long || b.desc || '').slice(0, 2500), services: b.lines || b.text || '',
    contact: [b.wa && 'WhatsApp', b.ig && 'Instagram @' + b.ig, b.website && 'website', b.phone && 'phone'].filter(Boolean).join(', '), checkedByAuntieTobi: !!b.verified, businessClubMember: !!b.featured };
  const op = await require('./openers').rule('article');   // ✍️ a different opening style every time
  const settingsAi = await core.getSettings(), gen = require('./generate');
  const msgs = [
    { role: 'system', content: `You are a professional SEO content writer and business journalist for Auntie Tobi (auntietobi.co.uk), a UK information and business-discovery platform for Nigerians living in the UK.
Write a high-quality, SEO-optimised BUSINESS SPOTLIGHT article about ONE Auntie Tobi Business Club member. It should read like a polished lifestyle-magazine feature — not a directory listing, not an advert.
Main search phrase: "${topic.phrase}".
GOALS: help the business appear in relevant Google searches; help readers understand exactly what it offers; build trust with real, checkable information; help customers decide if it suits them; encourage them to contact the business through its Auntie Tobi page; connect it naturally to Auntie Tobi's wider directory of Nigerian businesses.
STRICT RULES:
- Use ONLY the BUSINESS FACTS given. NEVER invent facts, reviews, testimonials, qualifications, years of experience, prices, locations, delivery areas, awards or a founder story. If something is missing, leave it out — never guess. ("checkedByAuntieTobi": true means the listing is ✓ Verified; never say Auntie Tobi has personally tried, tested or endorsed the business.)
- STATE THE FACTS PLAINLY AND CONFIDENTLY, as simple statements about the business. Never mention where a fact came from and never hedge: no "associated with", "linked to", "its Instagram profile describes/states", "according to its listing/website", "it appears", "reportedly", "claims to". Say where it is simply ("in Kent", "based in Kent").
  e.g. NOT "Gemma Luxe Beauty is a professional makeup artist associated with Kent. Its Instagram profile describes the artist as a makeup artist and bridal artist, and states that the business has been established since 2015."
       BUT "Gemma Luxe Beauty is a professional makeup artist in Kent. They are a makeup and bridal artist, and the business has been established since 2015."
- No "the best", "number one" or other unsupported superlatives. No empty praise. No "my dear". Few emojis (only the heading emojis below).
- Natural British English. Friendly, confident, polished, warm and community-focused; informative rather than sales-heavy.
- EASY TO READ on a phone: short sentences (most under 15 words), everyday words, paragraphs of 1–2 sentences, "• " bullet lists where they help.
- Length: 700–1,000 words when the facts allow; shorter (never padded) when there is little information.
- Original wording; the opening must not start with "Are you looking for". ${op.text}
BODY FORMAT (plain text, exactly like this):
- First line: the headline in CAPITALS with one emoji (business name + main service + town where known).
- Introduction: 2–4 short paragraphs that open with a relatable customer need, then introduce the business and what readers will discover. Use the search phrase naturally.
- Then numbered sections, each heading on its own line with ONE emoji, the number, a full stop and a Title Case heading:
  "🏪 1. Meet ${b.name}" (what they do, who they serve, where, what customers can expect)
  "📋 2. Products and Services" (main services/products, with short "Label: explanation" lines or bullets; benefits and practical details, no promises)
  "✨ 3. What Makes ${b.name} Worth Exploring?" (only documented qualities — speciality, range, convenience, approach)
  "🎯 4. Who Might Find ${b.name} Useful?" (realistic customer situations, helpful not promotional)
  "📍 5. Location, Availability and Booking" (where they operate, online/in person, how to enquire — only confirmed details; otherwise say to contact them through their Auntie Tobi page)
  "❓ 6. Frequently Asked Questions" — 3–5 natural Google-style questions, each on its own line ending with "?", answered on the next line ONLY from the facts (or "Contact ${b.name} through their Auntie Tobi page to ask about …" when the facts don't say)
  "🔎 7. Discover ${b.name} on Auntie Tobi" (a natural call to action: view their profile, explore what they offer, get in touch, and discover more Nigerian-owned businesses on Auntie Tobi)
- Then a line "---", then a line "💚 Auntie Tobi Recommends", then 1–2 short warm sentences in this spirit: "Interested in what ${b.name} offers? Explore their profile on Auntie Tobi to learn more and get in touch about prices, availability or bookings."
Return ONLY JSON:
{"title": string (SEO headline, starts with one emoji, max 90 characters, includes the business name, main category and town where known),
 "summary": string (1–2 short sentences),
 "body": string,
 "metaTitle": string (45–58 characters, no emoji, no "Auntie Tobi"),
 "metaDesc": string (140–155 characters: business name, service, location where relevant, natural invitation),
 "keyword": string (primary SEO keyword), "keywords": [3–6 secondary keywords],
 "alt": string (descriptive alt text for the cover picture, max 125 characters),
 "links": [3–5 internal-link ideas, each "anchor text → what Auntie Tobi page it should go to"],
 "caption": string (short Instagram caption with 5–10 relevant hashtags, no invented facts),
 "missing": [short list of useful details NOT in the facts that the editor could ask the owner for — e.g. prices, delivery area, opening times]}` },
    { role: 'user', content: 'BUSINESS FACTS:\n' + JSON.stringify(facts, null, 1) },
  ];
  const out = await gen.callModel(msgs, 3500, settingsAi, { json: true, raw: true });
  gen.addGlobal(core.monthKey(), { tool: 'seo', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settingsAi).catch(() => {});
  let j; try { j = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (_) { throw new Error('The AI reply came back garbled — please try again.'); }
  if (!j.title || !j.body) throw new Error('The AI couldn’t write that just now — please try again.');
  j.body = await require('./openers').fixOpening(String(j.body), 'article');
  const arr = (v, n, m) => (Array.isArray(v) ? v : []).map(x => str(x, m)).filter(Boolean).slice(0, n);
  const extras = { keyword: str(j.keyword, 120), keywords: arr(j.keywords, 8, 120), alt: str(j.alt, 160), links: arr(j.links, 6, 200), caption: String(j.caption || '').replace(/\r/g, '').trim().slice(0, 2200), missing: arr(j.missing, 10, 160), at: core.nowIso() };
  const draft = { extras, title: str(j.title, 160), summary: str(j.summary, 400), body: String(j.body).slice(0, 20000), category: 'Lifestyle', link: `${core.siteBase()}/biz/${encodeURIComponent(b.slug)}`,
    seo: { phrase: topic.phrase, metaTitle: str(j.metaTitle, 70).replace(/^[^\p{L}\p{N}]+/u, ''), metaDesc: str(j.metaDesc, 170), faq: require('./appai').faqOf(j.body), biz: b.slug } };
  let imgId = '';
  try {   // 🖼️ their own photo as the cover (our saved copy)
    const rec = await getJson('bizimg/' + b.slug).catch(() => null);
    if (rec && /^data:image\//.test(rec.dataUrl || '') && rec.dataUrl.length < 3.4 * 1024 * 1024) imgId = await require('./eventsub').saveImage(rec.dataUrl);
  } catch (e) { console.log('[seoblog] no business photo:', e && e.message); }
  return { draft, imgId };
}

// 🏷️ the category comes from what the article is about (31 Dec 2026 — too many had landed in Money). First match wins;
// Money is only for real money topics (banking, bills, benefits, tax, sending money home…).
const CAT_RULES = [
  ['Immigration', /\b(visa|ilr|indefinite leave|brp|e-?visa|home office|citizenship|naturali[sz]|passport|settlement|asylum|skilled worker|dependants?|biometric|right to (work|rent)|nhs surcharge|immigration)\b/i],
  ['Education', /\b(school|schools|university|universities|uni|student|nursery|ofsted|gcse|a-levels?|tuition|ucas|college|grammar school|11\+|homework|teacher)\b/i],
  ['Health', /\b(nhs|gp|doctor|hospital|dentist|pharmacy|prescription|health|mental|pregnan\w*|maternity|midwife|vaccin\w*|111|a&e|wellbeing|sickle cell|fibroid)\b/i],
  ['Housing', /\b(rent(ing|al)?|landlord|tenan\w*|mortgage|council tax|house|housing|flat|deposit|letting|moving to|first home|home ?buy\w*)\b/i],
  ['Jobs', /\b(jobs?|cv|interview|career|payslip|employ(er|ment|ee)|work experience|minimum wage|national insurance number|apprentice\w*|graduate scheme|recruit\w*)\b/i],
  ['Business', /\b(business(es)?|self[- ]employ\w*|sole trader|limited company|side hustle|entrepreneur|start(ing)? up|startup|marketing|customers|small business|brand|instagram|invoice|vat)\b/i],
  ['Travel', /\b(travel|flights?|airport|holiday|driving|licence|dvla|mot\b|car|cars|train|railcard|bus pass|eurostar|uber)\b/i],
  ['Food', /\b(food|recipe|jollof|restaurant|grocer\w*|cook\w*|egusi|suya|plantain|caterer|catering|eat)\b/i],
  ['Family', /\b(family|child|children|kids?|baby|babies|parent\w*|wedding|marriage|naming ceremony|birthday|teen\w*)\b/i],
  ['Money', /\b(bank\w*|money|send money|remit\w*|bills?|energy|gas|electric\w*|benefits?|universal credit|tax|taxes|budget\w*|sav(e|ing|ings)|loan|credit|debt|pension|isa|naira|pounds?|cost of living|meter)\b/i],
];
function catFor(text) { const t = String(text || ''); const r = CAT_RULES.find(x => x[1].test(t)); return r ? r[0] : ''; }

// 🏪 business-y topics always point readers to the Auntie Tobi directory (find a business / list yours free)
const BIZ_RE = /\b(business(es)?|side hustle|self[- ]employ|sole trader|limited company|ltd\b|start(ing)? up|startup|entrepreneur|customers?|sell(ing)?|shop|market(ing)?|brand|freelanc|catering|caterer|hair|makeup|tailor|photograph|bakery|cakes?|small business|invoice|vat\b|hmrc)/i;
function isBizTopic(t) { return (t.cat === 'Business' || t.cat === 'Jobs' || !!t.dir || BIZ_RE.test(String(t.title || '') + ' ' + String(t.phrase || ''))) && !t.biz && t.series !== 'moving'; }
async function writeTopic(topic) {
  if (topic.biz) return writeBizArticle(topic);
  if (topic.series === 'moving') return require('./movingto').write(topic);   // 📍 Moving to… series
  const cats = await dirCats(), dc = cats.find(c => c.slug === topic.dir);
  const notes = `SEO BRIEF for an evergreen Auntie Tobi guide.
Topic: ${topic.title || topic.phrase}${topic.exact && topic.title ? `\nUse this exact headline: "${topic.title}"` : ''}
Main search phrase: "${topic.phrase}"
Readers: Nigerians living in the UK (and Nigerians planning to move), searching Google for help.
Cover what they really need: the direct answer, step-by-step how-to, costs or what to expect (only figures confirmed by official sources), common mistakes, tips that are specific to Nigerians in the UK, and where to get help.
${dc ? `Where it fits naturally, mention that readers can find trusted Nigerian ${dc.name.toLowerCase()} across the UK in the Auntie Tobi directory: ${core.siteBase()}/directory/${dc.slug}` : ''}
${isBizTopic(topic) ? `Don’t write a section about listing a business, the Auntie Tobi directory or the Business Club — the article page already shows a box for that.` : ''}`;
  const draft = await require('./appai').write(notes, 'article', topic.cat, { seo: Object.assign({ phrase: topic.phrase }, topic.dir ? { dir: topic.dir } : {}) });
  if (topic.exact && topic.title && draft) draft.title = topic.title;   // her own headline, word for word
  return { draft, imgId: '' };   // no picture — Seun uploads her own in HQ
}

async function jobRun(id, t) {
  if (!/^j[a-f0-9]{10}$/.test(String(id || '')) || !/^[a-f0-9]{32}$/.test(String(t || ''))) return;
  const j = await getJson(JK(id)).catch(() => null);
  if (!j || j.t !== t || j.status !== 'waiting') return;
  j.status = 'working'; j.started = core.nowIso(); await setJson(JK(id), j);
  if (j.disc) {   // 📣→📝 a discovery post turned into (or added to) a blog article
    try { const r = await require('./discblog').run(j.disc, j.by); j.status = 'done'; j.postId = r.postId; j.updated = r.updated; j.live = r.live; }
    catch (e) { j.status = 'error'; j.error = (e && e.message) || 'Something went wrong.'; }
    j.done = core.nowIso(); await setJson(JK(id), j); return;
  }
  if (j.revoice) {   // 📖 rewrite unpublished business blogs (keeps the picture, link and Google phrase)
    let done = 0; const errs = [];
    for (const pid of j.revoice) {
      try {
        const p = (await apppub.list()).find(x => x.id === pid && x.seo && x.seo.biz);
        if (!p || p.status === 'live') continue;
        const { draft } = await writeBizArticle({ phrase: p.seo.phrase || p.title, biz: p.seo.biz });
        await apppub.save({ id: p.id, kind: 'article', title: draft.title, summary: draft.summary, body: draft.body, reviewed: false, seo: Object.assign({}, p.seo, { metaTitle: draft.seo.metaTitle, metaDesc: draft.seo.metaDesc, faq: draft.seo.faq }) }, 'seo-blog');
        if (draft.extras) await setJson(BX(p.id), draft.extras).catch(() => {});
        done++;
      } catch (e) { errs.push(pid + ': ' + ((e && e.message) || e)); }
    }
    j.status = 'done'; j.rewritten = done; j.errors = errs; j.done = core.nowIso(); await setJson(JK(id), j);
    console.log('[seoblog] business blog rewrite', done, errs.length ? errs : '');
    return;
  }
  if (j.moverw) {   // 📍 Moving-to guides rewritten in the 12-section layout, one per run (each needs fresh research), same web address
    const [pid, ...rest] = j.moverw, F = j.mvflag || 'hq/seo/moving-v2', LAY = j.mvlayout || 'v2', mv = require('./movingto');
    let ok = false, err = '';
    try {
      const p = (await apppub.list()).find(x => x.id === pid);
      const place = p ? mv.placeOfPost(p) : '';
      if (p && place) {
        const { draft } = await mv.write({ place, series: 'moving' });
        await apppub.save({ id: p.id, kind: 'article', summary: draft.summary, body: draft.body,
          seo: Object.assign({}, p.seo, { series: 'moving', place, metaTitle: draft.seo.metaTitle, metaDesc: draft.seo.metaDesc, faq: (draft.seo && draft.seo.faq) || p.seo && p.seo.faq, checkedAt: core.dayKey(), layout: LAY }) }, 'seo-blog');
        if (draft.extras) await setJson(BX(p.id), draft.extras).catch(() => {});
        ok = true;
      }
    } catch (e) { err = (e && e.message) || String(e); }
    await cas(F, cur => { cur = cur || { ids: [] }; cur.done = (cur.done || []).concat(ok ? [pid] : []); cur.errors = (cur.errors || []).concat(err ? [pid + ': ' + err] : []); cur.left = rest.length; cur.at2 = core.nowIso(); return cur; }).catch(() => {});
    j.status = 'done'; j.done = core.nowIso(); await setJson(JK(id), j);
    console.log('[seoblog] moving-to rewrite', pid, ok ? 'done' : 'skipped', err, rest.length, 'left');
    if (rest.length) await startMovingJob(rest, F, LAY);
    return;
  }
  if (j.cover) {   // 🎨 just a new cover for an existing article
    try { await newCover(j.cover, j.by || 'seo-blog'); j.status = 'done'; j.postId = j.cover; }
    catch (e) { j.status = 'error'; j.error = (e && e.message) || 'Something went wrong.'; }
    j.done = core.nowIso(); await setJson(JK(id), j); return;
  }
  const topic = (await topics()).find(x => x.id === j.topicId);
  const s = await settings();
  try {
    if (!topic) throw new Error('That topic has gone.');
    const { draft, imgId: img0 } = await writeTopic(topic);
    const live = !!s.auto, imgId = img0 || await autoCover(draft);   // 🖼️ every blog gets its own cover picture

    const category = topic.series === 'moving' ? 'Housing' : topic.biz ? 'Business' : (catFor(`${topic.title || ''} ${topic.phrase || ''}`) || draft.category);
    const post = await apppub.save({ kind: 'article', title: draft.title, summary: draft.summary, body: draft.body, category, link: draft.link, imgId,
      status: live ? 'live' : 'hidden', app: true, seo: Object.assign({}, draft.seo, { dirCat: topic.dir || '', state: live ? 'live' : 'review', topicId: topic.id, checkedAt: core.dayKey() }) }, 'seo-blog');
    if (draft.extras) await setJson(BX(post.id), draft.extras).catch(() => {});   // 📋 keywords, alt text, link ideas, Instagram caption, missing details
    await editTopics(items => { const x = items.find(y => y.id === topic.id); if (x) { x.status = live ? 'published' : 'review'; x.postId = post.id; x.error = ''; } });
    j.status = 'done'; j.postId = post.id;
    const link = live ? `${core.siteBase()}/articles/${encodeURIComponent(post.slug)}` : `${core.siteBase()}/hq.html#seo`;
    // (no email — it shows in HQ: 📝 SEO Blog, the Today note and 🎯 2027 goals → ✅ To review)
  } catch (e) {
    j.status = 'error'; j.error = (e && e.message) || 'Something went wrong.';
    await editTopics(items => { const x = items.find(y => y.id === j.topicId); if (x) { x.status = 'failed'; x.error = j.error; } }).catch(() => {});
  }
  j.ended = core.nowIso(); await setJson(JK(id), j);
  await cas(DK(core.dayKey()), cur => (cur ? Object.assign(cur, { running: false }) : undefined)).catch(() => {});
}
// 📰 once: every unpublished business blog (not edited / approved by its owner) → rewritten with the Business Spotlight brief.
// (Replaces the short-lived owner's-voice rewrite: its flag is set too, so that never runs.)
async function revoiceOnce() {
  const FLAG = 'hq/seo/revoice-plain-v4';
  if (await getJson(FLAG).catch(() => null)) return null;
  for (const OLD of ['hq/seo/revoice-owner-v1', 'hq/seo/revoice-easy-v2', 'hq/seo/revoice-spotlight-v3']) if (!(await getJson(OLD).catch(() => null))) await setJson(OLD, { at: core.nowIso(), skipped: true, ids: [] });   // the older one-offs never run now
  const posts = (await apppub.list()).filter(p => p.kind === 'article' && p.seo && p.seo.biz && p.status !== 'live' && !p.seo.bizEditedAt);   // never over an owner's own edits
  const ids = [];
  for (const p of posts) { const rv = await getJson(RV(p.id)).catch(() => null); if (!rv || !/^(edited|approved)$/.test(rv.state || '')) ids.push(p.id); }
  await setJson(FLAG, { at: core.nowIso(), ids });
  if (!ids.length) return { revoice: 0 };
  const id = newId('j'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, revoice: ids, status: 'waiting', by: 'spotlight', at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/seoblog-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[seoblog] could not start the easy-read rewrite', e && e.message); }
  return { revoice: ids.length, job: id };
}
// 📍 once (Dec 2026): every Moving-to guide already written is rewritten in the newest layout and replaces itself (same address).
// v3 (29 Dec 2026): no prices anywhere — the guides point to where to check the latest rents and living costs.
async function movingRewriteOnce() {
  const FLAG = 'hq/seo/moving-v3';
  if (await getJson(FLAG).catch(() => null)) return null;
  const v2 = await getJson('hq/seo/moving-v2').catch(() => null);   // let an earlier rewrite finish first
  if (v2 && v2.left > 0 && Date.now() - Date.parse(v2.at2 || v2.at || 0) < 40 * 60 * 1000) return null;
  const mv = require('./movingto');
  const ids = (await apppub.list()).filter(p => p.kind === 'article' && mv.placeOfPost(p) && !(p.seo && p.seo.layout === 'v3')).map(p => p.id);
  await setJson(FLAG, { at: core.nowIso(), ids, done: [], errors: [], left: ids.length });
  if (!ids.length) return { moving: 0 };
  await startMovingJob(ids, FLAG, 'v3');
  return { moving: ids.length };
}
async function startMovingJob(ids, flag, layout) {
  const id = newId('j'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, moverw: ids, mvflag: flag || 'hq/seo/moving-v2', mvlayout: layout || 'v2', status: 'waiting', by: 'moving-' + (layout || 'v2'), at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/seoblog-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[seoblog] could not start the moving-to rewrite', e && e.message); }
  return id;
}
// 🚫 Auntie Tobi has no jobs section: the "Auntie Tobi — job opportunities and career resources" line is taken out of every
// published Moving-to guide (no AI, nothing else changes). Runs each time until the no-prices rewrite has finished, then stops.
async function movingNoJobsOnce() {
  const FLAG = 'hq/seo/moving-nojobs';
  if (await getJson(FLAG).catch(() => null)) return null;
  const mv = require('./movingto'); let fixed = 0;
  for (const p of (await apppub.list()).filter(x => x.kind === 'article' && mv.placeOfPost(x))) {
    const body = mv.noJobLine(p.body);
    if (body !== String(p.body || '')) { await apppub.save({ id: p.id, kind: 'article', body }, 'seo-blog'); fixed++; }
  }
  const v3 = await getJson('hq/seo/moving-v3').catch(() => null);
  if (v3 && !(v3.left > 0)) await setJson(FLAG, { at: core.nowIso() });
  return fixed ? { nojobs: fixed } : null;
}
async function movingState() { return getJson('hq/seo/moving-v3').catch(() => null); }
// 🏪 One-off: business articles already posted get a short "find / list / feature" directory section in their text
const BIZ_POST = /\b(business(es)?|side hustle|self[- ]employ|sole trader|limited company|start(ing)? up|startup|entrepreneur|freelanc|small business)\b/i;
function bizSection() {
  const S = core.siteBase();
  return ['🏪 Get found by Nigerians across the UK:', '',
    `Looking for a Nigerian business near you? Search the free Auntie Tobi directory by town and category: ${S}/directory`, '',
    `Running a business, or about to start one? List it free on Auntie Tobi so Nigerians near you can find you: ${S}/add-business`, '',
    `Want more people to see it? Feature your business by joining the Auntie Tobi Business Club: ${S}/business-club`].join('\n');
}
function withBizSection(body) {
  body = String(body || '').replace(/\s+$/, '');
  const lines = body.split('\n');
  const at = lines.findIndex(l => /^\s*(\*\*)?\s*💚\s*Auntie Tobi (Says|Recommends)/iu.test(l));   // keep the closing box last
  if (at < 0) return body + '\n\n' + bizSection();
  return [...lines.slice(0, at), bizSection(), '', ...lines.slice(at)].join('\n');
}
function needsBizSection(p) {
  if (!p || p.kind !== 'article' || (p.seo && (p.seo.biz || p.seo.series))) return false;
  if (p.category === 'News' || p.category === 'Important Deadlines' || /^moving to\b/i.test(String(p.title || ''))) return false;
  if (!(p.category === 'Business' || p.category === 'Jobs' || BIZ_POST.test(String(p.title || '')))) return false;
  return !/\/add-business\b/.test(String(p.body || ''));
}
// The text section repeated the directory box on the page, so it comes back out (the box stays)
function withoutBizSection(body) {
  return String(body || '').replace(/\n*🏪 Get found by Nigerians across the UK:\n\nLooking for a Nigerian business near you\?[^\n]*\/directory\n\nRunning a business, or about to start one\?[^\n]*\/add-business\n\nWant more people to see it\?[^\n]*\/business-club/u, '\n\n').replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '');
}
async function bizLinksOnce() {
  if (!(await getJson('hq/seo/bizlinks-v1').catch(() => null))) await setJson('hq/seo/bizlinks-v1', { at: core.nowIso(), skipped: true, ids: [] });   // never add it
  const FLAG = 'hq/seo/bizlinks-off-v1';
  if (await getJson(FLAG).catch(() => null)) return null;
  const ids = [];
  for (const p of await apppub.list()) {
    if (p.kind !== 'article' || !/Get found by Nigerians across the UK:/.test(String(p.body || ''))) continue;
    const body = withoutBizSection(p.body); if (body === p.body) continue;
    try { await apppub.save({ id: p.id, body, reviewed: !!p.rv }, 'auntie-tobi'); ids.push(p.id); }
    catch (e) { console.error('[seoblog] business links off', p.id, e && e.message); }
  }
  await setJson(FLAG, { at: core.nowIso(), ids });
  return { bizLinksRemoved: ids.length };
}
async function jobCheck(id) {
  const j = await getJson(JK(String(id || ''))).catch(() => null); if (!j) throw new HttpError(404, 'not_found', 'That job has gone.');
  const age = (Date.now() - Date.parse(j.at)) / 1000;
  if (j.status === 'waiting' && age > 120) return { status: 'error', error: 'The writer didn’t start — please try again.' };
  if (j.status === 'working' && age > 16 * 60) return { status: 'error', error: 'That took too long — please try again.' };
  return { status: j.status, postId: j.postId || '', error: j.error || '', updated: !!j.updated, live: !!j.live };
}
// "Write the next one now" from HQ (counts towards today)
async function writeNow(who, topicId) {
  const t = topicId ? (await topics()).find(x => x.id === topicId && ['queued', 'failed', 'idea'].includes(x.status)) : await nextQueued();
  if (!t) throw new HttpError(400, 'empty', 'There are no topics in the queue — add some first.');
  await cas(DK(core.dayKey()), cur => Object.assign(cur || { n: 0 }, { n: ((cur && cur.n) || 0) + 1, running: true, runningAt: core.nowIso() }));
  return Object.assign(await start(t.id, who), { topic: t.phrase });
}

// ⏱️ from the 5-minute runner: start today's articles from the chosen hour (UK time)
async function tick() {
  const s = await settings(); if (!s.on) return null;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/London' }).format(new Date()));
  if (hour < s.hour) return null;
  const day = core.dayKey(), rec = (await getJson(DK(day)).catch(() => null)) || { n: 0 };
  const dated = await dueToday();
  if (rec.n >= s.perDay && !dated) return null;
  if (rec.running && Date.now() - Date.parse(rec.runningAt || 0) < 20 * 60 * 1000) return null;
  const t = await nextQueued(); if (!t) return null;
  let go = false;
  await cas(DK(day), cur => { cur = cur || { n: 0 }; if ((cur.n >= s.perDay && !(dated && t.due)) || (cur.running && Date.now() - Date.parse(cur.runningAt || 0) < 20 * 60 * 1000)) return undefined; go = true; return Object.assign(cur, { n: cur.n + 1, running: true, runningAt: core.nowIso() }); });
  if (!go) return null;
  return start(t.id, 'daily');
}

// 📅 once (1 Jan 2027): her January topics, each to go out on its date, with her exact headlines
const JAN27 = [
  ['2027-01-01', 'January UK Life Admin Reset: Check Your Passport, eVisa and ILR Dates Before They Catch You Out', 'check passport evisa ilr dates uk', 'Immigration', 'Settling in the UK'],
  ['2027-01-02', 'When Can You Apply for ILR? How Nigerians in the UK Should Count Their 5 Years', 'when can i apply for ilr uk 5 years', 'Immigration', 'Settling in the UK'],
  ['2027-01-03', 'Skilled Worker Visa Expiring in 2027? What to Check Before You Apply to Extend', 'skilled worker visa extension uk', 'Immigration', 'Work & jobs'],
  ['2027-01-10', 'How to Open a UK Bank Account as a Nigerian Newcomer Without Proof of Address', 'open uk bank account without proof of address', 'Money', 'Money'],
  ['2027-01-12', 'How to Cut Your UK Food Bill in January Without Giving Up Nigerian Meals', 'cut uk food bill nigerian meals', 'Food', 'Money'],
  ['2027-01-21', 'Where Can I Find Trusted Nigerian Businesses in London? A Guide by Area', 'nigerian businesses in london', 'Business', 'Business'],
  ['2027-01-24', 'Where to Buy Nigerian Groceries in Manchester: Shops, Markets and Essentials', 'nigerian groceries manchester', 'Food', 'Food & culture'],
  ['2027-01-28', 'Starting a Nigerian Food Business From Home in the UK: Rules, Costs and First Customers', 'start nigerian food business from home uk', 'Business', 'Business'],
];
async function jan27Once() {
  const F = 'hq/seo/jan27'; if (await getJson(F).catch(() => null)) return null;
  const out = { added: 0, dated: 0 };
  await editTopics(items => {
    JAN27.forEach(([due, title, phrase, cat, theme]) => {
      const had = items.find(t => norm(t.title) === norm(title) || norm(t.phrase) === norm(phrase));
      if (had) { if (['idea', 'queued', 'failed', 'skipped'].includes(had.status)) { Object.assign(had, { due, title, exact: true, status: 'queued', error: '' }); out.dated++; } return; }
      items.push({ id: newId('t'), phrase, title, theme, cat, dir: '', status: 'queued', due, exact: true, at: core.nowIso(), by: 'january-plan' }); out.added++;
    });
    return true;
  });
  await setJson(F, Object.assign({ at: core.nowIso() }, out));
  return out;
}

// ── HQ page ──
// 🏷️ once (31 Dec 2026): every SEO blog is re-sorted into the category that fits its topic (no AI, nothing else changes).
// Moving-to guides stay in Housing, business blogs go to Business, News and Deadlines are left alone.
async function recatOnce() {
  const F = 'hq/seo/recat-2612'; if (await getJson(F).catch(() => null)) return null;
  const changes = [];
  for (const p of (await apppub.list()).filter(x => x.kind === 'article' && x.seo && x.category !== 'News' && x.category !== apppub.DEADLINES)) {
    const mv = require('./movingto').placeOfPost(p);
    const to = p.seo.series === 'moving' || mv ? 'Housing' : p.seo.biz ? 'Business' : catFor(`${p.title || ''} ${p.seo.phrase || ''}`);
    if (to && to !== p.category && apppub.CATEGORIES.includes(to)) { const from = p.category || ''; await apppub.save({ id: p.id, kind: 'article', category: to }, 'seo-blog'); changes.push({ id: p.id, title: String(p.title || '').slice(0, 120), from, to }); }
  }
  await setJson(F, { at: core.nowIso(), changes });
  return { recat: changes.length };
}
async function overview() {
  const s = await settings(), items = await topics(), posts = await apppub.list();
  const seoPosts = posts.filter(p => p.kind === 'article' && p.seo);
  // waiting = any SEO article that isn't live (a new draft, or one that was published and then hidden again, e.g. to send it to the business first)
  const review = seoPosts.filter(p => p.status === 'hidden');
  const live = seoPosts.filter(p => p.status === 'live');
  const due = live.filter(p => Date.now() - Date.parse((p.seo.checkedAt || String(p.publishedAt).slice(0, 10)) + 'T12:00:00Z') > 182 * 864e5);
  const rec = (await getJson(DK(core.dayKey())).catch(() => null)) || { n: 0 };
  const bizAll = review.concat(live).filter(p => p.seo.biz);
  const revs = await reviews(bizAll.map(p => p.id));
  const contacts = {}; for (const p of bizAll) { const b = await bizInfo(p.seo.biz).catch(() => null); contacts[p.id] = { name: b ? b.name : p.seo.biz, email: !!(b && core.normalizeEmail(b.email)), wa: !!(b && b.wa) }; }
  const bizx = {}; for (const p of review.filter(x => x.seo && (x.seo.biz || x.seo.series))) { const x = await getJson(BX(p.id)).catch(() => null); if (x) bizx[p.id] = x; }
  const recat = await getJson('hq/seo/recat-2612').catch(() => null);
  return { recat: recat && !recat.seen ? recat : null, series: { moving: seriesState(items, posts) }, bizx, sched: await require('./postsched').map('seo').catch(() => ({ by: {}, failed: [] })), revs, contacts, settings: s, topics: items, review, live: live.map(p => ({ id: p.id, title: p.title, slug: p.slug, publishedAt: p.publishedAt, checkedAt: p.seo.checkedAt, phrase: p.seo.phrase, app: p.app !== false, biz: p.seo.biz || '', edited: p.seo.bizEditedAt || '', rv: p.rv || '', imgId: p.imgId || '' })),
    due: due.map(p => p.id), today: { n: rec.n || 0, running: !!rec.running }, themes: THEMES, cats: CATS, allCats: apppub.CATEGORIES, dirCats: await dirCats() };
}
async function publish(id, edits, who) {
  const p = (await apppub.list()).find(x => x.id === id && x.seo); if (!p) throw new HttpError(404, 'not_found', 'That draft has gone.');
  const e = edits || {};
  const post = await apppub.save(Object.assign({ id, kind: 'article', status: 'live', publishNow: p.status !== 'live', app: e.app !== false }, pickEdits(e), { seo: Object.assign({}, p.seo, seoEdits(e), { state: 'live' }) }), who);
  await editTopics(items => { const x = items.find(y => y.id === p.seo.topicId); if (x) x.status = 'published'; });
  return post;
}
async function saveDraft(id, edits, who) {
  const p = (await apppub.list()).find(x => x.id === id && x.seo); if (!p) throw new HttpError(404, 'not_found', 'That draft has gone.');
  return apppub.save(Object.assign({ id, kind: 'article' }, pickEdits(edits || {}), { seo: Object.assign({}, p.seo, seoEdits(edits || {})) }), who);
}
function pickEdits(e) { const o = {}; ['title', 'summary', 'body'].forEach(k => { if (typeof e[k] === 'string' && e[k].trim()) o[k] = e[k]; }); if (typeof e.category === 'string' && apppub.CATEGORIES.includes(e.category)) o.category = e.category; return o; }
function seoEdits(e) { const o = {}; if (typeof e.metaTitle === 'string') o.metaTitle = e.metaTitle; if (typeof e.metaDesc === 'string') o.metaDesc = e.metaDesc; if (typeof e.body === 'string' && e.body.trim()) o.faq = require('./appai').faqOf(e.body); return o; }
async function discard(id) {
  const p = (await apppub.list()).find(x => x.id === id && x.seo); if (!p) throw new HttpError(404, 'not_found', 'That draft has gone.');
  if (p.status === 'live') throw new HttpError(400, 'live', 'That article is live — hide or delete it in Publish to App.');
  await apppub.remove(id);
  await editTopics(items => { const x = items.find(y => y.id === p.seo.topicId); if (x) { x.status = 'skipped'; x.postId = ''; } });
  return true;
}
// 🔁 re-check an older article against today's official pages (keeps its title, link and date)
async function recheck(id, who) {
  const p = (await apppub.list()).find(x => x.id === id && x.seo); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
  const d = await require('./appai').write(`${p.title}\n\n${p.body}`, 'article', p.category, { rewrite: true, seo: { phrase: p.seo.phrase || p.title } });
  return apppub.save({ id, kind: 'article', reviewed: false, summary: d.summary, body: d.body, seo: Object.assign({}, p.seo, { metaDesc: (d.seo && d.seo.metaDesc) || p.seo.metaDesc, faq: (d.seo && d.seo.faq) || p.seo.faq, checkedAt: core.dayKey() }) }, who);
}

// 📱 show / hide a published blog in the app (it always stays on the website)
async function setApp(id, on, who) {
  const p = (await apppub.list()).find(x => x.id === id && x.kind === 'article'); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
  return apppub.save({ id, kind: 'article', app: !!on }, who);
}
// ⭐ Spotlight: each business's blog — writing / waiting / live (+ what's needed for "Tell them")
async function bizState() {
  const items = (await topics()).filter(t => t.biz), posts = await apppub.list(), out = {};
  let D = null; try { D = await require('./handlers/dirsite')._t.data(); } catch (_) {}
  for (const t of items) {
    const p = t.postId ? posts.find(x => x.id === t.postId) : null;
    const st = p ? (p.status === 'live' ? 'live' : 'review') : t.status === 'writing' ? 'writing' : t.status === 'failed' ? 'failed' : '';
    if (!st || (out[t.biz] && out[t.biz].status === 'live' && st !== 'live')) continue;
    const b = D && D.items.find(x => x.slug === t.biz);
    out[t.biz] = { status: st, error: t.error || '', at: (p && p.publishedAt) || t.at, url: p && p.status === 'live' ? `${core.siteBase()}/articles/${p.slug}` : '', title: p ? p.title : '', job: t.job || '',
      wa: (b && b.wa) || '', email: (b && b.email) || '', name: (b && b.name) || '' };
  }
  return out;
}

// ── 📤 business review: the business edits or approves its own blog post, and it goes live straight away ──
//   hq/seo/rev/<postId>    { token, via, sentAt, reminders, state: 'sent'|'approved'|'edited', respondedAt, biz }
//   hq/seo/revtok/<token>  { postId, exp }      — the private link (14 days; stops working once the post is live)
const RV = id => `hq/seo/rev/${id}`, RT = t => `hq/seo/revtok/${t}`;
const BX = id => `hq/seo/bizx/${id}`;   // 📋 business blog extras (keywords, alt text, link ideas, Instagram caption, missing details)
const wwwBase = () => core.siteBase();
// ✉️ the review message (your saved standard wording, or ours) — {name} and {link} are filled in
const TPL_KEY = 'hq/seo/revtpl';
const DEF_TPL = { subject: 'Please check your Auntie Tobi blog post 💚', text: 'Hi {name} 💚 Auntie Tobi has written a blog post about your business for our website. Please have a look — you can edit it, add your own photos, or approve it, and it goes live as soon as you do:\n\n{link}\n\nThe link works for 14 days.\n\nThank you,\nAuntie Tobi\nwww.auntietobi.co.uk' };
// 📣 once it's LIVE: tell the owner, and point them to Business Studio where they can change it any time
const LIVE_TPL_KEY = 'hq/seo/livetpl-v2';   // v2 (22 Dec 2026): the Abbystore wording is the standard for every business; older saved wording no longer applies
const LIVE_TPL = { subject: 'Auntie Tobi has written about your business 💚', text: 'Hi {name}, Auntie Tobi has written an article about your business — it’s live on our website now:\n\n{link}\n\nYou can change the words or the pictures any time in your Auntie Tobi Business Studio (Articles about my business) — sign in with the email on your listing:\n{studio}\n\nThank you,\nAuntie Tobi\nwww.auntietobi.co.uk' };
async function liveTpl() { return Object.assign({}, LIVE_TPL, (await getJson(LIVE_TPL_KEY).catch(() => null)) || {}); }
const studioUrl = () => `${wwwBase()}/studio#articles`;
const fillL = (s, name, link) => fill(s, name, link).split('{studio}').join(studioUrl());
async function reviewTpl() { return Object.assign({}, DEF_TPL, (await getJson(TPL_KEY).catch(() => null)) || {}); }
const fill = (s, name, link) => String(s || '').split('{name}').join(name).split('{link}').join(link);
async function reviewLink(postId, b) {
  const old = await getJson(RV(postId)).catch(() => null);
  const token = (old && old.token) || crypto.randomBytes(18).toString('hex');
  return { token, old, url: `${wwwBase()}/blog-review/${token}` };
}
// 👀 what will be sent (nothing is sent here)
async function reviewPreview(postId) {
  const p = (await apppub.list()).find(x => x.id === postId && x.seo && x.seo.biz); if (!p) throw new HttpError(404, 'not_found', 'That business blog has gone.');
  const b = await bizInfo(p.seo.biz); if (!b) throw new HttpError(404, 'not_found', 'That business isn’t showing on the directory.');
  if (p.status === 'live') { const t = await liveTpl(), url = `${wwwBase()}/articles/${p.slug}`; return { live: true, name: b.name, email: core.normalizeEmail(b.email) || '', wa: b.wa || '', subject: fillL(t.subject, b.name, url), text: fillL(t.text, b.name, url), link: url }; }
  const t = await reviewTpl(), { url } = await reviewLink(postId, b);
  return { name: b.name, email: core.normalizeEmail(b.email) || '', wa: b.wa || '', subject: fill(t.subject, b.name, url), text: fill(t.text, b.name, url), link: url };
}
async function sendReview(postId, via, who, msg) {
  const p = (await apppub.list()).find(x => x.id === postId && x.seo && x.seo.biz); if (!p) throw new HttpError(404, 'not_found', 'That business blog has gone.');
  const b = await bizInfo(p.seo.biz); if (!b) throw new HttpError(404, 'not_found', 'That business isn’t showing on the directory.');
  if (p.status === 'live') return tellLive(p, b, via, who, msg);
  const { token, old, url } = await reviewLink(postId, b);
  await setJson(RT(token), { postId, exp: Date.now() + 14 * 864e5 });
  const m = msg || {}, t = await reviewTpl();
  const subject = core.cleanText(m.subject, 150) || fill(t.subject, b.name, url);
  let text = String(m.text || '').trim().slice(0, 3000) || fill(t.text, b.name, url);
  if (!text.includes(url)) text += `\n\n${url}`;   // the link must always be there
  if (m.saveTpl && m.text) {   // 💾 "save as my standard message": keep the wording with {name} and {link} in place
    await setJson(TPL_KEY, { subject: (m.subject ? core.cleanText(String(m.subject).split(b.name).join('{name}'), 150) : '') || t.subject, text: text.split(url).join('{link}').split(b.name).join('{name}').slice(0, 3000) });
  }
  if (via === 'email') {
    const to = core.normalizeEmail(b.email); if (!to) throw new HttpError(400, 'no_email', 'This business has no email address on its listing — use WhatsApp instead.');
    await core.sendEmail(to, subject, text);
    await core.sendEmail(core.adminEmails(), `Copy: ${subject} → ${b.name}`, `This is a copy of the email sent to ${b.name} (${to}):\n\n— — —\n\n${text}`).catch(() => {});
  }
  await setJson(RV(postId), { token, via: via === 'email' ? 'email' : 'wa', sentAt: (old && old.sentAt) || core.nowIso(), lastSent: core.nowIso(), reminders: old ? (old.reminders || 0) + 1 : 0, state: 'sent', biz: b.slug, by: who || '' });
  return { url, text, wa: b.wa || '', name: b.name, emailed: via === 'email' };
}
async function tellLive(p, b, via, who, msg) {
  const url = `${wwwBase()}/articles/${p.slug}`, m = msg || {}, t = await liveTpl();
  const subject = core.cleanText(m.subject, 150) || fillL(t.subject, b.name, url);
  let text = String(m.text || '').trim().slice(0, 3000) || fillL(t.text, b.name, url);
  if (!text.includes(url)) text += `\n\n${url}`;
  if (m.saveTpl && m.text) await setJson(LIVE_TPL_KEY, { subject: (m.subject ? core.cleanText(String(m.subject).split(b.name).join('{name}'), 150) : '') || t.subject, text: text.split(url).join('{link}').split(studioUrl()).join('{studio}').split(b.name).join('{name}').slice(0, 3000) });
  if (via === 'email') {
    const to = core.normalizeEmail(b.email); if (!to) throw new HttpError(400, 'no_email', 'This business has no email address on its listing — use WhatsApp instead.');
    await core.sendEmail(to, subject, text);
    await core.sendEmail(core.adminEmails(), `Copy: ${subject} → ${b.name}`, `This is a copy of the email sent to ${b.name} (${to}):\n\n— — —\n\n${text}`).catch(() => {});
  }
  const old = (await getJson(RV(p.id)).catch(() => null)) || {};
  await setJson(RV(p.id), Object.assign(old, { via: via === 'email' ? 'email' : 'wa', sentAt: old.sentAt || core.nowIso(), lastSent: core.nowIso(), reminders: old.state === 'told' ? (old.reminders || 0) + 1 : 0, state: 'told', biz: b.slug, by: who || '' }));
  return { url, text, wa: b.wa || '', name: b.name, emailed: via === 'email' };
}

// ✏️ Business Studio → 📝 Articles about my business: the owner changes their live article any time (goes live straight away)
async function ownerSlug(email) {
  const p = await getJson(`profiles/${core.enc(core.normalizeEmail(email))}`).catch(() => null);
  return p && p.listingSlug && (p.listingConfirmed || p.listingCheck === 'email_match' || p.listingOwner) ? p.listingSlug : '';
}
async function ownerPost(email, id) {
  const slug = await ownerSlug(email); if (!slug) throw new HttpError(403, 'no_listing', 'Link your business listing to your Studio account first.');
  const p = (await apppub.list()).find(x => x.id === id && x.kind === 'article' && x.seo && x.seo.biz === slug && x.status === 'live');
  if (!p) throw new HttpError(404, 'not_found', 'That article isn’t available to edit.');
  return { p, slug };
}
const PREV = id => `hq/seo/prev/${id}`;
async function ownerList(email) {
  const slug = await ownerSlug(email);
  if (!slug) return { linked: false, items: [] };
  const items = (await apppub.list()).filter(x => x.kind === 'article' && x.seo && x.seo.biz === slug && x.status === 'live').map(p => ({ id: p.id, title: p.title, summary: p.summary || '', body: p.body || '', imgId: p.imgId || '', gallery: p.gallery || [], url: `${wwwBase()}/articles/${p.slug}`, publishedAt: p.publishedAt || '', editedAt: (p.seo && p.seo.bizEditedAt) || '' }));
  for (const it of items) it.canUndo = !!(await getJson(PREV(it.id)).catch(() => null));
  return { linked: true, items };
}
async function keepPrev(p) { await setJson(PREV(p.id), { title: p.title, summary: p.summary || '', body: p.body || '', imgId: p.imgId || '', gallery: p.gallery || [], at: core.nowIso() }); }
async function told(p, b, what) {
  await apppub.save({ id: p.id, kind: 'article', seo: Object.assign({}, p.seo, { bizEditedAt: core.nowIso() }) }, `business:${p.seo.biz}`);
  // (no email — it shows in HQ: 📝 SEO Blog, the Today note and 🎯 2027 goals → ✅ To review)
}
async function ownerSave(email, id, ed) {
  const { p, slug } = await ownerPost(email, id), b = await bizInfo(slug);
  const e = { title: core.cleanText(ed && ed.title, 160), summary: core.cleanText(ed && ed.summary, 400), body: noNewLinks(String((ed && ed.body) || '').slice(0, 20000), p.body) };
  if (!e.title || e.body.trim().length < 80) throw new HttpError(400, 'short', 'The article looks too short — please check the title and text.');
  if (e.title === p.title && e.summary === (p.summary || '') && e.body === p.body) return ownerList(email);
  await keepPrev(p);
  const seo = Object.assign({}, p.seo); if (e.summary) seo.metaDesc = e.summary.slice(0, 160); seo.faq = require('./appai').faqOf(e.body);
  await apppub.save({ id, kind: 'article', title: e.title, summary: e.summary, body: e.body, seo }, `business:${slug}`);
  await told((await apppub.list()).find(x => x.id === id), b, 'changed the words of their article');
  return ownerList(email);
}
async function ownerImg(email, id, dataUrl) {
  const { p, slug } = await ownerPost(email, id); await keepPrev(p);
  await setImage(id, dataUrl, `business:${slug}`);
  await told((await apppub.list()).find(x => x.id === id), await bizInfo(slug), dataUrl ? 'changed the cover picture of their article' : 'removed the cover picture of their article');
  return ownerList(email);
}
async function ownerGal(email, id, op, raw) {
  const { p, slug } = await ownerPost(email, id); if (op !== 'cap') await keepPrev(p);
  await galleryOp(id, op, raw, `business:${slug}`);
  if (op !== 'cap' && op !== 'up') await told((await apppub.list()).find(x => x.id === id), await bizInfo(slug), op === 'add' ? 'added a photo to their article' : 'removed a photo from their article');
  return ownerList(email);
}
async function ownerUndo(email, id) {
  const { slug } = await ownerPost(email, id), prev = await getJson(PREV(id)).catch(() => null);
  if (!prev) throw new HttpError(400, 'nothing', 'There’s nothing to undo.');
  await apppub.save({ id, kind: 'article', title: prev.title, summary: prev.summary, body: prev.body, imgId: prev.imgId, gallery: prev.gallery }, `business:${slug}`);
  await setJson(PREV(id), null);
  await told((await apppub.list()).find(x => x.id === id), await bizInfo(slug), 'undid their last change');
  return ownerList(email);
}

async function reviews(ids) { const o = {}; for (const id of ids) { const r = await getJson(RV(id)).catch(() => null); if (r) o[id] = { via: r.via, sentAt: r.sentAt, lastSent: r.lastSent, reminders: r.reminders || 0, state: r.state }; } return o; }
async function reviewLoad(token) {
  if (!/^[a-f0-9]{36}$/.test(String(token || ''))) throw new HttpError(404, 'not_found', 'This link isn’t right — please check it, or ask Auntie Tobi to send it again.');
  const t = await getJson(RT(token)).catch(() => null);
  if (!t || t.exp < Date.now()) throw new HttpError(410, 'expired', 'This link has expired — ask Auntie Tobi to send it again.');
  const p = (await apppub.list()).find(x => x.id === t.postId && x.seo && x.seo.biz);
  if (!p) throw new HttpError(404, 'not_found', 'This post isn’t available any more.');
  const b = await bizInfo(p.seo.biz);
  return { p, b, t };
}
// keep the business's own words, but no new web links (stops spam slipping into our blog)
function noNewLinks(txt, orig) { const keep = new Set(String(orig || '').match(/https?:\/\/\S+|www\.\S+/gi) || []); return String(txt || '').replace(/https?:\/\/\S+|www\.\S+/gi, m => (keep.has(m) ? m : '')); }
async function reviewAct(token, act, edits) {
  const { p, b } = await reviewLoad(token);
  if (p.status === 'live') return { live: true, url: `${wwwBase()}/articles/${p.slug}` };
  const e = {};
  if (act === 'edit') {
    const ed = edits || {};
    e.title = core.cleanText(ed.title, 160); e.summary = core.cleanText(ed.summary, 400); e.body = noNewLinks(String(ed.body || '').slice(0, 20000), p.body);
    if (!e.title || e.body.trim().length < 80) throw new HttpError(400, 'short', 'The post looks too short — please check the title and text.');
    if (e.summary) e.metaDesc = e.summary.slice(0, 160);
  }
  const post = await publish(p.id, e, `business:${p.seo.biz}`);
  const rec = (await getJson(RV(p.id)).catch(() => null)) || {};
  await setJson(RV(p.id), Object.assign(rec, { state: act === 'edit' ? 'edited' : 'approved', respondedAt: core.nowIso() }));
  await setJson(RT(token), { postId: p.id, exp: 0 });   // one use: the link stops working
  const url = `${wwwBase()}/articles/${post.slug}`;
  // (no email — it shows in HQ: 📝 SEO Blog, the Today note and 🎯 2027 goals → ✅ To review)
  return { live: true, url };
}

// 🖼️ change (or remove) the cover picture of an article that isn't live yet — from HQ or from the business's review page
// 📷 the photo gallery (up to 6): add / remove / move up / caption
async function galleryOp(postId, op, raw, who) {
  const p = (await apppub.list()).find(x => x.id === postId && x.kind === 'article' && x.seo); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
  const g = (p.gallery || []).slice(), r = raw || {}, i = g.findIndex(x => x.imgId === r.imgId);
  if (op === 'add') { if (g.length >= 6) throw new HttpError(400, 'full', 'There are already 6 photos — remove one first.'); g.push({ imgId: await require('./eventsub').saveImage(r.dataUrl), cap: core.cleanText(r.cap, 120) }); }
  else if (op === 'del' && i >= 0) g.splice(i, 1);
  else if (op === 'up' && i > 0) g.splice(i - 1, 0, g.splice(i, 1)[0]);
  else if (op === 'cap' && i >= 0) g[i].cap = core.cleanText(r.cap, 120);
  await apppub.save({ id: postId, kind: 'article', gallery: g }, who);
  return { gallery: g };
}
async function reviewGallery(token, op, raw) {
  const { p } = await reviewLoad(token);
  if (p.status === 'live') throw new HttpError(400, 'live', 'This post is already live.');
  return galleryOp(p.id, op, raw, `business:${p.seo.biz}`);
}
async function setImage(postId, dataUrl, who) {
  const p = (await apppub.list()).find(x => x.id === postId && x.kind === 'article' && (x.seo || x.src === 'uk-news')); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
  const imgId = dataUrl ? await require('./eventsub').saveImage(dataUrl) : '';
  await apppub.save({ id: postId, kind: 'article', imgId }, who);
  return { imgId };
}
async function reviewImg(token, dataUrl) {
  const { p } = await reviewLoad(token);
  if (p.status === 'live') throw new HttpError(400, 'live', 'This post is already live.');
  return setImage(p.id, dataUrl, `business:${p.seo.biz}`);
}

// the article's section headings ("🤝 1. Where to meet…", short lines ending in ? or :) — for the cover's 4 tiles
function headingsOf(body) {
  return String(body || '').split('\n').map(l => l.replace(/\*\*/g, '').trim()).filter(l => l && l.length <= 70 && (/^(?:\p{Extended_Pictographic}\uFE0F?\s*)?\d+[.)]\s+\S/u.test(l) || /^\p{Extended_Pictographic}/u.test(l) || /[?:]$/.test(l)) && !/^(auntie tobi|important|note|please note|warning|last fact)/i.test(l.replace(/^\P{L}+/u, ''))).slice(0, 10);
}
// 🎨 HQ → 📝 SEO Blog → "New cover": made in the background writer (pictures can take a minute), HQ polls seo-job
async function startDisc(partId, who) {
  const id = newId('j'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, disc: String(partId || ''), status: 'waiting', by: who || 'hq', at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/seoblog-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[seoblog] could not start the discovery writer', e && e.message); }
  return { job: id };
}
async function startCover(postId, who) {
  const p = (await apppub.list()).find(x => x.id === postId && x.kind === 'article'); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
  const id = newId('j'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, cover: postId, status: 'waiting', by: who || 'hq', at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/seoblog-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[seoblog] could not start the cover maker', e && e.message); }
  return { job: id };
}
// 🖼️ a fresh cover in the SEO style for an article
// 🎨 cover preview: the headline split + picture idea, made when an article is written (cheap — no image), checked/edited in HQ,
// and only turned into a picture when Seun presses 🎨 Create cover.   hq/seo/cover/<postId> { top, big, bottom, subject, place, at }
const CP = id => `hq/seo/cover/${id}`;
async function planCover(p) {
  const cv = await require('./eventmedia').coverIdea(String(p.title || '').replace(/^[^\p{L}\p{N}]+/u, ''), headingsOf(p.body));
  const plan = { top: cv.top || '', big: cv.big || '', bottom: cv.bottom || '', subject: cv.subject || '', place: cv.place || '', at: core.nowIso() };
  await setJson(CP(p.id), plan); return plan;
}
async function coverPlan(id) {
  const p = (await apppub.list()).find(x => x.id === id && x.kind === 'article'); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
  return (await getJson(CP(id)).catch(() => null)) || planCover(p);
}
// the full image prompt for this article's cover (as it will be sent when Seun presses Create cover)
async function coverPrompt(id, plan) {
  const p = (await apppub.list()).find(x => x.id === id && x.kind === 'article'); if (!p) return '';
  const title = String(p.title || '').replace(/^[^\p{L}\p{N}]+/u, '');
  return require('./eventmedia').seoCoverPrompt(title, core.cleanText(String(p.summary || '').replace(/\s+/g, ' '), 300), plan, true);
}
async function saveCoverPlan(id, raw) {
  const c = (x, n) => core.cleanText(x, n), r = raw || {};
  if (!c(r.big, 40)) throw new HttpError(400, 'big_required', 'Add the big word for the cover first.');
  const plan = { top: c(r.top, 40), big: c(r.big, 40), bottom: c(r.bottom, 40), subject: c(r.subject, 240), place: c(r.place, 200), at: core.nowIso() };
  await setJson(CP(id), plan); return plan;
}
async function newCover(id, who) {
  const p = (await apppub.list()).find(x => x.id === id && x.kind === 'article'); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
  const plan = await getJson(CP(id)).catch(() => null);
  const pic = await require('./eventmedia').makePicture({ kind: 'article', style: 'seo', title: p.title, body: p.summary, sections: headingsOf(p.body), plan });
  if (!pic || String(pic).length >= 3.4 * 1024 * 1024) throw new HttpError(500, 'too_big', 'The picture came out too big — try again.');
  const imgId = await require('./eventsub').saveImage(pic);
  await apppub.save({ id, kind: 'article', imgId }, who);
  return { imgId };
}

// 📥 articles Auntie Tobi's team prepared outside HQ (drafts/*.json, shipped with the site): each one lands ONCE as a hidden
// draft in 📝 SEO Blog → "Waiting for your approval" (never published automatically), and admins get an email.
const DRAFTS = [Object.assign({ cover: () => require('./drafts/southport-cover.js') }, require('./drafts/southport.json'))];
async function importDrafts() {
  const done = [];
  for (const d of DRAFTS) {
    const key = `hq/seo/imported/${d.id}`;
    const had = await getJson(key).catch(() => null);
    if (had) {   // already imported: add its cover picture once, if it still has none
      if (d.cover && had.postId && !had.cover) {
        const p = (await apppub.list()).find(x => x.id === had.postId);
        if (p && !p.imgId) await apppub.save({ id: p.id, kind: 'article', imgId: await require('./eventsub').saveImage(d.cover()) }, 'seo-import');
        await setJson(key, Object.assign({}, had, { cover: true }));
      }
      continue;
    }
    let claimed = false;
    await cas(key, cur => { if (cur) return undefined; claimed = true; return { at: new Date().toISOString() }; });
    if (!claimed) continue;
    const post = await apppub.save({ kind: 'article', title: d.title, summary: d.summary, body: d.body, category: d.category, emoji: d.emoji, status: 'hidden', app: false,
      imgId: d.cover ? await require('./eventsub').saveImage(d.cover()).catch(() => '') : '',
      seo: { phrase: d.phrase, metaTitle: d.metaTitle, metaDesc: d.metaDesc, faq: d.faq, state: 'review', checkedAt: core.dayKey() } }, 'seo-import');
    await setJson(key, { at: new Date().toISOString(), postId: post.id, cover: !!d.cover });
    // (no email — it shows in HQ: 📝 SEO Blog, the Today note and 🎯 2027 goals → ✅ To review)
    done.push(post.id);
  }
  return done.length ? done : null;
}

module.exports = { jan27Once, nextQueued, JAN27, recatOnce, catFor, autoCover, movingRewriteOnce, movingNoJobsOnce, movingState, bizLinksOnce, withBizSection, withoutBizSection, addSeries, revoiceOnce, mixQueue, addTopics, planCover, coverPlan, coverPrompt, saveCoverPlan, ownerList, ownerSave, ownerImg, ownerGal, ownerUndo, startDisc, startCover, newCover, headingsOf, importDrafts, reviewPreview, galleryOp, reviewGallery, setImage, reviewImg, sendReview, reviews, reviewLoad, reviewAct, settings, writeBiz, bizState, setApp, saveSettings, topics, suggest, addTopic, topicOp, writeNow, jobRun, jobCheck, tick, overview, publish, saveDraft, discard, recheck, THEMES, CATS };
