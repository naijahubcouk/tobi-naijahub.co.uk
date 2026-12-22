'use strict';
/*
 * 📍 "Moving to <town> as a Nigerian" — an SEO Blog series, one guide per UK city/town with a real Nigerian community.
 * Same 8 sections as the Southport guide. Every group, church, shop and charity is found on the web and then CHECKED:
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
 "areas":[{"name":"","why":"one line: transport, quiet, schools, close to the centre"}],
 "rent":{"room":"","oneBed":"","twoBed":"","source":"url","when":"month year of the figures"},
 "food":[{"name":"","address":"","url":""}],
 "help":[{"name":"","what":"one line (migrant/refugee/new arrivals support, Citizens Advice)","url":""}],
 "transport":"one line: main train/bus links and time to the nearest big city",
 "council":{"name":"","url":"","councilTaxUrl":"","gpUrl":""},
 "nearestBigCity":""}
Look for: Nigerian/African community associations, RCCG / MFM / Winners / Deeper Life / Christ Apostolic / Nigerian Muslim groups, African & Caribbean food shops, rent ranges (Rightmove, Zoopla, ONS), the local council site.`;
  const out = await gen.callModel([{ role: 'system', content: 'You are a careful UK local researcher. Reply with JSON only. Every item must come from a page you actually found; include its URL.' }, { role: 'user', content: ask }],
    3500, settings, { json: true, raw: true, temperature: 0.1, plugins: [{ id: 'web', engine: 'exa', max_results: 10 }] });
  gen.addGlobal(core.monthKey(), { id: 'seo-moving', tool: 'seo', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  let j = null; try { j = JSON.parse(String(out.text).replace(/^```(json)?|```$/g, '').trim()); } catch (_) { try { j = JSON.parse(require('jsonrepair').jsonrepair(String(out.text))); } catch (__) { j = null; } }
  if (!j) throw new HttpError(502, 'ai', 'The research came back garbled — try again.');
  return j;
}
const t = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
async function checkAll(R, p) {
  const kept = { community: [], food: [], help: [] }, dropped = [];
  for (const k of ['community', 'food', 'help']) {
    const list = (Array.isArray(R[k]) ? R[k] : []).slice(0, 8);
    const res = await Promise.all(list.map(x => x && x.name && x.url ? pageMentions(x.url, x.name, p.name) : Promise.resolve({ ok: false, why: 'no web page given' })));
    list.forEach((x, i) => { if (!x || !x.name) return; const item = { name: t(x.name, 90), what: t(x.what, 160), url: t(x.url, 300), where: t(x.where || x.address, 140), type: t(x.type, 20) }; if (res[i].ok) kept[k].push(item); else dropped.push(`${item.name}${item.url ? ' (' + item.url + ')' : ''} — ${res[i].why}`); });
  }
  const council = R.council && R.council.url ? Object.assign({}, R.council) : null;
  if (council) { const c = await pageMentions(council.url, council.name || p.name, p.name); if (!c.ok) { dropped.push(`Council website ${council.url} — ${c.why}`); council.url = ''; } }
  return { kept, dropped, council };
}
function dirBusinesses(D, p) {
  const town = D.towns.get(p.slug) || [...D.towns.values()].find(x => x.name.toLowerCase() === p.name.toLowerCase());
  if (!town) return { town: null, food: [], church: [], other: 0 };
  const list = town.list, isFood = b => /food|grocer|catering|caterer|restaurant|shop|store|market/i.test(String(b.cat || '') + ' ' + (b.tags || []).join(' '));
  const isChurch = b => /church|ministr|religio|faith|mosque|worship/i.test(String(b.cat || '') + ' ' + b.name);
  return { town, food: list.filter(isFood).slice(0, 4), church: list.filter(isChurch).slice(0, 3), other: list.length };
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
  const notes = `WRITE: "${titleFor(p)}" — part of Auntie Tobi's "Moving to…" series for Nigerians moving to UK towns.
Use EXACTLY these 8 numbered sections, with these headings, like the Southport guide:
1. Where to meet other Nigerians · 2. Areas to consider · 3. What does rent cost? (a short table of rough monthly rents, then "Where to look": Rightmove, Zoopla, OpenRent, SpareRoom; a bold "Auntie Tobi Tip" on deposits — deposits are capped at 5 weeks' rent and must be protected in a government scheme) · 4. Staying safe when you are new in town (include checking postcodes on police.uk) · 5. Where to buy Nigerian food · 6. More help settling in · 7. Your settling-in checklist (numbered: register with a GP, council tax — 25% single-person discount if you live alone, bank, NI number if needed, library card, join a group) · 8. 💚 Auntie Tobi Says (warm, 2–3 lines, ends "…${p.name} will feel like home.").
ONLY use the facts below. Name ONLY the groups, churches, shops and charities listed here, each with its link. If a list is empty, say plainly that you couldn't find one in ${p.name} yet and point to ${R.nearestBigCity || near[0] || 'the nearest city'}${near.length ? ' or ' + near.slice(0, 2).join(' / ') : ''}, and invite readers to tell Auntie Tobi about one. Never invent names, addresses, prices or links.
End with: "Fact-checked ${when}. Spotted something out of date? Tell Auntie Tobi."

CHECKED FACTS FOR ${p.name.toUpperCase()} (${p.region}):
Community (each web page checked):
${bl(C.kept.community, x => `- ${x.name} (${x.type || 'group'}) — ${x.what} — ${x.where} — ${x.url}`)}
${DB.church.length ? 'Churches listed in the Auntie Tobi directory:\n' + DB.church.map(b => `- ${b.name} — ${SITE}/biz/${b.slug}`).join('\n') : ''}
Areas: ${(Array.isArray(R.areas) ? R.areas : []).slice(0, 6).map(a => `${t(a.name, 40)} (${t(a.why, 120)})`).join('; ') || '(none — describe the town centre only in general terms)'}
Rent (rough, ${t(R.rent && R.rent.when, 30) || when}): room ${t(R.rent && R.rent.room, 30) || '?'}, 1-bed ${t(R.rent && R.rent.oneBed, 30) || '?'}, 2-bed ${t(R.rent && R.rent.twoBed, 30) || '?'}${R.rent && R.rent.source ? ' — source ' + t(R.rent.source, 200) : ''}. Say these are rough and change quickly. Leave out any "?" row.
Transport: ${t(R.transport, 200) || '(not found)'}
Nigerian food:
${DB.food.length ? DB.food.map(b => `- ${b.name} (Auntie Tobi directory) — ${SITE}/biz/${b.slug}`).join('\n') + '\n' : ''}${bl(C.kept.food, x => `- ${x.name} — ${x.where} — ${x.url}`)}
${DB.town ? `Auntie Tobi directory page for ${p.name}: ${SITE}/directory/${DB.town.slug} (${DB.other} businesses)` : `Point to the Auntie Tobi directory: ${SITE}/directory`}
Help settling in:
${bl(C.kept.help, x => `- ${x.name} — ${x.what} — ${x.url}`)}
Council: ${C.council ? `${t(C.council.name, 80)}${C.council.url ? ' — ' + t(C.council.url, 200) : ''}` : '(not found — say "your local council"; link https://www.gov.uk/find-local-council)'}
GP: https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/ · Council tax discount: https://www.gov.uk/council-tax/discounts-for-people-who-live-alone`;
  const draft = await require('./appai').write(notes, 'article', 'Housing', { seo: { phrase: phraseFor(p) } });
  draft.title = titleFor(p);
  draft.seo = Object.assign({}, draft.seo, { series: 'moving', place: p.slug });
  draft.extras = Object.assign({ kind: 'moving' }, draft.extras || {}, {
    keyword: phraseFor(p), keywords: [`nigerians in ${p.name.toLowerCase()}`, `nigerian church ${p.name.toLowerCase()}`, `african food shop ${p.name.toLowerCase()}`, `living in ${p.name.toLowerCase()}`],
    links: [`${SITE}/articles/moving-to`].concat(DB.town ? [`${SITE}/directory/${DB.town.slug}`] : []),
    missing: C.dropped.length ? C.dropped.slice(0, 12) : ['Nothing left out — every place named was checked.'],
  });
  return { draft, imgId: '' };
}

module.exports = { PLACES, EXTRA, REGIONS, byslug, phraseFor, titleFor, placeOfPost, write, _t: { pageMentions, tokens, checkAll, dirBusinesses } };
