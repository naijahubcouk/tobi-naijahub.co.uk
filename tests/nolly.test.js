// 🎬 Nollywood movies: channels from YouTube, full films only, YouTube's own numbers, 30-day rule, the public page
'use strict';
process.env.STUDIO_SECRET = process.env.STUDIO_SECRET || 'test-secret-'.padEnd(48, 'x');
process.env.YOUTUBE_API_KEY = 'test-yt-key';
const test = require('node:test'), assert = require('node:assert/strict');
const core = require('../netlify/functions/studio-lib/core');
let ST = {}; const cl = v => (v == null ? null : JSON.parse(JSON.stringify(v)));
core.getJson = async k => cl(ST[k]); core.setJson = async (k, v) => { ST[k] = cl(v); }; core.cas = async (k, fn) => { const r = fn(cl(ST[k])); if (r !== undefined) ST[k] = cl(r); return ST[k]; }; core.getSettings = async () => ({});
const gen = require('../netlify/functions/studio-lib/generate'); gen.addGlobal = async () => {};
gen.callModel = async (msgs) => { const u = msgs[msgs.length - 1].content; const ids = [...u.matchAll(/id=([\w-]+)/g)].map(m => m[1]);
  return { text: JSON.stringify({ films: ids.map(id => ({ id, genre: ['Romance', 'Made Up'], lang: 'Yoruba', actors: ['Bimbo Ademoye', 'Invented Person'], blurb: 'A love story.' })) }), inTok: 1, outTok: 1, costUsd: 0 }; };
const DAY = 864e5, iso = d => new Date(Date.now() - d * DAY).toISOString();
const VIDS = {
  v1: { t: 'Love In Lagos (Full Movie) starring Bimbo Ademoye', d: 'PT1H52M', views: 900000, likes: 20000, at: 3 },
  v2: { t: 'Old Classic', d: 'PT2H10M', views: 5000000, likes: 90000, at: 400 },
  v3: { t: 'Love In Lagos - Official Trailer', d: 'PT2M', views: 1000, likes: 10, at: 2 },
  v4: { t: 'Skit time', d: 'PT12M', views: 2000, likes: 5, at: 1 },
};
const CALLS = []; let GONE = new Set();
global.fetch = async (u) => {
  const url = new URL(u), p = url.pathname.split('/').pop(), q = Object.fromEntries(url.searchParams); CALLS.push(p);
  const ok = j => ({ ok: true, status: 200, json: async () => j });
  assert.equal(q.key, 'test-yt-key');
  if (p === 'search') return ok({ items: [{ id: { channelId: 'UCaaaaaaaaaaaaaaaaaaaaaa' } }] });
  if (p === 'channels') return ok({ items: [{ id: 'UCaaaaaaaaaaaaaaaaaaaaaa', snippet: { title: 'Bimbo Ademoye TV', customUrl: '@bimboademoyetv', thumbnails: { default: { url: 'https://yt3/x.jpg' } } }, statistics: { subscriberCount: '1500000', videoCount: '120' }, contentDetails: { relatedPlaylists: { uploads: 'UUaaaaaaaaaaaaaaaaaaaaaa' } } }] });
  if (p === 'playlistItems') return ok({ items: Object.keys(VIDS).map(id => ({ contentDetails: { videoId: id } })) });
  if (p === 'videos') return ok({ items: q.id.split(',').filter(id => VIDS[id] && !GONE.has(id)).map(id => ({ id, snippet: { channelId: 'UCaaaaaaaaaaaaaaaaaaaaaa', channelTitle: 'Bimbo Ademoye TV', title: VIDS[id].t, description: 'Starring Bimbo Ademoye.', publishedAt: iso(VIDS[id].at), thumbnails: { high: { url: `https://i.ytimg.com/vi/${id}/hq.jpg` } }, liveBroadcastContent: 'none' }, contentDetails: { duration: VIDS[id].d }, statistics: { viewCount: String(VIDS[id].views), likeCount: String(VIDS[id].likes) } })) });
  return { ok: false, status: 404, json: async () => ({}) };
};
const nl = require('../netlify/functions/studio-lib/nolly');

test('find a channel by name, link or @handle, then follow it', async () => {
  assert.deepEqual(nl._t.channelRef('https://www.youtube.com/@BimboAdemoyeTV'), { handle: '@BimboAdemoyeTV' });
  assert.deepEqual(nl._t.channelRef('https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa'), { id: 'UCaaaaaaaaaaaaaaaaaaaaaa' });
  const f = await nl.find('Bimbo Ademoye TV'); assert.equal(f[0].title, 'Bimbo Ademoye TV'); assert.equal(f[0].subs, 1500000);
  const o = await nl.add('UCaaaaaaaaaaaaaaaaaaaaaa', 'me'); assert.equal(o.added, 'added'); assert.equal(o.channels.length, 1);
  assert.ok(o.suggest.find(s => s.name === 'Bimbo Ademoye TV').have, 'the suggestion shows as followed');
  assert.equal((await nl.add('UCaaaaaaaaaaaaaaaaaaaaaa', 'me')).added, 'have');
});

