'use strict';
/*
 * Auntie Tobi HQ Content Hub — /.netlify/functions/studio-hq
 * Who can use it: admins (STUDIO_ADMIN_EMAILS) and the HQ team (hq/team — e.g. an assistant).
 * The HQ team signs in with an "hq" session, which never works in Business Studio Admin.
 *   POST { action: 'login-request' | 'login-verify' | 'logout' }                 (no session needed)
 *   POST { action: 'boot' | 'save' | 'save-many' | 'delete' | 'restore' | 'img' }
 *   POST { action: 'team-save', emails: [] }                                      (admins only)
 *   POST { action: 'app-save' | 'app-delete' }   Publish to App (updates, articles, events shown in the main app)
 *   POST { action: 'app-ai', notes, kind, category }   ✨ Write with AI — returns a draft only, never publishes
 *   POST { action: 'igc-gen' | 'igc-posted' | 'igc-delete' }   💬 Comment Assistant — drafts Instagram comments, never posts them
 *   POST { action: 'subs' | 'sub-approve' | 'sub-decline' | 'sub-delete' }   public event submissions (review queue)
 *   GET  ?subimg=<id>  a submitted event flyer
 *   GET  ?img=<id>     a card image
 */
const core = require('../core');
const { HttpError, handler } = core;
const hq = require('../hq');
const apppub = require('../apppub');
const appai = require('../appai');
const eventsub = require('../eventsub');
const igcomment = require('../igcomment');
const carousel = require('../carousel');
const tplcar = require('../tplcarousel');
const videoad = require('../videoad');
const videoai = require('../videoai');
const directory = require('../directory');

function requireEmail(e) {
  const email = core.normalizeEmail(e);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'invalid_email', 'Please enter a valid email address.');
  return email;
}

// Admin cookie (admins) or HQ cookie (HQ team, re-checked against the team list every time).
async function requireHq(ctx) {
  const cookies = core.parseCookies(ctx.event);
  if (cookies[core.COOKIE_ADMIN]) {
    try { const a = await core.requireAdmin(ctx); return { email: a.email, isAdmin: true }; } catch (e) { /* fall through to HQ cookie */ }
  }
  const token = cookies[core.COOKIE_HQ];
  if (token && token.length <= 100) {
    const sess = await core.getJson(`sess/${core.sha256(token)}`);
    if (sess && sess.role === 'hq' && sess.expiresAt > Date.now() && (await hq.team()).includes(sess.email)) return { email: sess.email, isAdmin: false, sections: await hq.sectionsFor(sess.email) };
    ctx.cookiesOut.push(core.clearCookie(core.COOKIE_HQ));
  }
  throw new HttpError(401, 'signed_out', 'Please sign in.');
}

