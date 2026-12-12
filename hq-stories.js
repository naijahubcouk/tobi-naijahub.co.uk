/*
 * Auntie Tobi HQ — 📱 Story schedule (inside ✨ Weekly ideas → 📱 Stories).
 * Her 10 daily Story times (6am Good morning + poll … 9pm Tomorrow's teaser). ✨ Fill writes every story for a day from
 * that day's weekly theme and this week's real news, businesses, marketplace and events — what to put on it, the sticker
 * and where to send people. 📋 Copy · ✏️ Edit · 🔄 New idea · ✅ Posted. 📱 Story cards on the Board drop into their slot.
 * Nothing is posted for her.
 *
 *   HQStories.view(el, X)   → draws into el (X = { api, toast, esc, open? })
 *   HQStories.todayBox()    → Promise<html> for the HQ Today page ('' when nothing to show)
 */
(function () {
  'use strict';
  var X = null, EL = null, D = null, day = '', busy = false;
  var DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], DN = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
  var STK = { poll: '📊 Poll', quiz: '🧠 Quiz', question: '❓ Question box', slider: '😍 Emoji slider', link: '🔗 Link', none: '' };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function todayKey() { return DAYS[(new Date().getDay() + 6) % 7]; }
  function nowHM() { return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' }); }
  function ampm(t) { var h = +t.slice(0, 2), m = t.slice(3); return (h % 12 || 12) + ':' + m + (h < 12 ? ' am' : ' pm'); }
  function niceDate(d) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); }

  async function view(el, x) {
    X = x; EL = el; if (!day) day = todayKey();
    EL.innerHTML = '<p class="muted">Loading the stories…</p>';
    try { D = await X.api('st-get', { day: day }); draw(); } catch (e) { EL.innerHTML = '<div class="err">' + esc(e.message) + '</div>'; }
  }
  function linkOf(s) {
    if (!s.link || !s.link.url) return '';
    if (s.link.url === 'today') { var c = D.cards[0]; return c ? 'today’s ' + (c.type || 'post') + ': “' + c.title + '”' : 'today’s post'; }
    return s.link.url;
  }
  function copyText(slot, s) {
    var st = s.sticker || {}, l = [s.text];
    if (st.type && st.type !== 'none') l.push('', STK[st.type] + (st.q ? ': ' + st.q : '') + (st.opts && st.opts.length ? '\n' + st.opts.map(function (o, i) { return '  ' + (st.type === 'quiz' && i === st.answer ? '✅ ' : '• ') + o; }).join('\n') : ''));
    if (s.link && s.link.url) l.push('', '🔗 Link sticker' + (s.link.label ? ' “' + s.link.label + '”' : '') + ': ' + linkOf(s));
    if (s.tag) l.push('🏷️ Tag: ' + s.tag);
    return l.join('\n').trim();
  }
  // 💬 the same story as a WhatsApp message (first line bold, link written out)
  function waText(s) {
    var lines = String(s.text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (lines.length) lines[0] = '*' + lines[0].replace(/\*/g, '') + '*';
    var st = s.sticker || {}, out = lines.join('\n');
    if (st.type === 'poll' || st.type === 'quiz') out += '\n\n' + (st.q ? st.q + '\n' : '') + (st.opts || []).map(function (o) { return '• ' + o; }).join('\n') + '\n_Reply with your answer_ 👇🏾';
    else if (st.type === 'question' && st.q) out += '\n\n' + st.q + ' 👇🏾';
    var u = s.link && s.link.url && s.link.url !== 'today' ? s.link.url : (D.cards[0] && s.link && s.link.url === 'today' ? 'https://auntietobi.co.uk' : '');
    if (u) out += '\n\n🔗 ' + (s.link.label ? s.link.label + ': ' : '') + u;
    return out + '\n\n💚 Auntie Tobi — auntietobi.co.uk · @auntietobi_uk';
  }
  function draw() {
    var PL = window.HQPillars, chip = function (k) { return PL ? PL.chip(k, true) : ''; };
    var stSlots = D.slots.filter(function (s) { return s.kind !== 'feed'; }), now = nowHM(), isToday = D.day === todayKey();
    var filled = stSlots.filter(function (s) { return D.stories[s.t]; }).length, posted = stSlots.filter(function (s) { return D.stories[s.t] && D.stories[s.t].posted; }).length;
    var isDone = function (sl) { return sl.kind === 'feed' ? !!(D.feed[sl.t] && D.feed[sl.t].status === 'posted') : !!(D.stories[sl.t] && D.stories[sl.t].posted); };
    var tabs = '<div class="chipbar" style="margin:0 0 10px">' + DAYS.map(function (k) { return '<button class="chip" data-stday="' + k + '" aria-pressed="' + (k === day) + '">' + DN[k] + (k === todayKey() ? ' · today' : '') + '</button>'; }).join('') + '</div>';
    var nextT = isToday ? (D.slots.find(function (s) { return s.t >= now && !isDone(s); }) || {}).t : '';
    var ck = D.checks || [], ckN = ck.filter(function (c) { return c.done; }).length;
    var checks = '<div class="card" style="margin:0 0 12px;padding:10px 14px"><b style="font-size:14px">✅ Daily content checklist · ' + ckN + '/' + ck.length + '</b> <span class="muted" style="font-size:12px">ticks itself as you mark things posted</span>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' + ck.map(function (c) { return '<button class="chip" data-stck="' + c.k + '" data-on="' + (c.done ? 1 : '') + '"' + (c.auto ? ' disabled title="Done — you posted one"' : '') + ' aria-pressed="' + c.done + '">' + (c.done ? '✅ ' : '⬜ ') + esc(c.label) + '</button>'; }).join('') + '</div></div>';
    EL.innerHTML = '<style>.stl{border:1px solid var(--line,#EEE9DD);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:#fff;display:flex;gap:12px}.stl.now{border-color:#057A44;box-shadow:0 0 0 2px #E6F4EC}.stl.done{opacity:.62}' +
      '.stt{width:112px;flex:none;font-weight:800;font-size:14.5px;color:#0F1E36}.stt small{display:block;font-weight:600;color:#6B7280;font-size:11.5px;margin-top:2px;line-height:1.3}.stb{flex:1;min-width:0}.stx{white-space:pre-wrap;font-size:15px;font-weight:700;line-height:1.4;color:#0F1E36;margin:2px 0 6px}' +
      '.stk{font-size:13px;background:#FAF8F3;border-radius:8px;padding:6px 9px;margin-top:4px;white-space:pre-wrap}.stm{font-size:12.5px;color:#6B7280;margin-top:4px;word-break:break-word}.sta{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.sta .btn{padding:5px 10px;font-size:12.5px}' +
      '.stcard{font-size:12.5px;background:#EEF5FF;border-radius:8px;padding:5px 9px;margin-top:6px}.stl.feed{background:#FBFAF6}.stkind{display:inline-block;font-size:11px;font-weight:800;border-radius:6px;padding:1px 6px;margin-top:4px;background:#0F1E36;color:#FFB81C}.stl.feed .stkind{background:#E5E7EB;color:#374151}@media(max-width:560px){.stl{flex-direction:column;gap:4px}.stt{width:auto}.stt small{display:inline;margin-left:6px}}</style>' + tabs +
      '<div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><div><b style="font-size:15px">📅 Daily routine · ' + esc(niceDate(D.date)) + '</b><div class="muted" style="font-size:12.5px">Theme: ' + esc(D.theme) + ' · ' + filled + '/' + stSlots.length + ' stories written' + (posted ? ' · ✅ ' + posted + ' posted' : '') + '</div></div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn ghost" id="stBreak">🚨 Breaking news</button><button class="btn ghost" id="stTimes">⏰ Times</button><button class="btn ' + (filled ? 'ghost' : 'primary') + '" id="stFill">✨ ' + (filled ? 'Rewrite the rest' : 'Fill ' + (isToday ? 'today’s' : 'this day’s') + ' stories') + '</button></div></div>' +
      checks + (filled ? '' : '<p class="muted" style="margin:0 0 10px">Press ✨ to write all ' + stSlots.length + ' stories for this day — the words, the sticker and where each one sends people. Stories you’ve edited or posted are never rewritten.</p>') +
      D.slots.map(function (sl) {
        var head = '<div class="stt">' + ampm(sl.t) + '<small>' + esc(sl.name) + '</small><small>' + chip(sl.pillar) + ' <span class="stkind">' + (sl.kind === 'feed' ? '🖼️ FEED' : sl.extra ? '🚨 STORY' : sl.wa ? '📱 STORY + 💬 WHATSAPP' : '📱 STORY') + '</span></small>' + (sl.t === nextT ? '<small style="color:#057A44">⏭️ next up</small>' : '') + '</div>';
        if (sl.kind === 'feed') {   // a feed post: the one planned on the Board for about this time
          var c = D.feed[sl.t];
          return '<div class="stl feed' + (sl.t === nextT ? ' now' : '') + (c && c.status === 'posted' ? ' done' : '') + '">' + head + '<div class="stb">' +
            (c ? '<div class="stx">' + esc(c.title) + '</div><div class="stm">' + esc(c.type) + (c.time ? ' · planned ' + ampm(c.time) : '') + ' · ' + chip(c.pillar) + (c.status === 'posted' ? ' · ✅ posted' : '') + '</div>' + (c.hook ? '<div class="stm">' + esc(c.hook) + '</div>' : '') +
                '<div class="sta">' + (X.open ? '<button class="btn ghost" data-stopen="' + esc(c.id) + '">✏️ Open the post</button>' : '') + '</div>'
              : '<div class="muted" style="font-size:13px;margin-top:2px">No feed post planned for this time yet.</div><div class="sta"><button class="btn ghost" data-stboard>📋 Choose one from the Board</button></div>') + '</div></div>';
        }
        var s = D.stories[sl.t], sc = D.storyCards[sl.t], st = s && s.sticker || {};
        return '<div class="stl' + (sl.t === nextT ? ' now' : '') + (s && s.posted ? ' done' : '') + '">' + head + '<div class="stb">' +
          (s ? '<div class="stx">' + esc(s.text) + '</div>' +
            (st.type && st.type !== 'none' && st.type !== 'link' ? '<div class="stk"><b>' + STK[st.type] + '</b>' + (st.q ? ' — ' + esc(st.q) : '') + (st.opts && st.opts.length ? '<br>' + st.opts.map(function (o, i) { return (st.type === 'quiz' && i === st.answer ? '✅ ' : '• ') + esc(o); }).join('<br>') : '') + '</div>' : '') +
            (s.link && s.link.url ? '<div class="stm">🔗 Sends people to: ' + (s.link.url === 'today' ? esc(linkOf(s)) : '<a href="' + esc(s.link.url) + '" target="_blank" rel="noopener">' + esc(s.link.url.replace(/^https:\/\//, '')) + '</a>') + (s.link.label ? ' · sticker “' + esc(s.link.label) + '”' : '') + '</div>' : '') +
            (s.tag ? '<div class="stm">🏷️ Tag ' + esc(s.tag) + '</div>' : '') + (s.visual ? '<div class="stm">🎨 Behind it: ' + esc(s.visual) + '</div>' : '')
            : '<div class="muted" style="font-size:13px;margin-top:2px">Not written yet.</div>') +
          (sc ? '<div class="stcard">📌 On your Board for this slot: <b>' + esc(sc.title) + '</b>' + (sc.hook ? ' — ' + esc(sc.hook) : '') + (X.open ? ' <a href="#" data-stopen="' + esc(sc.id) + '">Open</a>' : '') + '</div>' : '') +
          '<div class="sta">' + (s ? '<button class="btn ghost" data-stcopy="' + sl.t + '">📋 Copy</button>' + (sl.wa ? '<button class="btn ghost" data-stwa="' + sl.t + '">💬 Copy for WhatsApp</button>' : '') + '<button class="btn ghost" data-stedit="' + sl.t + '">✏️ Edit</button>' : '') +
            (sl.extra ? '<button class="btn ghost" data-strm="' + sl.t + '">🗑️ Remove</button>' : '<button class="btn ghost" data-stnew="' + sl.t + '">' + (s ? '🔄 New idea' : '✨ Write this one') + '</button>') +
            (s ? '<button class="btn ' + (s.posted ? 'ghost' : 'primary') + '" data-stpost="' + sl.t + '">' + (s.posted ? '↩️ Not posted' : '✅ Posted') + '</button>' : '') + '</div></div></div>';
      }).join('') +
      '<p class="muted" style="font-size:12px;margin-top:6px">Nothing is posted for you. 🖼️ Feed times show the post planned on your Board that day (nearest time first). Board cards set as 📱 Story show in the slot they fit.</p>';
    bind();
  }
  function bind() {
    $$('[data-stday]', EL).forEach(function (b) { b.onclick = function () { day = b.dataset.stday; view(EL, X); }; });
    $('#stFill').onclick = function () { fill('', this); };
    $('#stTimes').onclick = times;
    $('#stBreak').onclick = breaking;
    $$('[data-stck]', EL).forEach(function (b) { b.onclick = async function () { b.disabled = true; try { D = await X.api('st-tick', { date: D.date, k: b.dataset.stck, on: !b.dataset.on }); draw(); } catch (e) { b.disabled = false; X.toast(e.message); } }; });
    $$('[data-strm]', EL).forEach(function (b) { b.onclick = async function () { b.disabled = true; try { D = await X.api('st-edit', { date: D.date, slot: b.dataset.strm, f: { remove: true } }); draw(); } catch (e) { b.disabled = false; X.toast(e.message); } }; });
    $$('[data-stboard]', EL).forEach(function (b) { b.onclick = function () { if (window.HQIdeas && window.HQIdeas.mode) { try { localStorage.setItem('hq-ideas-mode', 'board'); } catch (e) {} window.HQIdeas.mode('board'); window.HQIdeas.view(); } }; });
    $$('[data-stnew]', EL).forEach(function (b) { b.onclick = function () { fill(b.dataset.stnew, b); }; });
    $$('[data-stwa]', EL).forEach(function (b) { b.onclick = function () { var t = waText(D.stories[b.dataset.stwa]); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('💬 Copied for WhatsApp'); }, function () { window.prompt('Copy this:', t); }); }; });
    $$('[data-stcopy]', EL).forEach(function (b) { b.onclick = function () { var t = copyText(b.dataset.stcopy, D.stories[b.dataset.stcopy]); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('📋 Copied'); }, function () { window.prompt('Copy this:', t); }); }; });
    $$('[data-stpost]', EL).forEach(function (b) { b.onclick = async function () { var on = !D.stories[b.dataset.stpost].posted; b.disabled = true; try { D = await X.api('st-edit', { date: D.date, slot: b.dataset.stpost, f: { posted: on } }); draw(); X.toast(on ? '✅ Marked posted' : 'Marked not posted'); } catch (e) { b.disabled = false; X.toast(e.message); } }; });
    $$('[data-stedit]', EL).forEach(function (b) { b.onclick = function () { edit(b.dataset.stedit); }; });
    $$('[data-stopen]', EL).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); X.open(a.dataset.stopen); }; });
  }
  function breaking() {
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div style="background:#fff;width:100%;max-width:520px;border-radius:18px 18px 0 0;padding:16px 16px 26px"><b>🚨 Breaking news story</b><div class="muted" style="font-size:12.5px">Breaking news comes first. Tell me what happened — I’ll write a calm, clear story using only what you give me, and add it at ' + (D.day === todayKey() ? 'the current time' : 'midday') + '.</div>' +
      '<label style="display:block;margin-top:10px">What’s the news?</label><textarea id="bnT" rows="4" maxlength="1500" style="width:100%" placeholder="e.g. Home Office: eVisa website down this morning — wait before travelling"></textarea>' +
      '<label style="display:block;margin-top:8px">Link (optional)</label><input id="bnU" placeholder="https://…" style="width:100%" inputmode="url">' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="bnGo">🚨 Write it</button><button class="btn ghost" id="bnX">Cancel</button></div></div>';
    document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    $('#bnX', ov).onclick = function () { ov.remove(); };
    $('#bnGo', ov).onclick = async function () {
      var b = this; b.disabled = true; b.textContent = '🚨 Writing…';
      try { D = await X.api('st-break', { date: D.date, text: $('#bnT', ov).value, url: $('#bnU', ov).value.trim() }); ov.remove(); draw(); X.toast('🚨 Breaking news story added'); }
      catch (e) { b.disabled = false; b.textContent = '🚨 Write it'; X.toast(e.message); }
    };
  }
  async function fill(slot, b) {
    if (busy) return; busy = true; var t = b.textContent; b.disabled = true; b.textContent = '✨ Writing…';
    try { D = await X.api('st-fill', { date: D.date, slot: slot }); draw(); X.toast(slot ? '✨ New idea for ' + ampm(slot) : '✨ Stories written'); }
    catch (e) { b.disabled = false; b.textContent = t; X.toast(e.message); }
    busy = false;
  }
  function edit(slot) {
    var s = D.stories[slot], st = s.sticker || {}, name = (D.slots.find(function (x) { return x.t === slot; }) || {}).name || '';
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div style="background:#fff;width:100%;max-width:560px;max-height:90vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 16px 26px"><b>✏️ ' + ampm(slot) + ' · ' + esc(name) + '</b>' +
      '<label style="display:block;margin-top:10px">Words on the story</label><textarea id="seT" rows="4" maxlength="300" style="width:100%">' + esc(s.text) + '</textarea>' +
      '<label style="display:block;margin-top:8px">Sticker</label><select id="seK">' + Object.keys(STK).map(function (k) { return '<option value="' + k + '"' + ((st.type || 'none') === k ? ' selected' : '') + '>' + (STK[k] || 'No sticker') + '</option>'; }).join('') + '</select>' +
      '<label style="display:block;margin-top:8px">Sticker question</label><input id="seQ" maxlength="120" value="' + esc(st.q) + '" style="width:100%">' +
      '<label style="display:block;margin-top:8px">Options (poll / quiz — one per line; for a quiz put ✅ in front of the right one)</label><textarea id="seO" rows="4" style="width:100%">' + esc((st.opts || []).map(function (o, i) { return (st.type === 'quiz' && i === st.answer ? '✅ ' : '') + o; }).join('\n')) + '</textarea>' +
      '<div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:8px"><div><label>Link sticker text</label><input id="seLL" maxlength="30" value="' + esc(s.link && s.link.label) + '" style="width:100%"></div><div><label>Link (https://… or “today”)</label><input id="seLU" maxlength="300" value="' + esc(s.link && s.link.url) + '" style="width:100%"></div></div>' +
      '<label style="display:block;margin-top:8px">Tag</label><input id="seG" maxlength="60" value="' + esc(s.tag) + '" style="width:100%">' +
      '<label style="display:block;margin-top:8px">Behind the words</label><input id="seV" maxlength="200" value="' + esc(s.visual) + '" style="width:100%">' +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" id="seS">💾 Save</button><button class="btn ghost" id="seX">Cancel</button></div></div>';
    document.body.appendChild(ov);
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    $('#seX', ov).onclick = function () { ov.remove(); };
    $('#seS', ov).onclick = async function () {
      var lines = $('#seO', ov).value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean), ans = Math.max(0, lines.findIndex(function (l) { return /^✅/.test(l); }));
      var f = { text: $('#seT', ov).value, sticker: { type: $('#seK', ov).value, q: $('#seQ', ov).value, opts: lines.map(function (l) { return l.replace(/^✅\s*/, ''); }), answer: ans },
        link: { label: $('#seLL', ov).value, url: $('#seLU', ov).value.trim() }, tag: $('#seG', ov).value, visual: $('#seV', ov).value };
      this.disabled = true;
      try { D = await X.api('st-edit', { date: D.date, slot: slot, f: f }); ov.remove(); draw(); X.toast('💾 Saved'); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }
  async function times() {
    var r; try { r = await X.api('st-cfg', {}); } catch (e) { return X.toast(e.message); }
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    var PL = window.HQPillars;
    var row = function (s) { return '<div class="strow" style="display:grid;grid-template-columns:138px 1fr auto;gap:6px;margin-top:10px;padding-top:8px;border-top:1px solid #F0EDE6"><input type="time" value="' + esc(s.t) + '"><input value="' + esc(s.name) + '" maxlength="80" placeholder="What it’s for"><button class="btn ghost" data-strmrow title="Remove">✕</button>' +
      '<select data-k style="grid-column:1/2"><option value="story"' + (s.kind !== 'feed' ? ' selected' : '') + '>📱 Story</option><option value="feed"' + (s.kind === 'feed' ? ' selected' : '') + '>🖼️ Feed post</option></select>' +
      '<select data-p style="grid-column:2/4">' + (PL ? PL.options(s.pillar || '', true) : '<option value="">—</option>') + '</select>' +
      '<label style="grid-column:1/4;font-size:13px;display:flex;gap:6px;align-items:center"><input type="checkbox" data-w' + (s.wa ? ' checked' : '') + ' style="width:auto"> 💬 Also send on WhatsApp</label></div>'; };
    ov.innerHTML = '<div style="background:#fff;width:100%;max-width:560px;max-height:90vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 16px 26px"><b>⏰ Daily routine times</b><div class="muted" style="font-size:12.5px">The same every day. Change a time, what it’s for, whether it’s a Story or a feed post, and its pillar.</div><div id="stRows">' + r.slots.map(row).join('') + '</div>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn ghost" id="stAdd">＋ Add a time</button><button class="btn link" id="stDef">↺ Back to the 2027 plan routine</button></div>' +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" id="stSave">💾 Save</button><button class="btn ghost" id="stX">Cancel</button></div></div>';
    document.body.appendChild(ov);
    var wire = function () { $$('[data-strmrow]', ov).forEach(function (b) { b.onclick = function () { b.closest('.strow').remove(); }; }); };
    wire();
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    $('#stX', ov).onclick = function () { ov.remove(); };
    $('#stAdd', ov).onclick = function () { $('#stRows', ov).insertAdjacentHTML('beforeend', row({ t: '', name: '', kind: 'story' })); wire(); };
    $('#stDef', ov).onclick = function () { $('#stRows', ov).innerHTML = r.defaults.map(row).join(''); wire(); };
    $('#stSave', ov).onclick = async function () {
      var slots = $$('.strow', ov).map(function (rw) { var i = rw.querySelectorAll('input'); return { t: i[0].value, name: i[1].value.trim(), kind: rw.querySelector('[data-k]').value, pillar: rw.querySelector('[data-p]').value, wa: rw.querySelector('[data-w]').checked }; }).filter(function (s) { return s.t && s.name; });
      this.disabled = true;
      try { await X.api('st-cfg', { slots: slots }); ov.remove(); view(EL, X); X.toast('⏰ Story times saved'); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }
  // 📱 a small line for the HQ Today page
  async function todayBox(x) {
    X = X || x; var r; try { r = await X.api('st-next', {}); } catch (e) { return ''; }
    if (!r.next && !r.missed) return '';
    var n = r.next;
    return '<div class="card" style="margin:0 0 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div style="font-size:22px">📱</div><div style="flex:1;min-width:200px">' +
      (n ? '<b>Next ' + (n.kind === 'feed' ? 'feed post' : 'story') + ': ' + ampm(n.t) + ' — ' + esc(n.name) + '</b>' + (n.text ? '<div class="muted" style="font-size:13px;white-space:pre-wrap">' + esc(n.text.slice(0, 140)) + '</div>' : '<div class="muted" style="font-size:13px">Not written yet.</div>') : '<b>All of today’s story times have passed</b>') +
      '<div class="muted" style="font-size:12px">' + r.posted + '/' + r.total + ' done today' + (r.checks ? ' · ✅ checklist ' + r.checks.filter(function (c) { return c.done; }).length + '/' + r.checks.length : '') + (r.missed ? ' · ⚠️ ' + r.missed + ' earlier one' + (r.missed > 1 ? 's' : '') + ' not ticked' : '') + '</div></div><button class="btn ghost" data-nav-stories>Open the routine</button></div>';
  }

  window.HQStories = { view: view, todayBox: todayBox };
})();
