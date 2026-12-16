/*
 * Auntie Tobi HQ — 🔎 search the menu.
 * A search box at the top of the sidebar: type to find any tool (menu names, everyday words, and tools that live
 * inside a page, like Weekly ideas → 📅 Daily routine). Enter opens the top result, "/" jumps to the box, Esc clears.
 * Only tools this person can use show up (it reads the menu after HQ has hidden the ones they're not allowed).
 */
(function () {
  'use strict';
  // everyday words for each menu item (the menu text is searched too)
  var KW = {
    today: 'home dashboard start tasks to-do todo', plan: 'monthly plan checklist month tasks', board: 'cards posts content ideas kanban drafts',
    chat: 'ask auntie ai chat question', ideas: 'weekly ideas content plan week posts series ai ideas', goals: '2027 goals targets followers ideas for later',
    life: 'personal plan 2027 private reflect', seo: 'seo blog articles daily writer google search evergreen topics keywords', brand: 'brand colours colors palette hex green gold navy', web: 'website directory site colours colors blocks sections marketplace events footer video banner design look style theme hero layout filters cards columns marquee carousel advert adverts ads banner heading spotlight featured pin rotate', ilr: 'ilr indefinite leave settlement visa immigration personal checklist family', ga: 'analytics google stats visitors traffic app', books: 'bookkeeping accounts money income expenses tax receipts vat books',
    calendar: 'calendar schedule dates planner', posted: 'posted published done history', app: 'publish app news events deals posts article',
    luq: 'quiz question review', pages: 'edit page website text wording', mblog: 'member blog posts articles', yor: 'yoruba lessons language reviewers',
    subs: 'events submissions organisers', club: 'club check-ups members business club benefits spotlight collab', dir: 'business directory listings businesses',
    abiz: 'add your business new business submissions', mkt: 'marketplace listings sell', spot: 'spotlight business of the week feature', find: 'business finder search find leads',
    mail: 'emails email outreach templates journeys series welcome newsletter', imgm: 'image model ai pictures generate', igc: 'comment assistant comments instagram replies',
    disc: 'discovery posts feature businesses', tx: 'transcribe video transcript captions subtitles audio', mplan: 'my plan users app', lrn: 'test learners',
    fol: 'followers tracker growth count instagram', glow: 'instagram check-up audit profile', sun: 'sunday update newsletter email weekly',
    igu: 'comment like usernames names list', share: 'share to followers dm send post followers welcome nurture thank new followers', dm: 'dm outreach direct messages instagram pages message',
    iga: 'auto-replies automatic replies dm keywords', tcars: 'carousel studio carousels slides text tweet x post twitter last slide end slide business club', qvid: 'quiz videos video',
    rmx: 'video remix reels edit', vvid: 'voiceover video voice-over pray prayer narration audio reel', dance: 'dance video ai video', igdl: 'instagram download save images photos pictures',
    fin: 'finished videos done exports', chars: 'characters people avatars', cars: 'animated carousels animation video slides', vads: 'video ad studio advert ads',
    bin: 'bin trash deleted restore'
  };
  // tools that live inside a page — [menu item, name, words, what to tap once it opens]
  var EXTRA = [
    ['ideas', '📅 Daily routine (story schedule)', 'stories story schedule routine daily 6am whatsapp breaking news', '[data-mode="stories"]'],
    ['ideas', '✨ AI ideas', 'ai ideas make ideas new ideas add my own post paste', '[data-mode="ai"]'],
    ['ideas', '📋 From my Board (week view)', 'week board arrange days', '[data-mode="board"]'],
    ['ideas', '🧭 Content pillars mix', 'pillars mix inform help show entertain connect', ''],
    ['goals', '💡 Ideas for later', 'later someday parked ideas', ''],
    ['share', '💚 Welcome & nurture', 'welcome nurture thank new followers series', '[data-shmode="welcome"]'],
    ['share', '📤 Share a post (20 at a time)', 'share post batch 20 followers send', '[data-shmode="share"]'],
    ['mail', '📧 Outreach (today’s emails)', 'outreach send emails businesses journeys whatsapp', '[data-mtab="out"]'],
    ['mail', '📝 Edit emails (wording)', 'edit email wording templates welcome series', '[data-mtab="mail"]'],
    ['tcars', '🐦 Tweet → carousel (Carousel Studio → New → From an X post)', 'tweet x post twitter link carousel', ''],
    ['vvid', '🙏 Pray This video', 'pray this prayer highlight words', ''],
    ['club', '📣 Spotlight / Collab benefit', 'spotlight collab benefits 3 per year', ''],
    ['dir', '⏰ Business details re-check', 'checked last checked re-check details', '']
  ];
  var nav, wrap, inp, res, list = [], sel = 0;
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function norm(s) { return String(s || '').toLowerCase().replace(/&amp;/g, '&').replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function navBtn(v) { return nav.querySelector('[data-nav="' + v + '"]'); }
  function usable(v) { var b = navBtn(v); return b && !b.classList.contains('hidden') && !b.closest('.hidden:not(.side-box):not(.pers-box)'); }
  function label(b) { var c = b.cloneNode(true); $$('.n,.tmv,.tar', c).forEach(function (x) { x.remove(); }); return c.textContent.trim(); }

  function score(q, name, kw) {
    var n = norm(name), k = norm(kw), words = q.split(' ').filter(Boolean), s = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i], hit = 0;
      if (n.indexOf(w) === 0 || n.indexOf(' ' + w) >= 0) hit = 3; else if (n.indexOf(w) >= 0) hit = 2; else if ((' ' + k).indexOf(' ' + w) >= 0) hit = 1.5;
      if (!hit) return 0; s += hit;
    }
    return s + (n.indexOf(q) === 0 ? 1 : 0);   // starts with what you typed → top
  }
  function find(q) {
    q = norm(q); if (!q) return [];
    var out = [];
    $$('[data-nav]', nav).forEach(function (b) { var v = b.dataset.nav; if (!usable(v)) return; var nm = label(b), s = score(q, nm, KW[v] || ''); if (s) out.push({ v: v, name: nm, s: s + 0.5 }); });
    EXTRA.forEach(function (e) { if (!usable(e[0])) return; var s = score(q, e[1], e[2]); if (s) out.push({ v: e[0], name: e[1], sub: 'in ' + label(navBtn(e[0])), tap: e[3], s: s }); });
    out.sort(function (a, b) { return b.s - a.s; });
    return out.slice(0, 12);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function draw() {
    var q = inp.value.trim();
    nav.classList.toggle('searching', !!q); res.classList.toggle('hidden', !q);
    $$('#srchX', wrap).forEach(function (x) { x.classList.toggle('hidden', !q); });
    if (!q) return;
    list = find(q); sel = Math.min(sel, Math.max(0, list.length - 1));
    res.innerHTML = list.length ? list.map(function (r, i) { return '<button type="button" class="srch-r' + (i === sel ? ' on' : '') + '" data-i="' + i + '"><span>' + esc(r.name) + '</span>' + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</button>'; }).join('')
      : '<div class="srch-none">Nothing called “' + esc(q) + '”. Try a simpler word, like “video”, “email” or “followers”.</div>';
    $$('[data-i]', res).forEach(function (b) { b.onclick = function () { open(list[+b.dataset.i]); }; });
  }
  function open(r) {
    if (!r) return;
    inp.value = ''; sel = 0; draw(); inp.blur();
    var b = navBtn(r.v); if (b) b.click();
    if (r.tap) { var n = 0; (function tryTap() { var t = document.querySelector(r.tap); if (t) { if (t.getAttribute('aria-pressed') !== 'true' && !t.classList.contains('on')) t.click(); } else if (n++ < 25) setTimeout(tryTap, 120); })(); }
  }
  function init() {
    nav = document.querySelector('.side-nav'); if (!nav || wrap) return;
    var st = document.createElement('style');
    st.textContent = '.side-nav .srch{position:relative;margin:0 0 8px}.side-nav .srch input{width:100%;box-sizing:border-box;background:var(--navy-3,#22304a);border:1px solid rgba(255,255,255,.12);color:#fff;border-radius:10px;padding:9px 32px 9px 34px;font:inherit;font-size:14px}' +
      '.side-nav .srch input::placeholder{color:#AEB8C8}.side-nav .srch input:focus{outline:2px solid var(--gold,#F2C14E);outline-offset:0}.side-nav .srch .ic{position:absolute;left:11px;top:50%;transform:translateY(-50%);font-size:14px;pointer-events:none}' +
      '.side-nav .srch .x{position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:none;color:#AEB8C8;font-size:16px;cursor:pointer;padding:4px 6px}' +
      '.side-nav.searching > :not(.srch):not(.srch-res){display:none!important}.side-nav .srch-res{display:flex;flex-direction:column;gap:2px}' +
      '.side-nav .srch-r{display:flex!important;flex-direction:column;align-items:flex-start;text-align:left;width:100%}.side-nav .srch-r small{font-size:11.5px;color:#AEB8C8;font-weight:500;margin-top:1px}.side-nav .srch-r.on{background:var(--navy-3,#22304a)}' +
      '.side-nav .srch-none{color:#AEB8C8;font-size:13px;padding:8px 6px;line-height:1.4}';
    document.head.appendChild(st);
    wrap = document.createElement('div'); wrap.className = 'srch';
    wrap.innerHTML = '<span class="ic">🔎</span><input id="srchIn" type="text" enterkeyhint="go" placeholder="Search tools" autocomplete="off" aria-label="Search HQ tools"><button type="button" class="x hidden" id="srchX" aria-label="Clear">✕</button>';
    res = document.createElement('div'); res.className = 'srch-res hidden';
    nav.insertBefore(res, nav.firstChild); nav.insertBefore(wrap, nav.firstChild);
    inp = wrap.querySelector('input');
    inp.oninput = function () { sel = 0; draw(); };
    inp.onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); open(list[sel]); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(list.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Escape') { inp.value = ''; draw(); inp.blur(); }
    };
    wrap.querySelector('#srchX').onclick = function () { inp.value = ''; draw(); inp.focus(); };
    document.addEventListener('keydown', function (e) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target, tag = t && t.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      if (document.querySelector('.scrim')) return;   // a sheet is open
      e.preventDefault(); var side = document.getElementById('side'); if (side && window.innerWidth < 900) side.classList.add('open'); inp.focus();
    });
  }
  window.HQSearch = { init: init };
})();
