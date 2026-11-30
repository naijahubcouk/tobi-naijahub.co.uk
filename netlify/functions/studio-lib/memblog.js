'use strict';
/*
 * ✍️ Business Club member blog posts.
 * Members write a post in Business Studio and submit it; Auntie Tobi reviews it in HQ and publishes it
 * as an article (Publish to App → app + /articles), with a "Written by" box linking to their business page.
 * One submitted post per member per calendar month (a declined post doesn't use up the month).
 * Nothing is emailed automatically: HQ chooses whether to email the member when publishing / sending back / declining.
 *
 *   hq/memblog  { items: { <id>: post } }
 *   post: { id, email, status: draft|review|changes|published|declined, title, category, body, imgId,
 *           author: { name, about, link }, note, month, appId, slug, createdAt, updatedAt, submittedAt, publishedAt, log[] }
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, cas, getJson } = core;
const apppub = require('./apppub');

const KEY = 'hq/memblog';
const CATS = ['Business', 'Money', 'Lifestyle', 'Food', 'Family', 'Health', 'Education', 'Travel', 'Housing'].filter(c => apppub.CATEGORIES.includes(c));
const MIN_WORDS = 250, MAX_WORDS = 2000;
const SITE = 'https://www.auntietobi.co.uk';
const STATUS = { draft: '📝 Draft', review: '⏳ Waiting for review', changes: '✏️ Changes needed', published: '✅ Published', declined: '❌ Not published' };

const newId = () => 'mb' + crypto.randomBytes(6).toString('hex');
const words = s => String(s || '').replace(/\*\*/g, '').split(/\s+/).filter(Boolean).length;
const one = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const multi = (v, n) => String(v == null ? '' : v).replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
function cleanLink(v) {
  const s = one(v, 300); if (!s) return '';
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; }
}

async function load() { return (await getJson(KEY)) || { items: {} }; }
function mineOf(all, email) { return Object.values(all.items).filter(p => p.email === email).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))); }
// a month is used by any post submitted that month that wasn't declined
function usedThisMonth(all, email, exceptId) { const m = core.monthKey(); return Object.values(all.items).some(p => p.email === email && p.id !== exceptId && p.month === m && p.status !== 'declined' && p.status !== 'draft'); }
function nextMonthName() { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + 1); return d.toLocaleDateString('en-GB', { month: 'long', timeZone: 'Europe/London' }); }
function pub(p) { return { id: p.id, status: p.status, statusText: STATUS[p.status], title: p.title, category: p.category, body: p.body, imgId: p.imgId || '', author: p.author, note: p.note || '', link: p.slug ? `${SITE}/articles/${p.slug}` : '', updatedAt: p.updatedAt, submittedAt: p.submittedAt || '', publishedAt: p.publishedAt || '' }; }

async function authorDefaults(email) {
  const prof = (await getJson(`profiles/${core.enc(email)}`).catch(() => null)) || {};
  return { name: one(prof.businessName, 80), about: '', link: prof.listingSlug ? `${SITE}/biz/${prof.listingSlug}` : '' };
}

// ── member side (Business Studio) ──
async function mine(email) {
  const all = await load();
  return { items: mineOf(all, email).map(pub), canSubmit: !usedThisMonth(all, email), nextMonth: nextMonthName(), categories: CATS, minWords: MIN_WORDS, maxWords: MAX_WORDS, author: await authorDefaults(email) };
}

function cleanPost(raw) {
  raw = raw || {};
  const a = raw.author || {};
  return {
    title: one(raw.title, 120),
    category: CATS.includes(raw.category) ? raw.category : 'Business',
    body: multi(raw.body, 16000),
    imgId: /^e[a-z0-9]{6,30}$/.test(String(raw.imgId || '')) ? String(raw.imgId) : '',
    author: { name: one(a.name, 80), about: one(a.about, 240), link: cleanLink(a.link) },
  };
}

