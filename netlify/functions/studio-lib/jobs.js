'use strict';
/*
 * 🎯 HQ → Personal → Job Hunter (private to Auntie Tobi's own admin login).
 * Stage 1: 📄 master CV (PDF / Word / pasted text) → a profile; ✍️ example job descriptions she likes;
 *          🔎 search Reed + Adzuna (remote and/or a town + miles) built from the CV and the examples; 🎯 each job scored against the CV.
 *          Every morning the saved search runs once and an HQ alert says how many new good matches there are.
 * Nothing is ever applied for automatically. Job-board keys live in Netlify (REED_API_KEY, ADZUNA_APP_ID, ADZUNA_APP_KEY), never in the browser.
 *   hq/jobs/<email>   the whole doc     hq/jobs/index   { emails: [] } for the morning run
 */
const core = require('./core');
const { HttpError, getJson, setJson, cas } = core;

const KEY = e => `hq/jobs/${encodeURIComponent(e)}`, IDX = 'hq/jobs/index', RUNK = e => `hq/jobs/run/${core.sha256(String(e)).slice(0, 24)}`;
const MAX_JOBS = 400, MAX_EX = 10;
const MODES = ['remote', 'local', 'both'];
const STATES = ['new', 'saved', 'dismissed', 'tailored', 'applied', 'interview', 'offer', 'rejected'];
const txt = (s, n) => String(s == null ? '' : s).replace(/\u0000/g, '').trim().slice(0, n);
const list = (a, n, m) => (Array.isArray(a) ? a : String(a || '').split(/[,\n]/)).map(x => txt(x, m || 60)).filter(Boolean).filter((x, i, l) => l.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).slice(0, n);
const ukDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

function blank() { return { cv: null, seen: [], examples: [], search: { keywords: [], where: '', miles: 20, mode: 'both', minSalary: 0, exclude: [], daily: true }, jobs: [], lastRun: '', runs: [] }; }
function cleanSearch(s, prev) {
  s = Object.assign({}, prev || blank().search, s || {});
  return { keywords: list(s.keywords, 6, 60), where: txt(s.where, 60), miles: Math.min(100, Math.max(1, parseInt(s.miles, 10) || 20)), mode: MODES.includes(s.mode) ? s.mode : 'both',
    minSalary: Math.min(500000, Math.max(0, parseInt(s.minSalary, 10) || 0)), exclude: list(s.exclude, 15, 40), daily: s.daily !== false };
}
async function load(who) {
  const d = Object.assign(blank(), await getJson(KEY(who.email)).catch(() => null) || {});
  const r = await getJson(RUNK(who.email)).catch(() => null);
  d.running = r && (r.status === 'waiting' || r.status === 'working') && Date.now() - Date.parse(r.at) < 15 * 60000 ? { status: r.status, at: r.at } : null;
  if (r && r.status === 'error' && Date.now() - Date.parse(r.at) < 30 * 60000) d.lastError = r.error;
  return withInfo(d);
}
function withInfo(d) {
  const keys = { reed: !!core.env('REED_API_KEY'), adzuna: !!(core.env('ADZUNA_APP_ID') && core.env('ADZUNA_APP_KEY')) };
  const counts = {}; STATES.forEach(s => { counts[s] = d.jobs.filter(j => j.state === s).length; });
  return Object.assign({}, d, { info: { keys, counts, today: ukDay() } });
}
async function put(who, d) {
  delete d.info; delete d.running; delete d.lastError;
  d.jobs = (d.jobs || []).slice(0, MAX_JOBS);
  await setJson(KEY(who.email), d);
  await cas(IDX, cur => { const e = new Set((cur && cur.emails) || []); e.add(who.email); return { emails: [...e] }; }).catch(() => {});
}

