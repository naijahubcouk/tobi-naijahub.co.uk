// 📍 Moving to… series — the queue, the fact-check (pages must open and mention the place), the series page. Web + AI are faked.
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { ST[k] = cl(fn(cl(ST[k]))); return ST[k]; }; core.getSettings = async () => ({});
const apppub = require('../netlify/functions/studio-lib/apppub');
let FEED = [{ slug: 'at-moving-to-southport', title: 'Moving to Southport as a Nigerian: community, where to live, rent and food', seo: {} }];
apppub.publicFeed = async () => ({ articles: FEED }); apppub.list = async () => FEED.map(a => Object.assign({ kind: 'article', status: 'live' }, a));
const mv = require('../netlify/functions/studio-lib/movingto'), sb = require('../netlify/functions/studio-lib/seoblog');
const PAGES = { 'https://rccg-leeds.example/': '<h1>RCCG Jesus House Leeds</h1>', 'https://shop.example/': '<p>Afro Foods Leeds Kirkgate</p>', 'https://wrong.example/': '<p>Something else entirely</p>', 'https://www.leeds.gov.uk/': '<title>Leeds City Council</title>' };
global.fetch = async (url) => { if (PAGES[url] == null) throw new Error('down'); return { status: 200, text: async () => PAGES[url] }; };

