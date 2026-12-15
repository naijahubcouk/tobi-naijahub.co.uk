'use strict';
/*
 * 🌐 Website settings (HQ → 🌐 Website) — file: sitecfg.js — what the directory website shows, controlled from HQ.
 *   hq/website  {
 *     heading, sub,                       // the banner text (blank = the default)
 *     ads:   [{ slug, img: 'flyer'|'photo', on }],   // adverts under the sidebar
 *     rotate: true,                       // true: a different advert on each visit; false: always the first one that's on
 *     pins:  [slug, …],                   // these Featured businesses lead the spotlight, in this order
 *     design: { hero, featured, filters, catStyle, cfStyle, card, imgFit, page, cols }   // 🎨 the look (see DESIGN below)
 *     updatedAt, by
 *   }
 */
const core = require('./core');

const KEY = 'hq/website';
const DEF = { heading: '', sub: '', ads: [{ slug: 'xander-afritrade-ltd', img: 'flyer', on: true }], rotate: true, pins: [] };
// 🎨 design choices (first one = the default, which is today's look)
const DESIGN = {
  hero: ['classic', 'split', 'minimal', 'wave', 'card', 'magazine'],
  featured: ['spotlight', 'marquee', 'grid', 'carousel', 'minimal', 'stack'],
  filters: ['above', 'sidebar', 'drawer'],
  catStyle: ['pills', 'tree', 'cards', 'accordion', 'minimal'],
  cfStyle: ['classic', 'card', 'floating', 'inline'],   // custom fields — not used until custom fields exist
  card: ['business', 'standard'],
  imgFit: ['fill', 'fit'],
  page: ['business', 'standard'],
  cols: ['4', '3', '2', '1'],
};
const design = d => { d = d || {}; const o = {}; for (const k of Object.keys(DESIGN)) o[k] = DESIGN[k].includes(String(d[k])) ? String(d[k]) : DESIGN[k][0]; return o; };
const DEFAULT_HEADING = 'Find trusted Nigerian businesses near you';
const DEFAULT_SUB = 'Caterers, makeup artists, wig vendors and more — across the UK.';

const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const slugOk = s => /^[a-z0-9][a-z0-9-]{0,100}$/.test(String(s || ''));

function norm(v) {
  v = v || {};
  const seen = new Set();
  const ads = (Array.isArray(v.ads) ? v.ads : []).filter(a => a && slugOk(a.slug) && !seen.has(a.slug) && seen.add(a.slug))
    .slice(0, 12).map(a => ({ slug: a.slug, img: a.img === 'photo' ? 'photo' : 'flyer', on: a.on !== false }));
  const pins = [...new Set((Array.isArray(v.pins) ? v.pins : []).filter(slugOk))].slice(0, 8);
  return { heading: clean(v.heading, 90), sub: clean(v.sub, 160), ads, rotate: v.rotate !== false, pins, design: design(v.design), updatedAt: v.updatedAt || '', by: v.by || '' };
}

async function get() {
  const v = await core.getJson(KEY).catch(() => null);
  return norm(v || DEF);
}

async function save(who, data) {
  const v = norm(data);
  v.updatedAt = core.nowIso(); v.by = (who && (who.name || who.email)) || '';
  await core.setJson(KEY, v);
  await core.audit((who && who.email) || 'hq', 'website_settings_saved', { ads: v.ads.length, pins: v.pins.length, design: v.design }).catch(() => {});
  return v;
}

// HQ page data: the settings plus the businesses that can be chosen (only those showing on the directory)
async function forHq() {
  const list = (await require('./bizdir').publicList()).filter(b => b.slug && b.name)
    .map(b => ({ slug: b.slug, name: b.name, featured: !!b.featured, img: b.img || '', flyer: b.carImg || '', cat: b.cat || '', loc: b.loc || '' }))
    .sort((a, b) => (b.featured - a.featured) || a.name.localeCompare(b.name));
  return { settings: await get(), businesses: list, defaults: { heading: DEFAULT_HEADING, sub: DEFAULT_SUB }, design: DESIGN };
}

module.exports = { get, save, forHq, norm, DESIGN, design, DEFAULT_HEADING, DEFAULT_SUB };
