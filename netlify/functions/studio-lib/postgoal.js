'use strict';
/*
 * 🎯 Daily posting goal: at least 1 🎉 event, 1 📰 news and 1 ✍️ blog go live on the app + website every day, and 1 📸 Instagram post
 *   (a Board card marked ✅ Posted that day — by you or by Muse — or a Carousel Studio carousel marked ✅ Posted).
 * Counts what actually went LIVE each UK day (by publishedAt). News = News + Important Deadlines; blog = every other article.
 * HQ → Today shows today's score and the last 14 days; at 6pm an HQ alert says what's still missing.
 *   hq/postgoal   { goals: { event, news, blog }, alerted: 'YYYY-MM-DD' }
 */
const core = require('./core');
const { getJson, setJson, cas } = core;
const KEY = 'hq/postgoal', KINDS = ['event', 'news', 'blog', 'insta'];
const ukDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
function kindOf(p) {
  if (!p || p.status !== 'live' || !p.publishedAt) return '';
  if (p.kind === 'event') return 'event';
  if (p.kind !== 'article') return '';
  return p.category === 'News' || p.category === 'Important Deadlines' ? 'news' : 'blog';
}
async function goals() { const g = ((await getJson(KEY).catch(() => null)) || {}).goals || {}; const o = {}; KINDS.forEach(k => { o[k] = Math.max(0, Math.min(10, parseInt(g[k] == null ? 1 : g[k], 10) || 0)); }); return o; }
async function stats(days, now) {
  days = Math.min(60, Math.max(7, parseInt(days, 10) || 14));
  const G = await goals(), today = ukDay(now || Date.now()), from = addDays(today, -(days - 1));
  const posts = await require('./apppub').list(), by = {};
  for (let i = 0; i < days; i++) by[addDays(from, i)] = { event: [], news: [], blog: [], insta: [] };
  posts.forEach(p => { const k = kindOf(p); if (!k) return; const d = ukDay(p.publishedAt); if (by[d]) by[d][k].push({ id: p.id, title: p.title }); });
  // 📸 Instagram: Board cards marked ✅ Posted (by you or by Muse)
  const board = await require('./hq').load().catch(() => ({ items: {} }));
  const boardPosted = new Set();
  Object.entries(board.items || {}).forEach(([id, c]) => { if (c.deletedAt || c.status !== 'posted' || !c.postedAt) return; boardPosted.add(id); const d = ukDay(c.postedAt); if (by[d]) by[d].insta.push({ id, title: c.title }); });
  // 🎠 …and Carousel Studio carousels marked ✅ Posted (not counted twice if the same carousel's Board card is posted too)
  const cars = await require('./tplcarousel').list().catch(() => []);
  for (const c of cars) {
    if (c.status !== 'posted' || !c.postedAt) continue;
    const d = ukDay(c.postedAt); if (!by[d]) continue;
    const was = await getJson(`hq/pub/src/tcar-${c.id}`).catch(() => null);
    if (was && boardPosted.has(was.cardId)) continue;
    by[d].insta.push({ id: 'tcar-' + c.id, title: c.title });
  }
  const list = Object.keys(by).sort().map(d => {
    const c = {}; KINDS.forEach(k => { c[k] = by[d][k].length; });
    const missing = KINDS.filter(k => c[k] < G[k]);
    return { date: d, counts: c, items: by[d], met: !missing.length, missing };
  });
  let streak = 0; for (let i = list.length - 1; i >= 0; i--) { if (list[i].met) streak++; else if (list[i].date === today) continue; else break; }
  const past = list.filter(x => x.date !== today), metDays = past.filter(x => x.met).length;
  return { goals: G, today, days: list, streak, metDays, pastDays: past.length };
}
async function setGoals(g) {
  const o = {}; KINDS.forEach(k => { o[k] = Math.max(0, Math.min(10, parseInt(g && g[k], 10) || 0)); });
  await cas(KEY, cur => Object.assign({}, cur || {}, { goals: o })); return stats();
}
// ⏰ 6pm UK: one HQ alert if today's goal isn't met yet
async function tick() {
  const now = Date.now(), hm = new Date(now).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (hm < '18:00' || hm > '22:00') return null;
  const cur = (await getJson(KEY).catch(() => null)) || {}, today = ukDay(now);
  if (cur.alerted === today) return null;
  const s = await stats(7, now), t = s.days[s.days.length - 1];
  await setJson(KEY, Object.assign({}, cur, { alerted: today }));
  if (t.met) return null;
  const words = { event: 'event', news: 'news', blog: 'blog', insta: 'Instagram post' };
  const left = t.missing.map(k => `${s.goals[k] - t.counts[k]} ${words[k]}`).join(', ');
  await core.alert('posts', `⚠️ Still to post today: ${left} — open Today in HQ`, {}).catch(() => {});
  return { left };
}
module.exports = { stats, setGoals, tick, kindOf, KINDS };
