'use strict';
/*
 * 📣→📝 Discovery post → SEO blog article (HQ → 📣 Discovery posts → "📝 Make a blog post").
 * ONE article per category / city / title (Part I, II, III… all grow the same article — Google prefers one complete page),
 * written by the AI from the businesses' OWN listing facts only. New articles wait in 📝 SEO Blog for approval; an article
 * that's already live is updated in place with the new businesses (admins get an email).
 *
 *   hq/seo/disc/<group>   { postId, parts: [discovery part ids], at }
 * Runs in the background writer (seoblog-background) — seoblog.startDisc() / jobRun() call run().
 */
const core = require('./core');
const { HttpError, getJson, setJson } = core;
const apppub = require('./apppub');

const GK = g => `hq/seo/disc/${core.enc(g)}`;
const slugify = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const str = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

async function parts() { return require('./discovery').list(); }
async function dirData() { return require('./handlers/dirsite')._t.data(); }

// which article a part belongs to
function groupOf(p, D) {
  const kind = p.kind || '';
  if (kind === 'market') return { key: 'market', phrase: 'nigerian products to buy in the uk', label: 'Nigerian products' };
  if (kind === 'events') { const m = String(p.createdAt || core.nowIso()).slice(0, 7); return { key: 'events:' + m, phrase: 'nigerian events in the uk', label: 'Nigerian events', month: m }; }
  if (kind === 'city' && p.city) return { key: 'city:' + slugify(p.city), phrase: `nigerian businesses in ${String(p.city).toLowerCase()}`, label: `Nigerian businesses in ${p.city}` };
  if (!kind && p.cat) { const c = D.cats.get(p.cat); const n = c ? c.name : p.cat; return { key: 'cat:' + p.cat, phrase: `nigerian ${String(n).toLowerCase()} in the uk`, label: `Nigerian ${n} in the UK`, dirCat: c ? p.cat : '' }; }
  const t = [p.l1, p.l2].filter(Boolean).join(' ').trim() || 'Nigerian businesses in the UK';
  return { key: 'gen:' + slugify(t), phrase: t.toLowerCase(), label: t };
}

// the facts the AI may use — straight from the listings / products / events
async function facts(items, kind, D) {
  if (kind === 'market') {
    const all = await require('./discovery').mktList();
    return items.map(it => { const m = all.find(x => x.id === it.pid) || {}; return { key: it.pid, name: m.name || it.prod || '', business: m.business || it.name || '', price: m.price || it.price || '', category: m.category || '', link: m.url ? (/^https?:/.test(m.url) ? m.url : core.siteBase() + m.url) : '', instagram: it.handle || '' }; }).filter(x => x.name);
  }
  if (kind === 'events') {
    const live = (await apppub.list()).filter(p => p.kind === 'event' && p.status === 'live');
    return items.filter(it => /^a:/.test(it.eid || '')).map(it => { const e = live.find(p => 'a:' + p.id === it.eid); if (!e) return null;
      return { key: it.eid, name: e.title, date: e.eventDate, time: e.eventTime || '', where: e.location || '', about: str(e.body, 500), link: e.link || `${core.siteBase()}/events`, instagram: it.handle || '' }; }).filter(Boolean);
  }
  return items.map(it => { const b = D.items.find(x => x.slug === it.slug); if (!b) return null;
    return { key: b.slug, name: b.name, category: (b._cat && b._cat.name) || b.cat || '', town: String(b.loc || '').split(',')[0].trim() || 'UK',
      about: str(b.long || b.desc, 700), services: str(Array.isArray(b.lines) ? b.lines.join(', ') : b.lines || b.text || '', 300), instagram: b.ig || it.handle || '',
      checkedByAuntieTobi: !!b.verified, link: `${core.siteBase()}/biz/${encodeURIComponent(b.slug)}` }; }).filter(Boolean);
}

