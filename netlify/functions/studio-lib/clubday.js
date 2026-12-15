'use strict';
/*
 * ⭐ HQ → Spotlight → 📅 Today's Club actions.
 * Each day: Business Club members to share — 📲 post/Reel reposts and ⭕ story reposts. Normally 1 + 1; more when needed
 * so every member gets their weekly Club benefit (targets from Club benefits, e.g. 2 stories + 2 reposts a week).
 * Fair order: most still owed this week first, then longest since Auntie Tobi last shared them.
 * ✅ Done logs it in the member's Club benefits (and can tell them), so their progress moves.
 *
 *   hq/clubday/<YYYY-MM-DD>  { post: [email…], story: [email…], done: { '<kind>:<email>': { at, by, loggedAt, notify } }, skipped: [..] }
 */
const core = require('./core');
const { HttpError, getJson, cas } = core;
const benefits = require('./benefits');

const KEY = day => `hq/clubday/${day}`;
const KINDS = { post: 'reposts', story: 'stories' };
const enc = core.enc;
const SET = 'hq/clubday-settings';   // { post: 'auto' | 1..10, story: 'auto' | 1..10 }
async function getSet() { const v = await getJson(SET).catch(() => null) || {}; const f = x => (x === 'auto' || x == null) ? 'auto' : Math.max(1, Math.min(10, parseInt(x, 10) || 1)); return { post: f(v.post), story: f(v.story) }; }

async function members() {
  const settings = await core.getSettings();
  const keys = await core.listKeys('members/');
  const list = [];
  for (let i = 0; i < keys.length; i += 10) list.push(...(await Promise.all(keys.slice(i, i + 10).map(k => getJson(k).catch(() => null)))));
  const admins = core.adminEmails().map(e => String(e).toLowerCase());
  return list.filter(m => m && m.email && core.access(m, settings).membershipActive && !admins.includes(String(m.email).toLowerCase()) && !/@auntietobi\.co\.uk$/i.test(m.email));
}
// Auntie Tobi's own accounts are never in the Club picks
const isTobi = r => /auntie\s*tobi/i.test(`${r.name} ${r.person} ${r.ig}`.replace(/_/g, ' '));

// everything about each member that the picks need
async function roster(day) {
  const ms = await members(), targets = await benefits.getTargets();
  const dir = await require('./bizdir').all().catch(() => []), bySlug = {}; dir.forEach(b => { if (b && b.slug) bySlug[b.slug] = b; });
  const rows = [];
  for (let i = 0; i < ms.length; i += 8) rows.push(...(await Promise.all(ms.slice(i, i + 8).map(async m => {
    const [b, p] = await Promise.all([benefits.getYear(m.email, m).catch(() => ({ year: null })), getJson(`profiles/${enc(m.email)}`).catch(() => null)]);
    const y = b.year || benefits.emptyYear(), prog = benefits.progress(y, targets, day), biz = p && p.listingSlug ? bySlug[p.listingSlug] : null;
    const last = k => ((y[k] || []).map(e => e.at).sort().pop() || '');
    return { email: m.email, m, name: (biz && biz.name) || (p && p.businessName) || m.name || m.email, person: m.name || '', slug: biz ? biz.slug : '', cat: biz ? biz.cat : '', loc: biz ? biz.loc : '',
      ig: (biz && biz.ig) || (p && p.instagram ? String(p.instagram).replace(/^@/, '') : ''), img: biz ? (biz.carImg || biz.img || '') : '',
      due: { post: prog.reposts.due, story: prog.stories.due }, n: { post: prog.reposts.n, story: prog.stories.n }, target: { post: prog.reposts.target, story: prog.stories.target },
      last: { post: last('reposts'), story: last('stories') } };
  }))));
  return { rows: rows.filter(r => !isTobi(r)), targets };
}

