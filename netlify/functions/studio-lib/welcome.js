'use strict';
/*
 * Welcome series — up to 5 messages that go automatically into each NEW member's chat with Auntie Tobi
 * over their first weeks. Runs in the hourly messages job, only between 9am and 7pm UK time.
 *
 *   msg/welcome            { on, since, steps: [{ id, days, text, on }], stats: { <stepId>: n } }
 *   msg/wel/<email>        { startedAt, sent: { <stepId>: at }, stopped? }      (per member)
 *   msg/welcome.manual     { <email>: { at, by } }   members Admin added by hand (e.g. existing members)
 *
 * Members whose account was created after the series was switched on ("since") get it,
 * plus anyone added by hand. A member never gets the same message twice.
 *
 * Three series: 'club' (Business Club — keys above), 'plus' (Business Studio Plus/Pro without the Club) and 'free' (Free plan):
 *   msg/welcome-plus / msg/welp/<email>   (Plus)
 *   msg/welcome-free       same shape
 * Every series also has email: true|false (also send messages as a short chat-style email) and each step
 * has email: true|false (which messages go by email; missing = true).
 *   msg/welf/<email>       per member
 * The Free series stops as soon as someone upgrades.
 */
const core = require('./core');
const { HttpError, cas, getJson, setJson } = core;
const messages = require('./messages');
const notify = require('./notify');

