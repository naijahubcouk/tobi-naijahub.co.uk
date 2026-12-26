'use strict';
/*
 * 📅 Bookings — appointments for Business Studio members (no payments).
 * Clients book at booking.auntietobi.co.uk/<slug> (or www.auntietobi.co.uk/booking/<slug>):
 *   • "slot" services: pick a date and a free time
 *   • "request" services (caterers, photographers, events): ask for a date + event details; the business accepts or declines
 * Emails go out in the business's name (replies go to the business) with a small "Booked with Auntie Tobi" line.
 * Limits (studio-lib/bookplan.js): free trial 2 bookings in total · Bookings 100 (£10/yr) 100 a month · Bookings Unlimited (£20/yr).
 *
 *   bk/cfg/<email>     { slug, on, name, intro, area, phone, whatsapp, replyEmail, services[], hours{0..6:[{from,to}]}, step, gap, notice, ahead, off[] }
 *   bk-slug/<slug>     { email }
 *   bk/appts/<email>   { items: { <id>: appt } }
 *   bk-tok/<token>     { email, id }                     client's manage/cancel link
 *   bk/remind/<date>   { items: [ { email, id } ] }      reminders to send the day before
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, cas, getJson, setJson } = core;

const FREE_TOTAL = 2, PAID_MONTH = 100;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const RESERVED = new Set(['b', 'm', 'api', 'admin', 'help', 'about', 'privacy', 'terms', 'booking', 'bookings', 'auntietobi', 'auntie-tobi', 'www', 'app', 'studio', 'hq', 'static', 'assets']);
const cfgKey = e => `bk/cfg/${core.enc(e)}`, apKey = e => `bk/appts/${core.enc(e)}`, slugKey = s => `bk-slug/${s}`, tokKey = t => `bk-tok/${t}`, remKey = d => `bk/remind/${d}`;

const one = (v, n) => core.cleanText(v, n).replace(/\s+/g, ' ');
const multi = (v, n) => core.cleanText(v, n).replace(/\r/g, '').replace(/\n{3,}/g, '\n\n');
const slugify = s => String(s || '').toLowerCase().replace(/['’]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const fmt = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(Date.parse(s + 'T12:00:00Z'));
const dow = d => new Date(d + 'T12:00:00Z').getUTCDay();
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const id8 = () => 'a' + crypto.randomBytes(5).toString('hex');
const token = () => crypto.randomBytes(16).toString('base64url');
function nowUk() {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  return { date: core.dayKey(), min: +p.find(x => x.type === 'hour').value * 60 + +p.find(x => x.type === 'minute').value };
}
function niceDate(d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); }
function niceTime(t) { const n = hm(t); if (n == null) return ''; const h = Math.floor(n / 60), m = n % 60; return (h % 12 || 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? 'am' : 'pm'); }
function base() { const b = String(process.env.BOOKING_BASE || '').trim(); return /^https:\/\/[a-z0-9./-]+\/$/i.test(b) ? b : 'https://auntietobi.co.uk/booking/'; }
const linkFor = slug => slug ? base() + slug : '';
const manageLink = (slug, tok) => base() + slug + '?m=' + tok;

// ── settings ──
function defaults(prof) {
  const h = [{ from: '09:00', to: '17:00' }];
  return { slug: '', on: false, name: one(prof.businessName, 80), intro: '', area: one(prof.location, 80), phone: '', whatsapp: one(prof.whatsapp, 30), replyEmail: '',
    services: [], hours: { 0: [], 1: h, 2: h, 3: h, 4: h, 5: h, 6: [{ from: '10:00', to: '15:00' }] }, step: 30, gap: 0, notice: 12, ahead: 60, off: [], isNew: true };
}
async function getCfg(email) {
  const c = await getJson(cfgKey(email));
  if (c) return c;
  const prof = (await getJson(`profiles/${core.enc(email)}`).catch(() => null)) || {};
  return defaults(prof);
}
function cleanService(s, i) {
  s = s || {};
  const kind = s.kind === 'request' ? 'request' : 'slot';
  return { id: /^s[a-z0-9]{3,12}$/.test(String(s.id || '')) ? s.id : 's' + crypto.randomBytes(3).toString('hex') + i, name: one(s.name, 80), kind,
    mins: kind === 'slot' ? Math.min(600, Math.max(10, Math.round((+s.mins || 60) / 5) * 5)) : 0, price: one(s.price, 40), note: one(s.note, 200), on: s.on !== false };
}
function cleanHours(h) {
  const out = {};
  for (let d = 0; d < 7; d++) {
    const list = (h && Array.isArray(h[d]) ? h[d] : []).slice(0, 4).map(x => ({ from: x && x.from, to: x && x.to }))
      .filter(x => hm(x.from) != null && hm(x.to) != null && hm(x.to) > hm(x.from)).sort((a, b) => hm(a.from) - hm(b.from));
    out[d] = list;
  }
  return out;
}
async function saveCfg(email, raw) {
  raw = raw || {};
  const cur = await getCfg(email);
  const services = (Array.isArray(raw.services) ? raw.services : []).slice(0, 30).map(cleanService).filter(s => s.name);
  const c = {
    slug: cur.slug || '', on: !!raw.on, name: one(raw.name, 80) || cur.name, intro: multi(raw.intro, 500), area: one(raw.area, 80), phone: one(raw.phone, 30), whatsapp: one(raw.whatsapp, 30),
    replyEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(raw.replyEmail || '').trim()) ? String(raw.replyEmail).trim().toLowerCase().slice(0, 120) : '',
    services, hours: cleanHours(raw.hours), step: [15, 30, 60].includes(+raw.step) ? +raw.step : 30, gap: [0, 5, 10, 15, 30, 60].includes(+raw.gap) ? +raw.gap : 0,
    notice: [0, 1, 2, 4, 12, 24, 48].includes(+raw.notice) ? +raw.notice : 12, ahead: [7, 14, 30, 60, 90, 180].includes(+raw.ahead) ? +raw.ahead : 60,
    off: (Array.isArray(raw.off) ? raw.off : []).slice(0, 30).filter(o => o && isDate(o.from) && isDate(o.to || o.from)).map(o => ({ from: o.from, to: o.to && o.to >= o.from ? o.to : o.from, why: one(o.why, 60) })),
    updatedAt: core.nowIso(), createdAt: cur.createdAt || core.nowIso(),
  };
  if (!c.name) throw new HttpError(400, 'invalid', 'Add your business name.');
  if (c.on && !services.some(s => s.on)) throw new HttpError(400, 'invalid', 'Add at least one service before you turn bookings on.');
  // the link (claimed once so two businesses can't share it)
  const want = slugify(raw.slug || cur.slug || c.name);
  if (want !== cur.slug) {
    if (want.length < 3) throw new HttpError(400, 'invalid_slug', 'Choose a link of at least 3 letters or numbers, e.g. ada-hair.');
    if (RESERVED.has(want)) throw new HttpError(400, 'invalid_slug', 'That link isn’t available. Try adding your town, e.g. ' + want + '-london.');
    await cas(slugKey(want), o => { if (o && o.email !== email) throw new HttpError(409, 'slug_taken', 'That link is already taken. Try adding your town, e.g. ' + want + '-uk.'); return { email }; });
    if (cur.slug) { const old = await getJson(slugKey(cur.slug)); if (old && old.email === email) await core.del(slugKey(cur.slug)).catch(() => {}); }
    c.slug = want;
  }
  await setJson(cfgKey(email), c);
  await syncListing(email, c).catch(e => console.error('[booking] listing map', e && e.message));
  return c;
}

// ── limits ──
// the business's Bookings plan (studio-lib/bookplan.js): Free 2 in total · Bookings 100 = 100 a month · Unlimited
async function memberAccess(email) { return require('./bookplan').forEmail(email); }
function usage(appts, pl) {
  pl = pl || { plan: 'free', limit: FREE_TOTAL, per: 'total' };
  const all = Object.values(appts.items || {}), month = core.monthKey(), paid = pl.plan !== 'free';
  const used = paid ? all.filter(a => String(a.createdAt || '').slice(0, 7) === month).length : all.length;
  const unl = pl.limit === Infinity;
  return { paid, plan: pl.plan, used, limit: unl ? null : pl.limit, left: unl ? 9999 : Math.max(0, pl.limit - used), per: pl.per, unlimited: unl,
    renews: pl.renews || null, cancelAtPeriodEnd: !!pl.cancelAtPeriodEnd, grantUntil: pl.grantUntil || null, source: pl.source || '' };
}

// ── free times ──
function busy(appts, date, exceptId) {
  return Object.values(appts.items || {}).filter(a => a.date === date && a.id !== exceptId && a.kind === 'slot' && (a.status === 'booked' || a.status === 'done'))
    .map(a => [hm(a.start), hm(a.end)]);
}
function isOff(cfg, date) { return (cfg.off || []).some(o => date >= o.from && date <= o.to); }
function slotsFor(cfg, appts, svc, date, exceptId) {
  if (!svc || svc.kind !== 'slot' || !isDate(date) || isOff(cfg, date)) return [];
  const now = nowUk(), lastDay = addDays(now.date, cfg.ahead || 60);
  if (date < now.date || date > lastDay) return [];
  const dayDiff = Math.round((Date.parse(date + 'T12:00:00Z') - Date.parse(now.date + 'T12:00:00Z')) / 864e5), need = (cfg.notice || 0) * 60;
  const taken = busy(appts, date, exceptId), gap = cfg.gap || 0, step = cfg.step || 30, out = [];
  for (const iv of (cfg.hours || {})[dow(date)] || []) {
    const a = hm(iv.from), b = hm(iv.to);
    for (let t = a; t + svc.mins <= b; t += step) {
      if (dayDiff * 1440 + t - now.min < Math.max(need, 1)) continue;
      if (taken.some(([s, e]) => t < e + gap && t + svc.mins + gap > s)) continue;
      out.push(fmt(t));
    }
  }
  return out;
}

// ── emails (in the business's name; replies go to the business) ──
async function mailClient(cfg, ownerEmail, to, subject, text) {
  const key = process.env.RESEND_API_KEY;
  if (!to) return false;
  const body = text + '\n\n—\nBooked with Business Studio by Auntie Tobi · auntietobi.co.uk';
  if (!key) { console.log('[booking] email (no key) to', to, subject); return true; }
  const from = (cfg.name || 'Your booking').replace(/[<>"\n\r]/g, '').slice(0, 60) + ' via Auntie Tobi <bookings@mail.auntietobi.co.uk>';
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], reply_to: cfg.replyEmail || ownerEmail, subject, text: body }) });
    if (!r.ok) console.error('[booking] email failed', r.status, (await r.text()).slice(0, 200));
    return r.ok;
  } catch (e) { console.error('[booking] email failed', e && e.message); return false; }
}
function whenText(a) { return a.kind === 'request' ? niceDate(a.date) : niceDate(a.date) + ' at ' + niceTime(a.start); }
function detailsText(cfg, a) {
  return [a.service.name + (a.service.price ? ' (' + a.service.price + ')' : ''), whenText(a), cfg.area ? 'Where: ' + cfg.area : '', a.service.note ? 'Note: ' + a.service.note : ''].filter(Boolean).join('\n');
}
const mailOwner = (to, subject, text) => core.sendEmail([to], subject, text + '\n\nSee your diary in Business Studio-Booking: ' + core.appUrl() + '#bookings').catch(() => false);

// ── public (clients) ──
async function bySlug(slug) {
  slug = slugify(slug); if (!slug) return null;
  const o = await getJson(slugKey(slug)); if (!o) return null;
  const cfg = await getJson(cfgKey(o.email));
  if (!cfg || cfg.slug !== slug) return null;
  return { email: o.email, cfg };
}
async function publicPage(slug) {
  const b = await bySlug(slug);
  if (!b || !b.cfg.on) return { found: !!b, open: false, name: b ? b.cfg.name : '', whatsapp: b ? b.cfg.whatsapp : '' };
  const appts = (await getJson(apKey(b.email))) || { items: {} };
  const u = usage(appts, await memberAccess(b.email)), cfg = b.cfg, now = nowUk();
  const days = [];
  for (let i = 0; i <= (cfg.ahead || 60); i++) { const d = addDays(now.date, i); if (!isOff(cfg, d) && ((cfg.hours || {})[dow(d)] || []).length) days.push(d); }
  return { found: true, open: u.left > 0, name: cfg.name, intro: cfg.intro, area: cfg.area, phone: cfg.phone, whatsapp: cfg.whatsapp, ahead: cfg.ahead, today: now.date,
    services: cfg.services.filter(s => s.on).map(s => ({ id: s.id, name: s.name, kind: s.kind, mins: s.mins, price: s.price, note: s.note })), days, off: cfg.off.map(o => ({ from: o.from, to: o.to })) };
}
async function publicSlots(slug, serviceId, date) {
  const b = await bySlug(slug); if (!b || !b.cfg.on) throw new HttpError(404, 'not_found', 'This booking page isn’t available.');
  const svc = b.cfg.services.find(s => s.id === serviceId && s.on);
  const appts = (await getJson(apKey(b.email))) || { items: {} };
  return { times: slotsFor(b.cfg, appts, svc, date) };
}
function cleanClient(c) {
  c = c || {};
  const email = String(c.email || '').trim().toLowerCase().slice(0, 120);
  const out = { name: one(c.name, 80), phone: one(c.phone, 30).replace(/[^\d+ ()-]/g, ''), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '' };
  return out;
}
async function publicBook(slug, raw, ip) {
  raw = raw || {};
  if (raw.website) throw new HttpError(400, 'invalid', 'Something went wrong — please try again.');   // honeypot
  await core.rateLimit('bk-book', ip || 'x', 12, 60 * 60 * 1000, 'Too many bookings from here — please try again later.');
  const b = await bySlug(slug); if (!b || !b.cfg.on) throw new HttpError(404, 'not_found', 'This booking page isn’t available.');
  const svc = b.cfg.services.find(s => s.id === raw.serviceId && s.on); if (!svc) throw new HttpError(400, 'invalid', 'Choose a service.');
  const client = cleanClient(raw.client);
  if (!client.name) throw new HttpError(400, 'invalid', 'Please add your name.');
  if (!client.email && !client.phone) throw new HttpError(400, 'invalid', 'Please add your email or phone number so they can reach you.');
  if (!client.email) throw new HttpError(400, 'invalid', 'Please add your email so we can send your confirmation.');
  if (!isDate(raw.date)) throw new HttpError(400, 'invalid', 'Choose a date.');
  const acc = await memberAccess(b.email);
  const tok = token();
  let appt;
  await cas(apKey(b.email), cur => {
    cur = cur || { items: {} };
    if (usage(cur, acc).left <= 0) throw new HttpError(400, 'full', 'This business isn’t taking online bookings right now. Please contact them directly.');
    const now = core.nowIso();
    if (svc.kind === 'slot') {
      if (!slotsFor(b.cfg, cur, svc, raw.date).includes(raw.time)) throw new HttpError(409, 'taken', 'Sorry — that time has just been taken. Please choose another.');
      appt = { id: id8(), kind: 'slot', service: { id: svc.id, name: svc.name, mins: svc.mins, price: svc.price, note: svc.note }, date: raw.date, start: raw.time, end: fmt(hm(raw.time) + svc.mins), status: 'booked' };
    } else {
      const now2 = nowUk();
      if (raw.date < now2.date || isOff(b.cfg, raw.date)) throw new HttpError(400, 'invalid', 'Choose a date that’s available.');
      appt = { id: id8(), kind: 'request', service: { id: svc.id, name: svc.name, price: svc.price, note: svc.note }, date: raw.date, start: '', end: '', status: 'pending',
        event: { guests: one(raw.guests, 20), place: one(raw.place, 120), time: one(raw.eventTime, 40) } };
    }
    Object.assign(appt, { client, note: multi(raw.note, 800), by: 'client', token: tok, createdAt: now, updatedAt: now, log: [{ at: now, what: 'booked online' }] });
    cur.items[appt.id] = appt;
    return cur;
  });
  await setJson(tokKey(tok), { email: b.email, id: appt.id });
  if (appt.kind === 'slot') await addReminder(appt.date, b.email, appt.id);
  const cfg = b.cfg, ml = manageLink(cfg.slug, tok);
  if (appt.kind === 'slot') {
    await mailClient(cfg, b.email, client.email, `✅ Booked: ${svc.name}, ${niceDate(appt.date)} at ${niceTime(appt.start)}`,
      `Hi ${client.name},\n\nYou're booked with ${cfg.name}.\n\n${detailsText(cfg, appt)}\n\nNeed to cancel or change your time? ${ml}\n\nIf you have any questions, just reply to this email.`);
    await mailOwner(b.email, `📅 New booking: ${client.name}, ${niceDate(appt.date)} at ${niceTime(appt.start)}`,
      `${client.name} booked ${svc.name} on ${whenText(appt)}.\nPhone: ${client.phone || '—'}\nEmail: ${client.email}${appt.note ? '\nNote: ' + appt.note : ''}`);
  } else {
    await mailClient(cfg, b.email, client.email, `📨 Request sent: ${svc.name}, ${niceDate(appt.date)}`,
      `Hi ${client.name},\n\nThank you — ${cfg.name} has your request and will let you know if they can do ${niceDate(appt.date)}.\n\n${detailsText(cfg, appt)}${appt.event.guests ? '\nGuests: ' + appt.event.guests : ''}${appt.event.place ? '\nPlace: ' + appt.event.place : ''}\n\nTo cancel your request: ${ml}`);
    await mailOwner(b.email, `📨 New date request: ${client.name}, ${niceDate(appt.date)}`,
      `${client.name} asked for ${svc.name} on ${niceDate(appt.date)}.${appt.event.time ? '\nTime: ' + appt.event.time : ''}${appt.event.guests ? '\nGuests: ' + appt.event.guests : ''}${appt.event.place ? '\nPlace: ' + appt.event.place : ''}\nPhone: ${client.phone || '—'}\nEmail: ${client.email}${appt.note ? '\nNote: ' + appt.note : ''}\n\nAccept or decline it in Business Studio-Booking.`);
  }
  return { ok: true, kind: appt.kind, when: whenText(appt), service: svc.name, manage: ml };
}
async function byToken(tok) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(String(tok || ''))) throw new HttpError(404, 'not_found', 'That link isn’t valid.');
  const t = await getJson(tokKey(tok)); if (!t) throw new HttpError(404, 'not_found', 'That booking wasn’t found.');
  const appts = (await getJson(apKey(t.email))) || { items: {} }, a = appts.items[t.id];
  const cfg = await getJson(cfgKey(t.email));
  if (!a || !cfg) throw new HttpError(404, 'not_found', 'That booking wasn’t found.');
  return { t, a, cfg };
}
async function publicManage(tok) {
  const { a, cfg } = await byToken(tok);
  return { name: cfg.name, slug: cfg.slug, whatsapp: cfg.whatsapp, phone: cfg.phone, area: cfg.area, booking: { kind: a.kind, service: a.service.name, price: a.service.price, when: whenText(a), date: a.date, status: a.status, client: a.client.name },
    canCancel: ['booked', 'pending'].includes(a.status) && a.date >= nowUk().date };
}
async function publicCancel(tok, ip) {
  await core.rateLimit('bk-cancel', ip || 'x', 30, 60 * 60 * 1000);
  const { t, cfg } = await byToken(tok);
  let appt;
  await cas(apKey(t.email), cur => {
    const a = cur && cur.items[t.id]; if (!a) throw new HttpError(404, 'not_found', 'That booking wasn’t found.');
    if (!['booked', 'pending'].includes(a.status)) throw new HttpError(400, 'done', 'This booking is already ' + (a.status === 'cancelled' ? 'cancelled' : 'closed') + '.');
    const now = core.nowIso(); a.status = 'cancelled'; a.updatedAt = now; a.cancelledBy = 'client'; a.log = (a.log || []).concat([{ at: now, what: 'cancelled by client' }]);
    appt = a; return cur;
  });
  await mailOwner(t.email, `❌ Cancelled: ${appt.client.name}, ${whenText(appt)}`, `${appt.client.name} cancelled ${appt.service.name} on ${whenText(appt)}. That time is free again.`);
  await mailClient(cfg, t.email, appt.client.email, `Cancelled: ${appt.service.name}, ${whenText(appt)}`, `Hi ${appt.client.name},\n\nYour booking with ${cfg.name} on ${whenText(appt)} is cancelled.\n\nBook again any time: ${linkFor(cfg.slug)}`);
  return { ok: true, rebook: linkFor(cfg.slug) };
}

// ── reminders (the day before, sent by the daily schedule) ──
async function addReminder(date, email, id) { await cas(remKey(date), cur => { cur = cur || { items: [] }; cur.items.push({ email, id }); return cur; }); }
async function sendReminders() {
  const tomorrow = addDays(core.dayKey(), 1), list = (await getJson(remKey(tomorrow))) || { items: [] };
  let sent = 0;
  for (const r of list.items) {
    try {
      const cfg = await getJson(cfgKey(r.email)); if (!cfg) continue;
      let a = null;
      await cas(apKey(r.email), cur => { const x = cur && cur.items[r.id]; if (!x || x.status !== 'booked' || x.reminded || x.date !== tomorrow) return undefined; x.reminded = core.nowIso(); a = x; return cur; });
      if (!a || !a.client.email) continue;
      await mailClient(cfg, r.email, a.client.email, `⏰ Reminder: ${a.service.name} tomorrow at ${niceTime(a.start)}`,
        `Hi ${a.client.name},\n\nJust a reminder of your booking with ${cfg.name} tomorrow.\n\n${detailsText(cfg, a)}\n\nCan't make it? Please cancel so someone else can have the time: ${manageLink(cfg.slug, a.token)}`);
      sent++;
    } catch (e) { console.error('[booking] reminder failed', e && e.message); }
  }
  return { date: tomorrow, sent };
}

// ── Business Studio (the business) ──
async function overview(email) {
  const acc = await memberAccess(email);
  const cfg = await getCfg(email), appts = (await getJson(apKey(email))) || { items: {} };
  const P = require('./bookplan').PLANS;
  return { cfg, link: linkFor(cfg.slug), suggestedSlug: slugify(cfg.slug || cfg.name), usage: usage(appts, acc), today: nowUk().date, days: DAYS,
    plans: Object.keys(P).map(k => ({ id: k, name: P[k].name, price: P[k].label, blurb: P[k].blurb })), billing: !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET) };
}
function listView(appts, from, to) {
  return Object.values(appts.items || {}).filter(a => (!from || a.date >= from) && (!to || a.date <= to))
    .sort((x, y) => (x.date + (x.start || '00:00')).localeCompare(y.date + (y.start || '00:00')))
    .map(a => ({ id: a.id, kind: a.kind, service: a.service, date: a.date, start: a.start, end: a.end, status: a.status, client: a.client, note: a.note, event: a.event || null, by: a.by, cancelledBy: a.cancelledBy || '', createdAt: a.createdAt }));
}
async function list(email, from, to) {
  const appts = (await getJson(apKey(email))) || { items: {} };
  const pending = listView(appts).filter(a => a.status === 'pending');
  return { items: listView(appts, isDate(from) ? from : '', isDate(to) ? to : ''), pending, today: nowUk().date };
}
async function freeTimes(email, serviceId, date, exceptId) {
  const cfg = await getCfg(email), appts = (await getJson(apKey(email))) || { items: {} };
  const svc = cfg.services.find(s => s.id === serviceId);
  if (!svc || svc.kind !== 'slot' || !isDate(date)) return { times: [] };
  // the business can book any time inside its hours (notice and "how far ahead" don't apply to them)
  const taken = busy(appts, date, exceptId), out = [];
  for (const iv of (cfg.hours || {})[dow(date)] || []) for (let t = hm(iv.from); t + svc.mins <= hm(iv.to); t += cfg.step || 30) if (!taken.some(([s, e]) => t < e && t + svc.mins > s)) out.push(fmt(t));
  return { times: out };
}
async function addByBusiness(email, _acc, raw, sendMail) {
  const acc = await memberAccess(email);
  raw = raw || {};
  const cfg = await getCfg(email);
  const svc = cfg.services.find(s => s.id === raw.serviceId);
  const client = cleanClient(raw.client);
  if (!svc) throw new HttpError(400, 'invalid', 'Choose a service.');
  if (!client.name) throw new HttpError(400, 'invalid', 'Add the customer’s name.');
  if (!isDate(raw.date)) throw new HttpError(400, 'invalid', 'Choose a date.');
  const t = hm(raw.time);
  if (svc.kind === 'slot' && t == null) throw new HttpError(400, 'invalid', 'Choose a time.');
  const tok = token();
  let appt;
  await cas(apKey(email), cur => {
    cur = cur || { items: {} };
    if (usage(cur, acc).left <= 0) throw new HttpError(400, 'full', limitMsg(usage(cur, acc)));
    const now = core.nowIso();
    appt = { id: id8(), kind: svc.kind, service: { id: svc.id, name: svc.name, mins: svc.mins, price: svc.price, note: svc.note }, date: raw.date,
      start: svc.kind === 'slot' ? fmt(t) : '', end: svc.kind === 'slot' ? fmt(t + svc.mins) : '', status: 'booked', client, note: multi(raw.note, 800), by: 'business', token: tok, createdAt: now, updatedAt: now,
      event: svc.kind === 'request' ? { guests: one(raw.guests, 20), place: one(raw.place, 120), time: one(raw.eventTime, 40) } : undefined, log: [{ at: now, what: 'added by the business' }] };
    cur.items[appt.id] = appt; return cur;
  });
  await setJson(tokKey(tok), { email, id: appt.id });
  if (appt.kind === 'slot') await addReminder(appt.date, email, appt.id);
  let mailed = false;
  if (sendMail && client.email && cfg.slug) mailed = await mailClient(cfg, email, client.email, `✅ Booked: ${svc.name}, ${whenText(appt)}`, `Hi ${client.name},\n\nYou're booked with ${cfg.name}.\n\n${detailsText(cfg, appt)}\n\nNeed to cancel or change? ${manageLink(cfg.slug, tok)}\n\nIf you have any questions, just reply to this email.`);
  return { item: listView({ items: { [appt.id]: appt } })[0], mailed };
}
function limitMsg(u) { return u.paid ? `You’ve used all ${u.limit} bookings for this month. Switch to Unlimited (£20 a year) in Business Studio-Booking → Your plan, or more open on the 1st.` : `The free trial includes ${u.limit} bookings. Get Business Studio-Booking 100 (£10 a year) or Unlimited (£20 a year) in Business Studio-Booking → Your plan.`; }
// status: done | noshow | cancelled | booked (accept a request / undo) | declined ;  move: { date, time }
async function update(email, id, change, sendMail) {
  change = change || {};
  const cfg = await getCfg(email);
  let appt, before;
  await cas(apKey(email), cur => {
    const a = cur && cur.items[id]; if (!a) throw new HttpError(404, 'not_found', 'That booking wasn’t found.');
    before = JSON.parse(JSON.stringify(a));
    const now = core.nowIso();
    if (change.move) {
      const t = hm(change.move.time);
      if (!isDate(change.move.date) || (a.kind === 'slot' && t == null)) throw new HttpError(400, 'invalid', 'Choose the new date and time.');
      if (a.kind === 'slot') {
        const mins = a.service.mins || (hm(a.end) - hm(a.start));
        if (busy(cur, change.move.date, a.id).some(([s, e]) => t < e && t + mins > s)) throw new HttpError(409, 'taken', 'That time clashes with another booking.');
        a.start = fmt(t); a.end = fmt(t + mins);
      }
      a.date = change.move.date; a.reminded = ''; a.log = (a.log || []).concat([{ at: now, what: 'moved' }]);
    }
    if (change.status) {
      if (!['done', 'noshow', 'cancelled', 'booked', 'declined'].includes(change.status)) throw new HttpError(400, 'invalid', 'Unknown change.');
      a.status = change.status; if (change.status === 'cancelled') a.cancelledBy = 'business';
      a.log = (a.log || []).concat([{ at: now, what: change.status }]);
    }
    if (change.note != null) a.note = multi(change.note, 800);
    a.updatedAt = now; appt = a; return cur;
  });
  if (appt.kind === 'slot' && appt.status === 'booked' && (change.move || before.status !== 'booked')) await addReminder(appt.date, email, appt.id);
  let mailed = false;
  if (sendMail && appt.client.email && cfg.slug) {
    const c = appt.client, ml = manageLink(cfg.slug, appt.token);
    if (change.move) mailed = await mailClient(cfg, email, c.email, `🔁 New time: ${appt.service.name}, ${whenText(appt)}`, `Hi ${c.name},\n\nYour booking with ${cfg.name} has moved to ${whenText(appt)}.\n\n${detailsText(cfg, appt)}\n\nCan't make the new time? ${ml}`);
    else if (change.status === 'booked' && before.status === 'pending') mailed = await mailClient(cfg, email, c.email, `✅ Confirmed: ${appt.service.name}, ${niceDate(appt.date)}`, `Hi ${c.name},\n\nGood news — ${cfg.name} can do ${niceDate(appt.date)}.\n\n${detailsText(cfg, appt)}\n\nThey'll be in touch about the details. To cancel: ${ml}`);
    else if (change.status === 'declined') mailed = await mailClient(cfg, email, c.email, `About your request for ${niceDate(appt.date)}`, `Hi ${c.name},\n\nThank you for your request. Unfortunately ${cfg.name} isn't available on ${niceDate(appt.date)}.${change.reason ? '\n\n' + one(change.reason, 300) : ''}\n\nYou're welcome to ask for another date: ${linkFor(cfg.slug)}`);
    else if (change.status === 'cancelled') mailed = await mailClient(cfg, email, c.email, `Cancelled: ${appt.service.name}, ${whenText(appt)}`, `Hi ${c.name},\n\n${cfg.name} has had to cancel your booking on ${whenText(appt)}.${change.reason ? '\n\n' + one(change.reason, 300) : ''}\n\nPlease book another time: ${linkFor(cfg.slug)}`);
  }
  return { item: listView({ items: { [appt.id]: appt } })[0], mailed };
}
async function customers(email) {
  const appts = (await getJson(apKey(email))) || { items: {} }, by = {};
  for (const a of Object.values(appts.items)) {
    const k = (a.client.email || a.client.phone || a.client.name).toLowerCase();
    const c = by[k] = by[k] || { name: a.client.name, phone: a.client.phone, email: a.client.email, visits: 0, noshows: 0, cancels: 0, last: '', next: '' };
    if (a.client.phone && !c.phone) c.phone = a.client.phone;
    if (a.status === 'done') c.visits++;
    if (a.status === 'noshow') c.noshows++;
    if (a.status === 'cancelled' && a.cancelledBy === 'client') c.cancels++;
    const today = nowUk().date;
    if (['done', 'noshow'].includes(a.status) && a.date > c.last) c.last = a.date;
    if (['booked', 'pending'].includes(a.status) && a.date >= today && (!c.next || a.date < c.next)) c.next = a.date;
  }
  return { customers: Object.values(by).sort((x, y) => (y.last || y.next).localeCompare(x.last || x.next)) };
}
async function remove(email, id) {
  await cas(apKey(email), cur => { if (!cur || !cur.items[id]) throw new HttpError(404, 'not_found', 'That booking wasn’t found.'); delete cur.items[id]; return cur; });
  return { ok: true };
}
// 📅 the Book button on business pages: listing slug → booking link, for owners who switched bookings on
const MAP = 'bk/listing-map';
async function syncListing(email, cfg) {
  const prof = (await getJson(`profiles/${core.enc(email)}`).catch(() => null)) || {};
  const ls = prof.listingSlug && (prof.listingConfirmed || prof.listingCheck === 'email_match' || prof.listingOwner) ? prof.listingSlug : '';
  await cas(MAP, cur => {
    cur = cur || { map: {}, by: {} };
    const old = cur.by[core.enc(email)];
    if (old && old !== ls) delete cur.map[old];
    if (ls && cfg.on && cfg.slug) { cur.map[ls] = cfg.slug; cur.by[core.enc(email)] = ls; } else { if (ls) delete cur.map[ls]; delete cur.by[core.enc(email)]; }
    return cur;
  });
}
async function listingMap() { const m = (await getJson(MAP)) || { map: {} }; const out = {}; for (const k of Object.keys(m.map || {})) out[k] = linkFor(m.map[k]); return out; }

module.exports = { FREE_TOTAL, PAID_MONTH, getCfg, saveCfg, overview, list, freeTimes, addByBusiness, update, customers, remove, limitMsg,
  publicPage, publicSlots, publicBook, publicManage, publicCancel, sendReminders, slotsFor, linkFor, slugify, bySlug, listingMap, syncListing };
