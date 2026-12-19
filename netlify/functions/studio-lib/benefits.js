'use strict';
/*
 * Business Club benefits tracking (admin records what each member has received; members see a summary).
 *   benefits/<email>  { years: { <membershipExpiresAt>: yearRecord } }
 * A "membership year" is identified by the member's current expiry date, so renewing starts a fresh year
 * and earlier years are kept.
 */
const core = require('./core');
const { HttpError, cas, getJson, enc, cleanText } = core;

const key = email => `benefits/${enc(email)}`;
const LOG_KINDS = ['stories', 'reposts', 'discovery', 'spots'];   // 'spots' = Business Spotlight or Collab (one benefit, Dec 2026)  // 'reposts' = Post/Reel reposts (one benefit)
const LABELS = { blog: 'Business blog', verified: 'Verification badge', stories: 'Story repost', reposts: 'Post/Reel repost', checkup: 'Business Check-Up', discovery: 'Discovery feature', spots: 'Spotlight / Collab', collabs: 'Collab', spotlight: 'Business Spotlight', groupad: 'Paid Instagram group advert', featured: 'Featured Business', marketplace: 'Marketplace listing' };

// Minimum targets per member (the aim is to over-deliver). Admin-only; members never see these.
const DEFAULT_TARGETS = { storiesWeek: 2, repostsWeek: 2, discoveryMonth: 2, spotsYear: 3, groupadYear: 1 };
const SPOT_TYPES = { spotlight: 'Business Spotlight', collab: 'Collab' };
// 📣 Spotlight / Collab is owed through the year: the 1st by month 1, the 2nd by month 4, the 3rd by month 10 (more spread over what's left)
const spotMonth = k => k < 3 ? [1, 4, 10][k] : Math.min(12, 10 + (k - 2));
const TARGETS_KEY = 'config/benefit-targets';
async function getTargets() {
  const saved = { ...((await getJson(TARGETS_KEY)) || {}) }; delete saved.reelsWeek; delete saved.collabsYear; delete saved.spotlightYear;
  return { ...DEFAULT_TARGETS, ...saved };
}
async function saveTargets(raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const next = {};
  const cur = await getTargets();
  for (const k of Object.keys(DEFAULT_TARGETS)) {
    const v = raw[k] === undefined ? cur[k] : Number(raw[k]);
    if (!Number.isInteger(v) || v < 0 || v > 50) throw new HttpError(400, 'invalid', 'Targets must be whole numbers between 0 and 50.');
    next[k] = v;
  }
  await core.setJson(TARGETS_KEY, next);
  return next;
}
const SPOTLIGHT = ['none', 'scheduled', 'done'];
const BADGE = ['unknown', 'yes', 'no', 'not_eligible'];
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !isNaN(Date.parse(d));
const httpsUrl = v => { const s = String(v || '').trim(); return /^https:\/\/[^\s"<>]{3,400}$/.test(s) ? s : ''; };

function emptyYear() {
  return {
    spotlight: { status: 'none', date: '', link: '' },
    groupad: { status: 'none', date: '', link: '' },
    featured: { done: false, date: '' },
    marketplace: { done: false, date: '' },
    blog: { done: false, date: '', link: '' },   // 📝 an article about their business on auntietobi.co.uk
    badge: 'unknown',
    stories: [], reposts: [], discovery: [], spots: [],
    checkup: { done: false, date: '', notes: '', priorities: [] },
    prioritiesDone: [],
  };
}

// Reel reposts were briefly logged on their own (Oct 2026): they belong with Post/Reel reposts.
function mergeReels(y) {
  if (!y || !Array.isArray(y.reels)) return y;
  const out = { ...y, reposts: [...(y.reposts || []), ...y.reels].sort((a, b) => (b.at || '').localeCompare(a.at || '') || (b.loggedAt || '').localeCompare(a.loggedAt || '')) };
  delete out.reels;
  return out;
}

// Spotlight and Collab became one benefit (Dec 2026): a Spotlight already marked done and every collab logged each count as one.
// y.spotlight stays only as the "next one booked for" date (its reminder in To-do).
function mergeSpots(y) {
  if (!y || y.spotsMerged) return y;
  const out = { ...y, spots: [...(y.spots || []), ...(y.collabs || []).map(e => ({ ...e, type: 'collab' }))] };
  const sp = y.spotlight || {};
  if (sp.status === 'done') { out.spots.push({ at: sp.date || (sp.loggedAt || '').slice(0, 10) || core.dayKey(), note: '', link: sp.link || '', loggedAt: sp.loggedAt || '', notify: sp.notify !== false, type: 'spotlight' }); out.spotlight = { status: 'none', date: '', link: '' }; }
  out.spots.sort((a, b) => (b.at || '').localeCompare(a.at || '') || (b.loggedAt || '').localeCompare(a.loggedAt || ''));
  delete out.collabs; out.spotsMerged = true;
  return out;
}
const tidy = y => mergeSpots(mergeReels(y));

function yearKeyOf(member) { return member && validDate(member.membershipExpiresAt) ? member.membershipExpiresAt : ''; }

async function getYear(email, member) {
  const yk = yearKeyOf(member);
  const data = (await getJson(key(email))) || { years: {} };
  return { yearKey: yk, year: yk ? tidy({ ...emptyYear(), ...(data.years[yk] || {}) }) : null, pastYears: Object.keys(data.years).filter(k => k !== yk).sort().reverse() };
}

async function change(email, member, fn) {
  const yk = yearKeyOf(member);
  if (!yk) throw new HttpError(400, 'no_membership', 'This member has no membership expiry date, so there is no membership year to record against.');
  let out;
  await cas(key(email), cur => {
    const data = cur || { years: {} };
    const y = tidy({ ...emptyYear(), ...(data.years[yk] || {}) });
    fn(y);
    y.updatedAt = core.nowIso();
    data.years[yk] = y;
    out = y;
    return data;
  });
  return { yearKey: yk, year: out };
}

// Admin: update the fixed benefits.
async function update(email, member, raw) {
  raw = raw && typeof raw === 'object' ? raw : {};
  return change(email, member, y => {
    for (const k of ['spotlight', 'groupad']) {
      if (!raw[k]) continue;
      const s = raw[k];
      const was = y[k] || {};
      let status = SPOTLIGHT.includes(s.status) ? s.status : (was.status || 'none');
      if (k === 'spotlight' && status === 'done') status = 'none';   // done ones are logged under 📣 Spotlight / Collab
      y[k] = { status, date: validDate(s.date) ? s.date : '', link: httpsUrl(s.link) };
      if (status === 'done') { y[k].loggedAt = was.status === 'done' && was.loggedAt ? was.loggedAt : core.nowIso(); y[k].notify = was.status === 'done' ? was.notify !== false : raw.notify !== false; }
    }
    for (const k of ['featured', 'marketplace']) {
      if (raw[k]) {
        const was = y[k] || {};
        y[k] = { done: !!raw[k].done, date: raw[k].done ? (validDate(raw[k].date) ? raw[k].date : core.dayKey()) : '' };
        if (y[k].done) { y[k].loggedAt = was.done && was.loggedAt ? was.loggedAt : core.nowIso(); y[k].notify = was.done ? was.notify !== false : raw.notify !== false; }
      }
    }
    if (raw.blog) {   // 📝 Business blog — ticks itself when their blog is live (see admin.js); a tick by hand still counts
      const was = y.blog || {};
      y.blog = { done: !!raw.blog.done, date: raw.blog.done ? (validDate(raw.blog.date) ? raw.blog.date : core.dayKey()) : '', link: raw.blog.done ? httpsUrl(raw.blog.link) : '' };
      if (y.blog.done) { y.blog.loggedAt = was.done && was.loggedAt ? was.loggedAt : core.nowIso(); y.blog.notify = was.done ? was.notify !== false : raw.notify !== false; }
    }
    if ('badge' in raw && BADGE.includes(raw.badge)) {
      const was = y.badge;
      y.badge = raw.badge;
      if (raw.badge === 'yes' && was !== 'yes') { y.badgeLoggedAt = core.nowIso(); y.badgeNotify = raw.notify !== false; y.badgeDate = core.dayKey(); }
      if (raw.badge !== 'yes') { delete y.badgeLoggedAt; delete y.badgeDate; }
      // Answer an open verification request.
      if (y.verify && y.verify.status === 'pending' && (raw.badge === 'yes' || raw.badge === 'not_eligible' || raw.badge === 'no')) {
        y.verify = { ...y.verify, status: raw.badge === 'yes' ? 'verified' : 'not_eligible', note: cleanText(raw.verifyNote, 400), answeredAt: core.nowIso() };
      }
    }
    if (raw.checkup) {
      const c = raw.checkup;
      const priorities = (Array.isArray(c.priorities) ? c.priorities : String(c.priorities || '').split('\n')).map(p => cleanText(p, 160)).filter(Boolean).slice(0, 5);
      const changed = JSON.stringify(priorities) !== JSON.stringify(y.checkup.priorities || []);
      y.checkup = { done: !!c.done, date: c.done ? (validDate(c.date) ? c.date : core.dayKey()) : '', notes: cleanText(c.notes, 2000), priorities };
      if (changed) y.prioritiesDone = [];
    }
  });
}

// Admin: log a Story share, repost or discovery feature.
async function log(email, member, kind, note, date, notify, link, type) {
  if (kind === 'reels') kind = 'reposts';
  if (kind === 'collabs' || kind === 'spotlight') { type = kind === 'spotlight' ? 'spotlight' : 'collab'; kind = 'spots'; }
  if (!LOG_KINDS.includes(kind)) throw new HttpError(400, 'invalid', 'Invalid type.');
  return change(email, member, y => {
    const entry = { at: validDate(date) ? date : core.dayKey(), note: cleanText(note, 200), loggedAt: core.nowIso(), notify: notify !== false };
    const l = httpsUrl(link); if (l) entry.link = l;
    if (kind === 'spots') { entry.type = SPOT_TYPES[type] ? type : 'spotlight'; if (y.spotlight && y.spotlight.status === 'scheduled') y.spotlight = { status: 'none', date: '', link: '' }; }
    y[kind] = [entry, ...(y[kind] || [])].slice(0, 400);
  });
}
async function unlog(email, member, kind, index) {
  if (!LOG_KINDS.includes(kind)) throw new HttpError(400, 'invalid', 'Invalid type.');
  return change(email, member, y => { const i = Number(index); if (Number.isInteger(i) && i >= 0) y[kind].splice(i, 1); });
}

// Member: ask to be verified with their Companies House number.
async function requestVerify(email, member, number) {
  if (!number) throw new HttpError(400, 'invalid', 'Please add your Companies House link or company number.');
  return change(email, member, y => {
    if (y.badge === 'yes') throw new HttpError(409, 'already', 'Your business is already verified.');
    y.verify = { number, at: core.nowIso(), status: 'pending' };
  });
}

// Member: tick a Check-Up priority.
async function setPriorityDone(email, member, index, done) {
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0 || i > 4) throw new HttpError(400, 'invalid', 'Invalid priority.');
  return change(email, member, y => {
    if (i >= (y.checkup.priorities || []).length) throw new HttpError(404, 'not_found', 'That priority no longer exists.');
    const set = new Set(y.prioritiesDone || []);
    if (done) set.add(i); else set.delete(i);
    y.prioritiesDone = [...set].sort();
  });
}

function lastShared(y) {
  const all = LOG_KINDS.flatMap(k => y[k] || []).map(e => e.at);
  if (y.groupad && y.groupad.status === 'done' && y.groupad.date) all.push(y.groupad.date);
  return all.sort().pop() || '';
}

// Monday of the UK week containing `day` (YYYY-MM-DD).
function weekStart(day) { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }

// Progress against the targets. `due` is what's still owed this period (never negative); `over` is how far ahead.
function progress(y, t, day, daysLeft) {
  y = y || emptyYear(); day = day || core.dayKey();
  const ws = weekStart(day), month = day.slice(0, 7);
  const cnt = (list, f) => (list || []).filter(e => f(e.at)).length;
  const one = (n, target, period) => ({ n, target, period, due: Math.max(0, target - n), over: Math.max(0, n - target), met: n >= target });
  return {
    weekStart: ws,
    stories: one(cnt(y.stories, a => a >= ws && a <= day), t.storiesWeek, 'week'),
    reposts: one(cnt(y.reposts, a => a >= ws && a <= day), t.repostsWeek, 'week'),
    discovery: one(cnt(y.discovery, a => a.slice(0, 7) === month), t.discoveryMonth, 'month'),
    spots: Object.assign(one((y.spots || []).length, t.spotsYear == null ? 3 : t.spotsYear, 'year'), spotsPace((y.spots || []).length, t.spotsYear == null ? 3 : t.spotsYear, daysLeft)),
    groupad: one(y.groupad && y.groupad.status === 'done' ? 1 : 0, t.groupadYear == null ? 1 : t.groupadYear, 'year'),
  };
}

// How many Spotlights / Collabs should be done by now, and when the next one is due (month of the membership year)
function spotsPace(n, target, daysLeft) {
  if (!Number.isFinite(daysLeft)) return { owedNow: 0, nextMonth: n < target ? spotMonth(n) : 0 };
  const month = Math.min(12, Math.max(1, Math.floor((365 - daysLeft) / (365 / 12)) + 1));   // month 1 = the first month of their year
  let owedNow = 0; for (let k = 0; k < target; k++) if (spotMonth(k) <= month) owedNow++;
  return { month, owedNow, behind: Math.max(0, owedNow - n), nextMonth: n < target ? spotMonth(n) : 0 };
}

/*
 * One entry per Club benefit — never grouped. state: done | part | due | todo | na
 *   done = delivered / met for this period · part = started · due = owed now · todo = still to do this year · na = not applicable
 * forMember=true drops targets (members only see what's been done).
 */
const BOARD = [
  ['spots', '📣', 'Spotlight / Collab'], ['groupad', '🚀', 'Group advert'], ['discovery', '💚', 'Discovery'], ['featured', '⭐', 'Featured'],
  ['marketplace', '🛍️', 'Marketplace'], ['blog', '📝', 'Business blog'], ['verified', '✅', 'Verified'], ['stories', '📲', 'Story reposts'], ['reposts', '🖼️', 'Post/Reel reposts'],
  ['checkup', '📊', 'Check-Up'], ['checkups', '💚', 'Monthly check-ups'],
];
/*
 * extra (admin only, from real data): { featured, marketplace, verified, checkups: n, checkupsOf: n }
 * Featured / Marketplace / Verified tick themselves when the listing shows it; a tick by hand still counts.
 * Spotlight is owed from halfway through the year, the group advert from 3 months before the end.
 */
function board(y, t, day, daysLeft, forMember, extra) {
  y = { ...emptyYear(), ...(y || {}) };
  const x = extra || null;
  const has = Number.isFinite(daysLeft);
  const late = has && daysLeft <= 60;
  const dueFrom = { groupad: 90 };
  const p = t ? progress(y, t, day, daysLeft) : null;
  const yearCount = k => (y[k] || []).length;
  const items = BOARD.filter(([key]) => key !== 'checkups' || x).map(([key, icon, label]) => {
    let state = 'todo', text = '';
    if (key === 'spots') {
      const n = yearCount('spots');
      if (forMember || !p) { state = n ? 'done' : 'todo'; text = n ? n + ' this year' : 'Not yet'; }
      else {
        const q = p.spots, booked = y.spotlight && y.spotlight.status === 'scheduled' ? y.spotlight.date : '';
        state = q.met ? 'done' : q.behind ? 'due' : n ? 'part' : 'todo';
        text = n + '/' + q.target + ' this year' + (q.met ? '' : q.behind ? ' · ' + q.behind + ' owed now' : booked ? ' · booked ' + booked : q.nextMonth ? ' · next by month ' + q.nextMonth : '');
      }
    } else if (key === 'groupad') {
      const s = y[key] || {};
      if (s.status === 'done') { state = 'done'; text = s.date ? 'Done ' + s.date : 'Done'; }
      else if (s.status === 'scheduled') { state = 'part'; text = s.date ? 'Booked ' + s.date : 'Booked'; }
      else { const owed = has && daysLeft <= dueFrom[key]; state = owed ? 'due' : 'todo'; text = owed ? 'Due now' : 'Not yet'; }
    } else if (key === 'checkups') {
      const n = x.checkups || 0, of = x.checkupsOf || 0;
      state = of && n >= of ? 'done' : n ? 'part' : (of ? 'due' : 'todo'); text = n + '/12 sent';

    } else if (key === 'featured' || key === 'marketplace') {
      const done = !!(y[key] && y[key].done), auto = !done && !!(x && x[key]);
      state = done || auto ? 'done' : 'due'; text = auto ? 'Live (auto)' : done ? 'Live' : 'Set up';
    } else if (key === 'blog') {
      const done = !!(y.blog && y.blog.done), auto = !done && !!(x && x.blog);
      state = done || auto ? 'done' : 'todo'; text = auto ? 'Live (auto)' : done ? 'Live' : 'Not yet';
    } else if (key === 'verified') {
      if (y.badge === 'yes') { state = 'done'; text = 'Verified'; }
      else if (y.badge === 'not_eligible') { state = 'na'; text = 'Not eligible'; }
      else if (x && x.verified) { state = 'done'; text = 'Verified (auto)'; }
      else if (y.verify && y.verify.status === 'pending') { state = forMember ? 'part' : 'due'; text = 'Request waiting'; }
      else { state = 'todo'; text = forMember ? 'Not yet' : 'Not requested'; }
    } else if (key === 'checkup') {
      state = y.checkup && y.checkup.done ? 'done' : (late ? 'due' : 'todo'); text = y.checkup && y.checkup.done ? 'Done' : 'Not yet';
    } else {  // stories / reposts (week) and discovery (month)
      if (forMember) { const n = yearCount(key); state = n ? 'done' : 'todo'; text = n ? n + ' this year' : 'Not yet'; }
      else { const q = p[key]; state = q.met ? 'done' : q.n ? 'part' : 'due'; text = q.n + '/' + q.target + (q.period === 'week' ? ' this week' : ' this month'); }
    }
    return { key, icon, label, state, text, total: LOG_KINDS.includes(key) ? yearCount(key) : undefined };
  });
  const counted = items.filter(i => i.state !== 'na');
  return { items, done: counted.filter(i => i.state === 'done').length, of: counted.length };
}

// Everything done for the member this year, newest first (what they see in Account).
function feed(y) {
  if (!y) return [];
  const out = [];
  for (const k of LOG_KINDS) for (const e of y[k] || []) out.push({ kind: k, type: e.type || '', label: k === 'spots' ? SPOT_TYPES[e.type] || LABELS.spots : LABELS[k], at: e.at, note: e.note || '', link: e.link || '', loggedAt: e.loggedAt || '', notify: e.notify !== false && !!e.loggedAt });
  for (const k of ['featured', 'marketplace']) if (y[k] && y[k].done) out.push({ kind: k, label: LABELS[k], at: y[k].date, note: 'Now live', link: '', loggedAt: y[k].loggedAt || '', notify: y[k].notify !== false && !!y[k].loggedAt });
  if (y.blog && y.blog.done) out.push({ kind: 'blog', label: LABELS.blog, at: y.blog.date, note: 'Your blog on auntietobi.co.uk is live', link: y.blog.link || '', loggedAt: y.blog.loggedAt || '', notify: y.blog.notify !== false && !!y.blog.loggedAt });
  if (y.badge === 'yes' && y.badgeLoggedAt) out.push({ kind: 'verified', label: LABELS.verified, at: y.badgeDate || y.badgeLoggedAt.slice(0, 10), note: 'Your business is verified ✓', link: '', loggedAt: y.badgeLoggedAt, notify: y.badgeNotify !== false });
  if (y.checkup && y.checkup.done) out.push({ kind: 'checkup', label: LABELS.checkup, at: y.checkup.date, note: 'Done', link: '', loggedAt: '', notify: false });
  for (const k of ['groupad']) if (y[k] && y[k].status === 'done') out.push({ kind: k, label: LABELS[k], at: y[k].date, note: '', link: y[k].link || '', loggedAt: y[k].loggedAt || '', notify: y[k].notify !== false && !!y[k].loggedAt });
  return out.sort((a, b) => (b.at || '').localeCompare(a.at || '') || (b.loggedAt || '').localeCompare(a.loggedAt || ''));
}

// The end-of-year message for renewal: built from what was logged, no AI. Plain text, ready to copy/send.
function yearSummary(y, who, extra) {
  y = { ...emptyYear(), ...(y || {}) }; who = who || {}; const x = extra || {};
  const nice = v => validDate(v) ? new Date(v + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : v;
  const n = k => (y[k] || []).length, pl = (c, w, ws) => c + ' ' + (c === 1 ? w : (ws || w + 's'));
  const lines = [];
  const sl = (y.spots || []).filter(e => e.type !== 'collab').length, co = (y.spots || []).length - sl;
  if (sl || co) lines.push('📣 ' + [sl ? pl(sl, 'Business Spotlight') : '', co ? pl(co, 'collab') : ''].filter(Boolean).join(' and '));
  if ((y.groupad || {}).status === 'done') lines.push('🚀 Your paid group advert');
  if (n('discovery')) lines.push('💚 ' + pl(n('discovery'), 'discovery feature'));
  if (n('stories')) lines.push('📲 ' + pl(n('stories'), 'Story repost'));
  if (n('reposts')) lines.push('🖼️ ' + pl(n('reposts'), 'Post/Reel repost'));
  if (y.featured.done || x.featured) lines.push('⭐ A Featured spot on the Auntie Tobi App');
  if (y.marketplace.done || x.marketplace) lines.push('🛍️ Your Marketplace listing');
  if ((y.blog && y.blog.done) || x.blog) lines.push('📝 A blog article about your business on auntietobi.co.uk');
  if (y.badge === 'yes' || x.verified) lines.push('✅ Your Verified Business tick');
  if (y.checkup.done) lines.push('📊 Your Business Check-Up');
  if (x.checkups) lines.push('💬 ' + pl(x.checkups, 'monthly check-up'));
  const hi = who.name ? 'Hi ' + who.name + ' 💚' : 'Hello 💚';
  const biz = who.business ? who.business : 'your business';
  return [hi, '', 'Your Business Club year is nearly up' + (who.expires ? ' (it renews on ' + nice(who.expires) + ')' : '') + ', so here is what we did together for ' + biz + ' this year:', '',
    ...(lines.length ? lines.map(l => '• ' + l) : ['• (nothing logged yet)']), '',
    'Thank you for being part of the Club. I would love to keep cheering you on for another year — just reply if you have any questions about renewing.', '', 'Auntie Tobi'].join('\n');
}

// What the member sees (no admin notes).
function forMember(yearKey, y) {
  if (!y) return null;
  return {
    yearKey,
    spotlight: { status: y.spotlight.status === 'scheduled' ? 'scheduled' : 'none', date: y.spotlight.status === 'scheduled' ? y.spotlight.date : '', link: '' },
    spots: (y.spots || []).map(e => ({ type: e.type || 'spotlight', label: SPOT_TYPES[e.type] || LABELS.spots, at: e.at, note: e.note || '', link: e.link || '' })),
    groupad: { status: (y.groupad || {}).status || 'none', date: (y.groupad || {}).date || '', link: (y.groupad || {}).link || '' },
    featured: y.featured, marketplace: y.marketplace, blog: y.blog || { done: false, date: '', link: '' }, badge: y.badge,
    counts: { stories: (y.stories || []).length, reposts: (y.reposts || []).length, discovery: (y.discovery || []).length, spots: (y.spots || []).length },
    board: board(y, null, null, null, true),
    feed: feed(y).map(({ kind, label, at, note, link }) => ({ kind, label, at, note, link })),
    checkup: { done: y.checkup.done, date: y.checkup.date, priorities: y.checkup.priorities || [] },
    verify: y.verify ? { status: y.verify.status, number: y.verify.number, at: y.verify.at, note: y.verify.note || '' } : null,
    prioritiesDone: y.prioritiesDone || [],
  };
}

module.exports = { SPOT_TYPES, spotsPace, mergeSpots, board, BOARD, getYear, update, log, unlog, setPriorityDone, requestVerify, forMember, lastShared, yearKeyOf, emptyYear, LOG_KINDS, LABELS, DEFAULT_TARGETS, getTargets, saveTargets, progress, feed, weekStart, yearSummary };