const SERIES = ['club', 'plus', 'free'];
const ser = x => (x === 'free' || x === 'plus' ? x : 'club');
const cfgKey = x => ({ free: 'msg/welcome-free', plus: 'msg/welcome-plus', club: 'msg/welcome' })[ser(x)];
const progKeyS = (x, e) => `${({ free: 'msg/welf/', plus: 'msg/welp/', club: 'msg/wel/' })[ser(x)]}${core.enc(e)}`;
const KEY = cfgKey('club');
const progKey = e => progKeyS('club', e);
const DEFAULT_STEPS = [   // Business Club welcome — rewritten Dec 2026 (Seun)
  { id: 'w1', subject: 'Welcome to the Business Club, {business} 💚', days: 0, on: true, text: 'Welcome to the Auntie Tobi Business Club, {business} 💚 I’m so glad you’re here!\n\nThree quick things to do today so I can start promoting you:\n1️⃣ Profile: add your business details and Instagram\n2️⃣ Link your Auntie Tobi listing (Profile → search your business → This is mine)\n3️⃣ Account → My benefits: see everything your membership includes\n\nAny questions, just reply here. I read every message.' },
  { id: 'w2', subject: 'Your promotion benefits — here’s how they work', days: 2, on: true, text: 'Here’s how I’ll help people find {business} this year 📣\n\n⭐ Featured Business on the Auntie Tobi app and website — set up within 3 days\n📣 3 Spotlights or collabs on Instagram + the Blog — spread across your membership year, the first within a month\n🚀 A place in one paid Instagram group advert — delivered within a month\n📲 Story reposts and 🖼️ Post/Reel reposts — through the year, when your content fits\n\nTip: tag @auntietobi_uk when you post, so I can see your content and share it 💚' },
  { id: 'w3', subject: 'Get your ✅ Verified badge and Marketplace listing', days: 4, on: true, text: 'Two quick wins that help customers trust and find you:\n\n✅ Verified badge: Account → My benefits → Verify your business\n{studio}#verify\n\n🛍️ Marketplace: add your best product or service so people can find it in the app/website\n{studio}#marketplace\n\nBoth take about 5 minutes.' },
  { id: 'w4', subject: 'One week in 🎉 Your Business Studio', days: 7, on: true, text: 'One week in 🎉 Your membership also includes the full Business Studio:\n\n💡 Today → What should I post? for ready-made ideas for {business}\n🛠️ Create → All tools for captions, offers and customer messages (20 AI credits a day)\n📚 Growth Lessons, plus the Templates & Tools library\n\nStart with the 5-minute Business Basics Health Check. It shows you what to focus on first.' },
  { id: 'w5', subject: 'How’s it going, {business}?', days: 14, on: true, text: 'How’s the Business Club going so far, {business}? 💚\n\nReply and tell me:\n• One thing you’d love more customers to know about your business\n• Anything you’re stuck on\n\nI’ll use your answer for your Spotlight and your monthly check-in. Just reply here, I read every message.' },
];
const FREE_STEPS = [
  { id: 'f1', days: 0, on: true, subject: 'Welcome to Auntie Tobi Business Studio 💚', text: 'Welcome to Auntie Tobi Business Studio, {business} 💚 Start with Resources → Start Here — five short, free lessons that help you see where your business is now and what to focus on first. Any questions, just reply here.' },
  { id: 'f2', days: 1, on: true, subject: 'A quick win for today', text: 'Quick win: log your last 3 enquiries in Customers. Business Studio will remind you who to follow up, so nobody who asked about your business gets forgotten.' },
  { id: 'f3', days: 3, on: true, subject: 'Not sure what to post?', text: 'Not sure what to post? Tap Create and try Post caption or Content ideas — you get 5 daily AI credits on the Free plan. Then tap 📅 Add to Plan to put it on your calendar.' },
  { id: 'f4', days: 5, on: true, subject: 'Your 5-minute Business Health Check', text: 'Have you done the Business Basics Health Check? It takes 5 minutes and shows your top 3 gaps. Your answers are saved in 📝 My Worksheets, so you can come back to them any time.' },
  { id: 'f5', days: 9, on: true, subject: 'Free tools you might have missed', text: 'Free tools you might have missed: a price list page with WhatsApp ordering, a review link & QR code, and quotes & invoices with your bank details. Find them in Account → Your links.' },
  { id: 'f6', days: 14, on: true, subject: 'Two weeks in 🎉', text: 'Two weeks in 🎉 How’s it going, {business}? If you’d like more help, Business Studio Plus (£50/year) adds 50 daily AI credits, every lesson and the full template library — and the Business Club (£50/year) adds promotion by Auntie Tobi too. Any questions, just reply — I read every message 💚' },
];
const PLUS_STEPS = [
  { id: 'p1', days: 0, on: true, subject: 'Welcome to Business Studio Plus ⭐', text: 'Welcome to Business Studio Plus, {business} ⭐ You now have 50 daily AI credits, every tool (including the advanced ones), all the Growth Lessons and the full Templates & Tools library. A good first step: Resources → Start Here.' },
  { id: 'p2', days: 1, on: true, subject: 'Plan a whole month in one go', text: 'Plan a whole month in one go: in Plan, tap ✨ Plan 7 or 30 days with AI. A 30-day plan uses 3 of your 50 daily AI credits — put the posts on your calendar, or add them to Ideas and choose the dates yourself.' },
  { id: 'p3', days: 3, on: true, subject: 'Your Templates & Tools library', text: 'Your Templates & Tools library has customer message scripts, pricing calculators, checklists and planners, grouped by what your business needs. Tap ☆ Save on the ones you’ll use again.' },
  { id: 'p4', days: 5, on: true, subject: 'Lessons picked for {business}', text: 'Do the Business Basics Health Check (5 minutes), then look at Recommended for {business} in Resources → Continue — lessons picked from your gaps and your goals.' },
  { id: 'p5', days: 10, on: true, subject: 'Get paid faster', text: 'Get paid faster: send quotes and invoices with your bank details, and share your price list page with WhatsApp ordering. Find them in Account → Your links.' },
  { id: 'p6', days: 21, on: true, subject: 'Three weeks in 🎉', text: 'Three weeks in 🎉 How is Plus working for you, {business}? Tell me one thing you’d love Business Studio to do for your business — just reply, I read every message 💚' },
];
const defaultsFor = x => ({ free: FREE_STEPS, plus: PLUS_STEPS, club: DEFAULT_STEPS })[ser(x)];
const empty = (x) => ({ on: false, since: '', steps: defaultsFor(x).map(s => ({ ...s, email: true })), stats: {}, manual: {}, email: false });
// Steps saved before per-message email choices existed count as "email this one".
const withStepEmail = st => st.map(s => ({ ...s, email: s.email !== false }));

