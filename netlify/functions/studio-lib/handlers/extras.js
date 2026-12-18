'use strict';
/*
 * Free member extras (no AI):
 * POST /.netlify/functions/studio-extras  { action, ... }
 *   idea-add { idea: { kind, text } } / ideas-mine   — members send ideas for Business Studio
 *   nudges                      set-up checklist, lesson for you, money reminders (Today)
 *   prefs-get / prefs-save      weekly email, review link, reminders, hide set-up
 *   reminded { id }             hide a money reminder for 3 days
 *   customers                   customer list built from quotes, invoices and receipts
 *   shop-get / shop-save { shop } / shop-img { itemId, dataUrl } / shop-img-delete { itemId } / shop-publish { on }
 */
const core = require('../core');
const { HttpError, handler } = core;
const prefs = require('../prefs');
const money = require('../money');
const nudges = require('../nudges');
const shop = require('../shop');
const fu = require('../followups');
const benefits = require('../benefits');
const memtodo = require('../memtodo');

const VIEW = new Set(['bizart-list', 'bizart-save', 'bizart-img', 'bizart-gal', 'bizart-undo', 'bk-get', 'bk-list', 'bk-times', 'bk-customers', 'blog-mine', 'blog-preview', 'idea-add', 'ideas-mine', 'dashboard', 'my-data', 'account-delete', 'nudges', 'prefs-get', 'customers', 'shop-get', 'fu-list', 'benefits-mine', 'benefits-seen', 'todo-today', 'todo-mark', 'todo-add', 'todo-def-delete']);
const idOf = v => { const s = String(v || ''); if (!/^[A-Za-z0-9_-]{4,20}$/.test(s)) throw new HttpError(400, 'bad_id', 'Invalid item.'); return s; };