// ── 📄 the CV ──
function unzipEntry(buf, name) {   // tiny .docx reader (zip → word/document.xml) — no extra packages
  const zlib = require('zlib');
  let eocd = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 66000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return null;
  let p = buf.readUInt32LE(eocd + 16); const n = buf.readUInt16LE(eocd + 10);
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) return null;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const fn = buf.toString('utf8', p + 46, p + 46 + nl);
    if (fn === name) {
      const lnl = buf.readUInt16LE(off + 26), lxl = buf.readUInt16LE(off + 28), data = buf.subarray(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csize);
      return method === 0 ? data : zlib.inflateRawSync(data);
    }
    p += 46 + nl + xl + cl;
  }
  return null;
}
function docxText(buf) {
  const x = unzipEntry(buf, 'word/document.xml'); if (!x) return '';
  return x.toString('utf8').replace(/<w:tab\/>/g, '\t').replace(/<\/w:p>/g, '\n').replace(/<w:br[^>]*\/>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
async function fileText(dataUrl, name) {
  const m = /^data:([^;]*);base64,(.+)$/.exec(String(dataUrl || '')); if (!m) throw new HttpError(400, 'invalid', 'That file couldn’t be read.');
  const buf = Buffer.from(m[2], 'base64'), nm = String(name || '').toLowerCase();
  if (buf.length > 6e6) throw new HttpError(400, 'too_big', 'That file is too big — under 6 MB please.');
  if (/pdf/.test(m[1]) || /\.pdf$/.test(nm)) {
    try { const pdf = require('pdf-parse/lib/pdf-parse.js'); const r = await pdf(buf, { max: 12 }); const t = String(r.text || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim(); if (t.length > 80) return t; } catch (_) {}
    throw new HttpError(400, 'unreadable', 'That PDF has no readable text (it may be a scan). Upload the Word version, or paste the CV text.');
  }
  if (/wordprocessingml|msword/.test(m[1]) || /\.docx$/.test(nm)) { const t = docxText(buf); if (t.length > 80) return t; throw new HttpError(400, 'unreadable', 'That Word file couldn’t be read. Save it as .docx (not .doc), or paste the text.'); }
  if (/^text\//.test(m[1]) || /\.txt$/.test(nm)) return buf.toString('utf8');
  throw new HttpError(400, 'type', 'Upload a PDF or Word (.docx) CV, or paste the text.');
}
async function ai(system, user, maxTok) {
  const settings = await core.getSettings(), gen = require('./generate');
  const out = await gen.callModel([{ role: 'system', content: system }, { role: 'user', content: user }], maxTok || 2500, settings, { json: true, raw: true, temperature: 0.2 });
  gen.addGlobal(core.monthKey(), { id: 'jobs', tool: 'jobs', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
  try { return JSON.parse(String(out.text).replace(/^```(json)?|```$/g, '').trim()); } catch (_) { try { return JSON.parse(require('jsonrepair').jsonrepair(String(out.text))); } catch (__) { return null; } }
}
// the CV + her example job descriptions → a profile and what to search for
async function profile(cvText, examples) {
  const ex = (examples || []).map((e, i) => `EXAMPLE ${i + 1} (${e.title}):\n${txt(e.text, 1800)}`).join('\n\n');
  const j = await ai('You are an experienced UK recruiter. Read a CV and the example jobs the candidate likes, and say what she should search for. Only use facts in the CV. Reply with JSON only.',
    `CV:\n${txt(cvText, 12000)}\n\n${ex ? 'JOBS SHE LIKES:\n' + ex : 'No example jobs yet.'}\n
JSON: {"name":"","headline":"one line, e.g. Senior Project Manager — housing & public sector","years":0,"titles":["3–6 UK job titles to search for, closest fit first (from the CV, and the example jobs if given)"],"skills":["up to 20 key skills/tools from the CV"],"sectors":["…"],"quals":["degrees, certifications"],"summary":"2 sentences"}`, 1500);
  if (!j) throw new HttpError(502, 'ai', 'Couldn’t read the CV this time — please try again.');
  return { name: txt(j.name, 80), headline: txt(j.headline, 140), years: Math.max(0, Math.min(60, parseInt(j.years, 10) || 0)), titles: list(j.titles, 6, 60), skills: list(j.skills, 20, 50), sectors: list(j.sectors, 8, 50), quals: list(j.quals, 8, 80), summary: txt(j.summary, 400) };
}
async function setCv(who, b) {
  const d = await load(who); delete d.info;
  const text = b.text ? txt(b.text, 30000) : await fileText(b.dataUrl, b.name);
  if (text.length < 80) throw new HttpError(400, 'short', 'That CV looks empty.');
  const p = await profile(text, d.examples);
  d.cv = { fileName: txt(b.name || 'Pasted CV', 120), text: txt(text, 30000), at: core.nowIso(), profile: p };
  if (!d.search.keywords.length) d.search.keywords = p.titles.slice(0, 4);
  await put(who, d); return withInfo(d);
}
async function refreshProfile(who) {   // after adding example jobs: suggest titles again (keeps what she typed unless asked)
  const d = await load(who); delete d.info; if (!d.cv) throw new HttpError(400, 'no_cv', 'Add your CV first.');
  d.cv.profile = await profile(d.cv.text, d.examples); await put(who, d); return withInfo(d);
}
async function save(who, b) {
  const d = await load(who); delete d.info;
  if (b.search) d.search = cleanSearch(b.search, d.search);
  if (Array.isArray(b.examples)) d.examples = b.examples.slice(0, MAX_EX).map(e => ({ id: txt(e.id, 20) || core.randomToken(5), title: txt(e.title, 120) || 'Example job', text: txt(e.text, 8000) })).filter(e => e.text.length > 40);
  if (b.cvText != null && d.cv) d.cv.text = txt(b.cvText, 30000);
  await put(who, d); return withInfo(d);
}
async function setJob(who, id, state, note) {
  const d = await load(who); delete d.info; const j = d.jobs.find(x => x.id === id);
  if (!j) throw new HttpError(404, 'not_found', 'That job has gone.');
  if (state) { if (!STATES.includes(state)) throw new HttpError(400, 'invalid', 'Unknown state.'); j.state = state; j[state + 'At'] = core.nowIso(); }
  if (note != null) j.note = txt(note, 1000);
  await put(who, d); return withInfo(d);
}

// ── 🔎 the job boards ──
async function getJsonUrl(url, headers) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
  try { const r = await fetch(url, { headers: Object.assign({ Accept: 'application/json', 'User-Agent': 'AuntieTobiHQ/1.0' }, headers || {}), signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
const REMOTE = /\b(remote|work(ing)? from home|home[- ]based|wfh|fully remote|anywhere in the uk)\b/i, HYBRID = /\bhybrid\b/i;
const strip = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
function ukDate(s) { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(s || '')); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(s || '').slice(0, 10); }
function salaryText(a, b) { const f = n => '£' + Math.round(n).toLocaleString('en-GB'); return a && b && a !== b ? `${f(a)}–${f(b)}` : a || b ? f(a || b) : ''; }
async function reed(q, where, miles, minSal) {
  const k = core.env('REED_API_KEY'); if (!k) return [];
  const u = new URL('https://www.reed.co.uk/api/1.0/search');
  u.searchParams.set('keywords', q); if (where) { u.searchParams.set('locationName', where); u.searchParams.set('distanceFromLocation', String(miles)); }
  if (minSal) u.searchParams.set('minimumSalary', String(minSal)); u.searchParams.set('resultsToTake', '50');
  const r = await getJsonUrl(u.toString(), { Authorization: 'Basic ' + Buffer.from(k + ':').toString('base64') });
  return (r.results || []).map(x => ({ id: 'reed-' + x.jobId, src: 'Reed', title: txt(x.jobTitle, 140), company: txt(x.employerName, 100), location: txt(x.locationName, 80), salary: salaryText(x.minimumSalary, x.maximumSalary), salMin: x.minimumSalary || 0, salMax: x.maximumSalary || 0, url: txt(x.jobUrl, 400), posted: ukDate(x.date), desc: txt(strip(x.jobDescription), 3000) }));
}
async function adzuna(q, where, miles, minSal) {
  const id = core.env('ADZUNA_APP_ID'), key = core.env('ADZUNA_APP_KEY'); if (!id || !key) return [];
  const u = new URL('https://api.adzuna.com/v1/api/jobs/gb/search/1');
  u.searchParams.set('app_id', id); u.searchParams.set('app_key', key); u.searchParams.set('results_per_page', '50'); u.searchParams.set('what', q); u.searchParams.set('max_days_old', '21');
  if (where) { u.searchParams.set('where', where); u.searchParams.set('distance', String(Math.round(miles * 1.609))); }
  if (minSal) u.searchParams.set('salary_min', String(minSal)); u.searchParams.set('content-type', 'application/json');
  const r = await getJsonUrl(u.toString());
  return (r.results || []).map(x => ({ id: 'adz-' + x.id, src: 'Adzuna', title: txt(strip(x.title), 140), company: txt(x.company && x.company.display_name, 100), location: txt(x.location && x.location.display_name, 80), salary: salaryText(x.salary_min, x.salary_max), salMin: x.salary_min || 0, salMax: x.salary_max || 0, url: txt(x.redirect_url, 400), posted: String(x.created || '').slice(0, 10), desc: txt(strip(x.description), 3000) }));
}
function tag(j) { const t = j.title + ' ' + j.location + ' ' + j.desc; j.remote = REMOTE.test(t) ? 'remote' : HYBRID.test(t) ? 'hybrid' : ''; return j; }
function quickScore(j, p) {   // cheap word match before the AI looks at the best ones
  const hay = (j.title + ' ' + j.desc).toLowerCase(); let s = 0;
  (p.titles || []).forEach((t, i) => { const w = t.toLowerCase(); if (j.title.toLowerCase().includes(w)) s += 30 - i * 3; else if (w.split(/\s+/).filter(x => x.length > 3 && hay.includes(x)).length >= 2) s += 10; });
  (p.skills || []).forEach(k => { if (hay.includes(k.toLowerCase())) s += 3; });
  return s;
}
async function aiScore(jobs, d) {
  if (!jobs.length) return;
  const p = d.cv.profile, likes = d.examples.map(e => e.title).join('; ');
  const j = await ai('You are an experienced UK recruiter scoring how well jobs fit one candidate. Be honest and specific. Reply with JSON only.',
    `CANDIDATE: ${p.headline}. ${p.years ? p.years + ' years. ' : ''}Skills: ${p.skills.join(', ')}. Sectors: ${p.sectors.join(', ')}. Qualifications: ${p.quals.join(', ')}.
CV (short): ${txt(d.cv.text, 3500)}
${likes ? 'Jobs she likes (examples): ' + likes : ''}

JOBS:
${jobs.map((x, i) => `${i}. ${x.title} — ${x.company} — ${x.location}${x.remote ? ' (' + x.remote + ')' : ''} — ${x.salary || 'salary not given'}\n${txt(x.desc, 650)}`).join('\n\n')}

For EVERY job give: "score" 0–100 (fit with her real experience and what she likes), "why" (one short line, plain English), "gaps" (0–3 things the job asks for that her CV doesn't show).
JSON: {"scores":[{"i":0,"score":0,"why":"","gaps":[]}]}`, 3500);
  const by = {}; ((j && j.scores) || []).forEach(s => { by[parseInt(s.i, 10)] = s; });
  jobs.forEach((x, i) => { const s = by[i]; if (s) { x.score = Math.max(0, Math.min(100, parseInt(s.score, 10) || 0)); x.why = txt(s.why, 200); x.gaps = list(s.gaps, 3, 120); } });
}
async function run(who, opts) {
  const d = await load(who); delete d.info;
  if (!d.cv) throw new HttpError(400, 'no_cv', 'Add your CV first — the search is built from it.');
  const S = d.search, keys = withInfo(d).info.keys;
  if (!keys.reed && !keys.adzuna) throw new HttpError(400, 'no_keys', 'Job boards aren’t connected yet — add the Reed or Adzuna key in Netlify (see “Connect job boards”).');
  const qs = (S.keywords.length ? S.keywords : d.cv.profile.titles).slice(0, 4), found = new Map(), errors = [];
  const wantLocal = S.mode !== 'remote' && S.where, wantRemote = S.mode !== 'local' || !S.where;
  const calls = [];
  for (const q of qs) {
    if (wantLocal) { calls.push(['local', () => reed(q, S.where, S.miles, S.minSalary)], ['local', () => adzuna(q, S.where, S.miles, S.minSalary)]); }
    if (wantRemote) { calls.push(['remote', () => reed(q + ' remote', '', 0, S.minSalary)], ['remote', () => adzuna(q + ' remote', '', 0, S.minSalary)]); }
  }
  for (const [kind, fn] of calls) {
    try { (await fn()).forEach(j => { tag(j); if (kind === 'remote' && j.remote !== 'remote' && !(S.mode === 'both' && j.remote === 'hybrid')) return; if (!found.has(j.id)) found.set(j.id, j); }); }
    catch (e) { errors.push(e && e.message); }
  }
  const ex = S.exclude.map(x => x.toLowerCase());
  const seen = new Set(d.jobs.map(j => j.id).concat(d.seen || [])), seenKey = new Set(d.jobs.map(j => (j.title + '|' + j.company).toLowerCase()));
  let fresh = [...found.values()].filter(j => !seen.has(j.id) && !seenKey.has((j.title + '|' + j.company).toLowerCase()))
    .filter(j => !ex.some(w => (j.title + ' ' + j.company).toLowerCase().includes(w)))
    .filter((j, i, l) => l.findIndex(o => (o.title + '|' + o.company).toLowerCase() === (j.title + '|' + j.company).toLowerCase()) === i);
  fresh.forEach(j => { j.quick = quickScore(j, d.cv.profile); });
  fresh.sort((a, b) => b.quick - a.quick);
  const top = fresh.slice(0, 30);
  try { await aiScore(top, d); } catch (e) { errors.push('scoring: ' + (e && e.message)); }
  const now = core.nowIso();
  const keep = top.filter(j => j.score == null || j.score >= 35).map(j => Object.assign(j, { state: 'new', found: now, score: j.score == null ? Math.min(60, j.quick) : j.score, guess: j.score == null }));
  keep.forEach(j => { delete j.quick; });
  d.jobs = keep.concat(d.jobs);
  d.seen = top.filter(j => !keep.includes(j)).map(j => j.id).concat(d.seen || []).slice(0, 1500);   // weak matches aren't shown or scored again
  const good = keep.filter(j => j.score >= 70).length;
  d.lastRun = now; d.runs = [{ at: now, searched: found.size, added: keep.length, good, errors: errors.slice(0, 3), auto: !!(opts && opts.auto) }].concat(d.runs || []).slice(0, 20);
  await put(who, d);
  return Object.assign(withInfo(d), { result: d.runs[0] });
}
// 🔎 searching takes a minute (many job-board calls + scoring), so it runs in the jobs-background function
async function start(who, auto) {
  const r = await getJson(RUNK(who.email)).catch(() => null);
  if (r && (r.status === 'waiting' || r.status === 'working') && Date.now() - Date.parse(r.at) < 15 * 60000) return load(who);
  const d = await load(who);
  if (!d.cv) throw new HttpError(400, 'no_cv', 'Add your CV first — the search is built from it.');
  if (!d.info.keys.reed && !d.info.keys.adzuna) throw new HttpError(400, 'no_keys', 'Job boards aren’t connected yet — see “Connect job boards”.');
  const t = core.randomToken(16);
  await setJson(RUNK(who.email), { email: who.email, t, status: 'waiting', at: core.nowIso(), auto: !!auto, day: ukDay() });
  try { await fetch(`${core.siteBase()}/.netlify/functions/jobs-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ e: core.sha256(who.email).slice(0, 24), t }) }); }
  catch (e) { console.error('[jobs] could not start the search', e && e.message); }
  return load(who);
}
async function runJob(e, t) {
  if (!/^[a-f0-9]{24}$/.test(String(e || '')) || !/^[A-Za-z0-9_-]{10,64}$/.test(String(t || ''))) return;
  const k = `hq/jobs/run/${e}`, r = await getJson(k).catch(() => null);
  if (!r || r.t !== t || r.status !== 'waiting') return;
  r.status = 'working'; r.started = core.nowIso(); await setJson(k, r);
  try {
    const out = await run({ email: r.email }, { auto: r.auto });
    r.status = 'done'; r.result = out.result;
    if (r.auto && out.result.good) await core.alert('jobs', `🎯 ${out.result.good} new good job match${out.result.good === 1 ? '' : 'es'} — open Personal → Job Hunter`, {});
  } catch (x) { r.status = 'error'; r.error = (x && x.message) || 'The search didn’t finish — please try again.'; }
  r.at = core.nowIso(); await setJson(k, r);
}
// ☀️ once a day (after 7am UK) each saved search starts by itself; one HQ alert if there are good new matches
async function tick() {
  const hm = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (hm < '07:00' || hm > '21:00') return null;
  const idx = await getJson(IDX).catch(() => null), out = [];
  for (const email of (idx && idx.emails) || []) {
    const d = await getJson(KEY(email)).catch(() => null), r = await getJson(RUNK(email)).catch(() => null);
    if (!d || !d.cv || !(d.search && d.search.daily) || String(d.lastRun || '').slice(0, 10) === ukDay() || (r && r.day === ukDay())) continue;
    try { await start({ email }, true); out.push(email.slice(0, 3)); } catch (e) { await setJson(RUNK(email), { email, status: 'error', error: e.message, at: core.nowIso(), day: ukDay() }); }
  }
  return out.length ? { started: out.length } : null;
}

module.exports = { load, save, setCv, refreshProfile, setJob, run, start, runJob, tick, _t: { docxText, unzipEntry, cleanSearch, quickScore, tag, reed, adzuna, blank } };
