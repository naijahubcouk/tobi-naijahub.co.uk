/*
 * Auntie Tobi HQ — 🙏🏾 My faith 2027 (private to Seun's own admin login).
 * Word for the year · a chapter a day (The Message) · prayer list + testimonies · monthly fasting · church ·
 * memory verse of the month · gratitude · faith books · monthly check-in · Today box · phone prayer reminder.
 *   HQFaith.init({ api, toast, esc })   HQFaith.view()   HQFaith.todayBox() → Promise<html>   HQFaith.bindToday(el, go)
 */
(function () {
  'use strict';
  var X = null, F = null, MR = null, TMR = null, SHIFT = { husband: 0, children: 0, family: 0 }, OPEN = { read: true, pray: true, fam: true };
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function bg(ref) { return 'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(ref) + '&version=MSG'; }
  function today() { return F.info.today; }
  function dayAdd(d, n) { var t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
  function monday(d) { var t = new Date(d + 'T12:00:00Z'), w = (t.getUTCDay() + 6) % 7; return dayAdd(d, -w); }
  function nice(d, o) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', o || { weekday: 'short', day: 'numeric', month: 'short' }); }
  function curM() { var t = today(); return +t.slice(0, 4) < 2027 ? 1 : +t.slice(0, 4) > 2027 ? 12 : +t.slice(5, 7); }
  function save() { clearTimeout(TMR); TMR = setTimeout(function () { X.api('fa-save', { doc: F }).then(function (d) { F = d; var s = $('#faSaved'); if (s) { s.textContent = '✓ Saved'; setTimeout(function () { if (s) s.textContent = ''; }, 1500); } }).catch(function (e) { X.toast(e.message); }); }, 700); }
  function css() {
    return '<style>.faw{max-width:880px}.fah{background:linear-gradient(135deg,#0F1E36,#2D2357);color:#fff;border-radius:18px;padding:18px 20px;margin-bottom:12px}.fah h2{margin:0;color:#FFB81C;font-size:23px}.fah input,.fah textarea{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:10px;padding:8px 10px;font:inherit;width:100%;box-sizing:border-box}.fah input::placeholder,.fah textarea::placeholder{color:rgba(255,255,255,.6)}.fah label{font-size:12.5px;opacity:.85;display:block;margin:10px 0 4px}' +
      '.fac{background:#fff;border:1px solid var(--line,#EEE9DD);border-radius:14px;margin-bottom:10px;overflow:hidden}.fac>.hd{display:flex;gap:10px;align-items:center;padding:13px 15px;cursor:pointer}.fac>.hd b{flex:1;font-size:16px}.fac>.hd small{color:#6B7280;font-weight:700}.fac>.bd{padding:0 15px 14px}' +
      '.fabig{display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:#F3FAF6;border:1px solid #CFE3D8;border-radius:12px;padding:12px 14px}.fabig .ref{font-size:22px;font-weight:900;color:#0F1E36;flex:1;min-width:160px}' +
      '.fast{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:10px 0}.fast div{background:#FAF8F3;border-radius:10px;padding:8px 10px;font-size:13px}.fast b{display:block;font-size:19px;color:#0F1E36}' +
      '.fari{display:flex;gap:8px;align-items:flex-start;padding:7px 0;border-top:1px solid #F3F1EC}.fari .tx{flex:1}.fari .tx small{display:block;color:#6B7280}.fari button{background:none;border:0;cursor:pointer;font-size:15px}.fagr{font-weight:900;font-size:13px;color:#7C3AED;margin:12px 0 2px;text-transform:uppercase;letter-spacing:.4px}' +
      '.farow{display:grid;grid-template-columns:110px 150px 1fr 70px;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #F3F1EC}.farow.now{background:#FFFBEB;border-radius:8px;padding:6px}.farow input[type=text],.farow input[type=date]{width:100%;box-sizing:border-box}' +
      '.fafam{border:1px solid #EEE9DD;border-radius:12px;padding:10px 12px;margin-bottom:8px}.fafam.on{background:#F3FAF6;border-color:#CFE3D8}.fafam p{margin:6px 0 4px;font-style:italic;line-height:1.55;font-size:15px}' +
      '.fawk{display:grid;grid-template-columns:150px repeat(3,auto) 1fr;gap:10px;align-items:center;padding:7px 0;border-top:1px solid #F3F1EC;font-size:14px}@media(max-width:640px){.farow{grid-template-columns:1fr 1fr}.fawk{grid-template-columns:1fr 1fr}}</style>';
  }
  function card(id, emoji, title, sub, body) {
    return '<div class="fac"><div class="hd" data-faopen="' + id + '"><span style="font-size:22px">' + emoji + '</span><b>' + title + '</b><small>' + (sub || '') + '</small><span>' + (OPEN[id] ? '▾' : '▸') + '</span></div>' + (OPEN[id] ? '<div class="bd">' + body + '</div>' : '') + '</div>';
  }

  // 📖 a chapter a day
  function readStats() {
    var log = F.read.log, y = log.filter(function (x) { return x.day.slice(0, 4) === '2027'; }), t = today(), days = {}; log.forEach(function (x) { days[x.day] = 1; });
    var streak = 0, d = days[t] ? t : dayAdd(t, -1); while (days[d]) { streak++; d = dayAdd(d, -1); }
    var elapsed = t < '2027-01-01' ? 0 : Math.min(365, Math.round((Date.parse(t) - Date.parse('2027-01-01')) / 864e5) + 1);
    return { year: y.length, streak: streak, elapsed: elapsed, behind: Math.max(0, elapsed - y.length), todayRead: log.filter(function (x) { return x.day === t; }) };
  }
  function readCard() {
    var s = readStats(), next = F.info.next;
    var b = '<div class="fabig"><div class="ref"><small style="display:block;font-size:12px;color:#057A44;font-weight:800">' + (s.todayRead.length ? 'NEXT CHAPTER' : 'TODAY’S CHAPTER') + '</small>' + esc(next) + '</div><a class="btn ghost" href="' + bg(next) + '" target="_blank" rel="noopener">📖 Read in The Message ↗</a><button class="btn primary" type="button" data-fa="read">✅ I’ve read it</button></div>' +
      (s.todayRead.length ? '<p style="margin:8px 0 0;font-weight:700;color:#057A44">✅ Read today: ' + s.todayRead.map(function (x) { return esc(x.ref); }).join(', ') + ' <button class="btn ghost sm" type="button" data-fa="unread">Undo</button></p>' : '') +
      '<div class="fast"><div><b>' + s.year + '</b>chapters in 2027</div><div><b>🔥 ' + s.streak + '</b>day streak</div><div><b>' + Math.round(s.year / 365 * 100) + '%</b>of a chapter a day</div><div><b>' + (s.elapsed ? (s.behind ? s.behind + ' behind' : '✓ On track') : 'Jan 1') + '</b>' + (s.elapsed ? (s.behind ? 'read 2 a day to catch up — no pressure' : 'well done') : 'counting starts — you can begin now') + '</div></div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><label style="margin:0">Start from <select data-faf="read.start">' + F.info.books.map(function (bk) { return '<option' + (bk === F.read.start ? ' selected' : '') + '>' + esc(bk) + '</option>'; }).join('') + '</select></label><span class="muted" style="font-size:12.5px">Going in order from there, one chapter at your own pace. Changing this starts from chapter 1 of that book.</span></div>';
    return card('read', '📖', 'A chapter a day', s.year + ' read in 2027 · 🔥 ' + s.streak, b);
  }
  // 👨‍👩‍👧‍👦 short daily prayers — my husband's tick is the "Pray for my husband" habit in 💞 My marriage 2027
  function famCard() {
    if (!window.HQPrayers) return '';
    var t = today(), fam = (F.fam && F.fam[t]) || {}, hus = !!(MR && MR.days && MR.days[t] && MR.days[t][0]);
    var rows = [['husband', '💑', 'My husband', hus, 'famh'], ['children', '🧒🏾', 'My children', !!fam.c, 'famc'], ['family', '🏡', 'My family', !!fam.f, 'famf']];
    var n = rows.filter(function (r) { return r[3]; }).length;
    var b = rows.map(function (r) {
      return '<div class="fafam' + (r[3] ? ' on' : '') + '"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>' + r[1] + ' ' + r[2] + '</b>' +
        '<span class="row" style="gap:6px"><button class="btn ghost sm" type="button" data-fa="famnext" data-k="' + r[0] + '" title="Show another prayer">↻ Another</button>' +
        '<button class="btn ' + (r[3] ? 'ghost' : 'primary') + ' sm" type="button" data-fa="' + r[4] + '">' + (r[3] ? '✅ Prayed' : '🙏🏾 I’ve prayed') + '</button></span></div>' +
        '<p>' + esc(window.HQPrayers.pick(r[0], t, SHIFT[r[0]])) + '</p>' +
        (r[0] === 'husband' ? '<div class="muted" style="font-size:12.5px">Also ticks “Pray for my husband” in <a href="#marriage" data-fa="gomarriage">💞 My marriage 2027</a>.</div>' : '') + '</div>';
    }).join('');
    return card('fam', '👨‍👩‍👧‍👦', 'Daily prayers for my family', n + ' of 3 today', b);
  }
  // 🙏🏾 prayer
  function prayCard() {
    var open = F.prayers.filter(function (p) { return !p.answered; }), ans = F.prayers.filter(function (p) { return p.answered; }), t = today(), prayed = F.days[t] && F.days[t].prayed;
    var groups = F.info.groups.slice(); open.forEach(function (p) { if (groups.indexOf(p.group) < 0) groups.push(p.group); });
    var b = '<div class="row" style="gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><button class="btn ' + (prayed ? 'ghost' : 'primary') + '" type="button" data-fa="prayed">' + (prayed ? '✅ Prayed today' : '🙏🏾 I’ve prayed today') + '</button>' +
      '<label style="margin:0">Prayer time <input type="time" data-faf="prayTime" value="' + esc(F.prayTime) + '"></label><label style="margin:0;display:flex;gap:6px;align-items:center;white-space:nowrap"><input type="checkbox" data-faf="remind"' + (F.remind ? ' checked' : '') + '> 🔔 Remind me on my phone</label></div>' +
      '<div class="muted" style="font-size:12px">Phone reminders use the 🔔 alerts you turn on in HQ → 💬 Comments on that phone.</div>' +
      groups.map(function (g) {
        var l = open.filter(function (p) { return p.group === g; });
        return '<div class="fagr">' + esc(g) + '</div>' + l.map(function (p) { return '<div class="fari"><span>🕯️</span><div class="tx">' + esc(p.text) + '<small>since ' + nice(p.at.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' }) + '</small></div><button type="button" data-fa="ans" data-id="' + p.id + '" title="Answered">🎉 Answered</button><button type="button" data-fa="pdel" data-id="' + p.id + '" title="Remove">✕</button></div>'; }).join('') +
          '<div class="row" style="gap:6px;margin-top:4px"><input type="text" data-padd="' + esc(g) + '" placeholder="Add a prayer for ' + esc(g.toLowerCase()) + '…" style="flex:1"><button class="btn ghost sm" type="button" data-fa="padd" data-g="' + esc(g) + '">＋ Add</button></div>';
      }).join('') +
      '<div class="fagr" style="color:#057A44;margin-top:16px">🎉 Testimonies 2027 — answered prayers (' + ans.length + ')</div>' +
      (ans.length ? ans.slice().sort(function (a, b) { return b.answeredAt.localeCompare(a.answeredAt); }).map(function (p) { return '<div class="fari"><span>🎉</span><div class="tx"><b>' + esc(p.text) + '</b><small>Answered ' + nice(p.answeredAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' }) + (p.note ? ' — ' + esc(p.note) : '') + '</small></div><button type="button" data-fa="unans" data-id="' + p.id + '" title="Move back to my prayer list">↩︎</button></div>'; }).join('') : '<p class="muted">When God answers, tap 🎉 on the prayer — it comes here with your note.</p>');
    return card('pray', '🙏🏾', 'Prayer', open.length + ' praying · ' + ans.length + ' answered', b);
  }
  // 🍽️ monthly fasting
  function fastCard() {
    var done = F.fasts.filter(function (f) { return f.done; }).length, m = curM();
    var b = '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><span class="muted">Same day every month:</span><select id="faPat"><option value="1:1">First Monday</option><option value="1:3">First Wednesday</option><option value="1:5">First Friday</option><option value="1:0">First Sunday</option><option value="d:1">1st of the month</option></select><button class="btn ghost sm" type="button" data-fa="fpat">📅 Fill in the dates</button></div>' +
      F.fasts.map(function (f, i) {
        return '<div class="farow' + (f.m === m ? ' now' : '') + '"><b>' + MON[i] + '</b><input type="date" data-faf="fasts.' + i + '.date" value="' + esc(f.date) + '" min="2027-01-01" max="2027-12-31"><input type="text" data-faf="fasts.' + i + '.focus" value="' + esc(f.focus) + '" placeholder="Focus of this fast, e.g. family, direction for Auntie Tobi" maxlength="200"><label style="margin:0;display:flex;gap:4px;align-items:center;justify-content:center;white-space:nowrap" title="Done"><input type="checkbox" data-faf="fasts.' + i + '.done"' + (f.done ? ' checked' : '') + '> Done</label></div>';
      }).join('');
    return card('fast', '🍽️', 'Monthly fasting', done + ' of 12 done', b);
  }
  // ⛪ church
  function churchCard() {
    var t = today(), w0 = t < '2027-01-04' ? monday(t) : monday(t), weeks = [0, 1, 2, 3].map(function (n) { return dayAdd(w0, -7 * n); });
    var all = Object.keys(F.church).filter(function (k) { return k >= '2026-12-28'; }), sun = all.filter(function (k) { return F.church[k].sun; }).length, srv = all.filter(function (k) { return F.church[k].serve; }).length;
    var b = weeks.map(function (k) {
      var c = F.church[k] || {};
      return '<div class="fawk"><b>' + (k === w0 ? 'This week' : 'w/c ' + nice(k, { day: 'numeric', month: 'short' })) + '</b>' +
        '<label style="margin:0;display:flex;gap:5px;align-items:center"><input type="checkbox" data-fawk="' + k + ':sun"' + (c.sun ? ' checked' : '') + '> Sunday service</label><label style="margin:0;display:flex;gap:5px;align-items:center"><input type="checkbox" data-fawk="' + k + ':mid"' + (c.mid ? ' checked' : '') + '> Midweek / house fellowship</label><label style="margin:0;display:flex;gap:5px;align-items:center"><input type="checkbox" data-fawk="' + k + ':serve"' + (c.serve ? ' checked' : '') + '> Served</label>' +
        '<input type="text" data-fawn="' + k + '" value="' + esc(c.note || '') + '" placeholder="What I learnt…" maxlength="600"></div>';
    }).join('');
    return card('church', '⛪', 'Church and serving', sun + ' Sundays · served ' + srv + ' times', b);
  }
  // 💡 memory verse of the month
  function verseCard() {
    var m = curM(), known = F.verses.filter(function (v) { return v.known; }).length;
    var b = F.verses.map(function (v, i) {
      return '<div class="farow' + (v.m === m ? ' now' : '') + '" style="grid-template-columns:110px 1fr auto 90px"><b>' + MON[i] + '</b><input type="text" data-faf="verses.' + i + '.ref" value="' + esc(v.ref) + '" maxlength="60"><a class="btn ghost sm" href="' + bg(v.ref) + '" target="_blank" rel="noopener">📖 Read ↗</a><label style="margin:0;display:flex;gap:4px;align-items:center;white-space:nowrap" title="I know it by heart"><input type="checkbox" data-faf="verses.' + i + '.known"' + (v.known ? ' checked' : '') + '> 🧠 Learnt</label></div>';
    }).join('') + '<p class="muted" style="font-size:12.5px;margin:8px 0 0">Change any verse to one you prefer. Tick 🧠 Learnt when you know it by heart.</p>';
    return card('verse', '💡', 'Memory verse of the month', '<span>' + esc(F.verses[m - 1].ref) + ' · ' + known + '/12 learnt</span>', b);
  }
  // 🙌🏾 gratitude
  function thanksCard() {
    var t = today(), l = F.thanks[t] || [], days = Object.keys(F.thanks).sort().reverse();
    var b = '<div style="display:grid;gap:6px">' + [0, 1, 2].map(function (i) { return '<input type="text" data-fath="' + i + '" value="' + esc(l[i] || '') + '" placeholder="' + ['Today I’m thankful for…', 'And for…', 'And for…'][i] + '" maxlength="200">'; }).join('') + '</div>' +
      (days.filter(function (d) { return d !== t; }).slice(0, 7).map(function (d) { return '<div class="fari"><span>🙌🏾</span><div class="tx"><b>' + nice(d) + '</b><small>' + F.thanks[d].map(esc).join(' · ') + '</small></div></div>'; }).join(''));
    return card('thanks', '🙌🏾', 'Gratitude journal', days.length + ' days written', b);
  }
  // 📚 books
  function booksCard() {
    var S = { todo: '⬜', doing: '🔄', done: '✅' };
    var b = F.books.map(function (x) { return '<div class="fari"><button type="button" data-fa="bst" data-id="' + x.id + '" title="Change status" style="font-size:19px">' + S[x.status] + '</button><div class="tx">' + esc(x.title) + '</div><button type="button" data-fa="bdel" data-id="' + x.id + '">✕</button></div>'; }).join('') +
      '<div class="row" style="gap:6px;margin-top:6px"><input type="text" id="faBook" placeholder="Add a book, devotional or Bible study…" style="flex:1" maxlength="160"><button class="btn ghost sm" type="button" data-fa="badd">＋ Add</button></div>';
    return card('books', '📚', 'Faith books and studies', F.books.filter(function (x) { return x.status === 'done'; }).length + ' finished', b);
  }
  // 🪞 monthly check-in
  function checkCard() {
    var m = curM(), k = '2027-' + String(m).padStart(2, '0'), c = F.checkins[k] || {}, n = Object.keys(F.checkins).length;
    var b = '<label>How was my walk with God in ' + MON[m - 1] + '?<textarea data-fack="' + k + ':walk" rows="3" maxlength="2000">' + esc(c.walk || '') + '</textarea></label><label>One thing to grow in next month<input type="text" data-fack="' + k + ':grow" value="' + esc(c.grow || '') + '" maxlength="600"></label>' +
      Object.keys(F.checkins).filter(function (x) { return x !== k; }).sort().reverse().map(function (x) { var v = F.checkins[x]; return '<div class="fari"><span>🪞</span><div class="tx"><b>' + MON[+x.slice(5) - 1] + '</b><small>' + esc(v.walk) + (v.grow ? ' — grow in: ' + esc(v.grow) : '') + '</small></div></div>'; }).join('');
    return card('check', '🪞', 'Monthly check-in', n + ' of 12 written', b);
  }
  function draw() {
    $('#view').innerHTML = '<div class="wrap faw">' + css() +
      '<div class="fah"><div class="row" style="justify-content:space-between;align-items:center"><h2>🙏🏾 My faith 2027</h2><span id="faSaved" style="font-size:12px;opacity:.8"></span></div><div style="font-size:13px;opacity:.85">Private to you. Bible links open in The Message.</div>' +
      '<label>My word for 2027</label><input type="text" data-faf="word" value="' + esc(F.word) + '" placeholder="e.g. Abide, Increase, Rest" maxlength="120"><label>My verse for the year</label><input type="text" data-faf="verse" value="' + esc(F.verse) + '" placeholder="e.g. Isaiah 43:19" maxlength="300">' +
      (F.verse ? '<a href="' + bg(F.verse.split(/[—–-]\s/)[0]) + '" target="_blank" rel="noopener" style="color:#FFB81C;font-weight:800;font-size:13px;display:inline-block;margin-top:6px">📖 Read it in The Message ↗</a>' : '') + '</div>' +
      readCard() + famCard() + prayCard() + fastCard() + churchCard() + verseCard() + thanksCard() + booksCard() + checkCard() + '</div>';
  }
  function setPath(path, val) { var p = path.split('.'), o = F; for (var i = 0; i < p.length - 1; i++) o = o[isNaN(p[i]) ? p[i] : +p[i]]; o[p[p.length - 1]] = val; }
  function firstWd(y, m, wd) { var d = new Date(Date.UTC(y, m - 1, 1)); while (d.getUTCDay() !== wd) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
  function act(a, el) {
    var t = today(), id = el.dataset.id;
    if (a === 'read') { F.read.log.push({ ref: F.info.next, day: t }); F.read.pos++; X.toast('✅ ' + F.info.next + ' — well done'); }
    else if (a === 'unread') { var i = -1; F.read.log.forEach(function (x, k) { if (x.day === t) i = k; }); if (i >= 0) { F.read.log.splice(i, 1); F.read.pos = Math.max(0, F.read.pos - 1); } }
    else if (a === 'famnext') { SHIFT[el.dataset.k] = (SHIFT[el.dataset.k] + 1) % 31; draw(); return; }
    else if (a === 'gomarriage') { var nv = document.querySelector('.side-nav [data-nav="marriage"]'); if (nv) nv.click(); else location.hash = '#marriage'; return; }
    else if (a === 'famh') {   // lives in My marriage 2027 → read it fresh, flip habit 1, save it there
      X.api('mr-get', {}).then(function (m) { var d = (m.days[t] || []).slice(); while (d.length < 4) d.push(false); d[0] = !d[0]; m.days[t] = d; return X.api('mr-save', { doc: m }); })
        .then(function (m) { MR = m; draw(); if (MR.days[t] && MR.days[t][0]) X.toast('🙏🏾 Prayed for my husband — ticked in My marriage 2027 too'); }).catch(function (e) { X.toast(e.message || 'Couldn’t save'); });
      return;
    }
    else if (a === 'famc' || a === 'famf') { F.fam = F.fam || {}; var fk = a === 'famc' ? 'c' : 'f', cur = F.fam[t] || {}; cur[fk] = !cur[fk]; F.fam[t] = cur; }
    else if (a === 'prayed') { if (F.days[t] && F.days[t].prayed) delete F.days[t]; else F.days[t] = { prayed: true }; }
    else if (a === 'padd') { var g = el.dataset.g, inp = $('[data-padd="' + g.replace(/"/g, '\\"') + '"]'), v = inp && inp.value.trim(); if (!v) return; F.prayers.push({ id: 'p' + Math.random().toString(16).slice(2, 10), group: g, text: v, at: new Date().toISOString(), answered: false, answeredAt: '', note: '' }); }
    else if (a === 'ans') { var p = F.prayers.find(function (x) { return x.id === id; }); var n = prompt('🎉 Praise God! How was this prayer answered? (optional)', ''); if (n === null) return; p.answered = true; p.answeredAt = new Date().toISOString(); p.note = n.trim(); X.toast('🎉 Added to your testimonies'); }
    else if (a === 'unans') { var q = F.prayers.find(function (x) { return x.id === id; }); q.answered = false; q.answeredAt = ''; }
    else if (a === 'pdel') { if (!confirm('Remove this prayer from your list?')) return; F.prayers = F.prayers.filter(function (x) { return x.id !== id; }); }
    else if (a === 'fpat') { var pv = $('#faPat').value.split(':'); F.fasts.forEach(function (f) { f.date = pv[0] === 'd' ? '2027-' + String(f.m).padStart(2, '0') + '-01' : firstWd(2027, f.m, +pv[1]); }); X.toast('📅 Fasting days filled in — change any of them'); }
    else if (a === 'badd') { var v2 = $('#faBook').value.trim(); if (!v2) return; F.books.push({ id: 'b' + Math.random().toString(16).slice(2, 10), title: v2, status: 'todo' }); }
    else if (a === 'bst') { var bk = F.books.find(function (x) { return x.id === id; }); bk.status = { todo: 'doing', doing: 'done', done: 'todo' }[bk.status]; }
    else if (a === 'bdel') { F.books = F.books.filter(function (x) { return x.id !== id; }); }
    // the next chapter must come from the server's list → save now and redraw with the answer
    clearTimeout(TMR); X.api('fa-save', { doc: F }).then(function (d) { F = d; draw(); }).catch(function (e) { X.toast(e.message); });
    draw();
  }
  function bind(root) {
    root.addEventListener('click', function (e) {
      var o = e.target.closest('[data-faopen]'); if (o) { OPEN[o.dataset.faopen] = !OPEN[o.dataset.faopen]; draw(); return; }
      var b = e.target.closest('[data-fa]'); if (b) { e.preventDefault(); act(b.dataset.fa, b); }
    });
    root.addEventListener('change', function (e) {
      var el = e.target;
      if (el.dataset.faf) { var v = el.type === 'checkbox' ? el.checked : el.value; if (el.dataset.faf === 'read.start') { F.read.start = v; F.read.pos = 0; } else setPath(el.dataset.faf, v); clearTimeout(TMR); X.api('fa-save', { doc: F }).then(function (d) { F = d; if (/^(read\.start|verse|fasts\.\d+\.done|verses\.\d+\.known|remind)$/.test(el.dataset.faf)) draw(); }).catch(function (x) { X.toast(x.message); }); return; }
      if (el.dataset.fawk) { var p = el.dataset.fawk.split(':'); F.church[p[0]] = F.church[p[0]] || {}; F.church[p[0]][p[1]] = el.checked; save(); return; }
    });
    root.addEventListener('input', function (e) {
      var el = e.target;
      if (el.dataset.fawn) { F.church[el.dataset.fawn] = F.church[el.dataset.fawn] || {}; F.church[el.dataset.fawn].note = el.value; save(); }
      else if (el.dataset.fath) { var t = today(), l = F.thanks[t] || []; l[+el.dataset.fath] = el.value; F.thanks[t] = l; save(); }
      else if (el.dataset.fack) { var p = el.dataset.fack.split(':'); F.checkins[p[0]] = F.checkins[p[0]] || {}; F.checkins[p[0]][p[1]] = el.value; save(); }
      else if (el.dataset.faf && el.type === 'text' || el.tagName === 'TEXTAREA' && el.dataset.faf) { setPath(el.dataset.faf, el.value); save(); }
    });
  }
  async function view() {
    $('#ttl').textContent = 'My faith 2027'; $('#topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    try { F = await X.api('fa-get', {}); F.fam = F.fam || {}; MR = await X.api('mr-get', {}).catch(function () { return null; }); } catch (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; return; }
    draw(); if (!$('#view').dataset.fab) { $('#view').dataset.fab = '1'; bind($('#view')); }
  }
  // 🏠 Today
  function todayBox() {
    return X.api('fa-today', {}).then(function (t) {
      return '<div class="card" style="border-left:4px solid #7C3AED"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><b>🙏🏾 My faith today' + (t.word ? ' · <span style="color:#7C3AED">' + esc(t.word) + '</span>' : '') + '</b><button class="btn ghost sm" type="button" data-fago="1">Open</button></div>' +
        '<div style="display:grid;gap:4px;margin-top:8px;font-size:14px">' +
        '<div>📖 ' + (t.readToday.length ? '✅ Read ' + t.readToday.map(esc).join(', ') : 'Today’s chapter: <a href="' + bg(t.next) + '" target="_blank" rel="noopener"><b>' + esc(t.next) + '</b></a>') + '</div>' +
        '<div>🙏🏾 ' + (t.prayed ? '✅ Prayed today' : 'Not ticked yet') + ' · 🙌🏾 ' + (t.thanks ? '✅ ' + t.thanks + ' thanks written' : 'Gratitude not written yet') + '</div>' +
        (t.verse ? '<div>💡 Verse of the month: <a href="' + bg(t.verse.ref) + '" target="_blank" rel="noopener">' + esc(t.verse.ref) + '</a></div>' : '') +
        (t.fast ? '<div>🍽️ <b>Fasting day today</b>' + (t.fast.focus ? ' — ' + esc(t.fast.focus) : '') + '</div>' : '') + '</div></div>';
    }).catch(function () { return ''; });
  }
  function bindToday(el, go) { var b = el.querySelector('[data-fago]'); if (b) b.onclick = function () { go('faith'); }; }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-fagoto]'); if (!b) return; e.stopPropagation(); var n = document.querySelector('.side-nav [data-nav="faith"]'); if (n) n.click(); }, true);
  window.HQFaith = { init: function (x) { X = x; }, view: view, todayBox: todayBox, bindToday: bindToday };
})();
