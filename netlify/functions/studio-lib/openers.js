'use strict';
/*
 * ✍️ Article openings — every article starts differently (no more "If you're a Nigerian living in the UK…").
 * Each article gets one opening style, picked at random but never one of the last few used:
 *   hq/openers/recent  { ids: [styleId, …] }   (newest first)
 * rule(kind)        → the instruction to put in the writing prompt (and remembers the choice)
 * fixOpening(body)  → if the opening still starts with a stock phrase, rewrite just that paragraph (one small AI call)
 */
const core = require('./core');

// [id, how to open, suits news?]
const STYLES = [
  ['scene', 'Open with a short, vivid everyday moment the reader will recognise (a Saturday at the Nigerian shop, a letter on the doormat, a WhatsApp message from family). Frame it as "Picture this…" or in the second person so it is clearly an illustration, not a made-up fact. 2–3 short sentences, then the point.', false],
  ['question', 'Open with the exact question the reader is quietly asking themselves, in their own words, in quotation marks — then answer it straight away in the next sentence.', true],
  ['fact', 'Open with one surprising or little-known fact that is CONFIRMED in the notes or the official sources — never a made-up number. Then say why it matters to the reader.', true],
  ['proverb', 'Open with a real, well-known Nigerian proverb or saying (Yoruba, Igbo, Hausa or Pidgin, with a short English meaning) that genuinely fits the topic, then link it to the reader’s situation in one sentence. Never invent a proverb.', false],
  ['bold', 'Open with a bold, one-line answer or promise (e.g. "Yes, you can — and it is easier than most people think."), then one or two sentences on what the reader will learn.', true],
  ['myth', 'Open by naming a common belief or rumour people repeat about this topic ("Many people think…" / "You may have heard that…"), then correct it gently in the next sentence.', true],
  ['compare', 'Open with a short, warm comparison between how things work back home in Nigeria and how they work here in the UK, then bridge to the topic. Keep it general and respectful — no made-up specifics.', false],
  ['dialogue', 'Open with one short line of everyday speech in quotation marks — the kind of thing a friend, aunty or colleague might say about this topic — then turn it into the reader’s question.', false],
  ['warning', 'Open with a calm, practical "Before you…" line about the most common mistake people make with this topic, then say this guide will help them avoid it.', true],
  ['numbers', 'Open with a simple "Three things to know before…" style line (use the real number of key points you will cover), then name the first one in a sentence.', true],
];
const STOCK = /^\W*(if you('|’)?re a nigerian|if you are a nigerian|as a nigerian (living )?in the uk|are you a nigerian|living in the uk as a nigerian|for nigerians (living )?in the uk|whether you('|’)?re|in today('|’)?s|when it comes to|moving to the uk (can|is)|many nigerians (living )?in the uk)/i;
const BANNED = `Never start with (or put in the first sentence) stock openings such as: "If you're a Nigerian living in the UK", "As a Nigerian in the UK", "Are you a Nigerian…", "Whether you're…", "In today's…", "When it comes to…", "Moving to the UK can be…". Don't open by describing the reader's nationality at all — show it through the situation instead.`;

const KEY = 'hq/openers/recent';
async function pick(kind) {
  const pool = STYLES.filter(s => kind !== 'news' || s[2]);
  const rec = await core.getJson(KEY).catch(() => null), recent = (rec && Array.isArray(rec.ids)) ? rec.ids : [];
  const fresh = pool.filter(s => !recent.slice(0, Math.min(4, pool.length - 1)).includes(s[0]));
  const s = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))];
  await core.setJson(KEY, { ids: [s[0]].concat(recent.filter(x => x !== s[0])).slice(0, 8) }).catch(() => {});
  return s;
}
// the instruction for the writing prompt
async function rule(kind) {
  const s = await pick(kind);
  return { id: s[0], text: `OPENING (the paragraph straight after the CAPITALS headline) — make it creative and unique: ${s[1]} ${BANNED}` };
}

// the paragraph straight after the CAPITALS headline
function split(body) {
  const paras = String(body || '').split(/\n\s*\n/);
  const k = paras[0] && /\p{L}/u.test(paras[0]) && paras[0] === paras[0].toUpperCase() ? 1 : 0;
  return { paras, k };
}
async function rewritePara(paras, k, kind) {
  const s = await pick(kind), gen = require('./generate'), settings = await core.getSettings();
  const out = await gen.callModel([
    { role: 'system', content: `You rewrite ONE opening paragraph for an Auntie Tobi article (warm, simple British English, short sentences, for Nigerians in the UK). ${s[1]} ${BANNED} Keep the same meaning and every fact; add no new facts, figures or names. 2–4 short sentences. Return ONLY the new paragraph as plain text.` },
    { role: 'user', content: `ARTICLE START (for context):\n${paras.slice(0, 5).join('\n\n').slice(0, 3000)}\n\nREWRITE THIS PARAGRAPH:\n${paras[k]}` },
  ], 400, settings, { raw: true });
  gen.addGlobal(core.monthKey(), { tool: 'hq-openers', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let t = String((out && out.text) || '').trim(); if (/^["“][^"“”]*["”]$/.test(t)) t = t.slice(1, -1).trim();   // only when the whole reply is wrapped in quotes
  return t && t.length > 30 && !STOCK.test(t) ? { text: t.slice(0, 1200), style: s[0] } : null;
}
// a stock opening that slipped through → rewrite only that paragraph
async function fixOpening(body, kind) {
  const { paras, k } = split(body);
  if (!paras[k] || !STOCK.test(paras[k])) return String(body || '');
  try { const r = await rewritePara(paras, k, kind); if (r) { paras[k] = r.text; return paras.join('\n\n'); } }
  catch (e) { console.log('[openers] fix skipped:', e && e.message); }
  return String(body || '');
}
// ✍️ HQ "Fresh opening": suggest a new first paragraph (nothing is saved until you keep it)
async function suggest(body, kind) {
  const { paras, k } = split(body);
  if (!paras[k]) throw new core.HttpError(400, 'empty', 'This article has no opening paragraph to rewrite.');
  const r = await rewritePara(paras, k, kind);
  if (!r) throw new core.HttpError(502, 'ai_error', 'Auntie Tobi couldn’t write a new opening just now — try again.');
  return { old: paras[k], fresh: r.text, style: r.style };
}
function apply(body, text) {
  const { paras, k } = split(body);
  text = String(text || '').replace(/\r/g, '').replace(/\n{2,}/g, '\n').trim();
  if (text.length < 20 || text.length > 1500) throw new core.HttpError(400, 'invalid', 'That opening is too short or too long.');
  paras[k] = text; return paras.join('\n\n');
}

module.exports = { rule, fixOpening, suggest, apply, STOCK, STYLES };
