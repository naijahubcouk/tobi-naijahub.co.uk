'use strict';
/*
 * 💬 Article comments (website articles + news, and the app's article view).
 * A comment goes live straight away — unless it has a link, a phone number or very rude words: then it's held for Auntie Tobi.
 * Every new comment shows in HQ → 💬 Comments (and 🏠 Today) and sends a phone notification to admins who switched alerts on.
 *   comments/all     { items: [{ id, slug, postId, title, name, text, at, status: 'live'|'held'|'hidden', reviewed, reply: {text, at}, ip }] }  (newest first, max 3000)
 *   comments/alerts  { emails: [admin email, …] }   (phones that get a push for each new comment)
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;

const KEY = 'comments/all', AK = 'comments/alerts', MAX = 3000;
const clean = (s, n) => String(s == null ? '' : s).replace(/\r/g, '').replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|co\.uk|uk|ng|net|org|io|info|biz|xyz|link|ly|me|app|shop|online)\b|@[a-z0-9_.]{3,}\b|wa\.me)/i;
const PHONE = /(\+?\d[\d\s().-]{8,}\d)/;
const RUDE = /\b(fuck\w*|f\*+k|shit\w*|cunt\w*|bitch\w*|bastard\w*|wank\w*|dick(head)?s?|pussy|nigg\w*|n\*+a|faggot\w*|retard\w*|whore\w*|slut\w*|ashawo|mumu|olodo|werey)\b/i;

async function all() { return ((await getJson(KEY).catch(() => null)) || { items: [] }).items || []; }
async function edit(fn) { let out; await cas(KEY, cur => { cur = cur || { items: [] }; out = fn(cur.items); return cur; }); return out; }

async function postBySlug(slug) {
  const feed = await require('./apppub').publicFeed().catch(() => ({ articles: [] }));
  return (feed.articles || []).find(a => a.slug === slug) || null;
}

// 🌍 public: the live comments under an article (newest first)
async function list(slug) {
  slug = String(slug || '').slice(0, 120);
  return (await all()).filter(c => c.slug === slug && c.status === 'live')
    .map(c => ({ id: c.id, name: c.name, text: c.text, at: c.at, reply: c.reply && c.reply.text ? { text: c.reply.text, at: c.reply.at } : null }));
}

// 🌍 public: add a comment
async function add(raw, ip) {
  if (raw && raw.website) throw new HttpError(400, 'invalid', 'Something went wrong — please try again.');   // 🪤 spam trap (a hidden box people never see)
  const slug = String(raw && raw.slug || '').slice(0, 120), name = clean(raw && raw.name, 40), text = clean(raw && raw.text, 1000);
  if (name.length < 2) throw new HttpError(400, 'name', 'Please add your name.');
  if (text.length < 3) throw new HttpError(400, 'text', 'Please write your comment.');
  const post = await postBySlug(slug); if (!post) throw new HttpError(404, 'not_found', 'This article can’t take comments.');
  await core.rateLimit('cm-hour', ip || 'x', 4, 60 * 60 * 1000, 'Thanks! You’ve commented a lot this hour — please try again a little later.');
  await core.rateLimit('cm-day', ip || 'x', 15, 24 * 60 * 60 * 1000, 'Thanks! That’s the most comments for today — please come back tomorrow.');
  const held = LINK.test(text) || PHONE.test(text) || RUDE.test(text) || RUDE.test(name) || LINK.test(name);
  const c = { id: 'c' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), slug, postId: post.id || '', title: clean(post.title, 160), name, text, at: core.nowIso(), status: held ? 'held' : 'live', reviewed: false, ip: core.hmac(`cm:${ip || ''}`).slice(0, 16) };
  await edit(items => { items.unshift(c); if (items.length > MAX) items.length = MAX; });
  alert(c).catch(() => {});
  return { ok: true, held, comment: held ? null : { id: c.id, name, text, at: c.at, reply: null } };
}

// 🔔 a phone notification to every admin who switched comment alerts on
async function alert(c) {
  const a = (await getJson(AK).catch(() => null)) || {}, emails = a.emails || [];
  if (!emails.length) return;
  const notify = require('./notify'), prefs = require('./prefs');
  if (!notify.apps().length) return;
  await notify.sendAll({
    include_aliases: { external_id: emails.map(e => prefs.pushId(e)) }, target_channel: 'push',
    headings: { en: c.status === 'held' ? '💬 Comment waiting for you' : '💬 New comment' },
    contents: { en: `${c.name} on “${c.title.slice(0, 60)}”: ${c.text.slice(0, 120)}` },
    web_url: `${core.siteBase()}/hq#cm`, chrome_web_icon: 'https://auntietobi.co.uk/tobi-face-256.png',
  });
}
async function alerts(email, on) {
  let out;
  await cas(AK, cur => { cur = cur || { emails: [] }; cur.emails = (cur.emails || []).filter(e => e !== email); if (on) cur.emails.push(email); out = cur.emails.includes(email); return cur; });
  return out;
}

// 🛠️ HQ
async function overview(email) {
  const items = await all(), a = (await getJson(AK).catch(() => null)) || {};
  return {
    items: items.slice(0, 400).map(c => ({ id: c.id, slug: c.slug, title: c.title, name: c.name, text: c.text, at: c.at, status: c.status, reviewed: !!c.reviewed, reply: c.reply || null })),
    toReview: items.filter(c => !c.reviewed && c.status !== 'hidden').length, held: items.filter(c => c.status === 'held').length,
    alertsOn: !!(email && (a.emails || []).includes(email)), pushId: email ? require('./prefs').pushId(email) : '',
  };
}
async function act(id, op, text, who) {
  return edit(items => {
    if (op === 'all-keep') { items.forEach(x => { if (x.status === 'live') x.reviewed = true; }); return true; }
    const i = items.findIndex(c => c.id === id); if (i < 0) throw new HttpError(404, 'not_found', 'That comment has gone.');
    const c = items[i];
    if (op === 'keep') c.reviewed = true;
    else if (op === 'approve') { c.status = 'live'; c.reviewed = true; }
    else if (op === 'hide') { c.status = 'hidden'; c.reviewed = true; }
    else if (op === 'show') { c.status = 'live'; c.reviewed = true; }
    else if (op === 'delete') items.splice(i, 1);
    else if (op === 'reply') {
      const t = clean(text, 1000);
      if (!t) { delete c.reply; } else c.reply = { text: t, at: core.nowIso(), by: who || '' };
      c.reviewed = true; if (c.status === 'held' && t) c.status = 'live';
    } else throw new HttpError(400, 'invalid', 'Unknown action.');
    return true;
  });
}
async function count() { const items = await all(); return { toReview: items.filter(c => !c.reviewed && c.status !== 'hidden').length, held: items.filter(c => c.status === 'held').length }; }

module.exports = { list, add, overview, act, alerts, count, _t: { LINK, PHONE, RUDE } };
