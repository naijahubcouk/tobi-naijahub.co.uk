'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const a = require('../netlify/functions/studio-lib/apppub');
test('ILR and settlement articles get the checker box once, after the first paragraph; others do not', () => {
  const p = a.withIlr({ kind: 'article', title: 'When Can You Apply for ILR? How Nigerians in the UK Should Count Their 5 Years', html: '<p>Intro.</p><h2>Step 1</h2>' });
  assert.match(p.html, /^<p>Intro\.<\/p><div class="at-ilr"/); assert.match(p.html, /auntietobi\.co\.uk\/ilr-checker/);
  assert.equal(a.withIlr(p).html, p.html);
  assert.match(a.withIlr({ kind: 'article', title: 'Visa extension', seo: { phrase: 'skilled worker visa extension uk' }, html: '<p>x</p>' }).html, /at-ilr/);
  assert.equal(a.withIlr({ kind: 'article', title: 'Where to Buy Nigerian Groceries in Manchester', html: '<p>x</p>' }).html, '<p>x</p>');
  assert.equal(a.withIlr({ kind: 'update', title: 'ILR news', html: '<p>x</p>' }).html, '<p>x</p>');
});