async function save(email, raw) {
  const c = cleanPost(raw);
  if (!c.title) throw new HttpError(400, 'invalid', 'Please add a title.');
  let out;
  await cas(KEY, cur => {
    cur = cur || { items: {} };
    const now = core.nowIso(), id = raw && raw.id;
    let p = id ? cur.items[id] : null;
    if (id && (!p || p.email !== email)) throw new HttpError(404, 'not_found', 'That post wasn’t found.');
    if (p && !['draft', 'changes'].includes(p.status)) throw new HttpError(400, 'locked', p.status === 'review' ? 'This post is waiting for review, so it can’t be changed right now.' : 'This post can’t be changed any more.');
    if (!p) {
      if (mineOf(cur, email).filter(x => x.status === 'draft').length >= 5) throw new HttpError(400, 'full', 'You already have 5 drafts — finish or delete one first.');
      p = { id: newId(), email, status: 'draft', createdAt: now, log: [] };
    }
    Object.assign(p, c, { updatedAt: now });
    cur.items[p.id] = p; out = p;
    return cur;
  });
  return { item: pub(out) };
}

async function submit(email, id) {
  let out;
  await cas(KEY, cur => {
    const p = cur && cur.items[id];
    if (!p || p.email !== email) throw new HttpError(404, 'not_found', 'That post wasn’t found.');
    if (!['draft', 'changes'].includes(p.status)) throw new HttpError(400, 'locked', 'This post has already been sent.');
    if (!p.title) throw new HttpError(400, 'invalid', 'Please add a title.');
    const w = words(p.body);
    if (w < MIN_WORDS) throw new HttpError(400, 'short', `Your post is ${w} word${w === 1 ? '' : 's'} — please write at least ${MIN_WORDS}.`);
    if (w > MAX_WORDS) throw new HttpError(400, 'long', `Your post is ${w} words — please keep it under ${MAX_WORDS}.`);
    if (!p.author || !p.author.name) throw new HttpError(400, 'invalid', 'Please add your business name for the “Written by” box.');
    if (p.status === 'draft') {   // a resubmit after "changes needed" doesn't use another month
      if (usedThisMonth(cur, email, p.id)) throw new HttpError(400, 'limit', `You’ve already sent a blog post this month. You can send your next one in ${nextMonthName()}.`);
      p.month = core.monthKey();
    }
    const now = core.nowIso();
    p.status = 'review'; p.submittedAt = now; p.updatedAt = now;
    p.log = (p.log || []).concat([{ at: now, what: 'submitted' }]).slice(-30);
    out = p; return cur;
  });
  return { item: pub(out) };
}

async function removeDraft(email, id) {
  await cas(KEY, cur => {
    const p = cur && cur.items[id];
    if (!p || p.email !== email) throw new HttpError(404, 'not_found', 'That post wasn’t found.');
    if (p.status !== 'draft') throw new HttpError(400, 'locked', 'Only drafts can be deleted.');
    delete cur.items[id]; return cur;
  });
  return { ok: true };
}

// ── HQ side ──
function hqView(p) { return Object.assign(pub(p), { email: p.email, words: words(p.body), log: p.log || [], appId: p.appId || '', html: apppub.toHtml(articleBody(p)) }); }
async function hqList() { const all = await load(); return Object.values(all.items).filter(p => p.status !== 'draft').sort((a, b) => String(b.submittedAt || b.updatedAt).localeCompare(String(a.submittedAt || a.updatedAt))).map(hqView); }
async function waiting() { const all = await load(); return Object.values(all.items).filter(p => p.status === 'review').length; }

function articleBody(p) {
  const a = p.author || {};
  return p.body + '\n\n---\n✍️ **Written by ' + a.name + '**, a member of the Auntie Tobi Business Club.' + (a.about ? '\n' + a.about : '') + (a.link ? '\nFind ' + a.name + ' on Auntie Tobi: ' + a.link : '');
}

