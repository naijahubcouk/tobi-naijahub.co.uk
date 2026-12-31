/*
 * Auntie Tobi HQ — 🎯 Job Hunter (Personal, private to her own admin login).
 * Stage 1: 📄 master CV → profile · ✍️ example jobs she likes · 🔎 search (remote and/or a town + miles) built from both ·
 *          🎯 matches scored against the CV (why + gaps) · ⭐ save / 🙈 not for me · ☀️ a fresh search every morning.
 * Never applies for anything by itself.
 *   HQJobs.init({ api, toast, esc, sheet })   HQJobs.view()
 */
(function () {
  'use strict';
  var X = null, D = null, TAB = 'match', F = 'all', SF = '', POLL = null;
  try { TAB = localStorage.getItem('hq-jobs-tab') || 'match'; } catch (e) {}
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function ago(t) { if (!t) return ''; var d = Math.round((Date.now() - Date.parse(t)) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; }
  function when(t) { return t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; }
  function css() {
    return '<style>.jbw{max-width:920px}.jbh{background:linear-gradient(135deg,#0F1E36,#173B5F);color:#fff;border-radius:18px;padding:18px 20px;margin-bottom:12px}.jbh h2{margin:0;color:#FFB81C;font-size:22px}.jbh p{margin:6px 0 0;color:#D6E0EE;font-size:14px}' +
      '.jbtabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}.jbtabs button{border:1px solid var(--line,#E5E0D4);background:#fff;border-radius:999px;padding:8px 14px;font-weight:800;cursor:pointer;font-size:14px}.jbtabs button.on{background:#0F1E36;color:#fff;border-color:#0F1E36}' +
      '.jbc{background:#fff;border:1px solid var(--line,#EEE9DD);border-radius:14px;padding:14px 16px;margin-bottom:10px}.jbc h3{margin:0 0 4px;font-size:16px}.jbc .sub{color:#6B7280;font-size:13px}' +
      '.chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.chip{background:#F1F5F9;border-radius:999px;padding:4px 10px;font-size:12.5px;font-weight:700}.chip.add{background:#E8F5EE;color:#05603A;cursor:pointer;border:0}.chip.on{background:#0F1E36;color:#fff}.chip.x{cursor:pointer}' +
      '.jbjob{display:grid;grid-template-columns:62px 1fr;gap:12px;align-items:flex-start}.sc{width:58px;height:58px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900;font-size:20px;line-height:1}.sc small{font-size:10px;font-weight:700;margin-top:3px}' +
      '.sc.hi{background:#E8F5EE;color:#05603A}.sc.mid{background:#FFF7E0;color:#8A5A00}.sc.lo{background:#F3F4F6;color:#4B5563}.jbmeta{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0}.jbmeta span{font-size:12.5px;background:#FAF8F3;border-radius:8px;padding:2px 8px}.jbmeta .rm{background:#E8EFFE;color:#1D4ED8;font-weight:700}' +
      '.why{font-size:14px;margin:6px 0 0}.gaps{font-size:13px;color:#9A3412;margin:4px 0 0}.jbbtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.desc{font-size:13px;color:#374151;margin-top:6px;max-height:0;overflow:hidden}.desc.open{max-height:none}' +
      '.mode{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:6px}.mode label{border:2px solid var(--line,#E5E0D4);border-radius:12px;padding:10px;cursor:pointer;font-weight:800;font-size:14px;text-align:center}.mode label.on{border-color:#0F1E36;background:#F5F7FB}.mode input{display:none}' +
      '.run{display:flex;gap:10px;align-items:center;background:#FFF8EB;border:1px solid #F5D9A8;border-radius:12px;padding:10px 12px;margin-bottom:10px;font-weight:700}.spin{width:16px;height:16px;border:3px solid #F5D9A8;border-top-color:#9A5B00;border-radius:50%;animation:jbs 1s linear infinite}@keyframes jbs{to{transform:rotate(360deg)}}' +
      '@media(max-width:640px){.mode{grid-template-columns:1fr}.jbjob{grid-template-columns:48px 1fr}.sc{width:46px;height:46px;font-size:16px}}</style>';
  }
  function poll() {
    clearTimeout(POLL);
    var tw = D && D.tailoring && (D.tailoring.status === 'waiting' || D.tailoring.status === 'working');
    if (!D || (!D.running && !tw)) return;
    POLL = setTimeout(function () { if (!document.querySelector('.jbw')) return; X.api('jb-get', {}).then(function (d) {
      var tl = d.tailoring;
      if (tw && tl && (tl.status === 'done' || tl.status === 'error')) { D = d; X.api('jb-tl-seen', {}).catch(function () {}); if (tl.status === 'error') { X.toast('⚠️ ' + tl.error); draw(); } else { X.toast('✍️ Your tailored CV and cover letter are ready'); TAB = 'tailored'; draw(); editor(tl.jobId); } return; }
      var was = D.running; D = d; if (was && !d.running) { var r = (d.runs || [])[0]; X.toast(d.lastError ? '⚠️ ' + d.lastError : r ? '🎯 Search done — ' + r.added + ' new job' + (r.added === 1 ? '' : 's') + (r.good ? ', ' + r.good + ' good match' + (r.good === 1 ? '' : 'es') : '') : 'Search done'); TAB = 'match'; } draw(); }).catch(function () { poll(); }); }, 5000);
  }
  async function view() {
    $('#ttl').textContent = 'Job Hunter'; $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    try { D = await X.api('jb-get', {}); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    if (!D.cv) TAB = 'cv';
    draw();
  }
  function draw() {
    var c = D.info.counts, live = D.jobs.filter(function (j) { return j.state === 'new'; }).length;
    var h = '<div class="wrap jbw">' + css() +
      '<div class="jbh"><h2>🎯 Job Hunter</h2><p>' + (D.cv ? esc(D.cv.profile.headline) + ' · searching ' + esc(modeText()) + (D.lastRun ? ' · last search ' + esc(ago(D.lastRun)) : '') : 'Add your CV and HQ finds jobs that fit it — remote, near you, or both. Nothing is ever applied for without you.') + '</p></div>' +
      (D.running ? '<div class="run"><div class="spin"></div>Searching Reed and Adzuna and scoring each job against your CV — about a minute. You can leave this page.</div>' : '') +
      (D.lastError && !D.running ? '<div class="err" style="margin-bottom:10px">' + esc(D.lastError) + '</div>' : '') +
      (D.tailoring && (D.tailoring.status === 'waiting' || D.tailoring.status === 'working') ? '<div class="run"><div class="spin"></div>Writing your CV and cover letter for “' + esc((D.jobs.filter(function (j) { return j.id === D.tailoring.jobId; })[0] || {}).title || 'this job') + '” — about a minute.</div>' : '') +
      '<div class="jbtabs"><button data-jt="match" class="' + (TAB === 'match' ? 'on' : '') + '">🎯 Matches · ' + live + '</button><button data-jt="saved" class="' + (TAB === 'saved' ? 'on' : '') + '">⭐ Saved · ' + c.saved + '</button><button data-jt="tailored" class="' + (TAB === 'tailored' ? 'on' : '') + '">✍️ Tailored · ' + c.tailored + '</button><button data-jt="ideas" class="' + (TAB === 'ideas' ? 'on' : '') + '">💡 Job ideas</button><button data-jt="cv" class="' + (TAB === 'cv' ? 'on' : '') + '">📄 My CV & search</button>' + (c.dismissed ? '<button data-jt="hidden" class="' + (TAB === 'hidden' ? 'on' : '') + '">🙈 Not for me · ' + c.dismissed + '</button>' : '') + '</div>' +
      '<div id="jbBody">' + (TAB === 'cv' ? cvTab() : TAB === 'ideas' ? ideasTab() : jobsTab()) + '</div></div>';
    $('#view').innerHTML = h; bind(); poll();
  }
  function modeText() { var s = D.search; return s.mode === 'remote' || !s.where ? 'remote jobs' : s.mode === 'local' ? 'within ' + s.miles + ' miles of ' + s.where : 'remote + within ' + s.miles + ' miles of ' + s.where; }

  // 🎯 the jobs
  function jobsTab() {
    var st = { match: 'new', saved: 'saved', hidden: 'dismissed', tailored: 'tailored' }[TAB];
    var all = D.jobs.filter(function (j) { return j.state === st; });
    var l = all.filter(function (j) { return F === 'all' || (F === 'remote' ? j.remote === 'remote' : F === 'hybrid' ? j.remote === 'hybrid' : !j.remote); }).filter(function (j) { return !SF || (j.searches || []).indexOf(SF) >= 0; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
    var keys = D.info.keys, top = '';
    if (!D.cv) return '<div class="jbc"><h3>Start with your CV</h3><p class="sub">The search is built from it.</p><button class="btn primary" data-jt="cv">📄 Add my CV</button></div>';
    if (!keys.reed && !keys.adzuna) top += connectCard();
    top += '<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px"><div class="chips" style="margin:0">' + [['all', 'All'], ['remote', '🏠 Remote'], ['hybrid', '🔀 Hybrid'], ['onsite', '📍 On-site']].map(function (f) { return '<button class="chip ' + (F === f[0] ? 'on' : '') + '" data-jf="' + f[0] + '" style="border:0;cursor:pointer">' + f[1] + '</button>'; }).join('') + '</div>' +
      '</div>' + searchChips(all) + '<div class="row" style="justify-content:flex-end;margin-bottom:10px">' +
      (TAB === 'match' || TAB === 'hidden' ? '<button class="btn ghost" id="jbClear" style="margin-right:8px"' + (D.jobs.some(function (j) { return j.state === 'new' || j.state === 'dismissed'; }) ? '' : ' disabled') + '>🧹 Clear all except saved</button>' : '') +
      (TAB === 'match' ? '<button class="btn primary" id="jbRun"' + (D.running || (!keys.reed && !keys.adzuna) ? ' disabled' : '') + '>🔎 Search now</button>' : '') + '</div>';
    if (!l.length) return top + '<div class="jbc"><p class="sub" style="margin:0">' + (TAB === 'match' ? (D.lastRun ? 'No new matches right now. HQ searches again every morning, or press 🔎 Search now.' : 'No search yet — press 🔎 Search now.') : TAB === 'saved' ? 'Nothing saved yet — tap ⭐ Save on a match.' : TAB === 'tailored' ? 'Nothing tailored yet — tap ✍️ Tailor my CV on a match.' : 'Nothing here.') + '</p></div>';
    return top + l.map(job).join('') + (TAB === 'match' && D.runs && D.runs[0] ? '<p class="muted" style="font-size:12.5px">Last search ' + esc(when(D.runs[0].at)) + ': looked at ' + D.runs[0].searched + ' jobs, kept ' + D.runs[0].added + ' that fit.' + (D.runs[0].errors && D.runs[0].errors.length ? ' ⚠️ ' + esc(D.runs[0].errors.join(' · ')) : '') + '</p>' : '');
  }
  function searchChips(all) {
    var names = []; all.forEach(function (j) { (j.searches || []).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); }); });
    if (names.length < 2) return '';
    return '<div class="chips" style="margin:0 0 6px">' + ['', ].concat(names).map(function (n) { var c = n ? all.filter(function (j) { return (j.searches || []).indexOf(n) >= 0; }).length : all.length; return '<button class="chip ' + (SF === n ? 'on' : '') + '" data-sf="' + esc(n) + '" style="border:0;cursor:pointer">' + (n ? '🔎 ' + esc(n) : 'Every search') + ' · ' + c + '</button>'; }).join('') + '</div>';
  }
  function job(j) {
    var cls = j.score >= 70 ? 'hi' : j.score >= 50 ? 'mid' : 'lo';
    return '<div class="jbc"><div class="jbjob"><div class="sc ' + cls + '">' + j.score + '<small>' + (j.guess ? 'rough' : 'match') + '</small></div><div>' +
      '<h3>' + esc(j.title) + '</h3><div class="sub">' + esc(j.company || 'Company not named') + '</div>' +
      '<div class="jbmeta">' + (j.remote ? '<span class="rm">' + (j.remote === 'remote' ? '🏠 Remote' : '🔀 Hybrid') + '</span>' : '') + (j.location ? '<span>📍 ' + esc(j.location) + '</span>' : '') + (j.salary ? '<span>💷 ' + esc(j.salary) + '</span>' : '') + (j.posted ? '<span>🗓️ Posted ' + esc(/^\d{4}-\d{2}-\d{2}$/.test(j.posted) ? new Date(j.posted + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : j.posted) + '</span>' : '') + '<span>' + esc(j.src) + '</span></div>' +
      (j.searches && j.searches.length ? '<div class="sub" style="margin-top:2px">🔎 Found by: ' + esc(j.searches.join(', ')) + '</div>' : '') +
      (j.why ? '<p class="why">✅ ' + esc(j.why) + '</p>' : '') + (j.gaps && j.gaps.length ? '<p class="gaps">⚠️ Not on your CV: ' + esc(j.gaps.join(' · ')) + '</p>' : '') +
      '<div class="desc" id="jd' + esc(j.id) + '">' + esc(j.desc) + '</div>' +
      (j.tailored ? '<p class="why" style="color:#05603A">✍️ CV and cover letter tailored ' + esc(ago(j.tailored.edited || j.tailored.at)) + '</p>' : '') +
      '<div class="jbbtns"><a class="btn small ' + (j.tailored ? 'ghost' : 'primary') + '" href="' + esc(j.url) + '" target="_blank" rel="noopener">Open job ↗</a>' +
      (j.state !== 'dismissed' ? (j.tailored ? '<button class="btn small primary" data-jed="' + esc(j.id) + '">📄 My tailored CV</button>' : '<button class="btn small ghost" data-jtl="' + esc(j.id) + '">✍️ Tailor my CV</button>') : '') +
      (j.state !== 'saved' ? '<button class="btn small ghost" data-js="saved" data-jid="' + esc(j.id) + '">⭐ Save</button>' : '<button class="btn small ghost" data-js="new" data-jid="' + esc(j.id) + '">☆ Unsave</button>') +
      (j.state !== 'dismissed' ? '<button class="btn small ghost" data-js="dismissed" data-jid="' + esc(j.id) + '">🙈 Not for me</button>' : '<button class="btn small ghost" data-js="new" data-jid="' + esc(j.id) + '">↩︎ Bring back</button>') +
      '<button class="btn small ghost" data-jmore="' + esc(j.id) + '">📄 Description</button><button class="btn small ghost" data-jdel="' + esc(j.id) + '" style="color:#B42318">🗑 Delete</button></div></div></div></div>';
  }
  function connectCard() {
    return '<div class="jbc" style="border-color:#F5D9A8;background:#FFFCF5"><h3>🔌 Connect job boards (one time, free)</h3><p class="sub">HQ searches Reed and Adzuna — the two big UK job boards that let other sites search their jobs. Each gives a free key; it goes in Netlify, never in HQ or chat.</p>' +
      '<ol style="font-size:14px;margin:8px 0 0 18px;padding:0;line-height:1.6"><li><b>Reed:</b> sign up at <a href="https://www.reed.co.uk/developers/jobseeker" target="_blank" rel="noopener">reed.co.uk/developers</a> → you get an API key by email.</li>' +
      '<li><b>Adzuna:</b> sign up at <a href="https://developer.adzuna.com/signup" target="_blank" rel="noopener">developer.adzuna.com</a> → Dashboard → copy the <i>Application ID</i> and <i>Application Key</i>.</li>' +
      '<li>Netlify → your Auntie Tobi site → <b>Site configuration → Environment variables → Add a variable</b>: <code>REED_API_KEY</code>, <code>ADZUNA_APP_ID</code>, <code>ADZUNA_APP_KEY</code>.</li><li>Netlify → Deploys → <b>Trigger deploy</b>. Then come back here — one board is enough to start.</li></ol></div>';
  }

  function shortName(n) { return String(n || '').replace(/^\s*\d+[.)]\s*/, '').replace(/\s*\(.*\)\s*$/, '').trim().toLowerCase(); }
  function hasSearch(n) { return (D.searches || []).some(function (x) { return x.name.toLowerCase() === shortName(n); }); }
  function whereText(x) { return x.mode === 'remote' || !x.where ? '🏠 Remote' : (x.mode === 'both' ? '🏠 Remote + ' : '') + '📍 ' + x.miles + ' mi of ' + x.where; }
  // 🔎 all saved searches (main + one per idea group)
  function searchesCard() {
    var L = [{ id: 'main', name: 'My main search', keywords: D.search.keywords, mode: D.search.mode, where: D.search.where, miles: D.search.miles, minSalary: D.search.minSalary, on: true, main: true }].concat(D.searches || []);
    return '<div class="jbc"><h3>🔎 My searches · ' + L.filter(function (x) { return x.on !== false; }).length + ' on</h3><p class="sub">Every search that’s on runs together — on 🔎 Search now and every morning. Each job says which search found it.</p>' +
      L.map(function (x) { return '<div style="display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-top:1px solid #F3F1EC' + (x.on === false ? ';opacity:.55' : '') + '"><div style="flex:1"><b>' + esc(x.name) + '</b><div class="sub">' + esc(x.keywords.join(' · ') || '—') + '</div><div class="sub">' + esc(whereText(x)) + (x.minSalary ? ' · £' + Number(x.minSalary).toLocaleString('en-GB') + '+' : '') + '</div></div>' +
        (x.main ? '<span class="chip">always on</span>' : '<label class="chk" style="white-space:nowrap"><input type="checkbox" data-son="' + esc(x.id) + '"' + (x.on !== false ? ' checked' : '') + '> On</label><button class="btn small ghost" data-sdel="' + esc(x.id) + '" aria-label="Delete this search">🗑</button>') + '</div>'; }).join('') +
      '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn ghost small" data-jt="ideas">💡 Make searches from job ideas</button><button class="btn primary small" id="jbRun2"' + (D.running || (!D.info.keys.reed && !D.info.keys.adzuna) ? ' disabled' : '') + '>🔎 Search all now</button></div></div>';
  }
  // 💡 job ideas — tap a title to add it to the search, or use the suggested settings
  function ideasTab() {
    var I = D.ideas, kw = D.search.keywords.map(function (k) { return k.toLowerCase(); });
    if (!I) return '<div class="jbc"><h3>💡 Job ideas</h3><p class="sub">Ideas for which jobs to search for — including moving into a different field.</p><button class="btn primary" id="idFresh"' + (D.cv ? '' : ' disabled') + '>💡 New ideas from my CV</button>' + (D.cv ? '' : '<p class="sub">Add your CV first.</p>') + '</div>';
    var chip = function (t) { var on = kw.indexOf(t.toLowerCase()) >= 0; return '<button class="chip ' + (on ? 'on' : 'add') + '" data-ida="' + esc(t) + '"' + (on ? ' disabled' : '') + '>' + (on ? '✓ ' : '＋ ') + esc(t) + '</button>'; };
    var P = I.preset;
    return '<div class="jbc"><h3>' + esc(I.title || '💡 Job ideas') + '</h3><p style="margin:6px 0 0;font-size:14.5px">' + esc(I.intro) + '</p><p class="sub" style="margin-top:6px">Tap a title to add it to your main search, or make each group its own search below.</p><div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="idMk">🔎 Create a search for each group</button><button class="btn ghost" id="idMkRun"' + (D.running ? ' disabled' : '') + '>🔎 Create & search now</button></div></div>' +
      I.groups.map(function (g, gi) { var has = hasSearch(g.name); return '<div class="jbc"><div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start"><h3>' + esc(g.name) + '</h3><button class="btn small ' + (has ? 'ghost' : 'primary') + '" data-idmk="' + gi + '">' + (has ? '✓ Search saved · update' : '🔎 Make this a search') + '</button></div>' + (g.note ? '<div class="sub">' + esc(g.note) + '</div>' : '') + '<div class="chips">' + g.titles.map(chip).join('') + '</div>' + (g.tips && g.tips.length ? '<ul style="margin:8px 0 0 18px;padding:0;font-size:13.5px;color:#374151">' + g.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' : '') + '</div>'; }).join('') +
      (P ? '<div class="jbc" style="border-color:#CFE3D8;background:#F6FBF8"><h3>🔎 Suggested search settings</h3><ul style="margin:6px 0 0 18px;padding:0;font-size:14px;line-height:1.6"><li><b>Job titles:</b> ' + esc(P.keywords.join(', ')) + '</li><li><b>Where:</b> ' + esc(P.mode === 'remote' ? 'Remote only' : (P.mode === 'both' ? 'Remote + ' : '') + 'within ' + P.miles + ' miles of ' + (P.where || '—')) + '</li>' + (P.minSalary ? '<li><b>Minimum salary:</b> £' + Number(P.minSalary).toLocaleString('en-GB') + '</li>' : '') + (P.exclude && P.exclude.length ? '<li><b>Leave out:</b> ' + esc(P.exclude.join(', ')) + '</li>' : '') + '</ul>' + (P.note ? '<p class="sub" style="margin-top:6px">' + esc(P.note) + '</p>' : '') +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="idUse">✅ Use these settings</button><button class="btn ghost" id="idUseRun"' + (D.running ? ' disabled' : '') + '>✅ Use & 🔎 search now</button></div></div>' : '') +
      (I.advice && I.advice.length ? '<div class="jbc"><h3>📝 Before applying</h3><ul style="margin:6px 0 0 18px;padding:0;font-size:14px;line-height:1.55">' + I.advice.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn ghost small" id="idFresh"' + (D.cv ? '' : ' disabled title="Add your CV first"') + '>💡 New ideas from my CV</button><button class="btn ghost small" id="idClear">🗑 Remove these ideas</button></div>';
  }
  // 📄 CV, example jobs, search settings
  function cvTab() {
    var cv = D.cv, s = D.search, p = cv && cv.profile;
    var h = '<div class="jbc"><h3>📄 My master CV</h3>' + (cv ? '<div class="sub">' + esc(cv.fileName) + ' · updated ' + esc(ago(cv.at)) + '</div>' +
      '<p style="margin:8px 0 0"><b>' + esc(p.headline) + '</b>' + (p.years ? ' · ' + p.years + ' years' : '') + '</p><p class="sub" style="margin:4px 0 0">' + esc(p.summary) + '</p>' +
      '<div class="chips">' + p.skills.map(function (k) { return '<span class="chip">' + esc(k) + '</span>'; }).join('') + '</div>' : '<p class="sub">Upload your CV (PDF or Word) or paste it. It stays private in HQ and is the only source for matching — nothing is made up.</p>') +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><label class="btn ' + (cv ? 'ghost' : 'primary') + ' small" style="cursor:pointer">⬆️ ' + (cv ? 'Replace CV' : 'Upload CV') + '<input type="file" id="jbFile" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.txt" hidden></label><button class="btn ghost small" id="jbPaste">📋 Paste CV text</button></div><div id="jbCvMsg" class="muted" style="font-size:13px;margin-top:6px"></div></div>';
    h += '<div class="jbc"><h3>✍️ Jobs I’d love</h3><p class="sub">Paste a few job adverts that feel right — HQ uses them with your CV to choose what to search for and to score matches.</p>' +
      (D.examples.length ? D.examples.map(function (e) { return '<div class="row" style="justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #F3F1EC"><div><b>' + esc(e.title) + '</b><div class="sub">' + esc(e.text.slice(0, 120)) + '…</div></div><button class="btn small ghost" data-exdel="' + esc(e.id) + '" aria-label="Remove">✕</button></div>'; }).join('') : '') +
      '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn ghost small" id="jbEx">＋ Add a job advert</button>' + (cv ? '<button class="btn ghost small" id="jbProf">↻ Suggest search titles again</button>' : '') + '</div></div>';
    if (cv) {
      var sug = p.titles.filter(function (t) { return s.keywords.map(function (k) { return k.toLowerCase(); }).indexOf(t.toLowerCase()) < 0; });
      h += '<div class="jbc"><h3>🔎 My main search</h3>' +
        '<label>Job titles (up to 6)</label><div class="chips" id="jbKw">' + s.keywords.map(function (k, i) { return '<span class="chip x" data-kwx="' + i + '" title="Remove">' + esc(k) + ' ✕</span>'; }).join('') + '</div>' +
        (sug.length ? '<div class="sub" style="margin-top:8px">Suggested from your CV' + (D.examples.length ? ' and the jobs you love' : '') + ':</div><div class="chips">' + sug.map(function (t) { return '<button class="chip add" data-kwa="' + esc(t) + '">＋ ' + esc(t) + '</button>'; }).join('') + '</div>' : '') +
        '<div class="row" style="gap:6px;margin-top:8px"><input id="jbKwIn" placeholder="Add your own title, e.g. Programme Manager" style="flex:1"><button class="btn small ghost" id="jbKwAdd">Add</button></div>' +
        '<label style="margin-top:12px;display:block">Where</label><div class="mode">' + [['remote', '🏠 Remote only'], ['local', '📍 Near a town'], ['both', '🏠 + 📍 Both']].map(function (m) { return '<label class="' + (s.mode === m[0] ? 'on' : '') + '"><input type="radio" name="jbMode" value="' + m[0] + '"' + (s.mode === m[0] ? ' checked' : '') + '>' + m[1] + '</label>'; }).join('') + '</div>' +
        '<div class="f2" style="margin-top:8px' + (s.mode === 'remote' ? ';display:none' : '') + '" id="jbLoc"><div><label>Town or postcode</label><input id="jbWhere" value="' + esc(s.where) + '" placeholder="e.g. Birmingham or B15"></div><div><label>Within</label><select id="jbMiles">' + [5, 10, 15, 20, 30, 50].map(function (m) { return '<option value="' + m + '"' + (s.miles === m ? ' selected' : '') + '>' + m + ' miles</option>'; }).join('') + '</select></div></div>' +
        '<div class="f2" style="margin-top:8px"><div><label>Minimum salary (£ a year)</label><input id="jbSal" inputmode="numeric" value="' + (s.minSalary || '') + '" placeholder="e.g. 45000"></div><div><label>Leave out jobs with these words</label><input id="jbEx2" value="' + esc(s.exclude.join(', ')) + '" placeholder="e.g. trainee, sales"></div></div>' +
        '<label class="chk" style="margin-top:10px;display:block"><input type="checkbox" id="jbDaily"' + (s.daily ? ' checked' : '') + '> ☀️ Search again every morning and tell me about good new matches</label>' +
        '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn primary" id="jbSave">💾 Save</button><button class="btn ghost" id="jbSaveRun"' + (D.running ? ' disabled' : '') + '>💾 Save & 🔎 search now</button></div></div>';
      h += searchesCard();
      if (!D.info.keys.reed && !D.info.keys.adzuna) h += connectCard();
    }
    return h;
  }
  function readSearch() {
    var s = D.search, m = $('input[name="jbMode"]:checked');
    return { keywords: s.keywords, mode: m ? m.value : s.mode, where: ($('#jbWhere') || {}).value || '', miles: +(($('#jbMiles') || {}).value || 20), minSalary: (($('#jbSal') || {}).value || '').replace(/[^\d]/g, ''), exclude: (($('#jbEx2') || {}).value || ''), daily: !!($('#jbDaily') || {}).checked };
  }
  function busy(b, t) { if (b) { b.disabled = true; b.dataset.t = b.textContent; b.textContent = t; } }
  function unbusy(b) { if (b) { b.disabled = false; b.textContent = b.dataset.t || b.textContent; } }
  function bind() {
    $$('[data-jt]').forEach(function (b) { b.onclick = function () { TAB = b.dataset.jt; try { localStorage.setItem('hq-jobs-tab', TAB); } catch (e) {} draw(); }; });
    $$('[data-jf]').forEach(function (b) { b.onclick = function () { F = b.dataset.jf; draw(); }; });
    $$('[data-sf]').forEach(function (b) { b.onclick = function () { SF = b.dataset.sf; draw(); }; });
    var mk = function (what, b, thenRun) { busy(b, 'Saving…'); X.api('jb-ideas', { what: what }).then(function (d) { D = d; if (thenRun) return X.api('jb-run', {}).then(function (d2) { D = d2; TAB = 'match'; draw(); }); X.toast('🔎 Search' + (what === 'searches' ? 'es' : '') + ' saved — see 📄 My CV & search'); draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
    if ($('#idMk')) $('#idMk').onclick = function () { mk('searches', this); };
    if ($('#idMkRun')) $('#idMkRun').onclick = function () { mk('searches', this, true); };
    $$('[data-idmk]').forEach(function (b) { b.onclick = function () { mk('search:' + b.dataset.idmk, b); }; });
    var putS = function (L, msg) { X.api('jb-save', { searches: L }).then(function (d) { D = d; if (msg) X.toast(msg); draw(); }).catch(function (e) { X.toast(e.message); }); };
    $$('[data-son]').forEach(function (c) { c.onchange = function () { putS((D.searches || []).map(function (x) { return x.id === c.dataset.son ? Object.assign({}, x, { on: c.checked }) : x; }), c.checked ? 'On' : 'Off — it won’t run until you switch it on'); }; });
    $$('[data-sdel]').forEach(function (b) { b.onclick = function () { if (!confirm('Delete this search? Jobs it already found stay.')) return; putS((D.searches || []).filter(function (x) { return x.id !== b.dataset.sdel; }), '🗑 Deleted'); }; });
    if ($('#jbRun2')) $('#jbRun2').onclick = function () { var b = this; busy(b, 'Starting…'); X.api('jb-run', {}).then(function (d) { D = d; TAB = 'match'; draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
    $$('[data-ida]').forEach(function (b) { b.onclick = function () { if (D.search.keywords.length >= 6) return X.toast('Your search already has 6 titles — remove one in 📄 My CV & search'); var k = D.search.keywords.concat([b.dataset.ida]); X.api('jb-save', { search: Object.assign({}, D.search, { keywords: k }) }).then(function (d) { D = d; X.toast('＋ Added to your search'); draw(); }).catch(function (e) { X.toast(e.message); }); }; });
    var idq = function (what, b, then) { busy(b, what === 'fresh' ? 'Thinking… (about 20 s)' : '…'); return X.api('jb-ideas', { what: what }).then(function (d) { D = d; if (then) return then(); draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
    if ($('#idUse')) $('#idUse').onclick = function () { idq('use', this).then(function () { X.toast('✅ Search settings updated'); }); };
    if ($('#idUseRun')) $('#idUseRun').onclick = function () { var b = this; idq('use', b, function () { return X.api('jb-run', {}).then(function (d) { D = d; TAB = 'match'; draw(); }); }); };
    if ($('#idFresh')) $('#idFresh').onclick = function () { if (D.ideas && !confirm('Replace these ideas with fresh ones from the CV?')) return; idq('fresh', this); };
    if ($('#idClear')) $('#idClear').onclick = function () { if (confirm('Remove these ideas?')) idq('clear', this); };
    $$('[data-jtl]').forEach(function (b) { b.onclick = function () { askTailor(b.dataset.jtl); }; });
    $$('[data-jed]').forEach(function (b) { b.onclick = function () { editor(b.dataset.jed); }; });
    $$('[data-jmore]').forEach(function (b) { b.onclick = function () { var d = document.getElementById('jd' + b.dataset.jmore); if (d) d.classList.toggle('open'); }; });
    $$('[data-jdel]').forEach(function (b) { b.onclick = function () {
      var j = D.jobs.filter(function (x) { return x.id === b.dataset.jdel; })[0] || {};
      if (!confirm('Delete “' + (j.title || 'this job') + '”?' + (j.tailored ? ' Its tailored CV and cover letter go too.' : '') + ' It won’t come back in a search.')) return;
      busy(b, '…'); X.api('jb-del', { id: b.dataset.jdel }).then(function (d) { D = d; X.toast('🗑 Deleted'); draw(); }).catch(function (e) { X.toast(e.message); draw(); }); }; });
    if ($('#jbClear')) $('#jbClear').onclick = function () {
      var n = D.jobs.filter(function (j) { return j.state === 'new' || j.state === 'dismissed'; }).length, b = this;
      if (!confirm('Delete ' + n + ' job' + (n === 1 ? '' : 's') + ' (matches and “not for me”)? ⭐ Saved jobs, and any you’ve tailored or applied for, stay. Deleted jobs won’t come back in a search.')) return;
      busy(b, 'Clearing…'); X.api('jb-clear', {}).then(function (d) { D = d; X.toast('🧹 Cleared ' + (d.deleted || 0) + ' job' + (d.deleted === 1 ? '' : 's') + ' — saved ones kept'); draw(); }).catch(function (e) { X.toast(e.message); draw(); });
    };
    $$('[data-js]').forEach(function (b) { b.onclick = function () { busy(b, '…'); X.api('jb-job', { id: b.dataset.jid, state: b.dataset.js }).then(function (d) { D = d; X.toast({ saved: '⭐ Saved', dismissed: '🙈 Hidden — HQ won’t show it again', new: '↩︎ Back in matches' }[b.dataset.js]); draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); }; });
    var run = function (b) { busy(b, 'Starting…'); X.api('jb-run', {}).then(function (d) { D = d; TAB = 'match'; draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
    if ($('#jbRun')) $('#jbRun').onclick = function () { run(this); };
    var f = $('#jbFile'); if (f) f.onchange = function () {
      var file = this.files[0]; this.value = ''; if (!file) return; if (file.size > 6e6) return X.toast('That file is too big — under 6 MB please');
      var msg = $('#jbCvMsg'); msg.textContent = 'Reading your CV… (about 20 seconds)';
      var rd = new FileReader(); rd.onload = function () { X.api('jb-cv', { dataUrl: rd.result, name: file.name }).then(function (d) { D = d; X.toast('📄 CV read — check the search titles'); draw(); }).catch(function (e) { msg.textContent = ''; X.toast(e.message); }); }; rd.readAsDataURL(file);
    };
    if ($('#jbPaste')) $('#jbPaste').onclick = function () { textSheet('📋 Paste your CV', 'Paste the whole CV text', D.cv ? D.cv.text : '', false, function (t, b) { return X.api('jb-cv', { text: t, name: 'Pasted CV' }).then(function (d) { D = d; X.toast('📄 CV read'); draw(); }); }); };
    if ($('#jbEx')) $('#jbEx').onclick = function () { textSheet('✍️ A job I’d love', 'Paste the whole job advert', '', true, function (t, b, title) { var ex = D.examples.concat([{ id: '', title: title || 'Job I’d love', text: t }]); return X.api('jb-save', { examples: ex }).then(function (d) { D = d; draw(); X.toast(D.cv ? '✍️ Added — tap ↻ Suggest search titles again to use it' : '✍️ Added'); }); }); };
    $$('[data-exdel]').forEach(function (b) { b.onclick = function () { X.api('jb-save', { examples: D.examples.filter(function (e) { return e.id !== b.dataset.exdel; }) }).then(function (d) { D = d; draw(); }).catch(function (e) { X.toast(e.message); }); }; });
    if ($('#jbProf')) $('#jbProf').onclick = function () { var b = this; busy(b, 'Thinking…'); X.api('jb-profile', {}).then(function (d) { D = d; X.toast('↻ New suggestions below'); draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
    $$('[data-kwx]').forEach(function (b) { b.onclick = function () { D.search.keywords.splice(+b.dataset.kwx, 1); keepFields(); }; });
    $$('[data-kwa]').forEach(function (b) { b.onclick = function () { if (D.search.keywords.length >= 6) return X.toast('Up to 6 titles'); D.search.keywords.push(b.dataset.kwa); keepFields(); }; });
    if ($('#jbKwAdd')) $('#jbKwAdd').onclick = function () { var v = $('#jbKwIn').value.trim(); if (!v) return; if (D.search.keywords.length >= 6) return X.toast('Up to 6 titles'); D.search.keywords.push(v); keepFields(); };
    $$('input[name="jbMode"]').forEach(function (r) { r.onchange = function () { $$('.mode label').forEach(function (l) { l.classList.toggle('on', l.contains(r) ); }); $('#jbLoc').style.display = r.value === 'remote' ? 'none' : ''; }; });
    var save = function (b, thenRun) { var s = readSearch(); if (s.mode !== 'remote' && !s.where.trim()) return X.toast('Add a town or postcode — or choose 🏠 Remote only'); if (!s.keywords.length) return X.toast('Add at least one job title'); busy(b, 'Saving…');
      X.api('jb-save', { search: s }).then(function (d) { D = d; if (thenRun) return X.api('jb-run', {}).then(function (d2) { D = d2; TAB = 'match'; draw(); }); X.toast('💾 Saved'); draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
    if ($('#jbSave')) $('#jbSave').onclick = function () { save(this, false); };
    if ($('#jbSaveRun')) $('#jbSaveRun').onclick = function () { save(this, true); };
  }
  function keepFields() { var s = readSearch(); s.keywords = D.search.keywords; D.search = Object.assign(D.search, s, { minSalary: +s.minSalary || 0, exclude: String(s.exclude).split(',').map(function (x) { return x.trim(); }).filter(Boolean) }); draw(); }
  function textSheet(title, ph, val, withTitle, go) {
    var scrim = X.sheet('<h2 style="margin:0">' + title + '</h2>' + (withTitle ? '<label style="margin-top:10px;display:block">Job title</label><input id="tsT" placeholder="e.g. Senior Project Manager — NHS">' : '') + '<label style="margin-top:10px;display:block">' + ph + '</label><textarea id="tsX" rows="12" style="width:100%">' + esc(val) + '</textarea><div class="row" style="gap:8px;margin-top:10px"><button class="btn primary" id="tsGo">Save</button><button class="btn ghost" id="tsN">Cancel</button></div>'),
      s = scrim.querySelector('.sheet') || scrim;
    s.querySelector('#tsN').onclick = function () { scrim.remove(); };
    s.querySelector('#tsGo').onclick = function () { var b = this, t = s.querySelector('#tsX').value.trim(); if (t.length < 60) return X.toast('That looks too short'); busy(b, 'Working…'); go(t, b, withTitle ? s.querySelector('#tsT').value.trim() : '').then(function () { scrim.remove(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
  }
  // ✍️ Stage 2 — tailor one job
  function jobOf(id) { return D.jobs.filter(function (j) { return j.id === id; })[0]; }
  function askTailor(id, again) {
    var j = jobOf(id); if (!j) return;
    var scrim = X.sheet('<h2 style="margin:0">✍️ Tailor my CV</h2><p class="muted" style="margin:6px 0 10px">For <b>' + esc(j.title) + '</b>' + (j.company ? ' at ' + esc(j.company) : '') + '. HQ rewrites your CV and writes a cover letter for this job using <b>only what’s in your CV</b> — it reorders and rewords, and never adds jobs, dates, numbers or qualifications you don’t have.</p>' +
      '<label>Anything to stress? <span class="muted" style="font-weight:400">(optional)</span></label><textarea id="tlN" rows="3" style="width:100%" placeholder="e.g. I want to move out of care — lead with my supervising and rota planning">' + esc(j.tailored && j.tailored.note || '') + '</textarea>' +
      (again ? '<div class="err" style="margin-top:8px">Tailoring again replaces your edited version for this job.</div>' : '') +
      '<div class="row" style="gap:8px;margin-top:10px"><button class="btn primary" id="tlGo">✍️ ' + (again ? 'Tailor again' : 'Tailor my CV') + '</button><button class="btn ghost" id="tlX">Cancel</button></div>'), s = scrim.querySelector('.sheet') || scrim;
    s.querySelector('#tlX').onclick = function () { scrim.remove(); };
    s.querySelector('#tlGo').onclick = function () { var b = this; busy(b, 'Starting…'); X.api('jb-tailor', { id: id, note: s.querySelector('#tlN').value }).then(function (d) { D = d; scrim.remove(); draw(); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
  }
  function editor(id) {
    var j = jobOf(id); if (!j || !j.tailored) return;
    var T = JSON.parse(JSON.stringify(j.tailored)), cv = T.cv, tab = 'cv';
    var scrim = X.sheet('<p class="muted">Loading…</p>'), s = scrim.querySelector('.sheet') || scrim; s.style.maxWidth = '820px';
    function paint() {
      s.innerHTML = '<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><h2 style="margin:0">📄 ' + esc(j.title) + '</h2><button class="btn small ghost" id="edX">Close</button></div><p class="muted" style="margin:4px 0 10px">' + esc(j.company || '') + (j.location ? ' · ' + esc(j.location) : '') + ' · tailored ' + esc(ago(T.edited || T.at)) + '</p>' +
        (T.warnings && T.warnings.length ? '<div class="err" style="margin-bottom:8px"><b>🔍 Please check:</b><br>' + T.warnings.map(esc).join('<br>') + '</div>' : '') +
        '<div class="jbtabs">' + [['cv', '📄 CV'], ['letter', '✉️ Cover letter'], ['why', '🔍 What changed']].map(function (t) { return '<button data-et="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>' +
        '<div id="edBody">' + (tab === 'cv' ? cvForm() : tab === 'letter' ? '<textarea id="edL" rows="18" style="width:100%">' + esc(T.letter) + '</textarea>' : whyBox()) + '</div>' +
        '<div class="row" style="position:sticky;bottom:-18px;background:var(--cream,#FBF8F2);padding:12px 0 4px;gap:8px;flex-wrap:wrap"><button class="btn primary" id="edS">💾 Save</button><button class="btn ghost" id="edW">⬇️ Word CV</button><button class="btn ghost" id="edWL">⬇️ Word letter</button><button class="btn ghost" id="edP">🖨️ PDF</button><a class="btn ghost" href="' + esc(j.url) + '" target="_blank" rel="noopener">Open job ↗</a><button class="btn ghost" id="edA">↻ Tailor again</button></div>';
      bindEd();
    }
    function cvForm() {
      return '<div class="f2"><div><label>Name</label><input id="edNm" value="' + esc(cv.name) + '"></div><div><label>Headline</label><input id="edH" value="' + esc(cv.headline) + '"></div></div>' +
        '<div class="f2"><div><label>Email</label><input id="edE" value="' + esc(cv.email) + '"></div><div><label>Phone</label><input id="edPh" value="' + esc(cv.phone) + '"></div></div>' +
        '<label>Profile</label><textarea id="edSu" rows="4" style="width:100%">' + esc(cv.summary) + '</textarea>' +
        '<label>Key skills <span class="muted" style="font-weight:400">(comma between each)</span></label><textarea id="edSk" rows="2" style="width:100%">' + esc(cv.skills.join(', ')) + '</textarea>' +
        cv.experience.map(function (e, i) { return '<div class="jbc" style="margin-top:10px"><b>' + esc(e.title) + '</b> — ' + esc(e.org) + (e.place ? ', ' + esc(e.place) : '') + '<div class="sub">' + esc(e.dates) + ' · title, employer and dates stay exactly as on your CV</div><label style="margin-top:6px;display:block">Bullet points <span class="muted" style="font-weight:400">(one per line, most important first)</span></label><textarea data-eb="' + i + '" rows="' + Math.max(3, e.bullets.length + 1) + '" style="width:100%">' + esc(e.bullets.join('\n')) + '</textarea></div>'; }).join('') +
        '<p class="muted" style="font-size:13px">Training: ' + esc(cv.training.join(' · ') || '—') + '<br>Education: ' + esc(cv.education.join(' · ') || '—') + '</p>';
    }
    function whyBox() {
      return '<div class="jbc"><h3>What HQ changed for this job</h3>' + (T.changes.length ? '<ul style="margin:6px 0 0 18px;padding:0">' + T.changes.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '<p class="sub">—</p>') + '</div>' +
        '<div class="jbc"><h3>⚠️ The job asks for things your CV doesn’t show</h3>' + (T.gaps.length ? '<ul style="margin:6px 0 0 18px;padding:0">' + T.gaps.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul><p class="sub" style="margin-top:6px">These are NOT added to your CV. If you do have them, add them to your master CV first.</p>' : '<p class="sub">Nothing major.</p>') + '</div>';
    }
    function read() {
      if ($('#edNm', s)) { cv.name = $('#edNm', s).value; cv.headline = $('#edH', s).value; cv.email = $('#edE', s).value; cv.phone = $('#edPh', s).value; cv.summary = $('#edSu', s).value; cv.skills = $('#edSk', s).value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
        $$('[data-eb]', s).forEach(function (t) { cv.experience[+t.dataset.eb].bullets = t.value.split('\n').map(function (x) { return x.replace(/^[•\-\s]+/, '').trim(); }).filter(Boolean); }); }
      if ($('#edL', s)) T.letter = $('#edL', s).value;
    }
    function persist() { read(); return X.api('jb-tl-save', { id: id, cv: cv, letter: T.letter }).then(function (d) { D = d; j = jobOf(id); T.edited = j.tailored.edited; }); }
    function dl(which, b) { busy(b, 'Making…'); persist().then(function () { return X.api('jb-docx', { id: id, which: which }); }).then(function (r) { var a = document.createElement('a'); a.href = r.dataUrl; a.download = r.name; document.body.appendChild(a); a.click(); a.remove(); unbusy(b); X.toast('⬇️ ' + r.name); }).catch(function (e) { unbusy(b); X.toast(e.message); }); }
    function printView() {
      read(); var w = window.open('', '_blank'); if (!w) return X.toast('Allow pop-ups to make the PDF');
      var e = esc, li = function (a) { return '<ul>' + a.map(function (b) { return '<li>' + e(b) + '</li>'; }).join('') + '</ul>'; };
      var h = '<!doctype html><html><head><meta charset="utf-8"><title>' + e(cv.name + ' — CV') + '</title><style>@page{size:A4;margin:16mm}body{font-family:Calibri,Carlito,Arial,sans-serif;color:#111;font-size:10.5pt;line-height:1.35;max-width:780px;margin:24px auto;padding:0 16px}h1{color:#1F3A5F;font-size:20pt;margin:0}.hl{color:#444;font-size:12pt}.ct{color:#444;font-size:10pt;margin:2px 0 10px}h2{color:#1F3A5F;font-size:11pt;letter-spacing:.04em;border-bottom:1.5px solid #1F3A5F;padding-bottom:2px;margin:14px 0 6px}ul{margin:2px 0 6px 18px;padding:0}li{margin:1px 0}.dt{color:#666;font-style:italic;font-size:9.5pt}@media print{body{margin:0}}</style></head><body>' +
        '<h1>' + e(cv.name) + '</h1><div class="hl">' + e(cv.headline) + '</div><div class="ct">' + e([cv.email, cv.phone, cv.link].filter(Boolean).join('  |  ')) + '</div>' +
        (cv.summary ? '<h2>PROFILE</h2><div>' + e(cv.summary) + '</div>' : '') + (cv.skills.length ? '<h2>KEY SKILLS</h2><div>' + e(cv.skills.join('  •  ')) + '</div>' : '') +
        '<h2>EXPERIENCE</h2>' + cv.experience.map(function (x) { return '<div style="margin-top:6px"><b>' + e(x.title) + '</b> — ' + e(x.org) + (x.place ? ', ' + e(x.place) : '') + '<div class="dt">' + e(x.dates) + '</div>' + li(x.bullets) + '</div>'; }).join('') +
        (cv.training.length ? '<h2>TRAINING &amp; CERTIFICATES</h2>' + li(cv.training) : '') + (cv.education.length ? '<h2>EDUCATION</h2>' + li(cv.education) : '') + '<h2>REFERENCES</h2><div>Available on request.</div>' +
        '<div style="page-break-before:always"></div><p><b style="color:#1F3A5F;font-size:14pt">' + e(cv.name) + '</b><br><span class="ct">' + e([cv.email, cv.phone].filter(Boolean).join('  |  ')) + '</span></p><p>' + e(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })) + '</p><p><b>Re:</b> ' + e(j.title + (j.company ? ' — ' + j.company : '')) + '</p>' +
        String(T.letter || '').split(/\n+/).filter(function (x) { return x.trim(); }).map(function (p) { return '<p>' + e(p) + '</p>'; }).join('') + '</body></html>';
      w.document.open(); w.document.write(h); w.document.close(); setTimeout(function () { try { w.focus(); w.print(); } catch (x) {} }, 500);
    }
    function bindEd() {
      $('#edX', s).onclick = function () { scrim.remove(); draw(); };
      $$('[data-et]', s).forEach(function (b) { b.onclick = function () { read(); tab = b.dataset.et; paint(); }; });
      $('#edS', s).onclick = function () { var b = this; busy(b, 'Saving…'); persist().then(function () { unbusy(b); X.toast('💾 Saved'); }).catch(function (e) { unbusy(b); X.toast(e.message); }); };
      $('#edW', s).onclick = function () { dl('cv', this); };
      $('#edWL', s).onclick = function () { dl('letter', this); };
      $('#edP', s).onclick = printView;
      $('#edA', s).onclick = function () { scrim.remove(); askTailor(id, true); };
    }
    paint();
  }
  window.HQJobs = { init: function (x) { X = x; }, view: view };
})();
