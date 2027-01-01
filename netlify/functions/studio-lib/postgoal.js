'use strict';
/*
 * 🎯 Daily posting goal: at least 1 🎉 event, 1 📰 news and 1 ✍️ blog go live on the app + website every day, and 1 📸 Instagram post
 *   (a Board card marked ✅ Posted that day — by you or by Muse — or a Carousel Studio carousel marked ✅ Posted).
 * Counts what actually went LIVE each UK day (by publishedAt). News = News + Important Deadlines; blog = every other article.
 * HQ → Today shows today's score and the last 14 days; at 6pm an HQ alert says what's still missing.
 *   hq/postgoal   { goals: { event, news, blog, dir, insta, wa, refresh }, alerted: 'YYYY-MM-DD', v2, start: 'YYYY-MM-DD', wa: { day: true } }
 * 📈 Visitor plan (Dec 2026): 2 ✍️ blog guides, 1 🏪 directory listing or business blog, 1 🎉 event, 📰 news optional (0 = never turns a day red),
 *   1 📸 Instagram, 1 💬 WhatsApp Channel message (ticked by hand). Sundays: 🔁 refresh 2 old posts instead of new blogs.
 *   hq/postgoal/dirseen { slugs: { slug: 'YYYY-MM-DD' } }   — the first UK day each directory listing was seen (listings carry no date)
 */
