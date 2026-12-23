// 💬 Instagram DM → FAQ carousel: privacy (anonymous unless credited), official sites for sensitive topics, screenshots not kept. AI faked.
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core'); core.getSettings = async () => ({});
const ST = {}; core.setJson = async (k, v) => { ST[k] = v; };
const gen = require('../netlify/functions/studio-lib/generate'); gen.addGlobal = async () => {};
let CALLS = [];
gen.callModel = async (msgs, max, s, opts) => { CALLS.push({ msgs, opts });
  if (CALLS.length % 2 === 1) return { text: JSON.stringify({ isQuestion: true, question: 'Can I change jobs on a Skilled Worker visa? I work at the moment and my number is 07700 900123', details: '2 years in the UK', topic: 'immigration', removed: ['their name', 'employer name'] }) };
  return { text: JSON.stringify({ cover: { heading: 'Can you **change jobs** on a work visa?', body: 'A follower asked 💬 · Auntie answers' }, slides: [{ q: 'Can I change jobs?', a: 'Yes, but your new employer must sponsor you and you must apply to update your visa. Ask @tolu_b or email me@x.com' }, { q: 'What should I check?', a: 'Check your own situation on GOV.UK or with an OISC-registered adviser.' }], caption: 'Switching jobs on a Skilled Worker visa? 👀 DM us your questions!', hashtags: ['NigeriansInUK', '#AuntieTobi', 'UKVisa'], sources: ['https://www.gov.uk/skilled-worker-visa/change-job', 'https://random-blog.com/visa'] }) };
};
const dm = require('../netlify/functions/studio-lib/dmpost');
const PNG = 'data:image/png;base64,' + Buffer.from('fakepng').toString('base64');

test('needs a screenshot or the message', async () => { await assert.rejects(dm.make({}), e => e.code === 'empty'); await assert.rejects(dm.make({ images: ['data:text/html;base64,AAAA'] }), e => e.code === 'bad_image'); });
test('reads the screenshot, keeps the sender anonymous and removes contact details', async () => {
  CALLS = [];
  const r = await dm.make({ images: [PNG], text: '' });
  assert.equal(CALLS[0].msgs[1].content[1].type, 'image_url', 'the screenshot is read by the AI');
  assert.ok(!/07700|me@x\.com|@tolu_b/.test(JSON.stringify(r)), 'no phone, email or @handle on any slide or caption');
  assert.equal(r.slides.length, 2); assert.match(r.cover.heading, /change jobs/);
  assert.deepEqual(r.removed, ['their name', 'employer name']);
  assert.equal(r.hashtags, '#NigeriansInUK #AuntieTobi #UKVisa');
  assert.ok(!/Thank you @/.test(r.caption));
  assert.equal(Object.keys(ST).length, 0, 'nothing (screenshots included) is stored');
});
test('immigration questions are answered from official UK sites only', async () => {
  CALLS = [];
  const r = await dm.make({ text: 'Can I change jobs on my visa?' });
  assert.equal(r.sensitive, true);
  assert.deepEqual(CALLS[1].opts.plugins[0].include_domains.slice(0, 2), ['gov.uk', '*.gov.uk']);
  assert.deepEqual(r.sources, ['https://www.gov.uk/skilled-worker-visa/change-job'], 'non-official sources are dropped');
});
test('credit only when ticked — then only their own @handle stays', async () => {
  const r = await dm.make({ text: 'Can I change jobs on my visa?', credit: true, handle: '@tolu_b' });
  assert.match(r.caption, /^Thank you @tolu_b for asking/); assert.match(JSON.stringify(r.slides), /@tolu_b/); assert.ok(!/me@x\.com/.test(JSON.stringify(r)));
});
