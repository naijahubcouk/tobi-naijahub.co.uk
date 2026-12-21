// Run: node --test tests/   (no installs needed)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const ps = require('../netlify/functions/studio-lib/pubspec.js');
const NOW = Date.parse('2026-12-21T12:00:00Z');
const good = () => ps.clean({ platforms: ['instagram', 'facebook'], date: '2026-12-24', time: '19:00', caption: 'Christmas jollof tips for your family', hashtags: ['NaijaInUK', '#Jollof'], media: [{ kind: 'image', ref: 'iabc1234' }], approved: true });
const card = { status: 'scheduled' };

test('a complete, approved, future card is ready', () => { const r = ps.check(good(), card, NOW); assert.equal(r.ready, true, r.missing.join('; ')); });
test('missing items are listed clearly', () => {
  const r = ps.check(ps.clean({ platforms: [], date: '', caption: '' }), { status: 'ready' }, NOW);
  for (const m of ['Scheduled', 'platform', 'date and time', 'caption', 'Publish exactly like this']) assert.ok(r.missing.some(x => x.includes(m)), 'expected: ' + m);
  assert.equal(r.ready, false);
});
test('media is required for Instagram/Facebook', () => { const s = ps.clean({ media: [] }, good()); assert.ok(ps.check(s, card, NOW).missing.some(m => /media/.test(m))); });
test('past date/time (UK time) is refused', () => { const s = ps.clean({ date: '2026-12-21', time: '11:59' }, good()); assert.ok(ps.check(s, card, NOW).missing.some(m => /future/.test(m))); });
test('London time handles summer time (BST)', () => { assert.equal(new Date(ps.londonMs('2027-07-01', '19:00')).toISOString(), '2027-07-01T18:00:00.000Z'); assert.equal(new Date(ps.londonMs('2027-01-10', '19:00')).toISOString(), '2027-01-10T19:00:00.000Z'); });
test('default time is 19:00', () => { assert.equal(ps.clean({}).time, '19:00'); });
test('caption limits warn and are never cut', () => {
  const long = 'a'.repeat(1100), s = ps.clean({ caption: long }, good());
  const r = ps.check(s, card, NOW);
  assert.ok(r.warnings.some(w => /Facebook Page text is .* over the 1024 limit/.test(w)));
  assert.equal(s.caption.length, 1100, 'caption must not be truncated');
  assert.equal(r.ready, false);
});
test('Threads limit 500 counts hashtags; a separate Threads version fixes it', () => {
  let s = ps.clean({ platforms: ['threads'], caption: 'b'.repeat(495), hashtags: ['#one', '#two'] }, good());
  assert.ok(ps.check(s, card, NOW).warnings.some(w => /Threads text/.test(w)));
  s = ps.clean({ captions: { threads: 'Short Threads version' } }, s);
  assert.ok(!ps.check(s, card, NOW).warnings.some(w => /Threads text/.test(w)));
});
test('music needs a mode; reminder mode is labelled honestly', () => {
  let s = ps.clean({ music: { title: 'Calm Down', artist: 'Rema' } }, good());
  assert.ok(ps.check(s, card, NOW).missing.some(m => /music/.test(m)));
  s = ps.clean({ music: { title: 'Calm Down', artist: 'Rema', mode: 'reminder', start: '0:42' }, approved: true }, s);
  const r = ps.check(s, card, NOW);
  assert.equal(r.ready, true, r.missing.join('; '));
  assert.ok(r.warnings.some(w => /can’t be added automatically/.test(w)));
});
test('changing anything after approval takes the approval tick off', () => {
  const s = ps.clean({ caption: 'Changed caption' }, good());
  assert.equal(s.approved, false);
  const same = ps.clean({ hashtags: ['#NaijaInUK', '#Jollof'] }, good());
  assert.equal(same.approved, true);
});
test('WhatsApp Channel copy has no hashtags and includes the link', () => {
  const s = ps.clean({ platforms: ['whatsapp'], link: 'https://auntietobi.co.uk/articles/x', captions: { whatsapp: 'Hello channel' } }, good());
  const t = ps.textFor(s, 'whatsapp'); assert.ok(!/#/.test(t)); assert.ok(t.endsWith('https://auntietobi.co.uk/articles/x'));
});
test('Notes block round-trip', () => {
  const s = ps.clean({ platforms: ['instagram', 'facebook', 'threads'], date: '2027-01-05', time: '08:30', music: { title: 'Essence', artist: 'Wizkid', link: 'https://www.instagram.com/reels/audio/123', start: '1:05', mode: 'reminder' }, tags: ['@abbystore'], collabs: ['@favour'], location: 'Derby', firstComment: 'Link in bio', approved: true }, good());
  const back = ps.clean(ps.fromNotes(ps.toNotes(s)), good());
  for (const k of ['platforms', 'date', 'time', 'location', 'firstComment', 'approved']) assert.deepEqual(back[k], s[k], k);
  assert.deepEqual(back.music, s.music); assert.deepEqual(back.tags, s.tags); assert.deepEqual(back.collabs, s.collabs);
});
test('duplicate guard: similar caption published on the same platform in the last 14 days', () => {
  const pub = Object.assign(good(), { status: { instagram: { state: 'published', at: '2026-12-15T19:00:00Z', url: 'https://instagram.com/p/x' } } });
  assert.equal(ps.duplicates(good(), [{ id: 'c1', spec: pub }], NOW).length, 1);
  const old = Object.assign(good(), { status: { instagram: { state: 'published', at: '2026-11-01T19:00:00Z' } } });
  assert.equal(ps.duplicates(good(), [{ id: 'c1', spec: old }], NOW).length, 0);
});
test('bad media references, handles and links are dropped', () => {
  const s = ps.clean({ media: [{ kind: 'image', ref: '../etc' }, { kind: 'video', ref: 'n0123456789ab' }], tags: ['@ok_name', 'bad name!'], link: 'javascript:alert(1)' });
  assert.deepEqual(s.media.map(m => m.ref), ['n0123456789ab']); assert.deepEqual(s.tags, ['@ok_name']); assert.equal(s.link, '');
});
