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
  function draw() {
    var now = nowHM(), isToday = D.day === todayKey(), filled = D.slots.filter(function (s) { return D.stories[s.t]; }).length, posted = D.slots.filter(function (s) { return D.stories[s.t] && D.stories[s.t].posted; }).length;
    var tabs = '<div class="chipbar" style="margin:0 0 10px">' + DAYS.map(function (k) { return '<button class="chip" data-stday="' + k + '" aria-pressed="' + (k === day) + '">' + DN[k] + (k === todayKey() ? ' · today' : '') + '</button>'; }).join('') + '</div>';
    var nextT = isToday ? (D.slots.find(function (s) { return s.t >= now && !(D.stories[s.t] && D.stories[s.t].posted); }) || {}).t : '';
    EL.innerHTML = '<style>.stl{border:1px solid var(--line,#EEE9DD);border-radius:14px;padding:12px 14px;margin-bottom:10px;background:#fff;display:flex;gap:12px}.stl.now{border-color:#057A44;box-shadow:0 0 0 2px #E6F4EC}.stl.done{opacity:.62}' +
      '.stt{width:112px;flex:none;font-weight:800;font-size:14.5px;color:#0F1E36}.stt small{display:block;font-weight:600;color:#6B7280;font-size:11.5px;margin-top:2px;line-height:1.3}.stb{flex:1;min-width:0}.stx{white-space:pre-wrap;font-size:15px;font-weight:700;line-height:1.4;color:#0F1E36;margin:2px 0 6px}' +
      '.stk{font-size:13px;background:#FAF8F3;border-radius:8px;padding:6px 9px;margin-top:4px;white-space:pre-wrap}.stm{font-size:12.5px;color:#6B7280;margin-top:4px;word-break:break-word}.sta{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.sta .btn{padding:5px 10px;font-size:12.5px}' +
      '.stcard{font-size:12.5px;background:#EEF5FF;border-radius:8px;padding:5px 9px;margin-top:6px}@media(max-width:560px){.stl{flex-direction:column;gap:4px}.stt{width:auto}.stt small{display:inline;margin-left:6px}}</style>' + tabs +
      '<div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px"><div><b style="font-size:15px">📱 Stories for ' + esc(niceDate(D.date)) + '</b><div class="muted" style="font-size:12.5px">Theme: ' + esc(D.theme) + ' · ' + filled + '/' + D.slots.length + ' written' + (posted ? ' · ✅ ' + posted + ' posted' : '') + '</div></div>' +
        '<div class="row" style="gap:6px"><button class="btn ghost" id="stTimes">⏰ Story times</button><button class="btn ' + (filled ? 'ghost' : 'primary') + '" id="stFill">✨ ' + (filled ? 'Rewrite the rest' : 'Fill ' + (isToday ? 'today’s' : 'this day’s') + ' stories') + '</button></div></div>' +
      (filled ? '' : '<p class="muted" style="margin:0 0 10px">Press ✨ to write all ' + D.slots.length + ' stories for this day — the words, the sticker and where each one sends people. Stories you’ve edited or posted are never rewritten.</p>') +
      D.slots.map(function (sl) {
        var s = D.stories[sl.t], sc = D.storyCards[sl.t], st = s && s.sticker || {};
        return '<div class="stl' + (sl.t === nextT ? ' now' : '') + (s && s.posted ? ' done' : '') + '"><div class="stt">' + ampm(sl.t) + '<small>' + esc(sl.name) + '</small>' + (sl.t === nextT ? '<small style="color:#057A44">⏭️ next up</small>' : '') + '</div><div class="stb">' +
          (s ? '<div class="stx">' + esc(s.text) + '</div>' +
            (st.type && st.type !== 'none' && st.type !== 'link' ? '<div class="stk"><b>' + STK[st.type] + '</b>' + (st.q ? ' — ' + esc(st.q) : '') + (st.opts && st.opts.length ? '<br>' + st.opts.map(function (o, i) { return (st.type === 'quiz' && i === st.answer ? '✅ ' : '• ') + esc(o); }).join('<br>') : '') + '</div>' : '') +
            (s.link && s.link.url ? '<div class="stm">🔗 Sends people to: ' + (s.link.url === 'today' ? esc(linkOf(s)) : '<a href="' + esc(s.link.url) + '" target="_blank" rel="noopener">' + esc(s.link.url.replace(/^https:\/\//, '')) + '</a>') + (s.link.label ? ' · sticker “' + esc(s.link.label) + '”' : '') + '</div>' : '') +
            (s.tag ? '<div class="stm">🏷️ Tag ' + esc(s.tag) + '</div>' : '') + (s.visual ? '<div class="stm">🎨 Behind it: ' + esc(s.visual) + '</div>' : '')
            : '<div class="muted" style="font-size:13px;margin-top:2px">Not written yet.</div>') +
          (sc ? '<div class="stcard">📌 On your Board for this slot: <b>' + esc(sc.title) + '</b>' + (sc.hook ? ' — ' + esc(sc.hook) : '') + (X.open ? ' <a href="#" data-stopen="' + esc(sc.id) + '">Open</a>' : '') + '</div>' : '') +
          '<div class="sta">' + (s ? '<button class="btn ghost" data-stcopy="' + sl.t + '">📋 Copy</button><button class="btn ghost" data-stedit="' + sl.t + '">✏️ Edit</button>' : '') +
            '<button class="btn ghost" data-stnew="' + sl.t + '">' + (s ? '🔄 New idea' : '✨ Write this one') + '</button>' +
            (s ? '<button class="btn ' + (s.posted ? 'ghost' : 'primary') + '" data-stpost="' + sl.t + '">' + (s.posted ? '↩️ Not posted' : '✅ Posted') + '</button>' : '') + '</div></div></div>';
      }).join('') +
      '<p class="muted" style="font-size:12px;margin-top:6px">Nothing is posted for you. Board cards set as 📱 Story for this day show in the slot they fit.</p>';
    bind();
  }
  function bind() {
    $$('[data-stday]', EL).forEach(function (b) { b.onclick = function () { day = b.dataset.stday; view(EL, X); }; });
    $('#stFill').onclick = function () { fill('', this); };
    $('#stTimes').onclick = times;
    $$('[data-stnew]', EL).forEach(function (b) { b.onclick = function () { fill(b.dataset.stnew, b); }; });
    $$('[data-stcopy]', EL).forEach(function (b) { b.onclick = function () { var t = copyText(b.dataset.stcopy, D.stories[b.dataset.stcopy]); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { X.toast('📋 Copied'); }, function () { window.prompt('Copy this:', t); }); }; });
    $$('[data-stpost]', EL).forEach(function (b) { b.onclick = async function () { var on = !D.stories[b.dataset.stpost].posted; b.disabled = true; try { D = await X.api('st-edit', { date: D.date, slot: b.dataset.stpost, f: { posted: on } }); draw(); X.toast(on ? '✅ Marked posted' : 'Marked not posted'); } catch (e) { b.disabled = false; X.toast(e.message); } }; });
    $$('[data-stedit]', EL).forEach(function (b) { b.onclick = function () { edit(b.dataset.stedit); }; });
    $$('[data-stopen]', EL).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); X.open(a.dataset.stopen); }; });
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
    var row = function (s) { return '<div class="row strow" style="gap:6px;margin-top:6px"><input type="time" value="' + esc(s.t) + '" style="width:120px"><input value="' + esc(s.name) + '" maxlength="80" style="flex:1"><button class="btn ghost" data-strm title="Remove">✕</button></div>'; };
    ov.innerHTML = '<div style="background:#fff;width:100%;max-width:560px;max-height:90vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 16px 26px"><b>⏰ Story times</b><div class="muted" style="font-size:12.5px">The same every day. Change a time or what it’s for, add or remove one.</div><div id="stRows">' + r.slots.map(row).join('') + '</div>' +
      '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn ghost" id="stAdd">＋ Add a time</button><button class="btn link" id="stDef">↺ Back to the original 10</button></div>' +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" id="stSave">💾 Save</button><button class="btn ghost" id="stX">Cancel</button></div></div>';
    document.body.appendChild(ov);
    var wire = function () { $$('[data-strm]', ov).forEach(function (b) { b.onclick = function () { b.closest('.strow').remove(); }; }); };
    wire();
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    $('#stX', ov).onclick = function () { ov.remove(); };
    $('#stAdd', ov).onclick = function () { $('#stRows', ov).insertAdjacentHTML('beforeend', row({ t: '', name: '' })); wire(); };
    $('#stDef', ov).onclick = function () { $('#stRows', ov).innerHTML = r.defaults.map(row).join(''); wire(); };
    $('#stSave', ov).onclick = async function () {
      var slots = $$('.strow', ov).map(function (rw) { var i = rw.querySelectorAll('input'); return { t: i[0].value, name: i[1].value.trim() }; }).filter(function (s) { return s.t && s.name; });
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
      (n ? '<b>Next story: ' + ampm(n.t) + ' — ' + esc(n.name) + '</b>' + (n.text ? '<div class="muted" style="font-size:13px;white-space:pre-wrap">' + esc(n.text.slice(0, 140)) + '</div>' : '<div class="muted" style="font-size:13px">Not written yet.</div>') : '<b>All of today’s story times have passed</b>') +
      '<div class="muted" style="font-size:12px">' + r.posted + '/' + r.total + ' posted today' + (r.missed ? ' · ⚠️ ' + r.missed + ' earlier one' + (r.missed > 1 ? 's' : '') + ' not ticked' : '') + '</div></div><button class="btn ghost" data-nav-stories>Open Stories</button></div>';
  }

  window.HQStories = { view: view, todayBox: todayBox };
})();
