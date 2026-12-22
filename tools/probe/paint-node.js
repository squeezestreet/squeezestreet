#!/usr/bin/env node
/* js/paint.js must load in node with no document (the sim test and the mascot build need it) and keep its frozen names.
 *   node tools/probe/paint-node.js      prints "paint.js: all good" or stops at the first thing that is wrong */
'use strict';
const assert = require('assert'), path = require('path'), js = (f) => path.join(__dirname, '..', '..', 'js', f);
assert.strictEqual(typeof document, 'undefined');
global.window = global;
const warns = []; const warn = console.warn; console.warn = (m) => warns.push(String(m));
require(js('core.js')); require(js('paint.js'));
const SS = global.SS, P = SS.Paint;
for (const n of ['begin', 'end', 'wob', 'trace', 'rectPts', 'blobPts', 'paint', 'cast', 'dry', 'scum', 'hatch', 'foliage', 'wet', 'lift', 'veil', 'tooth', 'text', 'textW',
  'lightSprite', 'tone', 'paperURL', 'dab', 'shadow', 'limb', 'light', 'glyphs']) assert.strictEqual(typeof P[n], 'function', 'SS.Paint.' + n + ' is missing');
for (const n of ['pal', 'pig', 'font', 'rim', 'mix', 'tint', 'shade', 'alpha', 'shadow']) assert.ok(SS.ART[n], 'SS.ART.' + n + ' is missing');
assert.strictEqual(typeof SS.light, 'function'); assert.strictEqual(typeof SS.spring, 'function');
// seeded: the same call gives the same outline, another seed another one
const a = JSON.stringify(P.wob(P.rectPts(0, 0, 40, 30), 2, 7)), b = JSON.stringify(P.wob(P.rectPts(0, 0, 40, 30), 2, 7)), c = JSON.stringify(P.wob(P.rectPts(0, 0, 40, 30), 2, 8));
assert.strictEqual(a, b); assert.notStrictEqual(a, c);
assert.strictEqual(JSON.stringify(P.blobPts(0, 0, 10, 8, 3)), JSON.stringify(P.blobPts(0, 0, 10, 8, 3)));
// every character the game's signs and prices use has a glyph, and widths add up without a canvas
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$\u00a2.,:!\'?&-+/% ') assert.ok(P.GLYPHS.indexOf(ch) >= 0, 'no glyph for "' + ch + '"');
assert.ok(P.textW('LEMONADE 50\u00a2', 20) > P.textW('LEMONADE', 20)); assert.strictEqual(P.textW('abc', 10), P.textW('ABC', 10));
// the light: nothing by day, the same object until it moves, people dimmer than the town never darker than it
const day = P.light({ dayT: 0.5 }), night = P.light({ dayT: 1.3 });
assert.strictEqual(day.mul, null); assert.strictEqual(day.q, 0); assert.strictEqual(night.q, 3); assert.ok(/^#[0-9a-f]{6}$/.test(night.mul));
assert.strictEqual(P.light({ dayT: 1.3 }), P.light({ dayT: 1.3 })); assert.notStrictEqual(day.key, night.key);
assert.strictEqual(SS.ART.tint('#ff0000', 0), '#ff0000'); assert.strictEqual(SS.ART.rim('#ff0000'), SS.ART.rim('#ff0000'));
console.warn = warn;
assert.deepStrictEqual(warns, [], 'loading and the pure calls must not warn');
console.log('paint.js: all good (' + Object.keys(P).length + ' names, ' + P.GLYPHS.length + ' glyphs, no document)');
