'use strict';
/*
 * 📅 Bookings plans (yearly Stripe subscriptions, separate from Business Club and Business Studio Plus):
 *   Free trial     2 bookings in total
 *   Bookings 100   £10 / year → 100 bookings a month
 *   Unlimited      £20 / year → no limit
 * Prices are created at checkout (no Stripe set-up needed). Renews every year; reminders 14 and 3 days before;
 * members cancel or switch in Business Studio → Bookings. Admin can give a plan for free (member.bkGrant).
 *   members/<email>.bkPlan  { plan: '100'|'unl', subscriptionId, status, currentPeriodEnd, cancelAtPeriodEnd, updatedAt }
 *   members/<email>.bkGrant { plan: '100'|'unl', until, by }
 *   bk/plan-index           { <enc email>: currentPeriodEnd }   for renewal reminders
 */
const core = require('./core');
const { HttpError, cas, getJson, setJson } = core;
const stripe = require('./stripe');

const PLANS = { '100': { name: 'Business Studio-Booking 100', pence: 1000, limit: 100, label: '£10 a year', blurb: '100 bookings a month' }, unl: { name: 'Business Studio-Booking Unlimited', pence: 2000, limit: Infinity, label: '£20 a year', blurb: 'Unlimited bookings' } };
const FREE_TOTAL = 2;
const LIVE = ['active', 'trialing', 'past_due'];
const enc = core.enc;

// what a member can do right now: { plan: 'free'|'100'|'unl', limit, per: 'total'|'month', source: 'stripe'|'grant'|'' , ... }
function planFor(member) {
  const now = Date.now();
  const p = member && member.bkPlan, g = member && member.bkGrant;
  const paid = p && LIVE.includes(p.status) && (!p.currentPeriodEnd || Date.parse(p.currentPeriodEnd) + 3 * 864e5 > now) ? p.plan : null;
  const granted = g && g.until && Date.parse(g.until) > now ? g.plan : null;
  const best = paid === 'unl' || granted === 'unl' ? 'unl' : paid === '100' || granted === '100' ? '100' : null;
  if (!best) return { plan: 'free', limit: FREE_TOTAL, per: 'total', source: '' };
  return { plan: best, limit: PLANS[best].limit, per: 'month', source: paid === best ? 'stripe' : 'grant', renews: paid === best ? p.currentPeriodEnd : null, cancelAtPeriodEnd: paid === best ? !!p.cancelAtPeriodEnd : false, grantUntil: granted === best ? g.until : null };
}
async function forEmail(email) { return planFor(await core.getMember(email)); }

// one Stripe product per plan, created once
async function productId(plan) {
  const key = 'stripe/bk-products';
  const cur = (await getJson(key)) || {};
  if (cur[plan]) return cur[plan];
  const p = await stripe.api('POST', '/products', { name: 'Auntie Tobi ' + PLANS[plan].name, description: PLANS[plan].blurb + ' in Auntie Tobi Business Studio. Renews yearly.', metadata: { bk_plan: plan } }, 'bk-product-' + plan + '-v1');
  await cas(key, c => Object.assign({}, c || {}, { [plan]: p.id }));
  return p.id;
}
const priceData = async plan => ({ currency: 'gbp', product: await productId(plan), unit_amount: PLANS[plan].pence, recurring: { interval: 'year' } });

async function startCheckout(email, plan) {
  if (!PLANS[plan]) throw new HttpError(400, 'invalid_plan', 'Choose a Business Studio-Booking plan.');
  const m = await core.getMember(email);
  if (!m) throw new HttpError(403, 'no_account', 'Sign in to Business Studio first.');
  if (m.blocked) throw new HttpError(403, 'account_blocked', 'This account has been suspended.');
  const customerId = await stripe.ensureCustomer(email);
  const live = await sync(customerId);
  if (live && live.plan && LIVE.includes(live.status)) throw new HttpError(409, 'already', 'You already have a Business Studio-Booking plan — use “Change plan” instead.');
  const nonce = core.randomToken(6);
  const s = await stripe.api('POST', '/checkout/sessions', {
    mode: 'subscription', customer: customerId,
    line_items: { 0: { quantity: 1, price_data: await priceData(plan) } },
    metadata: { studio_member: email, bk_plan: plan }, subscription_data: { metadata: { studio_member: email, bk_plan: plan } },
    custom_text: { submit: { message: 'Renews automatically every year until you cancel. We’ll remind you before each payment, and you can cancel any time in Business Studio-Booking.' } },
    success_url: `${core.appUrl()}?bk=paid#bookings`, cancel_url: `${core.appUrl()}?bk=cancelled#bookings`,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
  }, `bk-checkout-${core.sha256(email).slice(0, 20)}-${plan}-${nonce}`);
  return s.url;
}

