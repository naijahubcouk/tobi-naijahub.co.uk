'use strict';
/*
 * Stripe webhook: Business Studio Pro subscriptions and Business Club payment-link purchases (automatic Business Studio access).
 * Endpoint: https://<your-site>/.netlify/functions/studio-stripe-webhook
 * Every event is signature-checked, then the customer's subscriptions are re-read from Stripe
 * and the member's access is rewritten — so retries, duplicates and out-of-order events are safe.
 */
const core = require('../core');
const stripe = require('../stripe');
const club = require('../club');
const credits = require('../credits');
const { HttpError, handler } = core;

const HANDLED = new Set([
  'checkout.session.completed',
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'customer.subscription.paused', 'customer.subscription.resumed',
  'invoice.paid', 'invoice.payment_failed', 'invoice.payment_action_required',
  'charge.refunded', 'charge.dispute.created',
]);

exports.handler = handler(async (ctx) => {
  const ev = ctx.event;
  let raw = ev.body || '';
  if (ev.isBase64Encoded) raw = Buffer.from(raw, 'base64').toString('utf8');
  const event = stripe.verifyWebhook(raw, core.header(ev, 'stripe-signature'));

  if (!HANDLED.has(event.type)) return { received: true, ignored: true };
  if (!/^evt_[A-Za-z0-9]+$/.test(event.id || '')) throw new HttpError(400, 'bad_event', 'Bad event.');
  if (await core.getJson(`stripe-events/${event.id}`)) return { received: true, duplicate: true };

  const obj = (event.data && event.data.object) || {};
  const done = async (out) => { await core.setJson(`stripe-events/${event.id}`, { type: event.type, at: Date.now() }); return out; };

  // ⭐ Pass Pack (Life in the UK / Driving Theory practice) — its own Payment Links
  const passpack = require('../passpack');
  if (event.type === 'checkout.session.completed' && await passpack.isPassSession(obj)) {
    const r = await passpack.fulfil(obj);
    return done({ received: true, pass: r.ok ? (r.duplicate ? 'duplicate' : 'unlocked') : r.reason });
  }
  if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') {
    const r = await passpack.onRefund(obj, event.type).catch(e => { console.error('[studio] pass refund handling failed', e && e.message); return null; });
    if (r) return done({ received: true, pass: r });
  }
  // AI credit top-up (one-off payment) → add the credits once.
  if (event.type === 'checkout.session.completed' && credits.isCreditSession(obj)) {
    const r = await credits.fromSession(obj);
    return done({ received: true, credits: r.ok ? (r.duplicate ? 'duplicate' : 'added') : r.reason });
  }
  if (event.type === 'charge.refunded') {
    const r = await credits.onRefund(obj).catch(e => { console.error('[studio] credit refund handling failed', e && e.message); return null; });
    if (r) return done({ received: true, creditsRemoved: r.removed });
  }
  // Business Club payment link → automatic Business Studio access.
  if (event.type === 'checkout.session.completed' && club.isClubSession(obj)) {
    const r = await club.activateFromSession(obj);
    return done({ received: true, club: r.ok ? (r.isNew ? 'joined' : 'renewed') : r.reason });
  }
  if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') {
    await club.alertRefundOrDispute(event.type, obj);
    return done({ received: true, alerted: true });
  }
  const customerId = typeof obj.customer === 'string' ? obj.customer : (obj.customer && obj.customer.id);
  if (!customerId) return { received: true, ignored: true };

  // Link a brand-new customer to its member via the metadata we set at checkout.
  if (event.type === 'checkout.session.completed') {
    const email = core.normalizeEmail(obj.metadata && obj.metadata.studio_member);
    if (email && !(await core.getJson(`stripe-customers/${customerId}`))) {
      await core.setJson(`stripe-customers/${customerId}`, { email });
    }
  }

  // 📅 Bookings plans (their own yearly subscriptions)
  if (event.type !== 'charge.refunded' && event.type !== 'charge.dispute.created') await require('../bookplan').sync(customerId).catch(e => console.error('[studio] bookings plan sync failed', e && e.message));

  const result = await stripe.syncCustomer(customerId);

  if (event.type === 'invoice.payment_failed' && result) {
    await core.alert('payment_failed', 'Business Studio Pro payment failed — add-on paused until payment succeeds', { email: result.email, invoice: obj.id });
  }

  await core.setJson(`stripe-events/${event.id}`, { type: event.type, at: Date.now() });
  return { received: true };
}, { skipCsrf: true, rawBody: true });
