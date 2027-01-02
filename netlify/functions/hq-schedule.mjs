// ⏰ Ask Auntie scheduled prompts: every 5 minutes, runs any that are due (UK time). Never posts anything.
// (The 📝 SEO Blog writer emails the HQ admins when a draft is ready.)
import * as netlifyBlobs from '@netlify/blobs';
import v2 from './studio-lib/v2.js';
import sched from './studio-lib/asksched.js';
import clubcheck from './studio-lib/clubcheck.js';
import seoblog from './studio-lib/seoblog.js';
import nolly from './studio-lib/nolly.js';
import nollyrate from './studio-lib/nollyrate.js';
import evfind from './studio-lib/evfind.js';
import newsfind from './studio-lib/newsfind.js';
import indexnow from './studio-lib/indexnow.js';
import postsched from './studio-lib/postsched.js';
import faith from './studio-lib/faith.js';
import jobs from './studio-lib/jobs.js';
import postgoal from './studio-lib/postgoal.js';
import passpack from './studio-lib/passpack.js';
import hqBoard from './studio-lib/hq.js';
import finder from './studio-lib/finder.js';
import evmatch from './studio-lib/evmatch.js';

v2.useBlobs(netlifyBlobs);

export default async () => {
  // ⏹️ once: scheduled prompts that add ideas to the Board/Calendar are paused (she asked to stop automated ideas, 1 Jan 2027)
  try { const r = await sched.pauseIdeasOnce(); if (r) console.log('[hq-schedule] automated ideas paused', JSON.stringify(r)); } catch (e) { console.error('[hq-schedule] pause ideas', e && e.message); }
  // 🎟️ match upcoming events with Eventbrite, a few per run (2 Jan 2027)
  try { const r = await evmatch.kick(); if (r) console.log('[hq-schedule] eventbrite match started', JSON.stringify(r)); } catch (e) { console.error('[hq-schedule] eventbrite match', e && e.message); }
  try { const r = await finder.skipNotNigerianOnce(); if (r) console.log('[hq-schedule] finder: not clearly Nigerian skipped', JSON.stringify(r)); } catch (e) { console.error('[hq-schedule] finder not-ng', e && e.message); }
  try { const r = await finder.skipNoEmailOnce(); if (r) console.log('[hq-schedule] finder: no-email businesses skipped', JSON.stringify(r)); } catch (e) { console.error('[hq-schedule] finder no-email', e && e.message); }
  try { const out = await sched.runDue(15000); if (out.due) console.log('[hq-schedule]', JSON.stringify(out)); }
  catch (e) { console.error('[hq-schedule] failed', e && e.message); }
  // 💚 on/after the 1st: prepare this month's Club check-ups (never sends anything)
  try { const c = await clubcheck.autoPrepare(8000); if (c && (c.done || c.failed)) console.log('[hq-schedule] club', JSON.stringify(c)); }
  catch (e) { console.error('[hq-schedule] club failed', e && e.message); }
  // 📥 prepared articles → hidden drafts waiting for approval (once each)
  try { const d = await seoblog.importDrafts(); if (d) console.log('[hq-schedule] imported', JSON.stringify(d)); }
  catch (e) { console.error('[hq-schedule] import failed', e && e.message); }
  // 📝 SEO Blog: from the chosen hour, start today's article(s) in the background writer (drafts wait for approval in HQ)
  try { const j = await seoblog.jan27Once(); if (j) console.log('[hq-schedule] january blog plan added', JSON.stringify(j)); } catch (e) { console.error('[hq-schedule] january plan', e && e.message); }
  try { const w = await seoblog.tick(); if (w) console.log('[hq-schedule] seo', JSON.stringify(w)); }
  catch (e) { console.error('[hq-schedule] seo failed', e && e.message); }
  // 🔎 Daily Event Finder: from the chosen hour, look for new Nigerian events (waits in HQ, or posts them if "Post automatically" is on); Thursdays: the weekend round-up
  try { const f = await evfind.tick(); if (f) console.log('[hq-schedule] events', JSON.stringify(f)); }
  catch (e) { console.error('[hq-schedule] events failed', e && e.message); }
  // 📰 Daily UK News: from the chosen hour, write today's news (waits in HQ, or posts if "Post automatically" is on)
  try { const n = await newsfind.tick(); if (n) console.log('[hq-schedule] news', JSON.stringify(n)); }
  catch (e) { console.error('[hq-schedule] news failed', e && e.message); }
  // ✨ Weekly ideas are written only when she asks in HQ (6 at a time) — the 6am writer was switched off (Dec 2026)
  // ⭐ Pass Pack: once a day, a reminder email 7 days before a pack ends
  try { const r = await passpack.tick(); if (r) console.log('[hq-schedule] pass pack', JSON.stringify(r)); }
  catch (e) { console.error('[hq-schedule] pass pack failed', e && e.message); }
  // 📖 one-off: unpublished business blogs rewritten in Auntie Tobi's voice, easy to read (runs once, then never again)
  try { const r = await seoblog.bizLinksOnce(); if (r) console.log('[hq-schedule] business article links', JSON.stringify(r)); }
  catch (e) { console.error('[hq-schedule] business article links failed', e && e.message); }
  try { const r = await seoblog.revoiceOnce(); if (r) console.log('[hq-schedule] business blog rewrite', JSON.stringify(r)); }
  catch (e) { console.error('[hq-schedule] owner voice failed', e && e.message); }
  // 📍 one-off: Moving-to guides rewritten in the 12-section layout (one per run, chained)
  // 🎬 Nollywood movies: from 6am, once a day, check the followed YouTube channels (background)
  try { const r = await nolly.tick(); if (r) console.log('[hq-schedule] nollywood check started'); } catch (e) { console.error('[hq-schedule] nollywood failed', e && e.message); }
  try { const r = await nollyrate.top10Tick(); if (r) console.log('[hq-schedule] nollywood top 10 ready'); } catch (e) { console.error('[hq-schedule] nollywood top 10 failed', e && e.message); }
  try { const r = await seoblog.recatOnce(); if (r) console.log('[hq-schedule] SEO blog categories re-sorted', JSON.stringify(r)); } catch (e) { console.error('[hq-schedule] recat failed', e && e.message); }
  try { const r = await seoblog.movingNoJobsOnce(); if (r) console.log('[hq-schedule] moving-to: Auntie Tobi jobs line removed', JSON.stringify(r)); } catch (e) { console.error('[hq-schedule] moving no-jobs failed', e && e.message); }
  try { const r = await seoblog.movingRewriteOnce(); if (r) console.log('[hq-schedule] moving-to rewrite', JSON.stringify(r)); }
  catch (e) { console.error('[hq-schedule] moving-to rewrite failed', e && e.message); }
  // 📋 one-off: Board cards in Scheduled → Ready (runs once)
  try { const r = await hqBoard.scheduledToReadyOnce(); if (r) console.log('[hq-schedule] scheduled → ready', JSON.stringify(r)); }
  catch (e) { console.error('[hq-schedule] scheduled → ready failed', e && e.message); }
  // 🙏🏾 prayer reminder on Seun's phone at her prayer time (if she turned it on)
  try { const x = await postgoal.tick(); if (x) console.log('[hq-schedule] posting goal alert', JSON.stringify(x)); } catch (e) { console.error('[hq-schedule] postgoal', e && e.message); }
  try { const x = await jobs.tick(); if (x) console.log('[hq-schedule] job search', JSON.stringify(x)); } catch (e) { console.error('[hq-schedule] jobs', e && e.message); }
  try { const x = await faith.tick(); if (x) console.log('[hq-schedule] prayer reminder', JSON.stringify(x)); }
  catch (e) { console.error('[hq-schedule] prayer reminder failed', e && e.message); }
  // 🗓️ scheduled blog posts: publish the ones whose time has come (before IndexNow, so they're sent to Bing straight away)
  try { const x = await postsched.tick(); if (x) console.log('[hq-schedule] scheduled posts', JSON.stringify(x)); }
  catch (e) { console.error('[hq-schedule] scheduled posts failed', e && e.message); }
  // 📣 IndexNow: about once an hour, tell Bing (ChatGPT search / Copilot) about new or changed pages from our sitemaps
  try { const x = await indexnow.tick(); if (x) console.log('[hq-schedule] indexnow', JSON.stringify(x)); }
  catch (e) { console.error('[hq-schedule] indexnow failed', e && e.message); }
  return new Response('ok');
};
export const config = { schedule: '*/5 * * * *' };
