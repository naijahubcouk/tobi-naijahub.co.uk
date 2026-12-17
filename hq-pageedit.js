/*
 * Auntie Tobi HQ — ✏️ Edit a page.
 * Paste a page link (e.g. auntietobi.co.uk/business-club), change any of its words, and save.
 * Only the words change — never the layout, links, buttons or code. Saving updates the page file and it goes live in a minute or two.
 * "Undo last save" puts the page back exactly how it was.
 * HQ calls HQPage.init({ api, sheet, toast, esc }) once, then HQPage.view() for the #pages page.
 */
(function () {
  'use strict';
  var X = null, P = null, VAL = [], Q = '', ONLY = false, LINK = '', POLL = null;
  var QUICK = [];   // the page list above the link box has every page now
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return X.esc(s); }
  function recent() { try { return JSON.parse(localStorage.getItem('hq_pe_recent') || '[]'); } catch (e) { return []; } }
  function remember(link) { try { var r = recent().filter(function (x) { return x !== link; }); r.unshift(link); localStorage.setItem('hq_pe_recent', JSON.stringify(r.slice(0, 6))); } catch (e) {} }
  function path(link) { var s = String(link || '').trim().replace(/^https?:\/\//i, '').replace(/^[^/]*auntietobi\.co\.uk/i, ''); return '/' + s.replace(/^\/+/, ''); }
  function changed() { return P ? P.segs.map(function (s, i) { return VAL[i] !== s.t ? i : -1; }).filter(function (i) { return i >= 0; }) : []; }

  function view() {
    $('#ttl').textContent = 'Edit a page';
    $('#topRight').innerHTML = '';
    if (P) return draw();
    var chips = QUICK.map(function (q) { return [q[0], q[1]]; });
    recent().forEach(function (r) { if (!chips.some(function (c) { return c[1] === path(r); })) chips.push([path(r).slice(1), path(r)]); });
    // 📄 every page of the website, in groups — ✏️ opens the right editor, 👁️ opens the page
    var G = [
      ['⭐ Main pages', [['🏠 Home page', '/home', 'home', 'Every word, sections on/off and order, the banner picture'], ['📋 Businesses & directory', '/directory/all', 'web', 'Banner, adverts, Featured, filters, design — in 🌐 Website'], ['📰 Articles & news', '/articles', 'app', 'Write and edit articles — in 📣 Publish to App & Website'], ['🛍️ Marketplace', '/marketplace', 'page']]],
      ['💼 For businesses', [['➕ Add your Business', '/add-business', 'page'], ['🤝 Business Club', '/business-club', 'page'], ['⭐ Featured Businesses', '/featured-businesses', 'page'], ['📣 Business Promotion', '/business-promotion', 'page'], ['🎟️ Event Promotion', '/event-promotion', 'page'], ['👥 Group Advertising', '/group-advertising', 'page'], ['📜 Group Advertising Policy', '/group-advertising-policy', 'page']]],
      ['💚 Community', [['📧 Sunday Update', '/sunday-update', 'page'], ['🎉 Celebration cards', '/cards', 'page'], ['📅 Add an event', '/add-event', 'page']]]
    ];
    var pages = '<div class="card" style="max-width:980px;margin-bottom:14px"><h3 style="margin:0 0 4px">📄 Your website pages</h3><p class="muted" style="margin:0 0 12px">Press ✏️ Edit to change a page, or 👁️ View to see it as visitors do.</p>' +
      G.map(function (g) {
        return '<div style="margin-top:12px"><b style="font-size:13px;color:#64748B;text-transform:uppercase;letter-spacing:.05em">' + esc(g[0]) + '</b><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px;margin-top:8px">' +
          g[1].map(function (p) {
            return '<div style="display:flex;gap:8px;align-items:center;border:1px solid #E2E8F0;border-radius:12px;padding:10px 12px;background:#fff"><div style="flex:1;min-width:0"><b style="font-size:14.5px">' + esc(p[0]) + '</b>' + (p[3] ? '<div class="muted" style="font-size:12px;line-height:1.35">' + esc(p[3]) + '</div>' : '<div class="muted" style="font-size:12px">auntietobi.co.uk' + esc(p[1]) + '</div>') + '</div>' +
              '<button class="btn primary sm" data-pe-ed="' + esc(p[2]) + '" data-pe-p="' + esc(p[1]) + '">✏️ Edit</button><a class="btn ghost sm" href="' + esc(p[1]) + '" target="_blank" rel="noopener" title="View">👁️</a></div>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
    $('#view').innerHTML = pages + '<div class="card" style="max-width:980px">' +
      '<h3 style="margin:0 0 4px">✏️ Another page? Paste its link</h3>' +
      '<p class="muted" style="margin:0 0 12px">Paste the link of any page on auntietobi.co.uk. You’ll see all its text in boxes — change what you like and save. Only the words change; the layout, buttons, links and payment stay exactly as they are. It goes live in a minute or two.</p>' +
      '<div class="row" style="gap:8px"><input id="peLink" placeholder="e.g. auntietobi.co.uk/business-club" style="flex:1;min-width:220px" value="' + esc(LINK) + '"><button class="btn primary" id="peOpen">Open</button></div>' +
      '<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">' + chips.map(function (c) { return '<button class="btn ghost sm" data-pq="' + esc(c[1]) + '">' + esc(c[0]) + '</button>'; }).join('') + '</div>' +
      '<div id="peErr"></div></div>';
    var go = function () { open($('#peLink').value); };
    $('#peOpen').onclick = go;
    $('#peLink').onkeydown = function (e) { if (e.key === 'Enter') go(); };
    $$('[data-pq]').forEach(function (b) { b.onclick = function () { $('#peLink').value = b.dataset.pq; go(); }; });
    $$('[data-pe-ed]').forEach(function (b) {
      b.onclick = function () {
        var k = b.dataset.peEd, p = b.dataset.pePath || b.dataset.peP;
        if (k === 'home') { if (window.HQHome) window.HQHome.open(view); else X.toast('Reload HQ and try again'); return; }
        if (k === 'web' || k === 'app') { var n = document.querySelector('.side-nav [data-nav="' + k + '"]'); if (n) n.click(); return; }
        $('#peLink').value = p; go();
      };
    });
  }
  function open(link) {
    link = String(link || '').trim(); if (!link) return X.toast('Paste the page link first');
    LINK = link;
    $('#peErr').innerHTML = '<div class="muted" style="margin-top:10px">Opening the page…</div>';
    X.api('pe-load', { page: link }).then(function (r) {
      P = r; P.link = path(link); VAL = r.segs.map(function (s) { return s.t; }); Q = ''; ONLY = false; remember(link); draw();
    }).catch(function (e) { $('#peErr').innerHTML = '<div class="err" style="margin-top:10px">' + esc(e.message || 'Couldn’t open that page.') + '</div>'; });
  }

  // the page itself, with each piece of text marked so we can update it as you type
  function previewHtml() {
    var h = P.html, out = '', last = 0;
    P.segs.forEach(function (s, i) {
      if (!s.w) return;
      out += h.slice(last, s.s) + '<span data-pe="' + i + '">' + h.slice(s.s, s.e) + '</span>'; last = s.e;
    });
    out += h.slice(last);
    out = out.replace(/<script[^>]*googletagmanager[^>]*>\s*<\/script>/gi, '');   // no page views counted from HQ
    var head = '<base href="' + location.origin + '/"><style>[data-pe]{cursor:pointer}[data-pe].pe-hi{outline:3px solid #E1251B;outline-offset:2px;background:#FFF3A0;border-radius:3px}</style>';
    return /<head[^>]*>/i.test(out) ? out.replace(/<head[^>]*>/i, function (m) { return m + head; }) : head + out;
  }
  function frameDoc() { var f = $('#peFrame'); try { return f && f.contentDocument; } catch (e) { return null; } }
  function hi(i, scroll) {
    var d = frameDoc(); if (!d) return;
    $$('.pe-hi', d).forEach(function (x) { x.classList.remove('pe-hi'); });
    var el = d.querySelector('[data-pe="' + i + '"]');
    if (el) { el.classList.add('pe-hi'); if (scroll) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }

  function rows() {
    var q = Q.trim().toLowerCase(), n = 0;
    var html = P.segs.map(function (s, i) {
      if (ONLY && VAL[i] === s.t) return '';
      if (q && (VAL[i] + ' ' + s.t).toLowerCase().indexOf(q) < 0) return '';
      n++;
      var ch = VAL[i] !== s.t;
      return '<div class="pe-row' + (ch ? ' ch' : '') + '" data-r="' + i + '"><div class="pe-k">' + esc(s.k) + (ch ? ' · <b style="color:#126B40">changed</b> <button class="pe-undo1" data-u="' + i + '">put back</button>' : '') + (s.w ? '' : ' <span class="muted">(not shown on the page itself)</span>') + '</div>' +
        '<textarea data-i="' + i + '" rows="1">' + esc(VAL[i]) + '</textarea></div>';
    }).join('');
    return n ? html : '<div class="muted" style="padding:12px">No text matches.</div>';
  }
  function draw() {
    clearInterval(POLL);
    var n = changed().length;
    $('#topRight').innerHTML = '<a class="btn ghost" href="' + esc(P.link) + '" target="_blank" rel="noopener">👀 Open live page</a>';
    $('#view').innerHTML = '<style>' +
      '.pe-wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}' +
      '.pe-prev{position:sticky;top:10px;height:calc(100vh - 120px);border:1px solid #E6E1D3;border-radius:14px;overflow:hidden;background:#fff}' +
      '.pe-prev iframe{width:100%;height:100%;border:0;display:block}' +
      '.pe-row{border-left:4px solid transparent;padding:6px 0 8px 10px;border-bottom:1px solid #F0ECE2}.pe-row.ch{border-left-color:#1F8A55;background:#F3FAF6}' +
      '.pe-k{font-size:12px;color:#7B8794;font-weight:700;margin-bottom:3px}.pe-row textarea{width:100%;resize:vertical;font:inherit;font-size:15px;line-height:1.4;padding:7px 9px;border-radius:9px;border:1px solid #DDD6C6;box-sizing:border-box}' +
      '.pe-undo1{border:0;background:none;color:#B42318;font-weight:700;cursor:pointer;font-size:12px;padding:0 4px}' +
      '.pe-bar{position:sticky;top:0;z-index:3;background:#FBF8F1;padding:10px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center}' +
      '@media(max-width:900px){.pe-wrap{grid-template-columns:1fr}.pe-prev{position:relative;top:0;height:46vh;order:-1}}' +
      '</style>' +
      '<div class="card" style="padding:12px 14px;margin-bottom:12px"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">' +
      '<b>✏️ ' + esc(P.link) + '</b><span class="muted" style="font-size:13px">' + P.segs.length + ' pieces of text · tap any text in the preview to jump to its box</span>' +
      '<span style="flex:1"></span><button class="btn ghost sm" id="peOther">Edit another page</button>' +
      (P.undo ? '<button class="btn ghost sm" id="peUndo">↩️ Undo last save</button>' : '') + '</div>' +
      '<div id="peLive"></div></div>' +
      '<div class="pe-wrap"><div><div class="pe-bar"><input id="peQ" placeholder="🔎 Find text, e.g. £50" style="flex:1;min-width:160px" value="' + esc(Q) + '">' +
      '<label style="display:flex;gap:6px;align-items:center;font-size:13px;font-weight:600"><input type="checkbox" id="peOnly" style="width:auto"' + (ONLY ? ' checked' : '') + '> Only changed</label>' +
      '<button class="btn primary" id="peSave"' + (n ? '' : ' disabled') + '>💾 Save' + (n ? ' ' + n + ' change' + (n === 1 ? '' : 's') : '') + '</button></div>' +
      '<div id="peRows">' + rows() + '</div></div>' +
      '<div class="pe-prev"><iframe id="peFrame" title="Page preview" sandbox="allow-scripts allow-same-origin"></iframe></div></div>';
    var f = $('#peFrame');
    f.onload = function () {
      var d = frameDoc(); if (!d) return;
      d.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('[data-pe]'); if (!el) return;
        e.preventDefault(); e.stopPropagation();
        var i = el.dataset.pe; if (ONLY || Q) { ONLY = false; Q = ''; $('#peQ').value = ''; $('#peOnly').checked = false; $('#peRows').innerHTML = rows(); bindRows(); }
        var t = $('textarea[data-i="' + i + '"]'); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.focus({ preventScroll: true }); hi(i, false); }
      }, true);
      changed().forEach(function (i) { var el = d.querySelector('[data-pe="' + i + '"]'); if (el) el.textContent = VAL[i]; });
    };
    f.srcdoc = previewHtml();
    $('#peQ').oninput = function () { Q = this.value; $('#peRows').innerHTML = rows(); bindRows(); };
    $('#peOnly').onchange = function () { ONLY = this.checked; $('#peRows').innerHTML = rows(); bindRows(); };
    $('#peSave').onclick = confirmSave;
    $('#peOther').onclick = function () { if (changed().length && !confirm('You have changes that aren’t saved. Leave them?')) return; P = null; view(); };
    if ($('#peUndo')) $('#peUndo').onclick = confirmUndo;
    bindRows();
  }
  function saveBtn() { var n = changed().length, b = $('#peSave'); if (!b) return; b.disabled = !n; b.textContent = '💾 Save' + (n ? ' ' + n + ' change' + (n === 1 ? '' : 's') : ''); }
  function bindRows() {
    $$('#peRows textarea').forEach(function (t) {
      var i = +t.dataset.i;
      var fit = function () { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }; fit();
      t.onfocus = function () { hi(i, true); };
      t.oninput = function () {
        VAL[i] = t.value; fit();
        var d = frameDoc(), el = d && d.querySelector('[data-pe="' + i + '"]'); if (el) el.textContent = t.value;
        var row = t.closest('.pe-row'), ch = VAL[i] !== P.segs[i].t;
        if (row.classList.contains('ch') !== ch) { row.classList.toggle('ch', ch); var k = row.querySelector('.pe-k'); k.innerHTML = esc(P.segs[i].k) + (ch ? ' · <b style="color:#126B40">changed</b> <button class="pe-undo1" data-u="' + i + '">put back</button>' : ''); bindUndo1(row); }
        saveBtn();
      };
    });
    $$('#peRows .pe-row').forEach(bindUndo1);
  }
  function bindUndo1(row) {
    var b = row.querySelector('[data-u]'); if (!b) return;
    b.onclick = function () { var i = +b.dataset.u, t = row.querySelector('textarea'); t.value = P.segs[i].t; t.oninput(); };
  }

  function confirmSave() {
    var ch = changed(); if (!ch.length) return;
    var empty = ch.filter(function (i) { return !VAL[i].trim(); });
    if (empty.length) return X.toast('A box can’t be left empty — put some text back in it');
    var s = X.sheet('<h3 style="margin-top:0">💾 Save ' + ch.length + ' change' + (ch.length === 1 ? '' : 's') + ' to ' + esc(P.link) + '?</h3>' +
      '<div style="max-height:50vh;overflow:auto">' + ch.map(function (i) {
        return '<div style="border-bottom:1px solid #EEE9DD;padding:8px 0"><div class="muted" style="font-size:12px;font-weight:700">' + esc(P.segs[i].k) + '</div>' +
          '<div style="color:#B42318;text-decoration:line-through">' + esc(P.segs[i].t) + '</div><div style="color:#126B40;font-weight:600">' + esc(VAL[i]) + '</div></div>';
      }).join('') + '</div>' +
      '<p class="muted" style="font-size:13px">It goes live in about 1–2 minutes. You can undo it afterwards.</p>' +
      '<div class="row" style="gap:8px"><button class="btn primary" id="peYes">Save and put live</button><button class="btn ghost" id="peNo">Cancel</button></div>');
    $('#peNo', s).onclick = function () { s.remove(); };
    $('#peYes', s).onclick = function () {
      var b = this; b.disabled = true; b.textContent = 'Saving…';
      var edits = ch.map(function (i) { return { i: i, from: P.segs[i].t, to: VAL[i] }; });
      X.api('pe-save', { file: P.file, sha: P.sha, edits: edits }).then(function (r) {
        s.remove();
        var watch = VAL[ch[0]];
        X.toast('💾 Saved — going live in a minute or two');
        // fresh copy of the page file (new positions for every piece of text), then watch the live page
        X.api('pe-load', { page: LINK }).then(function (n) { var link = P.link; P = n; P.link = link; VAL = n.segs.map(function (x) { return x.t; }); draw(); live(watch); })
          .catch(function () { ch.forEach(function (i) { P.segs[i].t = VAL[i]; }); P.sha = r.sha; P.undo = { at: new Date().toISOString() }; draw(); live(watch); });
      }).catch(function (e) { b.disabled = false; b.textContent = 'Save and put live'; X.toast(e.message || 'Couldn’t save — try again'); });
    };
  }
  // check the live page until the new words show
  function live(text) {
    var box = $('#peLive'); if (!box) return;
    var norm = function (s) { return String(s).replace(/\s+/g, ' ').trim(); }, want = norm(text).slice(0, 60), n = 0;
    box.innerHTML = '<div style="margin-top:8px;font-size:14px">⏳ Going live… (usually 1–2 minutes)</div>';
    clearInterval(POLL);
    POLL = setInterval(function () {
      if (++n > 24) { clearInterval(POLL); box.innerHTML = '<div style="margin-top:8px;font-size:14px">🕒 Saved. It’s taking longer than usual to go live — check the page again in a few minutes.</div>'; return; }
      fetch(P.link + (P.link.indexOf('?') < 0 ? '?' : '&') + 'hqv=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (h) {
        var d = new DOMParser().parseFromString(h, 'text/html');
        var all = norm((d.title || '') + ' ' + (d.body ? d.body.textContent : '') + ' ' + ((d.querySelector('meta[name="description"]') || {}).content || ''));
        if (all.indexOf(want) >= 0) { clearInterval(POLL); box.innerHTML = '<div style="margin-top:8px;font-size:14px;color:#126B40;font-weight:700">✅ Live now — <a href="' + esc(P.link) + '" target="_blank" rel="noopener">open the page</a></div>'; }
      }).catch(function () {});
    }, 10000);
  }

  function confirmUndo() {
    var s = X.sheet('<h3 style="margin-top:0">↩️ Undo the last save on ' + esc(P.link) + '?</h3><p>The page goes back exactly to how it was before that save. Any changes you haven’t saved yet will be lost.</p>' +
      '<div class="row" style="gap:8px"><button class="btn primary" id="peYes">Undo it</button><button class="btn ghost" id="peNo">Cancel</button></div>');
    $('#peNo', s).onclick = function () { s.remove(); };
    $('#peYes', s).onclick = function () {
      var b = this; b.disabled = true; b.textContent = 'Undoing…';
      X.api('pe-undo', { file: P.file }).then(function () {
        s.remove(); X.toast('↩️ Undone — the old version goes live in a minute or two');
        var link = LINK; P = null; view(); setTimeout(function () { open(link); }, 50);
      }).catch(function (e) { b.disabled = false; b.textContent = 'Undo it'; X.toast(e.message || 'Couldn’t undo'); });
    };
  }

  function init(x) { X = x; }
  window.HQPage = { init: init, view: view };
})();
