'use strict';
/*
 * ⭐ Pass Pack (Life in the UK + Driving Theory practice) — Stage 2 limits switch + Stage 3 payments. Dec 2026.
 *
 * Payments use Auntie Tobi's own Stripe Payment Links (£4.99 each), pasted into HQ → Quiz question review → ⭐ Pass Pack.
 *   Buy button → the link + client_reference_id "pp_<bank>_<random>" (+ the learner's email, if signed in).
 *   After paying, Stripe sends them back to …/practice?paid={CHECKOUT_SESSION_ID}; claim() checks that session WITH STRIPE
 *   (never trusts the address alone) and unlocks the pack. The webhook does the same, so nothing is lost if they close the tab.
 *   A pack lasts 6 months from purchase (a second purchase adds 6 months on). Full refund in Stripe → pack removed + HQ alert.
 *   Signed in with the same email (test sites: Save my progress; app: My Plan) → the pack follows them to any device.
 *   7 days before it ends: one reminder email.
 *
 * Storage:
 *   hq/pass/cfg            { on, links: { lifeuk: { url, id }, drive: { url, id } }, at, by }
 *   pass/own/<sha(email)>  { email, lifeuk: { until, since, reminded }, drive: {…} }
 *   pass/sess/<cs_…>       { h, bank, at }       (each payment counted once)
 *   pass/pi/<pi_…>         { h, bank, cs }       (to find the pack again on a refund)
 *   hq/pass/sales          { items: [{ at, bank, email, amount, cs, refunded }] }   (newest first, 1000 kept)
 */
const core = require('./core');
const { getJson, setJson, cas, HttpError } = core;
const KEY = 'hq/pass/cfg', SALES = 'hq/pass/sales', BANKS = ['lifeuk', 'drive'], MONTHS = 6;
const NAME = { lifeuk: 'Life in the UK', drive: 'Driving Theory' };
const SITE = { lifeuk: 'https://lifeinuktest.auntietobi.co.uk', drive: 'https://ukdrivingtheorytest.auntietobi.co.uk' };
const ukDay = t => new Date(t == null ? Date.now() : t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const OWN = email => 'pass/own/' + core.sha256(String(email).toLowerCase());
function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1, 12));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0, 12)).getUTCDate();
  t.setUTCDate(Math.min(d, last)); return t.toISOString().slice(0, 10);
}
const addDays = (day, n) => { const t = new Date(day + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const nice = day => new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const stripe = () => require('./stripe');

// ── settings ──
async function get() {
  const c = (await getJson(KEY).catch(() => null)) || {};
  const links = {}; BANKS.forEach(b => { const l = c.links && c.links[b]; links[b] = { url: (l && l.url) || '', id: (l && l.id) || '' }; });
  return { on: !!c.on, links, at: c.at || '', by: c.by || '' };
}
function cleanLink(u) {
  u = String(u || '').trim(); if (!u) return '';
  if (!/^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com)\/[A-Za-z0-9_\/-]{4,120}$/.test(u)) throw new HttpError(400, 'invalid', 'Paste the Stripe Payment Link exactly as Stripe shows it (it starts https://buy.stripe.com/).');
  return u;
}
// Finds the Payment Link's id (plink_…) so payments made from a shared link (without our tag) are still recognised.
async function linkId(url) {
  if (!url || !core.env('STRIPE_SECRET_KEY')) return '';
  try {
    let after = '';
    for (let i = 0; i < 5; i++) {
      const r = await stripe().api('GET', '/payment_links', { limit: 100, ...(after ? { starting_after: after } : {}) });
      const hit = (r.data || []).find(p => p.url === url); if (hit) return hit.id;
      if (!r.has_more || !(r.data || []).length) break; after = r.data[r.data.length - 1].id;
    }
  } catch (e) { console.error('[pass] link lookup failed', e && e.message); }
  return '';
}
async function save(input, by) {
  // save(true|false, by) — the switch alone (Stage 2) — or save({ on?, links? }, by)
  const o = typeof input === 'object' && input ? input : { on: !!input };
  const cur = await get(), next = { on: o.on == null ? cur.on : !!o.on, links: cur.links, at: core.nowIso(), by: String(by || '') };
  if (o.links && typeof o.links === 'object') {
    for (const b of BANKS) if (b in o.links) {
      const url = cleanLink(o.links[b]);
      next.links[b] = { url, id: url === cur.links[b].url && cur.links[b].id ? cur.links[b].id : await linkId(url) };
    }
  }
  if (next.on && !BANKS.every(b => next.links[b].url)) throw new HttpError(400, 'no_links', 'Paste both Payment Links first, so nobody hits a limit they can’t unlock.');
  await setJson(KEY, next);
  return next;
}
async function publicCfg() {
  const c = await get();
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60, s-maxage=60', 'X-Content-Type-Options': 'nosniff' },
    body: JSON.stringify({ on: c.on, links: { lifeuk: c.links.lifeuk.url, drive: c.links.drive.url } })
  };
}

