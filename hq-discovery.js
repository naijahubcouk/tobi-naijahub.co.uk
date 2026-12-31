/*
 * Auntie Tobi HQ — 📣 Discovery posts (Instagram Growth, admin only).
 * "Nigerian Caterers in UK – Part I": pick ~10 businesses from a directory category (claimed first, different towns),
 * then HQ draws the cover (your photo + white box with green border, title and gold brush) and one slide per business
 * (their photo + "@handle / 📍 Town" box), writes the caption with every @handle, and downloads it all (ZIP).
 * ✨ General / Advert posts: any title (with or without "Part I"), any businesses from the whole directory (Club members first
 *    if you like); each slide shows the category, the town or both.
 * 🏙️ City posts ("Nigerian Businesses in Manchester – Part I", any title you like): businesses from one town or city,
 * one business per category so each gets its moment; the slide shows their category instead of the town.
 * 🛍️ Marketplace posts: one slide per Marketplace product (photo, product name, price — on or off — and @handle), an editable
 *    last slide (“Shop these and more on the Auntie Tobi Marketplace”), one product per business, not featured before first.
 * 🎉 Upcoming events posts: one slide per upcoming event (its flyer, plus — if you like — a white box with the name, date, town and
 *    organiser @handle), up to 10, soonest first; live app events, and optionally "Add your event" submissions waiting for approval.
 * The part number can be typed as 3 or III, and shown as “– Part III”, just “III”, or not at all. Download as a ZIP, or every slide as its own photo.
 * Marking a post as posted adds "📣 Featured in …" to each business's timeline in the Business directory.
 *
 * HQ calls HQDisc.init({ api, sheet, toast, esc, S }) once, then HQDisc.view() for the #disc page.
 */
