'use strict';
/*
 * 📍 "Moving to <town> as a Nigerian" — an SEO Blog series, one guide per UK city/town with a real Nigerian community.
 * 12 sections (Dec 2026, Seun's Leeds format): Auntie Tobi first, then good place?, where to live, rent (ONS), community, food, jobs, transport, children, things to do, living costs, checklist. Every group, church, shop and charity is found on the web and then CHECKED:
 * its web page has to open and mention it, or it is left out (and listed in HQ under “Couldn’t check”). Directory
 * businesses in that town come first. Never invents a group — if there isn’t one, the guide says so and points to the nearest city.
 *   PLACES · topicsFor(existing) · write(topic) → { draft, imgId } · hub data for /articles/moving-to
 */
const core = require('./core');
const { HttpError } = core;

// priority order = roughly the size of the Nigerian community + how often people search it
const P = (slug, name, region, near) => ({ slug, name, region, near });
const PLACES = [
  P('manchester', 'Manchester', 'North West', ['salford', 'stockport', 'bolton', 'oldham']),
  P('birmingham', 'Birmingham', 'West Midlands', ['coventry', 'wolverhampton', 'walsall']),
  P('leeds', 'Leeds', 'Yorkshire and the Humber', ['bradford', 'wakefield', 'huddersfield']),
  P('milton-keynes', 'Milton Keynes', 'South East', ['luton', 'bedford', 'northampton', 'aylesbury']),
  P('luton', 'Luton', 'East of England', ['milton-keynes', 'bedford']),
  P('leicester', 'Leicester', 'East Midlands', ['nottingham', 'coventry', 'derby']),
  P('reading', 'Reading', 'South East', ['slough', 'basingstoke', 'oxford']),
  P('coventry', 'Coventry', 'West Midlands', ['birmingham', 'leicester', 'northampton']),
  P('nottingham', 'Nottingham', 'East Midlands', ['derby', 'leicester']),
  P('glasgow', 'Glasgow', 'Scotland', ['edinburgh', 'dundee']),
  P('cardiff', 'Cardiff', 'Wales', ['newport', 'swansea', 'bristol']),
  P('liverpool', 'Liverpool', 'North West', ['southport', 'warrington', 'wigan']),
  P('sheffield', 'Sheffield', 'Yorkshire and the Humber', ['leeds', 'derby', 'nottingham']),
  P('bristol', 'Bristol', 'South West', ['cardiff', 'newport', 'swindon']),
  P('northampton', 'Northampton', 'East Midlands', ['milton-keynes', 'coventry', 'bedford']),
  P('peterborough', 'Peterborough', 'East of England', ['cambridge', 'northampton']),
  P('aberdeen', 'Aberdeen', 'Scotland', ['dundee', 'edinburgh']),
  P('newcastle', 'Newcastle upon Tyne', 'North East', ['sunderland', 'middlesbrough']),
  P('bradford', 'Bradford', 'Yorkshire and the Humber', ['leeds', 'huddersfield']),
  P('wolverhampton', 'Wolverhampton', 'West Midlands', ['birmingham', 'walsall', 'telford']),
  P('salford', 'Salford', 'North West', ['manchester', 'bolton', 'wigan']),
  P('slough', 'Slough', 'South East', ['reading', 'aylesbury']),
  P('southampton', 'Southampton', 'South East', ['portsmouth', 'basingstoke', 'bournemouth']),
  P('chelmsford', 'Chelmsford', 'East of England', ['basildon', 'colchester', 'southend-on-sea']),
  P('basildon', 'Basildon', 'East of England', ['southend-on-sea', 'chelmsford', 'dartford']),
  P('dartford', 'Dartford', 'South East', ['basildon', 'maidstone']),
  P('belfast', 'Belfast', 'Northern Ireland', []),
  P('edinburgh', 'Edinburgh', 'Scotland', ['glasgow', 'dundee']),
  P('bolton', 'Bolton', 'North West', ['manchester', 'wigan', 'salford']),
  P('hull', 'Hull', 'Yorkshire and the Humber', ['leeds', 'sheffield']),
  P('derby', 'Derby', 'East Midlands', ['nottingham', 'leicester']),
  P('stoke-on-trent', 'Stoke-on-Trent', 'West Midlands', ['wolverhampton', 'derby', 'manchester']),
  P('swindon', 'Swindon', 'South West', ['bristol', 'reading', 'oxford']),
  P('oxford', 'Oxford', 'South East', ['reading', 'aylesbury', 'swindon']),
  P('cambridge', 'Cambridge', 'East of England', ['peterborough', 'bedford', 'ipswich']),
  P('bedford', 'Bedford', 'East of England', ['luton', 'milton-keynes', 'northampton']),
  P('portsmouth', 'Portsmouth', 'South East', ['southampton', 'brighton']),
  P('brighton', 'Brighton', 'South East', ['crawley', 'portsmouth']),
  P('crawley', 'Crawley', 'South East', ['brighton', 'dartford']),
  P('basingstoke', 'Basingstoke', 'South East', ['reading', 'southampton']),
  P('colchester', 'Colchester', 'East of England', ['chelmsford', 'ipswich']),
  P('southend-on-sea', 'Southend-on-Sea', 'East of England', ['basildon', 'chelmsford']),
  P('maidstone', 'Maidstone', 'South East', ['dartford', 'crawley']),
  P('ipswich', 'Ipswich', 'East of England', ['colchester', 'norwich', 'cambridge']),
  P('norwich', 'Norwich', 'East of England', ['ipswich', 'cambridge']),
  P('aylesbury', 'Aylesbury', 'South East', ['milton-keynes', 'oxford', 'luton']),
  P('walsall', 'Walsall', 'West Midlands', ['birmingham', 'wolverhampton']),
  P('telford', 'Telford', 'West Midlands', ['wolverhampton', 'stoke-on-trent']),
  P('huddersfield', 'Huddersfield', 'Yorkshire and the Humber', ['leeds', 'bradford', 'wakefield']),
  P('wakefield', 'Wakefield', 'Yorkshire and the Humber', ['leeds', 'huddersfield']),
  P('sunderland', 'Sunderland', 'North East', ['newcastle', 'middlesbrough']),
  P('middlesbrough', 'Middlesbrough', 'North East', ['sunderland', 'newcastle']),
  P('stockport', 'Stockport', 'North West', ['manchester', 'oldham']),
  P('oldham', 'Oldham', 'North West', ['manchester', 'stockport', 'bolton']),
  P('wigan', 'Wigan', 'North West', ['bolton', 'warrington', 'preston', 'southport']),
  P('warrington', 'Warrington', 'North West', ['liverpool', 'wigan', 'manchester']),
  P('preston', 'Preston', 'North West', ['blackburn', 'wigan', 'southport']),
  P('blackburn', 'Blackburn', 'North West', ['preston', 'bolton']),
  P('plymouth', 'Plymouth', 'South West', ['exeter']),
  P('exeter', 'Exeter', 'South West', ['plymouth', 'bristol']),
  P('bournemouth', 'Bournemouth', 'South West', ['southampton', 'portsmouth']),
  P('swansea', 'Swansea', 'Wales', ['cardiff', 'newport']),
  P('newport', 'Newport', 'Wales', ['cardiff', 'bristol']),
  P('dundee', 'Dundee', 'Scotland', ['aberdeen', 'edinburgh']),
];
// the guide written by hand before the series started
const EXTRA = [P('southport', 'Southport', 'North West', ['liverpool', 'preston', 'wigan'])];
const REGIONS = ['London', 'South East', 'East of England', 'South West', 'West Midlands', 'East Midlands', 'North West', 'North East', 'Yorkshire and the Humber', 'Wales', 'Scotland', 'Northern Ireland'];
const byslug = s => PLACES.concat(EXTRA).find(p => p.slug === s) || null;
const phraseFor = p => `moving to ${p.name.toLowerCase()} as a nigerian`;
const titleFor = p => `Moving to ${p.name} as a Nigerian: community, where to live, rent and food`;
const titleRe = /^Moving to (.+?) as a Nigerian\b/i;