// how many of each to do today: at least 1, more when what's still owed this week won't fit in the days left
function howMany(rows, kind, day, set) {
  if (set && set[kind] !== 'auto') return Math.max(1, Math.min(rows.length, set[kind]));
  const dow = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7, daysLeft = 7 - dow;   // Mon = 7 days left … Sun = 1
  const owed = rows.reduce((a, r) => a + r.due[kind], 0);
  return Math.max(1, Math.min(rows.length, Math.ceil(owed / daysLeft)));
}
function order(rows, kind, avoid) {
  return rows.slice().sort((a, b) => (b.due[kind] > 0) - (a.due[kind] > 0) || b.due[kind] - a.due[kind] || (a.last[kind] || '').localeCompare(b.last[kind] || '') || (avoid.has(a.email) - avoid.has(b.email)) || a.name.localeCompare(b.name));
}

function view(plan, R, day) {
  const by = Object.fromEntries(R.rows.map(r => [r.email, r]));
  const card = kind => email => { const r = by[email]; if (!r) return null; const d = plan.done[`${kind}:${email}`];
    return { email, kind, name: r.name, person: r.person, slug: r.slug, cat: r.cat, loc: r.loc, ig: r.ig, img: r.img, n: r.n[kind], target: r.target[kind], last: r.last[kind], done: !!d, doneAt: d ? d.at : '', doneBy: d ? d.by : '' }; };
  return { day, members: R.rows.length, post: plan.post.map(card('post')).filter(Boolean), story: plan.story.map(card('story')).filter(Boolean),
    owed: { post: R.rows.reduce((a, r) => a + r.due.post, 0), story: R.rows.reduce((a, r) => a + r.due.story, 0) }, targets: { post: R.targets.repostsWeek, story: R.targets.storiesWeek } };
}

async function today(day) {
  day = day || core.dayKey();
  const R = await roster(day), set = await getSet();
  let plan = await getJson(KEY(day)).catch(() => null);
  if (!plan) {
    const want = { post: howMany(R.rows, 'post', day, set), story: howMany(R.rows, 'story', day, set) };
    const post = order(R.rows, 'post', new Set()).slice(0, want.post).map(r => r.email);
    const story = order(R.rows, 'story', new Set(post)).filter(r => !post.includes(r.email) || R.rows.length <= want.post).slice(0, want.story).map(r => r.email);
    const names = Object.fromEntries(R.rows.filter(r => post.includes(r.email) || story.includes(r.email)).map(r => [r.email, r.name]));
    await cas(KEY(day), cur => cur || { post, story, names, done: {}, skipped: [], at: core.nowIso() });
    plan = await getJson(KEY(day));
  }
  // anyone picked today who is no longer in the roster (e.g. Auntie Tobi's own account) is swapped for the next fair pick
  const inRoster = new Set(R.rows.map(r => r.email));
  if ([...plan.post, ...plan.story].some(e => !inRoster.has(e))) {
    await cas(KEY(day), p => {
      ['post', 'story'].forEach(kind => {
        p[kind] = p[kind].filter(e => inRoster.has(e));
        const used = new Set([...p.post, ...p.story]);
        const next = order(R.rows, kind, new Set(p[kind === 'post' ? 'story' : 'post'])).find(r => !used.has(r.email));
        if (!p[kind].length && next) { p[kind].push(next.email); p.names = Object.assign({}, p.names, { [next.email]: next.name }); }
      });
      return p;
    });
    plan = await getJson(KEY(day));
  }
  return Object.assign(view(plan, R, day), { set, auto: { post: howMany(R.rows, 'post', day), story: howMany(R.rows, 'story', day) } });
}

