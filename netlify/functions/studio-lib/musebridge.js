'use strict';
/*
 * 🤖 Muse bridge — the only way Muse (Meta's AI assistant) talks to Auntie Tobi HQ.
 *
 * Muse can only SEE Board cards that are in 📅 Scheduled, have complete publish details and are ticked ✅ "Publish exactly like this".
 * It never creates content: an empty schedule means an empty queue. HQ itself never posts anything.
 *
 *   GET  /api/muse/queue?hours=24     due posts (approved Scheduled cards), each with per-platform text and signed media links
 *   POST /api/muse/claim              { cardId }                   → a 30-minute claim (409 if someone else holds it)
 *   POST /api/muse/status             { cardId, claimId, platform, state, url?, note? }   state: scheduled|published|failed|skipped-duplicate
 *   GET  /api/muse/media?c=&i=&e=&s=  the picture / video (signed link, 24 h)
 *   POST /api/muse/mcp                the same three actions as MCP tools (JSON-RPC, same token)
 *
 * Every request needs   Authorization: Bearer <token>   (made in HQ → Board → 🤖 Muse; only its SHA-256 is stored).
 * Every POST needs      Idempotency-Key: <unique per action>   (repeats get the first answer back, nothing happens twice).
 * Every call is written to the audit log and to HQ's Muse activity list.
 */
const core = require('./core');
const ps = require('./pubspec');
const pst = require('./pubstore');
const { HttpError, getJson, setJson, cas } = core;

const TOKEN = 'hq/muse/token', LOG = 'hq/muse/log';
const LEASE_MS = 30 * 60 * 1000, LINK_MS = 24 * 3600 * 1000, LATE_MS = 6 * 3600 * 1000;
const POSTABLE = ['instagram', 'facebook', 'threads'];          // WhatsApp Channel is copy-to-paste only
const MUSE_STATES = ['scheduled', 'published', 'failed', 'skipped-duplicate'];
const DONE = ['published', 'skipped-duplicate'];

// ── 🔑 the token (HQ side) ──
async function newToken(who) {
  const token = 'atm_' + core.randomToken(32);
  await setJson(TOKEN, { hash: core.sha256(token), last4: token.slice(-4), createdAt: core.nowIso(), createdBy: who || '', lastUsed: '' });
  await log('token-created', '', true, '');
  await core.audit(who || 'hq', 'muse_token_created', {}).catch(() => {});
  return token;   // shown once in HQ, never stored or logged in full
}
async function revoke(who) {
  await setJson(TOKEN, { revokedAt: core.nowIso(), revokedBy: who || '' });
  await log('token-revoked', '', true, '');
  await core.audit(who || 'hq', 'muse_token_revoked', {}).catch(() => {});
}
async function info() {
  const t = await getJson(TOKEN).catch(() => null), l = await getJson(LOG).catch(() => null);
  return { token: t && t.hash ? { last4: t.last4, createdAt: t.createdAt, lastUsed: t.lastUsed || '' } : null, log: ((l && l.items) || []).slice(0, 40) };
}
async function log(act, card, ok, note) {
  await cas(LOG, cur => { const items = ((cur && cur.items) || []); items.unshift({ at: core.nowIso(), act, card: card || '', ok: !!ok, note: String(note || '').slice(0, 200) }); return { items: items.slice(0, 200) }; }).catch(() => {});
}

async function auth(headers, ip) {
  const m = /^Bearer\s+(atm_[A-Za-z0-9_-]{20,80})\s*$/.exec(String(headers.authorization || ''));
  const t = await getJson(TOKEN).catch(() => null);
  if (!m || !t || !t.hash || !core.safeEqualHex(core.sha256(m[1]), t.hash)) {
    await core.rateLimit('muse-bad', ip || 'x', 20, 3600000, 'Too many wrong tokens — wait an hour.');
    throw new HttpError(401, 'unauthorized', 'Missing or wrong token.');
  }
  await core.rateLimit('muse', t.hash, 600, 3600000, 'Too many requests this hour.');
  if (!t.lastUsed || Date.now() - Date.parse(t.lastUsed) > 10 * 60000) await cas(TOKEN, cur => (cur && cur.hash === t.hash ? Object.assign({}, cur, { lastUsed: core.nowIso() }) : cur)).catch(() => {});
  return t.hash;
}

