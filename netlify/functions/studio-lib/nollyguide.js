'use strict';
/*
 * 📝 Nollywood stage 3 — "Trending Nollywood Movies on YouTube — [This Week / Month / Year]" SEO blogs.
 * Seun picks the period (week / month / year) and the ranking (🔥 Most watched or ⭐ Viewers' choice) in HQ → 🎬 Nollywood.
 * The film list is built from the page's own data (never invented); the AI only writes the short intro + meta text.
 * View counts are NOT written into the article (YouTube's numbers must stay fresh) — readers are sent to the live page.
 * The guide is saved as an SEO Blog draft (status hidden, seo.state 'review') and waits for Seun to publish.
 *   hq/nolly/guides  { items: [{ id, period, kind, label, post, at, by, status, error }] }  (last 30)
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;
const nolly = require('./nolly');

const GK = 'hq/nolly/guides', JK = id => `hq/nolly/job/${id}`;
const PERIODS = ['week', 'month', 'year', 'all'], KINDS = ['trending', 'top', 'choice'];
// 🔥 Trending = films OUT in the week/month/year, by views · 🏆 Most watched = the most-viewed films of all time · ⭐ Viewers' choice = best-rated by Auntie Tobi viewers
const kindOf = k => (k === 'watched' ? 'trending' : k);   // guides written before 31 Dec 2026
const TITLE = { trending: 'Trending Nollywood Movies on YouTube', top: 'Most Watched Nollywood Movies on YouTube', choice: 'Trending Nollywood Movies on YouTube' };
const EMO = { trending: '🔥', top: '🏆', choice: '⭐' };
const MIN_CHOICE = 3;
const UK = (d, o) => new Date(d).toLocaleDateString('en-GB', Object.assign({ timeZone: 'Europe/London' }, o));
const len = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`; };

// 🗓️ which films count: the last 7 days / this calendar month (last month in its first week) / this year (last year in January)
function windowOf(period, now) {
  const d = new Date(now || Date.now()), y = d.getUTCFullYear(), m = d.getUTCMonth();
  if (period === 'all') return { from: new Date(0), to: new Date(d.getTime() + 864e5), label: `All Time (${UK(d, { month: 'long', year: 'numeric' })})`, short: 'of all time' };
  if (period === 'week') { const from = new Date(d.getTime() - 7 * 864e5); return { from, to: d, label: `This Week (${UK(from, { day: 'numeric', month: 'short' })} – ${UK(d, { day: 'numeric', month: 'short', year: 'numeric' })})`, short: 'this week' }; }
  if (period === 'month') { const back = d.getUTCDate() < 8, mm = back ? m - 1 : m; const from = new Date(Date.UTC(y, mm, 1)), to = back ? new Date(Date.UTC(y, m, 1)) : d; const name = UK(from, { month: 'long', year: 'numeric' }); return { from, to, label: name, short: `in ${name}` }; }
  const back = m === 0, yy = back ? y - 1 : y; return { from: new Date(Date.UTC(yy, 0, 1)), to: back ? new Date(Date.UTC(y, 0, 1)) : d, label: String(yy), short: `in ${yy}` };
}

async function pick(period, kind, n) {
  n = n || 10;
  kind = kindOf(kind); if (period === 'all' && kind !== 'top') period = 'year';
  const W = windowOf(period), st = await nolly.films(), on = new Set((await nolly.cfg()).channels.filter(x => x.on !== false).map(x => x.id));
  const arr = Object.values(st.items || {}).filter(f => on.has(f.ch) && nolly.isFilm(f) && Date.now() - Date.parse(f.upd || 0) <= 30 * 864e5)
    .filter(f => { const t = Date.parse(f.at); return t >= W.from.getTime() && t < W.to.getTime(); });
  const sc = await require('./nollyrate').scores().catch(() => ({}));
  let list;
  if (kind === 'choice') {
    list = arr.filter(f => sc[f.id] && sc[f.id].n >= 5).sort((a, b) => sc[b.id].fair - sc[a.id].fair).slice(0, n);
    if (list.length < MIN_CHOICE) throw new HttpError(409, 'few', `Only ${list.length} film${list.length === 1 ? '' : 's'} out ${W.short} ${list.length === 1 ? 'has' : 'have'} 5+ viewer ratings so far — try a longer period, or 🔥 Most watched.`);
  } else {
    list = arr.sort((a, b) => b.views - a.views).slice(0, n);
    if (list.length < 3) throw new HttpError(409, 'few', kind === 'top' && period === 'all' ? 'Not enough films on the page yet — follow a few channels and check YouTube first.' : `Only ${list.length} film${list.length === 1 ? '' : 's'} came out ${W.short} on the channels you follow — try a longer period.`);
  }
  return { W, list, sc };
}

// 📄 the article body (plain text in the SEO Blog format: emoji-numbered headings, label lines, links)
function body(p, kind, intro) {
  kind = kindOf(kind);
  const S = core.siteBase(), page = `${S}/ytnollywood-movies`, { W, list, sc } = p, nameOf = require('./nollyrate').nameOf;
  const head = `${TITLE[kind].toUpperCase()} — ${kind === 'choice' ? 'VIEWERS’ CHOICE, ' : ''}${W.label.toUpperCase()} 🎬`;
  const L = [head, '', ...intro.map(x => [x, '']).flat()];
  L.push(kind === 'choice'
    ? `How we ranked them: these are the films out ${W.short} with the best scores from Auntie Tobi viewers (rated 1–10 on our Nollywood page and on Instagram). A film needs at least 5 ratings to be counted.`
    : kind === 'top' && W.short === 'of all time' ? `How we ranked them: these are the Nollywood films with the most views on YouTube, whenever they came out, from the films’ official channels. Each film’s view count is updated every day.`
    : kind === 'top' ? `How we ranked them: these are the Nollywood films that came out ${W.short} with the most views on YouTube, from the films’ official channels. Each film’s view count is updated every day.`
    : `How we ranked them: these are the films that came out ${W.short} with the most views on YouTube, from the films’ official channels. For today’s numbers, see the live list: ${page}`, '');
  list.forEach((f, i) => {
    const t = f.tags || {}, r = sc[f.id];
    L.push(`🎬 ${i + 1}. ${nameOf(f)}`);
    L.push(`Channel: ${f.chTitle} (official YouTube channel)`);
    L.push(`Details: ${[(t.genre || []).join(' & '), t.lang, len(f.secs)].filter(Boolean).join(' · ')}`);
    if (r && r.n >= 5) L.push(`Auntie Tobi viewers: ⭐ ${r.avg}/10 from ${r.n} ratings`);
    if (t.actors && t.actors.length) L.push(`Starring: ${t.actors.join(', ')}`);
    if (t.blurb) L.push(t.blurb);
    L.push(`▶ Watch on YouTube: https://www.youtube.com/watch?v=${f.id}`, '');
  });
  const n = list.length, top3 = list.slice(0, 3).map(nameOf), and = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
  L.push(`❓ ${n + 1}. Frequently Asked Questions`);
  L.push(kind === 'choice' ? `What are the best-rated Nollywood movies on YouTube ${W.short}?` : kind === 'top' ? `What are the most-watched Nollywood movies on YouTube ${W.short}?` : `What are the trending Nollywood movies on YouTube ${W.short}?`);
  L.push(`${and(top3)} lead the list. See every film, updated daily, at ${page}`);
  L.push('Are these Nollywood movies free to watch?', 'Yes. Every film here is on its official YouTube channel, so you can watch it free on YouTube (YouTube may show adverts).');
  L.push('How can I rate a Nollywood movie on Auntie Tobi?', `Tap ⭐ Rate on any film at ${page} and give it a score from 1 to 10. You can also comment on our weekly Top 10 on Instagram, @auntietobi_uk.`);
  L.push('Can I save a film to watch later?', `Yes. Tap 🔖 Watch later on the Auntie Tobi Nollywood page and it waits for you in “My list” on your phone.`, '');
  L.push(`🔎 ${n + 2}. Find Your Next Nollywood Movie on Auntie Tobi`);
  L.push(`Not sure what to watch tonight? Pick your mood, language and how long you’ve got, and we’ll pick three films for you: ${page}`, '');
  L.push('---', '💚 Auntie Tobi Recommends', 'Grab your popcorn, call the family and press play. Tell us your score out of 10 — your ratings help other Nigerians in the UK find a good film.');
  return L.join('\n');
}

// ✍️ the AI writes ONLY the intro + meta text, from the list (fallback: our own words)
async function words(p, kind) {
  kind = kindOf(kind);
  const { W, list } = p, nameOf = require('./nollyrate').nameOf, names = list.map(nameOf);
  const fall = { intro: [kind === 'choice' ? `Looking for a Nollywood film people actually loved? These are the top-rated Nollywood movies on YouTube ${W.short}, picked by Auntie Tobi viewers.` : kind === 'top' ? `Want to watch what everyone else is watching? These are the most-watched Nollywood movies on YouTube ${W.short}.` : `Looking for a good Nollywood film tonight? These are the trending Nollywood movies on YouTube ${W.short}.`,
    'Every film opens on its official YouTube channel, so you can watch it free.'],
    summary: `The ${kind === 'choice' ? 'top-rated' : kind === 'top' ? 'most-watched' : 'trending'} Nollywood movies on YouTube ${W.short}, including ${names.slice(0, 2).join(' and ')}.`,
    metaTitle: `${TITLE[kind]} ${W.short === 'of all time' ? 'of All Time' : W.label.replace(/^This Week.*/, 'This Week')}`.slice(0, 60), metaDesc: `The ${kind === 'choice' ? 'top-rated' : kind === 'top' ? 'most-watched' : 'trending'} Nollywood movies on YouTube ${W.short}: ${names.slice(0, 3).join(', ')} and more. Free to watch on official channels.`.slice(0, 158) };
  try {
    const gen = require('./generate'), settings = await core.getSettings();
    const out = await gen.callModel([
      { role: 'system', content: `You write short SEO text for Auntie Tobi, a warm UK guide for Nigerians living in the UK. British English, friendly, simple sentences. Use ONLY the facts given: never invent plots, actors, awards, release details or numbers. No "the best ever". Return JSON only.` },
      { role: 'user', content: `Article: "${TITLE[kind]} — ${kind === 'choice' ? "Viewers' Choice, " : ''}${W.label}". Ranked by ${kind === 'choice' ? 'Auntie Tobi viewers’ ratings' : kind === 'top' && W.short === 'of all time' ? 'YouTube views, all time (films old and new)' : kind === 'top' ? 'YouTube views, for films that came out in that period' : 'YouTube views, for films that came out in that period'}. Films in order: ${names.join(' | ')}.
