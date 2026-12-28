'use strict';
/*
 * Business Studio admin API. Admins sign in with an emailed code; only addresses listed in
 * the STUDIO_ADMIN_EMAILS environment variable can. Admins manage accounts directly —
 * there is deliberately no "log in as member" feature.
 * POST /.netlify/functions/studio-admin  { action, ... }
 */
const core = require('../core');
const { HttpError, handler, requireEmail, rateLimit, enc, cas, getJson, cleanText } = core;
const gen = require('../generate');
const stripe = require('../stripe');
const growth = require('../growth');
const resources = require('../resources');
const benefits = require('../benefits');
const notify = require('../notify');
const market = require('../market');
const todo = require('../todo');
const directory = require('../directory');
const invites = require('../invites');
const links = require('../listinglinks');
const webcheck = require('../websitecheck');
const messages = require('../messages');

// Instagram for a member: their Business Studio profile → one you added in Admin → their Auntie Tobi listing.
const igClean = v => String(v || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
async function igOf(event, email, profile) {
  const fromProfile = igClean(profile && profile.instagram);
  const igDoubtful = profile && ((profile.igSource === 'website' && !webcheck.trusted(profile)) || (profile.igSource === 'listing' && !links.trusted(profile)));
  if (fromProfile && !igDoubtful) return { handle: fromProfile, source: 'profile' };
  const saved = await getJson(`admin-ig/${enc(email)}`);
  if (saved && saved.handle) return { handle: saved.handle, source: 'admin' };
  let b = null;
  try { b = (profile && profile.listingSlug && links.trusted(profile) ? await directory.bySlug(event, profile.listingSlug) : null) || await directory.byEmail(event, email); } catch (e) { /* directory unavailable */ }
  const fromListing = igClean(b && b.ig);
  return fromListing ? { handle: fromListing, source: 'listing' } : null;
}
function siteUrl() { return String(core.env('STUDIO_SITE_URL', process.env.URL || 'https://auntietobi.co.uk')).replace(/\/$/, ''); }

// Business Club status. 'none' = not a Club member (e.g. Business Studio Pro-only customer).
const STATUSES = ['pending', 'active', 'inactive', 'none'];

async function mapLimit(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

// Credit packs from Admin: up to 4, each £1–£500 for 10–100,000 credits.
function cleanPacks(raw) {
  const list = (Array.isArray(raw) ? raw : []).slice(0, 4).map((p, i) => ({ id: `p${Math.round(Number(p && p.credits))}`, credits: Math.round(Number(p && p.credits)), pence: Math.round(Number(p && p.pence)) }));
  for (const p of list) if (!(p.credits >= 10 && p.credits <= 100000 && p.pence >= 100 && p.pence <= 50000)) throw new HttpError(400, 'invalid', 'Each pack needs 10–100,000 credits and a price from £1 to £500.');
  if (new Set(list.map(p => p.id)).size !== list.length) throw new HttpError(400, 'invalid', 'Two packs have the same number of credits.');
  if (!list.length) throw new HttpError(400, 'invalid', 'Add at least one pack (or switch top-ups off).');
  return list;
}

function prevMonth(m) { const [y, mo] = m.split('-').map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`; }

async function allMembers() {
  const keys = await core.listKeys('members/');
  const list = await mapLimit(keys, 10, k => getJson(k));
  return list.filter(Boolean);
}
// 🏠 Auntie Tobi's own accounts (admins, @auntietobi.co.uk, anyone named "Auntie Tobi") are not Business Club members:
// they're left out of the members list, benefits and the daily to-do list.
function isTobiAccount(m, profile) {
  const admins = core.adminEmails().map(e => String(e).toLowerCase()), email = String((m && m.email) || '').toLowerCase();
  if (admins.includes(email) || /@auntietobi\.co\.uk$/i.test(email)) return true;
  return /auntie\s*tobi/i.test(`${(m && m.name) || ''} ${(profile && profile.businessName) || ''}`.replace(/_/g, ' '));
}
async function clubMembers() { return (await allMembers()).filter(m => !isTobiAccount(m)); }

function validDate(d) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !isNaN(Date.parse(d));
}

function monthOk(m) { return /^\d{4}-\d{2}$/.test(String(m || '')); }

function memberType(m, acc) {
  if (acc.membershipActive && acc.powerActive) return 'both';
  if (acc.powerActive) return 'ai_power';
  if (acc.membershipActive) return 'club';
  if (acc.free) return 'free';
  return 'none';
}
// Short plan name for Admin lists: Free / Club / Pro / Plus (Club + add-on shows the add-on).
function planName(a) { return a.tier === 'plus' ? 'Plus' : a.tier === 'pro' ? 'Pro' : a.membershipActive ? 'Club' : a.free ? 'Free' : a.readOnly ? 'Read-only' : 'Ended'; }

function summarizeMember(m, settings, monthUsage, todayUsage) {
  const acc = core.access(m, settings);
  return {
    email: m.email, name: m.name || '', status: m.status, membershipExpiresAt: m.membershipExpiresAt || null,
    notes: m.notes || '', allowanceOverride: Number.isInteger(m.allowanceOverride) ? m.allowanceOverride : null,
    createdAt: m.createdAt, lastLoginAt: m.lastLoginAt || null,
    membershipActive: acc.membershipActive, powerActive: acc.powerActive, readOnly: acc.readOnly,
    blocked: !!m.blocked, type: memberType(m, acc), plan: acc.plan, tier: acc.tier, free: acc.free, limit: acc.limit, source: m.source || 'admin',
    addon: m.addon || null, stripeCustomerId: m.stripeCustomerId || null,
    bkPlan: m.bkPlan || null, bkGrant: m.bkGrant || null, bookings: require('../bookplan').planFor(m).plan,
    today: { used: todayUsage ? todayUsage.used : 0 },
    usage: monthUsage ? { used: monthUsage.used, runs: monthUsage.runs, costUsd: monthUsage.costUsd, byTool: monthUsage.byTool } : { used: 0, runs: 0, costUsd: 0, byTool: {} },
  };
}

async function saveMember(actor, raw, isNew) {
  const email = requireEmail(raw.email);
  let before = null;
  const saved = await cas(`members/${enc(email)}`, cur => {
    if (isNew && cur) throw new HttpError(409, 'exists', 'That member already exists — edit them instead.');
    if (!isNew && !cur) throw new HttpError(404, 'not_found', 'Member not found.');
    before = cur;
    const m = cur ? { ...cur } : { email, createdAt: core.nowIso(), sessionEpoch: 0, addon: null };
    if (raw.name !== undefined) m.name = cleanText(raw.name, 80);
    if (raw.notes !== undefined) m.notes = cleanText(raw.notes, 500);
    if (raw.status !== undefined) {
      if (!STATUSES.includes(raw.status)) throw new HttpError(400, 'invalid', 'Invalid status.');
      m.status = raw.status;
    }
    if (raw.membershipExpiresAt !== undefined) {
      if (raw.membershipExpiresAt && !validDate(raw.membershipExpiresAt)) throw new HttpError(400, 'invalid', 'Expiry must be a date.');
      m.membershipExpiresAt = raw.membershipExpiresAt || null;
    }
    if (raw.allowanceOverride !== undefined) {
      const v = raw.allowanceOverride === null || raw.allowanceOverride === '' ? null : Number(raw.allowanceOverride);
      if (v !== null && (!Number.isInteger(v) || v < 0 || v > 5000)) throw new HttpError(400, 'invalid', 'Allowance override must be a whole number 0–5000, or blank.');
      m.allowanceOverride = v;
    }
    if (raw.blocked !== undefined) m.blocked = !!raw.blocked;
    // 📅 give a Bookings plan for free (12 months), or take it away
    if (raw.bkGrant !== undefined) {
      if (raw.bkGrant === '' || raw.bkGrant === null) m.bkGrant = null;
      else if (raw.bkGrant === '100' || raw.bkGrant === 'unl') { if (!m.bkGrant || m.bkGrant.plan !== raw.bkGrant || Date.parse(m.bkGrant.until) < Date.now()) m.bkGrant = { plan: raw.bkGrant, until: new Date(Date.now() + 365 * 864e5).toISOString(), by: actor }; }
      else throw new HttpError(400, 'invalid', 'Invalid Bookings plan.');
    }
    if (!m.status) m.status = 'pending';
    m.updatedAt = core.nowIso();
    return m;
  });
  await core.audit(actor, isNew ? 'member_add' : 'member_update', { email, status: saved.status, expires: saved.membershipExpiresAt, override: saved.allowanceOverride });

  // Business Studio Pro is independent of Business Club. Only blocking an account stops its renewal.
  const newlyBlocked = saved.blocked && !(before && before.blocked);
  if (newlyBlocked) {
    await cas(`members/${enc(email)}`, cur => ({ ...cur, sessionEpoch: (cur.sessionEpoch || 0) + 1 }));
    if (saved.stripeCustomerId && saved.addon && core.LIVE_SUB_STATUSES.includes(saved.addon.status) && core.env('STRIPE_SECRET_KEY')) {
      try { await stripe.syncCustomer(saved.stripeCustomerId); }
      catch (e) { await core.alert('stripe_block_failed', 'Account blocked but Business Studio Pro renewal could not be stopped — check Stripe', { email }); }
    }
  }
  return saved;
}

async function notifyBenefit(email, kind) {
  const what = { stories: 'shared your business on her Story', reposts: 'reposted your post/Reel', reels: 'reposted your post/Reel', discovery: 'featured your business', collabs: 'did a collab with you', spots: 'featured your business in a Spotlight / collab' }[kind];
  if (what) await notify.pushToMember(email, 'Auntie Tobi 💚', `Auntie Tobi ${what}! See it in your Business Studio.`);
}

// 🛍️ Marketplace admin actions (Studio Admin and HQ)
async function marketAction(action, body, ctx, actor) {
  switch (action) {
    case 'market-list': {
      const list = await market.all();
      const allowance = (await getJson('market/allowance')) || {};
      return { listings: list.map(r => ({ ...r, status: market.status(r), url: market.urlOf(r) })).sort((a, b) => (b.submittedAt || b.updatedAt || '').localeCompare(a.submittedAt || a.updatedAt || '')), allowance, cats: market.CATS, buttons: market.BUTTONS };
    }
    case 'market-get': {
      const r = await market.get(body.id);
      if (!r) throw new HttpError(404, 'not_found', 'Listing not found.');
      return { listing: { ...r, status: market.status(r) }, allowance: r.owner ? await market.allowanceOf(r.owner) : null, cats: market.CATS, buttons: market.BUTTONS };
    }
    case 'market-img': return { id: await market.saveImage(body.dataUrl, `admin:${actor}`) };
    case 'market-save': {
      const raw = body.listing && typeof body.listing === 'object' ? body.listing : {};
      const prev = body.id ? await market.get(String(body.id)) : null;
      const who = (body.meta && body.meta.owner) || (prev && (prev.owner || (prev.contact && prev.contact.email))) || '';
      const lk = await require('./market').checkLink(ctx.event, raw.bizSlug, who);
      const r = await market.adminSave(body.id ? String(body.id) : '', { ...raw, bizSlug: lk.slug }, body.meta, lk.link);
      await core.audit(actor, 'market_save', { id: r.id });
      return { listing: { ...r, status: market.status(r) } };
    }
    case 'market-delete': {
      await market.adminDelete(body.id);
      await core.audit(actor, 'market_delete', { id: body.id });
      return { ok: true };
    }
    case 'market-allowance': {
      const email = requireEmail(body.email);
      const n = await market.setAllowance(email, body.n);
      await core.audit(actor, 'market_allowance', { email, n });
      return { email, n };
    }
    case 'market-review': {
      const decision = String(body.decision || '');
      const { listing: r, wasLive } = await market.review(String(body.id || ''), decision, body.note);
      await core.audit(actor, `market_${decision}`, { id: r.id });
      const f = r.live && decision === 'approve' ? r.live : (r.draft || r.live || {});
      const to = r.owner || (r.contact && r.contact.email);
      const first = (r.contact && r.contact.name ? r.contact.name.split(' ')[0] : '') || '';
      const where = r.source === 'member' ? `${core.appUrl()}` : `${siteUrl()}/marketplace`;
      const note = String(body.note || '').trim();
      const msg = {
        approve: [`Your listing is live on the Auntie Tobi Marketplace 🎉`, `${first ? `Hi ${first},` : 'Hello,'}\n\nGood news — “${f.name}” is ${wasLive ? 'updated and ' : ''}live on the Auntie Tobi Marketplace.\n\nSee it here: ${siteUrl()}/marketplace\n\nShare the link with your customers too!\n\nAuntie Tobi 💚`],
        changes: [`A small change is needed on your Marketplace listing`, `${first ? `Hi ${first},` : 'Hello,'}\n\nThank you for “${f.name}”. Before it goes live, Auntie Tobi has asked for a change:\n\n${note || '(see Business Studio)'}\n\n${r.source === 'member' ? `Update it in your Business Studio: ${where}` : 'Reply to this email or message us on WhatsApp (https://wa.me/447594674940) with the update.'}\n\nAuntie Tobi 💚`],
        reject: [`About your Marketplace listing`, `${first ? `Hi ${first},` : 'Hello,'}\n\nThank you for sending “${f.name}” to the Auntie Tobi Marketplace. ${wasLive ? 'Your latest change wasn’t accepted, so your listing stays as it was.' : 'We’re not able to list it at the moment.'}${note ? `\n\n${note}` : ''}\n\nAny questions? Message us on WhatsApp: https://wa.me/447594674940\n\nAuntie Tobi 💚`],
      }[decision];
      if (to && msg) { try { const mm = await require('../emails').system('market.' + decision, { name: first || 'there', listing: f.name, link: `${siteUrl()}/marketplace`, note, how_to_update: r.source === 'member' ? `Update it in your Business Studio: ${where}` : 'Reply to this email or message us on WhatsApp (https://wa.me/447594674940) with the update.', outcome: wasLive ? 'Your latest change wasn’t accepted, so your listing stays as it was.' : 'We’re not able to list it at the moment.' }, { subject: msg[0], text: msg[1] }); await core.sendEmail([to], mm.subject, mm.text, mm.html); } catch (e) { console.error('[studio] market email failed', e && e.message); } }
      if (r.owner && decision === 'approve') {
        await notify.pushToMember(r.owner, 'Auntie Tobi 💚', `“${f.name}” is live on the Marketplace!`);
        const member = await core.getMember(r.owner);
        if (member && benefits.yearKeyOf(member)) {
          const y = (await benefits.getYear(r.owner, member)).year;
          if (y && !y.marketplace.done) await benefits.update(r.owner, member, { marketplace: { done: true }, notify: false }).catch(() => {});
        }
      } else if (r.owner && decision === 'changes') {
        await notify.pushToMember(r.owner, 'Auntie Tobi', 'A small change is needed on your Marketplace listing — see Business Studio.');
      }
      return { listing: { ...r, status: market.status(r) } };
    }
    default: throw new HttpError(400, 'unknown_action', 'Unknown action.');
  }
}
exports.marketAction = marketAction;

