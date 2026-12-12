/*
 * Auntie Tobi HQ — 🏛️ the 5 content pillars (2027): 📰 Inform · 🛠️ Help · 🔎 Show · 😂 Entertain · 💬 Connect.
 * Shared by the Board, Weekly ideas and Stories: labels, colours, a best guess from the words (same rules as the
 * server's pillars.js), and the weekly mix bar.
 */
(function () {
  'use strict';
  var P = {
    inform: { e: '📰', n: 'Inform', c: '#1D4ED8', bg: '#E8EFFE', why: 'Keep me informed' },
    help: { e: '🛠️', n: 'Help', c: '#047857', bg: '#E3F5EC', why: 'Make UK life easier' },
    show: { e: '🔎', n: 'Show', c: '#B45309', bg: '#FDF1DE', why: 'Help me discover' },
    entertain: { e: '😂', n: 'Entertain', c: '#BE185D', bg: '#FCE7F1', why: 'Make me laugh and relate' },
    connect: { e: '💬', n: 'Connect', c: '#6D28D9', bg: '#EFE9FD', why: 'Make me feel part of it' },
  };
  var LIST = ['inform', 'help', 'show', 'entertain', 'connect'];
  function guess(x) {
    x = x || {};
    var s = [x.series, x.title, x.name, x.hook, x.text].filter(Boolean).join(' ').toLowerCase();
    if (/useful uk discover|things you should know|faq|how to|\btips?\b|guide|checklist|save money|money-saving|explained|driving|life in the uk|theory|parenting in|career|cv\b|job site|quiz|budget/.test(s)) return 'help';
    if (/news|update|breaking|immigration|\bilr\b|evisa|home office|headline|deadline|brief|missed|this week in|important date/.test(s)) return 'inform';
    if (/\bpov\b|expectation|reality|only nigerians|childhood|humou?r|funny|parents be like|nostalgia|british vs|relatable|😂|meme/.test(s)) return 'entertain';
    if (/business|spotlight|event|things to do|opportunit|recommend|restaurant|caterer|professional|marketplace|nollywood|discover|find|£20|food finds|shop/.test(s)) return 'show';
    if (/share|advise|family|from the comments|ask auntie|win|let.?s talk|introduc|pray|encourag|check-?in|poll|question|debate|discussion|teaser|tomorrow|good morning/.test(s)) return 'connect';
    return { discovery: 'show', 'uk-info': 'inform', community: 'connect', promo: 'help', event: 'show', motivation: 'connect' }[x.topic] || 'connect';
  }
  function of(x) { return x && P[x.pillar] ? x.pillar : guess(x); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function chip(k, small) {
    var p = P[k]; if (!p) return '';
    return '<span class="plchip" title="' + esc(p.why) + '" style="display:inline-flex;align-items:center;gap:3px;background:' + p.bg + ';color:' + p.c + ';border-radius:999px;padding:' + (small ? '1px 7px' : '2px 9px') + ';font-size:' + (small ? '11.5px' : '12px') + ';font-weight:700;white-space:nowrap">' + p.e + ' ' + p.n + '</span>';
  }
  function options(sel, withAuto) {
    return (withAuto ? '<option value=""' + (!sel ? ' selected' : '') + '>🤖 Guess from the words</option>' : '') +
      LIST.map(function (k) { return '<option value="' + k + '"' + (sel === k ? ' selected' : '') + '>' + P[k].e + ' ' + P[k].n + ' — ' + P[k].why + '</option>'; }).join('');
  }
  // the "This week's mix" bar: what's planned/posted vs her targets
  function mixBar(m) {
    if (!m) return '';
    var tot = m.total || 0, tgt = LIST.reduce(function (a, k) { return a + (m.mix[k] || 0); }, 0) || 100;
    var low = LIST.filter(function (k) { return tot >= 5 && (m.all[k] / tot * 100) < (m.mix[k] / tgt * 100) - 7; });
    return '<div class="card plmix" style="margin:0 0 12px;padding:12px 14px"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b style="font-size:14px">🏛️ This week’s mix <span class="muted" style="font-weight:500;font-size:12.5px">· ' + tot + ' planned or posted (feed + stories)</span></b><button class="btn ghost" data-plcfg style="padding:4px 10px;font-size:12.5px">🎯 Targets</button></div>' +
      '<div style="display:flex;height:12px;border-radius:999px;overflow:hidden;background:#F1EFEA;margin:8px 0 8px;gap:2px">' + (tot ? LIST.map(function (k) { return m.all[k] ? '<div title="' + P[k].n + ' ' + m.all[k] + '" style="flex:' + m.all[k] + ';background:' + P[k].c + '"></div>' : ''; }).join('') : '') + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12.5px">' + LIST.map(function (k) { var pct = tot ? Math.round(m.all[k] / tot * 100) : 0; return '<span>' + chip(k, true) + ' <b>' + pct + '%</b> <span class="muted">(aim ' + Math.round(m.mix[k] / tgt * 100) + '%)</span></span>'; }).join('') + '</div>' +
      (low.length ? '<div style="font-size:12.5px;margin-top:6px;color:#8A5A00">💡 Low this week: ' + low.map(function (k) { return P[k].e + ' ' + P[k].n; }).join(', ') + ' — add one or two.</div>' : '') + '</div>';
  }
  function targets(X, m, done) {
    var ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:flex-end;justify-content:center';
    ov.innerHTML = '<div style="background:#fff;width:100%;max-width:480px;border-radius:18px 18px 0 0;padding:16px 16px 26px"><b>🎯 Your pillar mix</b><div class="muted" style="font-size:12.5px;margin-bottom:8px">Roughly how much of your content each pillar should be (%). Change it as your Instagram Insights tell you.</div>' +
      LIST.map(function (k) { return '<div class="row" style="gap:8px;align-items:center;margin-top:6px"><span style="flex:1">' + chip(k) + ' <span class="muted" style="font-size:12px">' + esc(P[k].why) + '</span></span><input type="number" min="0" max="100" data-plk="' + k + '" value="' + (m.mix[k] || 0) + '" style="width:70px"> %</div>'; }).join('') +
      '<div class="muted" id="plSum" style="font-size:12.5px;margin-top:8px"></div><div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="plSave">💾 Save</button><button class="btn link" id="plDef">↺ 25 / 25 / 20 / 15 / 15</button><button class="btn ghost" id="plX">Cancel</button></div></div>';
    document.body.appendChild(ov);
    var sum = function () { var t = 0; ov.querySelectorAll('[data-plk]').forEach(function (i) { t += Number(i.value) || 0; }); ov.querySelector('#plSum').textContent = 'Total: ' + t + '%' + (t !== 100 ? ' — it doesn’t need to be exactly 100, the bar works it out.' : ' ✓'); };
    ov.querySelectorAll('[data-plk]').forEach(function (i) { i.oninput = sum; }); sum();
    ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
    ov.querySelector('#plX').onclick = function () { ov.remove(); };
    ov.querySelector('#plDef').onclick = function () { var d = { inform: 25, help: 25, show: 20, entertain: 15, connect: 15 }; ov.querySelectorAll('[data-plk]').forEach(function (i) { i.value = d[i.dataset.plk]; }); sum(); };
    ov.querySelector('#plSave').onclick = async function () {
      var mix = {}; ov.querySelectorAll('[data-plk]').forEach(function (i) { mix[i.dataset.plk] = Number(i.value) || 0; });
      this.disabled = true;
      try { var r = await X.api('pl-cfg', { mix: mix, week: m.monday }); ov.remove(); X.toast('🎯 Targets saved'); if (done) done(r); } catch (e) { this.disabled = false; X.toast(e.message); }
    };
  }
  window.HQPillars = { P: P, LIST: LIST, guess: guess, of: of, chip: chip, options: options, mixBar: mixBar, targets: targets };
})();
