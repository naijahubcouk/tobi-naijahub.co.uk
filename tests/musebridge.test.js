// Muse bridge end-to-end with a dummy post — run: node --test tests/   (storage is faked in memory; nothing real is touched)
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); };
core.cas = async (k, fn) => { ST[k] = cl(fn(cl(ST[k]))); return ST[k]; };
const AUD = [], ALERTS = []; core.audit = async (a, b, c) => { AUD.push([a, b, c]); }; core.alert = async (k, m) => { ALERTS.push(m); };
let RL = 0; core.rateLimit = async () => { RL++; };
const hq = require('../netlify/functions/studio-lib/hq'), pst = require('../netlify/functions/studio-lib/pubstore'), mb = require('../netlify/functions/studio-lib/musebridge');
const BASE = 'https://auntietobi.co.uk';
const iso = ms => new Date(ms).toISOString();
function ukParts(ms) { const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(ms)); const g = t => f.find(x => x.type === t).value; return { date: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}` }; }
let TOKEN = '';
const H = (extra) => Object.assign({ authorization: 'Bearer ' + TOKEN }, extra || {});
const call = (method, route, o) => mb.handle(Object.assign({ method, path: '/api/muse/' + route, headers: H(o && o.h), query: (o && o.q) || {}, body: o && o.b ? JSON.stringify(o.b) : '', ip: '1.2.3.4', base: BASE }, o && o.raw));
async function card(title, status, inMs, approve, extra) {
  const u = ukParts(Date.now() + inMs);
  ST['hq/content'] = ST['hq/content'] || { items: {} };
  const id = 'k' + Math.random().toString(36).slice(2, 10);
  ST['hq/content'].items[id] = { id, title, type: 'carousel', topic: 'community', status, planDate: u.date, planTime: u.time, caption: 'Board caption for ' + title, hashtags: [], imgs: [], createdAt: iso(Date.now()), updatedAt: iso(Date.now()) };
  ST['hq/img/iabc12345'] = { dataUrl: 'data:image/jpeg;base64,' + Buffer.from('fakejpeg').toString('base64') };
  await pst.save(id, Object.assign({ platforms: ['instagram', 'facebook', 'threads', 'whatsapp'], date: u.date, time: u.time, caption: title + ' — exactly this caption', hashtags: ['#NigeriansInUK'], captions: { threads: 'Short Threads text for ' + title, whatsapp: 'WhatsApp text for ' + title }, link: 'https://auntietobi.co.uk/articles/x', format: 'carousel', media: [{ kind: 'image', ref: 'iabc12345', alt: 'Slide 1' }, { kind: 'image', ref: 'iabc12345', alt: 'Slide 2' }], music: { title: 'Calm Down', artist: 'Rema', start: '0:42', mode: 'reminder' }, approved: !!approve }, extra || {}), 'test@x');
  return id;
}

test('locked without a token; only a hash is stored', async () => {
  await assert.rejects(call('GET', 'queue'), e => e.status === 401);
  TOKEN = await mb.newToken('admin@x');
  assert.match(TOKEN, /^atm_/);
  const raw = JSON.stringify(ST);
  assert.ok(!raw.includes(TOKEN), 'plain token must never be stored');
  assert.equal(ST['hq/muse/token'].hash, core.sha256(TOKEN));
  await assert.rejects(mb.handle({ method: 'GET', path: '/api/muse/queue', headers: { authorization: 'Bearer atm_wrongwrongwrongwrongwrongwrong' }, query: {}, base: BASE }), e => e.status === 401);
});

test('empty schedule → empty queue and "do nothing"', async () => {
  const r = (await call('GET', 'queue')).json;
  assert.equal(r.posts.length, 0); assert.match(r.note, /Do nothing/);
});

let A;
test('only approved Scheduled cards are shown (not Ready, not unapproved, not far future)', async () => {
  await card('Ready card', 'ready', 2 * 3600e3, true);
  await card('Unapproved', 'scheduled', 2 * 3600e3, false);
  const far = await card('Next week', 'scheduled', 30 * 3600e3, true);
  A = await card('Jollof tips', 'scheduled', 2 * 3600e3, true);
  let r = (await call('GET', 'queue')).json;
  assert.deepEqual(r.posts.map(p => p.cardId), [A]);
  r = (await call('GET', 'queue', { q: { hours: '48' } })).json;
  assert.deepEqual(r.posts.map(p => p.cardId).sort(), [A, far].sort());
});

test('payload: same main post for IG + FB Page, Threads text, WhatsApp copy, honest music, signed media', async () => {
  const p = (await call('GET', 'queue')).json.posts[0];
  assert.match(p.platforms.facebook.target, /Facebook Page/);
  assert.equal(p.platforms.instagram.text, p.platforms.facebook.text);
  assert.equal(p.platforms.threads.text, 'Short Threads text for Jollof tips\n\n#NigeriansInUK');
  assert.equal(p.platforms.whatsapp.copyOnly, true); assert.ok(!/#/.test(p.platforms.whatsapp.text));
  assert.match(p.music.note, /cannot be attached automatically/);
  assert.equal(p.media.length, 2); assert.equal(p.media[0].alt, 'Slide 1');
  const q = Object.fromEntries(new URL(p.media[0].url).searchParams);
  const m = (await mb.handle({ method: 'GET', path: '/api/muse/media', headers: {}, query: q, base: BASE })).media;
  assert.equal(Buffer.from(m.b64, 'base64').toString(), 'fakejpeg');
  await assert.rejects(mb.media(Object.assign({}, q, { s: q.s.replace(/.$/, c => (c === 'a' ? 'b' : 'a')) })), e => e.status === 403);
  await assert.rejects(mb.media(Object.assign({}, q, { e: String(Date.now() - 1) })), e => e.status === 403);
});

let CLAIM;
test('claim: needs an Idempotency-Key, 30-minute lock, second claimer gets 409, repeats are safe', async () => {
  await assert.rejects(call('POST', 'claim', { b: { cardId: A } }), e => e.status === 400);
  const r1 = (await call('POST', 'claim', { b: { cardId: A }, h: { 'idempotency-key': 'claim-A-0001' } })).json;
  CLAIM = r1.claimId; assert.ok(CLAIM);
  assert.ok(Math.abs(Date.parse(r1.until) - Date.now() - 30 * 60e3) < 5000);
  await assert.rejects(call('POST', 'claim', { b: { cardId: A }, h: { 'idempotency-key': 'claim-A-0002' } }), e => e.status === 409 && e.code === 'already_claimed');
  const again = (await call('POST', 'claim', { b: { cardId: A }, h: { 'idempotency-key': 'claim-A-0001' } })).json;
  assert.equal(again.claimId, CLAIM); assert.equal(again.repeated, true);
  assert.equal((await call('GET', 'queue')).json.posts[0].claimed, true);
});

test('status: claim holder only, published needs a link, repeats do nothing twice, all done → Posted', async () => {
  await assert.rejects(call('POST', 'status', { b: { cardId: A, claimId: 'cl_wrong', platform: 'instagram', state: 'published', url: 'https://instagram.com/p/x' }, h: { 'idempotency-key': 'st-bad-001' } }), e => e.status === 409);
  await assert.rejects(call('POST', 'status', { b: { cardId: A, claimId: CLAIM, platform: 'instagram', state: 'published' }, h: { 'idempotency-key': 'st-nourl-01' } }), e => e.status === 400);
  await assert.rejects(call('POST', 'status', { b: { cardId: A, claimId: CLAIM, platform: 'whatsapp', state: 'published', url: 'https://x.co/1' }, h: { 'idempotency-key': 'st-wa-0001' } }), e => e.status === 400);
  const ig = (await call('POST', 'status', { b: { cardId: A, claimId: CLAIM, platform: 'instagram', state: 'published', url: 'https://www.instagram.com/p/ABC/' }, h: { 'idempotency-key': 'st-ig-0001' } })).json;
  assert.deepEqual(ig.remaining, ['facebook', 'threads']);
  const n = AUD.length; const rep = (await call('POST', 'status', { b: { cardId: A, claimId: CLAIM, platform: 'instagram', state: 'published', url: 'https://www.instagram.com/p/ABC/' }, h: { 'idempotency-key': 'st-ig-0001' } })).json;
  assert.equal(rep.repeated, true); assert.equal(AUD.length, n, 'a repeat must not act twice');
  await call('POST', 'status', { b: { cardId: A, claimId: CLAIM, platform: 'facebook', state: 'published', url: 'https://www.facebook.com/auntietobi/posts/1' }, h: { 'idempotency-key': 'st-fb-0001' } });
  assert.equal(ST['hq/content'].items[A].status, 'scheduled');
  const th = (await call('POST', 'status', { b: { cardId: A, claimId: CLAIM, platform: 'threads', state: 'skipped-duplicate', note: 'same text posted Monday' }, h: { 'idempotency-key': 'st-th-0001' } })).json;
  assert.equal(th.movedToPosted, true);
  const c = ST['hq/content'].items[A];
  assert.equal(c.status, 'posted'); assert.equal(c.postLink, 'https://www.instagram.com/p/ABC/'); assert.equal(c.caption, 'Board caption for Jollof tips');
  assert.ok(!(await call('GET', 'queue')).json.posts.some(p => p.cardId === A), 'posted cards leave the queue');
});

test('failed: frees the claim for a retry and raises an HQ alert', async () => {
  const B = await card('Passport help', 'scheduled', 3600e3, true);
  const c = (await call('POST', 'claim', { b: { cardId: B }, h: { 'idempotency-key': 'claim-B-0001' } })).json;
  await call('POST', 'status', { b: { cardId: B, claimId: c.claimId, platform: 'instagram', state: 'failed', note: 'Instagram said try later' }, h: { 'idempotency-key': 'st-B-fail-1' } });
  assert.equal(ST['hq/pub/' + B].claim, null);
  assert.ok(ALERTS.some(a => /Passport help/.test(a)));
  assert.ok((await call('POST', 'claim', { b: { cardId: B }, h: { 'idempotency-key': 'claim-B-0002' } })).json.claimId);
});

test('changing the post in HQ after approval removes it from Muse’s queue; claim is refused', async () => {
  const C = await card('Christmas wishes', 'scheduled', 3600e3, true);
  assert.ok((await call('GET', 'queue')).json.posts.some(p => p.cardId === C));
  await pst.save(C, { caption: 'Edited after approval' }, 'admin@x');
  assert.ok(!(await call('GET', 'queue')).json.posts.some(p => p.cardId === C));
  await assert.rejects(call('POST', 'claim', { b: { cardId: C }, h: { 'idempotency-key': 'claim-C-0001' } }), e => e.status === 409 && e.code === 'not_ready');
});

test('possible duplicate of something published in the last 14 days is flagged', async () => {
  const D = await card('Jollof tips', 'scheduled', 3600e3, true);   // same words as the post published above
  const p = (await call('GET', 'queue')).json.posts.find(x => x.cardId === D);
  assert.ok(p.possibleDuplicates.some(d => d.cardId === A && d.platform === 'instagram'));
});

test('MCP: initialize, tools/list, tools/call — same token', async () => {
  const init = (await call('POST', 'mcp', { b: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } } })).json;
  assert.equal(init.result.serverInfo.name, 'auntie-tobi-hq');
  assert.equal((await call('POST', 'mcp', { b: { jsonrpc: '2.0', method: 'notifications/initialized' } })).status, 202);
  const tl = (await call('POST', 'mcp', { b: { jsonrpc: '2.0', id: 2, method: 'tools/list' } })).json;
  assert.deepEqual(tl.result.tools.map(t => t.name), ['get_scheduled_posts', 'claim_post', 'report_status']);
  const q = (await call('POST', 'mcp', { b: { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_scheduled_posts', arguments: { hours: 24 } } } })).json;
  assert.ok(Array.isArray(q.result.structuredContent.posts));
  const bad = (await call('POST', 'mcp', { b: { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'claim_post', arguments: { cardId: A } } } })).json;
  assert.equal(bad.result.isError, true);
  await assert.rejects(mb.handle({ method: 'POST', path: '/api/muse/mcp', headers: {}, query: {}, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}', base: BASE }), e => e.status === 401);
});

test('switching Muse off locks it out; activity log + audit log are kept, never the token', async () => {
  await mb.revoke('admin@x');
  await assert.rejects(call('GET', 'queue'), e => e.status === 401);
  const info = await mb.info();
  assert.equal(info.token, null); assert.ok(info.log.length > 5);
  assert.ok(!JSON.stringify(ST).includes(TOKEN)); assert.ok(AUD.some(a => a[1] === 'muse_claim'));
  assert.ok(RL > 0, 'rate limit is checked');
});