(function () {
  'use strict';
  var W = 1080, H = 1350, GREEN = '#0A8A4C', GOLD = '#E0A21B', INK = '#111111';
  var FT = "'Inter', 'Helvetica Neue', Arial, sans-serif";
  var X = null, imgs = {}, dirPics = {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return X.esc(s); }
  function rnd(seed) { var x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); }
  // Part numbers as Roman numerals: 1 → I, 2 → II, 4 → IV
  function roman(n) { n = Math.max(1, Math.min(99, n | 0)); var r = '', v = [[90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; v.forEach(function (x) { while (n >= x[0]) { r += x[1]; n -= x[0]; } }); return r; }
  // 'Part I' (Roman, the default) or 'Part 1' (a number) — chosen per post; the last choice is used for new posts
  var PSK = 'hq_disc_pstyle';
  function lastNum() { try { return localStorage.getItem(PSK) === 'num'; } catch (e) { return false; } }
  function pt(p, n) { return (p ? !!p.pnum : lastNum()) ? String(n != null ? n : p.part) : roman(n != null ? n : p.part); }
  // the Part box takes either way of writing it: "3" → Part 3, "III" → Part III
  function readPart(v) { v = String(v || '').trim().toUpperCase(); if (/^\d+$/.test(v)) return { n: Math.max(1, Math.min(99, +v)), num: true };
    if (/^[IVXL]+$/.test(v)) { var map = { I: 1, V: 5, X: 10, L: 50 }, n = 0; for (var i = 0; i < v.length; i++) { var a = map[v[i]], b = map[v[i + 1]] || 0; n += a < b ? -a : a; } if (n >= 1 && n <= 99) return { n: n, num: false }; }
    return null; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function title(s) { return String(s || '').replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
  function town(b) { var t = String(b.loc || '').split(',')[0].trim(); return t && t !== 'UK' ? t : ''; }
  function fmt(iso) { try { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }

  // ── data ──
  async function load(force) {
    if (!X.S.disc || force) X.S.disc = (await X.api('disc-list')).items;
    if (!X.S.dir) X.S.dir = await X.api('dir-list');
    if (!X.S.discClub || force) X.S.discClub = await X.api('disc-club').then(function (r) { var o = {}; (r.slugs || []).forEach(function (x) { o[x] = 1; }); return o; }, function () { return {}; });
  }
  // ⭐ a current, paid Business Club member (not the website's "Featured" tick)
  function club(b) { return !!(b && X.S.discClub && X.S.discClub[b.slug]); }
  function dir() { return ((X.S.dir && X.S.dir.items) || []).filter(function (b) { return !b.hidden; }); }
  function inCat(b, cat) { return String(b.cat || '').toLowerCase() === cat; }
  function cats() {
    var c = {}; dir().forEach(function (b) { var k = String(b.cat || '').toLowerCase(); if (!k) return; c[k] = c[k] || { n: 0, ig: 0 }; c[k].n++; if (b.ig) c[k].ig++; });
    return Object.keys(c).sort().map(function (k) { return { cat: k, n: c[k].n, ig: c[k].ig }; });
  }
  // a series: one category ("caterers") or one city ("city:manchester"); parts are numbered within it
  function keyOf(p) { return p.kind === 'city' ? 'city:' + String(p.city || '').toLowerCase() : p.kind === 'general' ? 'general' : p.kind === 'market' ? 'market:' + String(p.cat || 'all').toLowerCase() : p.kind === 'events' ? 'events' : p.kind === 'nolly' ? 'nolly:' + (p.nk || 'top') : p.cat; }
  function isEv(p) { return p && p.kind === 'events'; }
  function isNl(p) { return p && p.kind === 'nolly'; }           // 🎬 Nollywood movies (YouTube)
  function isEvL(p) { return isEv(p) || isNl(p); }               // laid out like an events post: whole picture + white box
  function isMkt(p) { return p && p.kind === 'market'; }
  function isGen(p) { return p && p.kind === 'general'; }
  // "Title – Part II", or just "Title" when Part is switched off
  function head(p) { return [p.l1, p.l2].filter(function (t) { return String(t || '').trim(); }).join(' ') + (p.noPart ? '' : p.bare ? ' ' + pt(p) : ' – Part ' + pt(p)); }
  function line(p, it) { var c = String(it.cat || '').trim(), t = String(it.town || '').trim(), w = p.line || (isCity(p) ? 'cat' : isGen(p) ? 'both' : 'town'); return w === 'none' ? '' : w === 'cat' ? c : w === 'town' ? (t ? '📍 ' + t : '') : [c, t ? '📍 ' + t : ''].filter(Boolean).join(' · '); }
  function partsOf(key) { return (X.S.disc || []).filter(function (p) { return keyOf(p) === key; }); }
  function isCity(p) { return p && p.kind === 'city'; }
  function inCity(b, city) { return town(b).toLowerCase() === String(city || '').toLowerCase(); }
  function cities() {
    var c = {}; dir().forEach(function (b) { var t = town(b), k = t.toLowerCase(); if (!k) return; c[k] = c[k] || { city: t, n: 0, ig: 0, cats: {} }; c[k].n++; if (b.ig) { c[k].ig++; if (b.cat) c[k].cats[String(b.cat).toLowerCase()] = 1; } });
    return Object.keys(c).map(function (k) { var x = c[k]; x.nc = Object.keys(x.cats).length; return x; }).sort(function (a, b) { return b.ig - a.ig || a.city.localeCompare(b.city); });
  }
  function catOf(b) { return title(String(b.cat || '').toLowerCase()); }
  // where a business has already been featured in this category (other parts)
  function usedIn(key, slug, exceptId) { var out = []; partsOf(key).forEach(function (p) { if (p.id !== exceptId && p.items.some(function (x) { return x.slug === slug; })) out.push(p); }); return out; }
  function rankList(p, have) {
    var key = keyOf(p);
    return dir().filter(function (b) { return (isGen(p) ? true : isCity(p) ? inCity(b, p.city) : inCat(b, p.cat)) && b.ig && have.indexOf(b.slug) < 0; }).map(function (b) {
      return { b: b, used: isGen(p) ? everIn(b.slug, p.id) : usedIn(key, b.slug, p.id) };
    }).sort(function (a, c) {
      return (a.used.length - c.used.length) || ((c.b.claimed ? 1 : 0) - (a.b.claimed ? 1 : 0)) || ((club(c.b) ? 1 : 0) - (club(a.b) ? 1 : 0)) || ((c.b.img ? 1 : 0) - (a.b.img ? 1 : 0)) || a.b.name.localeCompare(c.b.name);
    });
  }
  // ✨ fill up to 10: not featured before, claimed first, a different town each where possible
  function autoPick(p) {
    if (isCity(p)) return autoPickCity(p);
    var have = p.items.map(function (x) { return x.slug; }), towns = {}, room = 10 - p.items.length;
    p.items.forEach(function (x) { if (x.town) towns[x.town.toLowerCase()] = 1; });
    var L = rankList(p, have).filter(function (r) { return !r.used.length; }), pick = [];
    [true, false].forEach(function (newTownsOnly) {
      L.forEach(function (r) {
        if (pick.length >= room || pick.indexOf(r) >= 0) return;
        var t = town(r.b).toLowerCase();
        if (newTownsOnly && t && towns[t]) return;
        pick.push(r); if (t) towns[t] = 1;
      });
    });
    pick.forEach(function (r) { p.items.push(itemOf(r.b)); });
    return pick.length;
  }
  // 🏙️ fill up to 10 for a city: one business per category (never two of the same kind), not featured in this city before,
  // categories not shown in this city's earlier parts first, then claimed, Club, with a photo
  function autoPickCity(p) {
    var have = p.items.map(function (x) { return x.slug; }), cats = {}, room = 10 - p.items.length, seen = {};
    p.items.forEach(function (x) { if (x.cat) cats[x.cat.toLowerCase()] = 1; });
    partsOf(keyOf(p)).forEach(function (q) { if (q.id !== p.id) q.items.forEach(function (x) { if (x.cat) seen[x.cat.toLowerCase()] = (seen[x.cat.toLowerCase()] || 0) + 1; }); });
    var L = rankList(p, have).filter(function (r) { return !r.used.length && r.b.cat; }).sort(function (a, c) {
      return (seen[String(a.b.cat).toLowerCase()] || 0) - (seen[String(c.b.cat).toLowerCase()] || 0) || ((c.b.claimed ? 1 : 0) - (a.b.claimed ? 1 : 0)) || ((club(c.b) ? 1 : 0) - (club(a.b) ? 1 : 0)) || ((c.b.img ? 1 : 0) - (a.b.img ? 1 : 0)) || a.b.name.localeCompare(c.b.name);
    }), n = 0;
    L.forEach(function (r) { var k = String(r.b.cat).toLowerCase(); if (n >= room || cats[k]) return; cats[k] = 1; p.items.push(itemOf(r.b)); n++; });
    return n;
  }
  // ── 🎉 Upcoming events ──
  var EV_MAX = 10;
  async function loadEv(force) { if (!X.S.discEv || force) X.S.discEv = (await X.api('disc-ev')).items; return X.S.discEv; }
  function evAll(withSubs) { return (X.S.discEv || []).filter(function (e) { return withSubs || e.src === 'app'; }); }
  function evUsed(eid, exceptId) { return (X.S.disc || []).filter(function (q) { return q.id !== exceptId && q.items.some(function (x) { return x.eid === eid; }); }); }
  function evWhen(e) {
    var d = ''; try { d = new Date(e.eventDate + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }); } catch (x) {}
    var t = String(e.eventTime || '').trim().replace(/\s*[-–]\s*.*$/, ''); return [d, t].filter(Boolean).join(' · ');
  }
  // "The Hall, 12 Mill Road, Manchester M1 2AB" → "Manchester"
  function evTown(loc) {
    var P = String(loc || '').split(',').map(function (x) { return x.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i, '').replace(/\b(UK|United Kingdom|England)\b/gi, '').trim(); }).filter(Boolean);
    for (var i = P.length - 1; i >= 0; i--) if (!/\d/.test(P[i])) return P[i];
    return P[P.length - 1] || '';
  }
  function itemOfEv(e) { return { slug: '', eid: e.id, name: e.title, handle: e.handle || '', when: evWhen(e), where: evTown(e.location), img: '', pos: { x: 0, y: 0, z: 1 } }; }
  // ✨ fill up to 10: soonest first, events not featured before first
  function autoPickEv(p, withSubs) {
    var room = EV_MAX - p.items.length, n = 0, fresh = !p.items.length;
    [true, false].forEach(function (freshOnly) {
      evAll(withSubs).forEach(function (e) { if (n >= room || p.items.some(function (x) { return x.eid === e.id; }) || (freshOnly && evUsed(e.id, p.id).length)) return; p.items.push(itemOfEv(e)); n++; });
    });
    if (fresh) p.items.sort(function (a, b) { var A = evAll(true).filter(function (e) { return e.id === a.eid; })[0], B = evAll(true).filter(function (e) { return e.id === b.eid; })[0]; return String(A ? A.eventDate : '9').localeCompare(String(B ? B.eventDate : '9')); });
    return n;
  }
  function blankEv() {
    var max = 0; partsOf('events').forEach(function (p) { max = Math.max(max, p.part); });
    return { kind: 'events', cat: '', city: '', part: max + 1, pnum: lastNum(), noPart: false, l1: 'Upcoming Nigerian Events in the UK', l2: '', box: true, bg: 'white',
      end: { on: true, t1: 'Find more events', t2: 'on the Auntie Tobi app', t3: 'auntietobi.co.uk/events' }, endImg: '', coverImg: '', coverPos: { x: 0, y: 0, z: 1 }, items: [], caption: '', status: 'draft' };
  }
  // ── 🎬 Nollywood movies ──
  var NL_RANK = { top: '🏆 Most watched', trending: '🔥 Trending', choice: '⭐ Viewers’ choice' }, NL_PER = { week: 'This week', month: 'This month', year: 'This year', all: 'All time' };
  var NL_END = { on: true, t1: 'Find your next Nollywood movie', t2: 'Pick by mood on Auntie Tobi', t3: 'auntietobi.co.uk/ytnollywood-movies' };
  function nlName(t) { return String(t || '').replace(/\s+(?:starring|ft\.?|feat\.?|featuring)\s.*$/i, '').trim(); }   // the film's name only — no "starring …"
  function nlDay(d) { try { return new Date(d || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' }); } catch (e) { return ''; } }
  function nlWhen(it, p) { return String(it.when || '').replace(/views on YouTube$/, 'views on ' + nlDay(p && (p.postedAt || p.createdAt))); }   // 👁 46M views on 31 Dec 2026 (the day of the post)
  function nlNum(p, i) { return isNl(p) && p.cd ? p.items.length - i : i + 1; }   // 🔟 countdown: the first film slide is #10, the last is #1
  function nfv(v) { v = v || 0; return v >= 1e6 ? (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M' : v >= 1e3 ? Math.round(v / 1e3) + 'K' : String(v); }
  async function loadNl(nk, np) { var k = nk + ':' + np; X.S.discNl = X.S.discNl || {}; if (!X.S.discNl[k]) X.S.discNl[k] = await X.api('disc-nolly', { kind: nk, period: np }); return X.S.discNl[k]; }
  function itemOfNl(f) { return { slug: '', vid: f.vid, name: nlName(f.name), when: '👁 ' + nfv(f.views) + ' views on ' + nlDay(), where: f.ch, handle: '', img: '', pos: { x: 0, y: 0, z: 1 } }; }
  function blankNl(nk, np, r) {
    return { kind: 'nolly', nk: nk, np: np, cat: '', city: '', part: 1, pnum: lastNum(), noPart: true, l1: r.title, l2: '', box: true, bg: 'blur', end: JSON.parse(JSON.stringify(NL_END)), endImg: '', coverImg: '', coverPos: { x: 0, y: 0, z: 1 },
      items: (nk === 'top' ? (r.films || []).slice(0, 10).reverse() : (r.films || []).slice(0, 10)).map(itemOfNl), cd: nk === 'top', caption: '', status: 'draft' };
  }
  function fillNl(p, r) { var have = p.items.map(function (x) { return x.vid; }), n = 0; (r.films || []).forEach(function (f) { if (p.items.length < 10 && have.indexOf(f.vid) < 0) { p.items.push(itemOfNl(f)); n++; } }); return n; }
  function nlPicker(p, r) {
    var s = X.sheet('<h2>＋ Add films</h2><p class="muted" style="font-size:13px;margin:4px 0 8px">' + esc(NL_RANK[p.nk] || '') + ' · ' + esc(NL_PER[p.np] || '') + ' — from your Nollywood page. Up to 12.</p><input id="nlQ" placeholder="Search a title or channel…" style="width:100%;margin-bottom:8px"><div id="nlL" style="max-height:52vh;overflow:auto"></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" id="nlOk">Done</button></div>'), q = '';
    var draw = function () {
      $('#nlL', s).innerHTML = (r.films || []).filter(function (f) { return !q || (f.name + ' ' + f.ch).toLowerCase().indexOf(q) >= 0; }).map(function (f, i) { var on = p.items.some(function (x) { return x.vid === f.vid; });
        return '<label class="aprow" style="flex-direction:row;align-items:center;flex-wrap:nowrap;gap:10px;cursor:pointer"><input type="checkbox" data-nv="' + esc(f.vid) + '"' + (on ? ' checked' : '') + ' style="width:20px;height:20px;flex:none"><div style="flex:1;min-width:0"><b>' + esc(f.name) + '</b><div class="muted" style="font-size:12.5px">' + esc(f.ch) + ' · 👁 ' + nfv(f.views) + (f.r != null ? ' · ⭐ ' + f.r + '/10' : '') + '</div></div></label>'; }).join('') || '<p class="muted">No films found.</p>';
      $$('[data-nv]', s).forEach(function (cb) { cb.onchange = function () { var f = r.films.filter(function (x) { return x.vid === cb.dataset.nv; })[0]; if (cb.checked) { if (p.items.length >= 12) { cb.checked = false; X.toast('Up to 12 films'); return; } p.items.push(itemOfNl(f)); } else p.items = p.items.filter(function (x) { return x.vid !== f.vid; }); }; });
    };
    draw(); $('#nlQ', s).oninput = function () { q = this.value.toLowerCase(); draw(); };
    $('#nlOk', s).onclick = function () { s.remove(); p.caption = caption(p); editor(); };
  }
  // 🖼️ pick the cover thumbnail: a film's YouTube picture, or ✨ one made in Auntie Tobi's blog style
  function coverPicker(p) {
    var s = X.sheet('<h2>🖼️ Pick the cover thumbnail</h2><p class="muted" style="font-size:13px;margin:4px 0 10px">Tap a film’s picture, make one in your blog style, or upload your own photo from the cover editor.</p>' +
      '<button class="btn gold" id="cpAi" style="width:100%;margin-bottom:12px">✨ Make one in my style (about a minute)</button>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">' + p.items.map(function (x, i) { return '<button type="button" data-cp="' + i + '" style="border:1.5px solid #E5E7EB;border-radius:10px;padding:0;overflow:hidden;background:#fff;cursor:pointer;text-align:left"><img data-cpi="' + esc(x.vid) + '" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#EEE"><span style="display:block;padding:6px 8px;font-size:12.5px;font-weight:700">' + (i + 1) + '. ' + esc(x.name) + '</span></button>'; }).join('') + '</div>' +
      '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="cpX">Close</button></div>');
    $$('[data-cpi]', s).forEach(function (el) { ytPhoto(el.getAttribute('data-cpi')).then(function (im) { if (im) el.src = im.src; }); });
    $('#cpX', s).onclick = function () { s.remove(); };
    $$('[data-cp]', s).forEach(function (b) { b.onclick = async function () { var it = p.items[+b.dataset.cp]; b.style.opacity = '.5'; try { var r = await X.api('disc-ytpic', { id: it.vid }); if (!r.dataUrl) throw new Error('That picture couldn’t be loaded'); var u = await X.api('disc-img-put', { dataUrl: r.dataUrl }); imgs[u.id] = imgFrom(r.dataUrl); p.coverImg = u.id; p.coverPos = { x: 0, y: 0, z: 1 }; s.remove(); X.toast('🖼️ Cover set — tap it to move or zoom'); editor(); } catch (e) { b.style.opacity = ''; X.toast(e.message); } }; });
    $('#cpAi', s).onclick = async function () {
      var b = this; b.disabled = true; b.textContent = '⏳ Making your thumbnail… (about a minute)';
      try {
        var j = await X.api('disc-nlcover', { title: p.l1, about: p.items.slice(0, 3).map(function (x) { return x.name; }).join(', ') });
        var t0 = Date.now(), tick = async function () {
          var r = await X.api('disc-nlcover-check', { job: j.job }).catch(function () { return { status: 'working' }; });
          if (r.status === 'done' && r.img) { p.coverImg = r.img; p.coverPos = { x: 0, y: 0, z: 1 }; if (document.body.contains(s)) s.remove(); X.toast('✨ Thumbnail ready — tap the cover to move or zoom'); if (X.S.discEdit === p) editor(); return; }
          if (r.status === 'error') { b.disabled = false; b.textContent = '✨ Make one in my style'; X.toast(r.error || 'Didn’t work — try again'); return; }
          if (Date.now() - t0 > 4 * 60000) { b.disabled = false; b.textContent = '✨ Make one in my style'; X.toast('Still working — try again in a minute'); return; }
          setTimeout(tick, 5000);
        }; setTimeout(tick, 8000);
      } catch (e) { b.disabled = false; b.textContent = '✨ Make one in my style'; X.toast(e.message); }
    };
  }
  // ── 🛍️ Marketplace ──
  async function loadMkt(force) { if (!X.S.discMkt || force) X.S.discMkt = (await X.api('disc-mkt')).items; return X.S.discMkt; }
  function mktProducts(p) { return (X.S.discMkt || []).filter(function (m) { return m.hasImg && (!p.cat || m.category === p.cat); }); }
  function mktUsed(pid, exceptId) { return (X.S.disc || []).filter(function (q) { return q.id !== exceptId && q.items.some(function (x) { return x.pid === pid; }); }); }
  function igOf(slug) { var b = slug ? dir().filter(function (d) { return d.slug === slug; })[0] : null; return b ? { ig: b.ig || '', town: town(b) } : { ig: '', town: '' }; }
  function itemOfMkt(m) { var d = igOf(m.bizSlug); return { slug: m.bizSlug || '', pid: m.id, name: m.business, prod: m.name, price: m.price || '', handle: d.ig, town: d.town, cat: m.category, img: '', pos: { x: 0, y: 0, z: 1 } }; }
  function mktRank(p) {
    var have = p.items.map(function (x) { return x.pid; });
    return mktProducts(p).filter(function (m) { return have.indexOf(m.id) < 0; }).map(function (m) { return { m: m, used: mktUsed(m.id, p.id) }; })
      .sort(function (a, c) { return (a.used.length - c.used.length) || ((igOf(c.m.bizSlug).ig ? 1 : 0) - (igOf(a.m.bizSlug).ig ? 1 : 0)) || String(c.m.at).localeCompare(String(a.m.at)); });
  }
  // ✨ fill up to 10 products: one per business, not featured before first, businesses with Instagram first
  function autoPickMkt(p) {
    var room = 10 - p.items.length, biz = {}, n = 0;
    p.items.forEach(function (x) { biz[String(x.name || '').toLowerCase()] = 1; });
    [true, false].forEach(function (freshOnly) {
      mktRank(p).forEach(function (r) { var k = String(r.m.business || '').toLowerCase(); if (n >= room || biz[k] || (freshOnly && r.used.length) || p.items.some(function (x) { return x.pid === r.m.id; })) return; biz[k] = 1; p.items.push(itemOfMkt(r.m)); n++; });
    });
    return n;
  }
  function blankMkt(cat) {
    var max = 0; partsOf('market:' + String(cat || 'all').toLowerCase()).forEach(function (p) { max = Math.max(max, p.part); });
    return { kind: 'market', cat: cat || '', city: '', part: max + 1, pnum: lastNum(), noPart: false, l1: cat ? 'Marketplace Finds: ' + cat : 'Marketplace Finds from Nigerian Businesses', l2: '', showPrice: true,
      end: { on: true, t1: 'Shop these and more', t2: 'on the Auntie Tobi Marketplace', t3: 'auntietobi.co.uk/marketplace' }, endImg: '', coverImg: '', coverPos: { x: 0, y: 0, z: 1 }, items: [], caption: '', status: 'draft' };
  }
  function hasEnd(p) { return (isMkt(p) || isEvL(p)) && p.end && p.end.on !== false; }
  function slideCount(p) { return p.items.length + (hasEnd(p) ? 1 : 0); }
  function who(it) { return it.handle ? '@' + String(it.handle).replace(/^@/, '') : (it.name || ''); }
  function itemOf(b) { return { slug: b.slug, name: b.name, handle: b.ig, town: town(b), cat: catOf(b), img: '', pos: { x: 0, y: 0, z: 1 } }; }
  function blankGen() {
    var max = 0; partsOf('general').forEach(function (p) { max = Math.max(max, p.part); });
    return { kind: 'general', city: '', cat: '', part: max + 1, pnum: lastNum(), noPart: false, line: 'both', l1: 'Nigerian Businesses You Should Know', l2: '', coverImg: '', coverPos: { x: 0, y: 0, z: 1 }, items: [], caption: '', status: 'draft' };
  }
  // ✨ for adverts: Business Club members first (claimed, with a photo), not already in this post, up to 10
  function fillClub(p) {
    var have = p.items.map(function (x) { return x.slug; }), room = 10 - p.items.length, n = 0;
    rankList(p, have).filter(function (r) { return club(r.b); }).sort(function (a, c) { return (a.used.length - c.used.length) || ((c.b.img ? 1 : 0) - (a.b.img ? 1 : 0)) || a.b.name.localeCompare(c.b.name); })
      .forEach(function (r) { if (n < room) { p.items.push(itemOf(r.b)); n++; } });
    return n;
  }
  // everything this business has been in (any kind of post) — shown, never blocking, in General posts
  function everIn(slug, exceptId) { return (X.S.disc || []).filter(function (q) { return q.id !== exceptId && q.items.some(function (x) { return x.slug === slug; }); }); }
  // 📣 "listed before": every other post a business has been in (newest first), as small tags
  function prevTags(slug, handle, exceptId, max) {
    var L = (X.S.disc || []).filter(function (q) { return q.id !== exceptId && q.items.some(function (x) { return slug ? x.slug === slug : String(x.handle).toLowerCase() === String(handle || '').toLowerCase(); }); })
      .sort(function (a, b) { return String(b.postedAt || b.updatedAt || '').localeCompare(String(a.postedAt || a.updatedAt || '')); });
    if (!L.length) return '';
    return L.slice(0, max || 3).map(function (u) { return '<span class="ak" style="background:#EEF0F3;color:#4B5563" title="' + esc(head(u)) + '">📣 ' + esc(head(u)) + (u.status === 'posted' ? ' · ' + esc(fmt(u.postedAt)) : ' · draft') + '</span>'; }).join(' ') +
      (L.length > (max || 3) ? ' <span class="muted" style="font-size:12px">+' + (L.length - (max || 3)) + ' more</span>' : '');
  }
  function prevCount(it, exceptId) { if (it.eid) return evUsed(it.eid, exceptId); if (it.pid) return mktUsed(it.pid, exceptId); return (X.S.disc || []).filter(function (q) { return q.id !== exceptId && q.items.some(function (x) { return it.slug ? x.slug === it.slug : String(x.handle).toLowerCase() === String(it.handle || '').toLowerCase(); }); }); }
  function blankCity(city) {
    var max = 0; partsOf('city:' + city.toLowerCase()).forEach(function (p) { max = Math.max(max, p.part); });
    return { kind: 'city', city: city, cat: '', part: max + 1, pnum: lastNum(), l1: 'Nigerian Businesses in ' + city, l2: '', coverImg: '', coverPos: { x: 0, y: 0, z: 1 }, items: [], caption: '', status: 'draft' };
  }
  function blank(cat) {
    var max = 0; partsOf(cat).forEach(function (p) { max = Math.max(max, p.part); });
    return { cat: cat, part: max + 1, pnum: lastNum(), l1: 'Nigerian ' + title(cat), l2: 'in the UK', coverImg: '', coverPos: { x: 0, y: 0, z: 1 }, items: [], caption: '', status: 'draft' };
  }

  // ── pictures ──
  function imgFrom(src) { return new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = src; }); }
  async function photo(id) { if (!id) return null; if (!imgs[id]) imgs[id] = X.api('disc-img', { id: id }).then(function (r) { return imgFrom(r.dataUrl); }, function () { return null; }); return imgs[id]; }
  async function dirPhoto(slug) { if (!slug) return null; if (!dirPics[slug]) dirPics[slug] = X.api('disc-dirpic', { slug: slug }).then(function (r) { return r.dataUrl ? imgFrom(r.dataUrl) : null; }, function () { return null; }); return dirPics[slug]; }
  var mktPics = {};
  async function mktPhoto(pid) { if (!pid) return null; if (!mktPics[pid]) mktPics[pid] = X.api('disc-mktpic', { id: pid }).then(function (r) { return r.dataUrl ? imgFrom(r.dataUrl) : null; }, function () { return null; }); return mktPics[pid]; }
  var evPics = {};
  async function evPhoto(eid) { if (!eid) return null; if (!evPics[eid]) evPics[eid] = X.api('disc-evpic', { id: eid }).then(function (r) { return r.dataUrl ? imgFrom(r.dataUrl) : null; }, function () { return null; }); return evPics[eid]; }
  var ytPics = {};
  async function ytPhoto(vid) { if (!vid) return null; if (!ytPics[vid]) ytPics[vid] = X.api('disc-ytpic', { id: vid }).then(function (r) { return r.dataUrl ? imgFrom(r.dataUrl) : null; }, function () { return null; }); return ytPics[vid]; }
  async function itemPhoto(it) { return (it.img && await photo(it.img)) || (it.pid ? await mktPhoto(it.pid) : null) || (it.eid ? await evPhoto(it.eid) : null) || (it.vid ? await ytPhoto(it.vid) : null) || await dirPhoto(it.slug); }
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, 1500 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.86)); };
      im.onerror = function () { bad(new Error('That photo couldn’t be read — try a JPG or PNG.')); }; im.src = u;
    });
  }
  async function upload(file) { var d = await shrink(file), r = await X.api('disc-img-put', { dataUrl: d }); imgs[r.id] = imgFrom(d); return r.id; }

  // ── drawing ──
  function drawPhoto(ctx, im, pos, label) {
    ctx.fillStyle = '#E9E6DF'; ctx.fillRect(0, 0, W, H);
    if (!im) { ctx.fillStyle = '#9AA1AB'; ctx.font = '700 46px ' + FT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label ? '📷 Add a photo of ' + label : '📷 Add a photo', W / 2, H * 0.42); ctx.textAlign = 'left'; return; }
    pos = pos || { x: 0, y: 0, z: 1 };
    var k = Math.max(W / im.naturalWidth, H / im.naturalHeight) * (pos.z || 1), dw = im.naturalWidth * k, dh = im.naturalHeight * k;
    ctx.drawImage(im, (W - dw) / 2 + (pos.x || 0) * (dw - W) / 2, (H - dh) / 2 + (pos.y || 0) * (dh - H) / 2, dw, dh);
  }
  function brush(ctx, x, y, w) {
    ctx.save();
    for (var i = 0; i < 16; i++) {
      var s = i * 7.13, t = 10 + rnd(s) * 18, yy = y - 6 + (rnd(s + 1) - 0.5) * 30;
      var xs = x + rnd(s + 2) * w * 0.1, xe = x + w - rnd(s + 3) * w * 0.08, mid = (xs + xe) / 2;
      ctx.globalAlpha = 0.7 + rnd(s + 4) * 0.25; ctx.fillStyle = i % 3 === 2 ? '#E9B43A' : GOLD;
      ctx.beginPath(); ctx.moveTo(xs, yy + t * 0.5); ctx.quadraticCurveTo(mid, yy - 4 - rnd(s + 5) * 6, xe, yy); ctx.lineTo(xe - 14, yy + t * 0.55); ctx.quadraticCurveTo(mid, yy + t + rnd(s + 6) * 4, xs + 16, yy + t); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#F6E7C1'; ctx.lineCap = 'round';
    for (var j = 0; j < 7; j++) { var q = 50 + j * 3.7, y2 = y + (rnd(q) - 0.3) * 26, x1 = x + rnd(q + 1) * w * 0.7, len = 60 + rnd(q + 2) * w * 0.3; ctx.globalAlpha = 0.75; ctx.lineWidth = 2 + rnd(q + 3) * 3; ctx.beginPath(); ctx.moveTo(x1, y2); ctx.lineTo(Math.min(x + w, x1 + len), y2 - 1); ctx.stroke(); }
    ctx.restore();
  }
  function fit(ctx, txt, weight, start, maxW) { var s = start; ctx.font = weight + ' ' + s + 'px ' + FT; while (s > 24 && ctx.measureText(txt).width > maxW) { s -= 2; ctx.font = weight + ' ' + s + 'px ' + FT; } return s; }
  // cover: one capitals headline "NIGERIAN BAKERS IN THE UK - PART I" in a wide white box with a green border
  function ksz(v) { v = Number(v); return v >= 0.6 && v <= 1.5 ? v : 1; }
  function wrap(ctx, words, maxW) { var out = [], line = ''; words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (line && ctx.measureText(t).width > maxW) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; }
  function drawCover(ctx, p, im) {
    drawPhoto(ctx, im, p.coverPos);
    var text = head(p).replace(' – Part ', ' - Part '); if (!p.coverLower) text = text.toUpperCase();
    var kc = ksz(p.cs), bw = W * 0.92, bx = (W - bw) / 2, inner = bw - 110, s = Math.round(70 * kc), lines, maxL = kc > 1 ? 4 : 3;
    do { ctx.font = '700 ' + s + 'px ' + FT; lines = wrap(ctx, text.split(/\s+/), inner); s -= 2; } while ((lines.length > maxL || lines.some(function (l) { return ctx.measureText(l).width > inner; })) && s > 30 * kc);
    s += 2; var lh = s * 1.42, bh = lines.length * lh + 96, by = H - bh - 56;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.14)'; ctx.shadowBlur = 20; ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, bw, bh); ctx.restore();
    ctx.lineWidth = 6; ctx.strokeStyle = GREEN; ctx.strokeRect(bx + 3, by + 3, bw - 6, bh - 6);
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 ' + s + 'px ' + FT;
    lines.forEach(function (l, i) { ctx.fillText(l, W / 2, by + 48 + lh * (i + 0.5)); });
    ctx.textAlign = 'left';
  }
  function drawBiz(ctx, it, im, p) {
    drawPhoto(ctx, im, it.pos, it.name);
    var a = '@' + String(it.handle || '').replace(/^@/, ''), B = line(p, it).split(' · ').filter(Boolean);
    var s = Math.round(50 * ksz(p && p.ts)), meas = function () { return Math.max.apply(null, [a].concat(B).map(function (t) { return ctx.measureText(t).width; })); }; ctx.font = '700 ' + s + 'px ' + FT;
    var tw = meas();
    if (tw > W - 140) { s = Math.floor(s * (W - 140) / tw); ctx.font = '700 ' + s + 'px ' + FT; tw = meas(); }
    var bw = Math.max(W * 0.62, tw + 76), bh = (1 + B.length) * s * 1.3 + 46, bx = 26, by = H - bh - 30;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, bw, bh); ctx.restore();
    ctx.lineWidth = 7; ctx.strokeStyle = GREEN; ctx.strokeRect(bx + 3.5, by + 3.5, bw - 7, bh - 7);
    ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText(a, bx + 36, by + 23 + s * 0.65); B.forEach(function (t, k) { ctx.fillText(t, bx + 30, by + 23 + s * (1.95 + 1.3 * k)); });
  }
  // 🛍️ product slide: photo + white box with the product name, price (if on) and @handle
  function drawProd(ctx, it, im, p) {
    drawPhoto(ctx, im, it.pos, it.prod || it.name);
    var nm = String(it.prod || '').trim(), pr = p.showPrice !== false ? String(it.price || '').trim() : '', h = who(it), tn = p.showTown && it.town ? '📍 ' + String(it.town).trim() : '';
    if (pr && /^\d/.test(pr)) pr = '£' + pr;
    var kt = ksz(p && p.ts), maxW = W - 140, s = Math.round(50 * kt); ctx.font = '700 ' + s + 'px ' + FT;
    var L = wrap(ctx, nm.split(/\s+/), maxW); if (L.length > 2) { L = L.slice(0, 2); L[1] = L[1].replace(/\s*\S*$/, '') + '…'; }
    var small = Math.round(40 * kt), widths = L.map(function (l) { return ctx.measureText(l).width; });
    ctx.font = '600 ' + small + 'px ' + FT; widths.push(ctx.measureText(h).width); if (tn) widths.push(ctx.measureText(tn).width); if (pr) { ctx.font = '800 ' + (small + 4) + 'px ' + FT; widths.push(ctx.measureText(pr).width); }
    var tw = Math.max.apply(null, widths.concat([0])), rows = L.length + (pr ? 1 : 0) + (h ? 1 : 0) + (tn ? 1 : 0);
    var bw = Math.min(W - 52, Math.max(W * 0.62, tw + 80)), bh = L.length * s * 1.22 + (pr ? (small + 4) * 1.35 : 0) + (h ? small * 1.35 : 0) + (tn ? small * 1.35 : 0) + 50, bx = 26, by = H - bh - 30;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, bw, bh); ctx.restore();
    ctx.lineWidth = 7; ctx.strokeStyle = GREEN; ctx.strokeRect(bx + 3.5, by + 3.5, bw - 7, bh - 7);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; var y = by + 25;
    ctx.fillStyle = INK; ctx.font = '700 ' + s + 'px ' + FT; L.forEach(function (l) { ctx.fillText(l, bx + 36, y + s * 0.61); y += s * 1.22; });
    if (pr) { ctx.fillStyle = GREEN; ctx.font = '800 ' + (small + 4) + 'px ' + FT; ctx.fillText(pr, bx + 36, y + (small + 4) * 0.68); y += (small + 4) * 1.35; }
    if (h) { ctx.fillStyle = '#374151'; ctx.font = '600 ' + small + 'px ' + FT; ctx.fillText(h, bx + 36, y + small * 0.68); y += small * 1.35; }
    if (tn) { ctx.fillStyle = '#374151'; ctx.font = '600 ' + small + 'px ' + FT; ctx.fillText(tn, bx + 36, y + small * 0.68); }
    return rows;
  }
  // 🎉 event slide: the whole flyer (never cropped at zoom 1) on white or on a blurred copy of itself (part.bg), and — if the white box is on —
  // the name, date, town and @handle in a white box underneath it
  function evBox(ctx, it, p) {
    var nm = String(it.name || '').trim(), wh = String(it.when || '').trim(), tn = String(it.where || '').trim(), h = it.handle ? '@' + String(it.handle).replace(/^@/, '') : '';
    var kt = ksz(p && p.ts), maxW = W - 140, s = Math.round(48 * kt), small = Math.round(38 * kt); ctx.font = '700 ' + s + 'px ' + FT;
    var L = wrap(ctx, nm.split(/\s+/), maxW); if (L.length > 2) { L = L.slice(0, 2); L[1] = L[1].replace(/\s*\S*$/, '') + '…'; }
    var rows = [], widths = L.map(function (l) { return ctx.measureText(l).width; });
    if (wh) rows.push({ t: '📅 ' + wh, c: GREEN, f: '800 ' + small + 'px ' + FT });
    if (tn) rows.push({ t: '📍 ' + tn, c: '#374151', f: '600 ' + small + 'px ' + FT });
    if (h) rows.push({ t: h, c: '#374151', f: '600 ' + small + 'px ' + FT });
    rows.forEach(function (r) { ctx.font = r.f; widths.push(ctx.measureText(r.t).width); });
    var tw = Math.max.apply(null, widths.concat([0])), bw = Math.min(W - 52, Math.max(W * 0.62, tw + 80)), bh = L.length * s * 1.22 + rows.length * small * 1.38 + 50;
    return { L: L, rows: rows, s: s, small: small, bw: bw, bh: bh, bx: 26, by: H - bh - 30 };
  }
  function drawFlyer(ctx, im, pos, area, blur) {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    if (!im) { ctx.fillStyle = '#9AA1AB'; ctx.font = '700 46px ' + FT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('📷 Add the event flyer', W / 2, area.h * 0.45); ctx.textAlign = 'left'; return; }
    var nw = im.naturalWidth, nh = im.naturalHeight;
    if (blur) {   // a soft, darkened, blurred copy of the flyer behind it
      var kc = Math.max(W / nw, H / nh);
      ctx.save(); try { ctx.filter = 'blur(38px) brightness(0.8)'; } catch (e) {} ctx.drawImage(im, (W - nw * kc) / 2 - 40, (H - nh * kc) / 2 - 40, nw * kc + 80, nh * kc + 80); ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(0, 0, W, H);
    }
    pos = pos || { x: 0, y: 0, z: 1 };
    var k = Math.min(W / nw, area.h / nh) * (pos.z || 1), dw = nw * k, dh = nh * k;
    var x = (W - dw) / 2 + (dw > W ? (pos.x || 0) * (dw - W) / 2 : 0), y = (area.h - dh) / 2 + (dh > area.h ? (pos.y || 0) * (dh - area.h) / 2 : 0);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, area.h); ctx.clip(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 24; ctx.drawImage(im, x, y, dw, dh); ctx.restore();
  }
  function drawEv(ctx, it, im, p) {
    var on = p.box !== false, b = on ? evBox(ctx, it, p) : null;
    drawFlyer(ctx, im, it.pos, { h: on ? b.by - 14 : H }, p.bg === 'blur');
    if (!on) return;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff'; ctx.fillRect(b.bx, b.by, b.bw, b.bh); ctx.restore();
    ctx.lineWidth = 7; ctx.strokeStyle = GREEN; ctx.strokeRect(b.bx + 3.5, b.by + 3.5, b.bw - 7, b.bh - 7);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; var y = b.by + 25;
    ctx.fillStyle = INK; ctx.font = '700 ' + b.s + 'px ' + FT; b.L.forEach(function (l) { ctx.fillText(l, b.bx + 36, y + b.s * 0.61); y += b.s * 1.22; });
    b.rows.forEach(function (r) { ctx.fillStyle = r.c; ctx.font = r.f; ctx.fillText(r.t, b.bx + 36, y + b.small * 0.7); y += b.small * 1.38; });
  }
  function nlBox(ctx, it, n, p) {
    var nm = (n ? '#' + n + ' ' : '') + nlName(it.name), rows = [];
    var kt = ksz(p && p.ts), sm = Math.round(38 * kt);
    if (it.where) rows.push({ t: '🎬 ' + String(it.where).trim(), c: '#374151', f: '600 ' + sm + 'px ' + FT });
    if (it.when) rows.push({ t: nlWhen(it, p).trim(), c: '#374151', f: '600 ' + sm + 'px ' + FT });
    var s = Math.round(50 * kt), maxW = W - 140; ctx.font = '800 ' + s + 'px ' + FT;
    var L = wrap(ctx, nm.split(/\s+/), maxW); if (L.length > 2) { L = L.slice(0, 2); L[1] = L[1].replace(/\s*\S*$/, '') + '…'; }
    var widths = L.map(function (l) { return ctx.measureText(l).width; }); rows.forEach(function (r) { ctx.font = r.f; widths.push(ctx.measureText(r.t).width); });
    var bw = Math.min(W - 52, Math.max(W * 0.66, Math.max.apply(null, widths) + 80)), bh = L.length * s * 1.22 + rows.length * sm * 1.38 + 50;
    return { L: L, rows: rows, s: s, small: sm, bw: bw, bh: bh, bx: 26, by: H - bh - 30 };
  }
  function drawNl(ctx, it, im, p, n) {
    var on = p.box !== false, b = on ? nlBox(ctx, it, n, p) : null;
    drawFlyer(ctx, im, it.pos, { h: on ? b.by - 14 : H }, p.bg !== 'white');
    if (!on) return;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.2)'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff'; ctx.fillRect(b.bx, b.by, b.bw, b.bh); ctx.restore();
    ctx.lineWidth = 7; ctx.strokeStyle = GREEN; ctx.strokeRect(b.bx + 3.5, b.by + 3.5, b.bw - 7, b.bh - 7);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; var y = b.by + 25;
    ctx.fillStyle = INK; ctx.font = '800 ' + b.s + 'px ' + FT; b.L.forEach(function (l) { ctx.fillText(l, b.bx + 36, y + b.s * 0.61); y += b.s * 1.22; });
    b.rows.forEach(function (r) { ctx.fillStyle = r.c; ctx.font = r.f; ctx.fillText(r.t, b.bx + 36, y + b.small * 0.7); y += b.small * 1.38; });
  }
  // the frame the flyer is fitted into, for dragging it in the slide editor
  function evArea(p, it) { if (p.box === false) return H; var c = document.createElement('canvas').getContext('2d'); return (isNl(p) ? nlBox(c, it, 1, p) : evBox(c, it, p)).by - 14; }
  // 🛍️ last slide: your words on a green background (or your photo) in a white box
  function drawEnd(ctx, p, im) {
    var wh = !im && p.endBg === 'white';   // ⬜ white background (soft green circles), else green, or your photo
    if (im) drawPhoto(ctx, im, p.endPos); else { ctx.fillStyle = wh ? '#FFFFFF' : GREEN; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = wh ? 0.06 : 0.12; ctx.fillStyle = wh ? GREEN : '#fff'; for (var i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(rnd(i) * W, rnd(i + 9) * H, 90 + rnd(i + 3) * 160, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; }
    var e = p.end || {}, t1 = String(e.t1 || '').trim(), t2 = String(e.t2 || '').trim(), t3 = String(e.t3 || '').trim();
    var bw = W * 0.86, bx = (W - bw) / 2, inner = bw - 100;
    var ke = ksz(p.ts), s1 = Math.round(74 * ke), L1; do { ctx.font = '800 ' + s1 + 'px ' + FT; L1 = t1 ? wrap(ctx, t1.split(/\s+/), inner) : []; s1 -= 2; } while (L1.length > 3 && s1 > 36); s1 += 2;
    var s2 = Math.round(50 * ke), L2; do { ctx.font = '600 ' + s2 + 'px ' + FT; L2 = t2 ? wrap(ctx, t2.split(/\s+/), inner) : []; s2 -= 2; } while (L2.length > 3 && s2 > 28); s2 += 2;
    var s3 = fit(ctx, t3, '800', Math.round(46 * ke), inner);
    var bh = L1.length * s1 * 1.2 + L2.length * s2 * 1.3 + (t3 ? s3 * 1.6 + 20 : 0) + 110, by = (H - bh) / 2;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 24; ctx.fillStyle = '#fff'; ctx.fillRect(bx, by, bw, bh); ctx.restore();
    ctx.lineWidth = 6; ctx.strokeStyle = GREEN; ctx.strokeRect(bx + 3, by + 3, bw - 6, bh - 6);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; var y = by + 55;
    ctx.fillStyle = INK; ctx.font = '800 ' + s1 + 'px ' + FT; L1.forEach(function (l) { ctx.fillText(l, W / 2, y + s1 * 0.6); y += s1 * 1.2; });
    ctx.fillStyle = '#374151'; ctx.font = '600 ' + s2 + 'px ' + FT; L2.forEach(function (l) { ctx.fillText(l, W / 2, y + s2 * 0.65); y += s2 * 1.3; });
    if (t3) { y += 20; brush(ctx, W / 2 - Math.min(inner, ctx.measureText(t3).width + 120) / 2, y + s3 * 0.5, Math.min(inner, ctx.measureText(t3).width + 120)); ctx.fillStyle = INK; ctx.font = '800 ' + s3 + 'px ' + FT; ctx.fillText(t3, W / 2, y + s3 * 0.6); }
    ctx.textAlign = 'left';
  }
  async function render(p, i, scale) {
    var c = document.createElement('canvas'); c.width = W * (scale || 1); c.height = H * (scale || 1);
    var ctx = c.getContext('2d'); ctx.scale(scale || 1, scale || 1);
    if (i < 0) drawCover(ctx, p, await coverPhoto(p)); else if (i >= p.items.length) drawEnd(ctx, p, await photo(p.endImg)); else if (isMkt(p)) drawProd(ctx, p.items[i], await itemPhoto(p.items[i]), p); else if (isNl(p)) drawNl(ctx, p.items[i], await itemPhoto(p.items[i]), p, nlNum(p, i)); else if (isEv(p)) drawEv(ctx, p.items[i], await itemPhoto(p.items[i]), p); else drawBiz(ctx, p.items[i], await itemPhoto(p.items[i]), p);
    return c;
  }
  // 🎉 an events post with no cover photo of its own uses the first event's flyer
  async function coverPhoto(p) { return (await photo(p.coverImg)) || (isEvL(p) && !p.coverImg && p.items[0] ? await itemPhoto(p.items[0]) : null); }
  async function fontsReady() { try { await document.fonts.load('700 50px Inter'); } catch (e) {} }

  // ── caption ──
  function hashtags(cat) {
    var t = title(cat).replace(/[^A-Za-z0-9]/g, '');
    return ['#Nigerian' + t + 'UK', '#' + t + 'UK', '#NigerianBusinessesUK', '#SupportNigerianBusinesses', '#AuntieTobi'].join(' ');   // Instagram allows 5
  }
  function cityTags(city) {
    var t = title(city).replace(/[^A-Za-z0-9]/g, '');
    return ['#NigeriansIn' + t, '#' + t + 'Business', '#NigerianBusinessesUK', '#SupportNigerianBusinesses', '#AuntieTobi'].join(' ');   // Instagram allows 5
  }
  function caption(p) {
    if (isNl(p)) {
      return '🎬 ' + head(p) + ' 🍿\n\n' +
        'Looking for a good Nollywood film to watch? These are ' + (p.nk === 'choice' ? 'the top-rated by Auntie Tobi viewers' : p.nk === 'trending' ? 'trending on YouTube right now' : 'the most watched on YouTube') + ' 👇🏾\n\n' +
        p.items.map(function (x, i) { return '#' + nlNum(p, i) + ' ' + nlName(x.name) + (x.where ? ' — ' + x.where : ''); }).join('\n') +
        '\n\nWhich have you watched? Rate them 1–10 in the comments — write the number and your score, e.g. “#3 8” 👇🏾\n\n▶ All free to watch on the films’ official YouTube channels\n🎯 Not sure what to watch tonight? Pick by mood on the Auntie Tobi app — link in bio\n📌 Save this for movie night · 📤 Share with your movie buddy\n\n' +
        ['#AuntieTobiTop10', '#Nollywood', '#NollywoodMovies', '#NigeriansInUK', '#AuntieTobi'].join(' ');
    }
    if (isEv(p)) {
      return '🎉 ' + head(p) + ' 💚\n\n' +
        'Upcoming Nigerian events in the UK you don’t want to miss 👇🏾\n\n' +
        p.items.map(function (x, i) { var bits = [x.when, x.where ? '📍 ' + x.where : '', x.handle ? '@' + String(x.handle).replace(/^@/, '') : ''].filter(Boolean).join(' · '); return (i + 1) + '. ' + (x.name || '') + (bits ? ' — ' + bits : ''); }).join('\n') +
        '\n\n🎟️ Details, tickets and more events on the Auntie Tobi app — link in bio\n📌 Save this · 📤 Tag who you’re going with\n🎉 Hosting an event? Add it free at auntietobi.co.uk/add-event\n\n' +
        ['#NigerianEventsUK', '#NaijaEventsUK', '#NigeriansInUK', '#WhatsOnUK', '#AuntieTobi'].join(' ');
    }
    if (isMkt(p)) {
      var sp = p.showPrice !== false;
      return '🛍️ ' + head(p) + ' 💚\n\n' +
        (p.cat ? 'Lovely ' + p.cat.toLowerCase() + ' finds from Nigerian businesses in the UK 👇🏾' : 'Lovely finds from Nigerian businesses in the UK 👇🏾') + '\n\n' +
        p.items.map(function (x, i) { var pr = sp && x.price ? (/^\d/.test(x.price) ? '£' + x.price : x.price) : ''; return (i + 1) + '. ' + (x.prod || '') + (pr ? ' — ' + pr : '') + (x.handle || x.name ? ' · ' + who(x) : ''); }).join('\n') +
        '\n\n🛒 Shop these and more on the Auntie Tobi Marketplace — link in bio\n📌 Save this for later · 📤 Share with a friend\n💚 Sell on the Auntie Tobi Marketplace too — join the Business Club\n\n' +
        ['#NigerianBusinessesUK', '#ShopNigerian', '#SupportSmallBusiness', '#NigeriansInUK', '#AuntieTobi'].join(' ');
    }
    if (isGen(p)) {
      return '🇳🇬 ' + head(p) + ' 💚\n\n' +
        'Support these amazing Nigerian businesses in the UK 👇🏾\n\n' +
        p.items.map(function (x, i) { var bits = [x.cat, x.town ? '📍 ' + x.town : ''].filter(Boolean).join(' · '); return (i + 1) + '. @' + x.handle + (bits ? ' — ' + bits : ''); }).join('\n') +
        '\n\n💚 Follow, save and share to show them some love\n📌 Save this for later · 📤 Share with a friend\n💚 Find more Nigerian businesses near you on the Auntie Tobi app — link in bio\n\n' +
        '🔎 Nigerian businesses UK · Nigerian-owned businesses near me\n\n' + ['#NigerianBusinessesUK', '#SupportNigerianBusinesses', '#SupportSmallBusiness', '#NigeriansInUK', '#AuntieTobi'].join(' ');
    }
    if (isCity(p)) {
      var c = p.city;
      return '🇳🇬 ' + head(p) + ' 💚\n\n' +
        'Looking for Nigerian businesses in ' + c + '? Here are ' + p.items.length + ' amazing local businesses to support 👇🏾\n\n' +
        p.items.map(function (x, i) { return (i + 1) + '. @' + x.handle + (x.cat ? ' — ' + x.cat : ''); }).join('\n') +
        '\n\nKnow a great Nigerian business in ' + c + ' we should feature next? Tell us in the comments 👇🏾\n\n' +
        '📌 Save this for later · 📤 Share with a friend in ' + c + '\n💚 Find more Nigerian businesses near you on the Auntie Tobi app — link in bio\n\n' +
        '🔎 Nigerian businesses in ' + c + ' · Nigerian food, beauty and services in ' + c + '\n\n' + cityTags(c);
    }
    var what = String(p.cat || 'businesses').toLowerCase();
    return '🇳🇬 ' + head(p) + ' 💚\n\n' +
      'Looking for Nigerian ' + what + ' near you? Here are ' + p.items.length + ' amazing businesses across the UK 👇🏾\n\n' +
      p.items.map(function (x, i) { return (i + 1) + '. @' + x.handle + (x.town ? ' — 📍 ' + x.town : ''); }).join('\n') +
      '\n\nKnow a great Nigerian ' + what.replace(/s$/, '') + ' we should feature next? Tell us in the comments 👇🏾\n\n' +
      '📌 Save this for later · 📤 Share with a friend\n💚 Find more Nigerian businesses near you on the Auntie Tobi app — link in bio\n\n' +
      '🔎 Nigerian ' + what + ' in the UK · Nigerian ' + what + ' near me\n\n' + hashtags(p.cat);
  }

  // ── list page ──
  function view() {
    $('#ttl').textContent = 'Discovery posts'; $('#topRight').innerHTML = '';
    if (X.S.discEdit) return editor();
    $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>';
    load().then(listPage, function (e) { $('#view').innerHTML = '<div class="wrap"><div class="err">' + esc(e.message) + '</div></div>'; });
  }
  // 📝 turn a discovery post into an SEO blog article — one article per category / city / title (later parts are added to it)
  var BLOG = {}, BLOGJOB = {};
  function blogBtn(p) {
    var st = BLOG[p.id], busy = BLOGJOB[p.id];
    var label = busy ? '⏳ Writing…' : st && st.inIt ? (st.live ? '📝 In the blog ✓' : '📝 Blog draft ✓') : st && st.has ? '📝 Add to the blog' : '📝 Make a blog post';
    var tip = st && st.inIt ? 'Already in the article “' + st.group + '” — press to rewrite it' : st && st.has ? 'Add these to the article “' + st.group + '”' : 'Write an SEO blog article from this post';
    return '<button class="btn ' + (st && st.inIt ? 'ghost' : 'primary') + ' sm" data-dblog="' + p.id + '" title="' + esc(tip) + '" style="margin-right:6px;white-space:nowrap"' + (busy ? ' disabled' : '') + '>' + label + '</button>';
  }
  async function loadBlog() { try { BLOG = (await X.api('seo-discstate', {})).parts || {}; } catch (e) { BLOG = {}; } }
  async function makeBlog(id) {
    var p = (X.S.disc || []).filter(function (q) { return q.id === id; })[0]; if (!p) return;
    var st = BLOG[id] || {};
    var msg = st.inIt ? 'Rewrite the blog article “' + st.group + '” with these businesses?' : st.has ? 'Add these to the blog article “' + st.group + '”?' + (st.live ? ' It is live, so the update goes live straight away.' : '') : 'Write an SEO blog article from this post? It waits in 📝 SEO Blog for your approval. Takes about 2 minutes.';
    if (!confirm(msg)) return;
    try {
      var r = await X.api('seo-disc', { id: id }); BLOGJOB[id] = r.job; listPage(); X.toast('📝 Writing the article — about 2 minutes. You can leave this page.');
      var n = 0, t = setInterval(async function () {
        if (++n > 40) { clearInterval(t); delete BLOGJOB[id]; return; }
        try { var j = await X.api('seo-job', { job: r.job }); if (j.status === 'done' || j.status === 'error') { clearInterval(t); delete BLOGJOB[id]; X.toast(j.status === 'done' ? (j.live ? '✅ The live article has been updated' : '✅ The article is waiting in 📝 SEO Blog for your approval') : '⚠️ ' + j.error); await loadBlog(); if ($('[data-dblog]')) listPage(); } } catch (e) { clearInterval(t); delete BLOGJOB[id]; }
      }, 8000);
    } catch (e) { X.toast(e.message); }
  }
  function listPage() {
    if (!listPage.blog) { listPage.blog = 1; loadBlog().then(function () { if ($('[data-dblog]')) listPage(); }); }
    var C = cats(), P = X.S.disc || [];
    $('#view').innerHTML = '<div class="wrap">' +
      '<div class="card" style="padding:14px 16px;margin-bottom:12px"><b>＋ New discovery post</b>' +
      '<div class="row" style="gap:6px;margin:8px 0 6px"><button class="btn sm ' + (X.S.discMode === 'city' || X.S.discMode === 'gen' || X.S.discMode === 'nl' ? 'ghost' : 'primary') + '" data-dm="cat">🏷️ By category</button><button class="btn sm ' + (X.S.discMode === 'city' ? 'primary' : 'ghost') + '" data-dm="city">🏙️ By city</button><button class="btn sm ' + (X.S.discMode === 'gen' ? 'primary' : 'ghost') + '" data-dm="gen">✨ General / Advert</button><button class="btn sm ' + (X.S.discMode === 'mkt' ? 'primary' : 'ghost') + '" data-dm="mkt">🛍️ Marketplace products</button><button class="btn sm ' + (X.S.discMode === 'ev' ? 'primary' : 'ghost') + '" data-dm="ev">🎉 Upcoming events</button><button class="btn sm ' + (X.S.discMode === 'nl' ? 'primary' : 'ghost') + '" data-dm="nl">🎬 Nollywood movies</button></div>' +
      (X.S.discMode === 'nl' ? '<p class="muted" style="font-size:13px;margin:4px 0 8px">The top films from your 🎬 Nollywood page — each slide shows the film’s YouTube picture, channel and views. You pick the cover thumbnail, change the films and the title, and 📝 Make a blog post turns it into the matching blog with your thumbnail.</p>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><select id="dcNlK" style="width:auto">' + Object.keys(NL_RANK).map(function (k) { return '<option value="' + k + '"' + ((X.S.discNlK || 'top') === k ? ' selected' : '') + '>' + NL_RANK[k] + '</option>'; }).join('') + '</select>' +
        '<select id="dcNlP" style="width:auto">' + Object.keys(NL_PER).map(function (k) { return '<option value="' + k + '"' + ((X.S.discNlP || 'year') === k ? ' selected' : '') + '>' + NL_PER[k] + '</option>'; }).join('') + '</select><button class="btn primary" id="dcNewNl">✨ Start the post</button></div></div>' :
      X.S.discMode === 'ev' ? (X.S.discEv ? '<p class="muted" style="font-size:13px;margin:4px 0 8px">Upcoming events, soonest first. HQ picks up to ' + EV_MAX + ' — not featured before first — and you can change any of them, the title, the white box and the last slide.</p>' +
        '<label style="display:flex;align-items:center;gap:8px;margin:0 0 8px;font-weight:600;font-size:13.5px"><input type="checkbox" id="dcEvSubs"' + (X.S.discEvSubs ? ' checked' : '') + ' style="width:18px;height:18px"> Also include “Add your event” submissions waiting for approval</label>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><span class="muted" style="flex:1;min-width:200px;font-size:13px">' + evAll(true).filter(function (e) { return e.src === 'app'; }).length + ' upcoming in the app' + (evAll(true).some(function (e) { return e.src === 'sub'; }) ? ' · ' + evAll(true).filter(function (e) { return e.src === 'sub'; }).length + ' waiting for approval' : '') + '</span><button class="btn primary" id="dcNewEv">✨ Start</button></div></div>' : '<p class="muted">Loading upcoming events…</p></div>') :
      (X.S.discMode === 'mkt' ? (X.S.discMkt ? '<p class="muted" style="font-size:13px;margin:4px 0 8px">Live Marketplace products with a photo. HQ picks up to 10 — <b>one per business</b>, not featured before first — and you can change any of them, the title, prices on or off and the last slide.</p><div class="row" style="gap:8px;flex-wrap:wrap"><select id="dcMkt" style="flex:1;min-width:200px"><option value="">All categories — ' + mktProducts({}).length + ' products</option>' + (function () { var c = {}; mktProducts({}).forEach(function (m) { c[m.category] = (c[m.category] || 0) + 1; }); return Object.keys(c).sort().map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + ' — ' + c[k] + ' product' + (c[k] === 1 ? '' : 's') + '</option>'; }).join(''); })() + '</select><button class="btn primary" id="dcNewMkt">✨ Start</button></div></div>' : '<p class="muted">Loading Marketplace products…</p></div>') :
      (X.S.discMode === 'gen' ? '<p class="muted" style="font-size:13px;margin:4px 0 8px">For adverts and mixed posts: any title (with or without “Part”), any businesses from the whole directory — add them yourself, or fill with Business Club members.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn primary" id="dcNewGen">✨ Start a general post</button></div></div>'
      : X.S.discMode === 'city' ? '<p class="muted" style="font-size:13px;margin:4px 0 8px">Choose a town or city. HQ picks up to 10 businesses with Instagram — <b>one per category</b>, claimed first, not featured in this city before — and you can change any of them or the title.</p>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap"><select id="dcCity" style="flex:1;min-width:200px">' + cities().filter(function (c) { return c.ig; }).map(function (c) { var n = partsOf('city:' + c.city.toLowerCase()).length; return '<option value="' + esc(c.city) + '">' + esc(c.city) + ' — ' + c.ig + ' with Instagram · ' + c.nc + ' categor' + (c.nc === 1 ? 'y' : 'ies') + (n ? ' · ' + n + ' post' + (n > 1 ? 's' : '') + ' so far' : '') + '</option>'; }).join('') + '</select><button class="btn primary" id="dcNewCity">✨ Start Part …</button></div></div>'
      : '<p class="muted" style="font-size:13px;margin:4px 0 8px">Choose a category from your Business directory. HQ picks 10 businesses with Instagram — claimed first, from different towns, not featured before — and you can change any of them.</p>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><select id="dcCat" style="flex:1;min-width:200px">' + C.filter(function (c) { return c.ig; }).map(function (c) { var n = partsOf(c.cat).length; return '<option value="' + esc(c.cat) + '">' + esc(title(c.cat)) + ' — ' + c.ig + ' with Instagram' + (n ? ' · ' + n + ' post' + (n > 1 ? 's' : '') + ' so far' : '') + '</option>'; }).join('') + '</select><button class="btn primary" id="dcNew">✨ Start Part …</button></div></div>'))) +
      '<div class="card" style="padding:4px 14px">' + (P.length ? P.map(function (p) {
        return '<div class="aprow" style="cursor:pointer;flex-direction:row;align-items:center;flex-wrap:nowrap" data-dp="' + p.id + '"><div style="flex:1;min-width:0">' + (isNl(p) ? '<span title="Nollywood movies post">🎬</span> ' : isEv(p) ? '<span title="Upcoming events post">🎉</span> ' : isMkt(p) ? '<span title="Marketplace post">🛍️</span> ' : isCity(p) ? '<span title="City post">🏙️</span> ' : isGen(p) ? '<span title="General / advert post">✨</span> ' : '') + '<b>' + esc(head(p)) + '</b> ' +
          (p.status === 'posted' ? '<span class="ak" style="background:#057A44">✅ Posted ' + esc(fmt(p.postedAt)) + '</span>' : '<span class="ak" style="background:#EEF0F3;color:#6B7280">Draft</span>') +
          '<div class="muted" style="font-size:12.5px">' + p.items.length + (isNl(p) ? ' films' : isEv(p) ? ' events' : isMkt(p) ? ' products' : ' businesses') + ' · ' + esc(p.items.map(function (x) { return isEvL(p) ? x.name : isMkt(p) ? x.prod : isCity(p) || isGen(p) ? x.cat : x.town; }).filter(Boolean).filter(function (t, i, a) { return a.indexOf(t) === i; }).slice(0, 5).join(', ')) + '</div></div>' + (p.status === 'posted' ? '<button class="btn ghost sm" data-dboost="' + p.id + '" title="After posting checklist" style="margin-right:6px">🚀</button>' : '') + blogBtn(p) + '<span style="font-size:20px;color:#9CA3AF">›</span></div>';
      }).join('') : '<p class="muted" style="padding:12px 0">No discovery posts yet.</p>') + '</div></div>';
    $$('[data-dm]').forEach(function (b) { b.onclick = function () { X.S.discMode = b.dataset.dm; listPage(); }; });
    if (X.S.discMode === 'mkt' && !X.S.discMkt) loadMkt().then(listPage, function (e) { X.toast(e.message); });
    if (X.S.discMode === 'ev' && !X.S.discEv) loadEv().then(listPage, function (e) { X.toast(e.message); });
    if ($('#dcNewNl')) {
      var nlK = $('#dcNlK'), nlP = $('#dcNlP'), nlSync = function () { X.S.discNlK = nlK.value; if (nlK.value !== 'top' && nlP.value === 'all') nlP.value = 'year'; X.S.discNlP = nlP.value; [].forEach.call(nlP.options, function (o) { o.disabled = nlK.value !== 'top' && o.value === 'all'; }); };
      nlK.onchange = nlP.onchange = nlSync; nlSync();
      $('#dcNewNl').onclick = async function () { var b = this; b.disabled = true; b.textContent = '⏳ Getting the films…'; try { var r = await loadNl(nlK.value, nlP.value), p = blankNl(nlK.value, nlP.value, r); p.caption = caption(p); X.S.discEdit = p; X.toast('Picked the top ' + p.items.length + ' — now pick your cover thumbnail'); view(); } catch (e) { b.disabled = false; b.textContent = '✨ Start the post'; X.toast(e.message); } };
    }
    if ($('#dcEvSubs')) $('#dcEvSubs').onchange = function () { X.S.discEvSubs = this.checked; };
    if ($('#dcNewEv')) {
      var nE = 0; partsOf('events').forEach(function (p) { nE = Math.max(nE, p.part); }); $('#dcNewEv').textContent = '✨ Start Part ' + pt(null, nE + 1);
      $('#dcNewEv').onclick = function () { var p = blankEv(), n = autoPickEv(p, !!X.S.discEvSubs); p.caption = caption(p); X.S.discEdit = p; X.toast(n ? 'Picked ' + n + ' upcoming event' + (n === 1 ? '' : 's') + ', soonest first — change anything you like' : 'No upcoming events yet — add some in Publish to App'); view(); };
    }
    if ($('#dcMkt')) {
      var syncM = function () { var n = 0; partsOf('market:' + ($('#dcMkt').value || 'all').toLowerCase()).forEach(function (p) { n = Math.max(n, p.part); }); $('#dcNewMkt').textContent = '✨ Start Part ' + pt(null, n + 1); };
      $('#dcMkt').onchange = syncM; syncM();
      $('#dcNewMkt').onclick = function () { var p = blankMkt($('#dcMkt').value), n = autoPickMkt(p); p.caption = caption(p); X.S.discEdit = p; X.toast(n ? 'Picked ' + n + ' products, one per business — change anything you like' : 'No Marketplace products with photos yet'); view(); };
    }
    $$('[data-dblog]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); makeBlog(b.dataset.dblog); }; });
    $$('[data-dboost]').forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); var p = (X.S.disc || []).filter(function (q) { return q.id === b.dataset.dboost; })[0]; if (p) boost(p); }; });
    if ($('#dcNewGen')) $('#dcNewGen').onclick = function () { var p = blankGen(); p.caption = caption(p); X.S.discEdit = p; view(); setTimeout(function () { picker(X.S.discEdit); }, 50); };
    if ($('#dcCity')) {
      var syncC = function () { var n = 0; partsOf('city:' + $('#dcCity').value.toLowerCase()).forEach(function (p) { n = Math.max(n, p.part); }); $('#dcNewCity').textContent = '✨ Start Part ' + pt(null, n + 1); };
      $('#dcCity').onchange = syncC; syncC();
      $('#dcNewCity').onclick = function () { var c = $('#dcCity').value; if (!c) return; var p = blankCity(c), n = autoPick(p); p.caption = caption(p); X.S.discEdit = p; X.toast(n ? 'Picked ' + n + ' businesses, one per category — change anything you like' : 'No new businesses with Instagram in ' + c + ' — add some by hand'); view(); };
    }
    if (!$('#dcCat')) { $$('[data-dp]').forEach(function (r) { r.onclick = function () { var p = (X.S.disc || []).filter(function (q) { return q.id === r.dataset.dp; })[0]; if (p) { X.S.discEdit = JSON.parse(JSON.stringify(p)); view(); } }; }); return; }
    var sync = function () { var c = $('#dcCat').value, n = 0; partsOf(c).forEach(function (p) { n = Math.max(n, p.part); }); $('#dcNew').textContent = '✨ Start Part ' + pt(null, n + 1); };
    if ($('#dcCat')) { $('#dcCat').onchange = sync; sync(); }
    $('#dcNew').onclick = function () { var c = $('#dcCat').value; if (!c) return; var p = blank(c), n = autoPick(p); p.caption = caption(p); X.S.discEdit = p; X.toast(n ? 'Picked ' + n + ' businesses — change anything you like' : 'No new businesses with Instagram in this category — add some by hand'); view(); };
    $$('[data-dp]').forEach(function (r) { r.onclick = function () { var p = (X.S.disc || []).filter(function (q) { return q.id === r.dataset.dp; })[0]; if (p) { X.S.discEdit = JSON.parse(JSON.stringify(p)); view(); } }; });
  }

  // ── editor ──
  var thumbs = 0;
  async function paintThumbs(p) {
    var run = ++thumbs; await fontsReady();
    for (var i = -1; i < slideCount(p); i++) {
      var el = $('[data-th="' + i + '"]'); if (!el) continue;
      var c = await render(p, i, 0.25); if (run !== thumbs) return;
      el.innerHTML = ''; c.style.width = '100%'; c.style.display = 'block'; c.style.borderRadius = '8px'; el.appendChild(c);
    }
  }
  function editor() {
    var p = X.S.discEdit, posted = p.status === 'posted';
    if (isMkt(p) && !X.S.discMkt) { $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>'; loadMkt().then(editor, function (e) { X.toast(e.message); }); return; }
    if (isMkt(p) && !p.end) p.end = { on: true, t1: 'Shop these and more', t2: 'on the Auntie Tobi Marketplace', t3: 'auntietobi.co.uk/marketplace' };
    if (isEv(p) && !X.S.discEv) { $('#view').innerHTML = '<div class="wrap"><p class="muted">Loading…</p></div>'; loadEv().then(editor, function (e) { X.toast(e.message); }); return; }
    if (isEv(p) && !p.end) p.end = { on: true, t1: 'Find more events', t2: 'on the Auntie Tobi app', t3: 'auntietobi.co.uk/events' };
    if (isNl(p) && !p.end) p.end = JSON.parse(JSON.stringify(NL_END));
    $('#ttl').textContent = head(p); if ($('#dePw')) { $('#dePw').options[0].text = '… – Part ' + pt(p); $('#dePw').options[1].text = '… ' + pt(p) + ' (no “Part”)'; }
    $('#view').innerHTML = '<div class="wrap">' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn ghost" id="deBack">‹ All posts</button><button class="btn primary" id="deSave">💾 Save</button><button class="btn gold" id="deZip">⬇️ Download ZIP</button><button class="btn gold" id="deEach">🖼️ Download all photos</button>' + (navigator.canShare ? '<button class="btn ghost" id="deShare">📲 Save to phone</button>' : '') + (posted ? '<button class="btn ghost" id="deTell">🎉 Tell the businesses</button><button class="btn primary" id="deBoost">🚀 After posting</button>' : '<button class="btn ghost" id="dePost">✅ Mark as posted</button>') + (p.id ? '<button class="btn ghost" id="deDel" style="color:#B42318">🗑</button>' : '') + '</div>' +
      (posted ? '<div class="note" style="margin-bottom:12px">✅ Posted ' + esc(fmt(p.postedAt)) + (p.postUrl ? ' · <a href="' + esc(p.postUrl) + '" target="_blank" rel="noopener">View on Instagram</a>' : '') + ' — each business’s timeline in Business directory shows it. <button class="btn link" id="deUnpost" style="font-size:13px">Undo</button></div>' : '') +
      '<div class="card" style="padding:14px 16px;margin-bottom:12px"><b>🎯 Cover</b><div class="row" style="gap:12px;align-items:flex-start;margin-top:8px;flex-wrap:wrap"><div data-th="-1" data-open="-1" style="width:150px;cursor:pointer;background:#EEE;border-radius:8px;aspect-ratio:4/5"></div><div style="flex:1;min-width:200px" class="stack">' +
      (isCity(p) || isGen(p) || isMkt(p) || isEvL(p) ? '<div><label for="deL1">Title <span class="muted" style="font-weight:400">— write anything you like</span></label><input id="deL1" value="' + esc(p.l1) + '" maxlength="90" placeholder="' + (isNl(p) ? 'Most Watched Nollywood Movies on YouTube — 2026' : isEv(p) ? 'Upcoming Nigerian Events in the UK' : isMkt(p) ? 'Marketplace Finds' : isGen(p) ? 'Nigerian Businesses You Should Know' : 'Nigerian Businesses in ' + esc(p.city)) + '"><input id="deL2" type="hidden" value=""></div>'
        : '<div><label>Title</label><input id="deL1" value="' + esc(p.l1) + '" placeholder="Nigerian Caterers"><input id="deL2" value="' + esc(p.l2) + '" placeholder="in the UK" style="margin-top:6px"></div>') +
      (isNl(p) ? '<span hidden><input id="dePt" value="1"><select id="dePw"><option value="part">part</option><option value="bare">bare</option><option value="none" selected>none</option></select></span>' :
      '<div class="row" style="gap:8px;align-items:center"><label style="margin:0">Part</label><input id="dePt" value="' + pt(p) + '" maxlength="6" style="width:80px;text-transform:uppercase" aria-label="Part — type 3 or III" title="Type 3 or III"><select id="dePw" style="width:auto" aria-label="How it shows in the title">' + [['part', '… – Part ' + pt(p)], ['bare', '… ' + pt(p) + ' (no “Part”)'], ['none', 'No number at all']].map(function (o) { var on = p.noPart ? o[0] === 'none' : p.bare ? o[0] === 'bare' : o[0] === 'part'; return '<option value="' + o[0] + '"' + (on ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select><span class="muted" style="font-size:12.5px">type 3 or III</span></div>') +
      (isMkt(p) ? '<label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:600"><input type="checkbox" id="dePrice"' + (p.showPrice !== false ? ' checked' : '') + ' style="width:18px;height:18px"> Show prices on the slides</label><label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:600"><input type="checkbox" id="deTown"' + (p.showTown ? ' checked' : '') + ' style="width:18px;height:18px"> Show the seller’s town</label>' : '') +
      (isNl(p) ? '<div class="muted" style="font-size:12.5px">' + esc(NL_RANK[p.nk] || '') + ' · ' + esc(NL_PER[p.np] || '') + '</div><label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:600"><input type="checkbox" id="deCd"' + (p.cd ? ' checked' : '') + ' style="width:18px;height:18px"> 🔟 Count down from #10 (#1 on the last film slide)</label><button class="btn gold sm" id="deNlCover" style="align-self:flex-start">🖼️ Pick the cover thumbnail</button>' : '') +
      (isEvL(p) ? '<label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:600"><input type="checkbox" id="deBox"' + (p.box !== false ? ' checked' : '') + ' style="width:18px;height:18px"> ' + (isNl(p) ? 'White box with the film, channel and views' : 'White box with the event name, date, town and @handle') + '</label><span class="muted" style="font-size:12.5px;margin-top:-4px">Untick to show just the ' + (isNl(p) ? 'picture' : 'flyer') + ' on each slide.</span>' +
        '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label for="deBg" style="margin:0">Behind the ' + (isNl(p) ? 'picture' : 'flyer') + '</label><select id="deBg" style="width:auto"><option value="white"' + (p.bg === 'white' || (!isNl(p) && p.bg !== 'blur') ? ' selected' : '') + '>⬜ White</option><option value="blur"' + (p.bg === 'blur' || (isNl(p) && p.bg !== 'white') ? ' selected' : '') + '>🌫️ Blurred ' + (isNl(p) ? 'picture' : 'flyer') + '</option></select></div>' : '') +
      (!isMkt(p) && !isEvL(p) ? '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label for="deLine" style="margin:0">Under each @handle</label><select id="deLine" style="width:auto">' + [['town', '📍 Town only'], ['cat', 'Category only'], ['both', 'Category + 📍 Town (2 lines)'], ['none', 'Nothing (just the @handle)']].map(function (o) { return '<option value="' + o[0] + '"' + ((p.line || (isCity(p) ? 'cat' : isGen(p) ? 'both' : 'town')) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' : '') +
      '<button class="btn ghost sm" data-open="-1">📷 Cover photo &amp; position</button><button class="btn ghost sm" id="deDlCover" title="Save cover slide">⬇️ Save cover</button><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;width:100%"><label for="deCs" style="margin:0;font-size:13px;min-width:120px">🔠 Cover title size</label><input type="range" id="deCs" min="0.6" max="1.5" step="0.05" value="' + ksz(p.cs) + '" style="flex:1;min-width:140px"><span class="muted" id="deCsN" style="font-size:12.5px;width:42px">' + Math.round(ksz(p.cs) * 100) + '%</span></div>' +
      '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;width:100%"><label for="deTs" style="margin:0;font-size:13px;min-width:120px">🔠 Other slides’ text size</label><input type="range" id="deTs" min="0.6" max="1.5" step="0.05" value="' + ksz(p.ts) + '" style="flex:1;min-width:140px"><span class="muted" id="deTsN" style="font-size:12.5px;width:42px">' + Math.round(ksz(p.ts) * 100) + '%</span></div>' +
      '<label style="margin:0;display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="deCoverLower"' + (p.coverLower ? ' checked' : '') + ' style="width:16px;height:16px"> Title in small letters</label></div></div></div>' +
      '<div class="card" style="padding:14px 16px;margin-bottom:12px"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>' + (isNl(p) ? '🎬 Films (' : isEv(p) ? '🎉 Events (' : isMkt(p) ? '🛍️ Products (' : '🏪 Businesses (') + p.items.length + ')</b><div class="row" style="gap:6px"><button class="btn ghost sm" id="deAuto">' + (isGen(p) ? '⭐ Fill with Club members' : '✨ Fill to 10') + '</button><button class="btn ghost sm" id="deAdd">＋ Add</button></div></div>' +
      '<p class="muted" style="font-size:12.5px;margin:4px 0 10px">' + (isNl(p) ? 'Up to 12 films, in your order — ↑↓ to reorder. Tap a slide to change the film name, channel or views line, or to move the picture. Each film’s YouTube picture is used unless you upload another.</p>' : isEv(p) ? 'Up to ' + EV_MAX + ' events. Tap a slide to change the flyer, event name, date, town or organiser @handle. The event’s own flyer is used unless you upload another.</p>' : isMkt(p) ? 'Up to 12 products. Tap a slide to change the photo, product name, price or @handle. The product’s Marketplace photo is used unless you upload another.</p>' : isGen(p) ? 'Any businesses you like, up to 12. Tap a slide to change the photo, @handle, category or town.' : isCity(p) ? 'One business per category. Tap a slide to change the photo, @handle or category.' : 'Tap a slide to change the photo, @handle or town.') + (isMkt(p) || isEvL(p) ? '' : ' For the best slides, upload a photo from their Instagram.</p>') +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px">' + p.items.map(function (x, i) {
        return '<div style="background:#fff;border:1px solid #ECE6D6;border-radius:10px;padding:6px"><div data-th="' + i + '" data-open="' + i + '" style="cursor:pointer;background:#EEE;border-radius:8px;aspect-ratio:4/5"></div><div style="font-size:12.5px;font-weight:700;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (isNl(p) ? '#' + nlNum(p, i) + ' ' : (i + 1) + '. ') + esc(isEvL(p) ? (x.name || '') : isMkt(p) ? (x.prod || '') : '@' + x.handle) + '</div><div class="muted" style="font-size:12px">' + esc((isNl(p) ? [x.where, x.when].filter(Boolean).join(' · ') : isEv(p) ? [x.when, x.where].filter(Boolean).join(' · ') : isMkt(p) ? [p.showPrice !== false && x.price ? x.price : '', who(x)].filter(Boolean).join(' · ') : line(p, x).replace('📍 ', '')) || '—') + '</div>' + (function () { var pv = prevCount(x, p.id); return pv.length ? '<div style="font-size:11.5px;font-weight:700;color:#8A5A00;margin-top:2px" title="' + esc(pv.map(function (u) { return head(u) + (u.status === 'posted' ? ' (' + fmt(u.postedAt) + ')' : ' (draft)'); }).join('\n')) + '">📣 Featured ' + pv.length + '× before</div>' : '<div style="font-size:11.5px;font-weight:700;color:#057A44;margin-top:2px">🆕 First time</div>'; })() + '<div class="row" style="gap:4px;margin-top:4px"><button class="btn ghost sm" data-up="' + i + '" style="padding:4px 8px"' + (i ? '' : ' disabled') + '>↑</button><button class="btn ghost sm" data-dn="' + i + '" style="padding:4px 8px"' + (i < p.items.length - 1 ? '' : ' disabled') + '>↓</button><button class="btn ghost sm" data-dl="' + i + '" style="padding:4px 8px" title="Save this slide">⬇️</button><button class="btn ghost sm" data-rm="' + i + '" style="padding:4px 8px;margin-left:auto">✖</button></div></div>';
      }).join('') + '</div></div>' +
      (isMkt(p) || isEvL(p) ? '<div class="card" style="padding:14px 16px;margin-bottom:12px"><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>🏁 Last slide</b><label style="margin:0;display:flex;align-items:center;gap:6px;font-weight:600"><input type="checkbox" id="deEndOn"' + (hasEnd(p) ? ' checked' : '') + ' style="width:18px;height:18px"> Add a last slide</label></div>' +
        (hasEnd(p) ? '<div class="row" style="gap:12px;align-items:flex-start;margin-top:8px;flex-wrap:wrap"><div data-th="' + p.items.length + '" style="width:150px;background:#EEE;border-radius:8px;aspect-ratio:4/5"></div><div style="flex:1;min-width:200px" class="stack">' +
          '<div><label for="deE1">Big line</label><input id="deE1" maxlength="60" value="' + esc(p.end.t1 || '') + '"></div><div><label for="deE2">Second line</label><input id="deE2" maxlength="70" value="' + esc(p.end.t2 || '') + '"></div><div><label for="deE3">Highlighted line <span class="muted" style="font-weight:400">— e.g. the web address</span></label><input id="deE3" maxlength="70" value="' + esc(p.end.t3 || '') + '"></div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap"><label class="btn ghost sm" style="margin:0">📷 ' + (p.endImg ? 'Change background photo' : 'Background photo (optional)') + '<input type="file" id="deEndF" accept="image/*" hidden></label>' + (p.endImg ? '<button class="btn ghost sm" id="deEndX">Use a plain background</button>' : '') + (p.endImg ? '' : '<select id="deEndBg" style="width:auto" aria-label="Last slide background"><option value="green"' + (p.endBg !== 'white' ? ' selected' : '') + '>🟩 Green background</option><option value="white"' + (p.endBg === 'white' ? ' selected' : '') + '>⬜ White background</option></select>') + '</div></div></div>' : '') + '</div>' : '') +
      '<div class="card" style="padding:14px 16px"><div class="row" style="justify-content:space-between;align-items:center"><b>✍️ Caption</b><div class="row" style="gap:6px"><button class="btn ghost sm" id="deCapNew">↻ Rewrite from the list</button><button class="btn ghost sm" id="deCapCopy">📋 Copy</button>' + (isMkt(p) ? '<button class="btn ghost sm" id="deLinks" title="Each product’s own link — for Story link stickers, WhatsApp or Facebook">🔗 Product links</button>' : '') + '</div></div><textarea id="deCap" rows="12" style="margin-top:8px;font-size:14px">' + esc(p.caption || caption(p)) + '</textarea><div class="muted" style="font-size:12px;margin-top:4px" id="deCapN"></div></div></div>';
    var read = function () { p.l1 = $('#deL1').value; p.l2 = $('#deL2').value; var rp = readPart($('#dePt').value); if (rp) { p.part = rp.n; p.pnum = rp.num; try { localStorage.setItem(PSK, rp.num ? 'num' : 'rom'); } catch (e) {} } p.caption = $('#deCap').value; if ($('#dePw')) { p.noPart = $('#dePw').value === 'none'; p.bare = $('#dePw').value === 'bare'; } if ($('#deLine')) p.line = $('#deLine').value; if ($('#deCs')) { p.cs = +$('#deCs').value; $('#deCsN').textContent = Math.round(p.cs * 100) + '%'; } if ($('#deTs')) { p.ts = +$('#deTs').value; $('#deTsN').textContent = Math.round(p.ts * 100) + '%'; } if ($('#dePrice')) p.showPrice = $('#dePrice').checked; if ($('#deTown')) p.showTown = $('#deTown').checked; if ($('#deBox')) p.box = $('#deBox').checked; if ($('#deBg')) p.bg = $('#deBg').value; if ($('#deE1')) { p.end.t1 = $('#deE1').value; p.end.t2 = $('#deE2').value; p.end.t3 = $('#deE3').value; } if ($('#deCoverLower')) p.coverLower = $('#deCoverLower').checked; };
    var capN = function () { $('#deCapN').textContent = $('#deCap').value.length + ' / 2,200 characters'; }; $('#deCap').oninput = capN; capN();
    var auto = caption(p);   // the caption follows the title while you haven't changed it yourself
    var tm; ['#deL1', '#deL2', '#dePt', '#dePw', '#deLine', '#dePrice', '#deTown', '#deBox', '#deBg', '#deE1', '#deE2', '#deE3', '#deCoverLower', '#deCs', '#deTs'].forEach(function (id) { if ($(id)) $(id).oninput = $(id).onchange = function () { clearTimeout(tm); tm = setTimeout(function () { var was = $('#deCap').value === auto; read();  $('#ttl').textContent = head(p); if (was) { auto = caption(p); $('#deCap').value = p.caption = auto; capN(); } paintThumbs(p); }, 300); }; });
    if ($('#deLine')) $('#deLine').onchange = function () { var was = $('#deCap').value === auto; read(); if (was) p.caption = caption(p); editor(); };
    $('#deBack').onclick = function () { X.S.discEdit = null; view(); };
    if ($('#deEndOn')) $('#deEndOn').onchange = function () { read(); p.end.on = this.checked; editor(); };
    if ($('#deEndF')) $('#deEndF').onchange = async function () { var f = this.files && this.files[0]; this.value = ''; if (!f) return; read(); try { X.toast('Uploading…'); p.endImg = await upload(f); editor(); } catch (e) { X.toast(e.message); } };
    if ($('#deEndBg')) $('#deEndBg').onchange = function () { read(); p.endBg = this.value; paintThumbs(p); };
    if ($('#deEndX')) $('#deEndX').onclick = function () { read(); p.endImg = ''; editor(); };
    $('#deEach').onclick = function () { read(); downloadEach(p, this); };
    $('#deSave').onclick = function () { read(); save(p).then(function () { X.toast('Saved'); }); };
    $('#deAuto').onclick = async function () { read(); if (isNl(p)) { try { var nr = await loadNl(p.nk, p.np), k = fillNl(p, nr); X.toast(k ? 'Added ' + k : 'Already 10 films'); if (k) p.caption = caption(p); editor(); } catch (e) { X.toast(e.message); } return; } if (isEv(p)) { var v = autoPickEv(p, !!X.S.discEvSubs); X.toast(v ? 'Added ' + v : p.items.length >= EV_MAX ? 'Up to ' + EV_MAX + ' events' : 'No more upcoming events to add'); if (v) p.caption = caption(p); editor(); return; } if (isMkt(p)) { var m = autoPickMkt(p); X.toast(m ? 'Added ' + m : 'No more products to add'); if (m) p.caption = caption(p); editor(); return; } if (isGen(p)) { var g = fillClub(p); X.toast(g ? 'Added ' + g + ' Club member' + (g === 1 ? '' : 's') : 'No more Club members with Instagram to add'); if (g) p.caption = caption(p); editor(); return; } var n = autoPick(p); X.toast(n ? 'Added ' + n : isCity(p) ? 'No more new categories with Instagram in ' + p.city : 'No more new businesses with Instagram in this category'); if (n) p.caption = caption(p); editor(); };
    $('#deAdd').onclick = async function () { read(); if (isNl(p)) { try { nlPicker(p, await loadNl(p.nk, p.np)); } catch (e) { X.toast(e.message); } return; } if (isEv(p)) evPicker(p); else if (isMkt(p)) mktPicker(p); else picker(p); };
    if ($('#deLinks')) $('#deLinks').onclick = function () {   // 🔗 every product's own page, ready to paste
      var L = p.items.map(function (x) { var m = (X.S.discMkt || []).filter(function (y) { return y.id === x.pid; })[0]; return m && m.url ? (x.prod || m.name) + (x.handle ? ' (@' + x.handle + ')' : '') + '\n' + m.url : ''; }).filter(Boolean);
      if (!L.length) return X.toast('No product links yet');
      var t = L.join('\n\n'); try { navigator.clipboard.writeText(t).then(function () { X.toast('🔗 ' + L.length + ' product links copied'); }); } catch (e) { prompt('Copy the links', t); }
    };
    $('#deCapNew').onclick = function () { read(); $('#deCap').value = p.caption = caption(p); capN(); };
    $('#deCapCopy').onclick = async function () { try { await navigator.clipboard.writeText($('#deCap').value); X.toast('Caption copied'); } catch (e) { X.toast('Copy failed — select the text and copy'); } };
    $$('[data-up]').forEach(function (b) { b.onclick = function () { read(); var i = +b.dataset.up, t = p.items[i]; p.items[i] = p.items[i - 1]; p.items[i - 1] = t; editor(); }; });
    $$('[data-dn]').forEach(function (b) { b.onclick = function () { read(); var i = +b.dataset.dn, t = p.items[i]; p.items[i] = p.items[i + 1]; p.items[i + 1] = t; editor(); }; });
    $$('[data-rm]').forEach(function (b) { b.onclick = function () { read(); p.items.splice(+b.dataset.rm, 1); editor(); }; });
    $$('[data-dl]').forEach(function (b) { b.onclick = function () { read(); downloadOne(p, +b.dataset.dl, b); }; });
    if ($('#deCd')) $('#deCd').onchange = function () { read(); var was = $('#deCap').value === caption(p); p.cd = this.checked; p.items.reverse(); if (was) p.caption = caption(p); editor(); };
    if ($('#deNlCover')) $('#deNlCover').onclick = function () { read(); coverPicker(p); };
    if ($('#deDlCover')) $('#deDlCover').onclick = function () { read(); downloadOne(p, -1, this); };
    $$('[data-open]').forEach(function (b) { b.onclick = function () { read(); slideSheet(p, +b.dataset.open); }; });
    $('#deZip').onclick = function () { read(); download(p, this); };
    if ($('#deShare')) $('#deShare').onclick = function () { read(); shareAll(p, this); };
    if ($('#dePost')) $('#dePost').onclick = function () { read(); postSheet(p); };
    if ($('#deTell')) $('#deTell').onclick = function () { tellSheet(p); };
    if ($('#deBoost')) $('#deBoost').onclick = function () { boost(p); };
    if ($('#deUnpost')) $('#deUnpost').onclick = async function () { try { X.S.disc = (await X.api('disc-unpost', { id: p.id })).items; p.status = 'draft'; editor(); } catch (e) { X.toast(e.message); } };
    if ($('#deDel')) $('#deDel').onclick = async function () { if (!confirm('Delete this discovery post?')) return; try { X.S.disc = (await X.api('disc-del', { id: p.id })).items; X.S.discEdit = null; view(); } catch (e) { X.toast(e.message); } };
    paintThumbs(p);
  }
  async function save(p) {
    try { var r = await X.api('disc-save', { part: p }); X.S.disc = r.items; p.id = r.part.id; p.createdAt = r.part.createdAt; return true; }
    catch (e) { X.toast(e.message); return false; }
  }

  // one slide: photo, position, @handle and town
  function slideSheet(p, i) {
    var cover = i < 0, it = cover ? null : p.items[i], pos = JSON.parse(JSON.stringify((cover ? p.coverPos : it.pos) || { x: 0, y: 0, z: 1 }));
    var ev = isEvL(p) && !cover, nl = isNl(p) && !cover;
    var s = X.sheet('<h2>' + (cover ? '🎯 Cover' : (isNl(p) ? '#' + nlNum(p, i) + ' ' : (i + 1) + '. ') + esc(it.name || '@' + it.handle)) + '</h2>' +
      '<div style="position:relative;max-width:340px;margin:8px auto;touch-action:none"><canvas id="ssC" width="' + W / 2 + '" height="' + H / 2 + '" style="width:100%;border-radius:10px;display:block;cursor:grab"></canvas></div>' +
      '<p class="muted" style="text-align:center;font-size:12.5px;margin:0 0 8px">Drag the photo to move it · use the slider to zoom</p>' +
      '<div class="row" style="gap:8px;align-items:center"><span class="muted" style="font-size:13px">Zoom</span><input type="range" id="ssZ" min="1" max="3" step="0.02" value="' + (pos.z || 1) + '" style="flex:1"></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><label class="btn ghost sm" style="margin:0">📷 ' + (cover ? 'Cover photo' : nl ? 'Upload another picture' : ev ? 'Upload a flyer' : 'Upload their photo') + '<input type="file" id="ssF" accept="image/*" hidden></label>' + (!cover && it.img ? '<button class="btn ghost sm" id="ssDir">↺ ' + (nl ? 'Use the film’s YouTube picture' : ev ? 'Use the event’s own flyer' : isMkt(p) ? 'Use the Marketplace photo' : 'Use directory picture') + '</button>' : '') + (!cover && it.handle ? '<a class="btn ghost sm" href="https://www.instagram.com/' + esc(it.handle) + '/" target="_blank" rel="noopener">📸 Open their Instagram</a>' : '') + '</div>' +
      (cover ? '' : nl ? '<div style="margin-top:10px"><label for="ssEN">Film name</label><input id="ssEN" value="' + esc(it.name || '') + '"></div><div class="f2" style="margin-top:8px"><div><label for="ssEL">Channel</label><input id="ssEL" value="' + esc(it.where || '') + '"></div><div><label for="ssEW">Views line</label><input id="ssEW" value="' + esc(it.when || '') + '"></div></div><input id="ssH" type="hidden" value="">' : ev ? '<div style="margin-top:10px"><label for="ssEN">Event name</label><input id="ssEN" value="' + esc(it.name || '') + '"></div><div class="f2" style="margin-top:8px"><div><label for="ssEW">Date (as on the slide)</label><input id="ssEW" value="' + esc(it.when || '') + '" placeholder="Sat 12 Dec · 7pm"></div><div><label for="ssEL">Town</label><input id="ssEL" value="' + esc(it.where || '') + '" placeholder="London"></div></div><div style="margin-top:8px"><label for="ssH">Organiser’s Instagram <span class="muted" style="font-weight:400">(optional)</span></label><input id="ssH" value="' + esc(it.handle ? '@' + it.handle : '') + '" placeholder="@organiser"></div>' + (p.box === false ? '<p class="muted" style="font-size:12.5px;margin:6px 0 0">The white box is off for this post, so only the flyer shows — these still go in the caption.</p>' : '') : isMkt(p) ? '<div style="margin-top:10px"><label for="ssP">Product name</label><input id="ssP" value="' + esc(it.prod || '') + '"></div><div class="f2" style="margin-top:8px"><div><label for="ssPr">Price</label><input id="ssPr" value="' + esc(it.price || '') + '" placeholder="£25"></div><div><label for="ssH">Instagram <span class="muted" style="font-weight:400">(or leave empty for the business name)</span></label><input id="ssH" value="' + esc(it.handle ? '@' + it.handle : '') + '"></div></div>' : isGen(p) ? '<div class="f2" style="margin-top:10px"><div><label for="ssH">Instagram</label><input id="ssH" value="@' + esc(it.handle) + '"></div><div><label for="ssC2">Category</label><input id="ssC2" value="' + esc(it.cat || '') + '"></div></div><div style="margin-top:8px"><label for="ssT">Town</label><input id="ssT" value="' + esc(it.town || '') + '"></div>' : '<div class="f2" style="margin-top:10px"><div><label for="ssH">Instagram</label><input id="ssH" value="@' + esc(it.handle) + '"></div><div><label for="ssT">' + (isCity(p) ? 'Category (on the slide)' : 'Town') + '</label><input id="ssT" value="' + esc(isCity(p) ? it.cat : it.town) + '"></div></div>') +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn ghost" id="ssX">Cancel</button><button class="btn primary" id="ssOk">Done</button></div>');
    var tmp = cover ? { coverImg: p.coverImg } : { img: it.img }, c = $('#ssC', s), ctx = c.getContext('2d');
    var cur = function () { var o = cover ? Object.assign({}, p, { coverImg: tmp.coverImg, coverPos: pos }) : Object.assign({}, it, { img: tmp.img, pos: pos, handle: $('#ssH', s).value.replace(/^@+/, '').trim() }, ev ? { name: $('#ssEN', s).value.trim(), when: $('#ssEW', s).value.trim(), where: $('#ssEL', s).value.trim() } : isMkt(p) ? { prod: $('#ssP', s).value.trim(), price: $('#ssPr', s).value.trim() } : isGen(p) ? { cat: $('#ssC2', s).value.trim(), town: $('#ssT', s).value.trim() } : isCity(p) ? { cat: $('#ssT', s).value.trim() } : { town: $('#ssT', s).value.trim() }); return o; };
    var im = null, paint = function () { ctx.setTransform(0.5, 0, 0, 0.5, 0, 0); if (cover) drawCover(ctx, cur(), im); else if (nl) drawNl(ctx, cur(), im, p, nlNum(p, i)); else if (ev) drawEv(ctx, cur(), im, p); else if (isMkt(p)) drawProd(ctx, cur(), im, p); else drawBiz(ctx, cur(), im, p); };
    var reload = async function () { await fontsReady(); im = cover ? (tmp.coverImg ? await photo(tmp.coverImg) : await coverPhoto(p)) : (tmp.img ? await photo(tmp.img) : await itemPhoto(Object.assign({}, it, { img: '' }))); paint(); };
    reload();
    $('#ssZ', s).oninput = function () { pos.z = +this.value; paint(); };
    if (ev) ['#ssEN', '#ssEW', '#ssEL'].forEach(function (id) { $(id, s).oninput = paint; });
    if (!cover) { $('#ssH', s).oninput = paint; if ($('#ssT', s)) $('#ssT', s).oninput = paint; if ($('#ssP', s)) { $('#ssP', s).oninput = paint; $('#ssPr', s).oninput = paint; } if ($('#ssC2', s)) $('#ssC2', s).oninput = paint; }
    // drag to move the photo
    var drag = null;
    c.onpointerdown = function (e) { if (!im) return; drag = { x: e.clientX, y: e.clientY, px: pos.x || 0, py: pos.y || 0 }; c.setPointerCapture(e.pointerId); };
    c.onpointermove = function (e) {
      if (!drag || !im) return;
      var r = c.getBoundingClientRect(), sc = W / r.width, ah = ev ? evArea(p, cur()) : H, k = (ev ? Math.min(W / im.naturalWidth, ah / im.naturalHeight) : Math.max(W / im.naturalWidth, H / im.naturalHeight)) * (pos.z || 1), ox = (im.naturalWidth * k - W) / 2, oy = (im.naturalHeight * k - ah) / 2;
      pos.x = ox > 1 ? clamp(drag.px + (e.clientX - drag.x) * sc / ox, -1, 1) : 0; pos.y = oy > 1 ? clamp(drag.py + (e.clientY - drag.y) * sc / oy, -1, 1) : 0; paint();
    };
    c.onpointerup = c.onpointercancel = function () { drag = null; };
    $('#ssF', s).onchange = async function () { var f = this.files && this.files[0]; this.value = ''; if (!f) return; try { X.toast('Uploading…'); var id = await upload(f); if (cover) tmp.coverImg = id; else tmp.img = id; pos.x = 0; pos.y = 0; pos.z = 1; $('#ssZ', s).value = 1; await reload(); } catch (e) { X.toast(e.message); } };
    if ($('#ssDir', s)) $('#ssDir', s).onclick = function () { tmp.img = ''; pos = { x: 0, y: 0, z: 1 }; $('#ssZ', s).value = 1; reload(); };
    $('#ssX', s).onclick = function () { s.remove(); };
    $('#ssOk', s).onclick = function () {
      if (cover) { p.coverImg = tmp.coverImg; p.coverPos = pos; }
      else if (ev) { var v = cur(); if (!v.name) { X.toast(nl ? 'Add the film name' : 'Add the event name'); return; } p.items[i] = Object.assign({}, it, { name: v.name, when: v.when, where: v.where, handle: v.handle, img: tmp.img, pos: pos }); }
      else if (isMkt(p)) { var m = cur(); if (!m.prod) { X.toast('Add the product name'); return; } p.items[i] = Object.assign({}, it, { prod: m.prod, price: m.price, handle: m.handle, img: tmp.img, pos: pos }); }
      else { var o = cur(); if (!o.handle) { X.toast('Add their Instagram'); return; } p.items[i] = { slug: it.slug, name: it.name, handle: o.handle, town: o.town, cat: o.cat || '', img: tmp.img, pos: pos }; }
      s.remove(); editor();
    };
  }

  // add businesses by hand
  function picker(p) {
    var have = p.items.map(function (x) { return x.slug; }), L = rankList(p, have), q = '', onlyNew = false;
    var s = X.sheet('<h2>＋ Add businesses</h2><p class="muted" style="font-size:13px;margin:4px 0 8px">' + (isGen(p) ? 'Any business in your directory with Instagram — search by name, @handle, category or town. ⭐ = Business Club. A tag shows if they were already in another post.</p>' : (isCity(p) ? 'Businesses in ' + esc(p.city) + ' with Instagram — one per category, so a category already in this post is greyed out.' : esc(title(p.cat)) + ' with Instagram — claimed first.') + ' Businesses already in another part are at the bottom.</p>') + '<input id="pkQ" placeholder="🔎 Search name, @handle, category or town"><label style="display:flex;align-items:center;gap:8px;margin:8px 0 0;font-weight:600;font-size:13.5px"><input type="checkbox" id="pkNew" style="width:18px;height:18px"> Only show businesses not featured before</label><div id="pkL" style="max-height:52vh;overflow:auto;margin-top:8px"></div>' +
      '<div class="row" style="gap:8px;margin-top:10px"><input id="pkHand" placeholder="Not in the directory? @handle" style="flex:1"><input id="pkTown" placeholder="' + (isCity(p) ? 'Category' : 'Town') + '" style="width:120px">' + (isGen(p) ? '<input id="pkCat" placeholder="Category" style="width:120px">' : '') + '<button class="btn ghost sm" id="pkHandGo">＋</button></div>' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn primary" id="pkOk">Done</button></div>');
    var draw = function () {
      var rows = L.filter(function (r) { var b = r.b; if (onlyNew && everIn(b.slug, p.id).length && !p.items.some(function (x) { return x.slug === b.slug; })) return false; return !q || (b.name + ' ' + b.ig + ' ' + b.loc + ' ' + b.cat).toLowerCase().indexOf(q) >= 0; });
      var taken = {}; if (isCity(p)) p.items.forEach(function (x) { if (x.cat) taken[x.cat.toLowerCase()] = x.slug || x.handle; });
      $('#pkL', s).innerHTML = rows.length ? rows.map(function (r) { var b = r.b, on = p.items.some(function (x) { return x.slug === b.slug; }), k = catOf(b).toLowerCase(), off = isCity(p) && !on && k && taken[k];
        return '<label class="aprow" style="flex-direction:row;align-items:center;flex-wrap:nowrap;cursor:pointer;gap:10px' + (off ? ';opacity:.5' : '') + '"><input type="checkbox" data-pk="' + esc(b.slug) + '"' + (on ? ' checked' : '') + (off ? ' disabled' : '') + ' style="width:20px;height:20px;flex:none"><div style="flex:1;min-width:0"><b>' + esc(b.name) + '</b> <span class="muted">@' + esc(b.ig) + '</span><div style="margin-top:2px">' +
          (b.claimed ? '<span class="ak" style="background:#057A44">Claimed</span> ' : '<span class="ak" style="background:#FFE7A3;color:#6B4A00">Unclaimed</span> ') + (club(b) ? '<span class="ak" style="background:#0F1E36">⭐ Club</span> ' : '') + (isGen(p) ? '<span class="muted" style="font-size:12.5px">🏷️ ' + esc(catOf(b)) + (town(b) ? ' · 📍 ' + esc(town(b)) : '') + '</span> ' : isCity(p) ? '<span class="muted" style="font-size:12.5px">🏷️ ' + esc(catOf(b)) + (off ? ' — already in this post' : '') + '</span> ' : town(b) ? '<span class="muted" style="font-size:12.5px">📍 ' + esc(town(b)) + '</span> ' : '') +
          (everIn(b.slug, p.id).length ? '<div style="margin-top:3px">' + prevTags(b.slug, b.ig, p.id, 3) + '</div>' : '<div style="margin-top:3px"><span class="ak" style="background:#E8F4EC;color:#045c33">🆕 Not featured before</span></div>') + '</div></div></label>'; }).join('') : '<p class="muted">No businesses found.</p>';
      $$('[data-pk]', s).forEach(function (cb) { cb.onchange = function () { var slug = cb.dataset.pk, b = L.filter(function (r) { return r.b.slug === slug; })[0].b;
        if (cb.checked) { if (p.items.length >= 12) { cb.checked = false; X.toast('Up to 12 businesses'); return; } p.items.push(itemOf(b)); } else p.items = p.items.filter(function (x) { return x.slug !== slug; }); if (isCity(p)) draw(); }; });
    };
    draw();
    $('#pkQ', s).oninput = function () { q = this.value.toLowerCase(); draw(); };
    $('#pkNew', s).onchange = function () { onlyNew = this.checked; draw(); };
    $('#pkHandGo', s).onclick = function () { var h = $('#pkHand', s).value.replace(/^@+/, '').trim(); if (!/^[A-Za-z0-9._]{2,30}$/.test(h)) { X.toast('Type their Instagram @handle'); return; } var extra = $('#pkTown', s).value.trim(); if (isCity(p) && extra && p.items.some(function (x) { return String(x.cat || '').toLowerCase() === extra.toLowerCase(); })) { X.toast('There’s already a business in “' + extra + '” in this post'); return; } p.items.push(isGen(p) ? { slug: '', name: '@' + h, handle: h, town: extra, cat: $('#pkCat', s) ? $('#pkCat', s).value.trim() : '', img: '', pos: { x: 0, y: 0, z: 1 } } : isCity(p) ? { slug: '', name: '@' + h, handle: h, town: p.city, cat: extra, img: '', pos: { x: 0, y: 0, z: 1 } } : { slug: '', name: '@' + h, handle: h, town: extra, img: '', pos: { x: 0, y: 0, z: 1 } }); $('#pkHand', s).value = ''; $('#pkTown', s).value = ''; X.toast('Added @' + h); };
    $('#pkOk', s).onclick = function () { s.remove(); p.caption = caption(p); editor(); };
  }

  // 🎉 add upcoming events by hand
  function evPicker(p) {
    var q = '', onlyNew = false;
    var s = X.sheet('<h2>＋ Add events</h2><p class="muted" style="font-size:13px;margin:4px 0 8px">Upcoming events, soonest first — up to ' + EV_MAX + '. A tag shows if an event was already in another post.</p><input id="pkQ" placeholder="🔎 Search event name or place">' +
      '<label style="display:flex;align-items:center;gap:8px;margin:8px 0 0;font-weight:600;font-size:13.5px"><input type="checkbox" id="pkSubs"' + (X.S.discEvSubs ? ' checked' : '') + ' style="width:18px;height:18px"> Also show submissions waiting for approval</label>' +
      '<label style="display:flex;align-items:center;gap:8px;margin:6px 0 0;font-weight:600;font-size:13.5px"><input type="checkbox" id="pkNew" style="width:18px;height:18px"> Only show events not featured before</label><div id="pkL" style="max-height:52vh;overflow:auto;margin-top:8px"></div><div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn primary" id="pkOk">Done</button></div>');
    var draw = function () {
      var rows = evAll(!!X.S.discEvSubs || p.items.some(function (x) { return /^s:/.test(x.eid || ''); })).filter(function (e) { if (e.src === 'sub' && !X.S.discEvSubs && !p.items.some(function (x) { return x.eid === e.id; })) return false; if (onlyNew && evUsed(e.id, p.id).length && !p.items.some(function (x) { return x.eid === e.id; })) return false; return !q || (e.title + ' ' + e.location).toLowerCase().indexOf(q) >= 0; });
      $('#pkL', s).innerHTML = rows.length ? rows.map(function (e) { var on = p.items.some(function (x) { return x.eid === e.id; }), used = evUsed(e.id, p.id);
        return '<label class="aprow" style="flex-direction:row;align-items:center;flex-wrap:nowrap;cursor:pointer;gap:10px"><input type="checkbox" data-pke="' + esc(e.id) + '"' + (on ? ' checked' : '') + ' style="width:20px;height:20px;flex:none"><div style="flex:1;min-width:0"><b>' + esc(e.title) + '</b><div class="muted" style="font-size:12.5px">📅 ' + esc(evWhen(e)) + (e.location ? ' · 📍 ' + esc(e.location) : '') + (e.handle ? ' · @' + esc(e.handle) : '') + '</div>' +
          '<div style="margin-top:3px">' + (e.src === 'sub' ? '<span class="ak" style="background:#FFE7A3;color:#6B4A00">⏳ Waiting for approval</span> ' : '') + (e.hasImg ? '' : '<span class="ak" style="background:#FDE2E1;color:#9B1C1C">No flyer — upload one</span> ') + (used.length ? used.slice(0, 3).map(function (u) { return '<span class="ak" style="background:#EEF0F3;color:#4B5563">📣 ' + esc(head(u)) + (u.status === 'posted' ? ' · ' + esc(fmt(u.postedAt)) : ' · draft') + '</span>'; }).join(' ') : '<span class="ak" style="background:#E8F4EC;color:#045c33">🆕 Not featured before</span>') + '</div></div></label>'; }).join('') : '<p class="muted">No upcoming events found.</p>';
      $$('[data-pke]', s).forEach(function (cb) { cb.onchange = function () { var id = cb.dataset.pke, e = evAll(true).filter(function (x) { return x.id === id; })[0];
        if (cb.checked) { if (p.items.length >= EV_MAX) { cb.checked = false; X.toast('Up to ' + EV_MAX + ' events'); return; } p.items.push(itemOfEv(e)); } else p.items = p.items.filter(function (x) { return x.eid !== id; }); }; });
    };
    draw();
    $('#pkQ', s).oninput = function () { q = this.value.toLowerCase(); draw(); };
    $('#pkSubs', s).onchange = function () { X.S.discEvSubs = this.checked; draw(); };
    $('#pkNew', s).onchange = function () { onlyNew = this.checked; draw(); };
    $('#pkOk', s).onclick = function () { s.remove(); p.caption = caption(p); editor(); };
  }

  // 🛍️ add Marketplace products by hand
  function mktPicker(p) {
    var q = '', onlyNew = false;
    var s = X.sheet('<h2>＋ Add products</h2><p class="muted" style="font-size:13px;margin:4px 0 8px">Live Marketplace products with a photo' + (p.cat ? ' in ' + esc(p.cat) : '') + '. A tag shows if a product was already in another post.</p><input id="pkQ" placeholder="🔎 Search product, business or category"><label style="display:flex;align-items:center;gap:8px;margin:8px 0 0;font-weight:600;font-size:13.5px"><input type="checkbox" id="pkNew" style="width:18px;height:18px"> Only show products not featured before</label><div id="pkL" style="max-height:56vh;overflow:auto;margin-top:8px"></div><div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn primary" id="pkOk">Done</button></div>');
    var draw = function () {
      var rows = mktProducts(p).filter(function (m) { if (onlyNew && mktUsed(m.id, p.id).length && !p.items.some(function (x) { return x.pid === m.id; })) return false; return !q || (m.name + ' ' + m.business + ' ' + m.category).toLowerCase().indexOf(q) >= 0; });
      $('#pkL', s).innerHTML = rows.length ? rows.map(function (m) { var on = p.items.some(function (x) { return x.pid === m.id; }), used = mktUsed(m.id, p.id), ig = igOf(m.bizSlug).ig;
        return '<label class="aprow" style="flex-direction:row;align-items:center;flex-wrap:nowrap;cursor:pointer;gap:10px"><input type="checkbox" data-pkm="' + esc(m.id) + '"' + (on ? ' checked' : '') + ' style="width:20px;height:20px;flex:none"><div style="flex:1;min-width:0"><b>' + esc(m.name) + '</b>' + (m.price ? ' <span style="color:#057A44;font-weight:700">' + esc(m.price) + '</span>' : '') + '<div class="muted" style="font-size:12.5px">' + esc(m.business) + (ig ? ' · @' + esc(ig) : '') + ' · 🏷️ ' + esc(m.category) + '</div>' +
          '<div style="margin-top:3px">' + (used.length ? used.slice(0, 3).map(function (u) { return '<span class="ak" style="background:#EEF0F3;color:#4B5563">📣 ' + esc(head(u)) + (u.status === 'posted' ? ' · ' + esc(fmt(u.postedAt)) : ' · draft') + '</span>'; }).join(' ') : '<span class="ak" style="background:#E8F4EC;color:#045c33">🆕 Not featured before</span>') + '</div></div></label>'; }).join('') : '<p class="muted">No products found.</p>';
      $$('[data-pkm]', s).forEach(function (cb) { cb.onchange = function () { var id = cb.dataset.pkm, m = (X.S.discMkt || []).filter(function (x) { return x.id === id; })[0];
        if (cb.checked) { if (p.items.length >= 12) { cb.checked = false; X.toast('Up to 12 products'); return; } p.items.push(itemOfMkt(m)); } else p.items = p.items.filter(function (x) { return x.pid !== id; }); }; });
    };
    draw();
    $('#pkQ', s).oninput = function () { q = this.value.toLowerCase(); draw(); };
    $('#pkNew', s).onchange = function () { onlyNew = this.checked; draw(); };
    $('#pkOk', s).onclick = function () { s.remove(); p.caption = caption(p); editor(); };
  }

  // download all slides (ZIP) / every slide as its own photo / save to phone
  async function files(p) {
    await fontsReady(); var out = [];
    for (var i = -1; i < slideCount(p); i++) {
      var c = await render(p, i, 1), b = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.93); }), it = p.items[i];
      var tag = i < 0 ? 'cover' : !it ? 'last' : String(isEvL(p) ? (it.name || (isNl(p) ? 'film' : 'event')) : isMkt(p) ? (it.prod || it.handle || 'product') : it.handle).toLowerCase().replace(/[^a-z0-9._]+/gi, '-').slice(0, 40);
      out.push(new File([b], (i + 2 < 10 ? '0' : '') + (i + 2) + '-' + tag + '.jpg', { type: 'image/jpeg' }));
    }
    return out;
  }
  function name(p) { return ('discovery-' + (isNl(p) ? 'nollywood-' + String(p.l1 || 'movies').slice(0, 50) : isEv(p) ? 'events' : isMkt(p) ? 'marketplace-' + (p.cat || 'all') : isGen(p) ? String(p.l1 || 'general').slice(0, 40) : isCity(p) ? p.city : p.cat) + (p.noPart ? '' : '-pt' + p.part)).toLowerCase().replace(/[^a-z0-9]+/g, '-'); }
  async function missing(p) { var n = []; if (!(await coverPhoto(p))) n.push('the cover'); for (var i = 0; i < p.items.length; i++) if (!(await itemPhoto(p.items[i]))) n.push(isEvL(p) ? p.items[i].name : isMkt(p) ? p.items[i].prod : '@' + p.items[i].handle); return n; }
  async function okToExport(p) { var n = await missing(p); return !n.length || confirm('No photo yet for ' + n.slice(0, 4).join(', ') + (n.length > 4 ? ' and ' + (n.length - 4) + ' more' : '') + '. Download anyway?'); }
  // ⬇️ save a single slide (index i, 0-based; cover = -1)
  async function downloadOne(p, i, btn) {
    var t = btn.textContent; btn.disabled = true; btn.textContent = '…';
    try {
      await fontsReady();
      var c = await render(p, i, 1);
      var b = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.93); });
      var it = p.items[i];
      var tag = i < 0 ? 'cover' : !it ? 'last' : String(isEvL(p) ? (it.name || (isNl(p) ? 'film' : 'event')) : isMkt(p) ? (it.prod || it.handle || 'product') : it.handle).toLowerCase().replace(/[^a-z0-9._]+/gi, '-').slice(0, 40);
      var fname = name(p) + '-' + (i + 2 < 10 ? '0' : '') + (i + 2) + '-' + tag + '.jpg';
      var a = document.createElement('a'); a.href = URL.createObjectURL(new File([b], fname, { type: 'image/jpeg' })); a.download = fname; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    } catch (e) { X.toast(e.message); }
    btn.disabled = false; btn.textContent = t;
  }
  async function download(p, btn) {
    if (!p.items.length) return X.toast(isNl(p) ? 'Add some films first' : isEv(p) ? 'Add some events first' : isMkt(p) ? 'Add some products first' : 'Add some businesses first');
    if (!(await okToExport(p))) return;
    var t = btn.textContent; btn.disabled = true; btn.textContent = 'Making slides…';
    try {
      var fs = await files(p), zip = new JSZip(); fs.forEach(function (f) { zip.file(f.name, f); }); zip.file('caption.txt', $('#deCap') ? $('#deCap').value : p.caption);
      var a = document.createElement('a'); a.href = URL.createObjectURL(await zip.generateAsync({ type: 'blob' })); a.download = name(p) + '.zip'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      save(p);
    } catch (e) { X.toast(e.message); }
    btn.disabled = false; btn.textContent = t;
  }
  // 🖼️ every slide as its own photo (no ZIP) + the caption as a text file — your browser may ask once to allow several downloads
  async function downloadEach(p, btn) {
    if (!p.items.length) return X.toast(isNl(p) ? 'Add some films first' : isEv(p) ? 'Add some events first' : isMkt(p) ? 'Add some products first' : 'Add some businesses first');
    if (!(await okToExport(p))) return;
    var t = btn.textContent; btn.disabled = true; btn.textContent = 'Making slides…';
    try {
      var fs = await files(p), cap = new File([$('#deCap') ? $('#deCap').value : p.caption], name(p) + '-caption.txt', { type: 'text/plain' });
      fs.concat([cap]).forEach(function (f, i) { setTimeout(function () { var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }, i * 350); });
      X.toast('Downloading ' + fs.length + ' photos + the caption — if your browser asks, allow several downloads');
      save(p);
    } catch (e) { X.toast(e.message); }
    btn.disabled = false; btn.textContent = t;
  }
  async function shareAll(p, btn) {
    if (!p.items.length) return X.toast('Add some businesses first');
    if (!(await okToExport(p))) return;
    var t = btn.textContent; btn.disabled = true; btn.textContent = 'Making slides…';
    try { var fs = await files(p); if (navigator.canShare && navigator.canShare({ files: fs })) { try { await navigator.clipboard.writeText(p.caption); } catch (e) {} await navigator.share({ files: fs }); X.toast('Caption copied too'); } else X.toast('Your phone can’t share several photos — use Download'); save(p); }
    catch (e) { if (e && e.name !== 'AbortError') X.toast(e.message); }
    btn.disabled = false; btn.textContent = t;
  }

  // posted → timeline + "you've been featured" messages
  function postSheet(p) {
    var s = X.sheet('<h2>✅ Mark as posted</h2><p class="muted" style="font-size:13.5px;margin:4px 0 10px">Each business’s timeline in Business directory will show they were featured.</p><label for="psU">Instagram post link <span class="muted" style="font-weight:400">(optional)</span></label><input id="psU" placeholder="https://www.instagram.com/p/…">' +
      '<div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn ghost" id="psX">Cancel</button><button class="btn primary" id="psOk">✅ Posted</button></div>');
    $('#psX', s).onclick = function () { s.remove(); };
    $('#psOk', s).onclick = async function () {
      this.disabled = true;
      if (!(await save(p))) { this.disabled = false; return; }
      try { X.S.disc = (await X.api('disc-posted', { id: p.id, url: $('#psU', s).value.trim() })).items; X.S.discEdit = JSON.parse(JSON.stringify(X.S.disc.filter(function (q) { return q.id === p.id; })[0])); s.remove(); X.toast('Marked as posted 🎉'); editor(); boost(X.S.discEdit); }
      catch (e) { X.toast(e.message); this.disabled = false; }
    };
  }
  // 🚀 After posting checklist for this part (falls back to Tell the businesses if HQBoost isn't loaded)
  function boostInfo(p) { return { key: 'disc:' + p.id, kind: 'disc', title: head(p), url: p.postUrl || '', postedAt: p.postedAt, where: isCity(p) ? p.city : '', what: isCity(p) || isGen(p) ? 'business' : String(p.cat || 'business').toLowerCase().replace(/ies$/, 'y').replace(/s$/, ''),
    biz: p.items.map(function (x) { var b = (dir().filter(function (d) { return d.slug === x.slug; })[0]); return { name: b ? b.name : (x.name || ''), handle: x.handle }; }) }; }
  function boost(p) { if (window.HQBoost) window.HQBoost.open(boostInfo(p)); else tellSheet(p); }
  function tellSheet(p) {
    var D = {}; dir().forEach(function (b) { D[b.slug] = b; });
    var ttl = head(p);
    var msg = function (x) { return 'Hi ' + (D[x.slug] ? D[x.slug].name : '@' + x.handle) + ' 👋🏾 Auntie Tobi here! We’ve just featured you in our “' + ttl + '” post on Instagram 🎉' + (p.postUrl ? '\n' + p.postUrl : '') + '\nFeel free to share it to your story and tag @auntietobi_uk 💚'; };
    var s = X.sheet('<h2>🎉 Tell the businesses</h2><p class="muted" style="font-size:13.5px;margin:4px 0 10px">One tap opens WhatsApp with the message ready, or copies it for an Instagram DM. Nothing is sent until you press send.</p><div style="max-height:56vh;overflow:auto">' +
      p.items.map(function (x, i) { if (!x.handle) return ''; var b = D[x.slug] || {}; return '<div class="aprow" style="flex-direction:row;align-items:center;flex-wrap:wrap;gap:8px"><div style="flex:1;min-width:140px"><b>@' + esc(x.handle) + '</b><div class="muted" style="font-size:12.5px">' + esc(b.name || '') + '</div></div><div class="row" style="gap:6px">' +
        (b.wa ? '<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/' + esc(b.wa) + '?text=' + encodeURIComponent(msg(x)) + '">💬 WhatsApp</a>' : '') + '<button class="btn ghost sm" data-tdm="' + i + '">📸 Instagram DM</button></div></div>'; }).join('') +
      '</div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" id="tsX">Done</button></div>');
    $$('[data-tdm]', s).forEach(function (b) { b.onclick = async function () { var x = p.items[+b.dataset.tdm]; try { await navigator.clipboard.writeText(msg(x)); X.toast('Message copied — paste it in the DM'); } catch (e) {} window.open('https://ig.me/m/' + encodeURIComponent(x.handle), '_blank', 'noopener'); }; });
    $('#tsX', s).onclick = function () { s.remove(); };
  }

  window.HQDisc = { init: function (o) { X = o; }, view: view };
})();
