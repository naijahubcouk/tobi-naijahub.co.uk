'use strict';
// 💬 Public article comments: GET ?slug=<article> → live comments · POST { slug, name, text } → add one
const core = require('../core');
const cm = require('../artcomments');
exports.handler = core.handler(async (ctx) => {
  const ev = ctx.event, q = ev.queryStringParameters || {};
  const json = (o, cache) => ({ statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache || 'no-store', 'X-Content-Type-Options': 'nosniff' }, body: JSON.stringify(o) });
  if (ev.httpMethod === 'GET') return json({ items: await cm.list(String(q.slug || '')) });
  return json(await cm.add(ctx.body || {}, ctx.ip));
}, { allowGet: true, maxBody: 8000 });
