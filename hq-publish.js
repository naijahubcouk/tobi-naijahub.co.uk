/*
 * Auntie Tobi HQ — 📤 "Publish exactly like this" panel for Board cards in 📅 Scheduled.
 * Muse only ever takes Scheduled cards whose details are complete and approved here. Nothing in HQ posts by itself.
 *   HQPub.init({ api, sheet, toast, esc })
 *   HQPub.open(cardId, onSaved)        the panel
 *   HQPub.badge(cardId)                "✅ Ready for Muse" / "⚠️ Not ready for Muse" for a Scheduled card (after HQPub.refresh())
 *   HQPub.refresh() → Promise          reloads which Scheduled cards are ready
 */
(function () {
  'use strict';
  var X = null, SUM = {};
  var P = [['instagram', 'Instagram', '#C13584'], ['facebook', 'Facebook Page', '#1877F2'], ['threads', 'Threads', '#111'], ['whatsapp', 'WhatsApp Channel (copy to paste)', '#128C7E']];
  var LIM = { instagram: 2200, facebook: 1024, threads: 500 };
  var STATE = { draft: '📝 Draft', approved: '✅ Approved', claimed: '🤖 Muse is working on it', scheduled: '📅 Scheduled by Muse', published: '🟢 Posted', failed: '⚠️ Failed', 'skipped-duplicate': '⏭️ Skipped (duplicate)' };
  function esc(s) { return X.esc(s == null ? '' : String(s)); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function img(id) { return '/.netlify/functions/studio-hq?img=' + encodeURIComponent(id); }
  function vthumb(id) { return '/.netlify/functions/studio-hq?fint=' + encodeURIComponent(id); }
  function textFor(s, p) {   // same as the server
    var base = (p === 'threads' && s.captions.threads) || (p === 'whatsapp' && s.captions.whatsapp) || ((p === 'instagram' || p === 'facebook') && s.captions.igfb) || s.caption;
    var tags = p === 'whatsapp' ? '' : (s.hashtags || []).join(' '), link = p === 'whatsapp' && s.link ? '\n\n' + s.link : '';
    return (base + (tags ? '\n\n' + tags : '') + link).trim();
  }
  function len(t) { return Array.from(String(t || '')).length; }

  function refresh() { return X.api('pub-sum', {}).then(function (r) { SUM = r.sum || {}; return SUM; }).catch(function () { return SUM; }); }
  function badge(id) {
    var r = SUM[id]; if (!r) return '';
    if (r.ready) return '<span class="pubb ok" title="Muse can take this at its time">🤖 Ready for Muse</span>';
    return '<span class="pubb no" title="' + esc((r.missing || []).concat(r.warnings || []).join(' · ')) + '">⚠️ Not ready for Muse' + (r.missing && r.missing.length ? ' — ' + r.missing.length + ' to do' : '') + '</span>';
  }

  function open(id, onSaved) {
    var scrim = X.sheet('<h2 style="margin:0">📤 Publish exactly like this</h2><p class="muted" style="margin:4px 0 0">Loading…</p>'), s = scrim.querySelector('.sheet') || scrim;
    s.classList.add('pubsheet'); s.close = function () { scrim.remove(); };
    X.api('pub-get', { id: id }).then(function (d) { draw(s, d, onSaved); }).catch(function (e) { s.querySelector('p').textContent = e.message; });
  }
  function draw(s, d, onSaved) {
    var S = JSON.parse(JSON.stringify(d.spec)), C = d.card, FIN = null;
    var sep = { igfb: !!S.captions.igfb, threads: !!S.captions.threads, whatsapp: !!S.captions.whatsapp };
    function mediaHtml() {
      return S.media.length ? S.media.map(function (m, i) {
        return '<div class="pubm"><span class="n">' + (i + 1) + '</span>' + (m.kind === 'video' ? '<div class="vt"><img src="' + vthumb(m.ref) + '" alt=""><b>▶</b></div>' : '<img src="' + img(m.ref) + '" alt="">') +
          '<div class="grow"><input data-alt="' + i + '" value="' + esc(m.alt) + '" placeholder="' + (m.kind === 'video' ? 'What happens in the video (for screen readers)' : 'Describe the picture (alt text)') + '" maxlength="300"></div>' +
          '<div class="col"><button type="button" data-mu="' + i + '" ' + (i ? '' : 'disabled') + ' aria-label="Move up">↑</button><button type="button" data-md="' + i + '" ' + (i < S.media.length - 1 ? '' : 'disabled') + ' aria-label="Move down">↓</button><button type="button" data-mx="' + i + '" aria-label="Remove">✕</button></div></div>';
      }).join('') : '<p class="muted" style="margin:4px 0">No media yet — add the final picture(s), carousel slides or video.</p>';
    }
    function capBox(k, label, ph) {
      return '<div class="pubcap"><label class="chk"><input type="checkbox" data-sep="' + k + '"' + (sep[k] ? ' checked' : '') + '> ' + label + '</label>' + (sep[k] ? '<textarea data-cap="' + k + '" rows="' + (k === 'threads' ? 3 : 5) + '" placeholder="' + ph + '">' + esc(S.captions[k]) + '</textarea>' : '') + '</div>';
    }
    function counters() {
      return P.filter(function (p) { return S.platforms.indexOf(p[0]) >= 0 && LIM[p[0]]; }).map(function (p) { var n = len(textFor(S, p[0])), over = n > LIM[p[0]]; return '<span class="pubcnt' + (over ? ' over' : '') + '">' + p[1] + ': ' + n + ' / ' + LIM[p[0]] + (over ? ' — too long by ' + (n - LIM[p[0]]) : '') + '</span>'; }).join('');
    }
    function preview() {
      return S.platforms.map(function (k) {
        var p = P.filter(function (x) { return x[0] === k; })[0], first = S.media[0];
        return '<div class="pubpv"><div class="h" style="color:' + p[2] + '">' + p[1].replace(' (copy to paste)', '') + (k === 'whatsapp' ? ' · copy & paste' : '') + '</div>' +
          (k !== 'whatsapp' && first ? '<div class="pm">' + (first.kind === 'video' ? '<img src="' + vthumb(first.ref) + '" alt="">' : '<img src="' + img(first.ref) + '" alt="">') + (S.media.length > 1 ? '<span>1/' + S.media.length + '</span>' : '') + '</div>' : '') +
          '<div class="tx">' + esc(textFor(S, k)).replace(/\n/g, '<br>') + '</div>' + (k === 'instagram' && S.firstComment ? '<div class="fc">💬 First comment: ' + esc(S.firstComment) + '</div>' : '') + '</div>';
      }).join('') || '<p class="muted">Choose a platform to see the preview.</p>';
    }
    function statusHtml() {
      var st = S.status || {}, keys = Object.keys(st), cl = S.claim && S.claim.until > Date.now() ? '<div class="pubst">🤖 Muse is working on this until ' + esc(new Date(S.claim.until).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) + '</div>' : '';
      if (!keys.length) return cl ? '<div class="pubsec"><b>Status from Muse</b>' + cl + '</div>' : '';
      return '<div class="pubsec"><b>Status from Muse</b>' + keys.map(function (k) { var x = st[k]; return '<div class="pubst">' + esc((P.filter(function (p) { return p[0] === k; })[0] || [k, k])[1]) + ': <b>' + (STATE[x.state] || esc(x.state)) + '</b>' + (x.url ? ' · <a href="' + esc(x.url) + '" target="_blank" rel="noopener">open ↗</a>' : '') + (x.note ? ' · ' + esc(x.note) : '') + '</div>'; }).join('') + '</div>';
    }
    function render(check) {
      var ck = check || d.check;
      s.innerHTML = '<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">📤 Publish exactly like this</h2><button class="btn small ghost" id="pX">Close</button></div>' +
        '<p class="muted" style="margin:4px 0 10px">' + esc(C.title) + ' · Muse only takes <b>📅 Scheduled</b> cards that are complete and ticked below. Nothing in HQ posts by itself.</p>' +
        (C.status !== 'scheduled' ? '<div class="err" style="margin-bottom:8px">This card is in <b>' + esc(C.status) + '</b>. Muse only looks at 📅 Scheduled — saving a date here moves it there.</div>' : '') +
        '<div class="pubready ' + (ck.ready ? 'ok' : 'no') + '" aria-live="polite">' + (ck.ready ? '🤖 <b>Ready for Muse</b> — it will be taken at ' + esc(S.date) + ' ' + esc(S.time) + ' (UK time).' : '⚠️ <b>Not ready for Muse yet</b>' + (ck.missing.length ? '<ul>' + ck.missing.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' : '')) +
        (ck.warnings.length ? '<div class="w">' + ck.warnings.map(function (w) { return '⚠️ ' + esc(w); }).join('<br>') + '</div>' : '') + '</div>' +
        '<div class="pubsec"><b>Where</b><div class="row" style="gap:12px;flex-wrap:wrap;margin-top:6px">' + P.map(function (p) { return '<label class="chk"><input type="checkbox" data-pl="' + p[0] + '"' + (S.platforms.indexOf(p[0]) >= 0 ? ' checked' : '') + '> ' + p[1] + '</label>'; }).join('') + '</div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:4px">Facebook means the <b>Auntie Tobi Facebook Page</b>, never a personal profile. Instagram and Facebook get the same main post together.</div></div>' +
        '<div class="pubsec"><b>When</b> <span class="muted">(UK time)</span><div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap"><input type="date" id="pD" value="' + esc(S.date) + '"><input type="time" id="pT" value="' + esc(S.time) + '"><select id="pF">' + [['post', '📸 Post'], ['carousel', '🎠 Carousel'], ['reel', '🎬 Reel'], ['story', '📱 Story']].map(function (f) { return '<option value="' + f[0] + '"' + (S.format === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="pubsec"><b>Media, in posting order</b><div class="muted" style="font-size:12.5px">' + ({ carousel: 'Carousel slides 1080×1350', reel: 'Reel video 1080×1920', story: 'Story 1080×1920', post: 'Feed post 1080×1350' })[S.format] + '</div><div id="pMed">' + mediaHtml() + '</div>' +
        '<div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><label class="btn small ghost" style="cursor:pointer">＋ Upload pictures<input type="file" id="pUp" accept="image/*" multiple hidden></label><button class="btn small ghost" type="button" id="pCard">＋ Card’s pictures</button><button class="btn small ghost" type="button" id="pVid">＋ Finished video</button></div>' +
        '<div id="pVids"></div>' + (S.media.some(function (m) { return m.kind === 'video'; }) ? '<div style="margin-top:8px"><label>Cover picture (for Reels)</label><select id="pCov"><option value="">Use the video’s own cover</option>' + S.media.filter(function (m) { return m.kind === 'image'; }).map(function (m, i) { return '<option value="' + m.ref + '"' + (S.cover === m.ref ? ' selected' : '') + '>Picture ' + (i + 1) + '</option>'; }).join('') + '</select></div>' : '') + '</div>' +
        '<div class="pubsec"><b>Caption</b><textarea id="pC" rows="7">' + esc(S.caption) + '</textarea>' +
        capBox('igfb', 'Separate Instagram + Facebook version', 'Instagram + Facebook caption') + capBox('threads', 'Separate Threads version (500 max)', 'Short Threads version') + capBox('whatsapp', 'Separate WhatsApp Channel version', 'WhatsApp Channel message (no hashtags)') +
        '<div class="pubcnts" id="pCnt">' + counters() + '</div>' +
        '<label>Hashtags</label><input id="pH" value="' + esc(S.hashtags.join(' ')) + '" placeholder="#NigeriansInUK #AuntieTobi">' +
        '<label>First comment (Instagram)</label><input id="pFc" value="' + esc(S.firstComment) + '" maxlength="2200">' +
        '<div class="f2"><div><label>Tag people</label><input id="pTg" value="' + esc(S.tags.join(' ')) + '" placeholder="@business"></div><div><label>Collaborators</label><input id="pCo" value="' + esc(S.collabs.join(' ')) + '" placeholder="@partner"></div></div>' +
        '<div class="f2"><div><label>Location</label><input id="pLo" value="' + esc(S.location) + '" maxlength="120"></div><div><label>Link</label><input id="pLk" value="' + esc(S.link) + '" placeholder="https://auntietobi.co.uk/…"></div></div></div>' +
        '<div class="pubsec"><b>🎵 Music</b><div class="f2" style="margin-top:6px"><div><label>Song title</label><input id="pMt" value="' + esc(S.music.title) + '" maxlength="120"></div><div><label>Artist</label><input id="pMa" value="' + esc(S.music.artist) + '" maxlength="120"></div></div>' +
        '<div class="f2"><div><label>Instagram audio link</label><input id="pMl" value="' + esc(S.music.link) + '" placeholder="https://www.instagram.com/reels/audio/…"></div><div><label>Start at (m:ss)</label><input id="pMs" value="' + esc(S.music.start) + '" placeholder="0:42" maxlength="5"></div></div>' +
        '<div class="stack" style="gap:4px;margin-top:6px">' + [['reminder', '🔔 Remind me — Muse reminds you at posting time with the song and start point; you add it yourself in the Instagram app'], ['baked', '🎬 Already in the video — music I own or have the rights to is inside the video file'], ['none', '🔇 No music']].map(function (m) { return '<label class="chk"><input type="radio" name="pMm" value="' + m[0] + '"' + (S.music.mode === m[0] ? ' checked' : '') + '> ' + m[1] + '</label>'; }).join('') + '</div>' +
        '<div class="muted" style="font-size:12.5px;margin-top:4px">Honest note: Instagram’s licensed music can’t be added to photo carousels or Stories automatically — not by HQ, and not by Muse. HQ keeps your exact song choice so nothing is forgotten.</div></div>' +
        '<div class="pubsec"><b>Preview — exactly what goes out</b><div class="pubpvs" id="pPv">' + preview() + '</div></div>' + statusHtml() +
        '<label class="pubok"><input type="checkbox" id="pOk"' + (S.approved ? ' checked' : '') + '> ✅ <b>Publish exactly like this</b>' + (S.approved && S.approvedAt ? ' <span class="muted">— approved ' + esc(new Date(S.approvedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</span>' : '') + '<div class="muted" style="font-size:12.5px;font-weight:400">Changing anything later takes this tick off, so Muse never posts something you didn’t approve.</div></label>' +
        '<div class="row" style="position:sticky;bottom:-18px;background:var(--cream);padding:12px 0 2px;gap:8px;flex-wrap:wrap"><button class="btn primary" id="pS">💾 Save</button><button class="btn ghost" id="pN">📝 Import from Notes</button><button class="btn ghost" id="pNc">📋 Copy Notes block</button></div>';
      bind();
    }
    function read() {
      S.date = $('#pD', s).value; S.time = $('#pT', s).value || '19:00'; S.format = $('#pF', s).value; S.caption = $('#pC', s).value;
      ['igfb', 'threads', 'whatsapp'].forEach(function (k) { var t = $('[data-cap="' + k + '"]', s); S.captions[k] = sep[k] && t ? t.value : ''; });
      S.hashtags = $('#pH', s).value.split(/[\s,]+/).filter(Boolean).map(function (t) { return t.charAt(0) === '#' ? t : '#' + t; });
      S.firstComment = $('#pFc', s).value; S.tags = $('#pTg', s).value.split(/[\s,]+/).filter(Boolean); S.collabs = $('#pCo', s).value.split(/[\s,]+/).filter(Boolean);
      S.location = $('#pLo', s).value; S.link = $('#pLk', s).value.trim();
      var mm = $('input[name="pMm"]:checked', s); S.music = { title: $('#pMt', s).value, artist: $('#pMa', s).value, link: $('#pMl', s).value.trim(), start: $('#pMs', s).value.trim(), mode: mm ? mm.value : '' };
      $$('[data-alt]', s).forEach(function (el) { S.media[+el.dataset.alt].alt = el.value; });
      var cv = $('#pCov', s); if (cv) S.cover = cv.value;
      S.approved = $('#pOk', s).checked;
    }
    function live() { read(); $('#pCnt', s).innerHTML = counters(); $('#pPv', s).innerHTML = preview(); }
    function bind() {
      $('#pX', s).onclick = function () { s.close(); };
      // changing anything after approval takes the tick off (the server does the same), so Muse never posts an unapproved version
      var unapprove = function (e) { if (!e.target || e.target.id === 'pOk' || e.target.closest('#pPv') || !S.approved) return; var ok = $('#pOk', s); if (ok && ok.checked) { ok.checked = false; X.toast('Changed — tick ✅ “Publish exactly like this” again when you’re happy'); } };
      if (!s._pubBound) { s._pubBound = 1; s.addEventListener('input', function (e) { if (e.target.closest('#pPv')) return; unapprove(e); live(); }); s.addEventListener('change', function (e) { if (e.target.matches('[data-pl],[data-sep],#pF,#pCov,input[name="pMm"]')) unapprove(e); }, true); }
      $$('[data-pl]', s).forEach(function (b) { b.onchange = function () { read(); var k = b.dataset.pl; S.platforms = S.platforms.filter(function (x) { return x !== k; }); if (b.checked) S.platforms.push(k); if (k === 'instagram' || k === 'facebook') { var o = k === 'instagram' ? 'facebook' : 'instagram'; var ob = $('[data-pl="' + o + '"]', s); if (ob && ob.checked !== b.checked && confirm('Instagram and Facebook normally go out together. ' + (b.checked ? 'Add' : 'Remove') + ' the Facebook Page too?'.replace('Facebook Page', o === 'facebook' ? 'Facebook Page' : 'Instagram'))) { S.platforms = S.platforms.filter(function (x) { return x !== o; }); if (b.checked) S.platforms.push(o); } } render(); }; });
      $$('[data-sep]', s).forEach(function (b) { b.onchange = function () { read(); sep[b.dataset.sep] = b.checked; if (b.checked && !S.captions[b.dataset.sep]) S.captions[b.dataset.sep] = b.dataset.sep === 'threads' ? S.caption.slice(0, 450) : S.caption; render(); }; });
      $$('[data-mu]', s).forEach(function (b) { b.onclick = function () { read(); var i = +b.dataset.mu, m = S.media.splice(i, 1)[0]; S.media.splice(i - 1, 0, m); S.approved = false; render(); }; });
      $$('[data-md]', s).forEach(function (b) { b.onclick = function () { read(); var i = +b.dataset.md, m = S.media.splice(i, 1)[0]; S.media.splice(i + 1, 0, m); S.approved = false; render(); }; });
      $$('[data-mx]', s).forEach(function (b) { b.onclick = function () { read(); S.media.splice(+b.dataset.mx, 1); S.approved = false; render(); }; });
      $('#pCard', s).onclick = function () { read(); (C.imgs || []).forEach(function (ref) { if (!S.media.some(function (m) { return m.ref === ref; })) S.media.push({ kind: 'image', ref: ref, alt: '' }); }); render(); };
      $('#pUp', s).onchange = async function () {
        read(); var files = [].slice.call(this.files, 0, 20 - S.media.length); this.value = '';
        for (var i = 0; i < files.length; i++) { try { var du = await shrink(files[i], 1920); var r = await X.api('img', { dataUrl: du }); S.media.push({ kind: 'image', ref: r.id, alt: '' }); render(); } catch (x) { X.toast(x.message); } }
      };
      $('#pVid', s).onclick = async function () {
        read(); var box = $('#pVids', s); box.innerHTML = '<p class="muted">Loading your finished videos…</p>';
        try { FIN = FIN || (await X.api('fin-list', {})).items || []; } catch (x) { box.innerHTML = '<div class="err">' + esc(x.message) + '</div>'; return; }
        var done = FIN.filter(function (v) { return v.done; }).slice(0, 30);
        box.innerHTML = done.length ? '<div class="pubvids">' + done.map(function (v) { return '<button type="button" data-addv="' + v.id + '"><img src="' + vthumb(v.id) + '" alt=""><span>' + esc(v.name) + '</span></button>'; }).join('') + '</div>' : '<p class="muted">No finished videos yet.</p>';
        $$('[data-addv]', box).forEach(function (b) { b.onclick = function () { read(); S.media.push({ kind: 'video', ref: b.dataset.addv, alt: '' }); if (S.format === 'post') S.format = 'reel'; render(); }; });
      };
      $('#pN', s).onclick = function () { save({ importNotes: true }); };
      $('#pNc', s).onclick = function () { var t = d.notes || ''; try { navigator.clipboard.writeText(t); X.toast('📋 Notes block copied'); } catch (e) { prompt('Copy this:', t); } };
      $('#pS', s).onclick = function () { save(); };
    }
    async function save(o) {
      read(); var b = $('#pS', s); b.disabled = true; b.textContent = 'Saving…';
      try {
        var body = { id: C.id, spec: S };
        if (o && o.importNotes) body.importNotes = true;   // reads the PLATFORMS: / DATE/TIME: / MUSIC: … lines in the card’s Notes
        var r = await X.api('pub-save', body); d = r; S = JSON.parse(JSON.stringify(r.spec)); C = r.card;
        render(r.check); X.toast(r.check.ready ? '🤖 Saved — ready for Muse' : '💾 Saved — not ready for Muse yet (see the list at the top)');
        refresh().then(function () { if (onSaved) onSaved(r); });
      } catch (x) { X.toast(x.message); b.disabled = false; b.textContent = '💾 Save'; }
    }
    render();
  }
  function shrink(file, max) {
    return new Promise(function (ok, bad) {
      var im = new Image(), u = URL.createObjectURL(file);
      im.onload = function () { var r = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); var q = 0.9, out = c.toDataURL('image/jpeg', q); while (out.length > 2100000 && q > 0.5) { q -= 0.1; out = c.toDataURL('image/jpeg', q); } ok(out); };
      im.onerror = function () { bad(new Error('That picture couldn’t be opened.')); }; im.src = u;
    });
  }
  var css = document.createElement('style');
  css.textContent = '.pubb{display:inline-block;font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 9px;margin-top:6px}.pubb.ok{background:#E8F5EE;color:#057A44}.pubb.no{background:#FFF4E5;color:#9A5B00}' +
    '.pubsheet .pubsec{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:10px 0}.pubsheet textarea{width:100%}.pubready{border-radius:12px;padding:10px 12px;font-size:14px}.pubready.ok{background:#E8F5EE;color:#05603A}.pubready.no{background:#FFF8EB;color:#7A4A00}.pubready ul{margin:6px 0 0 18px;padding:0}.pubready .w{margin-top:6px;font-size:13px}' +
    '.pubm{display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #F1EEE6}.pubm img{width:54px;height:68px;object-fit:cover;border-radius:6px}.pubm .n{font-weight:800;width:18px;text-align:center}.pubm .grow{flex:1}.pubm input{width:100%}.pubm .col{display:flex;flex-direction:column;gap:2px}.pubm .col button{border:1px solid var(--line);background:#fff;border-radius:6px;cursor:pointer;font-size:12px;padding:1px 6px}.pubm .vt{position:relative}.pubm .vt b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;text-shadow:0 1px 4px #000}' +
    '.pubcap{margin-top:8px}.pubcnts{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.pubcnt{font-size:12px;font-weight:700;background:#F1F5F9;border-radius:999px;padding:3px 9px}.pubcnt.over{background:#FEE2E2;color:#B42318}' +
    '.pubpvs{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px;margin-top:6px}.pubpv{border:1px solid var(--line);border-radius:10px;padding:8px;font-size:12.5px;background:#FCFCFD}.pubpv .h{font-weight:800;margin-bottom:6px}.pubpv .pm{position:relative}.pubpv .pm img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:6px}.pubpv .pm span{position:absolute;top:6px;right:6px;background:rgba(0,0,0,.6);color:#fff;border-radius:999px;padding:1px 7px;font-size:11px}.pubpv .tx{margin-top:6px;max-height:160px;overflow:auto;white-space:normal}.pubpv .fc{margin-top:6px;color:#555}' +
    '.pubvids{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px;margin-top:8px}.pubvids button{border:1px solid var(--line);background:#fff;border-radius:8px;padding:4px;cursor:pointer;text-align:left;font-size:12px}.pubvids img{width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:6px}' +
    '.pubok{display:block;background:#F3FAF6;border:2px solid #57C88C;border-radius:12px;padding:12px;margin:10px 0;font-size:15px}.pubst{font-size:13.5px;margin-top:4px}.pubok input{width:auto;margin:0 6px 0 0;vertical-align:-2px;transform:scale(1.25)}.pubsheet .chk input{width:auto}';
  document.head.appendChild(css);
  // 📅 Send to Schedule — used by ✅ Finished videos and 🎠 Carousel Studio. Makes a new Board card in 📅 Scheduled; Muse only takes it
  // after the publish details are checked and ✅ ticked. o: { title, caption, hashtags, format, source:{kind,id}, count, make: async (progress) → [{kind, ref}] }
  function tomorrow() { var d = new Date(Date.now() + 864e5); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function sendToSchedule(o) {
    var scrim = X.sheet('<h2 style="margin:0">📅 Send to Schedule</h2><p class="muted" style="margin:6px 0 12px">“' + esc(o.title || 'Untitled') + '” becomes a card in <b>📅 Scheduled</b> on the Board. Muse won’t touch it until you’ve checked the 📤 publish details and ticked ✅ <i>Publish exactly like this</i>.</p>' +
      (o.count > 20 ? '<div class="err" style="margin-bottom:8px">Instagram carousels hold 20 slides at most — only the first 20 will be sent.</div>' : '') +
      '<div class="f2"><div><label for="ssD">Day</label><input type="date" id="ssD" value="' + tomorrow() + '"></div><div><label for="ssT">Time (UK)</label><input type="time" id="ssT" value="19:00"></div></div>' +
      '<div class="muted" id="ssP" style="font-size:13px;margin-top:8px"></div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="ssGo">📅 Send to Schedule</button><button class="btn ghost" id="ssX">Cancel</button></div>');
    var s = scrim.querySelector('.sheet') || scrim, busy = false;
    s.querySelector('#ssX').onclick = function () { if (!busy) scrim.remove(); };
    s.querySelector('#ssGo').onclick = async function () {
      var b = this, day = s.querySelector('#ssD').value, tm = s.querySelector('#ssT').value || '19:00', p = s.querySelector('#ssP');
      if (!day) return X.toast('Pick the day');
      if (new Date(day + 'T' + tm) < new Date()) return X.toast('Pick a time in the future');
      busy = true; b.disabled = true; b.textContent = 'Preparing…';
      try {
        var media = await o.make(function (t) { p.textContent = t; });
        p.textContent = 'Putting it on the Board…';
        var send = function (again) { return X.api('pub-new', { item: { title: o.title, caption: o.caption, hashtags: o.hashtags, format: o.format, date: day, time: tm, media: media.slice(0, 20), source: o.source, again: again } }); };
        var r = await send(false);
        if (r.already && confirm('This is already on the schedule for ' + r.spec.date + ' ' + r.spec.time + '.\n\nOK = schedule it again as a new post\nCancel = open the one that’s waiting')) r = await send(true);
        scrim.remove(); busy = false;
        X.toast(r.already ? 'Opened the post that’s already waiting' : '📅 On the Board in Scheduled — check the details and tick ✅');
        refresh(); open(r.card.id, o.onSaved);
      } catch (x) { busy = false; b.disabled = false; b.textContent = '📅 Send to Schedule'; p.textContent = ''; X.toast(x.message || 'Couldn’t send it — please try again'); }
    };
  }
  // a slide (PNG blob or canvas) → a JPEG kept in HQ (under HQ's 2 MB picture limit) → its id
  function keepPicture(src) {
    return new Promise(function (ok, bad) {
      var put = function (c) { var q = 0.92, out = c.toDataURL('image/jpeg', q); while (out.length > 2100000 && q > 0.5) { q -= 0.08; out = c.toDataURL('image/jpeg', q); } X.api('img', { dataUrl: out }).then(function (r) { ok(r.id); }, bad); };
      if (src && src.getContext) return put(src);
      var u = URL.createObjectURL(src), im = new Image();
      im.onload = function () { var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); URL.revokeObjectURL(u); put(c); };
      im.onerror = function () { bad(new Error('A slide couldn’t be made into a picture')); }; im.src = u;
    });
  }
  // 🤖 Muse connection — the token Muse uses, and what Muse has done (Auntie Tobi's admin login only)
  var ACT = { queue: '👀 Checked the schedule', claim: '✋ Claimed a post', status: '📣 Reported', 'token-created': '🔑 New token made', 'token-revoked': '⛔ Token switched off' };
  function museSheet() {
    var scrim = X.sheet('<h2 style="margin:0">🤖 Muse connection</h2><p class="muted">Loading…</p>'), s = scrim.querySelector('.sheet') || scrim; s.classList.add('pubsheet');
    var when = function (t) { return t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never'; };
    var paint = function (r, fresh) {
      var base = r.base || location.origin;
      s.innerHTML = '<div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">🤖 Muse connection</h2><button class="btn small ghost" id="mX">Close</button></div>' +
        '<p class="muted" style="margin:6px 0 10px">Muse only sees <b>📅 Scheduled</b> cards with complete details and ✅ <i>Publish exactly like this</i> ticked. If nothing is scheduled, Muse does nothing. HQ never posts by itself.</p>' +
        (fresh ? '<div class="pubready ok" style="margin-bottom:10px"><b>🔑 Your new Muse token — copy it now.</b> It is shown only once; HQ keeps only a scrambled fingerprint of it.<div class="row" style="gap:6px;margin-top:8px"><input id="mTok" readonly value="' + esc(fresh) + '" style="flex:1;font-family:monospace;font-size:12.5px"><button class="btn small primary" id="mCp">📋 Copy</button></div><div style="font-size:12.5px;margin-top:6px">Paste it into Muse’s custom connector as the API key / Bearer token. Don’t share it in chats or emails.</div></div>' : '') +
        '<div class="pubsec"><b>Token</b><div style="margin-top:6px">' + (r.token ? '✅ Active · ends in <b>…' + esc(r.token.last4) + '</b> · made ' + esc(when(r.token.createdAt)) + ' · last used ' + esc(when(r.token.lastUsed)) : '⛔ No token — Muse can’t connect.') + '</div>' +
        '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn small ' + (r.token ? 'ghost' : 'primary') + '" id="mNew">' + (r.token ? '🔁 Make a new token (the old one stops working)' : '🔑 Make a token') + '</button>' + (r.token ? '<button class="btn small ghost danger" id="mOff">⛔ Switch Muse off</button>' : '') + '</div></div>' +
        '<div class="pubsec"><b>Connector details for Muse</b><div style="font-size:13px;margin-top:6px;line-height:1.7">MCP server URL: <code>' + esc(base) + '/api/muse/mcp</code><br>Auth: header <code>Authorization: Bearer &lt;token&gt;</code><br>Or plain web links: <code>GET /api/muse/queue</code> · <code>POST /api/muse/claim</code> · <code>POST /api/muse/status</code> (every POST with an <code>Idempotency-Key</code>)</div></div>' +
        '<div class="pubsec"><b>What Muse has done</b>' + (r.log && r.log.length ? r.log.map(function (l) { return '<div class="pubst">' + (l.ok ? '' : '⚠️ ') + esc(when(l.at)) + ' · ' + esc(ACT[l.act] || l.act) + (l.note ? ' — ' + esc(l.note) : '') + '</div>'; }).join('') : '<p class="muted" style="margin:6px 0 0">Nothing yet.</p>') + '</div>';
      s.querySelector('#mX').onclick = function () { scrim.remove(); };
      var cp = s.querySelector('#mCp'); if (cp) cp.onclick = function () { var t = s.querySelector('#mTok'); t.select(); try { navigator.clipboard.writeText(t.value); X.toast('📋 Token copied'); } catch (e) { document.execCommand('copy'); } };
      s.querySelector('#mNew').onclick = function () { if (r.token && !confirm('Make a new token? Muse will stop working until you paste the new one into it.')) return; X.api('muse-token-new', {}).then(function (n) { n.base = base; paint(n, n.newToken); }).catch(function (e) { X.toast(e.message); }); };
      var off = s.querySelector('#mOff'); if (off) off.onclick = function () { if (!confirm('Switch Muse off? It won’t be able to read the schedule until you make a new token.')) return; X.api('muse-token-revoke', {}).then(function (n) { paint(n); X.toast('⛔ Muse switched off'); }).catch(function (e) { X.toast(e.message); }); };
    };
    X.api('muse-info', {}).then(function (r) { paint(r); }).catch(function (e) { s.querySelector('p').textContent = e.message; });
  }
  // 📅 an existing Board card (✨ Weekly ideas) → 📅 Scheduled; then the 📤 panel opens to add the pictures/video and tick ✅
  function scheduleCard(id, defDate, onDone) {
    var scrim = X.sheet('<h2 style="margin:0">📅 Send to Schedule</h2><p class="muted" style="margin:6px 0 12px">This card moves to <b>📅 Scheduled</b> on the Board. Next you add the final pictures or video and tick ✅ <i>Publish exactly like this</i> — Muse won’t touch it before that.</p>' +
      '<div class="f2"><div><label for="scD">Day</label><input type="date" id="scD" value="' + esc(defDate && defDate >= new Date().toISOString().slice(0, 10) ? defDate : tomorrow()) + '"></div><div><label for="scT">Time (UK)</label><input type="time" id="scT" value="19:00"></div></div>' +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn primary" id="scGo">📅 Send to Schedule</button><button class="btn ghost" id="scX">Cancel</button></div>');
    var s = scrim.querySelector('.sheet') || scrim;
    s.querySelector('#scX').onclick = function () { scrim.remove(); };
    s.querySelector('#scGo').onclick = async function () {
      var b = this, d = s.querySelector('#scD').value, t = s.querySelector('#scT').value || '19:00';
      if (!d) return X.toast('Pick the day'); if (new Date(d + 'T' + t) < new Date()) return X.toast('Pick a time in the future');
      b.disabled = true; b.textContent = 'Scheduling…';
      try { var r = await X.api('pub-sched', { id: id, date: d, time: t }); scrim.remove(); X.toast('📅 In Scheduled — now add the pictures or video and tick ✅'); refresh(); if (onDone) onDone(r); open(id, onDone); }
      catch (x) { b.disabled = false; b.textContent = '📅 Send to Schedule'; X.toast(x.message); }
    };
  }
  window.HQPub = { scheduleCard: scheduleCard, init: function (x) { X = x; }, open: open, badge: badge, refresh: refresh, sendToSchedule: sendToSchedule, keepPicture: keepPicture, museSheet: museSheet };
})();