// One-off (Dec 2026): the Business Club series gets the new messages, goes by email too, and is switched on.
// Extra messages added in HQ → Emails stay. If it was off, "new member" counts from now, so existing members aren't sent the series.
const CLUB_V = 'msgs-2612';
const CLUB_V2 = 'w3-links-2612';   // message 3 gets its links (only if it hasn't been edited since)
const CLUB_V4 = 'w2-when-2612b';   // message 2 says when each benefit happens (only if it hasn't been edited since)
const W2_OLD = 'Here’s how I’ll help people find {business} this year 📣\n\n⭐ Featured Business on the Auntie Tobi app and website\n📣 3 Spotlights or collabs on Instagram + the Blog\n🚀 A place in one paid Instagram group advert\n📲 Story reposts and 🖼️ Post/Reel reposts through the year\n\nTip: tag @auntietobi_uk when you post, so I can see your content and share it 💚';
const W2_V4 = 'Here’s how I’ll help people find {business} this year 📣\n\n⭐ Featured Business on the Auntie Tobi app and website — for 12 months\n📣 3 Spotlights or collabs on Instagram + the Blog — spread across your membership year\n🚀 A place in one paid Instagram group advert — once in your membership year (adverts are grouped by category or campaign)\n📲 Story reposts and 🖼️ Post/Reel reposts — through the year, when your content fits\n\nTip: tag @auntietobi_uk when you post, so I can see your content and share it 💚';   // the short-lived first version (30 Dec)
async function upgradeClub() {
  await cas(KEY, cur => {
    if (cur && cur.v === CLUB_V) {
      let c2 = cur, changed = false;
      const w3 = (c2.steps || []).find(x => x.id === 'w3'), d3 = DEFAULT_STEPS.find(x => x.id === 'w3');
      if (c2.v3 !== CLUB_V2 && w3) { const untouched = /^Two quick wins that help customers trust and find you:/.test(w3.text || '') && !/\{studio\}/.test(w3.text || ''); c2 = { ...c2, v3: CLUB_V2, steps: c2.steps.map(x => (x.id === 'w3' && untouched ? { ...x, text: d3.text } : x)) }; changed = true; }
      if (c2.v4 !== CLUB_V4) { const d2 = DEFAULT_STEPS.find(x => x.id === 'w2'); c2 = { ...c2, v4: CLUB_V4, steps: (c2.steps || []).map(x => (x.id === 'w2' && [W2_OLD, W2_V4].includes(String(x.text || '').trim()) ? { ...x, text: d2.text } : x)) }; changed = true; }
      return changed ? c2 : undefined;
    }
    const c = cur ? { ...empty('club'), ...cur } : empty('club');
    const old = Array.isArray(c.steps) ? c.steps : [];
    c.steps = DEFAULT_STEPS.map(d => ({ ...d, email: true }))
      .concat(old.filter(x => !DEFAULT_STEPS.some(d => d.id === x.id)));
    c.email = true;
    if (!c.on) { c.on = true; c.since = core.nowIso(); }
    c.v = CLUB_V; c.v3 = CLUB_V2; c.v4 = CLUB_V4;
    return c;
  });
}
async function get(x) { if (ser(x) === 'club') await upgradeClub().catch(e => console.error('[welcome] upgrade failed', e && e.message)); const c = await getJson(cfgKey(x)); return c ? { ...empty(x), ...c, steps: withStepEmail(c.steps || empty(x).steps), stats: c.stats || {}, manual: c.manual || {} } : empty(x); }