// re-read the customer's Bookings subscriptions from Stripe and save the current one on the member
async function sync(customerId) {
  const email = await stripe.emailForCustomer(customerId).catch(() => null);
  if (!email) return null;
  const subs = await stripe.api('GET', '/subscriptions', { customer: customerId, status: 'all', limit: 20 });
  const ours = (subs.data || []).filter(s => s.metadata && PLANS[s.metadata.bk_plan]);
  let live = ours.filter(s => LIVE.includes(s.status)).sort((a, b) => b.created - a.created);
  if (live.length > 1) {   // a second checkout by accident: keep the newest, cancel the others at their period end
    for (const s of live.slice(1)) await stripe.api('POST', `/subscriptions/${s.id}`, { cancel_at_period_end: 'true' }, `bk-dup-${s.id}`).catch(() => {});
    await core.alert('bk_duplicate', 'Two Bookings subscriptions for one member — the older one was set not to renew (check for a refund)', { email });
    live = live.slice(0, 1);
  }
  const cur = live[0] || ours.sort((a, b) => b.created - a.created)[0] || null;
  const it = cur && ((cur.items && cur.items.data) || [])[0];
  const amt = it && it.price && it.price.unit_amount;
  const plan = cur ? (amt === PLANS.unl.pence ? 'unl' : amt === PLANS['100'].pence ? '100' : cur.metadata.bk_plan) : null;
  const end = cur && (cur.current_period_end || (it && it.current_period_end));
  const bkPlan = cur ? { plan, subscriptionId: cur.id, itemId: it ? it.id : '', status: cur.status, currentPeriodEnd: end ? new Date(end * 1000).toISOString() : null, cancelAtPeriodEnd: !!cur.cancel_at_period_end, updatedAt: core.nowIso() } : null;
  await cas(`members/${enc(email)}`, m => { if (!m) return undefined; return Object.assign({}, m, { bkPlan, updatedAt: core.nowIso() }); });
  await cas('bk/plan-index', ix => { ix = ix || {}; if (bkPlan && LIVE.includes(bkPlan.status)) ix[enc(email)] = bkPlan.currentPeriodEnd; else delete ix[enc(email)]; return ix; });
  return bkPlan;
}

async function mySub(email) {
  const m = await core.getMember(email);
  const p = m && m.bkPlan;
  if (!p || !p.subscriptionId || !LIVE.includes(p.status)) throw new HttpError(404, 'none', 'You don’t have a Business Studio-Booking plan to change.');
  return { m, p };
}
async function setRenew(email, renew) {
  const { m, p } = await mySub(email);
  await stripe.api('POST', `/subscriptions/${p.subscriptionId}`, { cancel_at_period_end: renew ? 'false' : 'true' });
  return sync(m.stripeCustomerId);
}
async function change(email, plan) {
  if (!PLANS[plan]) throw new HttpError(400, 'invalid_plan', 'Choose a Business Studio-Booking plan.');
  const { m, p } = await mySub(email);
  if (p.plan === plan) return p;
  // upgrade: charge the difference now; downgrade: credit carries to the next renewal
  await stripe.api('POST', `/subscriptions/${p.subscriptionId}`, {
    items: { 0: { id: p.itemId, price_data: await priceData(plan) } }, metadata: { bk_plan: plan, studio_member: email },
    proration_behavior: plan === 'unl' ? 'always_invoice' : 'create_prorations', cancel_at_period_end: 'false',
  }, `bk-change-${p.subscriptionId}-${plan}-${core.randomToken(4)}`);
  return sync(m.stripeCustomerId);
}

// renewal reminders: 14 and 3 days before (run daily)
async function remind() {
  const ix = (await getJson('bk/plan-index')) || {};
  let sent = 0;
  for (const k of Object.keys(ix)) {
    try {
      const end = Date.parse(ix[k]); if (!end) continue;
      const days = Math.round((end - Date.now()) / 864e5);
      if (days !== 14 && days !== 3) continue;
      const email = decodeURIComponent(k);
      const m = await core.getMember(email); const p = m && m.bkPlan;
      if (!p || p.cancelAtPeriodEnd || !LIVE.includes(p.status)) continue;
      const tag = p.currentPeriodEnd + '-' + days;
      if (p.reminded === tag) continue;
      const when = new Date(end).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
      await core.sendEmail([email], `Your ${PLANS[p.plan].name} plan renews on ${when}`,
        `Hi,\n\nJust a reminder: your Auntie Tobi ${PLANS[p.plan].name} plan (${PLANS[p.plan].blurb}) renews on ${when} for ${PLANS[p.plan].label.replace(' a year', '')}.\n\nNothing to do if you’d like to keep taking bookings.\nTo change or cancel, open Business Studio-Booking → Your plan: ${core.appUrl()}#bookings\n\nAuntie Tobi Business Studio`);
      await cas(`members/${k}`, mm => { if (!mm || !mm.bkPlan) return undefined; return Object.assign({}, mm, { bkPlan: Object.assign({}, mm.bkPlan, { reminded: tag }) }); });
      sent++;
    } catch (e) { console.error('[bookplan] reminder failed', e && e.message); }
  }
  return { sent };
}

function isBookingSession(obj) { return !!(obj && obj.metadata && PLANS[obj.metadata.bk_plan]); }
module.exports = { PLANS, FREE_TOTAL, planFor, forEmail, startCheckout, sync, setRenew, change, remind, isBookingSession };
