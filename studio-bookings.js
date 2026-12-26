/*
 * Auntie Tobi Business Studio — 📅 Bookings.
 * Services, opening hours, a diary of appointments, customers, and the business's booking link
 * (booking.auntietobi.co.uk/<name>). No payments — just bookings, emails and one-tap WhatsApp messages.
 * Free plan: 2 bookings to try it. Business Club / Business Studio Plus: 100 a month.
 *   StudioBookings.show({ api, app, esc, toast, setChrome, back, qrCard, saveImage })
 */
(function () {
  'use strict';
  var C = null, O = null, VIEW = 'upcoming', LIST = null;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return C.esc(s); }
  function api(a, p) { return C.api('studio-extras', a, p || {}); }
  function niceDate(d, short) { return new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', short ? { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' } : { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); }
  function niceTime(t) { if (!t) return ''; var p = String(t).split(':'), h = +p[0], m = +p[1]; return (h % 12 || 12) + (m ? ':' + p[1] : '') + (h < 12 ? 'am' : 'pm'); }
  function dur(m) { if (!m) return ''; var h = Math.floor(m / 60), r = m % 60; return (h ? h + ' hr' + (h > 1 ? 's' : '') : '') + (h && r ? ' ' : '') + (r ? r + ' min' : ''); }
  function addDays(d, n) { var x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function wa(phone, text) { var n = String(phone || '').replace(/\D/g, ''); if (n.indexOf('0') === 0) n = '44' + n.slice(1); return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text); }
  function sheet(html) {
    var s = document.createElement('div'); s.className = 'scrim';
    s.innerHTML = '<div class="sheet stack" role="dialog" aria-modal="true" style="max-height:90vh;overflow:auto">' + html + '</div>';
    document.body.appendChild(s); s.addEventListener('click', function (e) { if (e.target === s) s.remove(); });
    return s;
  }
  var CSS = '<style>.bk-st{display:inline-block;font-size:12.5px;font-weight:700;border-radius:999px;padding:2px 9px;background:#ECEDF0;color:#3E4C59}.bk-st.booked{background:#E3F4EA;color:#05663A}.bk-st.pending{background:#FFF1C9;color:#7A5300}.bk-st.cancelled,.bk-st.declined{background:#F3F4F6;color:#7B8794}.bk-st.noshow{background:#FDE8E1;color:#9A3412}.bk-st.done{background:#E6EEF8;color:#1F4F8F}' +
    '.bk-ap{display:flex;gap:12px;align-items:flex-start}.bk-tm{min-width:64px;font-weight:800;font-size:15px}.bk-tm small{display:block;font-weight:500;color:#7B8794;font-size:12.5px}.bk-day{font-size:13px;font-weight:800;color:#7B8794;text-transform:uppercase;letter-spacing:.4px;margin:18px 0 8px}' +
    '.bk-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.bk-acts .btn{min-height:0;padding:7px 11px;font-size:13.5px}.bk-link{word-break:break-all;font-weight:700;color:#05663A}.bk-hr{display:grid;grid-template-columns:92px 1fr;gap:8px;align-items:center;margin:6px 0}.bk-hr input[type=time]{padding:8px;font-size:15px}' +
    '.bk-svc{border:1px solid #E6E1D3;border-radius:12px;padding:10px 12px;margin-bottom:10px;background:#fff}.bk-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.bk-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}.bk-times button{padding:9px 0;border-radius:10px;border:1.5px solid #E6E1D3;background:#fff;font-weight:700}.bk-times button[aria-pressed=true]{background:#0F1E36;color:#fff;border-color:#0F1E36}</style>';

  function show(ctx) { C = ctx; home(); }
  function usageLine(u) { return u.unlimited ? u.used + ' bookings this month · unlimited' : u.paid ? u.used + ' of ' + u.limit + ' bookings used this month' : 'Free trial: ' + u.used + ' of ' + u.limit + ' bookings used'; }
  function day(iso) { return iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
  // 📅 Your plan: free trial (2) · Bookings 100 (£10/yr, 100 a month) · Unlimited (£20/yr)
  function planCard() {
    var u = O.usage, P = {}; (O.plans || []).forEach(function (p) { P[p.id] = p; });
    var name = u.plan === 'unl' ? 'Business Studio-Booking Unlimited' : u.plan === '100' ? 'Business Studio-Booking 100' : 'Free trial';
    var buy = function (id, primary) { var p = P[id]; return p ? '<button class="btn small ' + (primary ? 'primary' : 'ghost') + '" data-buy="' + id + '">' + esc(p.name) + ' · ' + esc(p.price) + '</button>' : ''; };
    var acts = '';
    if (u.plan === 'free') acts = buy('100', true) + buy('unl', false);
    else if (u.source === 'stripe') acts = (u.plan === '100' ? '<button class="btn small primary" data-chg="unl">Switch to Unlimited · £20 a year</button>' : '<button class="btn small ghost" data-chg="100">Switch to Business Studio-Booking 100 · £10 a year</button>') +
      (u.cancelAtPeriodEnd ? '<button class="btn small ghost" data-renew="1">Turn renewal back on</button>' : '<button class="btn small ghost" data-renew="0">Cancel renewal</button>');
    var info = u.source === 'grant' ? 'Given to you by Auntie Tobi until ' + day(u.grantUntil) : u.source === 'stripe' ? (u.cancelAtPeriodEnd ? 'Ends on ' + day(u.renews) + ' — it won’t renew' : 'Renews on ' + day(u.renews) + ' · we’ll remind you before') : '2 bookings to try it, then choose a plan.';
    return '<div class="card stack" id="bkPlan" style="margin-top:12px"><div class="row" style="justify-content:space-between;gap:8px;align-items:center"><b>📅 Your plan: ' + esc(name) + '</b>' + (u.plan !== 'free' ? '<span class="bk-st booked">Active</span>' : '') + '</div>' +
      '<div class="hint" style="margin:0">' + esc(usageLine(u)) + ' · ' + esc(info) + '</div>' +
      (u.plan === 'free' ? '<div class="hint" style="margin:0"><b>Business Studio-Booking 100</b> — £10 a year, 100 bookings a month · <b>Unlimited</b> — £20 a year, no limit. Renews yearly, cancel any time.</div>' : '') +
      (acts && O.billing !== false ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + acts + '</div>' : '') + '</div>';
  }
  function bindPlan() {
    $$('[data-buy]').forEach(function (b) { b.onclick = async function () { b.disabled = true; try { var r = await api('bk-plan-buy', { plan: b.dataset.buy }); location.href = r.url; } catch (x) { b.disabled = false; C.toast(x.message); } }; });
    $$('[data-chg]').forEach(function (b) { b.onclick = async function () {
      var up = b.dataset.chg === 'unl';
      if (!confirm(up ? 'Switch to Unlimited (£20 a year)? You’ll pay the difference for the rest of this year now.' : 'Switch to Business Studio-Booking 100 (£10 a year)? It takes effect now; the unused difference comes off your next renewal.')) return;
      b.disabled = true; try { O = await api('bk-plan-change', { plan: b.dataset.chg }); C.toast('Plan changed'); home(); } catch (x) { b.disabled = false; C.toast(x.message); } }; });
    $$('[data-renew]').forEach(function (b) { b.onclick = async function () {
      var on = b.dataset.renew === '1';
      if (!on && !confirm('Cancel renewal? Your plan keeps working until ' + day(O.usage.renews) + ', then new online bookings stop. Your diary and customers stay.')) return;
      b.disabled = true; try { O = await api('bk-plan-renew', { renew: on }); C.toast(on ? 'Renewal is back on' : 'Renewal cancelled — your plan works until ' + day(O.usage.renews)); home(); } catch (x) { b.disabled = false; C.toast(x.message); } }; });
  }

  async function home() {
    C.setChrome({ tabs: true, tab: 'customers', back: C.back });
    C.app.innerHTML = '<main>' + CSS + '<h1>📅 Business Studio-Booking</h1><div class="empty"><div class="typing"><i></i><i></i><i></i></div></div></main>';
    var back = /[?&]bk=paid/.test(location.search);
    if (back) history.replaceState(null, '', location.pathname);
    try { O = await api(back ? 'bk-plan-refresh' : 'bk-get'); if (back) C.toast(O.usage.plan !== 'free' ? '🎉 Your Business Studio-Booking plan is active' : 'Payment received — your plan will show in a minute'); } catch (x) { C.app.innerHTML = '<main><h1>📅 Business Studio-Booking</h1><div class="err">' + esc(x.message) + '</div></main>'; return; }
    var c = O.cfg;
    if (c.isNew || !c.services.length) return intro();
    var range = VIEW === 'past' ? { from: addDays(O.today, -60), to: addDays(O.today, -1) } : { from: O.today, to: addDays(O.today, 120) };
    try { LIST = await api('bk-list', range); } catch (x) { LIST = { items: [], pending: [] }; }
    var u = O.usage, full = u.left <= 0;
    var items = LIST.items.filter(function (a) { return VIEW === 'past' ? true : a.status !== 'pending'; });
    if (VIEW === 'past') items.reverse();
    var byDay = {}; items.forEach(function (a) { (byDay[a.date] = byDay[a.date] || []).push(a); });
    C.app.innerHTML = '<main>' + CSS + '<div class="row" style="justify-content:space-between;align-items:center;gap:8px"><h1 style="margin:0">📅 Business Studio-Booking</h1><span class="pill" style="background:' + (c.on ? '#E3F4EA;color:#05663A' : '#F3F4F6;color:#52606D') + '">' + (c.on ? '● Taking bookings' : 'Bookings off') + '</span></div>' +
      '<div class="card stack" style="margin-top:12px"><div class="hint" style="margin:0">Your booking link</div><div class="bk-link">' + esc(O.link) + '</div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn small ghost" id="bkCopy">Copy link</button><a class="btn small ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Book with ' + c.name + ' here 👉 ' + O.link) + '">Share on WhatsApp</a><button class="btn small ghost" id="bkQr">QR code</button><a class="btn small ghost" href="' + esc(O.link) + '" target="_blank" rel="noopener">View page</a></div>' +
      (full ? '<div class="note" style="margin:0"><b>' + (u.paid ? 'You’ve used this month’s ' + u.limit + ' bookings.' : 'You’ve used your 2 free bookings.') + '</b> Your booking page asks customers to contact you directly until you ' + (u.paid ? 'switch to Unlimited or the month ends.' : 'choose a plan below.') + '</div>' : '') + '</div>' + planCard() +
      '<button class="btn primary block" id="bkAdd" style="margin-top:14px">+ Add a booking</button><div class="bk-grid2" style="margin:8px 0 14px"><button class="btn ghost" id="bkSet">⚙️ Services & hours</button><button class="btn ghost" id="bkCus">👥 Customers</button></div>' +
      (LIST.pending.length ? '<h2>📨 Date requests (' + LIST.pending.length + ')</h2>' + LIST.pending.map(apHtml).join('') : '') +
      '<div class="chips" style="margin-top:8px"><button class="chip" data-v="upcoming" aria-pressed="' + (VIEW !== 'past') + '">Upcoming</button><button class="chip" data-v="past" aria-pressed="' + (VIEW === 'past') + '">Past</button></div>' +
      (items.length ? Object.keys(byDay).map(function (d) { return '<div class="bk-day">' + (d === O.today ? 'Today · ' : d === addDays(O.today, 1) ? 'Tomorrow · ' : '') + esc(niceDate(d)) + '</div>' + byDay[d].map(apHtml).join(''); }).join('')
        : '<div class="card hint" style="margin-top:12px">' + (VIEW === 'past' ? 'No past bookings yet.' : c.on ? 'No bookings yet. Share your link so customers can book 👆' : 'Bookings are switched off. Open ⚙️ Services & hours to switch them on.') + '</div>') +
      '</main>';
    $('#bkCopy').onclick = function () { copy(O.link); };
    $('#bkQr').onclick = qr;
    $('#bkAdd').onclick = function () { if (full) { C.toast(u.paid ? 'You’ve used this month’s ' + u.limit + ' bookings' : 'You’ve used your 2 free bookings — choose a plan to keep going'); var pc = $('#bkPlan'); if (pc) pc.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } addSheet(); };
    bindPlan();
    $('#bkSet').onclick = settings;
    $('#bkCus').onclick = customers;
    $$('[data-v]').forEach(function (b) { b.onclick = function () { VIEW = b.dataset.v; home(); }; });
    bindAps();
  }
  function apHtml(a) {
    var st = { booked: 'Booked', pending: 'Waiting for you', cancelled: a.cancelledBy === 'client' ? 'Cancelled by customer' : 'Cancelled', declined: 'Declined', done: 'Done', noshow: 'No-show' }[a.status];
    var live = a.status === 'booked' || a.status === 'pending', ph = a.client.phone, first = (a.client.name || '').split(' ')[0];
    var when = a.kind === 'request' ? niceDate(a.date, true) + (a.event && a.event.time ? ' · ' + a.event.time : '') : niceDate(a.date, true) + ' at ' + niceTime(a.start);
    var msgs = ph && live ? (a.status === 'pending' ? [] : [['Confirm', 'Hi ' + first + ', this is ' + O.cfg.name + '. Just confirming your ' + a.service.name + ' on ' + when + '. See you then! 💚'], ['Remind', 'Hi ' + first + ', a quick reminder of your ' + a.service.name + ' with ' + O.cfg.name + ' on ' + when + '. Reply if you need to change it.']])
      : (ph && a.status === 'done' ? [['Thank you', 'Hi ' + first + ', thank you for coming to ' + O.cfg.name + ' 💚 We’d love to see you again — book any time: ' + O.link]] : ph && a.status === 'noshow' ? [['Book again', 'Hi ' + first + ', we missed you today. Would you like to book another time? ' + O.link]] : []);
    return '<div class="card" style="margin-bottom:8px"><div class="bk-ap"><div class="bk-tm">' + (a.kind === 'request' ? '📨' : esc(niceTime(a.start))) + (a.kind === 'slot' ? '<small>' + esc(dur(a.service.mins)) + '</small>' : '') + '</div><div style="flex:1;min-width:0">' +
      '<div class="row" style="justify-content:space-between;gap:6px"><b>' + esc(a.client.name) + '</b><span class="bk-st ' + a.status + '">' + esc(st) + '</span></div>' +
      '<div class="hint" style="margin:0">' + esc(a.service.name) + (a.service.price ? ' · ' + esc(a.service.price) : '') + (a.kind === 'request' ? ' · ' + esc(niceDate(a.date)) : '') + '</div>' +
      (a.event && (a.event.guests || a.event.place || a.event.time) ? '<div class="hint" style="margin:0">' + [a.event.time && '🕒 ' + a.event.time, a.event.guests && '👥 ' + a.event.guests + (/^\d+$/.test(a.event.guests) ? ' guests' : ''), a.event.place && '📍 ' + a.event.place].filter(Boolean).map(esc).join(' · ') + '</div>' : '') +
      (a.note ? '<div class="hint" style="margin:2px 0 0">📝 ' + esc(a.note) + '</div>' : '') +
      '<div class="hint" style="margin:2px 0 0">' + [a.client.phone && '📞 ' + a.client.phone, a.client.email && '✉️ ' + a.client.email].filter(Boolean).map(esc).join(' · ') + '</div>' +
      '<div class="bk-acts">' +
      (a.status === 'pending' ? '<button class="btn small primary" data-acc="' + a.id + '">✅ Accept</button><button class="btn small ghost" data-dec="' + a.id + '">Decline</button>' : '') +
      msgs.map(function (m) { return '<a class="btn small ghost" target="_blank" rel="noopener" href="' + esc(wa(ph, m[1])) + '">💬 ' + esc(m[0]) + '</a>'; }).join('') +
      (a.status === 'booked' ? '<button class="btn small ghost" data-st="done" data-id="' + a.id + '">✅ Done</button><button class="btn small ghost" data-st="noshow" data-id="' + a.id + '">🚫 No-show</button><button class="btn small ghost" data-mv="' + a.id + '">Move</button><button class="btn small ghost" data-cx="' + a.id + '">Cancel</button>' : '') +
      (a.status === 'done' || a.status === 'noshow' ? '<button class="btn small ghost" data-st="booked" data-id="' + a.id + '">Undo</button>' : '') +
      '</div></div></div></div>';
  }
  function find(id) { return (LIST.items.concat(LIST.pending)).filter(function (a) { return a.id === id; })[0]; }
  function bindAps() {
    $$('[data-st]').forEach(function (b) { b.onclick = function () { change(b.dataset.id, { status: b.dataset.st }, false); }; });
    $$('[data-acc]').forEach(function (b) { b.onclick = function () { decide(find(b.dataset.acc), 'booked'); }; });
    $$('[data-dec]').forEach(function (b) { b.onclick = function () { decide(find(b.dataset.dec), 'declined'); }; });
    $$('[data-cx]').forEach(function (b) { b.onclick = function () { decide(find(b.dataset.cx), 'cancelled'); }; });
    $$('[data-mv]').forEach(function (b) { b.onclick = function () { moveSheet(find(b.dataset.mv)); }; });
  }
  async function change(id, ch, mail) {
    try { var r = await api('bk-update', { id: id, change: ch, email: mail }); C.toast(r.mailed ? 'Done — the customer has been emailed' : 'Saved'); home(); }
    catch (x) { C.toast(x.message); }
  }
  function decide(a, st) {
    if (!a) return;
    var T = { booked: ['✅ Accept ' + a.client.name + '’s request?', 'They’ll get an email saying you can do ' + niceDate(a.date) + '.', 'Accept'], declined: ['Decline this request?', 'They’ll get a polite email saying you’re not available, with your link to ask for another date.', 'Decline'], cancelled: ['Cancel this booking?', 'The time becomes free again.', 'Cancel booking'] }[st];
    var s = sheet('<h2 style="margin:0">' + esc(T[0]) + '</h2><p class="hint" style="margin:0">' + esc(T[1]) + '</p>' + (st !== 'booked' ? '<label class="f" for="bkWhy">Message to the customer (optional)</label><textarea id="bkWhy" rows="2"></textarea>' : '') +
      (a.client.email ? '<label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="bkMail" checked style="width:auto"> Email ' + esc(a.client.name) + '</label>' : '<div class="hint">No email for this customer — let them know on WhatsApp.</div>') +
      '<div class="row" style="gap:8px"><button class="btn primary" id="bkGo" style="flex:1">' + esc(T[2]) + '</button><button class="btn ghost" id="bkNo">Back</button></div>');
    $('#bkNo', s).onclick = function () { s.remove(); };
    $('#bkGo', s).onclick = function () { var why = $('#bkWhy', s); s.remove(); change(a.id, { status: st, reason: why ? why.value : '' }, !!($('#bkMail', s) || {}).checked); };
  }

  // ── first time ──
  function intro() {
    C.app.innerHTML = '<main>' + CSS + '<h1>📅 Business Studio-Booking</h1><p class="sub">Let customers book you online — no more back-and-forth on WhatsApp.</p>' +
      '<div class="card stack"><b>How it works</b><div class="hint" style="margin:0">1. Add your services and opening hours.<br>2. Share your booking link — customers pick a free time (or ask for a date, for events).<br>3. They get a confirmation email and a reminder the day before. You see everything in your diary.</div>' +
      '<div class="hint" style="margin:0">No payments are taken — just bookings. Emails go out in your business name and replies come to you.</div>' +
      '</div>' + '<h2>Plans</h2><div class="card stack"><div><b>Free trial</b> — 2 bookings to try it</div><div><b>Business Studio-Booking 100</b> — £10 a year · 100 bookings a month</div><div><b>Business Studio-Booking Unlimited</b> — £20 a year · no limit</div><div class="hint" style="margin:0">Plans renew yearly and you can cancel any time. Set up first — you can choose a plan later.</div></div>' +
      '<button class="btn primary block" id="bkStart" style="margin-top:14px">Set up my bookings</button></main>';
    $('#bkStart').onclick = settings;
  }

  // ── services & hours ──
  function settings() {
    var c = JSON.parse(JSON.stringify(O.cfg));
    if (!c.services.length) c.services = [{ name: '', kind: 'slot', mins: 60, price: '', note: '', on: true }];
    C.setChrome({ tabs: false, back: home });
    var hrs = function (d) { var h = (c.hours[d] || [])[0]; return h || null; };
    var opt = function (v, list, lab) { return list.map(function (x) { return '<option value="' + x + '"' + (+v === x ? ' selected' : '') + '>' + lab(x) + '</option>'; }).join(''); };
    C.app.innerHTML = '<main>' + CSS + '<h1>⚙️ Services & hours</h1>' +
      '<div class="card stack"><label class="row" style="gap:10px;align-items:center;font-weight:700"><input type="checkbox" id="sOn" style="width:auto"' + (c.on ? ' checked' : '') + '> Take bookings online</label>' +
      '<label class="f" for="sSlug">Your link</label><div class="row" style="gap:0;align-items:center"><span class="hint" style="margin:0;white-space:nowrap">' + esc(O.link ? O.link.replace(/[^/]*$/, '') : 'booking.auntietobi.co.uk/') + '</span><input id="sSlug" value="' + esc(c.slug || O.suggestedSlug) + '" style="flex:1"></div>' +
      '<label class="f" for="sName">Business name</label><input id="sName" value="' + esc(c.name) + '">' +
      '<label class="f" for="sIntro">Short welcome (optional)</label><textarea id="sIntro" rows="2" placeholder="e.g. Braids, wigs and natural hair in Salford. Please arrive with your hair washed.">' + esc(c.intro) + '</textarea>' +
      '<label class="f" for="sArea">Where (town or address)</label><input id="sArea" value="' + esc(c.area) + '">' +
      '<div class="bk-grid2"><div><label class="f" for="sWa">WhatsApp</label><input id="sWa" value="' + esc(c.whatsapp) + '"></div><div><label class="f" for="sPh">Phone (optional)</label><input id="sPh" value="' + esc(c.phone) + '"></div></div>' +
      '<label class="f" for="sRe">Customers’ replies go to (optional)</label><input id="sRe" type="email" placeholder="Your sign-in email" value="' + esc(c.replyEmail) + '"></div>' +
      '<h2>Services</h2><div class="hint">“Time slot” = customer picks a time (hair, nails, consultations). “Request a date” = customer asks for a date and you accept or decline (catering, photography, events).</div><div id="sSvcs"></div><button class="btn ghost small" id="sAddSvc">+ Add a service</button>' +
      '<h2>Opening hours</h2><div class="card">' + O.days.map(function (n, d) { var h = hrs(d); return '<div class="bk-hr"><label class="row" style="gap:6px;align-items:center;font-weight:600"><input type="checkbox" data-open="' + d + '" style="width:auto"' + (h ? ' checked' : '') + '>' + n.slice(0, 3) + '</label><div class="row" style="gap:6px;align-items:center"><input type="time" data-from="' + d + '" value="' + (h ? h.from : '09:00') + '"' + (h ? '' : ' disabled') + '> – <input type="time" data-to="' + d + '" value="' + (h ? h.to : '17:00') + '"' + (h ? '' : ' disabled') + '></div></div>'; }).join('') + '</div>' +
      '<h2>Booking rules</h2><div class="card stack"><div class="bk-grid2">' +
      '<div><label class="f" for="sStep">Start times every</label><select id="sStep">' + opt(c.step, [15, 30, 60], function (x) { return x + ' min'; }) + '</select></div>' +
      '<div><label class="f" for="sGap">Break between bookings</label><select id="sGap">' + opt(c.gap, [0, 5, 10, 15, 30, 60], function (x) { return x ? x + ' min' : 'None'; }) + '</select></div>' +
      '<div><label class="f" for="sNot">Earliest booking</label><select id="sNot">' + opt(c.notice, [0, 1, 2, 4, 12, 24, 48], function (x) { return x ? x + ' hour' + (x > 1 ? 's' : '') + ' ahead' : 'Any time'; }) + '</select></div>' +
      '<div><label class="f" for="sAhd">Book up to</label><select id="sAhd">' + opt(c.ahead, [7, 14, 30, 60, 90, 180], function (x) { return x < 30 ? x / 7 + ' week' + (x > 7 ? 's' : '') + ' ahead' : x / 30 + ' month' + (x > 30 ? 's' : '') + ' ahead'; }) + '</select></div></div></div>' +
      '<h2>Days off & holidays</h2><div id="sOff"></div><button class="btn ghost small" id="sAddOff">+ Add days off</button>' +
      '<div class="err hidden" id="sErr"></div><button class="btn primary block" id="sSave" style="margin:18px 0 6px">Save</button></main>';
    function drawSvcs() {
      $('#sSvcs').innerHTML = c.services.map(function (s, i) {
        return '<div class="bk-svc stack"><div class="row" style="gap:8px"><input data-s="name" data-i="' + i + '" placeholder="Service name, e.g. Knotless braids" value="' + esc(s.name) + '" style="flex:1"><button class="btn ghost small" data-rm="' + i + '" aria-label="Remove">✕</button></div>' +
          '<div class="bk-grid2"><select data-s="kind" data-i="' + i + '"><option value="slot"' + (s.kind !== 'request' ? ' selected' : '') + '>Time slot</option><option value="request"' + (s.kind === 'request' ? ' selected' : '') + '>Request a date</option></select>' +
          (s.kind !== 'request' ? '<select data-s="mins" data-i="' + i + '">' + [15, 30, 45, 60, 90, 120, 150, 180, 240, 300, 360, 480].map(function (m) { return '<option value="' + m + '"' + (+s.mins === m ? ' selected' : '') + '>' + dur(m) + '</option>'; }).join('') + '</select>' : '<span></span>') + '</div>' +
          '<div class="bk-grid2"><input data-s="price" data-i="' + i + '" placeholder="Price, e.g. £60 or from £300" value="' + esc(s.price) + '"><input data-s="note" data-i="' + i + '" placeholder="Note (optional)" value="' + esc(s.note) + '"></div>' +
          '<label class="row" style="gap:6px;align-items:center;font-size:14px"><input type="checkbox" data-s="on" data-i="' + i + '" style="width:auto"' + (s.on !== false ? ' checked' : '') + '> Show on my booking page</label></div>';
      }).join('');
      $$('[data-s]').forEach(function (el) { el.onchange = el.oninput = function () { var s = c.services[+el.dataset.i], k = el.dataset.s; s[k] = el.type === 'checkbox' ? el.checked : el.value; if (k === 'kind') drawSvcs(); }; });
      $$('[data-rm]').forEach(function (b) { b.onclick = function () { c.services.splice(+b.dataset.rm, 1); drawSvcs(); }; });
    }
    function drawOff() {
      $('#sOff').innerHTML = (c.off || []).map(function (o, i) { return '<div class="row" style="gap:6px;margin-bottom:6px;align-items:center"><input type="date" data-of="from" data-i="' + i + '" value="' + o.from + '"> – <input type="date" data-of="to" data-i="' + i + '" value="' + o.to + '"><button class="btn ghost small" data-orm="' + i + '">✕</button></div>'; }).join('') || '<div class="hint">None.</div>';
      $$('[data-of]').forEach(function (el) { el.onchange = function () { c.off[+el.dataset.i][el.dataset.of] = el.value; }; });
      $$('[data-orm]').forEach(function (b) { b.onclick = function () { c.off.splice(+b.dataset.orm, 1); drawOff(); }; });
    }
    drawSvcs(); drawOff();
    $('#sAddSvc').onclick = function () { c.services.push({ name: '', kind: 'slot', mins: 60, price: '', note: '', on: true }); drawSvcs(); };
    $('#sAddOff').onclick = function () { c.off = c.off || []; c.off.push({ from: O.today, to: O.today }); drawOff(); };
    $$('[data-open]').forEach(function (b) { b.onchange = function () { var d = b.dataset.open; $('[data-from="' + d + '"]').disabled = $('[data-to="' + d + '"]').disabled = !b.checked; }; });
    $('#sSave').onclick = async function () {
      var hours = {}; for (var d = 0; d < 7; d++) hours[d] = $('[data-open="' + d + '"]').checked ? [{ from: $('[data-from="' + d + '"]').value, to: $('[data-to="' + d + '"]').value }] : [];
      var cfg = { on: $('#sOn').checked, slug: $('#sSlug').value, name: $('#sName').value, intro: $('#sIntro').value, area: $('#sArea').value, whatsapp: $('#sWa').value, phone: $('#sPh').value, replyEmail: $('#sRe').value,
        services: c.services.filter(function (s) { return String(s.name || '').trim(); }), hours: hours, step: $('#sStep').value, gap: $('#sGap').value, notice: $('#sNot').value, ahead: $('#sAhd').value, off: c.off };
      var e = $('#sErr'), b = this; e.classList.add('hidden'); b.disabled = true;
      try { O = await api('bk-save', { cfg: cfg }); C.toast(cfg.on ? 'Saved — you’re taking bookings 📅' : 'Saved'); home(); }
      catch (x) { e.textContent = x.message; e.classList.remove('hidden'); b.disabled = false; }
    };
  }

  // ── add / move ──
  function timePicker(s, serviceId, date, except, cb) {
    var box = $('#bkTimes', s); box.innerHTML = '<div class="hint">Finding free times…</div>';
    api('bk-times', { serviceId: serviceId, date: date, except: except || '' }).then(function (r) {
      box.innerHTML = r.times.length ? '<div class="bk-times">' + r.times.map(function (t) { return '<button type="button" data-t="' + t + '" aria-pressed="false">' + niceTime(t) + '</button>'; }).join('') + '</div>' : '<div class="hint">No free times in your hours that day.</div>';
      $$('[data-t]', box).forEach(function (b) { b.onclick = function () { $$('[data-t]', box).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); b.setAttribute('aria-pressed', 'true'); cb(b.dataset.t); }; });
    }).catch(function (x) { box.innerHTML = '<div class="err">' + esc(x.message) + '</div>'; });
  }
  function addSheet() {
    var svcs = O.cfg.services, pick = { t: '' };
    var s = sheet('<h2 style="margin:0">+ Add a booking</h2>' +
      '<label class="f" for="aS">Service</label><select id="aS">' + svcs.map(function (v) { return '<option value="' + v.id + '">' + esc(v.name) + (v.kind === 'request' ? ' (event)' : ' · ' + dur(v.mins)) + '</option>'; }).join('') + '</select>' +
      '<label class="f" for="aD">Date</label><input type="date" id="aD" value="' + O.today + '"><div id="bkTimes"></div>' +
      '<label class="f" for="aN">Customer name</label><input id="aN"><div class="bk-grid2"><div><label class="f" for="aP">Phone</label><input id="aP" type="tel"></div><div><label class="f" for="aE">Email (optional)</label><input id="aE" type="email"></div></div>' +
      '<label class="f" for="aNote">Note (optional)</label><input id="aNote">' +
      '<label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="aMail" checked style="width:auto"> Email them a confirmation (if there’s an email)</label>' +
      '<div class="err hidden" id="aErr"></div><div class="row" style="gap:8px"><button class="btn primary" id="aGo" style="flex:1">Add booking</button><button class="btn ghost" id="aNo">Cancel</button></div>');
    var refresh = function () { pick.t = ''; var v = svcs.filter(function (x) { return x.id === $('#aS', s).value; })[0]; if (v && v.kind === 'slot') timePicker(s, v.id, $('#aD', s).value, '', function (t) { pick.t = t; }); else $('#bkTimes', s).innerHTML = ''; };
    $('#aS', s).onchange = refresh; $('#aD', s).onchange = refresh; refresh();
    $('#aNo', s).onclick = function () { s.remove(); };
    $('#aGo', s).onclick = async function () {
      var b = this, e = $('#aErr', s); b.disabled = true; e.classList.add('hidden');
      try {
        var r = await api('bk-add', { appt: { serviceId: $('#aS', s).value, date: $('#aD', s).value, time: pick.t, client: { name: $('#aN', s).value, phone: $('#aP', s).value, email: $('#aE', s).value }, note: $('#aNote', s).value }, email: $('#aMail', s).checked });
        s.remove(); C.toast(r.mailed ? 'Booking added — confirmation emailed' : 'Booking added'); VIEW = 'upcoming'; home();
      } catch (x) { e.textContent = x.message; e.classList.remove('hidden'); b.disabled = false; }
    };
  }
  function moveSheet(a) {
    if (!a) return;
    var pick = { t: a.start };
    var s = sheet('<h2 style="margin:0">Move ' + esc(a.client.name) + '’s booking</h2><div class="hint" style="margin:0">Now: ' + esc(niceDate(a.date)) + (a.start ? ' at ' + esc(niceTime(a.start)) : '') + '</div>' +
      '<label class="f" for="mD">New date</label><input type="date" id="mD" value="' + a.date + '"><div id="bkTimes"></div>' +
      (a.client.email ? '<label class="row" style="gap:8px;align-items:center"><input type="checkbox" id="mMail" checked style="width:auto"> Email ' + esc(a.client.name) + ' the new time</label>' : '') +
      '<div class="row" style="gap:8px"><button class="btn primary" id="mGo" style="flex:1">Move booking</button><button class="btn ghost" id="mNo">Cancel</button></div>');
    var refresh = function () { if (a.kind === 'slot') { pick.t = ''; timePicker(s, a.service.id, $('#mD', s).value, a.id, function (t) { pick.t = t; }); } };
    $('#mD', s).onchange = refresh; refresh();
    $('#mNo', s).onclick = function () { s.remove(); };
    $('#mGo', s).onclick = function () { if (a.kind === 'slot' && !pick.t) return C.toast('Choose a time'); var m = !!($('#mMail', s) || {}).checked; s.remove(); change(a.id, { move: { date: $('#mD', s).value, time: pick.t } }, m); };
  }

  // ── customers ──
  async function customers() {
    C.setChrome({ tabs: false, back: home });
    C.app.innerHTML = '<main>' + CSS + '<h1>👥 Booking customers</h1><div class="empty"><div class="typing"><i></i><i></i><i></i></div></div></main>';
    var r; try { r = await api('bk-customers'); } catch (x) { C.toast(x.message); return home(); }
    C.app.innerHTML = '<main>' + CSS + '<h1>👥 Booking customers</h1><p class="sub">Everyone who has booked with you. 🚫 shows missed appointments.</p>' +
      (r.customers.length ? r.customers.map(function (c) {
        var first = (c.name || '').split(' ')[0];
        return '<div class="card" style="margin-bottom:8px"><div class="row" style="justify-content:space-between;gap:8px"><b>' + esc(c.name) + '</b>' + (c.noshows ? '<span class="bk-st noshow">🚫 ' + c.noshows + ' no-show' + (c.noshows > 1 ? 's' : '') + '</span>' : '') + '</div>' +
          '<div class="hint" style="margin:0">' + c.visits + ' visit' + (c.visits === 1 ? '' : 's') + (c.last ? ' · last ' + esc(niceDate(c.last, true)) : '') + (c.next ? ' · next ' + esc(niceDate(c.next, true)) : '') + (c.cancels ? ' · cancelled ' + c.cancels + '×' : '') + '</div>' +
          '<div class="hint" style="margin:0">' + [c.phone && '📞 ' + c.phone, c.email && '✉️ ' + c.email].filter(Boolean).map(esc).join(' · ') + '</div>' +
          (c.phone ? '<div class="bk-acts"><a class="btn small ghost" target="_blank" rel="noopener" href="' + esc(wa(c.phone, 'Hi ' + first + ', it’s ' + O.cfg.name + ' 💚 Would you like to book your next appointment? ' + O.link)) + '">💬 Invite to book again</a></div>' : '') + '</div>';
      }).join('') : '<div class="card hint">No customers yet — they’ll appear here after their first booking.</div>') + '</main>';
  }

  function copy(t) { try { navigator.clipboard.writeText(t).then(function () { C.toast('Link copied'); }); } catch (e) { prompt('Copy your link:', t); } }
  async function qr() {
    if (!C.qrCard) return copy(O.link);
    try { var card = await C.qrCard(O.link, 'Book with ' + O.cfg.name, 'Scan with your phone camera to book your appointment.'); C.saveImage(card, 'booking-qr.png', ''); } catch (e) { C.toast('Couldn’t make the QR code'); }
  }
  window.StudioBookings = { show: show };
})();
