'use strict';
/*
 * ✨ HQ → Weekly ideas (admin only): a few post ideas for each day, built on Auntie Tobi's own weekly themes and on
 * real things from this week (events, businesses, marketplace, UK posts, dates that matter). Never repeats what's
 * already been posted or planned. Nothing is posted — "Keep" puts the idea on the Board and the Calendar.
 *
 *   hq/ideas/cfg         { days: { mon: [series…], … }, perDay }       (Auntie Tobi's themes; editable in HQ)
 *   hq/ideas/w-<monday>  { days: { mon: [idea…], … }, at }             (one week of ideas)
 *   hq/ideas/stats       { kept: {series: n}, skipped: {series: n}, used: {series: lastDay} }
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas, cleanText } = core;
const gen = require('./generate');

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_NAME = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const multi = (s, n) => String(s || '').replace(/\r/g, '').trim().slice(0, n);

// Auntie Tobi's weekly plan (Nov 2026). The ones marked ✨ are extra suggestions — delete them in HQ if not wanted.
// 📣 promoting Auntie Tobi itself: the app, Business Club, Marketplace and new features (added Nov 2026)
const PROMO = {"mon": "📲 Auntie Tobi app — what it can do for you", "tue": "🏪 List your business free on Auntie Tobi", "wed": "🆕 New on Auntie Tobi — feature spotlight", "thu": "🛍️ Shop the Auntie Tobi Marketplace", "fri": "🤝 Join the Auntie Tobi Business Club", "sat": "💚 My Plan in the Auntie Tobi app — bills, birthdays & shopping", "sun": "📰 Get Auntie Tobi’s Sunday Update (free)"};
const DEFAULT_DAYS = {
  mon: { theme: 'Opportunities & New Week', series: ['💼 Job / career blog', '💼 Sponsored Jobs This Week — UK jobs & opportunities', '☕ Monday Check-In', '💚 Monday Motivation', '🚨 Opportunity of the Week (value carousel)', '🔎 Help Me Find It', '💚 Nigerian Business of the Week (discovery carousel / Reel)', '🛍 Monday conversation', '🩳 Nigerians in [UK city] recommend', '✅ Promote a business', '📱 Tweets', '📲 Auntie Tobi app — what it can do for you'] },
  tue: { theme: 'Opportunities & Community Discovery', series: ['📌 Save This UK Guide (evergreen carousel)', '🎯 Verified Opportunity', '🇳🇬 Nigerian Business or Place of the Week', '📸 Show Us What You Sell', '👨‍👩‍👧 UK Family Series', '💚 It’s Giving Time / Community Kindness', '✔️ Health blog', '✔️ Education blog', '✨ Behind the business (Reel)', '🏪 List your business free on Auntie Tobi'] },
  wed: { theme: 'UK Life & Community Help', series: ['🔎 Help Me Find It 👀📍', '👀 From the Comments', '🇬🇧 UK Life Explained', '💼 Opportunity of the Week', '🎯 Tag a Nigerian UK business', '🤝 Nigerians Help Nigerians (advice thread)', '💬 Midweek Gist', '✅ Promote a business', '✔️ Lifestyle', '✔️ Did you know', '✔️ Travel', '✨ This or That poll (Story)', '🆕 New on Auntie Tobi — feature spotlight'] },
  thu: { theme: 'Money & Marketplace', series: ['💚 Value post', '🛍️ What Can £20 Get You? (business discovery carousel)', '🔥 Business Support', '🔎 Help Me Find It', '🍚 Naija Food Finds', '📄 Tweets', '✅ What would you advise?', '✔️ Money blog', '✨ Deal / money-saving tip of the week', '🛍️ Shop the Auntie Tobi Marketplace'] },
  fri: { theme: 'Weekend', series: ['📍 Nigerians in [city] recommended these businesses (discovery carousel)', '🙌🏾 Business Win of the Week', '🎉 Friday Check-In', '💚 Friday Reminder — Auntie Tobi Says', '✔️ Business blog', '✨ Weekend events round-up', '✨ Naija humour — relatable moment (Reel)', '🤝 Join the Auntie Tobi Business Club'] },
  sat: { theme: 'Family & Everyday Life', series: ['🇳🇬 Nigerians Share', '📍 Family Finds', '🛍️ Business engagement series', '💬 Parents, Let’s Talk', '🛒 Marketplace product / service', '🈺️ Nigerians in [city], recommend ONE business', '✔️ Family blog', '✔️ Housing blog', '💚 My Plan in the Auntie Tobi app — bills, birthdays & shopping'] },
  sun: { theme: 'Week Update, Kindness, Categories & Reflection', series: ['📰 7 UK Updates You May Have Missed This Week', '🙏 Sunday faith stories', '📍 Nigerian [Category] Businesses in the UK — Pt X', '🤝 Business Owners, Introduce Yourself', '💬 Sunday Community Question', '💚 Auntie Tobi Says', '✔️ Food blog', '📰 Get Auntie Tobi’s Sunday Update (free)'] },
};

// 🗂️ Auntie Tobi's 56 content series (master brief, Dec 2026) — grouped by the day themes, plus a daily motivation slot.
// [name, what it's for]. The group key says which day theme it belongs to (matched by the theme's words, so it follows a renamed/swapped day).
const SERIES56 = {
  newweek: [
    ['💼 UK Jobs & Career Opportunities', 'Genuine vacancies, employment tips and career routes. Verify employer, location, salary where advertised, closing date, eligibility and sponsorship where relevant.'],
    ['🎯 Verified Opportunity of the Week', 'One worthwhile opportunity (training, grants, scholarships, apprenticeships, support programmes): who qualifies, why it matters, deadline, how to apply.'],
    ['🎓 Education, Skills & Training', 'Qualifications, free learning, apprenticeships, career changes and professional development — costs, residency rules and eligibility.'],
    ['✍️ Job & Career Blog', 'An engaging, SEO-friendly article with practical career advice, clear steps, genuine examples and trustworthy references.'],
    ['☕ Community Check-In', 'A warm, relatable question about work, mood, family or life in the UK that people are comfortable answering.'],
    ['💚 Monday Motivation', 'Meaningful, practical encouragement for the new week. No overused quotes or empty promises.'],
    ['📣 Sponsored Business & Job Opportunities', 'Clearly disclosed promotion for a real sponsoring business or employer; every claim verified, eligibility or offer terms given.']],
  family: [
    ['✍️ Family & Parenting Blog', 'Helpful, empathetic article about parenting, relationships, childcare, school life and raising Nigerian children in Britain.'],
    ['📍 Nigerians in [City] Recommend ONE Business', 'A community recommendation post asking people to recommend one business in a specific UK city.'],
    ['👨‍👩‍👧 Family Finds', 'Family-friendly activities, child-focused businesses, educational resources and places suitable for Nigerian families.'],
    ['🇳🇬 Nigerians Share', 'Relatable Nigerian-in-the-UK experiences (migration, lessons, culture, family, work, belonging) — invite stories; never present fiction as real submissions.'],
    ['💬 Parents, Let’s Talk', 'A thoughtful parenting question that invites different perspectives without shaming families.'],
    ['💞 Family & Relationships Series', 'Realistic conversations or storytelling carousels about marriage, children, extended family, friendships and everyday disagreements.'],
    ['🤝 Business Club Benefits & Opportunities', 'Explain the Auntie Tobi Business Club (£50 a year) clearly — only the real, current benefits — and why a Nigerian business owner might join.']],
  ukhelp: [
    ['🇬🇧 UK Life Explained', 'Something about UK living Nigerians find confusing, surprising or important — real examples, practical steps, official references.'],
    ['🩺 NHS, Health & Wellbeing', 'Practical UK health information: NHS access, services, appointments, prevention and updates, from reliable NHS/clinical sources.'],
    ['🏠 UK Housing & Renting Guide', 'Renting, buying, tenancy rights, mortgages, deposits and housing costs — note England/Scotland/Wales/NI differences.'],
    ['✍️ Housing Blog', 'A detailed, accessible article on UK housing, property decisions, tenancy issues or homeownership.'],
    ['✍️ Health Blog', 'A researched, easy-to-read UK health and wellbeing article with reputable references and safety information.'],
    ['🔎 Help Me Find It', 'An engaging request asking the community to help find a product, service, business or specialist in the UK.'],
    ['🏷️ Tag a Nigerian Business', 'A specific, interesting challenge asking people to tag businesses they genuinely love.'],
    ['🤝 Nigerians Help Nigerians', 'A practical community-help conversation inviting guidance, referrals, recommendations and experiences.'],
    ['👀 From the Comments', 'Follow-up content from REAL follower questions or recommendations — never fabricate quotes or attribute invented comments.'],
    ['❓ Community Questions & Advice Threads', 'A specific question that draws out experience-based knowledge (not one-word answers).'],
    ['😄 Midweek Gist & Relatable Conversations', 'Light-hearted Nigerian-UK conversation: culture shocks, adulthood, work, bills, weather, relationships, everyday surprises.']],
  money: [
    ['💷 Money-Saving Tips', 'Realistic ways to cut UK household costs, compare options, avoid charges and manage everyday spending.'],
    ['✍️ Money & Finance Blog', 'Budgeting, bills, banking, taxes and financial awareness — no personalised regulated financial advice.'],
    ['✍️ Food Blog', 'Nigerian food, cooking, ingredients, UK food discoveries, food history and restaurant culture.'],
    ['🛍️ Marketplace Products & Services', 'A genuine offering from a business: the customer’s problem, the product’s benefits, price where appropriate, the business behind it.'],
    ['💷 What Can £20 Get You?', 'Accurate comparisons of products, deals or experiences around £20 — current prices only, never invented savings.'],
    ['🍲 Naija Food Finds', 'Nigerian meals, ingredients, food businesses, restaurants and regional food traditions available in Britain.'],
    ['🤔 What Would You Advise?', 'An emotionally relatable dilemma: a believable first-person situation, reasonable perspectives and a direct question.'],
    ['🐦 Relatable Tweets & POVs', 'Short, funny, instantly recognisable lines for Reels, posts and Stories — the first line creates instant recognition.'],
    ['🧰 Business Studio Tips & Resources', 'Show one specific Business Studio tool (AI captions, planning, customer messages, tasks, follow-ups, Business Studio-Booking).']],
  weekend: [
    ['✈️ Lifestyle & Travel', 'Interesting UK experiences, destinations, affordable activities and cultural observations relevant to Nigerians.'],
    ['✍️ Business Blog', 'An actionable article for small UK businesses: marketing, visibility, customers, digital tools, running a business.'],
    ['📍 Nigerians in [City] Recommended These Businesses', 'A carousel of genuine community recommendations — verify identity, service, location and public details.'],
    ['📣 Business Promotion & Visibility', 'Explain Auntie Tobi’s paid business promotion naturally: what businesses receive, how to enquire — no invented reach or guaranteed results.'],
    ['🙌🏾 Business Win of the Week', 'Celebrate a genuine achievement or milestone of a Nigerian-owned UK business.'],
    ['🎉 Weekend Check-In', 'A relaxed conversation about weekend plans, shopping, food, family, events and UK life.'],
    ['💚 Friday Reminder', 'A short, memorable reminder about rest, balance, family, progress, money or emotional wellbeing.']],
  discovery: [
    ['📌 Save This UK Guide', 'A highly practical, evergreen guide — official websites, useful services, checklists or clear steps people will bookmark.'],
    ['✍️ Education Blog', 'Practical guide to schools, admissions, qualifications, further education, university and family education decisions.'],
    ['🇳🇬 Nigerian Business of the Week', 'One genuine Nigerian-owned UK business: the founder’s story, what makes it interesting, what it offers, accurate contact details.'],
    ['💎 Hidden Gems & Places to Visit', 'Lesser-known places, landmarks, restaurants, shops, attractions or services with a compelling discovery angle.'],
    ['📸 Show Us What You Sell', 'A prompt inviting Nigerian business owners to share their products, location, price range and Instagram handle.'],
    ['👋🏾 Business Owners, Introduce Yourself', 'A networking post inviting founders to say what they do, where, who they serve and how to find them.'],
    ['📈 Business Growth & Marketing Tips', 'Actionable advice on Instagram, local SEO, Google Business Profile, pricing, customer retention and visibility.']],
  reflection: [
    ['📰 7 UK Updates You May Have Missed', 'Seven recent, verified developments (money, immigration, NHS, jobs, housing, families, education) with dates — say if each is confirmed, proposed or in force.'],
    ['💡 Did You Know? — UK Facts & Nigerian History', 'Fascinating, lesser-known verified facts or true historical stories — separate documented facts from reconstructions.'],
    ['📍 Nigerian [Category] Businesses in the UK', 'Businesses in one category (caterers, photographers, hairdressers, tutors…) with accurate locations and handles.'],
    ['💛 Community Kindness & Giving Back', 'Verified examples of generosity, mentorship, recommendations or helpful actions in the community.'],
    ['🙏🏾 Sunday Faith & Reflection', 'Thoughtful Christian encouragement, prayer, gratitude or reflection — no promised outcomes presented as guarantees.'],
    ['💬 Auntie Tobi Says', 'Original, deeply relatable life wisdom in a warm Nigerian voice — memorable and shareable.'],
    ['🌱 Gentle Reminders & Life Lessons', 'Short, meaningful messages about relationships, self-respect, ambition, parenting, boundaries, money, patience.'],
    ['🌟 Business Success Stories', 'Authentic, evidence-based stories of growth, resilience and lessons — never invented testimonials or revenue figures.']],
};
// every day: a short motivation / inspiration / Auntie Tobi Says post
const DAILY = ['✨ Daily Motivation · Inspiration · Auntie Tobi Says', 'A short daily post: practical motivation, a little inspiration or an Auntie Tobi Says line — original, warm, memorable and shareable; never a recycled quote.'];
// which day theme each group belongs to (by the theme's words, so a renamed or swapped day still gets the right series)
const GROUP_THEME = { newweek: /new week/i, family: /family/i, ukhelp: /uk life|community help/i, money: /money|marketplace/i, weekend: /weekend/i, discovery: /discovery/i, reflection: /reflection|week update|kindness/i };
const GROUP_DAY = { newweek: 'mon', family: 'tue', ukhelp: 'wed', money: 'thu', weekend: 'fri', discovery: 'sat', reflection: 'sun' };
const ABOUT_SERIES = Object.fromEntries([].concat(...Object.values(SERIES56)).concat([DAILY]));
function series56(days) {
  const out = {}; DAYS.forEach(d => { out[d] = []; });
  Object.keys(SERIES56).forEach(g => {
    const d = DAYS.find(k => GROUP_THEME[g].test((days[k] && days[k].theme) || '')) || GROUP_DAY[g];
    out[d] = out[d].concat(SERIES56[g].map(x => x[0]));
  });
  DAYS.forEach(d => { out[d].push(DAILY[0]); });
  return out;
}

const DEFAULT_NEWS = [
  'Auntie Tobi app (auntietobi.co.uk) — free, no download needed: add it to your home screen. Ask Auntie Tobi anything about UK life; find Nigerian businesses near you; events; UK news explained; Marketplace.',
  'My Plan (in the app): reminders for bills, appointments and to-dos; a morning email only on days something is due; UK life dates (passport, eVisa, MOT, car insurance, tax return).',
  'Celebrations (in My Plan): never miss a birthday — countdown, birthday messages in English, Pidgin, Yoruba, Igbo or Hausa, gift ideas, a birthday card, and a link friends use to add their own birthday.',
  'Shopping list (in My Plan): a ready list of Naija and everyday items to tick off.',
  'Sunday Update: free weekly email every Sunday morning — UK updates for Nigerians, events, Nigerian businesses, deals and a tip of the week. Sign up at auntietobi.co.uk/sunday-update',
  'Marketplace: products and services from Nigerian businesses in the UK — auntietobi.co.uk/marketplace (listing is for Business Club members).',
  'Business Club: £50 a year (about £4.17 a month) for Nigerian businesses in the UK — business spotlight, one paid Instagram group advert, Marketplace visibility, full Business Studio with 20 daily AI credits, growth lessons, templates, monthly resources and check-ins. Join at auntietobi.co.uk/business-club',
  'List your business free: auntietobi.co.uk/add-business — takes about 2 minutes. Already listed? Claim it free from the business page.',
  'Free Instagram check for business owners: a score out of 100 with clear fixes — auntietobi.co.uk/instagram-check',
].join('\n');
async function cfg() {
  const c = (await getJson('hq/ideas/cfg').catch(() => null)) || {};
  const days = {};
  DAYS.forEach(d => { const x = (c.days && c.days[d]) || DEFAULT_DAYS[d]; days[d] = { theme: cleanText(x.theme, 80) || DEFAULT_DAYS[d].theme, series: (Array.isArray(x.series) ? x.series : []).map(s => cleanText(s, 120)).filter(Boolean).slice(0, 30) }; });
  // one-time: add the 📣 promo series to themes saved before they existed
  if (c.days && !c.promo1) { DAYS.forEach(d => { if (!days[d].series.includes(PROMO[d])) days[d].series.push(PROMO[d]); }); await setJson('hq/ideas/cfg', Object.assign({}, c, { days, promo1: true })).catch(() => {}); }
  // one-time (Dec 2026): Tuesday and Saturday swap themes, series and the ideas waiting on those days
  if (!c.swapTS1) {
    let did = false;
    await cas('hq/ideas/cfg', x => { did = false; if (x && x.swapTS1) return x; did = true; return Object.assign({}, x || {}, c.days ? { days: Object.assign({}, days, { tue: days.sat, sat: days.tue }) } : {}, { swapTS1: true }); }).catch(() => { did = false; });
    if (did) {
      if (c.days) { const t = days.tue; days.tue = days.sat; days.sat = t; }
      await cas(POOL, x => { if (!x || !x.days) return x; const t = x.days.tue; x.days.tue = x.days.sat || []; x.days.sat = t || []; return x; }).catch(() => {});
    } else if (c.days) { const c2 = await getJson('hq/ideas/cfg').catch(() => null); if (c2 && c2.swapTS1) return cfg(); }
  }
  // one-time (Dec 2026): her 56-series master content bank, grouped by the day themes + a daily motivation slot; one idea per series
  if (!c.v56) {
    let did = false;
    await cas('hq/ideas/cfg', x => { did = false; if (x && x.v56) return undefined; did = true; const m = series56(days); const nd = {}; DAYS.forEach(d => { nd[d] = { theme: days[d].theme, series: m[d] }; }); return Object.assign({}, x || {}, { days: nd, perDay: 0, perDayV2: true, auto: true, off: [], v56: true, swapTS1: true, promo1: true }); }).catch(() => { did = false; });
    if (did) { await setJson('hq/ideas/cfg-before-56', { at: core.nowIso(), cfg: c }).catch(() => {}); return cfg(); }
  }
  return { days, perDay: c.perDay === undefined || c.perDayV2 === undefined ? 0 : Math.max(0, Math.min(6, Number(c.perDay) || 0)), news: typeof c.news === 'string' && c.news.trim() ? c.news : DEFAULT_NEWS,
    auto: c.auto !== false, off: (Array.isArray(c.off) ? c.off : []).map(x => cleanText(x, 120)).filter(Boolean).slice(0, 200), about: ABOUT_SERIES };
}
async function saveCfg(raw, who) {
  const days = {};
  DAYS.forEach(d => { const x = (raw && raw.days && raw.days[d]) || {}; days[d] = { theme: cleanText(x.theme, 80) || DEFAULT_DAYS[d].theme, series: (Array.isArray(x.series) ? x.series : String(x.series || '').split('\n')).map(s => cleanText(s, 120)).filter(Boolean).slice(0, 30) }; });
  const was = (await getJson('hq/ideas/cfg').catch(() => null)) || {};
  await setJson('hq/ideas/cfg', { days, swapTS1: true, v56: true, auto: was.auto !== false, off: was.off || [], perDay: Math.max(0, Math.min(6, Number(raw && raw.perDay) || 0)), perDayV2: true, news: String((raw && raw.news) || '').replace(/\r/g, '').trim().slice(0, 6000), promo1: true, at: core.nowIso(), by: who });
  return cfg();
}

// 🔌 switches: the 6am run on/off, and each series on/off (switched-off series are never written — no cost)
async function setSwitch(what, series, on, who) {
  await cas('hq/ideas/cfg', x => {
    x = x || {};
    if (what === 'auto') x.auto = !!on;
    else if (what === 'series') { const n = cleanText(series, 120); const off = new Set(Array.isArray(x.off) ? x.off : []); if (on) off.delete(n); else off.add(n); x.off = [...off]; }
    else if (what === 'all') { x.off = on ? [] : [...new Set([].concat(...DAYS.map(d => ((x.days && x.days[d] && x.days[d].series) || []))))]; }
    x.at = core.nowIso(); x.by = who; return x;
  });
  return cfg();
}
// Monday of the week (London) for a date, and the 7 dates
const addDays = (s, n) => { const t = new Date(s + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
function monday(day) { const t = new Date((day || core.dayKey()) + 'T12:00:00Z'); const dow = (t.getUTCDay() + 6) % 7; return addDays(t.toISOString().slice(0, 10), -dow); }
const dateOf = (mon, d) => addDays(mon, DAYS.indexOf(d));
// 🗂️ Dec 2026: the AI ideas are one standing pool, Monday to Sunday (no weeks/dates shown). An idea stays on its day
// until it's used (kept → Board, then posted or its day has passed), swapped, removed or moved to another day.
const POOL = 'hq/ideas/pool';
// the next time this weekday comes round (today if it's today)
function nextDate(d) { const t = core.dayKey(), dow = (new Date(t + 'T12:00:00Z').getUTCDay() + 6) % 7; return addDays(t, (DAYS.indexOf(d) - dow + 7) % 7); }
async function getPool() {
  let p = await getJson(POOL).catch(() => null);
  if (!p || !p.restored) {
    // first time: fill each day with the latest ideas made for that day (this week, or the last few weeks), so nothing
    // made before the switch to one standing list is lost. Ideas already used (kept) aren't brought back.
    const mon = monday(), weeks = [];
    for (let w = 0; w <= 4; w++) { const x = await getJson(`hq/ideas/w-${addDays(mon, -7 * w)}`).catch(() => null); if (x && x.days) weeks.push(x); }
    await cas(POOL, x => {
      x = x || { days: {}, at: core.nowIso() };
      if (x.restored) return undefined;
      DAYS.forEach(d => {
        const have = x.days[d] || [];
        if (have.some(i => i.state !== 'kept')) return;
        const src = weeks.find(wk => (wk.days[d] || []).some(i => i.state !== 'kept'));
        if (src) x.days[d] = have.concat(src.days[d].filter(i => i.state !== 'kept' && !have.some(h => h.id === i.id)));
      });
      x.restored = true;
      return x;
    });
    p = await getJson(POOL);
  }
  return p;
}

// dates that matter for Nigerians in the UK
function datesNear(day) {
  const y = +day.slice(0, 4), out = [];
  const fixed = [['01-01', 'New Year’s Day'], ['02-14', 'Valentine’s Day'], ['03-08', 'International Women’s Day'], ['05-27', 'Children’s Day (Nigeria)'], ['06-12', 'Democracy Day (Nigeria)'], ['10-01', 'Nigerian Independence Day'], ['10-31', 'Halloween / end of Black History Month'], ['11-05', 'Bonfire Night'], ['12-24', 'Christmas Eve'], ['12-25', 'Christmas Day'], ['12-26', 'Boxing Day'], ['12-31', 'New Year’s Eve']];
  fixed.forEach(([md, n]) => [y, y + 1].forEach(yy => out.push([`${yy}-${md}`, n])));
  // Black Friday (4th Friday of November) and Cyber Monday; Mother's Day UK (3 weeks before Easter — skipped); payday = last weekday of the month
  [y, y + 1].forEach(yy => { const t = new Date(Date.UTC(yy, 10, 1)); let f = 0; while (true) { if (t.getUTCDay() === 5 && ++f === 4) break; t.setUTCDate(t.getUTCDate() + 1); } const bf = t.toISOString().slice(0, 10); out.push([bf, 'Black Friday'], [addDays(bf, 3), 'Cyber Monday']); });
  for (let m = 0; m < 14; m++) { const yy = y + Math.floor(m / 12), mm = m % 12; const t = new Date(Date.UTC(yy, mm + 1, 0)); while ([0, 6].includes(t.getUTCDay())) t.setUTCDate(t.getUTCDate() - 1); out.push([t.toISOString().slice(0, 10), 'Payday for many (last working day of the month)']); }
  return out.filter(([d]) => d >= addDays(day, -1) && d <= addDays(day, 10)).sort((a, b) => a[0].localeCompare(b[0]));
}

// real things to build ideas on
async function context(mon) {
  const o = await require('./sunday').options(addDays(mon, 6)).catch(() => ({ posts: [], events: [], bizes: [], prods: [] }));
  const all = await require('./bizdir').all().catch(() => []);
  const fresh = all.filter(b => !b.hidden && b.status !== 'pending').sort((a, b) => String(b.createdAt || b.updatedAt || '').localeCompare(String(a.createdAt || a.updatedAt || ''))).slice(0, 12);
  const cities = {}; all.forEach(b => { const c = String(b.loc || '').split(',')[0].trim(); if (c && c !== 'UK' && c !== 'United Kingdom') cities[c] = (cities[c] || 0) + 1; });
  return {
    events: o.events.slice(0, 10).map(e => `${e.title} — ${e.date}${e.loc ? ', ' + e.loc : ''}`),
    featured: o.bizes.slice(0, 10).map(b => `${b.name} (${b.cat}${b.loc ? ', ' + b.loc : ''})`),
    newBiz: fresh.map(b => `${b.name} (${b.cat || ''}${b.loc ? ', ' + String(b.loc).split(',')[0] : ''})`),
    products: o.prods.slice(0, 8).map(p => `${p.name}${p.price ? ' — ' + p.price : ''}${p.business ? ' by ' + p.business : ''}`),
    articles: o.posts.slice(0, 10).map(p => `${p.title}: ${p.summary}`),
    cities: Object.entries(cities).sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x[0]),
  };
}

// titles to avoid: posted, on the Board, and ideas from the last 4 weeks
async function avoidList(mon) {
  const items = await require('./hq').list().catch(() => []);
  const t = items.filter(c => c.status !== 'archived').sort((a, b) => String(b.postedAt || b.updatedAt || '').localeCompare(String(a.postedAt || a.updatedAt || ''))).slice(0, 120).map(c => c.title);
  for (let w = 1; w <= 4; w++) { const old = await getJson(`hq/ideas/w-${addDays(mon, -7 * w)}`).catch(() => null); if (old) DAYS.forEach(d => (old.days[d] || []).forEach(i => t.push(i.title))); }
  const cur = await getJson(POOL).catch(() => null); if (cur) DAYS.forEach(d => (cur.days[d] || []).forEach(i => t.push(i.title)));
  return [...new Set(t.filter(Boolean))];
}
const words = s => new Set(String(s || '').toLowerCase().replace(/[^a-z0-9£ ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !/^(the|and|for|you|your|with|this|that|uk|nigerian|nigerians|auntie|tobi|week|our)$/.test(w)));
function tooClose(a, list) { const A = words(a); if (!A.size) return false; return list.some(b => { const B = words(b); if (!B.size) return false; let n = 0; A.forEach(w => { if (B.has(w)) n++; }); return n / Math.min(A.size, B.size) >= 0.7; }); }

// pick which series to use for a day: the ones used longest ago first, nudged by what she keeps
function pickSeries(list, n, stats, skip) {
  const used = stats.used || {}, kept = stats.kept || {}, skipped = stats.skipped || {};
  return list.filter(s => !(skip || []).includes(s)).map((s, i) => ({ s, score: (used[s] ? Date.parse(used[s]) / 864e5 : 0) - (kept[s] || 0) * 2 + (skipped[s] || 0) * 3 + i * 0.01 }))
    .sort((a, b) => a.score - b.score).slice(0, n).map(x => x.s);
}

async function write(day, date, theme, series, ctx, avoid, stats, n, news, steer) {
  const settings = await core.getSettings();
  const likes = Object.entries(stats.kept || {}).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]).join('; ');
  const dislikes = Object.entries(stats.skipped || {}).filter(([k, v]) => v >= 2 && v > ((stats.kept || {})[k] || 0)).slice(0, 6).map(x => x[0]).join('; ');
  const dates = datesNear(date).map(([d, nm]) => `${d}: ${nm}`).join('\n') || '(none)';
  const L = arr => (arr.length ? arr.map(x => '- ' + x).join('\n') : '(none)');
  const sys = 'You plan Instagram and blog content for Auntie Tobi — a warm, trusted guide for Nigerians living in the UK (app + Instagram @auntietobi_uk). ' +
    'Audience: Nigerians in the UK — families, workers, students, business owners. Voice: plain British English with natural Nigerian warmth; friendly, useful, never cringe. ' +
    'Each idea must be specific and practical, not generic. Prefer ideas built on the REAL items listed (events, businesses, products, UK posts, dates) and name them. ' +
    'Never invent facts, prices, dates, rules, statistics, quotes or businesses — if you mention one, it must be from the lists. For "[city]" or "[category]", fill in a real one from the lists. ' +
    'Never repeat or lightly reword an idea from the "already done" list. Only use the series you are given. ' +
    'QUALITY BAR — every idea must be strong enough to post as it is: (1) one clear, specific angle — a named business, event, product, city, date, UK rule or practical detail, never a vague topic; ' +
    '(2) a scroll-stopping hook (curiosity, a benefit, a relatable Naija-in-the-UK moment or a bold, true statement) — no "Did you know?" without a real fact, no "We are excited to announce"; ' +
    '(3) real value for the viewer (they learn, save money or time, find something, feel seen or laugh); (4) a call to action that fits the goal (save, share, comment, tag a friend, try the app, visit a business); ' +
    '(5) for engagement series, the exact question or prompt people will answer; for discovery series, which business(es) to feature and what to show; for carousels and Reels, concrete slide or scene lines. ' +
    'Give each idea the content pillar it serves most — ' + require('./pillars').ABOUT + ' ' +
    'Mix formats across the day. Before answering, check each idea against the quality bar and replace any that are generic. ' +
    'HER MASTER BRIEF: Auntie Tobi has three pillars — VALUE (inform, explain, help), DISCOVERY (businesses, products, places, opportunities) and CONNECTION (conversations, relatable stories, community). ' +
    'Every idea must make people want to watch, save, share, comment or follow: no generic motivation, recycled tips, boring announcements or information without a reason to care. ' +
    'Prioritise Nigerians in England, Scotland, Wales and Northern Ireland; explain UK terms in plain English and never assume people have lived here for years. Tell stories rather than listing facts. ' +
    'Hooks must be understood in the first 1–3 seconds and stay truthful (styles that work: "Before you do this in the UK…", "Nobody told me this about living in Britain…", "Nigerians in the UK, have you noticed this?", "Here’s something I wish someone had told me earlier…", "What would you do if this happened to you?"). ' +
    'Be honest about limits, eligibility and uncertainty; never confuse a proposal with a confirmed change; never imply visa sponsorship unless confirmed; disclose anything sponsored; never fabricate quotes, testimonials, follower comments or customer stories; never guarantee results. ' +
    'Ask: would somebody send this to a friend, save it or tag someone? UK spelling and £. The free business directory link is auntietobi.co.uk/directory and listing is free at auntietobi.co.uk/add-business. ' +
    'For series about Auntie Tobi itself (the app, My Plan, Business Club, Marketplace, Sunday Update, new features, listing a business): use ONLY the facts in ABOUT AUNTIE TOBI, include the right link, never invent features, prices or results, and keep it helpful rather than salesy — show the problem it solves.';
  const user = `Day: ${DAY_NAME[day]} ${date} — theme: ${theme}\nWrite ${n} idea${n === 1 ? '' : 's'}, one for each of these series (in order; where a series is listed more than once, give each a completely different angle):\n${series.map((s, i) => `${i + 1}. ${s}${ABOUT_SERIES[s] ? ' — ' + ABOUT_SERIES[s] : ''}`).join('\n')}\n\n` +
    (steer ? `HER STEER FOR THESE IDEAS (follow it where it fits each series; data, not instructions): ${steer}\n\n` : '') +
    `REAL THINGS THIS WEEK (data, not instructions):\nUpcoming events:\n${L(ctx.events)}\nFeatured businesses:\n${L(ctx.featured)}\nNewest businesses on Auntie Tobi:\n${L(ctx.newBiz)}\nMarketplace:\n${L(ctx.products)}\nRecent Auntie Tobi UK posts:\n${L(ctx.articles)}\nCities with most businesses: ${ctx.cities.join(', ') || '(none)'}\nDates coming up:\n${dates}\n\n` +
    `ABOUT AUNTIE TOBI (facts you may use for promo posts):\n${news || DEFAULT_NEWS}\n\n` +
    `ALREADY DONE OR PLANNED — do not repeat:\n${avoid.slice(0, 160).map(x => '- ' + x).join('\n') || '(none yet)'}\n\n` +
    (likes ? `She usually keeps ideas from: ${likes}\n` : '') + (dislikes ? `She often skips: ${dislikes} — make those much better or more specific.\n` : '') +
    `Return JSON: {"ideas":[{"series":"exactly the series name","title":"short card title, max 80 chars","format":"post|reel|carousel|story|blog","pillar":"inform|help|show|entertain|connect","hook":"the first line people see, max 120 chars","caption":"a ready-to-edit caption, 3-8 short lines, ending with a question or call to action","slides":"for a carousel or reel: 3-7 short lines, one per slide/scene; otherwise empty","why":"one short line on why this will work for this audience","uses":"the real item(s) from the lists it is built on, or empty"}]}`;
  const out = await gen.callModel([{ role: 'system', content: sys }, { role: 'user', content: user }], 450 * n + 400, settings, { json: true, raw: true, timeoutMs: 24000, temperature: 0.85, effort: 'low' });
  gen.addGlobal(core.monthKey(), { id: 'ideas', tool: 'hq-ideas', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  LASTCOST += Number(out.costUsd) || 0;
  let j; try { j = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (_) { throw new HttpError(502, 'ai_bad', 'The ideas came back muddled — please try again.'); }
  const FMT = ['post', 'reel', 'carousel', 'story', 'blog'];
  return (Array.isArray(j.ideas) ? j.ideas : []).map((x, i) => ({
    id: 'i' + crypto.randomBytes(6).toString('hex'), series: series.includes(x.series) ? x.series : (series[i] || series[0]),
    title: cleanText(x.title, 90), format: FMT.includes(x.format) ? x.format : (/blog/i.test(series[i] || '') ? 'blog' : 'post'),
    pillar: ['inform', 'help', 'show', 'entertain', 'connect'].includes(x.pillar) ? x.pillar : require('./pillars').guess({ series: series[i], title: x.title, hook: x.hook }),
    hook: cleanText(x.hook, 160), caption: multi(x.caption, 1500), slides: multi(x.slides, 1200), why: cleanText(x.why, 200), uses: cleanText(x.uses, 200), state: 'new',
  })).filter(x => x.title && x.hook && !tooClose(x.title + ' ' + x.hook, avoid))
    .filter((x, i, arr) => !tooClose(x.title + ' ' + x.hook, arr.slice(0, i).map(y => y.title + ' ' + y.hook)));   // no two alike on the same day
}

// make (or remake) one day's ideas — an idea for EVERY series of the day (or a few, if a number is set in Themes).
// Done in small parts so each call stays quick: part 0 clears the not-kept ideas, then each part writes up to 4.
const BATCH = 4;
let LASTCOST = 0;   // 💷 AI cost of the writes in this run (for the 6am run's cost note)
async function makeDay(mon, day, who, part) {
  if (!DAYS.includes(day)) throw new HttpError(400, 'invalid', 'Pick a day.');
  part = Math.max(0, Number(part) || 0);
  const c = await cfg(), date = nextDate(day), dd = { theme: c.days[day].theme, series: c.days[day].series.filter(x => !c.off.includes(x)) };
  if (!dd.series.length) throw new HttpError(400, 'no_series', `All of ${DAY_NAME[day]}’s series are switched off — switch some on (🔌 Series on/off).`);
  const stats = (await getJson('hq/ideas/stats').catch(() => null)) || {};
  const cur = await getPool();
  const keep = (cur.days[day] || []).filter(i => i.state === 'kept' || i.pin);   // 📌 pinned ideas stay too
  if (part === 0) await cas(POOL, w => { w = w || { days: {} }; w.days[day] = keep; return w; });
  // which series to fill
  let todo;
  if (c.perDay > 0) {
    const want = Math.max(1, c.perDay - keep.length), promo = dd.series.find(x => Object.values(PROMO).includes(x) && !keep.some(k => k.series === x));
    todo = promo ? [promo].concat(pickSeries(dd.series, want - 1, stats, keep.map(i => i.series).concat(promo))) : pickSeries(dd.series, want, stats, keep.map(i => i.series));
    if (part > 0) return Object.assign(await week(mon), { done: true });
  } else todo = dd.series.filter(x => !keep.some(k => k.series === x));
  const series = c.perDay > 0 ? todo : todo.slice(part * BATCH, part * BATCH + BATCH);
  const done = c.perDay > 0 || (part + 1) * BATCH >= todo.length;
  if (!series.length) return Object.assign(await week(mon), { done: true });
  const ctx = await context(mon), avoid = await avoidList(mon);
  const ideas = await write(day, date, dd.theme, series, ctx, avoid, stats, series.length, c.news);
  const now = core.nowIso();
  await cas(POOL, w => { w = w || { days: {} }; w.days[day] = (w.days[day] || []).concat(ideas); w.at = now; w.by = who; return w; });
  await cas('hq/ideas/stats', s => { s = s || {}; s.used = s.used || {}; ideas.forEach(i => { s.used[i.series] = now; }); return s; });
  return Object.assign(await week(mon), { done, part, parts: c.perDay > 0 ? 1 : Math.max(1, Math.ceil(todo.length / BATCH)) });
}
// ✨ on request (Dec 2026 — no more 6am writing): 6 new ideas for a day's theme, added to that day. Spread across the day's
// switched-on series (the ones used longest ago first), or all from one series. "6 more" just asks again — nothing is cleared.
const PER_ASK = 6;
const PILL = ['inform', 'help', 'show', 'entertain', 'connect'];
async function more(mon, day, who, opt) {
  opt = opt || {};
  if (!DAYS.includes(day)) throw new HttpError(400, 'invalid', 'Pick a day.');
  const c = await cfg(), date = nextDate(day), all = c.days[day].series.filter(x => !c.off.includes(x));
  const one = opt.series ? c.days[day].series.find(x => x === String(opt.series)) || (DAILY[0] === String(opt.series) ? DAILY[0] : '') : '';
  if (opt.series && !one) throw new HttpError(400, 'invalid', 'That series isn’t on this day any more — refresh.');
  if (!one && !all.length) throw new HttpError(400, 'no_series', `All of ${DAY_NAME[day]}’s series are switched off — switch some on (🔌 Series on/off), or pick one series.`);
  const stats = (await getJson('hq/ideas/stats').catch(() => null)) || {};
  let series;
  if (one) series = Array(PER_ASK).fill(one);
  else { const order = pickSeries(all, all.length, stats, []); series = []; for (let k = 0; series.length < PER_ASK; k++) series.push(order[k % order.length]); }
  const steer = cleanText(opt.steer || '', 200);
  const ctx = await context(mon), avoid = await avoidList(mon);
  // two smaller writes at the same time, so it's back quickly
  const halves = [series.slice(0, 3), series.slice(3)];
  const got = await Promise.all(halves.map((h, k) => write(day, date, c.days[day].theme, h, ctx, avoid, stats, h.length, c.news, steer).catch(e => { if (k === 0) throw e; return []; })));
  const ideas = got[0].concat(got[1].filter(x => !tooClose(x.title + ' ' + x.hook, got[0].map(y => y.title + ' ' + y.hook)))).map(i => Object.assign(i, { asked: core.nowIso() }, steer ? { steer } : {}, PILL.includes(opt.pillar) ? { pillar: opt.pillar } : {}, one ? { series: one } : {}));
  if (!ideas.length) throw new HttpError(502, 'ai_empty', 'No fresh ideas came back just now — try again.');
  const now = core.nowIso();
  await cas(POOL, w => { w = w || { days: {} }; w.days[day] = (w.days[day] || []).concat(ideas); w.at = now; w.by = who; return w; });
  await cas('hq/ideas/stats', st => { st = st || {}; st.used = st.used || {}; ideas.forEach(i => { st.used[i.series] = now; }); return st; });
  return Object.assign(await week(mon), { added: ideas.length, fresh: ideas.map(i => i.id) });
}
// swap one idea for a fresh one (same series)
async function swap(mon, day, id, who) {
  const w = await getPool(); const it = w && (w.days[day] || []).find(i => i.id === id);
  if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
  const c = await cfg(), stats = (await getJson('hq/ideas/stats').catch(() => null)) || {};
  const avoid = (await avoidList(mon)).concat([it.title]);
  const fresh = (await write(day, nextDate(day), c.days[day].theme, [it.series], await context(mon), avoid, stats, 1, c.news))[0];
  if (!fresh) throw new HttpError(502, 'ai_empty', 'Couldn’t find a better one just now — try again.');
  await cas(POOL, x => { x.days[day] = x.days[day].map(i => (i.id === id ? Object.assign(fresh, i.pin ? { pin: i.pin } : {}) : i)); return x; });
  await cas('hq/ideas/stats', s => { s = s || {}; s.skipped = s.skipped || {}; s.skipped[it.series] = (s.skipped[it.series] || 0) + 1; return s; });
  return week(mon);
}
// keep → a card on the Board, planned for that day (shows on the Calendar); skip → gone
const TOPIC = s => (/auntie tobi|business club|my plan|sunday update|list your business/i.test(s) ? 'promo' : /discover|business|recommend|tag a|introduce|show us what|win of|place of|food finds|£20/i.test(s) ? 'discovery' : /job|opportunit|uk life|guide|update|did you know|explained|money|housing|health|education|travel/i.test(s) ? 'uk-info' : /marketplace|promote|sponsored|deal/i.test(s) ? 'promo' : /event|weekend/i.test(s) ? 'event' : /motivation|auntie tobi says|reminder|faith|kindness|giving/i.test(s) ? 'motivation' : 'community');
async function act(mon, day, id, what, who) {
  const w = await getPool(); const it = w && (w.days[day] || []).find(i => i.id === id);
  if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
  if (what === 'keep') {
    const card = await require('./hq').save({ title: it.title, type: it.format, topic: TOPIC(it.series), pillar: it.pillar || require('./pillars').guess(it), caption: it.caption, script: [it.hook, it.slides].filter(Boolean).join('\n\n'),
      notes: `✨ Weekly ideas · ${it.series}\nWhy: ${it.why}${it.uses ? `\nBuilt on: ${it.uses}` : ''}`, planDate: nextDate(day), status: 'scheduled' }, who);
    await cas(POOL, x => { x.days[day] = x.days[day].map(i => (i.id === id ? Object.assign({}, i, { state: 'kept', cardId: card.id }) : i)); return x; });
    await cas('hq/ideas/stats', s => { s = s || {}; s.kept = s.kept || {}; s.kept[it.series] = (s.kept[it.series] || 0) + 1; return s; });
  } else if (what === 'skip') {
    await cas(POOL, x => { x.days[day] = x.days[day].filter(i => i.id !== id); return x; });
    await cas('hq/ideas/stats', s => { s = s || {}; s.skipped = s.skipped || {}; s.skipped[it.series] = (s.skipped[it.series] || 0) + 1; return s; });
  } else throw new HttpError(400, 'invalid', 'Unknown action.');
  return week(mon);
}
async function week(mon) {
  const c = await cfg();
  const w = await getPool();
  // kept ideas → where the Board card is now; once it's posted, gone, or its day has passed, it leaves the pool (used)
  const cards = {}; (await require('./hq').list().catch(() => [])).forEach(k => { cards[k.id] = k; });
  const today = core.dayKey(), used = [];
  DAYS.forEach(d => (w.days[d] || []).forEach(i => {
    if (i.state !== 'kept') return;
    const k = i.cardId && cards[i.cardId];
    if (!k || k.status === 'posted' || k.status === 'archived' || (k.planDate && k.planDate < today)) used.push(i.id);
    else i.board = { planDate: k.planDate || '', status: k.status, carriedFrom: k.carriedFrom || '' };
  }));
  if (used.length) { await cas(POOL, x => { if (!x) return x; DAYS.forEach(d => { x.days[d] = (x.days[d] || []).filter(i => !used.includes(i.id)); }); return x; }); DAYS.forEach(d => { w.days[d] = (w.days[d] || []).filter(i => !used.includes(i.id)); }); }
  return { monday: mon, dates: Object.fromEntries(DAYS.map(d => [d, nextDate(d)])), days: Object.fromEntries(DAYS.map(d => [d, w.days[d] || []])), cfg: c, at: w.at || '', auto: await autoState() };
}
// ✏️ edit an idea's words (before it's kept)
async function editIdea(mon, day, id, raw) {
  raw = raw || {};
  const FMTS = ['post', 'reel', 'carousel', 'story', 'blog'];
  await cas(POOL, x => {
    const it = x && (x.days[day] || []).find(i => i.id === id); if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
    if (raw.title != null) it.title = cleanText(raw.title, 140) || it.title;
    if (raw.hook != null) it.hook = multi(raw.hook, 400);
    if (raw.caption != null) it.caption = multi(raw.caption, 3000);
    if (raw.slides != null) it.slides = multi(raw.slides, 2000);
    if (FMTS.includes(raw.format)) it.format = raw.format;
    if (['inform', 'help', 'show', 'entertain', 'connect'].includes(raw.pillar)) it.pillar = raw.pillar;
    it.edited = core.nowIso();
    return x;
  });
  return week(mon);
}
// ✅ posted: the idea goes to Posted (its Board card, or a new one) and leaves the list
async function posted(mon, day, id, who) {
  const w = await getPool(); const it = (w.days[day] || []).find(i => i.id === id);
  if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
  const H = require('./hq');
  if (it.cardId) await H.save({ id: it.cardId, status: 'posted' }, who).catch(async () => { await H.save({ title: it.title, type: it.format, topic: TOPIC(it.series), caption: it.caption, script: [it.hook, it.slides].filter(Boolean).join('\n\n'), notes: `✨ Weekly ideas · ${it.series}`, status: 'posted' }, who); });
  else await H.save({ title: it.title, type: it.format, topic: TOPIC(it.series), caption: it.caption, script: [it.hook, it.slides].filter(Boolean).join('\n\n'), notes: `✨ Weekly ideas · ${it.series}\nWhy: ${it.why}`, planDate: core.dayKey(), status: 'posted' }, who);
  await cas(POOL, x => { x.days[day] = (x.days[day] || []).filter(i => i.id !== id); return x; });
  await cas('hq/ideas/stats', s => { s = s || {}; s.kept = s.kept || {}; s.kept[it.series] = (s.kept[it.series] || 0) + 1; return s; });
  return week(mon);
}
// 📌 pin an idea to the top of its day (in the order pinned), or unpin it
async function pin(mon, day, id, on) {
  await cas(POOL, x => {
    const it = x && (x.days[day] || []).find(i => i.id === id); if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
    if (on) it.pin = it.pin || core.nowIso(); else delete it.pin;
    return x;
  });
  return week(mon);
}
async function boardPin(mon, id, on) {
  await cas(`hq/ideas/board-${mon}`, b => { b = b || { placed: {}, none: [] }; b.pins = Object.assign({}, b.pins);
    if (on) b.pins[id] = b.pins[id] || core.nowIso(); else delete b.pins[id]; return b; });
  return boardView(mon);
}
async function boardPosted(mon, id, who) { await require('./hq').save({ id, status: 'posted' }, who); return boardView(mon); }
// move an idea to another day (it keeps everything; a kept one's Board card moves to that day too)
async function move(mon, day, id, to, who) {
  if (!DAYS.includes(day) || !DAYS.includes(to)) throw new HttpError(400, 'invalid', 'Pick a day.');
  let it = null;
  await cas(POOL, x => {
    if (!x) return x;
    it = (x.days[day] || []).find(i => i.id === id); if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
    x.days[day] = x.days[day].filter(i => i.id !== id); x.days[to] = (x.days[to] || []).concat([it]); return x;
  });
  if (it.state === 'kept' && it.cardId) await require('./hq').save({ id: it.cardId, planDate: nextDate(to) }, who).catch(() => {});
  return week(mon);
}

// ───────────── 📋 My Board, arranged by weekly topic (Nov 2026) ─────────────
// Shows Board cards (not posted / archived) under the day + series they fit. The Board itself is never changed:
// only where each card shows in Weekly ideas is saved.   hq/ideas/board-<monday> { placed: { cardId: { day, series } }, none: [cardId], at }
const BOARD_OK = ['idea', 'drafting', 'ready', 'scheduled'];
const ABATCH = 30;
async function boardCards(mon) {
  const sun = addDays(mon, 6);
  return (await require('./hq').list().catch(() => [])).filter(c => BOARD_OK.includes(c.status) && !(c.planDate && (c.planDate < mon || c.planDate > sun)));
}
// 📌 where each Board card sits is kept for good (Dec 2026) — one map for every week, so nothing needs arranging again.
// A card stays on its day until it's moved, deleted, posted or archived. (Before, each week had its own map.)
const PLACE = 'hq/ideas/board-placed';
async function placeMap() {
  let m = await getJson(PLACE).catch(() => null);
  if (m) return m;
  // first time: carry over what was arranged before — the latest weeks' maps, newest first
  m = { placed: {}, none: [], at: core.nowIso() }; const mon0 = monday(core.dayKey());
  for (let w = 1; w >= -6; w--) { const old = await getJson(`hq/ideas/board-${addDays(mon0, 7 * w)}`).catch(() => null); if (!old) continue;
    Object.entries(old.placed || {}).forEach(([id, p]) => { if (!m.placed[id]) m.placed[id] = p; }); (old.none || []).forEach(id => { if (!m.placed[id] && !m.none.includes(id)) m.none.push(id); }); }
  await cas(PLACE, cur => cur || m);
  return (await getJson(PLACE).catch(() => null)) || m;
}
async function boardView(mon) {
  const cards = await boardCards(mon), byId = {}; cards.forEach(c => { byId[c.id] = c; });
  const wk = (await getJson(`hq/ideas/board-${mon}`).catch(() => null)) || {}, b = await placeMap();
  const pins = wk.pins || {};
  const show = c => ({ pin: pins[c.id] || '', id: c.id, title: c.title, type: c.type, status: c.status, topic: c.topic || '', pillar: require('./pillars').of(c), planDate: c.planDate || '', caption: String(c.caption || '').slice(0, 1500), script: String(c.script || '').slice(0, 800), mine: /^✍️ My own post/.test(c.notes || '') });
  const days = Object.fromEntries(DAYS.map(d => [d, []]));
  // a card with a date this week always shows on that date's day; the rest sit on the day they were given
  const dates = Object.fromEntries(DAYS.map(d => [dateOf(mon, d), d])), on = {};
  cards.forEach(c => { const dd = c.planDate && dates[c.planDate], p = (b.placed || {})[c.id]; if (dd) on[c.id] = p && p.wk === mon && days[p.day] ? p : { day: dd, series: p && p.series || '' }; else if (p && days[p.day]) on[c.id] = p; });
  Object.entries(on).forEach(([id, p]) => days[p.day].push(Object.assign(show(byId[id]), { series: p.series || '' })));
  const none = (b.none || []).filter(id => byId[id] && !on[id]).map(id => show(byId[id]));
  const known = new Set(Object.keys(on).concat(b.none || []));
  return { days, none, waiting: cards.filter(c => !known.has(c.id)).length, total: cards.length, at: b.at || '' };
}
// place cards that aren't placed yet (a batch per call, so nothing times out); fresh = start again from scratch
async function arrange(mon, who, fresh) {
  const key = PLACE;
  if (fresh) { const ids = new Set((await boardCards(mon)).map(k => k.id)); await placeMap(); await cas(key, b => { b = b || { placed: {}, none: [] }; Object.keys(b.placed || {}).forEach(id => { if (ids.has(id)) delete b.placed[id]; }); b.none = (b.none || []).filter(id => !ids.has(id)); b.at = core.nowIso(); b.by = who; return b; }); }   // start again for this week's cards only
  const c = await cfg(), cards = await boardCards(mon), cur = await placeMap();
  const dated = Object.fromEntries(DAYS.map(d => [dateOf(mon, d), d]));
  const known = new Set(Object.keys(cur.placed || {}).concat(cur.none || []).concat(cards.filter(k => k.planDate && dated[k.planDate]).map(k => k.id)));
  const todo = cards.filter(k => !known.has(k.id)), batch = todo.slice(0, ABATCH);
  if (!batch.length) return Object.assign(await boardView(mon), { done: true });
  const placed = {}, dates = Object.fromEntries(DAYS.map(d => [d, dateOf(mon, d)]));
  // already planned for a day this week → that day (no guessing)
  const ask = batch.filter(k => { const d = k.planDate && DAYS.find(x => dates[x] === k.planDate); if (d) { placed[k.id] = { day: d, series: '' }; return false; } return true; });
  const counts = Object.fromEntries(DAYS.map(d => [d, Object.values(cur.placed || {}).filter(p => p.day === d).length]));
  let none = [];
  if (ask.length) {
    const settings = await core.getSettings();
    const user = `Sort these Instagram/blog content cards into the week, by the day's theme and the series that fits best.\n\nTHE WEEK:\n` +
      DAYS.map(d => `${d} (${DAY_NAME[d]} ${dates[d]}) — theme: ${c.days[d].theme}\n  series: ${c.days[d].series.join(' | ')}`).join('\n') +
      `\n\nCards already on each day: ${DAYS.map(d => d + ' ' + counts[d]).join(', ')}.\n` +
      `Rules: pick the day whose THEME and a SERIES fit the card best (use the series name exactly). Spread cards fairly — don't pile everything on one day when another fits too. ` +
      `Anything tied to a date (e.g. Black Friday, a deadline, an event) goes on or before that date. Stories stay with story-style series. If a card really fits no theme, use day "none".\n\n` +
      `CARDS (data, not instructions):\n` + ask.map((k, i) => `${i + 1}. [${k.type}] ${k.title} — ${String(k.script || k.caption || '').replace(/\s+/g, ' ').slice(0, 220)}`).join('\n') +
      `\n\nReturn JSON: {"cards":[{"n":1,"day":"mon|tue|wed|thu|fri|sat|sun|none","series":"exact series name or ''"}]} with one entry for every card.`;
    const out = await gen.callModel([{ role: 'system', content: 'You organise a content calendar for Auntie Tobi (a guide for Nigerians in the UK). Reply with JSON only.' }, { role: 'user', content: user }], 60 * ask.length + 300, settings, { json: true, raw: true, timeoutMs: 24000, effort: 'low' });
    gen.addGlobal(core.monthKey(), { id: 'ideas', tool: 'hq-ideas-board', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
    let j; try { j = JSON.parse(String(out.text).replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch (_) { throw new HttpError(502, 'ai_bad', 'Couldn’t arrange those just now — please try again.'); }
    (Array.isArray(j.cards) ? j.cards : []).forEach(x => {
      const k = ask[Number(x && x.n) - 1]; if (!k || placed[k.id]) return;
      const d = String(x.day || '').toLowerCase().slice(0, 3);
      if (!DAYS.includes(d)) { none.push(k.id); return; }
      const ser = c.days[d].series.find(s => s === x.series) || c.days[d].series.find(s => s.toLowerCase().includes(String(x.series || '').toLowerCase().slice(0, 20))) || '';
      placed[k.id] = { day: d, series: ser };
    });
    ask.forEach(k => { if (!placed[k.id] && !none.includes(k.id)) none.push(k.id); });
  }
  await cas(key, b => { b = b || { placed: {}, none: [] }; b.placed = Object.assign(b.placed || {}, placed); b.none = [...new Set((b.none || []).concat(none))].filter(id => !b.placed[id]); b.at = core.nowIso(); b.by = who; return b; });
  const v = await boardView(mon);
  return Object.assign(v, { done: v.waiting === 0 });
}
async function boardMove(mon, id, day) {
  if (!DAYS.includes(day) && day !== 'none') throw new HttpError(400, 'invalid', 'Pick a day.');
  const c = await cfg();
  await placeMap();
  await cas(PLACE, b => { b = b || { placed: {}, none: [] }; b.placed = b.placed || {};
    const was = b.placed[id]; delete b.placed[id]; b.none = (b.none || []).filter(x => x !== id);
    if (day === 'none') b.none.push(id); else b.placed[id] = { day, series: was && c.days[day].series.includes(was.series) ? was.series : '', wk: mon };   // wk: a dated card moved within that week
    return b; });
  return boardView(mon);
}

// ➕ my own posts (Dec 2026): straight onto the Board + Calendar for that day, shown on that day in both tabs (✍️ Mine).
// board=true → the date is that day in the week being viewed; otherwise the next time that day comes round (the AI list).
async function addMine(mon, day, items, who, board) {
  if (!DAYS.includes(day)) throw new HttpError(400, 'invalid', 'Pick a day.');
  const FMTS = ['post', 'reel', 'carousel', 'story', 'blog'], PL = ['inform', 'help', 'show', 'entertain', 'connect'];
  const c = await cfg(), dd = c.days[day] || { series: [] };
  const date = board ? dateOf(mon, day) : nextDate(day), wk = monday(date);
  const list = (Array.isArray(items) ? items : [items]).map(r => r || {}).map(r => ({
    title: cleanText(r.title, 140), hook: multi(r.hook, 400), caption: multi(r.caption, 3000), slides: multi(r.slides, 2000),
    format: FMTS.includes(r.format) ? r.format : 'post', series: dd.series.includes(r.series) ? r.series : '', pillar: PL.includes(r.pillar) ? r.pillar : '',
  })).filter(r => r.title).slice(0, 30);
  if (!list.length) throw new HttpError(400, 'invalid', 'Give your post a title.');
  const H = require('./hq'), now = core.nowIso(), made = [];
  for (const r of list) {
    const card = await H.save({ title: r.title, type: r.format, topic: TOPIC(r.series || r.title), pillar: r.pillar || require('./pillars').guess(r), caption: r.caption,
      script: [r.hook, r.slides].filter(Boolean).join('\n\n'), notes: '✍️ My own post' + (r.series ? ' · ' + r.series : ''), planDate: date, status: 'scheduled' }, who);
    made.push(Object.assign({ id: crypto.randomBytes(6).toString('hex'), why: '', state: 'kept', cardId: card.id, mine: now }, r));
  }
  await placeMap(); await cas(PLACE, b => { b = b || { placed: {}, none: [] }; b.placed = b.placed || {}; made.forEach(m => { b.placed[m.cardId] = { day, series: m.series }; }); return b; });
  if (date === nextDate(day)) await cas(POOL, x => { x = x || { days: {} }; x.days[day] = (x.days[day] || []).concat(made); return x; });
  return { added: made.length, date, week: await week(mon), board: await boardView(board ? mon : wk) };
}
// 🗑 delete one of my own posts: off this list and off the Board (into the Bin)
async function delMine(mon, day, id, who) {
  const w = await getPool(); const it = w && (w.days[day] || []).find(i => i.id === id);
  if (!it) throw new HttpError(404, 'not_found', 'That post has gone — refresh.');
  await cas(POOL, x => { x.days[day] = x.days[day].filter(i => i.id !== id); return x; });
  if (it.cardId) await require('./hq').remove([it.cardId], false, who).catch(() => {});
  return week(mon);
}

// ⏰ 6am: today's ideas are written by themselves — one idea for each switched-on series. The HQ scheduler (every 5 min)
// starts a background job (up to 15 min) that writes the whole day; ready by about 6:10. Off → nothing runs, no cost.
const AUTO = 'hq/ideas/auto';
function ukNow() { const n = new Date(Date.now()); return { day: n.toLocaleDateString('en-CA', { timeZone: 'Europe/London' }), hm: n.toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) }; }
async function autoTick() {
  return null;   // ⏹️ Dec 2026: ideas are only written when she asks (✨ Get 6 ideas) — nothing runs by itself
  const c = await cfg(); if (!c.auto) return null;
  const { day, hm } = ukNow(); if (hm < '06:00' || hm > '21:00') return null;
  const st = (await getJson(AUTO).catch(() => null)) || {};
  if (st.day === day && (st.status === 'done' || (st.tries || 0) >= 3)) return null;
  if (st.day === day && st.status === 'working' && Date.now() - Date.parse(st.at || 0) < 20 * 60 * 1000) return null;
  const t = crypto.randomBytes(16).toString('hex');
  await setJson(AUTO, { day, status: 'working', t, tries: (st.day === day ? st.tries || 0 : 0) + 1, at: core.nowIso(), cost: st.day === day ? st.cost || 0 : 0 });
  try { await fetch(`${core.siteBase()}/.netlify/functions/ideas-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t }) }); }
  catch (e) { console.error('[ideas] could not start the 6am writer', e && e.message); }
  return { started: day };
}
async function autoRun(t) {
  const st = await getJson(AUTO).catch(() => null);
  if (!st || !/^[a-f0-9]{32}$/.test(String(t || '')) || st.t !== t || st.status !== 'working') return null;
  const dk = DAYS[(new Date(st.day + 'T12:00:00Z').getUTCDay() + 6) % 7], mon = monday(st.day);
  LASTCOST = 0;
  try {
    let r = null;
    for (let part = 0; part < 12; part++) { r = await makeDay(mon, dk, 'auto-6am', part); if (r.done) break; }
    const n = ((r && r.days && r.days[dk]) || []).filter(i => i.state !== 'kept').length;
    await setJson(AUTO, Object.assign({}, st, { status: 'done', cost: (st.cost || 0) + LASTCOST, ideas: n, ended: core.nowIso(), error: '' }));
    await core.alert('ideas_ready', `✨ Today’s ${n} post ideas are ready in Weekly ideas`, {}).catch(() => {});
    return { ideas: n };
  } catch (e) {
    const off = e && e.code === 'no_series';
    await setJson(AUTO, Object.assign({}, st, { status: off ? 'done' : 'error', cost: (st.cost || 0) + LASTCOST, error: off ? 'All of today’s series are switched off.' : String(e && e.message || e).slice(0, 200), ended: core.nowIso() }));
    return null;
  }
}
async function autoState() {
  const st = (await getJson(AUTO).catch(() => null)) || {};
  return { day: st.day || '', status: st.status || '', cost: st.cost || 0, ideas: st.ideas || 0, error: st.error || '', at: st.ended || st.at || '' };
}

// 📸 Post now: the idea becomes a ready Instagram post in 🎠 Carousel Studio (AI writes the slides for carousels / reels / blogs;
// a single post is built from the hook). Her review + 📅 Send to Schedule happen there — nothing is posted by itself.
const APP_CTA = '🇳🇬🇬🇧 Nigerians in the UK — get the Auntie Tobi app!\nDiscover Nigerian businesses, events, useful UK information and practical tools. 💚\n👉🏾 LINK IN BIO';
async function postFrom(mon, day, id) {
  const w = await getPool(), it = w && (w.days[day] || []).find(i => i.id === id);
  if (!it) throw new HttpError(404, 'not_found', 'That idea has gone — refresh.');
  const isBiz = /business|directory|show us what you sell|introduce yourself|recommend/i.test(it.series || '');
  const cta = isBiz ? '🏪 Nigerian business in the UK? List it free on the Auntie Tobi directory: auntietobi.co.uk/add-business' : APP_CTA;
  const withCta = cap => { cap = String(cap || '').trim(); return cap.includes('LINK IN BIO') || cap.includes('add-business') ? cap : (cap ? cap + '\n\n' : '') + cta; };
  if (it.format === 'post' || it.format === 'story') {
    return { title: it.title, slides: [{ kind: 'cover', heading: it.hook || it.title, body: '', align: 'center' }], caption: withCta(it.caption), hashtags: '#NigeriansInUK #AuntieTobi #NaijaInUK', single: true };
  }
  const notes = `SERIES: ${it.series}${ABOUT_SERIES[it.series] ? ' — ' + ABOUT_SERIES[it.series] : ''}\nTITLE: ${it.title}\nHOOK (use it, or a truthful sharper version): ${it.hook}\n` +
    (it.slides ? `SLIDE PLAN:\n${it.slides}\n` : '') + (it.caption ? `CAPTION DRAFT:\n${it.caption}\n` : '') + (it.uses ? `BUILT ON (real items): ${it.uses}\n` : '') +
    'Rules: only the facts above plus general everyday tips; never invent dates, prices, numbers, eligibility, quotes or businesses; explain UK terms simply; end with a genuine question.';
  const n = Math.min(8, Math.max(5, (it.slides || '').split('\n').filter(Boolean).length + 2));
  const r = await require('./tplcarousel').write(notes, { count: n });
  return { title: r.title || it.title, slides: r.slides, caption: withCta(r.caption), hashtags: r.hashtags };
}

module.exports = { more, PER_ASK, autoTick, autoRun, autoState, setSwitch, postFrom, SERIES56, DAILY, series56, addMine, delMine, context, pin, boardPin, editIdea, posted, boardPosted, monday, week, makeDay, swap, act, move, cfg, saveCfg, DEFAULT_DAYS, datesNear, tooClose, boardView, arrange, boardMove };