// ── signed media links ──
function sign(c, i, e) { return core.hmac(`muse-media|${c}|${i}|${e}`).slice(0, 40); }
function mediaUrl(base, c, i) { const e = Date.now() + LINK_MS; return `${base}/api/muse/media?c=${encodeURIComponent(c)}&i=${i}&e=${e}&s=${sign(c, i, e)}`; }
async function media(q) {
  const c = String(q.c || ''), i = parseInt(q.i, 10), e = parseInt(q.e, 10);
  if (!(i >= 0 && i < 20) || !(e > Date.now()) || !/^[a-f0-9]{40}$/.test(String(q.s || '')) || !core.safeEqualHex(sign(c, i, e), q.s)) throw new HttpError(403, 'forbidden', 'This link is wrong or has expired.');
  const spec = await pst.raw(c), m = spec && spec.media[i];
  if (!m) throw new HttpError(404, 'not_found', 'Not found.');
  if (m.kind === 'image') {
    const rec = await require('./hq').getImage(m.ref), x = rec && /^data:([^;]+);base64,(.*)$/.exec(rec.dataUrl);
    if (!x) throw new HttpError(404, 'not_found', 'Not found.');
    return { kind: 'image', mime: x[1], b64: x[2] };
  }
  const fin = require('./finished'), list = (await fin.list()).items, it = list.find(v => v.id === m.ref);
  if (!it) throw new HttpError(404, 'not_found', 'That video has gone from Finished videos.');
  return { kind: 'video', mime: 'video/mp4', parts: it.parts, size: it.size, part: n => fin.getPart(m.ref, String(n)) };
}

// ── the queue ──
function dueAt(s) { return ps.londonMs(s.date, s.time); }
async function queue(base, hours) {
  hours = Math.min(168, Math.max(1, parseInt(hours, 10) || 24));
  const now = Date.now(), until = now + hours * 3600000, hq = require('./hq'), st = await hq.load();
  const sched = Object.entries(st.items).filter(([, c]) => !c.deletedAt && c.status === 'scheduled');
  const have = new Set(await pst.ids()), all = [];
  for (const id of have) { const s = await pst.raw(id); if (s) all.push({ id, spec: s }); }
  const out = [];
  for (const [id, c] of sched) {
    if (!have.has(id)) continue;
    const s = await pst.raw(id); if (!s) continue;
    const at = dueAt(s); if (!(at <= until && at >= now - LATE_MS)) continue;
    const r = ps.check(s, Object.assign({ id }, c), Math.min(now, at - 1000));   // a post that's due now is still "in time"
    if (!r.ready) continue;
    const left = s.platforms.filter(p => POSTABLE.includes(p) && !DONE.includes((s.status[p] || {}).state));
    if (!left.length) continue;
    const claimed = s.claim && s.claim.until > now;
    out.push(payload(base, id, c, s, at, now, claimed, ps.duplicates(s, all.filter(o => o.id !== id), now)));
  }
  return { now: new Date(now).toISOString(), hours, posts: out.sort((a, b) => a.at.localeCompare(b.at)),
    note: out.length ? 'Only approved posts from Auntie Tobi HQ’s 📅 Scheduled list. Post exactly what is given.' : 'Nothing is scheduled. Do nothing — never create replacement content.' };
}
function payload(base, id, c, s, at, now, claimed, dups) {
  const P = {};
  for (const p of s.platforms) {
    const st = s.status[p] || {};
    if (p === 'whatsapp') { P.whatsapp = { target: 'Auntie Tobi WhatsApp Channel', copyOnly: true, text: ps.textFor(s, 'whatsapp'), note: 'Ready to paste by hand — not posted automatically.' }; continue; }
    P[p] = { target: p === 'facebook' ? 'Auntie Tobi Facebook Page (never a personal profile)' : p === 'instagram' ? '@auntietobi_uk' : 'Auntie Tobi on Threads', text: ps.textFor(s, p), state: st.state || 'approved', url: st.url || '' };
    if (p === 'instagram') Object.assign(P[p], { firstComment: s.firstComment, tags: s.tags, collabs: s.collabs, location: s.location });
    if (p === 'facebook') Object.assign(P[p], { location: s.location, link: s.link });
  }
  const music = s.music.title ? Object.assign({}, s.music, { note: s.music.mode === 'reminder' ? 'Licensed Instagram music cannot be attached automatically. Remind Auntie Tobi to add this song in the Instagram app at this start time.' : s.music.mode === 'baked' ? 'The music is already inside the video file — do not add another sound.' : '' }) : null;
  return { cardId: id, title: c.title, at: new Date(at).toISOString(), ukTime: `${s.date} ${s.time}`, late: at < now, format: s.format, sameMainPostForInstagramAndFacebook: true,
    platforms: P, media: s.media.map((m, i) => ({ kind: m.kind, alt: m.alt, mime: m.kind === 'video' ? 'video/mp4' : 'image/jpeg', url: mediaUrl(base, id, i) })),
    cover: s.cover ? s.media.findIndex(m => m.ref === s.cover) : -1, music, version: core.sha256(JSON.stringify(ps.fingerprint(s))).slice(0, 16),
    claimed: !!claimed, claimUntil: claimed ? new Date(s.claim.until).toISOString() : '', possibleDuplicates: dups.map(d => ({ cardId: d.cardId, platform: d.platform, url: d.url, similarity: d.score })) };
}

