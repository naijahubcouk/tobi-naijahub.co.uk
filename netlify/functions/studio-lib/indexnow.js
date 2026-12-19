/**
 * 📣 IndexNow — tells Bing (and so ChatGPT search / Copilot) plus Yandex, Seznam, Naver about new or changed pages.
 * Once an hour (from hq-schedule) it reads our own sitemaps, compares each page's date with what it sent before,
 * and sends only the new / changed addresses. Nothing to press. Google doesn't use IndexNow — the sitemap covers Google.
 *
 * Key file (public by design — it proves the pings come from us): /4b63f1e438fefc9f10d2e5bf911d8427.txt
 *   hq/indexnow/state  { sent: { url: lastmod }, lastRun, lastSent, lastCount, lastError }
 */
const core = require('./core');
const { getJson, setJson } = core;

const KEY = '4b63f1e438fefc9f10d2e5bf911d8427';
const HOST = 'auntietobi.co.uk';
const SITE = 'https://' + HOST;
const STK = 'hq/indexnow/state';
const EVERY = 55 * 60 * 1000;

function withTimeout(ms) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; }
async function getText(url, ms = 8000) {
  const t = withTimeout(ms);
  try { const r = await fetch(url, { signal: t.signal, headers: { 'user-agent': 'AuntieTobi-IndexNow' } }); return r.ok ? await r.text() : ''; }
  finally { t.done(); }
}
const unx = s => String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim();
function ours(u) {
  try { const x = new URL(u); if (x.hostname === 'www.' + HOST) x.hostname = HOST; return x.hostname === HOST ? x.toString() : ''; } catch (e) { return ''; }
}

// every page in our sitemaps → { url: lastmod-or-'-' }
async function pages() {
  const idx = await getText(SITE + '/sitemap-index.xml');
  const maps = [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => ours(unx(m[1]))).filter(Boolean);
  if (!maps.length) throw new Error('sitemap index empty');
  const out = {};
  const bodies = await Promise.all(maps.map(m => getText(m).catch(() => '')));
  bodies.forEach(xml => {
    for (const b of xml.split(/<url>/).slice(1)) {
      const loc = (b.match(/<loc>([^<]+)<\/loc>/) || [])[1]; if (!loc) continue;
      const u = ours(unx(loc)); if (!u) continue;
      out[u] = ((b.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1] || '-').trim();
    }
  });
  return out;
}

async function send(urls) {
  for (let i = 0; i < urls.length; i += 10000) {
    const t = withTimeout(10000);
    try {
      const r = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST', signal: t.signal, headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls.slice(i, i + 10000) }),
      });
      if (r.status !== 200 && r.status !== 202) throw new Error('IndexNow said ' + r.status);
    } finally { t.done(); }
  }
}

// ⏰ called every 5 minutes — does real work about once an hour
async function tick(force) {
  const st = Object.assign({ sent: {} }, (await getJson(STK).catch(() => null)) || {});
  if (!force && st.lastRun && Date.now() - Date.parse(st.lastRun) < EVERY) return null;
  st.lastRun = new Date().toISOString();
  try {
    const now = await pages();
    const changed = Object.keys(now).filter(u => st.sent[u] !== now[u]);
    if (changed.length) {
      await send(changed);
      changed.forEach(u => { st.sent[u] = now[u]; });
      st.lastSent = st.lastRun; st.lastCount = changed.length;
    }
    Object.keys(st.sent).forEach(u => { if (!(u in now)) delete st.sent[u]; });   // pages that left the sitemap
    st.lastError = '';
    await setJson(STK, st);
    return changed.length ? { sent: changed.length, of: Object.keys(now).length } : null;
  } catch (e) {
    st.lastError = String(e && e.message || e).slice(0, 200);
    await setJson(STK, st).catch(() => {});
    throw e;
  }
}

async function status() { const st = (await getJson(STK).catch(() => null)) || {}; return { lastRun: st.lastRun || '', lastSent: st.lastSent || '', lastCount: st.lastCount || 0, known: Object.keys(st.sent || {}).length, lastError: st.lastError || '' }; }

module.exports = { tick, status, pages, KEY };
