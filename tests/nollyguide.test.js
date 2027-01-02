// 📝 Nollywood stage 3: "Trending Nollywood Movies on YouTube — [week/month/year]" blogs (most watched / viewers' choice)
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
core.siteBase = () => 'https://auntietobi.co.uk';
const gen = require('../netlify/functions/studio-lib/generate'); gen.addGlobal = async () => {};
gen.callModel = async () => ({ text: JSON.stringify({ intro: ['Choosing a film can take longer than watching it.', 'Love In Lagos leads this week.'], summary: 'This week’s top films.', metaTitle: 'Trending Nollywood Movies on YouTube This Week', metaDesc: 'x'.repeat(150) }) });
const sb = require('../netlify/functions/studio-lib/seoblog'); sb.autoCover = async () => 'ecover123';
const apppub = require('../netlify/functions/studio-lib/apppub'); const SAVED = []; apppub.save = async (p) => { SAVED.push(p); return Object.assign({ id: 'p1', slug: 'trending-nollywood' }, p); };
const ng = require('../netlify/functions/studio-lib/nollyguide');
const DAY = 864e5, iso = d => new Date(Date.now() - d * DAY).toISOString();
function seed() {
  ST = {}; SAVED.length = 0;
  ST['hq/nolly/cfg'] = { channels: [{ id: 'UCx', on: true }] };
  const items = {};
  for (let i = 1; i <= 6; i++) { const id = 'film00000' + i; items[id] = { id, ch: 'UCx', chTitle: 'Bimbo Ademoye TV', title: `FILM ${i} - Latest Nigerian Movie`, at: iso(i), upd: iso(0), secs: 6600, views: 1000 * (10 - i), tags: { name: `Film ${i}`, genre: ['Romance'], lang: 'English', blurb: 'A short line from its description.' } }; }
  items.film000009 = { id: 'film000009', ch: 'UCx', chTitle: 'X', title: 'OLD FILM', at: iso(400), upd: iso(0), secs: 6600, views: 9e6 };
  items.film000008 = { id: 'film000008', ch: 'UCx', chTitle: 'X', title: '168 HOURS OF PRAISE', at: iso(2), upd: iso(0), secs: 33000, views: 9e6 };
  ST['hq/nolly/films'] = { items };
}

test('periods: last 7 days, this month (last month in its first week), this year (last year in January)', () => {
  assert.match(ng.windowOf('week', Date.UTC(2027, 0, 20)).label, /^This Week \(13 Jan – 20 Jan 2027\)$/);
  assert.equal(ng.windowOf('month', Date.UTC(2027, 1, 20)).label, 'February 2027');
  assert.equal(ng.windowOf('month', Date.UTC(2027, 1, 3)).label, 'January 2027');
  assert.equal(ng.windowOf('year', Date.UTC(2027, 0, 5)).label, '2026');
  assert.equal(ng.windowOf('year', Date.UTC(2027, 5, 5)).label, '2027');
});

test('🔥 trending: real films out in the period only, by views, no view counts in the article, waits for approval', async () => {
  seed();
  const r = await ng.write('week', 'watched', 'me@x');
  assert.equal(r.films, 6);
  const p = SAVED[0];
  assert.equal(p.status, 'hidden'); assert.equal(p.seo.state, 'review'); assert.deepEqual(p.seo.nolly, { period: 'week', kind: 'trending' }); assert.equal(p.imgId, 'ecover123');
  assert.match(p.title, /^🔥 Trending Nollywood Movies on YouTube — This Week/);
  assert.match(p.body, /🎬 1\. Film 1\n/); assert.match(p.body, /Watch on YouTube: https:\/\/www\.youtube\.com\/watch\?v=film000001/);
  assert.ok(!/PRAISE|OLD FILM/.test(p.body)); assert.ok(!/\bviews\b.*\d/i.test(p.body.replace(/most views on YouTube/g, '')));
  assert.match(p.body, /❓ 7\. Frequently Asked Questions/);
  assert.ok(p.seo.faq && p.seo.faq.length >= 3);
});