async function write(g, kind, list) {
  const what = kind === 'market' ? 'product' : kind === 'events' ? 'event' : 'business';
  const settingsAi = await core.getSettings(), gen = require('./generate');
  const msgs = [
    { role: 'system', content: `You write for Auntie Tobi — a warm, trusted UK guide and business directory for Nigerians living in the UK.
Write a helpful round-up article: "${g.label}". It must help people who search Google for "${g.phrase}".
STRICT RULES:
- Use ONLY the FACTS given for each ${what}. Never invent prices, awards, years in business, reviews, quotes, opening hours, delivery areas or services. If something isn't given, leave it out.
- Tips and FAQ answers are general, common-sense advice (no figures, no claims about a particular ${what}).
- Warm, trustworthy, UK English, not salesy. Around ${Math.min(1600, 300 + list.length * 110)} words.
FORMAT (plain text, exactly like this):
- First line: a heading in CAPITALS with one emoji.
- Then 2–3 short sentences that use the search phrase naturally.
- Then one numbered section per ${what}, in the order given, heading on its own line like "⭐ 1. <name> — <town or short description>", then 2–4 short sentences from the facts. End EVERY section with a line that is exactly "[[LINK:<key>]]" (the key given in the facts).
- Then a section "💡 Tips for choosing ${kind === 'events' ? 'an event' : kind === 'market' ? 'Nigerian products online' : 'a ' + (g.label.replace(/^Nigerian\s+/i, 'Nigerian ').replace(/ in .*/i, '').toLowerCase())}" with "• " bullet lines.
- Then "❓ Frequently Asked Questions": 3–4 questions, each on its own line ending with "?", answered on the next line.
- End with a line "---", then "💚 Auntie Tobi Says" and one warm sentence.
Return ONLY JSON: {"title": string (starts with one emoji, max 90 characters, includes the search phrase idea, NO number of businesses — the article grows over time), "summary": string (1–2 sentences), "body": string, "metaTitle": string (45–58 characters, no emoji), "metaDesc": string (135–155 characters)}` },
    { role: 'user', content: `FACTS (${list.length} ${what}s):\n` + JSON.stringify(list.map(x => Object.assign({}, x, { link: undefined })), null, 1) },
  ];
  const out = await gen.callModel(msgs, 6000, settingsAi, { json: true, raw: true });
  gen.addGlobal(core.monthKey(), { cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settingsAi).catch(() => {});
  let j; try { j = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (_) { try { j = JSON.parse(require('jsonrepair').jsonrepair(String(out.text))); } catch (__) { throw new Error('The AI reply came back garbled — please try again.'); } }
  if (!j.title || !j.body) throw new Error('The AI couldn’t write that just now — please try again.');
  // our own links (never the AI's): their Auntie Tobi page + Instagram
  let body = String(j.body).replace(/\[\[LINK:([^\]]+)\]\]/g, (m, key) => {
    const f = list.find(x => x.key === key.trim()); if (!f) return '';
    return [`🔗 ${kind === 'events' ? 'Event details' : kind === 'market' ? 'See it on the Auntie Tobi Marketplace' : 'See ' + f.name + ' on Auntie Tobi'}: ${f.link}`, f.instagram ? `📸 Instagram: https://www.instagram.com/${f.instagram.replace(/^@/, '')}/` : ''].filter(Boolean).join('\n');
  });
  return { title: str(j.title, 160), summary: str(j.summary, 400), body: body.slice(0, 20000), metaTitle: str(j.metaTitle, 70).replace(/^[^\p{L}\p{N}]+/u, ''), metaDesc: str(j.metaDesc, 170) };
}

// up to 6 photos of the businesses for the article's gallery
async function gallery(list, kind) {
  if (kind) return [];
  const out = [];
  for (const f of list) {
    if (out.length >= 6) break;
    const rec = await getJson('bizimg/' + f.key).catch(() => null);
    if (rec && /^data:image\//.test(rec.dataUrl || '') && rec.dataUrl.length < 2.5 * 1024 * 1024) out.push({ imgId: await require('./eventsub').saveImage(rec.dataUrl), cap: f.name });
  }
  return out;
}

async function run(partId, who) {
  const all = await parts(), part = all.find(p => p.id === partId); if (!part) throw new Error('That discovery post is no longer saved.');
  const D = await dirData(), g = groupOf(part, D), kind = part.kind === 'market' || part.kind === 'events' ? part.kind : '';
  const rec = (await getJson(GK(g.key)).catch(() => null)) || { parts: [] };
  const posts = await apppub.list(), existing = rec.postId && posts.find(p => p.id === rec.postId);
  const ids = [...new Set((existing ? rec.parts : []).concat(partId))];
  // every business from every part of this group, once each (in the order they were posted)
  const seen = new Set(), items = [];
  for (const id of ids) { const p = all.find(x => x.id === id); if (!p) continue; for (const it of p.items || []) { const k = it.slug || it.pid || it.eid; if (k && !seen.has(k)) { seen.add(k); items.push(it); } } }
  const list = await facts(items, kind, D);
  if (!list.length) throw new Error(kind === 'events' ? 'None of these events are live in the app yet.' : 'None of these businesses are showing on the directory.');
  const d = await write(g, kind, list);
  const gal = await gallery(list, kind);
  const seo = { phrase: g.phrase, metaTitle: d.metaTitle, metaDesc: d.metaDesc, faq: require('./appai').faqOf(d.body), dirCat: g.dirCat || '', checkedAt: core.dayKey() };
  let post;
  if (existing) {
    post = await apppub.save({ id: existing.id, kind: 'article', reviewed: false, title: d.title, summary: d.summary, body: d.body, gallery: gal.length ? gal : existing.gallery || [], seo: Object.assign({}, existing.seo || {}, seo) }, who || 'seo-disc');
  } else {
    let imgId = '';
    try { const pic = await require('./eventmedia').makePicture({ kind: 'article', style: 'seo', title: d.title, body: d.summary, sections: [] }); if (pic && String(pic).length < 3.4 * 1024 * 1024) imgId = await require('./eventsub').saveImage(pic); }
    catch (e) { console.log('[discblog] no cover:', e && e.message); }
    post = await apppub.save({ kind: 'article', reviewed: false, title: d.title, summary: d.summary, body: d.body, category: kind === 'events' ? 'Lifestyle' : 'Business', imgId, gallery: gal, status: 'hidden', app: false,
      seo: Object.assign(seo, { state: 'review' }) }, who || 'seo-disc');
  }
  // 📣 each business's timeline in the Business directory (once per business)
  const logged = new Set(existing ? rec.logged || [] : []), fresh = list.filter(f => !logged.has(f.key));
  await setJson(GK(g.key), { postId: post.id, parts: ids, logged: [...logged, ...fresh.map(f => f.key)], at: core.nowIso() });
  const invites = require('./invites'), url = `${core.siteBase()}/articles/${encodeURIComponent(post.slug)}`;
  if (!kind) for (const f of fresh) await invites.act(f.key, 'log', { text: `📝 In the blog article "${d.title}"${existing && existing.status === 'live' ? ' — ' + url : ' (waiting for approval)'}` }).catch(() => {});
  const live = existing && existing.status === 'live';
  await core.sendEmail(core.adminEmails(), live ? `📝 Article updated: ${d.title}` : `📝 New article ready to check: ${d.title}`,
    `${live ? `The live article now includes the businesses from the new discovery post (${list.length} in total)` : 'A blog article made from a discovery post is ready for you to read, tweak and publish'}:\n\n${d.title}\n${d.summary}\n\n${live ? url : core.siteBase() + '/hq.html#seo'}\n\n— Auntie Tobi HQ`).catch(() => {});
  return { postId: post.id, updated: !!existing, live: !!live, n: list.length };
}

// for HQ's Discovery page: which parts already have an article (and whether it's live)
async function status() {
  const all = await parts(), D = await dirData(), posts = await apppub.list(), out = {};
  const cache = {};
  for (const p of all) {
    const g = groupOf(p, D);
    if (!(g.key in cache)) cache[g.key] = await getJson(GK(g.key)).catch(() => null);
    const rec = cache[g.key], post = rec && posts.find(x => x.id === rec.postId);
    out[p.id] = { group: g.label, has: !!post, inIt: !!(post && rec.parts.includes(p.id)), live: !!(post && post.status === 'live'), slug: post ? post.slug : '' };
  }
  return out;
}

module.exports = { run, status, groupOf };
