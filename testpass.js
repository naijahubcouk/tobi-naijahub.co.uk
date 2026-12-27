/*
 * ⭐ Pass Pack — free limits and paid extras for the Life in the UK and Driving Theory practice
 * (test sites and the Auntie Tobi app). Stage 2, Dec 2026.
 *
 *   Free: 20 practice questions a day (UK day, counted on this device) and 1 mock test.
 *   Pass Pack (£4.99 a test, 6 months): unlimited practice and mocks, retake all wrong answers,
 *   practice on your weakest chapters/topics, and a Pass check (3 passed mocks in a row).
 *
 * The limits only apply when they're switched on in HQ (Quiz question review → ⭐ Pass Pack),
 * read from /.netlify/functions/app-content?pass=1. Off (the default) = everything free, as before.
 * Add ?passpreview=1 to a test page to see the limits before they're switched on (this tab only).
 * Ownership: localStorage "tobi_pass" ({ lifeuk: { until: 'YYYY-MM-DD' } }). Stage 3: filled after paying (the payment is checked
 * with Stripe on the server) and from the server whenever the learner is signed in with their email (test sites: Save my progress;
 * the app: My Plan) — so a Pass Pack follows them to any device.
 *
 * Used by lifeuk.js and drive.js:
 *   TestPass.load() → Promise          TestPass.active() / has(bank) / free(bank)
 *   TestPass.left(bank) → questions left today (Infinity when free)
 *   TestPass.use(bank, n)              TestPass.mockOk(bank, mocksTaken)
 *   TestPass.offer(bank, why)          → shows the Pass Pack box ('day' | 'mock' | 'weak' | 'topic' | 'menu')
 *   TestPass.homeHtml(bank, o) / bindHome(root, bank, o)   TestPass.afterMock(root, bank)
 */