// ── claim / status (each POST is idempotent) ──
async function once(route, key, fn) {
  if (!/^[A-Za-z0-9_.:-]{8,120}$/.test(String(key || ''))) throw new HttpError(400, 'idempotency_key', 'Send an Idempotency-Key (8–120 letters, numbers, - _ . :) with every POST.');
  const K = `hq/muse/idem/${core.sha256(route + '|' + key).slice(0, 40)}`;
  const was = await getJson(K).catch(() => null);
  if (was && was.res) return Object.assign({}, was.res, { repeated: true });
  const res = await fn();
  await setJson(K, { at: core.nowIso(), res });
  return res;
}
async function claim(b, key) {
  return once('claim', key, async () => {
    const id = String(b.cardId || ''), card = await pst.card(id);
    if (!card || card.status !== 'scheduled') { await log('claim', id, false, 'not in Scheduled'); throw new HttpError(409, 'not_scheduled', 'That post is not in 📅 Scheduled any more — leave it.'); }
    const s0 = await pst.raw(id), at = s0 && dueAt(s0);
    const r = s0 ? ps.check(s0, card, Math.min(Date.now(), at - 1000)) : { ready: false, missing: ['No publish details'] };
    if (!r.ready) { await log('claim', id, false, 'not ready: ' + r.missing.join('; ')); throw new HttpError(409, 'not_ready', 'Not approved or not complete: ' + r.missing.join('; ')); }
    const claimId = 'cl_' + core.randomToken(12), now = Date.now();
    let clash = null;
    await cas(pst.K(id), cur => {
      if (cur.claim && cur.claim.until > now) { clash = cur.claim; return cur; }
      return Object.assign({}, cur, { claim: { id: claimId, until: now + LEASE_MS, at: new Date(now).toISOString() } });
    });
    if (clash) { await log('claim', id, false, 'already claimed'); throw new HttpError(409, 'already_claimed', 'Already claimed until ' + new Date(clash.until).toISOString() + '.'); }
    await log('claim', id, true, '30 minutes');
    await core.audit('muse', 'muse_claim', { id }).catch(() => {});
    return { ok: true, cardId: id, claimId, until: new Date(now + LEASE_MS).toISOString() };
  });
}
async function status(b, key) {
  return once('status', key, async () => {
    const id = String(b.cardId || ''), p = String(b.platform || ''), state = String(b.state || ''), url = String(b.url || '').trim(), note = String(b.note || '').slice(0, 300);
    if (!POSTABLE.includes(p)) throw new HttpError(400, 'platform', 'platform must be instagram, facebook or threads.');
    if (!MUSE_STATES.includes(state)) throw new HttpError(400, 'state', 'state must be one of ' + MUSE_STATES.join(', ') + '.');
    if (url && !/^https:\/\/\S{5,400}$/i.test(url)) throw new HttpError(400, 'url', 'url must be an https link.');
    if (state === 'published' && !url) throw new HttpError(400, 'url', 'Send the link to the live post with state published.');
    const s0 = await pst.raw(id);
    if (!s0) throw new HttpError(404, 'not_found', 'Unknown post.');
    if (!s0.claim || !b.claimId || s0.claim.id !== String(b.claimId)) { await log('status', id, false, 'wrong claim'); throw new HttpError(409, 'not_your_claim', 'Claim this post first (or your claim was replaced).'); }
    if (!s0.platforms.includes(p)) throw new HttpError(409, 'platform_not_chosen', 'Auntie Tobi did not choose ' + p + ' for this post.');
    let spec;
    await cas(pst.K(id), cur => {
      const st = Object.assign({}, cur.status || {}); st[p] = { state, url, note, at: core.nowIso() };
      const left = cur.platforms.filter(x => POSTABLE.includes(x) && !DONE.includes((st[x] || {}).state));
      spec = Object.assign({}, cur, { status: st, claim: left.length && state !== 'failed' ? cur.claim : null });
      return spec;
    });
    const left = spec.platforms.filter(x => POSTABLE.includes(x) && !DONE.includes((spec.status[x] || {}).state));
    let moved = false;
    if (!left.length) {   // every chosen platform is out (or skipped as a duplicate) → the Board card moves to ✅ Posted
      const first = POSTABLE.map(x => spec.status[x]).find(x => x && x.state === 'published' && x.url);
      const c = await pst.card(id);
      if (c && c.status === 'scheduled') { await require('./hq').save({ id, status: 'posted', postLink: first ? first.url : '' }, 'muse'); moved = true; }
    }
    await log('status', id, state !== 'failed', `${p}: ${state}${note ? ' — ' + note : ''}${moved ? ' → moved to Posted' : ''}`);
    await core.audit('muse', 'muse_status', { id, p, state, moved }).catch(() => {});
    if (state === 'failed') require('./core').alert('muse', `Muse couldn’t post “${(await pst.card(id) || {}).title || id}” to ${p}`, { id, note }).catch(() => {});
    return { ok: true, cardId: id, platform: p, state, movedToPosted: moved, remaining: left };
  });
}

