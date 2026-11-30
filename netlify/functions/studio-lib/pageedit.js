'use strict';
/*
 * ✏️ HQ "Edit a page" — change the words on a normal page of the site (e.g. /business-club) from HQ.
 * Only the words change: layout, links, buttons, payment and code are never touched.
 * Saving writes the page file in the GitHub repo (same GITHUB_TOKEN the push notifications use) and
 * Netlify puts it live in a minute or two. The version before each save is kept so "Undo last save" can put it back.
 */
const core = require('./core');
const { HttpError } = core;
const REPO = 'naijahubcouk/tobi-naijahub.co.uk', BRANCH = 'main';
// the app, HQ, admin pages and the two test websites (rebuilt automatically) can't be edited here
const LOCKED = ['index.html', 'hq.html', 'studio-admin.html', 'lifeinuk.html', 'ukdriving.html', 'push.html', 'social-manager.html', 'content-tools.html'];
const undoKey = f => 'hq/pageedit/undo/' + f;

async function gh(path, opt) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new HttpError(500, 'no_token', 'Page editing isn’t switched on (no GitHub access set up).');
  const r = await fetch('https://api.github.com/repos/' + REPO + path, Object.assign({}, opt, {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'User-Agent': 'auntietobi-hq', 'Content-Type': 'application/json' },
  }));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (r.status === 404) throw new HttpError(404, 'not_found', 'That page wasn’t found.');
    if (r.status === 409) throw new HttpError(409, 'changed', 'The page was changed by someone else just now — open it again and redo your edit.');
    throw new HttpError(502, 'github', 'Couldn’t reach the page files (' + r.status + '). Try again in a minute.');
  }
  return j;
}
async function getFile(file) {
  const j = await gh('/contents/' + encodeURIComponent(file) + '?ref=' + BRANCH);
  return { html: Buffer.from(j.content || '', 'base64').toString('utf8'), sha: j.sha };
}
async function putFile(file, html, sha, msg) {
  const j = await gh('/contents/' + encodeURIComponent(file), { method: 'PUT', body: JSON.stringify({ message: msg, content: Buffer.from(html, 'utf8').toString('base64'), sha, branch: BRANCH }) });
  return j.content && j.content.sha;
}