Write: "intro" (2 short paragraphs, 1–2 sentences each, relatable opening about choosing a film to watch, mention 2–3 of the film names, don't start with "Are you looking for"), "summary" (1–2 sentences), "metaTitle" (45–60 characters, no emoji), "metaDesc" (140–155 characters).
JSON: {"intro":["",""],"summary":"","metaTitle":"","metaDesc":""}` }], 800, settings, { json: true, raw: true });
    gen.addGlobal(core.monthKey(), { tool: 'nolly', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
    const j = JSON.parse(String(out.text || '').replace(/^```(json)?|```$/g, '').trim());
    const intro = (Array.isArray(j.intro) ? j.intro : []).map(x => core.cleanText(x, 400)).filter(Boolean).slice(0, 2);
    return { intro: intro.length ? intro : fall.intro, summary: core.cleanText(j.summary, 300) || fall.summary, metaTitle: core.cleanText(j.metaTitle, 70) || fall.metaTitle, metaDesc: core.cleanText(j.metaDesc, 170) || fall.metaDesc };
  } catch (_) { return fall; }
}

async function write(period, kind, by) {
  kind = kindOf(kind); if (period === 'all' && kind !== 'top') period = 'year';
  const p = await pick(period, kind), w = await words(p, kind), W = p.W;
  const title = `${EMO[kind]} ${TITLE[kind]} — ${kind === 'choice' ? 'Viewers’ Choice, ' : ''}${W.label}`;
  const text = body(p, kind, w.intro);
  const imgId = await require('./seoblog').autoCover({ title, summary: w.summary });
  const apppub = require('./apppub');
  const post = await apppub.save({ kind: 'article', title: title.slice(0, 160), summary: w.summary, body: text, category: 'Lifestyle', link: `${core.siteBase()}/ytnollywood-movies`, imgId,
    status: 'hidden', app: true, seo: { phrase: kind === 'top' ? 'most watched Nollywood movies on YouTube' : 'trending Nollywood movies on YouTube', metaTitle: w.metaTitle, metaDesc: w.metaDesc, faq: require('./appai').faqOf(text), state: 'review', nolly: { period, kind }, checkedAt: core.dayKey() } }, by || 'seo-blog');
  return { post: post.id, slug: post.slug, label: W.label, films: p.list.length };
}

// ⏳ in the background (the cover picture takes a minute)
async function start(period, kind, by) {
  kind = kindOf(kind); if (period === 'all' && kind !== 'top') period = 'year';
  if (!PERIODS.includes(period) || !KINDS.includes(kind)) throw new HttpError(400, 'invalid', 'Pick a period and a ranking.');
  await pick(period, kind);   // tell Seun straight away if there aren't enough films
  const id = 'j' + crypto.randomBytes(5).toString('hex'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, kind: 'guide', status: 'waiting', opts: { period, kind }, by, at: core.nowIso() });
  await cas(GK, cur => { cur = cur || { items: [] }; cur.items = [{ id, period, kind, label: windowOf(period).label, at: core.nowIso(), by, status: 'writing' }].concat(cur.items || []).slice(0, 30); return cur; });
  try { await fetch(`${core.siteBase()}/.netlify/functions/nolly-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[nollyguide] could not start', e && e.message); }
  return list();
}
async function jobRun(j) {
  let res = null, error = '';
  try { res = await write(j.opts.period, j.opts.kind, j.by); } catch (e) { error = (e && e.message) || 'Something went wrong.'; }
  await cas(GK, cur => { if (!cur) return undefined; const g = (cur.items || []).find(x => x.id === j.id); if (!g) return undefined; Object.assign(g, res ? { status: 'ready', post: res.post, slug: res.slug } : { status: 'error', error }); return cur; });
  return res ? { status: 'done' } : { status: 'error', error };
}
async function list() {
  const items = ((await getJson(GK).catch(() => null)) || { items: [] }).items || [];
  const posts = new Map((await require('./apppub').list().catch(() => [])).map(p => [p.id, p]));
  return { guides: items.map(g => { const p = g.post && posts.get(g.post); return Object.assign({}, g, p ? { live: p.status === 'live', slug: p.slug, title: p.title } : g.status === 'ready' ? { status: 'gone' } : {}); }) };
}

