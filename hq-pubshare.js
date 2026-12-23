/*
 * Auntie Tobi HQ — 📤 (hq-pubshare.js) Share a published article, news post, deadline or event:
 *   📸 Instagram Story — a 1080×1920 picture in Auntie Tobi colours (cover photo, headline, "Read it on auntietobi.co.uk"),
 *      the link is copied at the same moment so you paste it into Instagram's 🔗 Link sticker.
 *   📣 WhatsApp Channel — a 1080×1350 picture + a ready message with the link (share sheet on phones; copy + open WhatsApp on computers).
 * Instagram and WhatsApp don't let websites post for you, so the last tap is always yours.
 *   HQPubShare.init({ api, toast, esc, sheet })   HQPubShare.open(item)
 */
(function () {
  'use strict';
  var X = null, SITE = 'https://auntietobi.co.uk';
  var NAVY = '#0F1E36', GREEN = '#057A44', GOLD = '#FFB81C';
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function link(p) { return p.kind === 'event' ? SITE + '/events/' + encodeURIComponent(p.slug) : p.kind === 'update' ? SITE + '/?action=update&slug=' + encodeURIComponent(p.slug) : SITE + (p.href || '/articles/' + encodeURIComponent(p.slug)); }
  function imgSrc(p) { return p.img && /^\//.test(p.img) ? p.img : p.imgId ? '/.netlify/functions/app-content?img=' + encodeURIComponent(p.imgId) : p.img || ''; }
  function load(src) { return new Promise(function (ok) { if (!src) return ok(null); var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = src; }); }
  function label(p) { return p.kind === 'event' ? '🎉 EVENT' : p.kind === 'update' ? '📢 UPDATE' : String(p.category || 'News').toUpperCase() === 'IMPORTANT DEADLINES' ? '⏰ DEADLINE' : '📰 ' + String(p.category || 'News').toUpperCase(); }
  function when(p) {
    if (p.kind === 'event' && p.eventDate) { var d = new Date(p.eventDate + 'T12:00:00Z'); return '🗓 ' + d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }) + (p.eventTime ? ' · ' + p.eventTime : '') + (p.location ? '\n📍 ' + p.location : ''); }
    if (p.deadline) return '⏰ Deadline: ' + new Date(p.deadline + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    return '';
  }
  function wrap(ctx, text, maxW, maxLines) {
    var words = String(text || '').replace(/\*\*/g, '').split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); var l = lines[maxLines - 1]; while (ctx.measureText(l + '…').width > maxW && l.length) l = l.slice(0, -1); lines[maxLines - 1] = l.replace(/[\s,.;:]+$/, '') + '…'; }
    return lines;
  }
  function cover(ctx, im, x, y, w, h, r) {
    ctx.save(); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.clip();
    var k = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * k, dh = im.naturalHeight * k;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); ctx.restore();
  }
  // the picture: story (1080×1920) or post (1080×1350)
  async function draw(p, story, shrink) {
    shrink = shrink || 0;
    var W = 1080, H = story ? 1920 : 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    var ctx = c.getContext('2d'), F = function (w, z) { return w + ' ' + z + 'px Poppins, Inter, "Helvetica Neue", Arial, sans-serif'; };
    var im = await load(imgSrc(p)), logo = await load('/icon-512.png');
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) {}
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#13294B'); g.addColorStop(1, NAVY); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,184,28,.10)'; ctx.beginPath(); ctx.arc(W - 40, 120, 260, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(5,122,68,.18)'; ctx.beginPath(); ctx.arc(60, H - 160, 300, 0, 7); ctx.fill();
    var pad = 80, y = story ? 230 : 90;   // Instagram covers the top ~220 px and bottom ~250 px of a Story
    // brand row
    if (logo) { ctx.save(); ctx.beginPath(); ctx.arc(pad + 38, y + 38, 38, 0, 7); ctx.clip(); ctx.drawImage(logo, pad, y, 76, 76); ctx.restore(); }
    ctx.fillStyle = GOLD; ctx.font = F(800, 34); ctx.textBaseline = 'middle'; ctx.fillText('AUNTIE TOBI', pad + 96, y + 26); ctx.fillStyle = '#C9D6E8'; ctx.font = F(600, 26); ctx.fillText('@auntietobi_uk', pad + 96, y + 60);
    y += 120;
    // photo
    var ph = im ? Math.max(story ? 420 : 300, (story ? 700 : 520) - shrink * 140) : 0;
    if (im) { cover(ctx, im, pad, y, W - pad * 2, ph, 36); y += ph + 54; } else y += 30;
    // label pill
    ctx.font = F(800, 28); var lb = label(p), lw = ctx.measureText(lb).width + 48; ctx.fillStyle = GREEN; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(pad, y, lw, 56, 28); else ctx.rect(pad, y, lw, 56); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(lb, pad + 24, y + 29); y += 92;
    // headline
    var z = story ? 78 : 66; ctx.font = F(800, z); var lines = wrap(ctx, p.title, W - pad * 2, im ? (story ? 4 : 3) : 5);
    while (lines.length >= (im ? (story ? 4 : 3) : 5) && z > (story ? 60 : 52)) { z -= 4; ctx.font = F(800, z); lines = wrap(ctx, p.title, W - pad * 2, im ? (story ? 4 : 3) : 5); }
    ctx.fillStyle = '#FFFFFF'; ctx.textBaseline = 'alphabetic'; lines.forEach(function (l) { y += z * 1.12; ctx.fillText(l, pad, y); }); y += 30;
    // when / where, or the summary
    var sub = when(p) || String(p.summary || '').replace(/\s+/g, ' ');
    if (sub) { ctx.font = F(500, story ? 38 : 34); ctx.fillStyle = '#D6E0EE'; var sl = []; sub.split('\n').forEach(function (part) { sl = sl.concat(wrap(ctx, part, W - pad * 2, 2)); }); sl.slice(0, story ? 4 : 3).forEach(function (l) { y += (story ? 38 : 34) * 1.35; ctx.fillText(l, pad, y); }); }
    // too long? redraw with a smaller photo so nothing runs into the footer
    if (y > H - (story ? 470 : 190) && im && shrink < 3) return draw(p, story, shrink + 1);
    // footer
    var fy = H - (story ? 400 : 150);
    if (story) { ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(pad, fy - 40, W - pad * 2, 130, 30); else ctx.rect(pad, fy - 40, W - pad * 2, 130); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.font = F(700, 38); ctx.textAlign = 'center'; ctx.fillText(p.kind === 'event' ? '👆 Tap the link for details' : '👆 Tap the link to read it', W / 2, fy + 36); ctx.textAlign = 'left'; fy += 160; }
    ctx.fillStyle = GOLD; ctx.font = F(800, story ? 40 : 36); ctx.textAlign = 'center'; ctx.fillText('Read it on auntietobi.co.uk', W / 2, fy); ctx.textAlign = 'left';
    return c;
  }
  function blobOf(c) { return new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, 'image/png'); }); }
  function copy(t) { try { return Promise.race([navigator.clipboard.writeText(t).then(function () { return true; }, function () { return false; }), new Promise(function (ok) { setTimeout(function () { ok(false); }, 1500); })]); } catch (e) { return Promise.resolve(false); } }
  function isPhone() { return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent); }
  async function shareFile(c, name, text) {
    var b = await blobOf(c), f = new File([b], name, { type: 'image/png' });
    if (isPhone() && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share(Object.assign({ files: [f] }, text ? { text: text } : {})); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancel'; } }
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    return 'downloaded';
  }
  function waText(p, u) {
    var head = p.kind === 'event' ? '🎉 ' : String(p.category || '') === 'Important Deadlines' ? '⏰ ' : '📰 ';
    var w = when(p), sum = String(p.summary || '').replace(/\s+/g, ' ').trim();
    return head + '*' + String(p.title || '').replace(/\*\*/g, '') + '*' + (w ? '\n' + w : '') + (sum ? '\n\n' + (sum.length > 280 ? sum.slice(0, 277).replace(/\s+\S*$/, '') + '…' : sum) : '') + '\n\n👉 ' + u + '\n\n💚 Auntie Tobi';
  }
  async function open(p) {
    if (!p) return;
    var u = link(p), msg = waText(p, u);
    var scrim = X.sheet('<h2 style="margin:0">📤 Share</h2><p class="muted">Making the pictures…</p>'), s = scrim.querySelector('.sheet') || scrim; s.style.maxWidth = '760px';
    var story = await draw(p, true), post = await draw(p, false);
    s.innerHTML = '<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">📤 Share “' + esc(String(p.title).slice(0, 60)) + (String(p.title).length > 60 ? '…' : '') + '”</h2><button class="btn small ghost" id="shX">Close</button></div>' +
      '<p class="muted" style="margin:4px 0 12px">Link: <a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u.replace(/^https:\/\//, '')) + '</a></p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px">' +
      '<div class="card" style="padding:12px"><b>📸 Instagram Story</b><div id="shS" style="margin:8px 0;text-align:center"></div>' +
        '<button class="btn primary" id="shIg" style="width:100%">📸 Share to Instagram Story</button>' +
        '<ol class="muted" style="font-size:13px;margin:8px 0 0 18px;padding:0;line-height:1.5"><li>The link is copied for you.</li><li>' + (isPhone() ? 'Pick <b>Instagram → Story</b>.' : 'The picture downloads — send it to your phone and add it as a Story.') + '</li><li>Tap the <b>sticker icon</b> (square smiley) → <b>🔗 Link</b> → paste → put the sticker over “Tap the link”.</li></ol></div>' +
      '<div class="card" style="padding:12px"><b>📣 WhatsApp Channel</b><div id="shP" style="margin:8px 0;text-align:center"></div>' +
        '<label style="font-size:13px">Message</label><textarea id="shM" rows="7" style="width:100%;font-size:13.5px">' + esc(msg) + '</textarea>' +
        '<button class="btn primary" id="shWa" style="width:100%;margin-top:6px;background:#128C7E;border-color:#128C7E">📣 Share to WhatsApp Channel</button>' +
        '<div class="row" style="gap:6px;margin-top:6px"><button class="btn ghost small" id="shWc">📋 Copy message</button><button class="btn ghost small" id="shWi">⬇️ Picture</button></div>' +
        '<p class="muted" style="font-size:13px;margin:8px 0 0">' + (isPhone() ? 'Pick <b>WhatsApp</b>, then your channel (it’s listed under <i>Channels</i>). If it isn’t there: the message is copied — open your channel, attach the picture and paste.' : 'The picture downloads and the message is copied. Open your channel in WhatsApp (phone or WhatsApp Web), attach the picture and paste.') + '</p></div></div>' +
      '<div class="row" style="gap:8px;margin-top:10px"><button class="btn ghost small" id="shL">🔗 Copy link only</button></div>';
    var show = function (c, el) { var im = new Image(); im.src = c.toDataURL('image/jpeg', 0.8); im.alt = 'Preview'; im.style.cssText = 'max-width:100%;max-height:360px;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.15)'; s.querySelector(el).appendChild(im); };
    show(story, '#shS'); show(post, '#shP');
    var nm = String(p.slug || 'auntie-tobi').slice(0, 50);
    s.querySelector('#shX').onclick = function () { scrim.remove(); };
    s.querySelector('#shL').onclick = function () { copy(u).then(function (ok) { ok ? X.toast('🔗 Link copied') : prompt('Copy this link:', u); }); };
    s.querySelector('#shIg').onclick = async function () {
      var ok = await copy(u); X.toast(ok ? '🔗 Link copied — paste it in the Link sticker' : 'Copy the link from the top of this box');
      var r = await shareFile(story, nm + '-story.png'); if (r === 'downloaded') X.toast('⬇️ Story picture downloaded · 🔗 link copied');
    };
    s.querySelector('#shWa').onclick = async function () {
      var t = s.querySelector('#shM').value; await copy(t);
      var r = await shareFile(post, nm + '.png', t);
      if (r === 'downloaded') { X.toast('⬇️ Picture downloaded · 📋 message copied — paste it in your channel'); try { window.open('https://web.whatsapp.com/', '_blank', 'noopener'); } catch (e) {} }
    };
    s.querySelector('#shWc').onclick = function () { var t = s.querySelector('#shM').value; copy(t).then(function (ok) { ok ? X.toast('📋 Message copied') : prompt('Copy this message:', t); }); };
    s.querySelector('#shWi').onclick = function () { shareFile(post, nm + '.png').then(function (r) { if (r === 'downloaded') X.toast('⬇️ Picture downloaded'); }); };
  }
  window.HQPubShare = { init: function (x) { X = x; }, open: open, draw: draw, link: link, waText: waText };
})();