(function () {
  'use strict';
  var DAY_FREE = 20, MOCK_FREE = 1, PRICE = '£4.99', MONTHS = 6;
  var CFG = null, loading = null, USE = 'tobi_pass_use', OWN = 'tobi_pass';
  var NAME = { lifeuk: 'Life in the UK', drive: 'Driving Theory' };
  var TERMS = { lifeuk: 'https://lifeinuktest.auntietobi.co.uk/terms', drive: 'https://ukdrivingtheorytest.auntietobi.co.uk/terms' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function raw(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function ukDay() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function niceDay(iso) { try { return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; } }
  function gt(e, p) { try { if (typeof gtag === 'function') gtag('event', e, Object.assign({ event_category: 'pass_pack' }, p || {})); } catch (x) {} }
  function preview() {
    try {
      if (/[?&]passpreview=1/.test(location.search)) sessionStorage.setItem('tobi_pass_preview', '1');
      return sessionStorage.getItem('tobi_pass_preview') === '1';
    } catch (e) { return false; }
  }

  function load() {
    if (CFG) return Promise.resolve(CFG);
    if (!loading) {
      loading = fetch('/.netlify/functions/app-content?pass=1').then(function (r) { return r.ok ? r.json() : {}; })
        .catch(function () { return {}; })
        .then(function (j) { CFG = { on: !!(j && j.on), links: (j && j.links) || {} }; return CFG; })
        .then(function (c) { return Promise.all([claimPaid(), syncOwn()]).then(function () { return c; }, function () { return c; }); });
    }
    return loading;
  }
  // ── Stage 3: payments ──
  var EMAIL = '';
  function api(action, body) {
    var url = window.TEST_SITE ? '/.netlify/functions/learn-api' : '/.netlify/functions/my-plan';
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify(Object.assign({ action: action }, body || {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.message || 'Something went wrong. Please try again.'); e.status = r.status; throw e; } return j; }); });
  }
  function setOwn(bank, until) { var all = raw(OWN) || {}; if (until) all[bank] = { until: until }; else delete all[bank]; put(OWN, all); }
  // Signed in? The server knows which Pass Packs this email has (it's the truth: a refunded pack disappears here too)
  function syncOwn() {
    return api('pass-get').then(function (j) {
      if (!j || !j.email) return;
      EMAIL = j.email;
      ['lifeuk', 'drive'].forEach(function (b) { setOwn(b, j.passes && j.passes[b] && j.passes[b].until); });
    }).catch(function () {});
  }
  // Back from Stripe with ?paid=cs_… → ask the server to check it with Stripe, then unlock
  var JUST = null;
  function claimPaid() {
    var m = /[?&]paid=(cs_[A-Za-z0-9_]+)/.exec(location.search); if (!m) return Promise.resolve();
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])paid=cs_[A-Za-z0-9_]+&?/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) {}
    return api('pass-claim', { session: m[1] }).then(function (j) {
      setOwn(j.bank, j.until); EMAIL = EMAIL || j.email; JUST = j; gt('pass_unlocked', { label: j.bank });
      setTimeout(function () { welcome(j); }, 400);
    }).catch(function (e) { JUST = { error: e.message }; setTimeout(function () { welcome(JUST); }, 400); });
  }
  function welcome(j) {
    addCss();
    var s = document.createElement('div'); s.className = 'tpp-scrim'; s.id = 'tppScrim';
    s.innerHTML = '<div class="tpp" role="dialog" aria-modal="true" aria-labelledby="tppT">' + (j.error ?
      '<div class="tpp-h"><b id="tppT">We’re checking your payment</b></div><p class="tpp-why">' + esc(j.error) + ' If it still doesn’t unlock, email <a href="mailto:info@auntietobi.co.uk">info@auntietobi.co.uk</a> and we’ll sort it out.</p><button type="button" class="tpp-buy" id="tppLater">OK</button>' :
      '<div class="tpp-h"><span class="tpp-star">' + STAR + '</span><b id="tppT">Your Pass Pack is active 🎉</b></div>' +
      '<p class="tpp-why">Unlimited ' + esc(NAME[j.bank] || '') + ' practice and mock tests until <b>' + esc(niceDay(j.until)) + '</b>. A receipt is on its way to your email.</p>' +
      '<p class="tpp-why">To use it on another phone or computer, save your progress with <b>' + esc(j.email || 'the same email') + '</b>. In the Auntie Tobi app, sign in to My Plan with the same email.</p>' +
      '<button type="button" class="tpp-buy" id="tppLater">Start practising</button>') + '</div>';
    document.body.appendChild(s);
    var close = function () { s.remove(); };
    s.querySelector('#tppLater').onclick = close; s.querySelector('#tppLater').focus();
  }
  function active() { return !!((CFG && CFG.on) || preview()); }
  function has(bank) { var o = (raw(OWN) || {})[bank]; return !!(o && o.until && o.until >= ukDay()); }
  function until(bank) { var o = (raw(OWN) || {})[bank]; return o && o.until; }
  function free(bank) { return active() && !has(bank); }
  function usedToday(bank) { var u = (raw(USE) || {})[bank]; return u && u.d === ukDay() ? (+u.n || 0) : 0; }
  function left(bank) { return free(bank) ? Math.max(0, DAY_FREE - usedToday(bank)) : Infinity; }
  function use(bank, n) {
    if (!active()) return;
    var all = raw(USE) || {}, t = ukDay(), u = all[bank] && all[bank].d === t ? all[bank] : { d: t, n: 0 };
    u.n = (+u.n || 0) + (n || 1); all[bank] = u; put(USE, all);
  }
  function mockOk(bank, taken) { return !free(bank) || (taken || 0) < MOCK_FREE; }

  // ── styles (work on both test sites and in the app) ──
  var CSS = '.tpp-scrim{position:fixed;inset:0;background:rgba(11,31,51,.55);z-index:10050;display:flex;align-items:flex-end;justify-content:center;padding:16px}' +
    '@media(min-width:640px){.tpp-scrim{align-items:center}}' +
    '.tpp{background:#fff;color:#0B1F33;border-radius:22px;max-width:460px;width:100%;padding:22px 22px 18px;box-shadow:0 24px 60px rgba(11,31,51,.3);font:15px/1.5 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-height:92vh;overflow:auto}' +
    '.tpp-h{display:flex;align-items:center;gap:10px;margin-bottom:6px}.tpp-h b{font-size:20px;letter-spacing:-.2px}' +
    '.tpp-star{width:40px;height:40px;border-radius:12px;background:#FDF3D3;display:flex;align-items:center;justify-content:center;flex:none}' +
    '.tpp-why{margin:0 0 12px;color:#33475B}.tpp ul{list-style:none;padding:0;margin:0 0 14px;display:grid;gap:7px}' +
    '.tpp li{display:flex;gap:9px;align-items:flex-start}.tpp li svg{flex:none;margin-top:3px}' +
    '.tpp-price{display:flex;align-items:baseline;gap:8px;margin:0 0 12px}.tpp-price b{font-size:26px}.tpp-price span{color:#52606D;font-size:14px}' +
    '.tpp-buy{display:block;width:100%;min-height:50px;border:0;border-radius:14px;background:#0B1F33;color:#fff;font:700 16px Inter,-apple-system,sans-serif;cursor:pointer}' +
    '.tpp-later{display:block;width:100%;min-height:44px;border:0;background:none;color:#33475B;font:600 15px Inter,-apple-system,sans-serif;cursor:pointer;margin-top:4px}' +
    '.tpp-fine{font-size:12.5px;color:#52606D;text-align:center;margin:6px 0 0}.tpp-fine a{color:#0E7A5F}' +
    '.tpp-msg{background:#F1F5F9;border-radius:12px;padding:10px 12px;font-size:14px;margin-top:10px}' +
    '.tpp-buy:focus-visible,.tpp-later:focus-visible,.tpp-strip button:focus-visible,.tpp-card button:focus-visible{outline:3px solid #0E7A5F;outline-offset:2px}' +
    '.tpp-strip{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1.5px solid #EBD9A0;background:#FFFBEF;border-radius:16px;padding:12px 14px;margin:0 0 12px}' +
    '.tpp-strip div{flex:1 1 200px;font-size:14px;color:#5A4300}.tpp-strip div b{display:block;color:#0B1F33;font-size:15px}' +
    '.tpp-strip button{border:0;border-radius:12px;background:#0B1F33;color:#fff;font:700 14px Inter,-apple-system,sans-serif;min-height:44px;padding:0 14px;cursor:pointer}' +
    '.tpp-card{border:1.5px solid #CFE3D8;background:#F3FAF6;border-radius:16px;padding:14px;margin:0 0 12px}' +
    '.tpp-card .t{display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap}.tpp-card .t b{font-size:16px}.tpp-card .t span{font-size:13px;color:#33584A}' +
    '.tpp-meter{display:flex;gap:6px;margin:10px 0 6px}.tpp-meter i{flex:1;height:10px;border-radius:6px;background:#DDE7E2}.tpp-meter i.on{background:#0E7A5F}' +
    '.tpp-card p{margin:0 0 10px;font-size:14px;color:#33475B}' +
    '.tpp-card button{border:0;border-radius:12px;background:#0E7A5F;color:#fff;font:700 15px Inter,-apple-system,sans-serif;min-height:46px;width:100%;cursor:pointer;padding:0 14px}' +
    '.tpp-lock{display:inline-block;font-size:11.5px;font-weight:700;background:#FDF3D3;color:#5A4300;border-radius:999px;padding:2px 8px;margin-left:6px;vertical-align:middle}';
  function addCss() { if (document.getElementById('tppCss')) return; var s = document.createElement('style'); s.id = 'tppCss'; s.textContent = CSS; document.head.appendChild(s); }
  var TICK = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#0E7A5F" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var STAR = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8z" fill="#E0A800"/></svg>';

  var WHY = {
    day: function () { return 'You’ve done today’s ' + DAY_FREE + ' free practice questions. Come back tomorrow for ' + DAY_FREE + ' more — or keep going now with the Pass Pack.'; },
    mock: function () { return 'You’ve used your free mock test. Get the Pass Pack to take as many mock tests as you like.'; },
    weak: function () { return 'Retaking all your wrong answers is part of the Pass Pack. Your last mock test review stays free.'; },
    topic: function (b) { return 'Practising your weakest ' + (b === 'drive' ? 'topics' : 'chapters') + ' is part of the Pass Pack.'; },
    menu: function () { return 'Everything you need to be ready on the day.'; },
    after: function () { return 'Want more mock tests before the real one?'; }
  };
  function boxHtml(bank, why) {
    var unit = bank === 'drive' ? 'topics' : 'chapters';
    var li = ['Unlimited practice questions', 'Unlimited mock tests', 'Retake all your wrong answers', 'Practise your weakest ' + unit, 'Pass check: know when you’re scoring at pass level'];
    return '<div class="tpp-h"><span class="tpp-star">' + STAR + '</span><b id="tppT">Pass Pack</b></div>' +
      '<p class="tpp-why">' + esc((WHY[why] || WHY.menu)(bank)) + '</p>' +
      '<ul>' + li.map(function (x) { return '<li>' + TICK + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="tpp-price"><b>' + PRICE + '</b><span>one payment · lasts ' + MONTHS + ' months · ' + esc(NAME[bank] || '') + '</span></div>' +
      '<button type="button" class="tpp-buy" id="tppBuy">Get the Pass Pack · ' + PRICE + '</button>' +
      '<button type="button" class="tpp-later" id="tppLater">' + (why === 'day' ? 'Come back tomorrow' : 'Not now') + '</button>' +
      '<p class="tpp-fine">Not a subscription. <a href="' + TERMS[bank] + '" target="_blank" rel="noopener">Terms of sale</a></p><div id="tppMsg"></div>';
  }
  function offer(bank, why) {
    addCss(); gt('pass_offer', { label: bank + ':' + why });
    var old = document.getElementById('tppScrim'); if (old) old.remove();
    var back = document.activeElement, s = document.createElement('div');
    s.className = 'tpp-scrim'; s.id = 'tppScrim';
    s.innerHTML = '<div class="tpp" role="dialog" aria-modal="true" aria-labelledby="tppT">' + boxHtml(bank, why) + '</div>';
    document.body.appendChild(s);
    function close() { s.remove(); document.removeEventListener('keydown', key); try { if (back && back.focus) back.focus(); } catch (e) {} }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    s.addEventListener('click', function (e) { if (e.target === s) close(); });
    s.querySelector('#tppLater').onclick = close;
    s.querySelector('#tppBuy').onclick = function () { buy(bank, s.querySelector('#tppMsg')); };
    s.querySelector('#tppBuy').focus();
  }
  function buy(bank, msg) {
    gt('pass_buy_click', { label: bank });
    var link = CFG && CFG.links && CFG.links[bank];
    if (!link || !/^https:\/\/(buy|checkout)\.stripe\.com\//.test(link)) { if (msg) msg.innerHTML = '<div class="tpp-msg">Payments open very soon. Please check back shortly.</div>'; return; }
    var tag = 'pp_' + bank + '_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    var url = link + (link.indexOf('?') >= 0 ? '&' : '?') + 'client_reference_id=' + encodeURIComponent(tag) + (EMAIL ? '&prefilled_email=' + encodeURIComponent(EMAIL) : '');
    if (msg) msg.innerHTML = '<div class="tpp-msg">Opening secure payment…</div>';
    location.href = url;
  }

  // ── on the home screen ──
  // o: { mocks: [...], pass: number, areas: [{id,name,acc,n}] (from the study plan), unit: 'chapter'|'topic' }
  function weakest(o) {
    return (o.areas || []).filter(function (a) { return a.acc != null && a.n >= 5 && a.acc < 0.85; })   // only areas below 85% right
      .sort(function (a, b) { return a.acc - b.acc; }).slice(0, 2);
  }
  function check(o) {
    var ms = (o.mocks || []).slice(-3), passed = ms.filter(function (m) { return m.s >= o.pass; }).length;
    var run = 0; for (var i = (o.mocks || []).length - 1; i >= 0 && o.mocks[i].s >= o.pass; i--) run++;
    var level = run >= 3 ? 3 : run >= 1 || passed >= 1 ? 2 : 1;
    var label = level === 3 ? 'You’re scoring at pass level' : level === 2 ? 'Getting close' : 'Not there yet';
    var tip = level === 3 ? 'You’ve passed your last ' + run + ' mock tests in a row. Keep practising little and often until your test.' :
      run ? 'You’ve passed ' + run + ' mock test' + (run === 1 ? '' : 's') + ' in a row. Pass ' + (3 - run) + ' more in a row to reach pass level.' :
      (o.mocks || []).length ? 'Pass 3 mock tests in a row to reach pass level.' : 'Take a mock test to start your Pass check.';
    return { level: level, label: label, tip: tip };
  }
  function homeHtml(bank, o) {
    if (!active()) return '';
    addCss();
    if (!has(bank)) {
      var l = left(bank), mocksLeft = Math.max(0, MOCK_FREE - (o.mocks || []).length);
      return '<div class="tpp-strip"><div><b>Free practice today: ' + l + ' of ' + DAY_FREE + ' questions left</b>' +
        (mocksLeft ? mocksLeft + ' free mock test left' : 'Free mock test used') + ' · Pass Pack ' + PRICE + ' unlocks everything</div>' +
        '<button type="button" id="tppGet">Get the Pass Pack</button></div>';
    }
    var c = check(o), w = weakest(o), U = o.unit === 'topic' ? 'topics' : 'chapters';
    return '<div class="tpp-card"><div class="t"><b>⭐ Pass Pack · Pass check</b><span>Until ' + esc(niceDay(until(bank))) + '</span></div>' +
      '<div class="tpp-meter" role="img" aria-label="Pass check: ' + esc(c.label) + '"><i class="' + (c.level >= 1 ? 'on' : '') + '"></i><i class="' + (c.level >= 2 ? 'on' : '') + '"></i><i class="' + (c.level >= 3 ? 'on' : '') + '"></i></div>' +
      '<p><b>' + esc(c.label) + '.</b> ' + esc(c.tip) + '</p>' +
      (w.length ? '<p style="margin:0 0 8px"><b>Your weakest ' + U + ':</b> ' + w.map(function (a) { return esc(a.name) + ' (' + Math.round(a.acc * 100) + '% right)'; }).join(', ') + '</p><button type="button" id="tppWeak">🎯 Practise my weakest ' + U + '</button>'
        : '<p style="margin:0">' + ((o.areas || []).some(function (a) { return a.n >= 5; }) ? 'No weak ' + U + ' right now — you’re scoring 85% or more everywhere.' : 'Answer a few more questions and we’ll find your weakest ' + U + ' for you.') + '</p>') +
      '</div>';
  }
  function bindHome(root, bank, o) {
    var g = root.querySelector('#tppGet'); if (g) g.onclick = function () { offer(bank, 'menu'); };
    var w = root.querySelector('#tppWeak'); if (w && o.weak) w.onclick = function () { o.weak(weakest(o).map(function (a) { return a.id; })); };
  }
  function afterMock(root, bank) {
    if (!free(bank) || !root) return;
    addCss();
    var d = document.createElement('div'); d.className = 'tpp-strip'; d.style.marginTop = '14px';
    d.innerHTML = '<div><b>Want more mock tests before the real one?</b>The Pass Pack gives you unlimited mock tests and practice · ' + PRICE + '</div><button type="button">Get the Pass Pack</button>';
    d.querySelector('button').onclick = function () { offer(bank, 'after'); };
    root.appendChild(d);
  }

  window.TestPass = {
    load: load, active: active, has: has, free: free, left: left, use: use, mockOk: mockOk,
    offer: offer, homeHtml: homeHtml, bindHome: bindHome, afterMock: afterMock, weakest: weakest, check: check,
    DAY_FREE: DAY_FREE, PRICE: PRICE
  };
})();
