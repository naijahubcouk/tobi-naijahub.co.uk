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

const KEY = e => `hq/jobs/${encodeURIComponent(e)}`, IDX = 'hq/jobs/index', RUNK = e => `hq/jobs/run/${core.sha256(String(e)).slice(0, 24)}`, TLK = e => `hq/jobs/tl/${core.sha256(String(e)).slice(0, 24)}`;
const MAX_JOBS = 400, MAX_EX = 10;
const MODES = ['remote', 'local', 'both'];
const STATES = ['new', 'saved', 'dismissed', 'tailored', 'applied', 'interview', 'offer', 'rejected'];
const txt = (s, n) => String(s == null ? '' : s).replace(/\u0000/g, '').trim().slice(0, n);
const list = (a, n, m) => (Array.isArray(a) ? a : String(a || '').split(/[,\n]/)).map(x => txt(x, m || 60)).filter(Boolean).filter((x, i, l) => l.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i).slice(0, n);
const ukDay = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

// 💡 starting ideas (added 22 Dec 2026 for Abiodun's CV — editable, and "New ideas from my CV" replaces them for any CV)
const STARTER_IDEAS = {
  title: 'Ideas for Abiodun’s CV — moving outside care',
  intro: 'Abiodun has more to offer outside care than the CV shows: 2026 supervision experience (one-to-ones, performance reviews, shift planning), an earlier non-care supervisor job (Scanning Supervisor at AQA), health and safety checks, careful record-keeping, and a Mechanical Engineering degree. Search for roles that use those skills, not care tasks.',
  groups: [
    { name: '1. Supervisor and team leader roles (on-site or hybrid)', note: 'His strongest options — he has done them inside and outside care.', titles: ['Team Leader', 'Shift Supervisor', 'Operations Supervisor', 'Document Processing Supervisor', 'Scanning Supervisor', 'Customer Service Team Leader', 'Production Supervisor'], tips: ['Warehouses and logistics: lots around Basingstoke, Reading and Thatcham', 'Document Processing / Scanning matches his AQA job', 'Production Supervisor: his engineering degree helps'] },
    { name: '2. Hybrid office roles (planning and admin)', note: 'Use his shift planning, training and records experience.', titles: ['Rota Coordinator', 'Scheduling Coordinator', 'Workforce Planning Coordinator', 'Resourcing Coordinator', 'Administrator', 'Records Officer', 'Compliance Administrator', 'Training Coordinator'], tips: ['He already plans staff shifts', 'He has overseen staff training'] },
    { name: '3. Remote roles', note: 'Remote supervisor jobs are rare, so these are mostly starting-level remote roles.', titles: ['Customer Service Advisor', 'Booking Coordinator', 'Scheduling Coordinator', 'Data Entry Clerk', 'Records Administrator'], tips: ['Customer Service Advisor can lead on to Team Leader'] },
    { name: '4. Health and safety, and facilities', note: 'His fire and safety checks count here.', titles: ['Facilities Coordinator', 'Facilities Assistant', 'Health & Safety Assistant'], tips: ['A short IOSH Managing Safely course (about 3 days) would make him much more competitive'] },
  ],
  advice: [
    'Before applying: the CV summary is all about care, so employers outside care see "support worker" first. Lead with "team supervisor: staff supervision, rota planning, performance reviews, health & safety checks, accurate records" — ✍️ Tailor my CV does this for each job.',
    'Describe care jobs in workplace terms, e.g. "supervised a team of support staff" rather than "personal care".',
    'The engineering degree (2007, no engineering jobs since) helps for production or maintenance-planning roles but won’t count as engineering experience.',
    'Jobs I’d love: paste 3 real adverts he likes (a warehouse team leader, a rota coordinator, a remote customer service role) — they help the scoring most.',
  ],
  preset: { keywords: ['Team Leader', 'Shift Supervisor', 'Operations Supervisor', 'Rota Coordinator', 'Scheduling Coordinator', 'Facilities Coordinator'], mode: 'both', where: 'Basingstoke', miles: 20, minSalary: 25000,
    exclude: ['care', 'carer', 'support worker', 'healthcare', 'nursing', 'domiciliary', 'residential', 'rehabilitation'], note: 'Basingstoke + 20 miles covers Tadley, Reading, Newbury and Thatcham. Supervisor roles there are usually £25k–£32k.' },
};
function blank() { return { cv: null, seen: [], searches: [], ideas: JSON.parse(JSON.stringify(STARTER_IDEAS)), examples: [], search: { keywords: [], where: '', miles: 20, mode: 'both', minSalary: 0, exclude: [], daily: true }, jobs: [], lastRun: '', runs: [] }; }
function cleanSearch(s, prev) {
  s = Object.assign({}, prev || blank().search, s || {});
  return { keywords: list(s.keywords, 6, 60), where: txt(s.where, 60), miles: Math.min(100, Math.max(1, parseInt(s.miles, 10) || 20)), mode: MODES.includes(s.mode) ? s.mode : 'both',
    minSalary: Math.min(500000, Math.max(0, parseInt(s.minSalary, 10) || 0)), exclude: list(s.exclude, 15, 40), daily: s.daily !== false };
}
async function load(who) {
  const d = Object.assign(blank(), await getJson(KEY(who.email)).catch(() => null) || {});
  if (d.ideas === undefined) d.ideas = JSON.parse(JSON.stringify(STARTER_IDEAS));
  const r = await getJson(RUNK(who.email)).catch(() => null);
  d.running = r && (r.status === 'waiting' || r.status === 'working') && Date.now() - Date.parse(r.at) < 15 * 60000 ? { status: r.status, at: r.at } : null;
  if (r && r.status === 'error' && Date.now() - Date.parse(r.at) < 30 * 60000) d.lastError = r.error;
  const tl = await getJson(TLK(who.email)).catch(() => null);
  d.tailoring = tl && Date.now() - Date.parse(tl.at) < 15 * 60000 && tl.status !== 'seen' ? { jobId: tl.jobId, status: tl.status, error: tl.error || '' } : null;
  return withInfo(d);
}
function withInfo(d) {
  const keys = { reed: !!core.env('REED_API_KEY'), adzuna: !!(core.env('ADZUNA_APP_ID') && core.env('ADZUNA_APP_KEY')) };
  const counts = {}; STATES.forEach(s => { counts[s] = d.jobs.filter(j => j.state === s).length; });
  return Object.assign({}, d, { info: { keys, counts, today: ukDay() } });
}
async function put(who, d) {
  delete d.info; delete d.running; delete d.lastError; delete d.tailoring;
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
  if (Array.isArray(b.searches)) d.searches = b.searches.slice(0, 8).map(x => { const prev = (d.searches || []).find(o => o.id === x.id) || {}; return Object.assign(cleanSearch(x, prev), { id: txt(x.id, 12) || 's' + core.randomToken(5), name: txt(x.name, 60) || 'Search', on: x.on !== false, fromIdeas: !!prev.fromIdeas }); });
  if (Array.isArray(b.examples)) d.examples = b.examples.slice(0, MAX_EX).map(e => ({ id: txt(e.id, 20) || core.randomToken(5), title: txt(e.title, 120) || 'Example job', text: txt(e.text, 8000) })).filter(e => e.text.length > 40);
  if (b.cvText != null && d.cv) d.cv.text = txt(b.cvText, 30000);
  await put(who, d); return withInfo(d);
}
// 💡 ideas: use the preset, clear them, or ask for fresh ideas from the CV (+ the jobs she loves)
async function ideas(who, what) {
  const d = await load(who); delete d.info;
  if (what === 'use') { if (!d.ideas || !d.ideas.preset) throw new HttpError(400, 'none', 'No suggested settings here.'); d.search = cleanSearch(d.ideas.preset, d.search); }
  else if (what === 'clear') d.ideas = null;
  else if (what === 'searches' || /^search:\d+$/.test(what)) {   // 🔎 one saved search per idea group (or just one group)
    if (!d.ideas || !d.ideas.groups.length) throw new HttpError(400, 'none', 'No ideas to make searches from.');
    const P = d.ideas.preset || d.search, pick = what === 'searches' ? d.ideas.groups : [d.ideas.groups[+what.split(':')[1]]].filter(Boolean);
    d.searches = d.searches || [];
    pick.forEach(g => {
      const name = txt(g.name.replace(/^\s*\d+[.)]\s*/, '').replace(/\s*\(.*\)\s*$/, ''), 60) || 'Job ideas';
      const mode = /remote/i.test(g.name) ? 'remote' : 'both';
      const sp = Object.assign(cleanSearch({ keywords: g.titles.slice(0, 6), mode, where: P.where || d.search.where, miles: P.miles || d.search.miles, minSalary: P.minSalary || 0, exclude: P.exclude || d.search.exclude, daily: true }), { id: 's' + core.randomToken(5), name, on: true, fromIdeas: true });
      const at = d.searches.findIndex(x => x.name.toLowerCase() === name.toLowerCase());
      if (at >= 0) d.searches[at] = Object.assign(sp, { id: d.searches[at].id }); else d.searches.push(sp);
    });
    d.searches = d.searches.slice(0, 8);
  }
  else if (what === 'fresh') {
    if (!d.cv) throw new HttpError(400, 'no_cv', 'Add your CV first.');
    const j = await ai('You are an experienced UK careers adviser. Suggest realistic job directions for this person, including moving into a different field, based ONLY on their real CV. Be honest about what counts and what doesn’t. Reply with JSON only.',
      `CV:\n${txt(d.cv.text, 12000)}\n\n${d.examples.length ? 'Jobs they like: ' + d.examples.map(e => e.title).join('; ') + '\n' : ''}Current search: ${d.search.keywords.join(', ')} · ${d.search.mode} ${d.search.where || ''}
JSON: {"title":"Ideas for <first name>’s CV","intro":"2–3 sentences: their transferable strengths","groups":[{"name":"1. …","note":"one line why","titles":["4–8 UK job titles to search"],"tips":["0–3 short tips"]}],"advice":["3–5 honest tips before applying (CV wording, short courses, what won’t count)"],"preset":{"keywords":["6 best titles"],"mode":"remote|local|both","where":"${txt(d.search.where, 60)}","miles":${d.search.miles},"minSalary":0,"exclude":["words that would flood results with the wrong jobs"],"note":"one line"}}`, 2500);
    if (!j || !Array.isArray(j.groups)) throw new HttpError(502, 'ai', 'Couldn’t think of ideas this time — please try again.');
    d.ideas = { title: txt(j.title, 120), intro: txt(j.intro, 700), groups: j.groups.slice(0, 6).map(g => ({ name: txt(g.name, 120), note: txt(g.note, 200), titles: list(g.titles, 10, 60), tips: list(g.tips, 4, 220) })), advice: list(j.advice, 6, 400),
      preset: j.preset ? Object.assign(cleanSearch(j.preset, d.search), { note: txt(j.preset.note, 240) }) : null };
  } else throw new HttpError(400, 'invalid', 'Unknown.');
  await put(who, d); return withInfo(d);
}
// 🗑 delete jobs: they go for good and are never brought back by a search (their ids join "seen").
// Jobs she has worked on (⭐ saved, ✍️ tailored, applied, interview, offer) are kept by "Clear all except saved".
const KEEP = ['saved', 'tailored', 'applied', 'interview', 'offer'];
async function delJobs(who, ids) {
  const d = await load(who); delete d.info; const gone = new Set(ids);
  const out = d.jobs.filter(j => gone.has(j.id));
  d.jobs = d.jobs.filter(j => !gone.has(j.id));
  d.seen = out.map(j => j.id).concat(d.seen || []).slice(0, 1500);
  await put(who, d); return Object.assign(withInfo(d), { deleted: out.length });
}
async function delJob(who, id) { return delJobs(who, [String(id || '')]); }
async function clearExceptSaved(who) { const d = await load(who); return delJobs(who, d.jobs.filter(j => !KEEP.includes(j.state)).map(j => j.id)); }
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
// every search that's switched on: "My main search" + one per job-idea group (each with its own titles / where / leave-out words)
function allSearches(d) {
  const main = Object.assign({ id: 'main', name: 'My main search', on: true }, d.search);
  if (!main.keywords.length && d.cv) main.keywords = d.cv.profile.titles.slice(0, 4);
  return [main].concat((d.searches || []).filter(x => x.on !== false));
}
async function run(who, opts) {
  const d = await load(who); delete d.info;
  if (!d.cv) throw new HttpError(400, 'no_cv', 'Add your CV first — the search is built from it.');
  const keys = withInfo(d).info.keys;
  if (!keys.reed && !keys.adzuna) throw new HttpError(400, 'no_keys', 'Job boards aren’t connected yet — add the Reed or Adzuna key in Netlify (see “Connect job boards”).');
  const found = new Map(), errors = [], calls = [];
  let budget = 30;   // title searches per run (each = up to 4 job-board calls)
  for (const S of allSearches(d)) {
    const wantLocal = S.mode !== 'remote' && S.where, wantRemote = S.mode !== 'local' || !S.where;
    for (const q of S.keywords.slice(0, 6)) {
      if (budget-- <= 0) break;
      if (wantLocal) calls.push([S, 'local', () => reed(q, S.where, S.miles, S.minSalary)], [S, 'local', () => adzuna(q, S.where, S.miles, S.minSalary)]);
      if (wantRemote) calls.push([S, 'remote', () => reed(q + ' remote', '', 0, S.minSalary)], [S, 'remote', () => adzuna(q + ' remote', '', 0, S.minSalary)]);
    }
  }
  for (let i = 0; i < calls.length; i += 6) {   // 6 at a time
    await Promise.all(calls.slice(i, i + 6).map(async ([S, kind, fn]) => {
      try {
        const ex = (S.exclude || []).map(x => x.toLowerCase());
        (await fn()).forEach(j => {
          tag(j);
          if (kind === 'remote' && j.remote !== 'remote' && !(S.mode === 'both' && j.remote === 'hybrid')) return;
          if (ex.some(w => (j.title + ' ' + j.company).toLowerCase().includes(w))) return;
          const had = found.get(j.id); if (had) { if (!had.searches.includes(S.name)) had.searches.push(S.name); } else found.set(j.id, Object.assign(j, { searches: [S.name] }));
        });
      } catch (e) { errors.push(e && e.message); }
    }));
  }
  const seen = new Set(d.jobs.map(j => j.id).concat(d.seen || [])), seenKey = new Set(d.jobs.map(j => (j.title + '|' + j.company).toLowerCase()));
  let fresh = [...found.values()].filter(j => !seen.has(j.id) && !seenKey.has((j.title + '|' + j.company).toLowerCase()))
    .filter((j, i, l) => l.findIndex(o => (o.title + '|' + o.company).toLowerCase() === (j.title + '|' + j.company).toLowerCase()) === i);
  fresh.forEach(j => { j.quick = quickScore(j, d.cv.profile); });
  fresh.sort((a, b) => b.quick - a.quick);
  // fair share: the best few from every search, then the best of the rest
  const names = [...new Set(fresh.flatMap(j => j.searches))], top = [];
  names.forEach(n => fresh.filter(j => j.searches.includes(n) && !top.includes(j)).slice(0, 8).forEach(j => top.push(j)));
  fresh.forEach(j => { if (top.length < 45 && !top.includes(j)) top.push(j); });
  for (let i = 0; i < top.length; i += 20) { try { await aiScore(top.slice(i, i + 20), d); } catch (e) { errors.push('scoring: ' + (e && e.message)); } }
  const now = core.nowIso();
  const keep = top.filter(j => j.score == null || j.score >= 35).map(j => Object.assign(j, { state: 'new', found: now, score: j.score == null ? Math.min(60, j.quick) : j.score, guess: j.score == null }));
  keep.forEach(j => { delete j.quick; });
  d.jobs = keep.concat(d.jobs);
  d.seen = top.filter(j => !keep.includes(j)).map(j => j.id).concat(d.seen || []).slice(0, 1500);   // weak matches aren't shown or scored again
  const good = keep.filter(j => j.score >= 70).length;
  d.lastRun = now; d.runs = [{ at: now, searches: allSearches(d).map(x => x.name), searched: found.size, added: keep.length, good, errors: errors.slice(0, 3), auto: !!(opts && opts.auto) }].concat(d.runs || []).slice(0, 20);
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
  const hm = new Date(Date.now()).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (hm < '07:00' || hm > '21:00') return null;
  const idx = await getJson(IDX).catch(() => null), out = [];
  for (const email of (idx && idx.emails) || []) {
    const d = await getJson(KEY(email)).catch(() => null), r = await getJson(RUNK(email)).catch(() => null);
    if (!d || !d.cv || !(d.search && d.search.daily) || String(d.lastRun || '').slice(0, 10) === ukDay() || (r && r.day === ukDay())) continue;
    try { await start({ email }, true); out.push(email.slice(0, 3)); } catch (e) { await setJson(RUNK(email), { email, status: 'error', error: e.message, at: core.nowIso(), day: ukDay() }); }
  }
  return out.length ? { started: out.length } : null;
}

