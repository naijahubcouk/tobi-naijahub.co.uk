'use strict';
/*
 * Auntie Tobi HQ — "Publish to App". Updates, articles and events written in HQ and shown in the main app.
 * Written only through studio-hq (HQ sign-in). Read publicly through app-content (live items only).
 *
 *   hq/app-posts   { items: { <id>: post } }
 *
 * post: { id, kind, title, emoji, body, html, summary, category, link, linkText, imgId (event flyer or post image),
 *         showUntil, eventDate, eventTime, location, status, slug, publishedAt, createdAt, updatedAt, by }
 * kind:   update | article | event
 * status: live | hidden
 * rv / rvBy: ✅ when someone in HQ last checked it ('' = not reviewed). A person saving the post's content in HQ
 *   (an email address as `by`) counts as reviewing it; anything written or changed by the automatic writers/finder
 *   or by the business owner is "not reviewed" until ticked or edited in HQ. { reviewed: true|false } sets it directly.
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, cas, getJson, cleanText } = core;

const KEY = 'hq/app-posts';
const KINDS = ['update', 'article', 'event'];
const CONTENT = ['title', 'body', 'summary', 'eventDate', 'eventTime', 'location', 'link', 'imgId', 'gallery', 'category'];   // changing these = an edit
// Article categories — must match the blog's own categories exactly (never invent new ones).
const DEADLINES = 'Important Deadlines';   // ⏰ articles with a deadline date: listed soonest first, off the list once it has passed
const CATEGORIES = ['News', DEADLINES, 'Immigration', 'Money', 'Housing', 'Lifestyle', 'Business', 'Did You Know', 'Travel', 'Family', 'Health', 'Education', 'Food', 'Jobs'];
const MAX_ITEMS = 1000;   // raised from 500 when the 🔎 Daily Event Finder started adding events every day
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const newId = () => `a${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
const multi = (s, n) => String(s || '').replace(/\r/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, n);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cleanEmail = e => { e = String(e || '').trim().toLowerCase(); return /^[^\s@<>"',;]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,24}$/.test(e) ? e : ''; };
const EMAIL_RE = /[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,24}/gi;
const cleanUrl = u => { u = String(u || '').trim(); return /^https?:\/\/[^\s"'<>]{3,500}$/i.test(u) ? u : ''; };

// Plain text → safe HTML (articles, news, updates). Written to work with how Auntie Tobi articles are laid out:
//  • **bold**, links, blank line = new paragraph
//  • "• " / "- " bullets; "1. " numbered steps (a step's first sentence is shown in bold)
//  • headings: a short line ending in "?" or ":", or an emoji + number line like "🛂 1. What Is Earned Settlement?"
//  • a longer single-sentence line ending in "?" = an FAQ question
//  • an ALL-CAPS line = a bold subtitle
//  • table: 2+ lines with "|" between the columns (first line = headings)
//  • boxes: "Important:", "Please note:", "Note:", "Warning:", "Auntie Tobi reminder:", "Auntie Tobi Tip:", "The key change:", "Key point:"
//  • "💚 Auntie Tobi Says" … a green box (until "---", the 📌/📤/📲/👇🏾 lines or the end)
//  • "📌 / 📤 / 📲 / 👇🏾 …" lines = the closing call-to-action; "Last fact-checked…" = small grey note; "---" = a line
//  • "Label: text" (a label of up to 5 words) = bold label
const BOXES = [[/^(important|warning)$/i, 'warn'], [/^(please note|note)$/i, 'note'], [/^auntie tobi (reminder|tip)$/i, 'tobi'], [/^(the key change|key change|key point|in short)$/i, 'key']];
const EMOJI_START = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]️?⃣)/u;
const CTA = /^(?:📌|📤|📲|👇|🔔|📣|💬)/u;
function toHtml(text) {
  const link = s => s.replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\//, '')}</a>`);
  const inline = s => link(esc(s)).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const plain = s => s.replace(/\*\*/g, '').trim();
  const out = [];
  let list = null, ordered = false, start = 1, table = null, says = null, faq = false;
  const LEADIN = /\b(includes?|including|are|is|was|were|for|between|who|which|that|to|of|as|like|following|these|this|below|here|such as|with|by|from|need|needs|said|says)\s*:$/i;
  const push = h => (says ? says : out).push(h);
  const step = li => { const m = /^(?:\*\*)?([^.!?]{3,70}[.!?:])(?:\*\*)?\s+(\S.*)$/.exec(li); return m && !/\*\*/.test(m[1]) ? `<strong>${inline(m[1])}</strong> ${inline(m[2])}` : inline(li); };
  const flushList = () => { if (list) { push(ordered ? `<ol${start > 1 ? ` start="${start}"` : ''}>${list.map(li => `<li>${step(li)}</li>`).join('')}</ol>` : `<ul>${list.map(li => `<li>${inline(li)}</li>`).join('')}</ul>`); list = null; } };
  const flushTable = () => {
    if (!table) return;
    if (table.length < 2) { table.forEach(l => push(`<p>${inline(l)}</p>`)); table = null; return; }
    const rows = table.map(l => l.replace(/^\||\|$/g, '').split('|').map(c => c.trim())).filter(r => !r.every(c => /^:?-{2,}:?$/.test(c) || !c));
    const n = Math.max(...rows.map(r => r.length));
    const cell = (t, c) => `<${t}>${inline(c || '')}</${t}>`;
    push(`<div class="at-tbl"><table><thead><tr>${Array.from({ length: n }, (_, i) => cell('th', rows[0][i])).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${Array.from({ length: n }, (_, i) => cell('td', r[i])).join('')}</tr>`).join('')}</tbody></table></div>`);
    table = null;
  };
  const flush = () => { flushList(); flushTable(); };
  const endSays = () => { if (says) { flush(); out.push(`<div class="at-says">${says.join('')}</div>`); says = null; } };
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) { flushTable(); continue; }   // a blank line between numbered steps keeps them in one list
    if (/\|/.test(line) && !/https?:\/\/\S*\|/.test(line) && line.split('|').filter(c => c.trim()).length >= 2) { flushList(); (table = table || []).push(line); continue; }
    flushTable();
    const b = /^(?:([•\-*–])|(\d+)[.)])\s+(.*)$/.exec(line);
    if (b && !/^[-–]{3,}$/.test(line)) { const num = !!b[2]; if (list && num !== ordered) flushList(); if (!list) { ordered = num; start = num ? parseInt(b[2], 10) || 1 : 1; } (list = list || []).push(b[3]); continue; }
    flushList();
    const t = plain(line);
    if (/^[-–—_*]{3,}$/.test(t)) { faq = false; if (says) endSays(); else out.push('<hr>'); continue; }
    if (/^💚\s*Auntie Tobi (Says|Recommends):?$/iu.test(t)) { endSays(); faq = false; says = [`<h3>${inline(t.replace(/:$/, ''))}</h3>`]; continue; }
    if (CTA.test(t)) { endSays(); out.push(`<p class="at-cta">${inline(line)}</p>`); continue; }
    if (/^(last (fact-)?checked|last updated|this (article|post|guide) (provides|gives|is) general information)/i.test(t)) { endSays(); out.push(`<p class="at-fact">${inline(line)}</p>`); continue; }
    if (/^sources?:$/i.test(t)) { endSays(); }
    const box = /^(?:💚\s*|⚠️\s*|📝\s*)?([A-Za-z][A-Za-z ]{2,24}):\s+(\S.*)$/u.exec(t);
    const kind = box && (BOXES.find(([re]) => re.test(box[1].trim())) || [])[1];
    if (kind) { push(`<div class="at-call at-${kind}"><strong>${inline(line.replace(/\*\*/g, '').slice(0, line.replace(/\*\*/g, '').indexOf(':') + 1))}</strong> ${inline(box[2])}</div>`); continue; }
    const words = t.replace(/[^\p{L}\p{N}\s]/gu, '').trim();
    if (t.length >= 12 && t.length <= 140 && /\p{L}/u.test(t) && words === words.toUpperCase() && /[A-Z]{3}/.test(words)) { push(`<p class="at-kicker">${inline(t)}</p>`); continue; }
    const question = t.length <= 140 && /\?$/.test(t) && !/[.!?]\s/.test(t.slice(0, -1)) && !/https?:/.test(t);
    if (faq && question) { push(`<h4 class="at-q">${inline(t)}</h4>`); continue; }
    const heading = (t.length <= 110 && EMOJI_START.test(t) && /^\S+\s*\d{1,2}[.)]\s+\S/u.test(t)) || (t.length <= 60 && /[?:]$/.test(t) && !/https?:/.test(t) && !LEADIN.test(t));
    if (heading) { faq = /question|faq/i.test(t); push(`<h3>${inline(t.replace(/:$/, ''))}</h3>`); continue; }
    if (question) { push(`<h4 class="at-q">${inline(t)}</h4>`); continue; }
    if (/:$/.test(t) && t.length <= 160) { push(`<p class="at-lead">${inline(line)}</p>`); continue; }
    const lab = /^([A-Z][\p{L}'’ -]{1,40}):\s+(\S.*)$/u.exec(t);
    if (lab && lab[1].trim().split(/\s+/).length <= 5 && !/https?$/i.test(lab[1])) { push(`<p><strong>${inline(lab[1])}:</strong> ${inline(lab[2])}</p>`); continue; }
    push(`<p>${inline(line)}</p>`);
  }
  flush(); endSays();
  return out.join('');
}

function slugify(title, taken) {
  const base = String(title || 'post').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase()
    .replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post';
  let s = `at-${base}`, n = 2;
  while (taken.has(s)) s = `at-${base}-${n++}`;
  return s;
}

function cleanSeo(x) {
  if (!x || typeof x !== 'object') return null;
  return { phrase: cleanText(x.phrase, 120), metaTitle: cleanText(x.metaTitle, 70), metaDesc: cleanText(x.metaDesc, 170),
    dirCat: /^[a-z0-9-]{1,80}$/.test(String(x.dirCat || '')) ? x.dirCat : '', biz: /^[a-z0-9][a-z0-9-]{0,100}$/.test(String(x.biz || '')) ? x.biz : '',
    faq: (Array.isArray(x.faq) ? x.faq : []).slice(0, 8).map(f => ({ q: cleanText(f && f.q, 200), a: cleanText(f && f.a, 600) })).filter(f => f.q && f.a),
    state: ['review', 'live'].includes(x.state) ? x.state : 'live', topicId: cleanText(x.topicId, 40), checkedAt: isDay(String(x.checkedAt || '').slice(0, 10)) ? String(x.checkedAt).slice(0, 10) : '',
    bizEditedAt: /^\d{4}-\d{2}-\d{2}T/.test(String(x.bizEditedAt || '')) ? String(x.bizEditedAt).slice(0, 30) : '',
    ...(x.nolly && typeof x.nolly === 'object' ? { nolly: { kind: ['top', 'trending', 'choice'].includes(x.nolly.kind) ? x.nolly.kind : x.nolly.kind === 'watched' ? 'trending' : 'top', period: ['week', 'month', 'year', 'all'].includes(x.nolly.period) ? x.nolly.period : 'year', ...(/^[a-z0-9]{6,40}$/.test(String(x.nolly.disc || '')) ? { disc: x.nolly.disc } : {}) } } : {}) };   // 🎬 a Nollywood guide (31 Dec 2026)
}
function clean(raw, prev) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const p = prev || {};
  const has = k => raw[k] !== undefined;
  const kind = KINDS.includes(raw.kind) ? raw.kind : (p.kind || 'update');
  const out = {
    kind,
    title: has('title') ? cleanText(raw.title, 160) : (p.title || ''),
    emoji: has('emoji') ? cleanText(raw.emoji, 8) : (p.emoji || ''),
    body: has('body') ? multi(raw.body, 20000) : (p.body || ''),
    summary: has('summary') ? cleanText(raw.summary, 400) : (p.summary || ''),
    category: has('category') ? (CATEGORIES.includes(raw.category) ? raw.category : 'News') : (p.category || 'News'),
    link: has('link') ? cleanUrl(raw.link) : (p.link || ''),
    linkText: has('linkText') ? cleanText(raw.linkText, 40) : (p.linkText || ''),
    showUntil: has('showUntil') ? (isDay(raw.showUntil) ? raw.showUntil : '') : (p.showUntil || ''),
    eventDate: has('eventDate') ? (isDay(raw.eventDate) ? raw.eventDate : '') : (p.eventDate || ''),
    eventTime: has('eventTime') ? cleanText(raw.eventTime, 60) : (p.eventTime || ''),
    location: has('location') ? cleanText(raw.location, 120) : (p.location || ''),
    status: has('status') ? (raw.status === 'hidden' ? 'hidden' : 'live') : (p.status || 'live'),
    featured: kind === 'event' ? (has('featured') ? !!raw.featured : !!p.featured) : false,   // ⭐ shown on Home, Links and business pages
    // 📧 organiser's email — HQ only, never in the public feed
    orgEmail: kind === 'event' ? (has('orgEmail') ? cleanEmail(raw.orgEmail) : (p.orgEmail || '')) : '',
    deadline: kind === 'article' && (has('category') ? raw.category : p.category) === DEADLINES ? (has('deadline') ? (isDay(raw.deadline) ? raw.deadline : '') : (p.deadline || '')) : '',
    src: has('src') ? cleanText(raw.src, 20) : (p.src || ''),   // which automatic writer made it (e.g. 'uk-news' — 📰 Daily UK News)
    imgId: has('imgId') ? (/^e[a-z0-9]{6,30}$/.test(String(raw.imgId)) ? String(raw.imgId) : '') : (p.imgId || ''),
    // 📝 SEO Blog articles (seoblog.js): search phrase, Google title/description, FAQ, related directory category
    seo: kind === 'article' ? (has('seo') ? cleanSeo(raw.seo) : (p.seo || null)) : null,
    // 📱 false = website only (www.auntietobi.co.uk/articles), not in the app's feed
    app: kind === 'article' ? (has('app') ? raw.app !== false : p.app !== false) : true,
    // 📷 extra photos shown as a gallery on the website article (up to 6, each with an optional caption)
    gallery: kind === 'article' ? (has('gallery') ? (Array.isArray(raw.gallery) ? raw.gallery : []).filter(g => g && /^e[a-z0-9]{6,30}$/.test(String(g.imgId))).slice(0, 6).map(g => ({ imgId: String(g.imgId), cap: cleanText(g.cap, 120) })) : (p.gallery || [])) : [],
  };
  if (!out.title) throw new HttpError(400, 'title_required', 'Please add a title.');
  if (!out.body && kind !== 'event') throw new HttpError(400, 'body_required', 'Please add the message.');
  if (kind === 'event' && !out.eventDate) throw new HttpError(400, 'date_required', 'Please add the event date.');
  if (!out.summary) out.summary = out.body.replace(/\*\*/g, '').split('\n').map(s => s.trim()).filter(Boolean).join(' ').slice(0, 220);
  out.html = toHtml(out.body);
  return out;
}

async function load() { return (await getJson(KEY)) || { items: {} }; }
function sorted(items) { return Object.values(items).sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt))); }
async function list() { await onceDeadlines(); return sorted((await load()).items); }

async function save(raw, by) {
  let saved;
  await cas(KEY, cur => {
    cur = cur || { items: {} };
    const id = raw && raw.id && cur.items[raw.id] ? raw.id : null;
    const prev = id ? cur.items[id] : null;
    if (!prev && Object.keys(cur.items).length >= MAX_ITEMS) throw new HttpError(400, 'full', 'Too many app posts — delete some old ones first.');
    const now = core.nowIso();
    const c = clean(raw, prev);
    const taken = new Set(Object.values(cur.items).filter(x => x.id !== id).map(x => x.slug));
    saved = { ...(prev || {}), ...c, id: id || newId(), updatedAt: now, by: by || '' };
    // ✅ reviewed?
    const human = /@/.test(String(by || ''));
    const touched = CONTENT.some(k => raw[k] !== undefined && (!prev || JSON.stringify(c[k]) !== JSON.stringify(prev[k]) || human));
    if (raw.reviewed === true || raw.reviewed === false) { saved.rv = raw.reviewed ? now : ''; saved.rvBy = raw.reviewed ? (by || '') : ''; }
    else if (human && (!prev || touched || raw.publishNow)) { saved.rv = now; saved.rvBy = by; }
    else if (!human && (!prev || touched)) { saved.rv = ''; saved.rvBy = ''; }
    if (!prev) { saved.createdAt = now; saved.publishedAt = now; saved.slug = slugify(c.title, taken); }
    else if (raw.publishNow) saved.publishedAt = now;   // 📝 an approved SEO draft goes out dated today
    cur.items[saved.id] = saved;
    return cur;
  });
  return saved;
}

async function remove(id) {
  let gone = false;
  await cas(KEY, cur => {
    if (!cur || !cur.items[id]) return undefined;
    delete cur.items[id]; gone = true;
    return cur;
  });
  if (!gone) throw new HttpError(404, 'not_found', 'That post no longer exists.');
  return true;
}

// What the public app sees: live posts only; updates past their "show until" day and events that have
// already happened are left out automatically (UK days).
// one-off: only the African Summit event is Featured (any other "Summit" event is unticked). Seun can change it in HQ afterwards.
async function onceFeature() {
  if (await getJson('app/once-african-summit').catch(() => null)) return;
  await cas(KEY, cur => { if (!cur || !cur.items) return undefined; let n = 0; for (const p of Object.values(cur.items)) if (p.kind === 'event' && /summit/i.test(p.title)) { const on = /african/i.test(p.title) && p.status === 'live'; if (!!p.featured !== on) { p.featured = on; n++; } } return n ? cur : undefined; }).catch(() => {});
  await core.setJson('app/once-african-summit', { at: core.nowIso() }).catch(() => {});
}
// one-off (Nov 2026): the app no longer has an Updates tab — live updates become ⏰ Important Deadlines articles
// (their "show until" date becomes the deadline; same slug, so old links keep working)
async function onceDeadlines() {
  if (await getJson('app/once-updates-to-deadlines').catch(() => null)) return;
  const today = core.dayKey();
  await cas(KEY, cur => {
    if (!cur || !cur.items) return undefined; let n = 0;
    for (const p of Object.values(cur.items)) {
      if (p.kind !== 'update' || p.status !== 'live' || (p.showUntil && p.showUntil < today)) continue;
      p.kind = 'article'; p.category = DEADLINES; p.deadline = p.showUntil || ''; p.movedFromUpdate = true; n++;
    }
    return n ? cur : undefined;
  }).catch(() => {});
  await core.setJson('app/once-updates-to-deadlines', { at: core.nowIso() }).catch(() => {});
}
// 📲 the closing line now points to the WhatsApp Channel (older articles said "check our Instagram Stories regularly")
const WA_CHANNEL = 'https://whatsapp.com/channel/0029VbE21JgE50Un7MSnm50e';
function closing(html) {
  return String(html || '').replace(/(visit the Auntie Tobi App,?\s+and\s+)check our Instagram Stories( regularly)?/gi, `$1<a href="${WA_CHANNEL}" target="_blank" rel="noopener">join our WhatsApp Channel</a>`)
    // 🔗 "join our WhatsApp Channel" in any article becomes a link to the channel (words already inside a link are left alone)
    .replace(/(<a\b[^>]*>[\s\S]*?<\/a>)|(<[^>]*>)|(join our WhatsApp Channel)/gi, (m, link, tag, words) => (words ? `<a href="${WA_CHANNEL}" target="_blank" rel="noopener">${words}</a>` : m));
}
// 🧮 ILR articles point to the ILR checker (auntietobi.co.uk/ilr-checker), just after the first paragraph (2 Jan 2027)
const ILR_RE = /\b(ILR|indefinite leave to remain|settlement|settle in the UK|skilled worker visa)\b/i;
const ILR_BOX = '<div class="at-ilr" style="margin:18px 0;padding:16px 18px;border-radius:16px;background:#0F1E36;color:#fff">' +
  '<div style="font-size:12px;font-weight:800;letter-spacing:.6px;color:#F2D27A;text-transform:uppercase">🧮 Free checker</div>' +
  '<div style="font-size:18px;font-weight:800;margin:4px 0 6px;line-height:1.25">ILR changes: will you need 5 years or 10?</div>' +
  '<div style="font-size:14.5px;color:#C9D3E3;margin-bottom:12px">Check your route, work out when you can apply, and use our ILR checklist.</div>' +
  '<a href="https://auntietobi.co.uk/ilr-checker" style="display:inline-block;background:#057A44;color:#fff;border-radius:999px;padding:10px 18px;font-weight:800;text-decoration:none">Take the checker →</a></div>';
function withIlr(p) {
  try {
    if (!p || p.kind !== 'article' || /class="at-ilr"/.test(p.html || '')) return p;
    if (!ILR_RE.test([p.title, p.seo && p.seo.phrase].filter(Boolean).join(' '))) return p;
    const h = String(p.html || ''), i = h.indexOf('</p>');
    return Object.assign({}, p, { html: i >= 0 ? h.slice(0, i + 4) + ILR_BOX + h.slice(i + 4) : ILR_BOX + h });
  } catch (e) { return p; }
}

async function publicFeed() {
  await onceFeature();
  const today = core.dayKey();
  const all = (await list()).filter(p => p.status === 'live');
  const pick = p => ({ id: p.id, kind: p.kind, slug: p.slug, title: p.title, emoji: p.emoji, html: closing(p.html), summary: p.summary,
    category: p.category, link: p.link, linkText: p.linkText, showUntil: p.showUntil, eventDate: p.eventDate,
    eventTime: p.eventTime, location: p.location, deadline: p.deadline || '', imgId: p.imgId || '', featured: !!p.featured, publishedAt: p.publishedAt, updatedAt: p.updatedAt,
    ...(p.seo ? { seo: { metaTitle: p.seo.metaTitle, metaDesc: p.seo.metaDesc, faq: p.seo.faq, dirCat: p.seo.dirCat, biz: p.seo.biz || '', checkedAt: p.seo.checkedAt } } : {}),
    ...(p.kind === 'article' && p.app === false ? { app: false } : {}),
    ...(p.gallery && p.gallery.length ? { gallery: p.gallery } : {}) });
  // ⭐ Moving-to guides: that city's Featured businesses as recommendations (or the directory link), always current
  let mv = null, D = null; try { mv = require('./movingto'); D = await require('./handlers/dirsite')._t.data(); } catch (_) { mv = null; }
  // 🏆 live YouTube views for Most watched Nollywood guides (only loaded when there is one)
  const isNolly = p => p.kind === 'article' && ((p.seo && p.seo.nolly) || /^\W*(Most Watched|Trending) Nollywood Movies on YouTube\b/i.test(String(p.title || '')));
  const NF = all.some(isNolly) ? ((await require('./nolly').films().catch(() => ({}))).items || null) : null;
  const rec = p => withIlr(rec0(p));
  const rec0 = p => {
    if (!mv || p.kind !== 'article') return p;
    try {   // 🛟 one article can never empty the whole feed (31 Dec 2026)
      if (isNolly(p)) { const ng = require('./nollyguide'); const h = ng.liveViews(ng.fixHeads(p.html), NF || {}); return Object.assign({}, p, { html: mv.withRecommend(h, ng.featuredHtml(D)) }); }
      const slug = mv.placeOfPost(p), pl = slug && mv.byslug(slug);
      return pl ? Object.assign({}, p, { html: mv.withRecommend(p.html, mv.recommendHtml(pl, D)) }) : p;
    } catch (e) { console.error('[apppub] recommend box skipped', p.slug, e && e.message); return p; }
  };
  return {
    updates: all.filter(p => p.kind === 'update' && (!p.showUntil || p.showUntil >= today)).map(pick),
    articles: all.filter(p => p.kind === 'article').map(rec).map(pick),
    events: all.filter(p => p.kind === 'event' && p.eventDate >= today).sort((a, b) => a.eventDate.localeCompare(b.eventDate)).map(pick),
    at: core.nowIso(),
  };
}

// 📋 organisers of the events added in HQ (not public submissions) — HQ admin only
async function organisers(submittedAppIds) {
  const skip = new Set(submittedAppIds || []);
  return (await list()).filter(p => p.kind === 'event' && !skip.has(p.id)).sort((a, b) => String(b.eventDate).localeCompare(String(a.eventDate))).map(p => {
    const found = [...new Set((String(p.body || '') + ' ' + String(p.link || '')).match(EMAIL_RE) || [])].map(e => e.toLowerCase()).filter(e => e !== p.orgEmail);
    return { id: p.id, title: p.title, eventDate: p.eventDate, location: p.location || '', link: p.link || '', orgEmail: p.orgEmail || '', found: found.slice(0, 3), status: p.status };
  });
}

module.exports = { withIlr, closing, KINDS, CATEGORIES, DEADLINES, list, save, remove, publicFeed, toHtml, organisers };