exports.handler = handler(async (ctx) => {
  const { body } = ctx;
  const auth = await core.requireMember(ctx, { level: VIEW.has(body.action) ? 'view' : 'create' });
  const email = auth.sess.email;
  await core.rateLimit('extras', email, 600, 60 * 60 * 1000);
  switch (body.action) {
    case 'nudges': return nudges.forMember(email, auth.access);
    // Ideas for Business Studio (any member, any plan).
    case 'idea-add': {
      await core.rateLimit('idea-add', email, 10, 24 * 60 * 60 * 1000, 'Thank you for all your ideas! Please send more tomorrow.');
      return { idea: await require('../suggestions').add(email, body.idea) };
    }
    case 'ideas-mine': return { ideas: await require('../suggestions').mine(email), kinds: require('../suggestions').KINDS, statuses: require('../suggestions').STATUSES };
    case 'prefs-get': return { prefs: await prefs.get(email), pushId: prefs.pushId(email) };
    case 'prefs-save': return { prefs: await prefs.update(email, body.prefs) };
    case 'reminded': return money.markReminded(email, idOf(body.id));
    case 'customers': return { customers: await money.customers(email), reviewLink: (await prefs.get(email)).reviewLink };
    case 'shop-get': {
      const s = await shop.get(email);
      const pb = core.appOrigin() ? core.pagesBase() : `${siteUrl()}/p/`;
      return { shop: s, url: s.slug ? `${pb}${s.slug}` : '', base: pb };
    }
    case 'shop-save': { const s = await shop.save(email, body.shop); return { shop: s, url: `${core.appOrigin() ? core.pagesBase() : `${siteUrl()}/p/`}${s.slug}` }; }
    case 'shop-img': return { shop: await shop.setImage(email, idOf(body.itemId), body.dataUrl) };
    case 'shop-img-delete': return { shop: await shop.deleteImage(email, idOf(body.itemId)) };
    case 'shop-publish': { const s = await shop.publish(email, !!body.on); return { shop: s, url: `${siteUrl()}/p/${s.slug}` }; }
    // ── Business Club benefits (member view) ──
    case 'benefits-mine': {
      if (!auth.access.membershipActive) return { benefits: null };
      const b = await benefits.getYear(email, auth.member);
      if (body.markSeen) await prefs.markBenefitsSeen(email);
      return { benefits: benefits.forMember(b.yearKey, b.year), membershipExpiresAt: auth.member.membershipExpiresAt };
    }
    // ── 📅 Bookings (any plan: Free gets 2 to try, Club / Plus / Pro 100 a month) ──
    case 'bk-plan-buy': case 'bk-plan-renew': case 'bk-plan-change': case 'bk-plan-refresh': {
      const bp = require('../bookplan');
      if (body.action === 'bk-plan-buy') { await core.rateLimit('bk-buy', email, 10, 60 * 60 * 1000); return { url: await bp.startCheckout(email, String(body.plan || '')) }; }
      if (body.action === 'bk-plan-renew') await bp.setRenew(email, !!body.renew);
      else if (body.action === 'bk-plan-change') await bp.change(email, String(body.plan || ''));
      else { const m = await core.getMember(email); if (m && m.stripeCustomerId) await bp.sync(m.stripeCustomerId).catch(() => {}); }
      return require('../booking').overview(email);
    }
    case 'bk-get': case 'bk-save': case 'bk-list': case 'bk-times': case 'bk-add': case 'bk-update': case 'bk-remove': case 'bk-customers': {
      const bk = require('../booking');
      if (body.action === 'bk-get') return bk.overview(email);
      if (body.action === 'bk-save') { await bk.saveCfg(email, body.cfg); return bk.overview(email); }
      if (body.action === 'bk-list') return bk.list(email, String(body.from || ''), String(body.to || ''));
      if (body.action === 'bk-times') return bk.freeTimes(email, String(body.serviceId || ''), String(body.date || ''), String(body.except || ''));
      if (body.action === 'bk-add') return bk.addByBusiness(email, auth.access, body.appt, !!body.email);
      if (body.action === 'bk-update') return bk.update(email, idOf(body.id), body.change, !!body.email);
      if (body.action === 'bk-remove') return bk.remove(email, idOf(body.id));
      return bk.customers(email);
    }
    // ── ✍️ Business Club blog posts (members write, Auntie Tobi reviews in HQ) ──
    // ── 📝 Articles Auntie Tobi wrote about their business — the owner edits them here, live straight away ──
    case 'bizart-list': case 'bizart-save': case 'bizart-img': case 'bizart-gal': case 'bizart-undo': {
      const sb = require('../seoblog');
      if (body.action === 'bizart-list') return sb.ownerList(email);
      if (body.action === 'bizart-save') return sb.ownerSave(email, String(body.id || ''), body.post || {});
      if (body.action === 'bizart-undo') return sb.ownerUndo(email, String(body.id || ''));
      await core.rateLimit('bizart-img', email, 30, 24 * 60 * 60 * 1000, 'That’s a lot of pictures today — please try again tomorrow.');
      if (body.action === 'bizart-img') return sb.ownerImg(email, String(body.id || ''), String(body.dataUrl || ''));
      return sb.ownerGal(email, String(body.id || ''), String(body.op || ''), body.raw || {});
    }
    case 'blog-mine': case 'blog-save': case 'blog-submit': case 'blog-delete': case 'blog-img': case 'blog-preview': {
      if (!auth.access.membershipActive) throw new HttpError(403, 'club_only', 'Writing for the Auntie Tobi blog is part of the Business Club.');
      const mb = require('../memblog');
      if (body.action === 'blog-mine') return mb.mine(email);
      if (body.action === 'blog-preview') return { html: require('../apppub').toHtml(mb.articleBody(mb.cleanPost(body.post))) };
      if (body.action === 'blog-save') return mb.save(email, body.post);
      if (body.action === 'blog-submit') return mb.submit(email, idOf(body.id));
      if (body.action === 'blog-delete') return mb.removeDraft(email, idOf(body.id));
      await core.rateLimit('blog-img', email, 20, 24 * 60 * 60 * 1000, 'That’s a lot of pictures today — please try again tomorrow.');
      return { imgId: await require('../eventsub').saveImage(body.dataUrl) };
    }
    case 'verify-request': {
      if (!auth.access.membershipActive) throw new HttpError(403, 'club_only', 'Verification is part of the Auntie Tobi Business Club.');
      await core.rateLimit('verify-req', email, 5, 24 * 60 * 60 * 1000, 'Please wait a little before sending this again.');
      const number = require('../market').chNumber(body.companiesHouse);
      const r = await benefits.requestVerify(email, auth.member, number);
      const profile = await core.getJson(`profiles/${core.enc(email)}`);
      const biz = (profile && profile.businessName) || email;
      await core.alert('verify_request', `Verification request: ${biz} — Companies House ${number}`, { email, number });
      await core.emailAdmins(`Verification request: ${biz}`, `${biz} (${email}) asked to be verified.\n\nCompanies House number: ${number}\nCheck it: https://find-and-update.company-information.service.gov.uk/company/${number}\n\nAnswer it in Business Studio Admin → Benefits → Verification requests.`);
      await core.audit(email, 'verify_request', { number });
      return { benefits: benefits.forMember(r.yearKey, r.year) };
    }
    // ── My to-do list ──
    case 'todo-today': return memtodo.refresh(email, auth.member, auth.access, { full: !!body.full });
    case 'todo-mark': return { item: await memtodo.mark(email, auth.member, String(body.key || '').slice(0, 200), String(body.how || '')) };
    case 'todo-add': return { def: await memtodo.addDef(email, body.task) };
    case 'todo-add-many': return { n: await memtodo.addMany(email, body.tasks) };
    case 'todo-priority': return memtodo.setPriority(email, String(body.id || '').slice(0, 30), !!body.on);
    case 'dashboard': return dashboard(email, auth);
    case 'my-data': { await core.rateLimit('my-data', email, 10, 60 * 60 * 1000); return { data: await require('../account').exportData(email) }; }
    case 'account-delete': {
      if (String(body.confirm || '').trim().toUpperCase() !== 'DELETE') throw new HttpError(400, 'confirm', 'Type DELETE to confirm.');
      core.requireFresh(auth, core.SESSION.freshBillingMs);
      const r = await require('../account').deleteAccount(email);
      await core.del(auth.sessKey).catch(() => {});
      ctx.cookiesOut.push(core.clearCookie(core.COOKIE_MEMBER));
      return { ok: true, deleted: r.deleted };
    }
    case 'todo-def-delete': { await memtodo.deleteDef(email, String(body.id || '')); return { ok: true }; }
    case 'benefits-seen': {
      await prefs.markBenefitsSeen(email);
      return { ok: true };
    }
    case 'priority-done': {
      if (!auth.access.membershipActive) throw new HttpError(403, 'club_only', 'This is part of Business Club membership.');
      const r = await benefits.setPriorityDone(email, auth.member, body.index, !!body.done);
      return { prioritiesDone: r.year.prioritiesDone };
    }
    // ── Follow-ups ──
    case 'fu-list': return { ...(await fu.list(email)), reviewLink: (await prefs.get(email)).reviewLink };
    case 'fu-add': return { item: await fu.add(email, body.item) };
    case 'fu-update': return { item: await fu.update(email, idOf(body.id), body.patch) };
    case 'fu-sent': return { item: await fu.sent(email, idOf(body.id), ['fu1', 'fu2', 'checkback', 'thanks', 'keep'].includes(body.kind) ? body.kind : '') };
    case 'fu-stage': return { item: await fu.setStage(email, idOf(body.id), String(body.stage || ''), { checkBackAt: body.checkBackAt, quoteId: body.quoteId, value: body.value, amount: body.amount, recordSale: body.recordSale }) };
    case 'fu-snooze': return { item: await fu.snooze(email, idOf(body.id), body.days) };
    case 'fu-delete': await fu.remove(email, idOf(body.id)); return { ok: true };
    case 'fu-defaults': return { defaults: await fu.saveDefaults(email, body.defaults) };
    default: throw new HttpError(400, 'unknown_action', 'Unknown action.');
  }
}, { maxBody: 300 * 1024 });

