/*
 * Auntie Tobi HQ — free paste splitter (no AI).
 * Turns a ChatGPT reply into separate content cards by spotting where each idea starts.
 * Works in the browser (window.HQSplit) and in Node (module.exports) so it can be tested.
 *
 * split(text, { mode: 'auto' | 'one' }) → [ { title, type, topic, caption, hashtags: [], keywords } ]
 */
(function (root) {
  'use strict';
  var TYPES = ['post', 'reel', 'carousel', 'story', 'blog'];
  var TOPICS = ['discovery', 'uk-info', 'community', 'promo', 'event', 'motivation'];

  function clean(line) { return String(line || '').replace(/\*\*|__/g, '').replace(/^\s*#{1,6}\s+/, '').trim(); }
  var LABEL = /^(?:idea|post|reel|carousel|story|stories|blog(?:\s*post)?|caption|option|day|content|video|tiktok|instagram\s*post)\s*#?\s*\d{0,2}\s*(?:[:\-–—.)]|$)/i;
  var LABEL_NUM = /^(?:idea|post|reel|carousel|story|stories|blog(?:\s*post)?|caption|option|day|content|video)\s*#?\s*\d{1,2}\b/i;
  var NUM = /^(\d{1,2})[.)]\s+\S/;
  var HEAD = /^\s*#{1,4}\s+\S/;
  var BOLD = /^\s*\*\*[^*]{2,120}\*\*\s*:?\s*$/;
  var SEP = /^\s*(?:-{3,}|\*{3,}|_{3,}|—{2,}|═{3,})\s*$/;
  var OUTRO = /^(?:would you like|want me to|do you want|let me know|if you(?:'|’)d like|i can also|shall i|need (?:me|more)|happy to)/i;
  var INTRO = /^(?:here (?:are|is)|sure[!,.]|absolutely|great|of course|below (?:are|is)|okay|ok[,!])/i;

  function detectType(s) {
    s = String(s || '').toLowerCase();
    if (/\b(reel|reels|tiktok|video|voiceover|b-roll|scene\s*\d|hook\s*\(0)/.test(s)) return 'reel';
    if (/\b(carousel|slide\s*\d|slides)\b/.test(s)) return 'carousel';
    if (/\b(story|stories|story frame|poll sticker|frame\s*\d)\b/.test(s)) return 'story';
    if (/\b(blog|article|meta description|meta title|seo)\b/.test(s)) return 'blog';
    return 'post';
  }
  function detectTopic(s) {
    s = String(s || '').toLowerCase();
    if (/\b(business discovery|discover|spotlight|featured business|support (?:nigerian|black)[- ]owned|nigerian[- ]owned|small business)\b/.test(s)) return 'discovery';
    if (/\b(event|party|festival|meetup|meet-up|concert|tickets?|webinar|workshop)\b/.test(s)) return 'event';
    if (/\b(promo|promotion|discount|offer|sale|sponsor|advert|% off|giveaway)\b/.test(s)) return 'promo';
    if (/\b(visa|immigration|home office|nhs|hmrc|tax|council|universal credit|gov\.uk|jobs?|sponsorship|rent|tenancy|cost of living|ilr|brp|evisa|school|university)\b/.test(s)) return 'uk-info';
    if (/\b(motivation|monday|quote|inspiration|mindset|you(?:'|’)ve got this|keep going)\b/.test(s)) return 'motivation';
    return 'community';
  }

  // Which kind of line starts a new idea in this paste?
  function pickBoundary(lines) {
    var counts = { label: 0, head: 0, bold: 0, sep: 0, num: 0 };
    lines.forEach(function (l) {
      var c = clean(l);
      if (LABEL_NUM.test(c) && !/^\s+/.test(l)) counts.label++;
      if (HEAD.test(l)) counts.head++;
      if (BOLD.test(l)) counts.bold++;
      if (SEP.test(l)) counts.sep++;
      if (NUM.test(l) && !/^\s/.test(l)) counts.num++;
    });
    if (counts.label >= 2) return 'label';
    if (counts.head >= 2) return 'head';
    if (counts.sep >= 1) return 'sep';
    if (counts.bold >= 2) return 'bold';
    if (counts.num >= 2) return 'num';
    return 'none';
  }
  function isStart(kind, l) {
    var c = clean(l);
    if (kind === 'label') return LABEL_NUM.test(c) && !/^\s+/.test(l);
    if (kind === 'head') return HEAD.test(l);
    if (kind === 'bold') return BOLD.test(l);
    if (kind === 'num') return NUM.test(l) && !/^\s/.test(l);
    return false;
  }

  function titleFrom(line) {
    var t = clean(line).replace(/^\d{1,2}[.)]\s*/, '');
    t = t.replace(LABEL, '').replace(/^[:\-–—.\s]+/, '').replace(/[:\s]+$/, '').trim();
    return t;
  }

  function card(chunkLines, titleLine) {
    var hashtags = [], keywords = '', body = [];
    chunkLines.forEach(function (l) {
      var c = clean(l);
      var kw = /^(?:seo\s+)?(?:keyword\s*line|keywords?)\s*[:\-–—]\s*(.*)$/i.exec(c);
      if (kw) { keywords = kw[1].trim(); return; }
      var tags = c.match(/#[0-9A-Za-z_À-ɏ]+/g) || [];
      var onlyTags = tags.length && c.replace(/#[0-9A-Za-z_À-ɏ]+/g, '').replace(/^(?:hashtags?\s*[:\-–—]?)/i, '').replace(/[\s,·•|]+/g, '') === '';
      tags.forEach(function (t) { if (hashtags.indexOf(t) < 0) hashtags.push(t); });
      if (onlyTags) return;
      body.push(l.replace(/\s+$/, ''));
    });
    // Tidy the caption: drop a leading "Caption:" label and surrounding blank lines.
    while (body.length && !body[0].trim()) body.shift();
    while (body.length && (!body[body.length - 1].trim() || OUTRO.test(clean(body[body.length - 1])))) body.pop();
    if (body.length) body[0] = body[0].replace(/^\s*\**\s*caption\s*\**\s*[:\-–—]\s*\**\s*/i, '');
    var caption = body.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    var title = titleLine ? titleFrom(titleLine) : '';
    if (!title) {
      var first = (caption.split('\n').filter(function (x) { return x.trim(); })[0] || '').replace(/[*_#>]/g, '').trim();
      title = first.length > 70 ? first.slice(0, 68).replace(/\s+\S*$/, '') + '…' : first;
    }
    var hay = (titleLine || '') + '\n' + caption.slice(0, 400);
    return { title: title.slice(0, 120) || 'Untitled idea', type: detectType(hay), topic: detectTopic(hay + ' ' + hashtags.join(' ')), caption: caption.slice(0, 8000), hashtags: hashtags.slice(0, 40), keywords: keywords.slice(0, 300) };
  }

  // ───────────── Script vs Caption ─────────────
  // Script = what to film / say (hook, scenes, voiceover, on-screen text). Caption = what goes under the post.
  var SCRIPT_LBL = /^(?:hook|scene\s*\d*|script|voice\s*-?over|vo|on[\s-]*screen(?:\s*text)?|text\s*on\s*screen|b[\s-]?roll|shot\s*\d*|clip\s*\d*|visuals?|audio|music|sound|transition|frame\s*\d*|slide\s*\d+|filming|what\s+to\s+film|talking\s*points?|intro|outro)\b/i;
  var CAPTION_LBL = /^(?:(?:post|instagram|ig|suggested|full)\s+)?caption\b/i;
  var TIME_LBL = /^\(?\d{1,2}\s*[-–—]\s*\d{1,2}\s*s(?:ec(?:onds?)?)?\)?\s*[:\-–—]/i;
  function lineLabel(l) {
    var t = String(l || '').replace(/^[\s>*_\-•·–—\d.)]*/, '').replace(/^[^\w(]+/u, '').replace(/\*\*|__/g, '');
    var m = /^([^:]{1,40}?)(\s*\([^)]{0,20}\))?\s*[:\-–—]\s*(.*)$/.exec(t);
    if (TIME_LBL.test(t)) return { kind: 'script', rest: t };
    if (!m) return null;
    var head = m[1].trim();
    if (CAPTION_LBL.test(head)) return { kind: 'caption', rest: m[3].trim(), label: head };
    if (SCRIPT_LBL.test(head)) return { kind: 'script', rest: m[3].trim(), label: head };
    return null;
  }
  function separate(text, type) {
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    var labels = lines.map(lineLabel);
    var hasScript = labels.some(function (x) { return x && x.kind === 'script' && !/^hook$/i.test(x.label || ''); });
    var hookIsScript = hasScript || /^(reel|story)$/.test(type || '');
    if (!labels.some(function (x) { return x && x.kind === 'script' && (hookIsScript || !/^hook$/i.test(x.label || '')); })) return { script: '', caption: String(text || '').trim() };
    var sc = [], cp = [], mode = 'caption', sticky = false;
    lines.forEach(function (l, i) {
      var lb = labels[i];
      if (lb && lb.kind === 'script' && !hookIsScript && /^hook$/i.test(lb.label || '')) lb = null;
      if (lb && lb.kind === 'caption') { mode = 'caption'; sticky = true; if (lb.rest) cp.push(lb.rest); return; }
      if (lb && lb.kind === 'script') { mode = 'script'; sticky = !lb.rest; if (!(sticky && /^(?:script|video\s*script|reel\s*script)$/i.test(lb.label || ''))) sc.push(l.replace(/\*\*|__/g, '').trim()); return; }
      if (!l.trim()) { if (mode === 'script' && !sticky) { sc.push(''); mode = 'caption'; } else (mode === 'script' ? sc : cp).push(''); return; }
      (mode === 'script' ? sc : cp).push(l);
    });
    var tidy = function (a) { return a.join('\n').replace(/\n{3,}/g, '\n\n').trim(); };
    return { script: tidy(sc), caption: tidy(cp) };
  }
  function withScript(c) {
    if (!c || c.script) return c;
    var r = separate(c.caption, c.type);
    c.script = r.script; c.caption = r.caption;
    return c;
  }

  function split(text, opts) { return splitRaw(text, opts).map(withScript); }

  function splitRaw(text, opts) {
    opts = opts || {};
    var lines = String(text || '').replace(/\r/g, '').split('\n');
    // Drop a chatty intro line and outro questions.
    while (lines.length && !lines[0].trim()) lines.shift();
    if (lines.length > 2 && INTRO.test(clean(lines[0])) && clean(lines[0]).length < 160) lines.shift();
    while (lines.length && (!lines[lines.length - 1].trim() || OUTRO.test(clean(lines[lines.length - 1])))) lines.pop();
    if (!lines.join('').trim()) return [];
    if (opts.mode !== 'one') lines = promoteH3(lines);
    if (opts.mode !== 'one' && isDaily(lines)) { var dy = splitDaily(lines); if (dy.length >= 5) return dy; }
    if (opts.mode !== 'one' && isPack(lines)) { var pk = splitPack(lines); if (pk.length >= 5) return pk; }
    if (opts.mode !== 'one' && isBrief(lines)) { var bc = splitBrief(lines); if (bc.length >= 2) return bc; }
    var kind = opts.mode === 'one' ? 'none' : pickBoundary(lines);
    if (kind === 'num') {
      // A numbered list is only separate ideas if the items have their own text under them
      // (otherwise it's steps inside one idea, e.g. a Reel script).
      var starts = [], body = 0, preLines = 0, seen = false;
      lines.forEach(function (l, i) { if (isStart('num', l)) { starts.push(i); seen = true; } else if (!seen && l.trim()) preLines++; });
      starts.forEach(function (st, k) { var end = k + 1 < starts.length ? starts[k + 1] : lines.length; for (var j = st + 1; j < end; j++) if (lines[j].trim() && !/^#/.test(lines[j].trim())) { body++; break; } });
      if (body < Math.ceil(starts.length / 2) || preLines >= 2) kind = 'none';
    }
    if (kind === 'none') return [card(lines, '')];
    var chunks = [], cur = null, pre = [];
    lines.forEach(function (l) {
      if (kind === 'sep' && SEP.test(l)) { if (cur) chunks.push(cur); cur = { title: '', lines: [] }; return; }
      if (kind !== 'sep' && isStart(kind, l)) { if (cur) chunks.push(cur); var tl = titleFrom(l); cur = { title: l, lines: [] };
        // "Idea 1: Jollof wars poll" → keep text after the label as the title; nothing else on the line goes in the caption.
        if (!tl) cur.title = ''; return; }
      if (cur) cur.lines.push(l); else pre.push(l);
    });
    if (cur) chunks.push(cur);
    if (kind === 'sep') {
      // With separators, the text before the first one is an idea too (unless it's just an intro line).
      var preText = pre.join('\n').trim();
      if (preText && !(INTRO.test(clean(pre[0] || '')) && pre.filter(function (x) { return x.trim(); }).length < 2)) chunks.unshift({ title: '', lines: pre });
    }
    var out = chunks.map(function (c) { return card(c.lines, c.title); }).filter(function (c) { return c.caption || (c.title && c.title !== 'Untitled idea'); });
    return out.length ? out : [card(lines, '')];
  }

  // ───────────── content briefs (sections, numbered ideas, tables) ─────────────
  var KEEP_UP = ['UK', 'NHS', 'BST', 'GMT', 'CMA', 'HMRC', 'DFE', 'CTA', 'ILR', 'BRP', 'EU', 'DBS', 'GP', 'AI', 'FAQ', 'TV', 'DIY', 'ID', 'CV', 'PDF', 'SEO', 'Q&A', 'IG', 'NYSC', 'JAMB', 'WAEC', 'MP', 'MPS'];
  var SMALL = ['a', 'an', 'and', 'as', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or', 'the', 'to', 'with', 'vs'];
  function niceCase(s) {
    s = String(s || '').trim();
    var letters = s.replace(/[^A-Za-z]/g, ''), upper = letters.replace(/[^A-Z]/g, '').length;
    if (letters.length < 4 || upper / letters.length < 0.7) return s;
    var first = true;
    return s.toLowerCase().replace(/[a-z][a-z'’&]*/g, function (w) {
      var up = w.toUpperCase(), out;
      if (KEEP_UP.indexOf(up) >= 0) out = up;
      else if (!first && SMALL.indexOf(w) >= 0) out = w;
      else out = w.charAt(0).toUpperCase() + w.slice(1);
      first = false; return out;
    }).replace(/([—–:-]\s+)([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }
  var stripMd = function (t) { return String(t || '').replace(/\*\*|__/g, '').replace(/(^|\s)\*(?=\S)|(\S)\*(?=\s|$)/g, '$1$2').trim(); };
  var noUtm = function (u) { return u.replace(/[?&]utm_[a-z]+=[^&\s)#]*/gi, '').replace(/\?(?=#|$)/, ''); };
  var dropLead = function (t) { return String(t || '').replace(/^[\s\d.)]*/, '').replace(/^[^\w“"'‘£#@]+/u, '').trim(); };
  var isTable = function (l) { return /^\s*\|.*\|\s*$/.test(l); };
  var isTableSep = function (l) { return /^\s*\|[\s:|-]+\|\s*$/.test(l); };
  var cells = function (l) { return l.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); }); };
  var headLevel = function (l) { var m = /^(#{1,6})\s+\S/.exec(l); return m ? m[1].length : 0; };
  var boldOnly = function (l) { return /^\s*\*\*[^*]+\*\*\s*$/.test(l); };
  var quoteish = function (t) { return /^["“‘']/.test(t.trim()); };

  // A paste that uses only ### headings (ChatGPT's "Daily Brief" style): numbered ### = ideas, other ### = sections.
  // "### 10" / "### 7.7/10" (just a number or score) is plain text. Markdown escapes ("1\.") are removed everywhere.
  var NUMHEAD = /^\s*#{3,6}\s+\d{1,2}[.)]\s+\S/;
  function promoteH3(lines) {
    lines = lines.map(function (l) { return l.replace(/\\([\\`*_{}\[\]()#+\-.!|>~])/g, '$1'); });
    if (lines.some(function (l) { var h = headLevel(l); return h === 1 || h === 2; })) return lines;
    var h3 = lines.filter(function (l) { return headLevel(l) >= 3; });
    var items = h3.filter(function (l) { return NUMHEAD.test(l); }).length;
    var secs = h3.filter(function (l) { return !NUMHEAD.test(l) && !/^\s*#+\s*[\d.\/\s]+$/.test(l); }).length;
    if (items < 2 || secs < 1) return lines;
    // …and only when the numbered items read like content ideas (Hook / CTA / Angle / Format / Message lines under them)
    var idea = 0, inItem = false, hit = false;
    lines.forEach(function (l) {
      if (headLevel(l) >= 3) { if (inItem && hit) idea++; inItem = NUMHEAD.test(l); hit = false; return; }
      if (inItem && /^\s*[*_]*(hook|cta|call to action|angle|format|message|caption|voiceover)[*_]*\s*:/i.test(l)) hit = true;
    });
    if (inItem && hit) idea++;
    if (idea < 2 || idea < items / 2) return lines;
    return lines.map(function (l) {
      if (headLevel(l) < 3 || NUMHEAD.test(l)) return l;
      if (/^\s*#+\s*[\d.\/\s]+$/.test(l)) return l.replace(/^\s*#+\s*/, '');
      return l.replace(/^\s*#+\s*/, '## ');
    });
  }

  function isBrief(lines) {
    var big = lines.filter(function (l) { var h = headLevel(l); return h >= 1 && h <= 2; }).length;
    var tables = lines.filter(isTable).length;
    return big >= 2 || (big >= 1 && tables >= 3);
  }

  // Pull links out: inline [text](url) citations are removed from the text and kept as sources.
  function takeLinks(text, sources) {
    return text.replace(/\[([^\]]{1,120})\]\((https?:\/\/[^\s)]+)\)/g, function (m, t, u) { u = noUtm(u); if (sources.indexOf(u) < 0) sources.push(u); return ''; }).replace(/\s+([.,;:!?])/g, '$1').replace(/[ \t]{2,}/g, ' ').trimEnd();
  }

  // One idea written as a block of lines (HOOK / Format / CTA / body…).
  function ideaCard(heading, lines, ctx) {
    var hook = '', cta = '', type = '', notes = [], sources = [], body = [], hashtags = [], keywords = '';
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i], t = stripMd(raw);
      if (!t || SEP.test(t)) { if (body.length && body[body.length - 1] !== '') body.push(''); continue; }
      if (/^#[\wÀ-ɏ]+(\s+#[\wÀ-ɏ]+)*$/.test(t)) { (t.match(/#[\wÀ-ɏ]+/g) || []).forEach(function (h) { if (hashtags.indexOf(h) < 0) hashtags.push(h); }); continue; }
      var lab = /^([A-Za-z][A-Za-z ]{1,30}?)\s*:\s*(.*)$/.exec(t), key = lab ? lab[1].toLowerCase().trim() : '', val = lab ? lab[2].trim() : '';
      if (key === 'hook') { if (!val) { while (i + 1 < lines.length && !stripMd(lines[i + 1])) i++; val = stripMd(lines[++i] || ''); } hook = val; continue; }
      if (key === 'format' || key === 'post type') { type = mapType(val); continue; }
      if (key === 'cta' || key === 'call to action') { cta = val; continue; }
      if (/sponsor|tag|credit/.test(key) && val) { notes.push(lab[1].trim() + ': ' + val); continue; }
      if (/^(why it matters|sources?|status|research status|verify|note)$/.test(key) && val) { notes.push(lab[1].trim() + ': ' + linkText(val).replace(/[.\s]+$/, '')); continue; }
      if (/^\d{1,2}(\.\d)?\/10\b/.test(t)) { notes.push('Score: ' + t); if (!type) type = mapType(t.split('·').slice(1).join(' ')); continue; }
      if (key === 'keywords' || key === 'keyword line') { keywords = val; continue; }
      if (/^\[[^\]]+\]\(https?:\/\/[^)]+\)$/.test(t)) { takeLinks(t, sources); continue; }
      body.push(takeLinks(t, sources));
    }
    while (body.length && body[body.length - 1] === '') body.pop();
    while (body.length && body[0] === '') body.shift();
    var caption = [hook ? 'HOOK: ' + hook : '', body.join('\n'), cta ? 'CTA: ' + cta : ''].filter(Boolean).join('\n\n');
    var title = niceCase(dropLead(stripMd(heading)));
    var hay = heading + ' ' + caption.slice(0, 500);
    return { title: title.slice(0, 120) || 'Untitled idea', type: type || ctx.type || detectType(hay), topic: ctx.topic || topicFromLabel(heading) || detectTopic(hay), caption: caption.slice(0, 8000), hashtags: hashtags, keywords: keywords, notes: notesText(notes, sources), section: ctx.section, selected: ctx.selected !== false };
  }
  // "[GOV.UK — Pensions](https://…)" → "GOV.UK — Pensions https://…" (tracking bits removed)
  function linkText(v) { return String(v || '').replace(/\[([^\]]{1,200})\]\((https?:\/\/[^\s)]+)\)/g, function (m, a, u) { u = noUtm(u); return /^https?:/.test(a) ? noUtm(a) : a + ' ' + u; }); }
  function notesText(notes, sources) { return notes.concat(sources.length ? ['Sources:\n' + sources.join('\n')] : []).join('\n\n'); }
  function mapType(v) {
    v = String(v || '').toLowerCase();
    if (/reel|video|tiktok/.test(v)) return 'reel';
    if (/carousel|slides/.test(v)) return 'carousel';
    if (/story|stories|poll|quiz|slider|question/.test(v)) return 'story';
    if (/blog|article/.test(v)) return 'blog';
    if (/static|post|image|graphic|photo/.test(v)) return 'post';
    return '';
  }
  function topicFromLabel(h) {
    var t = stripMd(h).toUpperCase();
    if (/BUSINESS DISCOVERY|DISCOVERY SERIES|SPOTLIGHT/.test(t)) return 'discovery';
    if (/\bEVENT|BLACK HISTORY|FESTIVAL\b/.test(t)) return 'event';
    if (/MOTIVATION|FAITH|MORNING|AFTERNOON|EVENING/.test(t)) return 'motivation';
    if (/FAMILY|IMMIGRATION|SCHOLARSHIP|JOBS?|SCHOOL|HOUSING|HEALTH|NHS|GOVERNMENT|DEADLINE|UK INFO|OPPORTUNIT/.test(t)) return 'uk-info';
    if (/PROMO|SPONSOR|OFFER/.test(t)) return 'promo';
    if (/COMMUNITY|ENGAGEMENT|CONNECTION/.test(t)) return 'community';
    if (/\bVALUE\b/.test(t)) return 'uk-info';
    if (/DISCOVERY/.test(t)) return 'discovery';
    return '';
  }

  function tableCards(rows, header, ctx) {
    var h = header.map(function (x) { return stripMd(x).toLowerCase(); });
    var col = function (re) { for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; };
    var cTitle = col(/^(idea|title|post|topic|content idea)$/), cHook = col(/hook|ready-to-post|content|caption|text/), cFmt = col(/format|^type$|story type/), cCta = col(/cta|call to action/), cTime = col(/^time$/), cNum = col(/^(story|#|no\.?)$/);
    var out = [];
    if (ctx.combine) {
      // A Story plan: one card listing every frame.
      var linesOut = rows.map(function (r, i) {
        var bits = [];
        bits.push(cTime >= 0 ? stripMd(r[cTime]) : (cNum >= 0 ? stripMd(r[cNum]) + '.' : (i + 1) + '.'));
        var ty = cFmt >= 0 ? stripMd(r[cFmt]) : ''; if (ty) bits.push(ty + ' —');
        bits.push(takeLinks(stripMd(cHook >= 0 ? r[cHook] : r[r.length - 1]), []));
        return bits.join(' ');
      });
      return [{ title: ctx.title, type: 'story', topic: 'community', caption: linesOut.join('\n'), hashtags: [], keywords: '', notes: '', section: ctx.section, selected: true, combined: true }];
    }
    rows.forEach(function (r) {
      var title = cTitle >= 0 ? r[cTitle] : (cHook >= 0 ? r[cHook] : r[0]);
      var hook = cHook >= 0 && cHook !== cTitle ? stripMd(r[cHook]) : '';
      var cta = cCta >= 0 ? stripMd(r[cCta]) : '';
      var t = niceCase(dropLead(stripMd(title)));
      var caption = [hook ? 'HOOK: ' + hook : '', cta ? 'CTA: ' + cta : ''].filter(Boolean).join('\n\n');
      out.push({ title: t.slice(0, 120) || 'Untitled idea', type: (cFmt >= 0 && mapType(r[cFmt])) || ctx.type || detectType(t + ' ' + hook), topic: topicFromLabel(title) || detectTopic(t + ' ' + hook), caption: caption, hashtags: [], keywords: '', notes: '', section: ctx.section, selected: true });
    });
    return out;
  }

  // Loose text inside a section: "1. Black Friday reminder … 2. …" (ready-to-post texts) or "Story 1 — …" frames.
  var NUMLINE = /^\s*(\d{1,2})[.)]\s+(\S.*)$/, STORYLINE = /^\s*(?:story|frame)\s*(\d{1,2})\s*[—–:\-.]\s*(.*)$/i;
  var STICKER = /^(poll|quiz|question box|question|slider|emoji slider|countdown|link sticker|add yours|quick reactions?)\s*:/i, TIMELINE = /^\d{1,2}(?::\d{2})?\s*(?:am|pm)$/i;
  function looseSplit(lines, ctx, isStory, name) {
    var t = lines.map(stripMd);
    var storyIdx = [], numIdx = [];
    t.forEach(function (x, i) { if (STORYLINE.test(x)) storyIdx.push(i); else if (NUMLINE.test(x) && x.length < 90) numIdx.push(i); });
    var out = [], pre = [];
    if (isStory && storyIdx.length >= 2) {
      storyIdx.forEach(function (st, k) {
        var end = k + 1 < storyIdx.length ? storyIdx[k + 1] : t.length, m = STORYLINE.exec(t[st]), time = '', say = [], stick = [], notes = [], src = [], after = false;
        for (var j = st + 1; j < end; j++) {
          var x = t[j]; if (!x) continue;
          if (TIMELINE.test(x) && !time && !say.length) { time = x; continue; }
          if (STICKER.test(x)) { stick.push(x); after = true; continue; }
          if (/^source\s*:/i.test(x)) { notes.push('Source: ' + linkText(lines[j].replace(/^[\s*_]*source[\s*_]*:\s*/i, '')).replace(/\*\*/g, '').replace(/[.\s]+$/, '')); continue; }
          if (!after && /^["“‘']/.test(x)) { say.push(x); continue; }
          if (after && /^(use|collect|share|ask|save|repost|follow up|turn)\b/i.test(x)) { notes.push(x); after = false; continue; }
          after = false;   // anything else is the preview of the next Story — skip it
        }
        out.push({ title: niceCase(dropLead(m[2])) || 'Story ' + m[1], type: 'story', topic: detectTopic(say.join(' ') + ' ' + m[2]) , caption: [time ? '⏰ ' + time : '', say.join('\n'), stick.join('\n')].filter(Boolean).join('\n'), hashtags: [], keywords: '', notes: notesText(notes, src), section: ctx.section, selected: true });
      });
      return out;
    }
    // numbered ready-to-post texts: only in a section about posting/copies, or when ChatGPT shows "Copy" buttons
    if (numIdx.length >= 2 && (/TOP \d|READY|COPY|CAPTION|WHATSAPP|STATUS|TEXT/i.test(name) || t.some(function (x) { return /^copy$/i.test(x); }))) {
      for (var i = 0; i < numIdx[0]; i++) pre.push(t[i]);
      var preText = pre.filter(Boolean).map(function (x) { return takeLinks(x, []); }).join('\n');
      if (preText) out.push({ title: name || 'Notes', type: 'post', topic: 'community', caption: preText, hashtags: [], keywords: '', notes: '', section: ctx.section, selected: false, isNote: true });
      numIdx.forEach(function (st, k) {
        var end = k + 1 < numIdx.length ? numIdx[k + 1] : t.length, body = [], src = [];
        for (var j = st + 1; j < end; j++) { var x = lines[j].replace(/\s+$/, ''); if (/^\s*copy\s*$/i.test(x)) continue; body.push(x.replace(/\[([^\]]{1,200})\]\((https?:\/\/[^\s)]+)\)/g, function (mm, a, u) { u = noUtm(u); if (src.indexOf(u) < 0) src.push(u); return /^https?:/.test(a) ? noUtm(a) : a + ' ' + u; }).trim()); }
        while (body.length && !body[0]) body.shift(); while (body.length && !body[body.length - 1]) body.pop();
        var cap = body.join('\n').replace(/\n{3,}/g, '\n\n'), ti = NUMLINE.exec(t[st])[2];
        out.push({ title: niceCase(dropLead(ti)), type: ctx.type || 'post', topic: detectTopic(ti + ' ' + cap), caption: cap, hashtags: (cap.match(/#[\wÀ-ɏ]+/g) || []), keywords: '', notes: '', section: ctx.section + ' — ready to post', selected: true });
      });
      return out;
    }
    return null;
  }

  function splitBrief(lines) {
    // Global hashtags / keywords (usually at the end) apply to every card without its own.
    var gTags = [], gKw = '';
    lines = lines.map(function (l) {
      var t = stripMd(l);
      var m = /^suggested hashtags?\s*:?\s*(.*)$/i.exec(t); if (m) { gTags = (m[1].match(/#[\wÀ-ɏ]+/g) || []); return ''; }
      var k = /^(?:suggested\s+)?keywords?\s*:\s*(.+)$/i.exec(t); if (k && !/^keyword line/i.test(t)) { gKw = k[1].trim(); return ''; }
      return l;
    });
    // Sections = # / ## headings.
    var sections = [], cur = null;
    lines.forEach(function (l) {
      var lv = headLevel(l);
      if (lv === 1 || lv === 2) { cur = { title: stripMd(l.replace(/^#+\s*/, '')), lines: [] }; sections.push(cur); return; }
      if (!cur) { cur = { title: '', lines: [] }; sections.push(cur); }
      cur.lines.push(l);
    });
    var cards = [], details = [];
    sections.forEach(function (sec, si) {
      var name = niceCase(dropLead(sec.title));
      var T = sec.title.toUpperCase();
      var isIntro = si === 0 && (/BRIEF|EDITION|DIGEST|ROUND-?UP|NEWSLETTER/.test(T) || !sec.title);
      var isPlan = /POSTING PLAN|SCHEDULE|TIMETABLE/.test(T);
      var isStory = /STOR(Y|IES)/.test(T);
      var isNote = /PRIORITY|SUMMARY|TAKEAWAY|RECOMMENDATION|STRATEGY|FOCUS|GROWTH ACTION|TOP \d/.test(T) && !/IDEA/.test(T);
      var ctx = { section: name || 'Ideas', type: isStory ? 'story' : '', topic: /MOTIVATION/.test(T) ? 'motivation' : /\b(VALUE|DISCOVERY|CONNECTION)\b/.test(T) ? topicFromLabel(sec.title) : '' };
      // Split the section into blocks: ### items, tables and loose text.
      var blocks = [], b = { head: '', lines: [], sub: false };
      sec.lines.forEach(function (l) {
        if (headLevel(l) >= 3) { blocks.push(b); b = { head: l.replace(/^#+\s*/, ''), lines: [] }; return; }
        b.lines.push(l);
      });
      blocks.push(b);
      blocks.forEach(function (blk, bi) {
        var hasText = blk.lines.some(function (l) { return l.trim(); });
        var tbl = blk.lines.filter(isTable);
        var bodyLines = blk.lines.filter(function (l) { return !isTable(l); });
        var H = stripMd(blk.head).toUpperCase();
        // "### Verified details…" → facts to attach to the matching ideas.
        if (/VERIFIED|DETAILS|SOURCES|FACT/.test(H) && !/^\d/.test(stripMd(blk.head))) {
          var curD = null;
          blk.lines.forEach(function (l) {
            var t = stripMd(l); if (!t) return;
            var m = /^([A-Z][A-Za-z' ]{1,40}):\s*(.+)$/.exec(t);
            if (m && /^\s*\*\*/.test(l)) { curD = { label: m[1].trim(), text: m[2], sources: [] }; curD.text = takeLinks(curD.text, curD.sources); details.push(curD); return; }
            if (curD) { var x = takeLinks(t, curD.sources); if (x.trim()) curD.text += ' ' + x; }
          });
          return;
        }
        if (isPlan && (tbl.length || !blk.head)) return; // the posting plan table only repeats ideas (dates ignored)
        if (isIntro && !/^\d{1,2}[.)]\s/.test(stripMd(blk.head))) return;
        // A ### that only names the section's day/date (e.g. "### Friday, 16 October") → part of the section name.
        if (blk.head && !hasText && bi === 0) return;
        if (blk.head && tbl.length && !bodyLines.some(function (l) { return stripMd(l) && !/^[*_]/.test(l.trim()) && !boldOnly(l); }) && /^(MON|TUE|WED|THU|FRI|SAT|SUN)/.test(H)) { ctx.sub = stripMd(blk.head); }
        if (tbl.length >= 2) {
          var rows = tbl.filter(function (l) { return !isTableSep(l); }).map(cells);
          var header = rows.shift();
          var combine = isStory;
          var title = name + (blk.head && /^(MON|TUE|WED|THU|FRI|SAT|SUN)/.test(H) ? ' — ' + stripMd(blk.head) : (ctx.sub && bi > 0 ? ' — ' + ctx.sub : ''));
          var tc = tableCards(rows, header, { section: ctx.section, type: ctx.type, combine: combine, title: title });
          // Loose lines after a Story table (e.g. "Quiz answer: …") belong to that card.
          var extra = bodyLines.map(stripMd).filter(Boolean).filter(function (t) { return !/^#/.test(t) && !SEP.test(t); });
          if (combine && extra.length) tc[0].caption += '\n\n' + extra.map(function (t) { return takeLinks(t, []); }).join('\n');
          cards = cards.concat(tc);
          return;
        }
        if (!blk.head) {
          var looseCards = looseSplit(bodyLines, ctx, isStory, name);
          if (looseCards) { cards = cards.concat(looseCards); return; }
          if ((isNote || /TOP \d|GROWTH|ACTION/.test(T)) && hasText) {
            var nt = bodyLines.map(stripMd).filter(Boolean).join('\n');
            cards.push({ title: name || 'Notes', type: 'post', topic: 'community', caption: nt, hashtags: [], keywords: '', notes: '', section: ctx.section, selected: false, isNote: true });
          }
          return;
        }
        // A ### heading whose text is several bold titles = a container of ideas ("### Three posts to prepare next").
        var titlesInside = blk.lines.filter(function (l) { var t = stripMd(l); return boldOnly(l) && !/:$/.test(t) && !quoteish(t) && t.length < 80; });
        if (titlesInside.length >= 2) {
          var curI = null;
          blk.lines.forEach(function (l) {
            var t = stripMd(l);
            if (boldOnly(l) && !/:$/.test(t) && !quoteish(t) && t.length < 80) { curI = { head: t, lines: [] }; cards.push(curI); return; }
            if (curI) curI.lines.push(l);
          });
          var subCtx = { section: niceCase(dropLead(stripMd(blk.head))) || ctx.section, type: ctx.type, topic: ctx.topic };
          cards = cards.map(function (c) { return c.head !== undefined && c.lines ? ideaCard(c.head, c.lines, subCtx) : c; });
          return;
        }
        if (!hasText) return;
        var card = ideaCard(blk.head, blk.lines, ctx);
        if (isNote) { card.selected = false; card.isNote = true; }
        cards.push(card);
      });
    });
    // Attach verified details to the idea they're about.
    details.forEach(function (d) {
      var words = d.label.toLowerCase().split(/\s+/).filter(function (w) { return w.length > 3; });
      var best = null, score = 0;
      cards.forEach(function (c) { var t = (c.title + ' ' + c.caption).toLowerCase(); var s = words.filter(function (w) { return t.indexOf(w.replace(/s$/, '')) >= 0; }).length; if (s > score) { score = s; best = c; } });
      var txt = d.label + ': ' + d.text.trim() + (d.sources.length ? '\nSources:\n' + d.sources.join('\n') : '');
      if (best) best.notes = (best.notes ? best.notes + '\n\n' : '') + 'Verified details — ' + txt;
    });
    cards.forEach(function (c) {
      if (!c.hashtags.length && gTags.length && c.type !== 'story') c.hashtags = gTags.slice();
      if (!c.keywords && gKw && c.type !== 'story') c.keywords = gKw;
      if (!c.caption && !c.title) c.selected = false;
    });
    return cards.filter(function (c) { return c.caption || (c.title && c.title !== 'Untitled idea'); });
  }


  // ───────────── 💚 "Daily Content & Growth Pack" (Dec 2026) ─────────────
  // ChatGPT's daily pack: priority posts with times, motivations, UK developments, idea tables, POVs, prayer,
  // WhatsApp Channel posts and promos, 7 days of motivations and a month campaign. Headings may or may not have ###.
  var PACK_SEC = [
    ['priority', /priority posts/], ['week', /(seven|7) days of .*motivation/], ['motiv', /daily motivations?$/], ['stories', /instagram stories/],
    ['news', /fresh uk developments/], ['tuk', /uk value content ideas/], ['tbiz', /business discovery ideas/], ['tcom', /community conversations/],
    ['pov', /pov reel/], ['advise', /^what would you advise/], ['pray', /^pray this/], ['wapromo', /whatsapp channel promotion/], ['wapost', /whatsapp channel posts/],
    ['club', /business club promotion/], ['app', /app promotion/], ['campaign', /growth campaign/], ['check', /growth priorities|action checklist/], ['best', /strongest engagement post/]
  ];
  var SLOT = /^(\d{1,2}(?::\d{2})?)\s*(am|pm)\s*·\s*([^·]+?)\s*·\s*(.+)$/i, SCORE = /^(\d{1,2}(?:\.\d)?)\/10\s*·\s*([^·]+?)\s*·\s*(.+)$/;
  var MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function plain(l) { return stripMd(String(l || '').replace(/^\s*#{1,6}\s+/, '')).trim(); }
  function secKey(l) {
    var t = plain(l); if (!t || t.length > 70 || SLOT.test(t) || SCORE.test(t) || isTable(l)) return '';
    var x = t.replace(/^[^A-Za-z0-9]+/u, '').toLowerCase().replace(/[’']/g, '');
    for (var i = 0; i < PACK_SEC.length; i++) if (PACK_SEC[i][1].test(x)) return PACK_SEC[i][0];
    return '';
  }
  function isPack(lines) {
    var keys = {}, slots = 0;
    lines.forEach(function (l) { var k = secKey(l); if (k) keys[k] = 1; if (SLOT.test(plain(l))) slots++; });
    return Object.keys(keys).length >= 4 && (slots >= 2 || keys.priority);
  }
  function t24(h, ap) { var p = String(h).split(':'), hh = +p[0] % 12 + (/pm/i.test(ap) ? 12 : 0); return String(hh).padStart(2, '0') + ':' + (p[1] || '00'); }
  function packDay(lines) {
    for (var i = 0; i < Math.min(lines.length, 8); i++) {
      var m = /(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{4})/i.exec(lines[i]);
      if (m) return m[3] + '-' + String(MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
    }
    var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  // "Tue 1 Dec" / "1 Dec" → a date after (or on) the pack day
  function dayFrom(txt, base) {
    var m = /(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.exec(txt); if (!m) return '';
    var y = +base.slice(0, 4), mo = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    var d = y + '-' + String(mo).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
    if (d < base && mo < +base.slice(5, 7)) d = (y + 1) + d.slice(4);
    return d;
  }
  // ChatGPT's trailing citation words ("… GOV.UK", "… assets.publishing.service.gov.uk", "St John Ambulance+2")
  function noCite(t) { return String(t || '').replace(/\s+(GOV\.UK|[a-z0-9-]+(\.[a-z0-9-]+)+)(\+\d+)?\s*$/i, '').trim(); }
  function unq(t) { return String(t || '').replace(/^["“”‘’']+|["“”‘’']+$/g, '').trim(); }
  function pc(title, type, topic, caption, section, extra) {
    var tt = extra && extra.keepLead ? unq(title) : dropLead(unq(title)); if (extra) delete extra.keepLead;
    return Object.assign({ title: niceCase(tt).slice(0, 120) || 'Untitled idea', type: type || 'post', topic: topic || 'community', caption: String(caption || '').replace(/\n{3,}/g, '\n\n').trim(), hashtags: [], keywords: '', notes: '', section: section, selected: true }, extra || {});
  }
  function blocksBy(lines, re) {   // split lines where re matches (on the plain text)
    var out = [], cur = null;
    lines.forEach(function (l) { var t = plain(l); if (re.test(t)) { cur = { head: t, lines: [] }; out.push(cur); } else if (cur) cur.lines.push(l); });
    return out;
  }
  function body(lines, sources) {   // tidy text lines; links become sources; CTA pulled out
    var out = [], cta = '';
    lines.forEach(function (l) {
      var t = plain(l); if (SEP.test(t)) { out.push(''); return; }
      var c = /^cta\s*:\s*(.*)$/i.exec(t); if (c) { cta = c[1]; return; }
      if (/^\[[^\]]+\]\(https?:\/\/[^)]+\)$/.test(t)) { takeLinks(t, sources); return; }
      out.push(noCite(takeLinks(t, sources)));
    });
    return { text: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), cta: cta };
  }
  function tableRows(lines) { var r = lines.filter(isTable).filter(function (l) { return !isTableSep(l); }).map(cells); var h = (r.shift() || []).map(function (x) { return stripMd(x).toLowerCase(); }); return { h: h, rows: r }; }
  // ── 🇳🇬🇬🇧 "AUNTIE TOBI DAILY UK CONTENT BRIEF" (Dec 2026): Post 1–3 idea lists, Today's Top 3, WhatsApp Channel posts,
  // Stories, Eventbrite searches, UK News Watch, a weekly series and the standard caption footer ──
  function isDaily(lines) {
    var n = 0, top = false;
    lines.forEach(function (l) { var t = plain(l); if (/^\W*POST\s*[123]\s*[—–-]\s*(VALUE|DISCOVERY|CONNECTION)\b/i.test(t)) n++; if (/TODAY.S TOP 3/i.test(t)) top = true; });
    return n >= 2 || (n >= 1 && top) || lines.slice(0, 6).some(function (l) { return /DAILY UK CONTENT BRIEF/i.test(l); });
  }
  var DAY_TIME = /^(\d{1,2}(?::\d{2})?)\s*(am|pm)\s*[—–-]\s*([A-Za-z ]+?)\s*:\s*(.+)$/i;
  function splitDaily(lines) {
    var day = packDay(lines), secs = [], cur = { name: '', lines: [] };
    lines.forEach(function (l) { if (/^\s*#{1,3}\s+\S/.test(l) && !/^\s*#{1,3}\s+\d/.test(l)) { secs.push(cur); cur = { name: plain(l).replace(/^[^A-Za-z0-9]+/u, '').trim(), lines: [] }; } else cur.lines.push(l); });
    secs.push(cur);
    // the caption footer + hashtags go on every Instagram card
    var foot = '', tags = [];
    secs.forEach(function (sec) {
      if (!/CAPTION FOOTER/i.test(sec.name)) return;
      var fl = [];
      sec.lines.forEach(function (l) { var t = plain(l); if (!t || SEP.test(t) || /^add this/i.test(t)) return; if (/^#\w+(\s+#\w+)*$/.test(t)) { (t.match(/#\w+/g) || []).forEach(function (h) { if (tags.indexOf(h) < 0) tags.push(h); }); return; } fl.push(t); });
      foot = fl.join('\n\n');
    });
    var withFoot = function (c) { if (foot) c.caption = c.caption + '\n\n' + foot; c.hashtags = tags.slice(); return c; };
    var cards = [], ideas = [], tops = [];
    var pillarTopic = function (name) { return /VALUE/i.test(name) ? 'uk-info' : /DISCOVERY/i.test(name) ? 'discovery' : 'community'; };
    var txt = function (L) { return L.map(function (l) { var t = plain(l); return SEP.test(t) ? '' : linkText(t); }).join('\n').replace(/\n{3,}/g, '\n\n').trim(); };
    secs.forEach(function (sec) {
      var N = niceCase(sec.name), L = sec.lines, U = sec.name.toUpperCase();
      if (/^POST\s*[123]\b/.test(U)) {
        var pillar = (/[—–-]\s*([A-Za-z]+)/.exec(N) || [])[1] || '', secName = niceCase(N.replace(/\s*\(\d+ CONTENT IDEAS\)\s*$/i, ''));
        blocksBy(L, /^\d{1,2}\.\s+\S/).forEach(function (b) {
          var bl = b.lines.slice(), script = '', vi = -1;
          bl.forEach(function (l, i) { if (vi < 0 && /^voice\s*-?over\s*:?\s*$/i.test(plain(l))) vi = i; });
          if (vi >= 0) {   // a voiceover script goes in the script box
            var vo = [], j = vi + 1;
            for (; j < bl.length; j++) { var t = plain(bl[j]); if (/^(format|cta)\s*:/i.test(t)) break; vo.push(t); }
            script = 'VOICEOVER:\n' + unq(vo.join('\n').replace(/\n{3,}/g, '\n\n').trim());
            bl.splice(vi, j - vi);
          }
          bl = bl.map(function (l) { return plain(l).replace(/^(content|message)\s*:\s*/i, ''); });
          var c = ideaCard(b.head, bl, { section: secName, topic: pillarTopic(pillar), selected: false });
          c.title = niceCase(stripMd(b.head.replace(/^\d{1,2}\.\s+/, ''))).slice(0, 120);
          if (script) c.script = script;
          c.pillar = pillar.toLowerCase();
          ideas.push(withFoot(c));
        });
      }
      else if (/TOP 3/.test(U)) blocksBy(L, DAY_TIME).forEach(function (b) { var m = DAY_TIME.exec(b.head); tops.push({ time: t24(m[1], m[2]), label: m[1] + ' ' + m[2].toUpperCase(), pillar: m[3].trim().toLowerCase(), title: m[4].trim(), lines: b.lines }); });
      else if (/WHATSAPP/.test(U)) blocksBy(L, /^WHATSAPP POST\s*\d+/i).forEach(function (b) {
        var name = b.head.replace(/^WHATSAPP POST\s*\d+\s*[—–-]?\s*/i, '');
        cards.push(pc('WhatsApp Channel · ' + niceCase(name || b.head), 'post', detectTopic(name + ' ' + txt(b.lines)), txt(b.lines), 'WhatsApp Channel', { keepLead: true, notes: '📲 WhatsApp Channel post (not Instagram)' }));
      });
      else if (/STORIES/.test(U)) blocksBy(L, /^STORY\s*\d+/i).forEach(function (b) {
        var tm = /(\d{1,2}(?::\d{2})?)\s*(am|pm)/i.exec(b.head), body = txt(b.lines), first = (/^TEXT:\s*(.+)$/im.exec(body) || [])[1] || b.head;
        cards.push(pc(first, 'story', detectTopic(body), body, 'Instagram Stories', tm ? { planDate: day, planTime: t24(tm[1], tm[2]), notes: '⏰ ' + tm[1] + ' ' + tm[2].toUpperCase() + ' Story', keepLead: true } : { keepLead: true }));
      });
      else if (/EVENTBRITE/.test(U)) {   // one card per event search; the suggested hook + CTA go on each
        var evB = blocksBy(L, /^\d{1,2}\.\s+\S/), last = evB.length ? evB[evB.length - 1] : null, shared = '';
        if (last) { var k = last.lines.findIndex(function (l) { return /^suggested hook/i.test(plain(l)); }); if (k >= 0) { shared = txt(last.lines.slice(k)).replace(/^SUGGESTED HOOK:\s*/i, 'HOOK: '); last.lines = last.lines.slice(0, k); } }
        evB.forEach(function (b) {
          var link = txt(b.lines);
          cards.push(pc(b.head.replace(/^\d{1,2}\.\s+/, ''), 'post', 'event', [link, shared].filter(Boolean).join('\n\n'), N, { selected: false, keepLead: true, notes: '🎟️ An Eventbrite search, not a confirmed event — check the dates, venue, organiser and booking details before posting.' }));
        });
      }
      else if (/NEWS WATCH/.test(U)) blocksBy(L, /^\d{1,2}\.\s+\S/).forEach(function (b) {   // one card per news topic
        var src = [], lines2 = b.lines.map(function (l) { return plain(l); }).filter(function (t) { if (/^source\s*:/i.test(t)) { src.push(t.replace(/^source\s*:\s*/i, '')); return false; } return !SEP.test(t); });
        cards.push(pc(b.head.replace(/^\d{1,2}\.\s+/, ''), 'post', 'uk-info', lines2.join('\n').trim(), N, { selected: false, keepLead: true, notes: '🚨 Check the latest official announcement before posting it as news.' + (src.length ? '\n\nSources:\n' + src.join('\n') : '') }));
      });
      else if (/SERIES/.test(U)) { var se = txt(L), sn = (/^SERIES:\s*(.+)$/im.exec(se) || [])[1]; if (se) cards.push(withFoot(pc('Series: ' + (sn || N), mapType((/^FORMAT:\s*(.+)$/im.exec(se) || [])[1]) || 'reel', 'uk-info', se, N, { selected: false, keepLead: true }))); }
    });
    // ⭐ Today's Top 3: tick the matching idea and put it on today's Calendar
    tops.forEach(function (t) {
      var tw = words2(t.title), best = null, bs = 0;
      ideas.forEach(function (c) { if (c.planTime) return; var sc = overlap(words2(c.title + ' ' + c.caption), tw) + (c.pillar === t.pillar ? 0.2 : 0); if (sc > bs) { bs = sc; best = c; } });
      var extra = txt(t.lines);
      if (best && bs >= 0.6) {
        best.selected = true; best.planDate = day; best.planTime = t.time; best.title = '⭐ ' + best.title;
        best.notes = ['⭐ Today’s Top 3 · ' + t.label, extra, best.notes].filter(Boolean).join('\n\n');
      } else ideas.push(withFoot(pc('⭐ ' + t.title, mapType((/FORMAT:\s*(.+)/i.exec(extra) || [])[1]) || 'post', t.pillar === 'value' ? 'uk-info' : t.pillar === 'discovery' ? 'discovery' : 'community', extra, 'Today’s Top 3', { planDate: day, planTime: t.time, notes: '⭐ Today’s Top 3 · ' + t.label, keepLead: true })));
    });
    ideas.forEach(function (c) { delete c.pillar; });
    var top = ideas.filter(function (c) { return c.planTime; }).sort(function (a, b) { return a.planTime < b.planTime ? -1 : 1; });
    return top.concat(cards.filter(function (c) { return c.type === 'story'; }), cards.filter(function (c) { return /^WhatsApp/.test(c.title); }), ideas.filter(function (c) { return !c.planTime; }), cards.filter(function (c) { return c.type !== 'story' && !/^WhatsApp/.test(c.title); }))
      .map(function (c) { if (c.selected === undefined) c.selected = true; return c; });
  }

  function splitPack(lines) {
    var day = packDay(lines), secs = [], cur = { key: '', name: '', lines: [] };
    lines.forEach(function (l) { var k = secKey(l); if (k) { secs.push(cur); cur = { key: k, name: plain(l).replace(/^[^A-Za-z0-9]+/u, '').replace(/[—–-]\s*ready to post$/i, '').trim(), lines: [] }; } else cur.lines.push(l); });
    secs.push(cur);
    var cards = [], best = null;
    secs.forEach(function (sec) {
      var K = sec.key, name = sec.name, L = sec.lines;
      if (K === 'priority') blocksBy(L, SLOT).forEach(function (b) {
        var m = SLOT.exec(b.head), src = [], first = '', rest = [];
        b.lines.forEach(function (l) { var t = plain(l); if (!first && t && !SEP.test(t)) first = t; else rest.push(l); });
        var bd = body(rest, src), type = mapType(m[4]) || 'post';
        cards.push(pc(first, type, topicFromLabel(m[3]) || detectTopic(first), 'HOOK: ' + unq(first) + (bd.text ? '\n\n' + bd.text : '') + (bd.cta ? '\n\nCTA: ' + bd.cta : ''), name, { planDate: day, planTime: t24(m[1], m[2]), notes: notesText(['⏰ ' + m[1] + ' ' + m[2].toUpperCase() + ' · ' + m[3].trim()], src) }));
      });
      else if (K === 'motiv') {
        var grp = [[]]; L.forEach(function (l) { if (SEP.test(plain(l))) grp.push([]); else grp[grp.length - 1].push(plain(l)); });
        grp.forEach(function (g) { g = g.filter(Boolean); if (g.length < 2) return; cards.push(pc(g[0], 'post', 'motivation', g.slice(1).join('\n'), name)); });
      }
      else if (K === 'news') blocksBy(L, SCORE).forEach(function (b) {
        var m = SCORE.exec(b.head), src = [], first = '', rest = [];
        b.lines.forEach(function (l) { var t = plain(l); if (!first && t && !SEP.test(t) && !/^\[/.test(t)) first = t; else rest.push(l); });
        var bd = body(rest, src);
        cards.push(pc(first, mapType(m[3]) || 'post', topicFromLabel(m[2]) || 'uk-info', 'HOOK: ' + unq(first) + (bd.text ? '\n\n' + bd.text : '') + (bd.cta ? '\n\nCTA: ' + bd.cta : ''), name, { notes: notesText(['Score: ' + m[1] + '/10 · ' + m[2].trim()], src) }));
      });
      else if (K === 'tuk' || K === 'tbiz' || K === 'tcom') {
        var tr = tableRows(L), src2 = [], ci = function (re) { for (var i = 0; i < tr.h.length; i++) if (re.test(tr.h[i])) return i; return -1; };
        var cH = ci(/hook|idea|title/), cF = ci(/format|type/), cC = ci(/cta/);
        var after = L.filter(function (l) { return !isTable(l); }).map(plain).filter(Boolean), secCta = '', res = '';
        after.forEach(function (t) { var c = /^cta\s*:\s*(.*)$/i.exec(t); if (c) secCta = c[1]; else if (/^useful resources/i.test(t)) { takeLinks(t, src2); } });
        var topic = K === 'tuk' ? 'uk-info' : K === 'tbiz' ? 'discovery' : 'community';
        tr.rows.forEach(function (r) {
          var hook = stripMd(r[cH >= 0 ? cH : 0] || ''), cta = cC >= 0 ? stripMd(r[cC] || '') : secCta;
          if (!hook) return;
          cards.push(pc(hook, mapType(cF >= 0 ? r[cF] : '') || 'post', topic, 'HOOK: ' + hook + (cta ? '\n\nCTA: ' + cta : ''), name, { selected: false, notes: notesText([], src2) }));
        });
      }
      else if (K === 'pov') {
        var items = blocksBy(L, /^\d{1,2}[.)]\s+\S/);
        items.forEach(function (b, i) {
          var pov = '', cta = '';
          b.lines.forEach(function (l) { var t = plain(l); var c = /^cta\s*:\s*(.*)$/i.exec(t); if (c) cta = c[1]; else if (/^pov\s*:/i.test(t)) pov = t; else if (t && pov) pov += '\n' + t; });
          var label = b.head.replace(/^\d{1,2}[.)]\s+/, '');
          cards.push(pc('POV: ' + label, 'reel', 'community', pov + (cta ? '\n\nCTA: ' + cta : ''), name, { selected: false }));
        });
      }
      else if (K === 'advise' || K === 'club' || K === 'app') {
        var c1 = ideaCard(name, L, { section: name, type: K === 'club' ? 'carousel' : K === 'app' || K === 'advise' ? 'reel' : '', topic: K === 'advise' ? 'community' : 'promo' });
        var hk = /HOOK:\s*([^\n]+)/.exec(c1.caption);
        c1.title = niceCase(K === 'advise' ? 'What would you advise? ' + unq(hk ? hk[1] : '') : (name.replace(/\s*promotion$/i, '') + ': ' + unq(hk ? hk[1] : ''))).slice(0, 120);
        c1.caption = c1.caption.split('\n').map(noCite).join('\n').replace(/^HOOK:\s*["“‘']+(.*?)["”’']+[ \t]*$/m, 'HOOK: $1');
        cards.push(c1);
      }
      else if (K === 'pray') {
        var src3 = [], vo = [], cta3 = '', on = false;
        L.forEach(function (l) { var t = plain(l); if (!t) { if (on && vo.length) vo.push(''); return; } var c = /^cta\s*:\s*(.*)$/i.exec(t); if (c) { cta3 = c[1]; on = false; return; } if (/voice\s*-?over\s*:?$/i.test(t)) { on = true; return; } if (on) vo.push(t); });
        var script = vo.join('\n').replace(/\n{3,}/g, '\n\n').trim();
        cards.push(pc(name, 'reel', 'motivation', (vo[0] || '') + (cta3 ? '\n\nCTA: ' + cta3 : ''), name, { script: 'VOICEOVER (30 seconds):\n' + script }));
      }
      else if (K === 'wapromo') blocksBy(L, /^option\s*\d+\s*·/i).forEach(function (b) {
        var bd = body(b.lines, []);
        cards.push(pc('WhatsApp Channel promo — ' + b.head.replace(/^option\s*(\d+)\s*·\s*/i, 'Option $1 · '), 'story', 'promo', bd.text, name));
      });
      else if (K === 'wapost') blocksBy(L, /^(morning|afternoon|evening|night|lunchtime)\s*[—–-]\s*\S/i).forEach(function (b) {
        var src4 = [], txt = b.lines.map(function (l) { var t = plain(l); return /\]\(https?:/.test(t) ? linkText(t).replace(/(https?:\/\/\S+)\s+\1/, '$1') : noCite(t); }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
        cards.push(pc('WhatsApp Channel · ' + b.head, 'post', /motivation/i.test(b.head) ? 'motivation' : /update/i.test(b.head) ? 'uk-info' : 'community', txt, name, { planDate: day, notes: '📲 WhatsApp Channel post (not Instagram)' }));
      });
      else if (K === 'week') { var tw = tableRows(L); tw.rows.forEach(function (r) { var txt = stripMd(r[1] || ''); if (txt) cards.push(pc(txt, 'post', 'motivation', txt, name, { planDate: dayFrom(r[0], day) })); }); }
      else if (K === 'campaign') {
        var tc = tableRows(L), intro = L.filter(function (l) { return !isTable(l); }).map(plain).filter(function (t) { return t && !SEP.test(t); });
        var title = intro[0] || name, about = intro.slice(1).join('\n');
        tc.rows.forEach(function (r, i) { var what = stripMd(r[1] || ''); if (what) cards.push(pc(title + ' — Day ' + (i + 1) + ': ' + what, 'reel', 'uk-info', 'Today’s useful UK discovery: ' + what + (about ? '\n\n' + about : ''), name + ' — ' + title, { planDate: dayFrom(r[0], day), keepLead: true })); });
      }
      else if (K === 'check') {
        var it2 = L.map(plain).filter(function (t) { return t && !/^\d+\/\d+\s*completed$/i.test(t) && !/checklist$/i.test(t); });
        if (it2.length) cards.push(pc(name, 'post', 'community', it2.map(function (t) { return '☐ ' + t; }).join('\n'), name, { selected: false, isNote: true }));
      }
      else if (K === 'best') {
        var txtB = [], design = '', why = '', foot = [], inFoot = false;
        L.forEach(function (l) { var t = plain(l); if (!t || SEP.test(t)) return; if (/^caption footer\s*:?$/i.test(t)) { inFoot = true; return; } if (inFoot) { foot.push(t); return; }
          if (/^design\s*:/i.test(t)) { design = t; return; } if (/^this has strong|^why/i.test(t)) { why = t; return; } if (/^[A-Z ]+·[A-Z ]+$/.test(t)) return; txtB.push(t); });
        best = { text: txtB.join('\n'), design: design, why: why, foot: foot.join('\n') };
      }
    });
    // ⭐ the strongest post is usually one of the priority posts: add its design, footer and reason to that card
    if (best) {
      var match = null, bw = words2(best.text);
      cards.forEach(function (c) { if (!match && c.planTime && overlap(words2(c.title + ' ' + c.caption), bw) >= 0.5) match = c; });
      var extraNotes = ['⭐ Today’s strongest engagement post', best.design, best.why].filter(Boolean).join('\n');
      if (match) { match.title = '⭐ ' + match.title; match.notes = [match.notes, extraNotes].filter(Boolean).join('\n\n'); if (best.foot) match.caption += '\n\n' + best.foot; }
      else cards.push(pc(best.text.split('\n')[0], 'post', 'community', best.text + (best.foot ? '\n\n' + best.foot : ''), 'Today’s strongest engagement post', { notes: extraNotes }));
    }
    return cards.map(function (c) { if (c.selected === undefined) c.selected = true; return c; });
  }
  function words2(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 3; }); }
  function overlap(a, b) { if (!a.length || !b.length) return 0; var n = 0; b.forEach(function (w) { if (a.indexOf(w) >= 0) n++; }); return n / b.length; }

  function merge(a, b) {
    var tags = a.hashtags.slice(); (b.hashtags || []).forEach(function (t) { if (tags.indexOf(t) < 0) tags.push(t); });
    return { title: a.title, type: a.type, topic: a.topic, script: [a.script, b.script].filter(Boolean).join('\n\n'), notes: [a.notes, b.notes].filter(Boolean).join('\n\n'), section: a.section, selected: a.selected, caption: [a.caption, (b.title && b.title !== 'Untitled idea' ? b.title + '\n' : '') + b.caption].filter(Boolean).join('\n\n'), hashtags: tags, keywords: [a.keywords, b.keywords].filter(Boolean).join(' · ') };
  }

  // Caption, keyword line and hashtags together — what you paste into Instagram.
  function fullCaption(c) {
    return [String(c.caption || '').trim(), c.keywords ? String(c.keywords).trim() : '', (c.hashtags || []).join(' ')].filter(Boolean).join('\n\n');
  }

  var api = { split: split, separate: separate, niceCase: niceCase, merge: merge, fullCaption: fullCaption, detectType: detectType, detectTopic: detectTopic, TYPES: TYPES, TOPICS: TOPICS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HQSplit = api;
})(this);
