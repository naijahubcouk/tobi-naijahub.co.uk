'use strict';
/*
 * 📅 Weekly posting planner (Dec 2026): 3 posts a day, Monday to Sunday, laid out to her pillar mix
 * (📰 Inform 5 · 🛠️ Help 6 · 🔎 Show 4 · 😂 Entertain 3 · 💬 Connect 3 = 21 a week).
 * Each slot has a time, a pillar, a series (from that day's Weekly ideas series) and a line on what it is.
 * She asks for 6 ideas for a slot, picks one, and it goes on the Board and Calendar for that day and time
 * (so the weekly pillar mix fills in) — ✅ when it's posted. Nothing is written or posted by itself.
 *
 *   hq/planner/cfg            { days: { mon: [{ time, pillar, series, what }, ×3], … } }   her template (default below)
 *   hq/planner/d-YYYY-MM-DD   { slots: { 0: { ideaId, cardId, title, format, at }, … } }   what she picked for that date
 */
const core = require('./core');
const { getJson, setJson, cas, HttpError, cleanText } = core;

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_NAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const PILLARS = ['inform', 'help', 'show', 'entertain', 'connect'];
// each default slot names its series by a pattern, matched against that day's Weekly ideas series (her layout can change)
const S = (time, pillar, m, what) => ({ time, pillar, m, what });
const DEFAULT = {
  mon: [S('08:00', 'inform', null, 'This week in the UK — the changes and deadlines coming up'), S('13:00', 'help', /career blog|job.{0,4}career/i, 'A career tip carousel — CV, interviews, checking visa sponsorship'), S('19:00', 'connect', /check-in/i, 'Monday Check-In — “What’s your goal this week?”')],
  tue: [S('08:00', 'help', /save this uk guide/i, 'A Save This UK Guide carousel'), S('13:00', 'show', /business (or place )?of the week/i, 'Nigerian Business of the Week'), S('19:00', 'entertain', null, 'A relatable “Nigerian in the UK” reel or meme')],
  wed: [S('08:00', 'inform', /uk life explained/i, 'UK Life Explained'), S('13:00', 'help', /help me find it/i, 'Help Me Find It'), S('19:00', 'connect', /from the comments/i, 'From the Comments, or Tag a Nigerian')],
  thu: [S('08:00', 'help', /money-saving|value post/i, 'A money value post — saving, bills, benefits'), S('13:00', 'show', /£20/i, 'What Can £20 Get You?'), S('19:00', 'inform', null, 'A deadline or rule-change update')],
  fri: [S('08:00', 'show', /recommended these businesses/i, '“Nigerians in [city] recommended these businesses”'), S('13:00', 'inform', /weekend events/i, 'Nigerian events this weekend'), S('19:00', 'entertain', /humou?r|relatable/i, 'A Friday mood reel')],
  sat: [S('08:00', 'help', /family finds/i, 'Family Finds or a parents’ tip'), S('13:00', 'entertain', null, 'A Naija food debate — “Jollof or fried rice?”'), S('19:00', 'connect', /nigerians share/i, 'Nigerians Share')],
  sun: [S('08:00', 'inform', /7 uk updates/i, '7 UK Updates You May Have Missed'), S('13:00', 'show', /\[category\] businesses/i, 'Nigerian [Category] Businesses'), S('19:00', 'help', null, 'A Sunday reset — “Plan your week” checklist')],
};
const PILLAR_LINE = { inform: '📰 Inform — keep me informed', help: '🛠️ Help — make UK life easier', show: '🔎 Show — help me discover', entertain: '😂 Entertain — make me laugh and relate', connect: '💬 Connect — make me feel part of the community' };