// My Business Today: the numbers at the top of Today. Everything is the member's own data.
async function dashboard(email, auth) {
  const growth = require('../growth');
  const day = core.dayKey();
  const addDays = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const [fl, td, cal, docs] = await Promise.all([
    fu.list(email),
    memtodo.refresh(email, auth.member, auth.access).catch(() => null),
    growth.listCalendar(email).catch(() => []),
    money.list(email).catch(() => ({ docs: [] })),
  ]);
  const weekAgo = addDays(day, -6), weekAhead = addDays(day, 6);
  const plannedWeek = cal.filter(i => i.date >= day && i.date <= weekAhead && i.status !== 'posted' && i.status !== 'done');
  return {
    today: day,
    followupsDue: fl.due.length,
    tasksToday: td ? td.counts.today + td.counts.overdue : 0,
    tasksOverdue: td ? td.counts.overdue : 0,
    postsToday: plannedWeek.filter(i => i.date === day).length,
    postsWeek: plannedWeek.length,
    newEnquiries: fl.items.filter(i => core.dayKey(new Date(i.createdAt)) >= weekAgo).length,
    pipeline: fl.pipeline,
    unpaidInvoices: ((docs && docs.docs) || []).filter(d => d.type === 'invoice' && (d.status === 'sent' || d.status === 'overdue')).length,
  };
}

function siteUrl() { return String(core.env('STUDIO_SITE_URL', process.env.URL || 'https://www.auntietobi.co.uk')).replace(/\/$/, ''); }
exports.siteUrl = siteUrl;
