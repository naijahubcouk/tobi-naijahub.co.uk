/*
 * 🍪 Cookie consent for the test sites (lifeinuktest / ukdrivingtheorytest .auntietobi.co.uk).
 * Google Analytics only loads after "Accept". "Reject" is just as easy, and nothing is loaded.
 * The choice is kept on this device (localStorage "ts_consent": 'y' | 'n') and can be changed any time
 * from "Cookie settings" in the footer (any element with data-cookies).
 * Inside the Auntie Tobi app (?inapp=1 in a frame) this does nothing — the app has its own settings.
 * Load with: <script src="/testconsent.js?v=…" data-site="lifeinuk" defer></script>
 */
(function () {
  var GA = 'G-W04NZL044S', KEY = 'ts_consent';
  var me = document.currentScript, SITE = (me && me.getAttribute('data-site')) || 'testsite';
  var INAPP = /[?&]inapp=1/.test(location.search) && window.parent !== window;
  if (INAPP) return;
  var BASE = /^\/test-sites\//.test(location.pathname) ? '/test-sites' : '';

  function get() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  var loaded = false;
  function load() {
    if (loaded) return; loaded = true;
    window['ga-disable-' + GA] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA, { site_name: SITE });
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
    document.head.appendChild(s);
  }
  function stop() {
    window['ga-disable-' + GA] = true;
    // remove Analytics cookies already set on this site
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (/^_ga/.test(n)) {
        var host = location.hostname, parts = host.split('.');
        for (var i = 0; i < parts.length - 1; i++) {
          var d = parts.slice(i).join('.');
          document.cookie = n + '=; Max-Age=0; path=/; domain=.' + d;
        }
        document.cookie = n + '=; Max-Age=0; path=/';
      }
    });
  }

  var css = '.tc-bar{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:620px;margin:0 auto;background:#fff;color:#0B1F33;border:1px solid #E4E2DA;border-radius:18px;box-shadow:0 2px 4px rgba(11,31,51,.04),0 24px 60px rgba(11,31,51,.16);padding:18px 20px;font:15px/1.5 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}' +
    '.tc-bar b{display:block;font-size:16px;margin-bottom:4px}.tc-bar p{margin:0 0 14px;color:#3A4A5C}.tc-bar a{color:#0E7A5F}' +
    '.tc-btns{display:flex;gap:10px}.tc-btns button{flex:1;min-height:46px;border-radius:12px;font:600 15px Inter,-apple-system,sans-serif;cursor:pointer;border:1.5px solid #0B1F33}' +
    '.tc-y{background:#0B1F33;color:#fff}.tc-n{background:#fff;color:#0B1F33}.tc-btns button:focus-visible{outline:3px solid #0E7A5F;outline-offset:2px}' +
    '@media(max-width:480px){.tc-bar{left:10px;right:10px;bottom:10px;padding:16px}}';

  function banner() {
    if (document.getElementById('tcBar')) return;
    if (!document.getElementById('tcCss')) { var st = document.createElement('style'); st.id = 'tcCss'; st.textContent = css; document.head.appendChild(st); }
    var cur = get(), d = document.createElement('div');
    d.id = 'tcBar'; d.className = 'tc-bar'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Cookie choice');
    d.innerHTML = '<b>Can we use analytics cookies?</b>' +
      '<p>We’d like to use Google Analytics cookies to count visits and see which parts of the site are used, so we can improve it. They stay off unless you accept. The practice works the same either way. <a href="' + BASE + '/privacy">Privacy</a>' +
      (cur ? ' · You currently ' + (cur === 'y' ? 'accept' : 'reject') + ' them.' : '') + '</p>' +
      '<div class="tc-btns"><button type="button" class="tc-n" id="tcN">Reject</button><button type="button" class="tc-y" id="tcY">Accept</button></div>';
    document.body.appendChild(d);
    document.getElementById('tcY').onclick = function () { set('y'); d.remove(); load(); };
    document.getElementById('tcN').onclick = function () { set('n'); d.remove(); stop(); };
  }

  function wire() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-cookies]'), function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); banner(); });
    });
  }

  var c = get();
  if (c === 'y') load();
  function ready() { wire(); if (!c) banner(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
  window.tsCookieSettings = banner;
})();