async function save(raw, x) {
  raw = raw && typeof raw === 'object' ? raw : {};
  x = ser(x || raw.series);
  let out;
  await cas(cfgKey(x), cur => {
    const c = cur ? { ...empty(x), ...cur } : empty(x);
    if (Array.isArray(raw.steps)) {
      c.steps = c.steps.map(s => {
        const r = raw.steps.find(x => x && x.id === s.id);
        if (!r) return s;
        const days = Number(r.days);
        if (!Number.isInteger(days) || days < 0 || days > 90) throw new HttpError(400, 'invalid', 'Days must be between 0 and 90.');
        const text = String(r.text || '').replace(/\r/g, '').trim();
        if (r.on !== false && text.length < 5) throw new HttpError(400, 'invalid', 'Each message that is switched on needs some text.');
        if (text.length > 2000) throw new HttpError(400, 'too_long', 'Please keep each message under 2000 characters.');
        const subject = r.subject !== undefined ? core.cleanText(r.subject, 120) : s.subject;
        const email = typeof r.email === 'boolean' ? r.email : s.email !== false;
        // emailBody: the email's own words (blank = the email uses the chat message)
        const emailBody = r.emailBody !== undefined ? String(r.emailBody || '').replace(/\r/g, '').trim().slice(0, 6000) : (s.emailBody || '');
        return { id: s.id, days, text: text || s.text, on: r.on !== false, email, ...(subject ? { subject } : {}), ...(emailBody ? { emailBody } : {}) };
      });
    }
    // Extra messages added in HQ → Emails (ids start with "x"); built-in ones can't be removed, only switched off.
    if (raw.add && typeof raw.add === 'object') {
      if (c.steps.length >= 20) throw new HttpError(400, 'too_many', 'That’s 20 messages — remove one first.');
      const days = Number(raw.add.days);
      if (!Number.isInteger(days) || days < 0 || days > 90) throw new HttpError(400, 'invalid', 'Days must be between 0 and 90.');
      const text = String(raw.add.text || '').replace(/\r/g, '').trim().slice(0, 2000);
      c.steps = c.steps.concat([{ id: 'x' + Date.now().toString(36), days, on: false, email: true, subject: core.cleanText(raw.add.subject, 120) || 'A message from Auntie Tobi 💚', text: text.length >= 5 ? text : 'Hi {business} 💚 …' }]);
    }
    if (typeof raw.remove === 'string' && /^x[a-z0-9]+$/.test(raw.remove)) c.steps = c.steps.filter(x => x.id !== raw.remove);
    if (typeof raw.email === 'boolean') c.email = raw.email;
    if (typeof raw.on === 'boolean') {
      // First switch-on decides who counts as "new". Optionally include people who joined in the last 14 days.
      if (raw.on && !c.on && !c.since) c.since = raw.includeRecent ? new Date(Date.now() - 14 * core.DAY).toISOString() : core.nowIso();
      c.on = raw.on;
    }
    out = c;
    return c;
  });
  return out;
}

// Add an existing member by hand: their series starts today (messages already sent are never repeated).
async function addMember(email, by, x) {
  x = ser(x);
  email = core.normalizeEmail(email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'invalid_email', 'Please enter a valid email address.');
  const m = await core.getMember(email);
  if (!m) throw new HttpError(404, 'not_found', 'No member account with that email yet — they need to join first.');
  const cur = await getJson(progKeyS(x, email));
  const p = cur ? { ...cur, sent: cur.sent || {} } : { startedAt: core.nowIso(), sent: {} };
  if (cur && cur.stopped) { delete p.stopped; p.startedAt = core.nowIso(); }
  await setJson(progKeyS(x, email), p);
  let out;
  await cas(cfgKey(x), c0 => { const c = c0 ? { ...empty(x), ...c0 } : empty(x); c.manual = { ...(c.manual || {}), [email]: { at: core.nowIso(), by: by || '' } }; out = c; return c; });
  return { welcome: out, already: Object.keys(p.sent).length };
}
// Stop the series for someone added by hand.
async function removeMember(email, x) {
  x = ser(x);
  email = core.normalizeEmail(email);
  const cur = await getJson(progKeyS(x, email));
  if (cur) await setJson(progKeyS(x, email), { ...cur, stopped: true });
  let out;
  await cas(cfgKey(x), c0 => { const c = c0 ? { ...empty(x), ...c0 } : empty(x); const man = { ...(c.manual || {}) }; delete man[email]; c.manual = man; out = c; return c; });
  return out;
}