const addDays = (s, n) => { const t = new Date(s + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
function dateOf(d) { const t = core.dayKey(), dow = (new Date(t + 'T12:00:00Z').getUTCDay() + 6) % 7; return addDays(t, (DAYS.indexOf(d) - dow + 7) % 7); }   // the coming Monday…Sunday (today included)
const DK = date => `hq/planner/d-${date}`;
function cleanSlot(x, def) {
  x = x || {}; def = def || {};
  const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x.time || '')) ? x.time : def.time || '12:00';
  return { time, pillar: PILLARS.includes(x.pillar) ? x.pillar : def.pillar || 'connect', series: cleanText(x.series == null ? def.series || '' : x.series, 140), what: cleanText(x.what == null ? def.what || '' : x.what, 160) };
}
async function cfg() {
  const c = (await getJson('hq/planner/cfg').catch(() => null)) || {}, ic = await require('./ideas').cfg().catch(() => ({ days: {} }));
  const days = {};
  DAYS.forEach(d => {
    const mine = c.days && Array.isArray(c.days[d]) ? c.days[d] : null, ser = (ic.days[d] && ic.days[d].series) || [];
    days[d] = mine ? mine.slice(0, 6).map((x, i) => cleanSlot(x, DEFAULT[d][i] || DEFAULT[d][0]))
      : DEFAULT[d].map(x => cleanSlot({ time: x.time, pillar: x.pillar, what: x.what, series: (x.m && ser.find(n => x.m.test(n))) || '' }));
  });
  return { days, custom: !!c.days };
}
// the week as she sees it: each day's date, slots, what's picked (and whether its Board card is posted)
async function get() {
  const c = await cfg(), cards = {};
  ((await require('./hq').list().catch(() => [])) || []).forEach(k => { cards[k.id] = k; });
  const out = {}; let filled = 0, posted = 0, total = 0;
  const plan = {}; PILLARS.forEach(p => { plan[p] = 0; });
  for (const d of DAYS) {
    const date = dateOf(d), rec = (await getJson(DK(date)).catch(() => null)) || { slots: {} };
    out[d] = { date, slots: c.days[d].map((s, i) => {
      const pick = rec.slots && rec.slots[i]; const card = pick && pick.cardId ? cards[pick.cardId] : null;
      const p = pick ? Object.assign({}, pick, { posted: !!(card && card.status === 'posted'), gone: !!(pick.cardId && !card) }) : null;
      total++; plan[s.pillar]++; if (p && !p.gone) filled++; if (p && p.posted) posted++;
      return Object.assign({}, s, { pick: p && !p.gone ? p : null });
    }) };
  }
  return { days: out, plan, total, filled, posted, custom: c.custom, today: core.dayKey() };
}
async function setSlot(day, i, raw) {
  if (!DAYS.includes(day)) throw new HttpError(400, 'invalid', 'Pick a day.');
  const c = await cfg(); const list = c.days[day]; i = Number(i);
  if (raw && raw.add) { if (list.length >= 6) throw new HttpError(400, 'invalid', 'Up to 6 posts a day.'); list.push(cleanSlot(raw, { time: '21:00', pillar: 'connect' })); }
  else if (raw && raw.remove) { if (!list[i]) throw new HttpError(404, 'not_found', 'That slot has gone — refresh.'); if (list.length <= 1) throw new HttpError(400, 'invalid', 'Keep at least one post a day.'); list.splice(i, 1); }
  else { if (!list[i]) throw new HttpError(404, 'not_found', 'That slot has gone — refresh.'); list[i] = cleanSlot(raw, list[i]); }
  list.sort((a, b) => a.time.localeCompare(b.time));
  await setJson('hq/planner/cfg', { days: c.days, at: core.nowIso() });
  return get();
}
async function reset() { await setJson('hq/planner/cfg', { at: core.nowIso() }); return get(); }
// ✨ 6 ideas for one slot: its series (if it's still on that day) + its pillar + what it is
async function ask(mon, day, i, who) {
  const c = await cfg(), s = c.days[day] && c.days[day][Number(i)];
  if (!s) throw new HttpError(404, 'not_found', 'That slot has gone — refresh.');
  const ideas = require('./ideas'), ic = await ideas.cfg(), daySeries = (ic.days[day] && ic.days[day].series) || [];
  const series = s.series && daySeries.includes(s.series) && !(ic.off || []).includes(s.series) ? s.series : '';
  const steer = `${s.what ? s.what + '. ' : ''}Every idea must be a ${PILLAR_LINE[s.pillar]} post, for ${s.time}.`;
  const r = await ideas.more(mon, day, who, { series, steer, pillar: s.pillar });
  return { fresh: r.fresh || [], week: r };
}
// she picked one → ✅ Keep (Board + Calendar for that day, at the slot's time) and it fills the slot
async function pick(mon, day, i, ideaId, who) {
  const c = await cfg(), s = c.days[day] && c.days[day][Number(i)];
  if (!s) throw new HttpError(404, 'not_found', 'That slot has gone — refresh.');
  const ideas = require('./ideas'), w = await ideas.week(mon), it = (w.days[day] || []).find(x => x.id === ideaId);
  if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
  let cardId = it.cardId || '';
  if (!cardId) { const w2 = await ideas.act(mon, day, ideaId, 'keep', who); const k = (w2.days[day] || []).find(x => x.id === ideaId); cardId = (k && k.cardId) || ''; }
  if (cardId) await require('./hq').save({ id: cardId, planTime: s.time, pillar: s.pillar }, who).catch(() => {});
  const date = dateOf(day);
  await cas(DK(date), cur => { cur = cur || { slots: {} }; cur.slots = cur.slots || {}; cur.slots[Number(i)] = { ideaId, cardId, title: cleanText(it.title, 160), format: it.format || '', series: it.series || '', at: core.nowIso() }; return cur; });
  return get();
}
async function clear(day, i) {
  const date = dateOf(day);
  await cas(DK(date), cur => { if (!cur || !cur.slots) return cur; delete cur.slots[Number(i)]; return cur; });
  return get();
}
async function tick(day, i, on, who) {
  const rec = await getJson(DK(dateOf(day))).catch(() => null), p = rec && rec.slots && rec.slots[Number(i)];
  if (!p || !p.cardId) throw new HttpError(400, 'invalid', 'Pick an idea for this slot first.');
  await require('./hq').save({ id: p.cardId, status: on ? 'posted' : 'scheduled' }, who);
  return get();
}

module.exports = { DEFAULT, DAYS, cfg, get, setSlot, reset, ask, pick, clear, tick, dateOf };
