// 🏪 Business articles: the directory box on the page is enough — the repeated text section comes back out (once), and is never added.
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { ST[k] = cl(fn(cl(ST[k]))); return ST[k]; };
const apppub = require('../netlify/functions/studio-lib/apppub');
let POSTS = []; const SAVED = [];
apppub.list = async () => POSTS;
apppub.save = async (raw) => { SAVED.push(raw); Object.assign(POSTS.find(x => x.id === raw.id), { body: raw.body }); };
const sb = require('../netlify/functions/studio-lib/seoblog');
const ORIG = 'Intro.\n\n**Register with HMRC**\nDo it early.\n\n💚 Auntie Tobi Says\nYou can do this.';

test('takes the section back out, exactly restoring the article; never adds it; runs once', async () => {
  const withIt = sb.withBizSection(ORIG);
  assert.notEqual(withIt, ORIG);
  POSTS = [{ id: 'a1', kind: 'article', title: 'How to Start a Small Business in the UK as a Nigerian', category: 'Money', body: withIt, rv: 'x' },
    { id: 'a2', kind: 'article', title: 'Side hustle ideas', category: 'Business', body: 'Ideas.' },
    { id: 'a3', kind: 'article', title: 'Ends with it', category: 'Business', body: sb.withBizSection('Only text.') }];
  assert.deepEqual(await sb.bizLinksOnce(), { bizLinksRemoved: 2 });
  assert.equal(POSTS[0].body, ORIG); assert.equal(POSTS[2].body, 'Only text.'); assert.equal(POSTS[1].body, 'Ideas.');
  assert.equal(SAVED[0].reviewed, true);
  assert.ok(ST['hq/seo/bizlinks-v1'], 'the add step is switched off');
  assert.equal(await sb.bizLinksOnce(), null);
});
