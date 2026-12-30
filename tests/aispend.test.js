// 🤖 AI spend this month: recorded by tool, grouped for HQ Today, with Video AI's own spend
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; };
core.getSettings = async () => ({ usdToGbp: 0.8, spendWarnGbp: 10 }); core.alert = async () => {}; core.emailAdmins = async () => {};
const gen = require('../netlify/functions/studio-lib/generate'), ai = require('../netlify/functions/studio-lib/aispend');

test('every AI use is added to the month and to its tool; HQ groups them, adds Video AI, and shows what came before the split', async () => {
  const m = core.monthKey(), S = await core.getSettings();
  ST[`usage-global/${m}`] = { count: 0, inTok: 0, outTok: 0, costUsd: 1, runs: 10 };   // £0.80 spent before tools were recorded
  await gen.addGlobal(m, { tool: 'hq-ideas', cost: 0, inTok: 1, outTok: 1, costUsd: 0.5 }, S);
  await gen.addGlobal(m, { tool: 'planner', cost: 0, inTok: 1, outTok: 1, costUsd: 0.25 }, S);
  await gen.addGlobal(m, { tool: 'seo', cost: 0, inTok: 1, outTok: 1, costUsd: 2 }, S);
  await gen.addGlobal(m, { tool: 'caption', cost: 1, inTok: 1, outTok: 1, costUsd: 0.1 }, S);
  await gen.addGlobal(m, { cost: 0, inTok: 1, outTok: 1, costUsd: 0.05 }, S);
  ST[`hq/videoai-spend/${m}`] = { gbp: 3.5 };
  const r = await ai.view();
  assert.equal(r.writing, 3.12); assert.equal(r.video, 3.5); assert.equal(r.total, 6.62); assert.equal(r.uses, 15);
  assert.deepEqual(r.rows.map(x => [x.name, x.gbp, x.n]), [['📝 Blogs, Moving-to guides & app posts', 1.6, 1], ['✨ Weekly ideas & planner', 0.6, 2], ['🏢 Business Studio (members)', 0.08, 1], ['🧩 Other', 0.04, 1]]);
  assert.equal(r.before, 0.8); assert.ok(r.from); assert.equal(r.warnAt, 10);
});

test('every AI spend record in the code names its tool', () => {
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../netlify/functions/studio-lib');
  const bad = fs.readdirSync(dir).filter(f => f.endsWith('.js')).flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(l => /addGlobal\(core\.monthKey\(\), \{/.test(l) && !/tool:/.test(l)).map(l => f));
  assert.deepEqual(bad, []);
});