// ⭐ the Featured businesses box on these guides (added when the page is shown, so it's always current)
function featuredHtml(D) {
  const S = core.siteBase(), esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const day = Number(core.dayKey().replace(/-/g, '')) || 0, feat = ((D && D.items) || []).filter(b => b.featured).map((b, i) => ({ b, k: (i * 7919 + day) % 1009 })).sort((x, y) => x.k - y.k).slice(0, 8).map(x => x.b);
  if (!feat.length) return `<div class="at-rec"><h2>⭐ Featured Nigerian Businesses in UK</h2><p>Nigerian food, hair, events and services near you: <a href="${S}/directory">search the Auntie Tobi directory</a>.</p></div>`;
  return `<div class="at-rec"><h2>⭐ Featured Nigerian Businesses in UK</h2><p>Featured on Auntie Tobi — please check details with each business directly.</p><ul>${feat.map(b => `<li><a href="${S}/biz/${encodeURIComponent(b.slug)}"><b>${esc(b.name)}</b></a>${[(b._cat && b._cat.name) || b.cat, b.loc].filter(Boolean).length ? ' — ' + esc([(b._cat && b._cat.name) || b.cat, b.loc].filter(Boolean).join(', ')) : ''}</li>`).join('')}</ul><p><a href="${S}/directory">See all Nigerian businesses on Auntie Tobi →</a></p></div>`;
}

