/*
 * 🎉 Happy 2027 welcome — on /links and the app.
 *  · Only 1–7 January 2027 (UK time), once per phone (saved in this browser), the first time they open either page.
 *  · Each phone gets one of the 3 designs at random: 1 Confetti card · 2 Fireworks night · 3 Ribbon banner.
 *  · Tap anywhere to skip; closes by itself; still version when the phone asks for less motion. Off by itself after 7 January.
 *  · Preview any time: add ?ny=1, ?ny=2 or ?ny=3 to the address (ignores the dates and the "seen" mark, saves nothing).
 */
(function () {
  'use strict';
  var KEY = 'at_ny2027_seen';
  var force = (location.search.match(/[?&]ny=([123])\b/) || [])[1];
  function ukDay() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function seen() { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }   // no storage → don't risk showing it every time
  function mark() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  if (!force) { var d = ukDay(); if (d < '2027-01-01' || d > '2027-01-07' || seen()) return; }
  if (/bot|crawl|spider|lighthouse/i.test(navigator.userAgent)) return;

  var still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var design = force ? +force : 1 + Math.floor(Math.random() * 3);
  var CSS =
    '#atny{position:fixed;inset:0;z-index:2147483000;font-family:"DM Sans",Inter,system-ui,Arial,sans-serif;-webkit-tap-highlight-color:transparent}' +
    '#atny *{box-sizing:border-box}#atny canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}' +
    '#atny.out{opacity:0;transition:opacity .6s}#atny.b3{inset:auto 0 0 0;top:0;pointer-events:none}' +
    // 1 confetti card
    '#atny .o1{position:absolute;inset:0;background:rgba(15,30,54,.4);display:flex;align-items:center;justify-content:center}' +
    '#atny .bx{position:relative;z-index:2;background:#fff;border-radius:22px;padding:26px 22px 20px;width:min(84%,360px);text-align:center;box-shadow:0 20px 40px rgba(0,0,0,.25);transform:scale(.6);opacity:0;animation:atnyPop .55s .25s cubic-bezier(.2,1.4,.4,1) forwards}' +
    '#atny .fl{display:flex;height:8px;border-radius:4px;overflow:hidden;width:90px;margin:0 auto 14px;border:1px solid #E3E8E4}#atny .fl b{flex:1;background:#057A44}#atny .fl b:nth-child(2){background:#fff}' +
    '#atny .yr{font-size:60px;font-weight:900;color:#057A44;line-height:1;letter-spacing:-1px}#atny .hp{font-size:21px;font-weight:800;margin:6px 0 4px;color:#16202B}' +
    '#atny .sm{font-size:14.5px;color:#6B7480;margin:0 0 16px;line-height:1.4}#atny .go{border:0;background:#057A44;color:#fff;border-radius:999px;padding:12px 24px;font-weight:800;font-size:15px;cursor:pointer;font-family:inherit}' +
    '@keyframes atnyPop{to{transform:scale(1);opacity:1}}' +
    // 2 fireworks night
    '#atny .o2{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 30%,#1B3358 0%,#0F1E36 55%,#08111F 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center}' +
    '#atny .hn{position:relative;z-index:2;font-size:15px;letter-spacing:4px;text-transform:uppercase;color:#D9B13B;font-weight:800;opacity:0;animation:atnyFade .6s 1.5s forwards}' +
    '#atny .nm{position:relative;z-index:2;display:flex;font-size:min(26vw,120px);font-weight:900;line-height:1;margin:8px 0}' +
    '#atny .ls{display:inline-block;width:.62em;height:1em;overflow:hidden;position:relative}#atny .ls span{position:absolute;left:0;top:0;display:flex;flex-direction:column;animation:atnyRoll .7s 1s cubic-bezier(.6,0,.2,1) forwards}' +
    '#atny .ls em{font-style:normal;height:1em;display:block;color:#D9B13B}#atny .ls em:first-child{color:#fff}' +
    '#atny .ms{position:relative;z-index:2;font-size:16.5px;line-height:1.45;padding:0 24px;opacity:0;animation:atnyFade .6s 1.9s forwards}#atny .ms b{color:#7FE0A8}' +
    '#atny .tp{position:absolute;bottom:26px;left:0;right:0;z-index:2;font-size:12.5px;color:rgba(255,255,255,.6);opacity:0;animation:atnyFade .6s 2.4s forwards}' +
    '@keyframes atnyRoll{to{transform:translateY(-1em)}}@keyframes atnyFade{to{opacity:1}}' +
    // 3 ribbon banner + balloons
    '#atny .bn{pointer-events:auto;position:absolute;left:10px;right:10px;max-width:460px;margin:0 auto;top:-110px;background:#fff;border-radius:16px;box-shadow:0 10px 28px rgba(0,0,0,.2);padding:13px 44px 13px 18px;display:flex;gap:10px;align-items:center;overflow:hidden;animation:atnyDrop .7s .3s cubic-bezier(.2,1.3,.4,1) forwards;transition:opacity .4s,transform .4s;cursor:pointer}' +
    '#atny .bn:before{content:"";position:absolute;left:0;top:0;bottom:0;width:6px;background:linear-gradient(#057A44 33%,#fff 33% 66%,#057A44 66%)}' +
    '#atny .bn .e{font-size:30px}#atny .bn b{display:block;font-size:17px;color:#16202B}#atny .bn small{color:#6B7480;font-size:13px}' +
    '#atny .bn .x{position:absolute;right:10px;top:10px;width:26px;height:26px;border-radius:50%;background:#F1F3F1;font-size:13px;display:flex;align-items:center;justify-content:center;color:#6B7480;border:0;cursor:pointer}' +
    '#atny .bn .sh{position:absolute;top:0;bottom:0;width:60px;left:-80px;background:linear-gradient(90deg,transparent,rgba(217,177,59,.35),transparent);transform:skewX(-20deg);animation:atnyShine 2.2s 1.1s infinite}' +
    '#atny .bl{position:absolute;bottom:-100px;width:40px;height:50px;border-radius:50% 50% 46% 46%;animation:atnyUp 4.2s ease-in forwards}' +
    '#atny .bl:after{content:"";position:absolute;left:50%;top:100%;width:1px;height:40px;background:rgba(0,0,0,.25)}' +
    '@keyframes atnyDrop{to{top:calc(env(safe-area-inset-top,0px) + 64px)}}@keyframes atnyShine{to{left:120%}}@keyframes atnyUp{to{transform:translateY(calc(-100vh - 160px)) translateX(var(--dx))}}' +
    '@media (prefers-reduced-motion:reduce){#atny *{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}';

  var COLS = ['#057A44', '#0B9A57', '#FFFFFF', '#D9B13B', '#F2D27A'];
  var root, timers = [], raf = 0, closed = false;
  function close() {
    if (closed) return; closed = true; timers.forEach(clearTimeout); cancelAnimationFrame(raf);
    root.classList.add('out'); setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); }, 650);
  }
  function canvas(into) {
    var c = document.createElement('canvas'), w = innerWidth, h = innerHeight, d = Math.min(window.devicePixelRatio || 1, 2);
    c.width = w * d; c.height = h * d; into.insertBefore(c, into.firstChild); var x = c.getContext('2d'); x.scale(d, d); return { c: c, x: x, w: w, h: h };
  }
  function loop(f) { var t0 = performance.now(); var go = function (t) { if (!closed && f(t - t0) !== false) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); }

  function one() {
    root.innerHTML = '<div class="o1"><div class="bx" role="dialog" aria-label="Happy New Year"><div class="fl"><b></b><b></b><b></b></div><div class="yr">2027</div><div class="hp">Happy New Year! 🎉</div><p class="sm">Wishing you joy, peace and good things in the UK this year. 💚</p><button class="go" type="button">Let’s go →</button></div></div>';
    var o = root.firstChild; o.onclick = close;
    if (still) return timers.push(setTimeout(close, 5000));
    var K = canvas(o), bits = [];
    for (var i = 0; i < 140; i++) bits.push({ x: Math.random() * K.w, y: -Math.random() * K.h, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, c: COLS[i % COLS.length], v: 1.6 + Math.random() * 2.4, a: Math.random() * 6, s: (Math.random() - 0.5) * 0.2, dx: (Math.random() - 0.5) * 0.8 });
    loop(function (e) {
      K.x.clearRect(0, 0, K.w, K.h);
      bits.forEach(function (b) {
        b.y += b.v; b.x += b.dx + Math.sin(e / 400 + b.a); b.a += b.s;
        K.x.save(); K.x.translate(b.x, b.y); K.x.rotate(b.a); K.x.fillStyle = b.c; K.x.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        if (b.c === '#FFFFFF') { K.x.strokeStyle = '#cfd8d2'; K.x.lineWidth = 1; K.x.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); }
        K.x.restore();
      });
      return e < 6000;
    });
    timers.push(setTimeout(close, 5000));
  }
  function two() {
    root.innerHTML = '<div class="o2" role="dialog" aria-label="Happy New Year 2027"><div class="hn">Happy New Year</div><div class="nm">202<span class="ls"><span><em>6</em><em>7</em></span></span></div><div class="ms">From all of us at <b>Auntie Tobi</b> 💚<br>here’s to a great year in the UK</div><div class="tp">Tap to continue</div></div>';
    var o = root.firstChild; o.onclick = close;
    if (still) return timers.push(setTimeout(close, 4200));
    var K = canvas(o), parts = [], rockets = [], next = 0;
    K.c.style.zIndex = 1;
    function burst(x, y) { var col = ['#D9B13B', '#F2D27A', '#2FC478', '#FFFFFF', '#7FE0A8'][Math.floor(Math.random() * 5)]; for (var i = 0; i < 60; i++) { var a = Math.PI * 2 * i / 60, s = 1.2 + Math.random() * 2.6; parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, c: col }); } }
    loop(function (e) {
      K.x.globalCompositeOperation = 'destination-out'; K.x.fillStyle = 'rgba(0,0,0,.22)'; K.x.fillRect(0, 0, K.w, K.h);
      K.x.globalCompositeOperation = 'lighter';
      if (e > next && e < 3600) { rockets.push({ x: 40 + Math.random() * (K.w - 80), y: K.h, ty: 60 + Math.random() * K.h * 0.4, v: 7 + Math.random() * 2 }); next = e + 380 + Math.random() * 300; }
      rockets = rockets.filter(function (r) { r.y -= r.v; K.x.fillStyle = '#F2D27A'; K.x.fillRect(r.x - 1, r.y, 2, 8); if (r.y <= r.ty) { burst(r.x, r.y); return false; } return true; });
      parts = parts.filter(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.035; p.vx *= 0.985; p.l -= 0.012; K.x.globalAlpha = Math.max(p.l, 0); K.x.fillStyle = p.c; K.x.beginPath(); K.x.arc(p.x, p.y, 1.8, 0, 7); K.x.fill(); K.x.globalAlpha = 1; return p.l > 0; });
      K.x.globalCompositeOperation = 'source-over';
      return e < 6000;
    });
    timers.push(setTimeout(close, 4200));
  }
  function three() {
    root.className = 'b3';
    root.innerHTML = '<div class="bn" role="status"><span class="sh"></span><span class="e">🎉</span><div><b>Happy 2027! 🇳🇬💚</b><small>Wishing you a blessed new year in the UK</small></div><button class="x" type="button" aria-label="Close">✕</button></div>';
    root.firstChild.onclick = close;
    if (!still) ['#057A44', '#FFFFFF', '#D9B13B', '#0B9A57', '#F2D27A', '#057A44', '#FFFFFF', '#D9B13B'].forEach(function (col, i) {
      var b = document.createElement('div'); b.className = 'bl';
      b.style.left = (4 + i * 12) + '%'; b.style.background = 'radial-gradient(circle at 35% 30%,rgba(255,255,255,.7),' + col + ' 45%)';
      if (col === '#FFFFFF') b.style.border = '1px solid #DDE3DE';
      b.style.setProperty('--dx', ((i % 2 ? 1 : -1) * (10 + i * 3)) + 'px'); b.style.animationDelay = (0.4 + (i % 4) * 0.35) + 's'; b.style.animationDuration = (3.6 + (i % 3) * 0.6) + 's';
      root.appendChild(b);
    });
    timers.push(setTimeout(close, 6000));
  }

  function start() {
    if (document.getElementById('atny')) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'atny'; document.body.appendChild(root);
    if (!force) mark();
    [one, two, three][design - 1]();
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 400); }); else setTimeout(start, 400);
})();