test('🏆 most watched: this week, or every film old and new for All Time', async () => {
  seed();
  const w = await ng.write('week', 'top', 'me@x'); assert.match(SAVED[0].title, /^🏆 Most Watched Nollywood Movies on YouTube — This Week/); assert.equal(w.films, 6); assert.ok(!/Old Film/.test(SAVED[0].body));
  SAVED.length = 0;
  const r = await ng.write('all', 'top', 'me@x'), p = SAVED[0];
  assert.match(p.title, /^🏆 Most Watched Nollywood Movies on YouTube — All Time \(/);
  assert.deepEqual(p.seo.nolly, { period: 'all', kind: 'top' });
  assert.match(p.body, /🎬 1\. Old Film\n/);   // an old film counts here (not in Trending)
  assert.ok(!/PRAISE/.test(p.body)); assert.match(p.body, /whenever they came out/); assert.equal(r.films, 7);
  // live views + the YouTube picture when the article is shown (nothing stored in the article)
  const h = ng.liveViews(require('../netlify/functions/studio-lib/apppub').toHtml(p.body), ST['hq/nolly/films'].items);
  assert.match(h, /i\.ytimg\.com\/vi\/film000009\/hqdefault\.jpg/); assert.match(h, /👁 9M views on YouTube/); assert.ok(!/views on YouTube/.test(p.body.replace(/most views on YouTube/g, '')));
});

test('viewers’ choice needs rated films, ranked by the fair score', async () => {
  seed();
  await assert.rejects(ng.pick('week', 'choice'), /5\+ viewer ratings/);
  ST['hq/nolly/rated'] = { items: { film000003: { n: 10, sum: 92 }, film000005: { n: 6, sum: 54 }, film000001: { n: 5, sum: 30 } } };
  const p = await ng.pick('week', 'choice');
  assert.deepEqual(p.list.map(f => f.id), ['film000003', 'film000005', 'film000001']);
  const b = ng.body(p, 'choice', ['Hi.']);
  assert.match(b, /VIEWERS’ CHOICE/); assert.match(b, /⭐ 9\.2\/10 from 10 ratings/);
});

test('Featured Nigerian Businesses in UK box on the guide', () => {
  const h = ng.featuredHtml({ items: [{ slug: 'mama-put', name: 'Mama Put', cat: 'Restaurants', loc: 'Leeds', featured: true }, { slug: 'x', name: 'Not featured' }] });
  assert.match(h, /Featured Nigerian Businesses in UK/); assert.match(h, /\/biz\/mama-put/); assert.ok(!/Not featured/.test(h));
});

test('the article feed never empties because of a Moving-to recommend box (31 Dec 2026 fix)', async () => {
  const ap = require('../netlify/functions/studio-lib/apppub'), ds = require('../netlify/functions/studio-lib/handlers/dirsite');
  const posts = [
    { id: 'a1', kind: 'article', status: 'live', slug: 'moving-to-manchester', title: 'Moving to Manchester as a Nigerian', html: '<p>x</p><div class="at-says">s</div>', publishedAt: '2026-12-30T10:00:00Z', seo: { series: 'moving', place: 'manchester' } },
    { id: 'a2', kind: 'article', status: 'live', slug: 'n', title: 'News', html: '<p>y</p>', category: 'News', publishedAt: '2026-12-31T10:00:00Z' },
    { id: 'e1', kind: 'event', status: 'live', slug: 'ev', title: 'Owambe', eventDate: '2099-02-01', html: '' }];
  ST['hq/app-posts'] = { items: Object.fromEntries(posts.map(x => [x.id, x])) };
  ds._t.data = async () => ({ items: [], cats: new Map(), towns: new Map([['manchester', { slug: 'manchester', name: 'Manchester', list: [{ slug: 'b', name: 'Mama Put', featured: true }] }], ['york', { slug: 'york', name: 'York', list: [] }]]) });
  const f = await ap.publicFeed();
  assert.equal(f.articles.length, 2); assert.equal(f.events.length, 1);
  assert.match(f.articles.find(a => a.slug === 'moving-to-manchester').html, /Recommended Nigerian businesses in Manchester[\s\S]*Mama Put/);
});

test('📣 Discovery: Nollywood posts save their films, and 📝 turns one into the blog with YOUR thumbnail', async (t) => {
  // mid-year: in January "this year" means last year, so films from the last few days wouldn't be in it
  const realNow = Date.now; Date.now = () => Date.UTC(2026, 5, 15, 12); t.after(() => { Date.now = realNow; });
  seed();
  const disc = require('../netlify/functions/studio-lib/discovery');
  const r = await ng.discFilms('top', 'year');
  assert.match(r.title, /^Most Watched Nollywood Movies on YouTube — 20\d\d$/); assert.equal(r.films[0].vid, 'film000001'); assert.ok(!r.films.some(f => /PRAISE/.test(f.name)));
  const all = await ng.discFilms('top', 'all'); assert.match(all.title, /All Time/); assert.equal(all.films[0].vid, 'film000009');
  const part = await disc.save({ kind: 'nolly', nk: 'top', np: 'year', l1: 'Most Watched Nollywood Movies on YouTube — 2026', noPart: true, box: true, bg: 'blur', end: { on: true, t1: 'Find your next Nollywood movie' },
    coverImg: '', items: [{ vid: 'film000003', name: 'Film 3', when: '👁 7K views on YouTube', where: 'Bimbo Ademoye TV' }, { vid: 'film000001', name: 'Film 1' }, { vid: 'film000002', name: 'Film 2' }] });
  const saved = part;
  assert.equal(saved.kind, 'nolly'); assert.equal(saved.nk, 'top'); assert.equal(saved.items[0].vid, 'film000003'); assert.equal(saved.end.t1, 'Find your next Nollywood movie');
  saved.coverImg = await disc.putImg('data:image/png;base64,' + 'A'.repeat(4000));
  const eventsub = require('../netlify/functions/studio-lib/eventsub'); const keep = eventsub.saveImage; let gotCover = ''; eventsub.saveImage = async d => { gotCover = d; return 'ecover999'; };
  const out = await ng.fromDisc(saved, 'me@x');
  eventsub.saveImage = keep;
  const post = SAVED[SAVED.length - 1];
  assert.equal(out.n, 3); assert.match(post.title, /^🏆 Most Watched Nollywood Movies on YouTube — 2026/); assert.equal(post.imgId, 'ecover999'); assert.match(gotCover, /^data:image\/png/);
  assert.ok(post.body.indexOf('🎬 1. Film 3') < post.body.indexOf('🎬 2. Film 1'));   // your order
  assert.equal(post.status, 'hidden'); assert.equal(post.seo.nolly.kind, 'top');
});

test('a Nollywood guide saved before 31 Dec (no label) still gets live film cards, tidy headings and the Featured box', async () => {
  const ap = require('../netlify/functions/studio-lib/apppub'), ds = require('../netlify/functions/studio-lib/handlers/dirsite');
  ds._t.data = async () => ({ items: [{ slug: 'mama-put', name: 'Mama Put', featured: true }], cats: new Map(), towns: new Map() });
  ST['hq/nolly/films'] = { items: { vidOLD00001: { id: 'vidOLD00001', views: 2400000 } } };
  ST['hq/app-posts'] = { items: { o1: { id: 'o1', kind: 'article', status: 'live', slug: 'at-most-watched-nollywood-movies-on-youtube-2026', title: '🏆 Most Watched Nollywood Movies on YouTube — 2026', publishedAt: '2026-12-31T10:00:00Z', seo: { metaTitle: 'x' },
    html: '<p class="at-kicker">🎬 1. A CHILD CALLED STAY STARRING BIMBO ADEMOYE</p><p>▶ Watch on YouTube: <a href="https://www.youtube.com/watch?v=vidOLD00001" target="_blank" rel="noopener">www.youtube.com/watch?v=vidOLD00001</a></p>' } } };
  const a = (await ap.publicFeed()).articles.find(x => x.id === 'o1');
  assert.match(a.html, /<h3>🎬 1\. A Child Called Stay<\/h3>/); assert.match(a.html, /i\.ytimg\.com\/vi\/vidOLD00001\/hqdefault\.jpg/); assert.match(a.html, /👁 2\.4M views on YouTube/); assert.match(a.html, /Featured Nigerian Businesses in UK/);
});

test('🔟 a countdown Discovery post (#10 first) still makes a blog that starts at #1', async () => {
  seed();
  const part = { id: 'cd1test01', kind: 'nolly', nk: 'top', np: 'year', cd: true, l1: 'Most Watched Nollywood Movies on YouTube — 2026', items: [{ vid: 'film000003' }, { vid: 'film000002' }, { vid: 'film000001' }] };
  await ng.fromDisc(part, 'me@x');
  const b = SAVED[SAVED.length - 1].body;
  assert.ok(b.indexOf('🎬 1. Film 1') >= 0 && b.indexOf('🎬 1. Film 1') < b.indexOf('🎬 3. Film 3'));
  assert.equal((await require('../netlify/functions/studio-lib/discovery').save(part)).cd, true);
});