exports.handler = handler(async (ctx) => {
  const { body } = ctx;
  const action = body.action;

  // ── sign-in (no session yet) ──
  if (action === 'login-request') {
    const email = requireEmail(body.email);
    await rateLimit('admin-otp-ip', ctx.ip, 10, 60 * 60 * 1000);
    if (core.adminEmails().includes(email)) await core.issueOtp(email, 'admin');
    else await core.sleep(300 + Math.random() * 400);
    return { ok: true, message: 'If that address is an admin, a code is on its way.' };
  }
  if (action === 'login-verify') {
    const email = requireEmail(body.email);
    await rateLimit('admin-verify-ip', ctx.ip, 20, 60 * 60 * 1000);
    if (!core.adminEmails().includes(email) || !(await core.checkOtp(email, 'admin', body.code))) {
      throw new HttpError(400, 'invalid_code', 'That code is incorrect or has expired.');
    }
    const s = await core.createSession(email, 'admin', ctx.event);
    ctx.cookiesOut.push(s.cookie);
    await core.audit(email, 'admin_login', { ip: ctx.ip });
    return { ok: true };
  }
  if (action === 'logout') {
    const token = core.parseCookies(ctx.event)[core.COOKIE_ADMIN];
    if (token) await core.del(`sess/${core.sha256(token)}`).catch(() => {});
    ctx.cookiesOut.push(core.clearCookie(core.COOKIE_ADMIN));
    return { ok: true };
  }

  const admin = await requireAdmin(ctx);
  const actor = admin.email;
  const settings = await core.getSettings();

  switch (action) {
    case 'overview': {
      const month = core.monthKey();
      const gKeys = await core.listKeys('usage-global/');
      const months = (await mapLimit(gKeys.sort().slice(-12), 6, async k => ({ month: k.split('/')[1], ...(await getJson(k)) })));
      const alerts = (await core.listKeys('alerts/')).length;
      return {
        admin: actor, month, settings, months,
        config: {
          email: core.env('RESEND_API_KEY') ? 'resend' : (core.env('STUDIO_EMAIL_MODE') === 'log' ? 'log (testing only)' : 'missing'),
          ai: !!(core.env('STUDIO_OPENROUTER_API_KEY') || core.env('OPENROUTER_API_KEY') || core.env('OPENAI_API_KEY')),
          model: core.modelFor(settings),
          stripe: stripe.billingEnabled(),
          stripePlans: stripe.availableIntervals(), stripeTiers: stripe.availablePlans(),
          clubLink: !!core.env('STUDIO_CLUB_PAYMENT_LINK'), webhook: !!core.env('STRIPE_WEBHOOK_SECRET'),
          stripeMode: (core.env('STRIPE_SECRET_KEY') || '').startsWith('sk_live') ? 'live' : 'test',
        },
        alertCount: alerts,
        credits: { enabled: require('../credits').enabled(settings), packs: require('../credits').packs(settings), month: await require('../credits').salesFor(month), lastMonth: await require('../credits').salesFor(prevMonth(month)) },
        pilot: await growth.pilotSummary(7),
      };
    }

    case 'members-list': {
      const month = monthOk(body.month) ? body.month : core.monthKey();
      const day = core.dayKey();
      const members = await clubMembers();
      const months = await mapLimit(members, 10, m => getJson(gen.monthUsageKey(m.email, month)));
      const days = await mapLimit(members, 10, m => getJson(gen.usageKey(m.email, day)));
      const profiles = await mapLimit(members, 10, m => getJson(`profiles/${enc(m.email)}`));
      const shops = await mapLimit(members, 10, m => getJson(`shop/${enc(m.email)}`));
      const creditBals = await mapLimit(members, 10, m => require('../credits').get(m.email).then(c => require('../credits').balanceOf(c)).catch(() => 0));
      return { month, day, members: members.map((m, i) => {
        const out = summarizeMember(m, settings, months[i], days[i]);
        const p = profiles[i] || {};
        out.credits = creditBals[i] || 0;
        out.business = { name: p.businessName || '', listingSlug: p.listingSlug || '', listingUrl: p.listingSlug ? `https://auntietobi.co.uk/biz/${p.listingSlug}` : '',
          listingCheck: p.listingCheck || '', listingConfirmed: !!p.listingConfirmed, listingTrusted: links.trusted(p),
          websiteCheck: p.websiteCheck || '', websiteConfirmed: !!p.websiteConfirmed, websiteTrusted: webcheck.trusted(p),
          website: p.website || '', channels: p.channels || [], mainChannel: p.mainChannel || '' };
        const sh = shops[i];
        out.shop = sh && sh.slug ? { slug: sh.slug, published: !!sh.published, disabled: !!m.shopDisabled, items: sh.items.length } : null;
        return out;
      }).filter(x => !/auntie\s*tobi/i.test(String((x.business && x.business.name) || '').replace(/_/g, ' '))).sort((a, b) => a.email.localeCompare(b.email)) };
    }

    case 'member-add': {
      const m = await saveMember(actor, body, true);
      return { member: summarizeMember(m, settings, null, null) };
    }

    case 'members-import': {
      const emails = String(body.emails || '').split(/[\s,;]+/).map(core.normalizeEmail).filter(Boolean);
      if (!emails.length) throw new HttpError(400, 'invalid', 'No valid email addresses found.');
      if (emails.length > 200) throw new HttpError(400, 'invalid', 'Please import at most 200 at a time.');
      if (body.membershipExpiresAt && !validDate(body.membershipExpiresAt)) throw new HttpError(400, 'invalid', 'Expiry must be a date.');
      const results = { added: [], skipped: [] };
      for (const email of [...new Set(emails)]) {
        try {
          await saveMember(actor, { email, status: body.status || 'active', membershipExpiresAt: body.membershipExpiresAt || null }, true);
          results.added.push(email);
        } catch (e) { results.skipped.push(email); }
      }
      return results;
    }

    case 'member-update': {
      const m = await saveMember(actor, body, false);
      return { member: summarizeMember(m, settings, null, null) };
    }

    case 'member-revoke-sessions': {
      const email = requireEmail(body.email);
      await cas(`members/${enc(email)}`, cur => {
        if (!cur) throw new HttpError(404, 'not_found', 'Member not found.');
        return { ...cur, sessionEpoch: (cur.sessionEpoch || 0) + 1 };
      });
      await core.audit(actor, 'member_revoke_sessions', { email });
      return { ok: true };
    }

    case 'ideas-list': return require('../suggestions').adminList();
    case 'idea-update': {
      const idea = await require('../suggestions').adminUpdate(actor, String(body.id || '').slice(0, 30), { status: body.status, reply: body.reply });
      await core.audit(actor, 'idea_update', { id: idea.id, status: idea.status });
      return { idea };
    }
    case 'idea-delete': await require('../suggestions').adminDelete(String(body.id || '').slice(0, 30)); return { ok: true };

    case 'member-credits': {
      // Gift (+) or remove (−) AI credits for a member.
      const email = requireEmail(body.email);
      const n = Math.round(Number(body.n));
      if (!n || Math.abs(n) > 100000) throw new HttpError(400, 'invalid', 'Enter a number of credits, e.g. 50 or -50.');
      if (!(await core.getMember(email))) throw new HttpError(404, 'not_found', 'Member not found.');
      const cr = require('../credits');
      const note = cleanText(body.note, 120);
      const changed = n > 0 ? ((await cr.add(email, n, 'gift', '', { note: note || 'Added by Auntie Tobi' })) ? n : 0) : -(await cr.remove(email, -n, note || 'Removed by Auntie Tobi'));
      await core.audit(actor, 'member_credits', { email, n: changed, note });
      return { changed, balance: cr.balanceOf(await cr.get(email)) };
    }

    case 'member-confirm-website': {
      const email = requireEmail(body.email);
      let ok = false;
      await cas(`profiles/${enc(email)}`, cur => { if (!cur || !cur.website) return undefined; ok = true; return { ...cur, websiteConfirmed: true, updatedAt: core.nowIso() }; });
      if (!ok) throw new HttpError(404, 'not_found', 'This member has no website.');
      await core.audit(actor, 'member_confirm_website', { email });
      return { ok: true };
    }

    case 'member-confirm-listing': {
      const email = requireEmail(body.email);
      let slug = '';
      await cas(`profiles/${enc(email)}`, cur => { if (!cur || !cur.listingSlug) return undefined; slug = cur.listingSlug; return { ...cur, listingConfirmed: true, updatedAt: core.nowIso() }; });
      if (!slug) throw new HttpError(404, 'not_found', 'This member has no linked listing.');
      await core.audit(actor, 'member_confirm_listing', { email, slug });
      return { ok: true };
    }

    // 🔗 Admin links a member to their Auntie Tobi listing (search by name, or paste the listing link). Linked by Auntie Tobi = confirmed.
    case 'member-find-listing': {
      const q = String(body.q || '').trim().slice(0, 120);
      const dir = require('../directory');
      let slug = ''; try { slug = dir.slugFromLink(q); } catch (_) { /* a business name, not a link */ }
      const exact = slug ? await dir.bySlug(ctx.event, slug).catch(() => null) : null;
      const hits = exact ? [{ name: exact.name, slug: exact.slug, cat: exact.cat, loc: exact.loc, url: dir.listingUrl(exact.slug) }] : await dir.search(ctx.event, q, 8);
      const own = await links.owners();
      return { results: hits.map(h => ({ ...h, takenBy: own[h.slug] || '' })) };
    }
    case 'member-link-listing': {
      const email = requireEmail(body.email);
      if (!await core.getMember(email)) throw new HttpError(404, 'not_found', 'Member not found.');
      const { b, fields } = await links.linkFields(ctx.event, String(body.slug || ''), email);
      const now = core.nowIso();
      let old = '';
      await cas(`profiles/${enc(email)}`, cur => {
        const p = cur ? { ...cur } : { createdAt: now };
        old = p.listingSlug || '';
        Object.assign(p, fields, { listingConfirmed: true });
        p.channels = [...new Set([...(p.channels || []), 'listing'])];
        p.listingDeclined = (p.listingDeclined || []).filter(x => x !== b.slug);
        p.updatedAt = now;
        return p;
      });
      if (old && old !== b.slug) await links.release(email, old);
      await core.audit(actor, 'member_link_listing', { email, slug: b.slug, check: fields.listingCheck });
      return { ok: true, slug: b.slug, name: b.name };
    }

    case 'member-unlink-listing': {
      const email = requireEmail(body.email);
      let removed = '';
      await cas(`profiles/${enc(email)}`, cur => {
        if (!cur || !cur.listingSlug) return undefined;
        removed = cur.listingSlug;
        return { ...cur, listingSlug: '', channels: (cur.channels || []).filter(c => c !== 'listing'),
          listingDeclined: [...new Set([...(cur.listingDeclined || []), cur.listingSlug])].slice(-20), updatedAt: core.nowIso() };
      });
      if (removed) await links.release(email, removed);
      await core.audit(actor, 'member_unlink_listing', { email, slug: removed });
      return { ok: true, removed };
    }

    case 'member-usage': {
      const email = requireEmail(body.email);
      const keys = (await core.listKeys('usage-month/')).filter(k => k.endsWith(`/${enc(email)}`)).sort().slice(-12);
      const rows = await mapLimit(keys, 6, async k => {
        const u = await getJson(k);
        return { month: k.split('/')[1], used: u.used, runs: u.runs, costUsd: u.costUsd, byTool: u.byTool };
      });
      const today = await getJson(gen.usageKey(email, core.dayKey()));
      rows.reverse();
      return { email, today: today ? today.used : 0, months: rows };
    }

    case 'member-stripe-sync': {
      const email = requireEmail(body.email);
      const m = await core.getMember(email);
      if (!m || !m.stripeCustomerId) throw new HttpError(404, 'no_customer', 'This member has no Stripe customer yet.');
      const r = await stripe.syncCustomer(m.stripeCustomerId);
      await core.audit(actor, 'member_stripe_sync', { email });
      return { addon: r && r.addon };
    }

    case 'settings-save': {
      const s = body.settings || {};
      const num = (k, min, max, int) => {
        if (s[k] === undefined || s[k] === '') return settings[k];
        const v = Number(s[k]);
        if (!isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) throw new HttpError(400, 'invalid', `Invalid value for ${k}.`);
        return v;
      };
      const next = {
        freeLimit: num('freeLimit', 0, 5000, true),
        standardLimit: num('standardLimit', 0, 5000, true),
        proLimit: num('proLimit', 0, 5000, true),
        powerLimit: num('powerLimit', 0, 5000, true),
        perMinuteLimit: num('perMinuteLimit', 1, 60, true),
        spendWarnGbp: num('spendWarnGbp', 0, 100000, false),
        inputPricePerMUsd: num('inputPricePerMUsd', 0, 100, false),
        outputPricePerMUsd: num('outputPricePerMUsd', 0, 500, false),
        usdToGbp: num('usdToGbp', 0.1, 5, false),
        model: s.model === undefined ? settings.model : cleanText(s.model, 80),
        creditsOn: s.creditsOn === undefined ? settings.creditsOn !== false : !!s.creditsOn,
        creditPacks: s.creditPacks === undefined ? settings.creditPacks : cleanPacks(s.creditPacks),
      };
      if (next.model && !/^[A-Za-z0-9._:/-]+$/.test(next.model)) throw new HttpError(400, 'invalid', 'Invalid model name.');
      await core.setJson('config/settings', next);
      await core.audit(actor, 'settings_save', next);
      return { settings: { ...core.DEFAULT_SETTINGS, ...next } };
    }

    case 'alerts-list': {
      const keys = (await core.listKeys('alerts/')).sort().reverse().slice(0, 100);
      const items = await mapLimit(keys, 8, async k => ({ key: k, ...(await getJson(k)) }));
      return { alerts: items };
    }

    case 'alert-dismiss': {
      if (!/^alerts\/[\w:.\-]+$/.test(String(body.key || ''))) throw new HttpError(400, 'invalid', 'Invalid alert.');
      await core.del(body.key);
      return { ok: true };
    }

    case 'audit-list': {
      const keys = (await core.listKeys('audit/')).sort().reverse().slice(0, 100);
      return { entries: await mapLimit(keys, 8, k => getJson(k)) };
    }

    case 'member-shop-disable': {
      const email = requireEmail(body.email);
      const disabled = !!body.disabled;
      await cas(`members/${enc(email)}`, cur => { if (!cur) throw new HttpError(404, 'not_found', 'Member not found.'); return { ...cur, shopDisabled: disabled }; });
      await core.audit(actor, disabled ? 'shop_disabled' : 'shop_enabled', { email });
      return { ok: true, disabled };
    }

    // ── Business Club benefits ──
    case 'benefits-get': {
      let b, t;
      const email = requireEmail(body.email);
      const member = await core.getMember(email);
      if (!member) throw new HttpError(404, 'not_found', 'Member not found.');
      b = await benefits.getYear(email, member); t = await benefits.getTargets();
      const dl = member.membershipExpiresAt ? Math.round((Date.parse(`${member.membershipExpiresAt}T12:00:00Z`) - Date.parse(`${core.dayKey()}T12:00:00Z`)) / 86400000) : null;
      return { member: { email, name: member.name || '', membershipExpiresAt: member.membershipExpiresAt || '', status: member.status }, ...b, targets: t, prog: benefits.progress(b.year, t, core.dayKey(), dl), board: benefits.board(b.year, t, core.dayKey(), dl), history: benefits.feed(b.year).map(({ kind, type, label, at, note, link }) => ({ kind, type, label, at, note, link })) };
    }
    case 'benefits-update': {
      const email = requireEmail(body.email);
      const member = await core.getMember(email);
      if (!member) throw new HttpError(404, 'not_found', 'Member not found.');
      const prevYear = (await benefits.getYear(email, member)).year;
      const before = new Set(benefits.feed(prevYear).map(e => `${e.kind}|${e.loggedAt}`));
      const wasPending = !!(prevYear && prevYear.verify && prevYear.verify.status === 'pending');
      const r = await benefits.update(email, member, body.patch);
      await core.audit(actor, 'benefits_update', { email, keys: Object.keys(body.patch || {}) });
      const fresh = benefits.feed(r.year).filter(e => e.notify && !before.has(`${e.kind}|${e.loggedAt}`));
      if (fresh.length) await notify.pushToMember(email, 'Auntie Tobi 💚', `${fresh.map(e => e.label).join(' & ')} — it’s done! See it in your Business Studio.`);
      // A verification request was answered → tell the member by email.
      const v = r.year.verify;
      if (v && v.answeredAt && Date.now() - Date.parse(v.answeredAt) < 60000 && wasPending) {
        const ok = v.status === 'verified';
        try {
          const vm = await require('../emails').system(ok ? 'verify.ok' : 'verify.no', { number: v.number || '', studio_link: core.appUrl(), note: v.note || '' }, { subject: ok ? 'Your business is verified on Auntie Tobi ✅' : 'About your verification request',
            text: ok ? `Good news — Auntie Tobi has checked your Companies House registration (${v.number}) and your business is now verified.\n\nSee it in your Business Studio: ${core.appUrl()}\n\nAuntie Tobi 💚`
               : `Thank you for your verification request. We weren’t able to verify your business at the moment.${v.note ? `\n\n${v.note}` : ''}\n\nAny questions? Message us on WhatsApp: https://wa.me/447594674940\n\nAuntie Tobi 💚` });
          await core.sendEmail([email], vm.subject, vm.text, vm.html);
        } catch (e) { console.error('[studio] verify email failed', e && e.message); }
      }
      return r;
    }
    case 'benefits-log': case 'benefits-unlog': {
      const email = requireEmail(body.email);
      const member = await core.getMember(email);
      if (!member) throw new HttpError(404, 'not_found', 'Member not found.');
      const r = action === 'benefits-log' ? await benefits.log(email, member, body.kind, body.note, body.date, body.notify !== false, body.link, body.type) : await benefits.unlog(email, member, body.kind, body.index);
      await core.audit(actor, action === 'benefits-log' ? 'benefit_logged' : 'benefit_unlogged', { email, kind: body.kind, notify: body.notify !== false });
      if (action === 'benefits-log' && body.notify !== false) await notifyBenefit(email, body.kind);
      return r;
    }
    case 'benefits-targets-save': {
      const targets = await benefits.saveTargets(body.targets);
      await core.audit(actor, 'benefit_targets_save', targets);
      return { targets };
    }
    case 'benefits-overview': case 'benefits-due': {
      const members = (await clubMembers()).filter(m => core.access(m, settings).membershipActive);
      const month = core.monthKey(), day = core.dayKey();
      const targets = await benefits.getTargets();
      if (action === 'benefits-due') {
        let verifyRequests = 0;
        const progs = await mapLimit(members, 8, async m => { const y = (await benefits.getYear(m.email, m)).year; if (y && y.verify && y.verify.status === 'pending') verifyRequests++; return benefits.progress(y, targets, day); });
        const sum = k => progs.reduce((a, p) => a + p[k].due, 0);
        return { verifyRequests, members: members.length, stories: sum('stories'), reposts: sum('reposts'), discovery: sum('discovery'),
          weekMembers: progs.filter(p => p.stories.due || p.reposts.due).length, monthMembers: progs.filter(p => p.discovery.due).length, targets };
      }
      const since = growth.addDays(day, -30);
      // Real data so boxes tick themselves: HQ directory listings, live Marketplace listings, HQ Club check-ups sent.
      const months = []; { const d0 = new Date(`${month}-15T12:00:00Z`); for (let i = 0; i < 13; i++) { const d1 = new Date(d0); d1.setUTCMonth(d0.getUTCMonth() - i); months.push(d1.toISOString().slice(0, 7)); } }
      const [biz, mk, ccs] = await Promise.all([
        require('../bizdir').all().catch(() => []),
        market.all().catch(() => []),
        Promise.all(months.map(mo => getJson(`hq/clubcheck/m/${mo}`).catch(() => null))),
      ]);
      const bySlug = {}; for (const b of biz) if (b && b.slug) bySlug[b.slug] = b;
      const liveMk = new Set(mk.filter(r => r && r.owner && market.status(r) === 'live').map(r => r.owner));
      // 📝 business blogs that are live on the website: listing slug → article link
      const blogs = {}; for (const a of await require('../apppub').list().catch(() => [])) if (a.kind === 'article' && a.status === 'live' && a.seo && a.seo.biz && !blogs[a.seo.biz]) blogs[a.seo.biz] = `${core.siteBase()}/articles/${encodeURIComponent(a.slug)}`;
      const rows = await mapLimit(members, 8, async m => {
        const [b, p, usage, prog] = await Promise.all([benefits.getYear(m.email, m), getJson(`profiles/${enc(m.email)}`), getJson(gen.monthUsageKey(m.email, month)), growth.getProgress(m.email)]);
        const y = b.year || benefits.emptyYear();
        const posts30 = Object.entries(prog.entries || {}).filter(([d]) => d >= since).reduce((a, [, e]) => a + (e.posts || 0), 0);
        const daysLeft = Math.round((Date.parse(`${m.membershipExpiresAt}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86400000);
        const listing = p && p.listingSlug ? bySlug[p.listingSlug] : null;
        const startMonth = growth.addDays(m.membershipExpiresAt, -365).slice(0, 7);
        const yearMonths = months.filter(mo => mo >= startMonth && mo <= month);
        const checkups = yearMonths.filter(mo => { const st = ccs[months.indexOf(mo)]; const r = st && st.items && st.items[m.email]; return r && ['sent', 'replied', 'help'].includes(r.status); }).length;
        const extra = { featured: !!(listing && listing.featured), marketplace: liveMk.has(m.email), blog: listing ? (blogs[listing.slug] || '') : '', verified: !!(listing && listing.verified), checkups, checkupsOf: yearMonths.length };
        const [wel, sent] = await Promise.all([getJson(`msg/wel/${enc(m.email)}`).catch(() => null), getJson(`benefits-summary/${enc(m.email)}`).catch(() => null)]);
        const start = [
          { key: 'welcome', label: 'Welcome series', ok: !!(wel && wel.sent && Object.keys(wel.sent).length), todo: 'Welcome series not sent' },
          { key: 'profile', label: 'Studio profile', ok: !!(p && p.businessName), todo: 'Business Studio profile not set up' },
          { key: 'listing', label: 'Listing linked', ok: !!listing, todo: 'Listing not linked yet' },
        ];
        const name1 = (m.name || '').split(' ')[0];
        return {
          start, auto: extra, summarySent: sent && sent.year === m.membershipExpiresAt ? sent.at : '', summary: daysLeft <= 30 ? benefits.yearSummary(y, { name: name1, business: (p && p.businessName) || (listing && listing.name) || '', expires: m.membershipExpiresAt }, extra) : '',
          whatsapp: (() => { const w = String((p && p.whatsapp) || '').replace(/\D/g, ''); return w.length >= 10 ? (w.startsWith('0') ? '44' + w.slice(1) : w) : ''; })(),
          email: m.email, name: m.name || '', business: (p && p.businessName) || '', expires: m.membershipExpiresAt, daysLeft,
          spotlight: y.spotlight.status, spotlightDate: y.spotlight.date, spots: (y.spots || []).length, groupad: (y.groupad || {}).status || 'none', groupadDate: (y.groupad || {}).date || '', featured: y.featured.done, marketplace: y.marketplace.done, blog: !!(y.blog && y.blog.done), badge: y.badge,
          stories: y.stories.length, reposts: y.reposts.length, discovery: y.discovery.length, lastShared: benefits.lastShared(y),
          prog: benefits.progress(y, targets, day, daysLeft), board: benefits.board(y, targets, day, daysLeft, false, extra),
          checkup: y.checkup.done, checkupDate: y.checkup.date, priorities: y.checkup.priorities.length, prioritiesDone: (y.prioritiesDone || []).length,
          verify: y.verify && y.verify.status === 'pending' ? { number: y.verify.number, at: y.verify.at } : null,
          generationsMonth: usage ? usage.used || 0 : 0, posts30,
        };
      });
      return { rows: rows.filter(r => !/auntie\s*tobi/i.test(String(r.business || '').replace(/_/g, ' '))), today: day, targets, weekStart: benefits.weekStart(day) };
    }

    case 'benefits-summary-email': {
      const email = requireEmail(body.email);
      const m = await core.getMember(email);
      if (!m) throw new HttpError(404, 'not_found', 'Member not found.');
      const text = cleanText(body.text, 4000);
      if (!text) throw new HttpError(400, 'invalid', 'The message is empty.');
      const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1F2937;max-width:560px">' + text.split(/\n{2,}/).map(x => '<p>' + esc(x).replace(/\n/g, '<br>') + '</p>').join('') + '</div>';
      await core.sendEmail(email, 'Your Business Club year with Auntie Tobi 💚', text, html);
      await cas(`benefits-summary/${enc(email)}`, () => ({ at: core.nowIso(), year: m.membershipExpiresAt, by: actor }));
      await core.audit(actor, 'benefits_summary_email', { email });
      return { ok: true };
    }

    // ── Daily to-do list ──
    case 'todo-today': {
      const members = await clubMembers();
      const club = members.filter(m => core.access(m, settings).membershipActive);
      const profiles = {};
      await mapLimit(club, 8, async m => { profiles[m.email] = await getJson(`profiles/${enc(m.email)}`); });
      const akeys = (await core.listKeys('alerts/')).sort().reverse().slice(0, 100);
      const alerts = (await mapLimit(akeys, 8, async k => ({ key: k, ...(await getJson(k)) }))).filter(a => a && a.ts);
      let lessonsReady = [];
      try { lessonsReady = (await resources.adminDashboard()).readyToPublish || []; } catch (e) { console.error('[studio] todo lessons failed', e && e.message); }
      let inv = null;
      // Business Club invites are no longer on the admin Today list (removed Nov 2026)
      let postsToday = [];
      try { postsToday = await require('../hq').plannedToday(); } catch (e) { console.error('[studio] todo posts failed', e && e.message); }
      let unreadMessages = 0;
      try { unreadMessages = await messages.unreadForAdmin(); } catch (e) { console.error('[studio] todo messages failed', e && e.message); }
      const view = await todo.refresh({ members, settings, profiles, alerts, lessonsReady, invites: inv, postsToday, unreadMessages });
      // Instagram link for every task about a member (and Marketplace listings linked to one).
      const igs = {};
      const items = [...view.overdue, ...view.todayItems];
      for (const it of items) {
        if (it.kind === 'market' && it.meta && it.meta.id) {
          try {
            const r = await market.get(it.meta.id); const f = (r && (r.draft || r.live)) || {};
            if (r && r.owner) it.meta.email = r.owner;
            else if (f.bizSlug) { const b = await directory.bySlug(ctx.event, f.bizSlug); const h = igClean(b && b.ig); if (h) it.ig = { handle: h, source: 'listing' }; }
          } catch (e) { /* listing gone */ }
        }
        const em = it.meta && it.meta.email;
        if (!em || it.ig) continue;
        if (!(em in igs)) igs[em] = await igOf(ctx.event, em, profiles[em] || await getJson(`profiles/${enc(em)}`));
        it.ig = igs[em] || { handle: '', source: 'none', email: em };
      }
      // Business Club benefits: who has a one-off benefit owed now, and renewal summaries waiting to go.
      const club2 = { due: 0, summaries: 0 };
      try {
        const targets = await benefits.getTargets(), day = core.dayKey();
        await mapLimit(club, 8, async m => {
          const daysLeft = Math.round((Date.parse(`${m.membershipExpiresAt}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86400000);
          const y = (await benefits.getYear(m.email, m)).year;
          const b = benefits.board(y, targets, day, daysLeft);
          if (b.items.some(i => i.state === 'due' && ['spots', 'groupad', 'checkup'].includes(i.key))) club2.due++;
          if (daysLeft <= 30) { const s2 = await getJson(`benefits-summary/${enc(m.email)}`).catch(() => null); if (!(s2 && s2.year === m.membershipExpiresAt)) club2.summaries++; }
        });
      } catch (e) { console.error('[studio] todo benefits failed', e && e.message); }
      return { ...view, club: club2, defs: await todo.getDefs() };
    }
    case 'todo-mark': {
      const how = String(body.how || '');
      // Ticking a share row logs ONE share of that type (the row stays until the target is met).
      if (how === 'done' && /^share:/.test(String(body.key || ''))) {
        const it = await todo.get(String(body.key));
        if (it && it.kind === 'share' && it.meta && it.meta.type && !it.doneAt && !it.skippedAt) {
          const member = await core.getMember(it.meta.email);
          if (!member) throw new HttpError(404, 'not_found', 'Member not found.');
          const loggedAt = core.nowIso();
          await benefits.log(it.meta.email, member, it.meta.type, '', core.dayKey(), true);
          const y = (await benefits.getYear(it.meta.email, member)).year;
          const entry = ((y && y[it.meta.type]) || []).find(e => e.loggedAt >= loggedAt) || ((y && y[it.meta.type]) || [])[0];
          await core.audit(actor, 'benefit_logged', { email: it.meta.email, kind: it.meta.type, notify: true, from: 'today' });
          await notifyBenefit(it.meta.email, it.meta.type);
          return { item: it, logged: { email: it.meta.email, type: it.meta.type, loggedAt: entry ? entry.loggedAt : '' } };
        }
      }
      const it = await todo.mark(String(body.key || ''), how);
      if (how === 'done' && it.kind === 'alert' && it.meta && /^alerts\/[\w:.\-]+$/.test(it.meta.alertKey || '')) await core.del(it.meta.alertKey).catch(() => {});
      await core.audit(actor, `todo_${how}`, { key: it.key });
      return { item: it };
    }
    // ── Business Club invites (follow up every business on Auntie Tobi) ──
    // ── Messages (member ↔ Auntie Tobi) ──
    case 'msg-inbox': {
      const th = await messages.inbox();
      const members = await allMembers();
      const byEmail = {}; members.forEach(m => { byEmail[m.email] = m; });
      const people = {};
      await mapLimit(members.filter(m => core.access(m, settings).canView || th[m.email]), 8, async m => {
        const p = await getJson(`profiles/${enc(m.email)}`).catch(() => null);
        const a = core.access(m, settings);
        people[m.email] = { name: (p && p.businessName) || '', plan: planName(a), active: a.canView };
      });
      const rows = Object.entries(th).map(([email, x]) => ({ email, ...x, ...(people[email] || { name: '', plan: byEmail[email] ? 'Ended' : 'Not a member' }) }))
        .sort((a, b) => (b.unreadAdmin > 0) - (a.unreadAdmin > 0) || b.updatedAt.localeCompare(a.updatedAt));
      const contacts = Object.entries(people).filter(([, p]) => p.active).map(([email, p]) => ({ email, name: p.name, plan: p.plan })).sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
      return { rows, contacts, unread: rows.reduce((n, r) => n + (r.unreadAdmin || 0), 0), quick: await messages.quick(), announcements: await messages.announcements(), annSaved: await messages.savedAnnouncements(), max: messages.MAX_TEXT };
    }
    case 'msg-unread': return { unread: await messages.unreadForAdmin() };
    case 'msg-thread': {
      const email = requireEmail(body.email);
      const t = await messages.adminThread(email);
      const m = await getJson(`members/${enc(email)}`);
      const p = await getJson(`profiles/${enc(email)}`).catch(() => null);
      const a = m ? core.access(m, settings) : null;
      return { ...t, name: (p && p.businessName) || '', plan: a ? planName(a) : 'Not a member', isMember: !!m };
    }
    case 'msg-send': {
      const email = requireEmail(body.email);
      const m = await getJson(`members/${enc(email)}`);
      if (!m) throw new HttpError(404, 'not_found', 'That person isn’t a Business Studio member.');
      const { msg } = await messages.addMessage(email, 'admin', body.text);
      await notify.pushToMember(email, 'Auntie Tobi replied 💬', msg.text.length > 120 ? msg.text.slice(0, 117) + '…' : msg.text, { always: true, path: '/studio#messages' });
      // Optional: also email this reply now (chat-style email). The hourly unread reminder then skips it.
      let emailed = false;
      if (body.alsoEmail === true) {
        const mail = require('../msg-email').build({ text: msg.text, intro: 'Auntie Tobi replied to you in Business Studio:', button: 'Open Business Studio to reply →' });
        const rm = await require('../emails').system('msg.reply', { message: msg.text, studio_link: `${core.appUrl()}#messages` }, { subject: 'Auntie Tobi replied to your message 💬', text: mail.text, html: mail.html });
        emailed = !!(await core.sendEmail([email], rm.subject, rm.text, rm.html).catch(e => { console.error('[studio] reply email failed', e && e.message); return false; }));
        if (emailed) { await messages.markEmailed(email, msg.id); msg.emailed = true; }
      }
      await core.audit(actor, 'msg_send', { email, emailed });
      return { msg, emailed };
    }
    case 'msg-done': {
      await messages.setDone(requireEmail(body.email), !!body.done);
      return { ok: true };
    }
    case 'msg-quick-save': return { quick: await messages.saveQuick(body.replies) };
    case 'msg-announce': {
      const item = await messages.announce(body.text, String(body.audience || ''), actor);
      const members = await allMembers();
      const to = members.filter(m => messages.inAudience(core.access(m, settings), item.audience)).map(m => m.email);
      await notify.pushToMany(to, 'Message from Auntie Tobi 📣', item.text.length > 120 ? item.text.slice(0, 117) + '…' : item.text);
      await core.audit(actor, 'msg_announce', { audience: item.audience, n: to.length });
      return { item, reached: to.length, announcements: await messages.announcements() };
    }
    case 'msg-email-preview': {
      const text = core.cleanText(String(body.text || '').replace(/\r/g, ''), 2000) ? String(body.text).slice(0, 2000) : 'Hello 👋';
      const reason = { club: 'You’re getting this because you joined the Auntie Tobi Business Club.', plus: 'You’re getting this because you joined Auntie Tobi Business Studio Plus.', free: 'You’re getting this because you joined Auntie Tobi Business Studio.' }[body.series] || '';
      const mail = require('../msg-email').build(body.kind === 'reply'
        ? { text, intro: 'Auntie Tobi replied to you in Business Studio:', button: 'Open Business Studio to reply →' }
        : { text, link: core.appUrl(), reason, unsub: '#', unsubLabel: 'Stop these welcome emails' });
      return { html: mail.html };
    }
    case 'msg-welcome-get': return { welcome: await require('../welcome').get(body.series) };
    case 'msg-welcome-add': {
      const r = await require('../welcome').addMember(body.email, actor, body.series);
      await core.audit(actor, 'msg_welcome_add', { email: core.normalizeEmail(body.email) });
      return r;
    }
    case 'msg-welcome-remove': {
      const w = await require('../welcome').removeMember(body.email, body.series);
      await core.audit(actor, 'msg_welcome_remove', { email: core.normalizeEmail(body.email) });
      return { welcome: w };
    }
    case 'msg-welcome-save': {
      const w = await require('../welcome').save(body.welcome, body.series);
      await core.audit(actor, 'msg_welcome', { on: w.on, series: ['free', 'plus'].includes(body.series) ? body.series : 'club' });
      return { welcome: w };
    }
    case 'msg-ann-save': return { annSaved: await messages.saveAnnouncementDraft(body.item) };
    case 'msg-ann-saved-delete': return { annSaved: await messages.deleteAnnouncementDraft(body.id) };
    case 'msg-announce-delete': {
      await messages.deleteAnnouncement(String(body.id || ''));
      await core.audit(actor, 'msg_announce_delete', { id: body.id });
      return { announcements: await messages.announcements() };
    }
    case 'invites-view': {
      const members = await allMembers();
      const profiles = {};
      await mapLimit(members.filter(m => core.access(m, settings).membershipActive), 8, async m => { profiles[m.email] = await getJson(`profiles/${enc(m.email)}`); });
      return invites.view(ctx.event, { members, profiles, settings });
    }
    case 'invites-act': {
      const rec = await invites.act(body.slug, String(body.act || ''), { days: body.days, notes: body.notes, via: body.via, email: body.email });
      if (body.act !== 'note') await core.audit(actor, `invite_${body.act}`, { slug: body.slug });
      return { rec };
    }
    case 'invites-act-many': {
      const n = await invites.actMany(body.slugs, String(body.act || ''), { via: body.via });
      await core.audit(actor, `invite_${body.act}_many`, { n });
      return { n };
    }
    case 'invites-settings': {
      const st = await invites.saveSettings(body.settings);
      await core.audit(actor, 'invites_settings', { perDay: st.perDay });
      return { settings: st };
    }
    case 'member-ig-set': {
      const email = requireEmail(body.email);
      const handle = igClean(body.handle);
      if (!/^[A-Za-z0-9._]{1,30}$/.test(handle)) throw new HttpError(400, 'invalid', 'That doesn’t look like an Instagram handle — e.g. toluskitchen_leeds');
      await core.setJson(`admin-ig/${enc(email)}`, { handle, at: core.nowIso(), by: actor });
      await core.audit(actor, 'member_ig_set', { email, handle });
      return { handle };
    }
    case 'todo-share-undo': {
      const email = requireEmail(body.email);
      const type = String(body.type || '');
      const member = await core.getMember(email);
      if (!member) throw new HttpError(404, 'not_found', 'Member not found.');
      const y = (await benefits.getYear(email, member)).year;
      const i = ((y && y[type]) || []).findIndex(e => e.loggedAt && e.loggedAt === String(body.loggedAt || ''));
      if (i < 0) throw new HttpError(404, 'not_found', 'That share was already removed.');
      await benefits.unlog(email, member, type, i);
      await core.audit(actor, 'benefit_unlogged', { email, kind: type, from: 'today' });
      return { ok: true };
    }
    case 'todo-add': {
      const def = await todo.addDef(body.task);
      await core.audit(actor, 'todo_add', { id: def.id, repeat: def.repeat });
      return { def };
    }
    case 'todo-def-delete': {
      await todo.deleteDef(String(body.id || ''));
      return { ok: true };
    }
    case 'todo-summary': return { counts: await todo.summary() };

    // ── Marketplace (review & manage listings) — shared with HQ → 🛍️ Marketplace ──
    case 'market-list': case 'market-get': case 'market-img': case 'market-save': case 'market-delete': case 'market-allowance': case 'market-review':
      return marketAction(action, body, ctx, actor);

    // ── Resources (content manager) ──
    case 'res-list': return resources.adminList();
    case 'res-ai-draft': return require('../resources-ai').draft(body, actor);
    case 'res-ai-assist': return require('../resources-ai').assist(body, actor);
    case 'res-dashboard': return resources.adminDashboard();
    case 'res-get': return { lesson: await resources.adminGet(String(body.id || '')) };
    case 'res-approve': {
      const done = await resources.adminApprove(actor, body.ids || body.id);
      await core.audit(actor, 'resource_approve', { ids: done.map(l => l.id) });
      return { approved: done.map(l => ({ id: l.id, title: l.title, status: l.status, publishAt: l.publishAt })) };
    }
    case 'res-save': {
      const lesson = await resources.adminSave(actor, body.lesson);
      await core.audit(actor, 'resource_save', { id: lesson.id, status: lesson.status });
      return { lesson };
    }
    case 'res-unpublish': {
      const lesson = await resources.adminUnpublish(actor, String(body.id || ''));
      await core.audit(actor, 'res_unpublish', { id: lesson.id });
      return { lesson };
    }
    case 'res-delete': {
      await resources.adminDelete(String(body.id || ''));
      await core.audit(actor, 'resource_delete', { id: String(body.id || '') });
      return { ok: true };
    }
    case 'res-upload': {
      await rateLimit('res-upload', actor, 60, 60 * 60 * 1000);
      const f = await resources.adminUpload(body);
      await core.audit(actor, 'resource_upload', { fileId: f.fileId, name: f.name, size: f.size });
      return f;
    }
    case 'res-file': return resources.adminFile(String(body.fileId || ''));

    default:
      throw new HttpError(400, 'unknown_action', 'Unknown action.');
  }
}, { maxBody: 5 * 1024 * 1024 });

function requireAdmin(ctx) { return core.requireAdmin(ctx); }