const core = require('./core');
const { getJson, setJson, cas } = core;
const KEY = 'hq/postgoal', SEEN = 'hq/postgoal/dirseen', KINDS = ['blog', 'dir', 'event', 'news', 'insta', 'wa', 'refresh'];
const DEF = { blog: 2, dir: 1, event: 1, news: 0, insta: 1, wa: 1, refresh: 2 };
const isSun = d => new Date(d + 'T12:00:00Z').getUTCDay() === 0;
// Sundays: refresh old posts instead of writing new blog guides; other days refresh isn't asked for
function goalsFor(G, d) { const o = Object.assign({}, G); if (isSun(d)) o.blog = 0; else o.refresh = 0; return o; }
const ukDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
const addDays = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
function kindOf(p) {
  if (!p || p.status !== 'live' || !p.publishedAt) return '';
  if (p.kind === 'event') return 'event';
  if (p.kind !== 'article') return '';
  if (p.category === 'News' || p.category === 'Important Deadlines') return 'news';
  return p.seo && p.seo.biz ? 'dir' : 'blog';   // ⭐ a business's own blog counts for the directory goal
}
// one-off: the old 1 · 1 · 1 · 1 goal becomes the visitor plan, and the plan's month 1 starts today
async function rec(now) {
  let r = (await getJson(KEY).catch(() => null)) || {};
  if (!r.v2) r = await cas(KEY, cur => { cur = cur || {}; if (cur.v2) return undefined; return Object.assign({}, cur, { v2: true, goals: Object.assign({}, DEF), start: cur.start || ukDay(now || Date.now()), wa: cur.wa || {} }); }) || r;
  return r;
}
async function goals(now) { const g = (await rec(now)).goals || {}; const o = {}; KINDS.forEach(k => { o[k] = Math.max(0, Math.min(10, parseInt(g[k] == null ? DEF[k] : g[k], 10) || 0)); }); return o; }
// 🏪 directory listings: remember the day each one first appeared (everything already listed counts as before the plan)
async function dirSeen(today) {
  let all = []; try { all = (await require('./bizdir').all()).filter(b => b && b.slug && !b.hidden && b.status !== 'pending'); } catch (_) { return null; }
  const cur = (await getJson(SEEN).catch(() => null)) || null;
  const first = !cur, slugs = Object.assign({}, cur && cur.slugs), add = all.filter(b => !slugs[b.slug]);
  if (add.length || first) { add.forEach(b => { slugs[b.slug] = first ? 'before' : today; }); await setJson(SEEN, { slugs }).catch(() => {}); }
  const name = {}; all.forEach(b => { name[b.slug] = b.name || b.slug; });
  return { slugs, name };
}
async function stats(days, now) {
  days = Math.min(60, Math.max(7, parseInt(days, 10) || 14));
  const R = await rec(now), G = await goals(now), today = ukDay(now || Date.now()), from = addDays(today, -(days - 1));
  const posts = await require('./apppub').list(), by = {};
  for (let i = 0; i < days; i++) by[addDays(from, i)] = { blog: [], dir: [], event: [], news: [], insta: [], wa: [], refresh: [] };
  posts.forEach(p => {
    const k = kindOf(p); if (k) { const d = ukDay(p.publishedAt); if (by[d]) by[d][k].push({ id: p.id, title: p.title }); }
    // 🔁 an older article re-checked that day (not one first published that day)
    const ck = p.status === 'live' && p.kind === 'article' && p.seo && p.seo.checkedAt;
    if (ck && by[ck] && ukDay(p.publishedAt) !== ck) by[ck].refresh.push({ id: p.id, title: p.title });
  });
  const ds = await dirSeen(today);
  if (ds) Object.entries(ds.slugs).forEach(([slug, d]) => { if (by[d] && ds.name[slug]) by[d].dir.push({ id: slug, title: ds.name[slug] }); });
  Object.keys(R.wa || {}).forEach(d => { if (by[d] && R.wa[d]) by[d].wa.push({ id: 'wa', title: 'WhatsApp Channel message' }); });
  // 📸 Instagram posts she ticked by hand on Today ("✓ I sent it") — counted on top of Board / Carousel Studio posts
  Object.keys(R.ig || {}).forEach(d => { for (let i = 0; by[d] && i < (R.ig[d] || 0); i++) by[d].insta.push({ id: 'ig-hand-' + i, title: 'Instagram post (ticked on Today)', hand: true }); });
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
  const start = R.start || today;
  const list = Object.keys(by).sort().map(d => {
    const c = {}, g = goalsFor(G, d); KINDS.forEach(k => { c[k] = by[d][k].length; });
    const missing = d < start ? ['event', 'news', 'blog', 'insta'].filter(k => c[k] < 1) : KINDS.filter(k => c[k] < g[k]);
    return { date: d, counts: c, goals: g, items: by[d], met: !missing.length, missing };
  });
  let streak = 0; for (let i = list.length - 1; i >= 0; i--) { if (list[i].met) streak++; else if (list[i].date === today) continue; else break; }
  const past = list.filter(x => x.date !== today), metDays = past.filter(x => x.met).length;
  // 📈 which stage of the visitor plan, and directory listings added this week (Mon–Sun)
  const month = Math.floor((Date.parse(today) - Date.parse(start)) / (30.44 * 864e5)) + 1;
  const stage = month <= 3 ? { from: 1, to: 3, lo: 20, hi: 100 } : month <= 6 ? { from: 4, to: 6, lo: 100, hi: 300 } : { from: 7, to: 12, lo: 300, hi: 1000 };
  const mon = addDays(today, -((new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7));
  const dirWeek = ds ? Object.values(ds.slugs).filter(d => d !== 'before' && d >= mon && d <= today).length + posts.filter(p => kindOf(p) === 'dir' && ukDay(p.publishedAt) >= mon).length : null;
  return { goals: G, today, days: list, streak, metDays, pastDays: past.length, plan: { start, month, stage, dirWeek, dirWeekGoal: 7, theme: THEME[new Date(today + 'T12:00:00Z').getUTCDay()] } };
}
// ✍️ today's blog topic (Sunday = refresh old posts)
const THEME = ['🔁 Refresh 2–3 older posts (🔁 re-check in SEO Blog)', '💷 Jobs or money guide', '👪 Family or school guide', '🇬🇧 UK life guide (eVisa, NHS, council)', '💼 Business guide + a directory push', '🎉 Weekend events roundup', '📍 Moving to [town] as a Nigerian'];
// 💬 WhatsApp Channel message — ticked by hand (HQ can't see WhatsApp)
// 📸 "✓ I sent it" for Instagram on Today: +1 for that day (or −1 with ↺ Untick); only her own ticks are taken away
async function setIg(day, on, now) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(day)) ? day : ukDay(now || Date.now());
  await rec();
  await cas(KEY, cur => { cur = cur || {}; const ig = Object.assign({}, cur.ig); ig[d] = Math.max(0, Math.min(10, (ig[d] || 0) + (on ? 1 : -1))); if (!ig[d]) delete ig[d]; Object.keys(ig).sort().slice(0, -90).forEach(k => delete ig[k]); return Object.assign({}, cur, { ig }); });
  return stats(14, now);
}
async function setWa(day, on, now) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(day)) ? day : ukDay(now || Date.now());
  await rec();
  await cas(KEY, cur => { cur = cur || {}; const wa = Object.assign({}, cur.wa); if (on) wa[d] = true; else delete wa[d]; Object.keys(wa).sort().slice(0, -90).forEach(k => delete wa[k]); return Object.assign({}, cur, { wa }); });
  return stats(14, now);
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
  const words = { event: 'event', news: 'news', blog: 'blog guide', dir: 'directory listing', insta: 'Instagram post', wa: 'WhatsApp Channel message', refresh: 'old post to refresh' };
  const left = t.missing.map(k => { const n = t.goals[k] - t.counts[k]; return k === 'refresh' ? `${n} old post${n > 1 ? 's' : ''} to refresh` : `${n} ${words[k]}${n > 1 ? 's' : ''}`; }).join(', ');
  await core.alert('posts', `⚠️ Still to post today: ${left} — open Today in HQ`, {}).catch(() => {});
  return { left };
}
module.exports = { setIg, stats, setGoals, setWa, tick, kindOf, KINDS, DEF };
