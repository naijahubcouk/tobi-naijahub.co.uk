'use strict';
/*
 * 🎨 HQ → Brand colours — Auntie Tobi's brand palette, one list for HQ and every colour picker in it.
 *   hq/brand  { colors: [{ emoji, name, hex, use }], at, by }
 * Everyone on the team can read it; only an admin can change it.
 */
const core = require('./core');
const { HttpError, getJson, cas, cleanText } = core;
const KEY = 'hq/brand';

const DEFAULTS = [
  ['🟢', 'Primary Green', '#1FA463', 'Main brand colour — buttons, icons, links, CTAs'],
  ['🌿', 'Secondary Green', '#057A44', 'Hover states, headers, navigation, footer'],
  ['🍃', 'Light Green', '#DDF5E8', 'Cards, highlights, success messages'],
  ['🌱', 'Very Light Green', '#F2FBF6', 'Background — section backgrounds, app screens, forms'],
  ['✨', 'Premium Gold', '#D4AF37', 'Featured businesses, premium badges, important highlights, awards'],
  ['🌟', 'Soft Gold', '#F8E7A6', 'Gold backgrounds, featured cards, callout boxes'],
  ['🌊', 'Dark Navy', '#102A43', 'Headings, primary text, navigation'],
  ['⚪', 'White', '#FFFFFF', 'Main background'],
  ['🩶', 'Light Grey', '#F8F9FA', 'Cards, secondary backgrounds'],
  ['🩶', 'Border Grey', '#E5E7EB', 'Borders, dividers, input fields']
].map(([emoji, name, hex, use]) => ({ emoji, name, hex, use }));

const hexOk = h => (/^#[0-9a-f]{6}$/i.test(String(h || '')) ? String(h).toUpperCase() : '');

async function get() {
  const d = await getJson(KEY).catch(() => null);
  return { colors: d && Array.isArray(d.colors) && d.colors.length ? d.colors : DEFAULTS, at: d ? d.at : '', defaults: DEFAULTS };
}
async function save(who, colors) {
  if (!who.isAdmin) throw new HttpError(403, 'forbidden', 'Only Auntie Tobi can change the brand colours.');
  const list = (Array.isArray(colors) ? colors : []).slice(0, 24).map(c => ({ emoji: cleanText(c && c.emoji, 8), name: cleanText(c && c.name, 40), hex: hexOk(c && c.hex), use: cleanText(c && c.use, 160) })).filter(c => c.name && c.hex);
  if (!list.length) throw new HttpError(400, 'invalid', 'Keep at least one colour.');
  await cas(KEY, () => ({ colors: list, at: core.nowIso(), by: who.email }));
  return get();
}
module.exports = { get, save, DEFAULTS };