// ── payments ──
async function bankOf(session) {
  if (!session || session.object !== 'checkout.session') return '';
  const m = /^pp_(lifeuk|drive)_/.exec(String(session.client_reference_id || ''));
  if (m) return m[1];
  const pl = typeof session.payment_link === 'string' ? session.payment_link : session.payment_link && session.payment_link.id;
  if (!pl) return '';
  const c = await get();
  return BANKS.find(b => c.links[b].id && c.links[b].id === pl) || '';
}
async function isPassSession(session) { return !!(await bankOf(session)); }

async function fulfil(session) {
  const bank = await bankOf(session);
  if (!bank) return { ok: false, reason: 'not_pass' };
  if (session.payment_status !== 'paid') return { ok: false, reason: 'not_paid' };
  const email = core.normalizeEmail(session.customer_details && session.customer_details.email || session.customer_email);
  if (!email) return { ok: false, reason: 'no_email' };
  const cs = String(session.id || ''), h = core.sha256(email.toLowerCase());
  const seen = await getJson('pass/sess/' + cs).catch(() => null);
  if (seen) { const o = await getJson(OWN(email)).catch(() => null); return { ok: true, duplicate: true, bank, email, until: o && o[bank] && o[bank].until }; }
  const today = ukDay(); let until = '';
  await cas(OWN(email), cur => {
    cur = cur || { email };
    const prev = cur[bank] && cur[bank].until >= today ? cur[bank].until : today;
    until = addMonths(prev, MONTHS);
    cur[bank] = { until, since: (cur[bank] && cur[bank].until >= today && cur[bank].since) || today, reminded: '' };
    return cur;
  });
  await setJson('pass/sess/' + cs, { h, bank, at: core.nowIso() });
  const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent && session.payment_intent.id;
  if (pi) await setJson('pass/pi/' + pi, { h, bank, cs, email });
  await cas(SALES, cur => {
    cur = cur || { items: [] };
    cur.items.unshift({ at: core.nowIso(), bank, email, amount: +session.amount_total || 0, cs, refunded: false });
    cur.items = cur.items.slice(0, 1000); return cur;
  });
  await core.audit(email, 'pass_bought', { bank, until }).catch(() => {});
  return { ok: true, bank, email, until };
}

// After paying, the practice page sends the Checkout Session id here; we ask Stripe whether it was really paid.
async function claim(sessionId, ip) {
  sessionId = String(sessionId || '');
  if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(sessionId)) throw new HttpError(400, 'invalid', 'That payment link isn’t right.');
  await core.rateLimit('pass-claim', ip || 'x', 30, 3600 * 1000, 'Too many tries — please wait a little and try again.');
  const s = await stripe().api('GET', '/checkout/sessions/' + encodeURIComponent(sessionId));
  const r = await fulfil(s);
  if (!r.ok) {
    if (r.reason === 'not_paid') throw new HttpError(402, 'not_paid', 'Your payment hasn’t gone through yet. Please refresh in a minute.');
    throw new HttpError(400, 'not_pass', 'We couldn’t find a Pass Pack payment for this link.');
  }
  return { bank: r.bank, until: r.until, email: r.email };
}

// What this signed-in email owns (only packs that are still running)
async function forEmail(email) {
  const o = email ? await getJson(OWN(email)).catch(() => null) : null, today = ukDay(), out = {};
  BANKS.forEach(b => { if (o && o[b] && o[b].until >= today) out[b] = { until: o[b].until }; });
  return { passes: out };
}

