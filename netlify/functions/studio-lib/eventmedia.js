'use strict';
/*
 * Event links and pictures — used by the public "Add your event" page and by Auntie Tobi HQ.
 *   readLink(url)      opens an event page (Eventbrite, a website…) and pulls out its details + main image
 *   makePicture(info)  creates an event image with AI when there is no flyer
 * Images are returned as data URLs; the browser shrinks them to a JPEG before they are saved.
 */
const dns = require('dns').promises;
const net = require('net');
const core = require('./core');
const { HttpError, env } = core;
const gen = require('./generate');

const UA = 'Mozilla/5.0 (compatible; AuntieTobiBot/1.0; +https://auntietobi.co.uk)';
const PAGE_MAX = 2 * 1024 * 1024;
const IMG_MAX = 3.5 * 1024 * 1024;
const IMAGE_MODEL = () => env('STUDIO_IMAGE_MODEL', 'openai/gpt-image-2');

// ── Safe fetching (public URLs only — never internal addresses) ──
function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return privateIp(v.slice(7));
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
}
async function checkUrl(u) {
  let url;
  try { url = new URL(String(u || '').trim()); } catch (_) { throw new HttpError(400, 'bad_link', 'That doesn’t look like a web link — please check it.'); }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || (url.port && !['80', '443'].includes(url.port))) throw new HttpError(400, 'bad_link', 'Please use a normal web link (starting with https://).');
  const addrs = await dns.lookup(url.hostname, { all: true }).catch(() => []);
  if (!addrs.length) throw new HttpError(400, 'bad_link', 'We couldn’t find that website — please check the link.');
  if (addrs.some(a => privateIp(a.address))) throw new HttpError(400, 'bad_link', 'Please use a public web link.');
  return url;
}
async function safeFetch(u, accept, max) {
  let url = await checkUrl(u);
  for (let hop = 0; hop < 5; hop++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    let res;
    try {
      res = await fetch(url.toString(), { redirect: 'manual', signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: accept, 'Accept-Language': 'en-GB,en;q=0.8' } });
    } catch (_) { clearTimeout(timer); throw new HttpError(502, 'link_failed', 'We couldn’t open that link — please check it, or upload the flyer instead.'); }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      clearTimeout(timer);
      url = await checkUrl(new URL(res.headers.get('location'), url).toString());
      continue;
    }
    try {
      if (!res.ok) throw new HttpError(502, 'link_failed', 'That page didn’t open for us — please upload the flyer or paste the details instead.');
      const len = +res.headers.get('content-length') || 0;
      if (len > max) throw new HttpError(413, 'too_large', 'That page is too large to read.');
      const chunks = []; let size = 0;
      for await (const c of res.body) { size += c.length; if (size > max) break; chunks.push(c); }
      return { url: url.toString(), type: String(res.headers.get('content-type') || '').toLowerCase(), buf: Buffer.concat(chunks), cut: size > max };
    } finally { clearTimeout(timer); }
  }
  throw new HttpError(502, 'link_failed', 'That link redirects too many times.');
}

