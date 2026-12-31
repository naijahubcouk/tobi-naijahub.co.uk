// 🎯 Job Hunter — CV reading, search building (remote / town), scoring and saving. Job boards + AI are faked; nothing real is called.
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
const test = require('node:test'), assert = require('node:assert/strict'), zlib = require('zlib');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { ST[k] = cl(fn(cl(ST[k]))); return ST[k]; };
core.getSettings = async () => ({}); const ALERTS = []; core.alert = async (k, m) => { ALERTS.push(m); };
const gen = require('../netlify/functions/studio-lib/generate');
let AI = []; gen.addGlobal = async () => {};
gen.callModel = async (msgs) => { const u = msgs[1].content; AI.push(u);
  if (/^THE JOB:/.test(u)) return { text: JSON.stringify({ cv: { headline: 'Programme Manager', summary: 'Delivered housing programmes for 12 years and cut costs by 35%.', skills: ['PRINCE2', 'Budgets'], experience: [
      { title: 'Senior Project Manager', org: 'Test Person', place: '', dates: '2014 – now', bullets: ['Delivered housing programmes & regeneration', 'Managed budgets up to £20m'] },
      { title: 'Head of Strategy', org: 'Google', dates: '2010 – 2014', bullets: ['Invented'] }], training: ['PRINCE2 Practitioner', 'NEBOSH Diploma'], education: [] },
    letter: 'Dear Hiring Manager,\n\nI have 12 years of housing programme experience.\n\nKind regards,\nTest Person', changes: ['Led with programme delivery'], gaps: ['NEC4 — consider a short course'] }) };
  if (/JOBS SHE LIKES|No example jobs/.test(u)) return { text: JSON.stringify({ name: 'Test Person', headline: 'Senior Project Manager — housing', years: 12, titles: ['Senior Project Manager', 'Programme Manager', 'PMO Lead'], skills: ['PRINCE2', 'Stakeholder management', 'Budgets', 'Agile'], sectors: ['Housing'], quals: ['PRINCE2 Practitioner'], summary: 'x' }) };
  const lines = u.match(/^\d+\. .*/gm) || []; return { text: JSON.stringify({ scores: lines.map((l, i) => { const sc = /Senior Project Manager/.test(l) ? 88 : /Programme Manager/.test(l) ? 62 : 20; return { i, score: sc, why: 'Fits your housing projects', gaps: sc > 80 ? [] : ['NEC contracts'] }; }) }) }; };
const jobs = require('../netlify/functions/studio-lib/jobs');
const who = { email: 'me@x', isAdmin: true };
const CALLS = [];
global.fetch = async (url) => { const u = new URL(url); CALLS.push(u);
  if (u.hostname === 'www.reed.co.uk') { const kw = u.searchParams.get('keywords'), remote = /remote/.test(kw);
    return { ok: true, json: async () => ({ results: [
      { jobId: remote ? 11 : 1, jobTitle: 'Senior Project Manager', employerName: remote ? 'Remote Homes' : 'Brum Housing', locationName: remote ? 'Remote' : 'Birmingham', minimumSalary: 52000, maximumSalary: 58000, date: '20/12/2026', jobDescription: (remote ? 'Fully remote role. ' : 'Office based in Birmingham. ') + 'PRINCE2, budgets, stakeholder management for housing programmes.', jobUrl: 'https://www.reed.co.uk/jobs/' + (remote ? 11 : 1) },
      { jobId: remote ? 12 : 2, jobTitle: 'Sales Trainee', employerName: 'X', locationName: 'Birmingham', jobDescription: 'Cold calling', jobUrl: 'https://www.reed.co.uk/jobs/2' },
      { jobId: remote ? 13 : 3, jobTitle: 'Programme Manager', employerName: 'Hybrid Co', locationName: 'Solihull', jobDescription: 'Hybrid working, 2 days in office. Agile programme.', jobUrl: 'https://www.reed.co.uk/jobs/3' }] }) }; }
  if (u.hostname === 'api.adzuna.com') return { ok: true, json: async () => ({ results: [{ id: 'a1', title: '<strong>Senior Project Manager</strong>', company: { display_name: 'Brum Housing' }, location: { display_name: 'Birmingham' }, description: 'Same job as Reed one', redirect_url: 'https://adzuna.co.uk/1', created: '2026-12-19T00:00:00Z' }] }) };
  if (/jobs-background/.test(url)) return { ok: true };
  throw new Error('unexpected ' + url); };