// ── ✍️ Stage 2: a CV + cover letter tailored to one job — only from her real CV ──
function contacts(text) {
  const email = (String(text).match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/) || [''])[0];
  const phone = (String(text).match(/(\+44\s?\d[\d\s]{8,12}\d|0\d{3,4}\s?\d{3}\s?\d{3,4})/) || [''])[0].replace(/\s+/g, ' ').trim();
  const link = (String(text).match(/(https?:\/\/)?(www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i) || [''])[0];
  return { email, phone, link };
}
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9£%]+/g, ' ').trim();
// honesty checks: drop any job/employer that isn't in her CV, and flag numbers or qualifications that aren't there
function verify(cv, letter, src) {
  const S = norm(src), warn = [];
  const has = t => { const w = norm(t).split(' ').filter(x => x.length > 2); return !w.length || w.filter(x => S.includes(x)).length >= Math.ceil(w.length * 0.6); };
  cv.experience = (cv.experience || []).filter(e => { const ok = has(e.org) && has(e.title); if (!ok) warn.push(`Removed “${e.title} — ${e.org}”: it isn’t in your CV.`); return ok; });
  cv.education = (cv.education || []).filter(e => { const ok = has(e); if (!ok) warn.push(`Removed “${e}”: it isn’t in your CV.`); return ok; });
  cv.training = (cv.training || []).filter(e => { const ok = has(e); if (!ok) warn.push(`Removed “${e}”: it isn’t in your CV.`); return ok; });
  const nums = new Set();
  const all = [cv.headline, cv.summary].concat(...(cv.experience || []).map(e => e.bullets || []), letter || '').join(' ');
  (all.match(/£?\d[\d,.]*\s?(%|k|m|million|years?|staff|people|residents)?/gi) || []).forEach(n => { const d = n.replace(/[^\d.]/g, ''); if (d.length && !String(src).replace(/,/g, '').includes(d.replace(/\.$/, '')) && !/^(19|20)\d\d$/.test(d)) nums.add(n.trim()); });
  nums.forEach(n => warn.push(`Check “${n}” — that number isn’t in your CV.`));
  return warn.slice(0, 12);
}
async function tailor(d, job, note) {
  const c = contacts(d.cv.text), p = d.cv.profile;
  const j = await ai(`You are an expert UK CV writer helping someone move into a new kind of job. You tailor a CV and write a cover letter for ONE job.
STRICT RULES: use ONLY facts in the CV. Never invent employers, job titles, dates, qualifications, numbers, tools or achievements. You may reorder, reword and choose which real duties to highlight, describe care/other-sector work in workplace terms that fit the new job (e.g. "supervised a team of support staff" not "personal care"), and leave out duties that don't help. Keep every real job with its real title, employer and dates. UK English, plain and confident, no clichés ("passionate", "go-getter"). Reply with JSON only.`,
`THE JOB:\nTitle: ${job.title}\nEmployer: ${job.company || 'not named'}\nLocation: ${job.location}${job.remote ? ' (' + job.remote + ')' : ''}\nSalary: ${job.salary || 'not given'}\nAdvert:\n${txt(job.desc, 3500)}\n
HER CV (the only source of facts):\n${txt(d.cv.text, 14000)}\n
${note ? 'HER NOTE FOR THIS JOB: ' + txt(note, 400) + '\n' : ''}
Write:
1. "cv": {"headline":"a short professional title that is TRUE to her CV and close to this job (e.g. Team Supervisor)","summary":"3–4 lines aimed at this job","skills":["8–12 skills from her CV, most relevant to this job first"],"experience":[{"title":"exact title from CV","org":"exact employer from CV","place":"","dates":"exact dates from CV","bullets":["3–6 bullets, most relevant first, real duties only"]}],"training":["relevant courses from the CV"],"education":["from the CV"]}
2. "letter": a cover letter (about 250 words, 4 short paragraphs, "Dear Hiring Manager,", why this job, 2–3 real examples from the CV that match the advert, close; sign off with "Kind regards," and her name ${p.name || ''}). No address block.
3. "changes": 3–6 short lines saying what you changed for this job.
4. "gaps": things the advert asks for that her CV doesn't show (max 4), each with an honest tip (e.g. a short course), never pretend she has them.
JSON: {"cv":{},"letter":"","changes":[],"gaps":[]}`, 5500);
  if (!j || !j.cv) throw new HttpError(502, 'ai', 'The writer didn’t finish — please try again.');
  const cv = { name: p.name || '', email: c.email, phone: c.phone, link: c.link, headline: txt(j.cv.headline, 120), summary: txt(j.cv.summary, 900), skills: list(j.cv.skills, 14, 70),
    experience: (Array.isArray(j.cv.experience) ? j.cv.experience : []).slice(0, 10).map(e => ({ title: txt(e.title, 100), org: txt(e.org, 100), place: txt(e.place, 60), dates: txt(e.dates, 60), bullets: list(e.bullets, 8, 260) })),
    training: list(j.cv.training, 12, 120), education: list(j.cv.education, 6, 160) };
  const letter = txt(j.letter, 3500);
  const warnings = verify(cv, letter, d.cv.text);
  return { cv, letter, changes: list(j.changes, 6, 200), gaps: list(j.gaps, 4, 240), warnings, at: core.nowIso(), note: txt(note, 400) };
}
async function startTailor(who, jobId, note) {
  const d = await load(who), job = d.jobs.find(x => x.id === jobId);
  if (!d.cv) throw new HttpError(400, 'no_cv', 'Add your CV first.');
  if (!job) throw new HttpError(404, 'not_found', 'That job has gone.');
  const cur = await getJson(TLK(who.email)).catch(() => null);
  if (cur && (cur.status === 'waiting' || cur.status === 'working') && Date.now() - Date.parse(cur.at) < 10 * 60000) throw new HttpError(409, 'busy', 'Still writing the last one — give it a minute.');
  const t = core.randomToken(16);
  await setJson(TLK(who.email), { email: who.email, t, status: 'waiting', at: core.nowIso(), jobId, note: txt(note, 400) });
  try { await fetch(`${core.siteBase()}/.netlify/functions/jobs-background`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ e: core.sha256(who.email).slice(0, 24), t, k: 'tl' }) }); }
  catch (e) { console.error('[jobs] could not start tailoring', e && e.message); }
  return load(who);
}
async function runTailor(e, t) {
  if (!/^[a-f0-9]{24}$/.test(String(e || '')) || !/^[A-Za-z0-9_-]{10,64}$/.test(String(t || ''))) return;
  const k = `hq/jobs/tl/${e}`, r = await getJson(k).catch(() => null);
  if (!r || r.t !== t || r.status !== 'waiting') return;
  r.status = 'working'; r.at = core.nowIso(); await setJson(k, r);
  try {
    const who = { email: r.email }, d = await load(who), job = d.jobs.find(x => x.id === r.jobId);
    if (!job) throw new Error('That job has gone.');
    const out = await tailor(d, job, r.note);
    await cas(KEY(r.email), cur => { const jj = (cur.jobs || []).find(x => x.id === r.jobId); if (jj) { jj.tailored = out; if (['new', 'saved'].includes(jj.state)) { jj.state = 'tailored'; jj.tailoredAt = out.at; } } return cur; });
    r.status = 'done';
  } catch (x) { r.status = 'error'; r.error = (x && x.message) || 'The writer didn’t finish — please try again.'; }
  r.at = core.nowIso(); await setJson(k, r);
}
async function saveTailored(who, jobId, b) {
  const d = await load(who); delete d.info; const j = d.jobs.find(x => x.id === jobId);
  if (!j || !j.tailored) throw new HttpError(404, 'not_found', 'Nothing to save.');
  const c = b.cv || {}, t = j.tailored;
  t.cv = Object.assign({}, t.cv, { name: txt(c.name != null ? c.name : t.cv.name, 80), email: txt(c.email != null ? c.email : t.cv.email, 120), phone: txt(c.phone != null ? c.phone : t.cv.phone, 40), headline: txt(c.headline != null ? c.headline : t.cv.headline, 120), summary: txt(c.summary != null ? c.summary : t.cv.summary, 1200), skills: c.skills ? list(c.skills, 16, 70) : t.cv.skills,
    experience: Array.isArray(c.experience) ? t.cv.experience.map((e, i) => Object.assign({}, e, { bullets: c.experience[i] ? list(c.experience[i].bullets, 10, 300) : e.bullets })) : t.cv.experience });
  if (b.letter != null) t.letter = txt(b.letter, 5000);
  t.edited = core.nowIso();
  await put(who, d); return withInfo(d);
}
async function seenTailor(who) { await cas(TLK(who.email), cur => (cur && (cur.status === 'done' || cur.status === 'error') ? Object.assign({}, cur, { status: 'seen' }) : cur)).catch(() => {}); return load(who); }
// ⬇️ Word files
function cvParas(cv) {
  const P = [{ text: cv.name || 'Your name', bold: true, size: 20, color: '1F3A5F', after: 2 }];
  if (cv.headline) P.push({ text: cv.headline, size: 12, color: '444444', after: 2 });
  P.push({ text: [cv.email, cv.phone, cv.link].filter(Boolean).join('  |  '), size: 10, color: '444444', after: 8 });
  const head = t => P.push({ text: t.toUpperCase(), bold: true, size: 11, color: '1F3A5F', before: 8, after: 4, rule: true });
  if (cv.summary) { head('Profile'); P.push({ text: cv.summary, after: 4 }); }
  if (cv.skills && cv.skills.length) { head('Key skills'); P.push({ text: cv.skills.join('  •  '), after: 4 }); }
  if (cv.experience && cv.experience.length) { head('Experience'); cv.experience.forEach(e => { P.push({ runs: [{ text: e.title, bold: true }, { text: '  —  ' + e.org + (e.place ? ', ' + e.place : '') }], before: 4, after: 0 }); if (e.dates) P.push({ text: e.dates, italic: true, size: 9.5, color: '666666', after: 2 }); (e.bullets || []).forEach(b => P.push({ text: b, bullet: true, after: 1 })); }); }
  if (cv.training && cv.training.length) { head('Training & certificates'); cv.training.forEach(t => P.push({ text: t, bullet: true, after: 1 })); }
  if (cv.education && cv.education.length) { head('Education'); cv.education.forEach(t => P.push({ text: t, bullet: true, after: 1 })); }
  head('References'); P.push({ text: 'Available on request.' });
  return P;
}
function letterParas(cv, letter, job) {
  const P = [{ text: cv.name || '', bold: true, size: 14, color: '1F3A5F', after: 0 }, { text: [cv.email, cv.phone].filter(Boolean).join('  |  '), size: 10, color: '444444', after: 10 },
    { text: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' }), after: 10 },
    { runs: [{ text: 'Re: ', bold: true }, { text: job.title + (job.company ? ' — ' + job.company : '') }], after: 10 }];
  String(letter || '').split(/\n\s*\n|\n/).map(s => s.trim()).filter(Boolean).forEach(s => P.push({ text: s, after: 8 }));
  return P;
}
async function docx(who, jobId, which) {
  const d = await load(who), j = d.jobs.find(x => x.id === jobId);
  if (!j || !j.tailored) throw new HttpError(404, 'not_found', 'Tailor this job first.');
  const buf = require('./docxmake').make(which === 'letter' ? letterParas(j.tailored.cv, j.tailored.letter, j) : cvParas(j.tailored.cv));
  const base = (j.tailored.cv.name || 'CV').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + (which === 'letter' ? 'Cover_Letter' : 'CV') + '_' + (j.company || j.title).replace(/[^A-Za-z0-9]+/g, '_').slice(0, 30);
  return { name: base + '.docx', dataUrl: 'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,' + buf.toString('base64') };
}

module.exports = { delJob, clearExceptSaved, KEEP, STARTER_IDEAS, ideas, allSearches, load, save, setCv, refreshProfile, setJob, run, start, runJob, tick, startTailor, runTailor, saveTailored, seenTailor, docx, tailor, verify, cvParas, _t: { docxText, unzipEntry, cleanSearch, quickScore, tag, reed, adzuna, blank } };
