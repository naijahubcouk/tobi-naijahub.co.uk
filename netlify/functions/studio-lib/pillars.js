'use strict';
/*
 * 🏛️ Auntie Tobi's 5 content pillars (2027): 📰 Inform · 🛠️ Help · 🔎 Show · 😂 Entertain · 💬 Connect.
 * Every idea, Board card and story has one (the AI picks it, she can change it; older ones are guessed from their words).
 * The weekly mix compares what's planned / posted against her targets (25/25/20/15/15 to start).
 *
 *   hq/pillars/cfg   { mix: { inform: 25, … } }
 */
const core = require('./core');
const { getJson, setJson } = core;

const PILLARS = ['inform', 'help', 'show', 'entertain', 'connect'];
const NAME = { inform: '📰 Inform me', help: '🛠️ Help me', show: '🔎 Show me', entertain: '😂 Entertain me', connect: '💬 Connect me' };
const DEFAULT_MIX = { inform: 25, help: 25, show: 20, entertain: 15, connect: 15 };
const ABOUT = 'INFORM ME — keep me informed (UK news, important updates, immigration/ILR, Nigerians making headlines, dates & deadlines, morning brief, in case you missed it). ' +
  'HELP ME — make UK life easier (useful discoveries, FAQs, things you should know, money-saving, driving, parenting, careers, business tips, Life in the UK / theory quizzes, checklists). ' +
  'SHOW ME — help me discover (Nigerian businesses, spotlights, events, things to do, opportunities, city recommendations, restaurants, professionals, Nollywood, Marketplace). ' +
  'ENTERTAIN ME — make me laugh and relate (POVs, expectation vs reality, only Nigerians will understand, childhood memories, healthcare humour, Nigerian parents be like, nostalgia, British vs Nigerian). ' +
  'CONNECT ME — make me feel part of a community (Nigerians share, what would you advise, family series, from the comments, ask Auntie Tobi, community wins, let’s talk, introductions, prayers).';

// best guess from the words (used when nothing was chosen)
function guess(x) {
  x = x || {};
  const s = [x.series, x.title, x.name, x.hook, x.text].filter(Boolean).join(' ').toLowerCase();
  if (/useful uk discover|things you should know|faq|how to|\btips?\b|guide|checklist|save money|money-saving|explained|driving|life in the uk|theory|parenting in|career|cv\b|job site|quiz|budget/.test(s)) return 'help';
  if (/news|update|breaking|immigration|\bilr\b|evisa|home office|headline|deadline|brief|missed|this week in|important date/.test(s)) return 'inform';
  if (/\bpov\b|expectation|reality|only nigerians|childhood|humou?r|funny|parents be like|nostalgia|british vs|relatable|😂|meme/.test(s)) return 'entertain';
  if (/business|spotlight|event|things to do|opportunit|recommend|restaurant|caterer|professional|marketplace|nollywood|discover|find|£20|food finds|shop/.test(s)) return 'show';
  if (/share|advise|family|from the comments|ask auntie|win|let.?s talk|introduc|pray|encourag|check-?in|poll|question|debate|discussion|teaser|tomorrow|good morning/.test(s)) return 'connect';
  return { discovery: 'show', 'uk-info': 'inform', community: 'connect', promo: 'help', event: 'show', motivation: 'connect' }[x.topic] || 'connect';
}
const of = x => (x && PILLARS.includes(x.pillar) ? x.pillar : guess(x));

async function cfg() {
  const c = (await getJson('hq/pillars/cfg').catch(() => null)) || {};
  const mix = {}; PILLARS.forEach(p => { const v = Number(c.mix && c.mix[p]); mix[p] = Number.isFinite(v) && v >= 0 && v <= 100 ? Math.round(v) : DEFAULT_MIX[p]; });
  return { mix, names: NAME };
}
async function saveCfg(raw) {
  const mix = {}; PILLARS.forEach(p => { const v = Number(raw && raw.mix && raw.mix[p]); mix[p] = Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : DEFAULT_MIX[p]; });
  await setJson('hq/pillars/cfg', { mix, at: core.nowIso() });
  return cfg();
}
const addDays = (s, n) => { const t = new Date(s + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
// this week's mix: Board posts planned/posted that week + stories written for that week
async function mix(mon) {
  const end = addDays(mon, 6), inWeek = d => d && d >= mon && d <= end;
  const cards = (await require('./hq').list().catch(() => [])).filter(c => c.status !== 'archived' && c.type !== 'story' && (inWeek(c.planDate) || inWeek(String(c.postedAt || '').slice(0, 10))));
  const count = () => { const o = {}; PILLARS.forEach(p => { o[p] = 0; }); return o; };
  const posts = count(), stories = count(), all = count();
  cards.forEach(c => { const p = of(c); posts[p]++; all[p]++; });
  for (let i = 0; i < 7; i++) {
    const d = await getJson(`hq/stories/d-${addDays(mon, i)}`).catch(() => null);
    Object.values((d && d.slots) || {}).forEach(s => { if (!s || !s.text) return; const p = PILLARS.includes(s.pillar) ? s.pillar : guess(s); stories[p]++; all[p]++; });
  }
  const total = PILLARS.reduce((a, p) => a + all[p], 0), c = await cfg();
  return { monday: mon, posts, stories, all, total, mix: c.mix, names: NAME };
}

module.exports = { PILLARS, NAME, DEFAULT_MIX, ABOUT, guess, of, cfg, saveCfg, mix };
