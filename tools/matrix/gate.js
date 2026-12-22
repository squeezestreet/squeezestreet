#!/usr/bin/env node
/* The Gate 0 frames (master plan 7.1) on the matrix's frozen clock, in one browser.
 *   node tools/matrix/gate.js <outdir> [--src <another copy of the game>] [--only '<regex>'] [--crowd 70]
 * Writes <outdir>/<view>-<name>.png (w = 1280x720, p = 390x844 at density 2) and log.txt, which must end
 * "no console errors or warnings". --src shoots another copy (a `git archive` of an older commit) with the same steps:
 * the BEFORE side. Commands an older copy does not know are skipped by its debug.js with a console warning.
 * The stress frame fills the street by script (CROWD below): `crowd:N` is not a debug command on this branch.
 * shortcut: the crowd is made here, not by js/debug.js; delete CROWD and write `crowd:70` once R3's command is merged.
 */
'use strict';
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const INIT = require('./gen.js').INIT;
const args = process.argv.slice(2), take = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const src = take('--src'), only = take('--only'), N = +take('--crowd') || 70, OUT = args[0] && path.resolve(args[0]);
if (!OUT) { console.error("usage: node tools/matrix/gate.js <outdir> [--src <dir>] [--only '<regex>'] [--crowd 70]"); process.exit(2); }
const ROOT = path.join(__dirname, '..', '..'), page = pathToFileURL(path.join(src ? path.resolve(src) : ROOT, 'index.html')).href;

/* n people on the street in the shape of debug.js fakeScene(): kinds in turn, places and lanes hashed, a bubble on every
   fifth, a drink in every third hand. Walkers carry umbrellas in rain by the cast's own rule. */
const CROWD = `(function (n) {
  var td = SS.state.today, K = ['kid', 'teen', 'parent', 'jogger', 'elder', 'tourist', 'office', 'skater', 'vip'], B = ['thirsty', 'love', 'pricey', 'wait', 'sour', 'star'], i;
  function h(i, k) { var x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }
  for (i = td.customers.length; i < n; i++) td.customers.push({ id: 100 + i, kind: K[i % 9], seed: (i + 1) * 7919, x: -260 + h(i, 1) * 1540, lane: h(i, 2), dir: h(i, 3) < 0.5 ? 1 : -1,
    speed: i % 9 === 7 ? 120 : 55, state: h(i, 4) < 0.5 ? 'walk' : 'leave', stateT: 1.3, hasDrink: i % 3 === 0, mood: h(i, 6) * 1.6 - 0.8, patience: 0.8,
    bubble: i % 5 === 0 ? { type: B[(i / 5 | 0) % B.length], ttl: 2, max: 2.5 } : null, qty: 1, regularId: null, streak: 0, mult: 1 });
  return td.customers.length;
})(${N})`;

const F = [
  ['noon-reka', 'scene,dayT:0.5,weather:sunny,t:5.5', 60],
  ['noon-meyer', 'scene,squeezer:male,dayT:0.5,weather:sunny,t:5.5', 60],
  ['golden', 'scene,dayT:0.95,weather:sunny,t:5.5', 60],
  ['night', 'scene,dayT:1.3,weather:sunny,t:5.5', 60],
  ['rain', 'scene,dayT:0.5,weather:rainy,t:5.5', 60],
  ['day-running', 'new,stock,start,adv:40', 180],
  ['day-rain', 'new,cash:390,day:6,stock,start,rain:14,adv:40', 180],   // the scene of the Media folder's before pictures 03 and 13
  ['stress', 'scene,weather:rainy,dayT:1.3,t:5.5', 30, [{ log: CROWD }, { eval: '__run(150)' }]]
];
const VIEWS = { w: { view: [1280, 720], dpr: 1 }, p: { view: [390, 844], dpr: 2 } };
const steps = [{ init: INIT }], names = [];
Object.keys(VIEWS).forEach((tag) => F.forEach((f) => {
  const name = tag + '-' + f[0];
  if (only && !new RegExp(only).test(name)) return;
  names.push(name);
  steps.push(VIEWS[tag], { nav: `${page}?n=${names.length}#debug=${f[1]}` }, { eval: `__run(${f[2]})` });   // a page only reloads when the part before # changes
  (f[3] || []).forEach((s) => steps.push(s));
  steps.push({ log: "(function () { var b = SS.Backdrops && SS.Backdrops.stats, v = SS.view; return '" + name + " view ' + v.w + 'x' + v.h + '@' + v.dpr + ' people ' + (SS.state.today ? SS.state.today.customers.length : 0) + (b ? ' placeMs ' + b.placeMs + ' stepMs ' + b.stepMs : ''); })()" });
  steps.push({ eval: '__repaint()' }, { wait: 600, shot: name });
}));
if (!names.length) { console.error('no frame matches'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, 'gate-steps.json');
fs.writeFileSync(file, JSON.stringify(steps));
const r = spawnSync('node', [path.join(ROOT, 'tools', 'play.js'), file, OUT], { encoding: 'utf8', maxBuffer: 1 << 26 });
const text = r.stdout + r.stderr, missing = names.filter((n) => !fs.existsSync(path.join(OUT, n + '.png')));
fs.writeFileSync(path.join(OUT, 'log.txt'), text);
process.stdout.write(text);
if (missing.length) console.log('NOT SHOT: ' + missing.join(', '));
process.exit(missing.length || !/no console errors or warnings/.test(text) ? 1 : 0);
