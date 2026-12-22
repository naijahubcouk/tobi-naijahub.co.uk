'use strict';
/*
 * 📤 Publish details storage (next to the Board — the Board's own card list is only touched to keep the post date/time in step).
 *   hq/pub/<cardId>  spec      hq/pub/index  { ids: [] }
 * Used by HQ (pub-get / pub-save / pub-sum) and the Muse bridge (musebridge.js).
 */
const core = require('./core');
const ps = require('./pubspec');
const { HttpError, getJson, setJson, cas } = core;

const K = id => `hq/pub/${id}`, IDX = 'hq/pub/index';
const okId = id => /^[a-z][a-z0-9]{6,40}$/i.test(String(id || ''));
const FORMAT = { post: 'post', carousel: 'carousel', reel: 'reel', story: 'story', blog: 'post' };

async function card(id) { const hq = require('./hq'); const s = await hq.load(); const c = s.items[id]; return c && !c.deletedAt ? Object.assign({ id }, c) : null; }

// a card's spec, or a first draft of one made from the card itself
function fromCard(c) {
  return ps.clean({ platforms: ['instagram', 'facebook'], date: c.planDate || '', time: c.planTime || '19:00', caption: c.caption || '', hashtags: c.hashtags || [], format: FORMAT[c.type] || 'post', media: (c.imgs || []).map(ref => ({ kind: 'image', ref })) });
}
async function get(id) {
  if (!okId(id)) throw new HttpError(400, 'invalid', 'Unknown card.');
  const c = await card(id); if (!c) throw new HttpError(404, 'not_found', 'That card has gone.');
  const saved = await getJson(K(id)).catch(() => null), spec = saved || fromCard(c);
  return { card: c, spec, saved: !!saved, check: ps.check(spec, c), notes: ps.toNotes(spec) };
}
async function save(id, raw, who) {
  const c = await card(id); if (!c) throw new HttpError(404, 'not_found', 'That card has gone.');
  const prev = await getJson(K(id)).catch(() => null) || fromCard(c);
  raw = Object.assign({}, raw || {});
  if (raw.importNotes) { Object.assign(raw, ps.fromNotes(c.notes || '')); delete raw.importNotes; }
  const spec = ps.clean(Object.assign({}, raw, raw.approved ? { approvedBy: who || '' } : {}), prev);
  await setJson(K(id), spec);
  await cas(IDX, cur => { const ids = new Set((cur && cur.ids) || []); ids.add(id); return { ids: [...ids].slice(-2000) }; });
  // keep the Board card's date/time the same as the publish time (so the Board, Calendar and Today agree)
  if (spec.date && (spec.date !== c.planDate || spec.time !== c.planTime)) await require('./hq').save({ id, planDate: spec.date, planTime: spec.time }, who || 'hq');
  const c2 = await card(id);
  await core.audit(who || 'hq', 'pub_save', { id, approved: spec.approved }).catch(() => {});
  return { card: c2, spec, saved: true, check: ps.check(spec, c2), notes: ps.toNotes(spec) };
}
async function raw(id) { return okId(id) ? getJson(K(id)).catch(() => null) : null; }
async function put(id, spec) { await setJson(K(id), spec); }
async function ids() { return ((await getJson(IDX).catch(() => null)) || {}).ids || []; }

// 📅 for the Board: which Scheduled cards are ready for Muse
async function summary() {
  const hq = require('./hq'), s = await hq.load(), out = {};
  const sched = Object.entries(s.items).filter(([, c]) => !c.deletedAt && c.status === 'scheduled');
  const have = new Set(await ids());
  for (const [id, c] of sched) {
    const spec = have.has(id) ? await raw(id) : null;
    if (!spec) { out[id] = { ready: false, missing: ['Add the publish details (📤)'], saved: false }; continue; }
    const r = ps.check(spec, Object.assign({ id }, c)); out[id] = { ready: r.ready, missing: r.missing, warnings: r.warnings, saved: true, status: spec.status || {} };
  }
  return out;
}

// 📅 "Send to Schedule" from ✅ Finished videos or 🎠 Carousel Studio: makes a new Board card in 📅 Scheduled (never sent to Muse directly —
// Muse only sees it once Auntie Tobi has checked the details and ticked ✅ Publish exactly like this).
const SRC = (kind, id) => `hq/pub/src/${kind}-${id}`;
async function create(raw, who) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const src = raw.source && typeof raw.source === 'object' ? { kind: String(raw.source.kind || ''), id: String(raw.source.id || '') } : null;
  if (src && (!/^(fin|tcar|car)$/.test(src.kind) || !/^[a-z0-9_-]{4,40}$/i.test(src.id))) throw new HttpError(400, 'invalid', 'Unknown source.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || ''))) throw new HttpError(400, 'invalid', 'Pick the day it should go out.');
  const media = ps.clean({ media: raw.media }).media;
  if (!media.length) throw new HttpError(400, 'invalid', 'Nothing to schedule — the pictures or video are missing.');
  // the same video / carousel sent twice: open the card that's already waiting instead of making a second one
  if (src && !raw.again) {
    const was = await getJson(SRC(src.kind, src.id)).catch(() => null), c = was && await card(was.cardId);
    if (c && ['scheduled', 'ready'].includes(c.status)) return Object.assign(await get(c.id), { already: true });
  }
  const hq = require('./hq'), type = { reel: 'reel', carousel: 'carousel', story: 'story' }[raw.format] || 'post';
  const c = await hq.save({ title: String(raw.title || '').slice(0, 140) || 'Scheduled post', type, status: 'scheduled', planDate: raw.date, planTime: raw.time || '19:00',
    caption: String(raw.caption || '').slice(0, 5000), hashtags: raw.hashtags || [], imgs: media.filter(m => m.kind === 'image').map(m => m.ref).slice(0, 6),
    notes: src ? `Sent from ${{ fin: '✅ Finished videos', tcar: '🎠 Carousel Studio', car: '🎬 Animated Carousels' }[src.kind]} — check the 📤 publish details, then tick ✅ Publish exactly like this.` : '' }, who || 'hq');
  const out = await save(c.id, { platforms: ['instagram', 'facebook'], date: raw.date, time: raw.time || '19:00', caption: c.caption, hashtags: c.hashtags, format: type === 'post' ? 'post' : type, media, approved: false }, who);
  if (src) await setJson(SRC(src.kind, src.id), { cardId: c.id, at: core.nowIso() });
  await core.audit(who || 'hq', 'pub_send_to_schedule', { id: c.id, src }).catch(() => {});
  return out;
}

// 📅 an existing Board card (e.g. from ✨ Weekly ideas) → 📅 Scheduled at a day/time, with its publish details started (not approved)
async function schedule(id, date, time, who) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) throw new HttpError(400, 'invalid', 'Pick the day it should go out.');
  if (time && !/^\d{2}:\d{2}$/.test(String(time))) throw new HttpError(400, 'invalid', 'Pick a time.');
  const c = await card(id); if (!c) throw new HttpError(404, 'not_found', 'That card has gone.');
  if (c.status === 'posted') throw new HttpError(409, 'posted', 'That one is already posted.');
  await require('./hq').save({ id, status: 'scheduled', planDate: date, planTime: time || '19:00' }, who || 'hq');
  await core.audit(who || 'hq', 'pub_schedule_card', { id }).catch(() => {});
  return save(id, { date, time: time || '19:00' }, who);
}

module.exports = { get, save, create, schedule, raw, put, ids, card, summary, fromCard, K };