// ── 🔌 MCP (JSON-RPC over HTTP, stateless) ──
const TOOLS = [
  { name: 'get_scheduled_posts', description: 'Approved posts from Auntie Tobi HQ’s 📅 Scheduled list that are due. If the list is empty, do nothing and never create content.', inputSchema: { type: 'object', properties: { hours: { type: 'number', description: 'How far ahead to look (1–168, default 24)' } } } },
  { name: 'claim_post', description: 'Claim one post for 30 minutes before publishing it. Fails if it is no longer scheduled/approved or someone else claimed it.', inputSchema: { type: 'object', properties: { cardId: { type: 'string' }, idempotencyKey: { type: 'string' } }, required: ['cardId', 'idempotencyKey'] } },
  { name: 'report_status', description: 'Report what happened on one platform: scheduled, published (with the post link), failed (with a note) or skipped-duplicate.', inputSchema: { type: 'object', properties: { cardId: { type: 'string' }, claimId: { type: 'string' }, platform: { type: 'string', enum: POSTABLE }, state: { type: 'string', enum: MUSE_STATES }, url: { type: 'string' }, note: { type: 'string' }, idempotencyKey: { type: 'string' } }, required: ['cardId', 'claimId', 'platform', 'state', 'idempotencyKey'] } },
];
async function mcp(msg, base) {
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id === undefined ? null : msg.id, error: { code, message } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(-32600, 'Invalid request');
  if (msg.id === undefined) return null;   // notifications (e.g. notifications/initialized)
  const a = (msg.params && msg.params.arguments) || {};
  switch (msg.method) {
    case 'initialize': return reply({ protocolVersion: (msg.params && msg.params.protocolVersion) || '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'auntie-tobi-hq', version: '1.0.0' },
      instructions: 'Publish only what get_scheduled_posts returns, exactly as given, at its time. Claim before posting, report every platform. Facebook means the Auntie Tobi Facebook Page. Never create or rewrite content; an empty list means do nothing.' });
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools: TOOLS });
    case 'tools/call': {
      try {
        const name = msg.params && msg.params.name;
        const r = name === 'get_scheduled_posts' ? await queue(base, a.hours) : name === 'claim_post' ? await claim(a, a.idempotencyKey) : name === 'report_status' ? await status(a, a.idempotencyKey) : null;
        if (!r) return fail(-32602, 'Unknown tool');
        return reply({ content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r });
      } catch (e) { return reply({ isError: true, content: [{ type: 'text', text: (e && e.message) || 'Failed' }] }); }
    }
    default: return fail(-32601, 'Method not found');
  }
}

