'use strict';
/*
 * 📅 Public booking pages — /.netlify/functions/booking (no sign-in; rate-limited)
 *   POST { action: 'page', slug }                              → business, services, open days
 *   POST { action: 'slots', slug, serviceId, date }            → { times }
 *   POST { action: 'book', slug, serviceId, date, time?, client{name,phone,email}, note, guests?, place?, eventTime? } → { ok, when, manage }
 *   POST { action: 'manage', token } / { action: 'cancel', token }   the client's own booking (link in their emails)
 */
const core = require('../core');
const bk = require('../booking');

exports.handler = core.handler(async (ctx) => {
  const { body, ip } = ctx;
  await core.rateLimit('bk-pub', ip || 'x', 400, 60 * 60 * 1000);
  switch (body.action) {
    case 'page': return bk.publicPage(body.slug);
    case 'slots': return bk.publicSlots(body.slug, String(body.serviceId || ''), String(body.date || ''));
    case 'book': return bk.publicBook(body.slug, body, ip);
    case 'manage': return bk.publicManage(String(body.token || ''));
    case 'cancel': return bk.publicCancel(String(body.token || ''), ip);
    default: throw new core.HttpError(400, 'unknown_action', 'Unknown action.');
  }
});