test('a place list of real UK towns, no duplicates, nearby places exist', () => {
  const slugs = mv.PLACES.map(p => p.slug);
  assert.ok(mv.PLACES.length >= 60); assert.equal(new Set(slugs).size, slugs.length);
  mv.PLACES.forEach(p => { assert.ok(mv.REGIONS.includes(p.region), p.name); p.near.forEach(n => assert.ok(mv.byslug(n), p.name + ' → ' + n)); });
  assert.equal(mv.titleFor(mv.byslug('leeds')), 'Moving to Leeds as a Nigerian: community, where to live, rent and food');
});
test('adding the series skips towns already written (Southport) and never adds a town twice', async () => {
  ST['hq/seo/topics'] = { items: [{ id: 'told', phrase: 'old topic one', status: 'queued', at: '2026-01-01' }, { id: 'told2', phrase: 'old topic two', status: 'queued', at: '2026-01-02' }] };
  const r = await sb.addSeries('moving', 'me@x');
  assert.equal(r.added, mv.PLACES.length);
  const items = ST['hq/seo/topics'].items;
  assert.ok(!items.some(t => t.place === 'southport'));
  assert.equal(items[0].id, 'told'); assert.equal(items[1].series, 'moving', 'takes turns with what was waiting');
  assert.equal((await sb.addSeries('moving')).added, 0);
});
test('fact-check: keeps a place only if its page opens and mentions it; social pages and broken links are left out and listed', async () => {
  const R = { community: [{ name: 'RCCG Jesus House Leeds', url: 'https://rccg-leeds.example/' }, { name: 'Made Up Nigerian Union', url: 'https://wrong.example/' }, { name: 'Leeds Naija Mums', url: 'https://www.facebook.com/groups/x' }],
    food: [{ name: 'Afro Foods', url: 'https://shop.example/', address: 'Kirkgate' }, { name: 'Ghost Mart', url: 'https://gone.example/' }], help: [{ name: 'No Link Charity' }], council: { name: 'Leeds City Council', url: 'https://www.leeds.gov.uk/' } };
  const C = await mv._t.checkAll(R, mv.byslug('leeds'));
  assert.deepEqual(C.kept.community.map(x => x.name), ['RCCG Jesus House Leeds']);
  assert.deepEqual(C.kept.food.map(x => x.name), ['Afro Foods']);
  assert.equal(C.kept.help.length, 0);
  assert.equal(C.council.url, 'https://www.leeds.gov.uk/');
  assert.ok(C.dropped.some(d => /Made Up Nigerian Union.*doesn’t mention/.test(d)));
  assert.ok(C.dropped.some(d => /Leeds Naija Mums.*social media/.test(d)));
  assert.ok(C.dropped.some(d => /Ghost Mart.*didn’t open/.test(d)));
  assert.ok(C.dropped.some(d => /No Link Charity.*no web page/.test(d)));
});
test('series page lists published guides by region; guides show nearby ones', () => {
  const ar = require('../netlify/functions/studio-lib/handlers/articles');
  FEED = [{ slug: 'leeds-guide', title: 'Moving to Leeds as a Nigerian: community, where to live, rent and food', seo: { series: 'moving', place: 'leeds' }, publishedAt: '2026-12-20' },
    { slug: 'bradford-guide', title: 'Moving to Bradford as a Nigerian: community…', seo: { series: 'moving', place: 'bradford' }, publishedAt: '2026-12-21' },
    { slug: 'at-moving-to-southport', title: 'Moving to Southport as a Nigerian: community, where to live, rent and food', seo: {}, publishedAt: '2026-12-18' }];
  assert.equal(mv.placeOfPost(FEED[2]), 'southport', 'older guides are found by their title');
  return ar.handler({ httpMethod: 'GET', path: '/articles/moving-to', headers: { host: 'auntietobi.co.uk' }, queryStringParameters: {} }).then(r => {
    assert.equal(r.statusCode, 200);
    assert.match(r.body, /<h2>North West<\/h2>[\s\S]*Southport/); assert.match(r.body, /<h2>Yorkshire and the Humber<\/h2>[\s\S]*Bradford[\s\S]*Leeds/);
    assert.match(r.body, /"@type":"ItemList"/);
  });
});
test('writing a guide: only checked places reach the writer; title, series tag and fact-check list are set', async () => {
  const gen = require('../netlify/functions/studio-lib/generate'); gen.addGlobal = async () => {};
  gen.callModel = async (msgs, max, s, opts) => { assert.ok(opts.plugins && opts.plugins[0].id === 'web', 'research uses a live web search');
    return { text: JSON.stringify({ community: [{ name: 'RCCG Jesus House Leeds', type: 'church', url: 'https://rccg-leeds.example/' }, { name: 'Made Up Nigerian Union', url: 'https://wrong.example/' }], areas: [{ name: 'Headingley', why: 'buses' }], rent: { oneBed: '£650–£850', when: 'December 2026' }, food: [], help: [], council: { name: 'Leeds City Council', url: 'https://www.leeds.gov.uk/' }, nearestBigCity: 'Manchester' }) }; };
  const appai = require('../netlify/functions/studio-lib/appai'); let NOTES = '';
  appai.write = async (notes, kind, cat, o) => { NOTES = notes; return { title: 'x', summary: 's', body: 'b', category: cat, seo: { phrase: o.seo.phrase } }; };
  require('../netlify/functions/studio-lib/handlers/dirsite')._t.data = async () => ({ towns: new Map() });
  const { draft } = await mv.write({ place: 'leeds' });
  assert.match(NOTES, /RCCG Jesus House Leeds/); assert.ok(!/Made Up Nigerian Union/.test(NOTES), 'unchecked group never reaches the writer');
  assert.match(NOTES, /couldn't find one in Leeds yet/); assert.match(NOTES, /Fact-checked/);
  assert.equal(draft.title, 'Moving to Leeds as a Nigerian: community, where to live, rent and food');
  assert.deepEqual([draft.seo.series, draft.seo.place, draft.category], ['moving', 'leeds', 'Housing']);
  assert.ok(draft.extras.missing.some(m => /Made Up Nigerian Union/.test(m)));
});

test('new 12-section layout: Auntie Tobi first, no prices (where to check the latest instead), rules for the right nation, no tracking links', async () => {
  const gen = require('../netlify/functions/studio-lib/generate');
  gen.callModel = async () => ({ text: JSON.stringify({ community: [], areas: [{ name: 'Chapel Allerton', why: 'families' }], rent: { oneBed: '£786', twoBed: '£982', threeBed: '£1,149', fourBed: '£1,701', all: '£1,154', uk: '£1,415', when: 'November 2026', source: 'https://www.ons.gov.uk/' }, jobs: ['Healthcare', 'Finance'], todo: [], transportSites: [], food: [], help: [] }) });
  const appai = require('../netlify/functions/studio-lib/appai'); let NOTES = '';
  appai.write = async (notes, kind, cat, o) => { NOTES = notes; return { title: 'x', summary: 's', body: 'b', category: cat, seo: { phrase: o.seo.phrase } }; };
  let r = await mv.write({ place: 'leeds' });
  appai.write = async (notes, kind, cat, o) => { NOTES = notes; return { title: 'x', summary: 's', body: 'Renting in Leeds\nRents change often. A 1-bed is about £786 a month.\nBedrooms | Average monthly rent\n1 bedroom | £786\nLiving costs\n• Gas and electricity — the Ofgem energy price cap https://www.ofgem.gov.uk/energy-price-cap\nYour costs depend on your home and your use.', category: cat, seo: { phrase: o.seo.phrase, faq: [{ q: 'How much is rent?', a: 'About £786.' }, { q: 'Is Leeds good?', a: 'Yes.' }] } }; };
  r = await mv.write({ place: 'leeds' });
  assert.equal(r.draft.body, 'Renting in Leeds\nRents change often.\nLiving costs\n• Gas and electricity — the Ofgem energy price cap https://www.ofgem.gov.uk/energy-price-cap', 'any price the writer slips in is taken out');
  assert.deepEqual(r.draft.seo.faq.map(f => f.q), ['Is Leeds good?']);
  const order = ['1. Start with Auntie Tobi', '2. Is Leeds a good place', '3. Where to live', '4. Renting in Leeds', '5. How to connect', '6. Where to buy Nigerian food', '7. Finding a job', '8. Public transport', '9. Moving to Leeds with children', '10. Things to do', '11. Living costs in Leeds', '12. Your moving-to-Leeds checklist'];
  let at = -1; order.forEach(h => { const k = NOTES.indexOf(h); assert.ok(k > at, h + ' in order'); at = k; });
  assert.match(NOTES, /directory/); assert.ok(!/£\s?\d/.test(NOTES), 'no £ figures in the brief, even when research finds them'); assert.match(NOTES, /ONS Price Index of Private Rents/); assert.match(NOTES, /ofgem\.gov\.uk\/energy-price-cap/); assert.match(NOTES, /NO PRICES ANYWHERE/); assert.match(NOTES, /depends on the home and your use/);
  assert.match(NOTES, /right-to-rent share code/); assert.match(NOTES, /five weeks' rent/); assert.match(NOTES, /never add "utm_"/i);
  assert.equal(r.draft.seo.metaTitle, 'Moving to Leeds as a Nigerian: Complete UK Relocation Guide');
  r = await mv.write({ place: 'glasgow' });
  assert.match(NOTES, /There are no "right to rent" checks in Scotland/); assert.ok(!/right-to-rent share code/.test(NOTES), 'no English rules in Scotland');
});

test('once: every Moving-to guide is rewritten in the no-prices layout (v3), one per run, keeping its address', async () => {
  const saved = []; const real = apppub.save; apppub.save = async (raw, by) => { saved.push(raw); return raw; };
  FEED = [{ id: 'p1', slug: 'at-moving-to-leeds', title: 'Moving to Leeds as a Nigerian: community, where to live, rent and food', status: 'live', seo: { phrase: 'moving to leeds' } },
    { id: 'p2', slug: 'other', title: 'How to rent in the UK', seo: {} }];
  const started = []; global.fetch = async (url, o) => { if (/seoblog-background/.test(url)) { started.push(JSON.parse(o.body)); return { status: 202 }; } if (PAGES[url] == null) throw new Error('down'); return { status: 200, text: async () => PAGES[url] }; };
  assert.deepEqual(await sb.movingRewriteOnce(), { moving: 1 });
  assert.equal(await sb.movingRewriteOnce(), null, 'only once');
  await sb.jobRun(started[0].job, started[0].t);
  assert.equal(saved.length, 1); assert.equal(saved[0].id, 'p1'); assert.equal(saved[0].title, undefined, 'title (and so the address) kept'); assert.equal(saved[0].status, undefined, 'stays live');
  assert.equal((await sb.movingState()).done[0], 'p1');
  apppub.save = real;
});

test('Auntie Tobi has no jobs section: never offered for jobs in the brief, and the line is taken out of new and published guides', async () => {
  const src = require('fs').readFileSync(require.resolve('../netlify/functions/studio-lib/movingto.js'), 'utf8');
  assert.ok(!/job opportunities and career resources\)/.test(src) && !/explore UK job opportunities;/.test(src), 'not in the brief');
  const body = 'Useful job search websites\n• Auntie Tobi — job opportunities and career resources: auntietobi.co.uk/\n• NHS Jobs https://www.jobs.nhs.uk';
  assert.equal(mv.noJobLine(body), 'Useful job search websites\n• NHS Jobs https://www.jobs.nhs.uk');
  assert.equal(mv.noPrices(body), 'Useful job search websites\n• NHS Jobs https://www.jobs.nhs.uk');
  const saved = []; const real = apppub.save; apppub.save = async raw => { saved.push(raw); return raw; };
  FEED = [{ id: 'p1', kind: 'article', title: 'Moving to Leeds as a Nigerian: community, where to live, rent and food', body, seo: {} }, { id: 'p2', kind: 'article', title: 'Moving to York as a Nigerian: x', body: 'Nothing to fix', seo: {} }];
  await sb.movingNoJobsOnce();
  assert.equal(saved.length, 1); assert.equal(saved[0].id, 'p1'); assert.ok(!/career resources/.test(saved[0].body)); assert.equal(saved[0].title, undefined, 'nothing else changes');
  apppub.save = real;
});

test('"join our WhatsApp Channel" in an article becomes a link to the channel (once, never inside another link)', () => {
  const out = apppub.closing('<p>📲 For more moving-to-Birmingham updates, visit the Auntie Tobi App and join our WhatsApp Channel.</p><p><a href="https://x">join our WhatsApp Channel</a></p>');
  assert.equal((out.match(/whatsapp\.com\/channel\/0029VbE21JgE50Un7MSnm50e/g) || []).length, 1);
  assert.match(out, /App and <a href="https:\/\/whatsapp\.com\/channel\/0029VbE21JgE50Un7MSnm50e" target="_blank" rel="noopener">join our WhatsApp Channel<\/a>\./);
  assert.match(out, /<a href="https:\/\/x">join our WhatsApp Channel<\/a>/);
});
