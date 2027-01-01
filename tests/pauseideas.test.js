'use strict';
// ⏹️ "stop automated ideas": scheduled prompts that add ideas to the Board/Calendar are paused once; chat-only ones keep running
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
const store = {};
core.getJson = async k => (k in store ? JSON.parse(JSON.stringify(store[k])) : null);
core.setJson = async (k, v) => { store[k] = v; };
core.cas = async (k, fn) => { const v = fn(store[k] ? JSON.parse(JSON.stringify(store[k])) : null); if (v !== undefined) store[k] = v; return v; };
const sched = require('../netlify/functions/studio-lib/asksched');
const ideas = require('../netlify/functions/studio-lib/ideas');

test('board and calendar schedules are paused, chat ones are not, and it only happens once', async () => {
  const crypto = require('crypto'), H = e => crypto.createHash('sha256').update(String(e).toLowerCase()).digest('hex').slice(0, 24);
  const email = 'seun@example.com';
  // find the key the module really uses
  const before = Object.keys(store).length;
  await sched.save(email, { name: 'Jobs to Board', prompt: 'Find jobs', freq: 'daily', time: '08:00', dest: 'board' }).catch(() => {});
  let key = Object.keys(store).find(k => /\/sched$/.test(k));
  if (!key) { key = `hq/chat/${H(email)}/sched`; }
  store[key] = { items: [{ id: 'a', name: 'Jobs to Board', dest: 'board', next: '2027-01-02T08:00:00Z' }, { id: 'b', name: 'News chat', dest: 'chat', next: '2027-01-02T07:00:00Z' }, { id: 'c', name: 'Plan', dest: 'calendar', next: '2027-01-02T09:00:00Z' }] };
  store['hq/chat/sched-index'] = { items: [{ email, id: 'a', next: 'x' }, { email, id: 'b', next: 'y' }, { email, id: 'c', next: 'z' }] };
  const r = await sched.pauseIdeasOnce();
  assert.deepEqual(r, { paused: 2 });
  const items = store[key].items;
  assert.equal(items.find(i => i.id === 'a').paused, true); assert.equal(items.find(i => i.id === 'c').paused, true);
  assert.ok(!items.find(i => i.id === 'b').paused);
  assert.deepEqual(store['hq/chat/sched-index'].items.filter(i => i.paused).map(i => i.id).sort(), ['a', 'c']);
  assert.equal(await sched.pauseIdeasOnce(), null);   // once only — anything she resumes stays resumed
});

test('the Weekly ideas 6am writer never starts', async () => { assert.equal(await ideas.autoTick(), null); });