async function hqEdit(id, raw, by) {
  const c = cleanPost(raw);
  if (!c.title) throw new HttpError(400, 'invalid', 'Please add a title.');
  let out;
  await cas(KEY, cur => {
    const p = cur && cur.items[id]; if (!p) throw new HttpError(404, 'not_found', 'That post wasn’t found.');
    Object.assign(p, c, { updatedAt: core.nowIso() }); p.log = (p.log || []).concat([{ at: p.updatedAt, what: 'edited in HQ', by }]).slice(-30);
    out = p; return cur;
  });
  if (out.status === 'published' && out.appId) await apppub.save({ id: out.appId, kind: 'article', title: out.title, category: out.category, body: articleBody(out), imgId: out.imgId || '' }, by);
  return hqView(out);
}

function mailFor(p, kind, note) {
  const name = (p.author && p.author.name) || 'there', link = p.slug ? `${SITE}/articles/${p.slug}` : '';
  if (kind === 'published') return { subject: '✅ Your blog post is live on Auntie Tobi', text: `Hi ${name},\n\nGreat news — your blog post “${p.title}” is now published on the Auntie Tobi blog and in the Auntie Tobi app:\n${link}\n\nShare it with your customers and on your socials 💚${note ? '\n\n' + note : ''}\n\nAuntie Tobi\nAuntie Tobi Business Club` };
  if (kind === 'changes') return { subject: '✏️ A few changes to your blog post', text: `Hi ${name},\n\nThank you for your blog post “${p.title}”. Before it goes live, please make these changes:\n\n${note}\n\nOpen Business Studio → Write a blog post, make the changes and send it again. It won’t use up another month.\n\nAuntie Tobi\nAuntie Tobi Business Club` };
  return { subject: 'About your blog post', text: `Hi ${name},\n\nThank you for writing “${p.title}”. We aren’t able to publish it on the Auntie Tobi blog this time.${note ? '\n\n' + note : ''}\n\nYou’re welcome to send a different post — this one doesn’t use up your month.\n\nAuntie Tobi\nAuntie Tobi Business Club` };
}
async function mailPreview(id, kind, note) {
  const p = (await load()).items[id]; if (!p) throw new HttpError(404, 'not_found', 'That post wasn’t found.');
  const m = mailFor(Object.assign({}, p, kind === 'published' && !p.slug ? { slug: '(the article link)' } : {}), kind, one(note, 1500));
  return { to: p.email, subject: m.subject, text: m.text };
}
async function mail(p, kind, note) { const m = mailFor(p, kind, note); await core.sendEmail([p.email], m.subject, m.text); }

async function decide(id, kind, note, sendMail, by) {
  note = multi(note, 1500);
  if (kind === 'changes' && !note) throw new HttpError(400, 'invalid', 'Write what needs changing.');
  let p = (await load()).items[id]; if (!p) throw new HttpError(404, 'not_found', 'That post wasn’t found.');
  if (kind === 'published') {
    if (!p.author || !p.author.name) throw new HttpError(400, 'invalid', 'Add the business name for the “Written by” box first.');
    const art = await apppub.save(Object.assign({ kind: 'article', title: p.title, category: p.category, body: articleBody(p), imgId: p.imgId || '', status: 'live' }, p.appId ? { id: p.appId } : {}), by);
    p = await setStatus(id, 'published', note, by, { appId: art.id, slug: art.slug, publishedAt: p.publishedAt || core.nowIso() });
  } else {
    if (p.status === 'published' && p.appId) await apppub.save({ id: p.appId, status: 'hidden' }, by).catch(() => {});
    p = await setStatus(id, kind, note, by, {});
  }
  let mailed = false;
  if (sendMail) { await mail(p, kind, note); mailed = true; }
  return { item: hqView(p), mailed };
}
async function setStatus(id, status, note, by, extra) {
  let out;
  await cas(KEY, cur => {
    const p = cur && cur.items[id]; if (!p) throw new HttpError(404, 'not_found', 'That post wasn’t found.');
    const now = core.nowIso();
    Object.assign(p, extra, { status, note: status === 'published' ? '' : note, updatedAt: now });
    p.log = (p.log || []).concat([{ at: now, what: status, by }]).slice(-30);
    out = p; return cur;
  });
  return out;
}

module.exports = { cleanPost, CATS, mine, save, submit, removeDraft, hqList, waiting, hqEdit, decide, mailPreview, articleBody, words };