// ⚙️ how many a day: 'auto' or a number. Today's list grows or shrinks to match (✅ done picks are never removed).
async function setCount(kind, n, day) {
  day = day || core.dayKey(); if (!KINDS[kind]) throw new HttpError(400, 'invalid', 'Unknown action.');
  const val = n === 'auto' ? 'auto' : Math.max(1, Math.min(10, parseInt(n, 10) || 1));
  await cas(SET, cur => Object.assign({}, cur || {}, { [kind]: val }));
  const R = await roster(day), set = await getSet();
  if (await getJson(KEY(day)).catch(() => null)) {
    const want = howMany(R.rows, kind, day, set);
    await cas(KEY(day), p => {
      let list = p[kind].slice();
      while (list.length > want) { let i = -1; for (let j = list.length - 1; j >= 0; j--) if (!p.done[`${kind}:${list[j]}`]) { i = j; break; } if (i < 0) break; list.splice(i, 1); }
      while (list.length < want) {
        const used = new Set([...list, ...p[kind === 'post' ? 'story' : 'post']]);
        const next = order(R.rows, kind, used).find(r => !list.includes(r.email) && (!used.has(r.email) || R.rows.length <= want));
        if (!next) break; list.push(next.email); p.names = Object.assign({}, p.names, { [next.email]: next.name });
      }
      p[kind] = list; return p;
    });
  }
  return today(day);
}

// 🔄 pick another business for this slot
async function another(kind, email, day) {
  day = day || core.dayKey(); if (!KINDS[kind]) throw new HttpError(400, 'invalid', 'Unknown action.');
  const R = await roster(day);
  await cas(KEY(day), p => {
    if (!p) return p; const list = p[kind], i = list.indexOf(email); if (i < 0) return p;
    const used = new Set([...p.post, ...p.story, ...(p.skipped || []).filter(s => s.kind === kind).map(s => s.email)]);
    const next = order(R.rows, kind, new Set(p[kind === 'post' ? 'story' : 'post'])).find(r => !used.has(r.email));
    if (!next) throw new HttpError(409, 'none', 'No other Club member to pick today.');
    list[i] = next.email; p.names = Object.assign({}, p.names, { [next.email]: next.name }); p.skipped = (p.skipped || []).concat({ kind, email, at: core.nowIso() }).slice(-60); return p;
  });
  return today(day);
}

// ✅ done: log it in their Club benefits (and tell them, if ticked) — ↩️ undoes it
async function done(kind, email, on, notifyIt, who, day) {
  day = day || core.dayKey(); const k = KINDS[kind]; if (!k) throw new HttpError(400, 'invalid', 'Unknown action.');
  const m = await getJson(`members/${enc(email)}`); if (!m) throw new HttpError(404, 'not_found', 'That member has gone.');
  const plan = await getJson(KEY(day)); const was = plan && plan.done[`${kind}:${email}`];
  if (on && !was) {
    const r = await benefits.log(email, m, k, 'Today’s Club actions', day, notifyIt !== false);
    const e = (((r && r.year) || {})[k] || [])[0];
    if (notifyIt !== false) await require('./notify').pushToMember(email, 'Auntie Tobi 💚', `Auntie Tobi ${kind === 'post' ? 'reposted your post/Reel' : 'shared your business on her Story'}! See it in your Business Studio.`).catch(() => {});
    await cas(KEY(day), p => { p.done[`${kind}:${email}`] = { at: core.nowIso(), by: who, loggedAt: e ? e.loggedAt : '' }; return p; });
  } else if (!on && was) {
    const b = await benefits.getYear(email, m), list = (b.year && b.year[k]) || [], i = list.findIndex(e => was.loggedAt && e.loggedAt === was.loggedAt);
    if (i >= 0) await benefits.unlog(email, m, k, i);
    await cas(KEY(day), p => { delete p.done[`${kind}:${email}`]; return p; });
  }
  return today(day);
}

// the last 7 days, for the small history list
async function recent(day) {
  day = day || core.dayKey(); const out = [];
  for (let i = 1; i <= 7; i++) { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - i); const dk = d.toISOString().slice(0, 10), p = await getJson(KEY(dk)).catch(() => null);
    if (p) out.push({ day: dk, post: p.post.map(e => ({ name: (p.names || {})[e] || e, done: !!p.done[`post:${e}`] })), story: p.story.map(e => ({ name: (p.names || {})[e] || e, done: !!p.done[`story:${e}`] })) }); }
  return out;
}

module.exports = { today, another, done, recent, setCount, howMany, order };
