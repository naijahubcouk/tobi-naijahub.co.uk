// ⭐ Pass Pack: limits switch, Payment Links, unlocking (only for real paid Stripe sessions), refunds, reminders
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
core.rateLimit = async () => {}; const ALERTS = []; core.alert = async (k, m) => { ALERTS.push(m); }; core.audit = async () => {};
const SESS = {}; require('../netlify/functions/studio-lib/stripe').api = async (m, path) => {
  if (path === '/payment_links') return { data: [{ id: 'plink_L', url: 'https://buy.stripe.com/life123' }], has_more: false };
  const id = path.split('/').pop(); if (!SESS[id]) throw new core.HttpError(502, 'billing_error', 'x'); return SESS[id];
};
process.env.STRIPE_SECRET_KEY = 'sk_test_x';
const pp = require('../netlify/functions/studio-lib/passpack');
const S = (id, o) => (SESS[id] = { object: 'checkout.session', id, payment_status: 'paid', amount_total: 499, customer_details: { email: 'Ada@Example.com' }, payment_intent: 'pi_' + id, ...o });

test('switch stays off until both Payment Links are pasted; links must be Stripe links', async () => {
  assert.equal((await pp.get()).on, false);
  await assert.rejects(pp.save({ on: true }, 'a@x.com'), e => e.code === 'no_links');
  await assert.rejects(pp.save({ links: { lifeuk: 'https://evil.example/pay' } }, 'a@x.com'), e => e.status === 400);
  const c = await pp.save({ links: { lifeuk: 'https://buy.stripe.com/life123', drive: 'https://buy.stripe.com/drive456' } }, 'a@x.com');
  assert.equal(c.links.lifeuk.id, 'plink_L', 'finds the link in Stripe'); assert.equal(c.links.drive.id, '');
  assert.equal((await pp.save({ on: true }, 'a@x.com')).on, true);
  const pub = JSON.parse((await pp.publicCfg()).body);
  assert.deepEqual(pub, { on: true, links: { lifeuk: 'https://buy.stripe.com/life123', drive: 'https://buy.stripe.com/drive456' } });
});

test('claim: checked with Stripe — only a paid Pass Pack session unlocks, once, for 6 months', async () => {
  await assert.rejects(pp.claim('not-a-session', '1.1.1.1'), e => e.status === 400);
  S('cs_test_unpaid000001', { client_reference_id: 'pp_lifeuk_abc', payment_status: 'unpaid' });
  await assert.rejects(pp.claim('cs_test_unpaid000001', 'ip'), e => e.status === 402);
  S('cs_test_other0000001', { client_reference_id: 'something_else' });
  await assert.rejects(pp.claim('cs_test_other0000001', 'ip'), e => e.code === 'not_pass');
  S('cs_test_good00000001', { client_reference_id: 'pp_lifeuk_abc' });
  const today = pp.ukDay(), r = await pp.claim('cs_test_good00000001', 'ip');
  assert.equal(r.bank, 'lifeuk'); assert.equal(r.email, 'ada@example.com'); assert.equal(r.until, pp.addMonths(today, 6));
  const again = await pp.claim('cs_test_good00000001', 'ip');
  assert.equal(again.until, r.until, 'the same payment never adds time twice');
  assert.deepEqual(await pp.forEmail('ADA@example.com'), { passes: { lifeuk: { until: r.until } } });
});

test('a payment from the shared link (no tag) is recognised by the link id; a second pack adds 6 more months', async () => {
  const first = (await pp.forEmail('ada@example.com')).passes.lifeuk.until;
  const r = await pp.fulfil(S('cs_test_shared000001', { payment_link: 'plink_L' }));
  assert.equal(r.ok, true); assert.equal(r.until, pp.addMonths(first, 6));
  assert.equal((await pp.fulfil(S('cs_test_unknown00001', { payment_link: 'plink_OTHER' }))).reason, 'not_pass');
});

test('full refund switches that pack off and alerts HQ; partial refund does not', async () => {
  S('cs_test_drive0000001', { client_reference_id: 'pp_drive_x', customer_details: { email: 'bo@example.com' } });
  await pp.fulfil(SESS.cs_test_drive0000001);
  assert.ok((await pp.forEmail('bo@example.com')).passes.drive);
  assert.deepEqual(await pp.onRefund({ payment_intent: 'pi_cs_test_drive0000001', refunded: false }, 'charge.refunded'), { partial: true });
  assert.deepEqual(await pp.onRefund({ payment_intent: 'pi_cs_test_drive0000001', refunded: true }, 'charge.refunded'), { removed: true });
  assert.deepEqual(await pp.forEmail('bo@example.com'), { passes: {} });
  assert.ok(ALERTS.some(m => /refunded/.test(m)));
  assert.equal(await pp.onRefund({ payment_intent: 'pi_not_ours', refunded: true }, 'charge.refunded'), null, 'other refunds are left alone');
  const s = await pp.sales(); assert.equal(s.today.lifeuk, 2); assert.equal(s.today.drive, 0); assert.equal(s.takingsMonth, 998);
});

test('reminder email 7 days before the end — once', async () => {
  const h = 'pass/own/' + core.sha256('cy@example.com'), soon = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  ST[h] = { email: 'cy@example.com', lifeuk: { until: soon, since: '2026-07-01', reminded: '' } };
  ST['hq/pass/sales'].items.push({ at: '2026-07-01T10:00:00Z', bank: 'lifeuk', email: 'cy@example.com', amount: 499, cs: 'cs_old', refunded: false });
  const SENT = []; const send = async (to, subj) => { SENT.push([to, subj]); return true; };
  assert.deepEqual(await pp.remind(send), { reminded: 1 }); assert.match(SENT[0][1], /ends on/);
  assert.equal(await pp.remind(send), null, 'only once');
});

test('6 months on from the 31st lands on the last day of a short month', () => {
  assert.equal(pp.addMonths('2026-08-31', 6), '2027-02-28');
  assert.equal(pp.addMonths('2026-12-27', 6), '2027-06-27');
});

test('Stripe webhook: a Pass Pack payment unlocks the pack (not a Club join); its refund is handled here', async () => {
  const stripe = require('../netlify/functions/studio-lib/stripe');
  let EV; stripe.verifyWebhook = () => EV;
  const wh = require('../netlify/functions/studio-lib/handlers/stripe-webhook');
  const call = async ev => { EV = ev; const r = await wh.handler({ httpMethod: 'POST', headers: { 'stripe-signature': 'x' }, body: '{}' }); return JSON.parse(r.body); };
  S('cs_test_webhook00001', { client_reference_id: 'pp_drive_w', customer_details: { email: 'dee@example.com' } });
  let r = await call({ id: 'evt_1', type: 'checkout.session.completed', data: { object: SESS.cs_test_webhook00001 } });
  assert.equal(r.pass, 'unlocked'); assert.ok((await pp.forEmail('dee@example.com')).passes.drive);
  r = await call({ id: 'evt_2', type: 'charge.refunded', data: { object: { payment_intent: 'pi_cs_test_webhook00001', refunded: true } } });
  assert.deepEqual(r.pass, { removed: true });
});
