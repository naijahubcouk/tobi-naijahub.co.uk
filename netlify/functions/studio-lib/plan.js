'use strict';
/*
 * ✅ HQ → Monthly plan: a month's goals, daily routine, weekly jobs, day-by-day jobs and scoreboard — ticked and edited in HQ.
 *   hq/plan/<YYYY-MM>  { month, goals:[{id,name,target,now}], routine:[{id,text}], weekly:{mon:[{id,text}],…},
 *                        jobs:[{id,d,focus,text,done,doneAt,doneBy,note,who}], ticks:{'YYYY-MM-DD':{<routine/weekly id>:1}},
 *                        score:{rows:[{id,name,target}], cols:['YYYY-MM-DD'], cells:{<rowId>:{<col>:'value'}}}, at }
 * December 2026 starts filled in from the December plan doc.
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, cas, cleanText } = core;

const KEY = m => `hq/plan/${m}`;
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const nid = () => crypto.randomBytes(5).toString('hex');
const okMonth = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(m || ''));
const okDay = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const T = (s, n) => cleanText(String(s == null ? '' : s), n || 300);

function sundays(m) {
  const [y, mm] = m.split('-').map(Number), out = [], last = new Date(Date.UTC(y, mm, 0)).getUTCDate();
  for (let d = 1; d <= last; d++) { const dt = new Date(Date.UTC(y, mm - 1, d)); if (dt.getUTCDay() === 0) out.push(dt.toISOString().slice(0, 10)); }
  const end = `${m}-${String(last).padStart(2, '0')}`; if (out[out.length - 1] !== end) out.push(end);
  return out;
}
function blank(m) {
  return { month: m, goals: [], routine: [], weekly: Object.fromEntries(DAYS.map(d => [d, []])), jobs: [], ticks: {}, score: { rows: [], cols: sundays(m), cells: {} }, at: core.nowIso() };
}

// ── December 2026, from the plan doc ──
function december() {
  const p = blank('2026-12'), J = (day, focus, text) => p.jobs.push({ id: nid(), d: `2026-12-${String(day).padStart(2, '0')}`, focus, text, done: false, note: '', who: '' });
  p.goals = [
    ['New Business Club members', 10], ['Listed businesses told about £10 listings', 259], ['Days with 3 posts + 1 Channel post', 31], ['New businesses found', 200], ['January set-up jobs done (Bookings, Listen audio, books, Analytics)', 4],
  ].map(([name, target]) => ({ id: nid(), name, target, now: 0 }));
  p.routine = [
    'Morning (20 min): open HQ Today and Weekly ideas, pin today’s 3 posts, post the first one',
    'Business Club (30 min): 10 personal WhatsApp messages or DMs to warm businesses, logged in Business directory',
    'Instagram (20 min): 10 meaningful comments with the Comment Assistant; reply to every DM and comment',
    'WhatsApp Channel (5 min): one post — today’s best post, an event or a tip',
    'Evening (15 min): post the other two, then pin tomorrow’s 3 posts',
  ].map(text => ({ id: nid(), text }));
  const W = { mon: 'Business Finder: approve 50 businesses; upload the Website CSV', tue: 'Record 50 questions of Listen mode audio; fact-check 5 quiz questions', wed: 'Business Club email or follow-up to the warm list', thu: 'Upload the Zempler statement to Bookkeeping; sort and add receipts', fri: 'Event promotion: post the weekend’s events; chase organisers', sat: 'Check the Sunday Update draft and approve it', sun: 'Review the scoreboard; plan next week’s themes in Weekly ideas' };
  DAYS.forEach(d => { p.weekly[d] = [{ id: nid(), text: W[d] }]; });
  J(1, 'Plan', 'Read the plan; block the daily 90 minutes in your calendar; pin today’s posts');
  J(2, 'Business Club page', 'Rewrite the page with firm promises (Spotlight within 60 days, 2 Story shares a month, 12 months Featured); bring the Club back in the app’s business section and Business Studio');
  J(3, '£10 listing', 'Create the £10/year Stripe payment link; write the “From January” email that shows the Club as the upgrade');
  J(4, 'Warm list', 'Pull 60 warm businesses from HQ (opened or clicked Club emails, featured in discovery posts, claimed listings); first 10 messages');
  J(5, 'Launch post', 'Post “10 January Spotlight places” on Instagram, Stories and the WhatsApp Channel');
  J(6, 'Review', 'First scoreboard; first Sunday Update goes out');
  J(7, '£10 email 1', 'Send the “From January” email to all listed businesses (warm-up limit: 50 a day); Business Finder 50');
  J(7, 'Bookings', 'Add booking.auntietobi.co.uk in Netlify; do one real test booking and one test purchase');
  J(7, 'Analytics', 'Connect Google Analytics in HQ (one-time Google Cloud setup)');
  J(8, 'Proof', 'Post a current member’s Spotlight labelled “Business Club member”; ask one member for a two-line quote');
  J(9, 'Club email', 'Email the warm list: “10 January Spotlight places”, with the member quote');
  J(10, 'Christmas content', 'Start the Christmas series: Nigerian Christmas gift ideas from Marketplace sellers (Club members first)');
  J(11, 'Events', 'Christmas and New Year’s Eve events round-up; offer the £20 Event Promotion to organisers');
  J(12, 'Follow up', 'Follow up everyone who replied but hasn’t paid; answer objections one by one');
  J(13, 'Review', 'Scoreboard; one-question survey to those who said no: “What would make the Club worth £50 to you?”');
  J(14, '£10 reminder', 'Second “From January” message to businesses that haven’t opened; Business Finder 50');
  J(15, 'Countdown', 'Post “6 Spotlight places left” (use the real number); Stories every day this week');
  J(16, 'Club email 2', 'Deadline email: “Join by 31 December for a January Spotlight”');
  J(17, 'Bookings', 'Tell Club members and Business Studio users about Bookings (2 free bookings to try)');
  J(18, 'Last-minute Christmas', '“Last order dates” post for Nigerian caterers, bakers and gift sellers');
  J(19, 'Pre-schedule', 'Make and schedule all posts for 22–28 December, so Christmas week runs itself');
  J(20, 'Review', 'Scoreboard; decide whether to extend the Club offer or close it on the 31st');
  J(21, 'Directory', 'Business Finder 50 (the last batch for December); upload the Website CSV');
  J(22, 'Light day', 'Reply to DMs and Club enquiries only');
  J(23, 'Thank-you', 'Thank-you message to Club members with what was done for them this year');
  J(24, 'Christmas Eve', 'Scheduled Christmas Eve post goes out; nothing else');
  J(25, 'Christmas Day', 'Day off (one scheduled greeting post)');
  J(26, 'Boxing Day', 'Day off');
  J(27, 'Review', 'Short scoreboard; final reminder to anyone who said “after Christmas”');
  J(28, 'Restart', 'Daily routine back on; “3 days left” Club post');
  J(29, 'Books', 'Upload December’s Zempler statement; sort every payment; export for your accountant');
  J(30, 'Year review', 'Write down the 2026 numbers: members, listings, followers, app users, income and costs');
  J(31, 'Close and plan', 'Close the Club offer; book the January Spotlights in the Calendar; switch listings to £10 from 1 January; set January’s 3 goals');
  p.score.rows = [['New Business Club members', '10'], ['Personal messages sent', '200'], ['Businesses told about £10 listings', 'All listed'], ['£10 listings paid early', ''], ['Instagram posts', '90'], ['@auntietobi_uk followers', ''], ['WhatsApp Channel followers', ''], ['New businesses found', '200'], ['Event promotions sold', ''], ['Listen mode questions recorded', 'All verified'], ['Money in this week (£)', '']]
    .map(([name, target]) => ({ id: nid(), name, target }));
  return weekPlan(goalPlan(noTenner(p)));
}
// 1 Dec 2026: the £10 listing isn't going ahead — swap those jobs for Business Club ones (also fixes a plan already saved)
function noTenner(p) {
  if (p.fix1) return p;
  const NEW = {
    '£10 listing': ['Club messages', 'Write the “10 January Spotlight places” email and the DM script for the warm list'],
    '£10 email 1': ['Club email 1', 'Send the “10 January Spotlight places” email to all listed businesses (warm-up limit: 50 a day); Business Finder 50'],
    '£10 reminder': ['Club reminder', 'Second Club message to listed businesses that haven’t opened; Business Finder 50'],
  };
  (p.jobs || []).forEach(j => {
    const n = NEW[j.focus];
    if (n) { j.focus = n[0]; j.text = n[1]; return; }
    j.text = j.text.replace(/; switch listings to £10 from 1 January/, '');
  });
  (p.goals || []).forEach(g => { if (/£10/.test(g.name)) { g.name = 'Personal messages sent to businesses'; g.target = 200; } });
  if (p.score) { const gone = p.score.rows.filter(r => /£10/.test(r.name)).map(r => r.id); p.score.rows = p.score.rows.filter(r => !gone.includes(r.id)); gone.forEach(id => { delete p.score.cells[id]; }); }
  p.fix1 = true;
  return p;
}

// 2 Dec 2026: how to hit the four goals — sharper routine, weekly jobs and a few one-off jobs (only touches lines not edited by hand)
function goalPlan(p) {
  if (p.fix2) return p;
  const swap = (list, from, to) => (list || []).forEach(r => { if (r.text === from) r.text = to; });
  swap(p.routine, 'Business Club (30 min): 10 personal WhatsApp messages or DMs to warm businesses, logged in Business directory',
    'Business Club (30 min): 10 personal messages to the warm list (template + one personal line + payment link); follow up anyone messaged 3 days ago; log them in Business directory and tap ＋ on “Personal messages”');
  swap(p.routine, 'Evening (15 min): post the other two, then pin tomorrow’s 3 posts',
    'Evening (15 min): post the other two, then pin tomorrow’s 3 posts; tap ＋ on “Days with 3 posts” if today had 3 posts + 1 Channel post');
  swap(p.routine, 'WhatsApp Channel (5 min): one post — today’s best post, an event or a tip', 'WhatsApp Channel (5 min): share today’s best Instagram post');
  const W = p.weekly || {};
  swap(W.mon, 'Business Finder: approve 50 businesses; upload the Website CSV',
    'Business Finder: assistant finds 50 in this week’s category, you approve; upload the Website CSV; add the new businesses to the message list; tap ＋ on “New businesses found”');
  swap(W.sun, 'Review the scoreboard; plan next week’s themes in Weekly ideas',
    'Review the scoreboard; in Weekly ideas pick and 📌 pin each day’s 3 posts (1 business, 1 useful, 1 engagement); schedule the week in Meta Business Suite');
  const cm = (p.jobs || []).find(j => j.focus === 'Club messages' && !j.note);
  if (cm) cm.note = 'Template: Hi [name], Auntie Tobi here 👋🏾 Loved your [recent post/product] — [one honest line]. I’m opening 10 January Spotlight places in the Business Club: a dedicated post + blog about your business, 12 months Featured on the app, and Marketplace listing — £50/year. Want me to save you a place? [payment link]';
  const J = (day, focus, text) => p.jobs.push({ id: nid(), d: `2026-12-${String(day).padStart(2, '0')}`, focus, text, done: false, note: '', who: '' });
  J(3, 'Proof', 'Ask one current Club member for a two-line quote to use in every message');
  J(3, 'Payment link', 'Put the Business Club payment link in the message template, so a yes takes one tap');
  J(4, 'Referrals', 'Tell current members: an extra Story share for each business they bring into the Club');
  J(4, 'Finder categories', 'Set one Business Finder category per week: caterers (w/c 7), hair (14), cakes (21), fashion and events (28) — each batch also makes a discovery post');
  J(13, 'Checkpoint', 'Halfway check: about 80 messages sent and 3–4 members? No replies → change the message. Replies but no joins → change the offer');
  J(20, 'Checkpoint', 'Count the yeses waiting to pay; send each one the payment link again with the 31 December deadline');
  p.fix2 = true;
  return p;
}

// 2 Dec 2026: the goals playbook as a plan that repeats every week (several jobs per day). Lines added by hand are kept.
const WEEK = {
  mon: ['Business Finder: assistant finds 50 businesses in this week’s category (caterers → hair → cakes → fashion → events → cleaning → childcare); you approve; upload the Website CSV',
    'Send this week’s new businesses a short “you’re listed” note and add them to the message list',
    'Tap ＋ on “New businesses found”'],
  tue: ['Assistant makes the graphics for Wednesday and Thursday’s posts (two days ahead)',
    'Record 50 questions of Listen mode audio; fact-check 5 quiz questions'],
  wed: ['Business Club email or follow-up to the warm list (offer: 10 January Spotlight places, join by 31 December)',
    'Proof post: a current member’s Spotlight labelled “Business Club member”, with their two-line quote'],
  thu: ['Assistant makes the graphics for Friday to Sunday’s posts',
    'Upload the Zempler statement to Bookkeeping; sort and add receipts'],
  fri: ['Referral nudge: remind members they get an extra Story share for each business they bring into the Club',
    'Event promotion: post the weekend’s events; chase organisers'],
  sat: ['Discovery post from this week’s Business Finder category',
    'Check the Sunday Update draft and approve it'],
  sun: ['Weekly check: messages sent, replies and new members. No replies → change the message; replies but no joins → change the offer',
    'Update the goals and scoreboard',
    'Weekly ideas: pick and 📌 pin next week’s 3 posts a day (1 business, 1 useful, 1 engagement); assistant starts Monday and Tuesday’s graphics',
    'Schedule next week’s posts in Meta Business Suite'],
};
const OLD_WEEK = new Set(['Business Finder: approve 50 businesses; upload the Website CSV', 'Record 50 questions of Listen mode audio; fact-check 5 quiz questions', 'Business Club email or follow-up to the warm list', 'Upload the Zempler statement to Bookkeeping; sort and add receipts', 'Event promotion: post the weekend’s events; chase organisers', 'Check the Sunday Update draft and approve it', 'Review the scoreboard; plan next week’s themes in Weekly ideas',
  'Business Finder: assistant finds 50 in this week’s category, you approve; upload the Website CSV; add the new businesses to the message list; tap ＋ on “New businesses found”',
  'Review the scoreboard; in Weekly ideas pick and 📌 pin each day’s 3 posts (1 business, 1 useful, 1 engagement); schedule the week in Meta Business Suite']);
function weekPlan(p) {
  if (p.fix3) return p;
  p.weekly = p.weekly || {};
  DAYS.forEach(d => {
    const old = p.weekly[d] || [], keep = old.filter(r => !OLD_WEEK.has(r.text));
    p.weekly[d] = WEEK[d].map(text => { const was = old.find(r => r.text === text); return { id: was ? was.id : nid(), text }; }).concat(keep.filter(r => !WEEK[d].includes(r.text)));
  });
  p.fix3 = true;
  return p;
}

async function get(m) {
  if (!okMonth(m)) throw new HttpError(400, 'invalid', 'Pick a month.');
  let p = await getJson(KEY(m)).catch(() => null);
  if (!p && m === '2026-12') p = await cas(KEY(m), x => x || december());
  if (p && m === '2026-12' && (!p.fix1 || !p.fix2 || !p.fix3)) p = await cas(KEY(m), x => weekPlan(goalPlan(noTenner(x))));
  const prev = prevMonth(m), hasPrev = !p ? !!(await getJson(KEY(prev)).catch(() => null)) : false;
  return { plan: p || null, month: m, prev: hasPrev ? prev : '' };
}
function prevMonth(m) { let [y, mm] = m.split('-').map(Number); mm--; if (!mm) { mm = 12; y--; } return `${y}-${String(mm).padStart(2, '0')}`; }

// a new month: copy the routine, weekly jobs, goal names and scoreboard rows from the month before
async function start(m, from) {
  if (!okMonth(m)) throw new HttpError(400, 'invalid', 'Pick a month.');
  const src = okMonth(from) ? await getJson(KEY(from)).catch(() => null) : null;
  return cas(KEY(m), x => {
    if (x) return x;
    const p = blank(m);
    if (src) {
      p.routine = (src.routine || []).map(r => ({ id: nid(), text: r.text }));
      DAYS.forEach(d => { p.weekly[d] = ((src.weekly || {})[d] || []).map(r => ({ id: nid(), text: r.text })); });
      p.goals = (src.goals || []).map(g => ({ id: nid(), name: g.name, target: g.target, now: 0 }));
      p.score.rows = ((src.score || {}).rows || []).map(r => ({ id: nid(), name: r.name, target: r.target }));
      // jobs not done last month come across, dated the 1st
      (src.jobs || []).filter(j => !j.done).forEach(j => p.jobs.push(Object.assign({}, j, { id: nid(), d: `${m}-01`, note: (j.note ? j.note + ' · ' : '') + 'carried over from ' + from })));
    }
    return p;
  }).then(p => ({ plan: p, month: m, prev: '' }));
}

// every change goes through here
async function change(m, op, a, who) {
  if (!okMonth(m)) throw new HttpError(400, 'invalid', 'Pick a month.');
  a = a || {};
  const p = await cas(KEY(m), x => {
    if (!x) throw new HttpError(404, 'not_found', 'Start this month’s plan first.');
    x.weekly = x.weekly || {}; x.ticks = x.ticks || {}; x.score = x.score || { rows: [], cols: sundays(m), cells: {} };
    const job = () => { const j = x.jobs.find(i => i.id === a.id); if (!j) throw new HttpError(404, 'not_found', 'That job has gone — refresh.'); return j; };
    switch (op) {
      case 'job-add': {
        if (!okDay(a.d) || a.d.slice(0, 7) !== m) throw new HttpError(400, 'invalid', 'Pick a day in this month.');
        const text = T(a.text, 400); if (!text) throw new HttpError(400, 'invalid', 'Write the job.');
        x.jobs.push({ id: nid(), d: a.d, focus: T(a.focus, 60), text, done: false, note: T(a.note, 400), who: T(a.who, 120).toLowerCase() }); break;
      }
      case 'job-edit': {
        const j = job();
        if (a.text != null) { const t = T(a.text, 400); if (!t) throw new HttpError(400, 'invalid', 'Write the job.'); j.text = t; }
        if (a.focus != null) j.focus = T(a.focus, 60);
        if (a.note != null) j.note = T(a.note, 400);
        if (a.who != null) j.who = T(a.who, 120).toLowerCase();
        if (a.d != null) { if (!okDay(a.d) || a.d.slice(0, 7) !== m) throw new HttpError(400, 'invalid', 'Pick a day in this month.'); j.d = a.d; }
        break;
      }
      case 'job-tick': { const j = job(); j.done = !!a.on; j.doneAt = a.on ? core.nowIso() : ''; j.doneBy = a.on ? who : ''; break; }
      case 'job-del': x.jobs = x.jobs.filter(i => i.id !== a.id); break;
      case 'tick': {
        if (!okDay(a.d)) throw new HttpError(400, 'invalid', 'Missing day.');
        const t = Object.assign({}, x.ticks[a.d]); if (a.on) t[a.id] = 1; else delete t[a.id]; x.ticks[a.d] = t; break;
      }
      case 'routine': x.routine = list(a.items, x.routine); break;
      case 'weekly': if (!DAYS.includes(a.day)) throw new HttpError(400, 'invalid', 'Pick a day.'); x.weekly[a.day] = list(a.items, x.weekly[a.day]); break;
      case 'goal-set': {
        const g = x.goals.find(i => i.id === a.id); if (!g) throw new HttpError(404, 'not_found', 'That goal has gone — refresh.');
        if (a.name != null) g.name = T(a.name, 120) || g.name;
        if (a.target != null) g.target = Math.max(0, Math.min(1e7, Number(a.target) || 0));
        if (a.now != null) g.now = Math.max(0, Math.min(1e7, Number(a.now) || 0));
        break;
      }
      case 'goal-add': { const name = T(a.name, 120); if (!name) throw new HttpError(400, 'invalid', 'Name the goal.'); x.goals.push({ id: nid(), name, target: Math.max(0, Number(a.target) || 0), now: 0 }); break; }
      case 'goal-del': x.goals = x.goals.filter(i => i.id !== a.id); break;
      case 'score-set': {
        if (!x.score.rows.some(r => r.id === a.row) || !x.score.cols.includes(a.col)) throw new HttpError(400, 'invalid', 'That cell has gone — refresh.');
        x.score.cells[a.row] = Object.assign({}, x.score.cells[a.row], { [a.col]: T(a.val, 40) }); break;
      }
      case 'score-row': {
        if (a.del) { x.score.rows = x.score.rows.filter(r => r.id !== a.id); delete x.score.cells[a.id]; break; }
        const r = a.id && x.score.rows.find(i => i.id === a.id);
        if (r) { if (a.name != null) r.name = T(a.name, 80) || r.name; if (a.target != null) r.target = T(a.target, 40); }
        else { const name = T(a.name, 80); if (!name) throw new HttpError(400, 'invalid', 'Name the measure.'); x.score.rows.push({ id: nid(), name, target: T(a.target, 40) }); }
        break;
      }
      default: throw new HttpError(400, 'invalid', 'Unknown change.');
    }
    x.at = core.nowIso(); x.by = who || '';
    return x;
  });
  return { plan: p, month: m };
}
// a reordered / edited list of { id?, text }: keeps ids so ticks stay
function list(items, old) {
  const have = new Set((old || []).map(o => o.id));
  return (Array.isArray(items) ? items : []).slice(0, 30).map(i => ({ id: i && have.has(i.id) ? i.id : nid(), text: T(i && i.text, 300) })).filter(i => i.text);
}

// for HQ 🏠 Today: today's jobs + routine + this weekday's jobs, and anything overdue
async function today(day, me) {
  const m = day.slice(0, 7), r = await get(m).catch(() => ({ plan: null })), p = r.plan;
  if (!p) return { has: false };
  const wd = DAYS[(new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7], ticks = (p.ticks || {})[day] || {};
  const mine = j => !j.who || !me || j.who === me;
  const jobs = p.jobs.filter(j => j.d === day && mine(j)), late = p.jobs.filter(j => j.d < day && !j.done && mine(j));
  const rt = (p.routine || []).concat((p.weekly || {})[wd] || []);
  const total = jobs.length + rt.length, done = jobs.filter(j => j.done).length + rt.filter(x => ticks[x.id]).length;
  return { has: true, month: m, total, done, late: late.length };
}

module.exports = { get, start, change, today, december, DAYS };
