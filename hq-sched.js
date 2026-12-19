/*
 * Auntie Tobi HQ — 🗓️ Scheduled blog posts (SEO Blog + UK News drafts).
 * Buttons with data-psact="set|edit|now|off|spread" (plus data-id, data-kind="seo|news", data-app="1|0") open a small box
 * or act straight away; the page is then redrawn. HQ calls HQSched.init({ api, toast, esc }) once.
 */
(function () {
  'use strict';
  var X = null;
  function esc(s) { return X ? X.esc(s == null ? '' : String(s)) : String(s || ''); }
  function when(at) {
    var d = new Date(at);
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Europe/London' }) + ', ' +
      d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' }).replace(' ', '').toLowerCase();
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function localValue(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function tomorrow8() { var d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d; }
  function refresh() { var v = (location.hash || '').slice(1), n = v && document.querySelector('[data-nav="' + v + '"]'); if (n) n.click(); }
  function sheet(html) {
    var s = document.createElement('div'); s.className = 'scrim'; s.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' + html + '</div>';
    s.addEventListener('click', function (e) { if (e.target === s) s.remove(); }); document.body.appendChild(s); return s;
  }
  var whereSel = function (app) { return '<select id="psW" style="width:100%"><option value="1"' + (app ? ' selected' : '') + '>🌐📱 Website + app</option><option value="0"' + (app ? '' : ' selected') + '>🌐 Website only</option></select>'; };

  function setBox(id, kind, app, at) {
    var s = sheet('<h3 style="margin-top:0">🗓️ Schedule this blog</h3><p class="muted" style="margin-top:0">It goes live by itself at this time (UK time), within 5 minutes — exactly as if you pressed ✅ Publish. If you edit it before then, press 💾 Save so the new version goes out.</p>' +
      '<label style="font-weight:800">Date and time</label><input type="datetime-local" id="psAt" value="' + localValue(at ? new Date(at) : tomorrow8()) + '" min="' + localValue(new Date()) + '" style="width:100%;margin:4px 0 10px">' +
      '<label style="font-weight:800">Where</label>' + whereSel(app) +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" id="psOk">🗓️ Schedule</button><button class="btn ghost" id="psX">Cancel</button></div>');
    s.querySelector('#psX').onclick = function () { s.remove(); };
    s.querySelector('#psOk').onclick = async function () {
      var v = s.querySelector('#psAt').value; if (!v) { X.toast('Pick a date and time'); return; }
      var t = new Date(v); if (t < new Date()) { X.toast('Pick a time in the future'); return; }
      var b = this; b.disabled = true; b.textContent = 'Saving…';
      try { await X.api('ps-set', { id: id, kind: kind, at: t.toISOString(), app: s.querySelector('#psW').value === '1' }); s.remove(); X.toast('🗓️ Scheduled for ' + when(t.toISOString())); refresh(); }
      catch (e) { X.toast(e.message); b.disabled = false; b.textContent = '🗓️ Schedule'; }
    };
  }
  function spreadBox(kind, ids, n) {
    var d = tomorrow8();
    var s = sheet('<h3 style="margin-top:0">📅 Spread them out</h3><p class="muted" style="margin-top:0">Schedules ' + (n === 1 ? 'the waiting draft' : 'all ' + n + ' waiting drafts') + ' <b>one a day</b>, in the order shown, at the same time each day. Days that already have a scheduled ' + (kind === 'news' ? 'news story' : 'blog') + ' are skipped. You can still change or unschedule any of them.</p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label style="font-weight:800">Starting</label><input type="date" id="psD" value="' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '" style="width:100%"></div>' +
      '<div><label style="font-weight:800">Every day at</label><input type="time" id="psT" value="08:00" style="width:100%"></div></div>' +
      '<label style="font-weight:800;display:block;margin-top:10px">Where</label>' + whereSel(kind === 'news') +
      '<div class="row" style="gap:8px;margin-top:14px"><button class="btn primary" id="psOk">📅 Schedule one a day</button><button class="btn ghost" id="psX">Cancel</button></div>');
    s.querySelector('#psX').onclick = function () { s.remove(); };
    s.querySelector('#psOk').onclick = async function () {
      var b = this; b.disabled = true; b.textContent = 'Scheduling…';
      try {
        var r = await X.api('ps-spread', { kind: kind, ids: ids, day: s.querySelector('#psD').value, time: s.querySelector('#psT').value, app: s.querySelector('#psW').value === '1' });
        s.remove(); var sp = r.spread || {}; X.toast('📅 ' + sp.scheduled + ' scheduled — ' + when(sp.first) + (sp.scheduled > 1 ? ' to ' + when(sp.last) : '')); refresh();
      } catch (e) { X.toast(e.message); b.disabled = false; b.textContent = '📅 Schedule one a day'; }
    };
  }
  document.addEventListener('click', async function (e) {
    var b = e.target.closest && e.target.closest('[data-psact]'); if (!b || !X) return;
    e.preventDefault();
    var a = b.dataset.psact, id = b.dataset.id, kind = b.dataset.kind === 'news' ? 'news' : 'seo', app = b.dataset.app === '1';
    var ws = id && document.querySelector('[data-where="' + id + '"],[data-nwhere="' + id + '"]'); if (ws && a === 'set') app = ws.value === '1';   // the page's Website / app choice
    if (a === 'set' || a === 'edit') return setBox(id, kind, app, b.dataset.at);
    if (a === 'spread') return spreadBox(kind, String(b.dataset.ids || '').split(',').filter(Boolean), +b.dataset.n || 0);
    if (a === 'off') { try { await X.api('ps-unset', { id: id, kind: kind }); X.toast('Unscheduled — it’s back in Waiting for your approval'); refresh(); } catch (err) { X.toast(err.message); } return; }
    if (a === 'now') { if (!confirm('Publish this now instead of waiting?')) return; b.disabled = true; try { await X.api('ps-now', { id: id, kind: kind }); X.toast('✅ Published'); refresh(); } catch (err) { X.toast(err.message); b.disabled = false; } }
  });
  // the buttons each page puts on a draft: Schedule, or (when scheduled) its time with Change / Publish now / Unschedule
  function btns(id, kind, sc, app, cls) {
    cls = cls || 'btn ghost';
    if (!sc) return '<button class="' + cls + '" type="button" data-psact="set" data-id="' + id + '" data-kind="' + kind + '" data-app="' + (app ? 1 : 0) + '">🗓️ Schedule</button>';
    return '<span class="pspill" style="display:inline-flex;align-items:center;gap:4px;background:#EEF2FF;color:#3730A3;border:1px solid #C7D2FE;font-weight:800;font-size:13px;border-radius:999px;padding:5px 11px">🗓️ ' + esc(when(sc.at)) + ' · ' + (sc.app ? '🌐📱' : '🌐') + '</span>' +
      '<button class="' + cls + '" type="button" data-psact="edit" data-id="' + id + '" data-kind="' + kind + '" data-app="' + (sc.app ? 1 : 0) + '" data-at="' + esc(sc.at) + '">Change time</button>' +
      '<button class="' + cls + '" type="button" data-psact="now" data-id="' + id + '" data-kind="' + kind + '">Publish now</button>' +
      '<button class="' + cls + '" type="button" data-psact="off" data-id="' + id + '" data-kind="' + kind + '">Unschedule</button>';
  }
  function spreadBtn(kind, ids) { return ids.length ? '<button class="btn ghost" type="button" data-psact="spread" data-kind="' + kind + '" data-ids="' + ids.join(',') + '" data-n="' + ids.length + '">📅 Spread them out (one a day)</button>' : ''; }
  function failed(list) { return (list || []).length ? '<div class="err" style="margin:8px 0">⚠️ ' + list.map(function (f) { return esc(f.title || 'A scheduled blog') + ' didn’t publish at ' + esc(when(f.at)) + ': ' + esc(f.err); }).join('<br>') + '</div>' : ''; }
  window.HQSched = { init: function (x) { X = x; }, when: when, btns: btns, spreadBtn: spreadBtn, failed: failed };
})();
