'use strict';
/*
 * ⭐ Pass Pack settings (Life in the UK + Driving Theory practice). Stage 2, Dec 2026.
 * One switch, kept at hq/pass/cfg: { on, at, by }. Off by default = everything free, as before.
 * When on, the test sites and the app apply the free limits (testpass.js): 20 practice questions a day, 1 mock test.
 * HQ: Quiz question review → ⭐ Pass Pack (lq-pass-get / lq-pass-save, admins only).
 * Public: /.netlify/functions/app-content?pass=1 → { on }.
 */
const core = require('./core');
const KEY = 'hq/pass/cfg';

async function get() {
  const c = await core.getJson(KEY).catch(() => null);
  return { on: !!(c && c.on), at: (c && c.at) || '', by: (c && c.by) || '' };
}
async function save(on, by) {
  const c = { on: !!on, at: core.nowIso(), by: String(by || '') };
  await core.setJson(KEY, c);
  return c;
}
async function publicCfg() {
  const c = await get();
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60, s-maxage=60', 'X-Content-Type-Options': 'nosniff' },
    body: JSON.stringify({ on: c.on })
  };
}
module.exports = { get, save, publicCfg };
