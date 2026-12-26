// ⭐ Pass Pack switch: off by default, admins switch it on in HQ, the sites read { on } from app-content?pass=1
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; core.getJson = async k => (k in ST ? JSON.parse(JSON.stringify(ST[k])) : null); core.setJson = async (k, v) => { ST[k] = JSON.parse(JSON.stringify(v)); };
const pp = require('../netlify/functions/studio-lib/passpack');

test('off by default, then on, and the public answer only says on/off', async () => {
  assert.equal((await pp.get()).on, false);
  let r = await pp.publicCfg(); assert.deepEqual(JSON.parse(r.body), { on: false });
  await pp.save(true, 'admin@example.com');
  r = await pp.publicCfg(); assert.deepEqual(JSON.parse(r.body), { on: true });
  assert.ok(!/admin@/.test(r.body), 'never shows who changed it');
  assert.equal((await pp.get()).by, 'admin@example.com');
});
