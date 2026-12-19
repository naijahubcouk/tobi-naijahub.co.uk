/*
 * Auntie Tobi HQ — ✍️ Fresh opening. Any button with data-fresh="<post id>" opens a box that suggests a new,
 * creative first paragraph for that article or news story (one of 10 opening styles). Nothing changes until you press Keep.
 * HQ calls HQOpen.init({ api, toast, esc, sheet }) once.
 */
(function () {
  'use strict';
  var X = null;
  var STYLE = { scene: '🎬 A scene', question: '❓ The reader’s question', fact: '💡 A surprising fact', proverb: '🗣️ A Nigerian proverb', bold: '✅ A bold answer', myth: '🚫 Myth, then truth', compare: '🇳🇬🇬🇧 Back home vs here', dialogue: '💬 Everyday talk', warning: '⚠️ Before you…', numbers: '🔢 Things to know' };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function refresh() {   // redraw whichever page you're on (SEO Blog / UK News / Publish to App)
    var v = (location.hash || '').slice(1), n = v && document.querySelector('[data-nav="' + v + '"]');
    if (n) n.click();
  }
  async function open(id) {
    var s = X.sheet('<h3 style="margin-top:0">✍️ Fresh opening</h3><p class="muted" id="foMsg">Auntie Tobi is writing a new opening…</p><div id="foBody"></div>');
    var body = s.querySelector('#foBody'), msg = s.querySelector('#foMsg'), cur = null;
    async function next() {
      msg.textContent = 'Auntie Tobi is writing a new opening…'; body.style.opacity = '.5';
      try { cur = await X.api('art-opening', { id: id }); }
      catch (e) { msg.textContent = e.message; body.style.opacity = ''; return; }
      body.style.opacity = '';
      msg.innerHTML = 'Only the first paragraph changes — the rest of the article stays exactly as it is. You can edit the new one before keeping it.';
      body.innerHTML =
        '<div style="font-size:12.5px;font-weight:800;color:#6B7280;margin:4px 0">NOW</div><div style="background:#F8FAFC;border:1px solid #E5E7EB;border-radius:10px;padding:10px 12px;color:#6B7280;line-height:1.5">' + esc(cur.old) + '</div>' +
        '<div style="font-size:12.5px;font-weight:800;color:#057A44;margin:12px 0 4px">NEW · ' + esc(STYLE[cur.style] || cur.style) + '</div><textarea id="foNew" rows="5" style="width:100%;line-height:1.5">' + esc(cur.fresh) + '</textarea>' +
        '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="foKeep">✅ Keep this opening</button><button class="btn ghost" id="foAgain">🔄 Try another</button><button class="btn ghost" id="foX">Cancel</button></div>';
      s.querySelector('#foAgain').onclick = next;
      s.querySelector('#foX').onclick = function () { s.remove(); };
      s.querySelector('#foKeep').onclick = async function () {
        var b = this; b.disabled = true; b.textContent = 'Saving…';
        try { await X.api('art-opening', { id: id, keep: true, text: s.querySelector('#foNew').value }); s.remove(); X.toast('✍️ New opening saved'); refresh(); }
        catch (e) { X.toast(e.message); b.disabled = false; b.textContent = '✅ Keep this opening'; }
      };
    }
    next();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-fresh]'); if (!b || !X) return;
    e.preventDefault(); open(b.getAttribute('data-fresh'));
  });
  window.HQOpen = { init: function (x) { X = x; }, btn: function (id, cls) { return '<button class="' + (cls || 'btn ghost') + '" type="button" data-fresh="' + id + '" title="Rewrite just the first paragraph in a fresh, creative way">✍️ Fresh opening</button>'; } };
})();