// ── Reading an event page ──
const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
function meta(html, names) {
  for (const n of names) {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${n.replace(/:/g, '\\:')}["'][^>]*>`, 'i');
    const tag = (html.match(re) || [])[0];
    const c = tag && (tag.match(/content=["']([^"']*)["']/i) || [])[1];
    if (c) return decode(c).trim();
  }
  return '';
}
function jsonLdEvents(html) {
  const out = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  const walk = (x) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) return x.forEach(walk);
    const t = [].concat(x['@type'] || []).join(' ');
    if (/Event/i.test(t)) out.push(x);
    if (x['@graph']) walk(x['@graph']);
  };
  while ((m = re.exec(html))) { try { walk(JSON.parse(m[1].trim())); } catch (_) { /* ignore broken JSON-LD */ } }
  return out;
}
function ldImage(e) {
  const im = e && e.image;
  if (!im) return '';
  if (typeof im === 'string') return im;
  if (Array.isArray(im)) return ldImage({ image: im[0] });
  return im.url || im.contentUrl || '';
}
function ldPlace(l) {
  if (!l) return '';
  if (typeof l === 'string') return l;
  if (Array.isArray(l)) return ldPlace(l[0]);
  const a = l.address;
  const addr = !a ? '' : typeof a === 'string' ? a : [a.streetAddress, a.addressLocality, a.postalCode].filter(Boolean).join(', ');
  return [l.name, addr].filter(Boolean).join(', ');
}
function pageText(html) {
  return decode(html.replace(/<(script|style|noscript|svg|nav|footer|header)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

// Returns { notes, link, imageUrl } — notes are fed to the AI writer.
async function readLink(rawUrl, forPost) {
  const page = await safeFetch(rawUrl, 'text/html,application/xhtml+xml', PAGE_MAX);
  if (!/html|xml|text/.test(page.type)) throw new HttpError(400, 'not_page', 'That link isn’t a web page — if it’s a flyer, please upload it instead.');
  const html = page.buf.toString('utf8');
  const ev = jsonLdEvents(html)[0];
  const title = meta(html, ['og:title', 'twitter:title']) || decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
  const desc = meta(html, ['og:description', 'description', 'twitter:description']);
  const text = pageText(html).slice(0, 5000);
  if (!ev && text.length < 120 && desc.length < 40) {
    throw new HttpError(422, 'link_blocked', forPost ? 'We couldn’t read that page — please paste the information instead.' : 'We couldn’t read that page (Instagram and Facebook often block this). Please upload the flyer or paste the details instead.');
  }
  const lines = [`${forPost ? 'Source page' : 'Event page'}: ${page.url}`];
  if (title) lines.push(`Page title: ${title}`);
  if (desc) lines.push(`Page description: ${desc}`);
  if (ev) {
    lines.push('Structured event data:');
    if (ev.name) lines.push(`• Name: ${decode(ev.name)}`);
    if (ev.startDate) lines.push(`• Starts: ${ev.startDate}`);
    if (ev.endDate) lines.push(`• Ends: ${ev.endDate}`);
    const place = ldPlace(ev.location); if (place) lines.push(`• Place: ${decode(place)}`);
    if (ev.description) lines.push(`• Description: ${decode(String(ev.description)).slice(0, 1500)}`);
    const offer = [].concat(ev.offers || [])[0];
    if (offer && (offer.price || offer.lowPrice)) lines.push(`• Price: ${offer.lowPrice || offer.price} ${offer.priceCurrency || ''}`);
  }
  lines.push('', 'Page text:', text);
  lines.push('', forPost ? `Official source link: ${page.url}` : `Booking / tickets link: ${page.url}`);
  const img = ldImage(ev) || meta(html, ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']);
  let imageUrl = '';
  try { imageUrl = img ? new URL(decode(img), page.url).toString() : ''; } catch (_) { imageUrl = ''; }
  return { notes: lines.join('\n').slice(0, 6000), link: page.url, imageUrl };
}

// Downloads the page's own event image → data URL ('' if it can't).
async function fetchImage(u) {
  if (!u) return '';
  try {
    const r = await safeFetch(u, 'image/webp,image/jpeg,image/png,image/*;q=0.8', IMG_MAX);
    const type = (r.type.match(/image\/(jpeg|jpg|png|webp)/) || [])[1];
    if (!type || r.cut || r.buf.length < 3000) return '';
    return `data:image/${type === 'jpg' ? 'jpeg' : type};base64,${r.buf.toString('base64')}`;
  } catch (_) { return ''; }
}

// ── Creating an event image with AI ──
// ── A fresh, topic-specific scene for each news/article image (so images don't all look the same) ──
const SETTINGS = ['a busy UK high street', 'a bright modern kitchen in a UK home', 'a cosy living room in the evening', 'a London bus stop or train platform', 'a park on a crisp autumn day', 'a school gate at pick-up time', 'a GP surgery or pharmacy', 'a community hall', 'a small business shopfront', 'a front door and doorstep of a UK terraced house', 'an airport arrivals hall', 'a supermarket aisle', 'a city skyline at golden hour', 'a church or community gathering outside', 'a workplace break room'];
const SHOTS = ['close-up with shallow depth of field', 'wide establishing shot', 'top-down flat lay', 'eye-level candid shot', 'low angle looking up', 'over-the-shoulder shot'];
const MOODS = ['soft morning light', 'warm golden-hour light', 'bright clear daylight', 'cosy warm indoor lighting', 'cool blue-hour city light', 'rainy-day British light with reflections'];
const POSTER_STYLES = ['bold modern graphic design with a big photo-real hero image and Ankara-pattern border', 'vibrant flat illustration with confetti and warm sunset colours', 'elegant dark background with gold accents and spotlight glow', 'bright playful collage with cut-out shapes and stickers', 'retro 70s Afrobeat poster style with grainy texture', 'minimal Swiss-style layout with one striking image and bold type', 'lush tropical greenery and rich jewel tones', 'neon nightlife style with glowing lights'];
const pickOne = a => a[Math.floor(Math.random() * a.length)];
async function sceneIdea(title, about) {
  const hint = `${pickOne(SHOTS)}, ${pickOne(MOODS)}`;
  try {
    const settings = await core.getSettings();
    const out = await gen.callModel([
      { role: 'system', content: 'You are a creative art director for a UK lifestyle app for Nigerians living in the UK. You invent ONE vivid, specific photo scene that instantly tells the story of a topic. Avoid clichés: do NOT default to a desk with a laptop, calculator, calendar or papers unless the topic is literally about paperwork — find a more human, surprising angle (people living the situation, the place where it happens, a telling detail). People may appear (e.g. a Black British / Nigerian family, a young professional, an older auntie) — natural, warm and respectful, never celebrities. No words, signs, screens or documents with readable text. Reply with the scene in 2–3 sentences only.' },
      { role: 'user', content: `Topic: ${title}${about ? `\nAbout: ${about}` : ''}\nPhotographic style to use: ${hint}. A possible setting if it fits (ignore it if it doesn't): ${pickOne(SETTINGS)}.` },
    ], 200, settings, { raw: true });
    gen.addGlobal(core.monthKey(), { tool: 'events', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
    const t = String(out.text || '').replace(/\s+/g, ' ').trim().slice(0, 700);
    if (t.length > 30) return `${t} Style: ${hint}, realistic, uncluttered.`;
  } catch (_) { /* fall back below */ }
  return `a creative, realistic scene that clearly shows "${title}" in everyday UK life for Nigerians in the UK (not a desk with a laptop). Style: ${hint}, uncluttered.`;
}

// 🖼️ SEO Blog cover text: the headline split for the design (small top line, BIG keyword line, bottom line), the place
//    in the background and the main picture — written from the title and the article's headings.
async function coverIdea(title, sections) {
  const fallback = () => {
    const w = title.replace(/[:?!.]+$/, '').split(/\s+/), cut = Math.max(1, Math.min(3, w.length - 2));
    return { top: w.slice(0, cut).join(' '), big: w.slice(cut, cut + 1).join(' '), bottom: w.slice(cut + 1, cut + 5).join(' '), place: '', subject: '' };
  };
  try {
    const settings = await core.getSettings();
    const out = await gen.callModel([
      { role: 'system', content: 'You design blog cover graphics for Auntie Tobi, a UK guide for Nigerians in the UK. Reply with JSON only.' },
      { role: 'user', content: `Article title: ${title}
Main sections: ${(sections || []).slice(0, 10).join(' | ') || '(none given)'}

Split the headline for a bold cover, like this example — title "Moving to Southport as a Nigerian: community, where to live, rent and food" → {"top":"Moving to","big":"Southport","bottom":"as a Nigerian:","place":"Southport, Merseyside — Victorian Lord Street buildings, the pier and the seafront big wheel","subject":"a smiling Nigerian woman in a green jumper sitting by the seafront railings beside her suitcase"}

Rules:
- "top": 1–3 words. "big": the 1–2 MOST important words (a place, a keyword) — short, it is printed huge. "bottom": 1–4 words. Together they must read as the headline.
- "place": if the article is about a specific UK town/city, describe its most recognisable sights in a few words; otherwise a fitting everyday UK setting.
- "subject": the main picture on the LEFT, chosen to tell THIS topic best. Only use a person when people are the story (moving, jobs, family, health, community…). Otherwise use the key objects — e.g. a passport, UK visa letter and suitcase; a stack of pound coins and a piggy bank; a plate of jollof rice and plantain; car keys and a provisional driving licence; a school bag and lunchbox; a council tax bill and calculator. Vary it: man, woman, family, older person, or objects. One short sentence.
JSON: {"top":"","big":"","bottom":"","place":"","subject":""}` },
    ], 400, settings, { json: true, raw: true });
    gen.addGlobal(core.monthKey(), { tool: 'events', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
    const j = JSON.parse(String(out.text || '').replace(/^```(json)?|```$/g, '').trim());
    const c = x => core.cleanText(x, 40);
    if (c(j.big)) return { top: c(j.top), big: c(j.big), bottom: c(j.bottom), place: core.cleanText(j.place, 200), subject: core.cleanText(j.subject, 240) };
  } catch (_) { /* fall back below */ }
  return fallback();
}
// 🎨 the image prompt for an SEO-style blog cover (shown in HQ as well, so Seun can read or copy it)
function seoCoverPrompt(title, about, cv, withRef) {
  cv = cv || {};
  return `${withRef ? 'The reference image shows the exact STYLE and LAYOUT to copy (photo look, brush-stroke headline bands, red map pin, green wave). Copy the style only — do NOT copy its food, place, people or words.\n\n' : ''}Design a bold, eye-catching WIDE blog cover image (16:9) for a UK website for Nigerians living in the UK. Article: "${title}"${about ? `\nWhat it is about: ${about}` : ''}

STYLE — a premium YouTube-thumbnail / magazine cover, realistic photo, warm and bright, very clean and professional:
- BACKGROUND, full bleed across the whole image: a real, recognisable photo setting that fits the topic — ${cv.place || 'a fitting everyday UK setting'} — with gentle depth of field so the headline stands out. If people appear in the background they are relaxed Black Nigerian adults, small and out of focus (never celebrities or identifiable real people).
- FOREGROUND, large in the LOWER-LEFT, sharp and close up, overlapping the bottom wave: the main picture that tells THIS topic — ${cv.subject || 'the key objects that best show the topic (only a person if people are the story)'}.
- RIGHT half, the headline in a heavy, rounded sans-serif (like Montserrat Black / Poppins ExtraBold), on three stacked lines, each on its own rough painted brush-stroke band that runs off to the right:
  1. "${cv.top}" — white text on a deep green (#0B6B3A) brush stroke${cv.top ? '' : ' (skip this line if empty)'}.
  2. A bold red map-pin icon, then "${cv.big}" — the BIGGEST text, near-black green (#0F2A1A) on a bright yellow (#FFD400) brush stroke that is wider than the others.
  3. "${cv.bottom}" — near-black green (#0F2A1A) text on a white brush stroke${cv.bottom ? '' : ' (skip this line if empty)'}.
- BOTTOM edge: a smooth deep-green (#0B6B3A) wave with a thin yellow (#FFD400) stripe along its top, rising gently from left to right.

Keep the headline area clean — no tiles, boxes, icons or buttons apart from the map pin; the headline is the only text.

TEXT — spell every word EXACTLY as given above and add NO other words, numbers, logos, watermarks or brand names (no "Auntie Tobi", no council or company logos). Real street signs or landmarks may show their real names only if they are part of the place.`;
}
async function seoCover(title, about, sections, plan) {
  const cv = plan && plan.big ? plan : await coverIdea(title, sections);   // 🎨 the cover plan Seun checked in HQ, if there is one
  // 🖼️ Seun's chosen example cover (img/blog-cover-style.jpg) is sent as a STYLE reference: same layout, bands, pin and wave
  const ref = await fetchImage(`${core.siteBase()}/img/blog-cover-style.jpg`).catch(() => '');
  return generateImage(seoCoverPrompt(title, about, cv, !!ref), '16:9', ref ? [ref] : undefined);
}

// 🖼️ Dec 2026 — the automatic cover for SEO blogs and UK News, in Seun's thumbnail style: a real photo (a person OR the key
// objects — they take turns) with the headline in stacked, rounded sticker bands (green / yellow / red, white outlines),
// sparkle lines and a painted underline. hq/seo/picturn { n } decides whose turn it is (person on even, objects on odd).
async function thumbIdea(title, about, human) {
  const fallback = () => { const w = title.replace(/[:?!.]+$/, '').split(/\s+/), a = Math.ceil(w.length / 3), b = Math.ceil(w.length * 2 / 3); return { lines: [w.slice(0, a).join(' '), w.slice(a, b).join(' '), w.slice(b).join(' ')].filter(Boolean), icon: '', subject: '', place: '', badge: '', human }; };
  try {
    const settings = await core.getSettings();
    const out = await gen.callModel([
      { role: 'system', content: 'You plan bold YouTube-style blog thumbnails for Auntie Tobi, a UK guide for Nigerians in the UK. Reply with JSON only.' },
      { role: 'user', content: `Article title: ${title}${about ? `\nAbout: ${about}` : ''}
This picture should show ${human ? 'A PERSON' : 'OBJECTS ONLY (no people)'}${human ? '' : ''} — unless that really cannot tell this topic, then set "human" the other way.

Examples:
- "How to promote your small business on Instagram without spending a fortune" → {"lines":["How to Promote","Your Small Business","on Instagram","Without Spending","a Fortune"],"icon":"","human":false,"subject":"a smartphone on a stand showing the Instagram app icon, brown kraft shopping bag and parcel boxes, a spiral notepad with a handwritten checklist (Grow Visibility, Attract Customers, Boost Sales, Low Cost) and a pen on a light wooden desk, a green plant and a Union Jack mug","place":"a bright home office","badge":""}
- "Energy bills: why you may need to read your meter" → {"lines":["Energy Bills:","Why You May Need to","Read Your Meter"],"icon":"⚡","human":true,"subject":"a Nigerian woman in her 30s with long braids in a bun and a green jumper, writing in a notepad while looking at a white electricity meter on the wall","place":"a UK hallway","badge":"a green piggy bank with gold coins"}

Rules: "lines": 2–5 short lines that together read EXACTLY as the headline (you may shorten a long title, keep its meaning; Title Case). "icon": one emoji that fits, or "". "subject": the main photo for the LEFT side — specific to THIS topic; a person must be a Black Nigerian adult (invented, never a real or famous person). "badge": a small round inset picture idea, or "".
JSON: {"lines":[],"icon":"","human":true,"subject":"","place":"","badge":""}` },
    ], 500, settings, { json: true, raw: true });
    gen.addGlobal(core.monthKey(), { tool: 'seo', cost: 0, inTok: out.inTok, outTok: out.outTok, costUsd: out.costUsd }, settings).catch(() => {});
    const j = JSON.parse(String(out.text || '').replace(/^```(json)?|```$/g, '').trim());
    const lines = (Array.isArray(j.lines) ? j.lines : []).map(x => core.cleanText(x, 40)).filter(Boolean).slice(0, 5);
    if (lines.length) return { lines, icon: core.cleanText(j.icon, 8), human: typeof j.human === 'boolean' ? j.human : human, subject: core.cleanText(j.subject, 400), place: core.cleanText(j.place, 160), badge: core.cleanText(j.badge, 160) };
  } catch (_) { /* fall back below */ }
  return fallback();
}
function thumbPrompt(title, cv) {
  const L = cv.lines, n = L.length;
  const band = (t, i) => {
    const last = i === n - 1, mid = !last && i > 0 && i === n - 2;
    const look = i === 0 ? 'WHITE text on a DEEP GREEN (#0B3D24) band' : last ? (n > 2 ? 'WHITE text on a RED (#C8102E) band' : 'DEEP GREEN (#0B3D24) text on a BRIGHT YELLOW (#FFD400) band') : mid ? 'DEEP GREEN (#0B3D24) text on a BRIGHT YELLOW (#FFD400) band' : 'WHITE text on a DEEP GREEN (#0B3D24) band';
    return `  ${i + 1}. "${t}" — ${look}${i === 0 && cv.icon ? `, with a round deep-green badge holding a glossy yellow ${cv.icon} icon at its left end` : ''}${last ? ', with a hand-painted yellow underline swoosh under this last line' : ''}`;
  };
  return `Design a bold, eye-catching WIDE (16:9) blog thumbnail for a UK website for Nigerians living in the UK. Article: "${title}"

LOOK — a premium YouTube thumbnail: a realistic, bright, sharp photo with warm daylight and vivid but natural colours, very clean and professional.
- LEFT 45%: ${cv.human ? `a real-looking photo of ${cv.subject || 'a Black Nigerian adult doing what the article is about'} — close up and sharp, facing slightly towards the headline. An invented person: never a celebrity or a real, identifiable person.` : `a close-up still-life photo of ${cv.subject || 'the key objects that tell this topic'} — NO people.`}${cv.place ? ` Setting: ${cv.place}, softly out of focus behind.` : ''}
- RIGHT 55%: the headline in a heavy, rounded, italic-leaning sans-serif (like Poppins Black / Montserrat ExtraBold), on ${n} stacked lines. Each line sits on its OWN rounded "sticker" band with a thick white outline and a soft shadow, the bands slightly overlapping and a little tilted, like a bold cut-out label:
${L.map(band).join('\n')}
- Three short yellow sparkle/“shine” strokes at the top-right corner of the headline.${cv.badge ? `\n- Lower right: a small round inset picture with a white border: ${cv.badge}.` : ''}

TEXT — spell every headline word EXACTLY as given above. Add NO other words, numbers, prices, logos, watermarks or brand names (no "Auntie Tobi")${cv.human ? '' : ' — apart from anything handwritten that is part of the objects described'}. Keep the headline the biggest, clearest thing in the picture.`;
}
async function thumbCover(title, about) {
  let n = 0; await core.cas('hq/seo/picturn', cur => { n = (cur && cur.n) || 0; return { n: n + 1, at: core.nowIso() }; }).catch(() => {});
  const cv = await thumbIdea(title, about, n % 2 === 0);
  return { url: await generateImage(thumbPrompt(title, cv), '16:9'), plan: cv };
}

// 🎬 A storyboard start frame for the Video Ad Studio — the prompt is written by the planner.
async function makeFrame(info) {
  const prompt = String(info.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 1500);
  if (prompt.length < 20) throw new HttpError(400, 'no_prompt', 'This scene has no image prompt yet.');
  const ar = ['9:16', '4:5', '1:1', '16:9'].includes(info.aspect) ? info.aspect : '9:16';
  let refs = [];
  const ids = (Array.isArray(info.refImgIds) ? info.refImgIds : []).concat(info.refImgId ? [info.refImgId] : []).filter(v => /^e[a-z0-9]{6,30}$/.test(String(v))).slice(0, 4);
  for (const id of ids) { const r = await require('./eventsub').getImage(id); if (r && r.dataUrl) refs.push(r.dataUrl); }
  const labels = (Array.isArray(info.refLabels) ? info.refLabels : []).map(x => String(x || '').replace(/\s+/g, ' ').slice(0, 200));
  const legend = refs.length && labels.length === refs.length ? `Reference images, in order:\n${labels.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n` : 'The reference images show the place, the people (characters) and/or the real product for this ad.\n';
  if (refs.length) return generateImage(`${legend}Keep the PLACE exactly as in its reference (same room layout, colours, furniture and props — just from this scene’s camera angle), keep every person EXACTLY the same as in their reference photo (same face, skin tone, hair, build and outfit unless the scene says otherwise) and show any product EXACTLY as in its photo (shape, colours, details).\n\n${prompt}\n\nPhotorealistic storyboard frame. Do NOT include any text, words, captions, signs, logos, watermarks or brand names.`, ar, refs);
  return generateImage(`${prompt}\n\nPhotorealistic storyboard frame. Do NOT include any text, words, captions, signs, logos, watermarks or brand names. No celebrities or real identifiable people.`, ar);
}

async function makePicture(info) {
  if (info && info.kind === 'frame') return makeFrame(info);
  const fullTitle = core.cleanText(info && info.title, 120);
  const emoji = (fullTitle.match(/^[^\p{L}\p{N}\s]+/u) || [''])[0].trim();
  const title = fullTitle.replace(/^[^\p{L}\p{N}]+/u, '');
  if (!title) throw new HttpError(400, 'title_required', 'Add the title first.');
  const day = !info || !info.eventDate ? '' : /^\d{4}-\d{2}-\d{2}$/.test(String(info.eventDate || '')) ? new Date(info.eventDate + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  const town = core.cleanText(info.location, 120).split(',').map(s => s.trim()).filter(s => s && !/\d/.test(s)).pop() || '';
  const about = core.cleanText(String(info.body || '').replace(/\s+/g, ' '), 300);
  const key = env('STUDIO_OPENROUTER_API_KEY') || env('OPENROUTER_API_KEY');
  if (!key) throw new HttpError(500, 'ai_not_configured', 'Creating images needs the AI to be set up.');
  const article = info.kind === 'article' || info.kind === 'news';
  const bg = info.kind === 'carousel';
  const scene = (article || bg) && info.style !== 'seo' ? await sceneIdea(title, about) : '';
  // 🖼️ SEO Blog cover: the bold thumbnail style (topic picture + place, brush-stroke headline only, green wave)
  if (info.style === 'seo') return seoCover(title, about, Array.isArray(info.sections) ? info.sections.map(x => core.cleanText(x, 80)).filter(Boolean) : [], info.plan || null);
  // 📰 Blog header photo: wide, people/things that tell the story on the left, calm space on the right where HQ adds the headline
  if (info.style === 'blog') {
    return generateImage(`Create a bright, realistic, high-quality WIDE (16:9) blog header photo for an article titled: "${title}"${about ? `\nWhat the article is about: ${about}` : ''}
Scene: ${scene}
Choose the people or objects that best tell THIS story — men, women, children, a family, an older person, or simply the key objects (e.g. a passport and suitcase, a piggy bank, a school bag) — whatever fits the title. People should look like Black British / Nigerian people living in the UK, natural, warm and respectful, never celebrities.
COMPOSITION (very important): the main subject sits in the LEFT 40% of the frame. The RIGHT 60% is a softer, less busy background that fits the topic — a recognisable UK setting where it suits (e.g. Big Ben and the Thames, a British high street, a red-brick school, a hospital entrance, a UK home), with clear bright sky in the upper right, because a large headline will be placed over the right side.
Look: sunny daylight, vivid but natural colours, sharp focus on the subject, shallow depth of field, magazine quality.
Do NOT include any words, letters, numbers, signs, logos, watermarks, QR codes or documents with readable text.`, '16:9');
  }
  const prompt = bg ?
`Create a portrait (4:5) background photo for the cover of an Instagram carousel about: "${title}".
Scene: ${scene}
It is a BACKGROUND: keep the top half calmer and simpler (big text will sit on top of it). Realistic, high quality, warm and inviting.
Do NOT include any words, letters, numbers, signs, logos, watermarks, QR codes, celebrities or real identifiable people.` : article ?
`Create a square (1:1) social-media style image for this post: "${title}"${about ? `\nWhat the post is about: ${about}` : ''}

LAYOUT
- Top third: a large rounded off-white/cream banner (soft rounded corners) holding the title in a heavy, rounded, modern sans-serif font (like Montserrat/Poppins ExtraBold), big and very readable, on 2–3 lines.
- Title colours: dark navy (#0F1E36), with the 2–3 most important words in deep green (#0B5D3B).
- ${emoji ? `On the left of the banner, a glossy 3D icon version of this emoji: ${emoji}.` : 'On the left of the banner, a small glossy 3D icon that fits the topic.'}
- Below the banner, filling the rest of the image: a bright, realistic, high-quality photo-style scene — ${scene}

TEXT — the ONLY words in the image are the title, spelled EXACTLY: "${title}". No other readable words anywhere (papers and screens can show blurred or unreadable lines).
Do NOT include: any brand name, app name or logo (no "Auntie Tobi", no HMRC/GOV.UK/NHS or company logos); celebrities or real, identifiable people; QR codes; watermarks.` :
`Design an eye-catching portrait event poster (4:5) for a UK community event aimed at Nigerians in the UK.
Event: "${title}"${about ? `\nAbout: ${about}` : ''}
Style: ${pickOne(POSTER_STYLES)}. Make the main visual specific to THIS event (what people will actually see, do, eat or hear there) — not a generic motif. Clean layout with plenty of space.
Text on the poster — spell it EXACTLY and include nothing else: the title "${title}"${day ? `, the date "${day}"` : ''}${town ? `, and the place "${town}"` : ''}.
Do NOT include: photos of real people, faces of performers, logos, brand names, QR codes, prices, websites or any other words.`;
  return generateImage(prompt, article ? '1:1' : '4:5');
}

// ── Making an image: the model is chosen in HQ (🎨 Image model) — Nano Banana unless changed.
// Older "chat" image models (Gemini / GPT-5 image) use chat completions; the dedicated image models (GPT Image, Seedream,
// FLUX…) use OpenRouter's Image API. If the chosen model fails, GPT Image 2 (the default — cheap and good) is tried once so HQ never gets stuck.
const DEFAULT_IMAGE_MODEL = 'openai/gpt-image-2';
const SWITCHED = '2026-11-22T14:00:00Z';   // Nano Banana was the old default — a choice saved before this date moves to GPT Image 2
const isChatImageModel = m => /^google\/gemini|^openai\/gpt-5/.test(m);
async function imageSettings() {
  const r = (await core.getJson('hq/imagemodel').catch(() => null)) || {};
  const old = r.model === 'google/gemini-2.5-flash-image' && !(r.at && r.at > SWITCHED);
  let model = !r.model || old ? IMAGE_MODEL() : r.model;
  if (model === 'google/gemini-2.5-flash-image' && !(r.at && r.at > SWITCHED)) model = DEFAULT_IMAGE_MODEL;   // an old Netlify setting pointing at Nano Banana
  return { model, quality: old ? 'medium' : r.quality || 'medium' };
}
async function saveImageSettings(raw) {
  const model = String(raw.model || '').trim(), quality = ['low', 'medium', 'high', 'auto'].includes(raw.quality) ? raw.quality : 'medium';
  if (!/^[a-z0-9-]+\/[a-z0-9._:-]+$/i.test(model)) throw new HttpError(400, 'invalid', 'Choose an image model.');
  await core.setJson('hq/imagemodel', { model, quality, at: core.nowIso() });
  return { model, quality };
}
async function imageCall(model, prompt, aspect, refs, quality) {
  const key = env('STUDIO_OPENROUTER_API_KEY') || env('OPENROUTER_API_KEY');
  if (!key) throw new HttpError(500, 'ai_not_configured', 'Creating images needs the AI to be set up.');
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 55000), t0 = Date.now();
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://auntietobi.co.uk', 'X-Title': 'Auntie Tobi HQ' };
  let res, data, url = '';
  try {
    if (isChatImageModel(model)) {
      res = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: ctrl.signal, headers,
        body: JSON.stringify({ model, messages: [{ role: 'user', content: refs && refs.length ? [{ type: 'text', text: prompt }].concat(refs.map(u => ({ type: 'image_url', image_url: { url: u } }))) : prompt }], modalities: ['image', 'text'], image_config: { aspect_ratio: aspect }, usage: { include: true } }) });
      data = await res.json().catch(() => null);
      const msg = data && data.choices && data.choices[0] && data.choices[0].message, im = msg && msg.images && msg.images[0];
      url = (im && (im.image_url && im.image_url.url || im.url)) || '';
    } else {
      const body = { model, prompt, n: 1, aspect_ratio: aspect, resolution: '1K', quality: quality || 'medium', output_format: 'jpeg' };
      if (refs && refs.length) body.input_references = refs.map(u => ({ type: 'image_url', image_url: { url: u } }));
      res = await fetch('https://openrouter.ai/api/v1/images', { method: 'POST', signal: ctrl.signal, headers, body: JSON.stringify(body) });
      data = await res.json().catch(() => null);
      const d = data && data.data && data.data[0];
      if (d && d.b64_json) url = `data:${d.media_type || 'image/jpeg'};base64,${d.b64_json}`;
      else if (d && d.url) url = d.url;
    }
  } catch (_) { throw new HttpError(504, 'ai_timeout', 'Creating the image took too long — please try again.'); }
  finally { clearTimeout(timer); }
  if (url && /^https?:\/\//.test(url)) url = await fetchImage(url);
  if (!res || !res.ok || !url || !/^data:image\//.test(url)) {
    console.error('[eventmedia] image error', model, res && res.status, JSON.stringify(data || {}).slice(0, 400));
    const why = data && data.error && (data.error.message || data.error.code);
    throw new HttpError(502, 'ai_error', 'We couldn’t create an image just now — please try again, or upload your own.' + (why ? ` (${String(why).slice(0, 120)})` : ''));
  }
  const u = (data && data.usage) || {}, costUsd = typeof u.cost === 'number' ? u.cost : 0.04;
  const settings = await core.getSettings();
  gen.addGlobal(core.monthKey(), { tool: 'events', cost: 0, inTok: u.prompt_tokens || 0, outTok: u.completion_tokens || 0, costUsd }, settings).catch(() => {});
  return { url, costUsd, model, ms: Date.now() - t0 };
}
async function generateImage(prompt, aspect, refs) {
  const st = await imageSettings();
  try { return (await imageCall(st.model, prompt, aspect, refs, st.quality)).url; }
  catch (e) {
    if (st.model === DEFAULT_IMAGE_MODEL) throw e;
    console.error('[eventmedia] falling back to GPT Image 2 after', st.model, e.message);
    return (await imageCall(DEFAULT_IMAGE_MODEL, prompt, aspect, refs)).url;
  }
}
// 🎨 HQ side-by-side test: the same prompt (and optional reference picture) on several models, with the cost of each
async function compareImages(prompt, aspect, models, ref, quality) {
  prompt = String(prompt || '').trim().slice(0, 3000);
  if (prompt.length < 10) throw new HttpError(400, 'invalid', 'Describe the picture first.');
  aspect = ['1:1', '4:5', '16:9', '9:16', '3:4'].includes(aspect) ? aspect : '1:1';
  models = [...new Set((Array.isArray(models) ? models : []).filter(m => /^[a-z0-9-]+\/[a-z0-9._:-]+$/i.test(m)))].slice(0, 4);
  if (!models.length) throw new HttpError(400, 'invalid', 'Choose at least one model.');
  const refs = ref && /^data:image\/(png|jpe?g|webp);base64,/.test(ref) ? [ref] : [];
  return Promise.all(models.map(m => imageCall(m, prompt, aspect, refs, quality).then(r => ({ model: m, image: r.url, costUsd: r.costUsd, ms: r.ms }), e => ({ model: m, error: e.message }))));
}

module.exports = { thumbCover, thumbIdea, thumbPrompt, coverIdea, seoCoverPrompt, readLink, fetchImage, makePicture, checkUrl, generateImage, compareImages, imageSettings, saveImageSettings };