function docx(text) {   // a minimal real .docx (zip with word/document.xml, deflated)
  const xml = Buffer.from('<?xml version="1.0"?><w:document><w:body>' + text.split('\n').map(l => '<w:p><w:r><w:t>' + l.replace(/&/g, '&amp;') + '</w:t></w:r></w:p>').join('') + '</w:body></w:document>');
  const data = zlib.deflateRawSync(xml), name = Buffer.from('word/document.xml');
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(xml.length, 22); lh.writeUInt16LE(name.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(xml.length, 24); cd.writeUInt16LE(name.length, 28); cd.writeUInt32LE(0, 42);
  const cdOff = 30 + name.length + data.length, cdLen = 46 + name.length;
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(cdLen, 12); end.writeUInt32LE(cdOff, 16);
  return Buffer.concat([lh, name, data, cd, name, end]);
}
const CV = 'Test Person\nSenior Project Manager\n12 years delivering housing programmes & regeneration.\nPRINCE2 Practitioner. Budgets up to £20m. Stakeholder management.';

test('reads a Word CV and builds a profile + search titles from it', async () => {
  const d = await jobs.setCv(who, { dataUrl: 'data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,' + docx(CV).toString('base64'), name: 'cv.docx' });
  assert.match(d.cv.text, /housing programmes & regeneration/);
  assert.equal(d.cv.profile.headline, 'Senior Project Manager — housing');
  assert.deepEqual(d.search.keywords, ['Senior Project Manager', 'Programme Manager', 'PMO Lead']);
});
test('example job adverts feed the suggestions', async () => {
  await jobs.save(who, { examples: [{ title: 'Housing PM — council', text: 'We want a project manager for council housing regeneration with PRINCE2 and NEC.' }] });
  AI = []; await jobs.refreshProfile(who);
  assert.match(AI[0], /JOBS SHE LIKES:[\s\S]*Housing PM — council/);
});
test('search settings are cleaned (remote / town / both)', () => {
  const s = jobs._t.cleanSearch({ mode: 'nope', miles: 999, minSalary: '45,000', keywords: 'A, B, a' });
  assert.equal(s.mode, 'both'); assert.equal(s.miles, 100); assert.deepEqual(s.keywords, ['A', 'B']);
});
test('no job-board keys → a clear message, nothing called', async () => {
  delete process.env.REED_API_KEY; delete process.env.ADZUNA_APP_ID; delete process.env.ADZUNA_APP_KEY;
  await assert.rejects(jobs.start(who), e => e.code === 'no_keys');
});
test('both: searches the town + remote, keeps remote jobs only from the remote search, drops excluded + duplicates, scores, sorts', async () => {
  process.env.REED_API_KEY = 'k'; process.env.ADZUNA_APP_ID = 'i'; process.env.ADZUNA_APP_KEY = 'k2';
  await jobs.save(who, { search: { keywords: ['Senior Project Manager'], mode: 'both', where: 'Birmingham', miles: 20, minSalary: 45000, exclude: 'trainee', daily: true } });
  CALLS.length = 0;
  const d = await jobs.run(who);
  const reedLocal = CALLS.find(u => u.hostname === 'www.reed.co.uk' && u.searchParams.get('locationName'));
  assert.equal(reedLocal.searchParams.get('locationName'), 'Birmingham'); assert.equal(reedLocal.searchParams.get('distanceFromLocation'), '20'); assert.equal(reedLocal.searchParams.get('minimumSalary'), '45000');
  assert.ok(CALLS.some(u => u.hostname === 'www.reed.co.uk' && /remote/.test(u.searchParams.get('keywords')) && !u.searchParams.get('locationName')));
  assert.equal(CALLS.find(u => u.hostname === 'api.adzuna.com' && u.searchParams.get('where')).searchParams.get('distance'), '32');
  const titles = d.jobs.map(j => j.title + '|' + j.company);
  assert.ok(!titles.some(t => /Sales Trainee/.test(t)), 'excluded words are left out');
  assert.equal(titles.filter(t => t === 'Senior Project Manager|Brum Housing').length, 1, 'same job on two boards shows once');
  assert.ok(d.jobs.some(j => j.company === 'Remote Homes' && j.remote === 'remote'));
  assert.ok(d.jobs.some(j => j.company === 'Hybrid Co' && j.remote === 'hybrid'));
  assert.ok(d.jobs.every(j => j.score >= 35), 'weak matches are not kept');
  assert.ok(d.jobs[0].why && Array.isArray(d.jobs[0].gaps));
  assert.equal(d.runs[0].good, d.jobs.filter(j => j.score >= 70).length);
});
test('a second search never repeats a job she has already seen', async () => {
  const before = (await jobs.load(who)).jobs.length;
  const d = await jobs.run(who);
  assert.equal(d.jobs.length, before); assert.equal(d.runs[0].added, 0);
});
test('remote only: no town search', async () => {
  ST = Object.fromEntries(Object.entries(ST).filter(([k]) => !/^hq\/jobs\/me/.test(k) || true));
  const d0 = await jobs.load(who); d0.jobs = []; delete d0.info; await core.setJson('hq/jobs/' + encodeURIComponent(who.email), d0);
  await jobs.save(who, { search: { keywords: ['Programme Manager'], mode: 'remote', where: 'Birmingham' } });
  CALLS.length = 0; const d = await jobs.run(who);
  assert.ok(CALLS.every(u => !u.searchParams.get('locationName') && !u.searchParams.get('where')));
  assert.ok(d.jobs.every(j => j.remote === 'remote'), 'only remote jobs');
});
test('save / not for me', async () => {
  const d = await jobs.load(who), id = d.jobs[0].id;
  assert.equal((await jobs.setJob(who, id, 'saved')).jobs.find(j => j.id === id).state, 'saved');
  assert.equal((await jobs.setJob(who, id, 'dismissed')).info.counts.dismissed, 1);
  await assert.rejects(jobs.setJob(who, id, 'hacked'), e => e.status === 400);
});
test('morning run: starts once a day in the background, alert only for good matches', async () => {
  const d0 = await jobs.load(who); d0.lastRun = '2000-01-01'; delete d0.info; await core.setJson('hq/jobs/' + encodeURIComponent(who.email), d0);
  const realNow = Date.now; Date.now = () => Date.parse('2026-12-22T08:30:00Z');
  try {
    const t = await jobs.tick(); assert.deepEqual(t, { started: 1 });
    const runKey = Object.keys(ST).find(k => k.startsWith('hq/jobs/run/')), r = ST[runKey];
    assert.equal(r.status, 'waiting'); assert.equal(await jobs.tick(), null, 'not twice the same day');
    await jobs.runJob(runKey.split('/').pop(), r.t); assert.equal(ST[runKey].status, 'done');
    await jobs.runJob(runKey.split('/').pop(), 'wrong-token-123'); // ignored
  } finally { Date.now = realNow; }
});

test('✍️ tailoring keeps only real jobs/courses, flags invented numbers, saves edits and makes a real Word file', async () => {
  const d = await jobs.load(who), job = d.jobs.find(j => j.state !== 'dismissed') || d.jobs[0];
  const r = await jobs.startTailor(who, job.id, 'lead with programmes');
  assert.equal(r.tailoring.status, 'waiting');
  await assert.rejects(jobs.startTailor(who, job.id), e => e.status === 409, 'one at a time');
  const key = Object.keys(ST).find(k => k.startsWith('hq/jobs/tl/'));
  await jobs.runTailor(key.split('/').pop(), ST[key].t);
  const after = await jobs.load(who), t = after.jobs.find(j => j.id === job.id).tailored;
  assert.ok(t, 'saved on the job');
  assert.ok(!t.cv.experience.some(e => e.org === 'Google'), 'invented employer removed');
  assert.ok(!t.cv.training.includes('NEBOSH Diploma'), 'invented qualification removed');
  assert.ok(t.warnings.some(w => /Google/.test(w)) && t.warnings.some(w => /35%/.test(w)), 'told what was removed / to check');
  assert.ok(!t.warnings.some(w => /£20m|12 years/.test(w)), 'real numbers are fine');
  assert.equal(t.cv.email, '');   // the test CV has no email
  assert.equal(after.tailoring.status, 'done');
  const saved = await jobs.saveTailored(who, job.id, { cv: { summary: 'My own words', experience: [{ bullets: ['One', 'Two'] }] }, letter: 'New letter' });
  const t2 = saved.jobs.find(j => j.id === job.id).tailored;
  assert.equal(t2.cv.summary, 'My own words'); assert.deepEqual(t2.cv.experience[0].bullets, ['One', 'Two']); assert.equal(t2.cv.experience[0].dates, '2014 – now', 'dates stay');
  for (const which of ['cv', 'letter']) {
    const f = await jobs.docx(who, job.id, which);
    assert.match(f.name, which === 'cv' ? /_CV_.*\.docx$/ : /_Cover_Letter_.*\.docx$/);
    const xml = jobs._t.unzipEntry(Buffer.from(f.dataUrl.split(',')[1], 'base64'), 'word/document.xml').toString();
    assert.match(xml, which === 'cv' ? /My own words/ : /New letter/);
  }
  assert.equal((await jobs.seenTailor(who)).tailoring, null);
});

test('🔎 one search per idea group: each group runs with its own titles + where, jobs say which search found them', async () => {
  const w = { email: 'ideas@x', isAdmin: true };
  await jobs.setCv(w, { text: CV + '\nTeam leader of 6 staff, shift planning.', name: 'cv.txt' });
  let d = await jobs.load(w);
  assert.ok(d.ideas && d.ideas.groups.length === 4, 'starter ideas are there');
  d = await jobs.ideas(w, 'searches');
  assert.equal(d.searches.length, 4);
  const remote = d.searches.find(x => /Remote roles/.test(x.name));
  assert.equal(remote.mode, 'remote'); assert.equal(d.searches[0].where, 'Basingstoke'); assert.equal(d.searches[0].minSalary, 25000);
  assert.ok(d.searches[0].exclude.includes('support worker'));
  d = await jobs.ideas(w, 'searches'); assert.equal(d.searches.length, 4, 'making them again updates, never duplicates');
  d = await jobs.save(w, { searches: d.searches.map((x, i) => Object.assign({}, x, { on: i !== 3 })) });
  assert.equal(jobs.allSearches(d).length, 1 + 3, 'switched-off searches are skipped');
  CALLS.length = 0; d = await jobs.run(w);
  assert.ok(CALLS.some(u => /Team Leader/.test(u.searchParams.get('keywords') || u.searchParams.get('what') || '')));
  assert.ok(CALLS.some(u => /Rota Coordinator/.test(u.searchParams.get('keywords') || u.searchParams.get('what') || '')));
  assert.ok(!CALLS.some(u => /Facilities Assistant/.test(u.searchParams.get('keywords') || u.searchParams.get('what') || '')), 'the switched-off group isn’t searched');
  const remoteCalls = CALLS.filter(u => /Booking Coordinator/.test(u.searchParams.get('keywords') || u.searchParams.get('what') || ''));
  assert.ok(remoteCalls.length && remoteCalls.every(u => !u.searchParams.get('locationName') && !u.searchParams.get('where')), 'remote group never searches the town');
  assert.ok(d.jobs.every(j => Array.isArray(j.searches) && j.searches.length));
  assert.ok(d.runs[0].searches.length === 4);
});

test('🗑 delete one job, 🧹 clear all except saved (and tailored/applied) — deleted jobs never come back in a search', async () => {
  const k = `hq/jobs/${encodeURIComponent(who.email)}`;
  ST[k] = Object.assign({}, ST[k] || {}, { seen: [], jobs: ['new', 'new', 'dismissed', 'saved', 'tailored', 'applied'].map((st, i) => ({ id: 'reed-' + i, title: 'Job ' + i, company: 'Co', state: st, score: 50 })) });
  let d = await jobs.delJob(who, 'reed-0');
  assert.equal(d.deleted, 1); assert.ok(!d.jobs.some(j => j.id === 'reed-0')); assert.ok(d.seen.includes('reed-0'));
  d = await jobs.clearExceptSaved(who);
  assert.equal(d.deleted, 2); assert.deepEqual(d.jobs.map(j => j.state).sort(), ['applied', 'saved', 'tailored']);
  assert.ok(['reed-1', 'reed-2'].every(id => d.seen.includes(id)), 'remembered, so a search skips them');
});