test('the morning check keeps full films only, with YouTube’s numbers and safe tags', async () => {
  const r = await nl.refresh(); assert.equal(r.films, 2);
  const it = ST['hq/nolly/films'].items;
  assert.deepEqual(Object.keys(it).sort(), ['v1', 'v2'], 'no trailers, no skits');
  assert.equal(it.v1.views, 900000); assert.equal(it.v1.secs, 6720);
  assert.deepEqual(it.v1.tags.genre, ['Romance']); assert.deepEqual(it.v1.tags.actors, ['Bimbo Ademoye'], 'only names written in the title/description');
});

test('lists: trending = most viewed from the last 30 days; most watched; new; most liked — and the 30-day rule', async () => {
  const d = await nl.publicData();
  assert.deepEqual(d.lists.trending, ['v1']); assert.deepEqual(d.lists.top, ['v2', 'v1']); assert.deepEqual(d.lists.fresh, ['v1']); assert.deepEqual(d.lists.loved, ['v2', 'v1']);
  GONE = new Set(['v2']); await nl.refresh(); assert.ok(!ST['hq/nolly/films'].items.v2, 'gone from YouTube → gone here'); GONE = new Set();
  ST['hq/nolly/films'].items.v1.upd = iso(31); assert.equal((await nl.publicData()).films.length, 0, 'not refreshed for 30 days → not shown');
  await nl.setChannel('UCaaaaaaaaaaaaaaaaaaaaaa', false); await nl.refresh(); assert.equal((await nl.publicData()).films.length, 0, 'a hidden channel’s films are off the page');
});

test('the page: lists, the picker and every film opens on YouTube', async () => {
  await nl.setChannel('UCaaaaaaaaaaaaaaaaaaaaaa', true); await nl.refresh();
  const html = await require('../netlify/functions/studio-lib/handlers/nollypage')._t.page();
  assert.match(html, /What should I watch tonight\?/); assert.match(html, /href="https:\/\/www\.youtube\.com\/watch\?v=v1" target="_blank"/);
  assert.doesNotMatch(html, /youtube\.com\/embed/, 'no player inside the page');
  assert.match(html, /<script src="\/nolly-page\.js\?v=/); assert.match(html, /Trending = the most-watched films that came out in the last week, month or year/);
});

test('not a movie: praise/sermon streams, 9-hour videos and AI-flagged ones are left out', () => {
  const ok = { secs: 6000, title: 'Love In Lagos - Latest Nigerian Movie' };
  assert.equal(nl.isFilm(ok), true);
  assert.equal(nl.isFilm({ secs: 33180, title: '🙌🏾✨ 168 HOURS OF PRAISE ✨🙌🏾 RCCG TKP' }), false);
  assert.equal(nl.isFilm({ secs: 6000, title: '168 Hours of Praise' }), false);
  assert.equal(nl.isFilm({ secs: 5 * 3600, title: 'Some Long Film' }), false);
  assert.equal(nl.isFilm({ secs: 6000, title: 'Sunday Service with Pastor' }), false);
  assert.equal(nl.isFilm(Object.assign({ tags: { film: false } }, ok)), false);
});

test('🔄 new suggestions: real YouTube channels, biggest first, not ones already followed or hidden', async () => {
  const keep = global.fetch, seenQ = [];
  global.fetch = async (u) => { const url = new URL(u), p = url.pathname.split('/').pop(), q = Object.fromEntries(url.searchParams);
    const ok = j => ({ ok: true, status: 200, json: async () => j });
    if (p === 'search') { seenQ.push(q.q); return ok({ items: ['UCbig0000000000000000000', 'UCsmall000000000000000000', 'UCaaaaaaaaaaaaaaaaaaaaaa', 'UCmid00000000000000000000'].map(channelId => ({ id: { channelId } })) }); }
    if (p === 'channels') { const S = { UCbig0000000000000000000: 900000, UCsmall000000000000000000: 900, UCmid00000000000000000000: 60000 };
      return ok({ items: q.id.split(',').filter(id => S[id]).map(id => ({ id, snippet: { title: id.slice(2, 6), thumbnails: {} }, statistics: { subscriberCount: String(S[id]), videoCount: '300' }, contentDetails: { relatedPlaylists: { uploads: 'UU' + id.slice(2) } } })) }); }
    return { ok: false, status: 404, json: async () => ({}) }; };
  ST['hq/nolly/cfg'] = { channels: [{ id: 'UCaaaaaaaaaaaaaaaaaaaaaa', title: 'Bimbo Ademoye TV', on: true }] };
  let d = await nl.suggestMore();
  assert.equal(seenQ.length, 2);
  assert.deepEqual(d.fresh.map(x => x.id), ['UCbig0000000000000000000', 'UCmid00000000000000000000']);   // small channel and the one already followed are left out
  d = await nl.hideSuggestion('UCbig0000000000000000000');
  assert.deepEqual(d.fresh.map(x => x.id), ['UCmid00000000000000000000']);
  await nl.suggestMore(); assert.equal(seenQ.length, 4); assert.notEqual(seenQ[2], seenQ[0]);   // different searches next time
  assert.ok(!(await nl.overview()).fresh.some(x => x.id === 'UCbig0000000000000000000'));   // hidden stays hidden
  global.fetch = keep;
});
