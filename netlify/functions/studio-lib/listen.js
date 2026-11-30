'use strict';
/*
 * 🎧 Listen mode — the Life in the UK and Driving Theory practice questions as audio, to learn on the go.
 * HQ records each question once with ElevenLabs (the Quiz video voice): a "question" clip (question + options)
 * and an "answer" clip (answer + explanation), plus a 📖 Read more clip when it has been checked.
 * The app and the test website play them in order with a pause to think in between.
 *   listen/<bank>   { voice, model, items: { <id>: { q, a, m, t } }, at }   q/a/m = recorded clip ids, t = fingerprint of the words
 * Clips are the same saved voice lines Quiz videos use (hq/qv/tts/<hash>), so nothing is ever paid for twice.
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, cas } = core;
const qv = require('./quizvideo');

const BANKS = ['lifeuk', 'drive'];
const KEY = b => `listen/${b}`;
const hashOf = (voice, model, text) => crypto.createHash('sha1').update([voice, qv.MODELS[model] || qv.MODELS.flash, String(text).replace(/\s+/g, ' ').trim().slice(0, 600)].join('|')).digest('hex').slice(0, 32);

async function status(bank) {
  if (!BANKS.includes(bank)) throw new HttpError(400, 'invalid', 'Unknown test.');
  const ix = (await getJson(KEY(bank)).catch(() => null)) || { voice: '', model: 'flash', items: {} };
  const items = {}; Object.keys(ix.items || {}).forEach(id => { items[id] = ix.items[id].t; });
  return { voice: ix.voice || '', model: ix.model || 'flash', items, at: ix.at || '' };
}

// record a few questions: [{ id, t, q, a, m }] (the words are built in HQ from the checked questions)
async function make(bank, list, voice, model, who) {
  if (!BANKS.includes(bank)) throw new HttpError(400, 'invalid', 'Unknown test.');
  if (!/^[A-Za-z0-9]{10,40}$/.test(String(voice || ''))) throw new HttpError(400, 'invalid', 'Choose a voice first.');
  model = model === 'natural' ? 'natural' : 'flash';
  list = (Array.isArray(list) ? list : []).slice(0, 4);
  const ix = (await getJson(KEY(bank)).catch(() => null)) || {};
  if (ix.voice && (ix.voice !== voice || (ix.model || 'flash') !== model)) {
    // a new voice: start the recordings again (old clips stay saved, so switching back is free)
    await cas(KEY(bank), x => Object.assign({}, x || {}, { voice, model, items: {}, at: core.nowIso() }));
  }
  const done = [];
  for (const it of list) {
    const id = parseInt(it.id, 10); if (!(id > 0)) continue;
    const parts = { q: String(it.q || '').slice(0, 600), a: String(it.a || '').slice(0, 600), m: String(it.m || '').slice(0, 600) };
    if (!parts.q || !parts.a) continue;
    const out = { t: String(it.t || '').slice(0, 40) };
    for (const k of ['q', 'a', 'm']) {
      if (!parts[k]) { out[k] = ''; continue; }
      await qv.speak({ text: parts[k], voice, model });
      out[k] = hashOf(voice, model, parts[k]);
    }
    done.push([id, out]);
  }
  await cas(KEY(bank), x => {
    x = Object.assign({ items: {} }, x || {}); x.voice = voice; x.model = model; x.items = Object.assign({}, x.items);
    done.forEach(([id, o]) => { x.items[id] = o; }); x.at = core.nowIso(); x.by = who || ''; return x;
  });
  return Object.assign(await status(bank), { made: done.length });
}
async function forget(bank, ids) {
  ids = (Array.isArray(ids) ? ids : []).map(x => String(parseInt(x, 10))).filter(x => x !== 'NaN');
  await cas(KEY(bank), x => { if (!x) return x; ids.forEach(id => { delete x.items[id]; }); return x; });
  return status(bank);
}

// ── public ──
async function publicIndex(bank) {
  if (!BANKS.includes(bank)) throw new HttpError(404, 'not_found', 'Not found.');
  const ix = (await getJson(KEY(bank)).catch(() => null)) || { items: {} };
  const items = {}; Object.keys(ix.items || {}).forEach(id => { const o = ix.items[id]; items[id] = [o.q, o.a, o.m || '']; });
  return { statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300' }, body: JSON.stringify({ bank, items, n: Object.keys(items).length, at: ix.at || '' }) };
}
async function serveClip(h) {
  if (!/^[a-f0-9]{32}$/.test(String(h || ''))) throw new HttpError(404, 'not_found', 'Not found.');
  // only clips that are part of a listen set can be fetched
  let ok = false;
  for (const b of BANKS) { const ix = await getJson(KEY(b)).catch(() => null); if (ix && Object.values(ix.items || {}).some(o => o.q === h || o.a === h || o.m === h)) { ok = true; break; } }
  if (!ok) throw new HttpError(404, 'not_found', 'Not found.');
  const rec = await getJson(`hq/qv/tts/${h}`).catch(() => null);
  const m = rec && /^data:audio\/mpeg;base64,(.+)$/.exec(rec.dataUrl || '');
  if (!m) throw new HttpError(404, 'not_found', 'Not found.');
  return { statusCode: 200, isBase64Encoded: true, headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, immutable' }, body: m[1] };
}

module.exports = { status, make, forget, publicIndex, serveClip, hashOf };