// 🔎 is this guide already written / queued?  (by place, or by the title for older guides like Southport)
function placeOfPost(a) {
  if (a && a.seo && a.seo.series === 'moving' && a.seo.place) return a.seo.place;
  const m = titleRe.exec(String((a && a.title) || '')); if (!m) return '';
  const n = m[1].toLowerCase(); const p = PLACES.concat(EXTRA).find(x => x.name.toLowerCase() === n || x.slug === n.replace(/\s+/g, '-')); return p ? p.slug : '';
}

// ── 🌐 research, then check every place we name ──
const STOP = new Set(['the', 'and', 'church', 'chapel', 'centre', 'center', 'community', 'association', 'nigerian', 'nigeria', 'african', 'africa', 'caribbean', 'group', 'shop', 'store', 'food', 'foods', 'store', 'ltd', 'limited', 'parish', 'ministries', 'international', 'uk', 'of', 'in', 'for']);
function tokens(name) { return String(name || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w)); }
const SOCIAL = /(^|\.)(facebook|instagram|x|twitter|tiktok|linktr)\.(com|ee)$/i;
async function pageMentions(url, name, town) {
  let u; try { u = new URL(url); } catch (e) { return { ok: false, why: 'not a web link' }; }
  if (!/^https?:$/.test(u.protocol)) return { ok: false, why: 'not a web link' };
  if (SOCIAL.test(u.hostname.replace(/^www\./, ''))) return { ok: false, why: 'social media page — couldn’t check automatically', social: true };
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 7000);
  try {
    const r = await fetch(u.toString(), { redirect: 'follow', signal: ac.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AuntieTobiFactCheck/1.0; +https://auntietobi.co.uk)', Accept: 'text/html,*/*' } });
    if (r.status >= 400) return { ok: false, why: 'the page didn’t open (' + r.status + ')' };
    const html = (await r.text()).slice(0, 400000).toLowerCase(), words = tokens(name);
    const hit = !words.length || words.filter(w => html.includes(w)).length >= Math.ceil(words.length / 2);
    return hit ? { ok: true } : { ok: false, why: 'the page doesn’t mention it' };
  } catch (e) { return { ok: false, why: 'the page didn’t open' }; }
  finally { clearTimeout(t); }
}
async function research(p) {
  const settings = await core.getSettings(), gen = require('./generate');
  const ask = `Research ${p.name} (${p.region}, UK) for a Nigerian person moving there. Use the web. Only include things you found on a real web page, with that page's URL. If you can't find something, leave the list empty — never guess.
JSON:
{"community":[{"name":"","type":"church|association|group","what":"one line","url":"","where":"area or address"}],
 "good":["4-6 short reasons the town suits Nigerians: community, African shops, jobs, universities, transport, parks — no prices or figures"],
 "areas":[{"name":"","why":"one line: who it suits — families, students, professionals; transport, parks, shops"}],
 "jobs":["5-8 main types of work in the town, e.g. healthcare, finance, logistics"],
 "transportSites":[{"name":"","url":"","what":"one line (bus/rail operator, travel pass)"}],
 "todo":[{"name":"","what":"one line","url":""}],
 "food":[{"name":"","address":"","url":""}],
 "help":[{"name":"","what":"one line (migrant/refugee/new arrivals support, Citizens Advice)","url":""}],
 "transport":"one line: main train/bus links and time to the nearest big city",
 "council":{"name":"","url":"","councilTaxUrl":"","gpUrl":""},
 "nearestBigCity":""}
Do NOT collect any prices, rents, costs, fees or salaries. For "todo" give 3-4 real places (parks, museums, markets). Look for: Nigerian/African community associations, RCCG / MFM / Winners / Deeper Life / Christ Apostolic / Nigerian Muslim groups, African & Caribbean food shops, the local council site.`;
  const out = await gen.callModel([{ role: 'system', content: 'You are a careful UK local researcher. Reply with JSON only. Every item must come from a page you actually found; include its URL.' }, { role: 'user', content: ask }],
    5000, settings, { json: true, raw: true, temperature: 0.1, plugins: [{ id: 'web', engine: 'exa', max_results: 10 }] });
  gen.addGlobal(core.monthKey(), { id: 'seo-moving', tool: 'seo', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let j = null; try { j = JSON.parse(String(out.text).replace(/^```(json)?|```$/g, '').trim()); } catch (_) { try { j = JSON.parse(require('jsonrepair').jsonrepair(String(out.text))); } catch (__) { j = null; } }
  if (!j) throw new HttpError(502, 'ai', 'The research came back garbled — try again.');
  return j;
}
const t = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
async function checkAll(R, p) {
  const kept = { community: [], food: [], help: [] }, dropped = [];
  kept.todo = []; kept.transportSites = [];
  for (const k of ['community', 'food', 'help', 'todo', 'transportSites']) {
    const list = (Array.isArray(R[k]) ? R[k] : []).slice(0, 8);
    const res = await Promise.all(list.map(x => x && x.name && x.url ? pageMentions(x.url, x.name, p.name) : Promise.resolve({ ok: false, why: 'no web page given' })));
    list.forEach((x, i) => { if (!x || !x.name) return; const item = { name: t(x.name, 90), what: t(x.what, 160), url: t(x.url, 300), where: t(x.where || x.address, 140), type: t(x.type, 20) }; if (res[i].ok) kept[k].push(item); else dropped.push(`${item.name}${item.url ? ' (' + item.url + ')' : ''} — ${res[i].why}`); });
  }
  const council = R.council && R.council.url ? Object.assign({}, R.council) : null;
  if (council) { const c = await pageMentions(council.url, council.name || p.name, p.name); if (!c.ok) { dropped.push(`Council website ${council.url} — ${c.why}`); council.url = ''; } }
  return { kept, dropped, council };
}
function dirBusinesses(D, p) {
  const town = D.towns.get(p.slug) || [...D.towns.values()].find(x => String(x.name || '').toLowerCase() === p.name.toLowerCase());
  if (!town) return { town: null, food: [], church: [], other: 0 };
  const list = town.list, isFood = b => /food|grocer|catering|caterer|restaurant|shop|store|market/i.test(String(b.cat || '') + ' ' + (b.tags || []).join(' '));
  const isChurch = b => /church|ministr|religio|faith|mosque|worship/i.test(String(b.cat || '') + ' ' + b.name);
  return { town, food: list.filter(isFood).slice(0, 4), church: list.filter(isChurch).slice(0, 3), other: list.length };
}

// 💷 no prices in the Moving-to guides (Dec 2026): any line, table row or sentence with a £ amount, a "per month" figure,
// or a "depends on your home and use" stand-in is taken out — the guides point to where to check the latest instead
const PRICE = /£\s?\d|\d\s?(p|pence|pounds?)\b|\b\d[\d,.]*\s*(a|per)\s*(month|week|year|pcm|pw)\b|\bpcm\b/i;
const STANDIN = /\bdepend(s|ing)? (largely |mainly |mostly )?on (the|your) (home|property|house|usage|use|lifestyle|council tax band|energy use)/i;
const PRICE_HEADS = /^(bedrooms|expense|cost|item|property type|home|room type)\s*\|\s*(average|estimated|typical|monthly|cost|price|rent)/i;
// 🚫 Auntie Tobi has no jobs section — any line offering Auntie Tobi for jobs / careers is taken out
const NOJOBS = /auntie tobi[^\n]{0,60}(job opportunit|career resource|job search|find (a )?jobs?\b)|(job opportunit|career resource)[^\n]{0,40}auntie ?tobi|explore uk job opportunities/i;
function noJobLine(body) { return String(body || '').split('\n').filter(l => !NOJOBS.test(l)).join('\n'); }
function noPrices(body) {
  const out = [];
  String(body || '').split('\n').forEach(line => {
    if (NOJOBS.test(line)) return;
    if (/\|/.test(line)) { if (PRICE.test(line) || PRICE_HEADS.test(line.trim())) return; out.push(line); return; }   // table rows with prices (and their headings) go
    if (!PRICE.test(line) && !STANDIN.test(line)) { out.push(line); return; }
    const kept = line.split(/(?<=[.!?])\s+/).filter(x => !PRICE.test(x) && !STANDIN.test(x)).join(' ').trim();
    if (kept && !/^[•\-\d. ]*$/.test(kept)) out.push(kept);
  });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ✍️ the guide
async function write(topic) {
  const p = byslug(topic.place); if (!p) throw new HttpError(400, 'place', 'Unknown place.');
  const R = await research(p), C = await checkAll(R, p);
  let D = null; try { D = await require('./handlers/dirsite')._t.data(); } catch (e) { D = null; }
  const DB = D ? dirBusinesses(D, p) : { town: null, food: [], church: [], other: 0 };
  const SITE = core.siteBase(), when = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Europe/London' });
  const near = p.near.map(byslug).filter(Boolean).map(x => x.name);
  const bl = (a, f) => a.length ? a.map(f).join('\n') : '(none found — say so honestly)';
  const nation = /scotland/i.test(p.region) ? 'Scotland' : /wales/i.test(p.region) ? 'Wales' : /northern ireland/i.test(p.region) ? 'Northern Ireland' : 'England';
  const RULES = nation === 'England' ? `Deposits: for most tenancies the deposit is capped at five weeks' rent and must be protected in a government-approved scheme (https://www.gov.uk/tenancy-deposit-protection). Right to rent: landlords check it — share code link https://www.gov.uk/prove-right-to-rent/get-a-share-code-online`
    : nation === 'Scotland' ? `Scotland: deposits can be up to two months' rent and must be put in an approved scheme (https://www.mygov.scot/tenancy-deposits). There are no "right to rent" checks in Scotland — do NOT mention right to rent.`
    : nation === 'Wales' ? `Wales: deposits must be protected in a government-approved scheme (https://www.gov.wales/renting-homes). There are no "right to rent" checks in Wales — do NOT mention right to rent.`
    : `Northern Ireland: deposits must be protected in an approved scheme within 28 days (https://www.nidirect.gov.uk/articles/tenancy-deposit-schemes). Do NOT mention right to rent.`;
  const GP = nation === 'England' ? 'GP registration in England is free, and you do not need proof of address, ID or immigration status to register: https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/'
    : nation === 'Scotland' ? 'Register with a GP: https://www.nhsinform.scot/care-support-and-rights/nhs-services/doctors/registering-with-a-gp-practice' : nation === 'Wales' ? 'Register with a GP: https://111.wales.nhs.uk/localservices/' : 'Register with a GP: https://www.nidirect.gov.uk/articles/registering-gp';
  const dirLink = DB.town ? `${SITE}/directory/${DB.town.slug}` : `${SITE}/directory`;
  const cTax = (C.council && C.council.councilTaxUrl) || '', CT = nation === 'England' ? 'https://www.gov.uk/council-tax-bands' : nation === 'Scotland' ? 'https://www.saa.gov.uk/council-tax/' : nation === 'Wales' ? 'https://www.gov.wales/council-tax-bands' : 'https://www.nidirect.gov.uk/articles/how-your-rates-are-calculated';
  const notes = `WRITE: "${titleFor(p)}" — part of Auntie Tobi's "Moving to…" series for Nigerians moving to UK towns.
Open with 2-3 short lines (moving can feel overwhelming when you don't know anyone; the questions people ask: where to live, rent, Nigerian food, meeting Nigerians; "this guide will help you prepare and settle in"). Then use EXACTLY these 12 numbered sections, with these headings:
1. Start with Auntie Tobi — Auntie Tobi is the FIRST recommendation: "Auntie Tobi — your UK guide for Nigerians". A short list of what to use it for before moving to ${p.name}: discover Nigerian-owned businesses in ${p.name}; find Nigerian food suppliers and grocery stores; discover upcoming Nigerian events; ask questions about settling in; stay informed about important UK changes; request recommendations through our Instagram page, @auntietobi_uk (the Help Me Find series). Then the link line: 🔗 Explore Nigerian businesses in ${p.name} on Auntie Tobi — ${dirLink}
2. Is ${p.name} a good place for Nigerians to live? — one line about the town, then a bullet list (use the "good" facts below; only what's true).
3. Where to live in ${p.name} — one line ("the best area depends on your budget, workplace, transport, family and lifestyle"), then each area as a bold name and one line. Then: "These are starting points for your search, not rankings of the safest or cheapest areas." Then a bold "Auntie Tobi's tip:" Don't rent a property only because another Nigerian recommends the area — check your commute, schools, transport, local amenities and the property itself.
4. Renting in ${p.name} — NO prices. One line: rents change often, so check the latest before you budget. Then "Where to check the latest rents": the ONS Price Index of Private Rents (official averages by area and number of bedrooms) https://www.ons.gov.uk/economy/inflationandpriceindices/bulletins/privaterentandhousepricesuk/latest, and what's advertised now on Rightmove, Zoopla, OpenRent and SpareRoom. Then "Where to search": Rightmove, Zoopla, OpenRent, SpareRoom (shared rooms) and the council site, each with its link (https://www.rightmove.co.uk · https://www.zoopla.co.uk · https://www.openrent.co.uk · https://www.spareroom.co.uk). Then "What you may need to rent": ID${nation === 'England' ? ', a right-to-rent share code' : ''}, employment contract, recent payslips or bank statements, previous landlord reference, a guarantor sometimes, deposit and first rent. Then the deposit rules: ${RULES}. Then a bold "Auntie Tobi's tip:" never transfer money to an unverified landlord or agent just because they say other people are waiting.
5. How to connect with Nigerians in ${p.name} — each checked group below as a bold name, one line and its 🔗 link. Then "Other ways to meet Nigerians": follow Auntie Tobi and join our community discussions; attend Nigerian events; local Nigerian Facebook groups; colleagues; a local church or mosque; African student societies; support Nigerian-owned businesses. End: "Don't wait until you need help before building relationships in your new city."
6. Where to buy Nigerian food in ${p.name} — Auntie Tobi directory businesses FIRST, each as "**Name — on Auntie Tobi**", one line and its 🔗 link; then other checked shops (bold name, address, one line). Then "Check opening hours, stock and delivery before visiting." Then: "Are you a Nigerian food business owner in ${p.name}? List your business for free on Auntie Tobi (${SITE}/add-business) so more Nigerians can discover you."
7. Finding a job in ${p.name} — the main types of work as a bullet list (from the jobs facts). Then "Useful job search websites" (Auntie Tobi does NOT have jobs — never list Auntie Tobi here or say it has jobs or career resources): NHS Jobs https://www.jobs.nhs.uk, Civil Service Jobs https://www.civilservicejobs.service.gov.uk, Find a job – GOV.UK https://www.gov.uk/find-a-job, Indeed https://uk.indeed.com, Reed https://www.reed.co.uk. Then: if you need visa sponsorship, check the employer is a licensed sponsor and that sponsorship is offered for your role before applying — never pay anyone for a job or a certificate of sponsorship.
8. Public transport in ${p.name} — one line (buses, trains, taxis), then the checked transport sites below with links, then National Rail https://www.nationalrail.co.uk. Then: compare weekly or monthly passes if you commute; if you work night shifts, check transport at your actual working hours before choosing where to live.
9. Moving to ${p.name} with children — a list: school places, nursery/childcare, GP and dentist, after-school activities, transport to school, parks. Then "Useful resources": the council (school admissions)${nation === 'England' ? ', Compare school performance https://www.compare-school-performance.service.gov.uk' : ''}, then the GP line: ${GP}
10. Things to do in ${p.name} — each checked place below as a bold name and one line. Then: "For Nigerian parties, networking events, cultural celebrations and business exhibitions, explore the events on Auntie Tobi."
11. Living costs in ${p.name}: where to check the latest — NO prices, figures or ranges. One line: prices change, so check the latest from these official sources before you budget. Then a bullet list, each with its link: ${nation === 'Northern Ireland' ? 'Rates (NI’s council tax)' : 'Council tax'} — find your band and ${p.name}’s charges ${cTax ? 'on the council’s page ' + cTax + ' and ' : ''}${CT}; Gas and electricity — the Ofgem energy price cap https://www.ofgem.gov.uk/energy-price-cap; Water — find your water company https://www.water.org.uk/advice-for-customers/find-your-supplier; Phone and internet — compare what’s available at your address with the Ofcom checker https://checker.ofcom.org.uk; Transport — fares and passes from the operators in section 8; Rent — section 4. Then: "Plan your monthly budget with the free MoneyHelper budget planner: https://www.moneyhelper.org.uk/en/everyday-money/budgeting/budget-planner"
12. Your moving-to-${p.name} checklist — a numbered list of exactly these 12: Install the Auntie Tobi app; Explore Nigerian businesses in ${p.name}; Research neighbourhoods; Secure accommodation; Check the latest living costs (section 11); Check your journey to work; Connect with local Nigerians; Register with a GP; Arrange school places if needed; Update your address with the organisations that need it; Find your nearest African grocery store; Register for council tax (a 25% discount if you live alone: https://www.gov.uk/council-tax/discounts-for-people-who-live-alone).
Then a section "💚 Auntie Tobi's final advice" — 2-3 warm lines (moving to a new city doesn't mean figuring everything out alone; build relationships, ask questions, manage money carefully, give yourself time to settle). Then: "Already living in ${p.name}? Share your recommendations with Auntie Tobi to help other Nigerians moving to the city." Then: "🇳🇬🇬🇧 Download Auntie Tobi — your UK guide for Nigerians. Discover Nigerian businesses, events, opportunities and useful UK information, all in one place. 🔗 ${SITE}/app"
Then: "Fact-checked ${when}. Spotted something out of date? Tell Auntie Tobi."
RULES: ONLY use the facts below. Name ONLY the groups, churches, shops, places and sites listed here, each with its link. If a list is empty, say plainly that you couldn't find one in ${p.name} yet and point to ${R.nearestBigCity || near[0] || 'the nearest city'}${near.length ? ' or ' + near.slice(0, 2).join(' / ') : ''}, and invite readers to tell Auntie Tobi about one. NO PRICES ANYWHERE: never give a rent, price, cost, fee, salary, £ amount or range, and never stand in for one with phrases like "it depends on the home and your use" — just point to where to check the latest. Never invent names, addresses or links. Never add "utm_" or other tracking to links. This is ${nation}: use ${nation}'s rules only.

CHECKED FACTS FOR ${p.name.toUpperCase()} (${p.region}, ${nation}):
Why it suits Nigerians: ${(Array.isArray(R.good) ? R.good : []).slice(0, 6).map(x => t(x, 120)).join('; ') || '(keep it general and honest)'}
Community (each web page checked):
${bl(C.kept.community, x => `- ${x.name} (${x.type || 'group'}) — ${x.what} — ${x.where} — ${x.url}`)}
${DB.church.length ? 'Churches listed in the Auntie Tobi directory:\n' + DB.church.map(b => `- ${b.name} — ${SITE}/biz/${b.slug}`).join('\n') : ''}
Areas: ${(Array.isArray(R.areas) ? R.areas : []).slice(0, 8).map(a => `${t(a.name, 40)} (${t(a.why, 140)})`).join('; ') || '(none — describe the town centre only in general terms)'}
Main types of work: ${(Array.isArray(R.jobs) ? R.jobs : []).slice(0, 8).map(x => t(x, 60)).join('; ') || '(keep it general: healthcare, retail, logistics, education, hospitality)'}
Transport: ${t(R.transport, 200) || '(not found)'}
Transport sites (checked):
${bl(C.kept.transportSites, x => `- ${x.name} — ${x.what} — ${x.url}`)}
Things to do (checked):
${bl(C.kept.todo, x => `- ${x.name} — ${x.what} — ${x.url}`)}
Nigerian food:
${DB.food.length ? DB.food.map(b => `- ${b.name} (Auntie Tobi directory) — ${SITE}/biz/${b.slug}`).join('\n') + '\n' : ''}${bl(C.kept.food, x => `- ${x.name} — ${x.where} — ${x.url}`)}
Auntie Tobi directory page for ${p.name}: ${dirLink}${DB.town ? ` (${DB.other} businesses)` : ''}
Help settling in:
${bl(C.kept.help, x => `- ${x.name} — ${x.what} — ${x.url}`)}
Council: ${C.council ? `${t(C.council.name, 80)}${C.council.url ? ' — ' + t(C.council.url, 200) : ''}` : '(not found — say "your local council"; link https://www.gov.uk/find-local-council)'}`;
  const draft = await require('./appai').write(notes, 'article', 'Housing', { seo: { phrase: phraseFor(p) } });
  draft.title = titleFor(p); draft.body = noPrices(draft.body); if (draft.summary) draft.summary = noPrices(draft.summary);
  if (draft.seo && Array.isArray(draft.seo.faq)) draft.seo.faq = draft.seo.faq.filter(f => !PRICE.test(String(f.q || '') + ' ' + String(f.a || '')));
  draft.seo = Object.assign({}, draft.seo, { metaTitle: `Moving to ${p.name} as a Nigerian: Complete UK Relocation Guide`.slice(0, 70), metaDesc: `Moving to ${p.name} as a Nigerian? Find Nigerian communities, places to live, renting tips, African food shops, jobs and helpful relocation tips.`.slice(0, 160) });
  draft.seo = Object.assign({}, draft.seo, { series: 'moving', place: p.slug });
  draft.extras = Object.assign({ kind: 'moving' }, draft.extras || {}, {
    keyword: phraseFor(p), keywords: [`nigerians in ${p.name.toLowerCase()}`, `nigerian community in ${p.name.toLowerCase()}`, `moving to ${p.name.toLowerCase()} from nigeria`, `nigerian food shops in ${p.name.toLowerCase()}`, `african grocery stores in ${p.name.toLowerCase()}`, `best areas to live in ${p.name.toLowerCase()}`, `cost of living in ${p.name.toLowerCase()}`, `nigerian businesses in ${p.name.toLowerCase()}`],
    links: [`${SITE}/articles/moving-to`].concat(DB.town ? [`${SITE}/directory/${DB.town.slug}`] : []),
    missing: C.dropped.length ? C.dropped.slice(0, 12) : ['Nothing left out — every place named was checked.'],
  });
  return { draft, imgId: '' };
}

// ⭐ every Moving-to guide shows that city's FEATURED Auntie Tobi businesses as recommendations (added when the page is shown,
// so it's always up to date); if the city has none, a link to the Auntie Tobi directory instead.
const escH = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function recommendHtml(p, D) {
  if (typeof p === 'string') p = byslug(p);
  if (!p || !p.name) return '';
  const SITE = core.siteBase();
  const town = D && (D.towns.get(p.slug) || [...D.towns.values()].find(x => x.name.toLowerCase() === p.name.toLowerCase()));
  const feat = town ? town.list.filter(b => b.featured).slice(0, 8) : [];
  if (!feat.length) return `<div class="at-rec"><h2>🔎 Find Nigerian businesses on Auntie Tobi</h2><p>Looking for Nigerian food, hair, events, churches or services as you settle in ${escH(p.name)}? Search the Auntie Tobi directory: <a href="${SITE}/directory">${SITE.replace(/^https?:\/\//, '')}/directory</a></p></div>`;
  return `<div class="at-rec"><h2>⭐ Recommended Nigerian businesses in ${escH(p.name)}</h2><p>Featured on Auntie Tobi — recommendations only, so please check details with each business directly.</p><ul>${feat.map(b => `<li><a href="${SITE}/biz/${encodeURIComponent(b.slug)}"><b>${escH(b.name)}</b></a>${(b._cat && b._cat.name) || b.cat ? ` — ${escH((b._cat && b._cat.name) || b.cat)}` : ''}</li>`).join('')}</ul><p><a href="${SITE}/directory/${encodeURIComponent(town.slug)}">See all Nigerian businesses in ${escH(p.name)} →</a></p></div>`;
}
function withRecommend(html, box) {   // just before the closing "📲 For more…" lines (or at the end)
  html = String(html || ''); if (!box || /class="at-rec"/.test(html)) return html;
  let i = html.indexOf('<div class="at-says">');
  if (i < 0) { const m = /<p>\s*(📲|📌|📤|👇)/u.exec(html); i = m ? m.index : -1; }
  return i >= 0 ? html.slice(0, i) + box + html.slice(i) : html + box;
}
module.exports = { recommendHtml, withRecommend, PLACES, EXTRA, REGIONS, byslug, phraseFor, titleFor, placeOfPost, write, noPrices, noJobLine, PRICE, _t: { pageMentions, tokens, checkAll, dirBusinesses } };
