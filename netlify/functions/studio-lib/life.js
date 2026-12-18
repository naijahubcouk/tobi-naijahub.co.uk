'use strict';
/*
 * 🔒 HQ → My 2027 plan — Seun's PERSONAL plan, private to her own admin login (never the team, whatever sections
 * they have). Every item has a status (todo / doing / done), an optional target month and a note; everything is
 * editable. A monthly check-in shows what's due, and a reflection is saved for each month.
 *
 *   hq/life/2027/<email>  { year, theme, declaration, priorities[], areas[], roadmap[], months[], reflections{}, at }
 *   area = { id, name, emoji, kind: 'track' | 'score' | 'list', items: [{ id, text, status, month, note, at }] }
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson, cas, cleanText } = core;

const YEAR = 2027;
const id = p => p + crypto.randomBytes(4).toString('hex');
const multi = (s, n) => String(s || '').replace(/\r/g, '').trim().slice(0, n);
const KEY = email => `hq/life/${YEAR}/${core.enc(String(email || '').toLowerCase())}`;
const STATUS = ['todo', 'doing', 'done'];

function area(name, emoji, kind, items) { return { id: id('a'), name, emoji, kind, items: items.map(x => (Array.isArray(x) ? { id: id('t'), text: x[0], month: x[1] || 0, status: 'todo', note: '' } : { id: id('t'), text: x, month: 0, status: 'todo', note: '' })) }; }

// the plan as written in Dec 2026 (only for the owner — the first admin; anyone else starts blank)
function seed() {
  return {
    year: YEAR, theme: 'Focus. Build. Grow. Secure.',
    declaration: '2027 is my year of intentional growth. I will focus on what matters. I will build with wisdom, discipline and consistency. I will protect my peace, nurture my family, strengthen my finances and grow my business with purpose. I do not need to do everything. I need to do the right things exceptionally well. By God’s grace, I will flourish. 🙏🏾',
    priorities: [['Auntie Tobi (main focus)', 'Build a profitable, recognisable UK community platform'], ['Finances', 'Increase income, savings and financial security'], ['Immigration', 'Protect the family’s settlement pathway'],
      ['Job — keep it steady', 'Steady income and visa while the business grows'], ['Family', 'Be intentional about marriage and parenting'], ['Health', 'Protect my physical and emotional wellbeing'], ['Spiritual growth', 'Strengthen my relationship with God']].map(([name, goal]) => ({ id: id('p'), name, goal })),
    areas: [
      area('Auntie Tobi', '💚', 'track', [['Daily content routine running', 1], ['Grow WhatsApp subscribers', 3], ['Better business listing and onboarding', 2], ['Strengthen Business Club membership', 3], ['Sponsorship proposals ready', 5], ['Start an email audience', 6], ['Test steady paid marketing (tracked)', 6], ['Virtual assistant for listings and admin', 3], ['Content researcher or social media assistant', 6], ['Business development / support help', 9], ['July anniversary celebration', 7], ['Christmas business discovery campaign', 11], ['Review annual revenue and profit', 12], ['Protected weekly business hours (around the rota)', 1], ['Review Auntie Tobi numbers every month (🎯 2027 goals)', 1]]),
      area('Day job (steady)', '💼', 'track', [['Keep residential childcare qualification and CPD current']]),
      area('Immigration', '🛂', 'track', [['One record of our UK immigration history', 1], ['Copies of visas, CoS and letters in one place', 1], ['Contracts, payslips and P60s kept together', 1], ['Record of travel and absences', 1], ['Children’s and Kunle’s documents organised', 2], ['Life in the UK test prep, if it applies'], ['Watch official settlement requirements'], ['Regulated advice before any big job or business change'], ['Confirm Auntie Tobi work fits my visa conditions', 2]]),
      area('Money', '💷', 'track', [['Monthly household budget review with Kunle', 1], ['Set up five money pots (household, emergency, home, business, enjoyment)', 1], ['Build a family emergency fund', 6], ['Set a savings target for December 2027', 1], ['Review workplace pensions', 3], ['Cancel unused subscriptions', 1], ['Budget for supporting extended family', 2], ['Plan for immigration costs', 3], ['Decide how much salary goes into Auntie Tobi', 1]]),
      area('STKJet company admin', '🏢', 'track', [['Bookkeeping up to date in HQ'], ['All income and expenses with receipts'], ['Companies House and HMRC deadlines watched'], ['Budget for accounting and tax', 4], ['Advertising spend and client agreements written down', 5], ['Privacy, membership terms and refunds reviewed', 5], ['Business and personal money kept separate']]),
      area('Marriage', '💑', 'track', [['One date or special activity each month'], ['Regular money and family-goal talks'], ['Family holiday within budget', 8], ['Celebrate each other’s wins'], ['Time together with no phones or business talk'], ['Pray together'], ['Agree our shared five-year vision', 2], ['15th anniversary celebration', 12]]),
      area('Divine and David', '👧🏾👦🏾', 'track', [['One family activity each month'], ['One-to-one time with each child'], ['Talks about school, friends and dreams'], ['Age-appropriate money lessons', 4], ['Encourage their own interests and talents'], ['Keep them close to Nigerian culture'], ['Family vision board for 2027', 1], ['Family days with no Auntie Tobi or work'], ['Plan for the new school year', 8]]),
      area('Health', '🌿', 'track', [['Sleep and recovery after night shifts'], ['Regular rest and days off'], ['Movement I enjoy'], ['Eat regularly and properly'], ['Routine health appointments kept'], ['Fewer late-night Auntie Tobi sessions']]),
      area('Learning (business skills)', '🎓', 'track', [['Q1: sales and negotiation — used on Club and sponsors', 3], ['Q2: digital analytics — used on Auntie Tobi numbers', 6], ['Q3: business finance — revenue, costs and cash flow', 9], ['Q4: marketing — the 2028 growth plan', 12]]),
      area('Faith', '🙏🏾', 'track', [['Start the day with prayer'], ['Gratitude journal'], ['Read the Bible regularly'], ['Pray over marriage, children and business'], ['Time for fellowship'], ['Reflect without comparing myself to others']]),
      area('Scorecard · Business', '🏆', 'score', ['A profitable Auntie Tobi ecosystem', 'An engaged, growing community', 'Recurring revenue in place', 'Repetitive tasks delegated']),
      area('Scorecard · Financial security', '🏆', 'score', ['Emergency savings built', 'Household budget kept monthly', 'Business and personal money separate', 'Company compliance organised']),
      area('Scorecard · Immigration and stability', '🏆', 'score', ['Immigration records organised', 'Visa rules checked before big changes', 'Auntie Tobi income checked against my visa conditions', 'Job kept steady while the business grows']),
      area('Scorecard · Marriage and family', '🏆', 'score', ['Monthly couple time', 'Meaningful family experiences', 'One-to-one time with each child', 'Shared family goals agreed']),
      area('Scorecard · Wellbeing', '🏆', 'score', ['Sleep and recovery protected', 'A steady prayer routine', 'Purposeful learning finished', 'Regular personal time']),
      area('Stop doing in 2027', '🛑', 'list', ['Starting unrelated businesses before Auntie Tobi is established', 'New Instagram accounts without a clear purpose', 'Acting on every new idea straight away (park it in Ideas for later)', 'Giving away labour-heavy services for free', 'Changing the business model again and again', 'Measuring success only by followers', 'Spending on adverts without tracking results', 'Losing sleep to keep up with content', 'Feeling I must do every task myself', 'Comparing my journey with others']),
    ],
    roadmap: [['Q1', 'Build the foundation', 'Daily routines · grow WhatsApp · business onboarding · Business Club · organise personal, money and immigration papers'],
      ['Q2', 'Grow and monetise', 'Bigger directory · sponsorship proposals · email audience · test paid marketing · company admin'],
      ['Q3', 'Systemise and expand', 'July anniversary · automation and support · delegate repetitive work · partnerships · review family finances · plan the school year'],
      ['Q4', 'Consolidate and review', 'Club renewals · Christmas campaigns · annual revenue review · immigration review · 15th anniversary · 2028 plan']].map(([q, theme, focus]) => ({ q, theme, focus })),
    months: [['Organisation', 'Systems and planning'], ['Relationships', 'Community engagement'], ['Financial discipline', 'Membership growth'], ['Business growth', 'Business partnerships'], ['Personal wellbeing', 'Platform improvement'], ['Midyear reflection', 'Revenue assessment'],
      ['Celebration', 'Auntie Tobi anniversary'], ['Family memories', 'Summer discovery campaigns'], ['Learning', 'Automation'], ['Financial growth', 'Sponsorships'], ['Preparation', 'Christmas marketing'], ['Gratitude', 'Annual review and renewals']].map(([personal, business]) => ({ personal, business })),
    reflections: {},
  };
}
function blank() {
  return { year: YEAR, theme: '', declaration: '', priorities: [], areas: [area('My goals', '🎯', 'track', [])], roadmap: ['Q1', 'Q2', 'Q3', 'Q4'].map(q => ({ q, theme: '', focus: '' })), months: Array.from({ length: 12 }, () => ({ personal: '', business: '' })), reflections: {} };
}

function guard(who) { if (!who || !who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.'); }
// 🌐 the website growth to-do list (Dec 2026) — added ONCE to the owner's plan as its own area; if she deletes it, it stays deleted
const ADDED = email => `hq/life/${YEAR}-added/${core.enc(String(email || '').toLowerCase())}`;
const C = 'Claude can build this';
const WEB_GROWTH = [
  // 1. Week 1 foundations
  ['Verify auntietobi.co.uk in Google Search Console (Domain property, DNS record in Netlify)', 1, 'Week 1 foundations'],
  ['Submit sitemap-index.xml in Search Console', 1, 'Week 1 foundations'],
  ['Verify the site in Bing Webmaster Tools and submit the sitemap (Bing also powers ChatGPT search and Copilot)', 1, 'Week 1 foundations'],
  ['Switch on IndexNow so new articles reach Bing within minutes', 1, 'Week 1 foundations · ' + C],
  ['Set up website visitor stats alongside the app analytics', 1, 'Week 1 foundations · ' + C],
  ['One address for every page: www.auntietobi.co.uk, with auntietobi.co.uk redirecting to it', 1, 'Week 1 foundations · ' + C],
  ['Same name, description, logo and links everywhere (Instagram, Facebook, LinkedIn, TikTok, WhatsApp channel)', 1, 'Week 1 foundations'],
  // 2. Directory pages
  ['Own intro, FAQ and Google title on every category page and category-in-town page', 2, 'Directory pages · ' + C],
  ['Keep empty directory pages out of Google', 2, 'Directory pages · ' + C],
  ['Link category, town and business pages to each other ("More caterers in Leeds")', 2, 'Directory pages · ' + C],
  ['Add opening hours, price range and service area to the listing form and business pages', 3, 'Directory pages'],
  ['Ask every business to add a full address or postcode (exact map pin)', 2, 'Directory pages'],
  ['Add 10 new businesses a week — every category in the 10 biggest Nigerian towns', 0, 'Directory pages · weekly, all year'],
  // 3. Content hubs
  ['Passport and documents hub (passport renewal, NIN, High Commission, birth certificates)', 2, 'SEO Blog hubs'],
  ['Immigration hub (ILR, Life in the UK test, citizenship, spouse and parent visas)', 3, 'SEO Blog hubs'],
  ['Money hub (sending money to Nigeria, bank accounts, credit score, council tax, benefits)', 4, 'SEO Blog hubs'],
  ['"Moving to [town] as a Nigerian" guides for the 20 biggest towns', 6, 'SEO Blog hubs'],
  ['Food and culture hub (Nigerian food shops, restaurants and caterers by city, owambe planning)', 5, 'SEO Blog hubs'],
  ['Turn each Discovery post into its category or city article (📝 button)', 0, 'SEO Blog hubs · every time a Discovery post goes out'],
  ['A hub page for each topic that links every article in it', 3, 'SEO Blog hubs · ' + C],
  ['Re-check older articles every 6 months (🔁 Re-check)', 7, 'SEO Blog hubs · again in January 2028'],
  // 4. AI recommendations
  ['Keep robots.txt open to ChatGPT, Perplexity, Bing and Google crawlers; point it at sitemap-index.xml', 1, 'AI recommendations · ' + C],
  ['Make sure Netlify or any firewall is not blocking AI crawlers', 1, 'AI recommendations'],
  ['Start every article and business page with a 1–2 sentence direct answer', 2, 'AI recommendations · ' + C],
  ['Write titles as the question people ask ("How do I renew my Nigerian passport in the UK?")', 0, 'AI recommendations · every article'],
  ['Add "checked by" and "last checked" lines to every guide', 2, 'AI recommendations · ' + C],
  ['Answer questions on Reddit, Quora and Nairaland, linking to the guide when it truly helps', 0, 'AI recommendations · weekly'],
  ['Monthly AI test: ask ChatGPT, Gemini, Perplexity and Copilot 20 reader questions and note if Auntie Tobi is named', 0, 'AI recommendations · first Monday of each month'],
  ['Track visits from chatgpt.com, perplexity.ai and gemini.google.com', 2, 'AI recommendations'],
  // 5. Links and mentions
  ['"As featured on Auntie Tobi" badge and share kit for businesses', 2, 'Links and mentions · ' + C],
  ['Ask all Business Club members to put their Auntie Tobi link in their Instagram bio and website', 1, 'Links and mentions'],
  ['Get listed in council/CVS directories, Nigerian associations and churches', 3, 'Links and mentions'],
  ['Contact university Nigerian and African societies with a free student guide', 9, 'Links and mentions · ready for the new university year'],
  ['Pitch one data story a quarter ("We checked 270 Nigerian businesses in the UK") to The Voice, BellaNaija and diaspora news', 3, 'Links and mentions · March, June, September, December'],
  ['Offer guest articles to Nigerian UK blogs and podcasts, with a link back', 4, 'Links and mentions'],
  ['Aim for 5 new links or mentions a month', 0, 'Links and mentions · monthly'],
  // 6. Your own audience
  ['Put the blog article link in every Discovery post caption and Story', 1, 'Own audience · every post'],
  ['Share one website article a day in the WhatsApp channel', 1, 'Own audience · daily'],
  ['Link the Sunday Update email to website articles', 1, 'Own audience'],
  ['Change the Instagram bio link to a page with the newest guides and the directory', 1, 'Own audience'],
  ['Pin "Search Nigerian businesses near you" with the website link on Instagram and WhatsApp', 1, 'Own audience'],
  ['"Share this guide" WhatsApp buttons on every article', 2, 'Own audience · ' + C],
  // 7. Monthly check
  ['Monthly numbers: Google visits, pages in Google, articles, links, AI mentions, AI visits', 0, 'Monthly check · targets: 1,000 Google visits a month by March, 3,000 by June, 10,000 by December'],
  ['Write a new article for each top search in Search Console where Auntie Tobi shows but few people click', 0, 'Monthly check'],
];
function webGrowthArea() {
  const a = area('Website growth', '🌐', 'track', []);
  a.items = WEB_GROWTH.map(([text, month, note]) => ({ id: id('t'), text, month, status: 'todo', note }));
  return a;
}
async function load(who) {
  guard(who);
  let p = await getJson(KEY(who.email)).catch(() => null);
  if (!p) { const owner = core.adminEmails()[0]; p = String(who.email).toLowerCase() === owner || !owner ? seed() : blank(); p.at = core.nowIso(); await setJson(KEY(who.email), p); }
  const owner = core.adminEmails()[0];
  if ((String(who.email).toLowerCase() === owner || !owner) && !(await getJson(ADDED(who.email)).catch(() => null))) {
    if (!(p.areas || []).some(a => a.name === 'Website growth')) { p.areas = (p.areas || []).concat(webGrowthArea()); p.at = core.nowIso(); await setJson(KEY(who.email), p); }
    await setJson(ADDED(who.email), { web2027: core.nowIso() });
  }
  return p;
}

// tidy whatever the page sends back (edit mode saves the whole plan)
function clean(raw, prev) {
  raw = raw || {};
  const items = l => (Array.isArray(l) ? l : []).slice(0, 80).map(t => ({ id: /^t[0-9a-f]{8}$/.test(t && t.id) ? t.id : id('t'), text: cleanText(t && t.text, 240), status: STATUS.includes(t && t.status) ? t.status : 'todo',
    month: Math.max(0, Math.min(12, Math.round(Number(t && t.month) || 0))), note: multi(t && t.note, 600), at: (t && t.at) || '' })).filter(t => t.text);
  return {
    year: YEAR, theme: cleanText(raw.theme, 120), declaration: multi(raw.declaration, 1500),
    priorities: (Array.isArray(raw.priorities) ? raw.priorities : []).slice(0, 20).map(p => ({ id: /^p[0-9a-f]{8}$/.test(p && p.id) ? p.id : id('p'), name: cleanText(p && p.name, 60), goal: cleanText(p && p.goal, 200) })).filter(p => p.name),
    areas: (Array.isArray(raw.areas) ? raw.areas : []).slice(0, 40).map(a => ({ id: /^a[0-9a-f]{8}$/.test(a && a.id) ? a.id : id('a'), name: cleanText(a && a.name, 60) || 'Untitled', emoji: cleanText(a && a.emoji, 12),
      kind: ['track', 'score', 'list'].includes(a && a.kind) ? a.kind : 'track', items: items(a && a.items) })),
    roadmap: (Array.isArray(raw.roadmap) ? raw.roadmap : []).slice(0, 4).map((r, i) => ({ q: 'Q' + (i + 1), theme: cleanText(r && r.theme, 80), focus: multi(r && r.focus, 600) })),
    months: Array.from({ length: 12 }, (_, i) => { const m = (Array.isArray(raw.months) && raw.months[i]) || {}; return { personal: cleanText(m.personal, 60), business: cleanText(m.business, 80) }; }),
    reflections: (prev && prev.reflections) || {},   // reflections are only changed through reflect()
  };
}
async function save(who, raw) {
  guard(who);
  const prev = await load(who);
  const next = Object.assign(clean(raw, prev), { at: core.nowIso() });
  await setJson(KEY(who.email), next);
  return next;
}
async function setItem(who, aid, tid, f) {
  guard(who); await load(who);
  let found = false;
  await cas(KEY(who.email), p => {
    (p.areas || []).forEach(a => { if (a.id !== aid) return; a.items.forEach(t => { if (t.id !== tid) return; found = true;
      if (f && STATUS.includes(f.status)) { t.status = f.status; t.at = core.nowIso(); }
      if (f && f.month !== undefined) t.month = Math.max(0, Math.min(12, Math.round(Number(f.month) || 0)));
      if (f && f.note !== undefined) t.note = multi(f.note, 600);
    }); });
    return p;
  });
  if (!found) throw new HttpError(404, 'not_found', 'That item has gone — refresh.');
  return load(who);
}
async function reflect(who, month, f) {
  guard(who);
  if (!/^\d{4}-\d{2}$/.test(String(month))) throw new HttpError(400, 'invalid', 'Pick a month.');
  await load(who);
  await cas(KEY(who.email), p => { p.reflections = p.reflections || {}; p.reflections[month] = { good: multi(f && f.good, 1500), change: multi(f && f.change, 1500), grateful: multi(f && f.grateful, 1500), at: core.nowIso() }; return p; });
  return load(who);
}
// 🗓️ for the HQ Today page: this month's theme, what's due, what's overdue (2027 only — before then, January's preview)
async function today(who) {
  guard(who);
  const p = await load(who), t = core.dayKey(), y = +t.slice(0, 4), m = y < YEAR ? 1 : y > YEAR ? 12 : +t.slice(5, 7);
  const track = (p.areas || []).filter(a => a.kind !== 'list'), all = [];
  track.forEach(a => a.items.forEach(i => all.push(Object.assign({ area: a.name, emoji: a.emoji, aid: a.id }, i))));
  const open = all.filter(i => i.status !== 'done'), done = all.filter(i => i.status === 'done').length;
  const score = (p.areas || []).filter(a => a.kind === 'score').reduce((o, a) => { a.items.forEach(i => { o.n++; if (i.status === 'done') o.d++; }); return o; }, { n: 0, d: 0 });
  const mk = `${Math.max(y, YEAR)}-${String(m).padStart(2, '0')}`;
  return { year: YEAR, started: y >= YEAR, month: m, monthName: new Date(Date.UTC(YEAR, m - 1, 15)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }), focus: p.months[m - 1] || {},
    due: open.filter(i => i.month === m).slice(0, 8), overdue: y >= YEAR ? open.filter(i => i.month && i.month < m).slice(0, 8) : [], done, total: all.length, score,
    reflected: !!(p.reflections && p.reflections[mk]), reflectMonth: mk };
}

module.exports = { load, save, setItem, reflect, today, YEAR };
