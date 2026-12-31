// 🔗 /links — search, ⭐ Featured businesses BEFORE Explore, the grid, popular right now, business band
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core'); core.getJson = async () => null; core.siteBase = () => 'https://auntietobi.co.uk';
const ds = require('../netlify/functions/studio-lib/handlers/dirsite'), ap = require('../netlify/functions/studio-lib/apppub'), nl = require('../netlify/functions/studio-lib/nolly');
test('the links page', async () => {
  ds._t.data = async () => ({ items: [{ slug: 'mama-put', name: 'Mama Put', cat: 'Caterers', loc: 'Leeds', featured: true }, { slug: 'x', name: 'Not featured' }], cats: new Map([['caterers', { slug: 'caterers', name: 'Caterers', list: [1, 2] }]]), towns: new Map() });
  ap.publicFeed = async () => ({ events: [{ slug: 'e', title: 'Owambe', eventDate: '2099-01-10', location: 'The Hall, 2 Mill Rd, Birmingham B1 2AB' }], articles: [{ slug: 'a', title: 'A guide', publishedAt: '2026-12-31T10:00:00Z' }, { slug: 'n', title: 'Big UK news', category: 'News', publishedAt: '2026-12-30T10:00:00Z' }] });
  require('../netlify/functions/studio-lib/market').feed = async () => [{ id: 'm1', name: 'Ankara tote bag', price: '£25', business: 'Adire Lagos', url: '/marketplace/m1', img: '' }];
  nl.homeList = async () => ({ week: [{ id: 'v', name: 'Love In Lagos', img: 'https://i.ytimg.com/x.jpg' }], month: [] });
  const h = await require('../netlify/functions/studio-lib/handlers/linkspage')._t.page();
  assert.ok(h.indexOf('Featured businesses') > 0 && h.indexOf('Featured businesses') < h.indexOf('>Explore<'));
  assert.match(h, /\/biz\/mama-put/); assert.ok(!/Not featured/.test(h));
  assert.ok(h.indexOf('From the Marketplace') > h.indexOf('Featured businesses') && h.indexOf('From the Marketplace') < h.indexOf('>Explore<')); assert.match(h, /Ankara tote bag/);
  assert.match(h, /aria-label="Menu"/); assert.ok(!/Get the app<\/a><\/div>\s*<h1/.test(h)); assert.ok(!/Own a Nigerian business/.test(h)); assert.ok(!/type="submit"/.test(h));
  assert.ok(h.indexOf('>Latest<') < h.indexOf('>Explore<'));
  assert.match(h, /I run a Nigerian Business in UK/); assert.match(h, /Install the App/); assert.ok(!/Popular right now/.test(h)); assert.match(h, />Latest</); assert.match(h, /Big UK news/);
  assert.ok(h.indexOf('Upcoming events') > h.indexOf('Featured businesses') && h.indexOf('Upcoming events') < h.indexOf('From the Marketplace')); assert.match(h, /Stay in the loop/); assert.match(h, /\/event-promotion/);
  assert.ok(!/role="search"/.test(h)); assert.match(h, /What do you need in the UK\?/); assert.match(h, /wa\.me\/447594674940/); assert.match(h, /links-page\.js/); assert.match(h, /📍 Birmingham/); assert.match(h, /Love In Lagos/); assert.match(h, /\/add-business/);
  assert.ok(!/jobs/i.test(h));   // Auntie Tobi has no jobs section
});