// Per-person access: which section(s) each action belongs to. Admins and "everything" members pass.
const CARDS = ['today', 'board', 'calendar', 'posted'];
const ACTION_SECTIONS = {
  save: CARDS, 'save-many': CARDS, delete: CARDS, img: CARDS, bin: ['bin'], restore: ['bin'],
  'app-picture': ['app', 'subs', 'cars', 'vads'], 'app-img': ['app', 'subs', 'cars', 'vads'],
  subs: ['subs'], 'team-save': [], 'tx-piece': ['igc'],
  'va-biz': ['cars', 'vads'], 'va-biz-get': ['cars', 'vads'], 'va-biz-pic': ['cars', 'vads'],   // 🏢 listing lookups: Video Ads and 📣 Business Spotlight carousels
};
function bizPics(r) { const seen = new Set(); return [r.img].concat(Array.isArray(r.gallery) ? r.gallery : []).filter(u => typeof u === 'string' && u).map(u => /^\//.test(u) ? core.siteBase() + u : u).filter(u => /^https:\/\//.test(u) && !seen.has(u) && seen.add(u)).slice(0, 6); }
function sectionsOf(action) {
  if (ACTION_SECTIONS[action]) return ACTION_SECTIONS[action];
  if (/^app-/.test(action)) return ['app'];
  if (/^pg-/.test(action)) return ['app'];   // 🎯 daily posting goal
  if (/^nl-/.test(action)) return ['app'];   // 🎬 Nollywood movies
  if (/^sub-/.test(action)) return ['subs'];
  if (/^igc-/.test(action)) return ['igc'];
  if (/^chat-/.test(action)) return ['chat'];
  if (/^cc-/.test(action)) return ['club'];   // 💚 Club check-ups
  if (/^car-/.test(action)) return ['cars'];
  if (/^(tc|wk)-/.test(action)) return ['cars'];
  if (/^sc-/.test(action)) return ['cars'];   // 🎨 Style Match carousels
  if (/^lq-/.test(action)) return ['app'];   // 🇬🇧 Life in the UK question review
  if (/^qv-/.test(action)) return ['cars'];
  if (/^rx-/.test(action)) return ['cars'];
  if (/^vv-/.test(action)) return ['cars'];
  if (/^fin-/.test(action)) return ['cars'];
  if (/^ch-/.test(action)) return ['cars', 'vads'];   // 👥 Characters   // ✅ Finished videos   // 🎙️ Voiceover Video   // 🎞️ Video Remix   // 🎬 Quiz videos
  if (/^dn-/.test(action)) return ['cars', 'vads'];
  if (/^igdl-/.test(action)) return ['cars', 'vads'];   // 📥 Instagram download   // 💃 Dance video (fal.ai)
  if (/^(va|vm|md)-/.test(action)) return ['vads'];
  if (/^yo-/.test(action)) return ['yor'];
  if (/^pub-/.test(action)) return ['board'];   // 📤 Publish details on Scheduled cards
  if (/^pl-/.test(action)) return ['plan'];   // ✅ Monthly plan   // 🗣️ Yoruba Lessons (reviewers can have only this)
  return null; // boot, purge (admin-only) etc. are checked where they run
}
const navKey = email => 'hq/nav/' + core.sha256(String(email || '').toLowerCase()).slice(0, 24);
function can(who, list) { return who.isAdmin || list.some(x => (who.sections || []).includes(x)); }
function mustAllow(who, list) { if (!can(who, list)) throw new HttpError(403, 'no_access', 'You don’t have access to this part of HQ — ask Auntie Tobi.'); }

// 📧 organiser emails are for Auntie Tobi (admin) only
const appFor = (who, list) => who.isAdmin ? list : list.map(p => { const c = { ...p }; delete c.orgEmail; return c; });

exports.handler = handler(async (ctx) => {
  const { event, body } = ctx;
  if (event.httpMethod === 'GET') {
    const q = event.queryStringParameters || {};
    if (q.wsrc) {   // 🚶 the private, expiring link fal.ai uses to fetch an uploaded walking clip (no sign-in)
      const src = await require('../walk').srcPublic(q.wsrc, q.t);
      if (!src) return { statusCode: 404, headers: { 'Content-Type': 'text/plain' }, body: 'Not found' };
      return { statusCode: 200, headers: { 'Content-Type': src.mime, 'Cache-Control': 'no-store' }, body: src.b64, isBase64Encoded: true };
    }
    const whoG = await requireHq(ctx);
    if (q.vfinal || q.vaudio) mustAllow(whoG, ['vads']);
    else if (q.subimg) mustAllow(whoG, ['app', 'subs', 'cars', 'vads']);
    if (q.vva) {   // 🎧 a piece of an uploaded voiceover audio file
      mustAllow(whoG, ['cars']); const vv = require('../voicevid');
      const rec = await vv.audGet(q.vva, q.part || '0'), info = await vv.audInfo(q.vva);
      if (!rec || !info) throw new HttpError(404, 'not_found', 'Not found.');
      return { statusCode: 200, headers: { 'Content-Type': 'application/octet-stream', 'X-Parts': String(info.parts), 'Cache-Control': 'private, max-age=86400' }, body: rec.b64, isBase64Encoded: true };
    }
    if (q.fin || q.fint) {   // ✅ a finished video piece / its cover picture
      mustAllow(whoG, ['cars']); const fin = require('../finished');
      const rec = q.fint ? await fin.getThumb(q.fint) : await fin.getPart(q.fin, q.part || '0');
      if (!rec) throw new HttpError(404, 'not_found', 'Not found.');
      if (q.fint) { const m = /^data:([^;]+);base64,(.*)$/.exec(rec.dataUrl); return { statusCode: 200, headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=86400' }, body: m[2], isBase64Encoded: true }; }
      return { statusCode: 200, headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=86400' }, body: rec.b64, isBase64Encoded: true };
    }
    if (q.wk) {   // 🚶 a piece of a walker clip (v = cut-out video, m = its mask)
      mustAllow(whoG, ['cars']); const rec = await require('../walk').part(q.wk, q.k, q.part || '0');
      if (!rec) throw new HttpError(404, 'not_found', 'Not found.');
      return { statusCode: 200, headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=86400' }, body: rec.b64, isBase64Encoded: true };
    }
    if (q.vfinal) {
      const part = await videoai.getFinalPart(q.vfinal, q.part || '0');
      if (!part) throw new HttpError(404, 'not_found', 'Not found.');
      return { statusCode: 200, headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=86400' }, body: part.b64, isBase64Encoded: true };
    }
    const img = q.vaudio ? await videoai.getAudio(q.vaudio) : q.subimg ? await eventsub.getImage(q.subimg) : await hq.getImage(q.img);
    if (!img) throw new HttpError(404, 'not_found', 'Not found.');
    const m = /^data:([^;]+);base64,(.*)$/.exec(img.dataUrl);
    return { statusCode: 200, headers: { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=86400' }, body: m[2], isBase64Encoded: true };
  }

  // ── sign-in ──
  if (body.action === 'login-request') {
    const email = requireEmail(body.email);
    await core.rateLimit('hq-otp-ip', ctx.ip, 10, 60 * 60 * 1000);
    if (core.adminEmails().includes(email)) await core.issueOtp(email, 'admin');
    else if ((await hq.team()).includes(email)) await core.issueOtp(email, 'hq');
    else await core.sleep(300 + Math.random() * 400);
    return { ok: true, message: 'If that address has HQ access, a code is on its way.' };
  }
  if (body.action === 'login-verify') {
    const email = requireEmail(body.email);
    await core.rateLimit('hq-verify-ip', ctx.ip, 20, 60 * 60 * 1000);
    const role = core.adminEmails().includes(email) ? 'admin' : (await hq.team()).includes(email) ? 'hq' : '';
    if (!role || !(await core.checkOtp(email, role, body.code))) throw new HttpError(400, 'invalid_code', 'That code is incorrect or has expired.');
    const s = await core.createSession(email, role, event);
    ctx.cookiesOut.push(s.cookie);
    await core.audit(email, role === 'admin' ? 'admin_login' : 'hq_login', { ip: ctx.ip, via: 'hq' });
    return { ok: true };
  }
  if (body.action === 'logout') {
    const c = core.parseCookies(event);
    for (const name of [core.COOKIE_HQ, core.COOKIE_ADMIN]) {
      if (c[name]) await core.del(`sess/${core.sha256(c[name])}`).catch(() => {});
      ctx.cookiesOut.push(core.clearCookie(name));
    }
    return { ok: true };
  }

  const who = await requireHq(ctx);
  // read-only opening calls check the hourly limit alongside the work; everything else checks first
  const limited = core.rateLimit('hq', who.email, 1200, 60 * 60 * 1000);
  if (['boot', 'hq-today'].includes(body.action)) { const [, out] = await Promise.all([limited, run()]); return out; }
  await limited;
  return run();
  async function run() {
  { const need = sectionsOf(String(body.action || '')); if (need) mustAllow(who, need); }
  const has = list => can(who, list);
  switch (body.action) {
    case 'boot': {
      // everything HQ needs to open, fetched at the same time (the Board is read once)
      let st = await hq.load();
      if (await hq.carryOver(st).catch(() => 0)) st = await hq.load();
      const P = (ok, fn, d) => (ok ? Promise.resolve().then(fn).catch(e => { console.error('[hq boot]', e && e.message); return d; }) : Promise.resolve(d));
      const [tf, app, subs, igc, cars, tcars, vads, abizNew] = await Promise.all([
        hq.teamFull(), P(has(['app']), () => apppub.list(), []), P(has(['subs']), () => eventsub.list(), []), P(has(['igc']), () => igcomment.list(), []),
        P(has(['cars']), () => carousel.list(), []), P(has(['cars']), () => tplcar.list(), []), P(has(['vads']), () => videoad.list(), []),
        P(who.isAdmin, () => require('../addbiz').hqList().then(r => r.subs.filter(x => x.status === 'new').length + r.listed.length), 0),
      ]);
      const lite = l => (l || []).map(c => ({ id: c.id, status: c.status, title: c.title, updatedAt: c.updatedAt, lite: 1 }));   // ⚡ just enough for the menu counts — each studio loads its own list when opened
      const nav = await core.getJson(navKey(who.email)).catch(() => null);
      return { admin: who.email, me: who.email, isAdmin: who.isAdmin, names: await hq.names(tf), team: who.isAdmin ? tf : undefined, sections: who.isAdmin ? null : (who.sections || null), items: has(CARDS) || has(['bin']) ? await hq.list(st) : [], bin: has(['bin']) ? await hq.bin(st) : [], trashDays: hq.TRASH_DAYS, today: core.dayKey(), types: hq.TYPES, topics: hq.TOPICS, statuses: hq.STATUSES, app: has(['app']) ? appFor(who, app) : [], appCategories: apppub.CATEGORIES, subs, igc, igcTarget: igcomment.DAILY_TARGET, cars: lite(cars), tcars: lite(tcars), vads: lite(vads), abizNew, tucked: nav && Array.isArray(nav.tucked) ? nav.tucked : [] };
    }
    // 🧰 More tools folder: which sidebar tools this person has tucked away (their own, follows them across devices)
    // ⭐ my quiz defaults — kept separately for 🇬🇧 Life in the UK and 🚗 Driving Theory, plus the test used last
    case 'qv-prefs': case 'qv-prefs-save': case 'qv-prefs-last': {
      const key = 'hq/qv/prefs/' + core.sha256(String(who.email || '').toLowerCase()).slice(0, 24);
      const norm = d => { if (!d) return { byBank: {}, last: '' }; if (d.byBank) return d; return { byBank: { [d.bank === 'drive' ? 'drive' : 'lifeuk']: d }, last: d.bank === 'drive' ? 'drive' : 'lifeuk' }; };   // older single set
      const a = String(body.action), bk = body.bank === 'drive' ? 'drive' : 'lifeuk';
      if (a === 'qv-prefs') return { prefs: norm(await core.getJson(key).catch(() => null)) };
      if (a === 'qv-prefs-last') { const d = await core.cas(key, cur => Object.assign(norm(cur), { last: bk })); return { prefs: d }; }
      const P = body.prefs && typeof body.prefs === 'object' ? body.prefs : null;
      const t = (v, n) => String(v == null ? '' : v).slice(0, n), num = (v, lo, hi, d) => { const x = Number(v); return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
      const clean = P && { bank: bk, n: [5, 8, 10].includes(+P.n) ? +P.n : 10, grp: num(P.grp, 0, 40, 0), voiceOn: P.voiceOn !== false, voice: t(P.voice, 60), model: t(P.model, 30), readOpts: P.readOpts !== false,
        outro: t(P.outro, 200), appOn: P.appOn !== false, appT: t(P.appT, 120), sayApp: P.sayApp !== false, music: t(P.music, 30), musicVol: num(P.musicVol, 0, 100, 30), voiceVol: num(P.voiceVol, 0, 150, 100), duck: P.duck !== false,
        igOn: P.igOn !== false, ig: t(P.ig, 40), h2T: t(P.h2T, 120), cSubT: t(P.cSubT, 120), at: core.nowIso() };
      const d = await core.cas(key, cur => { const x = norm(cur); x.byBank = Object.assign({}, x.byBank); if (clean) x.byBank[bk] = clean; else delete x.byBank[bk]; x.last = bk; return x; });
      return { prefs: d };
    }
    case 'nav-save': {
      const tucked = (Array.isArray(body.tucked) ? body.tucked : []).map(x => String(x)).filter(x => /^[a-z]{2,8}$/.test(x) && x !== 'today').slice(0, 60);
      await core.setJson(navKey(who.email), { tucked, at: core.nowIso() });
      return { tucked };
    }
    case 'save': return { item: await hq.save(body.item, who.email) };
    case 'save-many': return { items: await hq.saveMany(body.items, body.source, who.email) };
    case 'delete': return { n: await hq.remove(body.ids || body.id, false, who.email) };
    case 'restore': return { n: await hq.remove(body.ids || body.id, true, who.email), items: await hq.list() };
    case 'bin': return { bin: await hq.bin() };
    case 'purge': {
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can delete cards forever.');
      const n = await hq.purge(body.ids || body.id);
      await core.audit(who.email, 'hq_purge', { n });
      return { n, bin: await hq.bin() };
    }
    case 'img': return { id: await hq.saveImage(body.dataUrl) };
    // 📤 "Publish exactly like this" — details Muse reads for Scheduled cards (only Auntie Tobi's admin login can approve)
    case 'pub-get': return require('../pubstore').get(String(body.id || ''));
    case 'pub-save': { const d = Object.assign({}, body.spec || {}, body.importNotes ? { importNotes: true } : {}); if (!who.isAdmin && d.approved) d.approved = false; return require('../pubstore').save(String(body.id || ''), d, who.email); }
    case 'pub-sum': return { sum: await require('../pubstore').summary() };
    case 'pub-new': return require('../pubstore').create(body.item, who.email);
    case 'pub-sched': return require('../pubstore').schedule(String(body.id || ''), body.date, body.time, who.email);
    // 🤖 Muse connection (Auntie Tobi's admin login only): the token is shown once, only its SHA-256 is kept
    case 'muse-info': case 'muse-token-new': case 'muse-token-revoke': {
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can manage the Muse connection.');
      const mb = require('../musebridge');
      if (body.action === 'muse-token-new') return Object.assign(await mb.info(), { newToken: await mb.newToken(who.email) });
      if (body.action === 'muse-token-revoke') await mb.revoke(who.email);
      return Object.assign(await mb.info(), { base: core.siteBase() });
    }
    case 'app-save': {
      if (!who.isAdmin && body.item) delete body.item.orgEmail;
      const item = appFor(who, [await apppub.save(body.item, who.email)])[0];
      await core.audit(who.email, 'hq_app_save', { id: item.id, kind: item.kind, status: item.status });
      return { item };
    }
    case 'evm-preview': case 'evm-send': case 'evm-skip': case 'evm-wa': case 'evm-status': {
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can email event organisers.');
      const em = require('../eventmail'), k = body.kind === 's' ? 's' : 'a', id = String(body.id || '');
      const action = body.action;
      if (action === 'evm-status') return em.status();
      if (action === 'evm-preview') return em.preview(k, id);
      if (action === 'evm-skip') return em.skip(k, id, who.email);
      if (action === 'evm-wa') return em.markWa(k, id, who.email);
      await core.rateLimit('evm-send', who.email, 120, 60 * 60 * 1000, 'That’s a lot of emails this hour — please wait a little.');
      const r = await em.send(k, id, body.to, body.subject, body.body, who.email);
      await core.audit(who.email, 'evm_send', { kind: k, id });
      return r;
    }
    case 'app-orgs': {
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see organiser emails.');
      const subs = await eventsub.list();
      return { rows: await apppub.organisers(subs.map(x => x.appId).filter(Boolean)) };
    }
    case 'app-link': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      if (body.kind && body.kind !== 'event') { // 📰 News / 📝 Article from a link
        const media = require('../eventmedia');
        const page = await media.readLink(body.url, true);
        const notes = page.notes + (body.notes ? `\n\nExtra notes:\n${String(body.notes).slice(0, 2000)}` : '');
        const [draft, image] = await Promise.all([appai.write(notes, body.kind, body.category), media.fetchImage(page.imageUrl)]);
        if (!draft.link) draft.link = appai.cleanLink(page.link);
        await core.audit(who.email, 'hq_app_ai', { kind: body.kind, from: 'link' });
        return { draft, image };
      }
      const r = await eventsub.fromLink(body.url, body.notes);
      return { draft: { kind: 'event', ...r.draft }, image: r.image };
    }
    case 'app-flyer': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      return { draft: { kind: 'event', ...(await eventsub.readFlyer(body.image)) } };
    }
    case 'app-picture': {
      await core.rateLimit('hq-pic', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of images this hour — please wait a little.');
      return { image: await require('../eventmedia').makePicture(body) };
    }
    case 'app-img': return { imgId: await eventsub.saveImage(body.image) };
    case 'app-ai': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      const draft = await appai.write(body.notes, body.kind, body.category, { rewrite: !!body.rewrite });
      await core.audit(who.email, 'hq_app_ai', { kind: body.kind, rewrite: !!body.rewrite });
      return { draft };
    }
    case 'igc-gen': {
      await core.rateLimit('hq-igc', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of comment ideas this hour — please wait a little.');
      const entry = await igcomment.generate(body, who.email);
      await core.audit(who.email, 'hq_igc', { style: entry.style, goal: entry.goal });
      return { entry };
    }
    case 'igc-posted': return { entry: await igcomment.markPosted(body.id, body.i, body.text, who.email) };
    case 'car-ai': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      let notes = String(body.notes || '');
      if (body.url) { const page = await require('../eventmedia').readLink(body.url, true); notes = page.notes + (notes ? `\n\nExtra notes:\n${notes.slice(0, 2000)}` : ''); }
      return { draft: await carousel.write(notes, { count: body.count }) };
    }
    case 'va-biz': return { results: await directory.search(ctx.event, String(body.q || '').slice(0, 80), 8).catch(() => []) };
    case 'va-biz-get': {   // 📣 everything on the listing a Spotlight can use (phone only when the listing shows it — Featured)
      const b = await directory.bySlug(ctx.event, String(body.slug || '')); if (!b) return { biz: null };
      const r = (await require('../bizdir').all()).find(x => x.slug === b.slug) || {};
      return { biz: { name: b.name, slug: b.slug, cat: b.cat, loc: b.loc, desc: b.desc, wa: b.wa, ig: b.ig, website: b.website || r.shop || '', verified: !!b.verified,
        addr: String(r.addr || ''), long: String(r.long || ''), lines: Array.isArray(r.lines) ? r.lines.map(String).slice(0, 6) : [], shop: String(r.shop || ''), book: String(r.book || ''), fb: String(r.fb || ''), tt: String(r.tt || ''),
        phone: r.featured ? String(b.phone || '') : '', featured: !!r.featured, npics: bizPics(r).length } };
    }
    case 'va-biz-pic': {   // one of the listing's photos (logo/hero first, then the gallery), for the carousel
      const r = (await require('../bizdir').all()).find(x => x.slug === String(body.slug || '').toLowerCase()) || {};
      const u = bizPics(r)[Math.max(0, Math.min(5, Number(body.n) || 0))]; if (!u) throw new HttpError(404, 'not_found', 'No more photos on this listing.');
      const d = await require('../eventmedia').fetchImage(u); if (!d) throw new HttpError(422, 'no_image', 'One of their photos couldn’t be opened.');
      return { dataUrl: d };
    }
    case 'va-plan': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      let extra = String(body.extra || '');
      if (body.brief && body.brief.link && body.readLink) {
        try { const page = await require('../eventmedia').readLink(body.brief.link, true); body.brief.notes = `${body.brief.notes || ''}\n\nFrom their page:\n${page.notes.slice(0, 2500)}`.trim(); } catch (_) { /* carry on without it */ }
      }
      return videoad.planStep1(body.brief, extra);
    }
    case 'va-prompts': return videoad.planPrompts(body.brief, body.plan, Number(body.from) || 0, Number(body.to) || 4);
    case 'va-finish': return videoad.planFinish(body.brief, body.plan);
    case 'va-rewrite': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      return { text: await videoad.rewrite(body.brief, body.field, body.text, body.how, body.context) };
    }
    case 'vm-settings': return { settings: await videoai.publicSettings(who.isAdmin) };
    case 'vm-settings-save': {
      if (!who.isAdmin) throw new core.HttpError(403, 'admin_only', 'Only an admin can change the video AI settings.');
      await videoai.saveSettings(body.settings); await core.audit(who.email, 'hq_videoai_settings', {});
      return { settings: await videoai.publicSettings(true) };
    }
    case 'vm-clip': {
      await core.rateLimit('hq-vclip', who.email, 120, 60 * 60 * 1000, 'That\u2019s a lot of clips this hour — please wait a little.');
      return { job: await videoai.submitClip(body) };
    }
    case 'vm-audio-save': return { aid: await videoai.saveAudio(body.dataUrl, who.email) };
    case 'md-concepts': case 'md-outline': case 'md-scenes': case 'md-check': case 'md-fix': case 'md-import': case 'md-import-scenes': {
      await core.rateLimit('hq-ai', who.email, 120, 60 * 60 * 1000, 'That\u2019s a lot of AI writing this hour — please wait a little.');
      const md = require('../minidrama');
      if (body.action === 'md-concepts') return { concepts: await md.concepts(body.brief) };
      if (body.action === 'md-outline') return md.outline(body.brief);
      if (body.action === 'md-scenes') return md.scenes(body.brief, body.plan, Number(body.from) || 0, Number(body.to) || 3);
      if (body.action === 'md-check') return { storyCheck: await md.check(body.brief, body.plan) };
      if (body.action === 'md-import') return md.importOutline(body.brief, body.prev && typeof body.prev === 'object' ? body.prev : null);
      if (body.action === 'md-import-scenes') return md.importScenes(body.brief, body.plan, Number(body.from) || 0, Number(body.to) || 3);
      return md.fix(body.brief, body.plan, body.nums, body.how);
    }
    case 'va-concepts': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      return { concepts: await videoad.concepts(body.brief) };
    }
    case 'va-refvideo': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      return { style: await videoad.analyseReference(body.frames, body.seconds, body.notes) };
    }
    case 'vm-check': return { check: await videoad.checkClip(body.frame, body.refs, body.scene) };
    case 'vm-voice-save': return { voices: await videoai.saveVoice(String(body.id || ''), body.label) };
    case 'vm-voice-del': return { voices: await videoai.deleteVoice(String(body.id || '')) };
    case 'vm-lipsync': return { job: await videoai.submitLipsync(body) };
    case 'vm-sfx': return { job: await videoai.submitSfx(body) };
    case 'vm-final-part': return { ok: await videoai.saveFinalPart(body.fid, Number(body.idx), body.b64) };
    case 'vm-final-delete': { await videoai.deleteFinal(body.fid, body.parts); return { ok: true }; }
    case 'vm-music': return { job: await videoai.submitMusic(body) };
    case 'igdl-get': {   // 📥 read an Instagram post's pictures
      await core.rateLimit('hq-igdl', who.email, 120, 60 * 60 * 1000, 'That\u2019s a lot of Instagram posts this hour — please wait a little.');
      return require('../igdl').get(body);
    }
    case 'igdl-pic': return require('../igdl').pic(body);
    case 'dn-up': return await videoai.uploadStart(body);
    case 'dn-st': return { results: await videoai.status(body.jobs), spentGbp: await videoai.spent() };
    case 'dn-go': {
      await core.rateLimit('hq-vclip', who.email, 120, 60 * 60 * 1000, 'That\u2019s a lot of videos this hour — please wait a little.');
      return { job: await videoai.submitDance(body) };
    }
    case 'vm-status': return { results: await videoai.status(body.jobs), spentGbp: await videoai.spent() };
    case 'vm-tts': {
      await core.rateLimit('hq-vtts', who.email, 200, 60 * 60 * 1000, 'That\u2019s a lot of voiceovers this hour — please wait a little.');
      return videoai.tts(body);
    }
    // ⚡ each studio's full list, loaded when it's opened (HQ starts with just the counts)
    case 'ai-spend': { if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see this.'); return require('../aispend').view(); }   // 🤖 AI spend this month, by tool
    case 'nl-guides': return require('../nollyguide').list();
    case 'nl-guide': { await core.rateLimit('hq-nlguide', who.email, 10, 60 * 60 * 1000, 'That\u2019s a lot of guides this hour — please wait a little.'); return require('../nollyguide').start(String(body.period || ''), String(body.kind || ''), who.email); }
    case 'nl-rates': case 'nl-cm': case 'nl-igdel': case 'nl-top10': {   // ⭐ viewers' ratings, comments + 🏆 the weekly Top 10
      const nr = require('../nollyrate');
      if (body.action === 'nl-cm') return nr.commentAct(String(body.film || ''), String(body.id || ''), body.op === 'show' ? 'show' : 'del');
      if (body.action === 'nl-igdel') return nr.igRemove(String(body.id || ''));
      if (body.action === 'nl-top10') { await core.rateLimit('hq-top10', who.email, 6, 60 * 60 * 1000, 'That\u2019s a lot of Top 10s this hour — please wait a little.'); await nr.makeTop10(who.email); }
      return nr.overview();
    }
    case 'nl-sugnew': { await core.rateLimit('hq-nlsug', who.email, 15, 60 * 60 * 1000, 'That\u2019s a lot of new suggestions this hour — please wait a little.'); return require('../nolly').suggestMore(); }
    case 'nl-sughide': return require('../nolly').hideSuggestion(String(body.id || ''));
    case 'nl-get': case 'nl-find': case 'nl-add': case 'nl-on': case 'nl-del': case 'nl-run': {   // 🎬 Nollywood movies (HQ)
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the Nollywood page.');
      const nl = require('../nolly'), act = body.action, id = String(body.id || '');
      if (act === 'nl-find') { await core.rateLimit('hq-nolly', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of searches this hour — please wait a little.'); return { found: await nl.find(String(body.q || '').slice(0, 200)) }; }
      if (act === 'nl-add') return nl.add(id, who.email);
      if (act === 'nl-on') return nl.setChannel(id, !!body.on);
      if (act === 'nl-del') return nl.remove(id);
      if (act === 'nl-run') { await nl.runNow(who.email); return Object.assign(await nl.overview(), { started: true }); }
      return nl.overview();
    }
    case 'va-list': return { items: await videoad.list() };
    case 'car-list': return { items: await carousel.list() };
    case 'tc-list': return { items: await tplcar.list() };
    case 'va-save': return { item: await videoad.save(body.item, who.email) };
    case 'va-delete': { await videoad.remove(String(body.id || '')); return { ok: true }; }
    case 'car-save': return { item: await carousel.save(body.item, who.email) };
    case 'car-delete': { await carousel.remove(String(body.id || '')); return { ok: true }; }
    case 'tc-ai': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      let notes = String(body.notes || '');
      if (body.url) { const page = await require('../eventmedia').readLink(body.url, true); notes = page.notes + (notes ? `\n\nExtra notes:\n${notes.slice(0, 2000)}` : ''); }
      return { draft: await tplcar.write(notes, { count: body.count, end: body.end !== false }) };
    }
    case 'lq-fixes': return { fix: await require('../lifeukq').fixes(body.bank) };
    case 'lq-pass-get': return require('../passpack').get();   // ⭐ Pass Pack switch
    case 'lq-pass-save': if (!who.isAdmin) throw new core.HttpError(403, 'forbidden', 'Only an admin can change the Pass Pack.'); return require('../passpack').save({ ...(body.on != null ? { on: !!body.on } : {}), ...(body.links ? { links: body.links } : {}) }, who.email);
    case 'lq-pass-sales': return require('../passpack').sales();
    case 'mb-list': mustAllow(who, ['mblog']); return { items: await require('../memblog').hqList(), cats: require('../memblog').CATS };
    case 'mb-count': return { n: can(who, ['mblog']) ? await require('../memblog').waiting() : 0 };
    case 'mb-edit': mustAllow(who, ['mblog']); return { item: await require('../memblog').hqEdit(String(body.id || ''), body.post, who.email) };
    case 'mb-mail': mustAllow(who, ['mblog']); return require('../memblog').mailPreview(String(body.id || ''), body.kind, body.note);
    case 'mb-decide': {
      mustAllow(who, ['mblog']);
      if (!['published', 'changes', 'declined'].includes(body.kind)) throw new HttpError(400, 'invalid', 'Choose what to do.');
      return require('../memblog').decide(String(body.id || ''), body.kind, body.note, !!body.email, who.email);
    }
    // ✅ Monthly plan
    case 'pl-get': return require('../plan').get(String(body.month || ''));
    case 'pl-start': return require('../plan').start(String(body.month || ''), String(body.from || ''));
    case 'pl-change': return require('../plan').change(String(body.month || ''), String(body.op || ''), body.args, who.email);
    case 'pl-today': return require('../plan').today(String(body.day || core.dayKey()).slice(0, 10), who.isAdmin ? '' : who.email);
    // 💷 Bookkeeping (Auntie Tobi only — the business bank account)
    case 'bk-ye': case 'bk-co': case 'bk-due': case 'bk-year': case 'bk-import': case 'bk-undo': case 'bk-sort': case 'bk-set': case 'bk-same': case 'bk-rc-put': case 'bk-rc-get': case 'bk-rc-del': case 'bk-stripe': {
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see the bookkeeping.');
      const bk = require('../books'), id = String(body.id || '').slice(0, 40), d = String(body.d || '').slice(0, 10);
      if (body.action === 'bk-year') return bk.year(body.year);
      if (body.action === 'bk-ye') return bk.yearEnd(body.idx);
      if (body.action === 'bk-co') return bk.setCompany(body.co);
      if (body.action === 'bk-due') return bk.dueSoon();
      if (body.action === 'bk-import') { await core.rateLimit('hq-books', who.email, 60, 60 * 60 * 1000); return bk.importCsv(String(body.csv || ''), body.file, who.email); }
      if (body.action === 'bk-undo') return bk.undoImport(id);
      if (body.action === 'bk-sort') { await core.rateLimit('hq-books', who.email, 60, 60 * 60 * 1000); return bk.sortRest(body.year); }
      if (body.action === 'bk-set') return bk.setTx(id, d, { cat: body.cat, note: body.note, all: !!body.all });
      if (body.action === 'bk-same') return bk.samePayee(id, d);
      if (body.action === 'bk-rc-put') return bk.putReceipt(id, d, body.file);
      if (body.action === 'bk-rc-get') return bk.getReceipt(id);
      if (body.action === 'bk-rc-del') return bk.delReceipt(id, d);
      return bk.stripeFor(id, d);
    }
    // 📊 App analytics (Google Analytics, read-only)
    case 'ga-status': mustAllow(who, ['ga']); return require('../ga').status();
    case 'ga-connect': mustAllow(who, ['ga']); if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can connect Google Analytics.'); return require('../ga').connect(body, who.email);
    case 'ga-disconnect': mustAllow(who, ['ga']); if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can do this.'); return require('../ga').disconnect();
    case 'ga-report': mustAllow(who, ['ga']); await core.rateLimit('hq-ga', who.email, 120, 60 * 60 * 1000); return require('../ga').report(String(body.range || '7'), String(body.site || 'all'));
    case 'pe-load': mustAllow(who, ['pages']); return require('../pageedit').load(body.page);
    case 'pe-save': mustAllow(who, ['pages']); return require('../pageedit').save(body.file, String(body.sha || ''), body.edits, who.email);
    case 'pe-undo': mustAllow(who, ['pages']); return require('../pageedit').undo(body.file, who.email);
    case 'lq-set': return require('../lifeukq').setFix(body.id, body.reset ? null : body.patch, who.email, body.bank);
    case 'rx-analyse': case 'rx-write': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.');
      return body.action === 'rx-analyse' ? require('../remix').analyse(body) : require('../remix').write(body);
    }
    case 'rx-pic': {
      await core.rateLimit('hq-rxpic', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of pictures this hour — please wait a little.');
      return require('../remix').picture(body);
    }
    case 'vv-script': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.');
      return require('../voicevid').script(body);
    }
    case 'vv-speak': {
      await core.rateLimit('hq-vvspeak', who.email, 400, 60 * 60 * 1000, 'That\u2019s a lot of voice lines this hour — please wait a little.');
      return require('../voicevid').speak(body);
    }
    case 'ch-list': return require('../characters').list();
    case 'ch-photo': {
      await core.rateLimit('hq-rxpic', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of pictures this hour — please wait a little.');
      return require('../characters').photo(body);
    }
    case 'ch-save': return require('../characters').save(body, who.email);
    case 'ch-del': return require('../characters').remove(body.id);
    case 'fin-start': return require('../finished').start(body, who.email);
    case 'fin-part': return require('../finished').part(body.id, Number(body.idx), body.b64);
    case 'fin-done': return require('../finished').done(body.id);
    case 'fin-list': return require('../finished').list();
    case 'fin-posted': return require('../finished').posted(body.id, !!body.on);
    case 'fin-rename': return require('../finished').rename(body.id, body.name, body.caption);
    case 'fin-del': return require('../finished').remove(body.id);
    case 'vv-stt': {
      await core.rateLimit('hq-vvstt', who.email, 300, 60 * 60 * 1000, 'That\u2019s a lot of audio this hour — please wait a little.');
      return require('../voicevid').stt(body);
    }
    case 'vv-align': {
      await core.rateLimit('hq-vvstt', who.email, 300, 60 * 60 * 1000, 'That\u2019s a lot of audio this hour — please wait a little.');
      return require('../voicevid').align(body);
    }
    case 'vv-wants': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.');
      return require('../voicevid').wants(body);
    }
    case 'vv-aud-start': return require('../voicevid').audStart(body);
    case 'vv-aud-part': return require('../voicevid').audPart(body.id, Number(body.idx), body.b64);
    case 'vv-save': return require('../voicevid').save(body, who.email);
    case 'vv-list': { const vv = require('../voicevid'); return { items: await vv.list(), prefs: await vv.prefs() }; }
    case 'vv-load': return require('../voicevid').load(body.id);
    case 'vv-del': return require('../voicevid').remove(body.id);
    case 'vv-voice': return require('../voicevid').setVoice(body.voice);
    case 'rx-job': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.');
      return require('../remix').jobStart(body, who.email);
    }
    case 'rx-job-check': return require('../remix').jobCheck(body.job);
    case 'rx-pack-save': return require('../remix').packSave(body, who.email);
    case 'rx-pack-list': return { items: await require('../remix').packList() };
    case 'rx-pack-load': return require('../remix').packLoad(body.id);
    case 'rx-pack-del': return require('../remix').packDel(body.id);
    case 'rx-save': return require('../remix').save(body, who.email);
    case 'rx-list': return { items: await require('../remix').list() };
    case 'rx-load': return require('../remix').load(body.id);
    case 'rx-del': return require('../remix').remove(body.id);
    // ── 🗣️ Yoruba Lessons ── (anything that costs money or changes the app is Auntie Tobi only)
    case 'yo-index': return { index: await require('../yoruba').index(), isAdmin: !!who.isAdmin, me: who.email };
    case 'yo-lesson': return { lesson: await require('../yoruba').lesson(body.id) };
    case 'yo-item': return require('../yoruba').itemSave(body, who.email);
    case 'yo-review': return require('../yoruba').review(body, who.email);
    case 'yo-audio-ok': return require('../yoruba').audioOk(body, who.email);
    case 'yo-record': return require('../yoruba').record(body, who.email);
    case 'yo-audio': return require('../yoruba').audioGet(body);
    case 'yo-unit': case 'yo-lesson-new': case 'yo-lesson-rename': case 'yo-lesson-del': case 'yo-draft': case 'yo-tts': case 'yo-item-del':
    case 'yo-publish': case 'yo-unpublish': case 'yo-summary': case 'yo-settings': case 'yo-settings-save': case 'yo-sample': case 'yo-spitch-check': {
      if (!who.isAdmin) throw new HttpError(403, 'no_access', 'Only Auntie Tobi can do that.');
      const Y = require('../yoruba'), a = String(body.action);
      if (a === 'yo-draft') await core.rateLimit('hq-yodraft', who.email, 60, 60 * 60 * 1000, 'That’s a lot of drafts this hour — please wait a little.');
      if (a === 'yo-tts') await core.rateLimit('hq-yotts', who.email, 200, 60 * 60 * 1000, 'That’s a lot of audio this hour — please wait a little.');
      return ({ 'yo-unit': () => Y.unitSave(body), 'yo-lesson-new': () => Y.lessonNew(body), 'yo-lesson-rename': () => Y.lessonRename(body), 'yo-lesson-del': () => Y.lessonDel(body), 'yo-draft': () => Y.draft(body, who.email), 'yo-tts': () => Y.tts(body, who.email),
        'yo-item-del': () => Y.itemDel(body), 'yo-publish': () => Y.publish(body), 'yo-unpublish': () => Y.unpublish(body), 'yo-summary': () => Y.summary(body), 'yo-settings': () => Y.settingsGet(), 'yo-settings-save': () => Y.settingsSave(body), 'yo-sample': () => Y.sample(body), 'yo-spitch-check': () => Y.spitchCheck(body) })[a]();
    }
    case 'qv-status': return require('../quizvideo').status();
    // 🎧 Listen mode audio (Life in the UK) — recorded with the Quiz video voice
    case 'la-status': mustAllow(who, ['luq']); return Object.assign(await require('../listen').status(String(body.bank || 'lifeuk')), { voices: await require('../quizvideo').status().catch(() => ({ ready: false })) });
    case 'la-make': mustAllow(who, ['luq']); await core.rateLimit('hq-la', who.email, 600, 60 * 60 * 1000, 'That’s a lot of recording this hour — please wait a little.'); return require('../listen').make(String(body.bank || 'lifeuk'), body.items, String(body.voice || ''), String(body.model || 'flash'), who.email);
    case 'la-forget': mustAllow(who, ['luq']); return require('../listen').forget(String(body.bank || 'lifeuk'), body.ids);
    case 'qv-speak': {
      await core.rateLimit('hq-qvspeak', who.email, 400, 60 * 60 * 1000, 'That’s a lot of voice lines this hour — please wait a little.');
      return require('../quizvideo').speak(body);
    }
    case 'qv-bg': {
      await core.rateLimit('hq-qvbg', who.email, 60, 60 * 60 * 1000, 'That’s a lot of pictures this hour — please wait a little.');
      return require('../quizvideo').background(body);
    }
    case 'qv-bg-set': return require('../quizvideo').setBackground(body);
    case 'qv-bg-prompts': return require('../quizvideo').bgPrompts(body);   // 📋 free — just the words, no picture made
    case 'qv-save': return require('../quizvideo').save(body, who.email);
    case 'qv-rename': return require('../quizvideo').rename(body.id, body.name);
    case 'qv-list': return { items: await require('../quizvideo').list() };
    case 'qv-load': return require('../quizvideo').load(body.id);
    case 'qv-del': return require('../quizvideo').remove(body.id);
    case 'qv-app-pub': return require('../quizapp').publish(body.id, body.lines);   // 📺 show a saved quiz in the app
    case 'qv-app-unpub': return require('../quizapp').unpublish(body.id);
    case 'qv-app-ids': return { ids: await require('../quizapp').publishedIds() };
    case 'qv-bg-saved': return { saved: await require('../quizvideo').savedBackgrounds(body.bank, body.ids) };
    case 'sc-styles': return { styles: await require('../stylecar').styles() };
    case 'tc-cut': {   // ✂️ remove a photo's background (fal.ai BiRefNet)
      await core.rateLimit('hq-cut', who.email, 120, 60 * 60 * 1000, 'That\u2019s a lot of cut-outs this hour — please wait a little.');
      return require('../cutout').start(body.dataUrl);
    }
    // 🚶 walk-through carousel walkers
    case 'wk-list': return require('../walk').list();
    case 'wk-src-start': return require('../walk').srcStart(body);
    case 'wk-src-part': return require('../walk').srcPart(body);
    case 'wk-cut': await core.rateLimit('hq-wkcut', who.email, 40, 60 * 60 * 1000, 'That’s a lot of clips this hour — please wait a little.'); return require('../walk').cut(body);
    case 'wk-check': return require('../walk').check(body, who.email);
    case 'wk-rename': return require('../walk').rename(body);
    case 'wk-del': return require('../walk').remove(body);
    case 'tc-cut-check': return require('../cutout').check(body.job);
    case 'sc-analyze': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.');
      return require('../stylecar').analyze(body.images);
    }
    case 'sc-write': {
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.');
      return require('../stylecar').write(body);
    }
    case 'sc-style-save': return require('../stylecar').saveStyle(body, who.email);
    case 'sc-style-del': return { styles: await require('../stylecar').delStyle(String(body.id || '')) };
    case 'tc-dm': {   // 💬 an Instagram DM → ❓ FAQ carousel (screenshots read once, never kept; sender anonymous)
      await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.');
      return require('../dmpost').make(body);
    }
    case 'tc-tweet': {   // 🐦 read an X post for Tweet → Carousel
      await core.rateLimit('hq-tweet', who.email, 120, 60 * 60 * 1000, 'That\u2019s a lot of X posts this hour — please wait a little.');
      return require('../tweet').get(body);
    }
    case 'tc-save': return { item: await tplcar.save(body.item, who.email) };
    case 'tc-delete': { await tplcar.remove(String(body.id || '')); return { ok: true }; }
    case 'igc-delete': { await igcomment.remove(body.id); return { ok: true }; }
    case 'subs': return { subs: await eventsub.list() };
    case 'sub-approve': {
      const post = await eventsub.approve(String(body.id || ''), body.item, who.email);
      await core.audit(who.email, 'hq_sub_approve', { id: body.id, post: post.id });
      return { post, subs: await eventsub.list(), app: appFor(who, await apppub.list()) };
    }
    case 'sub-decline': {
      await eventsub.decline(String(body.id || ''), who.email);
      await core.audit(who.email, 'hq_sub_decline', { id: body.id });
      return { subs: await eventsub.list() };
    }
    case 'sub-delete': {
      await eventsub.remove(String(body.id || ''));
      return { subs: await eventsub.list() };
    }
    case 'app-delete': {
      await apppub.remove(String(body.id || ''));
      await core.audit(who.email, 'hq_app_delete', { id: String(body.id || '') });
      return { ok: true, app: appFor(who, await apppub.list()) };
    }
    case 'bday-art': case 'bday-art-make': case 'bday-art-del': {
      if (!has(['mplan'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the birthday card art.');
      const bday = require('../bday');
      if (body.action === 'bday-art-make') { await core.rateLimit('hq-pic', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of images this hour — please wait a little.'); return { art: await bday.makeArt(String(body.key || ''), String(body.size || '')), designs: Object.keys(bday.ART), groups: bday.GROUPS }; }
      if (body.action === 'bday-art-del') return { art: await bday.removeArt(String(body.key || ''), String(body.size || '')), designs: Object.keys(bday.ART), groups: bday.GROUPS };
      return { art: await bday.artIndex(), designs: Object.keys(bday.ART), groups: bday.GROUPS };
    }
    case 'dir-list': case 'dir-save': case 'dir-delete': case 'dir-preview': case 'dir-apply': {
      // 🏢 the business directory (admin only)
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the directory.');
      const bizdir = require('../bizdir');
      if (body.action === 'dir-preview') return { preview: await bizdir.previewImport(String(body.csv || '')) };
      if (body.action === 'dir-apply') { const stats = await bizdir.applyImport(String(body.csv || ''), !!body.hideGone, who.email); await core.audit(who.email, 'hq_dir_import', stats); return { stats, items: await bizdir.all(), info: await bizdir.info() }; }
      if (body.action === 'dir-save') {
        const raw = Object.assign({}, body.item || {}); const data = raw.imgData; delete raw.imgData;
        const car = raw.carData; delete raw.carData;   // 🎠 picture just for the Featured carousel (e.g. their flyer)
        if (car) { const slug = raw.origSlug || raw.slug || bizdir.slugify(raw.name); raw.carImg = await require('../bizimg').put(slug + '~car', car, 'upload'); }
        else if (raw.carImg === '') { const slug = raw.origSlug || raw.slug; if (slug) await require('../bizimg').remove(slug + '~car'); }
        if (data) { const slug = raw.origSlug || raw.slug || bizdir.slugify(raw.name); raw.slug = raw.slug || slug; raw.img = await require('../bizimg').put(slug, data, raw.imgSrc === 'card' ? 'card' : 'upload'); }
        delete raw.imgSrc;
        // 📸 gallery (up to 6 photos, shown on Featured business pages): keep the ones still listed, add new uploads, delete removed ones
        if (Array.isArray(raw.galleryAdd) || Array.isArray(raw.gallery)) {
          const bizimg = require('../bizimg'), slug = raw.origSlug || raw.slug || bizdir.slugify(raw.name);
          const old = ((await bizdir.all()).find(x => x.slug === slug) || {}).gallery || [];
          const keep = (Array.isArray(raw.gallery) ? raw.gallery : old).filter(u => old.includes(u));
          const add = (Array.isArray(raw.galleryAdd) ? raw.galleryAdd : []).slice(0, Math.max(0, 6 - keep.length));
          const added = []; for (const d of add) added.push(await bizimg.put(slug + '~g' + Date.now().toString(36) + added.length, d, 'upload'));
          for (const u of old.filter(u => !keep.includes(u))) { const m = String(u).match(/\/bimg\/([^/]+)-[a-z0-9]{1,8}\.(jpg|png|webp)$/i); if (m) await bizimg.remove(decodeURIComponent(m[1])); }
          raw.gallery = keep.concat(added);
        }
        delete raw.galleryAdd;
        // ⭐ Featured / Verified ticked in HQ stick (the website sync won't undo them)
        { const old = (await bizdir.all()).find(x => x.slug === (raw.origSlug || raw.slug));
          if (old && typeof raw.featured === 'boolean' && raw.featured !== !!old.featured) raw.featSet = raw.featured;
          if (old && typeof raw.verified === 'boolean' && raw.verified !== !!old.verified) raw.verSet = raw.verified; }
        // ✏️ changed a listing that's on the directory website → keep your words (the website sync won't overwrite them) and list them under “Changes to copy to the website”
        { const old = (await bizdir.all()).find(x => x.slug === (raw.origSlug || raw.slug));
          if (old && (old.src === 'website' || old.uploadedAt)) {
            const ch = {}; for (const k of bizdir.OWNER_FIELDS) if (k !== 'img' && raw[k] !== undefined && String(raw[k] || '').trim() !== String(old[k] || '').trim() && String(raw[k] || '').trim()) ch[k] = raw[k];
            if (Object.keys(ch).length) { raw.ownerEd = Object.assign({}, old.ownerEd || {}, ch); raw.ownerEdAt = core.nowIso(); }
          } }
        const item = await bizdir.save(raw, who.email); await core.audit(who.email, 'hq_dir_save', { slug: item.slug }); }
      if (body.action === 'dir-delete') {
        const slug = String(body.slug || ''), b = (await bizdir.all()).find(x => x.slug === slug);
        if (b && body.never) await require('../finder').neverAdd(b, 'Removed from the directory (asked not to be listed)');
        await bizdir.remove(slug, who.email); await require('../bizimg').remove(slug); await core.audit(who.email, 'hq_dir_delete', { slug, never: !!body.never });
      }
      return { items: await bizdir.all(), info: await bizdir.info() };
    }
    case 'dm-share': case 'dm-share-stop': case 'dm-today': case 'dm-all': case 'dm-add': case 'dm-act': case 'dm-pages': case 'dm-tpl': case 'dm-ideas': case 'dm-search': case 'dm-shots': case 'dm-detail': case 'dm-remove': {
      // 📨 DM Outreach — cold DMs sent by hand from your marketing pages, tracked here (admin only)
      if (!has(['dm'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const dm = require('../igdm');
      if (body.action === 'dm-share') { await dm.setShare(body); return await dm.today(); }
      if (body.action === 'dm-share-stop') { await dm.stopShare(); return await dm.today(); }
      if (body.action === 'dm-today') return await dm.today();
      if (body.action === 'dm-detail') return { rec: await dm.detail(body.u) };
      if (body.action === 'dm-remove') { const r = await dm.removeMany(body.us); await core.audit(who.email, 'hq_dm_remove', { n: r.removed }); return Object.assign(r, await dm.overview()); }
      if (body.action === 'dm-add') return Object.assign(await dm.add(body.usernames, body.source), await dm.overview());
      if (body.action === 'dm-shots') { await core.rateLimit('hq-igu', who.email, 60, 3600000, 'That’s a lot of screenshots — try again in an hour.'); return { usernames: await require('../igusers').fromImages(body.images) }; }
      if (body.action === 'dm-act') { const r = await dm.act(body.u, String(body.what || ''), { page: body.page, pageName: body.pageName, ver: body.ver, notes: body.notes, text: body.text }); return { rec: r }; }
      if (body.action === 'dm-pages') { await dm.savePages(body.pages); await core.audit(who.email, 'hq_dm_pages', {}); }
      if (body.action === 'dm-tpl') { await dm.saveTpl(body.tpl || {}); await core.audit(who.email, 'hq_dm_tpl', {}); }
      if (body.action === 'dm-ideas') { await core.rateLimit('hq-dmai', who.email, 60, 3600000, 'Try again in a little while.'); return await dm.ideas(body.city, body.interest); }
      if (body.action === 'dm-search') { await core.rateLimit('hq-dmai', who.email, 60, 3600000, 'Try again in a little while.'); return { accounts: await dm.searchPages(body.q) }; }
      return await dm.overview();
    }
    case 'market-list': case 'market-get': case 'market-img': case 'market-save': case 'market-delete': case 'market-allowance': case 'market-review': case 'market-ai': case 'market-link': case 'market-linkimg': case 'market-cats': case 'market-addcat': case 'market-frombiz': {
      // 🛍️ Marketplace (HQ), admin only — the same actions as Studio Admin, plus ✨ fill a product from photos + your words
      if (!has(['mkt'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can manage the Marketplace.');
      if (body.action === 'market-ai') return await require('../marketai').fill(body.images, body.text, who.email);
      if (body.action === 'market-link') return await require('../marketlink').fill(String(body.link || ''), who.email);   // 🔗 from a product link
      if (body.action === 'market-frombiz') return await require('../marketbiz').fromBiz(String(body.slug || ''), who.email);   // ⭐ Spotlight → 🛍️ Create product
      if (body.action === 'market-cats') return { cats: await require('../market').cats() };
      if (body.action === 'market-addcat') return { cats: await require('../market').addCat(String(body.name || ''), String(body.emoji || '')) };
      if (body.action === 'market-linkimg') return { dataUrl: await require('../marketlink').photo(String(body.url || '')) };
      return await require('./admin').marketAction(body.action, body, ctx, who.email);
    }
    case 'sun-get': case 'sun-make': case 'sun-save': case 'sun-approve': case 'sun-test': case 'sun-preview': case 'sun-wa': case 'sun-options': {
      // 📰 Sunday Update (admin only) — nothing is sent unless approved here
      if (!has(['sun'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can do this.');
      const sunday = require('../sunday');
      const week = /^\d{4}-\d{2}-\d{2}$/.test(String(body.week || '')) ? body.week : sunday.weekOf();
      if (body.action === 'sun-make') { await sunday.make(week, !!body.force); await core.audit(who.email, 'hq_sunday_draft', { week }); }
      if (body.action === 'sun-save') await sunday.save(week, body.issue || {}, who.email);
      if (body.action === 'sun-approve') { await sunday.approve(week, !!body.on, who.email); await core.audit(who.email, body.on ? 'hq_sunday_approve' : 'hq_sunday_unapprove', { week }); }
      if (body.action === 'sun-test') { const to = core.normalizeEmail(body.to || '') || who.email; if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) throw new HttpError(400, 'bad_email', 'That email doesn’t look right.'); return sunday.sendTest(week, to); }   // 📧 test to any address Auntie Tobi types (defaults to her HQ email)
      if (body.action === 'sun-options') return sunday.options(week);
      if (body.action === 'sun-preview' || body.action === 'sun-wa') {
        const issue = await core.getJson('sunday/issue/' + week);
        if (!issue) throw new HttpError(404, 'not_found', 'Make the draft first.');
        if (body.action === 'sun-wa') return { text: sunday.whatsapp(issue) };
        const h = sunday.subHash(who.email), ahead = await sunday.weekAhead(h, week);
        return { html: sunday.render(issue, { name: ahead.name, town: ahead.town, ahead }).html };
      }
      return sunday.forHq(week);
    }
    case 'gu-list': case 'gu-save': case 'gu-step': case 'gu-del': case 'gu-reopen': case 'gu-lib': case 'gu-libadd': case 'gu-listing': case 'gu-settings': case 'gu-ai-audit': case 'gu-ai-plan': case 'gu-ai-comps': case 'gu-ai-find': case 'gu-ai-checklist': case 'gu-checks': case 'gu-check-mark': case 'gu-check-del': case 'gu-check-convert': case 'gu-check-make': case 'gu-check-read': case 'gu-check-edit': case 'gu-check-email': {
      // ✨ Instagram Glow-Up clients (admin only)
      if (!has(['glow'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see this.');
      const gu = require('../glowup');
      if (body.action === 'gu-save') return { client: await gu.save(body.client, who.email) };
      if (body.action === 'gu-step') return { client: await gu.step(body.id, body.n, !!body.on) };
      if (body.action === 'gu-del') return gu.del(body.id);
      if (body.action === 'gu-reopen') return { client: await gu.reopenForm(body.id) };
      if (body.action === 'gu-lib') return { lib: await gu.lib() };
      if (body.action === 'gu-checks') return { checks: await require('../igcheck').list() };
      if (body.action === 'gu-check-mark') { const f = {}; ['contacted', 'replied'].forEach(k => { if (k in body) f[k] = !!body[k]; }); if (body.sent) f.sent = body.sent; return { check: await require('../igcheck').mark(body.id, f) }; }
      if (body.action === 'gu-check-read') return { profile: await require('../igcheck').readProfile(body.shots) };
      if (body.action === 'gu-check-make') return { check: await require('../igcheck').make(ctx.event, body, who.email) };
      if (body.action === 'gu-check-edit') return { check: await require('../igcheck').edit(body.id, body) };
      if (body.action === 'gu-check-email') return require('../igcheck').emailIt(body.id, body.subject, body.body, who.email);
      if (body.action === 'gu-check-del') return require('../igcheck').del(body.id);
      if (body.action === 'gu-check-convert') return { client: await require('../igcheck').convert(body.id, who.email) };
      if (body.action === 'gu-ai-checklist') return gu.aiChecklist(body.id);
      if (body.action === 'gu-ai-comps') return gu.aiComps(body.id, body.shots, body.notes);
      if (body.action === 'gu-ai-find') return gu.aiFind(body.id);
      if (body.action === 'gu-ai-plan') return gu.aiPlan(body.id, body.kind);
      if (body.action === 'gu-ai-audit') return gu.aiAudit(body.id, body.shots, body.notes);
      if (body.action === 'gu-settings') return { settings: await gu.setSettings(body.settings) };
      if (body.action === 'gu-listing' && body.q != null) return { results: await directory.search(ctx.event, String(body.q).slice(0, 80), 8) };
      if (body.action === 'gu-listing') {
        const slug = directory.slugFromLink(body.link), b = slug ? await directory.bySlug(ctx.event, slug) : null;
        if (!b) throw new HttpError(404, 'not_found', 'Couldn’t find that listing — it looks like auntietobi.co.uk/biz/their-business');
        return { listing: { slug: b.slug, name: b.name, cat: b.cat || '', loc: b.loc || '', desc: b.desc || '', wa: b.wa || '', phone: b.phone || '', ig: b.ig || '', website: b.website || '', url: directory.publicListing(b).url } };
      }
      if (body.action === 'gu-libadd') return { lib: await gu.libAdd(body.cat, body.comps) };
      return gu.list();
    }
    case 'fl-get': case 'fl-add': case 'fl-del': case 'fl-target': {
      // 📈 Instagram + WhatsApp Channel follower tracker (admin only)
      if (!has(['fol'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see this.');
      const fl = require('../followers');
      if (body.action === 'fl-add') return fl.add(body.day, body.ig, body.ch);
      if (body.action === 'fl-del') return fl.del(body.day);
      if (body.action === 'fl-target') return fl.target(body.kind, body.n, body.by);
      return fl.get();
    }
    case 'learn-stats': {
      // 🎓 practice-test learners who saved their progress (admin only)
      if (!has(['lrn'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see this.');
      return require('../learners').stats();
    }
    case 'myplan-stats': {
      // 💚 My Plan sign-ups — counts only, never anyone's plan (admin only)
      if (!has(['mplan'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see this.');
      return require('../myplan').stats();
    }
    case 'tx-piece': case 'tx-make': case 'tx-list': case 'tx-save': case 'tx-delete': {
      // 🎙️ Transcribe a video — admin only (tx-piece is also used by 💬 Comment Assistant for anyone who can open it)
      if (!has(['tx']) && body.action !== 'tx-piece') throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const tx = require('../transcribe');
      if (body.action === 'tx-piece') return await tx.piece(body.audio, body.prev, body.lang, who.email);
      if (body.action === 'tx-make') return await tx.make(body.kind, body.text, who.email);
      if (body.action === 'tx-save') return await tx.save(body.item || {});
      if (body.action === 'tx-delete') return await tx.remove(String(body.id || ''));
      return { items: await tx.list() };
    }
    case 'hq-fill': case 'hq-write': {   // ✨ fill a listing from a website / Instagram / screenshots, ✍️ rewrite its descriptions (admin only, like the directory)
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the directory.');
      const ab = require('../addbiz');
      if (body.action === 'hq-fill') return await ab.hqFill({ web: body.web, ig: body.ig, shots: body.shots, notes: body.notes, current: body.current, wantPic: !!body.wantPic }, who.email);
      return await ab.hqWrite(body.current, body.notes, who.email);
    }
    case 'abiz-list': case 'abiz-review': case 'abiz-delete': case 'abiz-listed': case 'abiz-preview': case 'abiz-announce': {
      // ➕ Add your business — owners' new listings, claims and name changes (admin only)
      if (!has(['abiz'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const ab = require('../addbiz');
      if (body.action === 'abiz-review') await ab.review(String(body.id || ''), body.decision === 'approve' ? 'approve' : 'decline', body.edits || null, who.email);
      if (body.action === 'abiz-review' && body.decision === 'approve') await require('../websheet').soon(who.email);   // 🌐 on to the website as PENDING
      if (body.action === 'abiz-delete') await ab.removeSub(String(body.id || ''));
      if (body.action === 'abiz-listed') { const r = await ab.sendListed(Array.isArray(body.slugs) ? body.slugs : null, who.email); await core.audit(who.email, 'hq_addbiz_listed', r); return Object.assign(await ab.hqList(), { sentNow: r.sent }); }
      if (body.action === 'abiz-preview') return { mail: await ab.previewEmail(String(body.id || ''), String(body.slug || '')) };
      if (body.action === 'abiz-announce') { const r = await ab.announceSend(who.email, body.test ? who.email : ''); return Object.assign(await ab.hqList(), { announceNow: r }); }
      return await ab.hqList();
    }
    case 'photos-status': case 'photos-run': case 'photos-retry': case 'photos-check': {
      // 📷 copy the website's business photos to Auntie Tobi (admin only)
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const bp = require('../bizphotos');
      if (body.action === 'photos-retry') { await bp.retry(); return await bp.run(14000); }
      if (body.action === 'photos-run') return await bp.run(14000);
      if (body.action === 'photos-check') { const c = await bp.check(12000); return Object.assign(await bp.summary(), { check: c }); }
      return await bp.summary();
    }
    case 'owndir-status': case 'oldblog-run': case 'oldblog-retry': {
      // 🏠 moving off DirectoryEasy: what's been saved so far (admin only)
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const ob = require('../oldblog');
      if (body.action === 'oldblog-retry') await ob.retry();
      if (body.action !== 'owndir-status') return { blog: await ob.run(16000) };
      const D = await require('./dirsite')._t.data();
      return { photos: await require('../bizphotos').summary(), blog: await ob.summary(), live: { businesses: D.items.length, cats: D.cats.size, towns: D.towns.size } };
    }
    case 'dirhook-status': case 'dirsync-test': case 'dirsync-live': case 'dirsync-retry': case 'dirsync-dismiss': {
      // 🔄 live sync from the directory website (admin only)
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const ds = require('../dirsync');
      if (body.action === 'dirsync-test') return { read: await ds.testRead(body.url) };
      if (body.action === 'dirsync-live') await ds.setLive(!!body.on);
      if (body.action === 'dirsync-retry') { const r = await ds.retry(String(body.name || '')); const st = await require('../dirhook').status(); return Object.assign(st, { retried: r }); }
      if (body.action === 'dirsync-dismiss') await ds.dismiss(String(body.name || ''));
      return await require('../dirhook').status();
    }
    case 'img-settings': case 'img-compare': {
      // 🎨 which AI makes HQ's pictures, and a side-by-side test (admin only)
      if (!has(['imgm'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const em = require('../eventmedia');
      if (body.action === 'img-compare') { await core.rateLimit('hq-imgcmp', who.email, 30, 60 * 60 * 1000, 'That’s a lot of test images this hour — please wait a little.'); return { results: await em.compareImages(body.prompt, body.aspect, body.models, body.ref, body.quality) }; }
      if (body.set) { const r = await em.saveImageSettings(body.set); await core.audit(who.email, 'hq_image_model', r); }
      return await em.imageSettings();
    }
    case 'boost-list': case 'boost-save': {
      // 🚀 After posting checklist + 24-hour numbers (admin only)
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const boost = require('../boost');
      if (body.action === 'boost-save') return { item: await boost.save(body.item) };
      return { items: await boost.list() };
    }
    case 'ss-get': case 'ss-connect': case 'ss-run': case 'ss-auto': case 'ss-disconnect': {
      // 📬 School emails → School Tracker via the Gmail script (admin only)
      if (!has(['find'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      if (body.action === 'ss-run') await core.rateLimit('hq-ssrun', who.email, 60, 60 * 60 * 1000, 'That’s a lot of checks this hour — the script also checks every 10 minutes by itself.');
      return await require('../schoolsync').act(body.action, body);
    }
    case 'disc-list': case 'disc-save': case 'disc-del': case 'disc-img-put': case 'disc-img': case 'disc-dirpic': case 'disc-posted': case 'disc-unpost': case 'disc-club': case 'disc-mkt': case 'disc-mktpic': case 'disc-ev': case 'disc-evpic': case 'disc-nolly': case 'disc-ytpic': case 'disc-nlcover': case 'disc-nlcover-check': {
      // 📣 Business discovery posts (admin only)
      if (!has(['disc'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const disc = require('../discovery');
      if (body.action === 'disc-club') return { slugs: await disc.clubSlugs() };
      if (body.action === 'disc-mkt') return { items: await disc.mktList() };
      if (body.action === 'disc-ev') return { items: await disc.evList() };
      if (body.action === 'disc-evpic') return { dataUrl: await disc.evPic(body.id) };
      if (body.action === 'disc-nolly') return require('../nollyguide').discFilms(String(body.kind || ''), String(body.period || ''));   // 🎬 Nollywood posts
      if (body.action === 'disc-ytpic') return { dataUrl: await disc.ytPic(String(body.id || '')) };
      if (body.action === 'disc-nlcover') { await core.rateLimit('hq-nlcover', who.email, 12, 60 * 60 * 1000, 'That\u2019s a lot of thumbnails this hour — please wait a little.'); return require('../nollyguide').coverStart(String(body.title || ''), String(body.about || ''), who.email); }
      if (body.action === 'disc-nlcover-check') return require('../nollyguide').coverCheck(String(body.job || ''));
      if (body.action === 'disc-mktpic') return { dataUrl: await disc.mktPic(body.id) };
      if (body.action === 'disc-img-put') return { id: await disc.putImg(body.dataUrl) };
      if (body.action === 'disc-img') return { dataUrl: await disc.getImg(body.id) };
      if (body.action === 'disc-dirpic') return { dataUrl: await disc.dirPic(String(body.slug || '')) };
      if (body.action === 'disc-save') return { part: await disc.save(body.part || {}), items: await disc.list() };
      if (body.action === 'disc-del') await disc.remove(String(body.id || ''));
      if (body.action === 'disc-posted') await disc.posted(String(body.id || ''), body.url, who.email);
      if (body.action === 'disc-unpost') await disc.unpost(String(body.id || ''));
      return { items: await disc.list() };
    }
    case 'iga-all': case 'iga-rules': case 'iga-connect': case 'iga-disconnect': case 'iga-ice': {
      // ⚡ Auto-replies (admin only)
      if (!has(['iga'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const ig = require('../igauto');
      if (body.action === 'iga-connect') { const ts = String(Date.now()); return { url: ig.connectUrl(ts + '.' + core.hmac('igconnect:' + ts).slice(0, 32)) }; }
      if (body.action === 'iga-disconnect') { await ig.disconnect(String(body.id || '')); await core.audit(who.email, 'hq_iga_disconnect', { id: body.id }); }
      if (body.action === 'iga-rules') { await ig.saveRules(body.rules || {}); await core.audit(who.email, 'hq_iga_rules', {}); }
      if (body.action === 'iga-ice') { await ig.saveRules(Object.assign(await ig.rules(), { ice: body.ice || [] })); return Object.assign(await ig.overview(), { iceResult: await ig.applyIce() }); }
      return await ig.overview();
    }
    case 'wl-view': case 'wl-img': case 'wl-text': case 'wl-another': case 'wl-sent': case 'wl-unsend': case 'wl-mark': case 'wl-tpl': {
      // 💚 Welcome & nurture — new followers get a 3-step series, sent by hand; nothing is sent from HQ
      if (!has(['igu', 'dm'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const wl = require('../igwelcome'), a = body.action;
      if (a === 'wl-img') { await core.rateLimit('hq-igu', who.email, 60, 3600000, 'That’s a lot of screenshots — try again in an hour.'); return wl.fromImages(body.images); }
      if (a === 'wl-text') return wl.fromText(body.text);
      if (a === 'wl-another') return wl.another(body.u, body.step, body.n);
      if (a === 'wl-sent') return wl.sent(body.u, body.step, body.text);
      if (a === 'wl-unsend') return wl.unsend(body.u, body.step);
      if (a === 'wl-mark') return wl.mark(body.u, String(body.what || ''), body.city);
      if (a === 'wl-tpl') return wl.saveTpl(body);
      return wl.view();
    }
    case 'ml-get': case 'ml-cfg': {
      // 📒 message history for one username (Share to followers + DM Outreach)
      if (!has(['igu', 'dm'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const ml = require('../msglog');
      if (body.action === 'ml-cfg') { if (body.rest != null) await ml.setRest(body.rest); if (typeof body.prefer === 'boolean') await require('../activity').setPrefer(body.prefer); return ml.cfg(); }
      return ml.get(String(body.u || ''));
    }
    case 'sh-view': case 'sh-list': case 'sh-text': case 'sh-img': case 'sh-typed': case 'sh-import': case 'sh-notes': case 'sh-notes-save': case 'sh-remix': case 'sh-comm': case 'sh-person': case 'sh-out': case 'sh-next': case 'sh-sent': case 'sh-back': case 'sh-one': case 'sh-unone': case 'sh-finish': {
      // 📤 Share to followers — HQ rotates who gets each post; she sends them herself in Instagram (nothing is sent from here)
      if (!has(['igu', 'dm'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const sh = require('../share'), a = body.action;
      if (a === 'sh-list') return sh.list();
      if (a === 'sh-notes') return sh.notes();
      if (a === 'sh-notes-save') return sh.saveNotes(body.items, body.link);
      if (a === 'sh-remix') { await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That’s a lot of remixes this hour — please wait a little.'); return sh.remix(body.text, body.n); }
      if (a === 'sh-text') return sh.addText(body.text);
      if (a === 'sh-typed') return sh.addTyped(body.text);
      if (a === 'sh-import') return sh.addImport(body.names);
      if (a === 'sh-img') { await core.rateLimit('hq-igu', who.email, 60, 3600000, 'That’s a lot of screenshots — try again in an hour.'); return sh.addImages(body.images); }
      if (a === 'sh-comm') { await core.rateLimit('hq-igu-post', who.email, 60, 3600000, 'Try again in a little while.'); return sh.addCommenters(body.n); }
      if (a === 'sh-person') return sh.setPerson(body.u, body.f || {});
      if (a === 'sh-out') return sh.setOut(body.users, body.on !== false);
      if (a === 'sh-next') return sh.next(String(body.url || ''));
      if (a === 'sh-sent') return sh.sent(String(body.id || ''));
      if (a === 'sh-one') return sh.sentOne(String(body.id || ''), body.u, body.text);
      if (a === 'sh-unone') return sh.unsendOne(String(body.id || ''), body.u);
      if (a === 'sh-finish') return sh.finish(String(body.id || ''));
      if (a === 'sh-back') return sh.giveBack(String(body.id || ''));
      return sh.view();
    }
    case 'igu-status': case 'igu-text': case 'igu-img': case 'igu-post': {
      // 👥 Instagram usernames from a post's comments (admin only)
      if (!has(['igu'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const igu = require('../igusers');
      if (body.action === 'igu-status') return { connected: await igu.connected() };
      let r;
      if (body.action === 'igu-text') r = { usernames: body.likes ? igu.fromLikes(body.text) : igu.fromText(body.text) };
      if (body.action === 'igu-img') { await core.rateLimit('hq-igu', who.email, 60, 3600000, 'That’s a lot of screenshots — try again in an hour.'); r = { usernames: await igu.fromImages(body.images) }; }
      if (body.action === 'igu-post') { await core.rateLimit('hq-igu-post', who.email, 60, 3600000, 'Try again in a little while.'); r = await igu.fromOwnPost(String(body.link || '')); }
      r.inDirectory = await igu.matchDirectory(r.usernames);
      return r;
    }
    case 'crm-tpl': case 'crm-list': case 'crm-detail': case 'crm-act': case 'crm-email': case 'crm-settings': {
      // 🏢 Business directory tracking (admin only) — Club invites moved here from Business Studio Admin
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const crm = require('../crm'), invites = require('../invites');
      const slug = String(body.slug || '');
      if (body.action === 'crm-detail') return await crm.detail(slug);
      if (body.action === 'crm-tpl') { const st = await invites.load(); return { templates: invites.templates(st), perDay: st.settings.perDay }; }
      if (body.action === 'crm-act') {
        await invites.act(slug, String(body.act || ''), { days: body.days, notes: body.notes, via: body.via, email: body.email, date: body.date, text: body.text });
        if (body.act === 'joined') await require('../outreach').mark(slug, 'joined').catch(() => {});
        await core.audit(who.email, 'hq_crm_' + body.act, { slug });
        return await crm.detail(slug);
      }
      if (body.action === 'crm-email') { const r = await crm.sendEmail(slug, body.subject, body.body, who.email); await core.audit(who.email, 'hq_crm_email', { slug }); return Object.assign(await crm.detail(slug), { sentTo: r.to }); }
      if (body.action === 'crm-settings') { await invites.saveSettings(body.settings || {}); await core.audit(who.email, 'hq_crm_settings', {}); }
      return await crm.list();
    }
    case 'out-overview': case 'out-settings': case 'out-send': case 'out-hand': case 'out-hand-done': case 'out-mark': case 'out-preview': {
      // 📧 business email journeys (admin only)
      if (!has(['out'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can send outreach emails.');
      const out = require('../outreach');
      if (body.action === 'out-settings') { await out.saveSettings(body.settings || {}); await core.audit(who.email, 'hq_out_settings', body.settings || {}); }
      if (body.action === 'out-send') { const r = await out.sendBatch(25); await core.audit(who.email, 'hq_out_send', r); return r; }
      if (body.action === 'out-hand') return await out.handMessage(String(body.slug || ''));
      if (body.action === 'out-hand-done') await out.markHand(String(body.slug || ''));
      if (body.action === 'out-mark') { await out.mark(String(body.slug || ''), ['joined', 'stop', 'restart', 'start-new', 'start-c', 'start-u'].includes(body.what) ? body.what : 'stop'); await core.audit(who.email, 'hq_out_mark', { slug: body.slug, what: body.what }); if (/^start-/.test(body.what)) { const now = await out.sendNow(String(body.slug || '')); await core.audit(who.email, 'hq_out_sendnow', Object.assign({ slug: body.slug }, now)); return { now }; } }
      if (body.action === 'out-preview') return await out.previewFor(String(body.slug || ''), String(body.step || ''));
      return await out.overview();
    }
    case 'mail-list': case 'mail-save': case 'mail-restore': case 'mail-test': case 'mail-preview': case 'mail-add': case 'mail-remove': case 'mail-wel': case 'mail-wel-preview': case 'mail-wel-test': {
      // 📝 email templates (admin only)
      if (!has(['mail'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the emails.');
      const emails = require('../emails');
      const id = String(body.id || '');
      if (body.action === 'mail-save') { const t = await emails.save(id, body.subject, body.body, who.email); await core.audit(who.email, 'hq_mail_save', { id }); return { item: t }; }
      if (body.action === 'mail-restore') { const t = await emails.restore(id); await core.audit(who.email, 'hq_mail_restore', { id }); return { item: t }; }
      if (body.action === 'mail-add') {
        if (body.series) { await require('../welcome').save({ add: { days: body.day, subject: body.name, text: '' } }, String(body.series)); await core.audit(who.email, 'hq_mail_add', { series: body.series }); }
        else { const nid = await emails.addExtra(String(body.j || ''), body.day, body.name, who.email); await core.audit(who.email, 'hq_mail_add', { id: nid }); }
        return await emails.list();
      }
      if (body.action === 'mail-remove') {
        if (body.series) await require('../welcome').save({ remove: id }, String(body.series)); else if (/^x/.test(id)) await emails.removeExtra(id);
        else if (body.undo) await emails.restoreBuiltIn(id); else await emails.removeBuiltIn(id);
        await core.audit(who.email, 'hq_mail_remove', { id, series: body.series || '' });
        return await emails.list();
      }
      if (body.action === 'mail-wel-preview' || body.action === 'mail-wel-test') {
        const st = body.step || {}, pv = require('../welcome').welcomeEmailPreview({ subject: String(st.subject || ''), text: String(st.text || ''), emailBody: String(st.emailBody || '') }, 'Ada’s Kitchen', String(body.series || 'free'));
        if (body.action === 'mail-wel-preview') return Object.assign(pv, { business: 'Ada’s Kitchen (sample)' });
        await core.rateLimit('hq-mailtest', who.email, 20, 3600000, 'That’s a lot of test emails — try again in an hour.');
        if (!(await core.sendEmail([who.email], '[TEST] ' + pv.subject, pv.text, pv.html))) throw new HttpError(502, 'send_failed', 'The test email didn’t send.');
        return { to: who.email, business: 'Ada’s Kitchen (sample)' };
      }
      if (body.action === 'mail-wel') {
        // a Business Studio welcome message (same settings as Business Studio Admin → Messages)
        const st = body.step || {};
        await require('../welcome').save({ steps: [{ id: String(st.id || ''), days: st.days, text: st.text, subject: st.subject, on: st.on !== false, email: st.email !== false, emailBody: typeof st.emailBody === 'string' ? st.emailBody : undefined }] }, String(body.series || ''));
        await core.audit(who.email, 'hq_mail_wel', { series: body.series, id: st.id });
        return await emails.list();
      }
      if (body.action === 'mail-preview' && emails.T[id] && emails.T[id].sys) {
        const SAMPLE = { name: 'Ada', until: '3 November 2027', studio_link: core.appUrl(), email: 'ada@example.com', marketplace_link: core.siteBase() + '/marketplace/list', code: '482913', brand: 'Auntie Tobi Business Studio', credits: 300, expires: '3 November 2027', plan: 'Business Studio Plus', credits_per_day: 50, price: '£50', date: '10 November 2026', period: 'year', cancel_link: core.appUrl() + '?cancel=1', keep_link: core.appUrl(), after_plan: 'the Free plan', number: '12345678', note: 'Your note appears here.', message: 'Thank you for your message! Here is my reply…', idea: 'Please add a stock list', reply: 'Great idea — it’s on our list.', status: 'Planned', listing: 'Party jollof tray', link: core.siteBase() + '/marketplace', how_to_update: 'Update it in your Business Studio.', outcome: 'We’re not able to list it at the moment.' };
        if (emails.T[id].group === 'sys-ev') {   // 🎉 event organiser emails: sample event, no WhatsApp Channel link (for now)
          const EV = { organiser_name: 'Bisi', event_title: 'Jollof Festival Manchester', event_link: core.siteBase() + '/blog/at-jollof-festival-manchester', promo_link: 'https://auntietobi.co.uk/event-promotion', unsubscribe_link: core.siteBase() + '/eu/sample' };
          return Object.assign(emails.renderWith({ subject: String(body.subject || emails.T[id].subject), body: String(body.body || emails.T[id].body) }, EV, 'You’re receiving this because your event is listed on Auntie Tobi. Don’t want emails from Auntie Tobi? Unsubscribe: {unsubscribe_link}', { noChannel: true }), { business: 'a sample event' });
        }
        return Object.assign(emails.renderWith({ subject: String(body.subject || emails.T[id].subject), body: String(body.body || emails.T[id].body) }, SAMPLE, ''), { business: 'sample details' });
      }
      if (body.action === 'mail-test' && emails.T[id] && emails.T[id].sys) {
        await core.rateLimit('hq-mailtest', who.email, 20, 3600000, 'That’s a lot of test emails — try again in an hour.');
        const pv = await handlerSelf({ action: 'mail-preview', id, subject: body.subject, body: body.body });
        if (!(await core.sendEmail([who.email], '[TEST] ' + pv.subject, pv.text, pv.html))) throw new HttpError(502, 'send_failed', 'The test email didn’t send.');
        return { to: who.email, business: 'sample details' };
      }
      if (body.action === 'mail-preview') {
        const t = await emails.def(id); if (!t) throw new HttpError(404, 'not_found', 'Unknown email.');
        const dir = await require('../bizdir').all(), b = dir.find(x => !x.featured && !x.hidden && x.email && x.desc) || dir[0];
        const v = { business_name: b.name, category: String((b.cats && b.cats[0]) || b.cat || '').split('>').pop().trim(), town: b.loc || 'the UK', listing_link: core.siteBase() + '/biz/' + b.slug, claim_link: core.siteBase() + '/claim/' + encodeURIComponent(b.slug), remove_link: core.siteBase() + '/remove/…', unsubscribe_link: core.siteBase() + '/u/…', studio_link: core.siteBase() + '/business-studio', club_link: core.siteBase() + '/business-club', personal_line: body.personal ? 'Your ' + (b.cat || 'work') + ' looks lovely.' : '' };
        return Object.assign(emails.renderWith({ subject: String(body.subject || t.subject), body: String(body.body || t.body) }, v, emails.FOOTER_OUT), { business: b.name });
      }
      async function handlerSelf(b2) {
        const SAMPLE = { name: 'Ada', until: '3 November 2027', studio_link: core.appUrl(), email: 'ada@example.com', marketplace_link: core.siteBase() + '/marketplace/list', code: '482913', brand: 'Auntie Tobi Business Studio', credits: 300, expires: '3 November 2027', plan: 'Business Studio Plus', credits_per_day: 50, price: '£50', date: '10 November 2026', period: 'year', cancel_link: core.appUrl() + '?cancel=1', keep_link: core.appUrl(), after_plan: 'the Free plan', number: '12345678', note: 'Your note appears here.', message: 'Thank you for your message! Here is my reply…', idea: 'Please add a stock list', reply: 'Great idea — it’s on our list.', status: 'Planned', listing: 'Party jollof tray', link: core.siteBase() + '/marketplace', how_to_update: 'Update it in your Business Studio.', outcome: 'We’re not able to list it at the moment.' };
        return emails.renderWith({ subject: String(b2.subject || emails.T[b2.id].subject), body: String(b2.body || emails.T[b2.id].body) }, SAMPLE, '');
      }
      if (body.action === 'mail-test') { await core.rateLimit('hq-mailtest', who.email, 20, 3600000, 'That’s a lot of test emails — try again in an hour.'); return await require('../outreach').sendTest(id, who.email, String(body.slug || ''), body.subject && body.body ? { subject: String(body.subject), body: String(body.body) } : null); }
      return await emails.list();
    }
    case 'chat-series': case 'chat-series-start': case 'chat-series-step': case 'chat-series-brief': {
      // 🎬 Content series — Auntie Tobi's 56 series, written from her master brief (only when asked; never posted)
      const cs = require('../contentseries');
      if (body.action === 'chat-series') return Object.assign(await cs.catalog(who.email), { brief: who.isAdmin ? await cs.brief() : undefined, isAdmin: who.isAdmin });
      if (body.action === 'chat-series-brief') {
        if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the brief.');
        const b = body.reset ? await cs.resetBrief() : await cs.saveBrief(body.text, who.email);
        await core.audit(who.email, 'hq_series_brief', { reset: !!body.reset }); return { brief: b };
      }
      await core.rateLimit('hq-chat', who.email, 120, 60 * 60 * 1000, 'That’s a lot of messages this hour — please wait a little.');
      if (body.action === 'chat-series-start') return cs.start(who.email, body.req);
      return cs.step(who.email, body.id);
    }
    case 'cc-list': return require('../clubcheck').list(body.month);
    case 'cc-prep': return require('../clubcheck').prepare(body.month, 15000, body.email || '', !!body.force);
    case 'cc-update': return { row: await require('../clubcheck').update(body.month, body.email, body.patch || {}, who.email) };
    case 'cc-email': {
      await core.rateLimit('hq-cc-mail', who.email, 200, 60 * 60 * 1000, 'That’s a lot of emails this hour — please wait a little.');
      const row = await require('../clubcheck').sendEmail(body.month, body.email, who.email); await core.audit(who.email, 'hq_clubcheck_email', { to: body.email }); return { row };
    }
    case 'cc-themes': return { themes: await require('../clubcheck').saveThemes(body.themes) };
    case 'chat-state': case 'chat-get': case 'chat-send': case 'chat-del': case 'chat-rename': case 'chat-prompt': case 'chat-prompt-del': case 'chat-cap': case 'chat-sched-save': case 'chat-sched-del': case 'chat-sched-run': {
      // 💬 Ask Auntie — private assistant (anyone with the "Ask Auntie" page; each person sees only their own chats)
      const ac = require('../askchat');
      if (body.action === 'chat-send') { await core.rateLimit('hq-chat', who.email, 120, 60 * 60 * 1000, 'That’s a lot of messages this hour — please wait a little.'); return ac.send(who.email, body); }
      if (body.action === 'chat-get') { const conv = await ac.get(who.email, body.id); await ac.seen(who.email, body.id); return { conv, items: await ac.list(who.email) }; }
      const sc = require('../asksched');
      if (body.action === 'chat-sched-save') { await sc.save(who.email, body.sched || {}); }
      if (body.action === 'chat-sched-del') { await sc.remove(who.email, String(body.id || '')); }
      if (body.action === 'chat-sched-run') { await core.rateLimit('hq-chat', who.email, 120, 60 * 60 * 1000, 'That’s a lot of messages this hour — please wait a little.'); const r = await sc.runOne(who.email, String(body.id || '')); return Object.assign(await ac.state(who.email), { isAdmin: who.isAdmin, conv: await ac.get(who.email, r.cid) }); }
      if (body.action === 'chat-del') return ac.remove(who.email, body.id);
      if (body.action === 'chat-rename') return ac.rename(who.email, body.id, body.title);
      if (body.action === 'chat-prompt') return { prompts: await ac.savePrompt(who.email, body.prompt) };
      if (body.action === 'chat-prompt-del') return { prompts: await ac.delPrompt(who.email, String(body.id || '')) };
      if (body.action === 'chat-cap') { if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the limit.'); await ac.setCap(body.capUsd); }
      return Object.assign(await ac.state(who.email), { isAdmin: who.isAdmin });
    }
    case 'cm-get': case 'cm-act': case 'cm-count': case 'cm-alerts': {   // 💬 article comments
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can manage comments.');
      const cm = require('../artcomments'), act = body.action;
      if (act === 'cm-count') return cm.count();
      if (act === 'cm-act') await cm.act(String(body.id || ''), String(body.op || ''), body.text, who.email);
      if (act === 'cm-alerts') {
        const op = String(body.op || '');
        if (op === 'test') { const n = require('../notify'), pr = require('../prefs'); await n.sendAll({ include_aliases: { external_id: [pr.pushId(who.email)] }, target_channel: 'push', headings: { en: '💬 Test — comment alerts work' }, contents: { en: 'You’ll get one of these for every new comment on Auntie Tobi.' }, web_url: `${core.siteBase()}/hq#cm`, chrome_web_icon: 'https://auntietobi.co.uk/tobi-face-256.png' }); }
        else await cm.alerts(who.email, op === 'on');
      }
      return cm.overview(who.email);
    }
    case 'art-opening': {   // ✍️ Fresh opening: suggest a new first paragraph for an article / news story, then keep it
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change articles.');
      const ap = require('../apppub'), op = require('../openers');
      const p = (await ap.list()).find(x => x.id === String(body.id || '') && x.kind === 'article');
      if (!p) throw new HttpError(404, 'not_found', 'That article has gone.');
      if (body.keep) { await ap.save({ id: p.id, kind: 'article', body: op.apply(p.body, body.text) }, who.email); return { ok: true }; }
      await core.rateLimit('hq-opening', who.email, 60, 60 * 60 * 1000);
      return op.suggest(p.body, p.src === 'uk-news' ? 'news' : 'article');
    }
    case 'seo-recat-ok': case 'seo-get': case 'seo-settings': case 'seo-suggest': case 'seo-add': case 'seo-add-many': case 'seo-series': case 'seo-mix': case 'seo-topic': case 'seo-write': case 'seo-job':
    case 'seo-publish': case 'seo-save': case 'seo-discard': case 'seo-recheck': case 'seo-biz': case 'seo-bizstate': case 'seo-app': case 'seo-send': case 'seo-img': case 'seo-cover': case 'seo-disc': case 'seo-discstate': case 'seo-sendprep': case 'seo-gal': case 'seo-coverplan': case 'seo-coverplan-save': case 'seo-preview': {   // 📝 SEO Blog — daily evergreen articles
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can run the SEO blog.');
      const sb = require('../seoblog'), act = body.action;
      if (act === 'seo-recat-ok') await core.cas('hq/seo/recat-2612', cur => (cur ? Object.assign(cur, { seen: core.nowIso() }) : undefined));   // 🏷️ she's seen the category changes
      else if (act === 'seo-settings') await sb.saveSettings(body.settings || {});
      else if (act === 'seo-suggest') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.'); const r = await sb.suggest(body.n, who.email); return Object.assign(await sb.overview(), r); }
      else if (act === 'seo-add') await sb.addTopic(body.topic || {}, who.email);
      else if (act === 'seo-mix') { const ok = await sb.mixQueue(); return Object.assign(await sb.overview(), { mixed: ok }); }
      else if (act === 'seo-series') { const r = await sb.addSeries(String(body.series || ''), who.email); return Object.assign(await sb.overview(), { series_added: r }); }
      else if (act === 'seo-add-many') { const r = await sb.addTopics(body.lines, body.topic || {}, who.email); return Object.assign(await sb.overview(), { added: r }); }
      else if (act === 'seo-topic') await sb.topicOp(String(body.id || ''), String(body.op || ''), body.topic || {});
      else if (act === 'seo-write') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.'); return sb.writeNow(who.email, body.id); }
      else if (act === 'seo-job') return sb.jobCheck(body.job);
      else if (act === 'seo-biz') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.'); return sb.writeBiz(body.slug, who.email); }
      else if (act === 'seo-bizstate') return { blogs: await sb.bizState() };
      else if (act === 'seo-img') await sb.setImage(String(body.id || ''), body.dataUrl || '', who.email);
      else if (act === 'seo-disc') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.'); return sb.startDisc(String(body.id || ''), who.email); }
      else if (act === 'seo-discstate') return { parts: await require('../discblog').status() };
      else if (act === 'seo-cover') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI pictures this hour — please wait a little.'); return sb.startCover(String(body.id || ''), who.email); }
      else if (act === 'seo-preview') { const p = (await require('../apppub').list()).find(x => x.id === String(body.id || '') && x.kind === 'article'); if (!p) throw new HttpError(404, 'not_found', 'That article has gone.'); return { html: await require('./articles').preview(p), slug: p.slug, live: p.status === 'live' }; }
      else if (act === 'seo-coverplan') { const plan = await sb.coverPlan(String(body.id || '')); return { plan, prompt: await sb.coverPrompt(String(body.id || ''), plan) }; }
      else if (act === 'seo-coverplan-save') { const plan = await sb.saveCoverPlan(String(body.id || ''), body.plan); return { plan, prompt: await sb.coverPrompt(String(body.id || ''), plan) }; }
      else if (act === 'seo-sendprep') return sb.reviewPreview(String(body.id || ''));
      else if (act === 'seo-gal') await sb.galleryOp(String(body.id || ''), String(body.op || ''), body, who.email);
      else if (act === 'seo-send') { const r = await sb.sendReview(String(body.id || ''), body.via === 'email' ? 'email' : 'wa', who.email, { subject: body.subject, text: body.text, saveTpl: !!body.saveTpl }); await core.audit(who.email, 'seo_review_sent', { id: body.id, via: body.via }); return Object.assign(await sb.overview(), { sent: r }); }
      else if (act === 'seo-app') await sb.setApp(String(body.id || ''), !!body.on, who.email);
      else if (act === 'seo-publish') { await sb.publish(String(body.id || ''), body.edits, who.email); await core.audit(who.email, 'seo_publish', { id: body.id }); }
      else if (act === 'seo-save') await sb.saveDraft(String(body.id || ''), body.edits, who.email);
      else if (act === 'seo-discard') await sb.discard(String(body.id || ''));
      else if (act === 'seo-recheck') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI drafts this hour — please wait a little.'); await sb.recheck(String(body.id || ''), who.email); }
      return sb.overview();
    }
    case 'ps-set': case 'ps-unset': case 'ps-spread': case 'ps-now': {   // 🗓️ scheduled blog posts (SEO Blog + UK News drafts)
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can schedule posts.');
      const ps = require('../postsched'), act = body.action, id = String(body.id || ''), kind = body.kind === 'news' ? 'news' : 'seo';
      let extra = {};
      if (act === 'ps-set') { await ps.set(id, kind, String(body.at || ''), !!body.app, who.email); await core.audit(who.email, 'post_scheduled', { id, at: body.at }); }
      else if (act === 'ps-unset') await ps.unset(id);
      else if (act === 'ps-spread') extra = { spread: await ps.spread(kind, String(body.day || ''), String(body.time || ''), !!body.app, who.email, body.ids) };
      else if (act === 'ps-now') {   // publish a scheduled one straight away
        const it = ((await ps.map(kind)).by || {})[id] || {};
        if (kind === 'news') await require('../newsfind').publish(id, { app: it.app !== false }, who.email); else await require('../seoblog').publish(id, { app: !!it.app }, who.email);
        await ps.unset(id);
      }
      return Object.assign(kind === 'news' ? await require('../newsfind').overview() : await require('../seoblog').overview(), extra);
    }
    case 'nws-get': case 'nws-settings': case 'nws-write': case 'nws-job': case 'nws-publish': case 'nws-save': case 'nws-discard': {   // 📰 Daily UK News
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can run the UK News writer.');
      const nf = require('../newsfind'), act = body.action, id = String(body.id || '');
      if (act === 'nws-settings') await nf.saveSettings(body.settings || {});
      else if (act === 'nws-write') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That’s a lot of AI drafts this hour — please wait a little.'); return nf.writeNow(who.email); }
      else if (act === 'nws-job') return nf.jobCheck(body.job);
      else if (act === 'nws-publish') { await nf.publish(id, body.edits, who.email); await core.audit(who.email, 'nws_publish', { id }); }
      else if (act === 'nws-save') await nf.saveDraft(id, body.edits, who.email);
      else if (act === 'nws-discard') await nf.discard(id);
      return nf.overview();
    }
    case 'evm-get': case 'evm-act': {   // 🎟️ events → Eventbrite matches
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change events.');
      const em = require('../evmatch');
      if (body.action === 'evm-act') return em.act(String(body.id || ''), String(body.what || ''), who.email);
      return em.summary();
    }
    case 'evf-get': case 'evf-settings': case 'evf-find': case 'evf-job': case 'evf-publish': case 'evf-skip': case 'evf-unskip': case 'evf-tell': case 'evf-roundup': case 'evf-preview': case 'rv-set': case 'rv-list': {   // 🔎 Daily Event Finder + ✅ reviewed ticks
      if (!has(['app'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use the event finder.');
      const ef = require('../evfind'), act = body.action, id = String(body.id || '');
      if (act === 'evf-settings') await ef.saveSettings(body.settings || {});
      else if (act === 'evf-find') { await core.rateLimit('hq-evfind', who.email, 6, 60 * 60 * 1000, 'That’s a lot of searches this hour — please wait a little.'); return ef.findNow(who.email); }
      else if (act === 'evf-job') return ef.jobCheck(body.job);
      else if (act === 'evf-publish') { const post = await ef.publish(id, body.edits, who.email); await core.audit(who.email, 'evf_publish', { id: post.id }); return Object.assign(await ef.overview(), { item: post }); }
      else if (act === 'evf-skip' || act === 'evf-unskip') await ef.skip(id, act === 'evf-unskip');
      else if (act === 'evf-tell') return ef.tell(id);
      else if (act === 'evf-preview') return { html: await require('./articles').previewEvent(await ef.draftOf(id, body.edits)), live: false };
      else if (act === 'evf-roundup') { const r = await ef.weeklyRoundup(true, 'event-finder'); return Object.assign(await ef.overview(), { roundup: r }); }
      else if (act === 'rv-set') { const item = await ef.setReviewed(id, body.on !== false, who.email); return { item: appFor(who, [item])[0], review: await ef.review() }; }
      else if (act === 'rv-list') return { review: await ef.review() };
      return ef.overview();
    }
    case 'web-get': case 'web-save': case 'web-img': {   // 🌐 Website page — banner, adverts, Featured, design, colours, blocks
      if (!has(['dir'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the website.');
      const sc = require('../sitecfg');
      if (body.action === 'web-img') return sc.putImg(body.dataUrl);
      if (body.action === 'web-save') { await sc.save(who, body.settings || {}); }
      return sc.forHq();
    }
    case 'brand-get': case 'brand-save': {   // 🎨 Brand colours — everyone reads, admin edits
      const br = require('../brand');
      return body.action === 'brand-save' ? br.save(who, body.colors) : br.get();
    }
    case 'ilr-get': case 'ilr-save': {
      // 🛂 ILR checklist (HQ → 🔒 Personal) — private to her own admin login
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.');
      const ilr = require('../ilr');
      return body.action === 'ilr-save' ? ilr.save(who, body.data || {}) : ilr.load(who);
    }
    case 'mn-get': case 'mn-save': case 'mn-add': case 'mn-sort': case 'mn-cat': case 'mn-del': case 'mn-pdf': case 'mn-read': case 'mn-wipe': {
      // 💷 My money 2027 — private to her own admin login (stored under her email); the team never gets it
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.');
      const mm = require('../mymoney'), act = body.action;
      if (act === 'mn-save') return mm.save(who, body.data || {});
      if (act === 'mn-add') return mm.addTx(who, body.tx);
      if (act === 'mn-sort') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI work this hour — please wait a little.'); return mm.sortRest(who); }
      if (act === 'mn-cat') return mm.setCat(who, String(body.id || ''), String(body.cat || ''), !!body.all);
      if (act === 'mn-del') return mm.delTx(who, body.ids);
      if (act === 'mn-pdf') return mm.pdfText(body.dataUrl);
      if (act === 'mn-read') { await core.rateLimit('hq-ai', who.email, 60, 60 * 60 * 1000, 'That\u2019s a lot of AI work this hour — please wait a little.'); return mm.read(String(body.text || ''), /^data:image\/(png|jpe?g|webp);base64,/.test(String(body.image || '')) ? String(body.image) : '', +body.year || 0); }
      if (act === 'mn-wipe') return mm.wipe(who);
      return mm.load(who);
    }
    case 'jb-del': case 'jb-clear': case 'jb-get': case 'jb-save': case 'jb-cv': case 'jb-profile': case 'jb-run': case 'jb-job': case 'jb-tailor': case 'jb-tl-save': case 'jb-tl-seen': case 'jb-docx': case 'jb-ideas': {
      // 🎯 Job Hunter — private to her own admin login
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.');
      const jb = require('../jobs');
      if (body.action === 'jb-save') return jb.save(who, body);
      if (body.action === 'jb-cv') return jb.setCv(who, body);
      if (body.action === 'jb-profile') return jb.refreshProfile(who);
      if (body.action === 'jb-run') return jb.start(who, false);
      if (body.action === 'jb-del') return jb.delJob(who, String(body.id || ''));   // 🗑 one job, for good
      if (body.action === 'jb-clear') return jb.clearExceptSaved(who);   // 🧹 everything except ⭐ saved (and jobs she's tailored or applied for)
      if (body.action === 'jb-job') return jb.setJob(who, String(body.id || ''), body.state, body.note);
      if (body.action === 'jb-tailor') return jb.startTailor(who, String(body.id || ''), body.note);
      if (body.action === 'jb-tl-save') return jb.saveTailored(who, String(body.id || ''), body);
      if (body.action === 'jb-tl-seen') return jb.seenTailor(who);
      if (body.action === 'jb-ideas') return jb.ideas(who, String(body.what || ''));
      if (body.action === 'jb-docx') return jb.docx(who, String(body.id || ''), body.which === 'letter' ? 'letter' : 'cv');
      return jb.load(who);
    }
    case 'pg-get': return require('../postgoal').stats(body.days);
    case 'pg-wa': mustAllow(who, ['app']); return require('../postgoal').setWa(body.day, !!body.on);
    case 'pg-ig': mustAllow(who, ['app']); return require('../postgoal').setIg(body.day, !!body.on);
    case 'pg-save': { if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the goal.'); return require('../postgoal').setGoals(body.goals); }
    case 'rt-get': case 'rt-save': {
      // ✅ My HQ routine — private to her own admin login
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.');
      const rt = require('../routine');
      return body.action === 'rt-save' ? rt.save(who, body.doc || {}) : rt.load(who);
    }
    case 'mr-get': case 'mr-save': {
      // 💞 My marriage 2027 — private to her own admin login
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.');
      const mr = require('../marriage');
      return body.action === 'mr-save' ? mr.save(who, body.doc || {}) : mr.load(who);
    }
    case 'fa-get': case 'fa-save': case 'fa-today': {
      // 🙏🏾 My faith 2027 — private to her own admin login
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.');
      const fa = require('../faith');
      if (body.action === 'fa-save') return fa.save(who, body.doc || {});
      if (body.action === 'fa-today') return fa.today(who);
      return fa.load(who);
    }
    case 'lf-get': case 'lf-save': case 'lf-item': case 'lf-reflect': case 'lf-today': {
      // 🔒 My 2027 plan — private to her own admin login; the team never gets it, whatever sections they have
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'This page is private.');
      const lf = require('../life');
      if (body.action === 'lf-save') return lf.save(who, body.plan || {});
      if (body.action === 'lf-item') return lf.setItem(who, String(body.aid || ''), String(body.tid || ''), body.f || {});
      if (body.action === 'lf-reflect') return lf.reflect(who, String(body.month || ''), body.f || {});
      if (body.action === 'lf-today') return lf.today(who);
      return lf.load(who);
    }
    case 'gl-acts': case 'gl-act': case 'gl-actadd': case 'gl-actdel': case 'gl-view': case 'gl-targets': case 'gl-num': case 'lt-list': case 'lt-add': case 'lt-set': case 'lt-reviewed': {
      // 🎯 2027 goals + 💡 Ideas for later (admin only)
      if (!has(['ideas'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const gl = require('../goals');
      if (body.action === 'gl-acts') return gl.actions();
      if (body.action === 'gl-act') return gl.actionSet(String(body.id || ''), body.f || {});
      if (body.action === 'gl-actadd') return gl.actionAdd(body.text, String(body.sec || ''), body.month);
      if (body.action === 'gl-actdel') return gl.actionDel(String(body.id || ''));
      if (body.action === 'gl-targets') return gl.setTargets(body.targets || {});
      if (body.action === 'gl-num') return gl.setNumber(String(body.k || ''), body.v);
      if (body.action === 'lt-list') return gl.laterList();
      if (body.action === 'lt-add') return gl.laterAdd(body.text, body.why, who.email);
      if (body.action === 'lt-set') return gl.laterSet(String(body.id || ''), String(body.state || ''), who.email);
      if (body.action === 'lt-reviewed') return gl.laterReviewed();
      return gl.view();
    }
    case 'st-get': case 'st-fill': case 'st-edit': case 'st-cfg': case 'st-next': case 'st-tick': case 'st-break': case 'pl-mix': case 'pl-cfg': {
      // 📱 Story schedule (Weekly ideas → Stories) — admin only; nothing is posted
      if (!has(['ideas'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const st = require('../stories'), d = /^\d{4}-\d{2}-\d{2}$/.test(body.date || '') ? body.date : String(body.day || '');
      if (body.action === 'st-next') return st.next();
      if (body.action === 'pl-mix' || body.action === 'pl-cfg') {   // 🏛️ the 5 content pillars
        const pl = require('../pillars');
        if (body.action === 'pl-cfg' && body.mix) await pl.saveCfg(body);
        return pl.mix(require('../ideas').monday(/^\d{4}-\d{2}-\d{2}$/.test(body.week || '') ? body.week : ''));
      }
      if (body.action === 'st-tick') return st.tick(d, String(body.k || ''), !!body.on);
      if (body.action === 'st-break') { await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of ideas this hour — please wait a little.'); return st.breaking(d, body.text, body.url); }
      if (body.action === 'st-cfg') { if (Array.isArray(body.slots)) await st.saveSlots(body.slots); return { slots: await st.slots(), defaults: st.DEFAULT_SLOTS }; }
      if (body.action === 'st-fill') { await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of ideas this hour — please wait a little.'); return st.fill(d, body.slot ? String(body.slot) : ''); }
      if (body.action === 'st-edit') return st.edit(d, String(body.slot || ''), body.f || {});
      return st.get(d);
    }
    case 'ideas-week': case 'ideas-plan': case 'ideas-plan-ask': case 'ideas-plan-pick': case 'ideas-plan-slot': case 'ideas-plan-tick': case 'ideas-plan-clear': case 'ideas-plan-reset': case 'ideas-more': case 'ideas-make': case 'ideas-swap': case 'ideas-act': case 'ideas-cfg': case 'ideas-board': case 'ideas-arrange': case 'ideas-bmove': case 'ideas-move': case 'ideas-posted': case 'ideas-bposted': case 'ideas-edit': case 'ideas-pin': case 'ideas-bpin': case 'ideas-mine': case 'ideas-delmine': case 'ideas-switch': case 'ideas-post': {
      // ✨ Weekly ideas (admin only) — built on her weekly themes and this week's real content; nothing is posted
      if (!has(['ideas'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      await hq.carryOver().catch(() => {});
      const ideas = require('../ideas'), mon = ideas.monday(/^\d{4}-\d{2}-\d{2}$/.test(body.week || '') ? body.week : '');
      if (body.action === 'ideas-make' || body.action === 'ideas-swap') await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of ideas this hour — please wait a little.');
      if (/^ideas-plan/.test(body.action)) {   // 📅 the weekly posting planner (3 a day, to her pillar mix)
        const pn = require('../planner'), d = String(body.day || ''), i = Number(body.slot) || 0;
        if (body.action === 'ideas-plan') return pn.get();
        if (body.action === 'ideas-plan-ask') { await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of ideas this hour — please wait a little.'); return pn.ask(mon, d, i, who.email); }
        if (body.action === 'ideas-plan-pick') return pn.pick(mon, d, i, String(body.id || ''), who.email);
        if (body.action === 'ideas-plan-slot') return pn.setSlot(d, i, body.slotData || {});
        if (body.action === 'ideas-plan-tick') return pn.tick(d, i, !!body.on, who.email);
        if (body.action === 'ideas-plan-clear') return pn.clear(d, i);
        return pn.reset();
      }
      if (body.action === 'ideas-more') { await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of ideas this hour — please wait a little.'); return ideas.more(mon, String(body.day || ''), who.email, { series: body.series ? String(body.series).slice(0, 140) : '', steer: body.steer }); }   // ✨ 6 at a time, on request
      if (body.action === 'ideas-make') return ideas.makeDay(mon, String(body.day || ''), who.email, body.part);
      if (body.action === 'ideas-swap') return ideas.swap(mon, String(body.day || ''), String(body.id || ''), who.email);
      if (body.action === 'ideas-mine') return ideas.addMine(mon, String(body.day || ''), body.items, who.email, !!body.board);
      if (body.action === 'ideas-delmine') return ideas.delMine(mon, String(body.day || ''), String(body.id || ''), who.email);
      if (body.action === 'ideas-pin') return ideas.pin(mon, String(body.day || ''), String(body.id || ''), !!body.on);
      if (body.action === 'ideas-bpin') return ideas.boardPin(mon, String(body.id || '').slice(0, 40), !!body.on);
      if (body.action === 'ideas-edit') return ideas.editIdea(mon, String(body.day || ''), String(body.id || ''), body.idea);
      if (body.action === 'ideas-posted') return ideas.posted(mon, String(body.day || ''), String(body.id || ''), who.email);
      if (body.action === 'ideas-bposted') return ideas.boardPosted(mon, String(body.id || '').slice(0, 40), who.email);
      if (body.action === 'ideas-move') return ideas.move(mon, String(body.day || ''), String(body.id || ''), String(body.to || ''), who.email);
      if (body.action === 'ideas-act') return ideas.act(mon, String(body.day || ''), String(body.id || ''), String(body.what || ''), who.email);
      if (body.action === 'ideas-cfg') { await ideas.saveCfg(body.cfg, who.email); return ideas.week(mon); }
      if (body.action === 'ideas-switch') { await ideas.setSwitch(String(body.what || ''), String(body.series || ''), !!body.on, who.email); return ideas.week(mon); }   // 🔌 6am run / series on-off
      if (body.action === 'ideas-post') { await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.'); return ideas.postFrom(mon, String(body.day || ''), String(body.id || '')); }   // 📸 Post now
      // 📋 Board content arranged by weekly topic (the Board itself isn't changed)
      if (body.action === 'ideas-board') return ideas.boardView(mon);
      if (body.action === 'ideas-arrange') { await core.rateLimit('hq-ideas', who.email, 80, 60 * 60 * 1000, 'That\u2019s a lot of AI requests this hour — please wait a little.'); return ideas.arrange(mon, who.email, !!body.fresh); }
      if (body.action === 'ideas-bmove') return ideas.boardMove(mon, String(body.id || '').slice(0, 40), String(body.day || ''));
      return ideas.week(mon);
    }
    case 'hq-today': {
      // ✅ Today in HQ — everything waiting on Auntie Tobi, counted live (admin only)
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can see this.');
      return require('../hqtoday').list(who.email);
    }
    case 'cd-get': case 'cd-another': case 'cd-done': case 'cd-count': {
      // ⭐ Spotlight → 📅 Today's Club actions: Business Club members to post / story today
      if (!has(['spot'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change this.');
      const cd = require('../clubday'), kind = String(body.kind || ''), em = String(body.email || '').toLowerCase();
      if (body.action === 'cd-another') return cd.another(kind, em);
      if (body.action === 'cd-count') return cd.setCount(kind, body.n);
      if (body.action === 'cd-done') { const r = await cd.done(kind, em, body.on !== false, body.notify !== false, who.email); await core.audit(who.email, 'hq_clubday', { kind, email: em, on: body.on !== false }); return r; }
      const [t, recent] = await Promise.all([cd.today(), cd.recent()]); return Object.assign(t, { recent });
    }
    case 'spot-list': case 'spot-set': case 'spot-order': {
      // ⭐ Spotlight — Featured / Verified / Home & Links carousel (admin only)
      if (!has(['spot'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change this.');
      const bizdir = require('../bizdir');
      if (body.action === 'spot-set') { const p = body.set || {}, ok = {}; for (const k of ['featured', 'verified', 'home', 'pin']) if (typeof p[k] === 'boolean') ok[k] = p[k];
        if (p.vchk && typeof p.vchk === 'object') ok.vchk = { ch: p.vchk.ch === true, sole: p.vchk.sole === true && p.vchk.ch !== true, council: p.vchk.council === true, trading: p.vchk.trading === true, contact: p.vchk.contact === true };
        if (p.vAt !== undefined) ok.vAt = /^\d{4}-\d{2}-\d{2}$/.test(String(p.vAt)) ? String(p.vAt) : '';
        await bizdir.spotSet(String(body.slug || ''), ok, who.email); await core.audit(who.email, 'hq_spotlight', Object.assign({ slug: body.slug }, ok)); }
      if (body.action === 'spot-order') await bizdir.spotOrder((Array.isArray(body.slugs) ? body.slugs : []).map(String).slice(0, 100));
      const items = (await bizdir.all()).filter(b => b.status !== 'pending').map(b => ({ slug: b.slug, name: b.name, cat: b.cat, loc: b.loc, img: b.img || '', carImg: b.carImg || '', desc: String(b.short || b.desc || '').slice(0, 140), lines: b.lines,
        featured: !!b.featured, verified: !!b.verified, vchk: b.vchk || {}, vAt: b.vAt || '', home: !b.carOff, rank: b.carRank || 0, hidden: !!b.hidden, mine: typeof b.featSet === 'boolean' || typeof b.verSet === 'boolean' }));
      return { items };
    }
    case 'web-status': case 'web-connect': case 'web-off': case 'web-sync': {
      // 🌐 Website sync — approved businesses go to the website's Google Sheet as PENDING (admin only)
      if (!has(['find'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use this.');
      const ws = require('../websheet');
      let note = null;
      if (body.action === 'web-connect') { note = { joined: await ws.connect(String(body.url || ''), who.email) }; await core.audit(who.email, 'hq_websheet_connect', {}); }
      if (body.action === 'web-off') await ws.disconnect();
      if (body.action === 'web-sync') { await core.rateLimit('hq-websync', who.email, 60, 3600000, 'That’s a lot of syncs — try again in a little while.'); note = { synced: await ws.sync(who.email) }; }
      return Object.assign(await ws.status(), note || {});
    }
    case 'find-img': case 'find-list': case 'find-more': case 'find-quick': case 'find-decide': case 'find-csv': case 'find-uploaded': case 'find-noemail': case 'find-notng': {
      // 🔎 Business Finder (admin only)
      if (!has(['find'])) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can use the Business Finder.');
      const finder = require('../finder');
      let note = null;
      if (body.action === 'find-img') return await finder.pictureFor(String(body.id || ''));
      if (body.action === 'find-more') note = { ran: await finder.more() };
      if (body.action === 'find-quick') { await core.rateLimit('hq-findq', who.email, 80, 3600000, 'That’s a lot of quick adds — try again in an hour.'); note = { ran: [await finder.quickAdd(String(body.input || ''))] }; }
      if (body.action === 'find-decide') { const c = await finder.decide(String(body.id || ''), String(body.decision || ''), body.edits || null, who.email); await core.audit(who.email, 'hq_find_' + body.decision, { name: c.name }); if (body.decision === 'approve') await require('../websheet').soon(who.email); }
      if (body.action === 'find-noemail') { const n = await finder.skipNoEmail(); await core.audit(who.email, 'hq_find_noemail', { n }); note = { noEmailSkipped: n }; }
      if (body.action === 'find-notng') { const n = await finder.skipNotNigerian(); await core.audit(who.email, 'hq_find_notng', { n }); note = { notNgSkipped: n }; }
      if (body.action === 'find-csv') return await finder.exportCsv();
      if (body.action === 'find-uploaded') { const n = await finder.markUploaded(); await core.audit(who.email, 'hq_find_uploaded', { n }); }
      return Object.assign({ finder: await finder.summary() }, note || {});
    }
    case 'facts-get': case 'facts-save': {
      // ✅ the fact sheet the app chat always uses (it overrides the AI's out-of-date memory)
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the fact sheet.');
      if (body.action === 'facts-save') {
        const text = String(body.text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean).join('\n');
        if (text.length > 8000) throw new HttpError(400, 'too_long', 'The fact sheet is too long — keep it under 8,000 characters.');
        await core.setJson('app/facts', { text, at: core.nowIso(), by: who.email });
        await core.audit(who.email, 'hq_facts_save', { chars: text.length });
      }
      const f = (await core.getJson('app/facts')) || { text: 'Companies House — registering a private limited company costs £100 online or £124 by post (GOV.UK fees, checked November 2026).', at: '' };
      return { facts: f };
    }
    case 'team-save': {
      if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change who has access.');
      const t = await hq.setTeam(body.emails, body.names, body.access);
      await core.audit(who.email, 'hq_team', { n: t.emails.length });
      return { team: t };
    }
    default: throw new HttpError(400, 'unknown_action', 'Unknown action.');
  }
  }
}, { allowGet: true, maxBody: 5.8 * 1024 * 1024 });   // (raised for Ask Auntie PDFs)
