// 🔗 /links — ⭐ Featured businesses in a new order on every visit, sliding one at a time; "What do you need?" → WhatsApp
(function () {
  'use strict';
  var fb = document.getElementById('fb'), dots = document.getElementById('fbd');
  if (fb && fb.children.length) {
    var cards = Array.prototype.slice.call(fb.children);
    for (var i = cards.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = cards[i]; cards[i] = cards[j]; cards[j] = t; }   // 🔀 a new order every refresh
    cards.forEach(function (c) { fb.appendChild(c); });
    if (dots) dots.innerHTML = cards.map(function (_, k) { return '<i' + (k ? '' : ' class="on"') + '></i>'; }).join('');
    var at = 0, paused = false, still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var mark = function () { if (!dots) return; Array.prototype.forEach.call(dots.children, function (d, k) { d.className = k === at ? 'on' : ''; }); };
    var go = function (n) { at = (n + cards.length) % cards.length; fb.scrollTo({ left: cards[at].offsetLeft - fb.offsetLeft, behavior: still ? 'auto' : 'smooth' }); mark(); };
    fb.addEventListener('scroll', function () { var w = fb.clientWidth || 1, n = Math.round(fb.scrollLeft / w); if (n !== at && n >= 0 && n < cards.length) { at = n; mark(); } }, { passive: true });
    ['touchstart', 'mouseenter', 'focusin'].forEach(function (e) { fb.addEventListener(e, function () { paused = true; }, { passive: true }); });
    ['touchend', 'mouseleave', 'focusout'].forEach(function (e) { fb.addEventListener(e, function () { setTimeout(function () { paused = false; }, 4000); }, { passive: true }); });
    if (!still && cards.length > 1) setInterval(function () { if (!paused && !document.hidden) go(at + 1); }, 3500);   // ⏩ slides by itself every few seconds
  }
  // 💬 What do you need in the UK? → a WhatsApp message to Auntie Tobi
  var go2 = document.getElementById('askGo'), txt = document.getElementById('askT'), ch = document.getElementById('askC');
  if (go2 && txt) {
    var kind = '';
    if (ch) Array.prototype.forEach.call(ch.querySelectorAll('button'), function (b) { b.addEventListener('click', function () { kind = b.getAttribute('data-k'); Array.prototype.forEach.call(ch.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); }); upd(); }); });
    var upd = function () { var m = 'Hi Auntie Tobi 👋🏾 ' + (kind ? 'I’m looking for: ' + kind + '. ' : '') + (txt.value.trim() ? txt.value.trim() : 'I need help with: '); go2.href = 'https://wa.me/' + go2.getAttribute('data-n') + '?text=' + encodeURIComponent(m); };
    txt.addEventListener('input', upd); upd();
  }
})();