// charge.refunded (fully refunded) → remove the pack; a dispute → HQ alert
async function onRefund(charge, type) {
  const pi = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent && charge.payment_intent.id;
  const rec = pi ? await getJson('pass/pi/' + pi).catch(() => null) : null;
  if (!rec) return null;
  if (type === 'charge.dispute.created') {
    await core.alert('pass_dispute', `⚠️ A Pass Pack payment (${NAME[rec.bank]}) is being disputed — check Stripe`, { email: rec.email }).catch(() => {});
    return { disputed: true };
  }
  if (!charge.refunded) return { partial: true };
  await cas('pass/own/' + rec.h, cur => { if (!cur || !cur[rec.bank]) return undefined; cur[rec.bank] = { until: '', since: cur[rec.bank].since, refunded: core.nowIso() }; return cur; });
  await cas(SALES, cur => { if (!cur) return undefined; cur.items.forEach(x => { if (x.cs === rec.cs) x.refunded = true; }); return cur; });
  await core.alert('pass_refund', `↩ A ${NAME[rec.bank]} Pass Pack was refunded — it’s been switched off for that buyer`, { email: rec.email }).catch(() => {});
  return { removed: true };
}

// HQ: sales and packs running
async function sales() {
  const s = (await getJson(SALES).catch(() => null)) || { items: [] }, today = ukDay(), month = today.slice(0, 7);
  const ok = s.items.filter(x => !x.refunded);
  const count = f => BANKS.reduce((o, b) => { o[b] = ok.filter(x => x.bank === b && f(x)).length; return o; }, {});
  return {
    today: count(x => ukDay(x.at) === today), month: count(x => ukDay(x.at).slice(0, 7) === month),
    running: count(x => addMonths(ukDay(x.at), MONTHS) >= today),
    takingsMonth: ok.filter(x => ukDay(x.at).slice(0, 7) === month).reduce((a, x) => a + (x.amount || 0), 0),
    recent: s.items.slice(0, 20).map(x => ({ at: x.at, bank: x.bank, email: x.email, amount: x.amount, refunded: x.refunded }))
  };
}

// 📧 7 days before a pack ends: one friendly reminder (daily from the HQ scheduler)
async function remind(send) {
  const s = (await getJson(SALES).catch(() => null)) || { items: [] }, today = ukDay(), soon = addDays(today, 7), done = new Set();
  let sent = 0;
  for (const x of s.items) {
    const k = x.email + '|' + x.bank; if (x.refunded || done.has(k)) continue; done.add(k);
    const o = await getJson(OWN(x.email)).catch(() => null), p = o && o[x.bank];
    if (!p || p.until !== soon || p.reminded === p.until) continue;
    const name = NAME[x.bank], link = SITE[x.bank] + '/practice';
    const text = `Hello,\n\nYour ${name} Pass Pack ends on ${nice(p.until)}.\n\nIf your test is after that, you can get another Pass Pack for £4.99 to keep unlimited practice and mock tests for 6 more months: ${link}\n\nYour saved progress stays either way.\n\nGood luck with your test!\nAuntie Tobi`;
    const html = `<!doctype html><html><body style="margin:0;background:#F5F6F2;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0B1F33"><div style="max-width:500px;margin:0 auto;padding:28px 16px"><div style="background:#fff;border:1px solid #E4E2DA;border-radius:18px;padding:26px 24px">` +
      `<p style="font-size:20px;font-weight:700;margin:0 0 10px">Your Pass Pack ends in 7 days</p><p style="margin:0 0 14px;line-height:1.55">Your <b>${name}</b> Pass Pack ends on <b>${nice(p.until)}</b>. If your test is after that, you can get another Pass Pack for £4.99 to keep unlimited practice and mock tests for 6 more months.</p>` +
      `<p style="margin:0 0 18px"><a href="${link}" style="display:inline-block;background:#0B1F33;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:12px">Keep practising</a></p><p style="margin:0;color:#52606D;font-size:14px">Your saved progress stays either way. Good luck with your test!</p></div></div></body></html>`;
    const ok = await send(x.email, `Your ${name} Pass Pack ends on ${nice(p.until)}`, text, html).catch(() => false);
    if (ok) { await cas(OWN(x.email), cur => { if (!cur || !cur[x.bank]) return undefined; cur[x.bank].reminded = cur[x.bank].until; return cur; }); sent++; }
  }
  return sent ? { reminded: sent } : null;
}

// Runs from the 5-minute HQ scheduler: once a day after 10am UK
async function tick(send) {
  const hm = new Date(Date.now()).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (hm < '10:00') return null;
  const day = ukDay(), was = await getJson('hq/pass/tick').catch(() => null);
  if (was && was.day === day) return null;
  await setJson('hq/pass/tick', { day, at: core.nowIso() });
  return remind(send || require('./learners').send);
}
module.exports = { tick, get, save, publicCfg, isPassSession, fulfil, claim, forEmail, onRefund, sales, remind, addMonths, ukDay, BANKS };