// "auntietobi.co.uk/business-club", "/business-club", "business-club.html" → "business-club.html"
async function fileFor(link) {
  let s = String(link || '').trim();
  if (!s) throw new HttpError(400, 'invalid', 'Paste the page link first.');
  s = s.replace(/^https?:\/\//i, '').replace(/^[^/]*auntietobi\.co\.uk/i, '').replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '');
  if (!s) throw new HttpError(400, 'locked', 'The app’s home page can’t be edited here.');
  if (!/^[\w\-/.]+$/.test(s) || s.includes('..')) throw new HttpError(400, 'invalid', 'That doesn’t look like a page on auntietobi.co.uk.');
  let file = /\.html$/i.test(s) ? s : null;
  if (!file) {   // pretty links come from _redirects ("/business-club  /business-club.html  200")
    const red = await getFile('_redirects').catch(() => null);
    if (red) for (const line of red.html.split('\n')) {
      const p = line.trim().split(/\s+/);
      if (p.length >= 3 && p[0] === '/' + s && /^\/[\w\-/.]+\.html$/.test(p[1]) && p[2].startsWith('200')) { file = p[1].slice(1); break; }
    }
    if (!file) file = s + '.html';
  }
  if (LOCKED.includes(file) || file.startsWith('netlify/') || file.startsWith('test-sites/')) throw new HttpError(400, 'locked', 'This page can’t be edited here (it’s part of the app, HQ or the test websites).');
  return file;
}

// ── finding the words in the page ─────────────────────────────────────────────
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', pound: '£', euro: '€', copy: '©', reg: '®', trade: '™', middot: '·', bull: '•', times: '×', rarr: '→', larr: '←', check: '✓', hearts: '♥', laquo: '«', raquo: '»', deg: '°' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); try { return String.fromCodePoint(n); } catch (x) { return m; } }
    return NAMED[e.toLowerCase()] != null ? NAMED[e.toLowerCase()] : m;
  });
}
const encText = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
const encAttr = s => encText(s).replace(/"/g, '&quot;');
const RAW = ['script', 'style', 'textarea', 'title', 'template', 'noscript', 'svg', 'code', 'pre', 'xmp', 'iframe'];
const VOID = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'];
const KIND = t => /^h[1-6]$/.test(t) ? 'Heading' : (t === 'button' || t === 'a') ? 'Button / link' : t === 'li' ? 'List item' : (t === 'label' || t === 'small' || t === 'span' || t === 'b' || t === 'strong' || t === 'em' || t === 'i') ? 'Text' : 'Text';

// every editable piece of text, with where it sits in the file: { s: start, e: end, t: text shown, pre/post: spaces kept, k: kind, w: wrap in preview }
function segments(html) {
  const out = [], stack = [];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<!doctype[^>]*>|<\/?([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  let last = 0, m, inBody = false;
  const text = (s, e) => {
    if (!inBody || e <= s) return;
    const raw = html.slice(s, e), t = decode(raw);
    if (!t.replace(/[\s ]/g, '')) return;
    const pre = raw.match(/^\s*/)[0], post = raw.match(/\s*$/)[0];
    out.push({ s: s + pre.length, e: e - post.length, t: decode(raw.slice(pre.length, raw.length - post.length)), k: KIND(stack[stack.length - 1] || ''), w: !['option', 'select'].includes(stack[stack.length - 1] || '') });
  };
  while ((m = re.exec(html))) {
    text(last, m.index);
    last = re.lastIndex;
    const tag = (m[1] || '').toLowerCase();
    if (!tag) continue;
    const closing = m[0][1] === '/';
    if (tag === 'body' && !closing) inBody = true;
    if (tag === 'title' && !closing) {   // page title (shown in Google and the browser tab)
      const end = html.toLowerCase().indexOf('</title>', last);
      if (end > 0) { const raw = html.slice(last, end); if (raw.trim()) { const pre = raw.match(/^\s*/)[0], post = raw.match(/\s*$/)[0]; out.push({ s: last + pre.length, e: end - post.length, t: decode(raw.trim()), k: 'Page title (Google & browser tab)', w: false }); } re.lastIndex = last = end; }
      continue;
    }
    if (tag === 'meta' && /name\s*=\s*["']description["']/i.test(m[2])) {
      const c = /content\s*=\s*"([^"]*)"/i.exec(m[2]);
      if (c) { const s0 = m.index + 1 + tag.length + m[2].indexOf(c[0]) + c[0].indexOf('"') + 1; out.push({ s: s0, e: s0 + c[1].length, t: decode(c[1]), k: 'Google description', w: false, a: 1 }); }
      continue;
    }
    if (RAW.includes(tag) && !closing && !/\/\s*$/.test(m[2])) {   // skip code, icons and embedded bits
      const end = html.toLowerCase().indexOf('</' + tag, last);
      if (end > 0) { const gt = html.indexOf('>', end); re.lastIndex = last = gt > 0 ? gt + 1 : end; }
      continue;
    }
    if (VOID.includes(tag) || /\/\s*$/.test(m[2])) continue;
    if (closing) { const i = stack.lastIndexOf(tag); if (i >= 0) stack.length = i; }
    else stack.push(tag);
  }
  text(last, html.length);
  return out;
}

async function load(link) {
  const file = await fileFor(link);
  const f = await getFile(file);
  const segs = segments(f.html);
  const u = await core.getJson(undoKey(file)).catch(() => null);
  return { file, sha: f.sha, html: f.html, segs: segs.map(x => ({ t: x.t, k: x.k, s: x.s, e: x.e, w: x.w })), undo: u ? { at: u.at, by: u.by } : null };
}

// edits: [{ i, from, to }] — i is the piece's number when the page was opened, from = its text then
async function save(file, sha, edits, email) {
  file = await fileFor(file);
  if (!Array.isArray(edits) || !edits.length) throw new HttpError(400, 'invalid', 'Nothing has changed yet.');
  if (edits.length > 400) throw new HttpError(400, 'invalid', 'That’s too many changes at once.');
  const f = await getFile(file);
  if (f.sha !== sha) throw new HttpError(409, 'changed', 'This page has been updated since you opened it — open it again and redo your edit.');
  const segs = segments(f.html);
  const ch = edits.map(x => {
    const s = segs[x.i | 0], to = String(x.to == null ? '' : x.to).replace(/\r/g, '').slice(0, 4000);
    if (!s || s.t !== String(x.from)) throw new HttpError(409, 'changed', 'The page has changed — open it again and redo your edit.');
    if (!to.trim()) throw new HttpError(400, 'invalid', 'A piece of text can’t be left empty (“' + s.t.slice(0, 40) + '…”).');
    return { s, to };
  }).sort((a, b) => b.s.s - a.s.s);
  let html = f.html;
  for (const c of ch) html = html.slice(0, c.s.s) + (c.s.a ? encAttr(c.to) : encText(c.to)) + html.slice(c.s.e);
  if (html === f.html) throw new HttpError(400, 'invalid', 'Nothing has changed yet.');
  const newSha = await putFile(file, html, sha, 'HQ page edit: ' + file + ' (' + ch.length + ' change' + (ch.length === 1 ? '' : 's') + ' by ' + (email || 'HQ') + ')');
  await core.setJson(undoKey(file), { html: f.html, sha: newSha, at: core.nowIso(), by: email || '' });
  return { ok: true, sha: newSha, changed: ch.length };
}

async function undo(file, email) {
  file = await fileFor(file);
  const u = await core.getJson(undoKey(file)).catch(() => null);
  if (!u || !u.html) throw new HttpError(400, 'invalid', 'There’s no saved edit to undo for this page.');
  const f = await getFile(file);
  if (f.sha !== u.sha) throw new HttpError(409, 'changed', 'The page has been changed again since that save, so it can’t be undone automatically.');
  const sha = await putFile(file, u.html, f.sha, 'HQ page edit: undo last save on ' + file + ' (by ' + (email || 'HQ') + ')');
  await core.del(undoKey(file)).catch(() => {});
  return { ok: true, sha };
}

module.exports = { load, save, undo, segments, fileFor };
