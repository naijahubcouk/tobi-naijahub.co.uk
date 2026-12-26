'use strict';
/*
 * Public feed for the main Auntie Tobi app — /.netlify/functions/app-content
 *   GET  →  { updates: [], articles: [], events: [], at }
 *   GET  ?img=<id>  →  an event flyer (only while its event is live)
 * Only live posts published from Auntie Tobi HQ ("Publish to App"). No sign-in, read only.
 */
const core = require('../core');
const apppub = require('../apppub');
const eventsub = require('../eventsub');

exports.handler = core.handler(async (ctx) => {
  if (ctx.event.httpMethod !== 'GET') throw new core.HttpError(405, 'method_not_allowed');
  const q = ctx.event.queryStringParameters || {};
  if (q.dir) {
    // 🏢 the business directory (managed in HQ) — public fields only
    let items = await require('../bizdir').publicList();
    // 📅 businesses that take bookings get a Book link
    const bm = await require('../booking').listingMap().catch(() => ({}));
    if (Object.keys(bm).length) items = items.map(b => bm[b.slug] ? Object.assign({}, b, { book: bm[b.slug] }) : b);
    return { statusCode: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60, s-maxage=60', 'X-Content-Type-Options': 'nosniff' }, body: JSON.stringify({ items, n: items.length }) };
  }
  if (q.pass) return require('../passpack').publicCfg();   // ⭐ Pass Pack: are the free limits switched on?
  if (q.luq) return require('../lifeukq').publicFix('lifeuk');   // 🇬🇧 HQ fixes to Life in the UK questions
  if (q.drq) return require('../lifeukq').publicFix('drive');   // 🚗 HQ fixes to Driving Theory questions
  if (q.vq) { const qa = require('../quizapp'); return q.vq === 'list' ? qa.publicList(q.bank === 'drive' ? 'drive' : q.bank === 'lifeuk' ? 'lifeuk' : '') : qa.publicPack(q.vq); }   // 📺 video quizzes
  if (q.vqi) return require('../quizapp').serveImg(q.vqi);
  if (q.vqa) return require('../quizapp').serveAudio(q.vqa);
  if (q.listen) return require('../listen').publicIndex(String(q.listen));   // 🎧 Listen mode: which questions have audio
  if (q.la) return require('../listen').serveClip(q.la);
  if (q.evunsub) return require('../eventmail').publicUnsub(q);   // 🎉 unsubscribe link in event organiser emails
  if (q.unsub || q.gone) return require('../outreach').publicPage(q);   // 📧 unsubscribe / remove-my-listing links in outreach emails
  if (q.bimg) return require('../bizimg').serve(q.bimg);   // 🖼 business pictures kept by Auntie Tobi
  const img = q.img;
  if (img) {
    // Pictures of posts made in HQ (live ones, and drafts so HQ and the 📤 business review page can show their cover)
    const live = (await apppub.list()).some(p => (p.imgId && p.imgId === img) || (p.gallery || []).some(g => g.imgId === img));
    const rec = live ? await eventsub.getImage(img) : null;
    const m = rec && /^data:([^;]+);base64,(.*)$/.exec(rec.dataUrl);
    if (!m) throw new core.HttpError(404, 'not_found', 'Not found.');
    return { statusCode: 200, headers: { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' }, body: m[2], isBase64Encoded: true };
  }
  const feed = await apppub.publicFeed();
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=30, s-maxage=30',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(feed),
  };
}, { allowGet: true });