function ukHour(d) { return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/London' }).format(d || new Date())); }

/*
 * Hourly: for each active member who joined after "since", send the next due message (one per member per run).
 * opts.members (records), opts.settings, opts.now (Date, tests), opts.force (ignore the 9–19 window, tests)
 */
// {business} → their business name; {studio} → the Business Studio address (…/studio#verify opens Verify)
const fill = (t, biz) => String(t || '').replace(/\{business\}/g, biz).replace(/\{studio\}/g, core.appUrl().replace(/\/$/, ''));
async function runSeries(opts, x) {
  const report = { sent: 0, checked: 0, skipped: '' };
  const cfg = await get(x);
  if (!cfg.on || !cfg.since) { report.skipped = 'off'; return report; }
  const now = opts.now || new Date();
  const h = ukHour(now);
  if (!opts.force && (h < 9 || h >= 19)) { report.skipped = 'outside 9am–7pm'; return report; }
  const steps = cfg.steps.filter(s => s.on).sort((a, b) => a.days - b.days);
  if (!steps.length) return report;
  const started = Date.now();
  for (const m of opts.members) {
    if (Date.now() - started > 18000 || report.sent >= 150) break;
    if (!m || !m.email) continue;
    const manual = !!cfg.manual[core.normalizeEmail(m.email)];
    if (!manual && (!m.createdAt || m.createdAt < cfg.since)) continue;
    const acc = core.access(m, opts.settings);
    // Each plan gets its own series: Club (incl. Club + Plus), Plus/Pro without the Club, Free. A series stops when the plan changes.
    const plan = acc.membershipActive ? 'club' : acc.powerActive ? 'plus' : acc.free ? 'free' : '';
    if (plan !== x) continue;
    report.checked++;
    const p = (await getJson(progKeyS(x, m.email))) || { startedAt: now.toISOString(), sent: {} };
    if (p.stopped) continue;
    p.sent = p.sent || {};
    const days = Math.floor((now - Date.parse(p.startedAt)) / core.DAY);
    const next = steps.find(s => !p.sent[s.id] && s.days <= days);
    if (!next) { if (!(await getJson(progKeyS(x, m.email)))) await setJson(progKeyS(x, m.email), p); continue; }
    const prof = await getJson(`profiles/${core.enc(m.email)}`).catch(() => null);
    const biz = (prof && prof.businessName) || 'there';
    const text = fill(next.text, biz);
    try {
      const { msg } = await messages.addMessage(m.email, 'admin', text, { auto: true });
      p.sent[next.id] = now.toISOString();
      await setJson(progKeyS(x, m.email), p);
      await cas(cfgKey(x), cur => (cur ? { ...cur, stats: { ...(cur.stats || {}), [next.id]: ((cur.stats || {})[next.id] || 0) + 1 } } : undefined));
      await notify.pushToMember(m.email, 'Message from Auntie Tobi 💚', text.length > 120 ? text.slice(0, 117) + '…' : text, { always: true, path: '/studio#messages' });
      if (cfg.email && next.email !== false) {
        const ok = await sendWelcomeEmail(m.email, next, next.emailBody ? fill(next.emailBody, biz) : text, biz, x).catch(e => { console.error('[studio] welcome email failed', e && e.message); return false; });
        if (ok) await messages.markEmailed(m.email, msg.id, true).catch(() => {});
      }
      report.sent++;
    } catch (e) { console.error('[studio] welcome send failed', e && e.message); }
  }
  return report;
}

async function run(opts) {
  const club = await runSeries(opts, 'club');
  const plus = await runSeries(opts, 'plus');
  const free = await runSeries(opts, 'free');
  return { ...club, plus, free };
}

// Welcome email: short, chat-style, with a one-click unsubscribe (the chat message is still sent).
const REASON = {
  club: 'You’re getting this because you joined the Auntie Tobi Business Club.',
  plus: 'You’re getting this because you joined Auntie Tobi Business Studio Plus.',
  free: 'You’re getting this because you joined Auntie Tobi Business Studio.',
};
// The welcome email as it would be sent (for previews and tests in HQ)
function welcomeEmailPreview(step, biz, x) {
  const text = fill(String(step.emailBody || step.text || ''), biz);
  const mail = require('./msg-email').build({ text, link: core.appUrl(), button: 'Open Business Studio →', reason: REASON[ser(x)], unsub: '#', unsubLabel: 'Stop these welcome emails' });
  return { subject: (step.subject || 'A message from Auntie Tobi 💚').replace(/\{business\}/g, biz), text: mail.text, html: mail.html };
}
async function sendWelcomeEmail(email, step, text, biz, x) {
  const prefs = require('./prefs');
  const pr = await prefs.get(email);
  if (pr.welcomeEmail === false) return false;
  const unsub = `${core.siteBase()}/.netlify/functions/studio-unsubscribe?e=${encodeURIComponent(email)}&t=${prefs.unsubToken(email)}&k=welcome`;
  const mail = require('./msg-email').build({ text, link: core.appUrl(), button: 'Open Business Studio →', reason: REASON[ser(x)], unsub, unsubLabel: 'Stop these welcome emails' });
  return !!(await core.sendEmail([email], (step.subject || 'A message from Auntie Tobi 💚').replace(/\{business\}/g, biz), mail.text, mail.html,
    { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }));
}

module.exports = { welcomeEmailPreview, defaultsFor, get, save, run, runSeries, addMember, removeMember, DEFAULT_STEPS, FREE_STEPS, PLUS_STEPS, SERIES };
