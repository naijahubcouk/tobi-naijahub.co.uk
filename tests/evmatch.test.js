'use strict';
// 🎟️ events → Eventbrite: matched links replaced, unmatched flagged, organisers' own links untouched
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
const store = {};
core.getJson = async k => (k in store ? JSON.parse(JSON.stringify(store[k])) : null);
core.setJson = async (k, v) => { store[k] = v; };
core.cas = async (k, fn) => { const v = fn(store[k] ? JSON.parse(JSON.stringify(store[k])) : null); if (v !== undefined) store[k] = v; return v; };
core.getSettings = async () => ({});
const posts = [
  { id: 'a', kind: 'event', status: 'live', title: 'Owambe Night London', eventDate: '2099-02-14', location: 'London', link: 'https://fatsoma.com/e/xyz' },
  { id: 'b', kind: 'event', status: 'live', title: 'Naija Comedy Leeds', eventDate: '2099-03-01', location: 'Leeds', link: 'https://example.com/show' },
  { id: 'c', kind: 'event', status: 'live', title: 'Already EB', eventDate: '2099-03-05', link: 'https://www.eventbrite.co.uk/e/already-eb-tickets-123?aff=x' },
  { id: 'd', kind: 'event', status: 'live', title: 'Organiser Party', eventDate: '2099-03-09', link: 'https://organiser.co.uk/tickets' },
  { id: 'e', kind: 'event', status: 'live', title: 'Date Wrong Gala', eventDate: '2099-04-01', link: '' },
  { id: 'f', kind: 'event', status: 'live', title: 'Old Party', eventDate: '2020-01-01', link: 'https://x.com' },
];
const apppub = require('../netlify/functions/studio-lib/apppub');
apppub.list = async () => posts;
const saved = []; apppub.save = async (raw) => { saved.push(raw); const p = posts.find(x => x.id === raw.id); Object.assign(p, raw); return p; };
require('../netlify/functions/studio-lib/eventsub').list = async () => [{ id: 's1', appId: 'd', status: 'approved' }];
const answers = {
  'Owambe Night London': { url: 'https://www.eventbrite.co.uk/e/owambe-night-london-tickets-555', date: '2099-02-14', why: 'same name and date' },
  'Naija Comedy Leeds': { url: '', why: 'not found' },
  'Date Wrong Gala': { url: 'https://www.eventbrite.com/e/date-wrong-gala-tickets-777', date: '2099-04-02' },
};
require('../netlify/functions/studio-lib/generate').callModel = async (msgs) => { const t = (msgs[1].content.match(/EVENT: (.*)/) || [])[1]; return { text: JSON.stringify(answers[t] || { url: '' }) }; };
require('../netlify/functions/studio-lib/generate').addGlobal = async () => {};
const em = require('../netlify/functions/studio-lib/evmatch');

test('Eventbrite links: recognised and cleaned', () => {
  assert.ok(em.isEB('https://www.eventbrite.co.uk/e/x-tickets-1')); assert.ok(!em.isEB('https://www.eventbrite.co.uk/o/organiser-1')); assert.ok(!em.isEB('https://fatsoma.com/e/x'));
  assert.equal(em.cleanEB('http://eventbrite.com/e/x-tickets-1?aff=ig'), 'https://eventbrite.com/e/x-tickets-1');
});

test('one run: match, flag, leave organisers and Eventbrite links alone, skip past events', async () => {
  const r = await em.tick(10, 60000);
  assert.deepEqual(r, { checked: 3, matched: 1, none: 2 });
  assert.equal(posts[0].link, 'https://www.eventbrite.co.uk/e/owambe-night-london-tickets-555'); assert.equal(posts[0].linkText, 'Get tickets on Eventbrite');
  assert.equal(posts[1].link, 'https://example.com/show');             // not found → untouched, flagged
  assert.equal(posts[3].link, 'https://organiser.co.uk/tickets');      // organiser's own link stays
  assert.equal(posts[4].link, '');                                      // Eventbrite date didn't match → not used
  const s = await em.summary();
  assert.equal(s.items.a.st, 'matched'); assert.equal(s.items.a.old, 'https://fatsoma.com/e/xyz');
  assert.equal(s.items.b.st, 'none'); assert.equal(s.items.c.st, 'eb'); assert.equal(s.items.d.st, 'org'); assert.equal(s.items.e.st, 'none');
  assert.equal(s.items.f, undefined); assert.equal(s.none, 2); assert.equal(s.matched, 1); assert.equal(s.left, 0);
  assert.equal(await em.tick(10, 60000), null);   // nothing left
});

test('HQ buttons: undo a match, remove a link, keep', async () => {
  await em.act('a', 'undo', 'seun@x'); assert.equal(posts[0].link, 'https://fatsoma.com/e/xyz');
  await em.act('b', 'nolink', 'seun@x'); assert.equal(posts[1].link, '');
  const s = await em.act('e', 'keep', 'seun@x'); assert.equal(s.items.e.st, 'kept'); assert.equal(s.none, 1);
});
