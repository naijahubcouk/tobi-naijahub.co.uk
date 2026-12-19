/*
 * 📊 Auntie Tobi visitor stats (website + app) — Google Analytics, only after the visitor says OK.
 * One small cookie bar, shown once (the answer is shared by the website and the app — same address).
 *   OK → Google Analytics loads and counts the visit.   No thanks → nothing is loaded, nothing is counted.
 * Anything with data-stats-settings (e.g. "Cookie settings" in the footer) shows the bar again.
 * Website extras: taps on "Open the app" links (open_app) and on a business's Call / WhatsApp / Email buttons (contact_click).
 */
(function () {
  'use strict';
  if (window.__atStats) return; window.__atStats = 1;
  if (/[?&]pv=/.test(location.search)) return;   // HQ's live preview of the website: no cookie bar, nothing counted
  var ID = 'G-W04NZL044S', K = 'at_stats', loaded = false;
  var isApp = /^\/app(\/|$)/.test(location.pathname) || !!document.getElementById('tobiCanon');
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') window.gtag = function () { window.dataLayer.push(arguments); };

  function get() { try { return localStorage.getItem(K) || ''; } catch (e) { return ''; } }
  function set(v) { try { localStorage.setItem(K, v); } catch (e) {} }
  function load() {
    if (loaded) return; loaded = true;
    window.gtag('js', new Date());
    window.gtag('config', ID, { content_group: isApp ? 'app' : 'website' });
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function ev(name, params) { if (loaded) try { window.gtag('event', name, params || {}); } catch (e) {} }

  function bar() {
    if (document.getElementById('atStatsBar')) return;
    var b = document.createElement('div'); b.id = 'atStatsBar'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Cookies');
    b.innerHTML = '<style>#atStatsBar{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483000;max-width:560px;margin:0 auto;background:#0F1E36;color:#fff;border-radius:16px;padding:14px 16px;box-shadow:0 10px 30px rgba(15,30,54,.35);display:flex;gap:12px;align-items:center;flex-wrap:wrap;font:600 14px/1.45 Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
      '#atStatsBar p{margin:0;flex:1 1 230px}#atStatsBar b{color:#FFB81C}#atStatsBar .bt{display:flex;gap:8px;margin-left:auto}' +
      '#atStatsBar button{font:inherit;font-weight:800;border-radius:10px;padding:9px 16px;cursor:pointer;border:1.5px solid rgba(255,255,255,.45);background:transparent;color:#fff}#atStatsBar button.ok{background:#FFB81C;border-color:#FFB81C;color:#0F1E36}</style>' +
      '<p>🍪 <b>We use cookies to count visits</b> so we know what helps people most. Nothing is sold or used for ads.</p>' +
      '<div class="bt"><button type="button" class="no">No thanks</button><button type="button" class="ok">OK</button></div>';
    b.querySelector('.ok').onclick = function () { set('yes'); b.remove(); load(); };
    b.querySelector('.no').onclick = function () { set('no'); b.remove(); };
    (document.body || document.documentElement).appendChild(b);
  }

  function start() {
    var c = get();
    if (c === 'yes') load(); else if (c !== 'no') bar();
    document.addEventListener('click', function (e) {
      // composedPath: the site menu/footer on some pages lives in a shadow root
      var path = e.composedPath ? e.composedPath() : [e.target], a = null;
      for (var i = 0; i < path.length; i++) {
        var el = path[i]; if (!el || !el.getAttribute) continue;
        if (el.hasAttribute('data-stats-settings')) { e.preventDefault(); bar(); return; }
        if (!a && el.tagName === 'A' && el.getAttribute('href')) a = el;
      }
      if (isApp || !a) return;
      var h = a.getAttribute('href') || '';
      if (/^\/app(\/|\?|#|$)|^https:\/\/(www\.)?auntietobi\.co\.uk\/app(\/|\?|#|$)/.test(h)) ev('open_app', { link_text: (a.textContent || '').trim().slice(0, 60), page: location.pathname });
      else if (/^(tel:|mailto:|https:\/\/wa\.me\/|https:\/\/api\.whatsapp\.com\/)/.test(h)) ev('contact_click', { how: h.split(':')[0] === 'https' ? 'whatsapp' : h.split(':')[0], page: location.pathname });
    }, true);
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
