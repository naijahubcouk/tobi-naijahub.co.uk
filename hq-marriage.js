/*
 * Auntie Tobi HQ — 💞 My marriage 2027 (private to Seun's own admin login, in 🔒 Personal).
 * Today's habits checklist (fresh each day) · today's intentional action · this month's focus + reflection ·
 * 15 ways to be intentional · things to reduce · five questions to ask him (his + my answers) · declaration · prayer · motto.
 *   HQMarriage.init({ api, toast, esc })   HQMarriage.view()
 */
(function () {
  'use strict';
  var X = null, M = null, TMR = null, OPEN = { today: true, month: true };
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var HABITS = ['Pray for my husband.', 'Tell him I love him.', 'Give him a genuine compliment.', 'Initiate a hug or kiss.'];
  var WEEKLY = ['Appreciate something he has done.', 'Ask how he is doing and genuinely listen.', 'Be mindful of my tone when communicating.', 'Spend some quality time with him without distractions.'];
  var WAYS = [
    ['Appreciation', 'Thank him for the little things, not just the big things.'], ['Communication', 'Express my concerns calmly without attacking his character.'],
    ['Affection', 'Initiate hugs, kisses and physical affection.'], ['Respect', 'Respect his opinions even when I disagree.'],
    ['Friendship', 'Laugh, joke and have fun together.'], ['Attention', 'Put my phone away when he is talking to me.'],
    ['Encouragement', 'Speak positively about his abilities, dreams and efforts.'], ['Romance', 'Initiate dates and romantic moments. Don’t always wait for him.'],
    ['Prayer', 'Pray for him, his health, career, purpose and peace of mind.'], ['Forgiveness', 'Avoid repeatedly bringing up genuinely resolved disagreements.'],
    ['Intimacy', 'Prioritise emotional and physical intimacy that we both enjoy.'], ['Thoughtfulness', 'Occasionally surprise him with something he likes.'],
    ['Patience', 'Be mindful of my tone, especially when frustrated.'], ['Partnership', 'Ask how I can support him and say what support I need too.'],
    ['Reassurance', 'Tell him regularly that I love, appreciate and still choose him.']];
  var REDUCE = ['Repeating requests unnecessarily.', 'Speaking out of anger or frustration.', 'Assuming he knows how much I appreciate him.', 'Making every conversation about bills, children, work or responsibilities.', 'Trying to win every argument.', 'Comparing him to other men.', 'Allowing work, business and social media to consume all my available attention.', 'Expecting him to read my mind.', 'Taking his presence and efforts for granted.'];
  var FOCUS = ['Understanding how he feels loved', 'Romance and affection', 'Better communication', 'Appreciation and gratitude', 'Friendship and laughter', 'Emotional and physical intimacy', 'Supporting each other’s dreams', 'Patience and managing disagreements', 'Quality time', 'Thoughtfulness and kindness', 'Spiritual growth together', 'Reflection and celebrating our marriage'];
  var QS = ['What do I do that makes you feel most loved?', 'What would you like me to do more often?', 'Is there anything I do unintentionally that makes you feel unappreciated?', 'How can I make our marriage more enjoyable for you?', 'What would you like us to do differently together in 2027?'];
  var DECL = ['In 2027, I will be intentional about my marriage.', 'I will not allow familiarity to replace appreciation or responsibilities to replace romance.', 'I will remember that before we became parents and partners in managing a household, we were two people who fell in love.', 'I will speak with kindness, listen with patience, love with intention and appreciate my husband’s efforts.', 'I will make time for laughter, affection, meaningful conversations and beautiful memories.', 'I will not just assume my husband knows I love him. I will show him through my words, actions and choices.', 'I will seek God’s wisdom in building a peaceful, joyful and loving marriage.', 'I will pursue progress, not perfection.'];
  var PRAYER = ['Dear Lord, help me to become a more loving, patient, understanding and intentional wife.', 'Teach me to communicate with wisdom, respond with grace and appreciate the man You have blessed me with.', 'Help me to recognise his efforts, understand his needs and be a source of encouragement in his life.', 'May our marriage be filled with friendship, laughter, affection, mutual respect, understanding and genuine love.', 'Help us never to take each other for granted. May we continue to choose each other, grow together and draw closer to You.', 'May our home be a place where we both find peace, comfort, joy and love.', 'In Jesus’ name, Amen. 🙏🏾'];
  var MOTTO = 'I don’t just want my husband to know that I love him. I want him to experience my love in the way I speak to him, treat him, appreciate him and make time for him.';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function today() { return M.today; }
  function dayAdd(d, n) { var t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
  function curMonth() { var t = today(); return +t.slice(0, 4) < 2027 ? 1 : +t.slice(0, 4) > 2027 ? 12 : +t.slice(5, 7); }
  function dayOfYear(d) { return Math.floor((Date.parse(d + 'T12:00:00Z') - Date.parse(d.slice(0, 4) + '-01-01T12:00:00Z')) / 864e5); }
  function save() {
    clearTimeout(TMR);
    TMR = setTimeout(function () {
      X.api('mr-save', { doc: M }).then(function (d) { var keep = M.today; M = d; M.today = d.today || keep; var s = $('#mrSaved'); if (s) { s.textContent = '✓ Saved'; setTimeout(function () { if (s) s.textContent = ''; }, 1500); } })
        .catch(function (e) { X.toast(e.message || 'Couldn’t save'); });
    }, 600);
  }
  function css() {
    return '<style>.mrw{max-width:860px}.mrh{background:linear-gradient(135deg,#4A1530,#7A2E4F);color:#fff;border-radius:18px;padding:18px 20px;margin-bottom:12px}.mrh h2{margin:0 0 6px;color:#FFD3E2;font-size:23px}.mrh p{margin:0;font-size:15px;line-height:1.55;opacity:.95}' +
      '.mrc{background:#fff;border:1px solid var(--line,#EEE9DD);border-radius:14px;margin-bottom:10px;overflow:hidden}.mrc>.hd{display:flex;gap:10px;align-items:center;padding:13px 15px;cursor:pointer;width:100%;background:none;border:0;text-align:left;font:inherit;color:inherit}.mrc>.hd b{flex:1;font-size:16px}.mrc>.hd small{color:#6B7280;font-size:13px}.mrc .bd{padding:0 15px 15px}' +
      '.mrchk{display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:10px;cursor:pointer;font-size:15px}.mrchk:hover{background:#FBF4F7}.mrchk input{width:20px;height:20px;accent-color:#7A2E4F;flex:none}.mrchk.done span{color:#6B7280;text-decoration:line-through}' +
      '.mrbar{height:10px;border-radius:6px;background:#F3E6EC;overflow:hidden;margin:6px 0 4px}.mrbar i{display:block;height:100%;background:#7A2E4F;border-radius:6px}' +
      '.mrweek{display:flex;gap:6px;margin:8px 0 2px}.mrweek div{flex:1;text-align:center;font-size:11.5px;color:#6B7280}.mrweek span{display:block;height:28px;border-radius:8px;background:#F3E6EC;margin-bottom:3px}.mrweek span.p{background:#D9A5BC}.mrweek span.f{background:#7A2E4F}.mrweek div.mrnow{font-weight:800;color:#4A1530}' +
      '.mract{background:#FBF4F7;border:1px solid #EBCFDC;border-radius:12px;padding:12px 14px;margin-top:12px}.mract small{display:block;font-weight:800;color:#7A2E4F;font-size:12px;letter-spacing:.3px}' +
      '.mrtab{width:100%;border-collapse:collapse;font-size:14.5px}.mrtab td{padding:8px 6px;border-top:1px solid #F3F1EC;vertical-align:top}.mrtab td:first-child{font-weight:800;white-space:nowrap;color:#4A1530;width:1%}.mrtab tr.now td{background:#FBF4F7}' +
      '.mrq{padding:10px 0;border-top:1px solid #F3F1EC}.mrq b{display:block;margin-bottom:6px}.mrq textarea,.mrc textarea{width:100%;box-sizing:border-box;border:1px solid #E5E7EB;border-radius:10px;padding:8px 10px;font:inherit;font-size:14px;min-height:60px}.mrq .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.mrq label{font-size:12.5px;color:#6B7280;font-weight:700}' +
      '.mrpray{margin:-2px 0 6px 40px;font-size:14px;color:#4A1530;line-height:1.5}.mrlink{display:block;background:none;border:0;padding:4px 0 0;color:#7A2E4F;font-weight:700;font-size:13.5px;font-family:inherit;cursor:pointer;text-align:left}.mrlink:hover{text-decoration:underline}' +
      '.mrdecl p{margin:0 0 6px;font-style:italic;font-size:15.5px;line-height:1.55}.mrnote{font-size:13px;color:#6B7280;margin:8px 0 0}@media(max-width:640px){.mrq .two{grid-template-columns:1fr}}</style>';
  }
  function card(id, emoji, title, sub, body) {
    return '<div class="mrc"><button type="button" class="hd" data-mropen="' + id + '" aria-expanded="' + !!OPEN[id] + '"><span style="font-size:22px">' + emoji + '</span><b>' + title + '</b><small>' + (sub || '') + '</small><span aria-hidden="true">' + (OPEN[id] ? '▾' : '▸') + '</span></button>' + (OPEN[id] ? '<div class="bd">' + body + '</div>' : '') + '</div>';
  }
  function ticks(d) { return (M.days[d] || []).slice(0, HABITS.length).filter(Boolean).length; }
  function monday(d) { var t = new Date(d + 'T12:00:00Z'), w = (t.getUTCDay() + 6) % 7; return dayAdd(d, -w); }

  function todayCard() {
    var t = today(), done = M.days[t] || [], n = ticks(t), way = WAYS[dayOfYear(t) % WAYS.length];
    var week = '', streak = 0, d = n ? t : dayAdd(t, -1);
    while (ticks(d)) { streak++; d = dayAdd(d, -1); }
    for (var i = 6; i >= 0; i--) { var day = dayAdd(t, -i), k = ticks(day); week += '<div class="' + (i === 0 ? 'mrnow' : '') + '"><span class="' + (k >= HABITS.length ? 'f' : k ? 'p' : '') + '" title="' + k + ' of ' + HABITS.length + '"></span>' + new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short' }) + '</div>'; }
    var b = '<div style="font-size:14px;color:#4A1530;font-weight:700">' + n + ' of ' + HABITS.length + ' today' + (streak > 1 ? ' · 🔥 ' + streak + ' days in a row' : '') + '</div>' +
      '<div class="mrbar"><i style="width:' + Math.round(n / HABITS.length * 100) + '%"></i></div>' +
      HABITS.map(function (h, i) {
        var row = '<label class="mrchk' + (done[i] ? ' done' : '') + '"><input type="checkbox" data-mrh="' + i + '"' + (done[i] ? ' checked' : '') + '><span>' + esc(h) + '</span></label>';
        if (i === 0 && window.HQPrayers) row += '<div class="mrpray"><i>“' + esc(window.HQPrayers.pick('husband', t, 0)) + '”</i><button type="button" class="mrlink" data-mrfaith>🙏🏾 Today’s prayers for my husband, children and family →</button></div>';   // same list as 🙏🏾 My faith 2027
        return row;
      }).join('') +
      '<div class="mrweek" aria-label="The last 7 days">' + week + '</div>' +
      weekHtml() +
      '<p class="mrnote">These are opportunities to connect, not obligations to complete perfectly. Daily habits start fresh each morning, weekly ones each Monday.</p>' +
      '<div class="mract"><small>✨ TODAY’S INTENTIONAL ACTION · ' + esc(way[0].toUpperCase()) + '</small>' + esc(way[1]) + '</div>';
    return card('today', '💗', 'Today & this week', n + ' of ' + HABITS.length + ' today · ' + wk().filter(Boolean).length + ' of ' + WEEKLY.length + ' this week', b);
  }
  function wk() { return (M.weeks && M.weeks[monday(today())]) || []; }
  function weekHtml() {
    var w = wk(), n = w.filter(Boolean).length, sun = dayAdd(monday(today()), 6);
    return '<div style="margin-top:14px;font-size:14px;color:#4A1530;font-weight:700">This week · ' + n + ' of ' + WEEKLY.length + ' <span style="font-weight:400;color:#6B7280">(until ' + new Date(sun + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) + ')</span></div>' +
      '<div class="mrbar"><i style="width:' + Math.round(n / WEEKLY.length * 100) + '%"></i></div>' +
      WEEKLY.map(function (h, i) { return '<label class="mrchk' + (w[i] ? ' done' : '') + '"><input type="checkbox" data-mrw="' + i + '"' + (w[i] ? ' checked' : '') + '><span>' + esc(h) + '</span></label>'; }).join('');
  }
  function monthCard() {
    var m = curMonth(), key = '2027-' + String(m).padStart(2, '0');
    var b = '<table class="mrtab">' + FOCUS.map(function (f, i) { return '<tr class="' + (i + 1 === m ? 'now' : '') + '"><td>' + MON[i] + '</td><td>' + esc(f) + (i + 1 === m ? ' <b style="color:#7A2E4F">← this month</b>' : '') + '</td></tr>'; }).join('') + '</table>' +
      '<label style="display:block;font-weight:700;margin:12px 0 4px">My reflection for ' + MON[m - 1] + ' — ' + esc(FOCUS[m - 1].toLowerCase()) + '</label>' +
      '<textarea data-mrmonth="' + key + '" placeholder="What I tried, what he enjoyed, what I want to keep doing…">' + esc(M.months[key] || '') + '</textarea>';
    return card('month', '🗓️', 'My 12-month marriage growth plan', MON[m - 1] + ': ' + FOCUS[m - 1], b);
  }
  function waysCard() {
    return card('ways', '🌹', '15 ways to be a more intentional wife', 'one a day in Today', '<table class="mrtab">' + WAYS.map(function (w) { return '<tr><td>' + esc(w[0]) + '</td><td>' + esc(w[1]) + '</td></tr>'; }).join('') + '</table>');
  }
  function reduceCard() {
    return card('reduce', '🍃', 'Things to intentionally reduce in 2027', '', '<ul style="margin:0;padding-left:20px;line-height:1.7">' + REDUCE.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
      '<p class="mrnote">Being intentional does not mean suppressing my feelings or tolerating disrespect. I can be loving and still communicate my needs firmly.</p>');
  }
  function questionsCard() {
    var filled = QS.filter(function (q, i) { var a = M.answers['q' + (i + 1)]; return a && (a.his || a.mine); }).length;
    return card('qs', '💬', 'Five questions to ask my husband', filled ? filled + ' of 5 talked about' : 'a relaxed conversation', '<p class="mrnote" style="margin:0 0 4px">Rather than assuming what makes him feel loved, ask him — and share my own answers too.</p>' +
      QS.map(function (q, i) { var a = M.answers['q' + (i + 1)] || {}; return '<div class="mrq"><b>' + (i + 1) + '. ' + esc(q) + '</b><div class="two"><div><label>His answer</label><textarea data-mra="q' + (i + 1) + '.his">' + esc(a.his) + '</textarea></div><div><label>My answer</label><textarea data-mra="q' + (i + 1) + '.mine">' + esc(a.mine) + '</textarea></div></div></div>'; }).join(''));
  }
  function wordsCard() {
    return card('words', '📜', 'My declaration, prayer and motto', '', '<div class="mrdecl">' + DECL.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div>' +
      '<div class="mract"><small>🙏🏾 MY PRAYER FOR 2027</small>' + PRAYER.map(function (l) { return '<p style="margin:6px 0 0">' + esc(l) + '</p>'; }).join('') + '</div>' +
      '<div class="mract" style="background:#FFF8E6;border-color:#F1DDA4"><small style="color:#7A5A00">MY MOTTO FOR 2027</small><i>' + esc(MOTTO) + '</i></div>');
  }
  function notesCard() {
    return card('notes', '📝', 'My notes', '', '<textarea data-mrnotes style="min-height:110px" placeholder="Anything I want to remember — what he loved, date ideas, things to try…">' + esc(M.notes) + '</textarea>');
  }

  function paint() {
    var v = $('#view');
    v.innerHTML = css() + '<div class="wrap mrw"><div class="mrh"><h2>💞 My marriage 2027</h2><p>To love my husband in a way he can consistently see, feel and understand. Not to become a perfect wife — a more intentional, affectionate, appreciative and emotionally present one, while also feeling loved and supported myself.</p></div>' +
      '<div class="muted" style="font-size:12.5px;margin:-4px 0 10px">🔒 Only you can see this page. <span id="mrSaved" style="color:#057A44;font-weight:700"></span></div>' +
      todayCard() + monthCard() + waysCard() + reduceCard() + questionsCard() + wordsCard() + notesCard() + '</div>';
    $$('[data-mropen]', v).forEach(function (b) { b.onclick = function () { OPEN[b.dataset.mropen] = !OPEN[b.dataset.mropen]; paint(); }; });
    $$('[data-mrh]', v).forEach(function (c) {
      c.onchange = function () {
        var t = today(), a = (M.days[t] || []).slice(0, HABITS.length); while (a.length < HABITS.length) a.push(false);
        a[+c.dataset.mrh] = c.checked; M.days[t] = a;
        if (a.every(Boolean)) X.toast('💗 All ' + HABITS.length + ' today — beautiful.');
        save(); paint();
      };
    });
    $$('[data-mrw]', v).forEach(function (c) {
      c.onchange = function () {
        var k = monday(today()); M.weeks = M.weeks || {}; var a = (M.weeks[k] || []).slice(); while (a.length < WEEKLY.length) a.push(false);
        a[+c.dataset.mrw] = c.checked; M.weeks[k] = a;
        if (a.every(Boolean)) X.toast('💗 All ' + WEEKLY.length + ' this week — lovely.');
        save(); paint();
      };
    });
    $$('[data-mrmonth]', v).forEach(function (t) { t.oninput = function () { M.months[t.dataset.mrmonth] = t.value; save(); }; });
    $$('[data-mra]', v).forEach(function (t) { t.oninput = function () { var p = t.dataset.mra.split('.'); M.answers[p[0]] = M.answers[p[0]] || { his: '', mine: '' }; M.answers[p[0]][p[1]] = t.value; save(); }; });
    var n = $('[data-mrnotes]', v); if (n) n.oninput = function () { M.notes = n.value; save(); };
    var fl = $('[data-mrfaith]', v); if (fl) fl.onclick = function () { var nv = document.querySelector('.side-nav [data-nav="faith"]'); if (nv) nv.click(); else location.hash = '#faith'; };
  }

  function view() {
    document.getElementById('ttl').textContent = '💞 My marriage 2027';
    document.getElementById('topRight').innerHTML = '';
    $('#view').innerHTML = '<div class="wrap"><div class="card"><p class="muted">Loading…</p></div></div>';
    X.api('mr-get', {}).then(function (d) { M = d; paint(); }).catch(function (e) { $('#view').innerHTML = '<div class="wrap"><div class="card err">' + esc(e.message) + '</div></div>'; });
  }
  window.HQMarriage = { init: function (x) { X = x; }, view: view };
})();