// ── one entry for the HTTP function ──
async function handle({ method, path, headers, query, body, ip, base }) {
  let route = String(path || '').replace(/^.*\/(api\/muse|functions\/muse)\/?/, '').replace(/\/+$/, '').toLowerCase();
  if (/^(scheduled|scheduled-posts|posts|due)$/.test(route)) route = 'queue';   // friendly aliases for the queue
  if (route === '' && method === 'GET') return { json: { service: 'Auntie Tobi HQ — Muse bridge', auth: 'Authorization: Bearer <token>', endpoints: {
    queue: 'GET ' + base + '/api/muse/queue?hours=24', claim: 'POST ' + base + '/api/muse/claim  {"cardId"}  + Idempotency-Key header',
    status: 'POST ' + base + '/api/muse/status  {"cardId","claimId","platform","state","url","note"}  + Idempotency-Key header', mcp: 'POST ' + base + '/api/muse/mcp  (JSON-RPC, same token)' } } };
  if (route === 'media' && method === 'GET') return { media: await media(query || {}) };   // signed link instead of the token
  await auth(headers || {}, ip);
  let b = {};
  if (method === 'POST') { try { b = JSON.parse(body || '{}'); } catch (e) { throw new HttpError(400, 'bad_json', 'Send JSON.'); } }
  if (route === 'queue' && method === 'GET') { const r = await queue(base, query && query.hours); await log('queue', '', true, r.posts.length + ' due'); return { json: r }; }
  if (route === 'claim' && method === 'POST') return { json: await claim(b, headers['idempotency-key']) };
  if (route === 'status' && method === 'POST') return { json: await status(b, headers['idempotency-key']) };
  if (route === 'mcp' && method === 'POST') {
    const out = Array.isArray(b) ? (await Promise.all(b.map(m => mcp(m, base)))).filter(Boolean) : await mcp(b, base);
    return out && (!Array.isArray(out) || out.length) ? { json: out } : { status: 202 };
  }
  if (route === 'mcp' && method === 'GET') return { status: 405 };
  throw new HttpError(404, 'not_found', 'Unknown Muse route.');
}

module.exports = { handle, newToken, revoke, info, queue, claim, status, mcp, media, mediaUrl, sign, LEASE_MS, _t: { TOKEN, LOG } };
