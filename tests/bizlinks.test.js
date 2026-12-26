// 🏪 Business articles already posted get a directory section (find / list free / feature via Business Club) — once.
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { ST[k] = cl(fn(cl(ST[k]))); return ST[k]; };
const apppub = require('../netlify/functions/studio-lib/apppub');
let POSTS = []; const SAVED = [];
apppub.list = async () => POSTS;
apppub.save = async (raw, by) => { SAVED.push({ raw, by }); const p = POSTS.find(x => x.id === raw.id); Object.assign(p, { body: raw.body }); return p; };
const sb = require('../netlify/functions/studio-lib/seoblog');
const A = (id, title, category, body, extra) => ({ id, kind: 'article', title, category, body, status: 'live', rv: '2026-12-01', ...(extra || {}) });

test('only business articles without the links are updated, and only once', async () => {
  POSTS = [
    A('a1', 'How to Start a Small Business in the UK as a Nigerian', 'Money', 'Intro.\n\n**Register with HMRC**\nDo it early.\n\n💚 Auntie Tobi Says\nYou can do this.'),
    A('a2', 'Side hustle ideas', 'Business', 'Ideas here.'),
    A('a3', 'Jollof rice recipe', 'Food', 'Cook it.'),
    A('a4', 'Business spotlight: Abbystore', 'Business', 'About them.', { seo: { biz: 'abbystore' } }),
    A('a5', 'New business rates rules', 'News', 'News.'),
    A('a6', 'Freelance tips', 'Jobs', 'Already done: https://auntietobi.co.uk/add-business'),
    { id: 'e1', kind: 'event', title: 'Business meetup', body: 'Come.' }];
  const r = await sb.bizLinksOnce();
  assert.deepEqual(r, { bizLinks: 2 });
  assert.deepEqual(SAVED.map(s => s.raw.id), ['a1', 'a2']);
  assert.equal(SAVED[0].raw.reviewed, true, 'keeps its ✅ reviewed state');
  const b = POSTS[0].body;
  assert.match(b, /\/directory/); assert.match(b, /\/add-business/); assert.match(b, /\/business-club/);
  assert.ok(b.indexOf('Get found by Nigerians') < b.indexOf('💚 Auntie Tobi Says'), 'goes before the closing Auntie Tobi Says box');
  assert.ok(b.startsWith('Intro.\n\n**Register with HMRC**\nDo it early.'), 'the rest of the article is untouched');
  assert.equal(await sb.bizLinksOnce(), null, 'never runs twice');
  assert.equal(SAVED.length, 2);
});

test('renders as links on the page', () => {
  const html = apppub.toHtml(sb.withBizSection('Intro.'));
  assert.match(html, /<a href="https:\/\/[^"]+\/add-business"/); assert.match(html, /<a href="https:\/\/[^"]+\/business-club"/);
  console.log(html.replace(/></g, '>\n<'));
});
