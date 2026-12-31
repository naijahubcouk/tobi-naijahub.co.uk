'use strict';
// ⭐ Nollywood ratings (website + app): GET ?id=<film>&v=<device> → score + comments · POST { id, s, name, text, v } → rate it
const core = require('../core');
const nr = require('../nollyrate');
exports.handler = core.handler(async (ctx) => {
  const ev = ctx.event, q = ev.queryStringParameters || {};
  const json = o => ({ statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, body: JSON.stringify(o) });
  if (ev.httpMethod === 'GET') return json(await nr.filmInfo(String(q.id || ''), String(q.v || '')));
  return json(await nr.rateWeb(ctx.body || {}, ctx.ip));
}, { allowGet: true, maxBody: 4000 });
