'use strict';
/*
 * 📊 HQ → App analytics: reads Google Analytics (GA4) numbers for the Auntie Tobi app, website and test sites.
 * Read-only (analytics.readonly). Connected once in HQ with a Google service account key (kept in private storage,
 * never sent back to the browser) and the GA property ID.
 *   hq/ga/cfg            { propertyId, email, key, connectedAt, by }
 *   hq/ga/cache/<k>      { at, data }   (10 minutes)
 */
const crypto = require('crypto');
const core = require('./core');
const { HttpError, getJson, setJson } = core;

const CFG = 'hq/ga/cfg';
const MAIN = ['auntietobi.co.uk', 'www.auntietobi.co.uk'];
// website and app share auntietobi.co.uk: the app lives under /app, everything else is the website
const SITES = {
  all: null,
  website: MAIN,
  app: MAIN,
  lifeuk: ['lifeinuktest.auntietobi.co.uk'],
  driving: ['ukdrivingtheorytest.auntietobi.co.uk'],
};
let TOKEN = null;

async function status() {
  const c = await getJson(CFG).catch(() => null);
  return c ? { connected: true, propertyId: c.propertyId, email: c.email, connectedAt: c.connectedAt } : { connected: false };
}

function b64u(x) { return Buffer.from(x).toString('base64url'); }
async function token(c) {
  if (TOKEN && TOKEN.email === c.email && TOKEN.exp > Date.now() + 60000) return TOKEN.value;
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({ iss: c.email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  let sig;
  try { sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(c.key).toString('base64url'); }
  catch (e) { throw new HttpError(400, 'bad_key', 'That key file doesn’t look right — download a new JSON key and try again.'); }
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + claim + '.' + sig });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new HttpError(400, 'google_auth', 'Google didn’t accept the key (' + (j.error_description || j.error || r.status) + ').');
  TOKEN = { email: c.email, value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return TOKEN.value;
}
async function batch(c, requests) {
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${c.propertyId}:batchRunReports`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + await token(c), 'Content-Type': 'application/json' }, body: JSON.stringify({ requests }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (j.error && j.error.message) || r.status;
    if (r.status === 403) throw new HttpError(403, 'ga_access', 'Google Analytics said no access. In Analytics → Admin → Property access management, add ' + c.email + ' as a Viewer, and check the Google Analytics Data API is switched on.');
    if (r.status === 404 || /property/i.test(String(msg))) throw new HttpError(400, 'ga_property', 'That property ID wasn’t found — copy the number from Analytics → Admin → Property details.');
    throw new HttpError(502, 'ga_error', 'Google Analytics: ' + msg);
  }
  return j.reports || [];
}

async function connect(raw, by) {
  raw = raw || {};
  const propertyId = String(raw.propertyId || '').replace(/^properties\//, '').trim();
  if (!/^\d{6,12}$/.test(propertyId)) throw new HttpError(400, 'invalid', 'The property ID is a number, e.g. 412345678 (Analytics → Admin → Property details). It isn’t the G-… code.');
  let k; try { k = JSON.parse(String(raw.keyJson || '')); } catch (e) { throw new HttpError(400, 'invalid', 'Open the JSON key file you downloaded from Google Cloud.'); }
  if (!k || k.type !== 'service_account' || !k.client_email || !/BEGIN PRIVATE KEY/.test(k.private_key || '')) throw new HttpError(400, 'invalid', 'That isn’t a service account key file. In Google Cloud → Service accounts → Keys → Add key → JSON.');
  const c = { propertyId, email: k.client_email, key: k.private_key, connectedAt: core.nowIso(), by: by || '' };
  TOKEN = null;
  await batch(c, [{ dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }], metrics: [{ name: 'activeUsers' }] }]);   // check it works before saving
  await setJson(CFG, c);
  return status();
}
async function disconnect() { await core.del(CFG).catch(() => {}); TOKEN = null; return { connected: false }; }

// ── the report ──
const RANGES = { today: ['today', 'today', 'yesterday', 'yesterday'], '7': ['6daysAgo', 'today', '13daysAgo', '7daysAgo'], '28': ['27daysAgo', 'today', '55daysAgo', '28daysAgo'], '90': ['89daysAgo', 'today', '179daysAgo', '90daysAgo'] };
const AUTO = new Set(['page_view', 'session_start', 'first_visit', 'user_engagement', 'scroll', 'click', 'form_start', 'form_submit', 'video_start', 'video_progress', 'video_complete', 'file_download', 'view_search_results']);
const APP_PATH = { filter: { fieldName: 'pagePath', stringFilter: { matchType: 'BEGINS_WITH', value: '/app' } } };
function hostFilter(site) {
  const h = SITES[site]; if (!h) return undefined;
  const host = { filter: { fieldName: 'hostName', inListFilter: { values: h } } };
  if (site === 'website') return { andGroup: { expressions: [host, { notExpression: APP_PATH }] } };
  if (site === 'app') return { andGroup: { expressions: [host, APP_PATH] } };
  return host;
}
const AI_SRC = '(chatgpt|openai|perplexity|copilot|gemini|claude|deepseek|meta\\.ai|you\\.com|grok)';
function andF(f, g) { return f ? { andGroup: { expressions: [f, g] } } : g; }
function rows(rep, n) {
  return ((rep && rep.rows) || []).map(r => ({ d: (r.dimensionValues || []).map(x => x.value), m: (r.metricValues || []).map(x => Number(x.value) || 0) })).slice(0, n || 50);
}
async function report(range, site) {
  if (!RANGES[range]) range = '7';
  if (!(site in SITES)) site = 'all';
  const c = await getJson(CFG).catch(() => null);
  if (!c) throw new HttpError(400, 'not_connected', 'Connect Google Analytics first.');
  const key = `hq/ga/cache/${range}-${site}`;
  const hit = await getJson(key).catch(() => null);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return Object.assign({}, hit.data, { cached: true });
  const R = RANGES[range], cur = [{ startDate: R[0], endDate: R[1] }], both = [{ startDate: R[0], endDate: R[1], name: 'now' }, { startDate: R[2], endDate: R[3], name: 'before' }];
  const f = hostFilter(site), base = o => Object.assign(f ? { dimensionFilter: f } : {}, o);
  const totalsM = ['activeUsers', 'newUsers', 'screenPageViews', 'sessions', 'averageSessionDuration', 'engagementRate'].map(name => ({ name }));
  const [a, b] = await Promise.all([
    batch(c, [
      base({ dateRanges: both, metrics: totalsM }),
      base({ dateRanges: [{ startDate: range === '90' ? '89daysAgo' : '27daysAgo', endDate: 'today' }], dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }], orderBys: [{ dimension: { dimensionName: 'date' } }] }),
      base({ dateRanges: cur, dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }], metrics: [{ name: 'screenPageViews' }, { name: 'activeUsers' }], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 15 }),
      base({ dateRanges: cur, dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }], orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }], limit: 60 }),
      base({ dateRanges: cur, dimensions: [{ name: 'sessionDefaultChannelGroup' }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 10 }),
    ]),
    batch(c, [
      base({ dateRanges: cur, dimensions: [{ name: 'sessionSource' }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 10 }),
      base({ dateRanges: cur, dimensions: [{ name: 'city' }], metrics: [{ name: 'activeUsers' }], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 12 }),
      base({ dateRanges: cur, dimensions: [{ name: 'country' }], metrics: [{ name: 'activeUsers' }], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 8 }),
      base({ dateRanges: cur, dimensions: [{ name: 'deviceCategory' }], metrics: [{ name: 'activeUsers' }], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] }),
      { dateRanges: cur, dimensions: [{ name: 'hostName' }], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }], orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 10 },
    ]),
  ]);
  // 🌐 website vs app, 🤖 visits from AI assistants, and the website's top articles / businesses / events
  const web = hostFilter('website'), appF = hostFilter('app');
  const cRes = await batch(c, [
    { dateRanges: cur, dimensionFilter: web, metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }] },
    { dateRanges: cur, dimensionFilter: appF, metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }] },
    { dateRanges: cur, dimensionFilter: andF(f, { filter: { fieldName: 'sessionSource', stringFilter: { matchType: 'PARTIAL_REGEXP', value: AI_SRC, caseSensitive: false } } }), dimensions: [{ name: 'sessionSource' }], metrics: [{ name: 'sessions' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 10 },
    { dateRanges: cur, dimensionFilter: web, dimensions: [{ name: 'pagePath' }, { name: 'pageTitle' }], metrics: [{ name: 'screenPageViews' }], orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 250 },
  ]).catch(e => { console.error('[ga] website extras', e && e.message); return []; });
  const one = r => { const m = r && r.rows && r.rows[0] ? r.rows[0].metricValues.map(x => Number(x.value) || 0) : [0, 0]; return { users: m[0], views: m[1] }; };
  const webPages = rows(cRes[3], 250).map(r => ({ path: r.d[0], title: r.d[1], views: r.m[0] }));
  const top = re => { const o = {}; webPages.filter(p => re.test(p.path)).forEach(p => { const k = p.path.replace(/[?#].*$/, '').replace(/\/$/, ''); o[k] = o[k] || { path: k, title: p.title, views: 0 }; o[k].views += p.views; }); return Object.values(o).sort((x, y) => y.views - x.views).slice(0, 8); };
  // totals: one row per date range (now / before)
  const tot = { now: [0, 0, 0, 0, 0, 0], before: [0, 0, 0, 0, 0, 0] };
  ((a[0] && a[0].rows) || []).forEach(r => { const nm = (r.dimensionValues || []).map(x => x.value).find(v => v === 'now' || v === 'before') || 'now'; tot[nm] = r.metricValues.map(x => Number(x.value) || 0); });
  const ev = rows(a[3], 60).map(r => ({ name: r.d[0], count: r.m[0], users: r.m[1], auto: AUTO.has(r.d[0]) }));
  const data = {
    range, site, at: core.nowIso(),
    totals: { users: [tot.now[0], tot.before[0]], newUsers: [tot.now[1], tot.before[1]], views: [tot.now[2], tot.before[2]], sessions: [tot.now[3], tot.before[3]], avgTime: [tot.now[4], tot.before[4]], engaged: [tot.now[5], tot.before[5]] },
    daily: rows(a[1], 120).map(r => ({ date: r.d[0], users: r.m[0], views: r.m[1] })),
    pages: rows(a[2], 15).map(r => ({ path: r.d[0], title: r.d[1], views: r.m[0], users: r.m[1] })),
    actions: ev.filter(e => !e.auto).slice(0, 25), autoEvents: ev.filter(e => e.auto).slice(0, 10),
    channels: rows(a[4], 10).map(r => ({ name: r.d[0], sessions: r.m[0] })),
    sources: rows(b[0], 10).map(r => ({ name: r.d[0], sessions: r.m[0] })),
    cities: rows(b[1], 12).map(r => ({ name: r.d[0], users: r.m[0] })),
    countries: rows(b[2], 8).map(r => ({ name: r.d[0], users: r.m[0] })),
    devices: rows(b[3], 5).map(r => ({ name: r.d[0], users: r.m[0] })),
    hosts: rows(b[4], 10).map(r => ({ name: r.d[0], users: r.m[0], views: r.m[1] })),
    split: { website: one(cRes[0]), app: one(cRes[1]) },
    ai: rows(cRes[2], 10).map(r => ({ name: r.d[0], sessions: r.m[0] })),
    topArticles: top(/^\/articles\/(?!category\/|page\/|\d{4}\/)[^/]+/),
    topBiz: top(/^\/biz\/[^/]+/),
    topEvents: top(/^\/events\/(?!city\/|month\/|past)[^/]+/),
  };
  await setJson(key, { at: Date.now(), data }).catch(() => {});
  return data;
}

module.exports = { status, connect, disconnect, report, SITES };
