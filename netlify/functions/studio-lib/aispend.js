'use strict';
/*
 * 🤖 AI spend this month (HQ Today card, admin only): the writing AI total (usage-global/<month>), split by tool
 * (recorded from 30 Dec 2026), plus 🎬 Video AI's own spend (hq/videoai-spend/<month>). Estimates in £ —
 * the providers' own dashboards are the exact bill.
 */
const core = require('./core');
const { getJson } = core;
const GROUPS = [
  [/^(caption|message|oneclick|reel|bio|promo|refine|website-read|listing|addbiz|mktai|carouselmaker|daily-tip|daily-actions|glowup|igcheck|res-ai)/, '🏢 Business Studio (members)'],
  [/^(hq-ideas|ideas|planner|daily-idea)/, '✨ Weekly ideas & planner'],
  [/^(seo|hq-appai)/, '📝 Blogs, Moving-to guides & app posts'],
  [/^carousel/, '🎠 Carousels'],
  [/^(hq-videoad|hq-voicevid|hq-remix|hq-yoruba)/, '🎬 Video ads & voice videos (writing)'],
  [/^hq-stories/, '📱 Stories'],
  [/^events/, '📅 Events'],
  [/^(news|sunday)/, '📰 News & Sunday update'],
  [/^(hq-igdm|hq-igcomment|hq-igwelcome|hq-igusers|hq-openers|hq-outreach)/, '💬 Instagram DMs, comments & outreach'],
  [/^hq-finder/, '🔎 Finder'],
  [/^hq-chat/, '🤖 Ask Auntie Tobi (HQ chat)'],
  [/^hq-books/, '📒 Bookkeeping'],
  [/^(myplan|money|school|tx|jobs)/, '📲 Auntie Tobi app tools'],
];
const groupOf = t => (GROUPS.find(g => g[0].test(t)) || [null, '🧩 Other'])[1];
async function view() {
  const month = core.monthKey(), s = await core.getSettings(), rate = Number(s.usdToGbp) || 0.79;
  const g = (await getJson(`usage-global/${month}`).catch(() => null)) || {}, v = (await getJson(`hq/videoai-spend/${month}`).catch(() => null)) || {};
  const by = {};
  Object.entries(g.tools || {}).forEach(([t, x]) => { const k = groupOf(t); by[k] = by[k] || { gbp: 0, n: 0, tools: [] }; by[k].gbp += (Number(x.usd) || 0) * rate; by[k].n += Number(x.n) || 0; by[k].tools.push(t); });
  const rows = Object.entries(by).map(([name, x]) => ({ name, gbp: Math.round(x.gbp * 100) / 100, n: x.n, tools: x.tools.sort() })).sort((a, b) => b.gbp - a.gbp);
  const writing = Math.round((Number(g.costUsd) || 0) * rate * 100) / 100, tracked = Math.round(rows.reduce((a, r) => a + r.gbp, 0) * 100) / 100, video = Math.round((Number(v.gbp) || 0) * 100) / 100;
  return { month, writing, video, total: Math.round((writing + video) * 100) / 100, uses: Number(g.runs) || 0, rows, tracked, before: Math.max(0, Math.round((writing - tracked) * 100) / 100), from: g.toolsFrom || '', warnAt: Number(s.spendWarnGbp) || 0 };
}
module.exports = { view, groupOf };