// 🏆 Most watched guides: each film's YouTube picture + its LIVE view count (from today's page data, refreshed every morning),
// put in when the article is shown — so the number is never older than a day (YouTube's rule) and nothing is stored in the article.
const nfmt = v => (v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v || 0));
// a film written in CAPITALS showed as a plain line, not a heading: tidy "🎬 1. A CHILD CALLED STAY STARRING …" → "🎬 1. A Child Called Stay"
function fixHeads(html) {
  return String(html || '').replace(/<p class="at-kicker">(🎬 \d{1,2}\. )([^<]+)<\/p>/g, (m, n, t) => `<h3>${n}${require('./nollyrate').shortTitle(t.replace(/&amp;/g, '&'))}</h3>`);
}
function liveViews(html, items) {
  return String(html || '').replace(/<p>▶ Watch on YouTube: <a href="https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{6,20})"[^>]*>[^<]*<\/a><\/p>/g, (m, id) => {
    const f = items && items[id], u = `https://www.youtube.com/watch?v=${id}`;
    return `<a class="at-yt" href="${u}" target="_blank" rel="noopener" style="display:block;text-decoration:none;color:inherit;border:1px solid #E6E2D8;border-radius:14px;overflow:hidden;margin:8px 0 18px;max-width:560px">` +
      `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" style="display:block;width:100%;aspect-ratio:16/9;object-fit:cover;margin:0">` +
      `<span style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;font-weight:700;font-size:15px">${f ? `<span>👁 ${nfmt(f.views)} views on YouTube <small style="font-weight:600;color:#5B6474">· updated daily</small></span>` : ''}<span style="color:#C4302B;font-weight:800">▶ Watch on YouTube</span></span></a>`;
  });
}
// ── 📣 Discovery posts: "Most Watched Nollywood Movies on YouTube — 2026" as an Instagram carousel (you pick the thumbnail) ──
const titleOf = (kind, W) => `${TITLE[kind]} — ${kind === 'choice' ? 'Viewers’ Choice, ' : ''}${W.label.replace(/^This Week \((.*)\)$/, 'This Week')}`;
async function discFilms(kind, period) {
  kind = kindOf(kind); if (!KINDS.includes(kind)) kind = 'top'; if (!PERIODS.includes(period)) period = 'year'; if (period === 'all' && kind !== 'top') period = 'year';
  const p = await pick(period, kind, 40), nameOf = require('./nollyrate').nameOf;
  return { title: titleOf(kind, p.W), label: p.W.label, kind, period,
    films: p.list.map(f => ({ vid: f.id, name: nameOf(f), ch: f.chTitle, views: f.views, r: p.sc[f.id] && p.sc[f.id].n >= 5 ? p.sc[f.id].avg : null })) };
}
// ✨ a thumbnail in Auntie Tobi's blog style for the cover (a minute or so, in the background)
async function coverStart(title, about, by) {
  title = core.cleanText(title, 120); if (title.length < 4) throw new HttpError(400, 'invalid', 'Add a title first.');
  const id = 'j' + crypto.randomBytes(5).toString('hex'), t = crypto.randomBytes(16).toString('hex');
  await setJson(JK(id), { id, t, kind: 'dcover', status: 'waiting', title, about: core.cleanText(about, 300), by, at: core.nowIso() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/nolly-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job: id, t }) }); }
  catch (e) { console.error('[nollyguide] could not start the thumbnail', e && e.message); }
  return { job: id };
}
async function coverRun(j) {
  try {
    const em = require('./eventmedia'), r = await em.thumbCover(j.title, j.about || 'Nollywood movies to watch on YouTube');
    let d = r && r.url && /^data:image\//.test(r.url) ? r.url : r && r.url && /^https:\/\//.test(r.url) ? await em.fetchImage(r.url) : '';
    if (!d) return { status: 'error', error: 'The picture couldn’t be made just now — please try again.' };
    return { status: 'done', img: await require('./discovery').putImg(d, true) };
  } catch (e) { return { status: 'error', error: (e && e.message) || 'The picture couldn’t be made just now.' }; }
}
async function coverCheck(id) {
  if (!/^j[a-f0-9]{10}$/.test(String(id || ''))) throw new HttpError(400, 'invalid', 'Unknown job.');
  const j = await getJson(JK(id)).catch(() => null); if (!j || j.kind !== 'dcover') throw new HttpError(404, 'not_found', 'That job has gone.');
  return { status: j.status, img: j.img || '', error: j.error || '' };
}
// 📝 the Discovery post → its Nollywood blog: the films in YOUR order, your title, and the thumbnail you picked as the cover
async function fromDisc(part, who) {
  const kind = kindOf(part.nk || 'top'), period = PERIODS.includes(part.np) ? part.np : 'year', W = windowOf(period);
  const st = await nolly.films(), sc = await require('./nollyrate').scores().catch(() => ({}));
  const list = (part.cd ? (part.items || []).slice().reverse() : (part.items || [])).map(x => (st.items || {})[x.vid]).filter(f => f && nolly.isFilm(f));   // a countdown post: the blog still starts at #1
  if (list.length < 3) throw new Error('Fewer than 3 of these films are still on your Nollywood page — add a few more.');
  const p = { W, list, sc }, w = await words(p, kind), text = body(p, kind, w.intro);
  const title = (/^\p{Extended_Pictographic}/u.test(part.l1 || '') ? part.l1 : `${EMO[kind]} ${part.l1 || titleOf(kind, W)}`).slice(0, 160);
  let imgId = '';
  if (part.coverImg) { try { const d = await require('./discovery').getImg(part.coverImg); if (d && d.length < 3.4 * 1024 * 1024) imgId = await require('./eventsub').saveImage(d); } catch (e) { console.error('[nollyguide] cover copy failed', e && e.message); } }
  if (!imgId && list[0]) { try { const d = await require('./discovery').ytPic(list[0].id); if (d) imgId = await require('./eventsub').saveImage(d); } catch (_) { /* no picture */ } }
  const apppub = require('./apppub'), GKey = `hq/seo/disc/${core.enc('nolly:' + part.id)}`, rec = await getJson(GKey).catch(() => null);
  const existing = rec && rec.postId && (await apppub.list()).find(x => x.id === rec.postId);
  const seo = { phrase: kind === 'top' ? 'most watched Nollywood movies on YouTube' : 'trending Nollywood movies on YouTube', metaTitle: w.metaTitle, metaDesc: w.metaDesc, faq: require('./appai').faqOf(text), nolly: { period, kind, disc: part.id }, checkedAt: core.dayKey() };
  const post = existing
    ? await apppub.save({ id: existing.id, kind: 'article', title, summary: w.summary, body: text, ...(imgId ? { imgId } : {}), seo: Object.assign({}, existing.seo || {}, seo) }, who || 'seo-disc')
    : await apppub.save({ kind: 'article', title, summary: w.summary, body: text, category: 'Lifestyle', link: `${core.siteBase()}/ytnollywood-movies`, imgId, status: 'hidden', app: true, seo: Object.assign(seo, { state: 'review' }) }, who || 'seo-disc');
  await setJson(GKey, { postId: post.id, parts: [part.id], at: core.nowIso() });
  return { postId: post.id, updated: !!existing, live: !!(existing && existing.status === 'live'), n: list.length };
}

module.exports = { fixHeads, discFilms, coverStart, coverRun, coverCheck, fromDisc, liveViews, TITLE, kindOf, PERIODS, KINDS, windowOf, pick, body, write, start, jobRun, list, featuredHtml };
