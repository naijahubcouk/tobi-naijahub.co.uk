/*
 * 💬 Comments + 🔖 Save for Auntie Tobi articles — used on the website's article pages and in the app's article view.
 *  • <div class="atcm" data-slug="at-…"> → comments: name + comment, live straight away (links / phone numbers / rude words wait for Auntie Tobi)
 *  • <button data-atsave data-slug data-title data-summary> → save to read later (same list as the app's 🔖 Saved — kept on this device)
 *  • <div id="atSavedList"> → the website's 🔖 Saved page
 *  • <a data-atshare data-url data-title href="(WhatsApp link)"> → 📤 Share: the phone's share sheet, or a menu (WhatsApp, Facebook, X, Telegram, LinkedIn, email, copy link)
 *  • window.atComments.mount(el) — the app calls this after drawing an article
 */
(function () {
  'use strict';
  if (window.atComments) return;
  var API = '/.netlify/functions/artcomments', KEY = 'tobi_saved_reads';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ago(iso) {
    var s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
    if (s < 7 * 86400) return Math.floor(s / 86400) + ' day' + (s >= 2 * 86400 ? 's' : '') + ' ago';
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  var CSS = '.atcm{margin:26px 0 6px;font-family:inherit}.atcm h2{font-size:21px;margin:0 0 4px;color:#0F1E36}.atcm .sub{color:#6B7280;font-size:14px;margin:0 0 12px}' +
    '.atcm form{display:grid;gap:8px;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:14px;padding:12px}.atcm input,.atcm textarea{font:inherit;font-size:15px;border:1.5px solid #D5D9E0;border-radius:10px;padding:10px 12px;background:#fff;width:100%;box-sizing:border-box;color:#111827}' +
    '.atcm textarea{min-height:84px;resize:vertical}.atcm .trap{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}.atcm .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}' +
    '.atcm button{font:inherit;font-weight:800;font-size:15px;background:#057A44;color:#fff;border:0;border-radius:10px;padding:10px 18px;cursor:pointer}.atcm button:disabled{opacity:.6}.atcm .note{font-size:12.5px;color:#6B7280}' +
    '.atcm .msg{font-size:14px;font-weight:700;border-radius:10px;padding:9px 12px}.atcm .msg.ok{background:#ECFDF5;color:#047857}.atcm .msg.err{background:#FEF2F2;color:#B91C1C}' +
    '.atcm ul{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:10px}.atcm li{background:#fff;border:1px solid #E5E7EB;border-radius:14px;padding:12px 14px}.atcm li .who{font-weight:800;color:#0F1E36;font-size:14.5px}.atcm li .when{color:#9CA3AF;font-size:12.5px;font-weight:600;margin-left:6px}' +
    '.atcm li p{margin:6px 0 0;color:#1F2937;line-height:1.55;white-space:pre-line;font-size:15px}.atcm .rep{margin:10px 0 0 12px;border-left:3px solid #57C88C;background:#F3FAF6;border-radius:0 10px 10px 0;padding:8px 12px}.atcm .rep b{color:#057A44;font-size:13.5px}' +
    '.atcm .none{color:#6B7280;font-size:14px;margin-top:12px}';
  function css() { if (document.getElementById('atcmCss')) return; var s = document.createElement('style'); s.id = 'atcmCss'; s.textContent = CSS; document.head.appendChild(s); }

  function item(c) {
    return '<li><div><span class="who">' + esc(c.name) + '</span><span class="when">' + esc(ago(c.at)) + '</span></div><p>' + esc(c.text) + '</p>' +
      (c.reply ? '<div class="rep"><b>💚 Auntie Tobi</b><p>' + esc(c.reply.text) + '</p></div>' : '') + '</li>';
  }
  function mount(el) {
    if (!el || el.dataset.ready) return; el.dataset.ready = '1'; css();
    var slug = el.getAttribute('data-slug'); if (!slug) return;
    var name = ''; try { name = localStorage.getItem('tobi_cm_name') || ''; } catch (e) {}
    el.innerHTML = '<h2>💬 Comments</h2><p class="sub">Share your experience or ask a question — be kind and helpful. 💚</p>' +
      '<form novalidate><input name="name" maxlength="40" placeholder="Your name" autocomplete="given-name" value="' + esc(name) + '" aria-label="Your name">' +
      '<textarea name="text" maxlength="1000" placeholder="Write a comment…" aria-label="Your comment"></textarea>' +
      '<input class="trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="row"><button type="submit">Post comment</button><span class="note">No links or phone numbers, please — those wait for Auntie Tobi to check.</span></div><div class="msg" hidden></div></form>' +
      '<ul></ul><div class="none" hidden>No comments yet — be the first!</div>';
    var f = el.querySelector('form'), ul = el.querySelector('ul'), none = el.querySelector('.none'), msg = el.querySelector('.msg');
    function show(list) { ul.innerHTML = list.map(item).join(''); none.hidden = !!list.length; }
    fetch(API + '?slug=' + encodeURIComponent(slug)).then(function (r) { return r.json(); }).then(function (j) { show(j.items || []); }).catch(function () { none.hidden = false; });
    f.onsubmit = function (e) {
      e.preventDefault();
      var b = f.querySelector('button'), d = { slug: slug, name: f.name.value.trim(), text: f.text.value.trim(), website: f.website.value };
      msg.hidden = true;
      if (d.name.length < 2) { msg.className = 'msg err'; msg.textContent = 'Please add your name.'; msg.hidden = false; return; }
      if (d.text.length < 3) { msg.className = 'msg err'; msg.textContent = 'Please write your comment.'; msg.hidden = false; return; }
      b.disabled = true; b.textContent = 'Posting…';
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Studio': '1' }, body: JSON.stringify(d) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j && (j.message || j.error)) || 'Something went wrong — please try again.'); return j; }); })
        .then(function (j) {
          try { localStorage.setItem('tobi_cm_name', d.name); } catch (x) {}
          f.text.value = '';
          if (j.held) { msg.className = 'msg ok'; msg.textContent = '💚 Thank you! Your comment will show once Auntie Tobi has checked it.'; }
          else { msg.className = 'msg ok'; msg.textContent = '💚 Thank you — your comment is live!'; ul.insertAdjacentHTML('afterbegin', item(j.comment)); none.hidden = true; }
          msg.hidden = false;
        })
        .catch(function (x) { msg.className = 'msg err'; msg.textContent = x.message; msg.hidden = false; })
        .then(function () { b.disabled = false; b.textContent = 'Post comment'; });
    };
  }

  // 🔖 Saved — the same list the app uses (app articles open from /blog/<slug>)
  function list() { try { var l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function put(l) { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 100))); } catch (e) {} }
  function urlFor(slug) { return location.origin + (/^at-/.test(slug) ? '/blog/' : '/articles/') + slug; }
  function webUrl(u) { var m = String(u || '').match(/\/(?:blog|articles)\/((?:at|old)-[^/?#]+)/); return m ? '/articles/' + m[1] : u; }
  function isSaved(slug) { var u = urlFor(slug); return list().some(function (x) { return x.url === u || webUrl(x.url) === '/articles/' + slug; }); }
  function paint(b) { var on = isSaved(b.getAttribute('data-slug')); b.textContent = on ? '✅ Saved' : '🔖 Save'; b.classList.toggle('on', on); }
  function toggle(b) {
    var slug = b.getAttribute('data-slug'), l = list(), i = -1;
    l.forEach(function (x, k) { if (webUrl(x.url) === '/articles/' + slug) i = k; });
    if (i >= 0) l.splice(i, 1); else l.unshift({ url: urlFor(slug), title: b.getAttribute('data-title') || 'Article', summary: b.getAttribute('data-summary') || '', at: new Date().toISOString().slice(0, 10) });
    put(l); document.querySelectorAll('[data-atsave]').forEach(paint); counts();
    try { if (i < 0 && typeof gtag === 'function') gtag('event', 'save_read', { title: (b.getAttribute('data-title') || '').slice(0, 80) }); } catch (e) {}
  }
  function counts() { var n = list().length; document.querySelectorAll('[data-atsavedn]').forEach(function (s) { s.textContent = n ? ' (' + n + ')' : ''; }); }
  function savedPage(box) {
    var l = list();
    box.innerHTML = l.length ? l.map(function (x, i) {
      return '<div class="svrow"><a href="' + esc(webUrl(x.url)) + '"><b>' + esc(x.title) + '</b>' + (x.summary ? '<span>' + esc(x.summary) + '</span>' : '') + '<small>Saved ' + esc(new Date((x.at || '') + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + '</small></a><button type="button" data-svdel="' + i + '" aria-label="Remove">✕</button></div>';
    }).join('') : '<p class="svnone">Nothing saved yet. Tap <b>🔖 Save</b> on any article to read it later — it’s kept on this phone or computer.</p>';
    box.querySelectorAll('[data-svdel]').forEach(function (b) { b.onclick = function () { var l2 = list(); l2.splice(+b.getAttribute('data-svdel'), 1); put(l2); savedPage(box); counts(); }; });
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-atsave]'); if (b) { e.preventDefault(); toggle(b); } });
  // 📤 Share: the phone's own share sheet (every app) — or, on computers, a small menu of WhatsApp, Facebook, X, Telegram, LinkedIn, email and copy link
  function shareMenu(b, url, title) {
    var old = document.getElementById('atShareMenu'); if (old) { old.remove(); if (old._for === b) return; }
    var t = encodeURIComponent(title), u = encodeURIComponent(url), tu = encodeURIComponent(title + ' ' + url);
    var opts = [['🟢', 'WhatsApp', 'https://wa.me/?text=' + tu], ['📘', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u], ['✖️', 'X (Twitter)', 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u],
      ['✈️', 'Telegram', 'https://t.me/share/url?url=' + u + '&text=' + t], ['💼', 'LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + u], ['✉️', 'Email', 'mailto:?subject=' + t + '&body=' + tu]];
    var m = document.createElement('div'); m.id = 'atShareMenu'; m._for = b; m.setAttribute('role', 'menu');
    m.style.cssText = 'position:absolute;z-index:9999;background:#fff;border:1px solid #E5E7EB;border-radius:14px;box-shadow:0 12px 32px rgba(15,30,54,.18);padding:6px;min-width:210px;font:inherit';
    m.innerHTML = opts.map(function (o) { return '<a role="menuitem" href="' + o[2] + '" target="_blank" rel="noopener" style="display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:10px;color:#0F1E36;text-decoration:none;font-weight:700;font-size:15px">' + o[0] + ' ' + o[1] + '</a>'; }).join('') +
      '<button type="button" data-atcopy style="display:flex;gap:10px;align-items:center;width:100%;padding:9px 12px;border:0;background:none;border-radius:10px;color:#0F1E36;font:inherit;font-weight:700;font-size:15px;cursor:pointer;text-align:left">🔗 Copy link</button>';
    document.body.appendChild(m);
    var r = b.getBoundingClientRect(), left = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - m.offsetWidth - 10);
    m.style.left = Math.max(10, left) + 'px'; m.style.top = (window.scrollY + r.bottom + 6) + 'px';
    Array.prototype.forEach.call(m.querySelectorAll('a'), function (a) { a.onmouseenter = function () { a.style.background = '#F3F4F6'; }; a.onmouseleave = function () { a.style.background = ''; }; a.onclick = function () { setTimeout(function () { m.remove(); }, 50); }; });
    m.querySelector('[data-atcopy]').onclick = function () { var btn = this, ok = function () { btn.textContent = '✅ Link copied'; setTimeout(function () { m.remove(); }, 900); };
      try { navigator.clipboard.writeText(url).then(ok, function () { window.prompt('Copy this link:', url); m.remove(); }); } catch (x) { window.prompt('Copy this link:', url); m.remove(); } };
    setTimeout(function () { document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }); }, 0);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-atshare]'); if (!b) return;
    e.preventDefault();
    var url = b.getAttribute('data-url') || location.href, title = b.getAttribute('data-title') || document.title;
    if (navigator.share && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) { navigator.share({ title: title, text: title, url: url }).catch(function () {}); return; }
    shareMenu(b, url, title);
  });
  function start() {
    document.querySelectorAll('.atcm[data-slug]').forEach(mount);
    document.querySelectorAll('[data-atsave]').forEach(paint); counts();
    var sv = document.getElementById('atSavedList'); if (sv) savedPage(sv);
  }
  window.atComments = { mount: mount };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
